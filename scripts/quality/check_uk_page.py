#!/usr/bin/env python3
"""Compare a Ukrainian page with the English page it was translated from.

Usage:
    .venv/bin/python scripts/quality/check_uk_page.py src/content/docs/uk/<page>.md [...]

Reports what a translation must not change: frontmatter, heading levels, code
blocks (byte for byte), inline code, links, collapsible answers, table shape,
task boxes and numbers. It says nothing about the language.
Exit 0: no differences. Exit 1: differences, or a page that cannot be read.
A NOTE names a paragraph where code or numbers stand in another order. Ukrainian
word order often explains it, but a swapped port looks the same, so read it.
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
FACT_RE = re.compile(INLINE_CODE_RE.pattern + r"|\d+(?:[.,:]\d+)*")
CELL_RE = re.compile(r"(?<!\\)\|")
DELIMITER_RE = re.compile(r"^[> ]*\|(?: *:?-+:? *\|)+ *$")
# Built from src/pages, so there is no Markdown page to look into.
ASTRO_PAGES_RE = re.compile(r"/(?:uk/)?daily/")
FILE_SUFFIXES = (".svg", ".png", ".pdf", ".yaml", ".json", ".txt")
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
    """What must stay equal: an outside link whole, of a page of this site all but the anchor text."""
    if "://" in link:
        return link
    path, mark, _ = link.partition("#")
    return (path[3:] if path.startswith("/uk/") else path) + mark


def without_label(sidebar: str) -> list[str]:
    return [line.strip() for line in sidebar.splitlines() if not line.strip().startswith("label:")]


def resolve_page(link: str, page: Path, uk_root: Path) -> Path | None:
    """The source file a reader of the Ukrainian page gets from an internal link, or None."""
    path = link.split("#")[0]
    if not path:
        return page
    if path.startswith("/"):
        base = uk_root / path.removeprefix("/uk").strip("/")
    else:
        # A lesson is served as a directory, so ../ leaves the lesson itself; a hub is its directory.
        start = page.parent if page.stem == "index" else page.with_suffix("")
        base = (start / path).resolve()
    # Starlight shows the English page under /uk/ as long as nobody translated it.
    english = uk_root.parent / base.relative_to(uk_root) if base.is_relative_to(uk_root) else base
    for folder in (base, english):
        for candidate in (folder.with_name(folder.name + ".md"), folder / "index.md"):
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
            if without_label(value) != without_label(uk_keys[key]):
                problems.append("frontmatter: sidebar differs in more than its label")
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

    en_prose, uk_prose = INLINE_CODE_RE.sub("", en_text), INLINE_CODE_RE.sub("", uk_text)
    en_links, uk_links = LINK_RE.findall(en_prose), LINK_RE.findall(uk_prose)
    problems += counts_differ("link", [link_target(x) for x in en_links], [link_target(x) for x in uk_links])
    for link in uk_links:
        if ":" in link.split("#")[0] or ASTRO_PAGES_RE.match(link) or Path(link.split("#")[0]).suffix in FILE_SUFFIXES:
            continue
        target = resolve_page(link, page, uk_root)
        if target is None:
            problems.append(f"link {link}: no such page")
            continue
        if link.startswith("/") and not link.startswith("/uk/") and target.is_relative_to(uk_root):
            problems.append(f"link {link}: leads to the English page, although a Ukrainian one exists")
        if "#" in link and link.split("#", 1)[1] not in anchors(target.read_text(encoding="utf-8")):
            problems.append(f"link {link}: no such heading in {target.relative_to(docs_root)}")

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

    def table_shape(text: str) -> list[object]:
        rows = [line for line in text.splitlines() if line.lstrip("> ").startswith("|")]
        # The line of dashes makes it a table, so it must be the English one.
        return [re.sub(r"-+", "-", row).replace(" ", "") if DELIMITER_RE.search(row)
                else len(CELL_RE.findall(row)) for row in rows]

    if table_shape(en_prose) != table_shape(uk_prose):
        problems.append("tables have other rows or columns than the English ones")
    return problems + compare_facts(en_text, uk_text)


def cells(row: str) -> list[str]:
    """The cells of a table row; a pipe inside inline code does not end a cell here."""
    masked = INLINE_CODE_RE.sub(lambda m: m.group(0).replace("|", "\0"), row)
    return [cell.replace("\0", "|") for cell in CELL_RE.split(masked)]


def facts(text: str) -> list[str]:
    """Inline code and numbers of a piece of text, in their order."""
    text = LINK_RE.sub("]", text)
    return [f"`{m.group(1) or m.group(2)}`" if m.group(0)[0] in "`<" else m.group(0).replace(",", ".")
            for m in FACT_RE.finditer(text)]


def compare_facts(en_text: str, uk_text: str) -> list[str]:
    """Code and numbers, paragraph by paragraph and table cell by table cell."""
    en_lines = [line for line in en_text.splitlines() if line.strip()]
    uk_lines = [line for line in uk_text.splitlines() if line.strip()]
    if len(en_lines) != len(uk_lines):
        return [f"lines of text: {len(uk_lines)}, English has {len(en_lines)}"] + counts_differ(
            "code or number", facts(en_text), facts(uk_text))
    problems = []
    for en_line, uk_line in zip(en_lines, uk_lines):
        in_table = en_line.lstrip("> ").startswith("|")
        en_parts, uk_parts = (cells(en_line), cells(uk_line)) if in_table else ([en_line], [uk_line])
        for en_part, uk_part in zip(en_parts, uk_parts):
            english, ukrainian = facts(en_part), facts(uk_part)
            place = f"in «{uk_part.strip()[:50]}»"
            problems += [f"{found} {place}" for found in counts_differ("code or number", english, ukrainian)]
            if english != ukrainian and sorted(english) == sorted(ukrainian):
                problems.append(f"NOTE other order of code or numbers {place}: {ukrainian}, English has {english}")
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
        differences = sum(not problem.startswith("NOTE ") for problem in problems)
        failed = failed or bool(differences)
        print(f"{page.name}: {f'{differences} differences' if differences else 'OK'}")
        for problem in problems:
            print(f"  {problem}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
