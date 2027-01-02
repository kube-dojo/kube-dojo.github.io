"""Guard the Actions dispatch contract for hosted lab proofs."""

from pathlib import Path

import pytest
import yaml


@pytest.fixture
def workflow():
    path = Path(__file__).resolve().parents[1] / ".github/workflows/lab-pilot.yml"
    # Keep the Actions key "on" as a string.
    return yaml.load(path.read_text(), Loader=yaml.BaseLoader)


@pytest.mark.parametrize(("name", "default", "other"), [
    ("runner", "ubuntu-24.04", "ubuntu-26.04"),
    ("proofs", "all", "linux"),
])
def test_dispatch_preserves_defaults_and_limits_choices(workflow, name, default, other):
    field = workflow["on"]["workflow_dispatch"]["inputs"][name]
    assert field["type"] == "choice"
    assert field["default"] == default
    assert field["options"] == [default, other]


def test_shell_reads_inputs_from_env_without_expression_interpolation(workflow):
    for job in workflow["jobs"].values():
        for step in job["steps"]:
            assert "${{" not in step.get("run", ""), step["name"]
    lab = workflow["jobs"]["lab"]
    assert lab["env"]["LAB_RUNNER"] == lab["runs-on"]
    assert "inputs.runner" in lab["runs-on"]
    assert "inputs.proofs" in lab["env"]["PROOFS"]


def test_dispatch_control_and_select_outputs_cover_only_harness_proofs(workflow):
    """Defect class: stale dispatch controls or select outputs linger in the workflow contract."""
    control = workflow["on"]["workflow_dispatch"]["inputs"]["control"]
    assert control["type"] == "choice"
    assert control["default"] == "none"
    assert control["options"] == [
        "none",
        "harness-failed-and-list",
        "harness-masked-later-command",
        "harness-positive",
    ]
    assert set(workflow["jobs"]["select"]["outputs"]) == {"proofs", "shards"}
