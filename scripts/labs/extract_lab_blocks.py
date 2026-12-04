#!/usr/bin/env python3
"""Extract a module's hands-on Bash blocks verbatim for the lab pilot.

The extractor reads the module's "## Hands-On Exercise" section, assigns every
fenced ```bash block to the nearest "### " heading above it, and writes each
block byte for byte (fence lines removed) to OUT_DIR/NN.sh. OUT_DIR/index.tsv
lists one block per line: sequence, section heading, block number within the
section, file name and the module line of the block's first command.

The runner sources these files, so the lab commands that run in CI are the
module's own text, never a copy. The extractor fails (exit 2, reason on
stderr) when the section is missing, a fence is unterminated or no block is
found; the runner then checks the index against the structure it expects.

fenced_blocks() is the one fence scanner for scripts/labs: lab_proof.py uses
it to bind every fenced block of a section, whatever its language.
"""

from __future__ import annotations

import argparse
import re
import sys
from dataclasses import dataclass
from pathlib import Path

SECTION = "## Hands-On Exercise"
# An opening fence: three or more backticks or tildes, then an optional info
# string whose first word is the block's language (CommonMark).
_OPEN = re.compile(r"(`{3,}|~{3,})\s*([^\s`]*)[^`]*")


@dataclass(frozen=True)
class Fence:
    """One fenced block of a section."""

    lang: str  # first word of the info string, "" when there is none
    heading: str  # nearest "### " heading above it, "" before the first one
    first: int  # 1-based line number of the block's first content line
    body: list[str]  # content lines, newlines kept, fence lines removed


def fenced_blocks(lines: list[str], section: str = SECTION) -> list[Fence]:
    """Return every fenced block between SECTION and the next "## " heading."""
    start = next((i for i, line in enumerate(lines) if line.startswith(section)), None)
    if start is None:
        raise ValueError(f"no line starting with {section!r}")
    fences: list[Fence] = []
    heading = ""
    i = start + 1
    while i < len(lines):
        line = lines[i]
        if line.startswith("## "):
            break
        if line.startswith("### "):
            heading = line[4:].strip()
        opening = _OPEN.fullmatch(line.strip())
        if opening:
            mark = opening.group(1)
            first = i + 2  # 1-based number of the first content line
            body: list[str] = []
            i += 1
            while i < len(lines):
                closing = lines[i].strip()
                if closing and set(closing) == {mark[0]} and len(closing) >= len(mark):
                    break
                body.append(lines[i])
                i += 1
            if i == len(lines):
                raise ValueError(f"unterminated fence opened at line {first - 1}")
            fences.append(Fence(opening.group(2), heading, first, body))
        i += 1
    return fences


def extract(lines: list[str]) -> list[tuple[str, int, list[str]]]:
    """Return (section heading, first command line number, block lines)."""
    blocks: list[tuple[str, int, list[str]]] = []
    for fence in fenced_blocks(lines):
        if fence.lang != "bash":
            continue
        if not fence.heading:
            raise ValueError(
                f"bash block at line {fence.first} precedes any ### heading"
            )
        blocks.append((fence.heading, fence.first, fence.body))
    if not blocks:
        raise ValueError(f"no bash blocks under {SECTION!r}")
    return blocks


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description=(
            "Write a module's Hands-On Exercise bash blocks to OUT_DIR, one file per block.\n"
            "Used by scripts/labs/cka-5.1-methodology.sh; lab proofs use lab_proof.py instead."
        ),
        epilog=(
            "Example:\n"
            "  python3 -I scripts/labs/extract_lab_blocks.py \\\n"
            "    src/content/docs/k8s/cka/part5-troubleshooting/module-5.1-methodology.md /tmp/blocks\n\n"
            "Outputs: OUT_DIR/NN.sh per block and OUT_DIR/index.tsv (sequence, heading,\n"
            "  number within the heading, file name, module line); the index is also\n"
            "  printed to stdout.\n"
            "Exit codes: 0 written; 2 section missing, unterminated fence, a bash block\n"
            "  before any ### heading, no bash block, or unreadable module.\n"
            "Related: docs/labs/README.md, scripts/labs/lab_proof.py."
        ),
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument(
        "module",
        type=Path,
        help="module Markdown file, e.g. src/content/docs/.../module-5.1-methodology.md",
    )
    parser.add_argument(
        "out_dir",
        type=Path,
        help="directory for NN.sh and index.tsv (created if missing)",
    )
    args = parser.parse_args(argv)
    try:
        blocks = extract(
            args.module.read_text(encoding="utf-8").splitlines(keepends=True)
        )
    except (OSError, UnicodeDecodeError, ValueError) as exc:
        print(f"extract_lab_blocks: {args.module}: {exc}", file=sys.stderr)
        return 2
    args.out_dir.mkdir(parents=True, exist_ok=True)
    index = []
    per_section: dict[str, int] = {}
    for seq, (heading, first, body) in enumerate(blocks, start=1):
        per_section[heading] = per_section.get(heading, 0) + 1
        name = f"{seq:02d}.sh"
        (args.out_dir / name).write_text("".join(body), encoding="utf-8")
        index.append(f"{seq}\t{heading}\t{per_section[heading]}\t{name}\t{first}\n")
    (args.out_dir / "index.tsv").write_text("".join(index), encoding="utf-8")
    sys.stdout.write("".join(index))
    return 0


if __name__ == "__main__":
    sys.exit(main())
