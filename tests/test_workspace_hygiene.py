import importlib.util
import json
import shutil
import subprocess
import sys
from pathlib import Path

spec = importlib.util.spec_from_file_location("workspace_hygiene", Path(__file__).resolve().parents[1] / "scripts/ops/workspace_hygiene.py")
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)


def test_lifecycle_audit(tmp_path, monkeypatch):
    """Catch worktree/artifact lifecycle drift, missing PR evidence, or registry mutation during audit."""
    repo = tmp_path / "repo"
    repo.mkdir()
    tree = str(tmp_path)
    registry = tmp_path / "registry.json"
    rows = [{"worktree": str(repo)}, {"worktree": tree, "branch": "refs/heads/task", "HEAD": "abc"}]
    monkeypatch.setattr(audit, "inventory", lambda _: rows)
    evidence = {"number": 42, "state": "MERGED", "headRefName": "task", "headRefOid": "abc"}

    def command(args, cwd):
        assert args[:3] == ["gh", "pr", "list"]
        state_arg = args[args.index("--state") + 1]
        if not evidence:
            return json.dumps([])
        if state_arg == "open":
            return json.dumps([evidence] if evidence["state"] == "OPEN" else [])
        return json.dumps([evidence] if evidence["state"] in ("CLOSED", "MERGED") else [])

    monkeypatch.setattr(audit, "command", command)
    record = {"owner": "owner", "purpose": "task", "branch": "task", "head": "abc",
              "state": "active", "next_action": "close out", "pr": 42}
    data = {"worktrees": {}, "artifacts": {}}
    def check():
        registry.write_text(json.dumps(data))
        before = registry.read_bytes()
        result = audit.audit(repo, registry, github=True)
        assert registry.read_bytes() == before
        return result

    assert "unregistered" in check()["issues"][0]
    data["worktrees"][tree] = record
    record["owner"] = ""
    assert any("missing owner" in item for item in check()["issues"])
    record["owner"] = "owner"
    assert any("completed PR" in item for item in check()["issues"])
    record.update(state="blocked", reason="retain evidence")
    assert check()["ok"]
    record["state"] = "ready_to_retire"
    assert any("still live" in item for item in check()["issues"])
    record.update(state="active", head="wrong")
    assert any("stale" in item for item in check()["issues"])
    evidence.clear()
    assert any("GitHub evidence unavailable" in item for item in check()["issues"])
    data["artifacts"]["evidence"] = {"owner": "", "retention": "unknown"}
    assert any("artifact" in item for item in check()["issues"])


def test_cli_real_git_is_read_only(tmp_path):
    repo = tmp_path / "repo"
    repo.mkdir()
    def git(*args):
        return subprocess.run(["git", *args], cwd=repo, check=True, capture_output=True, text=True).stdout
    git("init", "-b", "main")
    (repo / "file").write_text("content")
    git("add", "file")
    git("-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "-m", "initial")
    tree = tmp_path / "tree"
    git("worktree", "add", "-b", "task", str(tree), "main")
    head = git("rev-parse", "refs/heads/task").strip()
    registry = tmp_path / "registry.json"
    record = {"owner": "owner", "purpose": "task", "branch": "task", "head": head,
              "state": "active", "next_action": "finish", "pr": None}
    data = {"worktrees": {}, "artifacts": {}}
    command = [str(Path(sys.prefix).parent / ".venv/bin/python"), str(Path(audit.__file__)),
               "--repo", str(repo), "--registry", str(registry), "--check"]
    def run():
        registry.write_text(json.dumps(data))
        return subprocess.run(command, capture_output=True, text=True, check=False).returncode
    def snapshot():
        return (git("show-ref"), git("status", "--porcelain=v1"),
                git("worktree", "list", "--porcelain"), git("-C", str(tree), "status", "--porcelain=v1"))
    before = snapshot()
    assert run() == 1
    data["worktrees"][str(tree)] = record
    assert run() == 0
    record["state"] = "ready_to_retire"
    assert run() == 1
    assert snapshot() == before
    record["state"] = "active"
    shutil.rmtree(tree)
    assert run() == 1


def test_sixty_registered_prs_use_at_most_two_gh_calls_and_match_pr_states(tmp_path, monkeypatch):
    """Catch per-PR gh fan-out, closed-PR truncation behind >100 newer closed PRs, and state regressions."""
    repo = tmp_path / "repo"
    repo.mkdir()
    registry = tmp_path / "registry.json"
    rows = [{"worktree": str(repo)}]
    worktrees = {}
    github_prs = {
        pr_num: {
            "number": pr_num, "state": "CLOSED", "headRefOid": f"newer-{pr_num}", "headRefName": f"newer-{pr_num}",
        }
        for pr_num in range(1150, 1000, -1)
    }

    for pr_num in range(1, 61):
        tree = tmp_path / f"wt-{pr_num:02d}"
        branch = f"branch-{pr_num:02d}"
        head = f"sha-{pr_num:02d}"
        rec_state = "active"
        reason = None

        if pr_num <= 20:
            gh_state = "OPEN"
            gh_head = "wrong-sha" if pr_num == 19 else head
            gh_branch = "wrong-branch" if pr_num == 20 else branch
            tree.mkdir()
            rows.append({"worktree": str(tree), "branch": f"refs/heads/{branch}", "HEAD": head})
            github_prs[pr_num] = {
                "number": pr_num, "state": gh_state, "headRefOid": gh_head, "headRefName": gh_branch,
            }
        elif pr_num <= 40:
            gh_state = "MERGED"
            if pr_num == 40:
                rec_state = "blocked"
                reason = "retain evidence"
            tree.mkdir()
            rows.append({"worktree": str(tree), "branch": f"refs/heads/{branch}", "HEAD": head})
            github_prs[pr_num] = {
                "number": pr_num, "state": gh_state, "headRefOid": head, "headRefName": branch,
            }
        elif pr_num <= 59:
            gh_state = "CLOSED"
            if pr_num == 59:
                rec_state = "archived"
            else:
                tree.mkdir()
                rows.append({"worktree": str(tree), "branch": f"refs/heads/{branch}", "HEAD": head})
            github_prs[pr_num] = {
                "number": pr_num, "state": gh_state, "headRefOid": head, "headRefName": branch,
            }
        else:
            # PR 60 is absent from GitHub's response; must be reported as unknown, never as closed.
            tree.mkdir()
            rows.append({"worktree": str(tree), "branch": f"refs/heads/{branch}", "HEAD": head})

        record = {
            "owner": "owner",
            "purpose": f"task-{pr_num}",
            "branch": branch,
            "head": head,
            "state": rec_state,
            "next_action": "finish",
            "pr": pr_num,
        }
        if reason is not None:
            record["reason"] = reason
        worktrees[str(tree)] = record

    registry.write_text(json.dumps({"worktrees": worktrees, "artifacts": {}}))
    monkeypatch.setattr(audit, "inventory", lambda _: rows)

    gh_calls = []

    def fake_command(args, cwd):
        assert args[0] == "gh"
        gh_calls.append(args)
        if args[:3] == ["gh", "pr", "view"]:
            pr_num = int(args[3])
            info = github_prs.get(pr_num)
            return json.dumps(info) if info is not None else None
        if args[:3] == ["gh", "pr", "list"]:
            state_arg = args[args.index("--state") + 1] if "--state" in args else "open"
            limit = int(args[args.index("--limit") + 1]) if "--limit" in args else 30
            if state_arg == "open":
                items = [p for p in github_prs.values() if p["state"] == "OPEN"]
            elif state_arg == "closed":
                items = [p for p in github_prs.values() if p["state"] in ("CLOSED", "MERGED")]
            else:
                items = list(github_prs.values())
            return json.dumps(items[:limit])
        raise AssertionError(f"unexpected gh invocation: {args}")

    monkeypatch.setattr(audit, "command", fake_command)
    result = audit.audit(repo, registry, github=True)

    expected_issues = [
        f"{tmp_path / 'wt-19'}: stale PR branch/head",
        f"{tmp_path / 'wt-20'}: stale PR branch/head",
        *[f"{tmp_path / f'wt-{n:02d}'}: completed PR requires closeout" for n in range(21, 40)],
        *[f"{tmp_path / f'wt-{n:02d}'}: completed PR requires closeout" for n in range(41, 59)],
        f"{tmp_path / 'wt-60'}: GitHub evidence unavailable or invalid",
    ]
    assert result["ok"] is False
    assert result["issues"] == expected_issues
    assert len(gh_calls) <= 2


def test_github_rate_limit_reports_not_read_and_preserves_local_audit(tmp_path, monkeypatch):
    """Catch dropped local issues or missing 'GitHub not read' when GitHub refuses (rate limit)."""
    repo = tmp_path / "repo"
    repo.mkdir()
    tree_ok = tmp_path / "wt-ok"
    tree_ok.mkdir()
    tree_bad = tmp_path / "wt-bad"
    tree_bad.mkdir()
    registry = tmp_path / "registry.json"
    rows = [
        {"worktree": str(repo)},
        {"worktree": str(tree_ok), "branch": "refs/heads/ok-branch", "HEAD": "aaa"},
        {"worktree": str(tree_bad), "branch": "refs/heads/bad-branch", "HEAD": "actual-head"},
    ]
    data = {
        "worktrees": {
            str(tree_ok): {
                "owner": "owner", "purpose": "ok", "branch": "ok-branch", "head": "aaa",
                "state": "active", "next_action": "keep", "pr": 101,
            },
            str(tree_bad): {
                "owner": "", "purpose": "bad", "branch": "bad-branch", "head": "stale-head",
                "state": "active", "next_action": "fix", "pr": 102,
            },
        },
        "artifacts": {
            "evidence": {"owner": "", "purpose": "", "retention": "bad", "next_action": ""},
        },
    }
    registry.write_text(json.dumps(data))
    monkeypatch.setattr(audit, "inventory", lambda _: rows)

    gh_calls = []

    def fake_run(args, cwd, capture_output, text, timeout, check):
        assert args[0] == "gh"
        gh_calls.append(args)
        return subprocess.CompletedProcess(
            args, returncode=1, stdout="", stderr="GraphQL: API rate limit already exceeded",
        )

    monkeypatch.setattr(audit.subprocess, "run", fake_run)
    result = audit.audit(repo, registry, github=True)

    assert result["ok"] is False
    assert "GitHub not read" in result["issues"]
    assert f"{tree_bad}: missing owner" in result["issues"]
    assert f"{tree_bad}: stale or unknown branch/head" in result["issues"]
    assert "evidence: missing artifact owner" in result["issues"]
    assert result["worktrees"] == sorted([str(tree_ok), str(tree_bad)])
    assert result["artifacts"] == ["evidence"]
    assert len(gh_calls) == 1
