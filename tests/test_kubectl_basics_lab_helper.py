"""Exercise the published kubectl Basics blocks in one learner shell."""

import os
import subprocess
from pathlib import Path

import pytest

from scripts.labs.extract_lab_blocks import extract

PAGE = (
    Path(__file__).resolve().parents[1]
    / "src/content/docs/prerequisites/kubernetes-basics/module-1.2-kubectl-basics.md"
)


def run_lab(tmp_path: Path, steps: str, *, initial: str = "", change: str = "") -> None:
    blocks = extract(PAGE.read_text(encoding="utf-8").splitlines(keepends=True))
    (setup,) = ("".join(body) for heading, _, body in blocks if heading == "Setup")
    cleanup, remove = ("".join(body) for heading, _, body in blocks if heading == "Cleanup")

    # labctl uses "command kubectl", so a shell function would bypass the stub.
    kubectl = tmp_path / "kubectl"
    kubectl.write_text(
        """#!/bin/bash
case "$5" in
  version) echo 'Server Version: v1.37.0' ;;
  get) printf '%s' "${namespace_uid:-}" ;;
  *) exit 1 ;;
esac
""",
        encoding="utf-8",
    )
    kubectl.chmod(0o700)
    script = """
umask 022
docker() {
  case "$1" in
    info) echo "${daemon_id:-original}" ;;
    inspect) [[ -f cluster ]] && printf '%064d\\n' "${node_id:-1}" ;;
    *) return 1 ;;
  esac
}
kind() {
  case "$1 $2" in
    'get clusters')
      if [[ -f cluster ]]; then cat cluster; fi
      if [[ -f deleted && ! -f checked && ${fail_check:-no} = yes ]]; then
        touch checked
        return 1
      fi ;;
    'create cluster')
      echo "$4" > cluster
      : > "$6"
      [[ ${create_failed:-no} = no ]] ;;
    'delete cluster')
      [[ ${fail_delete:-no} = no ]] || return 1
      [[ $(cat cluster) = "$4" ]] && mv cluster deleted ;;
    *) return 1 ;;
  esac
}
"""
    commands = steps.format(setup=setup, cleanup=cleanup, remove=remove, change=change)
    shell = script + initial + "\n" + commands
    result = subprocess.run(
        ["bash", "--noprofile", "--norc", "-e", "-c", shell],
        cwd=tmp_path,
        env={"PATH": f"{tmp_path}{os.pathsep}{os.defpath}", "TMPDIR": str(tmp_path)},
        capture_output=True,
        text=True,
        timeout=15,
        check=False,
    )
    assert result.returncode == 0, result.stdout + result.stderr


def test_setup_does_not_make_later_files_private(tmp_path: Path) -> None:
    run_lab(tmp_path, "{setup}\n: > later")
    assert (tmp_path / "later").stat().st_mode & 0o777 == 0o644
    (workspace,) = tmp_path.glob("kubectl-basics.*")
    assert workspace.stat().st_mode & 0o777 == 0o700
    assert (workspace / "config").stat().st_mode & 0o777 == 0o600


def test_retry_after_failed_absence_check_removes_workspace(tmp_path: Path) -> None:
    run_lab(tmp_path, """
{setup}
fail_check=yes
touch "$LAB_DIR/web-declared.yaml" "$LAB_KUBECONFIG.lock"
if {{ {cleanup} }}; then exit 1; fi
[[ -f deleted && ! -f cluster && -d $LAB_DIR ]]
if {{ {remove} }}; then exit 1; fi
{cleanup}
{remove}
""")
    assert not list(tmp_path.glob("kubectl-basics.*"))


@pytest.mark.parametrize("change", ["daemon_id=other", "cp deleted cluster"])
def test_retry_keeps_workspace_on_daemon_change_or_cluster_replacement(
    tmp_path: Path, change: str
) -> None:
    run_lab(tmp_path, """
{setup}
fail_check=yes
if {{ {cleanup} }}; then exit 1; fi
{change}
if {{ {cleanup} }}; then exit 1; fi
if {{ {remove} }}; then exit 1; fi
[[ -d $LAB_DIR && -f $LAB_KUBECONFIG ]]
""", change=change)


def test_failed_delete_requires_node_verification_on_retry(tmp_path: Path) -> None:
    run_lab(tmp_path, """
{setup}
fail_delete=yes
if {{ {cleanup} }}; then exit 1; fi
fail_delete=no
node_id=2
if {{ {cleanup} }}; then exit 1; fi
[[ -f cluster && -d $LAB_DIR ]]
""")


def test_setup_can_restart_only_after_workspace_removal(tmp_path: Path) -> None:
    run_lab(tmp_path, """
{setup}
{cleanup}
touch "$LAB_DIR/extra"
if {{ {remove} }}; then exit 1; fi
if {{ {setup} }}; then exit 1; fi
mv "$LAB_DIR/extra" extra
{remove}
{setup}
[[ -f cluster && -f $LAB_KUBECONFIG ]]
""")


@pytest.mark.parametrize("failed", ["yes", "no"])
def test_repeated_setup_does_not_orphan_first_workspace(tmp_path: Path, failed: str) -> None:
    run_lab(tmp_path, """
if {{ {setup} }}; then [[ $create_failed = no ]]; else [[ $create_failed = yes ]]; fi
first=$LAB_DIR
create_failed=no
if {{ {setup} }}; then exit 1; fi
[[ $LAB_DIR = "$first" && -d $first ]]
""", initial=f"create_failed={failed}")
    assert len(list(tmp_path.glob("kubectl-basics.*"))) == 1


@pytest.mark.parametrize("mismatch", ["daemon_id=other", "node_id=2", "export namespace_uid=other"])
def test_cleanup_refuses_unowned_resources(tmp_path: Path, mismatch: str) -> None:
    run_lab(tmp_path, """
{setup}
LAB_NAMESPACE_UID=owned
{change}
if {{ {cleanup} }}; then exit 1; fi
[[ -f cluster && -d $LAB_DIR ]]
""", change=mismatch)
