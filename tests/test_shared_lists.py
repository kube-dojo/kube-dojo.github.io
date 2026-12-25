"""Lesson pull requests must not edit a shared list (#4925).

Every lesson used to add a line to docs/labs/README.md and to
docs/changelog-history.md, so each landing put the other open lessons in
conflict. The proof files are now the lab index, and each change note is its
own file in docs/changelog/.
"""

import hashlib
import json
import os
import re
import shutil
import subprocess
from collections.abc import Mapping
from pathlib import Path, PurePosixPath

import pytest

ROOT = Path(__file__).resolve().parents[1]
LABS = "docs/labs/README.md"
HISTORY = "docs/changelog-history.md"
NOTES = "docs/changelog"
# A lesson never edits these files, in any format. Change a digest only when the
# pull request is about the lab guide itself or corrects an old archive entry.
SHA256 = {
    LABS: "797619928c88960fe9248d005b34dc399b8c99b6e91e496ccfb445d16567f3d0",
    HISTORY: "eeb7b3443862d0ad2c6ab602409fd8f557ed0ec470e734bc6c78526ed3e2902a",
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
            found.append(f"{NOTES}/{path.name}: name the note after your own pull request, <number>.md.")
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


def pull_request_number(env: Mapping[str, str]) -> tuple[int | None, str | None, str | None]:
    """Return (number, unknown_reason, error) from the GitHub Actions environment.

    Never guesses a pull request number when the event is not pull_request.
    Fails closed when GITHUB_EVENT_NAME is pull_request but the payload lacks a valid number.
    """
    event_name = env.get("GITHUB_EVENT_NAME")
    if event_name != "pull_request":
        label = event_name or "unset"
        return (
            None,
            f"pull request number unknown (GITHUB_EVENT_NAME={label}); PR-note name check did not guess",
            None,
        )
    event_path = env.get("GITHUB_EVENT_PATH")
    if not event_path:
        return None, None, "GITHUB_EVENT_NAME=pull_request but GITHUB_EVENT_PATH is unset"
    try:
        payload = json.loads(Path(event_path).read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        return None, None, f"GITHUB_EVENT_NAME=pull_request but event payload is unreadable: {exc}"
    pr = payload.get("pull_request") if isinstance(payload, dict) else None
    number = pr.get("number") if isinstance(pr, dict) else None
    if type(number) is not int or number <= 0:
        return None, None, f"GITHUB_EVENT_NAME=pull_request but pull_request.number is invalid: {number!r}"
    return number, None, None


def added_notes(repo: Path, base: str = "HEAD^1", head: str = "HEAD") -> list[str]:
    """Return changelog note paths under docs/changelog/ newly added between base and head."""
    diff = git(repo, "diff", "--name-only", "--no-renames", "--diff-filter=A", base, head, "--", NOTES)
    if diff.returncode != 0:
        raise RuntimeError(f"cannot determine changelog notes added in {base}..{head}: {diff.stderr.strip()}")
    notes: list[str] = []
    for raw in sorted(line.strip() for line in diff.stdout.splitlines() if line.strip()):
        rel = PurePosixPath(raw).relative_to(NOTES).as_posix()
        if rel != "README.md":
            notes.append(rel)
    return notes


def note_number_problems(
    repo: Path,
    env: Mapping[str, str],
    base: str = "HEAD^1",
    head: str = "HEAD",
) -> tuple[list[str], str | None]:
    """Check that every changelog note added by a pull request is named <pr-number>.md.

    Returns (errors, unknown_reason). When the pull request number is not known,
    returns ([], reason) without guessing.
    """
    number, unknown_reason, error = pull_request_number(env)
    if error is not None:
        return [error], None
    if number is None:
        return [], unknown_reason
    try:
        added = added_notes(repo, base=base, head=head)
    except RuntimeError as exc:
        return [str(exc)], None
    expected = f"{number}.md"
    errors = [
        f"{NOTES}/{name}: added by pull request #{number}, so name the note {NOTES}/{expected} "
        "(not another pull request's number)."
        for name in added
        if name != expected
    ]
    return errors, None


def test_no_shared_list_is_edited_by_hand():
    """Fails when a pull request adds its entry to a shared list again."""
    found = problems(ROOT)
    assert not found, "\n".join(found)


def test_new_changelog_note_matches_pull_request_number():
    """Fails when a pull request adds a changelog note named after another pull request (#4926 F5)."""
    errors, unknown_reason = note_number_problems(ROOT, os.environ)
    if unknown_reason is not None:
        pytest.skip(unknown_reason)
    assert not errors, "\n".join(errors)


def test_note_named_for_another_pull_request_is_refused(tmp_path):
    """Fails when a PR adds a note named with another PR's number, or when unknown PR numbers are guessed (#4926 F5)."""
    repo = tmp_path / "repo"
    notes_dir = repo / NOTES
    notes_dir.mkdir(parents=True)
    (notes_dir / "README.md").write_text("# Notes\n", encoding="utf-8")
    (notes_dir / "4944.md").write_text("Pre-existing note from an earlier PR.\n", encoding="utf-8")
    assert git(repo, "init", "-q", "-b", "main").returncode == 0
    assert git(repo, "add", "-A").returncode == 0
    assert git(repo, "commit", "-q", "-m", "base").returncode == 0

    event_file = tmp_path / "event.json"
    event_file.write_text(json.dumps({"pull_request": {"number": 5002}}), encoding="utf-8")
    pr_env = {"GITHUB_EVENT_NAME": "pull_request", "GITHUB_EVENT_PATH": str(event_file)}

    # Adding a note named with another PR's number must fail; pre-existing 4944.md is not flagged.
    assert git(repo, "switch", "-q", "-c", "pr-5002", "main").returncode == 0
    (notes_dir / "4999.md").write_text("Wrong PR number.\n", encoding="utf-8")
    assert git(repo, "add", "-A").returncode == 0
    assert git(repo, "commit", "-q", "-m", "add wrong note").returncode == 0
    errors, unknown = note_number_problems(repo, pr_env)
    assert unknown is None
    assert len(errors) == 1 and "4999.md" in errors[0] and "5002.md" in errors[0]

    # When the PR number is unknown (local run or merge_group), the check says so and does not guess.
    for non_pr_env in ({}, {"GITHUB_EVENT_NAME": "merge_group"}):
        errors, unknown = note_number_problems(repo, non_pr_env)
        assert errors == []
        assert unknown is not None and "unknown" in unknown

    # When GITHUB_EVENT_NAME=pull_request is set with an invalid payload, fail closed instead of guessing.
    bad_event = tmp_path / "bad.json"
    bad_event.write_text('{"pull_request": {"number": "5002"}}', encoding="utf-8")
    errors, unknown = note_number_problems(
        repo, {"GITHUB_EVENT_NAME": "pull_request", "GITHUB_EVENT_PATH": str(bad_event)}
    )
    assert unknown is None and errors

    # Naming the new note after the PR that brings it passes.
    (notes_dir / "4999.md").unlink()
    (notes_dir / "5002.md").write_text("Own PR number.\n", encoding="utf-8")
    assert git(repo, "add", "-A").returncode == 0
    assert git(repo, "commit", "-q", "--amend", "-m", "add own note").returncode == 0
    errors, unknown = note_number_problems(repo, pr_env)
    assert errors == [] and unknown is None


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
