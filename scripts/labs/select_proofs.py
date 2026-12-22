#!/usr/bin/env python3
"""Choose the lab proofs a pull request affects (.github/workflows/lab-pilot.yml).

Prints the selection and its reason, and adds both to the step summary. It
writes the job outputs `proofs`, `shards` and `pilot` only for a narrowed
selection. Without them the workflow runs every proof, so a doubt, an error or
a crash here can only make the run larger.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
from pathlib import Path

WORKFLOW = ".github/workflows/lab-pilot.yml"
LABS = "scripts/labs/"
CONTROL = "scripts/labs/fixtures/positive.json"
PROOF = re.compile(r"scripts/labs/proofs/[a-z0-9][a-z0-9.-]*\.json")
PILOT = {
    "scripts/labs/cka-5.1-methodology.sh",
    "src/content/docs/k8s/cka/part5-troubleshooting/module-5.1-methodology.md",
}
MAX_SHARDS = 4


class SelectAll(Exception):
    """The run must execute every proof; the message says why."""


def _git(root: Path, *args: str) -> str:
    try:
        result = subprocess.run(["git", *args], cwd=root, capture_output=True, check=True)
    except subprocess.CalledProcessError as exc:
        raise SelectAll(f"the changed files could not be read: git {args[0]} exited {exc.returncode}") from exc
    except OSError as exc:
        raise SelectAll("the changed files could not be read: git did not start") from exc
    return os.fsdecode(result.stdout)


def changed_files(root: Path, base: str, head: str) -> list[str]:
    """Return the files the commits on HEAD changed since their one merge base with BASE."""
    bases = _git(root, "merge-base", "--all", base, head).split()
    if len(bases) != 1:
        raise SelectAll(f"the changed files could not be read: {len(bases)} merge bases")
    # --no-renames lists the old and the new name of a renamed file; -z keeps names unquoted.
    names = _git(root, "diff", "--name-only", "--no-renames", "-z", bases[0], head)
    return [name for name in names.split("\0") if name]


def select(root: Path, changed: list[str]) -> tuple[list[str], bool]:
    """Return the changed proofs that still exist and whether the CKA 5.1 pilot runs."""
    if not changed:
        raise SelectAll("the list of changed files is empty")
    for name in changed:
        shared = name.startswith(LABS) and name not in PILOT and not PROOF.fullmatch(name)
        if name == WORKFLOW or shared:
            raise SelectAll(f"a file that all proofs share changed: {json.dumps(name)}")
    proofs = sorted(name for name in changed if PROOF.fullmatch(name) and (root / name).is_file())
    return proofs, not PILOT.isdisjoint(changed)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Choose the lab proofs a pull request affects; any doubt selects every proof."
    )
    parser.add_argument("--base", required=True, help="the target branch, such as origin/main")
    parser.add_argument("--head", required=True, help="the pull request's head commit")
    parser.add_argument("--root", type=Path, default=Path.cwd(), help="repository checkout (default: .)")
    args = parser.parse_args()

    outputs = ""
    try:
        proofs, pilot = select(args.root, changed_files(args.root, args.base, args.head))
    except SelectAll as why:
        lines = ["**Every lab proof and the CKA 5.1 pilot**", "", f"Reason: {why}."]
    else:
        # One job per changed proof, up to the four jobs of a full run.
        shards = list(range(1, min(MAX_SHARDS, max(1, len(proofs))) + 1))
        outputs = (
            f"proofs={json.dumps([CONTROL, *proofs])}\nshards={json.dumps(shards)}\npilot={json.dumps(pilot)}\n"
        )
        lines = ["**Only the labs this pull request changes**", ""]
        lines += [f"- `{name}`: the pull request changed this proof" for name in proofs]
        if pilot:
            lines.append("- CKA 5.1 pilot: the pull request changed its script or its page")
        if not proofs and not pilot:
            lines.append("- No lab: the pull request changed no existing proof, so this run proves no lab")
        lines.append(f"- `{CONTROL}`: the harness control, part of every run; it proves no lab")
        lines += ["", "Every other proof was not run. A push to `main` runs them all."]

    text = "\n".join(["## Selected lab proofs", "", *lines, ""])
    print(text)
    for variable, content in (("GITHUB_STEP_SUMMARY", text), ("GITHUB_OUTPUT", outputs)):
        if os.environ.get(variable):
            with open(os.environ[variable], "a", encoding="utf-8") as handle:
                handle.write(content)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
