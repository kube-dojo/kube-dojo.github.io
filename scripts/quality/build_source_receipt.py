"""Build source receipts from recorded independent judgments, never infer verdicts.

Run with `.venv/bin/python -m scripts.quality.build_source_receipt --help`.
"""

from __future__ import annotations

import argparse
import base64
import binascii
import hashlib
import json
import os
import re
import subprocess
import tempfile
from datetime import UTC, datetime
from pathlib import Path
from urllib.parse import urlsplit

from scripts import fetch_citation
from scripts.quality.source_acceptance import (
    SCHEMA,
    bind_page,
    evaluate_source_acceptance,
)

ROOT = Path(__file__).resolve().parents[2]
REVIEW_DIR = Path("docs/content-upgrade/reviews")
VERIFIER_SCHEMA = "kubedojo.source_verdicts.v1"
BATCH_SCHEMA = "kubedojo.source_verdict_batch.v1"
MAX_BATCH_CLAIMS = 12
MAX_BATCH_REPLY_BYTES = 24 * 1024
EXTERNAL_FIELDS = ("retrieval_uri", "final_url", "retrieved_at", "content_type", "snapshot_digest", "capture_method")


class MainTextExtractor(fetch_citation._TextExtractor):
    """Keep the complete HTML main region, excluding site-wide navigation."""

    def __init__(self) -> None:
        super().__init__()
        self.depth = 0
        self.found = False

    def handle_starttag(self, tag, attrs):
        if tag == "main":
            self.depth += 1
            self.found = True
        if self.depth:
            super().handle_starttag(tag, attrs)

    def handle_endtag(self, tag):
        if self.depth:
            super().handle_endtag(tag)
            if tag == "main":
                self.depth -= 1

    def handle_data(self, data):
        if self.depth:
            super().handle_data(data)


def compact_source(source: dict) -> dict:
    validate_capture(source)
    text, extraction = source["text"], "full-v1"
    if "html" in source["content_type"]:
        parser = MainTextExtractor()
        parser.feed(base64.b64decode(source["body_base64"], validate=True).decode("utf-8"))
        parser.close()
        if parser.found:
            require(parser.depth == 0 and bool(parser.text().strip()), "HTML main region is incomplete or unreadable")
            text, extraction = parser.text(), "html-main-v1"
    return {**{key: source[key] for key in EXTERNAL_FIELDS}, "text": text, "text_extraction": extraction}


def validate_compact_source(source: dict) -> None:
    require("body_base64" not in source, "legacy seed contains body_base64; regenerate seed and packet from retained captures")
    require(set(source) == {*EXTERNAL_FIELDS, "text", "text_extraction"}, "invalid compact source fields; regenerate seed and packet")
    for key in ("retrieval_uri", "final_url"):
        require(urlsplit(source[key]).scheme == "https" and fetch_citation.allowlist_tier(source[key]) is not None, "domain grant request required")
    require(datetime.fromisoformat(source["retrieved_at"]).tzinfo is not None, "source capture date lacks timezone")
    require(re.fullmatch(r"sha256:[0-9a-f]{64}", source["snapshot_digest"]) is not None, "invalid snapshot digest")
    require(source["capture_method"] == "scripts.fetch_citation._fetch_once", "source must use the existing fetcher")
    require(source["text_extraction"] in {"html-main-v1", "full-v1"}, "unknown source text extraction")
    require(isinstance(source["text"], str) and bool(source["text"].strip()), "source is unreadable")


def capture_path(directory: Path, source: dict) -> Path:
    key = (source["retrieval_uri"] + "\n" + source["snapshot_digest"]).encode()
    return directory / (digest(key).removeprefix("sha256:") + ".capture.json")


def digest(data: bytes) -> str:
    return "sha256:" + hashlib.sha256(data).hexdigest()


def require(condition: bool, reason: str) -> None:
    if not condition:
        raise ValueError(reason)


def read_json(path: Path) -> dict:
    value = json.loads(path.read_bytes())
    require(isinstance(value, dict), "expected a JSON object")
    return value


def write_json(path: Path, value: dict) -> None:
    """Validate before calling; exclusive creation preserves prior attempt evidence."""
    data = (json.dumps(value, indent=2, ensure_ascii=False) + "\n").encode()
    with tempfile.NamedTemporaryFile(dir=path.parent, prefix=".source-record-", delete=False) as stream:
        temporary = Path(stream.name)
        try:
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
            os.link(temporary, path)
        finally:
            temporary.unlink()


def review_output(root: Path, path: Path) -> Path:
    path = path.resolve()
    require(path.parent == (root / REVIEW_DIR).resolve(), "output must be directly under docs/content-upgrade/reviews/")
    require(path.suffix == ".json", "output must be a named JSON file")
    return path


def git(root: Path, *args: str) -> bytes:
    return subprocess.run(
        ["git", "-C", str(root), *args], check=True, capture_output=True,
    ).stdout


def repo_path(value: str) -> str:
    path = Path(value)
    require(not path.is_absolute() and ".." not in path.parts and bool(path.parts), "expected a repository-relative path")
    return path.as_posix()


def committed_page(root: Path, page: str, revision: str = "HEAD") -> tuple[bytes, str]:
    page = repo_path(page)
    require(page.startswith("src/content/docs/") and Path(page).suffix in {".md", ".mdx"}, "expected a curriculum page")
    blob = git(root, "rev-parse", f"{revision}:{page}").decode().strip()
    raw = git(root, "cat-file", "blob", blob)
    require((root / page).read_bytes() == raw, "page digest is stale or page has uncommitted changes")
    return raw, blob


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


def identity(block: dict) -> dict:
    require(isinstance(block, dict), "identity must be an object")
    require(isinstance(block.get("identity"), str) and bool(block["identity"].strip()), "identity is missing")
    return {**block, "family": family(block.get("family"))}


def source_text(raw: bytes, content_type: str) -> str:
    text = raw.decode("utf-8", errors="strict")
    if "html" in content_type:
        return fetch_citation._html_to_text(text)
    require(content_type.startswith("text/") or any(t in content_type for t in ("json", "xml")), "source content type is unreadable")
    return text


def capture(url: str) -> dict:
    """Use the existing fetcher's byte reader and extractor; retain raw bytes too."""
    require(urlsplit(url).scheme == "https", "external sources require https")
    require(fetch_citation.allowlist_tier(url) is not None, "domain grant request required; allowlist unchanged")
    meta, raw = fetch_citation._fetch_once(url, timeout=fetch_citation.DEFAULT_TIMEOUT)
    if error := meta.get("error"):
        raise ValueError(error)
    require(meta.get("status") == 200 and not meta.get("truncated"), "source fetch failed or truncated")
    final = meta["final_url"]
    require(urlsplit(final).scheme == "https" and fetch_citation.allowlist_tier(final) is not None, "redirect domain grant request required")
    text = source_text(raw, meta["content_type"])
    require(bool(text.strip()), "source is unreadable")
    return {
        "retrieval_uri": url, "final_url": final,
        "retrieved_at": datetime.now(UTC).isoformat(),
        "snapshot_digest": digest(raw), "content_type": meta["content_type"],
        "body_base64": base64.b64encode(raw).decode(), "text": text,
        "capture_method": "scripts.fetch_citation._fetch_once",
        "status": 200, "truncated": False,
    }


def validate_capture(source: dict) -> str:
    # Earlier capture files omit these fields; their producer checked both before writing.
    require(source.get("status", 200) == 200 and source.get("truncated", False) is False, "source fetch failed or truncated")
    for key in ("retrieval_uri", "final_url"):
        url = source[key]
        require(urlsplit(url).scheme == "https" and fetch_citation.allowlist_tier(url) is not None, "domain grant request required")
    timestamp = datetime.fromisoformat(source["retrieved_at"])
    require(timestamp.tzinfo is not None, "source capture date lacks timezone")
    require(source.get("capture_method") == "scripts.fetch_citation._fetch_once", "source must use the existing fetcher")
    raw = base64.b64decode(source["body_base64"], validate=True)
    require(digest(raw) == source["snapshot_digest"], "source snapshot digest is stale")
    text = source_text(raw, source["content_type"])
    require(bool(text.strip()) and text == source["text"], "captured source text differs from snapshot")
    return text


def seed(root: Path, page: str, proposals: dict, captures_dir: Path | None = None) -> dict:
    raw, blob = committed_page(root, page)
    author = identity(proposals["author"])
    require(bool(author.get("evidence_ref")), "author identity needs a work-record evidence_ref")
    claims, sources = [], {}
    lines = raw.decode().splitlines()
    for proposal in proposals["claims"]:
        cid = proposal["claim_id"]
        require(isinstance(cid, str) and bool(cid.strip()) and cid == cid.strip(), "invalid claim id")
        start, end = proposal["line_start"], proposal["line_end"]
        require(type(start) is int and type(end) is int and 1 <= start <= end <= len(lines), "invalid claim span")
        quote = proposal["claim_text"]
        require(isinstance(quote, str) and bool(quote.strip()) and quote in "\n".join(lines[start - 1:end]), "claim text does not match its page span")
        require(proposal["kind"] in {"internal", "external", "mixed"}, "claim kind must be internal, external or mixed")
        refs = []
        for candidate in proposal["candidate_sources"]:
            require(isinstance(candidate, dict) and set(candidate) in ({"path"}, {"capture"}), "candidate must contain exactly path or capture")
            if "path" in candidate:
                require(proposal["kind"] in {"internal", "mixed"}, "source kind mismatch")
                path = repo_path(candidate["path"])
                source_blob = git(root, "rev-parse", f"HEAD:{path}").decode().strip()
                source_raw = git(root, "cat-file", "blob", source_blob)
                source = {"retrieval_uri": f"git-object://{source_blob}", "snapshot_digest": digest(source_raw), "path": path}
            else:
                require(proposal["kind"] in {"external", "mixed"}, "source kind mismatch")
                require(captures_dir is not None, "external sources require --captures-dir outside the committed seed")
                captured = read_json(Path(candidate["capture"]))
                source = compact_source(captured)
                captures_dir.mkdir(parents=True, exist_ok=True)
                retained = capture_path(captures_dir, source)
                if retained.exists():
                    require(compact_source(read_json(retained)) == source, "conflicting retained capture")
                else:
                    write_json(retained, captured)
            key = source["retrieval_uri"]
            require(key not in sources or sources[key] == source, "conflicting source snapshots")
            sources[key] = source
            refs.append(key)
        require(bool(refs), "claim has no candidate sources")
        if proposal["kind"] == "mixed":
            require(any(ref.startswith("git-object://") for ref in refs) and any(ref.startswith("https://") for ref in refs), "mixed claim requires both internal and external sources")
        claims.append({"claim_id": cid, "claim_text": quote, "line_start": start, "line_end": end, "kind": proposal["kind"], "candidate_source_refs": refs})
    ids = [c["claim_id"] for c in claims]
    require(bool(ids) and len(ids) == len(set(ids)), "empty or duplicate claim ids")
    return {
        "schema_version": 2, "module_path": page,
        "module_key": page.removeprefix("src/content/docs/").rsplit(".", 1)[0],
        "page_sha256": digest(raw).removeprefix("sha256:"),
        "page_commit": git(root, "rev-parse", "HEAD").decode().strip(), "page_blob": blob,
        "author": author, "claims": claims, "sources": sources,
        "notes": "Author proposals only; no source verdicts. Verifier must inspect the entire page for omitted material claims.",
    }


def packet(root: Path, seed_path: Path) -> dict:
    seed_raw = seed_path.read_bytes()
    data = json.loads(seed_raw)
    raw, blob = committed_page(root, data["module_path"])
    require(digest(raw) == "sha256:" + data["page_sha256"] and blob == data["page_blob"], "page digest is stale")
    claims = data["claims"]
    ids = [c["claim_id"] for c in claims]
    require(bool(ids) and len(set(ids)) == len(ids), "empty or duplicate claim ids")
    sources = {}
    for key, source in data["sources"].items():
        require(key == source["retrieval_uri"], "source reference mismatch")
        if key.startswith("git-object://"):
            sha = key.removeprefix("git-object://")
            require(re.fullmatch(r"[0-9a-f]{40,64}", sha) is not None, "invalid blob id")
            body = git(root, "cat-file", "blob", sha)
            require(digest(body) == source["snapshot_digest"], "source snapshot digest is stale")
            sources[key] = {**source, "text": body.decode()}
        else:
            validate_compact_source(source)
            sources[key] = source
    for claim in claims:
        start, end = claim["line_start"], claim["line_end"]
        lines = raw.decode().splitlines()
        require(type(start) is int and type(end) is int and 1 <= start <= end <= len(lines), "invalid claim span")
        require(bool(claim["claim_text"].strip()) and claim["claim_text"] in "\n".join(lines[start - 1:end]), "claim text does not match page span")
        require(claim["kind"] in {"internal", "external", "mixed"}, "invalid claim kind")
        refs = claim["candidate_source_refs"]
        require(bool(refs) and all(ref in sources for ref in refs), "missing candidate source")
        prefixes = {"internal": ("git-object://",), "external": ("https://",), "mixed": ("git-object://", "https://")}
        require(all(ref.startswith(prefixes[claim["kind"]]) for ref in refs), "source kind mismatch")
        if claim["kind"] == "mixed":
            require(any(ref.startswith("git-object://") for ref in refs) and any(ref.startswith("https://") for ref in refs), "mixed claim requires both internal and external sources")
    return {
        "schema": "kubedojo.source_packet.v1", "page": data["module_path"],
        "page_digest": digest(raw), "seed_digest": digest(seed_raw),
        "author": identity(data["author"]), "page_text": raw.decode(),
        "claims": claims, "sources": sources,
        "instructions": "Inspect full page for omitted material claims. Record every claim verdict with exact source, quote, locator and rationale. Set coverage_complete false for omissions. Never infer support from digest or matching text. Write kubedojo.source_verdicts.v1 JSON as documented in source-receipt-procedure.md.",
    }


class BatchRefusal(ValueError):
    def __init__(self, code: str, detail: str, *, retryable: bool = True):
        super().__init__(detail)
        self.code = code
        self.retryable = retryable


def batch_packet(packet_path: Path, parent_task: str, batch: int) -> dict:
    raw = packet_path.read_bytes()
    return _batch_packet(json.loads(raw), digest(raw), parent_task, batch)


def _batch_packet(current: dict, packet_digest: str, parent_task: str, batch: int) -> dict:
    require(current.get("schema") == "kubedojo.source_packet.v1", "invalid packet schema")
    require(bool(parent_task.strip()), "parent dispatch task is required")
    claims = current["claims"]
    count = (len(claims) + MAX_BATCH_CLAIMS - 1) // MAX_BATCH_CLAIMS
    require(1 <= batch <= count, f"batch index must be between 1 and {count}")
    start = (batch - 1) * MAX_BATCH_CLAIMS
    selected = claims[start:start + MAX_BATCH_CLAIMS]
    refs = {ref for claim in selected for ref in claim["candidate_source_refs"]}
    return {
        **current,
        "schema": "kubedojo.source_batch_packet.v1",
        "packet_digest": packet_digest,
        "parent_task": parent_task,
        "batch": batch,
        "batch_count": count,
        "claims": selected,
        "census": [
            {key: claim[key] for key in ("claim_id", "line_start", "line_end", "claim_text")}
            for claim in claims[start + len(selected):]
        ] if batch == 1 else [],
        "sources": {key: source for key, source in current["sources"].items() if key in refs},
        "instructions": (
            "Return one JSON object with the documented batch verdict schema. Judge only "
            "the selected claims; assess each in full page context. In batch 1, use the "
            "whole-page census to also report material omissions. Keep quotes, locators "
            f"and rationales concise but sufficient. Reply in at most {MAX_BATCH_REPLY_BYTES} "
            "UTF-8 bytes. Never infer support from matching text."
        ),
    }


def merge_batches(packet_path: Path, parent_task: str, attempts: list[dict]) -> dict:
    """Validate successful replies and assemble one page-wide verdict."""
    raw = packet_path.read_bytes()
    current = json.loads(raw)
    packet_digest = digest(raw)
    first = _batch_packet(current, packet_digest, parent_task, 1)
    replies = {}
    task_ids = set()
    for attempt in attempts:
        batch = attempt.get("batch")
        if type(batch) is not int or not 1 <= batch <= first["batch_count"] or batch in replies:
            raise BatchRefusal("invalid_batch", f"unexpected or duplicate batch {batch}")
        record = attempt.get("dispatch")
        if not isinstance(record, dict):
            raise BatchRefusal("invalid_dispatch_binding", f"batch {batch} requires the dispatcher wait record")
        status = record.get("status")
        if status == "failed":
            raise BatchRefusal("provider_exit", f"batch {batch}: {record.get('error') or status}")
        if status in ("timeout", "rate_limited", "cancelled", "crashed", "no_deliverable"):
            raise BatchRefusal("dispatch_" + status, f"batch {batch}: {status}")
        if status != "done":
            raise BatchRefusal("invalid_dispatch_status", f"batch {batch}: {status}")
        result = record.get("result")
        if record.get("result_unavailable") or not isinstance(result, str):
            raise BatchRefusal("reply_unreadable", f"batch {batch}: {record.get('result_unavailable') or 'no result'}")
        if len(result.encode()) > MAX_BATCH_REPLY_BYTES:
            raise BatchRefusal("reply_too_long", f"batch {batch} exceeds {MAX_BATCH_REPLY_BYTES} UTF-8 bytes")
        try:
            reply = json.loads(result)
        except (ValueError, RecursionError) as exc:
            raise BatchRefusal("reply_unreadable", f"batch {batch} requires valid JSON: {exc}") from exc
        if not isinstance(reply, dict):
            raise BatchRefusal("reply_unreadable", f"batch {batch} requires a JSON object")
        task = record.get("task_id")
        nonce = record.get("run_nonce")
        if (record.get("parent_task_id") != parent_task or not isinstance(task, str)
                or not task.strip() or task in task_ids or not isinstance(nonce, str) or not nonce.strip()):
            raise BatchRefusal("invalid_dispatch_binding", f"batch {batch} requires its parent, unique task and nonce")
        expected = _batch_packet(current, packet_digest, parent_task, batch)
        fields = ("page_digest", "seed_digest", "packet_digest", "parent_task", "batch")
        if (reply.get("schema") != BATCH_SCHEMA or type(reply.get("batch")) is not int
                or any(reply.get(key) != expected[key] for key in fields)):
            raise BatchRefusal("invalid_reply_binding", f"batch {batch} schema or binding mismatch")
        claims = reply.get("claims")
        if not isinstance(claims, list) or not all(isinstance(row, dict) for row in claims):
            raise BatchRefusal("invalid_reply_schema", f"batch {batch} claims must be an array of objects")
        ids = [row.get("claim_id") for row in claims]
        if not all(isinstance(value, str) for value in ids):
            raise BatchRefusal("invalid_reply_schema", f"batch {batch} claim IDs must be strings")
        if sorted(ids) != sorted(row["claim_id"] for row in expected["claims"]):
            raise BatchRefusal("claim_coverage", f"batch {batch} is missing, duplicating or adding claim IDs")
        for row in claims:
            if (row.get("verdict") not in ("SUPPORTED", "UNSUPPORTED", "CONTRADICTED", "UNREADABLE")
                    or not isinstance(row.get("rationale"), str) or not row["rationale"].strip()):
                raise BatchRefusal("invalid_reply_schema", f"batch {batch} has a malformed judgment")
        omissions = reply.get("omissions")
        if (not isinstance(omissions, list) or any(not isinstance(item, str) or not item.strip() for item in omissions)
                or (batch != 1 and omissions)):
            raise BatchRefusal("invalid_reply_schema", f"batch {batch} has an invalid omissions list")
        try:
            verifier = identity({"identity": record["model"], "family": attempt["family"]})
        except (ValueError, KeyError, TypeError, AttributeError) as exc:
            raise BatchRefusal("invalid_dispatch_binding", f"batch {batch}: {exc}") from exc
        if verifier["family"] == first["author"]["family"]:
            raise BatchRefusal("invalid_dispatch_binding", f"batch {batch} verifier matches the author's family")
        task_ids.add(task)
        replies[batch] = (verifier, claims, omissions, {"task": task, "run_nonce": nonce})
    missing = sorted(set(range(1, first["batch_count"] + 1)) - replies.keys())
    if missing:
        raise BatchRefusal("missing_batches", f"missing batches: {missing}")
    ordered = [replies[index] for index in range(1, first["batch_count"] + 1)]
    verifier = ordered[0][0]
    if any(entry[0] != verifier for entry in ordered):
        raise BatchRefusal("invalid_dispatch_binding", "batch verifier identities differ")
    return {
        "schema": VERIFIER_SCHEMA,
        **{key: first[key] for key in ("page_digest", "seed_digest", "packet_digest")},
        "verifier": verifier,
        "coverage_complete": not ordered[0][2],
        "omissions": ordered[0][2],
        "run": {"identity": parent_task, "status": "complete", "batches": [entry[3] for entry in ordered]},
        "claims": [row for entry in ordered for row in entry[1]],
    }


def validate_judgments(current: dict, judgments: list) -> None:
    wanted = {c["claim_id"]: c for c in current["claims"]}
    ids = [c["claim_id"] for c in judgments]
    if len(ids) != len(set(ids)) or set(ids) != set(wanted):
        raise BatchRefusal("claim_coverage", "missing, extra or duplicate claim id")
    for judgment in judgments:
        if judgment.get("verdict") != "SUPPORTED":
            raise BatchRefusal(
                "claim_verdict", f"claim {judgment['claim_id']} is not SUPPORTED ({judgment.get('verdict')})",
                retryable=judgment.get("verdict") == "UNREADABLE",
            )
        try:
            require(isinstance(judgment.get("rationale"), str) and bool(judgment["rationale"].strip()), "verifier rationale missing")
            additional = judgment.get("additional_sources", [])
            require(isinstance(additional, list), "additional_sources must be an array")
            for supplied in [judgment["source"], *additional]:
                uri = supplied["retrieval_uri"]
                require(uri in wanted[judgment["claim_id"]]["candidate_source_refs"], "verifier selected an uncaptured source")
                captured = current["sources"][uri]
                require(supplied["snapshot_digest"] == captured["snapshot_digest"], "verifier source digest mismatch")
                require(isinstance(supplied.get("quote"), str) and bool(supplied["quote"].strip()) and supplied["quote"] in captured["text"], "verifier quote absent from source snapshot")
                require(isinstance(supplied.get("locator"), str) and bool(supplied["locator"].strip()), "verifier locator missing")
        except (ValueError, KeyError, TypeError, AttributeError) as exc:
            raise BatchRefusal("invalid_claim_evidence", f"claim {judgment['claim_id']}: {exc}") from exc


def receipt(root: Path, seed_path: Path, packet_path: Path, verdicts: dict, captures_dir: Path | None = None) -> dict:
    current = packet(root, seed_path)
    packet_raw = packet_path.read_bytes()
    require(json.loads(packet_raw) == current, "verifier packet is stale")
    require(verdicts.get("schema") == VERIFIER_SCHEMA, "invalid verifier-output schema")
    for field in ("page_digest", "seed_digest"):
        require(verdicts.get(field) == current[field], f"{field} is stale")
    require(verdicts.get("packet_digest") == digest(packet_raw), "packet digest is stale")
    verifier = identity(verdicts["verifier"])
    require(verifier["family"] != current["author"]["family"], "verifier family equals author family")
    if verdicts.get("coverage_complete") is not True:
        raise BatchRefusal("material_omissions", "verifier found omitted or unreviewed material claims", retryable=False)
    run = verdicts["run"]
    require(isinstance(run, dict) and run.get("status") == "complete" and isinstance(run.get("identity"), str) and bool(run["identity"].strip()), "verifier run incomplete")
    wanted = {c["claim_id"]: c for c in current["claims"]}
    judgments = verdicts["claims"]
    ids = [c["claim_id"] for c in judgments]
    validate_judgments(current, judgments)
    for uri, source in current["sources"].items():
        if not uri.startswith("git-object://"):
            require(captures_dir is not None, "raw-byte verification requires retained capture --captures-dir")
            require(compact_source(read_json(capture_path(captures_dir, source))) == source, "retained capture differs from seed")
    result = {
        "schema": SCHEMA, "schema_version": 1, "disposition": "applicable",
        "page_digest": current["page_digest"], "seed_digest": current["seed_digest"],
        "coverage": {"material_claim_ids": list(wanted), "reviewed_claim_ids": ids, "uncovered_claim_ids": []},
        "claims": judgments, "author": current["author"], "verifier": verifier, "run": run,
    }
    evaluation = evaluate_source_acceptance(result, page_digest=current["page_digest"], seed_digest=current["seed_digest"], seed_claim_ids=list(wanted))
    require(evaluation["accepted"], ", ".join(evaluation["reasons"]))
    return result


def check(root: Path, seed_path: Path, candidate: dict) -> dict:
    """Overlay candidate in a temporary copy of live ledger bytes; never edit it."""
    data = read_json(seed_path)
    current = packet(root, seed_path)
    validate_judgments(current, candidate["claims"])
    require(identity(candidate["author"]) == current["author"], "receipt author differs from seed")
    require(identity(candidate["verifier"])["family"] != current["author"]["family"], "verifier family equals author family")
    page = data["module_path"]
    raw, _ = committed_page(root, page)
    relative = page.removeprefix("src/content/docs/")
    ledger_raw = (root / "docs/content-upgrade/page-reviews.json").read_bytes()
    ledger = json.loads(ledger_raw)
    entries = ledger["pages"]
    rows = [entries[relative]] if isinstance(entries, dict) and relative in entries else [row for row in entries if isinstance(row, dict) and row.get("path") == relative]
    require(len(rows) == 1, "live ledger needs exactly one page row")
    rows[0]["source_acceptance"] = candidate
    with tempfile.TemporaryDirectory(prefix="kubedojo-source-check-") as tmp:
        overlay = Path(tmp)
        (overlay / REVIEW_DIR.parent).mkdir(parents=True)
        (overlay / "docs/citation-seeds").mkdir()
        (overlay / "docs/content-upgrade/page-reviews.json").write_text(json.dumps(ledger))
        name = Path(relative).with_suffix("").as_posix().replace("/", "-") + ".json"
        (overlay / "docs/citation-seeds" / name).write_bytes(seed_path.read_bytes())
        result = bind_page(overlay, relative, raw)
    result["live_ledger_digest"] = digest(ledger_raw)
    result["raw_byte_verification"] = "not performed; requires retained capture files and receipt rebuild with --captures-dir"
    return result


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo-root", type=Path, default=ROOT)
    commands = parser.add_subparsers(dest="command", required=True)
    cap = commands.add_parser("capture", help="Capture an allowlisted https source with the existing fetcher")
    cap.add_argument("url")
    cap.add_argument("--output", required=True, type=Path)
    make_seed = commands.add_parser("seed", help="Bind author claim proposals and candidate snapshots to committed page bytes")
    make_seed.add_argument("--page", required=True)
    make_seed.add_argument("--claims", type=Path, required=True)
    make_seed.add_argument("--output", type=Path, required=True)
    make_seed.add_argument("--captures-dir", type=Path, help="Uncommitted verifier evidence directory for retained raw captures")
    for name in ("batch", "merge-batches"):
        sub = commands.add_parser(name)
        sub.add_argument("--packet", required=True, type=Path)
        sub.add_argument("--parent-task", required=True)
        sub.add_argument("--output", required=True, type=Path)
        if name == "batch":
            sub.add_argument("--batch", required=True, type=int)
        else:
            sub.add_argument("--attempt", required=True, action="append", type=Path)
    for name, help_text in (("packet", "Emit full page, claim spans and captured source text for independent review"), ("receipt", "Ingest independent verifier JSON; refuse any incomplete, negative or stale result"), ("check", "Run bind_page on a candidate over live ledger bytes without changing the ledger")):
        sub = commands.add_parser(name, help=help_text)
        sub.add_argument("--seed", type=Path, required=True)
        if name == "receipt":
            sub.add_argument("--captures-dir", type=Path, help="Retained raw capture evidence, required for external sources")
            sub.add_argument("--packet", type=Path, required=True)
            input_group = sub.add_mutually_exclusive_group(required=True)
            input_group.add_argument("--verdicts", type=Path, help="Previously recorded page-wide verdict")
            input_group.add_argument("--attempt", action="append", type=Path, help="One retained dispatch result per batch")
            sub.add_argument("--parent-task", help="Required when ingesting batch attempts")
        if name == "check":
            sub.add_argument("--receipt", type=Path, required=True)
        else:
            sub.add_argument("--output", type=Path, required=True)
    args = parser.parse_args(argv)
    try:
        root = args.repo_root.resolve()
        if args.command == "check":
            result = check(root, args.seed, read_json(args.receipt))
            print(json.dumps(result))
            return 0 if result["accepted"] else 1
        if args.command == "capture":
            result = capture(args.url)
        elif args.command == "seed":
            result = seed(root, args.page, read_json(args.claims), args.captures_dir)
        elif args.command == "packet":
            result = packet(root, args.seed)
        elif args.command == "batch":
            result = batch_packet(args.packet, args.parent_task, args.batch)
        elif args.command == "merge-batches":
            result = merge_batches(args.packet, args.parent_task, [read_json(path) for path in args.attempt])
        else:
            review_output(root, args.output)
            if args.attempt:
                require(bool(args.parent_task), "--parent-task is required with --attempt")
                verdicts = merge_batches(args.packet, args.parent_task, [read_json(path) for path in args.attempt])
            else:
                require(args.parent_task is None, "--parent-task requires --attempt")
                verdicts = read_json(args.verdicts)
            result = receipt(root, args.seed, args.packet, verdicts, args.captures_dir)
        write_json(args.output, result)
        print(json.dumps({"command": args.command, "claims": len(result.get("claims", [])), "sources": len(result.get("sources", {})), "output": args.output.as_posix()}))
        return 0
    except BatchRefusal as exc:
        parser.exit(1, json.dumps({"status": exc.code, "retryable": exc.retryable, "detail": str(exc)}) + "\n")
    except (OSError, ValueError, KeyError, TypeError, AttributeError, binascii.Error, subprocess.SubprocessError) as exc:
        parser.exit(1, f"refused: {exc}\n")


if __name__ == "__main__":
    raise SystemExit(main())
