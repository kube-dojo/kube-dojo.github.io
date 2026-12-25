"""Merge-queue readiness tests for main's required status check workflows (#4737).

Ensures every required status check on ``main`` triggers on ``merge_group``,
does not depend on ``github.event.pull_request`` (empty on ``merge_group``),
and resolves the merge group's ``base_sha`` / ``head_sha`` rather than
assuming ``HEAD^1`` in a batched merge group.
"""

from __future__ import annotations

import json
import os
import shutil
import stat
import subprocess
from pathlib import Path
from typing import Any

import pytest
import yaml

REPO_ROOT = Path(__file__).resolve().parents[1]
WORKFLOWS_DIR = REPO_ROOT / ".github" / "workflows"

# Single source of truth for main's required status checks (matching GitHub
# branch protection required_status_checks.contexts) and the workflow file
# that emits each check.
REQUIRED_CHECKS: dict[str, str] = {
    "Incident dedup gate": "incident-dedup.yml",
    "Site health link check": "link-check.yml",
    "Astro build (render + schema)": "build-check.yml",
    "Unit tests (vitest)": "vitest-check.yml",
    "Unit tests (pytest)": "python-tests.yml",
}


def _workflow_triggers(doc: dict[Any, Any]) -> Any:
    """Return the workflow ``on`` block (PyYAML 1.1 loads bare ``on`` as True)."""
    if "on" in doc:
        return doc["on"]
    return doc.get(True)


def _has_merge_group_trigger(triggers: Any) -> bool:
    if isinstance(triggers, str):
        return triggers == "merge_group"
    if isinstance(triggers, list):
        return "merge_group" in triggers
    if isinstance(triggers, dict):
        if "merge_group" not in triggers:
            return False
        cfg = triggers["merge_group"]
        if cfg is None:
            return True
        if isinstance(cfg, dict):
            types = cfg.get("types")
            if types is None:
                return True
            if isinstance(types, str):
                return types == "checks_requested"
            if isinstance(types, list):
                return "checks_requested" in types
    return False


def _job_context_names(doc: dict[Any, Any]) -> set[str]:
    jobs = doc.get("jobs") or {}
    names: set[str] = set()
    for job_id, job in jobs.items():
        if isinstance(job, dict) and isinstance(job.get("name"), str):
            names.add(job["name"])
        else:
            names.add(str(job_id))
    return names


def find_merge_group_gaps(workflows_dir: Path) -> list[str]:
    """Return human-readable gaps naming each required check that fails merge-queue rules."""
    gaps: list[str] = []
    for check_name, filename in REQUIRED_CHECKS.items():
        wf_path = workflows_dir / filename
        if not wf_path.is_file():
            gaps.append(f"{check_name} ({filename}): workflow file is missing")
            continue

        raw = wf_path.read_text(encoding="utf-8")
        doc = yaml.safe_load(raw) or {}
        triggers = _workflow_triggers(doc)

        if not _has_merge_group_trigger(triggers):
            gaps.append(f"{check_name} ({filename}): missing merge_group trigger")

        if isinstance(triggers, dict):
            for event_name in ("pull_request", "merge_group"):
                ev = triggers.get(event_name)
                if isinstance(ev, dict) and ("paths" in ev or "paths-ignore" in ev):
                    gaps.append(
                        f"{check_name} ({filename}): {event_name} has a paths filter"
                    )

        if check_name not in _job_context_names(doc):
            gaps.append(
                f"{check_name} ({filename}): no job emits required status check context"
            )

        if "github.event.pull_request" in raw:
            gaps.append(
                f"{check_name} ({filename}): reads github.event.pull_request "
                "(empty on merge_group)"
            )

        concurrency = doc.get("concurrency")
        if isinstance(concurrency, dict) and concurrency.get("cancel-in-progress") is True:
            gaps.append(
                f"{check_name} ({filename}): unconditional cancel-in-progress: true "
                "can cancel merge_group runs"
            )

    return gaps


def _find_step_run(workflow_file: str, step_name: str) -> str:
    doc = yaml.safe_load((WORKFLOWS_DIR / workflow_file).read_text(encoding="utf-8"))
    for job in (doc.get("jobs") or {}).values():
        for step in job.get("steps") or []:
            if step.get("name") == step_name:
                return str(step["run"])
    raise AssertionError(f"step {step_name!r} not found in {workflow_file}")


def _git(cwd: Path, *args: str) -> str:
    env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    proc = subprocess.run(
        ["git", "-c", "user.name=test", "-c", "user.email=test@example.invalid", *args],
        cwd=cwd,
        env=env,
        text=True,
        capture_output=True,
        check=True,
    )
    return proc.stdout.strip()


def _make_stub_executable(path: Path, body: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(body, encoding="utf-8")
    path.chmod(path.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)


def _run_step(
    script: str,
    cwd: Path,
    bin_dir: Path,
    *,
    event_name: str,
    event_path: Path,
    summary_path: Path,
) -> subprocess.CompletedProcess[str]:
    env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    env["PATH"] = f"{bin_dir}:{env.get('PATH', '')}"
    env["EVENT_NAME"] = event_name
    env["GITHUB_EVENT_PATH"] = str(event_path)
    env["GITHUB_STEP_SUMMARY"] = str(summary_path)
    return subprocess.run(
        ["bash", "--noprofile", "--norc", "-eo", "pipefail", "-c", script],
        cwd=cwd,
        env=env,
        text=True,
        capture_output=True,
        check=False,
    )


def test_every_required_check_triggers_on_merge_group() -> None:
    """Defect class: a required status check on main lacks merge_group (or reads
    github.event.pull_request / filters paths) and stalls every queued PR."""
    assert find_merge_group_gaps(WORKFLOWS_DIR) == []


def test_missing_merge_group_is_reported_with_check_name(tmp_path: Path) -> None:
    """Defect class: a required workflow loses merge_group and the guard fails to
    catch it or fails to name the affected required check."""
    for filename in REQUIRED_CHECKS.values():
        shutil.copy2(WORKFLOWS_DIR / filename, tmp_path / filename)

    target = tmp_path / "link-check.yml"
    doc = yaml.safe_load(target.read_text(encoding="utf-8"))
    triggers = _workflow_triggers(doc)
    triggers.pop("merge_group", None)
    target.write_text(yaml.safe_dump(doc, sort_keys=False), encoding="utf-8")

    gaps = find_merge_group_gaps(tmp_path)
    assert any("Site health link check" in gap and "merge_group" in gap for gap in gaps), gaps


def test_pull_request_event_read_in_required_workflow_is_flagged(tmp_path: Path) -> None:
    """Defect class: a required workflow reads github.event.pull_request, which is
    empty on merge_group events."""
    for filename in REQUIRED_CHECKS.values():
        shutil.copy2(WORKFLOWS_DIR / filename, tmp_path / filename)

    target = tmp_path / "vitest-check.yml"
    target.write_text(
        target.read_text(encoding="utf-8")
        + "\n# ${{ github.event.pull_request.base.sha }}\n",
        encoding="utf-8",
    )

    gaps = find_merge_group_gaps(tmp_path)
    assert any(
        "Unit tests (vitest)" in gap and "github.event.pull_request" in gap
        for gap in gaps
    ), gaps


@pytest.mark.parametrize(
    ("workflow_file", "step_name", "flag", "pr_expected", "shallow_depth"),
    [
        ("link-check.yml", "Run site health check", "--base-ref", "HEAD^1", 2),
        (
            "build-check.yml",
            "Exam-version warm-rebuild proof (pin-only edit)",
            "--if-changed",
            "HEAD^1",
            None,
        ),
        (
            "incident-dedup.yml",
            "Run incident dedup delta gate",
            "--base",
            "origin/main",
            None,
        ),
    ],
)
def test_merge_group_step_resolves_group_base_and_head_in_multi_commit_batch(
    tmp_path: Path,
    workflow_file: str,
    step_name: str,
    flag: str,
    pr_expected: str,
    shallow_depth: int | None,
) -> None:
    """Defect class: a required workflow uses HEAD^1 or skips head verification on
    merge_group, comparing against the wrong base commit in a multi-PR merge group."""
    origin = tmp_path / "origin"
    origin.mkdir()
    _git(origin, "init", "-q", "-b", "main")
    (origin / "f.txt").write_text("base\n", encoding="utf-8")
    _git(origin, "add", "f.txt")
    _git(origin, "commit", "-q", "-m", "base")
    base_sha = _git(origin, "rev-parse", "HEAD")

    (origin / "f.txt").write_text("pr1\n", encoding="utf-8")
    _git(origin, "commit", "-q", "-am", "pr1")
    pr1_sha = _git(origin, "rev-parse", "HEAD")

    (origin / "f.txt").write_text("pr2\n", encoding="utf-8")
    _git(origin, "commit", "-q", "-am", "pr2")
    head_sha = _git(origin, "rev-parse", "HEAD")
    assert pr1_sha != base_sha

    checkout = tmp_path / "checkout"
    clone_args = ["clone", "-q"]
    if shallow_depth is not None:
        clone_args.extend(["--no-local", f"--depth={shallow_depth}"])
    clone_args.extend([str(origin), str(checkout)])
    _git(tmp_path, *clone_args)
    if shallow_depth is not None:
        pre_check = subprocess.run(
            ["git", "cat-file", "-e", f"{base_sha}^{{commit}}"],
            cwd=checkout,
            env={k: v for k, v in os.environ.items() if not k.startswith("GIT_")},
            capture_output=True,
            check=False,
        )
        assert pre_check.returncode != 0, "shallow checkout should need to fetch base_sha"

    recorded = tmp_path / "recorded-args.txt"
    stub_body = f'#!/bin/bash\nprintf "%s\\n" "$@" > "{recorded}"\n'
    bin_dir = tmp_path / "bin"
    _make_stub_executable(bin_dir / "python", stub_body)
    _make_stub_executable(bin_dir / "node", stub_body)
    _make_stub_executable(checkout / ".venv" / "bin" / "python", stub_body)

    script = _find_step_run(workflow_file, step_name)
    event_path = tmp_path / "event.json"
    summary_path = tmp_path / "summary.md"

    # 1. merge_group with 2 commits above base_sha: must resolve base_sha, NOT HEAD^1 (pr1_sha).
    event_path.write_text(
        json.dumps({"merge_group": {"base_sha": base_sha, "head_sha": head_sha}}),
        encoding="utf-8",
    )
    res = _run_step(
        script,
        checkout,
        bin_dir,
        event_name="merge_group",
        event_path=event_path,
        summary_path=summary_path,
    )
    assert res.returncode == 0, res.stderr + res.stdout
    args = recorded.read_text(encoding="utf-8").splitlines()
    assert flag in args, args
    got_base = args[args.index(flag) + 1]
    assert got_base == base_sha, (
        f"{workflow_file} passed {got_base!r} instead of merge_group.base_sha {base_sha!r}"
    )
    # Confirm base_sha is actually fetched and resolvable in the checkout.
    assert _git(checkout, "rev-parse", "--verify", f"{got_base}^{{commit}}") == base_sha

    # 2. merge_group with mismatched head_sha must fail closed.
    event_path.write_text(
        json.dumps({"merge_group": {"base_sha": base_sha, "head_sha": pr1_sha}}),
        encoding="utf-8",
    )
    bad_head = _run_step(
        script,
        checkout,
        bin_dir,
        event_name="merge_group",
        event_path=event_path,
        summary_path=summary_path,
    )
    assert bad_head.returncode != 0

    # 3. merge_group with missing/invalid base_sha must fail closed.
    event_path.write_text(
        json.dumps({"merge_group": {"base_sha": "", "head_sha": head_sha}}),
        encoding="utf-8",
    )
    bad_base = _run_step(
        script,
        checkout,
        bin_dir,
        event_name="merge_group",
        event_path=event_path,
        summary_path=summary_path,
    )
    assert bad_base.returncode != 0

    # 4. pull_request uses the expected PR base ref.
    event_path.write_text(json.dumps({}), encoding="utf-8")
    recorded.unlink()
    pr_res = _run_step(
        script,
        checkout,
        bin_dir,
        event_name="pull_request",
        event_path=event_path,
        summary_path=summary_path,
    )
    assert pr_res.returncode == 0, pr_res.stderr + pr_res.stdout
    pr_args = recorded.read_text(encoding="utf-8").splitlines()
    expected_val = pr1_sha if pr_expected == "HEAD^1" else pr_expected
    assert pr_args[pr_args.index(flag) + 1] == expected_val
