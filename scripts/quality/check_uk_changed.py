#!/usr/bin/env python3
"""Gate Ukrainian findings on changed lines, or scan explicit files for Russicisms.

Usage:
    .venv/bin/python scripts/quality/check_uk_changed.py --base-ref <git-base>
    .venv/bin/python scripts/quality/check_uk_changed.py <file1.md> <file2.md>
"""
from __future__ import annotations

import argparse
import importlib
import re
import subprocess
import sys
from collections.abc import Iterator, Sequence
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parents[1]
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

ukrainian = importlib.import_module("checks.ukrainian")
calque = importlib.import_module("checks.uk_calque_v2")

RUSSIAN_ONLY_CHARS_RE = re.compile(r"[ыёъэ]", re.IGNORECASE)
HUNK = re.compile(r"^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@", re.MULTILINE)
UK_DOCS_PREFIX = "src/content/docs/uk/"


def _check_file_for_russian_chars(path: Path) -> list[str]:
    failures: list[str] = []
    for line_no, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        for match in RUSSIAN_ONLY_CHARS_RE.finditer(line):
            char = match.group(0)
            col = match.start() + 1
            failures.append(f"{path}:{line_no}:{col}: forbidden Russian-only character '{char}'")
    return failures


def _check_file_for_russicisms(path: Path) -> list[str]:
    content = path.read_text(encoding="utf-8")
    failures: list[str] = []
    for check in ukrainian.check_russicisms(content):
        if check.check == "RUSSICISM" and not check.passed:
            failures.append(f"{path}: {check.message}")
    return failures


def _git(*args: str) -> str:
    result = subprocess.run(["git", *args], capture_output=True, check=True, timeout=60)
    return result.stdout.decode("utf-8")


def _changed_pages(base_ref: str) -> Iterator[tuple[str, set[int] | None]]:
    diff = ("diff", "--find-renames", "--no-ext-diff", f"{base_ref}...HEAD")
    entries = iter(_git(*diff, "--name-status", "-z", "--diff-filter=AMRT", "--").split("\0")[:-1])
    for status in entries:
        old_path = path = next(entries)
        if status.startswith("R"):
            path = next(entries)
        if not (path.startswith(UK_DOCS_PREFIX) and path.endswith(".md")):
            continue
        if status in {"A", "T"} or not (old_path.startswith(UK_DOCS_PREFIX) and old_path.endswith(".md")):
            yield path, None  # The entire new file is in scope.
            continue
        paths = {f":(literal){old_path}", f":(literal){path}"}
        patch = _git(*diff, "--text", "--no-textconv", "-U0", "--inter-hunk-context=0", "--", *sorted(paths))
        hunks = HUNK.findall(patch)
        # Git can report 100% similarity for reordered lines. Check the hunks.
        if status.startswith("R") and not hunks:
            continue
        changed: set[int] = set()
        for start, count in hunks:
            changed.update(range(int(start), int(start) + int(count or "1")))
        yield path, changed


def _check_changed_file(path: str, content: str, changed: set[int] | None) -> bool:
    failed = False

    def report(lines: Sequence[int], message: str, blocking: bool = True) -> None:
        nonlocal failed
        unchanged = changed is not None and changed.isdisjoint(lines)
        prefix = "[INFO unchanged lines] " if unchanged else ""
        print(f"{path}:{lines[-1]}: {prefix}{message}")
        failed |= blocking and not unchanged

    lines = content.split("\n")
    for line_no, line in enumerate(lines, start=1):
        for match in RUSSIAN_ONLY_CHARS_RE.finditer(line):
            report((line_no,), f"column {match.start() + 1}: forbidden Russian-only character '{match[0]}'")
    ukrainian.check_russicisms(content, on_match=report)
    for span, kind, snippet in calque.scan_lines(lines):
        report(span, f"[{kind}] {snippet}", blocking=kind.endswith("/FAIL"))
    return failed


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-ref", help="Git base to compare with HEAD for the CI gate")
    parser.add_argument("paths", nargs="*", help="Ukrainian markdown files to check")
    args = parser.parse_args()
    if args.base_ref is not None:
        if not args.base_ref:
            parser.error("--base-ref requires a Git revision")
        if args.paths:
            parser.error("--base-ref and explicit paths are mutually exclusive")
        try:
            failed = False
            for path, changed in _changed_pages(args.base_ref):
                failed |= _check_changed_file(path, _git("show", f"HEAD:{path}"), changed)
            return int(failed)
        except subprocess.CalledProcessError as exc:
            reason = exc.stderr.decode(errors="replace").strip()
            print(f"Cannot read Ukrainian diff against {args.base_ref}: {reason}", file=sys.stderr)
            return 1
        except (OSError, UnicodeError, subprocess.TimeoutExpired) as exc:
            print(f"Cannot read Ukrainian diff against {args.base_ref}: {exc}", file=sys.stderr)
            return 1
    if not args.paths:
        parser.error("provide --base-ref or at least one path")

    errors: list[str] = []
    for path_str in args.paths:
        path = Path(path_str)
        if not path.is_file():
            errors.append(f"{path}: file not found")
            continue

        try:
            errors.extend(_check_file_for_russian_chars(path))
            errors.extend(_check_file_for_russicisms(path))
        except OSError as exc:
            errors.append(f"{path}: failed to read file: {exc}")

    for error in errors:
        print(error)

    if errors:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
