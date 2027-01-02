"""Shared lab-proof harness (scripts/labs/lab_proof.py, kube-dojo #4155).

Each test runs the harness on a committed fixture lab under scripts/labs/fixtures/
(the same fixtures the hosted controls in .github/workflows/lab-pilot.yml run)
and names the defect class it guards against.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HARNESS = ROOT / "scripts" / "labs" / "lab_proof.py"
FIXTURES = ROOT / "scripts" / "labs" / "fixtures"


def _harness(tmp_path: Path, *args: str) -> subprocess.CompletedProcess[str]:
    env = {k: v for k, v in os.environ.items() if k != "GITHUB_STEP_SUMMARY"}
    env.update(LC_ALL="C", TMPDIR=str(tmp_path))
    return subprocess.run(
        [sys.executable, "-I", str(HARNESS), *args],
        capture_output=True,
        text=True,
        env=env,
        timeout=120,
        check=False,
    )


def test_failed_and_list_that_errexit_and_err_traps_miss_fails_the_proof(
    tmp_path: Path,
) -> None:
    # Defect class: a command before the last && fails; the list exits 1, but
    # neither errexit nor an ERR trap fires, so a trap-based proof stays green.
    result = _harness(
        tmp_path, "run", str(FIXTURES / "failed-and-list.json"), str(tmp_path / "run")
    )
    assert result.returncode == 1, result.stdout + result.stderr
    assert "FAIL: block 2: statement 1 (page line 20) exited 1" in result.stdout
    assert (
        "| 3 | Task 2: Runs only after Task 1 passes | 28 | 0/1 | NOT RUN |"
        in result.stdout
    )


def test_failure_masked_by_a_later_successful_command_fails_the_proof(
    tmp_path: Path,
) -> None:
    # Defect class: `false && echo unreachable; echo later-pass` makes the block
    # exit 0, so a proof that reads only each block's exit status stays green.
    result = _harness(
        tmp_path,
        "run",
        str(FIXTURES / "masked-later-command.json"),
        str(tmp_path / "run"),
    )
    assert result.returncode == 1, result.stdout + result.stderr
    assert (
        "FAIL: block 2: statement 1 (page line 18) exited 1: false && echo unreachable;"
        in result.stdout
    )
    assert (
        "| 2 | Task 1: A step that fails before a later success | 18 | 1/2 | FAIL |"
        in result.stdout
    )


def test_missing_required_block_fails_before_anything_runs(tmp_path: Path) -> None:
    # Defect class: a required block the proof lists is not on the page, so a
    # proof could pass while a lab step it claims was never executed.
    proof = json.loads((FIXTURES / "positive.json").read_text(encoding="utf-8"))
    cleanup = proof["blocks"][-1]
    proof["blocks"].append(
        dict(cleanup, n=len(proof["blocks"]) + 1, line=cleanup["line"] + 10)
    )
    path = tmp_path / "missing-block.json"
    path.write_text(json.dumps(proof), encoding="utf-8")
    result = _harness(tmp_path, "run", str(path), str(tmp_path / "run"))
    assert result.returncode == 2, result.stdout + result.stderr
    assert (
        "block 6 ('Cleanup', line 65) is missing: the page has 5 fenced blocks"
        in result.stderr
    )
    assert not (tmp_path / "run").exists()


def test_install_proof_passes_without_installing_anything_unless_a_precondition_holds(
    tmp_path: Path,
) -> None:
    """Defect class: an install proof passes without installing anything.

    An idempotent install exits 0 and the package is there afterwards whether
    or not the runner image already shipped it, so the block's exit status and
    a post-install verify cannot tell a real install from a no-op. A declared
    precondition ("absent before the block") must fail the proof instead.
    """
    tool = tmp_path / "opt" / "tool"
    page = tmp_path / "lab.md"
    page.write_text(
        "# Install fixture\n\n## Hands-On Exercise\n\n### Task 1: Install the tool\n\n"
        f"```bash\nmkdir -p '{tool}' && echo 'Setting up tool'\n```\n",
        encoding="utf-8",
    )
    skeleton = _harness(tmp_path, "--root", str(tmp_path), "inventory", str(page))
    assert skeleton.returncode == 0, skeleton.stderr
    proof = json.loads(skeleton.stdout)
    proof["blocks"][0].update(
        preconditions=[f"test ! -e '{tool}'"],
        expect_output=["Setting up tool"],
        verify=[f"test -d '{tool}'"],
    )
    path = tmp_path / "install.json"
    path.write_text(json.dumps(proof), encoding="utf-8")

    first = _harness(
        tmp_path, "--root", str(tmp_path), "run", str(path), str(tmp_path / "run1")
    )
    assert first.returncode == 0, first.stdout + first.stderr
    assert "| Result | **PASS** |" in first.stdout

    # The tool is now present, as on a runner image that ships it.
    second = _harness(
        tmp_path, "--root", str(tmp_path), "run", str(path), str(tmp_path / "run2")
    )
    assert second.returncode == 1, second.stdout + second.stderr
    assert (
        f"FAIL: block 1: precondition 1 exited 1, so the block did not run: test ! -e '{tool}'"
        in second.stdout
    )
    assert "| 1 | Task 1: Install the tool | 8 | 0/1 | FAIL |" in second.stdout
    assert not (tmp_path / "run2" / "out" / "b1s1.stdout").exists()
    assert not (tmp_path / "run2" / "out" / "b1s1.stderr").exists()


def test_positive_fixture_passes_with_shell_state_and_expected_failure(
    tmp_path: Path,
) -> None:
    # Defect class: a harness that loses shell state between blocks or treats a
    # declared, text-checked expected failure as a lab failure rejects good labs.
    result = _harness(
        tmp_path, "run", str(FIXTURES / "positive.json"), str(tmp_path / "run")
    )
    assert result.returncode == 0, result.stdout + result.stderr
    assert "| Result | **PASS** |" in result.stdout
    assert "| Statements finished | 13 of 13 |" in result.stdout
    assert (tmp_path / "run" / "summary.md").read_text(
        encoding="utf-8"
    ) in result.stdout


def test_lab_record_splits_stdout_and_stderr_per_statement(tmp_path: Path) -> None:
    """A stream claim could otherwise cite stderr or a different command's stdout."""
    page = tmp_path / "lab.md"
    page.write_text(
        "# Stream fixture\n\n## Hands-On Exercise\n\n"
        "```bash\nprintf 'first stdout\\n'\nprintf 'second stderr\\n' >&2\n```\n",
        encoding="utf-8",
    )
    args = ("--root", str(tmp_path))
    result = _harness(tmp_path, *args, "inventory", str(page))
    assert result.returncode == 0, result.stderr
    proof = tmp_path / "lab.json"
    proof.write_text(result.stdout)
    context = tmp_path / "context.json"
    context.write_text("{}")
    work = tmp_path / "run"
    result = _harness(tmp_path, *args, "run", str(proof), str(work), "--record-context", str(context))
    assert result.returncode == 0, result.stderr
    record = work / "record"
    first = json.loads((record / "b1s1.json").read_bytes())
    second = json.loads((record / "b1s2.json").read_bytes())
    assert first["stdout"]["text"] == "first stdout\n"
    assert first["stderr"]["text"] == ""
    assert second["stdout"]["text"] == ""
    assert second["stderr"]["text"] == "second stderr\n"
    assert first["exit_status"] == second["exit_status"] == 0


def test_wrong_command_that_exits_zero_fails_verify_and_stops_later_blocks(
    tmp_path: Path,
) -> None:
    """Defect class: a wrong command exits 0 with the wrong state, so exit-code-only checks stay green."""
    page = tmp_path / "lab.md"
    page.write_text(
        "# Wrong-result fixture\n\n## Hands-On Exercise\n\n"
        "### Task 1: Write the selector\n\n"
        "```bash\nprintf 'app=broken-ap\\n' > selector.txt\n```\n\n"
        "### Task 2: Runs only after Task 1 passes\n\n"
        "```bash\necho 'task 2 ran'\n```\n",
        encoding="utf-8",
    )
    skeleton = _harness(tmp_path, "--root", str(tmp_path), "inventory", str(page))
    assert skeleton.returncode == 0, skeleton.stderr
    proof = json.loads(skeleton.stdout)
    proof["blocks"][0]["verify"] = ["[[ $(<selector.txt) == app=broken-app ]]"]
    path = tmp_path / "wrong-result.json"
    path.write_text(json.dumps(proof), encoding="utf-8")

    result = _harness(
        tmp_path, "--root", str(tmp_path), "run", str(path), str(tmp_path / "run")
    )
    assert result.returncode == 1, result.stdout + result.stderr
    assert "FAIL: block 1: verify 1 exited 1:" in result.stdout
    assert "| 2 | Task 2: Runs only after Task 1 passes | 14 | 0/1 | NOT RUN |" in result.stdout
