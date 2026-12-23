"""Lesson pull requests must not edit a shared list (#4925).

Every lesson used to add a line to docs/labs/README.md and to
docs/changelog-history.md, so each landing put the other open lessons in
conflict. The proof files are now the lab index, and each change note is its
own file in docs/changelog/.
"""

import hashlib
import os
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LABS = "docs/labs/README.md"
HISTORY = "docs/changelog-history.md"
NOTES = "docs/changelog"
# The archive is closed, so any edit is refused. Change this only to correct an old entry.
HISTORY_SHA256 = "013a2c0087bff23dd977673cfe06e793b92a95b07154f88302cb3a4f81105ba7"
# What an entry for one lab needs: the name of its proof, or a link to its pull request or run.
LAB_ENTRY = re.compile(r"proofs/[\w.-]+\.json|/pull/\d+|/actions/runs/\d+")
NOTE = re.compile(r"\d{4}-\d{2}-\d{2}/.+\.md")


def problems(root: Path) -> list[str]:
    found = [
        f"{LABS} has an entry for one lab: {entry}. Drop it. The file in scripts/labs/proofs/ is "
        "the index entry; nothing else is needed. Commands in the README use proofs/<name>.json."
        for entry in LAB_ENTRY.findall((root / LABS).read_text(encoding="utf-8"))
    ]
    if hashlib.sha256((root / HISTORY).read_bytes()).hexdigest() != HISTORY_SHA256:
        found.append(
            f"{HISTORY} is a closed archive, and this change edits it. Restore it from main and "
            f"put your note in a new file, {NOTES}/<date>/<branch>.md; see {NOTES}/README.md."
        )
    for path in sorted((root / NOTES).rglob("*")):
        name = path.relative_to(root / NOTES).as_posix()
        if path.is_file() and name != "README.md" and not NOTE.fullmatch(name):
            found.append(f"{NOTES}/{name}: name each note <date>/<branch>.md, one file per change.")
    return found


def git(repo: Path, *args: str) -> subprocess.CompletedProcess[str]:
    settings = ("user.name=t", "user.email=t@example.invalid", "commit.gpgsign=false", "core.hooksPath=/dev/null")
    env = {key: value for key, value in os.environ.items() if not key.startswith("GIT_")}
    flags = [part for setting in settings for part in ("-c", setting)]
    command = ["git", *flags, *args]
    return subprocess.run(command, check=False, cwd=repo, env=env, capture_output=True, text=True, timeout=60)


def conflicts_of_two_lessons(repo: Path, write_note) -> list[str]:
    """Branch two lessons from a base with the real shared files, merge both, return the conflicts."""
    for name in (LABS, HISTORY, f"{NOTES}/README.md"):
        (repo / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(ROOT / name, repo / name)
    assert git(repo, "init", "-q", "-b", "main").returncode == 0
    # Two names that differ only in "/" and "-", for one topic.
    first, second = "claude/linux/networking", "claude/linux-networking"
    for branch in ("main", first, second):
        if branch != "main":
            assert git(repo, "switch", "-q", "-c", branch, "main").returncode == 0
            write_note(repo, branch)
        assert git(repo, "add", "-A").returncode == 0
        assert git(repo, "commit", "-q", "-m", branch).returncode == 0
    merge = git(repo, "merge", "-q", "--no-edit", first)
    conflicts = git(repo, "diff", "--name-only", "--diff-filter=U").stdout.split()
    assert (merge.returncode == 0) == (not conflicts), merge.stderr
    return conflicts


def test_no_shared_list_is_edited_by_hand():
    """Fails when a pull request adds its entry to a shared list again."""
    found = problems(ROOT)
    assert not found, "\n".join(found)


def test_two_lesson_branches_merge_without_a_conflict(tmp_path):
    """Fails when two notes of one date and topic conflict, or when a rule needs a shared line."""

    def write_note(repo: Path, branch: str) -> None:
        note = repo / NOTES / "2026-12-23" / f"{branch}.md"
        note.parent.mkdir(parents=True)
        note.write_text(f"**Linux networking.** Checked in {branch}.\n", encoding="utf-8")

    assert conflicts_of_two_lessons(tmp_path, write_note) == []
    assert len(list((tmp_path / NOTES / "2026-12-23").rglob("*.md"))) == 2
    assert problems(tmp_path) == []


def test_the_old_way_conflicts_and_is_refused(tmp_path):
    """Fails when an entry in a shared list gets past the check, however it is formatted."""

    def write_note(repo: Path, branch: str) -> None:
        lesson = branch.replace("/", "_")
        for name, entry in (
            (HISTORY, f"\n**2026-12-23: {lesson}.** Checked.\n"),
            (LABS, f"\n- Linux\n  (`proofs/{lesson}.json`)\n"),
            (LABS, f"\n```bash\ngit log -- scripts/labs/proofs/{lesson}.json\n```\n"),
            (LABS, "\n- Linux, [lab checks](https://github.com/o/r/pull/4910/checks)\n"),
        ):
            before = problems(repo)
            with (repo / name).open("a", encoding="utf-8") as shared:
                shared.write(entry)
            assert len(problems(repo)) == len(before) + 1, entry

    assert conflicts_of_two_lessons(tmp_path, write_note) == sorted([HISTORY, LABS])
