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
HISTORY_SHA256 = "543e495a0e47eba9a57010dc5b24d1b10b065e058344245c4cff69e74576f74e"
NOTE_NAME = re.compile(r"\d{4}-\d{2}-\d{2}-[A-Za-z0-9][A-Za-z0-9._-]*\.md")


def problems(root: Path) -> list[str]:
    found = []
    labs = (root / LABS).read_text(encoding="utf-8")
    # Code blocks show commands for one proof; anywhere else a proof's name is a list entry.
    prose = re.sub(r"^ *```.*?^ *```", "", labs, flags=re.MULTILINE | re.DOTALL)
    for proof in re.findall(r"proofs/[\w.-]+\.json", prose):
        found.append(
            f"{LABS} lists {proof}. Drop this entry. "
            "The file in scripts/labs/proofs/ is the index entry; nothing else is needed."
        )
    if hashlib.sha256((root / HISTORY).read_bytes()).hexdigest() != HISTORY_SHA256:
        found.append(
            f"{HISTORY} is a closed archive, and this change edits it. Restore it from main and "
            f"put your note in a new file, {NOTES}/<date>-<branch>.md; see {NOTES}/README.md."
        )
    for path in sorted((root / NOTES).iterdir()):
        if path.name != "README.md" and not NOTE_NAME.fullmatch(path.name):
            found.append(f"{NOTES}/{path.name}: name each note <date>-<branch>.md, one file per change.")
    return found


def git(repo: Path, *args: str) -> subprocess.CompletedProcess[str]:
    settings = ("user.name=t", "user.email=t@example.invalid", "commit.gpgsign=false", "core.hooksPath=/dev/null")
    env = {key: value for key, value in os.environ.items() if not key.startswith("GIT_")}
    flags = [part for setting in settings for part in ("-c", setting)]
    command = ["git", *flags, *args]
    return subprocess.run(command, check=False, cwd=repo, env=env, capture_output=True, text=True, timeout=60)


def merge_two_lessons(repo: Path, write_note) -> subprocess.CompletedProcess[str]:
    """Branch two lessons of one topic from a base with the real shared files, then merge both."""
    for name in (LABS, HISTORY, f"{NOTES}/README.md"):
        (repo / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(ROOT / name, repo / name)
    assert git(repo, "init", "-q", "-b", "main").returncode == 0
    for branch in ("main", "claude/linux-8.1", "claude/linux-8.2"):
        if branch != "main":
            assert git(repo, "switch", "-q", "-c", branch, "main").returncode == 0
            proof = repo / "scripts/labs/proofs" / f"{branch.split('/')[1]}.json"
            proof.parent.mkdir(parents=True, exist_ok=True)
            proof.write_text(f'{{"page": "{branch}.md"}}\n', encoding="utf-8")
            write_note(repo, branch)
        assert git(repo, "add", "-A").returncode == 0
        assert git(repo, "commit", "-q", "-m", branch).returncode == 0
    return git(repo, "merge", "-q", "--no-edit", "claude/linux-8.1")


def test_no_shared_list_is_edited_by_hand():
    """Fails when a pull request adds its entry to a shared list again."""
    found = problems(ROOT)
    assert not found, "\n".join(found)


def test_two_lesson_branches_merge_without_a_conflict(tmp_path):
    """Fails when two notes of one date and topic conflict, or when a rule needs a shared line."""

    def write_note(repo: Path, branch: str) -> None:
        note = repo / NOTES / f"2026-12-23-{branch.replace('/', '-')}.md"
        note.write_text(f"**Linux networking.** Checked in {branch}.\n", encoding="utf-8")

    merge = merge_two_lessons(tmp_path, write_note)
    assert merge.returncode == 0, merge.stdout + merge.stderr
    assert len(list((tmp_path / NOTES).glob("2026-*.md"))) == 2
    assert problems(tmp_path) == []


def test_the_old_way_conflicts_and_is_refused(tmp_path):
    """Fails when an entry in a shared list gets past the check, however it is formatted."""

    def write_note(repo: Path, branch: str) -> None:
        lesson = branch.split("/")[1]
        entries = {HISTORY: f"\n**2026-12-23: {lesson}.** Checked.\n", LABS: f"\n- Linux\n  (`proofs/{lesson}.json`)\n"}
        for name, entry in entries.items():
            before = problems(repo)
            with (repo / name).open("a", encoding="utf-8") as shared:
                shared.write(entry)
            assert len(problems(repo)) == len(before) + 1, name

    merge = merge_two_lessons(tmp_path, write_note)
    assert merge.returncode != 0
    assert f"Merge conflict in {HISTORY}" in merge.stdout
    assert f"Merge conflict in {LABS}" in merge.stdout
