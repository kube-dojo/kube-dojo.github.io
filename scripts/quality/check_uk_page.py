#!/usr/bin/env python3
"""Compare a Ukrainian page with the English page it was translated from.

Usage:
    .venv/bin/python scripts/quality/check_uk_page.py src/content/docs/uk/<page>.md [...]

Reports what a translation must not change: frontmatter, heading levels, code
blocks (byte for byte), inline code, links, collapsible answers, table shape,
task boxes and numbers. It says nothing about the language.
Exit 0: no differences. Exit 1: differences, or a page that cannot be read.
"""
from __future__ import annotations

import argparse
import re
import sys
from collections import Counter
from pathlib import Path

FENCE_RE = re.compile(r"^([ \t]*)(`{3,}|~{3,})[^\n]*\n.*?^\1\2[ \t]*$", re.MULTILINE | re.DOTALL)
INLINE_CODE_RE = re.compile(r"(?<!`)`([^`\n]+)`(?!`)|<code>(.*?)</code>")
LINK_RE = re.compile(r"\]\(([^)\s]+)\)")
HEADING_RE = re.compile(r"^(#{1,6}) +(.+?)\s*$", re.MULTILINE)
NUMBER_RE = re.compile(r"\d+(?:[.,:]\d+)*")
UK_ONLY_KEYS = ("en_commit", "en_file", "calque_review")
TRANSLATED_KEYS = ("title", "description")


def split_page(text: str) -> tuple[str, str]:
    match = re.match(r"---\n(.*?)\n---\n", text, re.DOTALL)
    return (match.group(1), text[match.end():]) if match else ("", text)


def frontmatter_blocks(front: str) -> dict[str, str]:
    """Top-level keys with their raw value, nested lines included."""
    blocks: dict[str, str] = {}
    for match in re.finditer(r"^(\w+):(.*(?:\n[ \t]+.*)*)", front, re.MULTILINE):
        blocks[match.group(1)] = match.group(2).strip().replace('"', "")
    return blocks


def slug(heading: str) -> str:
    """The anchor GitHub and Starlight give a heading."""
    plain = re.sub(r"\]\([^)]*\)", "", heading).replace("[", "").lower()
    return re.sub(r"[^\w\- ]", "", plain).replace(" ", "-")


def anchors(text: str) -> set[str]:
    seen: Counter[str] = Counter()
    result = set()
    for _, title in HEADING_RE.findall(FENCE_RE.sub("", split_page(text)[1])):
        base = slug(title)
        result.add(f"{base}-{seen[base]}" if seen[base] else base)
        seen[base] += 1
    return result


def link_target(link: str) -> str:
    path = link.split("#")[0]
    return path[3:] if path.startswith("/uk/") else path


def resolve_page(link: str, page: Path, uk_root: Path) -> Path | None:
    """The Ukrainian source file behind an internal link, or None if there is none."""
    path = link.split("#")[0]
    if not path:
        return page
    if path.startswith("/"):
        base = uk_root / path.removeprefix("/uk").strip("/")
    else:
        # A lesson is served as a directory, so ../ leaves the lesson itself; a hub is its directory.
        start = page.parent if page.stem == "index" else page.with_suffix("")
        base = (start / path).resolve()
    for candidate in (base.with_name(base.name + ".md"), base / "index.md"):
        if candidate.is_file():
            return candidate
    return None


def counts_differ(name: str, english: list[str], ukrainian: list[str]) -> list[str]:
    en, uk = Counter(english), Counter(ukrainian)
    missing = [f"{key!r} x{count}" for key, count in (en - uk).items()]
    extra = [f"{key!r} x{count}" for key, count in (uk - en).items()]
    found = [f"{name} missing: {', '.join(missing)}"] if missing else []
    return found + ([f"{name} not in English: {', '.join(extra)}"] if extra else [])


def compare(page: Path, docs_root: Path) -> list[str]:
    uk_root = docs_root / "uk"
    english_page = docs_root / page.relative_to(uk_root)
    uk_front, uk_body = split_page(page.read_text(encoding="utf-8"))
    en_front, en_body = split_page(english_page.read_text(encoding="utf-8"))
    problems: list[str] = []

    uk_keys, en_keys = frontmatter_blocks(uk_front), frontmatter_blocks(en_front)
    for key, value in en_keys.items():
        expected = f"uk/{value}" if key == "slug" else value
        if key not in uk_keys:
            problems.append(f"frontmatter: {key} is missing")
        elif key == "sidebar":
            if re.findall(r"order: *\S+", value) != re.findall(r"order: *\S+", uk_keys[key]):
                problems.append("frontmatter: sidebar order differs")
        elif key not in TRANSLATED_KEYS and uk_keys[key] != expected:
            problems.append(f"frontmatter: {key} differs from the English page")
    for key in uk_keys.keys() - en_keys.keys() - set(UK_ONLY_KEYS):
        problems.append(f"frontmatter: {key} is not in the English page")
    if not re.fullmatch(r"[0-9a-f]{40}", uk_keys.get("en_commit", "")):
        problems.append("frontmatter: en_commit is not a full commit")

    en_code = [m.group(0) for m in FENCE_RE.finditer(en_body)]
    uk_code = [m.group(0) for m in FENCE_RE.finditer(uk_body)]
    if len(en_code) != len(uk_code):
        problems.append(f"code blocks: {len(uk_code)}, English has {len(en_code)}")
    for number, (en_block, uk_block) in enumerate(zip(en_code, uk_code), start=1):
        if en_block != uk_block:
            problems.append(f"code block {number} is not byte for byte the English one")

    en_text, uk_text = FENCE_RE.sub("", en_body), FENCE_RE.sub("", uk_body)
    en_levels = [len(level) for level, _ in HEADING_RE.findall(en_text)]
    uk_levels = [len(level) for level, _ in HEADING_RE.findall(uk_text)]
    if en_levels != uk_levels:
        problems.append(f"heading levels differ: {uk_levels}, English has {en_levels}")

    def inline(text: str) -> list[str]:
        return [first or second for first, second in INLINE_CODE_RE.findall(text)]

    problems += counts_differ("inline code", inline(en_text), inline(uk_text))
    en_prose, uk_prose = INLINE_CODE_RE.sub("", en_text), INLINE_CODE_RE.sub("", uk_text)
    en_links, uk_links = LINK_RE.findall(en_prose), LINK_RE.findall(uk_prose)
    problems += counts_differ("link", [link_target(x) for x in en_links], [link_target(x) for x in uk_links])
    for link in uk_links:
        if link.startswith("/") and not link.startswith("/uk/") and resolve_page(link, page, uk_root):
            problems.append(f"link {link}: leads to the English page, although a Ukrainian one exists")
        if "#" not in link or "://" in link:
            continue
        target = resolve_page(link, page, uk_root)
        if target and link.split("#", 1)[1] not in anchors(target.read_text(encoding="utf-8")):
            problems.append(f"link {link}: no such heading in the Ukrainian page")

    for name, pattern in (
        ("collapsible answers", r"^<details>"),
        ("closed answers", r"^</details>"),
        ("task boxes", r"^\s*- \[ \]"),
        ("list lines", r"^\s*(?:[-*+]|\d+\.) "),
    ):
        en_count = len(re.findall(pattern, en_text, re.MULTILINE))
        uk_count = len(re.findall(pattern, uk_text, re.MULTILINE))
        if en_count != uk_count:
            problems.append(f"{name}: {uk_count}, English has {en_count}")

    def table_shape(text: str) -> list[int]:
        return [line.count("|") for line in text.splitlines() if line.lstrip("> ").startswith("|")]

    if table_shape(en_prose) != table_shape(uk_prose):
        problems.append("tables have other rows or columns than the English ones")

    def numbers(text: str) -> list[str]:
        return [n.replace(",", ".") for n in NUMBER_RE.findall(LINK_RE.sub("]", text))]

    problems += counts_differ("number", numbers(en_prose), numbers(uk_prose))
    return problems


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("pages", nargs="+", type=Path, help="Ukrainian pages under src/content/docs/uk/")
    args = parser.parse_args()
    failed = False
    for page in args.pages:
        page = page.resolve()
        docs_root = next((p.parent for p in page.parents if p.name == "uk" and p.parent.name == "docs"), None)
        if docs_root is None:
            problems = ["not a page under src/content/docs/uk/"]
        else:
            try:
                problems = compare(page, docs_root)
            except OSError as exc:
                problems = [f"cannot be compared: {exc}"]
        failed = failed or bool(problems)
        print(f"{page.name}: {'OK' if not problems else f'{len(problems)} differences'}")
        for problem in problems:
            print(f"  {problem}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
