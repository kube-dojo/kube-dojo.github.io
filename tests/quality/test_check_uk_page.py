"""check_uk_page.py must catch a translation that changed what it may not change.

Each case damages one part of a correct Ukrainian page the way a translator model
can: a translated code comment, a lost answer, a wrong number, a dead anchor.
"""
from __future__ import annotations

import importlib.util
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "quality" / "check_uk_page.py"
spec = importlib.util.spec_from_file_location("check_uk_page", SCRIPT)
check_uk_page = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_uk_page)

ENGLISH = """---
title: "Module 1: Ports"
slug: basics/module-1
sidebar:
  order: 2
---
> **Time**: 70 minutes. Read [Setup](#setup) and [the guide](https://example.org/guide#start).

## Setup

The Service uses port 80 and `targetPort`.

```bash
# List the Services
kubectl get svc
```

| Field | Use |
| --- | --- |
| `port` | Clients |
| `get \\| grep -A5` | Filter |
| `outbound|80` | Name |

<details>
<summary>Answer</summary>

It is 8080.

</details>

- [ ] Done
"""

UKRAINIAN = """---
title: "Модуль 1: Порти"
slug: uk/basics/module-1
sidebar:
  order: 2
en_commit: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
en_file: "src/content/docs/basics/module-1.md"
---
> **Час**: 70 хвилин. Прочитайте [Підготовку](#підготовка) і [посібник](https://example.org/guide#start).

## Підготовка

Service використовує порт 80 і `targetPort`.

```bash
# List the Services
kubectl get svc
```

| Поле | Призначення |
| --- | --- |
| `port` | Клієнти |
| `get \\| grep -A5` | Фільтр |
| `outbound|80` | Назва |

<details>
<summary>Відповідь</summary>

Це 8080.

</details>

- [ ] Готово
"""


def problems(tmp_path: Path, ukrainian: str) -> list[str]:
    docs = tmp_path / "docs"
    for path, text in ((docs / "basics/module-1.md", ENGLISH), (docs / "uk/basics/module-1.md", ukrainian)):
        path.parent.mkdir(parents=True)
        path.write_text(text, encoding="utf-8")
    return check_uk_page.compare(docs / "uk/basics/module-1.md", docs)


def test_absolute_link_must_stay_in_the_ukrainian_site(tmp_path):
    """A copied absolute link sends the reader to the English page."""
    docs = tmp_path / "docs"
    for path, link in (("basics/module-1.md", "/basics/module-1/"), ("uk/basics/module-1.md", "/basics/module-1/")):
        (docs / path).parent.mkdir(parents=True)
        text = UKRAINIAN if path.startswith("uk/") else ENGLISH
        (docs / path).write_text(text.replace("https://example.org/guide#start", link), encoding="utf-8")
    page = docs / "uk/basics/module-1.md"
    assert any("leads to the English page" in problem for problem in check_uk_page.compare(page, docs))
    page.write_text(page.read_text(encoding="utf-8").replace("(/basics", "(/uk/basics"), encoding="utf-8")
    assert check_uk_page.compare(page, docs) == []


def test_faithful_page_has_no_differences(tmp_path):
    """A correct translation must not be reported, or the check would be ignored."""
    assert problems(tmp_path, UKRAINIAN) == []


@pytest.mark.parametrize(
    ("old", "new", "expected"),
    [
        ("# List the Services", "# Перелік сервісів", "code block 1"),
        ("## Підготовка", "### Підготовка", "heading levels"),
        ("`targetPort`", "`port`", "code or number missing"),
        ("example.org/guide", "example.org/other", "link missing"),
        ("(#підготовка)", "(#setup)", "no such heading"),
        ("Це 8080.", "Це 8000.", "code or number missing"),
        ("Це 8080.", "Це `8080`.", "code or number missing"),
        ("grep -A5", "head -A5", "code or number missing"),
        ("outbound|80", "inbound|80", "code or number missing"),
        ("(#підготовка)", "(#завдання-1:-підготовка)", "no such heading"),
        ("(#підготовка)", "(/uk/basics/module-9/#x)", "no such page"),
        ("порт 80 і", "порт і", "code or number missing"),
        ("| `port` | Клієнти |", "| Клієнти | `port` |", "code or number missing"),
        ("| --- | --- |", "| --- | |", "tables"),
        ("guide#start", "guide", "link missing"),
        ("(#підготовка)", "(./)", "link missing"),
        ("| `port` | Клієнти |\n", "", "tables"),
        ("</details>\n", "", "closed answers"),
        ("- [ ] Готово\n", "", "task boxes"),
        ("slug: uk/basics", "slug: basics", "slug"),
        ("  order: 2", "  order: 3", "sidebar"),
        ("  order: 2", "  order: 2\n  hidden: true", "sidebar"),
        ('en_commit: "aaaa', 'en_commit: "', "en_commit"),
    ],
)
def test_damaged_page_is_reported(tmp_path, old, new, expected):
    """Damage in one part of the page must be named, not passed over."""
    assert old in UKRAINIAN
    found = problems(tmp_path, UKRAINIAN.replace(old, new))
    assert any(expected in problem for problem in found), found


def test_swapped_values_in_one_sentence_are_named(tmp_path, capsys, monkeypatch):
    """A port swapped with another keeps every count equal; the reader must still be pointed to it."""
    found = problems(tmp_path, UKRAINIAN.replace("порт 80 і `targetPort`", "`targetPort` і порт 80"))
    assert len(found) == 1 and found[0].startswith("NOTE other order")
    page = tmp_path / "docs/uk/basics/module-1.md"
    monkeypatch.setattr("sys.argv", ["check_uk_page.py", str(page)])
    assert check_uk_page.main() == 0
    assert "NOTE other order" in capsys.readouterr().out


def test_anchor_of_an_untranslated_page_is_the_english_one(tmp_path):
    """Without a translation the site shows the English page, so a translated anchor is dead there."""
    english = ENGLISH.replace("(#setup)", "(/basics/module-2/#setup)")
    docs = tmp_path / "docs"
    page = docs / "uk/basics/module-1.md"
    page.parent.mkdir(parents=True)
    (docs / "basics").mkdir()
    (docs / "basics/module-1.md").write_text(english, encoding="utf-8")
    (docs / "basics/module-2.md").write_text(ENGLISH, encoding="utf-8")
    page.write_text(UKRAINIAN.replace("(#підготовка)", "(/uk/basics/module-2/#setup)"), encoding="utf-8")
    assert check_uk_page.compare(page, docs) == []
    page.write_text(UKRAINIAN.replace("(#підготовка)", "(/uk/basics/module-2/#підготовка)"), encoding="utf-8")
    assert ["no such heading in basics/module-2.md" in x for x in check_uk_page.compare(page, docs)] == [True]
