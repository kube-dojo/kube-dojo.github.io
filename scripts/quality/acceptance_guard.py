"""Acceptance-loss guard for English page acceptance (#4099).

Compares the whole English accepted set of a merge candidate with its trusted
base and fails when a base acceptance is lost or silently re-stamped:

* The base tree and the candidate tree are extracted from exact committed blob
  bytes. Both are evaluated by the BASE tree's builder
  (``scripts/quality/content_coverage.py`` and its import closure), so a
  candidate cannot weaken the protected comparison by editing the builder.
* LOSS: an English path accepted at base is not accepted in the candidate.
* RE-STAMP: an English path accepted at base whose page bytes, citation seed
  bytes or ledger row changed, and which the builder still reports accepted.
  An exact, independently reviewed record in the base tree makes it REBOUND.
  Otherwise the re-stamp fails.
* BUILDER CHANGE: when ``scripts/quality`` changed, the base data is also
  evaluated by the candidate builder, and every base acceptance that builder
  drops fails as a reclassification.
* There is no reset exception: a ledger-only reset fails every removal.
* Gains and transitions to ``stale`` are reported, never failed.

Exit status: 0 pass, 1 fail, 2 refusal (inputs or baseline not trustworthy).
The guard never writes to the repository; it extracts into a temporary
directory and prints a Markdown report (also appended to ``--summary``).
"""

from __future__ import annotations

import argparse
import hashlib
import inspect
import json
import os
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any, NamedTuple

DOCS = "src/content/docs"
SEEDS = "docs/citation-seeds"
LEDGER = "docs/content-upgrade/page-reviews.json"
REBINDS = "docs/content-upgrade/rebinds"
REBIND_SCHEMA = "kubedojo.acceptance_rebind.v1"
BUILDER_DIR = "scripts/quality"
DATA_PATHS = (DOCS, SEEDS, LEDGER)
INPUT_PATHS = (*DATA_PATHS, BUILDER_DIR)
GUARD_FILE = "scripts/quality/acceptance_guard.py"
WIRING_FILES = (".github/workflows/python-tests.yml", GUARD_FILE)
REGULAR_MODES = frozenset({"100644", "100755"})
SHA_RE = re.compile(r"[0-9a-f]{40}")
# Match source_acceptance.family without importing code into the standalone guard.
FAMILY_ALIASES = {
    "openai": "openai",
    "codex": "openai",
    "gpt": "openai",
    "anthropic": "anthropic",
    "claude": "anthropic",
    "google": "google",
    "gemini": "google",
    "xai": "xai",
    "grok": "xai",
    "meta": "meta",
    "muse": "meta",
    "llama": "meta",
    "deepseek": "deepseek",
}
NO_REBIND_PROOF = (
    "rebind_record_missing: no independently reviewed rebind record at base for this path "
    "(see docs/content-upgrade/evidence-and-acceptance.md, acceptance guard)"
)


def peak_rss_kib() -> int | None:
    """This process's own peak RSS (VmHWM; ru_maxrss would include the forking parent's)."""
    try:
        for line in Path("/proc/self/status").read_text().splitlines():
            if line.startswith("VmHWM:"):
                return int(line.split()[1])
    except OSError, ValueError, IndexError:
        pass
    return None


# Runs one builder in a fresh isolated interpreter. The parent checks that every
# imported ``quality`` module was loaded from the extracted builder directory.
RUNNER = (
    "from pathlib import Path\n"
    + inspect.getsource(peak_rss_kib)
    + r"""
import json, os, sys, time
builder_dir, root, out = sys.argv[1:4]
os.environ.pop("KUBEDOJO_UPGRADE_LEDGER", None)
sys.path.insert(0, builder_dir)
start = time.perf_counter()
from quality.content_coverage import build_coverage
report = build_coverage(Path(root))
elapsed = time.perf_counter() - start
modules = {name: getattr(mod, "__file__", None) for name, mod in sys.modules.items()
           if name == "quality" or name.startswith("quality.")}
pages = {row["path"]: {"locale": row["locale"], "accepted": bool(row["acceptance_recorded"]),
                       "receipt_status": row["receipt_status"], "reasons": row["reasons"][:6]}
         for row in report["pages"]}
english = sum(1 for row in report["pages"] if row["locale"] == "en")
with open(out, "w", encoding="utf-8") as handle:
    json.dump({"status": report["status"], "coverage_health": report["coverage_health"],
               "errors": report["errors"][:20], "receipt_errors": len(report["receipt_errors"]),
               "english_total": english, "modules": modules, "pages": pages,
               "elapsed_s": round(elapsed, 3),
               "peak_rss_kib": peak_rss_kib()}, handle)
"""
)


class Refusal(Exception):
    """The guard cannot establish a trustworthy comparison; never a pass."""

    def __init__(self, code: str, detail: str) -> None:
        super().__init__(f"{code}: {detail}")
        self.code = code
        self.detail = detail


def git(repo: Path, *args: str, stdin: bytes | None = None) -> bytes:
    result = subprocess.run(
        ["git", "-C", str(repo), *args], input=stdin, capture_output=True, check=False
    )
    if result.returncode:
        message = result.stderr.decode("utf-8", "replace").strip()[:300]
        raise Refusal("git_failed", f"git {' '.join(args[:2])}: {message}")
    return result.stdout


def _commit(repo: Path, value: Any, label: str) -> str:
    if not isinstance(value, str) or not SHA_RE.fullmatch(value):
        raise Refusal("sha_invalid", f"{label} is not a full commit SHA: {value!r}")
    if subprocess.run(
        ["git", "-C", str(repo), "cat-file", "-e", f"{value}^{{commit}}"],
        capture_output=True,
        check=False,
    ).returncode:
        raise Refusal(
            "sha_missing", f"{label} {value} is not available in the checkout"
        )
    return value


def resolve_pair(
    repo: Path,
    event_name: str | None,
    event_path: Path | None,
    base: str | None,
    head: str | None,
) -> dict[str, str]:
    """Return the trusted base and the candidate from the event, never from free arguments."""
    if event_name is None:
        if base is None or head is None:
            raise Refusal(
                "pair_missing",
                "give --event-name/--event-path or both --base and --head",
            )
        return {
            "event": "explicit",
            "base": _commit(repo, base, "base"),
            "head": _commit(repo, head, "head"),
        }
    if base is not None or head is not None:
        raise Refusal("pair_ambiguous", "--base/--head cannot override an event")
    try:
        payload = json.loads(Path(event_path or "").read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise Refusal("event_unreadable", f"{type(exc).__name__}") from exc
    if not isinstance(payload, dict):
        raise Refusal("event_unreadable", "event payload is not an object")
    checked_out = git(repo, "rev-parse", "HEAD").decode().strip()
    if event_name == "pull_request":
        parents = (
            git(repo, "rev-list", "--parents", "-n", "1", checked_out).decode().split()
        )
        pull = payload.get("pull_request")
        pr_head = pull.get("head") if isinstance(pull, dict) else None
        pr_head = pr_head.get("sha") if isinstance(pr_head, dict) else None
        if len(parents) != 3 or parents[2] != pr_head:
            raise Refusal(
                "not_merge_candidate",
                "HEAD is not GitHub's merge of the pull request head into its base",
            )
        return {
            "event": event_name,
            "base": _commit(repo, parents[1], "base"),
            "head": _commit(repo, checked_out, "head"),
            "pr_head": pr_head,
        }
    if event_name == "merge_group":
        group = payload.get("merge_group")
        group = group if isinstance(group, dict) else {}
        head_sha = _commit(repo, group.get("head_sha"), "merge_group.head_sha")
        if head_sha != checked_out:
            raise Refusal("not_merge_candidate", "HEAD is not merge_group.head_sha")
        return {
            "event": event_name,
            "base": _commit(repo, group.get("base_sha"), "merge_group.base_sha"),
            "head": head_sha,
        }
    raise Refusal("event_unsupported", f"event {event_name!r} has no merge candidate")


def object_id(repo: Path, sha: str, path: str) -> str | None:
    result = subprocess.run(
        ["git", "-C", str(repo), "rev-parse", "--verify", "--quiet", f"{sha}:{path}"],
        capture_output=True,
        check=False,
    )
    return result.stdout.decode().strip() if result.returncode == 0 else None


def extract(repo: Path, sha: str, paths: tuple[str, ...], dest: Path) -> dict[str, int]:
    """Write exact committed blob bytes (no attributes or filters applied)."""
    listing = git(repo, "ls-tree", "-r", "-z", "--full-tree", sha, "--", *paths)
    entries = []
    for record in filter(None, listing.split(b"\0")):
        meta, _, name = record.partition(b"\t")
        mode, kind, oid = meta.decode().split()
        rel = name.decode("utf-8")
        if kind != "blob" or mode not in REGULAR_MODES:
            raise Refusal(
                "extract_unsupported", f"{rel} at {sha[:12]} is {kind} mode {mode}"
            )
        entries.append((oid, rel))
    # Stream one blob at a time; the object list comes from a file so neither
    # pipe can fill while the other waits.
    with tempfile.TemporaryFile() as wanted:
        wanted.write("".join(f"{oid}\n" for oid, _ in entries).encode())
        wanted.seek(0)
        with subprocess.Popen(
            ["git", "-C", str(repo), "cat-file", "--batch"],
            stdin=wanted,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
        ) as proc:
            total = 0
            for oid, rel in entries:
                header = proc.stdout.readline().decode().split()
                if header[:2] != [oid, "blob"] or len(header) != 3:
                    proc.kill()
                    raise Refusal("extract_failed", f"unexpected object for {rel}")
                size = int(header[2])
                data = proc.stdout.read(size)
                if len(data) != size or proc.stdout.read(1) != b"\n":
                    proc.kill()
                    raise Refusal("extract_failed", f"short read for {rel}")
                target = dest / rel
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(data)
                total += size
    if proc.returncode:
        raise Refusal("extract_failed", f"git cat-file exited {proc.returncode}")
    return {"files": len(entries), "bytes": total}


def run_builder(
    python: str, builder_root: Path, data_root: Path, out: Path
) -> dict[str, Any]:
    env = {
        key: value
        for key, value in os.environ.items()
        if key != "KUBEDOJO_UPGRADE_LEDGER"
    }
    start = time.perf_counter()
    result = subprocess.run(
        [python, "-I", "-B", "-c", RUNNER, str(builder_root), str(data_root), str(out)],
        capture_output=True,
        env=env,
        check=False,
    )
    if result.returncode:
        tail = result.stderr.decode("utf-8", "replace").strip().splitlines()[-3:]
        raise Refusal("builder_failed", " | ".join(tail)[:500])
    report = json.loads(out.read_text(encoding="utf-8"))
    for name, file in report["modules"].items():
        if not (
            isinstance(file, str)
            and Path(file).resolve().is_relative_to(builder_root.resolve())
        ):
            raise Refusal(
                "builder_closure",
                f"module {name} not loaded from the extracted builder",
            )
    report["wall_s"] = round(time.perf_counter() - start, 3)
    return report


class LedgerRow(NamedTuple):
    digest: str
    source_acceptance: Any


def canonical_json(value: Any) -> bytes:
    return json.dumps(
        value, sort_keys=True, ensure_ascii=False, separators=(",", ":")
    ).encode("utf-8")


def ledger_rows(path: Path) -> dict[str, LedgerRow]:
    """Canonical row digests and nested source receipts, keyed by page path."""
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except OSError, UnicodeError, ValueError:
        return {}
    pages = payload.get("pages") if isinstance(payload, dict) else None
    if isinstance(pages, dict):
        pages = [
            dict(value, path=key) if isinstance(value, dict) else value
            for key, value in pages.items()
        ]
    if not isinstance(pages, list):
        return {}
    rows: dict[str, LedgerRow] = {}
    for row in pages:
        if isinstance(row, dict) and isinstance(row.get("path"), str):
            previous = rows.get(row["path"])
            # A duplicate row is part of the operative evidence too.
            prefix = previous.digest.encode("ascii") if previous else b""
            rows[row["path"]] = LedgerRow(
                hashlib.sha256(prefix + canonical_json(row)).hexdigest(),
                row.get("source_acceptance") if previous is None else None,
            )
    return rows


def _file_digest(path: Path) -> str | None:
    try:
        return hashlib.sha256(path.read_bytes()).hexdigest()
    except OSError:
        return None


def fingerprint(root: Path, row: LedgerRow | None, rel: str) -> dict[str, str | None]:
    seed = Path(rel).with_suffix("").as_posix().replace("/", "-") + ".json"
    return {
        "page": _file_digest(root / DOCS / rel),
        "seed": _file_digest(root / SEEDS / seed),
        "ledger_row": row.digest if row else None,
    }


def unique_json_object(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    obj = dict(pairs)
    if len(obj) != len(pairs):
        raise ValueError("duplicate key in rebind record")
    return obj


def rebind_error(
    repo: Path,
    base_sha: str,
    path: str,
    before: dict[str, str | None],
    after: dict[str, str | None],
    receipt: Any,
) -> str | None:
    """Return the reason a still-accepted path could not use a base record."""
    record_path = f"{REBINDS}/{path}.json"
    listing = git(
        repo, "ls-tree", "-z", "--full-tree", base_sha, "--", f":(literal){record_path}"
    )
    if not listing:
        return NO_REBIND_PROOF
    mode, kind, oid = listing.partition(b"\t")[0].decode("ascii").split()
    if kind != "blob" or mode not in REGULAR_MODES:
        return "rebind_record_not_regular_file"
    blob = git(repo, "cat-file", "blob", oid)
    try:
        record = json.loads(blob.decode("utf-8"), object_pairs_hook=unique_json_object)
    except ValueError, RecursionError:
        return "rebind_record_invalid_json"
    if not isinstance(record, dict) or record.get("schema") != REBIND_SCHEMA:
        return "rebind_record_schema_invalid"
    if record.get("path") != path:
        return "rebind_record_path_mismatch"
    for side, expected in (("old", before), ("new", after)):
        recorded = record.get(side)
        if not isinstance(recorded, dict) or recorded.keys() != expected.keys():
            return f"rebind_{side}_fingerprint_invalid"
        for field, digest in expected.items():
            if digest is None or recorded[field] != digest:
                return f"rebind_{side}_{field}_digest_mismatch"

    review = record.get("review")
    if (
        not isinstance(review, dict)
        or review.get("verdict") != "APPROVE"
        or any(
            not isinstance(review.get(field), str) or not review[field].strip()
            for field in ("identity", "family", "reference")
        )
    ):
        return "rebind_review_missing_or_invalid"
    if not isinstance(receipt, dict):
        return "rebind_candidate_source_receipt_missing"
    receipt_digest = hashlib.sha256(canonical_json(receipt)).hexdigest()
    if review.get("receipt_sha256") != receipt_digest:
        return "rebind_review_receipt_digest_mismatch"
    author = receipt.get("author")
    declared_family = author.get("family") if isinstance(author, dict) else None
    author_family = (
        FAMILY_ALIASES.get(declared_family.strip().lower())
        if isinstance(declared_family, str)
        else None
    )
    reviewer_family = FAMILY_ALIASES.get(review["family"].strip().lower())
    if (
        author_family is None
        or reviewer_family is None
        or author_family == reviewer_family
    ):
        return "rebind_reviewer_not_independent"
    return None


def _accepted(report: dict[str, Any]) -> set[str]:
    return {
        p
        for p, row in report["pages"].items()
        if row["locale"] == "en" and row["accepted"]
    }


def decide(
    repo: Path,
    base_sha: str,
    base: dict[str, Any],
    head: dict[str, Any],
    base_root: Path,
    head_root: Path,
) -> dict[str, Any]:
    base_rows, head_rows = (
        ledger_rows(base_root / LEDGER),
        ledger_rows(head_root / LEDGER),
    )
    base_acc, head_acc = _accepted(base), _accepted(head)
    losses, restamps, rebound, preserved = [], [], [], []
    for path in sorted(base_acc):
        head_row = head_rows.get(path)
        before, after = (
            fingerprint(base_root, base_rows.get(path), path),
            fingerprint(head_root, head_row, path),
        )
        changed = sorted(key for key in before if before[key] != after[key])
        row = head["pages"].get(path)
        if path not in head_acc:
            reasons = row["reasons"] if row else ["page removed from the candidate"]
            losses.append({"path": path, "changed": changed, "reasons": reasons})
        elif changed:
            detail = rebind_error(
                repo,
                base_sha,
                path,
                before,
                after,
                head_row.source_acceptance if head_row else None,
            )
            if detail is None:
                rebound.append({"path": path, "changed": changed})
            else:
                restamps.append({"path": path, "changed": changed, "detail": detail})
        else:
            preserved.append(path)
    stale = sorted(
        p
        for p, row in head["pages"].items()
        if row["locale"] == "en"
        and row["receipt_status"] == "stale"
        and base["pages"].get(p, {}).get("receipt_status") != "stale"
    )
    candidate_invalid = head["status"] == "unavailable"
    return {
        "base_accepted": len(base_acc),
        "head_accepted": len(head_acc),
        "gains": sorted(head_acc - base_acc),
        "losses": losses,
        "restamps": restamps,
        "rebound": rebound,
        "preserved": preserved,
        "newly_stale": stale,
        "stale_total": sum(
            1
            for row in head["pages"].values()
            if row["locale"] == "en" and row["receipt_status"] == "stale"
        ),
        "candidate_invalid": head["errors"] if candidate_invalid else [],
        "builder_reclassified": [],
        "builder_gains": [],
        "fail": bool(losses or restamps or candidate_invalid),
    }


def check(
    repo: Path, pair: dict[str, str], python: str, workdir: Path
) -> dict[str, Any]:
    timings: dict[str, Any] = {}
    start = time.perf_counter()
    guard_at_base = object_id(repo, pair["base"], GUARD_FILE)
    own = (
        git(repo, "hash-object", "--no-filters", str(Path(__file__).resolve()))
        .decode()
        .strip()
    )
    if guard_at_base is not None and guard_at_base != own:
        raise Refusal(
            "guard_untrusted", "the running guard is not the base revision's copy"
        )
    report: dict[str, Any] = {
        "schema": "kubedojo.acceptance_guard.v1",
        **pair,
        "guard_source": "base"
        if guard_at_base
        else "activation (guard absent at base; candidate copy)",
        "wiring_changed": [
            f
            for f in WIRING_FILES
            if object_id(repo, pair["base"], f) != object_id(repo, pair["head"], f)
        ],
        "timings": timings,
    }
    ids = {
        rev: {path: object_id(repo, pair[rev], path) for path in INPUT_PATHS}
        for rev in ("base", "head")
    }
    for path in DATA_PATHS + (BUILDER_DIR,):
        if ids["base"][path] is None:
            raise Refusal(
                "baseline_unavailable", f"{path} is absent at base {pair['base'][:12]}"
            )
    if ids["base"] == ids["head"]:
        report.update(fast_path=True, result={"fail": False}, outcome="pass")
        timings["total_s"] = round(time.perf_counter() - start, 3)
        return report
    report["fast_path"] = False
    builder_changed = ids["base"][BUILDER_DIR] != ids["head"][BUILDER_DIR]
    roots = {}
    for rev in ("base", "head"):
        t0 = time.perf_counter()
        roots[rev] = workdir / rev
        size = extract(
            repo,
            pair[rev],
            INPUT_PATHS if ids[rev][BUILDER_DIR] else DATA_PATHS,
            roots[rev],
        )
        timings[f"extract_{rev}"] = {"s": round(time.perf_counter() - t0, 3), **size}
    trusted_builder = roots["base"] / "scripts"
    base_eval = run_builder(
        python, trusted_builder, roots["base"], workdir / "base.json"
    )
    if base_eval["status"] == "unavailable" or not base_eval["english_total"]:
        raise Refusal(
            "baseline_unavailable", f"base builder: {base_eval['errors'][:3]}"
        )
    head_eval = run_builder(
        python, trusted_builder, roots["head"], workdir / "head.json"
    )
    runs = {"base_data_base_builder": base_eval, "head_data_base_builder": head_eval}
    # Decide from the trusted runs before any candidate code executes.
    result = decide(
        repo, pair["base"], base_eval, head_eval, roots["base"], roots["head"]
    )
    if builder_changed:
        if ids["head"][BUILDER_DIR] is None:
            raise Refusal(
                "builder_removed", f"{BUILDER_DIR} is absent in the candidate"
            )
        # Base data under the candidate builder isolates the builder's effect; when
        # the data changed too, the candidate builder on candidate data is the
        # post-merge state, which must keep every base acceptance as well.
        candidate_runs = {"base_data_head_builder": roots["base"]}
        if any(ids["base"][path] != ids["head"][path] for path in DATA_PATHS):
            candidate_runs["head_data_head_builder"] = roots["head"]
        base_acc, dropped, gained = _accepted(base_eval), set(), set()
        for name, data_root in candidate_runs.items():
            run = run_builder(
                python, roots["head"] / "scripts", data_root, workdir / f"{name}.json"
            )
            runs[name] = run
            dropped |= base_acc - _accepted(run)
            gained |= _accepted(run) - base_acc
            if run["status"] == "unavailable":
                result["candidate_invalid"] += [
                    f"{name}: {e}" for e in run["errors"][:3]
                ]
        result["builder_reclassified"] = sorted(dropped)
        result["builder_gains"] = sorted(gained)
        result["fail"] = bool(result["fail"] or dropped or result["candidate_invalid"])
    for name, run in runs.items():
        timings[name] = {
            key: run[key] for key in ("elapsed_s", "wall_s", "peak_rss_kib")
        }
    timings["guard_peak_rss_kib"] = peak_rss_kib()
    report.update(
        builder_changed=builder_changed,
        english_total={
            "base": base_eval["english_total"],
            "head": head_eval["english_total"],
        },
        coverage_health={
            "base": base_eval["coverage_health"],
            "head": head_eval["coverage_health"],
        },
        result=result,
        outcome="fail" if result["fail"] else "pass",
    )
    timings["total_s"] = round(time.perf_counter() - start, 3)
    return report


def _lines(title: str, rows: list, render) -> list[str]:
    return (
        [f"\n**{title} ({len(rows)})**\n", *(f"- {render(row)}" for row in rows)]
        if rows
        else []
    )


def render(report: dict[str, Any]) -> str:
    out = [
        f"## Acceptance guard: {report['outcome'].upper()}\n",
        f"- event `{report.get('event')}`; base `{report.get('base')}`; candidate `{report.get('head')}`",
        f"- guard source: {report.get('guard_source', 'unknown')}",
    ]
    if report["outcome"] == "refused":
        out.append(
            f"- REFUSED `{report['refusal']['code']}`: {report['refusal']['detail']}"
        )
        return "\n".join(out) + "\n"
    if report.get("wiring_changed"):
        out.append(
            f"- guard wiring changed in the candidate: {', '.join(report['wiring_changed'])}"
            " (this run used the base copy; review the change)"
        )
    if report.get("fast_path"):
        out.append(
            "- no-op fast path: ledger, content, seeds and builder trees are identical;"
            f" timings `{json.dumps(report['timings'])}`"
        )
        return "\n".join(out) + "\n"
    res = report["result"]
    out.append(f"- timings: `{json.dumps(report['timings'], sort_keys=True)}`")
    out += [
        (
            f"- English accepted: base {res['base_accepted']}, candidate {res['head_accepted']}"
            f" (gains {len(res['gains'])}, losses {len(res['losses'])}, re-stamps"
            f" {len(res['restamps'])}, rebound {len(res['rebound'])},"
            f" unchanged {len(res['preserved'])})"
        ),
        (
            f"- receipts newly stale: {len(res['newly_stale'])} (stale total {res['stale_total']});"
            f" coverage health base {report['coverage_health']['base']},"
            f" candidate {report['coverage_health']['head']}"
        ),
        f"- builder changed: {report['builder_changed']}",
    ]
    if res["candidate_invalid"]:
        out.append(f"- FAIL candidate inputs invalid: {res['candidate_invalid'][:3]}")
    out += _lines(
        "FAIL lost acceptances",
        res["losses"],
        lambda r: (
            f"`{r['path']}` changed {r['changed'] or 'nothing'}; now: {'; '.join(r['reasons'][:3])}"
        ),
    )
    out += _lines(
        "FAIL re-stamped (changed inputs, still reported accepted)",
        res["restamps"],
        lambda r: f"`{r['path']}` changed {r['changed']}: {r['detail']}",
    )
    out += _lines(
        "REBOUND",
        res["rebound"],
        lambda r: f"`{r['path']}` changed {r['changed']}",
    )
    out += _lines(
        "FAIL base acceptances dropped by the candidate builder",
        res["builder_reclassified"],
        lambda p: f"`{p}`",
    )
    out += _lines("gains (reported)", res["gains"], lambda p: f"`{p}`")
    out += _lines(
        "candidate builder would add (reported)",
        res["builder_gains"],
        lambda p: f"`{p}`",
    )
    out += _lines(
        "receipts newly stale (reported)", res["newly_stale"], lambda p: f"`{p}`"
    )
    return "\n".join(out) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument(
        "--repo",
        type=Path,
        default=Path.cwd(),
        help="git checkout holding both commits",
    )
    parser.add_argument(
        "--event-name", help="GitHub event name (pull_request or merge_group)"
    )
    parser.add_argument("--event-path", type=Path, help="GitHub event payload JSON")
    parser.add_argument("--base", help="explicit base commit (only without an event)")
    parser.add_argument(
        "--head", help="explicit candidate commit (only without an event)"
    )
    parser.add_argument(
        "--report-json", type=Path, help="also write the report as JSON here"
    )
    parser.add_argument("--summary", type=Path, help="append the Markdown report here")
    args = parser.parse_args(argv)
    report: dict[str, Any] = {"schema": "kubedojo.acceptance_guard.v1"}
    try:
        pair = resolve_pair(
            args.repo, args.event_name, args.event_path, args.base, args.head
        )
        report.update(pair)
        with tempfile.TemporaryDirectory(prefix="acceptance-guard-") as scratch:
            report = check(args.repo, pair, sys.executable, Path(scratch))
    except Refusal as refusal:
        report.update(
            outcome="refused", refusal={"code": refusal.code, "detail": refusal.detail}
        )
    text = render(report)
    print(text)
    if args.summary:
        with args.summary.open("a", encoding="utf-8") as handle:
            handle.write(text)
    if args.report_json:
        args.report_json.write_text(
            json.dumps(report, indent=1, sort_keys=True), encoding="utf-8"
        )
    if report["outcome"] == "refused":
        print(
            f"::error title=Acceptance guard refused::{report['refusal']['code']}: {report['refusal']['detail']}"
        )
        return 2
    if report["outcome"] == "fail":
        res = report["result"]
        for row in res["losses"] + res["restamps"]:
            print(f"::error title=Acceptance guard::{row['path']}")
        for path in res["builder_reclassified"]:
            print(f"::error title=Acceptance guard (builder change)::{path}")
        return 1
    if "activation" in report.get("guard_source", ""):
        print(
            "::warning title=Acceptance guard activation::guard absent at base; ran the candidate copy"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
