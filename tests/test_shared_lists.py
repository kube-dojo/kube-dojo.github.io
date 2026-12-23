"""Lesson pull requests must not edit a shared list (#4925).

Every lesson used to add a line to docs/labs/README.md and to
docs/changelog-history.md, so each landing put the other open lessons in
conflict. The proof files are now the lab index, and each change note is its
own file in docs/changelog/.
"""

import os
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LABS = "docs/labs/README.md"
HISTORY = "docs/changelog-history.md"
NOTES = "docs/changelog"
CLOSED_ENTRIES = 171
NOTE_NAME = re.compile(r"\d{4}-\d{2}-\d{2}-[a-z0-9][a-z0-9.-]*\.md")


def problems(root: Path) -> list[str]:
    found = []
    labs = (root / LABS).read_text(encoding="utf-8")
    for line in re.findall(r"^\s*[-*] .*proofs/[\w.-]+\.json.*$", labs, re.MULTILINE):
        found.append(
            f"{LABS} lists a proof: {line.strip()[:90]!r}. Drop this line. "
            "The file in scripts/labs/proofs/ is the index entry; nothing else is needed."
        )
    entries = len(re.findall(r"^[-*] ", (root / HISTORY).read_text(encoding="utf-8"), re.MULTILINE))
    if entries != CLOSED_ENTRIES:
        found.append(
            f"{HISTORY} has {entries} entries, but it is a closed archive of {CLOSED_ENTRIES}. "
            f"Restore it from main and put your note in a new file, {NOTES}/<date>-<slug>.md; see {NOTES}/README.md."
        )
    for path in sorted((root / NOTES).iterdir()):
        if path.name != "README.md" and not NOTE_NAME.fullmatch(path.name):
            found.append(f"{NOTES}/{path.name}: name each note <date>-<slug>.md, one file per change.")
    return found


def git(repo: Path, *args: str) -> subprocess.CompletedProcess[str]:
    settings = ("user.name=t", "user.email=t@example.invalid", "commit.gpgsign=false", "core.hooksPath=/dev/null")
    env = {key: value for key, value in os.environ.items() if not key.startswith("GIT_")}
    flags = [part for setting in settings for part in ("-c", setting)]
    command = ["git", *flags, *args]
    return subprocess.run(command, check=False, cwd=repo, env=env, capture_output=True, text=True, timeout=60)


def merge_two_lessons(repo: Path, write_lesson) -> subprocess.CompletedProcess[str]:
    """Branch two lessons from one base that has the real shared files, then merge both."""
    for name in (LABS, HISTORY, f"{NOTES}/README.md"):
        (repo / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(ROOT / name, repo / name)
    assert git(repo, "init", "-q", "-b", "main").returncode == 0
    for branch, lesson in ((None, None), ("one", "linux-8.1-one"), ("two", "linux-8.2-two")):
        if branch:
            assert git(repo, "switch", "-q", "-c", branch, "main").returncode == 0
            (repo / "scripts/labs/proofs").mkdir(parents=True, exist_ok=True)
            (repo / f"scripts/labs/proofs/{lesson}.json").write_text(f'{{"page": "{lesson}.md"}}\n', encoding="utf-8")
            write_lesson(repo, lesson)
        assert git(repo, "add", "-A").returncode == 0
        assert git(repo, "commit", "-q", "-m", branch or "base").returncode == 0
    return git(repo, "merge", "-q", "--no-edit", "one")


def test_no_shared_list_is_edited_by_hand():
    """Fails when a pull request adds its line to a shared list again."""
    found = problems(ROOT)
    assert not found, "\n".join(found)


def test_two_lesson_branches_merge_without_a_conflict(tmp_path):
    """Fails when a lesson that follows the rules conflicts, or when a rule needs a shared line."""

    def write_lesson(repo: Path, lesson: str) -> None:
        (repo / NOTES / f"2026-12-23-{lesson}.md").write_text(f"**{lesson}.** Checked.\n", encoding="utf-8")

    merge = merge_two_lessons(tmp_path, write_lesson)
    assert merge.returncode == 0, merge.stdout + merge.stderr
    assert len(list((tmp_path / NOTES).glob("2026-*.md"))) == 2
    assert problems(tmp_path) == []


def test_the_old_way_conflicts_and_is_refused_with_the_new_way(tmp_path):
    """Fails when an open pull request can still land its lines in the shared lists."""

    def write_lesson(repo: Path, lesson: str) -> None:
        history = repo / HISTORY
        heading = "## December 2026\n\n"
        text = history.read_text(encoding="utf-8")
        assert heading in text
        history.write_text(text.replace(heading, f"{heading}- **2026-12-23 — {lesson}.**\n\n", 1), encoding="utf-8")
        labs = repo / LABS
        line = f"  - Linux, {lesson} (`proofs/{lesson}.json`)\n"
        labs.write_text(labs.read_text(encoding="utf-8") + line, encoding="utf-8")
        found = "\n".join(problems(repo))
        assert "Drop this line" in found
        assert f"{NOTES}/<date>-<slug>.md" in found

    merge = merge_two_lessons(tmp_path, write_lesson)
    assert merge.returncode != 0
    assert f"Merge conflict in {HISTORY}" in merge.stdout
    assert f"Merge conflict in {LABS}" in merge.stdout
