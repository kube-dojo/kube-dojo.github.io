"""The Ukrainian board must tell a real English change from a typo, and never guess "current"."""
import importlib.util
import json
import subprocess
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import translation_v2
from uk_sync import translation_states

DOCS = "src/content/docs"
PAGE = """---
title: Pods
---
Checked on 2026-05-30. Read [the guide](../guide/) and run `kubectl get pods` first.
The exam gives this part 22% of the points.

```yaml
image: nginx:1.27  # the web server
```

1. ```yaml
   key: LOG_LEVEL
   ```

> ```bash
> docker info || exit 1
> ```
""" + "Set `spec` as [shown](../spec/).\n" * 10 + """
```mermaid
flowchart TD
    style A fill:#eee
```
"""
SENTENCE = ("A Pod that fails its readiness probe stays in the cluster but gets no traffic, "
            "so check the endpoints before you restart it.\n")


def _git(repo: Path, *args: str) -> str:
    identity = ("-c", "user.name=Test", "-c", "user.email=test@example.com")
    return subprocess.run(["git", *identity, *args], cwd=repo, check=True, text=True, capture_output=True,
                          timeout=60).stdout.strip()


def _write(repo: Path, files: dict[str, str]) -> str:
    for rel, text in files.items():
        path = repo / DOCS / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
    _git(repo, "add", ".")
    _git(repo, "commit", "-qm", "pages")
    return _git(repo, "rev-parse", "HEAD")


def _uk(commit: str | None) -> str:
    recorded = f"en_commit: {commit}\n" if commit else ""
    return f"---\ntitle: Поди\n{recorded}---\n" + "слово " * 60 + "\n"


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    _git(tmp_path, "init", "-q")
    return tmp_path


def test_only_a_change_in_substance_makes_a_translation_stale(repo: Path) -> None:
    """Defect class: a typo, date or colour marks a page outdated, or a changed command, figure or paragraph does not."""
    edits = {
        "typo": (("first", "frist"), "current"),
        "date": (("2026-05-30", "2026-12-01"), "current"),
        "links": (("](../spec/)", "](/k8s/pods/)"), "current"),
        "markup": (("`spec`", "<code>spec</code>"), "current"),
        "colour": (("fill:#eee", "fill:#eee,color:#111"), "current"),
        "frontmatter": (("title: Pods", "title: Pods\nrevision_pending: false"), "current"),
        "image": (("nginx:1.27", "nginx:1.29"), "stale"),
        "operator in a quote": (("|| exit", "&& exit"), "stale"),
        "key in a list": (("LOG_LEVEL", "LOG_FORMAT"), "stale"),
        "weight": (("22%", "28%"), "stale"),
        "paragraph": (("The exam", SENTENCE + "The exam"), "stale"),
    }
    base = _write(repo, {f"{name}.md": PAGE for name in edits})
    changed = {f"{name}.md": PAGE.replace(*edit) for name, (edit, _) in edits.items()}
    assert all(text != PAGE for text in changed.values())
    _write(repo, changed | {f"uk/{name}.md": _uk(base) for name in edits})

    states = translation_states(repo, [f"{name}.md" for name in edits])

    assert {name: states[f"{name}.md"]["status"] for name in edits} == {name: want for name, (_, want) in edits.items()}


def test_page_without_a_usable_commit_is_compared_from_its_first_day(repo: Path) -> None:
    """Defect class: a page with no or a lost `en_commit` counts as current although its English page moved on."""
    _write(repo, {f"{name}.md": PAGE for name in ("none", "lost", "same")})
    _write(repo, {"uk/none.md": _uk(None), "uk/lost.md": _uk("d" * 40), "uk/same.md": _uk(None)})
    _write(repo, {"none.md": PAGE + SENTENCE, "lost.md": PAGE + SENTENCE})

    states = translation_states(repo, ["none.md", "lost.md", "same.md", "absent.md"])

    assert {rel: state["status"] for rel, state in states.items()} == {
        "none.md": "stale", "lost.md": "stale", "same.md": "current", "absent.md": "missing"}


def test_without_git_history_the_state_is_unknown(tmp_path: Path) -> None:
    """Defect class: an unreadable history is reported as a current translation."""
    for rel, text in {"page.md": PAGE, "uk/page.md": _uk("a" * 40)}.items():
        path = tmp_path / DOCS / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")

    board = translation_v2.build_translation_board(tmp_path)

    assert (board["totals"]["unknown"], board["totals"]["current"]) == (1, 0)


def test_a_hanging_git_gives_unknown_instead_of_an_error(repo: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """Defect class: a stuck git call hangs or breaks the board."""
    base = _write(repo, {"page.md": PAGE})
    _write(repo, {"uk/page.md": _uk(base)})

    def hang(command, **options):
        raise subprocess.TimeoutExpired(command, options["timeout"])

    monkeypatch.setattr(subprocess, "run", hang)
    assert translation_states(repo, ["page.md"])["page.md"]["status"] == "unknown"


def test_board_flags_a_full_length_outdated_page_and_puts_the_most_read_first(repo: Path) -> None:
    """Defect class: equal length hides an outdated page (all 51 Fundamentals pages, #2291), or the order ignores readers."""
    rels = ["prerequisites/index.md", "prerequisites/basics/index.md", "prerequisites/basics/module-1.1-pods.md"]
    base = _write(repo, dict.fromkeys(rels, PAGE))
    _write(repo, dict.fromkeys(rels, PAGE + SENTENCE) | {f"uk/{rel}": _uk(base) for rel in rels})
    numbers = repo / translation_v2.READER_NUMBERS
    numbers.parent.mkdir(parents=True)

    def pages() -> list[tuple]:
        track, = translation_v2.build_translation_board(repo)["tracks"]
        assert track["stale"] == 3
        return [(page["rel"], page["visitors"]) for page in track["pages"]]

    assert pages() == [(rel, None) for rel in sorted(rels)]
    numbers.write_text(json.dumps({"from": "2026-09-25", "to": "2026-12-24", "visitors": {
        "/prerequisites": 5, "/prerequisites/basics/module-1.1-pods": 9}}), encoding="utf-8")
    assert pages() == [(rels[2], 9), (rels[0], 5), (rels[1], None)]
    numbers.write_text("{broken", encoding="utf-8")
    assert pages() == [(rel, None) for rel in sorted(rels)]


def test_a_short_page_with_unchanged_english_is_current_but_named_incomplete(repo: Path) -> None:
    """Defect class: a partial translation is reported as an English change, or its gap is hidden."""
    base = _write(repo, {"page.md": PAGE})
    _write(repo, {"uk/page.md": f"---\ntitle: Поди\nen_commit: {base}\n---\nКоротко.\n"})

    track, = translation_v2.build_translation_board(repo)["tracks"]

    assert (track["current"], track["stale"]) == (1, 0)
    assert track["pages"][0]["reason"].startswith("incomplete")


def test_new_reader_numbers_reach_an_open_board(repo: Path) -> None:
    """Defect class: the cached board keeps the old order after the visitor numbers were renewed."""
    path = Path(__file__).resolve().parent.parent / "scripts" / "local_api.py"
    spec = importlib.util.spec_from_file_location("local_api_uk_board", path)
    local_api = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = local_api
    spec.loader.exec_module(local_api)
    _write(repo, {"page.md": PAGE})
    numbers = repo / translation_v2.READER_NUMBERS
    numbers.parent.mkdir(parents=True)

    def visitors() -> int | None:
        _, body, _, _ = local_api.serve_request(repo, "/api/uk/board")
        return json.loads(body)["tracks"][0]["pages"][0]["visitors"]

    assert visitors() is None
    for count in (7, 1234):
        numbers.write_text(json.dumps({"from": "a", "to": "b", "visitors": {"/page": count}}), encoding="utf-8")
        assert visitors() == count


def test_committed_reader_numbers_name_real_pages() -> None:
    """Defect class: a renamed page or a mistyped route silently loses its place in the order."""
    root = Path(__file__).resolve().parent.parent
    readers = translation_v2._reader_numbers(root)
    routes = {translation_v2._route_for_rel(path.relative_to(root / DOCS).as_posix())
              for path in translation_v2._iter_en_pages(root)}
    assert readers["visitors"] and set(readers["visitors"]) <= routes
