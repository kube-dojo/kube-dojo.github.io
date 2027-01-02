"""Acceptance-loss guard for English page acceptance (#4099).

Compares the whole English accepted set of a merge candidate with its trusted
base and fails when a base acceptance is lost or silently re-stamped:

* The base tree and the candidate tree are extracted from exact committed blob
  bytes. Both are evaluated by the BASE tree's builder
  (``scripts/quality/content_coverage.py`` and its import closure), so a
  candidate cannot weaken the protected comparison by editing the builder.
* LOSS: an English path accepted at base is not accepted in the candidate.
  The guard reports PENDING DEPLOYMENT when a base record covers the
  exact transition and deployed smoke is its only pending layer.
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
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any, NamedTuple

DOCS = "src/content/docs"
SEEDS = "docs/citation-seeds"
LEDGER = "docs/content-upgrade/page-reviews.json"
REBINDS = "docs/content-upgrade/rebinds"
REBIND_SCHEMA = "kubedojo.acceptance_rebind.v1"
SAME_COMPANY_RULE = "owner-2027-01-02"
SAME_COMPANY_FIELDS = frozenset({"same_company_rule", "writer_tasks", "unattributed_writer_commits"})
NEON_MODELS = frozenset({
    "gemini-4-neon",
    "gemini-4-neon-low",
    "gemini-4-neon-medium",
    "gemini-4-neon-high",
    "gemini-4-neon-xhigh",
})
NEON_PREFIXES = frozenset({"", "agy", "google", "opencode"})
X_AGENT_RE = re.compile(r"(?m)^\s*X-Agent:\s*(\S+)\s*$")
PILOT_REPOSITORY = "kube-dojo/kube-dojo.github.io"
PILOT_PR = 4315
PILOT_PAGE = "prerequisites/cloud-native-101/index.md"
PILOT_RECORD = f"{REBINDS}/{PILOT_PAGE}.json"
PILOT_SMOKE = "docs/content-upgrade/reviews/cn101-pilot-deployed-smoke.json"
PILOT_CUTOFF = datetime(2026, 12, 8, 18, tzinfo=UTC)
SMOKE_RECEIPTS = "docs/content-upgrade/reviews/rebind-smoke"
PENDING_PAGE = re.compile(r"(?:[a-z0-9][a-z0-9._-]*/)*[a-z0-9][a-z0-9._-]*\.mdx?")
SMOKE_LINK = re.compile(r"(?:[a-z0-9][a-z0-9._-]*/)+(?:#[a-z0-9][a-z0-9_-]*)?")
SPLIT_REGISTRY = "src/data/split-modules.json"
BUILDER_DIR = "scripts/quality"
DATA_PATHS = (DOCS, SEEDS, LEDGER)
OPTIONAL_DATA_PATHS = (SPLIT_REGISTRY, PILOT_SMOKE, SMOKE_RECEIPTS)
INPUT_PATHS = (*DATA_PATHS, *OPTIONAL_DATA_PATHS, BUILDER_DIR)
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
# This tree is an extracted PR candidate with no landing commit. The guard
# checks transitions itself using the original repository and both revisions.
from inspect import signature
options = {"check_landed_rebinds": False} if "check_landed_rebinds" in signature(build_coverage).parameters else {}
report = build_coverage(Path(root), **options)
elapsed = time.perf_counter() - start
modules = {name: getattr(mod, "__file__", None) for name, mod in sys.modules.items()
           if name == "quality" or name.startswith("quality.")}
pages = {row["path"]: {"locale": row["locale"], "accepted": bool(row["acceptance_recorded"]),
                       "smoke_only_pending": row.get("smoke_only_pending", False),
                       "split": row.get("split"),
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
) -> dict[str, Any]:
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
            "pull_request": pull.get("number"),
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


def tree_entry(repo: Path, sha: str, path: str) -> bytes:
    return git(repo, "ls-tree", "-z", "--full-tree", sha, "--", f":(literal){path}")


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
    entry: dict | None

    @property
    def source_acceptance(self) -> Any:
        return self.entry.get("source_acceptance") if self.entry is not None else None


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
    return parse_ledger_rows(payload)


def parse_ledger_rows(payload: Any) -> dict[str, LedgerRow]:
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
                row if previous is None else None,
            )
    return rows


def _file_digest(path: Path) -> str | None:
    try:
        return hashlib.sha256(path.read_bytes()).hexdigest()
    except OSError:
        return None


def fingerprint(root: Path, row: LedgerRow | None, rel: str) -> dict[str, str | None]:
    return {
        "page": _file_digest(root / DOCS / rel),
        "seed": _file_digest(root / seed_path(rel)),
        "ledger_row": row.digest if row else None,
    }


def seed_path(path: str) -> str:
    return f"{SEEDS}/{Path(path).with_suffix('').as_posix().replace('/', '-')}.json"


def rebind_path(path: str) -> str:
    return f"{REBINDS}/{path}.json"


def smoke_receipt_path(path: str, pull_request: int) -> str:
    if path == PILOT_PAGE and pull_request == PILOT_PR:
        return PILOT_SMOKE
    return f"{SMOKE_RECEIPTS}/{path}/{pull_request}.json"


def unique_json_object(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    obj = dict(pairs)
    if len(obj) != len(pairs):
        raise ValueError("duplicate key in rebind record")
    return obj


def load_rebind(repo: Path, base_sha: str, path: str) -> dict:
    record_path = rebind_path(path)
    listing = tree_entry(repo, base_sha, record_path)
    if not listing:
        raise ValueError(NO_REBIND_PROOF)
    mode, kind, oid = listing.partition(b"\t")[0].decode("ascii").split()
    if kind != "blob" or mode not in REGULAR_MODES:
        raise ValueError("rebind_record_not_regular_file")
    blob = git(repo, "cat-file", "blob", oid)
    try:
        record = json.loads(blob.decode("utf-8"), object_pairs_hook=unique_json_object)
    except (ValueError, RecursionError) as exc:
        raise ValueError("rebind_record_invalid_json") from exc
    if not isinstance(record, dict) or record.get("schema") != REBIND_SCHEMA:
        raise ValueError("rebind_record_schema_invalid")
    if record.get("path") != path:
        raise ValueError("rebind_record_path_mismatch")
    return record


# Mirrored from source_acceptance.py: the base-pinned guard runs standalone and never imports candidate scripts/quality code.
def _known_id(value: Any) -> str | None:
    text = value.strip() if isinstance(value, str) else ""
    return text if text and text.lower() != "unknown" else None


def _is_neon_model(model: Any) -> bool:
    if not isinstance(model, str):
        return False
    raw = model.strip().lower()
    if not raw:
        return False
    parts = re.split(r"[/:]", raw, maxsplit=1)
    prefix, name = (parts[0], parts[1]) if len(parts) == 2 else ("", parts[0])
    return prefix in NEON_PREFIXES and name in NEON_MODELS


def _is_lesson_page(path: Any) -> bool:
    if not isinstance(path, str) or "\\" in path or path.startswith("/"):
        return False
    parts = path.split("/")
    parts = parts[1:] if parts and parts[0] == "uk" else parts
    if len(parts) < 2 or any(p in ("", ".", "..") for p in parts):
        return False
    name = Path(parts[-1])
    return name.suffix in {".md", ".mdx"} and name.stem.startswith("module-") and len(name.stem) > len("module-")


def _unattributed_writer_commits(record: dict) -> dict[str, str]:
    if "unattributed_writer_commits" not in record:
        return {}
    entries = record.get("unattributed_writer_commits")
    if not isinstance(entries, list):
        raise ValueError("rebind_reviewer_not_independent")
    result: dict[str, str] = {}
    for entry in entries:
        if not isinstance(entry, dict) or set(entry) != {"commit", "family"}:
            raise ValueError("rebind_reviewer_not_independent")
        commit = entry["commit"]
        fam = FAMILY_ALIASES.get(entry["family"].strip().lower()) if isinstance(entry["family"], str) else None
        if not isinstance(commit, str) or SHA_RE.fullmatch(commit) is None or commit in result or fam is None:
            raise ValueError("rebind_reviewer_not_independent")
        result[commit] = fam
    return result


def _same_company_writers(record: dict, path: Any) -> tuple[set[str], set[tuple[str, str]], dict[str, str]] | None:
    if not SAME_COMPANY_FIELDS.intersection(record):
        return None
    writers = record.get("writer_tasks")
    if record.get("same_company_rule") != SAME_COMPANY_RULE or not _is_lesson_page(path) or not isinstance(writers, list) or not writers:
        raise ValueError("rebind_reviewer_not_independent")
    blocked: set[str] = set()
    pairs: set[tuple[str, str]] = set()
    for entry in writers:
        if not isinstance(entry, dict) or set(entry) != {"task", "run_nonce"}:
            raise ValueError("rebind_reviewer_not_independent")
        task, nonce = _known_id(entry["task"]), _known_id(entry["run_nonce"])
        if task is None or nonce is None or task == nonce:
            raise ValueError("rebind_reviewer_not_independent")
        blocked.update((task, nonce))
        pairs.add((task, nonce))
    unattributed = _unattributed_writer_commits(record)
    return blocked, pairs, unattributed


def _check_rebind_writer_history(
    repo: Path, base_sha: str, head_sha: str, path: str, record: dict,
    pairs: set[tuple[str, str]], unattributed: dict[str, str], base_receipt: Any = None,
) -> None:
    listing = tree_entry(repo, head_sha, f"{DOCS}/{path}")
    meta = listing.partition(b"\t")[0].decode("ascii").split() if listing else []
    if len(meta) != 3 or meta[1] != "blob" or meta[0] not in REGULAR_MODES:
        raise ValueError("rebind_reviewer_not_independent")
    if isinstance(base_receipt, dict) and SAME_COMPANY_FIELDS.intersection(base_receipt):
        prior = _same_company_writers(base_receipt, path)
        if prior is not None and not prior[1] <= pairs:
            raise ValueError("rebind_reviewer_not_independent")
    declared_tasks = {task for task, _ in pairs}
    raw_log = git(repo, "log", "--format=%H%x1f%B%x1e", f"{base_sha}..{head_sha}", "--", f"{DOCS}/{path}")
    for entry in raw_log.decode("utf-8", "replace").split("\x1e"):
        if not entry.strip():
            continue
        sha, _, body = entry.partition("\x1f")
        sha = sha.strip()
        agents = X_AGENT_RE.findall(body)
        if agents:
            for agent in agents:
                task = _known_id(agent.rsplit("/", 1)[-1])
                if task is None or task not in declared_tasks:
                    raise ValueError("rebind_reviewer_not_independent")
        elif sha not in unattributed:
            raise ValueError("rebind_reviewer_not_independent")


def validate_rebind(
    record: dict, before: dict[str, str | None], after: dict[str, str | None], receipt: Any, *,
    repo: Path | None = None, base_sha: str | None = None, head_sha: str | None = None,
    base_receipt: Any = None,
) -> None:
    for side, expected in (("old", before), ("new", after)):
        recorded = record.get(side)
        if not isinstance(recorded, dict) or recorded.keys() != expected.keys():
            raise ValueError(f"rebind_{side}_fingerprint_invalid")
        for field, digest in expected.items():
            if digest is None or recorded[field] != digest:
                raise ValueError(f"rebind_{side}_{field}_digest_mismatch")

    review = record.get("review")
    if (
        not isinstance(review, dict)
        or review.get("verdict") != "APPROVE"
        or any(
            not isinstance(review.get(field), str) or not review[field].strip()
            for field in ("identity", "family", "reference")
        )
    ):
        raise ValueError("rebind_review_missing_or_invalid")
    if not isinstance(receipt, dict):
        raise TypeError("rebind_candidate_source_receipt_missing")
    receipt_digest = hashlib.sha256(canonical_json(receipt)).hexdigest()
    if review.get("receipt_sha256") != receipt_digest:
        raise ValueError("rebind_review_receipt_digest_mismatch")
    author = receipt.get("author")
    declared_family = author.get("family") if isinstance(author, dict) else None
    author_family = (
        FAMILY_ALIASES.get(declared_family.strip().lower())
        if isinstance(declared_family, str)
        else None
    )
    reviewer_family = FAMILY_ALIASES.get(review["family"].strip().lower())
    record_sc = _same_company_writers(record, record.get("path"))
    receipt_sc = _same_company_writers(receipt, record.get("path"))
    blocked = record_sc[0] if record_sc is not None else None
    if blocked is not None and receipt_sc is not None:
        blocked = blocked | receipt_sc[0]
    if blocked is not None and review.get("page_sha256") != after["page"]:
        raise ValueError("rebind_review_page_digest_mismatch")
    named_family = FAMILY_ALIASES.get(re.split(r"[/:]", review["identity"])[-1].split("-")[0].lower())
    if author_family is None or reviewer_family is None or (blocked is not None and named_family != reviewer_family):
        raise ValueError("rebind_reviewer_not_independent")
    task, nonce = _known_id(review.get("task")), _known_id(review.get("run_nonce"))
    if author_family == reviewer_family:
        if (
            blocked is None
            or author_family != "google"
            or not isinstance(author, dict)
            or not _is_neon_model(author.get("identity"))
            or not _is_neon_model(review["identity"])
            or task is None or nonce is None or task == nonce or task in blocked or nonce in blocked
        ):
            raise ValueError("rebind_reviewer_not_independent")
    elif blocked is not None and ((task is not None and task in blocked) or (nonce is not None and nonce in blocked)):
        raise ValueError("rebind_reviewer_not_independent")
    if record_sc is not None and repo is not None and base_sha is not None and head_sha is not None:
        _check_rebind_writer_history(repo, base_sha, head_sha, record["path"], record, record_sc[1], record_sc[2], base_receipt)


def utc_now() -> datetime:
    return datetime.now(UTC)


def utc_timestamp(value: Any) -> datetime:
    try:
        parsed = datetime.fromisoformat(value)
    except (TypeError, ValueError) as exc:
        raise ValueError("pending_deployment_timestamp_invalid") from exc
    if parsed.utcoffset() != timedelta(0) or "T" not in value:
        raise ValueError("pending_deployment_timestamp_invalid")
    return parsed


def pending_spec(record: dict) -> dict:
    spec = record.get("pending_deployment")
    path = record["path"]
    if not PENDING_PAGE.fullmatch(path) or path.startswith("uk/"):
        raise ValueError("pending_deployment_page_invalid")
    if not isinstance(spec, dict) or spec.keys() != {"pull_request", "lead", "deadline", "expect", "links"}:
        raise ValueError("pending_deployment_record_invalid")
    if type(spec["pull_request"]) is not int or spec["pull_request"] <= 0:
        raise ValueError("pending_deployment_wrong_pr")
    if not isinstance(spec["lead"], str) or not spec["lead"].strip():
        raise ValueError("pending_deployment_lead_missing")
    deadline = utc_timestamp(spec["deadline"])
    if path == PILOT_PAGE and spec["pull_request"] == PILOT_PR and deadline > PILOT_CUTOFF:
        raise ValueError("pending_deployment_deadline_outside_pilot")
    for key in ("expect", "links"):
        values = spec[key]
        if (not isinstance(values, list) or (key == "expect" and not values)
                or any(not isinstance(value, str) or not value.strip() for value in values)
                or len(set(values)) != len(values)):
            raise ValueError(f"pending_deployment_{key}_invalid")
    if any(not SMOKE_LINK.fullmatch(link) for link in spec["links"]):
        raise ValueError("pending_deployment_links_invalid")
    if path == PILOT_PAGE and spec["pull_request"] == PILOT_PR and not any("#" in link for link in spec["links"]):
        raise ValueError("pending_deployment_links_invalid")
    return spec


def smoke_status(row: LedgerRow | None) -> str | None:
    statuses = row.entry.get("independent_statuses") if row and row.entry else None
    return statuses.get("deployed_smoke") if isinstance(statuses, dict) else None


def pending_paths(rows: dict[str, LedgerRow]) -> set[str]:
    return {path for path, row in rows.items() if smoke_status(row) == "pending"}


def unresolved_paths(repo: Path, revision: str, rows: dict[str, LedgerRow]) -> set[str]:
    unresolved = pending_paths(rows)
    for path, row in rows.items():
        if (
            smoke_status(row) == "fail"
            and tree_entry(repo, revision, rebind_path(path))
            and "pending_deployment" in load_rebind(repo, revision, path)
        ):
            unresolved.add(path)
    return unresolved


def effective_deadline(spec: dict, merged_at: datetime) -> datetime:
    return min(utc_timestamp(spec["deadline"]), merged_at + timedelta(hours=24))


def pilot_smoke_error(value: Any, record: dict, now: datetime) -> str | None:
    """Offline checks for a receipt whose GitHub/HTTP provenance is reviewed on adoption."""
    spec = pending_spec(record)
    try:
        landed = value["landed"]
        http = value["publication"]["http"]
        deployment = http["deployment"]
        merged_at = utc_timestamp(landed["merged_at"])
        retrieved = utc_timestamp(http["retrieved_at"])
        if not merged_at <= retrieved <= now < effective_deadline(spec, merged_at):
            return "pending_deployment_expired_or_invalid_window"
        if (
            value["schema"] != "kubedojo.pending_deployment_smoke.v1"
            or value["page"] != f"{DOCS}/{PILOT_PAGE}"
            or value["page_digest"] != f"sha256:{record['new']['page']}"
            or value["transition"] != record["new"]
            or landed["pull_request"] != PILOT_PR
            or not SHA_RE.fullmatch(landed["merge_sha"])
        ):
            return "pending_deployment_receipt_transition_mismatch"
        if (
            not SHA_RE.fullmatch(deployment["headSha"])
            or deployment["conclusion"] != "success"
            or deployment["status"] != "completed"
            or not re.fullmatch(rf"https://github.com/{re.escape(PILOT_REPOSITORY)}/actions/runs/[0-9]+", deployment["url"])
            or type(http["deployment_id"]) is not int or http["deployment_id"] <= 0
            or http["status"] != 200
            or not re.fullmatch(r"https://[a-zA-Z0-9.-]+/(?:[A-Za-z0-9_.-]+/)*", http["environment_url"])
            or http["url"] != http["environment_url"] + PILOT_PAGE.removesuffix("index.md")
            or not re.fullmatch("[0-9a-f]{64}", http["html_sha256"])
        ):
            return "pending_deployment_receipt_publication_invalid"
        for key, expected in (("checks", spec["expect"]), ("links", spec["links"])):
            checks = http[key]
            if not isinstance(checks, dict) or set(checks) != set(expected) or any(v is not True for v in checks.values()):
                return "pending_deployment_receipt_checks_incomplete"
    except (AttributeError, KeyError, TypeError, ValueError):
        return "pending_deployment_receipt_invalid"
    return None


def smoke_reference(receipt_path: str, smoke_bytes: bytes) -> str:
    return f"{receipt_path}#sha256:{hashlib.sha256(smoke_bytes).hexdigest()}"


def adoption_reference(entry: dict) -> str | None:
    refs = entry.get("evidence_refs")
    if isinstance(refs, list):
        return next((ref for ref in reversed(refs) if isinstance(ref, str) and ref.startswith(f"{SMOKE_RECEIPTS}/")), None)
    return None


def adoption_receipt_path(path: str, reference: str) -> str:
    if not re.fullmatch(rf"{re.escape(SMOKE_RECEIPTS)}/{re.escape(path)}/[1-9][0-9]*\.json#sha256:[0-9a-f]{{64}}", reference):
        raise ValueError("pending_deployment_adoption_reference_invalid")
    return reference.partition("#")[0]


def promoted_entry(entry: dict, smoke_bytes: bytes, receipt_path: str) -> dict:
    """The adoption changes only the smoke layer and cites the exact receipt bytes."""
    return {
        **entry,
        "independent_statuses": {**entry["independent_statuses"], "deployed_smoke": "pass"},
        "evidence_refs": [*entry["evidence_refs"], smoke_reference(receipt_path, smoke_bytes)],
    }


def smoke_receipt_error(value: Any, record: dict, record_hash: str, now: datetime) -> str | None:
    """Validate the stored bindings. Review checks the immutable Actions report."""
    spec = pending_spec(record)
    if record["path"] == PILOT_PAGE and spec["pull_request"] == PILOT_PR:
        return pilot_smoke_error(value, record, now)
    try:
        landed = value["landed"]
        http = value["publication"]["http"]
        deployment = http["deployment"]
        artifact = http["pages_artifact"]
        merged_at = utc_timestamp(landed["merged_at"])
        completed_at = utc_timestamp(deployment["completed_at"])
        retrieved = utc_timestamp(http["retrieved_at"])
        deadline = effective_deadline(spec, merged_at)
        if not merged_at <= completed_at <= retrieved <= now < deadline or utc_timestamp(value["effective_deadline"]) != deadline:
            return "pending_deployment_expired_or_invalid_window"
        if (
            value["schema"] != "kubedojo.pending_deployment_smoke.v2"
            or value["page"] != f"{DOCS}/{record['path']}"
            or value["page_digest"] != f"sha256:{record['new']['page']}"
            or value["transition"] != record["new"]
            or value["record_sha256"] != record_hash
            or landed["pull_request"] != spec["pull_request"]
            or not SHA_RE.fullmatch(landed["merge_sha"])
        ):
            return "pending_deployment_receipt_transition_mismatch"
        run_id = deployment["id"]
        site = f"https://{PILOT_REPOSITORY.split('/')[1]}/"
        route = http["url"].removeprefix(site)
        if (
            not SHA_RE.fullmatch(deployment["headSha"])
            or http["served_revision"] != deployment["headSha"]
            or deployment["conclusion"] != "success"
            or deployment["status"] != "completed"
            or type(run_id) is not int or run_id <= 0
            or deployment["url"] != f"https://github.com/{PILOT_REPOSITORY}/actions/runs/{run_id}"
            or any(type(num) is not int or num <= 0 for num in (http["deployment_id"], artifact["id"], value["reporter_run_id"]))
            or not re.fullmatch(r"sha256:[0-9a-f]{64}", artifact["digest"])
            or http["status"] != 200
            or http["environment_url"] != site
            or http["url"] != site + route
            or (route and not re.fullmatch(r"(?:[a-z0-9][a-z0-9._-]*/)+", route))
        ):
            return "pending_deployment_receipt_publication_invalid"
        for key, expected in (("checks", spec["expect"]), ("links", spec["links"])):
            checks = http[key]
            if not isinstance(checks, dict) or set(checks) != set(expected) or any(v is not True for v in checks.values()):
                return "pending_deployment_receipt_checks_incomplete"
        digests = http["served_html_sha256"]
        routes = {route, *(link.split("#", 1)[0] for link in spec["links"])}
        if (
            not isinstance(digests, dict) or set(digests) != routes
            or any(not re.fullmatch(r"[0-9a-f]{64}", digest) for digest in digests.values())
            or http["html_sha256"] != digests[route]
        ):
            return "pending_deployment_receipt_served_html_mismatch"
    except (AttributeError, KeyError, TypeError, ValueError):
        return "pending_deployment_receipt_invalid"
    return None


def validate_pending_loss(
    repo: Path, base_sha: str, head_sha: str, row: dict, head_row: LedgerRow,
    before: dict, after: dict, base_rows: dict, head_rows: dict, path: str,
    pull_request: int | None,
) -> dict:
    record = load_rebind(repo, base_sha, path)
    spec = pending_spec(record)
    if pull_request != spec["pull_request"]:
        raise ValueError("pending_deployment_wrong_pr")
    if utc_now() >= utc_timestamp(spec["deadline"]):
        raise ValueError("pending_deployment_deadline_expired")
    if not row["smoke_only_pending"]:
        raise ValueError("pending_deployment_requires_all_other_layers")
    validate_rebind(
        record, before, after, head_row.source_acceptance,
        repo=repo, base_sha=base_sha, head_sha=head_sha,
        base_receipt=base_rows[path].source_acceptance if path in base_rows else None,
    )
    if before["page"] == after["page"]:
        raise ValueError("pending_deployment_requires_changed_page")
    paths = git(repo, "diff", "--name-only", "--no-renames", "-z", base_sha, head_sha, "--", DOCS, SEEDS, SPLIT_REGISTRY)
    allowed = {f"{DOCS}/{path}".encode(), seed_path(path).encode(), b""}
    if set(paths.split(b"\0")) - allowed or any(
        base_rows.get(path) != head_rows.get(path)
        for path in (base_rows.keys() | head_rows.keys()) - {path}
    ):
        raise ValueError("pending_deployment_additional_affected_path")
    return spec


def validate_adoption(
    repo: Path, base_sha: str, base_root: Path, head_root: Path,
    base_row: LedgerRow, head_row: LedgerRow | None, path: str,
) -> None:
    if not head_row or not head_row.entry or not base_row.entry:
        raise ValueError("pending_deployment_adoption_row_missing")
    record = load_rebind(repo, base_sha, path)
    spec = pending_spec(record)
    receipt_path = smoke_receipt_path(path, spec["pull_request"])
    before = fingerprint(base_root, base_row, path)
    after = fingerprint(head_root, head_row, path)
    if record.get("new") != before:
        raise ValueError("pending_deployment_base_transition_mismatch")
    if any(before[key] != after[key] for key in ("page", "seed")):
        raise ValueError("pending_deployment_adoption_page_or_seed_changed")
    try:
        if (base_root / receipt_path).exists():
            raise ValueError("pending_deployment_receipt_already_exists")
        smoke_bytes = (head_root / receipt_path).read_bytes()
        value = json.loads(smoke_bytes, object_pairs_hook=unique_json_object)
    except (OSError, ValueError, RecursionError) as exc:
        raise ValueError("pending_deployment_live_receipt_missing_or_invalid") from exc
    record_hash = hashlib.sha256(git(repo, "show", f"{base_sha}:{rebind_path(path)}")).hexdigest()
    error = smoke_receipt_error(value, record, record_hash, utc_now())
    if error:
        raise ValueError(error)
    if value["schema"].endswith(".v2") and smoke_bytes != canonical_json(value) + b"\n":
        raise ValueError("pending_deployment_receipt_bytes_noncanonical")
    if canonical_json(head_row.entry) != canonical_json(promoted_entry(base_row.entry, smoke_bytes, receipt_path)):
        raise ValueError("pending_deployment_adoption_row_mismatch")


def committed_rows(repo: Path, revision: str) -> dict[str, LedgerRow]:
    payload = json.loads(git(repo, "show", f"{revision}:{LEDGER}"), object_pairs_hook=unique_json_object)
    if not isinstance(payload, dict) or not isinstance(payload.get("pages"), (dict, list)):
        raise Refusal("pending_deployment_ledger_invalid", "expected a pages list or object")
    rows = parse_ledger_rows(payload)
    if any(row.entry is None for row in rows.values()):
        raise ValueError("pending_deployment_duplicate_ledger_row")
    return rows


def committed_inputs(repo: Path, revision: str, path: str, row: LedgerRow) -> dict:
    return {
        "page": hashlib.sha256(git(repo, "show", f"{revision}:{DOCS}/{path}")).hexdigest(),
        "seed": hashlib.sha256(git(repo, "show", f"{revision}:{seed_path(path)}")).hexdigest(),
        "ledger_row": row.digest,
    }


def validate_landed_transition(repo: Path, landing: str, record: dict) -> None:
    """Prove that the actual landing applied the independently approved transition."""
    path = record["path"]
    previous = f"{landing}^1"
    record_path = rebind_path(path)
    if tree_entry(repo, previous, record_path) != tree_entry(repo, landing, record_path):
        raise ValueError("pending_deployment_record_changed_at_landing")
    before = committed_rows(repo, previous)
    if unresolved_paths(repo, previous, before):
        raise ValueError("pending_deployment_admission_stop")
    landed = committed_rows(repo, landing)
    if pending_paths(landed) != {path}:
        raise ValueError("pending_deployment_landing_count_invalid")
    row = landed[path]
    old_inputs = committed_inputs(repo, previous, path, before[path])
    new_inputs = committed_inputs(repo, landing, path, row)
    if old_inputs["page"] == new_inputs["page"]:
        raise ValueError("pending_deployment_requires_changed_page")
    validate_rebind(
        record, old_inputs, new_inputs, row.source_acceptance,
        repo=repo, base_sha=previous, head_sha=landing,
        base_receipt=before[path].source_acceptance,
    )


def landed_adoption_error(repo: Path, revision: str, path: str, reference: str) -> str | None:
    """Recheck the adoption against the real first-parent tree and its committer time."""
    try:
        relative = adoption_receipt_path(path, reference)
        commit = git(repo, "log", "--first-parent", "--diff-filter=A", "--no-renames", "-1",
                     "--format=%H", revision, "--", relative).decode().strip()
        if not SHA_RE.fullmatch(commit):
            return "pending_deployment_adoption_landing_unavailable"
        previous = f"{commit}^1"
        adopted_at = utc_timestamp(git(repo, "show", "-s", "--format=%cI", commit).decode().strip())
        before_rows = committed_rows(repo, previous)
        if unresolved_paths(repo, previous, before_rows) != {path} or smoke_status(before_rows[path]) != "pending":
            return "pending_deployment_adoption_base_not_pending"
        record = load_rebind(repo, previous, path)
        record_path = rebind_path(path)
        if tree_entry(repo, previous, record_path) != tree_entry(repo, commit, record_path):
            return "pending_deployment_record_changed_in_candidate"
        if tree_entry(repo, commit, relative) != tree_entry(repo, revision, relative):
            return "pending_deployment_live_receipt_changed_after_adoption"
        listing = tree_entry(repo, commit, relative).partition(b"\t")[0].split()
        if not listing or listing[0].decode() not in REGULAR_MODES:
            return "pending_deployment_adoption_receipt_not_regular"
        blob = git(repo, "show", f"{commit}:{relative}")
        if smoke_reference(relative, blob) != reference:
            return "pending_deployment_adoption_receipt_digest_mismatch"
        value = json.loads(blob, object_pairs_hook=unique_json_object)
        if blob != canonical_json(value) + b"\n" or relative != smoke_receipt_path(path, pending_spec(record)["pull_request"]):
            return "pending_deployment_adoption_reference_invalid"
        record_hash = hashlib.sha256(git(repo, "show", f"{previous}:{record_path}")).hexdigest()
        if error := smoke_receipt_error(value, record, record_hash, adopted_at):
            return error
        if committed_inputs(repo, previous, path, before_rows[path]) != record["new"]:
            return "pending_deployment_base_transition_mismatch"
        after = committed_rows(repo, commit)[path]
        adopted = committed_inputs(repo, commit, path, after)
        if promoted_entry(before_rows[path].entry, blob, relative) != after.entry or (
            adopted["page"], adopted["seed"]
        ) != (record["new"]["page"], record["new"]["seed"]):
            return "pending_deployment_adoption_row_mismatch"
        landing = value["landed"]["merge_sha"]
        served = value["publication"]["http"]["served_revision"]
        if (
            git(repo, "merge-base", landing, served).decode().strip() != landing
            or git(repo, "merge-base", served, previous).decode().strip() != served
        ):
            return "pending_deployment_receipt_transition_mismatch"
        validate_landed_transition(repo, landing, record)
        served_row = committed_rows(repo, served)[path]
        if committed_inputs(repo, served, path, served_row) != record["new"] or any(
            tree_entry(repo, sha, record_path) != tree_entry(repo, previous, record_path) for sha in (landing, served)
        ):
            return "pending_deployment_receipt_transition_mismatch"
    except Refusal:
        return "pending_deployment_adoption_landing_unavailable"
    except ValueError as exc:
        reason = str(exc)
        return reason if reason.startswith(("pending_deployment_", "rebind_")) else "pending_deployment_receipt_invalid"
    except (AttributeError, KeyError, TypeError):
        return "pending_deployment_receipt_invalid"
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
    head_sha: str,
    base: dict[str, Any],
    head: dict[str, Any],
    base_root: Path,
    head_root: Path,
    pull_request: int | None = None,
) -> dict[str, Any]:
    base_rows, head_rows = (
        ledger_rows(base_root / LEDGER),
        ledger_rows(head_root / LEDGER),
    )
    base_acc, head_acc = _accepted(base), _accepted(head)
    losses, restamps, rebound, preserved, pending, promotions = [], [], [], [], [], []
    base_unresolved = unresolved_paths(repo, base_sha, base_rows)
    head_pending = pending_paths(head_rows)
    new_pending = head_pending - base_unresolved
    deployment_errors = []
    if new_pending and (base_unresolved or len(new_pending) > 1):
        deployment_errors.append("pending_deployment_admission_stop")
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
            if path in new_pending and row:
                try:
                    if deployment_errors:
                        raise ValueError("pending_deployment_admission_stop")
                    if any(table["pages"].get(path, {}).get("split") for table in (base, head)):
                        raise ValueError("pending_deployment_split_parent")
                    record_path = rebind_path(path)
                    base_record = tree_entry(repo, base_sha, record_path)
                    if not base_record or base_record != tree_entry(repo, head_sha, record_path):
                        raise ValueError("pending_deployment_record_changed_in_candidate")
                    spec = validate_pending_loss(
                        repo, base_sha, head_sha, row, head_row, before, after, base_rows, head_rows, path, pull_request,
                    )
                    pending.append({"path": path, "lead": spec["lead"], "deadline": spec["deadline"]})
                    continue
                except (TypeError, ValueError) as exc:
                    reasons = [str(exc), *reasons]
            losses.append({"path": path, "changed": changed, "reasons": reasons})
        elif changed:
            try:
                record = load_rebind(repo, base_sha, path)
                if "pending_deployment" in record:
                    raise ValueError("pending_deployment_record_cannot_restamp")
                validate_rebind(
                    record, before, after, head_row.source_acceptance if head_row else None,
                    repo=repo, base_sha=base_sha, head_sha=head_sha,
                    base_receipt=base_rows[path].source_acceptance if path in base_rows else None,
                )
                rebound.append({"path": path, "changed": changed})
            except (TypeError, ValueError) as exc:
                restamps.append({"path": path, "changed": changed, "detail": str(exc)})
        else:
            preserved.append(path)
    if new_pending - base_acc:
        deployment_errors.append("pending_deployment_requires_previously_accepted_page")
    for path in sorted(base_unresolved):
        base_row, head_row = base_rows[path], head_rows.get(path)
        base_record = tree_entry(repo, base_sha, rebind_path(path))
        head_record = tree_entry(repo, head_sha, rebind_path(path))
        try:
            if smoke_status(base_row) == "fail":
                if path in head_acc:
                    raise ValueError("pending_deployment_failed_requires_reviewed_recovery")
                if head_record and (head_record != base_record or smoke_status(head_row) != "fail"):
                    raise ValueError("pending_deployment_recovery_requires_record_retirement")
                continue
            if not base_record or base_record != head_record:
                raise ValueError("pending_deployment_record_changed_in_candidate")
            if path in head_acc:
                if len(base_unresolved) != 1:
                    raise ValueError("pending_deployment_admission_stop")
                validate_adoption(repo, base_sha, base_root, head_root, base_row, head_row, path)
                promotions.append(path)
            elif smoke_status(head_row) == "fail":
                refs = head_row.entry.get("evidence_refs")
                current = head["pages"].get(path, {}).get("receipt_status") == "current"
                if not current or not isinstance(refs, list) or not any(ref not in base_row.entry["evidence_refs"] for ref in refs):
                    raise ValueError("pending_deployment_failure_evidence_missing")
            elif (
                fingerprint(base_root, base_row, path) != fingerprint(head_root, head_row, path)
                or not head["pages"].get(path, {}).get("smoke_only_pending")
                or head["pages"].get(path, {}).get("split")
            ):
                raise ValueError("pending_deployment_changed_before_receipt_or_recovery")
        except ValueError as exc:
            deployment_errors.append(str(exc))
            head_acc.discard(path)
    for path in sorted(base_acc):
        row = base_rows.get(path)
        reference = adoption_reference(row.entry) if row and row.entry else None
        try:
            receipt_path = adoption_receipt_path(path, reference) if reference else None
            if not receipt_path and path == PILOT_PAGE:
                receipt_path = PILOT_SMOKE
        except ValueError as exc:
            deployment_errors.append(str(exc))
            continue
        if receipt_path and (base_root / receipt_path).exists() and (
            _file_digest(base_root / receipt_path) != _file_digest(head_root / receipt_path)
        ):
            deployment_errors.append("pending_deployment_live_receipt_changed_after_adoption")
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
        "pending_deployment": pending,
        "deployment_promotions": promotions,
        "deployment_errors": deployment_errors,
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
        "fail": bool(losses or restamps or candidate_invalid or deployment_errors),
    }


def check(
    repo: Path, pair: dict[str, Any], python: str, workdir: Path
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
        rev: {
            **{path: object_id(repo, pair[rev], path) for path in (*DATA_PATHS, BUILDER_DIR)},
            **{path: tree_entry(repo, pair[rev], path) for path in (*OPTIONAL_DATA_PATHS, REBINDS)},
        }
        for rev in ("base", "head")
    }
    for path in DATA_PATHS + (BUILDER_DIR,):
        if ids["base"][path] is None:
            raise Refusal(
                "baseline_unavailable", f"{path} is absent at base {pair['base'][:12]}"
            )
    unchanged_coverage = all(
        ids["base"][path] == ids["head"][path] for path in ids["base"] if path != REBINDS
    )
    if unchanged_coverage and (
        ids["base"][REBINDS] == ids["head"][REBINDS]
        or not unresolved_paths(repo, pair["base"], committed_rows(repo, pair["base"]))
    ):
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
            INPUT_PATHS if ids[rev][BUILDER_DIR] else (*DATA_PATHS, *OPTIONAL_DATA_PATHS),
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
        repo, pair["base"], pair["head"], base_eval, head_eval, roots["base"], roots["head"], pair.get("pull_request")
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
        if any(ids["base"][path] != ids["head"][path] for path in (*DATA_PATHS, *OPTIONAL_DATA_PATHS)):
            candidate_runs["head_data_head_builder"] = roots["head"]
        base_acc, dropped, gained = _accepted(base_eval), set(), set()
        for name, data_root in candidate_runs.items():
            run = run_builder(
                python, roots["head"] / "scripts", data_root, workdir / f"{name}.json"
            )
            runs[name] = run
            dropped |= base_acc - _accepted(run)
            gained |= _accepted(run) - base_acc
            trusted = base_eval if name == "base_data_head_builder" else head_eval
            rows = ledger_rows(data_root / LEDGER)
            if (_accepted(run) - _accepted(trusted)) & pending_paths(rows):
                result["deployment_errors"].append(f"pending_deployment_builder_promotes:{name}")
            if run["status"] == "unavailable":
                result["candidate_invalid"] += [
                    f"{name}: {e}" for e in run["errors"][:3]
                ]
        result["builder_reclassified"] = sorted(dropped)
        result["builder_gains"] = sorted(gained)
        result["fail"] = bool(result["fail"] or dropped or result["candidate_invalid"] or result["deployment_errors"])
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
            "- no-op fast path: coverage inputs, pilot files and builder trees are identical;"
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
        "PENDING DEPLOYMENT (acceptance withheld)", res["pending_deployment"],
        lambda r: f"`{r['path']}` lead `{r['lead']}`, deadline `{r['deadline']}` (or 24 hours after landing)",
    )
    out += _lines("DEPLOYMENT PROMOTIONS", res["deployment_promotions"], lambda p: f"`{p}`")
    out += _lines("FAIL deployment evidence", res["deployment_errors"], str)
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
            report = check(args.repo, pair, str(Path(sys.prefix) / "bin/python"), Path(scratch))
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
