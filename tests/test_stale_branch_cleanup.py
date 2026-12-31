"""Safety checks for the scheduled and manual stale branch report."""

import shlex
from pathlib import Path

import yaml


def _workflow():
    path = Path(__file__).resolve().parents[1] / ".github/workflows/stale-branch-cleanup.yml"
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def test_cleanup_cannot_write_repository_or_pull_requests():
    workflow = _workflow()
    assert workflow["permissions"] == {}
    assert workflow["jobs"]["cleanup"]["permissions"] == {
        "contents": "read",
        "pull-requests": "read",
    }


def test_cleanup_cannot_omit_dry_run_on_either_trigger():
    workflow = _workflow()
    triggers = workflow.get("on", workflow.get(True))
    assert set(triggers) == {"schedule", "workflow_dispatch"}
    assert not triggers["workflow_dispatch"]

    steps = workflow["jobs"]["cleanup"]["steps"]
    commands = [
        shlex.split(line)
        for step in steps
        for line in step.get("run", "").splitlines()
        if "lu_machinery.hygiene.remote_branch_cleanup" in line
    ]
    assert len(commands) == 1
    assert {"--dry-run", "--require-closed-pr"} <= set(commands[0])
