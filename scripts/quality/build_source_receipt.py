"""Build source receipts from recorded independent judgments, never infer verdicts.

Run with `.venv/bin/python -m scripts.quality.build_source_receipt --help`.
"""

from __future__ import annotations

import argparse
import base64
import binascii
import hashlib
import io
import json
import os
import re
import shlex
import shutil
import subprocess
import tempfile
from datetime import UTC, datetime
from difflib import SequenceMatcher
from functools import cache
from html import unescape
from pathlib import Path
from urllib.parse import quote, unquote, urljoin, urlsplit
from zipfile import BadZipFile, ZipFile

from scripts import fetch_citation
from scripts.check_site_health import (
    DOCS_EXTENSIONS,
    HTML_HREF_RE,
    INLINE_CODE_RE,
    MARKDOWN_ESCAPE_RE,
    docs_entry_id,
    fenced_lines,
)
from scripts.quality.source_acceptance import (
    FACTUAL_CLASS,
    GUIDANCE_CLASS,
    GUIDANCE_POLICY,
    LAB_EVENTS,
    LAB_MAIN,
    LAB_PREFIX,
    LAB_PROOF,
    LAB_REPOSITORY,
    LAB_SCOPES,
    LAB_SHA,
    LAB_WORKFLOW,
    MIXED_ROUND,
    SCHEMA,
    GuidanceRefusal,
    LabRunRefusal,
    RoundRefusal,
    advice_label_matches,
    author_class,
    bind_page,
    bind_source_acceptance,
    canonical_digest,
    check_mixed_round,
    family,
    guidance_bindings,
    is_lab_reference,
    is_mixed_round,
    lab_bindings,
    lab_judgment,
    lab_sources,
    marker,
    model_family,
    require_lab,
    require_round,
    unredacted_stretches,
    validate_guidance_judgment,
    validate_lab_index,
    validate_positive_evidence,
    verifier_class,
)

ROOT = Path(__file__).resolve().parents[2]
REVIEW_DIR = Path("docs/content-upgrade/reviews")
VERIFIER_SCHEMA = "kubedojo.source_verdicts.v1"
BATCH_SCHEMA = "kubedojo.source_verdict_batch.v1"
MAX_BATCH_CLAIMS = 12
MAX_BATCH_REPLY_BYTES = 24 * 1024
REDACTION_QUOTE_RULE = " Quote verbatim from one unredacted stretch without including or crossing any [redacted:<detector>] marker."
ADJUDICATION_PACKET_SCHEMA = "kubedojo.source_adjudication_packet.v1"
GUIDANCE_CENSUS = (
    " In batch 1, report omitted material claims, including unlabelled advice and factual assertions "
    "hidden in advice that no seed claim covers, in omissions."
)
GUIDANCE_INSTRUCTIONS = (
    " Verify claim class independently. Use verifier_class factual for a factual claim and give ordinary "
    "factual evidence, even when the author proposed guidance. Use verifier_class author_guidance only "
    "when the page labels the sentence as the lesson's advice. Record the exact label and line in advice_label. "
    "Judge each material factual assertion in or behind the advice, including implied premises the author "
    "omitted. Preserve the author's premise IDs and text. Give each added premise a new ID and statement. "
    "Give each premise its own verdict and rationale, and cite captured source, literal quote and locator "
    "for each SUPPORTED premise. An unresolved premise blocks acceptance. If none exist, return an explicit "
    "empty premises list."
)
LAB_INSTRUCTIONS = (
    " For a lab_run claim use the record only for that execution and statement. Confirm lab_observation "
    "as stdout, stderr or state. Copy the candidate's locator and snapshot_digest. Quote only the "
    "selected stream, or quote the whole recorded verification command for state or cleanup and "
    "explain how it checks the stated result. General command semantics need upstream evidence."
)
EXTERNAL_FIELDS = ("retrieval_uri", "final_url", "retrieved_at", "content_type", "snapshot_digest", "capture_method")
# Verdict polarity for flip detection; UNREADABLE is not a judgment and never flips.
POLARITY = {"SUPPORTED": True, "UNSUPPORTED": False, "CONTRADICTED": False}
# Seed secret scan: the Fleet scan's pinned TruffleHog version, detector set and result classes,
# with verification always off so no candidate value leaves the machine. The binary comes from
# the KUBEDOJO_TRUFFLEHOG setting (default: `trufflehog` on PATH); any other version is refused.
SCANNER_VERSION = "3.99.0"
SCANNER = f"trufflehog {SCANNER_VERSION}"
SCANNER_SETTING = "KUBEDOJO_TRUFFLEHOG"
SCANNER_ARGS = ("--no-verification", "--no-update", "--json", "--no-ignore-tag",
                "--results=verified,unknown,unverified", "--exclude-detectors=Lob", "--fail-on-scan-errors")
SCANNER_TIMEOUT = 900
EXTRACTIONS = ("html-main-v1", "full-v1")
REDACTED = "+redact-v1"
REDACTION_NOTE = (" A [redacted:<detector>] marker replaces an example credential the secret scanner reported;"
                  " it is not upstream text, so quote only text between markers.")
# Candidate coverage (procedure section 1): check source identities for cited links and source text
# for code literals before any verifier batch.
# Code is a claim's inline code spans and its fenced code lines without shell comments. Pattern
# literals are (pattern, literal template, declared-field template or None); change these tables, not the check.
LITERAL_PATTERNS = {
    # An option without its value: --to-revision=2 states --to-revision.
    "flag": (r"(?<![\w-])--[a-z][a-z0-9-]*", r"\g<0>", None),
    # The first two fields of a leading-dot path or a metadata/spec/status path:
    # .spec.template.spec.containers[0].image states spec.template.
    "field_path": ((r"(?<![\w$/.\]-])(?:\.|(?=(?:metadata|spec|status)\.))(?P<root>[a-z][A-Za-z0-9]*)"
                    r"\.(?P<field>[a-z][A-Za-z0-9]*)(?![\w(/-])"), r"\g<root>.\g<field>", r"\g<field>"),
}
# A JSON key whose value is an object or array nested in another key's object (or in an array of
# objects under that key), as in a patch, states the pair, whatever the key order:
# {"spec":{"strategy":{"type":"Recreate"},"template":{...}}} states spec.strategy and spec.template.
JSON_KEY = r'\\?"([A-Za-z][\w-]*)\\?"\s*:\s*([{\[])?|([{\[])|([}\]])'
# A program run at shell command position states the program and its subcommand, plus the next word
# when a TYPE/NAME argument follows it: kubectl rollout undo deployment/web states kubectl rollout undo.
COVERAGE_PROGRAMS = ("kubectl", "kind", "bash")
# Words after which a command still starts, and runners whose options (with one operand each) and
# assignments precede the command they run. A here-document's body is data, never commands.
SHELL_KEYWORDS = ("!", "{", "if", "then", "do", "else", "elif", "while", "until")
COMMAND_RUNNERS = ("sudo", "time", "watch", "xargs", "env", "timeout", "nohup", "exec", "command")
HEREDOC_START = r"(?<![<\d])<<-?[ \t]*(['\"]?)([A-Za-z_][\w.-]*)\1"
# Schema sources declare a field rather than spell its dotted path, so a source also covers a path
# literal when it declares the path's last field: a Go struct JSON tag or an API-reference entry `name (type)`.
FIELD_DECLARATIONS = (r'json:"{field}[,"]', r"\b{field} \([^\s()]+\)")
# A shell alias or function the page defines to run a program; its uses count as that program.
WRAPPER_PATTERN = (r"(?m)^[ \t]*(?:alias[ \t]+(?P<alias>[\w-]+)=['\"]?|(?P<function>[\w-]+)[ \t]*\(\)[ \t]*\{\s*(?:command[ \t]+)?)"
                   rf"(?P<program>{'|'.join(COVERAGE_PROGRAMS)})\b")
# Consume explicit links and images before looking for bare targets, so a link label is not a
# second citation. Angle-delimited and parenthesized destinations can contain literal punctuation.
LINK_DESTINATION = r"(?:\\[^\s]|[^\\()<>\s]|\([^()\s]*\))+"
LINK_TARGET = re.compile(
    rf"(?<!\\)(?P<image>!)?\[(?:[^\[\]\\]|\\.|\[[^\[\]]*\])*\]"
    rf"\(\s*(?:<(?P<angle>[^<>\n]+)>|(?P<destination>{LINK_DESTINATION}))"
    r"(?:\s+(?:\"[^\"]*\"|'[^']*'|\([^()]*\)))?\s*\)"
    r"|<(?P<autolink>https?://[^<>\s]+)>"
    r"|(?P<tag></?[a-z][\w-]*(?=[\s/>])[^>]*>)"
    rf"|(?<![\w/])(?P<bare>(?:https?://|//|(?:\.{{1,2}})?/){LINK_DESTINATION})",
    re.IGNORECASE,
)
DOCS_PREFIX = "src/content/docs/"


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
    """Validated, unredacted seed form of a capture; redact_sources applies the secret-scan redactions."""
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
    redacted = isinstance(source.get("text_extraction"), str) and source["text_extraction"].endswith(REDACTED)
    fields = {*EXTERNAL_FIELDS, "text", "text_extraction", *(("redactions",) if redacted else ())}
    require(set(source) == fields, "invalid compact source fields; regenerate seed and packet")
    for key in ("retrieval_uri", "final_url"):
        require(urlsplit(source[key]).scheme == "https" and fetch_citation.allowlist_tier(source[key]) is not None, "domain grant request required")
    require(datetime.fromisoformat(source["retrieved_at"]).tzinfo is not None, "source capture date lacks timezone")
    require(re.fullmatch(r"sha256:[0-9a-f]{64}", source["snapshot_digest"]) is not None, "invalid snapshot digest")
    require(source["capture_method"] == "scripts.fetch_citation._fetch_once", "source must use the existing fetcher")
    require(isinstance(source["text_extraction"], str) and source["text_extraction"].removesuffix(REDACTED) in EXTRACTIONS,
            "unknown source text extraction")
    require(isinstance(source["text"], str) and bool(source["text"].strip()), "source is unreadable")
    if redacted:
        record = source["redactions"]
        require(isinstance(record, dict) and set(record) == {"scanner", "spans"} and isinstance(record["scanner"], str)
                and re.fullmatch(r"trufflehog \d+\.\d+\.\d+", record["scanner"]) is not None
                and isinstance(record["spans"], list) and bool(record["spans"]), "invalid redaction record")
        end = 0
        for span in record["spans"]:
            require(isinstance(span, dict) and set(span) == {"detector", "offset", "length"}
                    and isinstance(span["detector"], str) and re.fullmatch(r"[A-Za-z0-9]+(\+[A-Za-z0-9]+)*", span["detector"]) is not None
                    and type(span["offset"]) is int and type(span["length"]) is int
                    and span["offset"] >= end and span["length"] > 0, "invalid redaction span")
            end = span["offset"] + span["length"]
        unredacted_stretches(source)


def scanner() -> str:
    """Resolve the pinned seed scanner; a missing or different binary refuses."""
    command = os.environ.get(SCANNER_SETTING) or "trufflehog"
    path = shutil.which(command)
    require(path is not None, f"secret scanner not found; set {SCANNER_SETTING} to {SCANNER} (the Fleet scan pin)")
    try:
        version = subprocess.run([path, "--version"], check=False, capture_output=True, text=True, timeout=60)
    except (OSError, subprocess.SubprocessError) as exc:
        raise ValueError(f"secret scanner failed to start: {type(exc).__name__}") from None
    reported = (version.stdout + version.stderr).strip()
    require(version.returncode == 0 and reported == SCANNER, f"secret scanner must be {SCANNER} (the Fleet scan pin); {SCANNER_SETTING} gives {reported[:80]!r}")
    return path


def scan(files: dict[str, bytes]) -> list[tuple[str, dict]]:
    """Scan named byte blobs in one pinned-scanner run; return (file name, finding). Fails closed."""
    path = scanner()
    with tempfile.TemporaryDirectory(prefix="kubedojo-seed-scan-") as tmp:
        for name, data in files.items():
            (Path(tmp) / name).write_bytes(data)
        try:
            run = subprocess.run([path, "filesystem", tmp, *SCANNER_ARGS], check=False, capture_output=True, timeout=SCANNER_TIMEOUT)
        except (OSError, subprocess.SubprocessError) as exc:
            raise ValueError(f"secret scanner failed: {type(exc).__name__}") from None
        # Scanner output can quote the scanned text, so a failure never echoes it.
        require(run.returncode == 0, f"secret scanner exited {run.returncode}; its output is withheld because it can quote scanned text")
        findings = []
        for line in run.stdout.decode("utf-8", "replace").splitlines():
            if not line.strip():
                continue
            try:
                finding = json.loads(line)
                name = Path(finding["SourceMetadata"]["Data"]["Filesystem"]["file"]).name
                detector = finding["DetectorName"]
            except (ValueError, KeyError, TypeError):
                raise ValueError("secret scanner wrote an unreadable finding") from None
            require(name in files and isinstance(detector, str) and re.fullmatch(r"[A-Za-z0-9]+", detector) is not None,
                    "secret scanner reported an unknown file or detector")
            findings.append((name, finding))
    return findings


def reported_values(finding: dict) -> set[str]:
    return {value for value in (finding.get("Raw"), finding.get("RawV2")) if isinstance(value, str) and value}


def redact_sources(sources: dict[str, dict]) -> dict[str, dict]:
    """Replace each scanner-reported value in external source text with a marker and record its span.

    One scanner run covers every external text. Every literal occurrence of a reported value is a
    span, in Unicode code points of the extracted text; overlapping spans merge. A finding whose value
    is not literal in the text marks nothing here, so the seed's final scan refuses it if it remains.
    Receipt and check call this again on the retained raw capture to re-derive the record.
    """
    external = [key for key, source in sources.items() if "text_extraction" in source]
    names = {f"{index}.txt": key for index, key in enumerate(external)}
    found: dict[str, list[tuple[int, int, str]]] = {key: [] for key in external}
    if external:
        for name, finding in scan({name: sources[key]["text"].encode() for name, key in names.items()}):
            text = sources[names[name]]["text"]
            for value in reported_values(finding):
                start = text.find(value)
                while start != -1:
                    found[names[name]].append((start, start + len(value), finding["DetectorName"]))
                    start = text.find(value, start + len(value))
    result = dict(sources)
    for key, spans in found.items():
        merged: list[list] = []
        for start, end, detector in sorted(spans):
            if merged and start < merged[-1][1]:
                merged[-1][1:] = [max(end, merged[-1][1]), merged[-1][2] | {detector}]
            else:
                merged.append([start, end, {detector}])
        if not merged:
            continue
        text, parts, cursor = sources[key]["text"], [], 0
        for start, end, detectors in merged:
            parts += [text[cursor:start], marker("+".join(sorted(detectors)))]
            cursor = end
        result[key] = {
            **sources[key], "text": "".join(parts) + text[cursor:],
            "text_extraction": sources[key]["text_extraction"] + REDACTED,
            "redactions": {"scanner": SCANNER, "spans": [
                {"detector": "+".join(sorted(detectors)), "offset": start, "length": end - start}
                for start, end, detectors in merged
            ]},
        }
    return result


def _fields(value, path: str = ""):
    """Yield (field path, JSON-encoded text) for every key and string; paths never contain values."""
    def encoded(text: str) -> str:
        return json.dumps(text, ensure_ascii=False)[1:-1]
    if isinstance(value, dict):
        for index, (key, item) in enumerate(value.items()):
            name = f"{path}.{key}" if re.fullmatch(r"[a-z][a-z0-9_]{0,39}", key) and path != ".sources" else f"{path}[{index}]"
            yield name.lstrip("."), encoded(key)
            yield from _fields(item, name)
    elif isinstance(value, list):
        for index, item in enumerate(value):
            yield from _fields(item, f"{path}[{index}]")
    elif isinstance(value, str):
        yield path.lstrip("."), encoded(value)


def scan_seed(data: bytes, value: dict) -> None:
    """Refuse seed bytes in which the pinned scanner still reports anything, naming field and detector only."""
    files = {"seed.json": data, **{
        f"{index}.txt": source["text"].encode()
        for index, source in enumerate(value["sources"].values()) if "text_extraction" in source
    }}
    reasons = set()
    for name, finding in scan(files):
        detector = finding["DetectorName"]
        if name != "seed.json":
            reasons.add(f"{detector} in sources[{int(name.removesuffix('.txt'))}].text, scanned on its own")
            continue
        fields = {path for path, text in _fields(value) for found in reported_values(finding) if found in text}
        line = finding["SourceMetadata"]["Data"]["Filesystem"].get("line")
        reasons.update(f"{detector} in {field}" for field in fields or [f"seed line {line}"])
    require(not reasons, f"seed not written: {SCANNER} still reports " + "; ".join(sorted(reasons))
            + ". Only captured source text is redacted; choose another source or URL, or reword the claim or note")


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


def write_json(path: Path, value: dict, *, scan_secrets: bool = False) -> None:
    """Validate before calling; exclusive creation preserves prior attempt evidence.

    With scan_secrets (seeds), the exact bytes written are scanned first and any finding refuses.
    """
    data = (json.dumps(value, indent=2, ensure_ascii=False) + "\n").encode()
    if scan_secrets:
        scan_seed(data, value)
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


def main_first_parents(root: Path, revision: str) -> set[str]:
    """Commits that were tips of trusted main; a run's short ref name alone proves nothing."""
    return set(git(root, "rev-list", "--first-parent", revision).decode().splitlines())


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


def refuse_proof_spec(raw: bytes, *paths: str) -> None:
    require_lab(not any(re.search(r"(?:^|/)scripts/labs/(?:proofs|fixtures)/[^/]+\.json$", path) for path in paths),
                "proof_spec_candidate", "a lab-proof specification cannot be a claim candidate")
    try:
        value = json.loads(raw)
    except (ValueError, RecursionError):
        return
    require_lab(not isinstance(value, dict) or value.get("schema") != "kubedojo-lab-proof/1",
                "proof_spec_candidate", "a lab-proof specification cannot be a claim candidate")


def _download_lab_archive(artifact: int) -> bytes:
    try:
        return subprocess.run(
            ["gh", "api", f"repos/{LAB_REPOSITORY}/actions/artifacts/{artifact}/zip"],
            check=True, capture_output=True, timeout=60,
        ).stdout
    except (OSError, subprocess.SubprocessError) as exc:
        raise LabRunRefusal("artifact_missing", "cannot download the hosted record with authenticated gh") from exc


def _lab_archive_entry(archive: ZipFile, path: str) -> bytes:
    try:
        item = archive.getinfo(path)
        require_lab(item.file_size <= 2 * 1024 * 1024, "bindings_invalid", "hosted record member exceeds 2 MiB")
        return archive.read(item)
    except KeyError as exc:
        raise LabRunRefusal("statement_mismatch", "hosted record member is missing") from exc


def _read_lab_json(raw: bytes) -> dict:
    try:
        value = json.loads(raw)
    except (ValueError, RecursionError) as exc:
        raise LabRunRefusal("bindings_invalid", "hosted record member is not valid JSON") from exc
    require_lab(isinstance(value, dict), "bindings_invalid", "hosted record member is not a JSON object")
    return value


def lab_api(path: str) -> dict:
    """Make an authenticated GitHub lookup on the receipt builder's machine."""
    try:
        result = subprocess.run(
            ["gh", "api", f"repos/{LAB_REPOSITORY}/{path}"], check=True, capture_output=True, timeout=30,
        )
    except subprocess.CalledProcessError as exc:
        if path.startswith("actions/artifacts/") and re.search(rb"HTTP (404|410)\b", exc.stderr or b""):
            raise LabRunRefusal("artifact_missing", "GitHub does not retain the requested lab artifact") from exc
        raise LabRunRefusal("unverified", "authenticated GitHub evidence lookup failed") from exc
    except (OSError, subprocess.SubprocessError) as exc:
        raise LabRunRefusal("unverified", "authenticated GitHub evidence lookup failed") from exc
    return _read_lab_json(result.stdout)


def _github_bytes(api, path: str, checkout: str) -> bytes:
    entry = api(f"contents/{quote(path)}?ref={checkout}")
    require_lab(entry.get("path") == path and entry.get("type") == "file" and entry.get("encoding") == "base64",
                "unverified", "GitHub did not return the file at the tested main checkout")
    try:
        return base64.b64decode("".join(entry["content"].splitlines()), validate=True)
    except (ValueError, KeyError, TypeError, AttributeError) as exc:
        raise LabRunRefusal("unverified", "GitHub did not return readable file bytes") from exc


LAB_JOB = "Lab proofs on kind"
LAB_SHARD_JOB = re.compile(r"Lab proofs on kind \(shard ([1-9][0-9]*) of ([1-9][0-9]*)\)")


def lab_job_name_ok(name: object) -> bool:
    """Accept the unsharded job name or a shard job name "shard i of N" with 1 <= i <= N."""
    if name == LAB_JOB:
        return True
    shard = LAB_SHARD_JOB.fullmatch(name) if isinstance(name, str) else None
    return shard is not None and int(shard[1]) <= int(shard[2])


def verify_lab_runs(root: Path, inventory: dict, api=None) -> None:
    """Recheck each validated lab record against the hosted run before issuing a verdict."""
    runs = inventory.get("lab_runs", {})
    if not runs:
        return
    api = api if api is not None else cache(lab_api)
    tip = api(f"git/ref/{LAB_MAIN.removeprefix('refs/')}")
    tip_object = tip.get("object")
    revision = tip_object.get("sha") if isinstance(tip_object, dict) else None
    require_lab(tip.get("ref") == LAB_MAIN and isinstance(revision, str) and LAB_SHA.fullmatch(revision) is not None,
                "unverified", "GitHub did not report a valid main tip")
    try:
        main_history = main_first_parents(root, revision)
    except (OSError, subprocess.SubprocessError) as exc:
        raise LabRunRefusal("unverified", "could not read the site's main history; fetch origin main and retry") from exc
    for artifact_id, entry in runs.items():
        artifact = api(f"actions/artifacts/{artifact_id}")
        require_lab(artifact.get("expired") is False, "artifact_expired", "GitHub no longer retains the hosted record")
        require_lab(artifact.get("digest") == entry["archive_digest"], "unverified",
                    "GitHub artifact digest differs from the retained archive binding")
        manifest_digest = digest(entry["manifest"].encode()).removeprefix("sha256:")
        for proof, index in entry["proofs"].items():
            run_id, attempt, job_id, checkout = (index[key] for key in ("run_id", "run_attempt", "job_id", "checkout"))
            require_lab(checkout in main_history, "ineligible_ref", "tested checkout is outside the site's main first-parent history")
            run_path = f"actions/runs/{run_id}/attempts/{attempt}"
            run = api(run_path)
            require_lab(run.get("head_branch") == LAB_MAIN.removeprefix("refs/heads/") and run.get("event") in LAB_EVENTS,
                        "ineligible_ref", "GitHub did not report a push or manual workflow run on main")
            require_lab(run.get("id") == run_id and run.get("run_attempt") == attempt
                        and run.get("path") == LAB_WORKFLOW and run.get("head_sha") == checkout
                        and run.get("event") == index["event"] and run.get("status") == "completed"
                        and run.get("conclusion") == "success"
                        and run["repository"]["full_name"] == run["head_repository"]["full_name"] == LAB_REPOSITORY,
                        "unverified", "GitHub did not report a successful run of the expected workflow at the tested checkout")
            listing = api(f"{run_path}/jobs?per_page=100")
            jobs = listing["jobs"]
            require_lab(listing.get("total_count") == len(jobs), "unverified",
                        "GitHub listed more jobs for the run attempt than one page returned")
            job = next((row for row in jobs if row.get("id") == job_id), {})
            steps = {step["name"]: step["conclusion"] for step in job.get("steps", [])}
            require_lab(job.get("run_id") == run_id and job.get("run_attempt") == attempt
                        and job.get("head_sha") == checkout and lab_job_name_ok(job.get("name"))
                        and job.get("runner_group_name") == "GitHub Actions"
                        and job.get("status") == "completed" and job.get("conclusion") == "success"
                        and steps.get("Run the lab proofs") == steps.get("Upload lab observations") == "success",
                        "unverified", "GitHub did not report a successful hosted lab job and upload")
            artifact_run = artifact.get("workflow_run") or {}
            require_lab(artifact.get("id") == int(artifact_id) and artifact_run.get("id") == run_id
                        and artifact_run.get("head_sha") == checkout
                        and artifact.get("name") == f"lab-run-v1-{attempt}-{job_id}-{manifest_digest}",
                        "unverified", "GitHub artifact does not bind the manifest to this run attempt and job")
            for path in (LAB_WORKFLOW, "scripts/labs/lab_proof.py"):
                require_lab(bool(_github_bytes(api, path, checkout)), "unverified",
                            "hosted producer file is empty at the tested main checkout")
            for path, key, reason in ((proof, "proof_sha256", "proof_mismatch"),
                                      (index["page"], "page_sha256", "page_mismatch")):
                require_lab(digest(_github_bytes(api, path, checkout)) == "sha256:" + index[key],
                            reason, "tested checkout's file bytes differ from the recorded digest")


def _lab_candidate(candidate: dict, scope: str, runs: dict, archives: dict, api) -> dict:
    require_lab(isinstance(candidate, dict) and set(candidate) == {"artifact_id", "proof", "block", "statement"},
                "bindings_invalid", "lab_run candidate needs artifact_id, proof, block and statement")
    artifact, proof, block, number = (candidate[field] for field in ("artifact_id", "proof", "block", "statement"))
    require_lab(all(type(i) is int and i > 0 for i in (artifact, block, number)) and isinstance(proof, str),
                "bindings_invalid", "expected a proof path and positive artifact, block and statement IDs")
    name = LAB_PROOF.fullmatch(proof)
    require_lab(name is not None, "proof_mismatch", "expected a committed scripts/labs/proofs JSON file")
    metadata = api(f"actions/artifacts/{artifact}")
    if artifact not in archives:
        require_lab(metadata.get("expired") is False, "artifact_expired", "GitHub no longer retains the hosted record")
        require_lab(0 < metadata["size_in_bytes"] <= 32 * 1024 * 1024,
                    "bindings_invalid", "hosted artifact exceeds 32 MiB or is empty")
        raw = _download_lab_archive(artifact)
        require_lab(digest(raw) == metadata.get("digest"), "unverified", "download differs from GitHub's artifact digest")
        archives[artifact] = raw
    with ZipFile(io.BytesIO(archives[artifact])) as archive:
        run = runs.setdefault(str(artifact), {
            "manifest": _lab_archive_entry(archive, "manifest.sha256").decode(),
            "archive_digest": metadata["digest"], "proofs": {},
        })
        directory = name[1]
        if proof not in run["proofs"]:
            run["proofs"][proof] = _read_lab_json(_lab_archive_entry(archive, f"{directory}/index.json"))
        statement = f"b{block}{'v' if scope == 'state' else 's'}{number}"
        index = run["proofs"][proof]
        validate_lab_index(index, artifact)
        status = index["blocks"].get(str(block))
        require_lab(status not in ("SKIPPED", "NOT RUN"), "statement_skipped", "lab block was skipped or did not run")
        require_lab(status != "FAIL", "statement_failed", "lab block failed")
        if scope == "state":
            require_lab(statement in index["statements"], "verification_statement_required",
                        "the hosted record has no such verification statement")
        raw = _lab_archive_entry(archive, f"{directory}/{statement}.json")
    return {
        "retrieval_uri": f"{LAB_PREFIX}{artifact}/{proof}/{statement}/{scope}",
        "snapshot_digest": digest(raw),
        "lab_run": {"artifact_id": artifact, "proof": proof, "statement": statement, "scope": scope},
        "observation": _read_lab_json(raw),
    }


def _check_lab_proofs(root: Path, lab: dict) -> None:
    for source in lab.values():
        path, wanted = source["run"]["proof"], source["run"]["proof_sha256"]
        try:
            body = git(root, "show", f"HEAD:{path}")
            local = (root / path).read_bytes()
        except (OSError, subprocess.CalledProcessError):
            raise LabRunRefusal("proof_mismatch", "recorded lab proof is missing from this checkout") from None
        require_lab(digest(body) == "sha256:" + wanted and local == body,
                    "proof_mismatch", "recorded lab proof differs from this checkout")


def seed(root: Path, page: str, proposals: dict, captures_dir: Path | None = None,
         parent_seed: Path | None = None, *, dispositions: Path | None = None,
         accepted_base_ref: str | None = None, allowed_lines: list[str] | tuple = ()) -> dict:
    raw, blob = committed_page(root, page)
    require((accepted_base_ref is None) == (not allowed_lines),
            "--accepted-base and --allowed-lines must be supplied together")
    base = None
    allowed_ranges = None
    if accepted_base_ref is not None:
        base = accepted_base(root, page, accepted_base_ref)
        allowed_ranges = parse_allowed_lines(list(allowed_lines), len(base["page_raw"].decode("utf-8").splitlines()))
        check_correction_diff(base["page_raw"], raw, allowed_ranges)
    author = identity(proposals["author"])
    require(bool(author.get("evidence_ref")), "author identity needs a work-record evidence_ref")
    claims, sources, captured_sources, kept_sources = [], {}, {}, {}
    lab_runs, lab_archives = {}, {}
    api = cache(lab_api)
    policy = any(author_class(proposal) == GUIDANCE_CLASS for proposal in proposals["claims"])
    lines = raw.decode().splitlines()
    for proposal in proposals["claims"]:
        declared = author_class(proposal)
        cid = proposal["claim_id"]
        require(isinstance(cid, str) and bool(cid.strip()) and cid == cid.strip(), "invalid claim id")
        start, end = proposal["line_start"], proposal["line_end"]
        require(type(start) is int and type(end) is int and 1 <= start <= end <= len(lines), "invalid claim span")
        quote = proposal["claim_text"]
        require(isinstance(quote, str) and bool(quote.strip()) and quote in "\n".join(lines[start - 1:end]), "claim text does not match its page span")
        kind = proposal["kind"]
        require(kind in {"internal", "external", "mixed", "lab_run"}, "claim kind must be internal, external, mixed or lab_run")
        scope = proposal.get("lab_observation")
        if kind == "lab_run":
            require_lab(scope in LAB_SCOPES and declared == FACTUAL_CLASS,
                        "scope_mismatch", "lab_run needs a factual stdout, stderr or state claim")
        refs = []
        valid_candidates = ({"path"}, {"capture"}, {"lab_run"}, {"kept"}) if base is not None else ({"path"}, {"capture"}, {"lab_run"})
        for candidate in proposal["candidate_sources"]:
            require(isinstance(candidate, dict) and set(candidate) in valid_candidates,
                    "candidate must contain exactly path, capture or lab_run"
                    + (" (or kept with --accepted-base)" if base is not None else ""))
            if "lab_run" in candidate:
                require_lab(kind == "lab_run", "scope_mismatch", "lab_run candidate needs a lab_run claim")
                source = _lab_candidate(candidate["lab_run"], scope, lab_runs, lab_archives, api)
                key = source["retrieval_uri"]
                require(key not in sources or sources[key] == source, "conflicting source snapshots")
                sources[key] = source
            elif "path" in candidate:
                require(kind in {"internal", "mixed"}, "source kind mismatch")
                path = repo_path(candidate["path"])
                source_blob = git(root, "rev-parse", f"HEAD:{path}").decode().strip()
                source_raw = git(root, "cat-file", "blob", source_blob)
                refuse_proof_spec(source_raw, path)
                source = {"retrieval_uri": f"git-object://{source_blob}", "snapshot_digest": digest(source_raw), "path": path}
                if policy:
                    # The acceptance guard replays archived page and seed bytes without Git objects.
                    source["text"] = source_raw.decode()
                key = source["retrieval_uri"]
                require(key not in sources or sources[key] == source, "conflicting source snapshots")
                sources[key] = source
            elif "kept" in candidate:
                require(kind in {"external", "mixed"}, "source kind mismatch")
                uri = candidate["kept"]
                require(isinstance(uri, str) and uri.startswith("https://") and uri in base["seed"]["sources"],
                        f"kept source {uri!r} is not an external source in the accepted base seed")
                source = base["seed"]["sources"][uri]
                validate_compact_source(source)
                key = source["retrieval_uri"]
                require(key == uri, "source reference mismatch")
                require(key not in kept_sources or kept_sources[key] == source, "conflicting source snapshots")
                kept_sources[key] = source
            else:
                require(kind in {"external", "mixed"}, "source kind mismatch")
                require(captures_dir is not None, "external sources require --captures-dir outside the committed seed")
                captured = read_json(Path(candidate["capture"]))
                source = compact_source(captured)
                refuse_proof_spec(base64.b64decode(captured["body_base64"]),
                                  *(unquote(urlsplit(captured[key]).path) for key in ("retrieval_uri", "final_url")))
                captures_dir.mkdir(parents=True, exist_ok=True)
                retained = capture_path(captures_dir, source)
                if retained.exists():
                    require(compact_source(read_json(retained)) == source, "conflicting retained capture")
                else:
                    write_json(retained, captured)
                key = source["retrieval_uri"]
                require(key not in captured_sources or captured_sources[key] == source, "conflicting source snapshots")
                captured_sources[key] = source
            refs.append(key)
        require(bool(refs) or (declared == GUIDANCE_CLASS and not proposal["premises"]), "claim has no candidate sources")
        if proposal["kind"] == "mixed":
            require(any(ref.startswith("git-object://") for ref in refs) and any(ref.startswith("https://") for ref in refs), "mixed claim requires both internal and external sources")
        claim = {"claim_id": cid, "claim_text": quote, "line_start": start, "line_end": end, "kind": proposal["kind"], "candidate_source_refs": refs}
        if "stating_lines" in proposal:
            claim["stating_lines"] = proposal["stating_lines"]
            stating_lines(claim)
        if kind == "lab_run":
            claim["lab_observation"] = scope
        if declared == GUIDANCE_CLASS:
            claim.update(claim_class=GUIDANCE_CLASS, premises=proposal["premises"])
        claims.append(claim)
    ids = [c["claim_id"] for c in claims]
    require(bool(ids) and len(ids) == len(set(ids)), "empty or duplicate claim ids")
    redacted_captured = redact_sources(captured_sources)
    for key, source in kept_sources.items():
        require(key not in redacted_captured or redacted_captured[key] == source, "conflicting source snapshots")
        sources[key] = source
    for key, source in redacted_captured.items():
        require(key not in sources or sources[key] == source, "conflicting source snapshots")
        sources[key] = source
    result = {
        "schema_version": 2, "module_path": page,
        "module_key": page.removeprefix("src/content/docs/").rsplit(".", 1)[0],
        "page_sha256": digest(raw).removeprefix("sha256:"),
        "page_commit": git(root, "rev-parse", "HEAD").decode().strip(), "page_blob": blob,
        "author": author, "claims": claims, "sources": sources, "line_dispositions": None,
        "notes": "Author proposals only; no source verdicts. Verifier must inspect the entire page for omitted material claims.",
    }
    if dispositions is not None:
        result["line_dispositions"] = {"file": dispositions.name, "digest": digest(committed_review(root, dispositions))}
    if policy:
        result["guidance_policy"] = GUIDANCE_POLICY
    if lab_runs:
        result["lab_runs"] = lab_runs
        _check_lab_proofs(root, lab_sources(result, digest(raw)))
        verify_lab_runs(root, result, api)
    if "coverage_waivers" in proposals:
        result["coverage_waivers"] = coverage_waivers(proposals["coverage_waivers"], set(ids))
    if base is not None:
        if parent_seed is not None:
            parent_raw = parent_seed.read_bytes()
            parent = json.loads(parent_raw)
            require(isinstance(parent, dict) and parent.get("module_path") == page, "parent inventory belongs to another page")
            require(parent_raw == base["seed_raw"] or "correction" in parent,
                    "parent seed of a small correction must be the accepted base seed or an earlier correction seed")
            result["parent"] = {"seed_digest": digest(parent_raw), "page_digest": "sha256:" + parent["page_sha256"]}
            if "guidance_policy" in parent:
                result["parent_guidance_policy"] = parent["guidance_policy"]
        else:
            result["parent"] = {"seed_digest": base["seed_digest"], "page_digest": base["page_digest"]}
            if "guidance_policy" in base["seed"]:
                result["parent_guidance_policy"] = base["seed"]["guidance_policy"]
        result["correction"] = {"allowed_lines": allowed_ranges}
    elif parent_seed is not None:
        parent_raw = parent_seed.read_bytes()
        parent = json.loads(parent_raw)
        require(isinstance(parent, dict) and parent.get("module_path") == page, "parent inventory belongs to another page")
        result["parent"] = {"seed_digest": digest(parent_raw), "page_digest": "sha256:" + parent["page_sha256"]}
        if "guidance_policy" in parent:
            result["parent_guidance_policy"] = parent["guidance_policy"]
    return result


def _seed_page(root: Path, data: dict) -> bytes:
    """Pin the same page and inclusive claim spans for reports and verifier packets."""
    try:
        raw, blob = committed_page(root, data["module_path"])
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        if "lab_runs" in data:
            raise LabRunRefusal("page_mismatch", "reviewed page is not the committed page") from exc
        raise
    if "lab_runs" in data:
        require_lab(digest(raw) == "sha256:" + data["page_sha256"] and blob == data["page_blob"],
                    "page_mismatch", "reviewed page differs from the lab seed page")
    require(digest(raw) == "sha256:" + data["page_sha256"] and blob == data["page_blob"], "page digest is stale")
    claims = data["claims"]
    ids = [c["claim_id"] for c in claims]
    require(bool(ids) and len(set(ids)) == len(ids), "empty or duplicate claim ids")
    lines = raw.decode().splitlines()
    for claim in claims:
        start, end = claim["line_start"], claim["line_end"]
        require(type(start) is int and type(end) is int and 1 <= start <= end <= len(lines), "invalid claim span")
        require(bool(claim["claim_text"].strip()) and claim["claim_text"] in "\n".join(lines[start - 1:end]), "claim text does not match page span")
    return raw


def _inventory(root: Path, seed_path: Path) -> tuple[dict, dict, bytes]:
    """Return the verifier packet without lineage, the seed and the committed page bytes."""
    seed_raw = seed_path.read_bytes()
    data = json.loads(seed_raw)
    raw = _seed_page(root, data)
    claims = data["claims"]
    ids = [c["claim_id"] for c in claims]
    classes = [author_class(claim) for claim in claims]
    policy = data.get("guidance_policy")
    if GUIDANCE_CLASS in classes or "guidance_policy" in data:
        require(policy == GUIDANCE_POLICY and GUIDANCE_CLASS in classes, "guidance seed policy is missing, stale or has no guidance claim")
    lab = lab_sources(data, digest(raw))
    _check_lab_proofs(root, lab)
    sources = {}
    for key, source in data["sources"].items():
        require(key == source["retrieval_uri"], "source reference mismatch")
        if key.startswith("git-object://"):
            sha = key.removeprefix("git-object://")
            require(re.fullmatch(r"[0-9a-f]{40,64}", sha) is not None, "invalid blob id")
            body = git(root, "cat-file", "blob", sha)
            require(digest(body) == source["snapshot_digest"], "source snapshot digest is stale")
            if policy:
                require(source.get("text") == body.decode(), "seed source text differs from the committed snapshot")
            sources[key] = {**source, "text": body.decode()}
        elif is_lab_reference(key):
            sources[key] = lab[key]
        else:
            validate_compact_source(source)
            sources[key] = source
    for claim, declared in zip(claims, classes):
        require(claim["kind"] in {"internal", "external", "mixed", "lab_run"}, "invalid claim kind")
        refs = claim["candidate_source_refs"]
        require((bool(refs) or (declared == GUIDANCE_CLASS and not claim["premises"]))
                and all(ref in sources for ref in refs), "missing candidate source")
        prefixes = {"internal": ("git-object://",), "external": ("https://",),
                    "mixed": ("git-object://", "https://"), "lab_run": (LAB_PREFIX,)}
        require(all(ref.startswith(prefixes[claim["kind"]]) for ref in refs), "source kind mismatch")
        if claim["kind"] == "lab_run":
            scope = claim.get("lab_observation")
            require_lab(scope in LAB_SCOPES and declared == FACTUAL_CLASS
                        and all(lab[ref]["lab_run"]["scope"] == scope for ref in refs),
                        "scope_mismatch", "lab claim and candidate observation scopes differ")
        if claim["kind"] == "mixed":
            require(any(ref.startswith("git-object://") for ref in refs) and any(ref.startswith("https://") for ref in refs), "mixed claim requires both internal and external sources")
    current = {
        "schema": "kubedojo.source_packet.v1", "page": data["module_path"],
        "page_digest": digest(raw), "seed_digest": digest(seed_raw),
        "author": identity(data["author"]), "page_text": raw.decode(),
        "claims": claims, "sources": sources,
        "instructions": "Inspect full page for omitted material claims. Record every claim verdict with exact source, quote, locator and rationale. Set coverage_complete false for omissions. Never infer support from digest or matching text. Write kubedojo.source_verdicts.v1 JSON as documented in source-receipt-procedure.md."
        + (REDACTION_NOTE if any("redactions" in source for source in sources.values()) else ""),
    }
    if "coverage_waivers" in data:
        current["coverage_waivers"] = coverage_waivers(data["coverage_waivers"], set(ids))
    if policy:
        current["guidance_policy"] = policy
        current["instructions"] += GUIDANCE_INSTRUCTIONS + GUIDANCE_CENSUS
    if lab:
        current["instructions"] += LAB_INSTRUCTIONS
    return current, data, raw


def packet(root: Path, seed_path: Path, prior_seed: Path | None = None,
           prior_verdicts: Path | None = None, requested: list[str] | tuple = (), full_census: bool = False,
           check_coverage: bool = True, *, accepted_base_ref: str | None = None) -> dict:
    """Build the verifier packet; a seed with a parent inventory also gets its fix-round lineage.

    The candidate-coverage check refuses the packet before any verifier batch is spent; receipt
    rebuilds without it, so a packet built before the check stays receivable.
    """
    current, data, raw = _inventory(root, seed_path)
    if "correction" in data:
        require(accepted_base_ref is not None,
                "correction seed requires --accepted-base so lineage binds to the accepted base receipt")
        require("parent" in data, "correction seed must declare its parent inventory")
        _attach_correction_lineage(
            root, current, data, raw, accepted_base_ref,
            prior_seed=prior_seed, prior_verdicts=prior_verdicts,
            requested=requested, full_census=full_census,
        )
    elif "parent" not in data:
        require(accepted_base_ref is None, "--accepted-base requires a correction seed")
        require(prior_seed is None and prior_verdicts is None and not requested and not full_census, "prior inputs require a seed created with --parent-seed")
    else:
        require(accepted_base_ref is None, "--accepted-base requires a correction seed")
        require(prior_seed is not None and prior_verdicts is not None,
                "seed declares a parent inventory; pass --prior-seed and the parent's committed --prior-verdicts")
        current["lineage"] = lineage(root, data, raw, prior_seed, prior_verdicts, requested, full_census,
                                     current_sources=current["sources"], current_seed_digest=current["seed_digest"])
    if "line_dispositions" in data:
        current["line_coverage"] = require_line_coverage(root, data, raw)
    elif check_coverage:
        # Gate new packets on old seeds without changing their replay format.
        require_line_coverage(root, data, raw)
    if check_coverage:
        verify_lab_runs(root, data)
        refuse_coverage_gaps(current)
    return current


def normalized(text: str) -> str:
    return " ".join(text.split()).casefold()


def coverage_waivers(value: object, claim_ids: set[str]) -> list[dict]:
    """Validate the author's waivers for a claim's code literal, cited link or retained capture."""
    require(isinstance(value, list) and bool(value) and all(
        isinstance(entry, dict) and (set(entry) == {"claim_id", "literal", "reason"}
                                     or (set(entry) == {"claim_id", "literal", "reason", "kind"}
                                         and entry["kind"] in ("link", "capture")))
        and all(isinstance(entry[key], str) and bool(entry[key].strip()) for key in ("claim_id", "literal", "reason"))
        for entry in value),
        "invalid coverage_waivers; give each waiver a claim_id, literal and reason, with kind 'link' or 'capture' for a URI")
    keys = {coverage_waiver_key(entry) for entry in value}
    require(len(keys) == len(value) and all(cid in claim_ids for cid, _, _ in keys),
            "coverage waiver names an unknown claim or repeats a literal or link")
    return value


def coverage_waiver_key(entry: dict) -> tuple[str, str, str]:
    kind = entry.get("kind", "literal")
    literal = entry["literal"]
    return entry["claim_id"], kind, normalized(literal) if kind == "literal" else literal


def shell_substitutions(line: str) -> list[str]:
    """The text of each `$(...)` and backtick substitution the shell runs: outside single quotes and comments."""
    found, quote, index = [], "", 0
    while index < len(line):
        char = line[index]
        if char == "\\" and quote != "'":
            index += 2
            continue
        if quote == "'":
            quote = "" if char == "'" else quote
        elif char == "'" and not quote:
            quote = "'"
        elif char == '"':
            quote = "" if quote else '"'
        elif char == "#" and not quote and (index == 0 or line[index - 1].isspace()):
            break
        elif line.startswith("$(", index):
            depth, end = 1, index + 2
            while end < len(line) and depth:
                depth += {"(": 1, ")": -1}.get(line[end], 0)
                end += 1
            found.append(line[index + 2:end - 1 if depth == 0 else end])
            index = end
            continue
        elif char == "`":
            end = line.find("`", index + 1)
            end = len(line) if end < 0 else end
            found.append(line[index + 1:end])
            index = end + 1
            continue
        index += 1
    return found


def shell_commands(line: str, programs: dict[str, str]) -> list[str]:
    """`program subcommand [word]` for each program run at shell command position in one command line.

    The stdlib shell lexer keeps a quoted string one token, so a program named inside a string or an
    argument runs nothing; substitutions are read on their own. A line the lexer cannot split, such
    as an open quote continued on the next line, states no command literal.
    """
    lexer = shlex.shlex(line, posix=True, punctuation_chars=";&|()")
    lexer.whitespace_split = True
    try:
        tokens = list(lexer)
    except ValueError:
        return []
    word = re.compile(r"[a-z][a-z-]*")
    found, start, runner, option = [], True, False, False
    for index, token in enumerate(tokens):
        if token and set(token) <= set(";&|()"):
            start, runner, option = True, False, False
        elif not start or token in SHELL_KEYWORDS or token == "$" or re.fullmatch(r"[A-Za-z_]\w*=.*", token, re.DOTALL):
            continue
        elif token in COMMAND_RUNNERS:
            runner = True
        elif runner and (token.startswith("-") or re.fullmatch(r"\d+[smhd]?|\{\}", token)):
            option = token.startswith("-")
        elif runner and option and token not in programs:
            option = False
        else:
            words = tokens[index + 1:index + 4]
            if token in programs and words and word.fullmatch(words[0]):
                second = len(words) == 3 and word.fullmatch(words[1]) and re.fullmatch(r"[a-z][\w.-]*/\S*", words[2])
                found.append(" ".join([programs[token], words[0], *(words[1:2] if second else [])]))
            start = runner = option = False
    found += [command for inner in shell_substitutions(line) for command in shell_commands(inner, programs)]
    return list(dict.fromkeys(found))


def json_pairs(text: str) -> list[tuple[str, str]]:
    """(parent, child) for each JSON key whose object or array value sits under another key."""
    frames: list[tuple[str | None, bool]] = []  # (key, is an array)
    pairs = []
    for key, opens, bare, closes in re.findall(JSON_KEY, text):
        if key and opens:
            if frames and frames[-1][0]:
                pairs.append((frames[-1][0], key))
            frames.append((key, opens == "["))
        elif bare:
            # An object in an array belongs to the array's key.
            owner = frames[-1][0] if bare == "{" and frames and frames[-1][1] else None
            frames.append((owner, bare == "["))
        elif closes and frames:
            frames.pop()
    return pairs


def heredoc_bodies(lines: list[str], fenced: list[bool]) -> set[int]:
    """Indexes of fenced lines in a here-document body or on its terminator: data, not commands."""
    body, delimiter = set(), None
    for index, (line, code) in enumerate(zip(lines, fenced)):
        if not code:
            delimiter = None
        elif delimiter is not None:
            body.add(index)
            delimiter = None if line.strip() == delimiter else delimiter
        elif match := re.search(HEREDOC_START, line):
            delimiter = match.group(2)
    return body


def code_literals(claim: dict, lines: list[str], fenced: list[bool], heredoc: set[int],
                  programs: dict[str, str]) -> list[tuple[str, str | None]]:
    """(literal, declared field or None), normalized, for each code literal in the claim's inline code
    spans and fenced code lines."""
    span = "\n".join(lines[claim["line_start"] - 1:claim["line_end"]])
    first = claim["line_start"] - 1 + span[:span.index(claim["claim_text"])].count("\n")
    spans, block, commands = [], [], []
    for number, line in enumerate(claim["claim_text"].split("\n"), first):
        if not fenced[number]:
            spans += re.findall(r"(?<!`)`([^`\n]+)`(?!`)", line)
            continue
        block.append(re.sub(r"(?:^|\s)#.*", "", line))
        if number not in heredoc:
            commands.append(line)
    literals = []
    for text in [*spans, "\n".join(block)]:
        for pattern, template, declared in LITERAL_PATTERNS.values():
            literals += [(match.expand(template), declared and match.expand(declared)) for match in re.finditer(pattern, text)]
        literals += [(f"{parent}.{child}", child) for parent, child in json_pairs(text)]
    for line in [*spans, *"\n".join(commands).replace("\\\n", " ").split("\n")]:
        literals += [(command, None) for command in shell_commands(line, programs)]
    return list(dict.fromkeys((normalized(literal), field and normalized(field)) for literal, field in literals))


def cited_links(span: str) -> list[str]:
    targets = []
    for match in LINK_TARGET.finditer(span):
        if match["image"]:
            continue
        if match["tag"]:
            href = HTML_HREF_RE.search(match["tag"])
            if href:
                targets.append(href[1])
        elif match["bare"]:
            target = match["bare"].rstrip("?!.,:*_~;\"'")
            site_relative = target.startswith(("/", "./", "../")) and not target.startswith("//")
            # The site's canonical routes end in a slash. A bare /etc/hosts is prose.
            if site_relative and not urlsplit(target).path.endswith("/"):
                continue
            targets.append(target)
        else:
            targets.append(match["angle"] or match["destination"] or match["autolink"])
    return list(dict.fromkeys(targets))


def link_prose(lines: list[str]) -> list[str]:
    """Mask examples and comments without shifting claim line spans."""
    prose = "\n".join("" if code else INLINE_CODE_RE.sub(" ", line) for line, code in zip(lines, fenced_lines(lines)))
    return re.sub(r"<!--.*?(?:-->|\Z)|<code\b[^>]*>.*?</code\s*>",
                  lambda match: re.sub(r"[^\n]", " ", match[0]), prose, flags=re.DOTALL | re.IGNORECASE).split("\n")


def link_identity(target: str, page_route: str) -> str:
    """Identify a captured HTTP resource or a site document independently of its fragment."""
    if target.startswith("//"):
        target = "https:" + target
    try:
        parts = urlsplit(target)
    except ValueError:
        return target  # Report a gap for a URL that cannot identify a captured source.
    if parts.scheme in ("http", "https"):
        return parts._replace(netloc=parts.netloc.lower(), path=parts.path or "/", fragment="").geturl()
    if not parts.scheme and parts.path:
        return unquote(urlsplit(urljoin(page_route, target)).path).rstrip("/") or "/"
    return ""


def source_link_identities(source: dict) -> set[str]:
    if "lab_run" in source:
        return set()
    if "path" not in source:
        return {link_identity(source[field], "") for field in ("retrieval_uri", "final_url")}
    path = source["path"]
    if path.startswith(DOCS_PREFIX) and path.endswith(DOCS_EXTENSIONS):
        return {"/" + docs_entry_id(path.removeprefix(DOCS_PREFIX), source["text"])}
    return set()


def stating_lines(claim: dict) -> set[str]:
    """Include explicit upstream wording for clauses paraphrased on the page."""
    extra = claim.get("stating_lines", [])
    require(isinstance(extra, list) and all(isinstance(s, str) and s.strip() and s.splitlines() == [s]
                                            for s in extra), "stating_lines must be an array of non-blank single lines")
    lines = claim["claim_text"].splitlines()
    for premise in claim.get("premises", {}).values():
        lines.extend(premise.splitlines())
    # A shared delimiter or empty mapping key does not state a clause. Filter only
    # inferred lines, preserving the original bytes and explicit upstream quotes.
    markers = {*SHELL_KEYWORDS, "fi", "done", "case", "in", "esac", "EOF"}
    markers.update(match[2] for match in re.finditer(HEREDOC_START, claim["claim_text"]))
    clauses = {part for line in lines for part in re.split(r"(?<=[.!?;]) ", line)}
    return set(extra) | {
        s for s in [*lines, *clauses]
        if s.strip() not in markers and any(ch.isalpha() for ch in s)
        and not re.fullmatch(r"(?:-\s+)?[\w.-]+:", s.strip())
    }


def seeded_gaps(current: dict) -> list[dict]:
    """Index whole retained capture lines once, without normalizing their contents."""
    index: dict[str, list[tuple[str, int]]] = {}
    for ref, source in current["sources"].items():
        if not ref.startswith("https://"):
            continue
        for number, line in enumerate(source["text"].splitlines(), 1):
            if line.strip() and "[redacted:" not in line:
                index.setdefault(line, []).append((ref, number))
    waived = {coverage_waiver_key(entry) for entry in current.get("coverage_waivers", [])}
    gaps = []
    for claim in current["claims"]:
        matches: dict[str, list[int]] = {}
        for line in stating_lines(claim):
            for ref, number in index.get(line, []):
                if ref not in claim["candidate_source_refs"]:
                    matches.setdefault(ref, []).append(number)
        cid = claim["claim_id"]
        for ref, numbers in sorted(matches.items()):
            gaps.append({"claim_id": cid, "source": ref, "lines": sorted(numbers),
                         "waived": (cid, "capture", ref) in waived})
    return gaps


def coverage_gaps(current: dict) -> list[tuple[str, str, str]]:
    """Return (claim ID, kind, value) for each gap in the candidate sources."""
    page = current["page_text"]
    lines = page.splitlines()
    fenced = _page_structure(lines)[2]
    heredoc = heredoc_bodies(lines, fenced)
    prose = link_prose(lines)
    page_id = docs_entry_id(current["page"].removeprefix(DOCS_PREFIX), page)
    page_route = f"/{page_id}/" if page_id else "/"
    programs = {**{program: program for program in COVERAGE_PROGRAMS},
                **{match["alias"] or match["function"]: match["program"] for match in re.finditer(WRAPPER_PATTERN, page)}}
    source_links = {ref: source_link_identities(source) for ref, source in current["sources"].items()}
    texts: dict[str, list[str]] = {}
    gaps = []
    for claim in current["claims"]:
        for ref in claim["candidate_source_refs"]:
            if ref not in texts:
                source = current["sources"][ref]
                texts[ref] = [normalized(stretch) for stretch in unredacted_stretches(source)]
                if "lab_run" in source:
                    texts[ref].append(normalized(source["observation"]["command"]))
        candidates = [text for ref in claim["candidate_source_refs"] for text in texts[ref]]
        for literal, field in code_literals(claim, lines, fenced, heredoc, programs):
            declarations = [declaration.format(field=re.escape(field)) for declaration in FIELD_DECLARATIONS] if field else []
            if not (any(literal in text for text in candidates)
                    or any(re.search(pattern, text) for pattern in declarations for text in candidates)):
                gaps.append((claim["claim_id"], "literal", literal))
        candidate_links = set().union(*(source_links[ref] for ref in claim["candidate_source_refs"]))
        span = "\n".join(prose[claim["line_start"] - 1:claim["line_end"]])
        for target in cited_links(span):
            key = link_identity(MARKDOWN_ESCAPE_RE.sub(r"\1", unescape(target)), page_route)
            if key and key not in candidate_links:
                gaps.append((claim["claim_id"], "link", target))
    return gaps


def refuse_coverage_gaps(current: dict) -> None:
    """Refuse unwaived coverage gaps for claims bound for a verifier batch."""
    gaps = coverage_gaps(current)
    waived = {coverage_waiver_key(entry) for entry in current.get("coverage_waivers", [])}
    captures = {(gap["claim_id"], "capture", gap["source"])
                for gap in current.get("line_coverage", {}).get("seeded_not_candidate", [])}
    stale = sorted(waived - set(gaps) - captures)
    require(not stale, f"coverage waivers {stale} name no coverage gap; correct or remove them")
    batched = {claim["claim_id"] for batch in _batch_plan(current) for claim in batch}
    missing: dict[str, list[str]] = {}
    for cid, kind, value in gaps:
        if cid in batched and (cid, kind, value) not in waived:
            missing.setdefault(cid, []).append(f"link {value!r}" if kind == "link" else repr(value))
    if missing:
        refs = {claim["claim_id"]: claim["candidate_source_refs"] for claim in current["claims"]}
        raise BatchRefusal("candidate_coverage_gap", "; ".join(
            f"claim {cid}: no candidate contains {', '.join(items)} (candidates: "
            + ", ".join(current["sources"][ref].get("path", ref) for ref in refs[cid]) + ")"
            for cid, items in missing.items()
        ) + ". Add each cited source or a source containing the literal and reseed, or record a coverage waiver with its reason",
            retryable=False)


def _page_structure(lines: list[str]) -> tuple[list[list[str]], list[tuple[int, ...]], list[bool], set[int]]:
    """Per line: its Markdown heading path (scope), the starts of the blocks forming its context, and
    whether it is code inside a fence. Also return the one-based delimiter lines.

    A block runs from a heading to the next heading of any level, outside code fences; block 0 holds
    the frontmatter and page introduction. A line's context is its own block plus the block of every
    enclosing heading and block 0, because prose that frames a section can change what it asserts.
    """
    paths, contexts, fenced, stack, fence = [], [], [], [], ""
    delimiters = set()
    front = bool(lines) and lines[0].strip() == "---"
    for index, line in enumerate(lines):
        code = False
        if front:
            if line.strip() == "---":
                delimiters.add(index + 1)
            front = not (index and line.strip() == "---")
        elif fence:
            if re.fullmatch(rf"\s*{re.escape(fence[0])}{{{len(fence)},}}\s*", line):
                delimiters.add(index + 1)
                fence = ""
            else:
                code = True
        elif match := re.match(r"\s*(`{3,}|~{3,})", line):
            delimiters.add(index + 1)
            fence = match.group(1)
        elif match := re.match(r"(#{1,6})\s", line):
            level = len(match.group(1))
            stack = [entry for entry in stack if entry[0] < level] + [(level, line.strip(), index)]
        paths.append([text for _, text, _ in stack])
        contexts.append((0, *(start for _, _, start in stack)))
        fenced.append(code)
    return paths, contexts, fenced, delimiters


TABLE_SEPARATOR = re.compile(r"\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)*\|?\s*")


def line_report(root: Path, data: dict, raw: bytes) -> dict:
    """Count each physical line once, even when several claim spans overlap."""
    lines = raw.decode().splitlines()
    _, _, fenced, delimiters = _page_structure(lines)
    code = {n for n, line in enumerate(lines, 1) if fenced[n - 1] and line.strip()}
    eligible = code | {
        n for n, line in enumerate(lines, 1)
        if line.strip() and n not in delimiters
        and not (("|" in line or ":" in line) and TABLE_SEPARATOR.fullmatch(line))
    }
    spans = {c["claim_id"]: range(c["line_start"], c["line_end"] + 1) for c in data["claims"]}
    covered = eligible.intersection(set().union(*spans.values()))
    uncovered = eligible - covered
    claimed, non_assertive = set(), set()
    binding = data.get("line_dispositions")
    if binding is not None:
        require(isinstance(binding, dict) and set(binding) == {"file", "digest"}, "invalid line disposition binding")
        filename = binding["file"]
        require(isinstance(filename, str) and Path(filename).name == filename, "invalid line disposition filename")
        record = committed_review(root, root / REVIEW_DIR / filename)
        require(digest(record) == binding["digest"], "line disposition file digest is stale")
        value = json.loads(record)
        require(isinstance(value, dict) and set(value) == {"page_digest", "decisions"}
                and value["page_digest"] == digest(raw) and isinstance(value["decisions"], list),
                "invalid or stale line disposition file")
        for row in value["decisions"]:
            require(isinstance(row, dict) and type(row.get("line")) is int, "expected a one-based line number")
            n = row["line"]
            require(n in eligible and n not in claimed and n not in non_assertive, f"invalid or duplicate decision for line {n}")
            if set(row) == {"line", "claim_id"}:
                cid = row["claim_id"]
                require(isinstance(cid, str) and cid in spans and n in spans[cid], f"claim does not cover line {n}")
                claimed.add(n)
            else:
                require(set(row) == {"line", "reason"} and n in uncovered
                        and isinstance(row["reason"], str) and row["reason"].strip(),
                        f"line {n} needs a covering claim or a non-assertive reason for an uncovered line")
                non_assertive.add(n)
    return {
        "fenced": {"non_blank": len(code), "covered": len(code & covered),
                   "uncovered_count": len(code - covered), "uncovered": sorted(code - covered)},
        "page": {"non_blank": len(eligible), "covered_before": len(covered - claimed), "covered_after": len(covered),
                 "uncovered_count": len(uncovered), "uncovered": sorted(uncovered),
                 "claimed": len(claimed), "non_assertive": len(non_assertive),
                 "undisposed": sorted(uncovered - non_assertive)},
        "seeded_not_candidate": seeded_gaps(data),
    }


def require_line_coverage(root: Path, data: dict, raw: bytes) -> dict:
    report = line_report(root, data, raw)
    if report["page"]["undisposed"]:
        raise BatchRefusal("undisposed_lines", json.dumps(report), retryable=False)
    missing = [gap for gap in report["seeded_not_candidate"] if not gap["waived"]]
    if missing:
        raise BatchRefusal("candidate_coverage_gap", "Retained captures missing from candidates: "
                           + json.dumps(missing) + ". Add each capture or record a capture waiver", retryable=False)
    return report


def read_coverage(root: Path, seed_path: Path) -> dict:
    """Read only the committed page and seed evidence, even for an accepted legacy review."""
    data = read_json(seed_path)
    raw = _seed_page(root, data)
    for claim in data["claims"]:
        require(all(ref in data["sources"] for ref in claim["candidate_source_refs"]), "missing candidate source")
    for ref, source in data["sources"].items():
        if ref.startswith("https://"):
            validate_compact_source(source)
            require(ref == source["retrieval_uri"], "source reference mismatch")
    return {"page_digest": digest(raw), "legacy": "line_dispositions" not in data, **line_report(root, data, raw)}


def changed_context(old_lines: list[str], new_lines: list[str]) -> list[bool]:
    """Flag each current line whose context (its own block or an enclosing one) contains an edit."""
    contexts = _page_structure(new_lines)[1]
    changed = set()
    for tag, _, _, j1, j2 in SequenceMatcher(None, old_lines, new_lines, autojunk=False).get_opcodes():
        if tag != "equal":
            # A deletion changes what both surviving neighbours assert.
            touched = range(j1, j2) if j2 > j1 else [j for j in (j1 - 1, j1) if 0 <= j < len(new_lines)]
            changed.update(contexts[j][-1] for j in touched)
    return [any(start in changed for start in context) for context in contexts]


def _line_shifts(old_lines: list[str], new_lines: list[str]) -> dict[int, int]:
    """Map each unchanged 1-based line number in old_lines to its 1-based line number in new_lines."""
    mapping: dict[int, int] = {}
    for tag, i1, i2, j1, _ in SequenceMatcher(None, old_lines, new_lines, autojunk=False).get_opcodes():
        if tag == "equal":
            for offset in range(i2 - i1):
                mapping[i1 + offset + 1] = j1 + offset + 1
    return mapping


def _rebind_advice_label(
    label: object, old_lines: list[str], new_lines: list[str], line_map: dict[int, int], affected: list[bool],
) -> dict | None:
    """Rebind an unchanged advice label whose line only shifted; return None if edited or in changed context."""
    if not isinstance(label, dict) or not isinstance(label.get("text"), str) or not label["text"].strip():
        return None
    old_line = label.get("line")
    if type(old_line) is not int or not (1 <= old_line <= len(old_lines)):
        return None
    if label["text"] not in old_lines[old_line - 1]:
        return None
    new_line = line_map.get(old_line)
    if new_line is None or affected[new_line - 1]:
        return None
    if label["text"] not in new_lines[new_line - 1]:
        return None
    return {"text": label["text"], "line": new_line}


def claim_bindings(data: dict, page: bytes) -> dict[str, dict]:
    """Bind each claim to its wording, span, kind, heading scope and source snapshots."""
    lines = page.decode().splitlines()
    paths = _page_structure(lines)[0]
    result = {}
    for claim in data["claims"]:
        start, end = claim["line_start"], claim["line_end"]
        sources = sorted(
            [data["sources"][ref].get("path", ref), data["sources"][ref]["snapshot_digest"]]
            for ref in claim["candidate_source_refs"]
        )
        bound = {
            "claim_text": claim["claim_text"], "span_text": "\n".join(lines[start - 1:end]),
            "kind": claim["kind"], "scope": paths[start - 1], "sources": sources,
        }
        if author_class(claim) == GUIDANCE_CLASS:
            bound.update(claim_class=GUIDANCE_CLASS, premises=claim["premises"])
        if claim["kind"] == "lab_run":
            bound.update(lab_observation=claim["lab_observation"])
        result[claim["claim_id"]] = {
            "bound": bound, "span": (start, end),
            "claim_digest": digest(json.dumps(bound, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()),
        }
    return result


def _effective_verdict(row: dict | None) -> object:
    """Return a row's effective verdict: negative guidance premises dominate unreadable, which dominates SUPPORTED."""
    if not isinstance(row, dict):
        return None
    verdict = row.get("verdict")
    if verdict == "SUPPORTED":
        unreadable = False
        for premise in row.get("premises") or ():
            if not isinstance(premise, dict):
                continue
            pv = premise.get("verdict")
            if pv in ("UNSUPPORTED", "CONTRADICTED"):
                return pv
            if pv == "UNREADABLE":
                unreadable = True
        if unreadable:
            return "UNREADABLE"
    return verdict


def _open_flips(record: dict, rows: dict) -> list[str]:
    """Re-verified claims whose verdict changed polarity against their prior verdict without an adjudication."""
    decided = {entry["claim_id"] for entry in record["adjudications"]}
    return sorted(
        entry["claim_id"] for entry in record["reverified"]
        if "prior_verdict" in entry and entry["claim_id"] not in decided
        and _is_flip(entry["prior_verdict"], _effective_verdict(rows.get(entry["claim_id"])))
    )


def parse_allowed_lines(specs: object, line_count: int) -> list[dict[str, int]]:
    """Parse 1-based line numbers or inclusive ranges into sorted, non-overlapping spans."""
    require(type(line_count) is int and line_count > 0, "accepted page is empty")
    raw_ranges: list[tuple[int, int]] = []
    if isinstance(specs, (list, tuple)) and specs and all(isinstance(item, dict) for item in specs):
        for item in specs:
            require(set(item) == {"line_start", "line_end"}
                    and type(item["line_start"]) is int and type(item["line_end"]) is int,
                    "allowed_lines entries must have integer line_start and line_end")
            raw_ranges.append((item["line_start"], item["line_end"]))
    elif isinstance(specs, (list, tuple)) and all(isinstance(item, str) for item in specs):
        tokens = [part.strip() for item in specs for part in item.split(",") if part.strip()]
        for token in tokens:
            match = re.fullmatch(r"([1-9][0-9]*)(?:-([1-9][0-9]*))?", token)
            require(match is not None, f"invalid --allowed-lines range {token!r}; use N or START-END")
            start = int(match[1])
            end = int(match[2]) if match[2] is not None else start
            raw_ranges.append((start, end))
    else:
        raise ValueError("allowed_lines must be a non-empty list of 1-based line ranges")
    require(bool(raw_ranges), "small correction requires at least one --allowed-lines range")
    merged: list[list[int]] = []
    for start, end in sorted(raw_ranges):
        require(1 <= start <= end <= line_count,
                f"allowed line range {start}-{end} is outside accepted page lines 1-{line_count}")
        if merged and start <= merged[-1][1] + 1:
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])
    return [{"line_start": start, "line_end": end} for start, end in merged]


def _structure_lines(lines: list[str]) -> tuple[set[int], dict[int, tuple[int, str]]]:
    """Return 1-based frontmatter line numbers and {line_number: (level, heading)} outside code fences."""
    frontmatter: set[int] = set()
    headings: dict[int, tuple[int, str]] = {}
    fence = ""
    front = bool(lines) and lines[0].strip() == "---"
    for index, line in enumerate(lines, 1):
        if front:
            frontmatter.add(index)
            if index > 1 and line.strip() == "---":
                front = False
        elif fence:
            if re.fullmatch(rf"\s*{re.escape(fence[0])}{{{len(fence)},}}\s*", line):
                fence = ""
        elif match := re.match(r"\s*(`{3,}|~{3,})", line):
            fence = match.group(1)
        elif match := re.match(r"(#{1,6})\s", line):
            headings[index] = (len(match.group(1)), line.strip())
    return frontmatter, headings


def check_correction_diff(old_raw: bytes, new_raw: bytes, allowed_ranges: list[dict[str, int]]) -> None:
    """Compare candidate against accepted page line by line; refuse any unallowed edit or heading/frontmatter change."""
    if old_raw == new_raw:
        raise BatchRefusal("correction_scope_exceeded",
                           "page is unchanged from the accepted base; nothing to correct", retryable=False)
    old_text = old_raw.decode("utf-8")
    new_text = new_raw.decode("utf-8")
    old_lines = old_text.splitlines(keepends=True)
    new_lines = new_text.splitlines(keepends=True)
    old_front, old_headings = _structure_lines(old_text.splitlines())
    new_front, new_headings = _structure_lines(new_text.splitlines())
    allowed = {n for span in allowed_ranges for n in range(span["line_start"], span["line_end"] + 1)}
    for tag, i1, i2, j1, j2 in SequenceMatcher(None, old_lines, new_lines, autojunk=False).get_opcodes():
        if tag == "equal":
            continue
        if tag in ("replace", "delete"):
            for old_n in range(i1 + 1, i2 + 1):
                if old_n in old_headings:
                    raise BatchRefusal("correction_scope_exceeded",
                                       f"line {old_n} changes a heading; small correction refused, use the full check",
                                       retryable=False)
                if old_n in old_front:
                    raise BatchRefusal("correction_scope_exceeded",
                                       f"line {old_n} changes frontmatter; small correction refused, use the full check",
                                       retryable=False)
                if old_n not in allowed:
                    raise BatchRefusal("correction_scope_exceeded",
                                       f"line {old_n} differs outside allowed lines; small correction refused, use the full check",
                                       retryable=False)
        else:
            if not any(span["line_start"] <= i1 and i1 + 1 <= span["line_end"] for span in allowed_ranges):
                line_ref = j1 + 1 if i1 == len(old_lines) else i1 + 1
                raise BatchRefusal("correction_scope_exceeded",
                                   f"line {line_ref} has an insertion outside allowed lines; small correction refused, use the full check",
                                   retryable=False)
        for new_n in range(j1 + 1, j2 + 1):
            if new_n in new_headings:
                raise BatchRefusal("correction_scope_exceeded",
                                   f"line {new_n} adds or changes a heading; small correction refused, use the full check",
                                   retryable=False)
            if new_n in new_front:
                raise BatchRefusal("correction_scope_exceeded",
                                   f"line {new_n} adds or changes frontmatter; small correction refused, use the full check",
                                   retryable=False)
    old_seq = sorted(old_headings.items())
    new_seq = sorted(new_headings.items())
    if [h for _, h in old_seq] != [h for _, h in new_seq]:
        bad_line = next((n for (_, oh), (n, nh) in zip(old_seq, new_seq) if oh != nh),
                        old_seq[len(new_seq)][0] if len(old_seq) > len(new_seq) else new_seq[len(old_seq)][0])
        raise BatchRefusal("correction_scope_exceeded",
                           f"line {bad_line} alters the page heading structure; small correction refused, use the full check",
                           retryable=False)


def _ledger_row(ledger: object, relative: str) -> dict:
    require(isinstance(ledger, dict), "live ledger must be a JSON object")
    entries = ledger.get("pages")
    rows = ([entries[relative]] if isinstance(entries, dict) and relative in entries
            else [row for row in entries if isinstance(row, dict) and row.get("path") == relative]
            if isinstance(entries, list) else [])
    require(len(rows) == 1, "live ledger needs exactly one page row")
    return rows[0]


def accepted_base(root: Path, page: str, base_ref: str) -> dict:
    """Read and verify the accepted page, canonical seed and receipt strictly from base_ref (never HEAD)."""
    page = repo_path(page)
    require(page.startswith(DOCS_PREFIX) and Path(page).suffix in {".md", ".mdx"}, "expected a curriculum page")
    require(isinstance(base_ref, str) and bool(base_ref.strip()), "accepted base revision is required")
    try:
        base_commit = git(root, "rev-parse", "--verify", f"{base_ref}^{{commit}}").decode().strip()
        head_commit = git(root, "rev-parse", "--verify", "HEAD^{commit}").decode().strip()
    except subprocess.CalledProcessError as exc:
        raise ValueError(f"cannot resolve accepted base revision {base_ref!r}") from exc
    require(base_commit != head_commit, "accepted base revision must not be HEAD")
    relative = page.removeprefix(DOCS_PREFIX)
    seed_rel = f"docs/citation-seeds/{Path(relative).with_suffix('').as_posix().replace('/', '-')}.json"
    try:
        page_blob = git(root, "rev-parse", f"{base_commit}:{page}").decode().strip()
        page_raw = git(root, "cat-file", "blob", page_blob)
        seed_raw = git(root, "cat-file", "blob", f"{base_commit}:{seed_rel}")
        ledger_raw = git(root, "cat-file", "blob", f"{base_commit}:docs/content-upgrade/page-reviews.json")
    except subprocess.CalledProcessError as exc:
        raise ValueError(f"accepted base {base_commit[:12]} is missing the page, canonical seed or ledger") from exc
    base_seed = json.loads(seed_raw)
    require(isinstance(base_seed, dict) and base_seed.get("module_path") == page,
            "accepted base seed does not match page")
    page_digest = digest(page_raw)
    seed_digest = digest(seed_raw)
    require("sha256:" + str(base_seed.get("page_sha256", "")) == page_digest
            and base_seed.get("page_blob") == page_blob,
            "accepted base seed does not match base page")
    ledger = json.loads(ledger_raw)
    row = _ledger_row(ledger, relative)
    base_receipt = row.get("source_acceptance")
    evaluation = bind_source_acceptance(base_receipt, page_bytes=page_raw, seed_bytes=seed_raw)
    require(evaluation["accepted"],
            f"base revision {base_commit[:12]} has no accepted source receipt for {page}: {', '.join(evaluation['reasons'])}")
    _provenance(base_receipt, base_seed["claims"])
    return {
        "commit": base_commit,
        "page_blob": page_blob,
        "page_raw": page_raw,
        "page_digest": page_digest,
        "seed_raw": seed_raw,
        "seed_digest": seed_digest,
        "seed": base_seed,
        "receipt": base_receipt,
        "receipt_digest": canonical_digest(base_receipt),
    }


def _verdicts_match_base_receipt(verdicts: dict, base_receipt: dict) -> bool:
    """Confirm a committed prior verdict set matches the accepted base receipt."""
    if any(verdicts.get(k) != base_receipt.get(k)
           for k in ("page_digest", "seed_digest", "claims", "run", "guidance_policy")):
        return False
    if is_mixed_round(base_receipt):
        if not is_mixed_round(verdicts) or "verifier" in verdicts:
            return False
    elif verdicts.get("verifier") != base_receipt.get("verifier"):
        return False
    v_lin, b_lin = verdicts.get("lineage"), base_receipt.get("lineage")
    if (v_lin is None) != (b_lin is None):
        return False
    return b_lin is None or (
        {k: v for k, v in b_lin.items() if k != "guidance"}
        == {k: v for k, v in v_lin.items() if k != "guidance"}
    )


def _receipt_as_verdicts(base_receipt: dict) -> tuple[bytes, dict]:
    """Derive a prior-verdicts view directly from a verified accepted base receipt."""
    verdicts = {
        "schema": VERIFIER_SCHEMA,
        "page_digest": base_receipt["page_digest"],
        "seed_digest": base_receipt["seed_digest"],
        "coverage_complete": True,
        "omissions": [],
        "run": base_receipt["run"],
        "claims": base_receipt["claims"],
        **({"packet_digest": base_receipt["packet_digest"]} if "packet_digest" in base_receipt else {}),
        **({"verifier": base_receipt["verifier"]} if "verifier" in base_receipt else {}),
        **({"guidance_policy": base_receipt["guidance_policy"]} if "guidance_policy" in base_receipt else {}),
        **({"lineage": {k: v for k, v in base_receipt["lineage"].items() if k != "guidance"}}
           if "lineage" in base_receipt else {}),
    }
    raw = json.dumps(base_receipt, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()
    return raw, verdicts


def _judgment_uris(row: dict) -> set[str]:
    uris: set[str] = set()
    for block in (row.get("source"), *(row.get("additional_sources") or [])):
        if isinstance(block, dict) and isinstance(block.get("retrieval_uri"), str):
            uris.add(block["retrieval_uri"])
    for premise in row.get("premises") or []:
        if isinstance(premise, dict):
            uris.update(_judgment_uris(premise))
    return uris


def correction_sources(
    current: dict, base_seed: dict, judgments: list | None = None, *, base_seed_digest: str | None = None,
) -> tuple[dict[str, dict], dict[str, dict]]:
    """Partition current sources into kept (carried-only, unchanged from base) and reread.

    Every source in the candidate seed must be cited by at least one current claim, and every
    reference across all current claims (and judgments, when supplied) is counted.
    """
    lin = current["lineage"]
    carried_ids = {proof["claim_id"] for proof in lin["carried"]}
    reverified_ids = {entry["claim_id"] for entry in lin["reverified"]}
    claims_by_id = {claim["claim_id"]: claim for claim in current["claims"]}
    require(carried_ids.isdisjoint(reverified_ids) and (carried_ids | reverified_ids) == set(claims_by_id),
            "lineage carried and reverified claims do not partition the current claims")
    carried_refs: set[str] = set()
    reverified_refs: set[str] = set()
    for cid, claim in claims_by_id.items():
        refs = set(claim["candidate_source_refs"])
        if cid in carried_ids:
            carried_refs.update(refs)
        else:
            reverified_refs.update(refs)
    if judgments is not None:
        for row in judgments:
            if not isinstance(row, dict):
                continue
            cid = row.get("claim_id")
            uris = _judgment_uris(row)
            if cid in reverified_ids:
                reverified_refs.update(uris)
            elif cid in carried_ids:
                carried_refs.update(uris)
    all_referenced = carried_refs | reverified_refs
    unused = sorted(set(current["sources"]) - all_referenced)
    require(not unused, f"unused sources not cited by any current claim: {unused}")
    base_sources = base_seed.get("sources", {})
    chained = base_seed_digest is not None and lin.get("parent_seed_digest") != base_seed_digest
    kept: dict[str, dict] = {}
    reread: dict[str, dict] = {}
    for uri, source in current["sources"].items():
        if uri in carried_refs and uri not in reverified_refs:
            prior_src = base_sources.get(uri)
            if uri.startswith("https://"):
                if prior_src == source:
                    kept[uri] = source
                elif chained:
                    # Added or recaptured in an earlier round of this repair: still verify raw bytes.
                    reread[uri] = source
                else:
                    require(False, f"kept source {uri} differs from the accepted base seed")
            else:
                if prior_src == source or (
                    isinstance(prior_src, dict)
                    and prior_src.get("snapshot_digest") == source.get("snapshot_digest")
                    and prior_src.get("path") == source.get("path")
                ):
                    kept[uri] = source
                else:
                    reread[uri] = source
        else:
            reread[uri] = source
    return kept, reread


def _attach_correction_lineage(
    root: Path, current: dict, data: dict, raw: bytes, accepted_base_ref: str, *,
    prior_seed: Path | None = None, prior_verdicts: Path | None = None,
    requested=(), full_census: bool = False, judgments: list | None = None,
) -> tuple[dict, dict[str, dict], dict[str, dict]]:
    """Verify correction diff and base receipt, rebuild lineage and partition kept/reread sources."""
    base = accepted_base(root, data["module_path"], accepted_base_ref)
    correction = data["correction"]
    require(isinstance(correction, dict) and set(correction) == {"allowed_lines"},
            "invalid correction record in seed")
    allowed_ranges = parse_allowed_lines(
        correction["allowed_lines"], len(base["page_raw"].decode("utf-8").splitlines()),
    )
    check_correction_diff(base["page_raw"], raw, allowed_ranges)
    current["lineage"] = lineage(
        root, data, raw, prior_seed, prior_verdicts, requested, full_census,
        base=base, current_sources=current["sources"], current_seed_digest=current["seed_digest"],
    )
    kept_sources, reread_sources = correction_sources(
        current, base["seed"], judgments, base_seed_digest=base["seed_digest"],
    )
    current["lineage"]["correction"] = {
        "allowed_lines": allowed_ranges,
        "base_receipt_digest": base["receipt_digest"],
        "kept_sources": sorted(kept_sources),
        "reread_sources": sorted(reread_sources),
    }
    return base, kept_sources, reread_sources


def committed_review(root: Path, path: Path, *, revision: str = "HEAD") -> bytes:
    path = path.resolve()
    require(path.parent == (root / REVIEW_DIR).resolve() and path.suffix == ".json", "review record must be a JSON file directly under docs/content-upgrade/reviews/")
    try:
        committed = git(root, "cat-file", "blob", f"{revision}:{(REVIEW_DIR / path.name).as_posix()}")
    except subprocess.CalledProcessError:
        committed = None
    if revision == "HEAD":
        raw = path.read_bytes()
        require(committed == raw, "review record must be committed unchanged at HEAD")
        return raw
    require(committed is not None, f"review record must be committed at {revision}")
    if path.exists():
        require(path.read_bytes() == committed, f"review record differs from {revision}")
    return committed


def _provenance(verdicts: dict, prior_claims: list[dict]) -> dict[str, dict]:
    """Map each prior claim to the verifier run, task and nonce that judged it."""
    run = verdicts["run"]
    batches, rows = run.get("batches"), verdicts["claims"]
    require(isinstance(batches, list) and bool(batches), "prior verdict set lacks per-batch task and nonce provenance; run a full verification")
    judged = {}
    if all(isinstance(entry, dict) and "claim_ids" in entry for entry in batches):
        for entry in batches:
            by = identity(entry["verifier"])
            for cid in entry["claim_ids"]:
                judged[cid] = {"identity": by["identity"], "family": by["family"], "run": run["identity"], "task": entry["task"], "run_nonce": entry["run_nonce"]}
    else:
        # Merged sets before per-batch claim IDs concatenate batches in seed order and hold one verifier.
        verifier = identity(verdicts["verifier"])
        chunks = [prior_claims[index:index + MAX_BATCH_CLAIMS] for index in range(0, len(prior_claims), MAX_BATCH_CLAIMS)]
        require(len(chunks) == len(batches), "prior batches do not match the parent inventory")
        for number, (entry, chunk) in enumerate(zip(batches, chunks)):
            ids = [row["claim_id"] for row in rows[number * MAX_BATCH_CLAIMS:(number + 1) * MAX_BATCH_CLAIMS]]
            require(sorted(ids) == sorted(claim["claim_id"] for claim in chunk), "prior batch membership does not match the parent inventory")
            for cid in ids:
                judged[cid] = {"identity": verifier["identity"], "family": verifier["family"], "run": run["identity"], "task": entry["task"], "run_nonce": entry["run_nonce"]}
    recorded = verdicts.get("lineage") or {}
    for proof in recorded.get("carried", []):
        judged[proof["claim_id"]] = proof["judged_by"]
    for record in recorded.get("adjudications", []):
        judged[record["claim_id"]] = record["decision"]["judged_by"]
    for by in judged.values():
        require(all(isinstance(by.get(key), str) and bool(by[key].strip()) for key in ("identity", "task", "run_nonce")), "prior judgment lacks its task and nonce")
        by["family"] = family(by["family"])
        require(model_family(by["identity"]) == by["family"],
                f"prior judgment records family {by['family']} for a {model_family(by['identity'])} model")
    return judged


def _review_blobs_at(root: Path, revision: str) -> dict[str, bytes]:
    listing = git(root, "ls-tree", "-z", revision, "--", f"{REVIEW_DIR.as_posix()}/")
    oids = []
    for record in filter(None, listing.split(b"\0")):
        meta, _, name = record.partition(b"\t")
        _, kind, oid = meta.decode().split()
        if kind == "blob" and name.decode().endswith(".json"):
            oids.append(oid)
    if not oids:
        return {}
    out = subprocess.run(
        ["git", "-C", str(root), "cat-file", "--batch"],
        input="".join(f"{oid}\n" for oid in oids).encode(),
        check=True, capture_output=True, timeout=60,
    ).stdout
    blobs, pos = {}, 0
    for _ in oids:
        nl = out.index(b"\n", pos)
        size = int(out[pos:nl].decode().split()[2])
        start = nl + 1
        data = out[start:start + size]
        blobs[digest(data)] = data
        pos = start + size + 1
    return blobs


def _prior_packets(verdicts: dict) -> dict[str, str]:
    """Map each prior claim to the packet digest its judging round used, when recorded."""
    packets: dict[str, str] = {}
    own_packet = verdicts.get("packet_digest")
    if isinstance(own_packet, str) and re.fullmatch(r"sha256:[0-9a-f]{64}", own_packet):
        for row in verdicts.get("claims", []):
            if isinstance(row, dict) and isinstance(row.get("claim_id"), str):
                packets[row["claim_id"]] = own_packet
    recorded = verdicts.get("lineage") or {}
    for proof in recorded.get("carried", []):
        cid = proof.get("claim_id")
        if not isinstance(cid, str):
            continue
        if isinstance(proof.get("prior_packet_digest"), str):
            packets[cid] = proof["prior_packet_digest"]
        else:
            packets.pop(cid, None)
    return packets


def _prior_quotes_valid(claim: dict, row: dict, sources: dict, page_digest: str, policy: str | None) -> bool:
    """Return False when any source quote relied upon by a prior judgment is absent from current sources."""
    try:
        kind = verifier_class(row, author_class(claim), policy)
        if claim["kind"] == "lab_run":
            if row.get("verdict") == "SUPPORTED":
                lab_judgment(claim, row, sources)
            return True
        if kind == GUIDANCE_CLASS:
            for premise in row.get("premises") or ():
                if isinstance(premise, dict) and premise.get("verdict") == "SUPPORTED":
                    validate_positive_evidence(premise, claim["candidate_source_refs"], sources, page_digest=page_digest)
            return True
        if row.get("verdict") == "SUPPORTED" and "source" in row:
            validate_positive_evidence(row, claim["candidate_source_refs"], sources)
        return True
    except (ValueError, KeyError, TypeError, AttributeError, GuidanceRefusal, LabRunRefusal):
        return False


NEGATIVE_VERDICTS = ("UNSUPPORTED", "CONTRADICTED")


def _committed_accepted_receipts(
    root: Path, page: str | None = None, *, revision: str = "HEAD", base: dict | None = None,
) -> dict[str, dict]:
    """Return receipts already accepted in the committed ledger for this page, keyed by canonical digest."""
    accepted: dict[str, dict] = {}
    if base is not None:
        accepted[base["receipt_digest"]] = base["receipt"]
    if page is not None:
        relative = page.removeprefix(DOCS_PREFIX)
        for rev in dict.fromkeys((revision, "HEAD")):
            try:
                ledger_raw = git(root, "cat-file", "blob", f"{rev}:docs/content-upgrade/page-reviews.json")
                ledger = json.loads(ledger_raw)
                row = _ledger_row(ledger, relative)
                rec = row.get("source_acceptance")
                if isinstance(rec, dict):
                    accepted[canonical_digest(rec)] = rec
            except (subprocess.CalledProcessError, ValueError, KeyError, TypeError):
                continue
    return accepted


def _committed_review_records(
    root: Path, revision: str = "HEAD", *, base: dict | None = None,
    accepted_receipts: dict[str, dict] | None = None, include_head: bool = False,
) -> dict[str, dict]:
    records: dict[str, dict] = {}
    revs = list(dict.fromkeys([
        revision,
        *(["HEAD"] if include_head else []),
        *([base["commit"]] if base is not None else []),
    ]))
    for rev in revs:
        for digest_key, raw in _review_blobs_at(root, rev).items():
            try:
                loaded = json.loads(raw)
            except (ValueError, UnicodeError):
                continue
            if isinstance(loaded, dict):
                records[digest_key] = loaded
    if base is not None:
        records[base["receipt_digest"]] = base["receipt"]
    if accepted_receipts:
        for key, rec in accepted_receipts.items():
            records.setdefault(key, rec)
    return records


def _committed_packet_matches(
    committed: dict[str, dict], packet_digest: str, claim_id: str,
    *, seed_digest: str | None = None, page_digest: str | None = None,
) -> bool:
    """Return True iff packet_digest resolves to a committed source_packet blob containing claim_id."""
    pkt = committed.get(packet_digest)
    if not isinstance(pkt, dict) or pkt.get("schema") != "kubedojo.source_packet.v1":
        return False
    if seed_digest is not None and pkt.get("seed_digest") != seed_digest:
        return False
    if page_digest is not None and pkt.get("page_digest") != page_digest:
        return False
    claims = pkt.get("claims")
    return isinstance(claims, list) and any(
        isinstance(c, dict) and c.get("claim_id") == claim_id for c in claims
    )


def _has_committed_judging_packet(
    committed: dict[str, dict], prior_obj: dict, cid: str, ppd: str, expected_verdict: object,
) -> bool:
    """Verify that ppd resolves to an actual committed packet blob bound to the judging record for cid."""
    prior_carried = {
        entry.get("claim_id"): entry
        for entry in (prior_obj.get("lineage") or {}).get("carried", [])
        if isinstance(entry, dict) and isinstance(entry.get("claim_id"), str)
    }
    if cid not in prior_carried:
        return (
            prior_obj.get("packet_digest") == ppd
            and _committed_packet_matches(
                committed, ppd, cid,
                seed_digest=prior_obj.get("seed_digest"), page_digest=prior_obj.get("page_digest"),
            )
        )
    if prior_carried[cid].get("prior_packet_digest") != ppd:
        return False
    if not _committed_packet_matches(committed, ppd, cid):
        return False
    pkt = committed[ppd]
    for obj in committed.values():
        if (obj.get("packet_digest") == ppd
                and obj.get("seed_digest") == pkt.get("seed_digest")
                and obj.get("page_digest") == pkt.get("page_digest")):
            for row in obj.get("claims", []):
                if isinstance(row, dict) and row.get("claim_id") == cid and row.get("verdict") == expected_verdict:
                    return True
    return False


def _matches_accepted_receipt(obj: dict, accepted_receipts: dict[str, dict]) -> bool:
    """Return True when obj is or directly matches an already-accepted receipt in the committed ledger."""
    if not accepted_receipts:
        return False
    for acc in accepted_receipts.values():
        if obj is acc or obj == acc or _verdicts_match_base_receipt(obj, acc):
            return True
    return False


def _is_accepted_receipt_carry(
    committed: dict[str, dict], prior_obj: dict, cid: str,
    *, accepted_receipts: dict[str, dict], verdicts_is_accepted: bool = False,
) -> bool:
    """Return True when cid is vouched for by a receipt already accepted in the committed ledger."""
    if verdicts_is_accepted or _matches_accepted_receipt(prior_obj, accepted_receipts):
        return True
    cur = prior_obj
    visited: set[int] = set()
    while id(cur) not in visited:
        visited.add(id(cur))
        carried = {
            entry.get("claim_id"): entry
            for entry in (cur.get("lineage") or {}).get("carried", [])
            if isinstance(entry, dict) and isinstance(entry.get("claim_id"), str)
        }
        if cid not in carried:
            return _matches_accepted_receipt(cur, accepted_receipts)
        entry = carried[cid]
        pvd = entry.get("prior_verdicts_digest")
        if isinstance(pvd, str) and pvd in accepted_receipts:
            return True
        if not isinstance(pvd, str) or pvd not in committed:
            return False
        cur = committed[pvd]
        if _matches_accepted_receipt(cur, accepted_receipts):
            return True
    return False


def _claim_judge(record: dict, cid: str) -> dict | None:
    """Recover the judging provenance dict for cid from a committed verdict or receipt record."""
    lin = record.get("lineage") or {}
    for adj in lin.get("adjudications", []):
        if isinstance(adj, dict) and adj.get("claim_id") == cid:
            by = (adj.get("decision") or {}).get("judged_by")
            if isinstance(by, dict):
                return by
    for proof in lin.get("carried", []):
        if isinstance(proof, dict) and proof.get("claim_id") == cid and isinstance(proof.get("judged_by"), dict):
            return proof["judged_by"]
    run = record.get("run") or {}
    batches = run.get("batches")
    if isinstance(batches, list) and batches:
        for entry in batches:
            if isinstance(entry, dict) and cid in (entry.get("claim_ids") or ()):
                by = identity(entry["verifier"])
                return {"identity": by["identity"], "family": by["family"], "run": run.get("identity", ""),
                        "task": entry["task"], "run_nonce": entry["run_nonce"]}
        if "verifier" in record and isinstance(batches[0], dict):
            by = identity(record["verifier"])
            return {"identity": by["identity"], "family": by["family"], "run": run.get("identity", ""),
                    "task": batches[0].get("task", ""), "run_nonce": batches[0].get("run_nonce", "")}
    return None


def _statement_key(claim: dict, sources: dict) -> tuple | None:
    """Content key for a statement independent of claim_id and line numbers."""
    text = claim.get("claim_text")
    kind = claim.get("kind")
    refs = claim.get("candidate_source_refs")
    if not isinstance(text, str) or not isinstance(kind, str) or not isinstance(refs, list):
        return None
    src_items = []
    for ref in refs:
        src = sources.get(ref)
        if not isinstance(src, dict) or not isinstance(src.get("snapshot_digest"), str):
            return None
        src_items.append((src.get("path", ref), src["snapshot_digest"]))
    cls = author_class(claim)
    extra: tuple = ()
    if cls == GUIDANCE_CLASS:
        extra = (json.dumps(claim.get("premises"), sort_keys=True, ensure_ascii=False, separators=(",", ":")),)
    elif kind == "lab_run":
        extra = (claim.get("lab_observation"),)
    return (text, cls, kind, tuple(sorted(src_items)), extra)


def _round_verdict(
    record: dict, cid: str, *, row: dict | None = None, by: dict | None = None,
) -> tuple[object, dict | None]:
    """Return what a single verdict record says about cid, keeping a refusal when a decider was unclear."""
    if row is None:
        row = next((r for r in record.get("claims", []) if isinstance(r, dict) and r.get("claim_id") == cid), None)
    verdict = _effective_verdict(row)
    if verdict in POLARITY:
        return verdict, (by if by is not None else _claim_judge(record, cid))
    lin = record.get("lineage")
    if isinstance(lin, dict):
        for adj in lin.get("adjudications", []):
            if not isinstance(adj, dict) or adj.get("claim_id") != cid:
                continue
            for side in ("flipped", "prior"):
                part = adj.get(side)
                if isinstance(part, dict) and part.get("verdict") in NEGATIVE_VERDICTS:
                    part_by = part.get("judged_by")
                    if isinstance(part_by, dict):
                        return part["verdict"], part_by
    return verdict, (by if by is not None else _claim_judge(record, cid))


def _resolve_prior_verdict(
    committed: dict[str, dict], cid: str, row: dict, by: dict, verdicts: dict,
) -> tuple[object, dict]:
    """What was last said about cid along the parent chain, and by whom?"""
    verdict, resolved_by = _round_verdict(verdicts, cid, row=row, by=by)
    if verdict in POLARITY:
        require(isinstance(resolved_by, dict), f"claim {cid} lacks judging provenance for its prior verdict")
        return verdict, resolved_by
    cur = verdicts
    visited: set[int] = set()
    while id(cur) not in visited:
        visited.add(id(cur))
        lin = cur.get("lineage")
        if not isinstance(lin, dict):
            break
        rev_entry = next(
            (e for e in lin.get("reverified", []) if isinstance(e, dict) and e.get("claim_id") == cid),
            None,
        )
        if not isinstance(rev_entry, dict) or "prior_verdict" not in rev_entry:
            break
        pvd = lin.get("prior_verdicts_digest")
        require(isinstance(pvd, str) and pvd in committed,
                f"unreadable claim {cid} lacks its committed prior verdict record")
        prev_obj = committed[pvd]
        prev_row = next(
            (r for r in prev_obj.get("claims", []) if isinstance(r, dict) and r.get("claim_id") == cid),
            None,
        )
        require(isinstance(prev_row, dict), f"unreadable claim {cid} is absent from its committed prior verdict record")
        prev_verdict, prev_by = _round_verdict(prev_obj, cid, row=prev_row)
        if prev_verdict in POLARITY:
            require(isinstance(prev_by, dict), f"unreadable claim {cid} lacks judging provenance for its prior verdict")
            return prev_verdict, prev_by
        cur = prev_obj
    return verdict, by


def _valid_supported_adjudication(adj: dict, author: str) -> bool:
    """Return True iff adj records a valid independent deciding-reader SUPPORTED decision."""
    decision = adj.get("decision")
    flipped = adj.get("flipped")
    if not isinstance(decision, dict) or decision.get("verdict") != "SUPPORTED":
        return False
    dec_by = decision.get("judged_by")
    flip_by = flipped.get("judged_by") if isinstance(flipped, dict) else None
    if not isinstance(dec_by, dict) or not isinstance(flip_by, dict):
        return False
    try:
        dec_f = family(dec_by["family"])
        flip_f = family(flip_by["family"])
        if dec_f in (author, flip_f):
            return False
        if isinstance(dec_by.get("identity"), str) and dec_by["identity"].strip():
            return model_family(dec_by["identity"]) == dec_f
        return False
    except (KeyError, TypeError, ValueError):
        return False


def _unresolved_statement_refusals(
    committed: dict[str, dict], *, prior: dict, verdicts: dict, verdicts_digest: str,
    rows: dict[str, dict], judged: dict[str, dict], parent_seed_digest: str,
    current_keys: dict[str, tuple | None], current_seed_digest: str | None,
    page_digest: str, guidance_policy: object, author: str, base: dict | None = None,
) -> dict[tuple, tuple[object, dict, dict]]:
    """Find unresolved committed refusals by statement content (text, class, sources), and by whom.

    Covers both the parent round (catching renamed claim IDs in any fix or correction round) and all
    committed rounds of the same accepted base (catching restarts without --parent-seed and retries),
    while honoring valid deciding-reader SUPPORTED adjudications from earlier rounds.
    """
    parent_keys = {
        c["claim_id"]: _statement_key(c, prior["sources"])
        for c in prior.get("claims", [])
        if isinstance(c, dict) and isinstance(c.get("claim_id"), str)
    }

    def ancestors(rec_digest: str) -> set[str]:
        seen: set[str] = set()
        cur_d: object = rec_digest
        while isinstance(cur_d, str) and cur_d not in seen:
            seen.add(cur_d)
            obj = committed.get(cur_d)
            lin = obj.get("lineage") if isinstance(obj, dict) else None
            cur_d = lin.get("prior_verdicts_digest") if isinstance(lin, dict) else None
        return seen

    # refusals: skey -> list of (rec_digest, cid, verdict, judged_by, row)
    refusals: dict[tuple, list[tuple[str, str, object, dict, dict]]] = {}
    # resolutions: skey -> list of (res_digest, adj)
    resolutions: dict[tuple, list[tuple[str, dict]]] = {}
    seen_ref: set[tuple[str, str]] = set()

    # 1. Parent round itself (including walking across UNREADABLE rounds and unclear adjudications).
    if verdicts.get("guidance_policy") == guidance_policy:
        for old_cid, skey in sorted(parent_keys.items()):
            if skey is None or old_cid not in rows or old_cid not in judged:
                continue
            pv, pby = _resolve_prior_verdict(committed, old_cid, rows[old_cid], judged[old_cid], verdicts)
            if pv in NEGATIVE_VERDICTS:
                seen_ref.add((verdicts_digest, old_cid))
                refusals.setdefault(skey, []).append((verdicts_digest, old_cid, pv, pby, rows[old_cid]))

    # 2. All committed rounds belonging to the same accepted base.
    if base is not None:
        base_digest = base["receipt_digest"]
        for rec_digest, rec in sorted(committed.items()):
            if not isinstance(rec, dict) or rec.get("schema") != VERIFIER_SCHEMA:
                continue
            if rec.get("guidance_policy") != guidance_policy:
                continue
            lin = rec.get("lineage")
            corr = lin.get("correction") if isinstance(lin, dict) else None
            if not isinstance(corr, dict) or corr.get("base_receipt_digest") != base_digest:
                continue
            pkt = committed.get(rec.get("packet_digest")) if isinstance(rec.get("packet_digest"), str) else None
            if (isinstance(pkt, dict) and pkt.get("schema") == "kubedojo.source_packet.v1"
                    and pkt.get("seed_digest") == rec.get("seed_digest")
                    and pkt.get("page_digest") == rec.get("page_digest")
                    and isinstance(pkt.get("sources"), dict)):
                r_keys = {
                    c["claim_id"]: _statement_key(c, pkt["sources"])
                    for c in pkt.get("claims", [])
                    if isinstance(c, dict) and isinstance(c.get("claim_id"), str)
                }
            elif rec.get("seed_digest") == parent_seed_digest:
                r_keys = parent_keys
            elif current_seed_digest is not None and rec.get("seed_digest") == current_seed_digest:
                r_keys = current_keys
            else:
                continue
            rec_rows = {
                r["claim_id"]: r for r in rec.get("claims", [])
                if isinstance(r, dict) and isinstance(r.get("claim_id"), str)
            }
            is_same_round = (
                current_seed_digest is not None
                and rec.get("seed_digest") == current_seed_digest
                and rec.get("page_digest") == page_digest
            )
            if not is_same_round and isinstance(lin, dict):
                for adj in lin.get("adjudications", []):
                    if not isinstance(adj, dict):
                        continue
                    acid = adj.get("claim_id")
                    skey = r_keys.get(acid) if isinstance(acid, str) else None
                    if skey is not None and _valid_supported_adjudication(adj, author):
                        resolutions.setdefault(skey, []).append((rec_digest, adj))
            for r_cid, skey in sorted(r_keys.items()):
                if skey is None or (rec_digest, r_cid) in seen_ref or r_cid not in rec_rows:
                    continue
                rv, rby = _round_verdict(rec, r_cid, row=rec_rows[r_cid])
                if rv in NEGATIVE_VERDICTS and isinstance(rby, dict):
                    seen_ref.add((rec_digest, r_cid))
                    refusals.setdefault(skey, []).append((rec_digest, r_cid, rv, rby, rec_rows[r_cid]))

    result: dict[tuple, tuple[object, dict, dict]] = {}
    for skey, entries in refusals.items():
        res_list = resolutions.get(skey, [])
        open_entries = []
        for ref_d, ref_cid, rv, rby, r_row in entries:
            sig = {"verdict": rv, "judged_by": rby}
            resolved = any(
                adj.get("prior") == sig or adj.get("flipped") == sig or ref_d in ancestors(res_d)
                for res_d, adj in res_list
            )
            if not resolved:
                open_entries.append((ref_d, ref_cid, rv, rby, r_row))
        if not open_entries:
            continue
        # Prefer the latest refusal in any chain (not a strict ancestor of another open refusal).
        open_digests = {e[0] for e in open_entries}
        superseded = {anc for d in open_digests for anc in ancestors(d) if anc != d}
        latest = [e for e in open_entries if e[0] not in superseded] or open_entries
        latest.sort(key=lambda e: (e[0], e[1]))
        _, _, rv, rby, r_row = latest[-1]
        result[skey] = (rv, rby, r_row)
    return result


def _last_statement_verdict(
    committed: dict[str, dict], cid: str, skey: tuple | None, *,
    row: dict | None, by: dict | None, verdicts: dict,
    unresolved_refusals: dict[tuple, tuple[object, dict, dict]],
) -> tuple[object, dict | None, dict | None, bool]:
    """Answer 'what was last said about this statement, and by whom?'.

    Returns (verdict, judged_by, row, from_external_refusal). Checks the parent chain across
    intervening UNREADABLE rounds and unclear adjudications first, then any unresolved committed
    refusal matching the same statement content (text, class, sources).
    """
    verdict: object = None
    resolved_by: dict | None = None
    resolved_row: dict | None = row
    if row is not None and by is not None:
        verdict, resolved_by = _resolve_prior_verdict(committed, cid, row, by, verdicts)
    if verdict not in NEGATIVE_VERDICTS and skey is not None and skey in unresolved_refusals:
        ref_v, ref_by, ref_row = unresolved_refusals[skey]
        return ref_v, ref_by, ref_row, True
    return verdict, resolved_by, resolved_row, False


def _verify_committed_carried(
    root: Path, record: dict, *, revision: str = "HEAD", base: dict | None = None,
    page: str | None = None,
) -> None:
    """Verify carried verdicts against committed review blobs; already-accepted ledger receipts vouch for their own answers."""
    lin = record.get("lineage")
    carried = lin.get("carried") if isinstance(lin, dict) else None
    if not isinstance(carried, list) or not carried:
        return
    accepted_receipts = _committed_accepted_receipts(root, page, revision=revision, base=base)
    if _matches_accepted_receipt(record, accepted_receipts):
        return
    committed = _committed_review_records(root, revision, base=base, accepted_receipts=accepted_receipts)
    for proof in carried:
        require(isinstance(proof, dict), "malformed carried proof")
        cid = proof.get("claim_id")
        pvd = proof.get("prior_verdicts_digest")
        require(isinstance(pvd, str) and pvd in committed,
                f"carried claim {cid} references an uncommitted prior verdict record")
        prior_obj = committed[pvd]
        prior_claims = {
            row["claim_id"]: row for row in prior_obj.get("claims", [])
            if isinstance(row, dict) and isinstance(row.get("claim_id"), str)
        }
        require(cid in prior_claims and prior_claims[cid].get("verdict") == proof.get("verdict"),
                f"carried claim {cid} differs from its committed prior verdict record")
        accepted_carry = _is_accepted_receipt_carry(
            committed, prior_obj, cid, accepted_receipts=accepted_receipts,
            verdicts_is_accepted=(pvd in accepted_receipts),
        )
        if "prior_packet_digest" in proof:
            ppd = proof.get("prior_packet_digest")
            require(isinstance(ppd, str) and re.fullmatch(r"sha256:[0-9a-f]{64}", ppd) is not None,
                    f"carried claim {cid} names a packet that is not committed")
            require(_has_committed_judging_packet(committed, prior_obj, cid, ppd, proof.get("verdict")),
                    f"carried claim {cid} names a packet that is not committed")
        else:
            require(accepted_carry, f"carried claim {cid} names a packet that is not committed")


def census_families(root: Path, verdicts: dict, *, revision: str = "HEAD", base: dict | None = None) -> set[str]:
    """The families whose omission census covers this set's page; an empty name stands for one no record proves.

    Batch 1's verifier takes the census. A changed-text census relies on the parent set's census for the rest of
    the page, so follow the recorded digests back to the last whole-page census.
    """
    families = set()
    review_blobs: dict[str, bytes] | None = None
    while True:
        by = verdicts["run"]["batches"][0]["verifier"] if is_mixed_round(verdicts) else verdicts["verifier"]
        families.add(family(by["family"]))
        inherited = verdicts.get("lineage") or {}
        if inherited.get("census_scope", "page") == "page":
            return families
        wanted = inherited.get("prior_verdicts_digest")
        if base is not None and wanted == base["receipt_digest"]:
            verdicts = base["receipt"]
            revision = base["commit"]
            review_blobs = None
            continue
        if revision == "HEAD":
            for path in (root / REVIEW_DIR).glob("*.json"):
                raw = path.read_bytes()
                if digest(raw) == wanted:
                    verdicts = json.loads(raw)
                    break
            else:
                return families | {""}
        else:
            if review_blobs is None:
                review_blobs = _review_blobs_at(root, revision)
            if wanted in review_blobs:
                loaded = json.loads(review_blobs[wanted])
                if not isinstance(loaded, dict):
                    return families | {""}
                verdicts = loaded
            else:
                return families | {""}


def lineage(root: Path, data: dict, page_raw: bytes, prior_seed: Path | None, prior_verdicts: Path | None,
            requested, full_census: bool = False, *, base: dict | None = None,
            current_sources: dict | None = None, current_seed_digest: str | None = None) -> dict:
    """Select claims to re-verify and prove every carried verdict against the parent inventory."""
    parent = data["parent"]
    require(isinstance(parent, dict) and set(parent) == {"seed_digest", "page_digest"}, "invalid parent inventory record")
    chained = base is not None and parent["seed_digest"] != base["seed_digest"]
    if base is not None and not chained:
        prior_raw = base["seed_raw"]
        if prior_seed is not None:
            require(prior_seed.read_bytes() == prior_raw, "prior seed differs from the accepted base seed")
        require(digest(prior_raw) == parent["seed_digest"], "prior seed digest does not match the parent inventory digest")
        prior = base["seed"]
        prior_page = base["page_raw"]
        require(digest(prior_page) == "sha256:" + prior["page_sha256"] == parent["page_digest"], "parent page digest mismatch")
    else:
        require(prior_seed is not None and prior_verdicts is not None,
                "chained correction seed declares an earlier repair round as parent; pass --prior-seed and its committed --prior-verdicts")
        prior_raw = prior_seed.read_bytes()
        require(digest(prior_raw) == parent["seed_digest"], "prior seed digest does not match the parent inventory digest")
        prior = json.loads(prior_raw)
        require(prior.get("module_path") == data["module_path"], "parent inventory belongs to another page")
        if chained:
            require("correction" in prior, "parent seed of a chained correction must be an earlier correction seed")
        try:
            prior_page = git(root, "cat-file", "blob", prior["page_blob"])
        except subprocess.CalledProcessError as exc:
            raise ValueError("parent page object is missing from this repository; fetch the commit that holds it") from exc
        require(digest(prior_page) == "sha256:" + prior["page_sha256"] == parent["page_digest"], "parent page digest mismatch")
    now, before = claim_bindings(data, page_raw), claim_bindings(prior, prior_page)
    requested = sorted(requested) if isinstance(requested, (list, tuple)) else None
    require(requested is not None and len(set(requested)) == len(requested) and all(cid in now for cid in requested), "re-verification request names an unknown or duplicate claim")
    page_text = page_raw.decode()
    texts = [claim["claim_text"] for claim in data["claims"]]
    removed = sorted(set(before) - set(now))
    for cid in removed:
        text = before[cid]["bound"]["claim_text"]
        require(text not in page_text or any(text in other for other in texts), f"removed claim {cid} is still on the page and no current claim covers it")
    affected = changed_context(prior_page.decode().splitlines(), page_text.splitlines())
    ranges = []
    for number, flag in enumerate(affected, 1):
        if flag and ranges and ranges[-1]["line_end"] == number - 1:
            ranges[-1]["line_end"] = number
        elif flag:
            ranges.append({"line_start": number, "line_end": number})
    page_digest = digest(page_raw)
    result = {
        "parent_seed_digest": parent["seed_digest"], "parent_page_digest": parent["page_digest"],
        "prior_verdicts_digest": None, "census_scope": "page", "changed_ranges": ranges,
        "removed_claim_ids": removed, "requested": requested, "reverified": [], "carried": [], "prior_rows": {},
    }
    if base is not None and not chained:
        if prior_verdicts is not None:
            verdicts_raw = committed_review(root, prior_verdicts, revision=base["commit"])
            verdicts = json.loads(verdicts_raw)
            require(isinstance(verdicts, dict), "prior verdict set must be a JSON object")
            require(_verdicts_match_base_receipt(verdicts, base["receipt"]),
                    "prior verdict set does not match the accepted base receipt")
        else:
            verdicts_raw, verdicts = _receipt_as_verdicts(base["receipt"])
        census_revision = base["commit"]
    else:
        verdicts_raw = committed_review(root, prior_verdicts)
        verdicts = json.loads(verdicts_raw)
        census_revision = "HEAD"
        if chained:
            prior_base_digest = (verdicts.get("lineage") or {}).get("correction", {}).get("base_receipt_digest")
            require(prior_base_digest == base["receipt_digest"],
                    "prior verdict set does not belong to the same accepted base receipt")
    require(verdicts.get("schema") == VERIFIER_SCHEMA and verdicts.get("seed_digest") == parent["seed_digest"]
            and verdicts.get("page_digest") == parent["page_digest"], "prior verdict set is not bound to the parent inventory")
    if "packet_digest" in verdicts:
        require(isinstance(verdicts["packet_digest"], str)
                and re.fullmatch(r"sha256:[0-9a-f]{64}", verdicts["packet_digest"]) is not None,
                "prior verdict set has malformed packet_digest")
    old_policy, new_policy = prior.get("guidance_policy"), data.get("guidance_policy")
    require(data.get("parent_guidance_policy") == old_policy == verdicts.get("guidance_policy"),
            "prior guidance policy does not match the parent seed and verdict set")
    guidance_round = old_policy is not None or new_policy is not None
    require((old_policy is not None) == any(author_class(c) == GUIDANCE_CLASS for c in prior["claims"]),
            "prior guidance policy and claim classes disagree")
    run = verdicts.get("run")
    require(isinstance(run, dict) and run.get("status") == "complete"
            and isinstance(run.get("identity"), str) and bool(run["identity"].strip()), "prior verifier run incomplete")
    if is_mixed_round(verdicts):
        check_mixed_round(verdicts, prior["author"])
    else:
        prior_verifier = identity(verdicts["verifier"])
        require(model_family(prior_verifier["identity"]) == prior_verifier["family"],
                f"prior verifier records family {prior_verifier['family']} for a {model_family(prior_verifier['identity'])} model")
        require(prior_verifier["family"] != family(prior["author"]["family"]), "prior verifier family equals its author family")
    author = family(data["author"]["family"])
    censused = not census_families(root, verdicts, revision=census_revision, base=base) & {author, ""}
    rows = {row["claim_id"]: row for row in verdicts["claims"]}
    require(len(rows) == len(verdicts["claims"]) and set(rows) == set(before),
            "prior verdict set does not cover the parent inventory")
    verdicts_is_base = base is not None and not chained
    prior_adjudications = set()
    if "lineage" in verdicts:
        flips = _open_flips(verdicts["lineage"], rows)
        require(not flips, f"prior verdict set has unadjudicated verdict flips {flips}; adjudicate them before using it as a parent")
        prior_adjudications = {entry["claim_id"] for entry in verdicts["lineage"]["adjudications"]}
        if not verdicts_is_base and any(isinstance(p, dict) and "prior_packet_digest" in p for p in verdicts["lineage"].get("carried", [])):
            _verify_committed_carried(root, verdicts, revision=census_revision, base=base, page=data["module_path"])
    judged = _provenance(verdicts, prior["claims"])
    require(set(judged) == set(rows), "prior verdict set lacks judging provenance for some claims")
    accepted_receipts = _committed_accepted_receipts(root, data["module_path"], revision=census_revision, base=base)
    committed = _committed_review_records(
        root, census_revision, base=base, accepted_receipts=accepted_receipts, include_head=True,
    )
    verdicts_digest = digest(verdicts_raw)
    committed.setdefault(verdicts_digest, verdicts)
    prior_packets = _prior_packets(verdicts)
    claims_by_id = {claim["claim_id"]: claim for claim in data["claims"]}
    resolved_sources = current_sources if current_sources is not None else data["sources"]
    current_keys = {cid: _statement_key(claim, resolved_sources) for cid, claim in claims_by_id.items()}
    unresolved_refusals = _unresolved_statement_refusals(
        committed, prior=prior, verdicts=verdicts, verdicts_digest=verdicts_digest,
        rows=rows, judged=judged, parent_seed_digest=parent["seed_digest"],
        current_keys=current_keys, current_seed_digest=current_seed_digest,
        page_digest=page_digest, guidance_policy=new_policy, author=author, base=base,
    )
    prior_lines = prior_page.decode().splitlines()
    current_lines = page_text.splitlines()
    line_map = _line_shifts(prior_lines, current_lines)
    policy_changed = old_policy != new_policy
    result.update(prior_verdicts_digest=verdicts_digest, census_scope="changed" if verdicts.get("coverage_complete") is True and censused
                  and not full_census and not policy_changed else "page")
    if guidance_round:
        result["guidance_policy_transition"] = {"previous": old_policy, "current": new_policy}
    for cid, binding in now.items():
        old, row, by = before.get(cid), rows.get(cid), judged.get(cid)
        skey = current_keys.get(cid)
        start, end = binding["span"]
        entry = {"claim_id": cid}
        if old is None:
            reason = "added"
        elif old["bound"].get("claim_class", FACTUAL_CLASS) != binding["bound"].get("claim_class", FACTUAL_CLASS):
            reason = "claim_class_changed"
        elif policy_changed:
            reason = "guidance_policy_changed"
        elif old["bound"]["sources"] != binding["bound"]["sources"]:
            reason = "source_changed"
        elif old["claim_digest"] != binding["claim_digest"]:
            reason = "touched"
        elif by["family"] == author:
            reason = "prior_not_independent"
        else:
            prior_verdict, prior_by, _, from_external_refusal = _last_statement_verdict(
                committed, cid, skey, row=row, by=by, verdicts=verdicts, unresolved_refusals=unresolved_refusals,
            )
            result["prior_rows"][cid] = {
                "claim_digest": binding["claim_digest"], "row": row,
                "judged_by": prior_by, "prior_verdict": prior_verdict,
            }
            entry["prior_verdict"] = prior_verdict
            eff_verdict = _effective_verdict(row)
            rebound_row = row
            if eff_verdict not in POLARITY:
                reason = "prior_unreadable"
            elif from_external_refusal:
                reason = "prior_refused"
            elif guidance_round and (cid in prior_adjudications or prior_verdict != "SUPPORTED"
                                     or eff_verdict != "SUPPORTED"):
                reason = "prior_disputed"
            else:
                reason = None
                if (guidance_round
                        and verifier_class(row, old["bound"].get("claim_class", FACTUAL_CLASS), old_policy) == GUIDANCE_CLASS):
                    rebound_label = _rebind_advice_label(row.get("advice_label"), prior_lines, current_lines, line_map, affected)
                    if rebound_label is None:
                        reason = "guidance_label_changed"
                    elif rebound_label != row.get("advice_label"):
                        rebound_row = {**row, "advice_label": rebound_label}
                if reason is None and not _prior_quotes_valid(claims_by_id[cid], row, resolved_sources, page_digest, old_policy):
                    reason = "quote_missing"
                elif reason is None and any(affected[start - 1:end]):
                    reason = "affected"
                elif reason is None and cid in requested:
                    reason = "requested"
                elif reason is None:
                    ppd = prior_packets.get(cid)
                    accepted_carry = _is_accepted_receipt_carry(
                        committed, verdicts, cid, accepted_receipts=accepted_receipts,
                        verdicts_is_accepted=verdicts_is_base,
                    )
                    committed_ppd = None
                    if ppd is not None and _has_committed_judging_packet(committed, verdicts, cid, ppd, row["verdict"]):
                        committed_ppd = ppd
                    elif not accepted_carry:
                        reason = "prior_packet_uncommitted"
                if reason is None:
                    if rebound_row is not row:
                        result["prior_rows"][cid]["row"] = rebound_row
                    carried_entry = {
                        "claim_id": cid, "verdict": row["verdict"],
                        "prior_verdicts_digest": verdicts_digest, "prior_run": run["identity"],
                        "prior_claim_digest": old["claim_digest"], "claim_digest": binding["claim_digest"],
                        "prior_page_digest": parent["page_digest"], "page_digest": page_digest, "judged_by": by,
                    }
                    if committed_ppd is not None:
                        carried_entry["prior_packet_digest"] = committed_ppd
                    result["carried"].append(carried_entry)
        if reason:
            if "prior_verdict" not in entry:
                ref_v, ref_by, ref_row, from_external_refusal = _last_statement_verdict(
                    committed, cid, skey, row=None, by=None, verdicts=verdicts, unresolved_refusals=unresolved_refusals,
                )
                if from_external_refusal and ref_by is not None and ref_row is not None:
                    result["prior_rows"][cid] = {
                        "claim_digest": binding["claim_digest"], "row": ref_row,
                        "judged_by": ref_by, "prior_verdict": ref_v,
                    }
                    entry["prior_verdict"] = ref_v
            result["reverified"].append({**entry, "reason": reason})
    require(bool(result["reverified"] or removed) or page_digest != parent["page_digest"], "nothing changed since the parent inventory; keep the parent seed and its receipt")
    return result


class BatchRefusal(ValueError):
    def __init__(self, code: str, detail: str, *, retryable: bool = True):
        super().__init__(detail)
        self.code = code
        self.retryable = retryable


def batch_packet(packet_path: Path, parent_task: str, batch: int | None, adjudicate: str | None = None) -> dict:
    raw = packet_path.read_bytes()
    if adjudicate is not None:
        return _adjudication_packet(json.loads(raw), digest(raw), parent_task, adjudicate)
    return _batch_packet(json.loads(raw), digest(raw), parent_task, batch)


def _batch_plan(current: dict) -> list[list[dict]]:
    """Fresh packets batch every claim; fix-round packets batch only re-verified claims."""
    lineage = current.get("lineage")
    claims = current["claims"]
    if lineage is not None:
        wanted = {entry["claim_id"] for entry in lineage["reverified"]}
        claims = [claim for claim in claims if claim["claim_id"] in wanted]
    plan = [claims[index:index + MAX_BATCH_CLAIMS] for index in range(0, len(claims), MAX_BATCH_CLAIMS)]
    # A fix round with nothing to re-verify still needs batch 1 for the changed-text census.
    return plan or [[]]


def _subpacket(current: dict, packet_digest: str, parent_task: str, selected: list[dict]) -> dict:
    require(current.get("schema") == "kubedojo.source_packet.v1", "invalid packet schema")
    require(bool(parent_task.strip()), "parent dispatch task is required")
    refs = {ref for claim in selected for ref in claim["candidate_source_refs"]}
    # Prior judgments and the author's coverage waivers never reach a verifier: its judgment stays blind to them.
    return {
        **{key: value for key, value in current.items() if key not in ("lineage", "coverage_waivers", "line_coverage")},
        "packet_digest": packet_digest, "parent_task": parent_task,
        "claims": [{key: value for key, value in claim.items() if key != "stating_lines"} for claim in selected],
        "sources": {key: source for key, source in current["sources"].items() if key in refs},
    }


def _batch_packet(current: dict, packet_digest: str, parent_task: str, batch: int) -> dict:
    plan = _batch_plan(current)
    require(type(batch) is int and 1 <= batch <= len(plan), f"batch index must be between 1 and {len(plan)}")
    selected = plan[batch - 1]
    lineage = current.get("lineage")
    # The census lists this batch's own claims too: a claim missing from it reads as an uncovered statement.
    census = [
        {**{key: claim[key] for key in ("claim_id", "line_start", "line_end", "claim_text")},
         **({"claim_class": GUIDANCE_CLASS, "premises": claim["premises"]} if author_class(claim) == GUIDANCE_CLASS else {})}
        for claim in current["claims"]
    ] if batch == 1 else []
    if lineage is None:
        scope = {}
        census_text = "In batch 1, use the whole-page census to also report material omissions."
    else:
        scope = {key: lineage[key] for key in ("census_scope", "changed_ranges")}
        census_text = (
            "In batch 1, use the census to report material omissions: with census_scope "
            "\"changed\", check every line in changed_ranges, because an earlier complete "
            "run censused the unchanged text; with census_scope \"page\", check the whole page."
        )
    guidance = "guidance_policy" in current
    guidance_census = GUIDANCE_CENSUS if guidance or (lineage and "guidance_policy_transition" in lineage) else ""
    return {
        **_subpacket(current, packet_digest, parent_task, selected),
        "schema": "kubedojo.source_batch_packet.v1",
        "batch": batch,
        "batch_count": len(plan),
        "census": census,
        **scope,
        "instructions": (
            "Return one JSON object with the documented batch verdict schema. Judge only "
            f"the selected claims; assess each in full page context. {census_text} "
            "Keep quotes, locators and rationales concise but sufficient. Reply in at most "
            f"{MAX_BATCH_REPLY_BYTES} UTF-8 bytes. Never infer support from matching text."
        ) + REDACTION_QUOTE_RULE + (GUIDANCE_INSTRUCTIONS if guidance else "") + guidance_census
        + (LAB_INSTRUCTIONS if any(claim["kind"] == "lab_run" for claim in selected) else ""),
    }


def _adjudication_packet(current: dict, packet_digest: str, parent_task: str, claim_id: str) -> dict:
    lineage = current.get("lineage")
    require(lineage is not None, "adjudication requires a fix-round packet built with --prior-verdicts")
    require(claim_id in lineage["prior_rows"] and any(entry["claim_id"] == claim_id for entry in lineage["reverified"]),
            "only a re-verified claim with an independent prior verdict can be adjudicated")
    selected = [claim for claim in current["claims"] if claim["claim_id"] == claim_id]
    return {
        **_subpacket(current, packet_digest, parent_task, selected),
        "schema": ADJUDICATION_PACKET_SCHEMA,
        "batch": 0,
        "adjudicate": claim_id,
        "census": [],
        "instructions": (
            "Two independent verifiers disagreed about the selected claim. Decide it "
            "yourself from its captured candidate sources in full page context. Return one "
            "JSON object with the documented batch verdict schema, batch 0, the adjudicate "
            "claim ID copied, exactly one judgment and an empty omissions array. Reply in at "
            f"most {MAX_BATCH_REPLY_BYTES} UTF-8 bytes. Never infer support from matching text."
        ) + REDACTION_QUOTE_RULE + (GUIDANCE_INSTRUCTIONS if "guidance_policy" in current else "")
        + (LAB_INSTRUCTIONS if selected[0]["kind"] == "lab_run" else ""),
    }


def _is_flip(before: object, after: object) -> bool:
    return before in POLARITY and after in POLARITY and POLARITY[before] != POLARITY[after]


# Runs under the machinery interpreter: argv is the dispatched model and the model the provider attested, if any.
CATALOG_QUERY = """
import json, sys
from lu_machinery.review import model_catalog as mc
model, executed = sys.argv[1:]
catalog = mc.load_model_catalog()
model_id = mc.resolve_catalog_model_id(model, catalog)
print(json.dumps({
    "family": catalog["models"][model_id]["family"] if model_id else None,
    "executed": not executed or mc.runtime_model_matches_requested(model, executed, catalog)
                or mc.resolve_catalog_model_id(executed, catalog) == model_id,
    "refusal": mc.activity_role_refusal(model, "review", catalog),
}))
"""


def require_proven(condition: bool, detail: str) -> None:
    if not condition:
        raise BatchRefusal("provenance_refused", detail, retryable=False)


def _machinery(label: str, *args: str) -> dict:
    """Read one JSON object from the installed machinery release."""
    runtime = os.environ.get("LU_PYTHON", "")
    require_proven(Path(runtime).is_absolute(), f"{label}: LU_PYTHON must name the installed machinery interpreter")
    try:
        done = subprocess.run([runtime, "-I", *args], check=False, capture_output=True, timeout=60)
        answer = json.loads(done.stdout) if done.returncode == 0 else None
    except (OSError, subprocess.SubprocessError, ValueError) as exc:
        raise BatchRefusal("provenance_refused", f"{label}: could not read machinery's answer", retryable=False) from exc
    require_proven(isinstance(answer, dict), f"{label}: machinery has no settled record or catalog answer for this batch")
    return answer


def _prove_verifier(record: dict, label: str, result: bytes, claimed: str) -> None:
    """Refuse an attempt whose model or family differs from the dispatcher's own record and the model catalog.

    The attempt file is the caller's. Only the dispatcher knows which model a task ran, and only the catalog
    says which family that model belongs to and whether it may review.
    """
    trusted = _machinery(label, "-m", "lu_machinery.dispatch", "wait", f"--run-nonce={record['run_nonce']}",
                         "--timeout=15", "--", record["task_id"])
    model = trusted.get("model")
    expected = {**{key: record.get(key) for key in ("task_id", "run_nonce", "status", "model")},
                "result_sha256": hashlib.sha256(result).hexdigest()}
    # A relay serves only the caller's own children and can leave the parent out. A full record leaves it out only
    # when the run had no parent.
    if "parent_task_id" in trusted or "schema_version" in trusted:
        expected["parent_task_id"] = record.get("parent_task_id")
    differs = sorted(key for key, value in expected.items() if trusted.get(key) != value)
    require_proven(not differs, f"{label} differs from the dispatcher's record in {', '.join(differs)}")
    # Codex reports no model, so its record names the pin it was launched with. False means a missing or mixed report.
    attested = trusted.get("resolved_model_known")
    require_proven(attested is not False, f"{label}: the dispatcher could not attest the executed model")
    executed = str(trusted.get("resolved_model") or "") if attested else ""
    known = _machinery(label, "-c", CATALOG_QUERY, model, executed)
    require_proven(known["family"] is not None, f"{label}: model {model!r} is not in the model catalog")
    require_proven(known["executed"] is True, f"{label} ran {executed!r}, not the dispatched model {model!r}")
    require_proven(known["refusal"] is None, f"{label}: {known['refusal']}")
    require_proven(known["family"] == claimed, f"{label} names family {claimed}, but {model!r} belongs to {known['family']}")


def _adoption_proof(record: dict, label: str, parent_task: str, result: bytes, resume: dict) -> dict:
    """Ask machinery to verify retained bytes against the original round's launch bindings."""
    runtime = os.environ.get("LU_PYTHON", "")
    if not Path(runtime).is_absolute():
        raise BatchRefusal("lineage_refused", f"{label}: LU_PYTHON must name the installed machinery interpreter",
                           retryable=False)
    task, nonce = record["task_id"], record["run_nonce"]
    args = {
        "task-id": task, "run-nonce": nonce, "adopting-turn": parent_task,
        "adopting-run-nonce": resume["adopting_run_nonce"], "stream": resume["stream"],
        "repository": "kube-dojo/kube-dojo.github.io", "target-sha": resume["target_sha"],
        "prompt-sha256": resume["prompt_sha256"][task], "result-sha256": hashlib.sha256(result).hexdigest(),
    }
    command = [runtime, "-I", "-m", "lu_machinery.dispatcher.lineage"]
    for key, value in args.items():
        command.extend((f"--{key}", value))
    try:
        checked = subprocess.run(command, check=False, capture_output=True, timeout=30)
        if checked.returncode:
            refusal = re.fullmatch(rb"lineage_refused: ([a-z_]+)\n?", checked.stderr)
            reason = refusal[1].decode() if refusal else "verifier unavailable or returned an error"
            raise BatchRefusal("lineage_refused", f"{label}: {reason}", retryable=False)
        proof = json.loads(checked.stdout)
        original = {"task_id": record.get("parent_task_id"), "run_nonce": record.get("parent_run_nonce")}
        expected = {
            "schema": "lu.dispatch.lineage-proof.v1",
            "original_parent": original,
            "child": {"task_id": task, "run_nonce": nonce},
            "adopting_turn": {"task_id": parent_task, "run_nonce": resume["adopting_run_nonce"]},
            **{key.replace("-", "_"): args[key] for key in ("stream", "repository", "target-sha", "prompt-sha256", "result-sha256")},
        }
        if (not proof["handoffs"] or original["task_id"] == parent_task
                or any(proof[key] != value for key, value in expected.items())):
            raise BatchRefusal("lineage_refused", f"{label}: proof does not match the retained parent or launch bindings",
                               retryable=False)
    except (OSError, subprocess.SubprocessError, KeyError, TypeError, json.JSONDecodeError, UnicodeError) as exc:
        raise BatchRefusal("lineage_refused", f"{label}: could not read machinery's proof", retryable=False) from exc
    return proof


def _settled_reply(attempt: dict, label: str, expected: dict, task_ids: set, author_family: str,
                   resume: dict | None = None):
    """Validate one settled dispatch and its reply; refusal codes separate route failures from evidence."""
    record = attempt.get("dispatch")
    if not isinstance(record, dict):
        raise BatchRefusal("invalid_dispatch_binding", f"{label} requires the dispatcher wait record")
    status = record.get("status")
    if status == "failed":
        raise BatchRefusal("provider_exit", f"{label}: {record.get('error') or status}")
    if status in ("timeout", "rate_limited", "cancelled", "crashed", "no_deliverable"):
        raise BatchRefusal("dispatch_" + status, f"{label}: {status}")
    if status != "done":
        raise BatchRefusal("invalid_dispatch_status", f"{label}: {status}")
    result = record.get("result")
    if record.get("result_unavailable") or not isinstance(result, str):
        raise BatchRefusal("reply_unreadable", f"{label}: {record.get('result_unavailable') or 'no result'}")
    raw_result = result.encode("utf-8")
    if len(raw_result) > MAX_BATCH_REPLY_BYTES:
        raise BatchRefusal("reply_too_long", f"{label} exceeds {MAX_BATCH_REPLY_BYTES} UTF-8 bytes")
    try:
        reply = json.loads(result)
    except (ValueError, RecursionError) as exc:
        raise BatchRefusal("reply_unreadable", f"{label} requires valid JSON: {exc}") from exc
    if not isinstance(reply, dict):
        raise BatchRefusal("reply_unreadable", f"{label} requires a JSON object")
    task = record.get("task_id")
    nonce = record.get("run_nonce")
    if not isinstance(task, str) or not task.strip() or task in task_ids or not isinstance(nonce, str) or not nonce.strip():
        raise BatchRefusal("invalid_dispatch_binding", f"{label} requires its parent, unique task and nonce")
    parent_task = expected["parent_task"]
    proof = None
    if resume is not None and task in resume["prompt_sha256"]:
        proof = _adoption_proof(record, label, parent_task, raw_result, resume)
        parent_task = proof["original_parent"]["task_id"]
    if record.get("parent_task_id") != parent_task:
        raise BatchRefusal("invalid_dispatch_binding", f"{label} requires its parent, unique task and nonce")
    timing = {key: record.get(key) for key in ("started_at", "finished_at", "duration_s")}
    duration = timing["duration_s"]
    if (any(value is not None and not (isinstance(value, str) and value.strip()) for value in (timing["started_at"], timing["finished_at"]))
            or not (duration is None or (type(duration) in (int, float) and duration >= 0))):
        raise BatchRefusal("invalid_dispatch_binding", f"{label} has malformed timing")
    fields = ("page_digest", "seed_digest", "packet_digest", "batch",
              *(key for key in ("adjudicate", "guidance_policy") if key in expected))
    if (reply.get("schema") != BATCH_SCHEMA or type(reply.get("batch")) is not int
            or reply.get("parent_task") != parent_task
            or any(reply.get(key) != expected[key] for key in fields)):
        raise BatchRefusal("invalid_reply_binding", f"{label} schema or binding mismatch")
    claims = reply.get("claims")
    if not isinstance(claims, list) or not all(isinstance(row, dict) for row in claims):
        raise BatchRefusal("invalid_reply_schema", f"{label} claims must be an array of objects")
    ids = [row.get("claim_id") for row in claims]
    if not all(isinstance(value, str) for value in ids):
        raise BatchRefusal("invalid_reply_schema", f"{label} claim IDs must be strings")
    if sorted(ids) != sorted(row["claim_id"] for row in expected["claims"]):
        raise BatchRefusal("claim_coverage", f"{label} is missing, duplicating or adding claim IDs")
    declarations = {claim["claim_id"]: claim for claim in expected["claims"]}
    for row in claims:
        if (row.get("verdict") not in ("SUPPORTED", "UNSUPPORTED", "CONTRADICTED", "UNREADABLE")
                or not isinstance(row.get("rationale"), str) or not row["rationale"].strip()):
            raise BatchRefusal("invalid_reply_schema", f"{label} has a malformed judgment")
        try:
            declaration = declarations[row["claim_id"]]
            kind = verifier_class(row, author_class(declaration), expected.get("guidance_policy"))
            if kind == GUIDANCE_CLASS:
                require_lab(declaration["kind"] != "lab_run", "scope_mismatch", "lab_run cannot be reclassified as guidance")
                validate_guidance_judgment(declaration, row, expected["sources"],
                                           expected["page_digest"], expected["page_text"], accepting=False)
            elif declaration["kind"] == "lab_run" and row["verdict"] == "SUPPORTED":
                lab_judgment(declaration, row, expected["sources"])
        except (GuidanceRefusal, LabRunRefusal) as exc:
            raise BatchRefusal(exc.code, f"{label}: {exc}") from exc
    omissions = reply.get("omissions")
    if (not isinstance(omissions, list) or any(not isinstance(item, str) or not item.strip() for item in omissions)
            or (expected["batch"] != 1 and omissions)):
        raise BatchRefusal("invalid_reply_schema", f"{label} has an invalid omissions list")
    try:
        verifier = identity({"identity": record["model"], "family": attempt["family"]})
    except (ValueError, KeyError, TypeError, AttributeError) as exc:
        raise BatchRefusal("invalid_dispatch_binding", f"{label}: {exc}") from exc
    if verifier["family"] == author_family:
        raise BatchRefusal("invalid_dispatch_binding", f"{label} verifier matches the author's family")
    _prove_verifier(record, label, raw_result, verifier["family"])
    task_ids.add(task)
    provenance = {"task": task, "run_nonce": nonce, "timing": timing}
    if proof is not None:
        provenance["dispatch_lineage"] = proof
    return verifier, claims, omissions, provenance


def merge_batches(packet_path: Path, parent_task: str, attempts: list[dict], *, resume: dict | None = None) -> dict:
    """Validate successful replies and assemble one page-wide verdict."""
    if resume is not None:
        prompts = resume.get("prompt_sha256")
        scalars = {"adopting_run_nonce": r"[0-9a-f]{32}", "stream": r"epic:[0-9]+", "target_sha": r"[0-9a-f]{40}"}
        if (set(resume) != {*scalars, "prompt_sha256"}
                or not all(isinstance(resume[key], str) and re.fullmatch(pattern, resume[key])
                           for key, pattern in scalars.items())
                or not isinstance(prompts, dict) or not prompts
                or not all(isinstance(value, str) and re.fullmatch(r"[0-9a-f]{64}", value) for value in prompts.values())):
            raise BatchRefusal("lineage_refused", "invalid --resume-batches launch bindings", retryable=False)
    raw = packet_path.read_bytes()
    current = json.loads(raw)
    packet_digest = digest(raw)
    first = _batch_packet(current, packet_digest, parent_task, 1)
    author = first["author"]["family"]
    lineage = current.get("lineage")
    replies, decisions, task_ids = {}, {}, set()
    for attempt in attempts:
        if isinstance(attempt, dict) and "adjudicate" in attempt:
            cid = attempt["adjudicate"]
            if not isinstance(cid, str) or cid in decisions:
                raise BatchRefusal("invalid_adjudication", f"unexpected or duplicate adjudication {cid}", retryable=False)
            try:
                expected = _adjudication_packet(current, packet_digest, parent_task, cid)
            except ValueError as exc:
                raise BatchRefusal("invalid_adjudication", f"adjudication {cid}: {exc}", retryable=False) from exc
            decisions[cid] = _settled_reply(attempt, f"adjudication {cid}", expected, task_ids, author)
            continue
        batch = attempt.get("batch") if isinstance(attempt, dict) else None
        if type(batch) is not int or not 1 <= batch <= first["batch_count"] or batch in replies:
            raise BatchRefusal("invalid_batch", f"unexpected or duplicate batch {batch}")
        expected = _batch_packet(current, packet_digest, parent_task, batch)
        replies[batch] = _settled_reply(attempt, f"batch {batch}", expected, task_ids, author, resume)
    missing = sorted(set(range(1, first["batch_count"] + 1)) - replies.keys())
    if missing:
        raise BatchRefusal("missing_batches", f"missing batches: {missing}")
    ordered = [replies[index] for index in range(1, first["batch_count"] + 1)]
    verifier = ordered[0][0]
    mixed = any(entry[0] != verifier for entry in ordered)
    batches = [
        {"batch": index, **provenance, "verifier": entry_verifier, "claim_ids": [row["claim_id"] for row in claims]}
        for index, (entry_verifier, claims, _, provenance) in enumerate(ordered, 1)
    ]
    merged = {
        "schema": VERIFIER_SCHEMA,
        **{key: first[key] for key in ("page_digest", "seed_digest", "packet_digest")},
        # A mixed round has no summary verifier: run.batches is the only record of who judged.
        **({} if mixed else {"verifier": verifier}),
        "coverage_complete": not ordered[0][2],
        "omissions": ordered[0][2],
        "run": {"identity": parent_task, "status": "complete", **({"format": MIXED_ROUND} if mixed else {}), "batches": batches},
        "claims": [row for entry in ordered for row in entry[1]],
    }
    if "guidance_policy" in first:
        merged["guidance_policy"] = first["guidance_policy"]
    if lineage is None:
        return merged
    judged = {}
    for entry, (_, claims, _, provenance) in zip(batches, ordered):
        by = {**entry["verifier"], "run": parent_task, "task": provenance["task"], "run_nonce": provenance["run_nonce"]}
        judged.update({row["claim_id"]: (row, by) for row in claims})
    adjudications = []
    for cid, (decider, claims, _, provenance) in sorted(decisions.items()):
        prior = lineage["prior_rows"][cid]
        row, flipped_by = judged[cid]
        prior_verdict = prior.get("prior_verdict", _effective_verdict(prior["row"]))
        if not _is_flip(prior_verdict, _effective_verdict(row)):
            raise BatchRefusal("invalid_adjudication", f"claim {cid} has no verdict flip to adjudicate", retryable=False)
        if decider["family"] in (author, flipped_by["family"]):
            raise BatchRefusal("invalid_adjudication", f"adjudication {cid} must come from a family other than the author and the flipping verifier", retryable=False)
        by = {**decider, "run": parent_task, "task": provenance["task"], "run_nonce": provenance["run_nonce"], "timing": provenance["timing"]}
        adjudications.append({
            "claim_id": cid, "claim_digest": prior["claim_digest"],
            "prior": {"verdict": prior_verdict, "judged_by": prior["judged_by"]},
            "flipped": {"verdict": _effective_verdict(row), "judged_by": flipped_by},
            "decision": {"verdict": _effective_verdict(claims[0]), "judged_by": by},
        })
        judged[cid] = (claims[0], by)
    carried = {proof["claim_id"] for proof in lineage["carried"]}
    merged["claims"] = [
        lineage["prior_rows"][claim["claim_id"]]["row"] if claim["claim_id"] in carried else judged[claim["claim_id"]][0]
        for claim in current["claims"]
    ]
    merged["lineage"] = {**{key: value for key, value in lineage.items() if key != "prior_rows"}, "adjudications": adjudications}
    return merged


def check_lineage(current: dict, verdicts: dict, *, allow_guidance_bindings: bool = False) -> dict:
    """Recheck every rebind proof and refuse unadjudicated flips at an unchanged claim digest."""
    lineage, recorded = current["lineage"], verdicts.get("lineage")
    require(isinstance(recorded, dict) and isinstance(recorded.get("adjudications"), list), "fix-round verdicts lack their lineage record")
    expected = {key: value for key, value in lineage.items() if key != "prior_rows"}
    ignored = {"adjudications", *(("guidance",) if allow_guidance_bindings else ())}
    require({key: value for key, value in recorded.items() if key not in ignored} == expected,
            "carry proofs or re-verification set differ from the rebuilt lineage")
    rows = {row.get("claim_id"): row for row in verdicts["claims"] if isinstance(row, dict)}
    for proof in lineage["carried"]:
        require(rows.get(proof["claim_id"]) == lineage["prior_rows"][proof["claim_id"]]["row"], f"carried claim {proof['claim_id']} differs from its prior verdict")
    reverified = {entry["claim_id"] for entry in lineage["reverified"]}
    author = current["author"]["family"]
    adjudicated = set()
    for record in recorded["adjudications"]:
        try:
            cid = record["claim_id"]
            prior = lineage["prior_rows"][cid]
            prior_verdict = prior.get("prior_verdict", _effective_verdict(prior["row"]))
            require(cid in reverified and cid not in adjudicated, "adjudication names a claim that was not re-verified, or twice")
            require(record["claim_digest"] == prior["claim_digest"] and record["prior"] == {"verdict": prior_verdict, "judged_by": prior["judged_by"]}, "adjudication does not match the prior verdict")
            require(_is_flip(prior_verdict, record["flipped"]["verdict"]), "adjudication has no verdict flip")
            decider = family(record["decision"]["judged_by"]["family"])
            require(decider not in (author, family(record["flipped"]["judged_by"]["family"])), "adjudicator family equals the author or the flipping verifier")
            require(_effective_verdict(rows[cid]) == record["decision"]["verdict"], "claim verdict differs from its adjudication")
        except (KeyError, TypeError, AttributeError) as exc:
            raise ValueError(f"malformed adjudication record: {exc}") from exc
        adjudicated.add(cid)
    flips = _open_flips(recorded, rows)
    if flips:
        raise BatchRefusal("verdict_flip", f"claims {flips} changed verdict at an unchanged claim digest; record a second-family adjudication", retryable=False)
    return recorded


def check_verifiers(record: dict, current: dict) -> dict:
    """Require independent judges; return the receipt's summary verifier, which a mixed round does not have."""
    if not is_mixed_round(record):
        verifier = identity(record["verifier"])
        require(verifier["family"] != current["author"]["family"], "verifier family equals author family")
        return {"verifier": verifier}
    try:
        check_mixed_round(record, current["author"])
        plan = [sorted(claim["claim_id"] for claim in batch)
                for batch in _batch_plan({**current, "lineage": record.get("lineage")})]
    except (KeyError, TypeError, AttributeError) as exc:
        raise RoundRefusal("run_batches_invalid", f"malformed mixed-round record: {exc}") from exc
    require_round([sorted(entry["claim_ids"]) for entry in record["run"]["batches"]] == plan,
                  "run_batches_invalid", "batches differ from the packet's batch plan")
    return {}


def validate_judgments(current: dict, judgments: list) -> None:
    wanted = {c["claim_id"]: c for c in current["claims"]}
    ids = [c["claim_id"] for c in judgments]
    if len(ids) != len(set(ids)) or set(ids) != set(wanted):
        raise BatchRefusal("claim_coverage", "missing, extra or duplicate claim id")
    # Report refusals before unclear answers so a retryable UNREADABLE never hides a refusal in the same batch.
    for judgment in judgments:
        verdict = judgment.get("verdict")
        if verdict not in ("SUPPORTED", "UNREADABLE"):
            raise BatchRefusal(
                "claim_verdict", f"claim {judgment['claim_id']} is not SUPPORTED ({verdict})",
                retryable=False,
            )
    has_premise_refusal = any(_effective_verdict(j) in NEGATIVE_VERDICTS for j in judgments)
    for judgment in judgments:
        if judgment.get("verdict") != "SUPPORTED":
            raise BatchRefusal(
                "claim_verdict", f"claim {judgment['claim_id']} is not SUPPORTED ({judgment.get('verdict')})",
                retryable=not has_premise_refusal,
            )
        try:
            claim = wanted[judgment["claim_id"]]
            kind = verifier_class(judgment, author_class(claim), current.get("guidance_policy"))
            if claim["kind"] == "lab_run":
                require_lab(kind == FACTUAL_CLASS, "scope_mismatch", "lab_run cannot be reclassified as guidance")
                lab_judgment(claim, judgment, current["sources"])
            elif kind == FACTUAL_CLASS:
                validate_positive_evidence(judgment, claim["candidate_source_refs"], current["sources"])
        except (GuidanceRefusal, LabRunRefusal):
            raise
        except (ValueError, KeyError, TypeError, AttributeError) as exc:
            raise BatchRefusal("invalid_claim_evidence", f"claim {judgment['claim_id']}: {exc}") from exc


def verify_retained(sources: dict, captures_dir: Path | None) -> None:
    """Rebuild every external source from its retained raw capture; re-derive recorded redactions.

    The redaction record is trusted only after the pinned scanner, run on the text extracted from
    the raw bytes, reports exactly the recorded spans; seed offsets alone never authorize an edit.
    """
    external = {uri: source for uri, source in sources.items() if uri.startswith("https://")}
    if not external:
        return
    require(captures_dir is not None, "raw-byte verification requires retained capture --captures-dir")
    rebuilt = {uri: compact_source(read_json(capture_path(captures_dir, source))) for uri, source in external.items()}
    redacted = [uri for uri, source in external.items() if "redactions" in source]
    for uri in redacted:
        recorded = external[uri]["redactions"]["scanner"]
        require(recorded == SCANNER, f"seed redactions were derived with {recorded}; re-derivation uses {SCANNER}, so reseed with it")
    rebuilt.update(redact_sources({uri: rebuilt[uri] for uri in redacted}))
    for uri, source in external.items():
        require(rebuilt[uri] == source, "seed redactions differ from their re-derivation from the retained raw capture"
                if uri in redacted else "retained capture differs from seed")


def receipt(root: Path, seed_path: Path, packet_path: Path, verdicts: dict, captures_dir: Path | None = None,
            prior_seed: Path | None = None, prior_verdicts: Path | None = None, *, editorial: dict | None = None,
            accepted_base_ref: str | None = None, requested: list[str] | tuple = ()) -> dict:
    packet_raw = packet_path.read_bytes()
    recorded_packet = json.loads(packet_raw)
    packet_lineage = recorded_packet.get("lineage", {}) if isinstance(recorded_packet, dict) else {}
    packet_requested = packet_lineage.get("requested", [])
    require(isinstance(packet_requested, list), "packet lineage requested must be a list")
    effective_requested = sorted(set(packet_requested) | set(requested)) if requested else packet_requested
    current = packet(root, seed_path, prior_seed, prior_verdicts, effective_requested,
                     packet_lineage.get("census_scope") == "page", check_coverage=False,
                     accepted_base_ref=accepted_base_ref)
    require(recorded_packet == current, "verifier packet is stale")
    require(verdicts.get("schema") == VERIFIER_SCHEMA, "invalid verifier-output schema")
    for field in ("page_digest", "seed_digest"):
        require(verdicts.get(field) == current[field], f"{field} is stale")
    if verdicts.get("guidance_policy") != current.get("guidance_policy"):
        raise GuidanceRefusal("guidance_policy_invalid", "verdicts do not bind the packet's guidance policy")
    require(verdicts.get("packet_digest") == digest(packet_raw), "packet digest is stale")
    summary = check_verifiers(verdicts, current)
    guidance_round = "guidance_policy" in current or "guidance_policy_transition" in packet_lineage
    if verdicts.get("coverage_complete") is not True or (guidance_round and verdicts.get("omissions") != []):
        raise BatchRefusal("material_omissions", "verifier found omitted or unreviewed material claims", retryable=False)
    run = verdicts["run"]
    require(isinstance(run, dict) and run.get("status") == "complete" and isinstance(run.get("identity"), str) and bool(run["identity"].strip()), "verifier run incomplete")
    wanted = {c["claim_id"]: c for c in current["claims"]}
    judgments = verdicts["claims"]
    ids = [c["claim_id"] for c in judgments]
    if "lineage" in current:
        recorded_lineage = check_lineage(current, verdicts)
    else:
        require("lineage" not in verdicts, "verdicts carry a lineage record but the packet has none")
    validate_judgments(current, judgments)
    bindings = guidance_bindings(current, judgments, editorial, page_digest=current["page_digest"],
                                 page_text=current["page_text"])
    base = None
    if "correction" in current.get("lineage", {}):
        base = accepted_base(root, current["page"], accepted_base_ref)
        _, reread_sources = correction_sources(current, base["seed"], judgments, base_seed_digest=base["seed_digest"])
        verify_retained(reread_sources, captures_dir)
    else:
        verify_retained(current["sources"], captures_dir)
    result = {
        "schema": SCHEMA, "schema_version": 1, "disposition": "applicable",
        "page_digest": current["page_digest"], "seed_digest": current["seed_digest"],
        "packet_digest": verdicts["packet_digest"],
        "coverage": {"material_claim_ids": list(wanted), "reviewed_claim_ids": ids, "uncovered_claim_ids": []},
        "claims": judgments, "author": current["author"], **summary, "run": run,
    }
    if "lineage" in current:
        result["lineage"] = recorded_lineage
        _verify_committed_carried(root, result, base=base, page=current["page"])
    if "guidance_policy" in current:
        result.update(guidance_policy=current["guidance_policy"], guidance=bindings)
        if editorial is not None:
            result["editorial"] = editorial
    if "lineage" in result and "guidance_policy_transition" in recorded_lineage:
        result["lineage"] = {**recorded_lineage, "guidance": bindings}
    seed_raw = seed_path.read_bytes()
    seed_data = json.loads(seed_raw)
    if "lab_runs" in seed_data:
        require_lab(digest(seed_raw) == current["seed_digest"], "bindings_invalid", "seed changed before hosted verification")
        result["lab_run"] = lab_bindings(seed_data, judgments, current["page_digest"])
        verify_lab_runs(root, seed_data)
    evaluation = bind_source_acceptance(result, page_bytes=current["page_text"].encode(), seed_bytes=seed_raw,
                                        reviews_dir=root / REVIEW_DIR)
    if not evaluation["accepted"] and evaluation["reasons"][0].startswith("lab_run_"):
        reason = evaluation["reasons"][0].removeprefix("lab_run_")
        raise LabRunRefusal(reason, "receipt lab evidence could not be rebound")
    require(evaluation["accepted"], ", ".join(evaluation["reasons"]))
    return result


def check(root: Path, seed_path: Path, candidate: dict, captures_dir: Path | None = None, *,
          accepted_base_ref: str | None = None, prior_seed: Path | None = None,
          prior_verdicts: Path | None = None, requested: list[str] | tuple = ()) -> dict:
    """Overlay candidate in a temporary copy of live ledger bytes; never edit it.

    Redacted source text is accepted only after re-derivation from the retained raw captures.
    For a small correction of an accepted lesson, rebuild the lineage independently from the
    accepted base revision and verify only the sources of re-verified claims against captures_dir.
    """
    seed_raw = seed_path.read_bytes()
    current, data, raw = _inventory(root, seed_path)
    if "line_dispositions" in data:
        require_line_coverage(root, data, raw)
    candidate_lineage = candidate.get("lineage")
    is_correction = "correction" in data or (isinstance(candidate_lineage, dict) and "correction" in candidate_lineage)
    correction_summary = None
    if is_correction:
        require(accepted_base_ref is not None,
                "correction seed or receipt requires --accepted-base so check rebuilds the lineage itself")
        require("correction" in data and "parent" in data, "correction receipt requires a correction seed")
        require(isinstance(candidate_lineage, dict) and "correction" in candidate_lineage,
                "correction seed requires a correction receipt lineage")
        require(isinstance(candidate.get("claims"), list), "receipt claims must be a list")
        recorded_requested = candidate_lineage.get("requested")
        require(isinstance(recorded_requested, list) and all(isinstance(cid, str) for cid in recorded_requested),
                "correction receipt lineage has invalid requested list")
        effective_requested = sorted(set(recorded_requested) | set(requested))
        full_census = candidate_lineage.get("census_scope") == "page"
        base, kept_sources, reread_sources = _attach_correction_lineage(
            root, current, data, raw, accepted_base_ref,
            prior_seed=prior_seed, prior_verdicts=prior_verdicts, requested=effective_requested,
            full_census=full_census, judgments=candidate["claims"],
        )
        check_lineage(current, candidate, allow_guidance_bindings=True)
        _verify_committed_carried(root, candidate, base=base, page=data["module_path"])
        run_block = candidate.get("run")
        if not is_mixed_round(candidate) and isinstance(run_block, dict) and "batches" in run_block:
            batches = run_block["batches"]
            require(isinstance(batches, list) and bool(batches), "run.batches must be a non-empty list")
            if any(isinstance(entry, dict) and "claim_ids" in entry for entry in batches):
                require(all(isinstance(entry, dict) and isinstance(entry.get("claim_ids"), list) for entry in batches),
                        "malformed run.batches entries")
                plan = [sorted(claim["claim_id"] for claim in batch) for batch in _batch_plan(current)]
                require([sorted(entry["claim_ids"]) for entry in batches] == plan,
                        "batches differ from the rebuilt batch plan")
        retained_scope = reread_sources
        correction_summary = {
            "reverified_claims": len(current["lineage"]["reverified"]),
            "carried_claims": len(current["lineage"]["carried"]),
            "reread_sources": len(reread_sources),
            "kept_sources": len(kept_sources),
            "reread_external_sources": sum(1 for uri in reread_sources if uri.startswith("https://")),
            "kept_external_sources": sum(1 for uri in kept_sources if uri.startswith("https://")),
        }
    else:
        require(accepted_base_ref is None and prior_seed is None and prior_verdicts is None and not requested,
                "--accepted-base, --prior-seed, --prior-verdicts and --reverify on check require a correction seed")
        _verify_committed_carried(root, candidate, page=data["module_path"])
        retained_scope = current["sources"]
    redacted = any("redactions" in source for source in retained_scope.values())
    require(captures_dir is not None or not redacted,
            "seed has redacted source text; pass --captures-dir so check re-derives the redactions from the retained raw captures")
    if captures_dir is not None:
        verify_retained(retained_scope, captures_dir)
    validate_judgments(current, candidate["claims"])
    if "lab_runs" in data:
        require_lab(digest(seed_raw) == current["seed_digest"], "bindings_invalid", "seed changed before hosted verification")
        try:
            verify_lab_runs(root, data)
        except LabRunRefusal as exc:
            return {"schema": SCHEMA, "accepted": False, "reasons": [exc.code]}
    require(identity(candidate["author"]) == current["author"], "receipt author differs from seed")
    check_verifiers(candidate, current)
    page = data["module_path"]
    relative = page.removeprefix("src/content/docs/")
    ledger_raw = (root / "docs/content-upgrade/page-reviews.json").read_bytes()
    ledger = json.loads(ledger_raw)
    row = _ledger_row(ledger, relative)
    row["source_acceptance"] = candidate
    with tempfile.TemporaryDirectory(prefix="kubedojo-source-check-") as tmp:
        overlay = Path(tmp)
        (overlay / REVIEW_DIR.parent).mkdir(parents=True)
        (overlay / "docs/citation-seeds").mkdir()
        (overlay / "docs/content-upgrade/page-reviews.json").write_text(json.dumps(ledger))
        name = Path(relative).with_suffix("").as_posix().replace("/", "-") + ".json"
        (overlay / "docs/citation-seeds" / name).write_bytes(seed_raw)
        result = bind_page(overlay, relative, raw, reviews_dir=root / REVIEW_DIR)
    result["live_ledger_digest"] = digest(ledger_raw)
    result["raw_byte_verification"] = (
        "performed against the retained captures, including redaction re-derivation" if captures_dir is not None
        else "not performed; requires retained capture files and receipt rebuild with --captures-dir"
    )
    if correction_summary is not None:
        result["correction"] = correction_summary
    if "lab_runs" in data and result["accepted"]:
        result["lab_run_verification"] = "verified against the GitHub workflow run, attempt, job and retained observation"
    return result


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo-root", type=Path, default=ROOT)
    commands = parser.add_subparsers(dest="command", required=True)
    cap = commands.add_parser("capture", help="Capture an allowlisted https source with the existing fetcher")
    cap.add_argument("url")
    cap.add_argument("--output", required=True, type=Path)
    make_seed = commands.add_parser("seed", help=(
        "Bind author claim proposals and candidate snapshots to committed page bytes. Captured text "
        f"is redacted where {SCANNER} (set {SCANNER_SETTING}) reports a value; any other finding refuses the seed"))
    make_seed.add_argument("--page", required=True)
    make_seed.add_argument("--claims", type=Path, required=True)
    make_seed.add_argument("--output", type=Path, required=True)
    make_seed.add_argument("--captures-dir", type=Path, help="Uncommitted verifier evidence directory for retained raw captures")
    make_seed.add_argument("--parent-seed", type=Path, help="Previous seed of this page; records the parent inventory for a fix round")
    make_seed.add_argument("--dispositions", type=Path, help="Committed line decisions under docs/content-upgrade/reviews/")
    make_seed.add_argument("--accepted-base", help="Trusted base Git revision holding the accepted lesson, seed and receipt (small correction)")
    make_seed.add_argument("--allowed-lines", action="append", default=[], metavar="SPEC",
                           help="1-based line numbers or START-END ranges on the accepted page permitted to differ (repeatable, comma-separated)")
    coverage = commands.add_parser("coverage", help="Print line coverage and missing retained candidates without building a packet")
    coverage.add_argument("--seed", type=Path, required=True)
    for name in ("batch", "merge-batches"):
        sub = commands.add_parser(name)
        sub.add_argument("--packet", required=True, type=Path, help="Original page packet JSON")
        sub.add_argument("--parent-task", required=True, help="Active parent dispatch task ID")
        sub.add_argument("--output", required=True, type=Path, help="New JSON file for the command's output")
        if name == "batch":
            selector = sub.add_mutually_exclusive_group(required=True)
            selector.add_argument("--batch", type=int, help="One-based verifier batch index")
            selector.add_argument("--adjudicate", metavar="CLAIM_ID", help="Single-claim packet for a second-family adjudication of a verdict flip")
        else:
            sub.add_argument("--attempt", required=True, action="append", type=Path, help="One retained dispatch result per batch, repeatable")
    for name, help_text in (("packet", ("Emit full page, claim spans and captured source text for independent review; refuses "
                                        "with candidate_coverage_gap a claim with a cited link or code literal missing "
                                        "from its candidates, unless the seed's coverage_waivers waive it")), ("receipt","Ingest independent verifier JSON; refuse any incomplete, negative or stale result"), ("check", "Run bind_page on a candidate over live ledger bytes without changing the ledger")):
        sub = commands.add_parser(name, help=help_text)
        sub.add_argument("--seed", type=Path, required=True)
        sub.add_argument("--accepted-base", help="Trusted base Git revision holding the accepted lesson, seed and receipt (small correction)")
        sub.add_argument("--prior-verdicts", type=Path, help="Committed complete verdict set of the parent inventory (fix round or small correction)")
        sub.add_argument("--reverify", action="append", default=[], metavar="CLAIM_ID", help="Also re-verify this unchanged claim (repeatable); use when a change could affect it")
        if name in ("packet", "receipt", "check"):
            sub.add_argument("--prior-seed", type=Path, help="Parent seed named by --seed's parent inventory (fix round or chained correction)")
        if name == "packet":
            sub.add_argument("--full-census", action="store_true", help="Census the whole page for omissions; use when a change could affect text outside its context")
        if name == "receipt":
            sub.add_argument("--captures-dir", type=Path, help="Retained raw capture evidence, required for external sources")
            sub.add_argument("--editorial", type=Path, help="Independent editorial approval for guidance claims on this page digest")
            sub.add_argument("--packet", type=Path, required=True)
            input_group = sub.add_mutually_exclusive_group(required=True)
            input_group.add_argument("--verdicts", type=Path, help="Previously recorded page-wide verdict of one verifier")
            input_group.add_argument("--attempt", action="append", type=Path, help="One retained dispatch result per batch")
            sub.add_argument("--parent-task", help="Required when ingesting batch attempts")
        if name == "check":
            sub.add_argument("--receipt", type=Path, required=True)
            sub.add_argument("--captures-dir", type=Path, help="Retained raw capture evidence; required when the seed has redacted source text")
        else:
            sub.add_argument("--output", type=Path, required=True)
    for name in ("merge-batches", "receipt"):
        commands.choices[name].add_argument(
            "--resume-batches", type=Path,
            help=("Read-only lineage check for retained predecessor batches. JSON fields: adopting_run_nonce, stream, target_sha "
                  "and prompt_sha256 (predecessor task ID to original prompt SHA-256). See source-receipt-procedure.md."),
        )
    args = parser.parse_args(argv)
    try:
        root = args.repo_root.resolve()
        if args.command == "coverage":
            print(json.dumps(read_coverage(root, args.seed)))
            return 0
        if args.command == "check":
            result = check(root, args.seed, read_json(args.receipt), args.captures_dir,
                           accepted_base_ref=args.accepted_base, prior_seed=args.prior_seed,
                           prior_verdicts=args.prior_verdicts, requested=args.reverify)
            print(json.dumps(result))
            return 0 if result["accepted"] else 1
        if args.command == "capture":
            result = capture(args.url)
        elif args.command == "seed":
            result = seed(root, args.page, read_json(args.claims), args.captures_dir, args.parent_seed,
                          dispositions=args.dispositions, accepted_base_ref=args.accepted_base,
                          allowed_lines=args.allowed_lines)
        elif args.command == "packet":
            result = packet(root, args.seed, args.prior_seed, args.prior_verdicts, args.reverify, args.full_census,
                            accepted_base_ref=args.accepted_base)
        elif args.command == "batch":
            result = batch_packet(args.packet, args.parent_task, args.batch, args.adjudicate)
        elif args.command == "merge-batches":
            resume = read_json(args.resume_batches) if args.resume_batches else None
            result = merge_batches(args.packet, args.parent_task, [read_json(path) for path in args.attempt], resume=resume)
        else:
            review_output(root, args.output)
            if args.attempt:
                require(bool(args.parent_task), "--parent-task is required with --attempt")
                resume = read_json(args.resume_batches) if args.resume_batches else None
                verdicts = merge_batches(args.packet, args.parent_task, [read_json(path) for path in args.attempt], resume=resume)
            else:
                require(args.parent_task is None, "--parent-task requires --attempt")
                require(args.resume_batches is None, "--resume-batches requires --attempt")
                verdicts = read_json(args.verdicts)
                require_round(not is_mixed_round(verdicts), "mixed_verdicts",
                              "a mixed round needs its --attempt files, so that every batch's origin is proven again")
            editorial = read_json(args.editorial) if args.editorial else None
            result = receipt(root, args.seed, args.packet, verdicts, args.captures_dir, args.prior_seed, args.prior_verdicts,
                             editorial=editorial, accepted_base_ref=args.accepted_base, requested=args.reverify)
        write_json(args.output, result, scan_secrets=args.command == "seed")
        print(json.dumps({"command": args.command, "claims": len(result.get("claims", [])), "sources": len(result.get("sources", {})), "output": args.output.as_posix()}))
        return 0
    except BatchRefusal as exc:
        parser.exit(1, json.dumps({"status": exc.code, "retryable": exc.retryable, "detail": str(exc)}) + "\n")
    except (GuidanceRefusal, LabRunRefusal, RoundRefusal) as exc:
        parser.exit(1, json.dumps({"status": exc.code, "retryable": False, "detail": str(exc)}) + "\n")
    except (OSError, ValueError, KeyError, TypeError, AttributeError, binascii.Error, BadZipFile, subprocess.SubprocessError) as exc:
        parser.exit(1, f"refused: {exc}\n")


if __name__ == "__main__":
    raise SystemExit(main())
