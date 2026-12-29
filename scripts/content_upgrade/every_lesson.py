#!/usr/bin/env python3
"""One row for each English lesson and book chapter: which steps to "finished" are proved.

The rule and the steps are in docs/content-upgrade/every-lesson.md, the rows in every-lesson.csv beside it.

every_lesson.py build                             read the pages again, keep the entered states, print the counts
every_lesson.py set PAGE STEP STATE PROOF [OPEN]  enter one state; OPEN is the number of confirmed faults still there
every_lesson.py lab-run RUN                       enter a green run of "Lab proofs on kind" on main for its pages
every_lesson.py estimate RUNS_JSONL               what reading and judging cost in the measured runs, times the pages

PAGE is the address in the list, STEP one of commands, sources, reader, judge, repaired, public.
"""

from __future__ import annotations

import csv
import hashlib
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from quality.content_inventory import build_inventory

ROOT = Path(__file__).resolve().parents[2]
LIST = "docs/content-upgrade/every-lesson.csv"
DOCS = "src/content/docs"
STEPS = ("commands", "sources", "reader", "judge", "repaired", "public")
STATES = {"unknown", "partly", "done", "compared", "not needed"}
FINISHED = {"done", "compared", "not needed"}
PROOF = re.compile(r"#\d+|\brun \d{8,}")
COLUMNS = ("order", "page", "course", "kind", "finished", *(c for s in STEPS for c in (s, f"{s}_proof")),
           "open_faults", "older_record", "code")
# The order of the courses. The longest matching start of the address counts.
ORDER = ("k8s/cka", "k8s/ckad", "prerequisites/zero-to-terminal", "prerequisites/cloud-native-101",
         "prerequisites/kubernetes-basics", "prerequisites/philosophy-design", "prerequisites/git-deep-dive",
         "prerequisites", "linux/foundations", "linux/security", "linux", "k8s/cks", "k8s/kcna", "k8s/kcsa",
         "k8s/ckne", "k8s/lfcs", "k8s", "cloud", "platform/foundations", "platform/disciplines", "platform",
         "on-premises", "ai", "ai-ml-engineering", "ai-history")
COMMANDS = {"bash", "sh", "shell", "console", "zsh", "powershell", "python"}
PICTURES = {"", "text", "ascii", "mermaid", "timeline", "markdown", "md"}
# Commands and libraries that need a paid account or special hardware.
NOT_HERE = re.compile(
    r"(?:^|[|&;(`]|\bsudo )\s*(?:aws|gcloud|gsutil|bq|az|azcopy|eksctl|nvidia-smi|rocm-smi|nvcc|dcgmi|ipmitool|racadm)\s"
    r"|^\s*(?:import|from)\s+(?:openai|anthropic|boto3|google\.cloud|azure|vertexai)\b", re.M)


def blocks(text: str) -> list[tuple[str, str]]:
    """Every fenced block of a page as (language, content)."""
    found, fence = [], None
    for line in text.splitlines():
        bare = line.strip()
        if fence is None:
            opening = re.fullmatch(r"(`{3,}|~{3,})\s*([^\s`{]*)[^`]*", bare)
            if opening:
                fence, lang, body = opening[1], opening[2].lower(), []
        elif bare and set(bare) == {fence[0]} and len(bare) >= len(fence):
            found.append((lang, "\n".join(body)))
            fence = None
        else:
            body.append(line)
    return found


def kind_and_code(page: str, text: str) -> tuple[str, str]:
    """What the page asks a learner to run, and a digest that changes when its code changes."""
    if page.startswith("ai-history/"):
        return "chapter", ""
    code = [b for b in blocks(text) if b[0] not in PICTURES]
    typed = [body for lang, body in code if lang in COMMANDS]
    if not typed:
        return "no commands", ""
    away = sum(bool(NOT_HERE.search(body)) for body in typed)
    # From a quarter of the blocks on, the other commands build on the account or the hardware too.
    kind = "can run" if not away else "cannot run" if away * 4 >= len(typed) else "partly"
    return kind, hashlib.sha256(json.dumps(code).encode()).hexdigest()[:12]


def natural(page: str) -> list:
    return [(0, int(part), "") if part.isdigit() else (1, 0, part) for part in re.split(r"(\d+)", page) if part]


def rank(page: str) -> int:
    starts = [start for start in ORDER if page.startswith(start + "/")]
    return ORDER.index(max(starts, key=len)) if starts else len(ORDER)


def course(page: str) -> str:
    return "/".join(page.split("/")[:2 if page.startswith("k8s/") else 1])


def older_record(root: Path, page: str, digest: str, receipts: dict) -> str:
    """What the records from before the rule say. They never set a state."""
    receipt = receipts.get(page)
    frozen = bool(receipt and receipt.get("page_digest") == digest and receipt.get("acceptance_refs"))
    if page.startswith("ai-history/"):
        path = root / "docs/research/ai-history/chapters" / Path(page).stem / "status.yaml"
        if not path.exists():
            return "no book record"
        data = yaml.safe_load(path.read_text(encoding="utf8"))
        claims = data.get("claim_counts") or data.get("claims")
        if not isinstance(claims, dict):
            claims = {colour: data.get(f"{colour}_claims") for colour in ("green", "yellow", "red")}
        counted = [f"{claims[c]} {c}" for c in ("green", "yellow", "red") if isinstance(claims.get(c), int)]
        return (f"book: {data.get('status')}; claims: {', '.join(counted) or 'not counted'}"
                + ("; accepted, frozen" if frozen else ""))
    if not receipt:
        return ""
    if receipt.get("page_digest") != digest:
        return "review of an older text"
    return "accepted, frozen" if frozen else f"review: {receipt.get('disposition')}"


def spare(kind: str) -> set[str]:
    """The steps that the rule does not ask of this kind of page."""
    if kind == "chapter":
        return {"commands", "repaired", "public"}
    return {"commands", "sources"} if kind == "no commands" else {"sources"}


def check(row: dict) -> None:
    """Refuse a row that claims more than it proves."""
    def refuse(why: str) -> None:
        raise ValueError(f"{row['page']}: {why}")

    for step in STEPS:
        state, proof = row[step], row[f"{step}_proof"]
        if state not in STATES:
            refuse(f"{step}: no such state: {state!r}")
        if state in {"partly", "done", "compared"} and not PROOF.search(proof):
            refuse(f"{step} is {state!r} without a pull request (#123) or run number (run 12345678)")
        if (state == "not needed") != (step in spare(row["kind"])):
            refuse(f"{step} cannot be {state!r} for a page of the kind {row['kind']!r}")
        if state == "compared" and (step != "commands" or row["kind"] == "can run"):
            refuse("only commands that we cannot run are compared with the documentation instead")
        if state == "compared" and row["kind"] == "partly" and not (
                re.search(r"#\d+", proof) and re.search(r"\brun \d{8,}", proof)):
            refuse("compared needs the comparison (#123) and the run of the other commands (run 12345678)")
    if row["open_faults"] and not row["open_faults"].isdigit():
        refuse("open faults must be a number")
    if row["repaired"] == "done" and (row["judge"] != "done" or row["open_faults"] != "0"):
        refuse("repaired is done only when the judge is done and 0 faults are open")


def load(root: Path) -> dict[str, dict]:
    path = root / LIST
    if not path.exists():
        return {}
    with path.open(encoding="utf8", newline="") as file:
        return {row["page"]: row for row in csv.DictReader(file)}


def build(root: Path, old: dict[str, dict]) -> tuple[list[dict], list[str]]:
    """The rows for the pages of today and what changed since the old rows."""
    notes, rows = [], []
    ledger = root / "docs/content-upgrade/page-reviews.json"
    receipts = {r["path"]: r for r in json.loads(ledger.read_text(encoding="utf8"))["pages"]} if ledger.exists() else {}
    pages = {p["path"]: p["source_digest"] for p in build_inventory(root / DOCS)["pages"]
             if p["locale"] == "en" and p["type"] != "hub" and "/" in p["path"]}
    place: Counter = Counter()
    for page in sorted(pages, key=lambda p: (rank(p), natural(p))):
        kind, code = kind_and_code(page, (root / DOCS / page).read_text(encoding="utf8"))
        row = {c: "" for c in COLUMNS} | {s: "unknown" for s in STEPS} | old.get(page, {})
        if page not in old:
            notes.append(f"new: {page}")
        elif row["commands"] in {"partly", "done", "compared"} and row["code"] != code:
            notes.append(f"code changed, run it again: {page} (was {row['commands']}, {row['commands_proof']})")
            row.update(commands="unknown", commands_proof="")
        for step in STEPS:
            if step in spare(kind):
                row.update({step: "not needed", f"{step}_proof": ""})
            elif row[step] == "not needed":
                row[step] = "unknown"
        stage = "book" if kind == "chapter" else f"{rank(page) + 2:02d}"
        place[stage] += 1
        first = "01-" if row["open_faults"] not in {"", "0"} and kind != "chapter" else ""
        row.update(page=page, course=course(page), kind=kind, code=code, order=f"{first}{stage}-{place[stage]:03d}",
                   older_record=older_record(root, page, pages[page], receipts),
                   finished="yes" if row["open_faults"] == "0" and all(row[s] in FINISHED for s in STEPS) else "no")
        check(row)
        rows.append(row)
    notes += [f"gone: {page} ({', '.join(f'{s} {row[s]} {row[s + '_proof']}'.strip() for s in STEPS)})"
              for page, row in old.items() if page not in pages]
    return sorted(rows, key=lambda r: r["order"]), notes


def save(root: Path, rows: list[dict]) -> None:
    with (root / LIST).open("w", encoding="utf8", newline="") as file:
        writer = csv.DictWriter(file, COLUMNS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def counts(rows: list[dict]) -> str:
    """One line for each course: pages, kinds, steps done (and begun), open faults."""
    lines = ["| Course | Pages | Can run / partly / cannot / none | " + " | ".join(STEPS) + " | Open faults | Finished |",
             "|" + "---|" * (len(STEPS) + 5)]
    for name in [*sorted({r["course"] for r in rows}, key=lambda c: (rank(c + "/"), c)), "all"]:
        some = [r for r in rows if name in ("all", r["course"])]
        kinds = Counter(r["kind"] for r in some)
        cells = [name, len(some), " / ".join(str(kinds[k]) for k in ("can run", "partly", "cannot run", "no commands"))]
        for step in STEPS:
            states = Counter(r[step] for r in some)
            cells.append(f"{states['done'] + states['compared']} (+{states['partly']})")
        cells += [sum(int(r["open_faults"] or 0) for r in some), sum(r["finished"] == "yes" for r in some)]
        lines.append("| " + " | ".join(map(str, cells)) + " |")
    return "\n".join(lines)


def output(root: Path, *command: str) -> bytes:
    return subprocess.run(command, cwd=root, capture_output=True, check=True, timeout=60).stdout


def lab_run(root: Path, rows: dict[str, dict], number: str, ask=output) -> list[str]:
    """Enter a green full run on main for every page whose text and proof are still the ones that ran."""
    fields = "workflowName,event,headBranch,headSha,conclusion"
    run = json.loads(ask(root, "gh", "run", "view", number, "--json", fields))
    if [run[k] for k in ("workflowName", "event", "headBranch", "conclusion")] != [
            "Lab proofs on kind", "push", "main", "success"]:
        raise ValueError(f"run {number} is not a green full run of the lab proofs on main")
    tree = ask(root, "git", "ls-tree", "-r", run["headSha"], "scripts/labs/proofs/").decode()
    ran_blobs = {line.split("\t")[1]: line.split()[2] for line in tree.splitlines()}
    entered = []
    for path in sorted((root / "scripts/labs/proofs").glob("*.json")):
        proof = json.loads(path.read_text(encoding="utf8"))
        page = proof["page"].removeprefix(DOCS + "/")
        row = rows.get(page)
        if not row or row["commands"] in FINISHED:
            continue
        text, data = (root / proof["page"]).read_bytes(), path.read_bytes()
        blob = hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()
        if (hashlib.sha256(text).hexdigest() != proof["page_sha256"]
                or ran_blobs.get(path.relative_to(root).as_posix()) != blob):
            continue
        ran = sum(block["run"] == "required" for block in proof["blocks"])
        total = sum(lang in COMMANDS for lang, _ in blocks(text.decode()))
        others = [part for part in row["commands_proof"].split("; ") if part and not part.startswith("run ")]
        row.update(commands="done" if ran >= total else "partly",
                   commands_proof="; ".join([f"run {number} ({ran} of {total} blocks)", *others]))
        entered.append(page)
    return entered


def estimate(rows: list[dict], runs: list[dict]) -> str:
    """Cost of one reader and one judge per page from the measured runs. Repairs are not in it."""
    lines, pages = [], {k: sum((r["kind"] == "chapter") == (k == "chapters") for r in rows) for k in ("lessons", "chapters")}
    todo = {k: pages[k] - sum(r["reader"] == r["judge"] == "done" and (r["kind"] == "chapter") == (k == "chapters")
                              for r in rows) for k in pages}
    cost = {}
    for step in ("read", "refute"):
        for family in sorted({(r["pool"] or "").split(":")[0] for r in runs}):
            some = sorted((r for r in runs if r["step"] == step and (r["pool"] or "").split(":")[0] == family
                           and r["status"] == "done" and r["lesson"]), key=lambda r: r["started_at"])
            lessons = {r["lesson"] for r in some}
            if len(lessons) < 5:
                continue  # too few to say anything about one page
            # Runs at the same time on one account each show the loss of all of them, so the sum counts it several
            # times. The largest loss of each group of overlapping runs is the lower limit.
            groups: list[list[dict]] = []
            for r in some:
                if groups and r["started_at"] < max(x["finished_at"] for x in groups[-1]):
                    groups[-1].append(r)
                else:
                    groups.append([r])
            low = sum(max(x["week_points"] or 0 for x in g) for g in groups)
            high = sum(r["week_points"] or 0 for r in some)
            cost[step, family] = [x / len(lessons) for x in (sum(r["minutes"] for r in some) / 60, low, high)]
            hours, a, b = cost[step, family]
            lines.append(f"{step} by {family}: {len(some)} runs, {len(lessons)} lessons; "
                         f"per page {hours * 60:.1f} minutes, {a:.2f} to {b:.2f} % of a week")
    for (step, reader), one in list(cost.items()):
        for (other, judge), two in cost.items():
            if step == "read" and other == "refute" and judge != reader:
                hours, a, b = (x + y for x, y in zip(one, two, strict=True))
                for name, n in [*todo.items(), ("all", sum(todo.values()))]:
                    lines.append(f"{reader} reads, {judge} judges, {n} {name}: {hours * n:.0f} hours, "
                                 f"{a * n / 100:.1f} to {b * n / 100:.1f} weeks of allowance")
    lines.append("Repairs, lab runs and the look at the public page: not measured, not in these numbers.")
    return "\n".join(lines)


def main(args: list[str]) -> str:
    old = load(ROOT)
    what, rest = (args or ["help"])[0], args[1:]
    if what == "estimate" and len(rest) == 1:
        text = Path(rest[0]).read_text(encoding="utf8")
        return estimate(list(old.values()), [json.loads(line) for line in text.splitlines()])
    notes = []
    if what == "set" and len(rest) in (4, 5):
        page, step, state, proof = rest[:4]
        if page not in old or step not in STEPS:
            raise ValueError(f"no such page or step: {page} {step}")
        old[page].update({step: state, f"{step}_proof": proof if state != "unknown" else ""})
        if len(rest) == 5:
            old[page]["open_faults"] = rest[4]
        check(old[page])
    elif what == "lab-run" and len(rest) == 1:
        notes = [f"entered: {page}" for page in lab_run(ROOT, old, rest[0])]
    elif what != "build" or rest:
        return __doc__
    rows, changes = build(ROOT, old)
    save(ROOT, rows)
    return "\n".join([*notes, *changes, counts(rows)])


if __name__ == "__main__":
    try:
        print(main(sys.argv[1:]))
    except (ValueError, subprocess.SubprocessError) as error:
        sys.exit(f"refused: {error}")
