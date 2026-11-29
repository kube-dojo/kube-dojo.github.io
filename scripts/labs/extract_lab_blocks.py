#!/usr/bin/env python3
"""Extract a module's hands-on Bash blocks verbatim for the lab pilot.

Usage: extract_lab_blocks.py MODULE_MD OUT_DIR

Reads the module's "## Hands-On Exercise" section, assigns every fenced
```bash block to the nearest "### " heading above it, and writes each block
byte for byte (fence lines removed) to OUT_DIR/NN.sh. OUT_DIR/index.tsv lists
one block per line: sequence, section heading, block number within the
section, file name and the module line of the block's first command.

The runner sources these files, so the lab commands that run in CI are the
module's own text, never a copy. The extractor fails (exit 2, reason on
stderr) when the section is missing, a fence is unterminated or no block is
found; the runner then checks the index against the structure it expects.
"""

from __future__ import annotations

import sys
from pathlib import Path

SECTION = "## Hands-On Exercise"


def extract(lines: list[str]) -> list[tuple[str, int, list[str]]]:
    """Return (section heading, first command line number, block lines)."""
    start = next(
        (i for i, line in enumerate(lines) if line.startswith(SECTION)), None
    )
    if start is None:
        raise ValueError(f"no line starting with {SECTION!r}")
    blocks: list[tuple[str, int, list[str]]] = []
    heading = ""
    i = start + 1
    while i < len(lines):
        line = lines[i]
        if line.startswith("## "):
            break
        if line.startswith("### "):
            heading = line[4:].strip()
        elif line.strip() == "```bash":
            body: list[str] = []
            first = i + 2  # 1-based number of the first command line
            i += 1
            while i < len(lines) and lines[i].strip() != "```":
                body.append(lines[i])
                i += 1
            if i == len(lines):
                raise ValueError(f"unterminated bash fence opened at line {first - 1}")
            if not heading:
                raise ValueError(f"bash block at line {first} precedes any ### heading")
            blocks.append((heading, first, body))
        i += 1
    if not blocks:
        raise ValueError(f"no bash blocks under {SECTION!r}")
    return blocks


def main(argv: list[str]) -> int:
    if len(argv) != 3:
        print(__doc__.strip().splitlines()[2], file=sys.stderr)
        return 2
    module, out_dir = Path(argv[1]), Path(argv[2])
    try:
        blocks = extract(module.read_text(encoding="utf-8").splitlines(keepends=True))
    except (OSError, UnicodeDecodeError, ValueError) as exc:
        print(f"extract_lab_blocks: {module}: {exc}", file=sys.stderr)
        return 2
    out_dir.mkdir(parents=True, exist_ok=True)
    index = []
    per_section: dict[str, int] = {}
    for seq, (heading, first, body) in enumerate(blocks, start=1):
        per_section[heading] = per_section.get(heading, 0) + 1
        name = f"{seq:02d}.sh"
        (out_dir / name).write_text("".join(body), encoding="utf-8")
        index.append(f"{seq}\t{heading}\t{per_section[heading]}\t{name}\t{first}\n")
    (out_dir / "index.tsv").write_text("".join(index), encoding="utf-8")
    sys.stdout.write("".join(index))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
