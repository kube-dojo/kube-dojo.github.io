"""The list of every lesson: rows follow the pages, and no state stands without a proof."""

import csv
import hashlib
import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts" / "content_upgrade"))
import every_lesson as el

LESSON = "k8s/cka/part1/module-1.1-a.md"
CLOUD = "cloud/aws/module-1.1-vpc.md"
MIXED = "k8s/cks/part1/module-1.4-metadata.md"
CHAPTER = "ai-history/ch-01-a.md"


def write(root: Path, page: str, body: str = "```bash\nkubectl get pods\n```\n") -> Path:
    path = root / el.DOCS / page
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(f"---\ntitle: x\n---\n{body}", encoding="utf8")
    return path


@pytest.fixture
def root(tmp_path, monkeypatch):
    for page in (LESSON, CHAPTER, "k8s/cka/index.md", f"uk/{LESSON}", "404.mdx"):
        write(tmp_path, page)
    write(tmp_path, CLOUD, "```bash\naws ec2 create-vpc\n```\n")
    (tmp_path / el.LIST).parent.mkdir(parents=True)
    monkeypatch.setattr(el, "ROOT", tmp_path)
    el.main(["build"])
    return tmp_path


def row(root: Path, page: str = LESSON) -> dict:
    return el.load(root)[page]


def test_one_row_for_each_english_lesson_and_chapter_without_hubs(root):
    assert set(el.load(root)) == {LESSON, CLOUD, CHAPTER}
    assert {p: r["kind"] for p, r in el.load(root).items()} == {
        LESSON: "can run", CLOUD: "cannot run", CHAPTER: "chapter"}


def test_added_page_is_new_removed_page_is_gone_and_entered_states_stay(root):
    el.main(["set", LESSON, "reader", "done", "#4964"])
    added = "k8s/cka/part1/module-1.2-b.md"
    write(root, added)
    (root / el.DOCS / CLOUD).unlink()
    said = el.main(["build"])
    assert f"new: {added}" in said and f"gone: {CLOUD}" in said
    assert set(el.load(root)) == {LESSON, added, CHAPTER}
    assert (row(root)["reader"], row(root)["reader_proof"]) == ("done", "#4964")
    assert row(root, added)["reader"] == "unknown"


@pytest.mark.parametrize("proof", ["", "seen by me", "run 12"])
@pytest.mark.parametrize("state", ["done", "partly"])
def test_state_without_pull_request_or_run_is_refused_and_not_saved(root, state, proof):
    before = (root / el.LIST).read_bytes()
    with pytest.raises(ValueError, match="without a pull request"):
        el.main(["set", LESSON, "reader", state, proof])
    assert (root / el.LIST).read_bytes() == before


def test_state_typed_into_the_file_without_proof_is_refused(root):
    path = root / el.LIST
    rows = list(csv.DictReader(path.open(encoding="utf8", newline="")))
    rows[0]["judge"] = "done"
    el.save(root, rows)
    with pytest.raises(ValueError, match="without a pull request"):
        el.main(["build"])


def test_page_is_finished_only_with_every_step_proved(root):
    for step in ("commands", "reader", "judge"):
        el.main(["set", LESSON, step, "done", "run 52579063484", "3"])
    with pytest.raises(ValueError, match="0 faults"):
        el.main(["set", LESSON, "repaired", "done", "#1"])
    el.main(["set", LESSON, "repaired", "done", "#1", "0"])
    assert row(root)["finished"] == "no"
    el.main(["set", LESSON, "public", "done", "#1"])
    assert row(root)["finished"] == "yes"


def test_only_commands_we_cannot_run_may_be_compared_instead(root):
    el.main(["set", CLOUD, "commands", "compared", "#1"])
    with pytest.raises(ValueError, match="cannot run"):
        el.main(["set", LESSON, "commands", "compared", "#1"])


def test_chapter_is_finished_after_sources_reader_and_judge_unless_a_fault_is_open(root):
    for step in ("sources", "reader", "judge"):
        assert row(root, CHAPTER)["finished"] == "no"
        el.main(["set", CHAPTER, step, "done", "#1", "1"])
    assert row(root, CHAPTER)["finished"] == "no"
    el.main(["set", CHAPTER, "judge", "done", "#1", "0"])
    assert row(root, CHAPTER)["finished"] == "yes"


def test_comparison_alone_does_not_finish_a_page_that_also_has_local_commands(root):
    write(root, MIXED, "```bash\naws sts get-caller-identity\n```\n" + "```bash\nkubectl get pods\n```\n" * 5)
    el.main(["build"])
    assert row(root, MIXED)["kind"] == "partly"
    for proof in ("#1", "run 52579063484"):
        with pytest.raises(ValueError, match="run of the other commands"):
            el.main(["set", MIXED, "commands", "compared", proof])
    el.main(["set", MIXED, "commands", "compared", "run 52579063484; #1"])
    assert row(root, MIXED)["commands"] == "compared"


def test_changed_code_makes_the_run_unknown_and_changed_words_do_not(root):
    el.main(["set", LESSON, "commands", "done", "#1"])
    write(root, LESSON, "Better words.\n```bash\nkubectl get pods\n```\n")
    el.main(["build"])
    assert row(root)["commands"] == "done"
    write(root, LESSON, "```bash\nkubectl delete pods --all\n```\n")
    assert "code changed" in el.main(["build"])
    assert (row(root)["commands"], row(root)["commands_proof"]) == ("unknown", "")


def lab_proof(root: Path, page: str, name: str) -> tuple[str, bytes]:
    text = (root / el.DOCS / page).read_bytes()
    data = json.dumps({"page": f"{el.DOCS}/{page}", "page_sha256": hashlib.sha256(text).hexdigest(),
                       "blocks": [{"run": "required"}]}).encode()
    path = root / "scripts/labs/proofs" / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return f"scripts/labs/proofs/{name}", data


def test_lab_run_counts_only_for_the_text_and_proof_that_ran(root):
    other, late = "k8s/cka/part1/module-1.2-b.md", "k8s/cka/part1/module-1.3-c.md"
    for page in (other, late):
        write(root, page)
    el.main(["build"])
    proofs = [lab_proof(root, LESSON, "a.json"), lab_proof(root, other, "b.json"), lab_proof(root, late, "c.json")]
    write(root, other, "changed after the run\n")
    tree = "\n".join(f"100644 blob {hashlib.sha1(b'blob %d\0' % len(d) + d).hexdigest()}\t{n}" for n, d in proofs[:2])
    run = {"workflowName": "Lab proofs on kind", "event": "push", "headBranch": "main", "headSha": "abc", "conclusion": "success"}

    def ask(_root, program, *_rest):
        return (json.dumps(run) if program == "gh" else tree).encode()

    rows = el.load(root)
    rows[LESSON].update(commands="partly", commands_proof="run 11111111 (0 of 1 blocks); #7 cloud part compared")
    assert el.lab_run(root, rows, "52579063484", ask) == [LESSON]
    assert rows[LESSON]["commands_proof"] == "run 52579063484 (1 of 1 blocks); #7 cloud part compared"
    run["conclusion"] = "failure"
    with pytest.raises(ValueError, match="not a green full run"):
        el.lab_run(root, rows, "52579063484", ask)


def test_estimate_counts_the_loss_of_overlapping_runs_once_in_the_lower_limit(root):
    runs = [{"step": step, "pool": pool, "status": "done", "lesson": str(n), "minutes": 30, "week_points": 2,
             "started_at": "10:00", "finished_at": "10:30"}
            for step, pool in (("read", "codex:b"), ("refute", "gemini:b")) for n in range(5)]
    said = el.estimate(list(el.load(root).values()), runs)
    assert "read by codex: 5 runs, 5 lessons; per page 30.0 minutes, 0.40 to 2.00 % of a week" in said
    assert "codex reads, gemini judges, 3 all: 3 hours" in said
