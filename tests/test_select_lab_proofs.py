"""Selection of the lab proofs a pull request affects (scripts/labs/select_proofs.py, #4869).

Each test runs the script on a small Git repository. Without the job outputs
the workflow runs every proof, so {} below means "every proof".
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "labs" / "select_proofs.py"
PROOFS = "scripts/labs/proofs/"
FIXTURE = "scripts/labs/fixtures/positive.json"
PILOT_SCRIPT = "scripts/labs/cka-5.1-methodology.sh"
PILOT_PAGE = "src/content/docs/k8s/cka/part5-troubleshooting/module-5.1-methodology.md"


def _git(repo: Path, *args: str) -> str:
    identity = ("-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false")
    return subprocess.run(
        ["git", *identity, *args], cwd=repo, check=True, capture_output=True, text=True
    ).stdout.strip()


def _commit(repo: Path, *names: str) -> str:
    for name in names:
        path = repo / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text((path.read_text() if path.exists() else "") + "x\n")
    _git(repo, "add", "-A")
    _git(repo, "commit", "-qm", "change")
    return _git(repo, "rev-parse", "HEAD")


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    repo = tmp_path / "repo"
    repo.mkdir()
    _git(repo, "init", "-qb", "main")
    _commit(repo, FIXTURE, PILOT_SCRIPT, PILOT_PAGE, *(f"{PROOFS}{n}.json" for n in "abcdefghijk"))
    _git(repo, "checkout", "-qb", "pr")
    return repo


def _run(repo: Path, tmp_path: Path, head: str, base: str = "main") -> tuple[dict, str]:
    output, summary = tmp_path / "output", tmp_path / "summary"
    output.touch()
    env = {**os.environ, "GITHUB_OUTPUT": str(output), "GITHUB_STEP_SUMMARY": str(summary)}
    subprocess.run(
        [sys.executable, "-I", str(SCRIPT), "--base", base, "--head", head],
        cwd=repo, env=env, check=True, capture_output=True, timeout=60,
    )
    pairs = (line.split("=", 1) for line in output.read_text().splitlines())
    return {key: json.loads(value) for key, value in pairs}, summary.read_text()


@pytest.mark.parametrize(
    ("changed", "shards"), [("c", [1]), ("bd", [1, 2]), ("abcdefghijk", list(range(1, 11)))]
)
def test_every_changed_proof_is_selected_with_the_control(repo, tmp_path, changed, shards):
    """Defect class: a changed proof is left out, so its lab looks green without a run."""
    wanted = [f"{PROOFS}{n}.json" for n in changed]
    outputs, summary = _run(repo, tmp_path, _commit(repo, *wanted))
    assert outputs == {"proofs": [FIXTURE, *wanted], "shards": shards, "pilot": False}
    assert all(f"`{name}`: the pull request changed" in summary for name in wanted)


def test_a_proof_that_only_main_changed_is_not_selected(repo, tmp_path):
    """Defect class: main's own changes, before or after a merge into the branch, count as the pull request's."""
    _commit(repo, f"{PROOFS}a.json")
    _git(repo, "checkout", "-q", "main")
    _commit(repo, f"{PROOFS}b.json", "scripts/labs/lab_proof.py")
    _git(repo, "checkout", "-q", "pr")
    _git(repo, "merge", "-q", "--no-edit", "main")
    head = _git(repo, "rev-parse", "HEAD")
    _git(repo, "checkout", "-q", "main")
    _commit(repo, f"{PROOFS}c.json")
    outputs, _ = _run(repo, tmp_path, head)
    assert outputs["proofs"] == [FIXTURE, f"{PROOFS}a.json"]


def test_a_renamed_proof_runs_and_a_deleted_one_does_not(repo, tmp_path):
    """Defect class: a rename hides the new proof, or a deleted file is handed to the harness."""
    _git(repo, "mv", f"{PROOFS}a.json", f"{PROOFS}new.json")
    _git(repo, "rm", "-q", f"{PROOFS}b.json")
    outputs, _ = _run(repo, tmp_path, _commit(repo))
    assert outputs["proofs"] == [FIXTURE, f"{PROOFS}new.json"]


@pytest.mark.parametrize("name", [PILOT_SCRIPT, PILOT_PAGE])
def test_the_pilot_runs_when_its_script_or_page_changed(repo, tmp_path, name):
    """Defect class: a change to the CKA 5.1 lab does not start the pilot."""
    outputs, _ = _run(repo, tmp_path, _commit(repo, name))
    assert outputs == {"proofs": [FIXTURE], "shards": [1], "pilot": True}


@pytest.mark.parametrize("name", [
    ".github/workflows/lab-pilot.yml", "scripts/labs/lab_proof.py", "scripts/labs/select_proofs.py",
    "scripts/labs/shard_proofs.py",
    "scripts/labs/fixtures/positive.md", f"{PROOFS}nested/a.json", f"{PROOFS}Odd name.json",
])
def test_a_shared_or_unknown_lab_file_selects_every_proof(repo, tmp_path, name):
    """Defect class: a change that can break any proof runs only some of them."""
    outputs, summary = _run(repo, tmp_path, _commit(repo, f"{PROOFS}a.json", name))
    assert outputs == {}
    assert name in summary


def test_a_shared_file_renamed_to_a_proof_selects_every_proof(repo, tmp_path):
    """Defect class: rename detection hides that a fixture or the harness is gone."""
    _git(repo, "mv", FIXTURE, f"{PROOFS}z.json")
    assert _run(repo, tmp_path, _commit(repo))[0] == {}


@pytest.mark.parametrize(
    "case", ["missing head", "missing base", "unrelated history", "two merge bases", "no changes"]
)
def test_an_unreadable_change_list_selects_every_proof(repo, tmp_path, case):
    """Defect class: an error or an empty answer from Git narrows the run."""
    head, base = _commit(repo, f"{PROOFS}a.json"), "main"
    if case == "missing head":
        head = "0" * 40
    elif case == "missing base":
        base = "origin/main"
    elif case == "unrelated history":
        _git(repo, "checkout", "-q", "--orphan", "other")
        head = _commit(repo, f"{PROOFS}a.json")
    elif case == "two merge bases":
        own = head
        _git(repo, "checkout", "-q", "main")
        _commit(repo, f"{PROOFS}b.json")
        _git(repo, "checkout", "-q", "pr")
        _git(repo, "merge", "-q", "--no-edit", "main")
        head = _git(repo, "rev-parse", "HEAD")
        _git(repo, "checkout", "-q", "main")
        _git(repo, "merge", "-q", "--no-edit", own)
    else:
        head = "main"
    outputs, summary = _run(repo, tmp_path, head, base)
    assert outputs == {}
    assert "Every lab proof and the CKA 5.1 pilot" in summary
