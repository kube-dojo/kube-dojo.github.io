"""Fail-closed fixtures for #2310. Prove the validator, not real source support."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from scripts.quality.source_acceptance import (
    SCHEMA,
    SCHEMA_VERSION,
    _digest,
    bind_source_acceptance,
    evaluate_source_acceptance,
    recheck_held_publication,
    recheck_pr_head,
)

PAGE, SEED, SNAP = "sha256:" + "a" * 64, "sha256:" + "b" * 64, "sha256:" + "c" * 64


def _valid(**changes: object) -> dict[str, object]:
    receipt: dict[str, object] = {
        "schema": SCHEMA, "schema_version": SCHEMA_VERSION,
        "page_digest": PAGE, "seed_digest": SEED, "disposition": "applicable",
        "coverage": {"material_claim_ids": ["C001"], "reviewed_claim_ids": ["C001"], "uncovered_claim_ids": []},
        "claims": [{"claim_id": "C001", "verdict": "SUPPORTED",
                    "source": {"retrieval_uri": "https://example.test/src", "snapshot_digest": SNAP}}],
        "author": {"family": "openai"}, "verifier": {"identity": "agy", "family": "google"},
        "run": {"status": "complete", "identity": "verify-example-C001-000000Z"},
    }
    receipt.update(changes)
    return receipt


def _eval(receipt: object, **kwargs: object) -> dict[str, object]:
    args: dict[str, object] = {"page_digest": PAGE, "seed_digest": SEED, "seed_claim_ids": ("C001",)}
    args.update(kwargs)
    return evaluate_source_acceptance(receipt, **args)  # type: ignore[arg-type]


def _verdict(verdict: str) -> dict[str, object]:
    receipt = _valid()
    receipt["claims"][0]["verdict"] = verdict  # type: ignore[index]
    return receipt


def test_valid_complete_path_is_not_real_source_proof() -> None:
    assert _eval(_valid()) == {"schema": SCHEMA, "accepted": True, "reasons": []}


def test_frontmatter_and_injection_cannot_bypass() -> None:
    assert not _eval({"citations_verified": True, "source_acceptance": "accepted"})["accepted"]
    assert _eval(_valid(citations_verified=False))["accepted"]


@pytest.mark.parametrize(("receipt", "kwargs", "needle"), [
    (None, {}, "receipt_missing"),
    ("{", {}, "receipt_malformed"),
    ([], {}, "receipt_not_object"),
    (_valid(schema="other.v1"), {}, "schema_invalid"),
    (_valid(schema_version=2), {}, "schema_invalid"),
    (_valid(page_digest="sha256:" + "d" * 64), {}, "page_digest_stale"),
    (_valid(seed_digest="sha256:" + "d" * 64), {}, "seed_digest_stale"),
    (_valid(coverage={"material_claim_ids": [], "reviewed_claim_ids": [], "uncovered_claim_ids": []}), {}, "coverage_empty"),
    (_valid(claims=[]), {}, "coverage_empty"),
    (_valid(coverage={"material_claim_ids": ["C001"], "reviewed_claim_ids": [], "uncovered_claim_ids": ["C001"]}), {}, "coverage_incomplete"),
    (_verdict("UNSUPPORTED"), {}, "claim_verdict:UNSUPPORTED"),
    (_verdict("CONTRADICTED"), {}, "claim_verdict:CONTRADICTED"),
    (_verdict("UNREADABLE"), {}, "claim_verdict:UNREADABLE"),
    (_valid(run={"status": "failed", "identity": "run-1"}), {}, "run_status:failed"),
    (_valid(run={"status": "partial", "identity": "run-1"}), {}, "run_status:partial"),
    (_valid(author={"family": "google"}, verifier={"identity": "agy", "family": "google"}), {}, "reviewer_not_independent"),
    (_valid(verifier={"identity": "agy", "family": "unknown"}), {}, "reviewer_not_independent"),
    (_valid(disposition="not_applicable"), {}, "disposition_not_applicable"),
    (_valid(), {"seed_claim_ids": ("C001", "C002")}, "coverage_omitted"),
    ({"page_digest": PAGE, "disposition": "retain", "independent_statuses": {"technical_source": "pass"}}, {}, "schema_invalid"),
])
def test_fail_closed_adversarial_receipts(receipt: object, kwargs: dict[str, object], needle: str) -> None:
    result = _eval(receipt, **kwargs)
    assert result["accepted"] is False
    assert needle in result["reasons"]


def test_batch_verifier_that_the_summary_does_not_name_is_refused() -> None:
    """Defect class: a valid summary verifier that hides a batch judged by the author's own family."""
    batch = {"batch": 1, "task": "b1", "run_nonce": "n1", "claim_ids": ["C001"], "verifier": {"identity": "agy", "family": "google"}}
    run = {"status": "complete", "identity": "verify-example", "batches": [batch]}
    assert _eval(_valid(run=run))["accepted"]
    hidden = {**run, "batches": [{**batch, "verifier": {"identity": "gpt-verifier", "family": "openai"}}]}
    assert _eval(_valid(run=hidden))["reasons"] == ["run_batches_invalid"]


def test_bind_missing_stale_malformed_cannot_accept() -> None:
    page = b"page-bytes"
    seed = json.dumps({"claims": [{"claim_id": "C001"}]}).encode()
    bound = _valid(page_digest=_digest(page), seed_digest=_digest(seed))
    assert bind_source_acceptance(bound, page_bytes=page, seed_bytes=seed)["accepted"]
    assert "receipt_missing" in bind_source_acceptance(None, page_bytes=page, seed_bytes=seed)["reasons"]
    assert "page_digest_stale" in bind_source_acceptance(bound, page_bytes=b"other", seed_bytes=seed)["reasons"]
    assert "seed_malformed" in bind_source_acceptance(bound, page_bytes=page, seed_bytes=b"{")["reasons"]


@pytest.mark.parametrize("payload", [{}, {"claims": None}, {"claims": {}}, {"claims": False}, []])
def test_malformed_seed_shape_rejects_without_raising(payload) -> None:
    result = bind_source_acceptance(_valid(), page_bytes=b"page", seed_bytes=json.dumps(payload).encode())
    assert result["accepted"] is False and result["reasons"] == ["seed_malformed"]


@pytest.mark.parametrize("verdict", [[], {}, None, True])
def test_non_string_verdict_rejects_without_raising(verdict) -> None:
    receipt = _valid()
    receipt["claims"][0]["verdict"] = verdict
    result = _eval(receipt)
    assert result["accepted"] is False and result["reasons"] == ["schema_invalid"]


def test_pr_head_recheck_rejects_stale_page_and_seed() -> None:
    page, changed = b"page-at-review", b"page-at-pr-head"
    seed = json.dumps({"claims": [{"claim_id": "C001"}]}).encode()
    new_seed = json.dumps({"claims": [{"claim_id": "C001"}], "rev": 2}).encode()
    receipt = _valid(page_digest=_digest(page), seed_digest=_digest(seed))
    assert recheck_pr_head(receipt, pr_head_page_bytes=page, seed_bytes=seed)["accepted"]
    stale = recheck_pr_head(receipt, pr_head_page_bytes=changed, seed_bytes=seed)
    assert stale["accepted"] is False and "page_digest_stale" in stale["reasons"]
    seed_stale = recheck_pr_head(receipt, pr_head_page_bytes=page, seed_bytes=new_seed)
    assert seed_stale["accepted"] is False and "seed_digest_stale" in seed_stale["reasons"]
    missing = recheck_pr_head(receipt, pr_head_page_bytes=None, seed_bytes=seed)
    assert missing["accepted"] is False and "pr_head_bytes_missing" in missing["reasons"]
    empty = recheck_pr_head(receipt, pr_head_page_bytes=b"", seed_bytes=seed)
    assert empty["accepted"] is False and "pr_head_bytes_missing" in empty["reasons"]
    bypass = recheck_pr_head(
        {"citations_verified": True, "accepted": True},
        pr_head_page_bytes=changed, seed_bytes=seed,
    )
    assert bypass["accepted"] is False


def test_held_publication_recheck_uses_pr_head_bytes(tmp_path: Path) -> None:
    page_rel = "k8s/cka/module-1.1-alpha.md"
    page = tmp_path / "src/content/docs" / page_rel
    page.parent.mkdir(parents=True)
    reviewed = b"---\ncitations_verified: true\n---\nreviewed body\n"
    page.write_bytes(reviewed)
    seed = b'{"claims":[{"claim_id":"C001"}]}'
    (tmp_path / "docs/citation-seeds").mkdir(parents=True)
    (tmp_path / "docs/citation-seeds/k8s-cka-module-1.1-alpha.json").write_bytes(seed)
    ok = _valid(page_digest=_digest(reviewed), seed_digest=_digest(seed))
    ledger = tmp_path / "docs/content-upgrade/page-reviews.json"
    ledger.parent.mkdir(parents=True)
    ledger.write_text(json.dumps({"pages": [{"path": page_rel, "source_acceptance": ok}]}), encoding="utf-8")
    assert recheck_held_publication(tmp_path, page_rel, pr_head_page_bytes=reviewed)["accepted"]
    late = recheck_held_publication(tmp_path, page_rel, pr_head_page_bytes=reviewed + b"late\n")
    assert late["accepted"] is False and "page_digest_stale" in late["reasons"]
    assert "pr_head_bytes_missing" in recheck_held_publication(
        tmp_path, page_rel, pr_head_page_bytes=None,
    )["reasons"]


def test_readiness_source_accepted_fail_closed(tmp_path: Path) -> None:
    from tests.test_local_api import _init_repo, _seed_module, local_api

    _init_repo(tmp_path)
    _seed_module(tmp_path, "k8s/cka/module-1.1-alpha",
                 frontmatter={"revision_pending": False, "citations_verified": True})
    page = tmp_path / "src/content/docs/k8s/cka/module-1.1-alpha.md"
    seed = b'{"claims":[{"claim_id":"C001"}]}'
    (tmp_path / "docs/citation-seeds").mkdir(parents=True)
    (tmp_path / "docs/citation-seeds/k8s-cka-module-1.1-alpha.json").write_bytes(seed)
    ready = local_api.build_tracks_readiness(tmp_path)
    k8s = next(t for t in ready["tracks"] if t["slug"] == "k8s")
    cka = next(s for s in k8s["sections"] if s["slug"] == "cka")
    assert ready["totals"]["cleared"] == 1 and ready["totals"]["source_accepted"] == 0
    assert k8s["cleared"] == 1 and k8s["source_accepted"] == 0
    assert cka["cleared"] == 1 and cka["source_accepted"] == 0
    ledger = tmp_path / "docs/content-upgrade/page-reviews.json"
    ledger.parent.mkdir(parents=True, exist_ok=True)
    base = {"path": "k8s/cka/module-1.1-alpha.md", "page_digest": "0" * 64,
            "disposition": "retain", "reviewer_refs": ["r"], "evidence_refs": ["e"],
            "independent_statuses": {"technical_source": "pass"}}
    ledger.write_text(json.dumps({"pages": [base]}), encoding="utf-8")
    assert local_api.build_tracks_readiness(tmp_path)["totals"]["source_accepted"] == 0
    stale = _valid(page_digest=_digest(page.read_bytes()), seed_digest=_digest(seed))
    stale["page_digest"] = "sha256:" + "d" * 64
    ledger.write_text(json.dumps({"pages": [{**base, "source_acceptance": stale}]}), encoding="utf-8")
    assert local_api.build_tracks_readiness(tmp_path)["totals"]["source_accepted"] == 0
    ok = _valid(page_digest=_digest(page.read_bytes()), seed_digest=_digest(seed))
    ledger.write_text(json.dumps({"pages": [{**base, "source_acceptance": ok}]}), encoding="utf-8")
    ready = local_api.build_tracks_readiness(tmp_path)
    k8s = next(t for t in ready["tracks"] if t["slug"] == "k8s")
    cka = next(s for s in k8s["sections"] if s["slug"] == "cka")
    assert ready["totals"]["source_accepted"] == 1
    assert k8s["source_accepted"] == 1 and cka["source_accepted"] == 1
    page.write_bytes(page.read_bytes() + b"\nlate pr-head change\n")
    assert local_api.build_tracks_readiness(tmp_path)["totals"]["source_accepted"] == 0
    first = local_api._v_docs_frontmatter(tmp_path)
    ledger.write_text(json.dumps({"pages": [base]}), encoding="utf-8")
    assert first != local_api._v_docs_frontmatter(tmp_path)


def test_readiness_source_accepted_section_track_isolation(tmp_path: Path) -> None:
    from tests.test_local_api import _init_repo, _seed_module, local_api

    _init_repo(tmp_path)
    _seed_module(tmp_path, "k8s/cka/module-1.1-alpha",
                 frontmatter={"revision_pending": False, "citations_verified": True})
    _seed_module(tmp_path, "k8s/ckad/module-2.1-beta",
                 frontmatter={"revision_pending": False, "citations_verified": True})
    page = tmp_path / "src/content/docs/k8s/cka/module-1.1-alpha.md"
    seed = b'{"claims":[{"claim_id":"C001"}]}'
    (tmp_path / "docs/citation-seeds").mkdir(parents=True)
    (tmp_path / "docs/citation-seeds/k8s-cka-module-1.1-alpha.json").write_bytes(seed)
    ledger = tmp_path / "docs/content-upgrade/page-reviews.json"
    ledger.parent.mkdir(parents=True, exist_ok=True)
    base = {"path": "k8s/cka/module-1.1-alpha.md", "page_digest": "0" * 64,
            "disposition": "retain", "reviewer_refs": ["r"], "evidence_refs": ["e"],
            "independent_statuses": {"technical_source": "pass"}}
    ok = _valid(page_digest=_digest(page.read_bytes()), seed_digest=_digest(seed))
    ledger.write_text(json.dumps({"pages": [{**base, "source_acceptance": ok}]}), encoding="utf-8")
    ready = local_api.build_tracks_readiness(tmp_path)
    k8s = next(t for t in ready["tracks"] if t["slug"] == "k8s")
    cka = next(s for s in k8s["sections"] if s["slug"] == "cka")
    ckad = next(s for s in k8s["sections"] if s["slug"] == "ckad")
    assert ready["totals"]["cleared"] == 2 and ready["totals"]["source_accepted"] == 1
    assert k8s["cleared"] == 2 and k8s["source_accepted"] == 1
    assert cka["cleared"] == 1 and cka["source_accepted"] == 1
    assert ckad["cleared"] == 1 and ckad["source_accepted"] == 0


LESSON_PATH = "src/content/docs/k8s/cka/part2-workloads-scheduling/module-2.1-pods.md"
WRITERS = [{"task": "kd-write-1", "run_nonce": "nonce-write-1"}]


def _same_company_receipt(**changes: object) -> dict[str, object]:
    batch = {
        "batch": 1, "task": "kd-verify-1", "run_nonce": "nonce-verify-1",
        "claim_ids": ["C001"], "verifier": {"identity": "gemini-4-neon-high", "family": "google"},
    }
    receipt = _valid(
        same_company_rule="owner-2027-01-02",
        writer_tasks=WRITERS,
        author={"identity": "gemini-4-neon-high", "family": "google"},
        verifier={"identity": "gemini-4-neon-high", "family": "google"},
        run={"status": "complete", "identity": "verify-lesson", "batches": [batch]},
    )
    receipt.update(changes)
    return receipt


def test_same_company_lesson_rule_accepts_fresh_worker_and_adjudication() -> None:
    """Same company and another fresh worker with the field is accepted on a lesson page."""
    assert _eval(_same_company_receipt(), page_path=LESSON_PATH)["accepted"] is True
    # Adjudication by a third fresh worker of the same company that gave neither answer passes.
    prior_by = {"identity": "gemini-4-neon-high", "family": "google", "task": "kd-v1", "run_nonce": "nonce-v1"}
    flipped_by = {"identity": "gemini-4-neon-high", "family": "google", "task": "kd-v2", "run_nonce": "nonce-v2"}
    decider_by = {"identity": "gemini-4-neon-high", "family": "google", "task": "kd-v3", "run_nonce": "nonce-v3"}
    lineage = {
        "carried": [],
        "reverified": [{"claim_id": "C001", "reason": "affected"}],
        "adjudications": [{
            "claim_id": "C001",
            "prior": {"verdict": "UNSUPPORTED", "judged_by": prior_by},
            "flipped": {"verdict": "SUPPORTED", "judged_by": flipped_by},
            "decision": {"verdict": "SUPPORTED", "judged_by": decider_by},
        }],
    }
    assert _eval(_same_company_receipt(lineage=lineage), page_path=LESSON_PATH)["accepted"] is True
    # Refused if the adjudicator is the writer, prior verifier, or flipping verifier.
    for reused in (
        {"identity": "gemini-4-neon-high", "family": "google", "task": "kd-write-1", "run_nonce": "nonce-fresh"},
        prior_by,
        flipped_by,
    ):
        bad = {**lineage, "adjudications": [{**lineage["adjudications"][0], "decision": {"verdict": "SUPPORTED", "judged_by": reused}}]}
        assert _eval(_same_company_receipt(lineage=bad), page_path=LESSON_PATH)["reasons"] == ["reviewer_not_independent"]


@pytest.mark.parametrize(("fault", "changes", "page_path"), [
    ("without_field", {"same_company_rule": None}, LESSON_PATH),
    ("writer_same_task", {"run": {"status": "complete", "identity": "r", "batches": [
        {"batch": 1, "task": "kd-write-1", "run_nonce": "nonce-fresh", "claim_ids": ["C001"],
         "verifier": {"identity": "gemini-4-neon-high", "family": "google"}},
    ]}}, LESSON_PATH),
    ("writer_same_nonce", {"run": {"status": "complete", "identity": "r", "batches": [
        {"batch": 1, "task": "kd-fresh", "run_nonce": "nonce-write-1", "claim_ids": ["C001"],
         "verifier": {"identity": "gemini-4-neon-high", "family": "google"}},
    ]}}, LESSON_PATH),
    ("path_code", {}, "scripts/quality/source_acceptance.py"),
    ("path_workflow", {}, ".github/workflows/python-tests.yml"),
    ("path_lab_proof", {}, "scripts/labs/proofs/pilot.json"),
    ("path_site_page", {}, "src/content/docs/status.mdx"),
    ("path_missing", {}, None),
    ("writer_unknown_task", {"writer_tasks": [{"task": "unknown", "run_nonce": "nonce-write-1"}]}, LESSON_PATH),
    ("writer_unknown_nonce", {"writer_tasks": [{"task": "kd-write-1", "run_nonce": "unknown"}]}, LESSON_PATH),
    ("writer_empty", {"writer_tasks": []}, LESSON_PATH),
    ("writer_missing", {"writer_tasks": None}, LESSON_PATH),
    ("false_model_name", {"verifier": {"identity": "claude-opus-5-6", "family": "google"},
                          "run": {"status": "complete", "identity": "r", "batches": [
                              {"batch": 1, "task": "kd-verify-1", "run_nonce": "nonce-verify-1", "claim_ids": ["C001"],
                               "verifier": {"identity": "claude-opus-5-6", "family": "google"}}]}}, LESSON_PATH),
    ("unrecognized_model_name", {"verifier": {"identity": "mystery-model", "family": "google"},
                                 "run": {"status": "complete", "identity": "r", "batches": [
                                     {"batch": 1, "task": "kd-verify-1", "run_nonce": "nonce-verify-1", "claim_ids": ["C001"],
                                      "verifier": {"identity": "mystery-model", "family": "google"}}]}}, LESSON_PATH),
])
def test_same_company_lesson_rule_refuses_faults(fault: str, changes: dict[str, object], page_path: str | None) -> None:
    """Every rule boundary (missing field, writer itself, non-lesson path, unknown writer, false model) fails closed."""
    receipt = _same_company_receipt()
    for key, value in changes.items():
        if value is None:
            receipt.pop(key, None)
        else:
            receipt[key] = value
    if fault == "without_field":
        receipt.pop("writer_tasks", None)
    result = _eval(receipt, page_path=page_path)
    assert result["accepted"] is False
    assert result["reasons"] == ["reviewer_not_independent"], fault


def test_every_receipt_on_main_still_passes() -> None:
    """Existing receipts on main stay valid byte for byte."""
    from scripts.quality.source_acceptance import bind_page

    repo = Path(__file__).resolve().parent.parent
    ledger = json.loads((repo / "docs/content-upgrade/page-reviews.json").read_text(encoding="utf-8"))
    pages = ledger["pages"]
    rows = [dict(v, path=k) for k, v in pages.items()] if isinstance(pages, dict) else pages
    checked = 0
    for row in rows:
        if not isinstance(row, dict) or not row.get("source_acceptance"):
            continue
        page_file = repo / "src/content/docs" / row["path"]
        result = bind_page(repo, row["path"], page_file.read_bytes())
        assert result["accepted"] is True, f"{row['path']}: {result['reasons']}"
        checked += 1
    assert checked > 0
