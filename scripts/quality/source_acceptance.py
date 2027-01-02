"""Revision-bound source-acceptance receipt (#2310).

Only a complete applicable positive receipt can accept. Frontmatter,
injection, and inventory pass strings are not inputs. Fixture-valid
receipts prove validator behavior, not real source support. Read-only:
no status store, no promotion/backfill. Held publication must recheck
against exact PR-head page bytes; a stale digest cannot accept.
"""

from __future__ import annotations

import hashlib
import json
import re
from collections.abc import Sequence
from pathlib import Path
from typing import Any

from .content_inventory import _normalise_digest

SCHEMA = "kubedojo.source_acceptance.v1"
SCHEMA_VERSION = 1
GUIDANCE_CLASS = "author_guidance"
FACTUAL_CLASS = "factual"
GUIDANCE_POLICY = "author-guidance-v1"
EDITORIAL_SCHEMA = "kubedojo.source_editorial.v1"
FAILING_VERDICTS = frozenset({"UNSUPPORTED", "CONTRADICTED", "UNREADABLE"})
UNKNOWN_FAMILIES = frozenset({"", "unknown"})
EVIDENCE_LEDGER = Path("docs/content-upgrade/page-reviews.json")
SEEDS_DIR = Path("docs/citation-seeds")
# run.format of a round whose batches came from more than one verifier; run.batches then names every judge.
MIXED_ROUND = "kubedojo.mixed_round.v1"
SAME_COMPANY_RULE = "owner-2027-01-02"
SAME_COMPANY_FIELDS = frozenset({"same_company_rule", "writer_tasks", "unattributed_writer_commits"})
NEON_CATALOG_ID = "gemini-4-neon"
NEON_MODELS = frozenset({
    "gemini-4-neon",
    "gemini-4-neon-low",
    "gemini-4-neon-medium",
    "gemini-4-neon-high",
    "gemini-4-neon-xhigh",
})
NEON_PREFIXES = frozenset({"", "agy", "google", "opencode"})
LAB_REPOSITORY = "kube-dojo/kube-dojo.github.io"
LAB_WORKFLOW = ".github/workflows/lab-pilot.yml"
LAB_MAIN = "refs/heads/main"
LAB_EVENTS = ("push", "workflow_dispatch")
LAB_PREFIX = "lab-run://"
LAB_SCOPES = ("stdout", "stderr", "state")
LAB_PROOF = re.compile(r"scripts/labs/proofs/([a-z0-9][a-z0-9.-]*)\.json")
LAB_STATEMENT = re.compile(r"b([1-9][0-9]*)([sv])([1-9][0-9]*)")
LAB_SHA = re.compile(r"[0-9a-f]{40}")
LAB_DIGEST = re.compile(r"[0-9a-f]{64}")


def _digest(data: bytes) -> str:
    return f"sha256:{hashlib.sha256(data).hexdigest()}"


def canonical_digest(value: Any) -> str:
    return _digest(json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode())


def family(value: str) -> str:
    value = value.strip().lower() if isinstance(value, str) else ""
    for name, aliases in {
        "openai": ("openai", "codex", "gpt"),
        "anthropic": ("anthropic", "claude"),
        "google": ("google", "gemini"),
        "xai": ("xai", "grok"),
        "meta": ("meta", "muse", "llama"),
        "deepseek": ("deepseek",),
    }.items():
        if value in aliases:
            return name
    raise ValueError("unknown model family; use a documented canonical family")


def model_family(model: Any) -> str:
    """The canonical family a model ID names, such as google for ``gemini-4-neon-high``."""
    return family(re.split(r"[/:]", model)[-1].split("-")[0] if isinstance(model, str) else "")


def _text(value: Any) -> bool:
    return isinstance(value, str) and bool(value.strip())


def _known_id(value: Any) -> str | None:
    text = value.strip() if isinstance(value, str) else ""
    return text if text and text.lower() != "unknown" else None


def is_neon_model(model: Any) -> bool:
    """Whether ``model`` names the catalog model ``gemini-4-neon``."""
    if not isinstance(model, str):
        return False
    raw = model.strip().lower()
    if not raw:
        return False
    parts = re.split(r"[/:]", raw, maxsplit=1)
    prefix, name = (parts[0], parts[1]) if len(parts) == 2 else ("", parts[0])
    return prefix in NEON_PREFIXES and name in NEON_MODELS


def is_lesson_page(path: Any) -> bool:
    """Whether ``path`` names a lesson file (``module-*.md`` or ``module-*.mdx``) below ``src/content/docs/``."""
    if not isinstance(path, str) or "\\" in path or not path.startswith("src/content/docs/"):
        return False
    parts = path.removeprefix("src/content/docs/").split("/")
    parts = parts[1:] if parts and parts[0] == "uk" else parts
    if len(parts) < 2 or any(p in ("", ".", "..") for p in parts):
        return False
    name = Path(parts[-1])
    return name.suffix in {".md", ".mdx"} and name.stem.startswith("module-") and len(name.stem) > len("module-")


def unattributed_writer_commits(record: Any) -> dict[str, str]:
    """Validate and normalize optional ``unattributed_writer_commits`` (commit SHA -> canonical family)."""
    if not isinstance(record, dict) or "unattributed_writer_commits" not in record:
        return {}
    entries = record.get("unattributed_writer_commits")
    if not isinstance(entries, list):
        raise ValueError("unattributed_writer_commits must be a list")
    result: dict[str, str] = {}
    for entry in entries:
        if not isinstance(entry, dict) or set(entry) != {"commit", "family"}:
            raise ValueError("each unattributed_writer_commits entry needs commit and family")
        commit = entry["commit"]
        if not isinstance(commit, str) or LAB_SHA.fullmatch(commit) is None or commit in result:
            raise ValueError("unattributed_writer_commits commit must be a unique 40-char lowercase hex SHA")
        result[commit] = family(entry["family"])
    return result


def same_company_policy(record: Any, page_path: Any = None) -> frozenset[str] | None:
    """Return blocked writer task/nonce IDs when ``record`` openly invokes the lesson same-company rule."""
    if not isinstance(record, dict) or not SAME_COMPANY_FIELDS.intersection(record):
        return None
    writers = record.get("writer_tasks")
    if record.get("same_company_rule") != SAME_COMPANY_RULE:
        raise ValueError("unknown or missing same_company_rule")
    if not is_lesson_page(page_path):
        raise ValueError("same_company_rule applies to lesson files (module-*.md or module-*.mdx) under src/content/docs/ only")
    if not isinstance(writers, list) or not writers:
        raise ValueError("same_company_rule requires a non-empty writer_tasks list")
    blocked: set[str] = set()
    for entry in writers:
        if not isinstance(entry, dict) or set(entry) != {"task", "run_nonce"}:
            raise ValueError("each writer_tasks entry needs task and run_nonce")
        ids = _worker_ids(entry)
        if ids is None:
            raise ValueError("writer_tasks entry has a missing or unknown task or run_nonce")
        blocked.update(ids)
    unattributed_writer_commits(record)
    return frozenset(blocked)


def _worker_ids(block: Any, task: Any = None, run_nonce: Any = None) -> tuple[str, str] | None:
    if isinstance(block, dict):
        task, run_nonce = (block.get("task") if task is None else task), (block.get("run_nonce") if run_nonce is None else run_nonce)
    t, n = _known_id(task), _known_id(run_nonce)
    return (t, n) if t is not None and n is not None and t != n else None


def _model_matches_family(by: Any) -> bool:
    try:
        return isinstance(by, dict) and family(_family(by)) == model_family(by.get("identity"))
    except ValueError:
        return False


def judge_independent(
    judge: Any, against: Any, *, policy: frozenset[str] | None = None,
    task: Any = None, run_nonce: Any = None, strict_families: bool = True, exclude: Sequence[Any] = (),
) -> bool:
    """Single independence decision shared across source, editorial, adjudication and lineage checks."""
    raw_j, raw_a = _family(judge), _family(against)
    if strict_families or policy is not None:
        try:
            judge_f, against_f = family(raw_j), family(raw_a)
        except ValueError:
            return False
    elif raw_j in UNKNOWN_FAMILIES or raw_a in UNKNOWN_FAMILIES:
        return False
    else:
        judge_f, against_f = raw_j, raw_a
    if policy is None:
        return judge_f != against_f
    ids, others = _worker_ids(judge, task, run_nonce), [_worker_ids(o) for o in exclude]
    if any(item is None for item in others):
        return False
    excluded = {val for item in others if item for val in item}
    blocked = policy | excluded
    if judge_f == against_f:
        return (
            judge_f == "google"
            and isinstance(judge, dict) and is_neon_model(judge.get("identity"))
            and isinstance(against, dict) and is_neon_model(against.get("identity"))
            and ids is not None and ids[0] not in blocked and ids[1] not in blocked
        )
    return (ids is None or (ids[0] not in blocked and ids[1] not in blocked)) and (not exclude or ids is not None)


class GuidanceRefusal(ValueError):
    def __init__(self, code: str, detail: str):
        super().__init__(detail)
        self.code = code


class LabRunRefusal(ValueError):
    def __init__(self, code: str, detail: str):
        super().__init__(detail)
        self.code = "lab_run_" + code


class RoundRefusal(ValueError):
    def __init__(self, code: str, detail: str):
        super().__init__(detail)
        self.code = code


def require_round(condition: bool, code: str, detail: str) -> None:
    if not condition:
        raise RoundRefusal(code, detail)


def is_mixed_round(record: dict) -> bool:
    """Whether a verdict set or receipt declares a round format, or holds a batch its summary does not name."""
    run = record.get("run")
    if not isinstance(run, dict):
        return False
    batches = run.get("batches")
    return "format" in run or (isinstance(batches, list) and any(
        isinstance(entry, dict) and "verifier" in entry and entry["verifier"] != record.get("verifier") for entry in batches))


def check_round_batches(record: dict, author: Any, *, page_path: Any = None, mixed: bool = True) -> None:
    """Bind every fresh claim and adjudication to its batch judge for both single-verifier and mixed rounds."""
    try:
        policy = same_company_policy(record, page_path)
    except ValueError as exc:
        raise RoundRefusal("reviewer_not_independent", str(exc)) from exc
    run = record["run"]
    if mixed:
        require_round(run.get("format") == MIXED_ROUND and "verifier" not in record and isinstance(run.get("batches"), list)
                      and bool(run["batches"]),
                      "run_batches_invalid", "batch verifiers differ without a valid mixed-round record")
    else:
        require_round("format" not in run and isinstance(record.get("verifier"), dict)
                      and isinstance(run.get("batches"), list) and bool(run["batches"]),
                      "run_batches_invalid", "single-verifier round requires non-empty run.batches")
    judged: dict[str, dict] = {}
    seen: set[str] = set()
    for number, entry in enumerate(run["batches"], 1):
        ids = _id_list(entry["claim_ids"])
        by = entry["verifier"] if mixed else entry.get("verifier", record["verifier"])
        if not mixed:
            require_round(by == record["verifier"], "run_batches_invalid", f"batch {number} verifier differs from summary verifier")
        require_round(type(entry["batch"]) is int and entry["batch"] == number, "run_batches_invalid",
                      f"batch {number} is missing, repeated or out of order")
        # Batch 1 also carries the census, so a fix round can hold it without a claim.
        require_round(ids is not None and (bool(ids) or number == 1) and len(set(ids)) == len(ids)
                      and not judged.keys() & set(ids), "run_batches_invalid",
                      f"batch {number} has missing or repeated claim IDs")
        names = {entry["task"], entry["run_nonce"]}
        require_round(all(_text(name) for name in names) and len(names) == 2 and not seen & names,
                      "run_batches_invalid", f"batch {number} needs its own task and nonce")
        seen |= names
        _check_judge(by, author, f"batch {number}", policy=policy, task=entry["task"], run_nonce=entry["run_nonce"])
        judged.update({cid: {**by, "task": entry["task"], "run_nonce": entry["run_nonce"]} for cid in ids})
    lineage = record.get("lineage")
    carried = [] if lineage is None else [row["claim_id"] for row in lineage["carried"]]
    require_round(sorted([*judged, *carried]) == sorted(row["claim_id"] for row in record["claims"]), "run_batches_invalid",
                  "batches and carried verdicts do not cover each claim exactly once")
    if lineage is None:
        return
    require_round(judged.keys() == {row["claim_id"] for row in lineage["reverified"]}, "run_batches_invalid",
                  "batches do not match the re-verified claims")
    for row in lineage["adjudications"]:
        cid, flipped, decider = row["claim_id"], row["flipped"]["judged_by"], row["decision"]["judged_by"]
        prior_by = row["prior"]["judged_by"]
        exclude = (prior_by, flipped) if policy is not None else ()
        require_round(cid in judged and all(flipped.get(key) == value for key, value in judged[cid].items()),
                      "run_batches_invalid", f"adjudication {cid} names another judge than its batch")
        _check_judge(decider, author, f"adjudication {cid}", policy=policy, exclude=exclude)
        require_round(
            judge_independent(decider, flipped, policy=policy, exclude=exclude),
            "reviewer_not_independent",
            f"adjudication {cid} shares the flipping verifier's family" if policy is None
            else f"adjudication {cid} is not independent of the disagreeing verifiers",
        )


def check_mixed_round(record: dict, author: Any, *, page_path: Any = None) -> None:
    """Refuse a mixed round unless ``run.batches`` names one independent judge for every fresh claim."""
    check_round_batches(record, author, page_path=page_path, mixed=True)


def _check_judge(
    by: Any, author: Any, label: str, *, policy: frozenset[str] | None = None,
    task: Any = None, run_nonce: Any = None, exclude: Sequence[Any] = (),
) -> None:
    try:
        judge, named, _ = family(_family(by)), model_family(by["identity"]), family(_family(author))
    except ValueError as exc:
        raise RoundRefusal("reviewer_not_independent", f"{label}: {exc}") from exc
    require_round(judge == named, "run_batches_invalid", f"{label} records family {judge} for a {named} model")
    require_round(
        judge_independent(by, author, policy=policy, task=task, run_nonce=run_nonce, exclude=exclude),
        "reviewer_not_independent",
        f"{label} verifier matches the author's family" if policy is None else f"{label} verifier is not independent of the author",
    )


def require_lab(condition: bool, code: str, detail: str) -> None:
    if not condition:
        raise LabRunRefusal(code, detail)


def validate_lab_index(index: dict, artifact_id: int) -> None:
    ids = [artifact_id, *(index.get(key) for key in ("run_id", "run_attempt", "job_id"))]
    require_lab(all(type(i) is int and i > 0 for i in ids),
                "bindings_invalid", "expected positive artifact, run, attempt and job IDs")
    checkout = index.get("checkout")
    require_lab(index.get("schema") == "kubedojo.lab_run.v1"
                and index.get("repository") == LAB_REPOSITORY and index.get("workflow_path") == LAB_WORKFLOW
                and isinstance(checkout, str) and LAB_SHA.fullmatch(checkout) is not None,
                "bindings_invalid", "missing or invalid repository, workflow or revision")
    require_lab(index.get("ref") == LAB_MAIN and index.get("event") in LAB_EVENTS,
                "ineligible_ref", "lab_run evidence requires a push or manual workflow run on main")
    require_lab(index.get("workflow_revision") == checkout, "checkout_mismatch",
                "the workflow revision and the tested main checkout must agree")
    tools = index.get("tools")
    require_lab(isinstance(tools, dict) and
                {"bash", "kind", "kubectl", "docker", "buildx", "compose", "git", "curl", "image"} <= tools.keys()
                and all(_text(v) for v in tools.values()), "bindings_invalid", "missing tool versions")


def lab_source_view(uri: str, source: dict, inventory: dict, page_digest: str) -> dict:
    """Derive the only citable text and locator from the sealed statement."""
    ref = source["lab_run"]
    artifact_id, proof, statement, scope = (ref[key] for key in ("artifact_id", "proof", "statement", "scope"))
    require_lab(type(artifact_id) is int and artifact_id > 0, "bindings_invalid", "invalid artifact ID")
    name = LAB_PROOF.fullmatch(proof)
    selected = LAB_STATEMENT.fullmatch(statement)
    require_lab(name is not None and selected is not None and scope in LAB_SCOPES
                and uri == source.get("retrieval_uri") == f"{LAB_PREFIX}{artifact_id}/{proof}/{statement}/{scope}",
                "statement_mismatch", "invalid proof, statement, scope or source reference")
    block, kind, number = selected.groups()
    require_lab((scope == "state") == (kind == "v"), "verification_statement_required",
                "state and cleanup claims require a recorded verification statement")
    run = inventory["lab_runs"][str(artifact_id)]
    index = run["proofs"][proof]
    validate_lab_index(index, artifact_id)
    require_lab(index.get("page") == inventory.get("module_path")
                and "sha256:" + index.get("page_sha256", "") == page_digest,
                "page_mismatch", "hosted record binds a different page or page digest")
    require_lab(index.get("checkout") == inventory.get("page_commit"), "checkout_mismatch",
                "hosted record binds a different tested checkout")
    manifest_row = f"{canonical_digest(index).removeprefix('sha256:')}  {name[1]}/index.json"
    require_lab(index.get("proof") == proof and manifest_row in run["manifest"].splitlines()
                and LAB_DIGEST.fullmatch(index.get("proof_sha256", "")) is not None,
                "proof_mismatch", "hosted manifest does not bind the named proof")
    archive_digest = run.get("archive_digest", "")
    require_lab(archive_digest.startswith("sha256:") and LAB_DIGEST.fullmatch(archive_digest[7:]) is not None,
                "bindings_invalid", "hosted archive digest is missing or malformed")
    status = index["blocks"].get(block)
    require_lab(status not in ("SKIPPED", "NOT RUN"), "statement_skipped", "lab block was skipped or did not run")
    require_lab(status != "FAIL", "statement_failed", "lab block failed")
    row_digest = index["statements"].get(statement)
    require_lab(status == "PASS" and row_digest is not None,
                "verification_statement_required" if scope == "state" else "statement_mismatch",
                "statement is absent from the hosted record")
    row = source["observation"]
    require_lab(canonical_digest(row) == source.get("snapshot_digest") == "sha256:" + row_digest,
                "statement_mismatch", "retained statement digest differs from the hosted record")
    # A block passes only if each failing learner statement was declared in the proof's
    # expect_failures and printed the declared text (lab_proof.judge). A verify line must exit 0.
    require_lab(type(row.get("exit_status")) is int and (row["exit_status"] == 0 or kind == "s"),
                "statement_failed", "statement did not exit successfully")
    require_lab(_text(row.get("command")), "bindings_invalid", "statement text missing")
    for stream in ("stdout", "stderr"):
        retained = row[stream]
        require_lab(isinstance(retained["text"], str) and retained["sha256"] == _digest(retained["text"].encode())[7:],
                    "statement_mismatch", "retained stream digest differs from the hosted record")
    label = "verify" if kind == "v" else "statement"
    return {
        **source, "text": row["command"] if scope == "state" else row[scope]["text"],
        "locator": f"block {block} {label} {number} {scope}",
        "archive_digest": archive_digest,
        "manifest_digest": _digest(run["manifest"].encode()),
        "run": {key: value for key, value in index.items() if key not in ("blocks", "statements")},
    }


def is_lab_reference(value: Any) -> bool:
    return isinstance(value, str) and value.startswith(LAB_PREFIX)


def lab_sources(inventory: dict, page_digest: str) -> dict:
    try:
        sources = {uri: lab_source_view(uri, source, inventory, page_digest)
                   for uri, source in inventory.get("sources", {}).items() if is_lab_reference(uri)}
        indexed = {artifact: set(run["proofs"]) for artifact, run in inventory.get("lab_runs", {}).items()}
    except LabRunRefusal:
        raise
    except (ValueError, KeyError, TypeError, AttributeError) as exc:
        raise LabRunRefusal("bindings_invalid", "lab source or manifest bindings are missing or malformed") from exc
    by_artifact: dict[str, set[str]] = {}
    for source in sources.values():
        ref = source["lab_run"]
        by_artifact.setdefault(str(ref["artifact_id"]), set()).add(ref["proof"])
    require_lab(by_artifact == indexed,
                "bindings_invalid", "seed and hosted proof indexes do not cover the same evidence")
    return sources


def _mentions_lab(judgment: dict) -> bool:
    if "lab_observation" in judgment:
        return True
    sources = [judgment.get("source")]
    additional = judgment.get("additional_sources")
    if isinstance(additional, list):
        sources.extend(additional)
    if any(isinstance(source, dict) and is_lab_reference(source.get("retrieval_uri")) for source in sources):
        return True
    premises = judgment.get("premises")
    return isinstance(premises, list) and any(isinstance(row, dict) and _mentions_lab(row) for row in premises)


def lab_judgment(claim: dict, judgment: dict, sources: dict) -> list[dict]:
    scope = claim.get("lab_observation")
    require_lab(scope in LAB_SCOPES and judgment.get("lab_observation") == scope,
                "scope_mismatch", "verifier must confirm the same observation scope as the claim")
    additional = judgment.get("additional_sources", [])
    require_lab(isinstance(additional, list) and _text(judgment.get("rationale")),
                "bindings_invalid", "lab verdict requires sources and a verifier rationale")
    chosen = []
    for supplied in [judgment.get("source"), *additional]:
        require_lab(isinstance(supplied, dict) and _text(supplied.get("retrieval_uri")),
                    "bindings_invalid", "each lab citation needs a source object with a retrieval URI")
        uri = supplied["retrieval_uri"]
        require_lab(uri in claim["candidate_source_refs"] and uri in sources, "statement_mismatch",
                    "verifier selected a statement outside the claim's candidates")
        observed = sources[uri]
        require_lab(observed["lab_run"]["scope"] == scope, "scope_mismatch",
                    "verifier selected a different stream or type of observation")
        require_lab(supplied.get("snapshot_digest") == observed["snapshot_digest"]
                    and supplied.get("locator") == observed["locator"],
                    "statement_mismatch", "verifier digest or statement locator differs from the hosted evidence")
        quote = supplied.get("quote")
        require_lab(_text(quote) and (quote == observed["text"] if scope == "state" else quote in observed["text"]),
                    "quote_mismatch", "quote does not match the recorded stream or verification statement")
        chosen.append({
            "run": observed["run"], "source": uri, "artifact_id": observed["lab_run"]["artifact_id"],
            "archive_digest": observed["archive_digest"], "manifest_digest": observed["manifest_digest"],
            "statement_digest": observed["snapshot_digest"],
            "observation_digest": canonical_digest(observed),
        })
    return chosen


def lab_bindings(inventory: dict, judgments: list, page_digest: str) -> dict:
    sources = lab_sources(inventory, page_digest)
    wanted = {claim["claim_id"]: claim for claim in inventory.get("claims", [])}
    lab_ids = {cid for cid, claim in wanted.items() if claim.get("kind") == "lab_run"}
    require_lab(bool(sources) == bool(lab_ids) and
                lab_ids <= {row["claim_id"] for row in judgments},
                "bindings_invalid", "lab sources, claims and judgments must all be present")
    bindings = {}
    for row in judgments:
        cid = row["claim_id"]
        if cid not in lab_ids:
            require_lab(not _mentions_lab(row), "scope_mismatch", "lab evidence requires a run-scoped claim")
            continue
        claim = wanted[cid]
        require_lab(author_class(claim) == FACTUAL_CLASS and row.get("verifier_class", FACTUAL_CLASS) == FACTUAL_CLASS,
                    "scope_mismatch", "lab evidence can only support factual observations")
        bindings[cid] = lab_judgment(claim, row, sources)
    return bindings


def author_class(claim: dict) -> str:
    # Older citation seeds use claim_class for a factual taxonomy (for example, standard).
    if claim.get("claim_class") == GUIDANCE_CLASS:
        premises = claim.get("premises")
        if not isinstance(premises, dict) or any(
            not _text(key) or key != key.strip() or not _text(text) for key, text in premises.items()
        ) or len(set(premises.values())) != len(premises):
            raise GuidanceRefusal("guidance_premises_invalid", "guidance needs an object mapping unique premise IDs to factual statements")
        return GUIDANCE_CLASS
    if "premises" in claim:
        raise GuidanceRefusal("guidance_premises_invalid", "factual seed claims cannot declare guidance premises")
    return FACTUAL_CLASS


def marker(detector: str) -> str:
    return f"[redacted:{detector}]"


def unredacted_stretches(source: dict) -> list[str]:
    """Split seed text into the verbatim upstream stretches between redaction markers."""
    text = source["text"]
    if "redactions" not in source:
        return [text]
    stretches, cursor, previous = [], 0, 0
    for span in source["redactions"]["spans"]:
        size = span["offset"] - previous
        stretch = text[cursor:cursor + size]
        if len(stretch) != size or not text.startswith(marker(span["detector"]), cursor + size):
            raise ValueError("redacted text does not match its redaction record")
        stretches.append(stretch)
        cursor += size + len(marker(span["detector"]))
        previous = span["offset"] + span["length"]
    stretches.append(text[cursor:])
    return stretches


def validate_positive_evidence(judgment: dict, candidates: list[str], sources: dict, *, page_digest: str = "") -> None:
    """Check positive factual evidence against its captured candidates."""
    if not _text(judgment.get("rationale")):
        raise ValueError("verifier rationale missing")
    additional = judgment.get("additional_sources", [])
    if not isinstance(additional, list):
        raise TypeError("additional_sources must be an array")
    for supplied in [judgment["source"], *additional]:
        uri = supplied["retrieval_uri"]
        if is_lab_reference(uri):
            raise LabRunRefusal("scope_mismatch", "lab evidence requires a run-scoped claim")
        if uri not in candidates:
            raise ValueError("verifier selected an uncaptured source")
        captured = sources[uri]
        snapshot = captured["snapshot_digest"]
        if supplied["snapshot_digest"] != snapshot or not _source_ok(captured) or captured["retrieval_uri"] != uri:
            raise ValueError("verifier source digest mismatch")
        if snapshot == page_digest:
            raise ValueError("guidance premises require evidence outside the reviewed page")
        if uri.startswith("git-object://") and _digest(captured["text"].encode()) != snapshot:
            raise ValueError("source snapshot digest is stale")
        quote = supplied.get("quote")
        if not _text(quote) or not any(quote in stretch for stretch in unredacted_stretches(captured)):
            raise ValueError("verifier quote absent from source snapshot or not within one unredacted stretch")
        if not _text(supplied.get("locator")):
            raise ValueError("verifier locator missing")


def verifier_class(row: dict, declared: str, policy: str | None) -> str:
    kind = row.get("verifier_class", FACTUAL_CLASS if declared == FACTUAL_CLASS else None)
    if kind not in (FACTUAL_CLASS, GUIDANCE_CLASS) or (kind == GUIDANCE_CLASS and not policy):
        raise GuidanceRefusal("verifier_class_invalid", f"claim {row['claim_id']} needs an explicit valid verifier class under the guidance policy")
    if kind == FACTUAL_CLASS and ("premises" in row or "advice_label" in row):
        raise GuidanceRefusal("verifier_class_invalid", f"factual claim {row['claim_id']} includes guidance fields")
    return kind


def advice_label_matches(label: Any, page_text: str) -> bool:
    if not isinstance(label, dict) or not _text(label.get("text")) or type(label.get("line")) is not int:
        return False
    lines = page_text.splitlines()
    line = label["line"]
    return 1 <= line <= len(lines) and label["text"] in lines[line - 1]


def validate_guidance_judgment(
    claim: dict, row: dict, sources: dict, page_digest: str, page_text: str, *, accepting: bool,
) -> None:
    cid = row["claim_id"]
    if not _text(row.get("rationale")):
        raise GuidanceRefusal("invalid_claim_evidence", f"claim {cid} needs a verifier rationale")
    if not advice_label_matches(row.get("advice_label"), page_text):
        raise GuidanceRefusal("guidance_label_unconfirmed", f"claim {cid} needs the confirmed advice label verbatim at its page line")
    premises = row.get("premises")
    expected = claim.get("premises", {})
    if not isinstance(premises, list):
        raise GuidanceRefusal("guidance_premises_missing", f"claim {cid} needs an explicit verifier premise list")
    seen = set()
    for premise in premises:
        pid = premise.get("premise_id") if isinstance(premise, dict) else None
        text = premise.get("premise_text") if isinstance(premise, dict) else None
        if not _text(pid) or pid != pid.strip() or pid in seen or not _text(text) or expected.get(pid, text) != text:
            raise GuidanceRefusal("guidance_premise_mismatch", f"claim {cid} has a malformed, duplicate or rewritten premise")
        seen.add(pid)
        verdict = premise.get("verdict")
        if not _text(premise.get("rationale")) or verdict not in ("SUPPORTED", "UNSUPPORTED", "CONTRADICTED", "UNREADABLE"):
            raise GuidanceRefusal("guidance_premise_mismatch", f"claim {cid} premise {pid} needs a valid verdict and rationale")
        if verdict != "SUPPORTED":
            if not accepting:
                continue
            raise GuidanceRefusal("guidance_premise_verdict", f"claim {cid} premise {pid} is not SUPPORTED ({premise.get('verdict')})")
        try:
            validate_positive_evidence(premise, claim["candidate_source_refs"], sources, page_digest=page_digest)
        except (ValueError, KeyError, TypeError, AttributeError) as exc:
            raise GuidanceRefusal("guidance_premise_evidence", f"claim {cid} premise {pid}: {exc}") from exc
    if expected.keys() - seen:
        raise GuidanceRefusal("guidance_premises_missing", f"claim {cid} is missing author premises {sorted(expected.keys() - seen)}")


def guidance_bindings(
    inventory: dict, judgments: list, editorial: Any, *, page_digest: str, page_text: str,
    same_company: frozenset[str] | None = None, page_path: Any = None,
) -> dict:
    """Rebuild the per-claim bindings from the seed, verifier rows and editorial record."""
    wanted = {claim["claim_id"]: claim for claim in inventory["claims"]}
    classes = {cid: author_class(claim) for cid, claim in wanted.items()}
    policy = inventory.get("guidance_policy")
    if policy != (GUIDANCE_POLICY if GUIDANCE_CLASS in classes.values() else None):
        raise GuidanceRefusal("guidance_policy_invalid", "guidance seed policy is missing or stale")
    sources = inventory.get("sources", {})
    bindings = {}
    needs_approval = set()
    for row in judgments:
        cid = row["claim_id"]
        declared = classes.get(cid, FACTUAL_CLASS)
        judged = verifier_class(row, declared, policy)
        if GUIDANCE_CLASS not in (declared, judged):
            continue
        if cid not in wanted:
            raise GuidanceRefusal("guidance_claim_unseeded", f"guidance claim {cid} is absent from the seed")
        if judged == GUIDANCE_CLASS:
            validate_guidance_judgment(wanted[cid], row, sources, page_digest, page_text, accepting=True)
            needs_approval.add(cid)
        elif row.get("verdict") == "SUPPORTED":
            try:
                validate_positive_evidence(row, wanted[cid]["candidate_source_refs"], sources)
            except (ValueError, KeyError, TypeError, AttributeError) as exc:
                raise GuidanceRefusal("invalid_claim_evidence", f"reclassified factual claim {cid}: {exc}") from exc
        bindings[cid] = {
            "author_class": declared, "verifier_class": judged,
            "policy_version": policy, "judgment_digest": canonical_digest(row),
        }
    if {cid for cid, kind in classes.items() if kind == GUIDANCE_CLASS} - bindings.keys():
        raise GuidanceRefusal("guidance_judgment_missing", "receipt is missing a verifier judgment for a seeded guidance claim")
    if needs_approval:
        approval_digest = _editorial_approvals(
            editorial, page_digest, inventory["author"], needs_approval,
            policy=same_company, page_path=page_path or inventory.get("module_path") or inventory.get("page"),
        )
        for cid in needs_approval:
            bindings[cid]["editorial_digest"] = approval_digest
    elif editorial is not None:
        raise GuidanceRefusal("guidance_editorial_unexpected", "editorial record has no verifier-confirmed guidance claims")
    return bindings


def _editorial_approvals(
    record: Any, page_digest: str, author: dict, needed: set[str], *,
    policy: frozenset[str] | None = None, page_path: Any = None,
) -> str:
    if not isinstance(record, dict) or record.get("schema") != EDITORIAL_SCHEMA:
        raise GuidanceRefusal("guidance_editorial_missing", "an independent editorial record is required")
    if record.get("page_digest") != page_digest:
        raise GuidanceRefusal("guidance_editorial_stale", "editorial record belongs to a different page digest")
    reviewer = record.get("reviewer")
    try:
        ed_policy = same_company_policy(record, page_path)
    except ValueError as exc:
        raise GuidanceRefusal("guidance_editorial_not_independent", str(exc)) from exc
    ed_policy = (ed_policy | policy) if ed_policy is not None and policy is not None else (ed_policy or policy)
    independent = judge_independent(reviewer, author, policy=ed_policy)
    if (
        not independent
        or not isinstance(reviewer, dict)
        or not _text(reviewer.get("identity"))
        or not _text(reviewer.get("evidence_ref"))
        or (ed_policy is not None and not _model_matches_family(reviewer))
    ):
        detail = (
            "editorial reviewer needs an identity, an evidence reference and a family different from the author"
            if ed_policy is None
            else "editorial reviewer needs a recognized model, task, nonce, evidence reference and independent provenance"
        )
        raise GuidanceRefusal("guidance_editorial_not_independent", detail)
    approvals = record.get("approved_claim_ids")
    if _id_list(approvals) != approvals or not approvals or set(approvals) != needed or len(approvals) != len(needed):
        raise GuidanceRefusal("guidance_editorial_claim_mismatch", f"editorial approval must name exactly these claim IDs: {sorted(needed)}")
    return canonical_digest(record)


def nested_source_receipt(entry: Any) -> Any:
    return entry.get("source_acceptance") if isinstance(entry, dict) else None


class _BoundSeedBytes(bytes):
    """Seed bytes tagged with the inventory's actual page path (``src/content/docs/...``)."""

    page_path: str

    def __new__(cls, data: bytes, page_path: str) -> _BoundSeedBytes:
        obj = super().__new__(cls, data)
        obj.page_path = page_path
        return obj


def load_seed_bytes(seeds_dir: Path | None, page_rel: str) -> bytes | None:
    if seeds_dir is None:
        return None
    key = Path(page_rel).with_suffix("").as_posix().replace("/", "-")
    try:
        return _BoundSeedBytes((seeds_dir / f"{key}.json").read_bytes(), f"src/content/docs/{page_rel}")
    except OSError:
        return None


def bind_source_acceptance(
    receipt: Any, *, page_bytes: bytes, seed_bytes: bytes | None, page_path: str | None = None,
) -> dict[str, Any]:
    if isinstance(seed_bytes, _BoundSeedBytes):
        if page_path is None:
            page_path = seed_bytes.page_path
        elif page_path != seed_bytes.page_path:
            return _reject("reviewer_not_independent")
    page_digest = _digest(page_bytes)
    if seed_bytes is None:
        return evaluate_source_acceptance(
            receipt, page_digest=page_digest, seed_digest="", seed_claim_ids=(), page_path=page_path,
        )
    try:
        payload = json.loads(seed_bytes.decode("utf-8"))
    except (UnicodeError, json.JSONDecodeError):
        return _reject("seed_malformed")
    claims = payload.get("claims") if isinstance(payload, dict) else None
    if not isinstance(claims, list):
        return _reject("seed_malformed")
    ids = [
        str(c.get("claim_id")).strip()
        for c in claims
        if isinstance(c, dict) and str(c.get("claim_id") or "").strip()
    ]
    return evaluate_source_acceptance(
        receipt, page_digest=page_digest, seed_digest=_digest(seed_bytes), seed_claim_ids=ids,
        seed_inventory=payload, page_bytes=page_bytes, page_path=page_path,
    )


def bind_page(repo_root: Path, page_rel: str, page_bytes: bytes) -> dict[str, Any]:
    from .content_inventory import _load_receipts
    ledger = repo_root / EVIDENCE_LEDGER
    receipts, _, invalid = _load_receipts(ledger if ledger.is_file() else None)
    entry = None if invalid else receipts.get(page_rel)
    seeds = repo_root / SEEDS_DIR
    return bind_source_acceptance(
        nested_source_receipt(entry),
        page_bytes=page_bytes,
        seed_bytes=load_seed_bytes(seeds if seeds.is_dir() else None, page_rel),
        page_path=f"src/content/docs/{page_rel}",
    )


def recheck_pr_head(
    receipt: Any,
    *,
    pr_head_page_bytes: bytes | None,
    seed_bytes: bytes | None,
    page_path: str | None = None,
) -> dict[str, Any]:
    """Re-bind a receipt against live PR-head page and seed bytes.

    Missing head bytes fail closed. A receipt previously bound to older
    page or seed bytes cannot accept after those bytes change.
    """
    if not isinstance(pr_head_page_bytes, bytes) or not pr_head_page_bytes:
        return _reject("pr_head_bytes_missing")
    return bind_source_acceptance(
        receipt, page_bytes=pr_head_page_bytes, seed_bytes=seed_bytes, page_path=page_path,
    )


def recheck_held_publication(
    repo_root: Path, page_rel: str, *, pr_head_page_bytes: bytes | None,
) -> dict[str, Any]:
    """Held-publication seam: ledger receipt versus exact PR-head bytes."""
    if not isinstance(pr_head_page_bytes, bytes) or not pr_head_page_bytes:
        return _reject("pr_head_bytes_missing")
    return bind_page(repo_root, page_rel, pr_head_page_bytes)


def _reject(reason: str) -> dict[str, Any]:
    return {"schema": SCHEMA, "accepted": False, "reasons": [reason]}


def _id_list(value: Any) -> list[str] | None:
    if not isinstance(value, list) or any(not isinstance(i, str) or not i.strip() for i in value):
        return None
    return [i.strip() for i in value]


def _family(block: Any) -> str:
    value = block.get("family") if isinstance(block, dict) else None
    return value.strip().lower() if isinstance(value, str) else ""


def _source_ok(source: Any) -> bool:
    uri = source.get("retrieval_uri") if isinstance(source, dict) else None
    digest = source.get("snapshot_digest") if isinstance(source, dict) else None
    return isinstance(uri, str) and bool(uri.strip()) and _normalise_digest(digest) is not None


def evaluate_source_acceptance(
    receipt: Any, *, page_digest: str, seed_digest: str, seed_claim_ids: Sequence[str],
    seed_inventory: dict | None = None, page_bytes: bytes | None = None, page_path: str | None = None,
) -> dict[str, Any]:
    """Fail closed unless the receipt is complete, applicable, and positive."""
    if receipt is None:
        return _reject("receipt_missing")
    if isinstance(receipt, (bytes, str)):
        try:
            receipt = json.loads(receipt)
        except (TypeError, UnicodeError, json.JSONDecodeError):
            return _reject("receipt_malformed")
    if not isinstance(receipt, dict):
        return _reject("receipt_not_object")
    if receipt.get("schema") != SCHEMA or receipt.get("schema_version") != SCHEMA_VERSION:
        return _reject("schema_invalid")
    if receipt.get("disposition") != "applicable":
        return _reject("disposition_not_applicable")

    want_page, got_page = _normalise_digest(page_digest), _normalise_digest(receipt.get("page_digest"))
    want_seed, got_seed = _normalise_digest(seed_digest), _normalise_digest(receipt.get("seed_digest"))
    if want_page is None or got_page is None:
        return _reject("page_digest_invalid")
    if got_page != want_page:
        return _reject("page_digest_stale")
    if want_seed is None or got_seed is None:
        return _reject("seed_digest_invalid")
    if got_seed != want_seed:
        return _reject("seed_digest_stale")

    coverage = receipt.get("coverage")
    material = _id_list(coverage.get("material_claim_ids")) if isinstance(coverage, dict) else None
    reviewed = _id_list(coverage.get("reviewed_claim_ids")) if isinstance(coverage, dict) else None
    uncovered = _id_list(coverage.get("uncovered_claim_ids")) if isinstance(coverage, dict) else None
    if material is None or reviewed is None or uncovered is None:
        return _reject("schema_invalid")
    if not material:
        return _reject("coverage_empty")
    if uncovered or set(reviewed) != set(material):
        return _reject("coverage_incomplete")
    expected = [c.strip() for c in seed_claim_ids if isinstance(c, str) and c.strip()]
    if set(expected) - set(material):
        return _reject("coverage_omitted")

    claims = receipt.get("claims")
    if not isinstance(claims, list) or not claims:
        return _reject("coverage_empty")
    seen: set[str] = set()
    for claim in claims:
        cid = claim.get("claim_id") if isinstance(claim, dict) else None
        if not isinstance(cid, str) or not cid.strip() or cid in seen:
            return _reject("schema_invalid")
        seen.add(cid)
    if set(material) - seen:
        return _reject("coverage_incomplete")

    lineage = receipt.get("lineage")
    inventory = seed_inventory or {}
    seed_path = inventory.get("module_path") if isinstance(inventory, dict) else None
    has_sc = bool(SAME_COMPANY_FIELDS.intersection(receipt))
    if has_sc:
        if page_path is None or (seed_inventory is not None and seed_path != page_path):
            return _reject("reviewer_not_independent")
        effective_path = page_path
    else:
        effective_path = page_path if page_path is not None else seed_path
    try:
        same_company = same_company_policy(receipt, effective_path)
        if same_company is not None and SAME_COMPANY_FIELDS.intersection(inventory):
            if (same_company != same_company_policy(inventory, effective_path)
                    or unattributed_writer_commits(receipt) != unattributed_writer_commits(inventory)):
                return _reject("reviewer_not_independent")
    except ValueError:
        return _reject("reviewer_not_independent")
    guidance_fields = {"guidance_policy", "guidance", "editorial"}
    has_guidance = bool(guidance_fields.intersection(receipt)
                        or {"guidance_policy", "parent_guidance_policy"}.intersection(inventory)
                        or any(isinstance(c, dict) and (c.get("claim_class") == GUIDANCE_CLASS or "premises" in c)
                               for c in inventory.get("claims", []))
                        or any("verifier_class" in c or "advice_label" in c or "premises" in c for c in claims)
                        or (isinstance(lineage, dict) and "guidance" in lineage))
    bindings = {}
    if has_guidance:
        if seed_inventory is None or page_bytes is None:
            return _reject("guidance_seed_required")
        if set(material) != set(expected) or seen != set(expected):
            return _reject("guidance_coverage_mismatch")
        try:
            bindings = guidance_bindings(
                inventory, claims, receipt.get("editorial"),
                page_digest=page_digest, page_text=page_bytes.decode(),
                same_company=same_company, page_path=effective_path,
            )
        except GuidanceRefusal as exc:
            return _reject(exc.code)
        except (ValueError, KeyError, TypeError, AttributeError):
            return _reject("guidance_bindings_invalid")
        policy = inventory.get("guidance_policy")
        if (receipt.get("guidance_policy") != policy or receipt.get("guidance", {}) != bindings
                or (policy is not None and "guidance" not in receipt)):
            return _reject("guidance_bindings_invalid")
        if not _guidance_lineage_matches(inventory, lineage, bindings):
            return _reject("guidance_lineage_invalid")
        seed_author = inventory.get("author") or {}
        try:
            seed_author = {**seed_author, "family": family(_family(seed_author))}
        except (TypeError, ValueError):
            return _reject("guidance_author_invalid")
        if receipt.get("author") != seed_author or not _text(seed_author.get("identity")):
            return _reject("guidance_author_invalid")

    for claim in claims:
        cid = claim["claim_id"]
        verdict = claim.get("verdict")
        if not isinstance(verdict, str):
            return _reject("schema_invalid")
        if verdict in FAILING_VERDICTS:
            return _reject(f"claim_verdict:{verdict}")
        is_guidance = bindings.get(cid, {}).get("verifier_class") == GUIDANCE_CLASS
        if verdict != "SUPPORTED" or not (is_guidance or _source_ok(claim.get("source"))):
            return _reject("schema_invalid")

    run = receipt.get("run") if isinstance(receipt.get("run"), dict) else {}
    identity, status = run.get("identity"), run.get("status")
    if not isinstance(identity, str) or not identity.strip():
        return _reject("run_identity_missing")
    if status != "complete":
        return _reject(f"run_status:{status}")

    mixed = is_mixed_round(receipt)
    batch_checked = mixed or same_company is not None or (
        isinstance(lineage, dict)
        and isinstance(lineage.get("adjudications"), list) and bool(lineage["adjudications"])
        and isinstance(run.get("batches"), list) and bool(run["batches"])
        and all(isinstance(entry, dict) and "claim_ids" in entry for entry in run["batches"])
    )
    if batch_checked:
        try:
            check_round_batches(receipt, receipt.get("author"), page_path=effective_path, mixed=mixed)
        except RoundRefusal as exc:
            return _reject(exc.code)
        except (ValueError, KeyError, TypeError, AttributeError):
            return _reject("run_batches_invalid")
    # Every batch judge has passed above when batch_checked; the checks below read one of them.
    verifier = run["batches"][0]["verifier"] if mixed else receipt.get("verifier")
    verifier_id = verifier.get("identity") if isinstance(verifier, dict) else None
    author_f, verifier_f = _family(receipt.get("author")), _family(verifier)
    if not isinstance(verifier_id, str) or not verifier_id.strip():
        return _reject("schema_invalid")
    if not batch_checked and not judge_independent(verifier, receipt.get("author"), strict_families=has_guidance):
        return _reject("reviewer_not_independent")
    if lineage is not None:
        # A fix-round receipt mixes carried, re-verified and adjudicated judgments; each must be independent.
        carried = lineage.get("carried") if isinstance(lineage, dict) else None
        adjudications = lineage.get("adjudications") if isinstance(lineage, dict) else None
        if not isinstance(carried, list) or not isinstance(adjudications, list):
            return _reject("schema_invalid")
        strict = has_guidance or mixed or same_company is not None
        for entry in carried:
            judge = entry.get("judged_by") if isinstance(entry, dict) else None
            if not judge_independent(judge, receipt.get("author"), policy=same_company, strict_families=strict) or (
                same_company is not None and not _model_matches_family(judge)
            ):
                return _reject("reviewer_not_independent")
        if not batch_checked:
            for entry in adjudications:
                decider = entry["decision"].get("judged_by") if isinstance(entry, dict) and isinstance(entry.get("decision"), dict) else None
                if not judge_independent(decider, receipt.get("author"), strict_families=strict):
                    return _reject("reviewer_not_independent")
    if ("lab_run" in receipt or "lab_runs" in inventory
            or any(is_lab_reference(uri) for uri in inventory.get("sources", {}))
            or any(isinstance(c, dict) and c.get("kind") == "lab_run" for c in inventory.get("claims", []))
            or any(_mentions_lab(row) for row in claims)):
        if seed_inventory is None or page_bytes is None or "lab_runs" not in inventory or "lab_run" not in receipt:
            return _reject("lab_run_bindings_missing")
        if set(material) != set(expected) or seen != set(expected):
            return _reject("lab_run_bindings_invalid")
        try:
            bindings = lab_bindings(inventory, claims, page_digest)
            if not bindings or receipt["lab_run"] != bindings:
                return _reject("lab_run_bindings_invalid")
            seed_author = inventory["author"]
            if (receipt.get("author") != {**seed_author, "family": family(_family(seed_author))}
                    or not _text(seed_author.get("identity"))):
                return _reject("lab_run_bindings_invalid")
            if same_company is None and family(verifier_f) == family(author_f):
                return _reject("reviewer_not_independent")
        except LabRunRefusal as exc:
            return _reject(exc.code)
        except (ValueError, KeyError, TypeError, AttributeError, OSError):
            return _reject("lab_run_bindings_invalid")
    return {"schema": SCHEMA, "accepted": True, "reasons": []}


def _guidance_lineage_matches(inventory: dict, lineage: Any, bindings: dict) -> bool:
    parent = inventory.get("parent")
    if parent is None:
        return lineage is None and "parent_guidance_policy" not in inventory
    if not isinstance(parent, dict) or not isinstance(lineage, dict):
        return False
    prior, current = inventory.get("parent_guidance_policy"), inventory.get("guidance_policy")
    if (lineage.get("guidance_policy_transition") != {"previous": prior, "current": current}
            or lineage.get("guidance") != bindings
            or lineage.get("parent_seed_digest") != parent.get("seed_digest")
            or lineage.get("parent_page_digest") != parent.get("page_digest")):
        return False
    carried, reverified = lineage.get("carried"), lineage.get("reverified")
    if not isinstance(carried, list) or not isinstance(reverified, list) or (prior != current and carried):
        return False
    ids = [row.get("claim_id") if isinstance(row, dict) else None for row in carried + reverified]
    return _id_list(ids) == ids and sorted(ids) == sorted(claim["claim_id"] for claim in inventory["claims"])
