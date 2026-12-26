"""The frozen list of old lint findings may only shrink (#4882).

ESLint itself fails on a finding that is not in the list and on a row that no
longer matches. It cannot see that a change added rows to the list, for example
with ``--suppress-all``; compare the list with the first parent commit. For Python,
exercise the shared ratchet with the project's pre-commit arguments and rules.
"""

import json
import shlex
import shutil
import subprocess
import sys
from pathlib import Path

import pytest
import yaml

REPO_ROOT = Path(__file__).resolve().parents[1]
ESLINT_BASELINE = "scripts/quality/eslint_baseline.json"
RUFF_BASELINE = "scripts/quality/ruff_baseline.json"


def grown_rows(previous: dict, current: dict) -> list[str]:
    """Rows of ``current`` that freeze more findings than ``previous`` did."""
    return [
        f"{path}: {rule} {previous.get(path, {}).get(rule, {}).get('count', 0)} -> {row['count']}"
        for path, rules in sorted(current.items())
        for rule, row in sorted(rules.items())
        if row["count"] > previous.get(path, {}).get(rule, {}).get("count", 0)
    ]


def _git(*args: str, cwd: Path = REPO_ROOT) -> str:
    return subprocess.run(
        ["git", *args], cwd=cwd, capture_output=True, text=True, check=True, timeout=30,
    ).stdout


def test_eslint_list_does_not_hide_new_findings():
    """Catches a change that freezes its own new ESLint finding instead of fixing it."""
    current = json.loads((REPO_ROOT / ESLINT_BASELINE).read_text(encoding="utf-8"))
    # In CI the first parent of the merge commit is the base branch. Without that
    # parent (a depth-1 checkout) git fails here: unknown is not a pass.
    if not _git("ls-tree", "--name-only", "HEAD^1", "--", ESLINT_BASELINE).strip():
        return  # The change that introduces the list has nothing to compare with.
    assert grown_rows(json.loads(_git("show", f"HEAD^1:{ESLINT_BASELINE}")), current) == []


def test_grown_rows_reports_a_new_file_a_new_rule_and_a_higher_count():
    """Catches a comparison that lets one of the three ways of growing pass."""
    previous = {"a.ts": {"r1": {"count": 2}}, "b.ts": {"r1": {"count": 1}}}
    assert grown_rows(previous, {"a.ts": {"r1": {"count": 1}}}) == []
    current = {"a.ts": {"r1": {"count": 3}, "r2": {"count": 1}}, "c.ts": {"r1": {"count": 1}}}
    assert grown_rows(previous, current) == ["a.ts: r1 2 -> 3", "a.ts: r2 0 -> 1", "c.ts: r1 0 -> 1"]


def _ruff(root: Path, *args: str) -> subprocess.CompletedProcess[str]:
    config = yaml.safe_load((REPO_ROOT / ".pre-commit-config.yaml").read_text(encoding="utf-8"))
    (hook,) = [h for repo in config["repos"] for h in repo["hooks"] if h["id"] == "ruff-ratchet"]
    return subprocess.run(
        [sys.executable, *shlex.split(hook["entry"])[1:], *args],
        cwd=root, capture_output=True, text=True, timeout=30,
    )


@pytest.fixture
def project(tmp_path: Path) -> Path:
    _git("init", "-q", cwd=tmp_path)
    shutil.copy(REPO_ROOT / "pyproject.toml", tmp_path)
    (tmp_path / "example.py").write_text("print(missing)\n", encoding="utf-8")
    freeze = _ruff(tmp_path, "--write-baseline", "--allow-initial-write")
    assert freeze.returncode == 0, freeze.stderr
    return tmp_path


def _record_main(root: Path) -> None:
    _git("add", RUFF_BASELINE, "example.py", "pyproject.toml", cwd=root)
    _git("-c", "user.name=Test", "-c", "user.email=test@example.org", "commit", "-m", "base", cwd=root)
    _git("update-ref", "refs/remotes/origin/main", "HEAD", cwd=root)


@pytest.mark.parametrize(("code", "source"), [
    ("F821", "print(undefined)\n"),
    ("DTZ005", "from datetime import datetime\nprint(datetime.now())\n"),
])
def test_ruff_rejects_new_bug_in_baselined_file(project: Path, code: str, source: str):
    with (project / "example.py").open("a", encoding="utf-8") as file:
        file.write(source)
    result = _ruff(project)
    assert result.returncode == 1 and code in result.stderr, result.stderr


def test_ruff_accepts_pruning_a_fixed_finding(project: Path):
    _record_main(project)
    (project / "example.py").write_text("print(1)\n", encoding="utf-8")
    assert _ruff(project).returncode == 1  # stale row
    prune = _ruff(project, "--write-baseline")
    assert prune.returncode == 0, prune.stderr
    assert json.loads((project / RUFF_BASELINE).read_text(encoding="utf-8"))["entries"] == []
    assert _ruff(project).returncode == 0


def test_ruff_rejects_growing_baseline_even_when_it_matches_source(project: Path):
    baseline = project / RUFF_BASELINE
    source = project / "example.py"
    bug = source.read_bytes()
    grown = baseline.read_bytes()
    source.write_text("print(1)\n", encoding="utf-8")
    assert _ruff(project, "--write-baseline").returncode == 0
    _record_main(project)
    source.write_bytes(bug)
    baseline.write_bytes(grown)
    result = _ruff(project)
    assert result.returncode == 1 and "origin/main" in result.stderr, result.stderr
