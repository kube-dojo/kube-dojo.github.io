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


COMPACT_LESSON = "k8s/ckad/part0-environment/module-0.1-ckad-overview.md"
COMPACT_PROOF_PATH = "scripts/labs/proofs/ckad-0.1-ckad-overview.json"
COMPACT_RUN_URL = "https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/53286048107/job/165019768370"
COMPACT_EVIDENCE_URL = "https://github.com/kube-dojo/kube-dojo.github.io/pull/5401#issuecomment-1234567890"


def _compact_proof_bytes(page_rel: str, page_bytes: bytes) -> bytes:
    return json.dumps({
        "schema": "kubedojo-lab-proof/1",
        "page": f"src/content/docs/{page_rel}",
        "page_sha256": _digest(page_bytes).removeprefix("sha256:"),
        "section": "## Hands-On Exercise",
        "blocks": [{"n": 1, "run": "required", "statements": 2}],
    }).encode("utf-8")


def _compact(
    page_bytes: bytes = b"lesson-bytes",
    *,
    proof_bytes: bytes | None = None,
    exercise: dict[str, object] | None = None,
    **changes: object,
) -> dict[str, object]:
    if proof_bytes is None:
        proof_bytes = _compact_proof_bytes(COMPACT_LESSON, page_bytes)
    record: dict[str, object] = {
        "schema": "kubedojo.source_acceptance.v2",
        "schema_version": 2,
        "page_digest": _digest(page_bytes),
        "version_taught": "Kubernetes 1.35 (CKAD exam pin)",
        "sources": [
            "https://v1-35.docs.kubernetes.io/docs/concepts/workloads/pods/",
            "https://training.linuxfoundation.org/certification/certified-kubernetes-application-developer-ckad/",
        ],
        "author": {"model": "gpt-6.3-astra", "family": "openai"},
        "checks": [
            {"model": "gpt-6.3-astra", "checked": "Drafted CKAD 0.1 lesson and exercise commands."},
            {"model": "gemini-4-neon-high", "checked": "Fresh reader checked every fact and command against official docs."},
        ],
        "faults": "none",
        "repairs": "none",
        "verification": {
            "outcome": "all_facts_verified",
            "fresh_reader": True,
            "reader": {"model": "gemini-4-neon-high", "family": "google"},
            "evidence_ref": COMPACT_EVIDENCE_URL,
        },
        "exercise": exercise if exercise is not None else {
            "status": "pass",
            "run_url": COMPACT_RUN_URL,
            "proof_path": COMPACT_PROOF_PATH,
            "proof_sha256": _digest(proof_bytes),
            "result": "All required blocks passed on isolated kind cluster.",
        },
    }
    record.update(changes)
    return record


def test_compact_english_lesson_accepts_without_seed_for_pass_and_not_applicable(tmp_path: Path) -> None:
    """Defect class: compact v2 English lesson rejected when no legacy citation seed exists."""
    page = b"---\ntitle: CKAD 0.1\n---\nLesson body\n"
    proof = _compact_proof_bytes(COMPACT_LESSON, page)
    proof_file = tmp_path / COMPACT_PROOF_PATH
    proof_file.parent.mkdir(parents=True)
    proof_file.write_bytes(proof)

    rec = _compact(page, proof_bytes=proof)
    res = bind_source_acceptance(
        rec, page_bytes=page, seed_bytes=None,
        page_rel=COMPACT_LESSON, lab_status="pass", proof_root=tmp_path,
    )
    assert res == {"schema": "kubedojo.source_acceptance.v2", "accepted": True, "reasons": []}

    # Explicit faults paired with repairs also pass, and stale legacy seed bytes do not interfere.
    repaired = _compact(
        page, proof_bytes=proof,
        faults=["Setup deleted user files in cleanup."],
        repairs=["Scoped cleanup to cluster and kubeconfig while preserving practice folder."],
    )
    assert bind_source_acceptance(
        repaired, page_bytes=page, seed_bytes=b"{not-valid-legacy-seed",
        page_rel=COMPACT_LESSON, lab_status="pass", proof_root=tmp_path,
    )["accepted"] is True

    # Justified not_applicable exercise matches row lab_execution=not_applicable.
    conceptual = _compact(
        page,
        exercise={"status": "not_applicable", "justification": "Conceptual overview with no runnable commands."},
    )
    assert bind_source_acceptance(
        conceptual, page_bytes=page, seed_bytes=None,
        page_rel=COMPACT_LESSON, lab_status="not_applicable",
    )["accepted"] is True


@pytest.mark.parametrize(("mutation", "page_rel", "lab_status", "reason"), [
    ({}, "uk/k8s/ckad/part0-environment/module-0.1-ckad-overview.md", "pass", "compact_scope_ineligible"),
    ({}, "k8s/ckad/part0-environment/index.md", "pass", "compact_scope_ineligible"),
    ({}, "ai-history/ch-01-the-laws-of-thought.md", "pass", "compact_scope_ineligible"),
    ({}, "glossary.md", "pass", "compact_scope_ineligible"),
    ({}, None, "pass", "compact_scope_ineligible"),
    ({"schema_version": 1}, COMPACT_LESSON, "pass", "schema_invalid"),
    ({"extra_field": True}, COMPACT_LESSON, "pass", "schema_invalid"),
    ({"page_digest": "sha256:" + "d" * 64}, COMPACT_LESSON, "pass", "page_digest_stale"),
    ({"version_taught": "   "}, COMPACT_LESSON, "pass", "version_taught_missing"),
    ({"sources": []}, COMPACT_LESSON, "pass", "sources_invalid"),
    ({"sources": ["http://kubernetes.io/docs/"]}, COMPACT_LESSON, "pass", "sources_invalid"),
    ({"sources": ["https://kubernetes.io/docs/", "https://kubernetes.io/docs/"]}, COMPACT_LESSON, "pass", "sources_invalid"),
    ({"author": {"model": "gemini-4-neon-high", "family": "openai"}}, COMPACT_LESSON, "pass", "author_invalid"),
    ({"checks": []}, COMPACT_LESSON, "pass", "checks_invalid"),
    ({"checks": [{"model": "gpt-6.3-astra", "checked": "Author only, omitted reader."}]}, COMPACT_LESSON, "pass", "checks_invalid"),
    ({"faults": []}, COMPACT_LESSON, "pass", "faults_or_repairs_invalid"),
    ({"repairs": ""}, COMPACT_LESSON, "pass", "faults_or_repairs_invalid"),
    ({"faults": ["Wrong flag in command"], "repairs": "none"}, COMPACT_LESSON, "pass", "faults_unrepaired"),
    ({"verification": {"outcome": "partial", "fresh_reader": True, "reader": {"model": "gemini-4-neon-high", "family": "google"}, "evidence_ref": COMPACT_EVIDENCE_URL}}, COMPACT_LESSON, "pass", "verification_incomplete"),
    ({"verification": {"outcome": "all_facts_verified", "fresh_reader": False, "reader": {"model": "gemini-4-neon-high", "family": "google"}, "evidence_ref": COMPACT_EVIDENCE_URL}}, COMPACT_LESSON, "pass", "fresh_reader_required"),
    ({"verification": {"outcome": "all_facts_verified", "fresh_reader": True, "reader": {"model": "gpt-6.2-sol", "family": "openai"}, "evidence_ref": COMPACT_EVIDENCE_URL}}, COMPACT_LESSON, "pass", "reviewer_not_independent"),
    ({"verification": {"outcome": "all_facts_verified", "fresh_reader": True, "reader": {"model": "gpt-6.3-astra", "family": "google"}, "evidence_ref": COMPACT_EVIDENCE_URL}}, COMPACT_LESSON, "pass", "reader_invalid"),
    ({"verification": {"outcome": "all_facts_verified", "fresh_reader": True, "reader": {"model": "unknown-model", "family": "unknown"}, "evidence_ref": COMPACT_EVIDENCE_URL}}, COMPACT_LESSON, "pass", "reader_invalid"),
    ({"verification": {"outcome": "all_facts_verified", "fresh_reader": True, "reader": {"model": "gemini-4-neon-high", "family": "google"}, "evidence_ref": "not-a-link"}}, COMPACT_LESSON, "pass", "verification_evidence_missing"),
    ({"exercise": {"status": "partial", "result": "Only half ran"}}, COMPACT_LESSON, "pass", "exercise_not_verified"),
    ({"exercise": {"status": "fail", "result": "Block 4 failed"}}, COMPACT_LESSON, "pass", "exercise_not_verified"),
    ({}, COMPACT_LESSON, "not_applicable", "exercise_status_mismatch"),
    ({}, COMPACT_LESSON, "unknown", "exercise_not_verified"),
    ({}, COMPACT_LESSON, None, "exercise_not_verified"),
    ({"exercise": {"status": "not_applicable", "justification": "No lab."}}, COMPACT_LESSON, "pass", "exercise_status_mismatch"),
    ({"exercise": {"status": "not_applicable", "justification": "   "}}, COMPACT_LESSON, "not_applicable", "exercise_justification_missing"),
])
def test_compact_fail_closed_adverse_cases(
    tmp_path: Path, mutation: dict[str, object], page_rel: str | None, lab_status: str | None, reason: str,
) -> None:
    """Defect class: compact v2 accepts non-lesson scope, stale/incomplete evidence, same-family/invalid reader, or unverified exercise."""
    page = b"---\ntitle: CKAD 0.1\n---\nLesson body\n"
    proof = _compact_proof_bytes(COMPACT_LESSON, page)
    proof_file = tmp_path / COMPACT_PROOF_PATH
    proof_file.parent.mkdir(parents=True)
    proof_file.write_bytes(proof)
    rec = _compact(page, proof_bytes=proof, **mutation)
    if "checks" not in mutation and "verification" in mutation:
        reader = mutation["verification"].get("reader")  # type: ignore[union-attr]
        if isinstance(reader, dict) and isinstance(reader.get("model"), str):
            rec["checks"] = [
                {"model": "gpt-6.3-astra", "checked": "Drafted."},
                {"model": reader["model"], "checked": "Read."},
            ]
    res = bind_source_acceptance(
        rec, page_bytes=page, seed_bytes=None,
        page_rel=page_rel, lab_status=lab_status, proof_root=tmp_path,
    )
    assert res["accepted"] is False
    assert res["reasons"] == [reason]


def test_compact_proof_binding_and_held_recheck_and_readiness(tmp_path: Path) -> None:
    """Defect class: compact v2 accepts missing, tampered, wrong-page, or stale-digest lab proofs or stale PR-head bytes."""
    from tests.test_local_api import _init_repo, _seed_module, local_api

    _init_repo(tmp_path)
    _seed_module(tmp_path, "k8s/ckad/part0-environment/module-0.1-ckad-overview",
                 frontmatter={"revision_pending": False, "citations_verified": True})
    page_path = tmp_path / "src/content/docs" / COMPACT_LESSON
    page_bytes = page_path.read_bytes()
    proof = _compact_proof_bytes(COMPACT_LESSON, page_bytes)
    proof_file = tmp_path / COMPACT_PROOF_PATH
    proof_file.parent.mkdir(parents=True)
    proof_file.write_bytes(proof)

    rec = _compact(page_bytes, proof_bytes=proof)

    # Bad run URL, missing proof file, mismatched proof digest, wrong page in proof all fail closed.
    bad_url = _compact(page_bytes, proof_bytes=proof, exercise={**rec["exercise"], "run_url": "https://example.com/run/1"})  # type: ignore[arg-type]
    assert bind_source_acceptance(bad_url, page_bytes=page_bytes, seed_bytes=None, page_rel=COMPACT_LESSON, lab_status="pass", proof_root=tmp_path)["reasons"] == ["exercise_run_url_invalid"]

    assert bind_source_acceptance(rec, page_bytes=page_bytes, seed_bytes=None, page_rel=COMPACT_LESSON, lab_status="pass", proof_root=tmp_path / "empty")["reasons"] == ["exercise_proof_missing"]

    wrong_digest = _compact(page_bytes, proof_bytes=proof, exercise={**rec["exercise"], "proof_sha256": "sha256:" + "0" * 64})  # type: ignore[arg-type]
    assert bind_source_acceptance(wrong_digest, page_bytes=page_bytes, seed_bytes=None, page_rel=COMPACT_LESSON, lab_status="pass", proof_root=tmp_path)["reasons"] == ["exercise_proof_digest_mismatch"]

    other_page_proof = _compact_proof_bytes("k8s/ckad/part0-environment/module-0.2-other.md", page_bytes)
    proof_file.write_bytes(other_page_proof)
    wrong_binding = _compact(page_bytes, proof_bytes=other_page_proof)
    assert bind_source_acceptance(wrong_binding, page_bytes=page_bytes, seed_bytes=None, page_rel=COMPACT_LESSON, lab_status="pass", proof_root=tmp_path)["reasons"] == ["exercise_proof_binding_mismatch"]

    # Restore matching proof and verify held-publication recheck and readiness endpoint with no citation seed.
    proof_file.write_bytes(proof)
    ledger = tmp_path / "docs/content-upgrade/page-reviews.json"
    ledger.parent.mkdir(parents=True, exist_ok=True)
    row = {
        "path": COMPACT_LESSON,
        "page_digest": _digest(page_bytes),
        "disposition": "retain",
        "reviewer_refs": [COMPACT_EVIDENCE_URL],
        "evidence_refs": [COMPACT_RUN_URL],
        "independent_statuses": {"technical_source": "pass", "lab_execution": "pass"},
        "source_acceptance": rec,
    }
    ledger.write_text(json.dumps({"pages": [row]}), encoding="utf-8")
    assert recheck_held_publication(tmp_path, COMPACT_LESSON, pr_head_page_bytes=page_bytes)["accepted"] is True
    assert recheck_held_publication(tmp_path, COMPACT_LESSON, pr_head_page_bytes=page_bytes + b"drift")["reasons"] == ["page_digest_stale"]
    assert local_api.build_tracks_readiness(tmp_path)["totals"]["source_accepted"] == 1
    page_path.write_bytes(page_bytes + b"\nlate edit\n")
    assert local_api.build_tracks_readiness(tmp_path)["totals"]["source_accepted"] == 0
