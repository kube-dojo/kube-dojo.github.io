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
# A lesson never edits these files, in any format. Change a digest only when the
# pull request is about the lab guide itself or corrects an old archive entry.
SHA256 = {
    LABS: "c11864764dffbdb4eae435272fc912823a0f4d526ce51531f869993b3b4a0740",
    HISTORY: "5b84e069f6ef8bbfedafdf7ea8567cb12f4ba5266d23b39e4cc8954e64e15bfc",
}
INSTEAD = {
    LABS: "The proof file in scripts/labs/proofs/ is the index entry; nothing else is needed",
    HISTORY: f"Put your note in a new file, {NOTES}/<pull request number>.md; see {NOTES}/README.md",
}


def problems(root: Path) -> list[str]:
    found = [
        f"{name} changed. A lesson adds no line there: restore the file from main. {INSTEAD[name]}. "
        "Only a change of the file's own text updates its digest in tests/test_shared_lists.py."
        for name, digest in SHA256.items()
        if hashlib.sha256((root / name).read_bytes()).hexdigest() != digest
    ]
    for path in sorted((root / NOTES).iterdir()):
        if path.name != "README.md" and not re.fullmatch(r"[1-9]\d*\.md", path.name):
            found.append(f"{NOTES}/{path.name}: name the note after its pull request, such as {NOTES}/4910.md.")
    return found


def git(repo: Path, *args: str) -> subprocess.CompletedProcess[str]:
    settings = ("user.name=t", "user.email=t@example.invalid", "commit.gpgsign=false", "core.hooksPath=/dev/null")
    env = {key: value for key, value in os.environ.items() if not key.startswith("GIT_")}
    flags = [part for setting in settings for part in ("-c", setting)]
    command = ["git", *flags, *args]
    return subprocess.run(command, check=False, cwd=repo, env=env, capture_output=True, text=True, timeout=60)


def conflicts_of_two_lessons(repo: Path, write_lesson) -> list[str]:
    """Branch pull requests 1 and 2 from the real shared files, merge both, return the conflicts."""
    for name in (LABS, HISTORY, f"{NOTES}/README.md"):
        (repo / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(ROOT / name, repo / name)
    assert git(repo, "init", "-q", "-b", "main").returncode == 0
    for number in (0, 1, 2):
        if number:
            assert git(repo, "switch", "-q", "-c", f"pr-{number}", "main").returncode == 0
            write_lesson(repo, number)
        assert git(repo, "add", "-A").returncode == 0
        assert git(repo, "commit", "-q", "-m", f"change {number}").returncode == 0
    merge = git(repo, "merge", "-q", "--no-edit", "pr-1")
    conflicts = git(repo, "diff", "--name-only", "--diff-filter=U").stdout.split()
    assert (merge.returncode == 0) == (not conflicts), merge.stderr
    return conflicts


def test_no_shared_list_is_edited_by_hand():
    """Fails when a pull request adds its entry to a shared list again."""
    found = problems(ROOT)
    assert not found, "\n".join(found)


def test_two_lesson_branches_merge_without_a_conflict(tmp_path):
    """Fails when two lessons of one date and topic conflict, or when a rule needs a shared line."""

    def write_lesson(repo: Path, number: int) -> None:
        proof = repo / f"scripts/labs/proofs/linux-3.{number}.json"
        proof.parent.mkdir(parents=True, exist_ok=True)
        proof.write_text(f'{{"page": "module-3.{number}.md"}}\n', encoding="utf-8")
        note = repo / NOTES / f"{number}.md"
        note.write_text(f"**2026-12-23: Linux networking.** Module 3.{number}.\n", encoding="utf-8")

    assert conflicts_of_two_lessons(tmp_path, write_lesson) == []
    assert {"1.md", "2.md"} <= {path.name for path in (tmp_path / NOTES).iterdir()}
    assert problems(tmp_path) == []


def test_the_old_way_conflicts_and_is_refused(tmp_path):
    """Fails when an entry in a shared list gets past the check."""

    def write_lesson(repo: Path, number: int) -> None:
        for done, name in enumerate((LABS, HISTORY)):
            with (repo / name).open("a", encoding="utf-8") as shared:
                shared.write(f"\n- Linux 3.{number} (`linux-3.{number}.json`)\n")
            assert len(problems(repo)) == done + 1, name

    assert conflicts_of_two_lessons(tmp_path, write_lesson) == sorted([HISTORY, LABS])
