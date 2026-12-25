"""scripts/ci/side_by_side.sh, which runs several required checks inside one workflow step."""

from __future__ import annotations

import subprocess
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "ci" / "side_by_side.sh"


def _run(*args: str, cwd: Path | None = None) -> subprocess.CompletedProcess[str]:
    return subprocess.run(["bash", str(SCRIPT), *args], check=False, capture_output=True, text=True, timeout=60, cwd=cwd)


def test_the_checks_run_at_the_same_time(tmp_path):
    """Defect class: the checks run one after another. Each of these two waits for the other's message."""
    subprocess.run(["mkfifo", "a", "b"], cwd=tmp_path, check=True)
    result = _run("one", "echo hi > a; read -r x < b", "two", "read -r x < a; echo hi > b", cwd=tmp_path)
    assert result.returncode == 0, result.stdout + result.stderr


@pytest.mark.parametrize("bad", ["exit 3", "false | cat", "false; true", "kill -9 $$", "no-such-command"])
@pytest.mark.parametrize("position", [0, 1, 2])
def test_one_failing_check_fails_the_step_and_the_others_still_report(bad, position):
    """Defect class: a failed or killed check is lost behind a check that ends well."""
    checks = [["good one", "echo out-1"], ["good/two (a, b)", "echo out-2 >&2"]]
    checks.insert(position, ["bad", bad])
    result = _run(*(part for check in checks for part in check))
    assert result.returncode == 1
    assert "FAILED: bad" in result.stdout
    assert result.stdout.count("FAILED:") == 1
    assert "out-1" in result.stdout and "out-2" in result.stdout


@pytest.mark.parametrize("args", [(), ("name without a command",), ("one", "true", "two")])
def test_a_wrong_call_fails(args):
    """Defect class: a check without a command is dropped and the step stays green."""
    assert _run(*args).returncode == 2
