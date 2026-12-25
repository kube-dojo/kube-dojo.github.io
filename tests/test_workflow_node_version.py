"""Node version pin tests across GitHub Actions workflows (machinery#2500).

Ensures all workflows that set up Node.js read one shared exact version from
``.node-version`` at or above the Node 22.24.0 security release, with no
inline ``node-version`` override or divergent version file.
"""

from __future__ import annotations

import re
import shutil
from pathlib import Path
from typing import Any

import pytest
import yaml

REPO_ROOT = Path(__file__).resolve().parents[1]
NODE_VERSION_FILE = ".node-version"
# Minimum Node version in the 22.x line carrying the Nov/Dec 2026 security fixes.
MIN_NODE_VERSION: tuple[int, int, int] = (22, 24, 0)
_EXACT_SEMVER_RE = re.compile(r"^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$")


def parse_exact_node_version(raw: str) -> tuple[int, int, int] | None:
    """Parse an exact ``MAJOR.MINOR.PATCH`` Node version string, or return None."""
    match = _EXACT_SEMVER_RE.match(raw.strip())
    if not match:
        return None
    return (int(match.group(1)), int(match.group(2)), int(match.group(3)))


def _iter_workflow_steps(doc: dict[Any, Any]) -> list[tuple[str, dict[Any, Any]]]:
    jobs = doc.get("jobs")
    if not isinstance(jobs, dict):
        return []
    found: list[tuple[str, dict[Any, Any]]] = []
    for job_id, job in jobs.items():
        if not isinstance(job, dict):
            continue
        steps = job.get("steps")
        if not isinstance(steps, list):
            continue
        for step in steps:
            if not isinstance(step, dict):
                continue
            parallel = step.get("parallel")
            if isinstance(parallel, list):
                for sub in parallel:
                    if isinstance(sub, dict):
                        found.append((str(job_id), sub))
            else:
                found.append((str(job_id), step))
    return found


def find_node_version_violations(repo_root: Path) -> list[str]:
    """Return violations for the shared ``.node-version`` file and all workflows."""
    violations: list[str] = []

    version_path = repo_root / NODE_VERSION_FILE
    if not version_path.is_file():
        violations.append(f"{NODE_VERSION_FILE}: file is missing")
        shared_version: tuple[int, int, int] | None = None
    else:
        raw_version = version_path.read_text(encoding="utf-8").strip()
        shared_version = parse_exact_node_version(raw_version)
        if shared_version is None:
            violations.append(
                f"{NODE_VERSION_FILE}: expected exact MAJOR.MINOR.PATCH, got {raw_version!r}"
            )
        elif shared_version < MIN_NODE_VERSION:
            min_str = ".".join(str(part) for part in MIN_NODE_VERSION)
            violations.append(
                f"{NODE_VERSION_FILE}: version {raw_version!r} is older than "
                f"minimum security release {min_str}"
            )

    workflows_dir = repo_root / ".github" / "workflows"
    workflow_files = sorted(
        p for p in workflows_dir.iterdir() if p.is_file() and p.suffix in {".yml", ".yaml"}
    )
    setup_node_count = 0

    for wf_path in workflow_files:
        doc = yaml.safe_load(wf_path.read_text(encoding="utf-8"))
        if not isinstance(doc, dict):
            violations.append(f"{wf_path.name}: workflow YAML must parse to a mapping")
            continue
        for job_id, step in _iter_workflow_steps(doc):
            uses = step.get("uses")
            if not isinstance(uses, str) or not uses.startswith("actions/setup-node@"):
                continue
            setup_node_count += 1
            step_label = f"{wf_path.name} (job {job_id})"
            with_cfg = step.get("with")
            if not isinstance(with_cfg, dict):
                violations.append(f"{step_label}: setup-node step missing 'with:' mapping")
                continue

            if "node-version" in with_cfg:
                pinned = str(with_cfg["node-version"])
                parsed = parse_exact_node_version(pinned)
                if parsed is not None and parsed < MIN_NODE_VERSION:
                    min_str = ".".join(str(part) for part in MIN_NODE_VERSION)
                    violations.append(
                        f"{step_label}: inline node-version {pinned!r} is older than "
                        f"{min_str}; use node-version-file: {NODE_VERSION_FILE}"
                    )
                else:
                    violations.append(
                        f"{step_label}: inline node-version {pinned!r} overrides "
                        f"shared {NODE_VERSION_FILE}"
                    )

            version_file = with_cfg.get("node-version-file")
            if not isinstance(version_file, str) or version_file.strip() != NODE_VERSION_FILE:
                violations.append(
                    f"{step_label}: expected node-version-file: {NODE_VERSION_FILE!r}, "
                    f"got {version_file!r}"
                )

    if setup_node_count == 0:
        violations.append("no actions/setup-node steps found in .github/workflows")

    return violations


def _copy_workflows_tree(tmp_path: Path) -> Path:
    dest_wf = tmp_path / ".github" / "workflows"
    shutil.copytree(REPO_ROOT / ".github" / "workflows", dest_wf)
    src_ver = REPO_ROOT / NODE_VERSION_FILE
    if src_ver.is_file():
        shutil.copy2(src_ver, tmp_path / NODE_VERSION_FILE)
    return tmp_path


def test_all_workflows_use_shared_node_version_at_or_above_security_floor() -> None:
    """Defect class: a workflow pins an older Node 22 release (missing security
    fixes) or diverges from the shared .node-version file."""
    assert find_node_version_violations(REPO_ROOT) == []
    version = parse_exact_node_version(
        (REPO_ROOT / NODE_VERSION_FILE).read_text(encoding="utf-8")
    )
    assert version is not None and version >= MIN_NODE_VERSION


@pytest.mark.parametrize(
    ("workflow_name", "old_line", "new_line", "expected_fragment"),
    [
        (
            "vitest-check.yml",
            "node-version-file: .node-version",
            "node-version: '22.23.4'",
            "older than 22.24.0",
        ),
        (
            "deploy.yml",
            "node-version-file: .node-version",
            "node-version: '22.24.1'\n          node-version-file: .node-version",
            "overrides shared .node-version",
        ),
        (
            "build-check.yml",
            "node-version-file: .node-version",
            "node-version-file: .nvmrc",
            "expected node-version-file: '.node-version'",
        ),
    ],
)
def test_rejects_workflow_pinning_different_or_older_node_version(
    tmp_path: Path,
    workflow_name: str,
    old_line: str,
    new_line: str,
    expected_fragment: str,
) -> None:
    """Defect class: a workflow pins an older or different Node version and the
    workflow guard fails to reject it."""
    root = _copy_workflows_tree(tmp_path)
    wf_path = root / ".github" / "workflows" / workflow_name
    text = wf_path.read_text(encoding="utf-8")
    assert old_line in text, f"{old_line!r} not found in {workflow_name}"
    wf_path.write_text(text.replace(old_line, new_line, 1), encoding="utf-8")

    violations = find_node_version_violations(root)
    assert any(
        workflow_name in item and expected_fragment in item for item in violations
    ), violations


@pytest.mark.parametrize(
    ("content", "expected_fragment"),
    [
        ("22.23.4\n", "older than minimum security release 22.24.0"),
        ("22\n", "expected exact MAJOR.MINOR.PATCH"),
        (None, "file is missing"),
    ],
)
def test_rejects_older_or_malformed_shared_node_version_file(
    tmp_path: Path,
    content: str | None,
    expected_fragment: str,
) -> None:
    """Defect class: .node-version is downgraded below 22.24.0, unpinned to a
    major range, or deleted without the guard failing."""
    root = _copy_workflows_tree(tmp_path)
    version_path = root / NODE_VERSION_FILE
    if content is None:
        version_path.unlink(missing_ok=True)
    else:
        version_path.write_text(content, encoding="utf-8")

    violations = find_node_version_violations(root)
    assert any(
        NODE_VERSION_FILE in item and expected_fragment in item for item in violations
    ), violations
