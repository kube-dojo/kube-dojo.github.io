"""Offline defect cases for small corrections of accepted lessons (#4736)."""

import copy
import json
import sys
from pathlib import Path
from unittest.mock import MagicMock

import pytest
import test_build_source_receipt as base_tests

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scripts.quality import build_source_receipt as builder

# Reuse the stand-in scanner and machinery fixtures from test_build_source_receipt.
fake_scanner = base_tests.fake_scanner
machinery = base_tests.machinery
no_network = base_tests.no_network

PAGE = "src/content/docs/prerequisites/pilot/index.md"
PAGE_REL = "prerequisites/pilot/index.md"
SEED_REL = "docs/citation-seeds/prerequisites-pilot-index.json"
LEDGER_REL = "docs/content-upgrade/page-reviews.json"
PRIOR_VERDICTS_REL = "docs/content-upgrade/reviews/pilot-accepted-verdicts.json"
PARENT_TASK = "fixture-correction-turn"

URL_ALPHA = "https://kubernetes.io/docs/alpha/"
URL_SHARED = "https://kubernetes.io/docs/shared/"
URL_BETA = "https://kubernetes.io/docs/beta/"
URL_GAMMA = "https://kubernetes.io/docs/gamma/"
URL_UNUSED = "https://kubernetes.io/docs/unused/"

BASE_PAGE = (
    "---\n"
    "title: Pilot Lesson\n"
    "---\n"
    "Intro text.\n"
    "## Alpha\n"
    "Alpha pods use `kubectl get pods` to inspect state.\n"
    "Alpha exposes port 80 by default.\n"
    "## Beta\n"
    "Run `lab_setup` before the exercise:\n"
    "```bash\n"
    "umask 077\n"
    "echo ready\n"
    "```\n"
    "## Gamma\n"
    "Gamma depends on `lab_setup` creating the workspace.\n"
    "## Sources\n"
    "- https://kubernetes.io/docs/alpha/\n"
)


def _capture(root: Path, monkeypatch, url: str, body: str, name: str) -> Path:
    raw = f"<html><main><p>{body}</p></main></html>".encode()
    monkeypatch.setattr(
        builder.fetch_citation,
        "_fetch_once",
        MagicMock(return_value=({"status": 200, "truncated": False, "final_url": url, "content_type": "text/html"}, raw)),
    )
    path = root / f"cap-{name}.json"
    builder.write_json(path, builder.capture(url))
    return path


def _proposals(page_text: str, captures: dict[str, Path], *, kept_uris: set[str] = frozenset(),
               beta_line: str = "umask 077") -> dict:
    lines = page_text.splitlines()

    def line_no(needle: str) -> int:
        return next(index for index, text in enumerate(lines, 1) if needle in text)

    def ref(url: str) -> dict:
        return {"kept": url} if url in kept_uris else {"capture": str(captures[url])}

    a1_line = line_no("Alpha pods use")
    a2_line = line_no("Alpha exposes port 80")
    b1_line = line_no(beta_line)
    g1_line = line_no("Gamma depends on")
    return {
        "author": {"identity": "gpt-6.2-sol", "family": "openai", "evidence_ref": "work-record/pilot"},
        "claims": [
            {
                "claim_id": "A1",
                "claim_text": lines[a1_line - 1],
                "line_start": a1_line,
                "line_end": a1_line,
                "kind": "external",
                "candidate_sources": [ref(URL_ALPHA), ref(URL_SHARED)],
            },
            {
                "claim_id": "A2",
                "claim_text": lines[a2_line - 1],
                "line_start": a2_line,
                "line_end": a2_line,
                "kind": "external",
                "candidate_sources": [ref(URL_ALPHA)],
            },
            {
                "claim_id": "B1",
                "claim_text": lines[b1_line - 1],
                "line_start": b1_line,
                "line_end": b1_line,
                "kind": "external",
                "candidate_sources": [ref(URL_BETA), ref(URL_SHARED)],
            },
            {
                "claim_id": "G1",
                "claim_text": lines[g1_line - 1],
                "line_start": g1_line,
                "line_end": g1_line,
                "kind": "external",
                "candidate_sources": [ref(URL_GAMMA)],
            },
        ],
    }


def _dispositions(root: Path, page_text: str, proposals: dict, name: str) -> Path:
    raw = page_text.encode("utf-8")
    covered = {n for c in proposals["claims"] for n in range(c["line_start"], c["line_end"] + 1)}
    decisions = [
        {"line": n, "reason": "Fixture framing line."}
        for n, line in enumerate(page_text.splitlines(), 1)
        if n not in covered and line.strip() and line.strip() != "---" and not line.startswith("```")
    ]
    rel = f"{builder.REVIEW_DIR.as_posix()}/{name}"
    base_tests._commit(root, {rel: json.dumps({"page_digest": builder.digest(raw), "decisions": decisions})})
    return root / rel


def _attempt(packet_path: Path, *, family: str = "anthropic", model: str = "claude-verifier",
             verdicts: dict[str, str] | None = None) -> dict:
    selected = builder.batch_packet(packet_path, PARENT_TASK, 1)
    claims = []
    for claim in selected["claims"]:
        ref = claim["candidate_source_refs"][0]
        source = selected["sources"][ref]
        claims.append({
            "claim_id": claim["claim_id"],
            "verdict": (verdicts or {}).get(claim["claim_id"], "SUPPORTED"),
            "source": {
                "retrieval_uri": source["retrieval_uri"],
                "snapshot_digest": source["snapshot_digest"],
                "quote": source["text"].splitlines()[0],
                "locator": "line 1",
            },
            "rationale": "Fixture judgment only.",
        })
    reply = {
        "schema": builder.BATCH_SCHEMA,
        **{key: selected[key] for key in ("page_digest", "seed_digest", "packet_digest", "parent_task", "batch")},
        "claims": claims,
        "omissions": [],
    }
    task = f"{PARENT_TASK}-b1-{family}"
    nonce = f"{task}-{builder.digest(json.dumps(reply).encode())[7:15]}"
    run = {
        "task_id": task, "run_nonce": nonce, "parent_task_id": PARENT_TASK, "model": model,
        "status": "done", "result": json.dumps(reply),
        "started_at": "2026-12-25T10:00:00+00:00", "finished_at": "2026-12-25T10:01:00+00:00", "duration_s": 60.0,
    }
    base_tests.settle(run)
    return {"batch": 1, "family": family, "dispatch": run}


@pytest.fixture
def accepted_repo(tmp_path, monkeypatch):
    """Create a git repo with an accepted lesson at base_sha and return helpers for small corrections."""
    builder.git(tmp_path, "init", "-q")
    captures = {
        URL_ALPHA: _capture(tmp_path, monkeypatch, URL_ALPHA, "kubectl get pods inspects state on port 80.", "alpha"),
        URL_SHARED: _capture(tmp_path, monkeypatch, URL_SHARED, "Shared command and umask documentation.", "shared"),
        URL_BETA: _capture(tmp_path, monkeypatch, URL_BETA, "umask 077 inside subshell preserves caller mask.", "beta"),
        URL_GAMMA: _capture(tmp_path, monkeypatch, URL_GAMMA, "Gamma uses the workspace from lab_setup.", "gamma"),
        URL_UNUSED: _capture(tmp_path, monkeypatch, URL_UNUSED, "Unused source text.", "unused"),
    }
    base_tests._commit(tmp_path, {PAGE: BASE_PAGE})
    base_caps = tmp_path / "base-captures"
    proposals = _proposals(BASE_PAGE, captures)
    disp = _dispositions(tmp_path, BASE_PAGE, proposals, "base-dispositions.json")
    base_seed_data = builder.seed(tmp_path, PAGE, proposals, base_caps, dispositions=disp)
    seed_path = tmp_path / SEED_REL
    seed_path.parent.mkdir(parents=True, exist_ok=True)
    builder.write_json(seed_path, base_seed_data)
    packet_path = tmp_path / "base-packet.json"
    builder.write_json(packet_path, builder.packet(tmp_path, seed_path))
    verdicts = builder.merge_batches(packet_path, PARENT_TASK, [_attempt(packet_path, family="google", model="gemini-verifier")])
    base_receipt = builder.receipt(tmp_path, seed_path, packet_path, verdicts, base_caps)
    ledger = {"pages": [{"path": PAGE_REL, "page_digest": builder.digest(BASE_PAGE.encode()), "source_acceptance": base_receipt}]}
    base_tests._commit(tmp_path, {
        SEED_REL: seed_path.read_text(),
        LEDGER_REL: json.dumps(ledger),
        PRIOR_VERDICTS_REL: json.dumps(verdicts),
    })
    base_sha = builder.git(tmp_path, "rev-parse", "HEAD").decode().strip()

    def build_correction(
        new_page: str,
        *,
        allowed_lines=("11",),
        kept_uris=(URL_ALPHA, URL_GAMMA),
        reverify=(),
        beta_line: str = "(umask 077)",
        pass_prior_verdicts: bool = True,
    ):
        base_tests._commit(tmp_path, {PAGE: new_page})
        corr_caps = tmp_path / "corr-captures"
        corr_props = _proposals(new_page, captures, kept_uris=set(kept_uris), beta_line=beta_line)
        corr_disp = _dispositions(tmp_path, new_page, corr_props, "corr-dispositions.json")
        corr_seed = tmp_path / "corr-seed.json"
        corr_seed.unlink(missing_ok=True)
        seed_data = builder.seed(
            tmp_path, PAGE, corr_props, corr_caps, dispositions=corr_disp,
            accepted_base_ref=base_sha, allowed_lines=list(allowed_lines),
        )
        builder.write_json(corr_seed, seed_data)
        corr_packet = tmp_path / "corr-packet.json"
        corr_packet.unlink(missing_ok=True)
        prior_v = (tmp_path / PRIOR_VERDICTS_REL) if pass_prior_verdicts else None
        pkt = builder.packet(
            tmp_path, corr_seed, prior_verdicts=prior_v, requested=list(reverify), accepted_base_ref=base_sha,
        )
        builder.write_json(corr_packet, pkt)
        merged = builder.merge_batches(corr_packet, PARENT_TASK, [_attempt(corr_packet)])
        rec = builder.receipt(
            tmp_path, corr_seed, corr_packet, merged, corr_caps,
            prior_verdicts=prior_v, accepted_base_ref=base_sha, requested=list(reverify),
        )
        return corr_seed, corr_packet, corr_caps, rec, prior_v

    return tmp_path, base_sha, captures, build_correction


# Condition 1 & AC-03: line-by-line comparison; any unallowed edit or heading edit is refused naming the line.
@pytest.mark.parametrize(("case", "transform", "allowed", "expected_line"), [
    ("formatting", lambda p: p.replace("`kubectl get pods`", "<code>kubectl get pods</code>"), ("11",), 6),
    ("fact_elsewhere", lambda p: p.replace("inspect state", "modify state"), ("11",), 6),
    ("number_elsewhere", lambda p: p.replace("port 80", "port 8080"), ("11",), 7),
    ("source_line", lambda p: p.replace("docs/alpha/", "docs/alpha-v2/"), ("11",), 17),
    ("heading_outside", lambda p: p.replace("## Alpha", "## Alpha Basics"), ("11",), 5),
    ("heading_inside_allowed", lambda p: p.replace("## Beta", "## Beta Setup"), ("8-11",), 8),
    ("frontmatter", lambda p: p.replace("title: Pilot Lesson", "title: Pilot v2"), ("2,11",), 2),
    ("inserted_outside", lambda p: p.replace("Intro text.\n", "Intro text.\nExtra line.\n"), ("11",), 5),
])
def test_small_correction_refuses_unallowed_edit_naming_line(accepted_repo, capsys, case, transform, allowed, expected_line):
    """Defect class: an extra edit outside allowed lines (including harmless markup, fact, source, number or heading) passes the small check."""
    root, base_sha, captures, _ = accepted_repo
    edited = transform(BASE_PAGE.replace("umask 077", "(umask 077)"))
    base_tests._commit(root, {PAGE: edited})
    props = _proposals(edited, captures, kept_uris={URL_ALPHA, URL_GAMMA}, beta_line="(umask 077)")
    disp = _dispositions(root, edited, props, f"disp-{case}.json")
    with pytest.raises(builder.BatchRefusal) as exc:
        builder.seed(root, PAGE, props, root / "caps", dispositions=disp,
                     accepted_base_ref=base_sha, allowed_lines=list(allowed))
    assert (exc.value.code, exc.value.retryable) == ("correction_scope_exceeded", False)
    assert f"line {expected_line}" in str(exc.value)
    # CLI surfaces the same refusal with the line number and writes no seed file.
    claims_file = root / f"claims-{case}.json"
    claims_file.write_text(json.dumps(props))
    out = root / f"out-{case}.json"
    with pytest.raises(SystemExit) as exited:
        builder.main([
            "--repo-root", str(root), "seed", "--page", PAGE, "--claims", str(claims_file),
            "--captures-dir", str(root / "caps"), "--dispositions", str(disp),
            "--accepted-base", base_sha, "--allowed-lines", ",".join(allowed), "--output", str(out),
        ])
    assert exited.value.code == 1 and not out.exists()
    err = json.loads(capsys.readouterr().err)
    assert err["status"] == "correction_scope_exceeded" and f"line {expected_line}" in err["detail"]


def test_bash_comment_inside_fenced_allowed_lines_is_not_mistaken_for_heading(accepted_repo):
    """Defect class: a shell `# comment` inside a fenced code block is falsely refused as a Markdown heading."""
    root, base_sha, _, build_correction = accepted_repo
    new_page = BASE_PAGE.replace("umask 077", "# confine mask\n(umask 077)")
    seed_path, _, corr_caps, rec, prior_v = build_correction(new_page, allowed_lines=("11",))
    result = builder.check(root, seed_path, rec, corr_caps, accepted_base_ref=base_sha, prior_verdicts=prior_v)
    assert result["accepted"] is True


# Condition 2: earlier verdicts are bound to the accepted base receipt, never candidate HEAD.
def test_small_correction_binds_earlier_verdicts_to_accepted_base_not_head(accepted_repo):
    """Defect class: committed_review trusts candidate HEAD, allowing forged or edited prior verdicts or an unaccepted base."""
    root, base_sha, _, build_correction = accepted_repo
    new_page = BASE_PAGE.replace("umask 077", "(umask 077)")
    seed_path, _, corr_caps, rec, prior_v = build_correction(new_page, pass_prior_verdicts=False)
    # Without --prior-verdicts, lineage binds directly to the accepted base receipt in page-reviews.json.
    checked = builder.check(root, seed_path, rec, corr_caps, accepted_base_ref=base_sha)
    assert checked["accepted"] is True and prior_v is None

    # 1. Forged prior verdicts committed only at candidate HEAD are refused.
    forged = root / builder.REVIEW_DIR / "forged-on-head.json"
    forged_data = json.loads((root / PRIOR_VERDICTS_REL).read_text())
    base_tests._commit(root, {f"{builder.REVIEW_DIR.as_posix()}/{forged.name}": json.dumps(forged_data)})
    with pytest.raises(ValueError, match=f"committed at {base_sha}"):
        builder.packet(root, seed_path, prior_verdicts=forged, accepted_base_ref=base_sha)

    # 2. Modifying an existing base verdicts file on candidate HEAD is refused.
    edited_verdicts = copy.deepcopy(forged_data)
    edited_verdicts["claims"][0]["rationale"] = "Tampered on candidate HEAD."
    base_tests._commit(root, {PRIOR_VERDICTS_REL: json.dumps(edited_verdicts)})
    with pytest.raises(ValueError, match=f"differs from {base_sha}"):
        builder.packet(root, seed_path, prior_verdicts=root / PRIOR_VERDICTS_REL, accepted_base_ref=base_sha)

    # 3. Passing HEAD itself as --accepted-base is refused.
    with pytest.raises(ValueError, match="must not be HEAD"):
        builder.packet(root, seed_path, accepted_base_ref="HEAD")

    # 4. A prior verdicts file that IS committed at base but does not match base's accepted receipt is refused.
    wrong_prior = copy.deepcopy(forged_data)
    wrong_prior["claims"][0]["rationale"] = "Different round."
    wrong_rel = f"{builder.REVIEW_DIR.as_posix()}/wrong-round.json"
    # Commit a new base that keeps the accepted receipt unchanged while also holding wrong-round.json.
    base_tests._commit(root, {
        PAGE: BASE_PAGE,
        PRIOR_VERDICTS_REL: json.dumps(forged_data),
        wrong_rel: json.dumps(wrong_prior),
    })
    new_base = builder.git(root, "rev-parse", "HEAD").decode().strip()
    base_tests._commit(root, {PAGE: new_page})
    with pytest.raises(ValueError, match="does not match the accepted base receipt"):
        builder.packet(root, seed_path, prior_verdicts=root / wrong_rel, accepted_base_ref=new_base)


# Condition 3: every kept source must be cited by a current claim, and every reference of the candidate is counted.
def test_small_correction_requires_kept_sources_cited_and_counts_every_reference(accepted_repo):
    """Defect class: an unused source passes, a shared source skips re-read, or a tampered kept source passes."""
    root, base_sha, captures, build_correction = accepted_repo
    new_page = BASE_PAGE.replace("umask 077", "(umask 077)")
    seed_path, _, corr_caps, rec, prior_v = build_correction(new_page)
    # Carried-only external sources (URL_ALPHA, URL_GAMMA) were NOT written into corr_caps, yet receipt & check pass!
    base_seed = json.loads(builder.git(root, "cat-file", "blob", f"{base_sha}:{SEED_REL}"))
    assert not builder.capture_path(corr_caps, base_seed["sources"][URL_ALPHA]).exists()
    assert not builder.capture_path(corr_caps, base_seed["sources"][URL_GAMMA]).exists()
    # Shared source URL_SHARED IS cited by re-verified claim B1 (and carried A1), so it MUST be in reread_sources.
    corr_meta = rec["lineage"]["correction"]
    assert corr_meta["kept_sources"] == [URL_ALPHA, URL_GAMMA]
    assert corr_meta["reread_sources"] == [URL_BETA, URL_SHARED]
    checked = builder.check(root, seed_path, rec, corr_caps, accepted_base_ref=base_sha, prior_verdicts=prior_v)
    assert checked["accepted"] is True
    assert checked["correction"] == {
        "reverified_claims": 1, "carried_claims": 3,
        "reread_sources": 2, "kept_sources": 2,
        "reread_external_sources": 2, "kept_external_sources": 2,
    }

    # Removing the raw capture of URL_SHARED (cited by both carried A1 and reverified B1) MUST fail receipt and check!
    shared_cap = builder.capture_path(corr_caps, base_seed["sources"][URL_SHARED])
    shared_bytes = shared_cap.read_bytes()
    shared_cap.unlink()
    with pytest.raises(OSError):
        builder.check(root, seed_path, rec, corr_caps, accepted_base_ref=base_sha, prior_verdicts=prior_v)
    shared_cap.write_bytes(shared_bytes)

    # An unused source added to seed["sources"] (cited by zero current claims) MUST be refused.
    unused_seed = root / "unused-seed.json"
    seed_with_unused = builder.read_json(seed_path)
    seed_with_unused["sources"][URL_UNUSED] = builder.compact_source(builder.read_json(captures[URL_UNUSED]))
    builder.write_json(unused_seed, seed_with_unused)
    with pytest.raises(ValueError, match="unused sources not cited by any current claim"):
        builder.packet(root, unused_seed, prior_verdicts=prior_v, accepted_base_ref=base_sha)
    with pytest.raises(ValueError, match="unused sources not cited by any current claim"):
        builder.check(root, unused_seed, rec, corr_caps, accepted_base_ref=base_sha, prior_verdicts=prior_v)

    # Tampering with kept source text while leaving snapshot_digest intact MUST be refused.
    tampered_seed = root / "tampered-seed.json"
    seed_tampered = builder.read_json(seed_path)
    seed_tampered["sources"][URL_ALPHA]["text"] += " tampered"
    builder.write_json(tampered_seed, seed_tampered)
    with pytest.raises(ValueError, match="differs from the accepted base seed"):
        builder.packet(root, tampered_seed, prior_verdicts=prior_v, accepted_base_ref=base_sha)


# Condition 4: check() works out by itself which claims may keep their verdict; never takes builder's word.
def test_check_rebuilds_correction_lineage_independently_of_builder_receipt(accepted_repo):
    """Defect class: check() uses _inventory() without lineage and trusts the builder's carried or kept_sources lists."""
    root, base_sha, _, build_correction = accepted_repo
    new_page = BASE_PAGE.replace("umask 077", "(umask 077)")
    seed_path, _, corr_caps, rec, prior_v = build_correction(new_page)

    # 1. Calling check() without --accepted-base on a correction seed/receipt is refused.
    with pytest.raises(ValueError, match="requires --accepted-base"):
        builder.check(root, seed_path, rec, corr_caps)

    # 2. A forged receipt claiming the touched claim B1 was carried is refused by check().
    forged_carry = copy.deepcopy(rec)
    forged_carry["lineage"]["carried"].append({
        **forged_carry["lineage"]["carried"][0], "claim_id": "B1",
    })
    forged_carry["lineage"]["reverified"] = []
    with pytest.raises(ValueError, match="differ from the rebuilt lineage"):
        builder.check(root, seed_path, forged_carry, corr_caps, accepted_base_ref=base_sha, prior_verdicts=prior_v)

    # 3. A forged receipt trying to reclassify a re-verified source as kept is refused by check().
    forged_kept = copy.deepcopy(rec)
    forged_kept["lineage"]["correction"]["kept_sources"].append(URL_SHARED)
    forged_kept["lineage"]["correction"]["reread_sources"].remove(URL_SHARED)
    with pytest.raises(ValueError, match="differ from the rebuilt lineage"):
        builder.check(root, seed_path, forged_kept, corr_caps, accepted_base_ref=base_sha, prior_verdicts=prior_v)

    # 4. A forged receipt altering a carried claim's verdict row is refused by check().
    forged_row = copy.deepcopy(rec)
    forged_row["claims"][0]["rationale"] = "Rewritten carried rationale."
    with pytest.raises(ValueError, match="carried claim A1 differs from its prior verdict"):
        builder.check(root, seed_path, forged_row, corr_caps, accepted_base_ref=base_sha, prior_verdicts=prior_v)

    # 5. A forged single-verifier receipt omitting a re-verified claim from run.batches is refused by check().
    forged_batch = copy.deepcopy(rec)
    forged_batch["run"]["batches"][0]["claim_ids"] = []
    with pytest.raises(ValueError, match="batches differ from the rebuilt batch plan"):
        builder.check(root, seed_path, forged_batch, corr_caps, accepted_base_ref=base_sha, prior_verdicts=prior_v)


# Condition 5: dependent claims are recorded through --reverify and must be in the re-verified set.
def test_reverify_dependent_claims_forced_into_reverified_set_and_checked_again(accepted_repo):
    """Defect class: a dependent claim named via --reverify stays carried or its source skips re-read."""
    root, base_sha, _, build_correction = accepted_repo
    new_page = BASE_PAGE.replace("umask 077", "(umask 077)")
    # First build without G1 in --reverify: check() MUST refuse when caller asserts --reverify G1!
    seed_no_g1, _, caps_no_g1, rec_no_g1, prior_v = build_correction(new_page, kept_uris=(URL_ALPHA, URL_GAMMA))
    with pytest.raises(ValueError, match="differ from the rebuilt lineage"):
        builder.check(
            root, seed_no_g1, rec_no_g1, caps_no_g1,
            accepted_base_ref=base_sha, prior_verdicts=prior_v, requested=["G1"],
        )

    # Now include G1 in --reverify, while trying to keep URL_GAMMA without raw capture -> receipt MUST refuse!
    with pytest.raises(OSError):
        build_correction(new_page, kept_uris=(URL_ALPHA, URL_GAMMA), reverify=("G1",))

    # Provide URL_GAMMA capture (kept_uris only has URL_ALPHA) and --reverify G1 -> succeeds!
    seed_g1, _, caps_g1, rec_g1, prior_v = build_correction(new_page, kept_uris=(URL_ALPHA,), reverify=("G1",))
    assert rec_g1["lineage"]["requested"] == ["G1"]
    assert {e["claim_id"]: e["reason"] for e in rec_g1["lineage"]["reverified"]} == {"B1": "touched", "G1": "requested"}
    assert [p["claim_id"] for p in rec_g1["lineage"]["carried"]] == ["A1", "A2"]
    assert rec_g1["lineage"]["correction"]["kept_sources"] == [URL_ALPHA]
    assert rec_g1["lineage"]["correction"]["reread_sources"] == [URL_BETA, URL_GAMMA, URL_SHARED]
    checked = builder.check(
        root, seed_g1, rec_g1, caps_g1,
        accepted_base_ref=base_sha, prior_verdicts=prior_v, requested=["G1"],
    )
    assert checked["accepted"] is True
    assert checked["correction"] == {
        "reverified_claims": 2, "carried_claims": 2,
        "reread_sources": 3, "kept_sources": 1,
        "reread_external_sources": 3, "kept_external_sources": 1,
    }


# AC-04: new or wholly rewritten lessons are checked exactly as today.
def test_new_or_wholly_rewritten_lesson_uses_unchanged_full_check(accepted_repo):
    """Defect class: small-correction code alters fresh/rewritten checks or permits kept sources without --accepted-base."""
    root, base_sha, captures, _ = accepted_repo
    rewritten = BASE_PAGE.replace("## Alpha", "## Overview").replace("umask 077", "(umask 077)")
    base_tests._commit(root, {PAGE: rewritten})
    # Without --accepted-base, `kept` candidates are refused.
    bad_props = _proposals(rewritten, captures, kept_uris={URL_ALPHA}, beta_line="(umask 077)")
    with pytest.raises(ValueError, match="candidate must contain exactly path, capture or lab_run"):
        builder.seed(root, PAGE, bad_props, root / "full-caps")

    # Full check works identically to today: no correction block, all 4 claims verified, all 4 external captures required.
    full_caps = root / "full-caps"
    full_props = _proposals(rewritten, captures, beta_line="(umask 077)")
    full_disp = _dispositions(root, rewritten, full_props, "full-disp.json")
    full_seed = root / "full-seed.json"
    builder.write_json(full_seed, builder.seed(root, PAGE, full_props, full_caps, dispositions=full_disp))
    assert "correction" not in builder.read_json(full_seed)
    assert "parent" not in builder.read_json(full_seed)
    full_packet = root / "full-packet.json"
    builder.write_json(full_packet, builder.packet(root, full_seed))
    merged = builder.merge_batches(full_packet, PARENT_TASK, [_attempt(full_packet)])
    full_receipt = builder.receipt(root, full_seed, full_packet, merged, full_caps)
    assert "lineage" not in full_receipt
    checked = builder.check(root, full_seed, full_receipt, full_caps)
    assert checked["accepted"] is True and "correction" not in checked
    # Passing --accepted-base to check on a non-correction seed is refused.
    with pytest.raises(ValueError, match="require a correction seed"):
        builder.check(root, full_seed, full_receipt, full_caps, accepted_base_ref=base_sha)


def test_small_correction_accepts_same_company_lesson_and_preserves_writer_tasks(tmp_path, monkeypatch):
    """Small correction of a Neon lesson keeps prior writer tasks and accepts a fresh Neon verifier."""
    lesson = "src/content/docs/prerequisites/pilot/module-1.1-pilot.md"
    lesson_rel = "prerequisites/pilot/module-1.1-pilot.md"
    lesson_seed_rel = "docs/citation-seeds/prerequisites-pilot-module-1.1-pilot.json"
    builder.git(tmp_path, "init", "-q")
    captures = {
        URL_ALPHA: _capture(tmp_path, monkeypatch, URL_ALPHA, "kubectl get pods inspects state on port 80.", "alpha"),
        URL_SHARED: _capture(tmp_path, monkeypatch, URL_SHARED, "Shared command and umask documentation.", "shared"),
        URL_BETA: _capture(tmp_path, monkeypatch, URL_BETA, "umask 077 inside subshell preserves caller mask.", "beta"),
        URL_GAMMA: _capture(tmp_path, monkeypatch, URL_GAMMA, "Gamma uses the workspace from lab_setup.", "gamma"),
    }
    base_tests._commit(tmp_path, {lesson: BASE_PAGE}, message="feat: initial lesson\n\nX-Agent: agy/kd-write-base")
    base_caps = tmp_path / "base-captures"
    base_writers = [{"task": "kd-write-base", "run_nonce": "nonce-write-base"}]
    base_props = {
        **_proposals(BASE_PAGE, captures),
        "same_company_rule": "owner-2027-01-02",
        "writer_tasks": base_writers,
        "author": {"identity": "gemini-4-neon-high", "family": "google", "evidence_ref": "work-record/pilot"},
    }
    disp = _dispositions(tmp_path, BASE_PAGE, base_props, "sc-base-disp.json")
    seed_path = tmp_path / lesson_seed_rel
    seed_path.parent.mkdir(parents=True, exist_ok=True)
    builder.write_json(seed_path, builder.seed(tmp_path, lesson, base_props, base_caps, dispositions=disp))
    pkt_path = tmp_path / "base-packet.json"
    builder.write_json(pkt_path, builder.packet(tmp_path, seed_path))
    verdicts = builder.merge_batches(pkt_path, PARENT_TASK, [_attempt(pkt_path, family="google", model="gemini-4-neon-high")])
    base_rec = builder.receipt(tmp_path, seed_path, pkt_path, verdicts, base_caps)
    ledger = {"pages": [{"path": lesson_rel, "page_digest": builder.digest(BASE_PAGE.encode()), "source_acceptance": base_rec}]}
    base_tests._commit(tmp_path, {lesson_seed_rel: seed_path.read_text(), LEDGER_REL: json.dumps(ledger)})
    base_sha = builder.git(tmp_path, "rev-parse", "HEAD").decode().strip()

    new_page = BASE_PAGE.replace("umask 077", "(umask 077)")
    base_tests._commit(tmp_path, {lesson: new_page}, message="fix: repair umask\n\nX-Agent: agy/kd-repair-1")
    corr_props = {
        **_proposals(new_page, captures, kept_uris={URL_ALPHA, URL_GAMMA}, beta_line="(umask 077)"),
        "same_company_rule": "owner-2027-01-02",
        "writer_tasks": [*base_writers, {"task": "kd-repair-1", "run_nonce": "nonce-repair-1"}],
        "author": {"identity": "gemini-4-neon-high", "family": "google", "evidence_ref": "work-record/pilot-fix"},
    }
    corr_disp = _dispositions(tmp_path, new_page, corr_props, "sc-corr-disp.json")

    # Dropping the prior writer task during repair is refused.
    dropped = {**corr_props, "writer_tasks": [{"task": "kd-repair-1", "run_nonce": "nonce-repair-1"}]}
    with pytest.raises(ValueError, match="prior writer task"):
        builder.seed(tmp_path, lesson, dropped, tmp_path / "drop-caps", dispositions=corr_disp,
                     accepted_base_ref=base_sha, allowed_lines=["11"])

    corr_caps = tmp_path / "corr-caps"
    corr_seed = tmp_path / "corr-seed.json"
    builder.write_json(corr_seed, builder.seed(
        tmp_path, lesson, corr_props, corr_caps, dispositions=corr_disp,
        accepted_base_ref=base_sha, allowed_lines=["11"],
    ))
    corr_pkt = tmp_path / "corr-packet.json"
    builder.write_json(corr_pkt, builder.packet(tmp_path, corr_seed, accepted_base_ref=base_sha))
    corr_merged = builder.merge_batches(corr_pkt, PARENT_TASK, [_attempt(corr_pkt, family="google", model="gemini-4-neon-medium")])
    corr_rec = builder.receipt(tmp_path, corr_seed, corr_pkt, corr_merged, corr_caps, accepted_base_ref=base_sha)
    assert builder.check(tmp_path, corr_seed, corr_rec, corr_caps, accepted_base_ref=base_sha)["accepted"] is True
