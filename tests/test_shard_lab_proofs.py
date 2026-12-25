"""Sharing of the lab proofs between the jobs of lab-pilot.yml (scripts/labs/shard_proofs.py)."""

from __future__ import annotations

import subprocess
import sys
from collections import Counter
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "labs" / "shard_proofs.py"
FIXTURE = "scripts/labs/fixtures/positive.json"
PROOFS = [FIXTURE, *(path.relative_to(ROOT).as_posix() for path in (ROOT / "scripts/labs/proofs").glob("*.json"))]
NEW = [FIXTURE, *(f"scripts/labs/proofs/new-{n}.json" for n in range(3))]


def _run(shard: int, shards: int, proofs: list[str], *flags: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, "-I", str(SCRIPT), "--shard", str(shard), "--shards", str(shards), *flags, *proofs],
        check=False, capture_output=True, text=True, timeout=60,
    )


@pytest.mark.parametrize("flags", [(), ("--pilot",)])
@pytest.mark.parametrize(("proofs", "shards"), [(PROOFS, 10), (PROOFS, 4), (PROOFS, 1), (NEW, 3), ([FIXTURE], 1)])
def test_every_proof_runs_in_exactly_one_job(proofs, shards, flags):
    """Defect class: a proof that no job runs, or a job without work, while every job is green.

    Each job lists the files in its own order here, as a different locale could on a runner.
    """
    ran = Counter()
    for shard in range(1, shards + 1):
        result = _run(shard, shards, proofs[shard:] + proofs[:shard], *flags)
        assert result.returncode == 0, result.stderr
        assert result.stdout.splitlines()
        ran.update(result.stdout.splitlines())
    assert ran == Counter(proofs)


@pytest.mark.parametrize(("shard", "shards", "proofs"), [(0, 4, PROOFS), (5, 4, PROOFS), (2, 2, [FIXTURE])])
def test_a_job_that_would_run_nothing_fails(shard, shards, proofs):
    """Defect class: a wrong job number, or more jobs than proofs, gives a green job that proved nothing."""
    result = _run(shard, shards, proofs)
    assert result.returncode != 0
    assert result.stdout == ""
