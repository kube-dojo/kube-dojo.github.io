"""Tests for scripts/quality/record_short_lesson.py.

Each refusal test asserts the exact contract failure when one proof is missing,
stale, or mismatched, using an isolated temporary Git repository and an offline
GitHub stub.
"""

from __future__ import annotations

import hashlib
import json
import subprocess
import sys
from pathlib import Path
from typing import Any

import pytest

REPO = Path(__file__).resolve().parents[1]
if str(REPO / "scripts") not in sys.path:
    sys.path.insert(0, str(REPO / "scripts"))

from quality import record_short_lesson as rsl  # noqa: E402
from quality.content_coverage import build_coverage  # noqa: E402

PAGE_REL = "k8s/cka/part3-services-networking/module-3.2-endpoints.md"
DOC_PATH = f"src/content/docs/{PAGE_REL}"
PROOF_REL = "scripts/labs/proofs/cka-3.2-endpoints.json"
FINDINGS_REL = "docs/content-upgrade/reviews/2027-01-02-cka-module-3.2-findings.json"
REPO_SLUG = "kube-dojo/kube-dojo.github.io"

LESSON_TEXT = (
    "---\n"
    'title: "Module 3.2: Endpoints"\n'
    "slug: k8s/cka/part3-services-networking/module-3.2-endpoints\n"
    "---\n\n"
    "# Endpoints\n\n"
    "Short verified lesson text.\n"
)


def _sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _git(repo: Path, *args: str) -> str:
    proc = subprocess.run(
        ["git", "-C", str(repo), *args],
        capture_output=True,
        text=True,
        check=True,
    )
    return proc.stdout.strip()


class FakeGitHub:
    """Offline stand-in for GitHubClient."""

    def __init__(
        self,
        *,
        pr: dict[str, Any],
        runs: dict[int, dict[str, Any]],
        jobs: dict[int, list[dict[str, Any]]],
        comments: dict[int, dict[str, Any]],
        blobs: dict[tuple[str, str], bytes] | None = None,
    ) -> None:
        self.repo = REPO_SLUG
        self.pr = pr
        self.runs = runs
        self.jobs = jobs
        self.comments = comments
        self.blobs = blobs or {}

    def get_pr(self, pr_number: int) -> dict[str, Any]:
        if pr_number != self.pr["number"]:
            raise rsl.ProofError(f"PR #{pr_number} not found.")
        return self.pr

    def get_run(self, run_id: int) -> dict[str, Any]:
        if run_id not in self.runs:
            raise rsl.ProofError(f"Run {run_id} not found.")
        return self.runs[run_id]

    def get_run_jobs(self, run_id: int) -> list[dict[str, Any]]:
        if run_id not in self.jobs:
            raise rsl.ProofError(f"Jobs for run {run_id} not found.")
        return self.jobs[run_id]

    def get_issue_comment(self, comment_id: int) -> dict[str, Any]:
        if comment_id not in self.comments:
            raise rsl.ProofError(f"Comment {comment_id} not found.")
        return self.comments[comment_id]

    def get_blob(self, commit: str, rel_path: str) -> bytes:
        key = (commit, rel_path)
        if key not in self.blobs:
            raise rsl.ProofError(f"Blob {rel_path} at {commit} not found.")
        return self.blobs[key]


def _make_fixture(tmp_path: Path) -> dict[str, Any]:
    repo = tmp_path / "repo"
    repo.mkdir()
    _git(repo, "init", "-b", "main")
    _git(repo, "config", "user.email", "test@example.invalid")
    _git(repo, "config", "user.name", "Test")

    # Commit 1: base page + ledgers
    (repo / "src/content/docs/k8s/cka/part3-services-networking").mkdir(parents=True)
    (repo / "scripts/labs/proofs").mkdir(parents=True)
    (repo / "docs/content-upgrade/reviews").mkdir(parents=True)

    (repo / DOC_PATH).write_text("---\ntitle: Old\n---\nOld text.\n", encoding="utf-8")
    (repo / "docs/content-upgrade/page-reviews.json").write_text(
        json.dumps(
            {
                "schema": "kubedojo.page_reviews.v1",
                "pages": [
                    {
                        "path": "other/page.md",
                        "page_digest": "sha256:" + "0" * 64,
                        "disposition": "retain",
                        "reviewer_refs": ["https://example.invalid/r1"],
                        "evidence_refs": ["https://example.invalid/e1"],
                        "independent_statuses": {"page_presence": "pass"},
                    }
                ],
                "work": [],
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    (repo / "docs/content-upgrade/sweep-state.json").write_text(
        json.dumps(
            {
                "schema": "kubedojo.sweep.v1",
                "ticket": "#4964",
                "updated_at": "2027-01-02T06:35Z",
                "pages": [
                    {
                        "path": PAGE_REL,
                        "read_at": "2026-12-31T07:16Z",
                        "read_by": ["OpenAI"],
                        "repairs": ["#5172"],
                        "lab_run": None,
                        "rereview": "reviewed by GPT-6.2 Sol, needs rereview",
                        "findings": {
                            "not_judged": {"P1": 0, "P2": 2, "P3": 0},
                            "open": {"P1": 0, "P2": 0, "P3": 0},
                            "refuted": {"P1": 0, "P2": 0, "P3": 0},
                            "repaired": {"P1": 1, "P2": 0, "P3": 0},
                        },
                    }
                ],
            },
            indent=1,
            sort_keys=True,
        )
        + "\n",
        encoding="utf-8",
    )
    _git(repo, "add", ".")
    _git(repo, "commit", "-m", "base")
    base_sha = _git(repo, "rev-parse", "HEAD")

    # Commit 2 (on feature branch): exact reviewed PR head
    _git(repo, "checkout", "-b", "pr-5295")
    (repo / DOC_PATH).write_text(LESSON_TEXT, encoding="utf-8")
    page_sha256 = _sha256(LESSON_TEXT)
    proof_payload = {
        "schema": "kubedojo-lab-proof/1",
        "page": DOC_PATH,
        "page_sha256": page_sha256,
        "blocks": [{"n": 1, "run": "required"}, {"n": 2, "run": "required"}],
    }
    (repo / PROOF_REL).write_text(json.dumps(proof_payload, indent=2) + "\n", encoding="utf-8")
    _git(repo, "add", ".")
    _git(repo, "commit", "-m", "pr head")
    reviewed_sha = _git(repo, "rev-parse", "HEAD")

    # Commit 3 (on main): squash-merge commit with identical lesson & proof bytes
    _git(repo, "checkout", "main")
    (repo / PROOF_REL).parent.mkdir(parents=True, exist_ok=True)
    (repo / FINDINGS_REL).parent.mkdir(parents=True, exist_ok=True)
    (repo / DOC_PATH).write_text(LESSON_TEXT, encoding="utf-8")
    (repo / PROOF_REL).write_text(json.dumps(proof_payload, indent=2) + "\n", encoding="utf-8")
    _git(repo, "add", ".")
    _git(repo, "commit", "-m", "merge #5295")
    merge_sha = _git(repo, "rev-parse", "HEAD")

    # Write closing review outside repo (like task inputs)
    review_path = tmp_path / "kd-l51-cka32s-final2.result"
    review_payload = {
        "schema_version": "code-review-findings.v1",
        "findings": [],
        "overall": {
            "confidence": 0.95,
            "correctness": "correct",
            "review_complete": True,
            "explanation": (
                "SECURITY_VERDICT: PASS\n"
                "GOOD TO LEARN FROM — Clear lesson.\n"
                f"Checked at exact head {reviewed_sha}, page_sha256 {page_sha256}."
            ),
        },
    }
    review_path.write_text(json.dumps(review_payload), encoding="utf-8")

    # Write judged findings record inside repo under docs/content-upgrade/reviews/
    findings_path = repo / FINDINGS_REL
    findings_payload = {
        "schema": rsl.FINDINGS_SCHEMA,
        "path": PAGE_REL,
        "page_digest": f"sha256:{page_sha256}",
        "pull_request": 5295,
        "merge_commit": merge_sha,
        "old_findings": [
            {
                "id": "OLD-2",
                "priority": "P2",
                "summary": "HTTPS SNI warning missing",
                "verdict": "repaired",
                "evidence": "Lines 279-280 add TLS SNI warning.",
            },
            {
                "id": "OLD-3",
                "priority": "P2",
                "summary": "Old table overstated slice count",
                "verdict": "never_right",
                "evidence": "Matches https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/",
            },
        ],
        "unfound_old_findings": {"P1": 0, "P2": 0, "P3": 0, "note": "All found."},
        "closing_review_findings": [],
    }
    findings_path.write_text(json.dumps(findings_payload, indent=2) + "\n", encoding="utf-8")

    pr_comment_body = (
        "### Adversarial red-team review\n"
        f"head: {reviewed_sha}\n"
        "Reviewer family: google\n"
        "VERDICT: APPROVED\n"
        "Reviewer model: gemini-4-neon-high\n"
        "Task id: kd-l51-cka32s-final2\n"
        f"<!-- cf-verdict v1 sha={reviewed_sha} task=kd-l51-cka32s-final2 "
        "started=2027-01-02T08:34:35+00:00 verdict=APPROVED model=gemini-4-neon-high "
        "family=google review_mode=red_team effort=high -->"
    )
    pr_obj = {
        "number": 5295,
        "state": "MERGED",
        "title": "docs(cka): shorter endpoints",
        "url": f"https://github.com/{REPO_SLUG}/pull/5295",
        "mergeCommit": {"oid": merge_sha},
        "commits": [{"oid": reviewed_sha}],
        "comments": [
            {
                "url": f"https://github.com/{REPO_SLUG}/pull/5295#issuecomment-8302927850",
                "createdAt": "2027-01-02T08:39:39Z",
                "body": pr_comment_body,
            }
        ],
    }
    lab_run_id = 53269432536
    lab_job_id = 164966505298
    deploy_run_id = 53273492589
    look_comment_id = 8303037270
    gh = FakeGitHub(
        pr=pr_obj,
        runs={
            lab_run_id: {
                "id": lab_run_id,
                "name": "Lab proofs on kind",
                "path": ".github/workflows/lab-pilot.yml",
                "status": "completed",
                "conclusion": "success",
                "head_sha": reviewed_sha,
                "html_url": f"https://github.com/{REPO_SLUG}/actions/runs/{lab_run_id}",
                "updated_at": "2027-01-02T08:10:00Z",
            },
            deploy_run_id: {
                "id": deploy_run_id,
                "name": "Deploy to GitHub Pages",
                "path": ".github/workflows/deploy.yml",
                "status": "completed",
                "conclusion": "success",
                "head_sha": merge_sha,
                "html_url": f"https://github.com/{REPO_SLUG}/actions/runs/{deploy_run_id}",
                "updated_at": "2027-01-02T08:44:29Z",
            },
        },
        jobs={
            lab_run_id: [
                {
                    "id": lab_job_id,
                    "name": "Lab proofs on kind (shard 1 of 1)",
                    "status": "completed",
                    "conclusion": "success",
                    "html_url": f"https://github.com/{REPO_SLUG}/actions/runs/{lab_run_id}/job/{lab_job_id}",
                }
            ]
        },
        comments={
            look_comment_id: {
                "id": look_comment_id,
                "html_url": f"https://github.com/{REPO_SLUG}/issues/4964#issuecomment-{look_comment_id}",
                "body": (
                    "**CKA 3.2 is online** (#5295).\n"
                    "- Public page: https://kube-dojo.github.io/k8s/cka/part3-services-networking/module-3.2-endpoints/ "
                    "(opened at 1440 and 390 px after the deployment)\n"
                ),
            }
        },
    )
    kwargs = {
        "repo_root": repo,
        "page": DOC_PATH,
        "pr_number": 5295,
        "merge_commit": merge_sha,
        "closing_review": review_path,
        "lab_run": f"https://github.com/{REPO_SLUG}/actions/runs/{lab_run_id}/job/{lab_job_id}",
        "look_date": "2027-01-02",
        "look_sizes": "1440,390",
        "deploy_run": str(deploy_run_id),
        "look_ref": f"https://github.com/{REPO_SLUG}/issues/4964#issuecomment-{look_comment_id}",
        "findings": findings_path,
        "gh": gh,
    }
    return {
        "repo": repo,
        "base_sha": base_sha,
        "reviewed_sha": reviewed_sha,
        "merge_sha": merge_sha,
        "page_sha256": page_sha256,
        "review_path": review_path,
        "findings_path": findings_path,
        "gh": gh,
        "kwargs": kwargs,
    }


def test_records_both_files_honestly_without_claiming_source_acceptance(tmp_path: Path) -> None:
    fx = _make_fixture(tmp_path)
    result = rsl.record_short_lesson(**fx["kwargs"])

    page_reviews = json.loads((fx["repo"] / rsl.PAGE_REVIEWS_REL).read_text(encoding="utf-8"))
    assert len(page_reviews["pages"]) == 2
    assert page_reviews["pages"][0]["path"] == "other/page.md"
    row = page_reviews["pages"][1]
    assert row["path"] == PAGE_REL
    assert row["page_digest"] == f"sha256:{fx['page_sha256']}"
    assert row["disposition"] == "retain"
    assert row["independent_statuses"] == {
        "page_presence": "pass",
        "structural_checks": "pass",
        "technical_source": "unknown",
        "editorial_review": "pass",
        "lab_execution": "pass",
        "deployed_smoke": "pass",
    }
    assert "acceptance_refs" not in row
    assert "source_acceptance" not in row
    assert any("kubedojo.source_acceptance.v1" in ref for ref in row["evidence_refs"])

    sweep = json.loads((fx["repo"] / rsl.SWEEP_STATE_REL).read_text(encoding="utf-8"))
    entry = sweep["pages"][0]
    assert entry["path"] == PAGE_REL
    assert "rereview" not in entry
    assert entry["findings"] == {
        "not_judged": {"P1": 0, "P2": 0, "P3": 0},
        "open": {"P1": 0, "P2": 0, "P3": 0},
        "refuted": {"P1": 0, "P2": 1, "P3": 0},
        "repaired": {"P1": 1, "P2": 1, "P3": 0},
    }
    assert entry["read_by"] == ["Google", "OpenAI"]
    assert entry["read_at"] == "2027-01-02T08:39Z"
    assert entry["repairs"] == ["#5172", "#5295"]
    assert entry["lab_run"].endswith("/actions/runs/53269432536")
    assert result["page_digest"] == f"sha256:{fx['page_sha256']}"

    # Verify the repo's real coverage builder accepts the row honestly (not final-accepted)
    cov = build_coverage(fx["repo"], check_landed_rebinds=False)
    cov_row = next(p for p in cov["pages"] if p["path"] == PAGE_REL)
    assert cov_row["receipt_status"] == "current"
    assert cov_row["disposition"] == "retain"
    assert cov_row["acceptance_recorded"] is False
    assert cov_row["layers"]["page_presence"] == "pass"
    assert cov_row["layers"]["structural_checks"] == "pass"
    assert cov_row["layers"]["editorial_review"] == "pass"
    assert cov_row["layers"]["lab_execution"] == "pass"
    assert cov_row["layers"]["deployed_smoke"] == "pass"
    assert cov_row["layers"]["technical_source"] == "unknown"


def test_refuses_unmerged_pr(tmp_path: Path) -> None:
    fx = _make_fixture(tmp_path)
    fx["gh"].pr["state"] = "OPEN"
    with pytest.raises(rsl.ProofError, match="not merged"):
        rsl.record_short_lesson(**fx["kwargs"])


def test_refuses_wrong_merge_commit(tmp_path: Path) -> None:
    fx = _make_fixture(tmp_path)
    fx["kwargs"]["merge_commit"] = fx["base_sha"]
    with pytest.raises(rsl.ProofError, match="does not match pull request"):
        rsl.record_short_lesson(**fx["kwargs"])


def test_refuses_dirty_checkout_bytes_differing_from_merge(tmp_path: Path) -> None:
    fx = _make_fixture(tmp_path)
    (fx["repo"] / DOC_PATH).write_text(LESSON_TEXT + "\nUnsaved edit.\n", encoding="utf-8")
    with pytest.raises(rsl.ProofError, match="differ from merge commit"):
        rsl.record_short_lesson(**fx["kwargs"])


def test_refuses_missing_good_to_learn_from(tmp_path: Path) -> None:
    fx = _make_fixture(tmp_path)
    data = json.loads(fx["review_path"].read_text(encoding="utf-8"))
    data["overall"]["explanation"] = f"Checked at exact head {fx['reviewed_sha']}. Looks okay."
    fx["review_path"].write_text(json.dumps(data), encoding="utf-8")
    with pytest.raises(rsl.ProofError, match="GOOD TO LEARN FROM"):
        rsl.record_short_lesson(**fx["kwargs"])


def test_refuses_not_approved_pr_verdict(tmp_path: Path) -> None:
    fx = _make_fixture(tmp_path)
    fx["gh"].pr["comments"][0]["body"] = fx["gh"].pr["comments"][0]["body"].replace(
        "APPROVED", "CHANGES_REQUESTED"
    )
    with pytest.raises(rsl.ProofError, match="no APPROVED closing review comment"):
        rsl.record_short_lesson(**fx["kwargs"])


def test_refuses_when_reviewed_page_bytes_differ_from_merged_page(tmp_path: Path) -> None:
    fx = _make_fixture(tmp_path)
    # Point verdict comment and review explanation at base_sha (older text)
    old_sha = fx["base_sha"]
    fx["gh"].pr["comments"][0]["body"] = fx["gh"].pr["comments"][0]["body"].replace(
        fx["reviewed_sha"], old_sha
    )
    review_data = json.loads(fx["review_path"].read_text(encoding="utf-8"))
    review_data["overall"]["explanation"] = (
        f"SECURITY_VERDICT: PASS\nGOOD TO LEARN FROM\nChecked at exact head {old_sha}."
    )
    fx["review_path"].write_text(json.dumps(review_data), encoding="utf-8")
    with pytest.raises(rsl.ProofError, match="closing review read"):
        rsl.record_short_lesson(**fx["kwargs"])


def test_refuses_failed_lab_run(tmp_path: Path) -> None:
    fx = _make_fixture(tmp_path)
    fx["gh"].runs[53269432536]["conclusion"] = "failure"
    with pytest.raises(rsl.ProofError, match="Hosted lab run .* not green"):
        rsl.record_short_lesson(**fx["kwargs"])


def test_refuses_lab_run_on_different_lesson_text(tmp_path: Path) -> None:
    fx = _make_fixture(tmp_path)
    fx["gh"].runs[53269432536]["head_sha"] = fx["base_sha"]
    with pytest.raises(rsl.ProofError, match="different lesson text"):
        rsl.record_short_lesson(**fx["kwargs"])


def test_refuses_stale_lab_proof_binding(tmp_path: Path) -> None:
    fx = _make_fixture(tmp_path)
    proof = json.loads((fx["repo"] / PROOF_REL).read_text(encoding="utf-8"))
    proof["page_sha256"] = "f" * 64
    (fx["repo"] / PROOF_REL).write_text(json.dumps(proof), encoding="utf-8")
    with pytest.raises(rsl.ProofError, match="binds page SHA-256"):
        rsl.record_short_lesson(**fx["kwargs"])


def test_refuses_failed_deploy_run(tmp_path: Path) -> None:
    fx = _make_fixture(tmp_path)
    fx["gh"].runs[53273492589]["conclusion"] = "failure"
    with pytest.raises(rsl.ProofError, match="Deployment run .* not green"):
        rsl.record_short_lesson(**fx["kwargs"])


def test_refuses_deploy_run_predating_merge(tmp_path: Path) -> None:
    fx = _make_fixture(tmp_path)
    fx["gh"].runs[53273492589]["head_sha"] = fx["base_sha"]
    with pytest.raises(rsl.ProofError, match="does not include merge commit"):
        rsl.record_short_lesson(**fx["kwargs"])


def test_refuses_look_date_before_deploy(tmp_path: Path) -> None:
    fx = _make_fixture(tmp_path)
    fx["kwargs"]["look_date"] = "2027-01-01"
    with pytest.raises(rsl.ProofError, match="earlier than deployment run"):
        rsl.record_short_lesson(**fx["kwargs"])


def test_refuses_look_comment_missing_viewport_size(tmp_path: Path) -> None:
    fx = _make_fixture(tmp_path)
    fx["kwargs"]["look_sizes"] = "1440,390,768"
    with pytest.raises(rsl.ProofError, match="viewport width 768"):
        rsl.record_short_lesson(**fx["kwargs"])


def test_refuses_findings_dropping_prior_not_judged_count(tmp_path: Path) -> None:
    fx = _make_fixture(tmp_path)
    findings = json.loads(fx["findings_path"].read_text(encoding="utf-8"))
    findings["old_findings"].pop()  # leaves 1 of 2 prior P2 unaccounted
    fx["findings_path"].write_text(json.dumps(findings), encoding="utf-8")
    with pytest.raises(rsl.ProofError, match="does not account for prior sweep-state.json P2"):
        rsl.record_short_lesson(**fx["kwargs"])


def test_refuses_never_right_without_source_address(tmp_path: Path) -> None:
    fx = _make_fixture(tmp_path)
    findings = json.loads(fx["findings_path"].read_text(encoding="utf-8"))
    findings["old_findings"][1]["evidence"] = "Checked from memory, not a real fault."
    fx["findings_path"].write_text(json.dumps(findings), encoding="utf-8")
    with pytest.raises(rsl.ProofError, match="without a source address"):
        rsl.record_short_lesson(**fx["kwargs"])


def test_refuses_omitted_closing_review_finding(tmp_path: Path) -> None:
    fx = _make_fixture(tmp_path)
    review_data = json.loads(fx["review_path"].read_text(encoding="utf-8"))
    review_data["findings"] = [{"id": "F1", "priority": "P2", "title": "Blank Check vars"}]
    fx["review_path"].write_text(json.dumps(review_data), encoding="utf-8")
    with pytest.raises(rsl.ProofError, match="closing_review_findings .* do not match"):
        rsl.record_short_lesson(**fx["kwargs"])


def test_refuses_overwriting_accepted_page_in_page_reviews(tmp_path: Path) -> None:
    fx = _make_fixture(tmp_path)
    ledger_path = fx["repo"] / rsl.PAGE_REVIEWS_REL
    ledger = json.loads(ledger_path.read_text(encoding="utf-8"))
    ledger["pages"].append(
        {
            "path": PAGE_REL,
            "page_digest": f"sha256:{fx['page_sha256']}",
            "disposition": "retain",
            "reviewer_refs": ["ref"],
            "evidence_refs": ["ev"],
            "acceptance_refs": ["lead:accept"],
            "independent_statuses": {"technical_source": "pass"},
        }
    )
    ledger_path.write_text(json.dumps(ledger, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(rsl.ProofError, match="Refusing to overwrite already-accepted page"):
        rsl.record_short_lesson(**fx["kwargs"])


def test_cli_help_shows_example_and_cli_exits_2_on_missing_file(tmp_path: Path) -> None:
    help_proc = subprocess.run(
        [sys.executable, "scripts/quality/record_short_lesson.py", "--help"],
        capture_output=True,
        text=True,
        check=True,
    )
    assert "Example:" in help_proc.stdout
    assert "--closing-review" in help_proc.stdout

    bad_proc = subprocess.run(
        [
            sys.executable,
            "scripts/quality/record_short_lesson.py",
            "--repo-root",
            str(tmp_path),
            "--page",
            DOC_PATH,
            "--pr",
            "5295",
            "--merge-commit",
            "not-a-sha",
            "--closing-review",
            str(tmp_path / "missing.result"),
            "--lab-run",
            "53269432536",
            "--look-date",
            "2027-01-02",
            "--look-sizes",
            "1440,390",
            "--deploy-run",
            "53273492589",
            "--look-ref",
            f"https://github.com/{REPO_SLUG}/issues/4964#issuecomment-1",
            "--findings",
            str(tmp_path / "missing.json"),
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    assert bad_proc.returncode == 2
    assert bad_proc.stderr.startswith("Refused:")
