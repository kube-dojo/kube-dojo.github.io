"""Scan fenced code blocks in a module's Hands-On Exercise section.

fenced_blocks() is the one fence scanner for scripts/labs: lab_proof.py uses
it to bind every fenced block of a section, whatever its language.
extract() returns only the ```bash blocks under "## Hands-On Exercise" for
tests that exercise published lab helpers directly.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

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
