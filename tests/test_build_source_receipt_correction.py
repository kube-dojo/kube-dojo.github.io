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
        f"{builder.REVIEW_DIR.as_posix()}/base-packet.json": packet_path.read_text(),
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


def _chained_round(
    root: Path,
    base_sha: str,
    captures: dict[str, Path],
    new_page: str,
    *,
    allowed_lines: tuple[str, ...],
    parent_seed: Path | None,
    prior_verdicts: Path | None,
    kept_uris: set[str],
    beta_line: str = "(umask 077)",
    claims_mutator=None,
    tag: str,
    verdicts_map: dict[str, str] | None = None,
    family: str = "anthropic",
    model: str = "claude-verifier",
    omissions: list[str] | None = None,
    reverify: tuple[str, ...] = (),
    commit_packet: bool = True,
    commit_verdicts: bool = True,
):
    base_tests._commit(root, {PAGE: new_page})
    caps = root / f"caps-{tag}"
    props = _proposals(new_page, captures, kept_uris=kept_uris, beta_line=beta_line)
    if claims_mutator is not None:
        claims_mutator(props)
    disp = _dispositions(root, new_page, props, f"disp-{tag}.json")
    seed_path = root / f"seed-{tag}.json"
    seed_path.unlink(missing_ok=True)
    seed_data = builder.seed(
        root, PAGE, props, caps, parent_seed=parent_seed, dispositions=disp,
        accepted_base_ref=base_sha, allowed_lines=list(allowed_lines),
    )
    builder.write_json(seed_path, seed_data)
    packet_path = root / f"packet-{tag}.json"
    packet_path.unlink(missing_ok=True)
    pkt = builder.packet(
        root, seed_path, prior_seed=parent_seed, prior_verdicts=prior_verdicts,
        requested=list(reverify), accepted_base_ref=base_sha,
    )
    builder.write_json(packet_path, pkt)
    selected = builder.batch_packet(packet_path, PARENT_TASK, 1)
    claims = []
    for claim in selected["claims"]:
        ref = claim["candidate_source_refs"][0]
        source = selected["sources"][ref]
        row = {
            "claim_id": claim["claim_id"],
            "verdict": (verdicts_map or {}).get(claim["claim_id"], "SUPPORTED"),
            "source": {
                "retrieval_uri": source["retrieval_uri"],
                "snapshot_digest": source["snapshot_digest"],
                "quote": source["text"].splitlines()[0],
                "locator": "line 1",
            },
            "rationale": f"Fixture judgment ({tag}).",
        }
        if claim.get("claim_class") == "author_guidance":
            del row["source"]
            row.update(
                verifier_class="author_guidance",
                advice_label={"text": "## Alpha", "line": 5},
                premises=[],
            )
        elif "guidance_policy" in selected:
            row["verifier_class"] = "factual"
        claims.append(row)
    reply = {
        "schema": builder.BATCH_SCHEMA,
        **{k: selected[k] for k in ("page_digest", "seed_digest", "packet_digest", "parent_task", "batch")},
        **({"guidance_policy": selected["guidance_policy"]} if "guidance_policy" in selected else {}),
        "claims": claims,
        "omissions": list(omissions or []),
    }
    task = f"{PARENT_TASK}-{tag}-b1-{family}"
    nonce = f"{task}-{builder.digest(json.dumps(reply).encode())[7:15]}"
    run = {
        "task_id": task, "run_nonce": nonce, "parent_task_id": PARENT_TASK, "model": model,
        "status": "done", "result": json.dumps(reply),
        "started_at": "2027-01-01T10:00:00+00:00", "finished_at": "2027-01-01T10:01:00+00:00", "duration_s": 60.0,
    }
    base_tests.settle(run)
    attempt = {"batch": 1, "family": family, "dispatch": run}
    merged = builder.merge_batches(packet_path, PARENT_TASK, [attempt])
    verdicts_rel = f"{builder.REVIEW_DIR.as_posix()}/verdicts-{tag}.json"
    if commit_verdicts:
        to_commit = {verdicts_rel: json.dumps(merged)}
        if commit_packet:
            to_commit[f"{builder.REVIEW_DIR.as_posix()}/packet-{tag}.json"] = packet_path.read_text()
        base_tests._commit(root, to_commit)
    return seed_path, packet_path, caps, root / verdicts_rel, merged


# #5260 AC-01, AC-02, AC-03, AC-06: one changed line sends one statement; closing an omission sends only the added claim.
def test_chained_correction_one_changed_line_sends_one_statement(accepted_repo):
    """Defect class (#5260): round 2 of a repair cannot build on round 1 and re-reads all round 1 claims."""
    root, base_sha, captures, _ = accepted_repo
    page_r1 = BASE_PAGE.replace("umask 077", "(umask 077)")
    r1_seed, r1_pkt, _, r1_verdicts, _ = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11", "15"),
        parent_seed=None, prior_verdicts=None, kept_uris={URL_ALPHA, URL_GAMMA}, tag="r1",
    )
    assert [e["claim_id"] for e in builder.read_json(r1_pkt)["lineage"]["reverified"]] == ["B1"]

    # Round 2 changes ONE line in Gamma (G1); B1 from round 1 + A1, A2 from base must all stay kept.
    page_r2 = page_r1.replace("Gamma depends on `lab_setup` creating the workspace.", "Gamma depends on `lab_setup` for the workspace.")
    r2_seed, r2_pkt, r2_caps, _, r2_merged = _chained_round(
        root, base_sha, captures, page_r2, allowed_lines=("11", "15"),
        parent_seed=r1_seed, prior_verdicts=r1_verdicts, kept_uris={URL_ALPHA}, tag="r2",
    )
    r2_lin = builder.read_json(r2_pkt)["lineage"]
    assert [(e["claim_id"], e["reason"]) for e in r2_lin["reverified"]] == [("G1", "touched")]
    carried = {p["claim_id"]: p for p in r2_lin["carried"]}
    assert sorted(carried) == ["A1", "A2", "B1"]
    assert carried["B1"]["prior_packet_digest"] == builder.digest(r1_pkt.read_bytes())
    assert carried["B1"]["judged_by"]["task"] == f"{PARENT_TASK}-r1-b1-anthropic"
    assert carried["B1"]["judged_by"]["identity"] == "claude-verifier"
    assert carried["B1"]["judged_by"]["family"] == "anthropic"

    rec = builder.receipt(
        root, r2_seed, r2_pkt, r2_merged, r2_caps,
        prior_seed=r1_seed, prior_verdicts=r1_verdicts, accepted_base_ref=base_sha,
    )
    checked = builder.check(
        root, r2_seed, rec, r2_caps,
        accepted_base_ref=base_sha, prior_seed=r1_seed, prior_verdicts=r1_verdicts,
    )
    assert checked["accepted"] is True
    assert checked["correction"]["reverified_claims"] == 1
    assert checked["correction"]["carried_claims"] == 3

    # AC-06: an omission reported in round 3 is closed in round 4 by reading ONLY the added claim.
    r3_seed, r3_pkt, _, r3_verdicts, _ = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11",),
        parent_seed=None, prior_verdicts=None, kept_uris={URL_ALPHA, URL_GAMMA},
        tag="r3", omissions=["line 12: echo ready"],
    )

    def add_echo_claim(props):
        props["claims"].append({
            "claim_id": "B2", "claim_text": "echo ready", "line_start": 12, "line_end": 12,
            "kind": "external", "candidate_sources": [{"capture": str(captures[URL_BETA])}],
        })

    r4_seed, r4_pkt, r4_caps, _, r4_merged = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11",),
        parent_seed=r3_seed, prior_verdicts=r3_verdicts, kept_uris={URL_ALPHA, URL_GAMMA},
        claims_mutator=add_echo_claim, tag="r4",
    )
    r4_lin = builder.read_json(r4_pkt)["lineage"]
    assert [(e["claim_id"], e["reason"]) for e in r4_lin["reverified"]] == [("B2", "added")]
    assert [p["claim_id"] for p in r4_lin["carried"]] == ["A1", "A2", "B1", "G1"]
    assert r4_lin["census_scope"] == "page"
    rec4 = builder.receipt(
        root, r4_seed, r4_pkt, r4_merged, r4_caps,
        prior_seed=r3_seed, prior_verdicts=r3_verdicts, accepted_base_ref=base_sha,
    )
    assert builder.check(
        root, r4_seed, rec4, r4_caps,
        accepted_base_ref=base_sha, prior_seed=r3_seed, prior_verdicts=r3_verdicts,
    )["accepted"] is True


# #5260 AC-01: a source's bytes change under the same address -> only statements citing it are read again.
def test_chained_correction_source_bytes_change_under_same_address(accepted_repo, monkeypatch):
    """Defect class (#5260): a kept answer survives after its source's captured bytes change under the same URI."""
    root, base_sha, captures, _ = accepted_repo
    page_r1 = BASE_PAGE.replace("umask 077", "(umask 077)")
    r1_seed, _, _, r1_verdicts, _ = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11",),
        parent_seed=None, prior_verdicts=None, kept_uris={URL_ALPHA, URL_GAMMA}, tag="sb1",
    )
    # Recapture URL_BETA under the EXACT same address with different bytes.
    captures_v2 = {
        **captures,
        URL_BETA: _capture(root, monkeypatch, URL_BETA, "umask 077 updated upstream wording.", "beta-v2"),
    }
    _, r2_pkt, _, _, _ = _chained_round(
        root, base_sha, captures_v2, page_r1, allowed_lines=("11",),
        parent_seed=r1_seed, prior_verdicts=r1_verdicts, kept_uris={URL_ALPHA, URL_GAMMA}, tag="sb2",
    )
    lin = builder.read_json(r2_pkt)["lineage"]
    assert [(e["claim_id"], e["reason"]) for e in lin["reverified"]] == [("B1", "source_changed")]
    assert [p["claim_id"] for p in lin["carried"]] == ["A1", "A2", "G1"]


# #5260 AC-01: a quote is no longer in the source (same URL and snapshot_digest, redacted span) -> re-read!
def test_quote_no_longer_in_source_forces_reverification(accepted_repo, fake_scanner):
    """Defect class (#5260): a kept answer is carried even though its quote vanished from unredacted source text."""
    root, base_sha, captures, _ = accepted_repo
    page_r1 = BASE_PAGE.replace("umask 077", "(umask 077)")
    r1_seed, _, _, r1_verdicts, _ = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11",),
        parent_seed=None, prior_verdicts=None, kept_uris={URL_ALPHA, URL_GAMMA}, tag="q1",
    )
    # Same URL_BETA and exact same raw bytes / snapshot_digest, but a scanner finding redacts inside B1's quote.
    fake_scanner(("MockSecret", "subshell", "subshell"))
    _, r2_pkt, _, _, _ = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11",),
        parent_seed=r1_seed, prior_verdicts=r1_verdicts, kept_uris={URL_ALPHA, URL_GAMMA}, tag="q2",
    )
    lin = builder.read_json(r2_pkt)["lineage"]
    assert [(e["claim_id"], e["reason"]) for e in lin["reverified"]] == [("B1", "quote_missing")]
    assert [p["claim_id"] for p in lin["carried"]] == ["A1", "A2", "G1"]


# #5260 AC-01: changing a claim's class forces re-verification while unchanged claims stay kept.
def test_chained_correction_class_change_forces_reverification(accepted_repo):
    """Defect class (#5260): changing a statement's class fails to force that statement back to readers."""
    root, base_sha, captures, _ = accepted_repo
    page_r1 = BASE_PAGE.replace("umask 077", "(umask 077)")

    def mark_a1_guidance(props):
        props["claims"][0].update(claim_class="author_guidance", premises={})

    r1_seed, _, _, r1_verdicts, _ = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11",),
        parent_seed=None, prior_verdicts=None, kept_uris={URL_ALPHA, URL_GAMMA},
        claims_mutator=mark_a1_guidance, tag="cls1",
    )

    def mark_a1_and_b1_guidance(props):
        props["claims"][0].update(claim_class="author_guidance", premises={})
        props["claims"][2].update(claim_class="author_guidance", premises={})

    _, r2_pkt, _, _, _ = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11",),
        parent_seed=r1_seed, prior_verdicts=r1_verdicts, kept_uris={URL_ALPHA, URL_GAMMA},
        claims_mutator=mark_a1_and_b1_guidance, tag="cls2",
    )
    lin = builder.read_json(r2_pkt)["lineage"]
    assert [(e["claim_id"], e["reason"]) for e in lin["reverified"]] == [("B1", "claim_class_changed")]
    assert [p["claim_id"] for p in lin["carried"]] == ["A1", "A2", "G1"]


# #5260 AC-04: a refusal or unclear answer is never left out; flipping a refusal (including a premise refusal) needs adjudication.
def test_refusal_and_unclear_answer_never_left_out_or_silently_dropped(accepted_repo):
    """Defect class (#5260 AC-04): an earlier refusal (claim or guidance premise) or unclear answer disappears on a later round."""
    root, base_sha, captures, _ = accepted_repo
    page_r1 = BASE_PAGE.replace("umask 077", "(umask 077)")

    # 1. Refusal (UNSUPPORTED) on B1 is kept with full weight; asking again and getting SUPPORTED triggers verdict_flip.
    r1_seed, _, _, r1_verdicts, _ = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11",),
        parent_seed=None, prior_verdicts=None, kept_uris={URL_ALPHA, URL_GAMMA},
        tag="ref1", verdicts_map={"B1": "UNSUPPORTED"},
    )
    r2_seed, r2_pkt, r2_caps, _, r2_merged = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11",),
        parent_seed=r1_seed, prior_verdicts=r1_verdicts, kept_uris={URL_ALPHA, URL_GAMMA},
        tag="ref2", reverify=("B1",), verdicts_map={"B1": "SUPPORTED"}, family="google", model="gemini-verifier",
    )
    with pytest.raises(builder.BatchRefusal) as flipped:
        builder.receipt(
            root, r2_seed, r2_pkt, r2_merged, r2_caps,
            prior_seed=r1_seed, prior_verdicts=r1_verdicts, accepted_base_ref=base_sha, requested=["B1"],
        )
    assert flipped.value.code == "verdict_flip"

    # 2. Unclear answer (UNREADABLE) on B1 is never skipped; next round forces B1 back with prior_unreadable.
    u1_seed, _, _, u1_verdicts, _ = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11",),
        parent_seed=None, prior_verdicts=None, kept_uris={URL_ALPHA, URL_GAMMA},
        tag="unc1", verdicts_map={"B1": "UNREADABLE"},
    )
    _, u2_pkt, _, _, _ = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11",),
        parent_seed=u1_seed, prior_verdicts=u1_verdicts, kept_uris={URL_ALPHA, URL_GAMMA}, tag="unc2",
    )
    assert [(e["claim_id"], e["reason"]) for e in builder.read_json(u2_pkt)["lineage"]["reverified"]] == [("B1", "prior_unreadable")]

    # 2b. Finding refusal-lost-through-unreadable: UNSUPPORTED -> UNREADABLE -> SUPPORTED MUST trigger verdict_flip!
    ru2_seed, _, _, ru2_verdicts, _ = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11",),
        parent_seed=r1_seed, prior_verdicts=r1_verdicts, kept_uris={URL_ALPHA, URL_GAMMA},
        tag="ru2", reverify=("B1",), verdicts_map={"B1": "UNREADABLE"}, family="google", model="gemini-verifier",
    )
    ru3_seed, ru3_pkt, ru3_caps, _, ru3_merged = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11",),
        parent_seed=ru2_seed, prior_verdicts=ru2_verdicts, kept_uris={URL_ALPHA, URL_GAMMA},
        tag="ru3", verdicts_map={"B1": "SUPPORTED"}, family="google", model="gemini-verifier",
    )
    ru3_rev = builder.read_json(ru3_pkt)["lineage"]["reverified"]
    assert [(e["claim_id"], e["reason"], e["prior_verdict"]) for e in ru3_rev] == [("B1", "prior_unreadable", "UNSUPPORTED")]
    with pytest.raises(builder.BatchRefusal) as lost_flip:
        builder.receipt(
            root, ru3_seed, ru3_pkt, ru3_merged, ru3_caps,
            prior_seed=ru2_seed, prior_verdicts=ru2_verdicts, accepted_base_ref=base_sha,
        )
    assert lost_flip.value.code == "verdict_flip"
    # Even a forged receipt bypassing receipt() is refused by check() without a deciding reader!
    forged_ru3 = {
        "schema": builder.SCHEMA, "schema_version": 1, "disposition": "applicable",
        "page_digest": ru3_merged["page_digest"], "seed_digest": ru3_merged["seed_digest"],
        "packet_digest": ru3_merged["packet_digest"],
        "coverage": {"material_claim_ids": ["A1", "A2", "B1", "G1"], "reviewed_claim_ids": ["A1", "A2", "B1", "G1"], "uncovered_claim_ids": []},
        "claims": ru3_merged["claims"], "author": builder.read_json(ru3_seed)["author"],
        "verifier": ru3_merged["verifier"], "run": ru3_merged["run"], "lineage": ru3_merged["lineage"],
    }
    with pytest.raises(builder.BatchRefusal) as chk_flip:
        builder.check(
            root, ru3_seed, forged_ru3, ru3_caps,
            accepted_base_ref=base_sha, prior_seed=ru2_seed, prior_verdicts=ru2_verdicts,
        )
    assert chk_flip.value.code == "verdict_flip"
    # A third-family deciding reader (xai, neither openai author nor google flipper) resolves the refusal!
    adj_sel = builder.batch_packet(ru3_pkt, PARENT_TASK, None, "B1")
    adj_src = adj_sel["sources"][URL_BETA]
    adj_reply = {
        "schema": builder.BATCH_SCHEMA,
        **{k: adj_sel[k] for k in ("page_digest", "seed_digest", "packet_digest", "parent_task", "batch", "adjudicate")},
        "claims": [{
            "claim_id": "B1", "verdict": "SUPPORTED",
            "source": {"retrieval_uri": URL_BETA, "snapshot_digest": adj_src["snapshot_digest"],
                       "quote": adj_src["text"].splitlines()[0], "locator": "line 1"},
            "rationale": "Deciding reader confirms B1.",
        }],
        "omissions": [],
    }
    adj_run = {"task_id": f"{PARENT_TASK}-ru3-adj", "run_nonce": "ru3adjnonce", "parent_task_id": PARENT_TASK,
               "model": "grok-verifier", "status": "done", "result": json.dumps(adj_reply)}
    base_tests.settle(adj_run)
    b1_sel = builder.batch_packet(ru3_pkt, PARENT_TASK, 1)
    b1_src = b1_sel["sources"][URL_BETA]
    b1_reply = {
        "schema": builder.BATCH_SCHEMA,
        **{k: b1_sel[k] for k in ("page_digest", "seed_digest", "packet_digest", "parent_task", "batch")},
        "claims": [{
            "claim_id": "B1", "verdict": "SUPPORTED",
            "source": {"retrieval_uri": URL_BETA, "snapshot_digest": b1_src["snapshot_digest"],
                       "quote": b1_src["text"].splitlines()[0], "locator": "line 1"},
            "rationale": "Round 3 supports B1.",
        }],
        "omissions": [],
    }
    b1_run = {"task_id": f"{PARENT_TASK}-ru3-b1-adj", "run_nonce": "ru3b1nonce", "parent_task_id": PARENT_TASK,
              "model": "gemini-verifier", "status": "done", "result": json.dumps(b1_reply)}
    base_tests.settle(b1_run)
    ru3_adjudicated = builder.merge_batches(
        ru3_pkt, PARENT_TASK,
        [{"batch": 1, "family": "google", "dispatch": b1_run}, {"adjudicate": "B1", "family": "xai", "dispatch": adj_run}],
    )
    ru3_rec = builder.receipt(
        root, ru3_seed, ru3_pkt, ru3_adjudicated, ru3_caps,
        prior_seed=ru2_seed, prior_verdicts=ru2_verdicts, accepted_base_ref=base_sha,
    )
    assert builder.check(
        root, ru3_seed, ru3_rec, ru3_caps,
        accepted_base_ref=base_sha, prior_seed=ru2_seed, prior_verdicts=ru2_verdicts,
    )["accepted"] is True

    # 3. Guidance premise refusal (top-level SUPPORTED, premise UNSUPPORTED) cannot disappear when re-asked!
    def mark_b1_guidance_with_premise(props):
        props["claims"][2].update(claim_class="author_guidance", premises={"P1": "umask 077 preserves caller mask."})

    base_tests._commit(root, {PAGE: page_r1})
    gp_props = _proposals(page_r1, captures, kept_uris={URL_ALPHA, URL_GAMMA}, beta_line="(umask 077)")
    mark_b1_guidance_with_premise(gp_props)
    gp_disp = _dispositions(root, page_r1, gp_props, "disp-gp1.json")
    gp1_seed = root / "seed-gp1.json"
    builder.write_json(gp1_seed, builder.seed(
        root, PAGE, gp_props, root / "caps-gp1", dispositions=gp_disp,
        accepted_base_ref=base_sha, allowed_lines=["11"],
    ))
    gp1_pkt = root / "packet-gp1.json"
    builder.write_json(gp1_pkt, builder.packet(root, gp1_seed, accepted_base_ref=base_sha))
    sel1 = builder.batch_packet(gp1_pkt, PARENT_TASK, 1)
    gp_claims_1 = []
    for claim in sel1["claims"]:
        if claim["claim_id"] == "B1":
            gp_claims_1.append({
                "claim_id": "B1", "verdict": "SUPPORTED", "verifier_class": "author_guidance",
                "advice_label": {"text": "## Beta", "line": 8},
                "premises": [{"premise_id": "P1", "premise_text": "umask 077 preserves caller mask.",
                              "verdict": "UNSUPPORTED", "rationale": "Not established."}],
                "rationale": "Premise P1 refused.",
            })
        else:
            ref = claim["candidate_source_refs"][0]
            src = sel1["sources"][ref]
            gp_claims_1.append({
                "claim_id": claim["claim_id"], "verdict": "SUPPORTED", "verifier_class": "factual",
                "source": {"retrieval_uri": src["retrieval_uri"], "snapshot_digest": src["snapshot_digest"],
                           "quote": src["text"].splitlines()[0], "locator": "line 1"},
                "rationale": "Fixture.",
            })
    rep1 = {
        "schema": builder.BATCH_SCHEMA,
        **{k: sel1[k] for k in ("page_digest", "seed_digest", "packet_digest", "guidance_policy", "parent_task", "batch")},
        "claims": gp_claims_1, "omissions": [],
    }
    run1 = {"task_id": f"{PARENT_TASK}-gp1", "run_nonce": "gp1nonce", "parent_task_id": PARENT_TASK,
            "model": "claude-verifier", "status": "done", "result": json.dumps(rep1)}
    base_tests.settle(run1)
    gp1_merged = builder.merge_batches(gp1_pkt, PARENT_TASK, [{"batch": 1, "family": "anthropic", "dispatch": run1}])
    gp1_vrel = f"{builder.REVIEW_DIR.as_posix()}/verdicts-gp1.json"
    gp1_prel = f"{builder.REVIEW_DIR.as_posix()}/packet-gp1.json"
    base_tests._commit(root, {gp1_vrel: json.dumps(gp1_merged), gp1_prel: gp1_pkt.read_text()})
    # Round 2 re-reads B1 (prior_disputed) and returns P1 SUPPORTED -> MUST trigger verdict_flip!
    gp2_seed = root / "seed-gp2.json"
    builder.write_json(gp2_seed, builder.seed(
        root, PAGE, gp_props, root / "caps-gp2", parent_seed=gp1_seed, dispositions=gp_disp,
        accepted_base_ref=base_sha, allowed_lines=["11"],
    ))
    gp2_pkt = root / "packet-gp2.json"
    builder.write_json(gp2_pkt, builder.packet(
        root, gp2_seed, prior_seed=gp1_seed, prior_verdicts=root / gp1_vrel, accepted_base_ref=base_sha,
    ))
    sel2 = builder.batch_packet(gp2_pkt, PARENT_TASK, 1)
    beta_src = sel2["sources"][URL_BETA]
    rep2 = {
        "schema": builder.BATCH_SCHEMA,
        **{k: sel2[k] for k in ("page_digest", "seed_digest", "packet_digest", "guidance_policy", "parent_task", "batch")},
        "claims": [{
            "claim_id": "B1", "verdict": "SUPPORTED", "verifier_class": "author_guidance",
            "advice_label": {"text": "## Beta", "line": 8},
            "premises": [{"premise_id": "P1", "premise_text": "umask 077 preserves caller mask.",
                          "verdict": "SUPPORTED", "rationale": "Now supported.",
                          "source": {"retrieval_uri": URL_BETA, "snapshot_digest": beta_src["snapshot_digest"],
                                     "quote": beta_src["text"].splitlines()[0], "locator": "line 1"}}],
            "rationale": "Now supported.",
        }],
        "omissions": [],
    }
    run2 = {"task_id": f"{PARENT_TASK}-gp2", "run_nonce": "gp2nonce", "parent_task_id": PARENT_TASK,
            "model": "gemini-verifier", "status": "done", "result": json.dumps(rep2)}
    base_tests.settle(run2)
    gp2_merged = builder.merge_batches(gp2_pkt, PARENT_TASK, [{"batch": 1, "family": "google", "dispatch": run2}])
    editorial = {"schema": base_tests.EDITORIAL_SCHEMA, "page_digest": sel2["page_digest"],
                 "reviewer": {"identity": "ed", "family": "anthropic", "evidence_ref": "ed/1"},
                 "approved_claim_ids": ["B1"]}
    with pytest.raises(builder.BatchRefusal) as premise_flip:
        builder.receipt(
            root, gp2_seed, gp2_pkt, gp2_merged, root / "caps-gp2",
            prior_seed=gp1_seed, prior_verdicts=root / gp1_vrel, editorial=editorial, accepted_base_ref=base_sha,
        )
    assert premise_flip.value.code == "verdict_flip"

    # 4. Finding partial-merge-omits-settled-refusal: partial verdict sets are refused as parents and --partial is absent.
    partial_verdicts = copy.deepcopy(gp1_merged)
    partial_verdicts["run"]["status"] = "partial"
    partial_verdicts["claims"] = [c for c in partial_verdicts["claims"] if c["claim_id"] != "B1"]
    partial_rel = f"{builder.REVIEW_DIR.as_posix()}/verdicts-partial.json"
    base_tests._commit(root, {partial_rel: json.dumps(partial_verdicts)})
    with pytest.raises(ValueError, match="prior verifier run incomplete"):
        builder.packet(
            root, gp2_seed, prior_seed=gp1_seed, prior_verdicts=root / partial_rel, accepted_base_ref=base_sha,
        )


# #5260 AC-03: a kept answer naming a packet (or prior verdict record) that is not committed is refused.
def test_kept_answer_naming_uncommitted_packet_is_refused(accepted_repo):
    """Defect class (#5260 AC-03, packet-digest-is-not-committed-packet): uncommitted packet bytes still allow carrying."""
    root, base_sha, captures, _ = accepted_repo
    page_r1 = BASE_PAGE.replace("umask 077", "(umask 077)")
    # 0. Finding packet-digest-is-not-committed-packet: commit r1 verdicts WITHOUT committing r1 packet bytes.
    uc0_seed, _, _, uc0_verdicts, _ = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11", "15"),
        parent_seed=None, prior_verdicts=None, kept_uris={URL_ALPHA, URL_GAMMA},
        tag="uc0", commit_packet=False,
    )
    page_r2 = page_r1.replace("Gamma depends on `lab_setup` creating the workspace.", "Gamma depends on `lab_setup` for the workspace.")
    _, uc0_r2_pkt, _, _, _ = _chained_round(
        root, base_sha, captures, page_r2, allowed_lines=("11", "15"),
        parent_seed=uc0_seed, prior_verdicts=uc0_verdicts, kept_uris={URL_ALPHA}, tag="uc0r2",
    )
    uc0_lin = builder.read_json(uc0_r2_pkt)["lineage"]
    assert ("B1", "prior_packet_uncommitted") in [(e["claim_id"], e["reason"]) for e in uc0_lin["reverified"]]
    assert "B1" not in [p["claim_id"] for p in uc0_lin["carried"]]

    # Now commit BOTH packet and verdicts for r1, so B1 carries cleanly into r2.
    r1_seed, r1_pkt, _, r1_verdicts, r1_merged = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11", "15"),
        parent_seed=None, prior_verdicts=None, kept_uris={URL_ALPHA, URL_GAMMA}, tag="uc1",
    )
    r2_seed, r2_pkt, r2_caps, _, r2_merged = _chained_round(
        root, base_sha, captures, page_r2, allowed_lines=("11", "15"),
        parent_seed=r1_seed, prior_verdicts=r1_verdicts, kept_uris={URL_ALPHA}, tag="uc2",
    )
    rec = builder.receipt(
        root, r2_seed, r2_pkt, r2_merged, r2_caps,
        prior_seed=r1_seed, prior_verdicts=r1_verdicts, accepted_base_ref=base_sha,
    )
    assert builder.check(
        root, r2_seed, rec, r2_caps,
        accepted_base_ref=base_sha, prior_seed=r1_seed, prior_verdicts=r1_verdicts,
    )["accepted"] is True

    # 1. Passing an uncommitted prior verdicts file to packet() is refused.
    uncommitted = root / builder.REVIEW_DIR / "uncommitted-verdicts.json"
    uncommitted.write_text(json.dumps(r1_merged))
    with pytest.raises(ValueError, match="committed unchanged at HEAD"):
        builder.packet(root, r2_seed, prior_seed=r1_seed, prior_verdicts=uncommitted, accepted_base_ref=base_sha)

    # 2. A kept answer whose prior_packet_digest does not match any committed packet blob is refused by check()!
    forged_pkt = copy.deepcopy(rec)
    for proof in forged_pkt["lineage"]["carried"]:
        if proof["claim_id"] == "B1":
            proof["prior_packet_digest"] = "sha256:" + "f" * 64
    with pytest.raises(ValueError, match="differ from the rebuilt lineage"):
        builder.check(
            root, r2_seed, forged_pkt, r2_caps,
            accepted_base_ref=base_sha, prior_seed=r1_seed, prior_verdicts=r1_verdicts,
        )

    # 3. Even on a non-correction fix-round receipt (no --accepted-base), check() refuses an uncommitted packet blob!
    non_corr_seed_data = {k: v for k, v in builder.read_json(r2_seed).items() if k != "correction"}
    non_corr_seed = root / "non-corr-seed.json"
    builder.write_json(non_corr_seed, non_corr_seed_data)
    non_corr_rec = copy.deepcopy(rec)
    non_corr_rec["seed_digest"] = builder.digest(non_corr_seed.read_bytes())
    del non_corr_rec["lineage"]["correction"]
    assert builder.check(root, non_corr_seed, non_corr_rec)["accepted"] is True
    # Remove the committed packet blob for r1 while leaving r1's verdicts committed -> check() MUST refuse!
    builder.git(root, "rm", "-q", f"{builder.REVIEW_DIR.as_posix()}/packet-uc1.json")
    builder.git(root, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid",
                "commit", "-q", "-m", "remove r1 packet blob")
    with pytest.raises(ValueError, match="names a packet that is not committed"):
        builder.check(root, non_corr_seed, non_corr_rec)

    # 4. And check() refuses a kept answer whose prior_verdicts_digest is not committed!
    forged_verdicts = copy.deepcopy(rec)
    forged_verdicts["seed_digest"] = builder.digest(non_corr_seed.read_bytes())
    del forged_verdicts["lineage"]["correction"]
    forged_verdicts["lineage"]["carried"][0]["prior_verdicts_digest"] = "sha256:" + "e" * 64
    with pytest.raises(ValueError, match="uncommitted prior verdict record"):
        builder.check(root, non_corr_seed, forged_verdicts)


# #5260 AC-05 (finding carried-model-family-mismatch): mislabeled family on a carried reader is refused.
def test_carried_model_family_mismatch_is_refused(accepted_repo):
    """Defect class (carried-model-family-mismatch): OpenAI reader mislabeled as google carries for an OpenAI author."""
    root, base_sha, captures, _ = accepted_repo
    page_r1 = BASE_PAGE.replace("umask 077", "(umask 077)")

    def anthropic_author(props):
        props["author"] = {"identity": "claude-author", "family": "anthropic", "evidence_ref": "fixture/work"}

    r1_seed, r1_pkt, _, r1_verdicts, r1_merged = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11", "15"),
        parent_seed=None, prior_verdicts=None, kept_uris={URL_ALPHA, URL_GAMMA},
        claims_mutator=anthropic_author, tag="mf1", family="openai", model="gpt-verifier",
    )
    # Tamper the committed verdict record's family label from openai to google while keeping model gpt-verifier.
    tampered = copy.deepcopy(r1_merged)
    tampered["verifier"]["family"] = "google"
    tampered["run"]["batches"][0]["verifier"]["family"] = "google"
    tampered_rel = f"{builder.REVIEW_DIR.as_posix()}/verdicts-mf1-tampered.json"
    base_tests._commit(root, {tampered_rel: json.dumps(tampered)})
    # Round 2 by an OpenAI author MUST refuse to trust the mislabeled verdict record.
    page_r2 = page_r1.replace("Gamma depends on `lab_setup` creating the workspace.", "Gamma depends on `lab_setup` for the workspace.")
    base_tests._commit(root, {PAGE: page_r2})
    r2_props = _proposals(page_r2, captures, kept_uris={URL_ALPHA}, beta_line="(umask 077)")
    r2_disp = _dispositions(root, page_r2, r2_props, "disp-mf2.json")
    r2_seed = root / "seed-mf2.json"
    builder.write_json(r2_seed, builder.seed(
        root, PAGE, r2_props, root / "caps-mf2", parent_seed=r1_seed, dispositions=r2_disp,
        accepted_base_ref=base_sha, allowed_lines=["11", "15"],
    ))
    with pytest.raises(ValueError, match="records family google for a openai model"):
        builder.packet(
            root, r2_seed, prior_seed=r1_seed, prior_verdicts=root / tampered_rel, accepted_base_ref=base_sha,
        )


# #5260 AC-01 (finding guidance-label-line-shift): unchanged advice label that only shifted lines stays carried.
def test_guidance_label_line_shift_stays_carried_and_rebinds(accepted_repo):
    """Defect class (guidance-label-line-shift): inserting a line in an earlier section invalidates an unchanged guidance label."""
    root, base_sha, captures, _ = accepted_repo
    page_r1 = BASE_PAGE.replace("umask 077", "(umask 077)")

    def mark_g1_guidance(props):
        props["claims"][3].update(claim_class="author_guidance", premises={})

    base_tests._commit(root, {PAGE: page_r1})
    p1_props = _proposals(page_r1, captures, kept_uris={URL_ALPHA, URL_GAMMA}, beta_line="(umask 077)")
    mark_g1_guidance(p1_props)
    p1_disp = _dispositions(root, page_r1, p1_props, "disp-gs1.json")
    s1 = root / "seed-gs1.json"
    builder.write_json(s1, builder.seed(
        root, PAGE, p1_props, root / "caps-gs1", dispositions=p1_disp,
        accepted_base_ref=base_sha, allowed_lines=["11"],
    ))
    pkt1 = root / "packet-gs1.json"
    builder.write_json(pkt1, builder.packet(root, s1, accepted_base_ref=base_sha))
    sel1 = builder.batch_packet(pkt1, PARENT_TASK, 1)
    gamma_heading_line = page_r1.splitlines().index("## Gamma") + 1
    rows1 = []
    for claim in sel1["claims"]:
        if claim["claim_id"] == "G1":
            rows1.append({
                "claim_id": "G1", "verdict": "SUPPORTED", "verifier_class": "author_guidance",
                "advice_label": {"text": "## Gamma", "line": gamma_heading_line},
                "premises": [], "rationale": "Confirmed guidance label.",
            })
        else:
            ref = claim["candidate_source_refs"][0]
            src = sel1["sources"][ref]
            rows1.append({
                "claim_id": claim["claim_id"], "verdict": "SUPPORTED", "verifier_class": "factual",
                "source": {"retrieval_uri": src["retrieval_uri"], "snapshot_digest": src["snapshot_digest"],
                           "quote": src["text"].splitlines()[0], "locator": "line 1"},
                "rationale": "Fixture.",
            })
    rep1 = {
        "schema": builder.BATCH_SCHEMA,
        **{k: sel1[k] for k in ("page_digest", "seed_digest", "packet_digest", "guidance_policy", "parent_task", "batch")},
        "claims": rows1, "omissions": [],
    }
    run1 = {"task_id": f"{PARENT_TASK}-gs1", "run_nonce": "gs1nonce", "parent_task_id": PARENT_TASK,
            "model": "claude-verifier", "status": "done", "result": json.dumps(rep1)}
    base_tests.settle(run1)
    v1_merged = builder.merge_batches(pkt1, PARENT_TASK, [{"batch": 1, "family": "anthropic", "dispatch": run1}])
    v1_rel = f"{builder.REVIEW_DIR.as_posix()}/verdicts-gs1.json"
    p1_rel = f"{builder.REVIEW_DIR.as_posix()}/packet-gs1.json"
    base_tests._commit(root, {v1_rel: json.dumps(v1_merged), p1_rel: pkt1.read_text()})

    # Round 2 inserts a line in ## Beta (earlier sibling section), shifting ## Gamma and G1 down by 1 line!
    page_r2 = page_r1.replace("(umask 077)", "# keep caller mask\n(umask 077)")
    base_tests._commit(root, {PAGE: page_r2})
    p2_props = _proposals(page_r2, captures, kept_uris={URL_ALPHA, URL_GAMMA}, beta_line="(umask 077)")
    mark_g1_guidance(p2_props)
    p2_disp = _dispositions(root, page_r2, p2_props, "disp-gs2.json")
    s2 = root / "seed-gs2.json"
    builder.write_json(s2, builder.seed(
        root, PAGE, p2_props, root / "caps-gs2", parent_seed=s1, dispositions=p2_disp,
        accepted_base_ref=base_sha, allowed_lines=["11"],
    ))
    pkt2 = root / "packet-gs2.json"
    builder.write_json(pkt2, builder.packet(
        root, s2, prior_seed=s1, prior_verdicts=root / v1_rel, accepted_base_ref=base_sha,
    ))
    lin2 = builder.read_json(pkt2)["lineage"]
    # G1 MUST be carried (NOT guidance_label_changed!), with only B1 re-verified!
    assert [(e["claim_id"], e["reason"]) for e in lin2["reverified"]] == [("B1", "affected")]
    assert "G1" in [p["claim_id"] for p in lin2["carried"]]
    assert lin2["prior_rows"]["G1"]["row"]["advice_label"] == {"text": "## Gamma", "line": gamma_heading_line + 1}

    sel2 = builder.batch_packet(pkt2, PARENT_TASK, 1)
    beta_src = sel2["sources"][URL_BETA]
    rep2 = {
        "schema": builder.BATCH_SCHEMA,
        **{k: sel2[k] for k in ("page_digest", "seed_digest", "packet_digest", "guidance_policy", "parent_task", "batch")},
        "claims": [{
            "claim_id": "B1", "verdict": "SUPPORTED", "verifier_class": "factual",
            "source": {"retrieval_uri": URL_BETA, "snapshot_digest": beta_src["snapshot_digest"],
                       "quote": beta_src["text"].splitlines()[0], "locator": "line 1"},
            "rationale": "Re-verified B1.",
        }],
        "omissions": [],
    }
    run2 = {"task_id": f"{PARENT_TASK}-gs2", "run_nonce": "gs2nonce", "parent_task_id": PARENT_TASK,
            "model": "gemini-verifier", "status": "done", "result": json.dumps(rep2)}
    base_tests.settle(run2)
    v2_merged = builder.merge_batches(pkt2, PARENT_TASK, [{"batch": 1, "family": "google", "dispatch": run2}])
    editorial = {"schema": base_tests.EDITORIAL_SCHEMA, "page_digest": sel2["page_digest"],
                 "reviewer": {"identity": "claude-ed", "family": "anthropic", "evidence_ref": "ed/1"},
                 "approved_claim_ids": ["G1"]}
    rec2 = builder.receipt(
        root, s2, pkt2, v2_merged, root / "caps-gs2",
        prior_seed=s1, prior_verdicts=root / v1_rel, editorial=editorial, accepted_base_ref=base_sha,
    )
    assert builder.check(
        root, s2, rec2, root / "caps-gs2",
        accepted_base_ref=base_sha, prior_seed=s1, prior_verdicts=root / v1_rel,
    )["accepted"] is True


# #5260 AC-07 (finding packet-rule-hits-accepted-answers): answers already accepted in the committed ledger stay valid.
def test_check_accepts_committed_legacy_lineage_receipt(accepted_repo):
    """Defect class (packet-rule-hits-accepted-answers): check refuses a legacy lineage receipt already accepted in the ledger."""
    root, base_sha, captures, _ = accepted_repo
    page_r1 = BASE_PAGE.replace("umask 077", "(umask 077)")
    r1_seed, r1_pkt, r1_caps, _, r1_merged = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11",),
        parent_seed=None, prior_verdicts=None, kept_uris={URL_ALPHA, URL_GAMMA}, tag="leg1",
    )
    # Build a legacy fix-round receipt (no packet_digest, no prior_packet_digest, non-correction, prior verdicts absent from HEAD).
    leg_seed_data = {k: v for k, v in builder.read_json(r1_seed).items() if k != "correction"}
    leg_seed = root / SEED_REL
    leg_seed.unlink(missing_ok=True)
    builder.write_json(leg_seed, leg_seed_data)
    leg_rec = builder.receipt(
        root, r1_seed, r1_pkt, r1_merged, r1_caps, accepted_base_ref=base_sha,
    )
    leg_rec.pop("packet_digest", None)
    leg_rec["seed_digest"] = builder.digest(leg_seed.read_bytes())
    leg_rec["lineage"].pop("correction", None)
    for proof in leg_rec["lineage"]["carried"]:
        proof.pop("prior_packet_digest", None)
        # Simulate historical main receipts whose prior verdict blob is no longer in docs/content-upgrade/reviews/ at HEAD.
        proof["prior_verdicts_digest"] = "sha256:" + "1" * 64
    ledger = {"pages": [{"path": PAGE_REL, "page_digest": builder.digest(page_r1.encode()), "source_acceptance": leg_rec}]}
    base_tests._commit(root, {SEED_REL: leg_seed.read_text(), LEDGER_REL: json.dumps(ledger)})

    # Already accepted in the committed ledger -> check() MUST accept.
    assert builder.check(root, leg_seed, leg_rec)["accepted"] is True

    # An uncommitted/modified candidate carrying the same missing prior verdict record MUST still be refused.
    tampered = copy.deepcopy(leg_rec)
    tampered["run"] = {**tampered["run"], "identity": "tampered-uncommitted-run"}
    with pytest.raises(ValueError, match="uncommitted prior verdict record"):
        builder.check(root, leg_seed, tampered)


# #5260 AC-07 (finding packet-rule-hits-accepted-answers): second repair of legacy lesson & accepted receipt without committed packet.
def test_accepted_ledger_receipt_vouches_for_its_answers_in_next_repair(accepted_repo):
    """Defect class (packet-rule-hits-accepted-answers): second repair of a legacy lesson or new receipt without committed packet drops kept answers."""
    root, base_sha, captures, _ = accepted_repo

    # Case A: legacy accepted receipt (no packet_digest) -> Repair 1 accepted -> Repair 2 must keep A1, A2, B1.
    legacy_ledger = json.loads((root / LEDGER_REL).read_text())
    legacy_ledger["pages"][0]["source_acceptance"].pop("packet_digest", None)
    base_tests._commit(root, {LEDGER_REL: json.dumps(legacy_ledger)})
    builder.git(root, "rm", "-q", f"{builder.REVIEW_DIR.as_posix()}/base-packet.json")
    builder.git(root, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid",
                "commit", "-q", "-m", "legacy base without packet")
    legacy_base_sha = builder.git(root, "rev-parse", "HEAD").decode().strip()

    page_r1 = BASE_PAGE.replace("umask 077", "(umask 077)")
    r1_seed, r1_pkt, r1_caps, _, r1_merged = _chained_round(
        root, legacy_base_sha, captures, page_r1, allowed_lines=("11",),
        parent_seed=None, prior_verdicts=None, kept_uris={URL_ALPHA, URL_GAMMA}, tag="sr1",
    )
    rec1 = builder.receipt(root, r1_seed, r1_pkt, r1_merged, r1_caps, accepted_base_ref=legacy_base_sha)
    assert "packet_digest" in rec1
    assert all("prior_packet_digest" not in p for p in rec1["lineage"]["carried"])
    ledger_r1 = {"pages": [{"path": PAGE_REL, "page_digest": builder.digest(page_r1.encode()), "source_acceptance": rec1}]}
    base_tests._commit(root, {SEED_REL: r1_seed.read_text(), LEDGER_REL: json.dumps(ledger_r1)})
    r1_accepted_sha = builder.git(root, "rev-parse", "HEAD").decode().strip()

    # Repair 2 against r1_accepted_sha changes one line in Gamma (G1); A1, A2, B1 MUST stay carried!
    page_r2 = page_r1.replace("Gamma depends on `lab_setup` creating the workspace.", "Gamma depends on `lab_setup` for the workspace.")
    r2_seed, r2_pkt, r2_caps, _, r2_merged = _chained_round(
        root, r1_accepted_sha, captures, page_r2, allowed_lines=("15",),
        parent_seed=None, prior_verdicts=None, kept_uris={URL_ALPHA, URL_BETA}, tag="sr2",
    )
    r2_lin = builder.read_json(r2_pkt)["lineage"]
    assert [(e["claim_id"], e["reason"]) for e in r2_lin["reverified"]] == [("G1", "touched")]
    assert sorted(p["claim_id"] for p in r2_lin["carried"]) == ["A1", "A2", "B1"]
    rec2 = builder.receipt(root, r2_seed, r2_pkt, r2_merged, r2_caps, accepted_base_ref=r1_accepted_sha)
    assert builder.check(root, r2_seed, rec2, r2_caps, accepted_base_ref=r1_accepted_sha)["accepted"] is True

    # Case B: accepted receipt created by new tool whose packet was NOT committed -> next one-line repair keeps 3 answers,
    # while an unaccepted chained round still requires its own packet to be committed.
    builder.git(root, "rm", "-q", f"{builder.REVIEW_DIR.as_posix()}/packet-sr2.json")
    ledger_r2 = {"pages": [{"path": PAGE_REL, "page_digest": builder.digest(page_r2.encode()), "source_acceptance": rec2}]}
    base_tests._commit(root, {SEED_REL: r2_seed.read_text(), LEDGER_REL: json.dumps(ledger_r2)})
    r2_accepted_sha = builder.git(root, "rev-parse", "HEAD").decode().strip()

    page_r3 = page_r2.replace("(umask 077)", "(umask 027)")
    r3_seed, r3_pkt, r3_caps, r3_verdicts, r3_merged = _chained_round(
        root, r2_accepted_sha, captures, page_r3, allowed_lines=("11",),
        parent_seed=None, prior_verdicts=None, kept_uris={URL_ALPHA, URL_GAMMA},
        beta_line="(umask 027)", tag="sr3", commit_packet=False,
    )
    r3_lin = builder.read_json(r3_pkt)["lineage"]
    assert [(e["claim_id"], e["reason"]) for e in r3_lin["reverified"]] == [("B1", "touched")]
    assert sorted(p["claim_id"] for p in r3_lin["carried"]) == ["A1", "A2", "G1"]
    rec3 = builder.receipt(root, r3_seed, r3_pkt, r3_merged, r3_caps, accepted_base_ref=r2_accepted_sha)
    assert builder.check(root, r3_seed, rec3, r3_caps, accepted_base_ref=r2_accepted_sha)["accepted"] is True

    # Chaining an UNACCEPTED round (sr3 without committed packet) into sr4: A1/A2 stay carried (vouched by r2_accepted_sha),
    # while B1 (judged in unaccepted sr3 without committed packet) MUST go back as prior_packet_uncommitted!
    page_r4 = page_r3.replace("Gamma depends on `lab_setup` for the workspace.", "Gamma depends on `lab_setup` for its workspace.")
    _, r4_pkt, _, _, _ = _chained_round(
        root, r2_accepted_sha, captures, page_r4, allowed_lines=("11", "15"),
        parent_seed=r3_seed, prior_verdicts=r3_verdicts, kept_uris={URL_ALPHA},
        beta_line="(umask 027)", tag="sr4",
    )
    r4_lin = builder.read_json(r4_pkt)["lineage"]
    assert sorted((e["claim_id"], e["reason"]) for e in r4_lin["reverified"]) == [
        ("B1", "prior_packet_uncommitted"), ("G1", "touched"),
    ]
    assert sorted(p["claim_id"] for p in r4_lin["carried"]) == ["A1", "A2"]


# #5260 AC-04 (finding refusal-lost-through-unreadable): deciding reader returning UNREADABLE must not erase the refusal.
def test_undecided_adjudication_preserves_refusal_into_next_round(accepted_repo):
    """Defect class (refusal-lost-through-unreadable): SUPPORTED -> (UNSUPPORTED, decider UNREADABLE) -> SUPPORTED drops refusal."""
    root, base_sha, captures, _ = accepted_repo
    page_r1 = BASE_PAGE.replace("umask 077", "(umask 077)")
    # Round 1: B1 is SUPPORTED.
    r1_seed, _, _, r1_verdicts, _ = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11",),
        parent_seed=None, prior_verdicts=None, kept_uris={URL_ALPHA, URL_GAMMA},
        tag="ua1", verdicts_map={"B1": "SUPPORTED"}, family="anthropic", model="claude-verifier",
    )
    # Round 2: B1 is re-read as UNSUPPORTED (google), and deciding reader (xai) answers UNREADABLE!
    r2_seed = root / "seed-ua2.json"
    props = _proposals(page_r1, captures, kept_uris={URL_ALPHA, URL_GAMMA}, beta_line="(umask 077)")
    disp = _dispositions(root, page_r1, props, "disp-ua2.json")
    builder.write_json(r2_seed, builder.seed(
        root, PAGE, props, root / "caps-ua2", parent_seed=r1_seed, dispositions=disp,
        accepted_base_ref=base_sha, allowed_lines=["11"],
    ))
    r2_pkt = root / "packet-ua2.json"
    builder.write_json(r2_pkt, builder.packet(
        root, r2_seed, prior_seed=r1_seed, prior_verdicts=r1_verdicts, requested=["B1"], accepted_base_ref=base_sha,
    ))
    sel_b1 = builder.batch_packet(r2_pkt, PARENT_TASK, 1)
    b_src = sel_b1["sources"][URL_BETA]
    rep_b1 = {
        "schema": builder.BATCH_SCHEMA,
        **{k: sel_b1[k] for k in ("page_digest", "seed_digest", "packet_digest", "parent_task", "batch")},
        "claims": [{"claim_id": "B1", "verdict": "UNSUPPORTED", "rationale": "Refused in round 2."}],
        "omissions": [],
    }
    run_b1 = {"task_id": f"{PARENT_TASK}-ua2-b1", "run_nonce": "ua2b1nonce", "parent_task_id": PARENT_TASK,
              "model": "gemini-verifier", "status": "done", "result": json.dumps(rep_b1)}
    base_tests.settle(run_b1)
    sel_adj = builder.batch_packet(r2_pkt, PARENT_TASK, None, "B1")
    rep_adj = {
        "schema": builder.BATCH_SCHEMA,
        **{k: sel_adj[k] for k in ("page_digest", "seed_digest", "packet_digest", "parent_task", "batch", "adjudicate")},
        "claims": [{"claim_id": "B1", "verdict": "UNREADABLE", "rationale": "Decider could not read source."}],
        "omissions": [],
    }
    run_adj = {"task_id": f"{PARENT_TASK}-ua2-adj", "run_nonce": "ua2adjnonce", "parent_task_id": PARENT_TASK,
               "model": "grok-verifier", "status": "done", "result": json.dumps(rep_adj)}
    base_tests.settle(run_adj)
    r2_merged = builder.merge_batches(
        r2_pkt, PARENT_TASK,
        [{"batch": 1, "family": "google", "dispatch": run_b1}, {"adjudicate": "B1", "family": "xai", "dispatch": run_adj}],
    )
    assert r2_merged["lineage"]["adjudications"][0]["flipped"]["verdict"] == "UNSUPPORTED"
    assert r2_merged["lineage"]["adjudications"][0]["decision"]["verdict"] == "UNREADABLE"
    r2_vrel = f"{builder.REVIEW_DIR.as_posix()}/verdicts-ua2.json"
    r2_prel = f"{builder.REVIEW_DIR.as_posix()}/packet-ua2.json"
    base_tests._commit(root, {r2_vrel: json.dumps(r2_merged), r2_prel: r2_pkt.read_text()})

    # Round 3: B1 is re-read as SUPPORTED -> prior_verdict MUST be UNSUPPORTED (by google), NOT SUPPORTED!
    r3_seed, r3_pkt, r3_caps, _, r3_merged = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11",),
        parent_seed=r2_seed, prior_verdicts=root / r2_vrel, kept_uris={URL_ALPHA, URL_GAMMA},
        tag="ua3", verdicts_map={"B1": "SUPPORTED"}, family="anthropic", model="claude-verifier",
    )
    r3_lin = builder.read_json(r3_pkt)["lineage"]
    assert [(e["claim_id"], e["reason"], e["prior_verdict"]) for e in r3_lin["reverified"]] == [
        ("B1", "prior_unreadable", "UNSUPPORTED"),
    ]
    assert r3_lin["prior_rows"]["B1"]["judged_by"]["family"] == "google"
    with pytest.raises(builder.BatchRefusal) as rec_flip:
        builder.receipt(
            root, r3_seed, r3_pkt, r3_merged, r3_caps,
            prior_seed=r2_seed, prior_verdicts=root / r2_vrel, accepted_base_ref=base_sha,
        )
    assert rec_flip.value.code == "verdict_flip"
    forged_r3 = {
        "schema": builder.SCHEMA, "schema_version": 1, "disposition": "applicable",
        "page_digest": r3_merged["page_digest"], "seed_digest": r3_merged["seed_digest"],
        "packet_digest": r3_merged["packet_digest"],
        "coverage": {"material_claim_ids": ["A1", "A2", "B1", "G1"], "reviewed_claim_ids": ["A1", "A2", "B1", "G1"], "uncovered_claim_ids": []},
        "claims": r3_merged["claims"], "author": builder.read_json(r3_seed)["author"],
        "verifier": r3_merged["verifier"], "run": r3_merged["run"], "lineage": r3_merged["lineage"],
    }
    with pytest.raises(builder.BatchRefusal) as chk_flip:
        builder.check(
            root, r3_seed, forged_r3, r3_caps,
            accepted_base_ref=base_sha, prior_seed=r2_seed, prior_verdicts=root / r2_vrel,
        )
    assert chk_flip.value.code == "verdict_flip"

    # Third-family deciding reader (xai, neither openai author nor anthropic flipper) resolves it.
    sel3_b1 = builder.batch_packet(r3_pkt, PARENT_TASK, 1)
    rep3_b1 = {
        "schema": builder.BATCH_SCHEMA,
        **{k: sel3_b1[k] for k in ("page_digest", "seed_digest", "packet_digest", "parent_task", "batch")},
        "claims": [{
            "claim_id": "B1", "verdict": "SUPPORTED",
            "source": {"retrieval_uri": URL_BETA, "snapshot_digest": b_src["snapshot_digest"],
                       "quote": b_src["text"].splitlines()[0], "locator": "line 1"},
            "rationale": "Round 3 supports B1.",
        }],
        "omissions": [],
    }
    run3_b1 = {"task_id": f"{PARENT_TASK}-ua3-b1-ok", "run_nonce": "ua3b1ok", "parent_task_id": PARENT_TASK,
               "model": "claude-verifier", "status": "done", "result": json.dumps(rep3_b1)}
    base_tests.settle(run3_b1)
    sel3_adj = builder.batch_packet(r3_pkt, PARENT_TASK, None, "B1")
    rep3_adj = {
        "schema": builder.BATCH_SCHEMA,
        **{k: sel3_adj[k] for k in ("page_digest", "seed_digest", "packet_digest", "parent_task", "batch", "adjudicate")},
        "claims": [{
            "claim_id": "B1", "verdict": "SUPPORTED",
            "source": {"retrieval_uri": URL_BETA, "snapshot_digest": b_src["snapshot_digest"],
                       "quote": b_src["text"].splitlines()[0], "locator": "line 1"},
            "rationale": "Decider resolves round 2 refusal.",
        }],
        "omissions": [],
    }
    run3_adj = {"task_id": f"{PARENT_TASK}-ua3-adj-ok", "run_nonce": "ua3adjok", "parent_task_id": PARENT_TASK,
                "model": "grok-verifier", "status": "done", "result": json.dumps(rep3_adj)}
    base_tests.settle(run3_adj)
    r3_adjudicated = builder.merge_batches(
        r3_pkt, PARENT_TASK,
        [{"batch": 1, "family": "anthropic", "dispatch": run3_b1}, {"adjudicate": "B1", "family": "xai", "dispatch": run3_adj}],
    )
    r3_rec = builder.receipt(
        root, r3_seed, r3_pkt, r3_adjudicated, r3_caps,
        prior_seed=r2_seed, prior_verdicts=root / r2_vrel, accepted_base_ref=base_sha,
    )
    assert builder.check(
        root, r3_seed, r3_rec, r3_caps,
        accepted_base_ref=base_sha, prior_seed=r2_seed, prior_verdicts=root / r2_vrel,
    )["accepted"] is True


# #5260 AC-04 (finding partial-merge-omits-settled-refusal step 1): mixed batch refusal is non-retryable before UNREADABLE.
def test_mixed_batch_refusal_reports_non_retryable_before_unreadable(accepted_repo):
    """Defect class (partial-merge-omits-settled-refusal): UNREADABLE hides a sibling UNSUPPORTED claim as retryable."""
    root, base_sha, captures, _ = accepted_repo
    page_r1 = BASE_PAGE.replace("umask 077", "(umask 077)").replace(
        "Gamma depends on `lab_setup` creating the workspace.",
        "Gamma depends on `lab_setup` for the workspace.",
    )
    m1_seed, m1_pkt, m1_caps, _, m1_merged = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11", "15"),
        parent_seed=None, prior_verdicts=None, kept_uris={URL_ALPHA},
        tag="pm1", verdicts_map={"B1": "UNREADABLE", "G1": "UNSUPPORTED"},
        commit_verdicts=False,
    )
    with pytest.raises(builder.BatchRefusal) as mixed_err:
        builder.receipt(root, m1_seed, m1_pkt, m1_merged, m1_caps, accepted_base_ref=base_sha)
    assert mixed_err.value.code == "claim_verdict"
    assert mixed_err.value.retryable is False
    assert "G1" in str(mixed_err.value)


# #5260 AC-04 (finding partial-merge-omits-settled-refusal step 2): restarts from base and new claim IDs keep committed refusals.
def test_committed_refusal_survives_restart_from_base_and_new_claim_id(accepted_repo):
    """Defect class (partial-merge-omits-settled-refusal): committed refusal is dropped on restart from base or erased by a new claim ID."""
    root, base_sha, captures, _ = accepted_repo
    page_r1 = BASE_PAGE.replace("umask 077", "(umask 077)").replace(
        "Gamma depends on `lab_setup` creating the workspace.",
        "Gamma depends on `lab_setup` for the workspace.",
    )
    # Round 1 refuses G1 (committed verdicts + packet).
    _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11", "15"),
        parent_seed=None, prior_verdicts=None, kept_uris={URL_ALPHA},
        tag="pm1", verdicts_map={"B1": "SUPPORTED", "G1": "UNSUPPORTED"},
    )

    # 1. Restart from accepted base without --parent-seed: Round 2 answers SUPPORTED -> MUST trigger verdict_flip!
    r2_seed, r2_pkt, r2_caps, _, r2_merged = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11", "15"),
        parent_seed=None, prior_verdicts=None, kept_uris={URL_ALPHA},
        tag="pm2", verdicts_map={"B1": "SUPPORTED", "G1": "SUPPORTED"}, family="google", model="gemini-verifier",
    )
    r2_rev = {e["claim_id"]: e for e in builder.read_json(r2_pkt)["lineage"]["reverified"]}
    assert r2_rev["G1"].get("prior_verdict") == "UNSUPPORTED"
    with pytest.raises(builder.BatchRefusal) as restart_rec_err:
        builder.receipt(root, r2_seed, r2_pkt, r2_merged, r2_caps, accepted_base_ref=base_sha)
    assert restart_rec_err.value.code == "verdict_flip"
    forged_r2 = {
        "schema": builder.SCHEMA, "schema_version": 1, "disposition": "applicable",
        "page_digest": r2_merged["page_digest"], "seed_digest": r2_merged["seed_digest"],
        "packet_digest": r2_merged["packet_digest"],
        "coverage": {"material_claim_ids": ["A1", "A2", "B1", "G1"], "reviewed_claim_ids": ["A1", "A2", "B1", "G1"], "uncovered_claim_ids": []},
        "claims": r2_merged["claims"], "author": builder.read_json(r2_seed)["author"],
        "verifier": r2_merged["verifier"], "run": r2_merged["run"], "lineage": r2_merged["lineage"],
    }
    with pytest.raises(builder.BatchRefusal) as restart_chk_err:
        builder.check(root, r2_seed, forged_r2, r2_caps, accepted_base_ref=base_sha)
    assert restart_chk_err.value.code == "verdict_flip"

    # 3. New ID: refused G1 returns as G9 with the same text, class and sources -> MUST still trigger verdict_flip!
    def rename_g1_to_g9(props):
        for claim in props["claims"]:
            if claim["claim_id"] == "G1":
                claim["claim_id"] = "G9"

    r3_seed, r3_pkt, r3_caps, _, r3_merged = _chained_round(
        root, base_sha, captures, page_r1, allowed_lines=("11", "15"),
        parent_seed=None, prior_verdicts=None, kept_uris={URL_ALPHA},
        claims_mutator=rename_g1_to_g9, tag="pm3",
        verdicts_map={"B1": "SUPPORTED", "G9": "SUPPORTED"}, family="google", model="gemini-verifier",
    )
    r3_rev = {e["claim_id"]: e for e in builder.read_json(r3_pkt)["lineage"]["reverified"]}
    assert r3_rev["G9"]["reason"] == "added"
    assert r3_rev["G9"].get("prior_verdict") == "UNSUPPORTED"
    with pytest.raises(builder.BatchRefusal) as rename_rec_err:
        builder.receipt(root, r3_seed, r3_pkt, r3_merged, r3_caps, accepted_base_ref=base_sha)
    assert rename_rec_err.value.code == "verdict_flip"
    forged_r3 = {
        "schema": builder.SCHEMA, "schema_version": 1, "disposition": "applicable",
        "page_digest": r3_merged["page_digest"], "seed_digest": r3_merged["seed_digest"],
        "packet_digest": r3_merged["packet_digest"],
        "coverage": {"material_claim_ids": ["A1", "A2", "B1", "G9"], "reviewed_claim_ids": ["A1", "A2", "B1", "G9"], "uncovered_claim_ids": []},
        "claims": r3_merged["claims"], "author": builder.read_json(r3_seed)["author"],
        "verifier": r3_merged["verifier"], "run": r3_merged["run"], "lineage": r3_merged["lineage"],
    }
    with pytest.raises(builder.BatchRefusal) as rename_chk_err:
        builder.check(root, r3_seed, forged_r3, r3_caps, accepted_base_ref=base_sha)
    assert rename_chk_err.value.code == "verdict_flip"

    # Resolving G1 via a third-family deciding reader (xai) passes receipt() and check() (even after committing verdicts!),
    # and a subsequent chained round carries G1 cleanly without demanding another adjudication.
    sel_g1 = builder.batch_packet(r2_pkt, PARENT_TASK, 1)
    g_src = sel_g1["sources"][URL_GAMMA]
    b_src = sel_g1["sources"][URL_BETA]
    rep_r2_ok = {
        "schema": builder.BATCH_SCHEMA,
        **{k: sel_g1[k] for k in ("page_digest", "seed_digest", "packet_digest", "parent_task", "batch")},
        "claims": [
            {"claim_id": "B1", "verdict": "SUPPORTED",
             "source": {"retrieval_uri": URL_BETA, "snapshot_digest": b_src["snapshot_digest"],
                        "quote": b_src["text"].splitlines()[0], "locator": "line 1"},
             "rationale": "Supported."},
            {"claim_id": "G1", "verdict": "SUPPORTED",
             "source": {"retrieval_uri": URL_GAMMA, "snapshot_digest": g_src["snapshot_digest"],
                        "quote": g_src["text"].splitlines()[0], "locator": "line 1"},
             "rationale": "Supported."},
        ],
        "omissions": [],
    }
    run_r2_ok = {"task_id": f"{PARENT_TASK}-pm2-ok", "run_nonce": "pm2oknonce", "parent_task_id": PARENT_TASK,
                 "model": "gemini-verifier", "status": "done", "result": json.dumps(rep_r2_ok)}
    base_tests.settle(run_r2_ok)
    sel_adj = builder.batch_packet(r2_pkt, PARENT_TASK, None, "G1")
    rep_adj = {
        "schema": builder.BATCH_SCHEMA,
        **{k: sel_adj[k] for k in ("page_digest", "seed_digest", "packet_digest", "parent_task", "batch", "adjudicate")},
        "claims": [{
            "claim_id": "G1", "verdict": "SUPPORTED",
            "source": {"retrieval_uri": URL_GAMMA, "snapshot_digest": g_src["snapshot_digest"],
                       "quote": g_src["text"].splitlines()[0], "locator": "line 1"},
            "rationale": "Deciding reader resolves pm1 refusal.",
        }],
        "omissions": [],
    }
    run_adj = {"task_id": f"{PARENT_TASK}-pm2-adj", "run_nonce": "pm2adjnonce", "parent_task_id": PARENT_TASK,
               "model": "grok-verifier", "status": "done", "result": json.dumps(rep_adj)}
    base_tests.settle(run_adj)
    r2_adjudicated = builder.merge_batches(
        r2_pkt, PARENT_TASK,
        [{"batch": 1, "family": "google", "dispatch": run_r2_ok}, {"adjudicate": "G1", "family": "xai", "dispatch": run_adj}],
    )
    r2_rec = builder.receipt(root, r2_seed, r2_pkt, r2_adjudicated, r2_caps, accepted_base_ref=base_sha)
    r2_vrel = f"{builder.REVIEW_DIR.as_posix()}/verdicts-pm2-adj.json"
    r2_prel = f"{builder.REVIEW_DIR.as_posix()}/packet-pm2-adj.json"
    base_tests._commit(root, {r2_vrel: json.dumps(r2_adjudicated), r2_prel: r2_pkt.read_text()})
    assert builder.check(root, r2_seed, r2_rec, r2_caps, accepted_base_ref=base_sha)["accepted"] is True

    # Chained round 4 edits A2 -> B1 and G1 stay carried (G1's earlier refusal was resolved by r2_adjudicated!).
    page_r4 = page_r1.replace("Alpha exposes port 80 by default.", "Alpha exposes port 8080 by default.")
    r4_seed, r4_pkt, r4_caps, _, r4_merged = _chained_round(
        root, base_sha, captures, page_r4, allowed_lines=("7", "11", "15"),
        parent_seed=r2_seed, prior_verdicts=root / r2_vrel, kept_uris=set(), tag="pm4",
    )
    r4_lin = builder.read_json(r4_pkt)["lineage"]
    assert sorted((e["claim_id"], e["reason"]) for e in r4_lin["reverified"]) == [
        ("A1", "affected"), ("A2", "touched"),
    ]
    assert sorted(p["claim_id"] for p in r4_lin["carried"]) == ["B1", "G1"]
    r4_rec = builder.receipt(
        root, r4_seed, r4_pkt, r4_merged, r4_caps,
        prior_seed=r2_seed, prior_verdicts=root / r2_vrel, accepted_base_ref=base_sha,
    )
    assert builder.check(
        root, r4_seed, r4_rec, r4_caps,
        accepted_base_ref=base_sha, prior_seed=r2_seed, prior_verdicts=root / r2_vrel,
    )["accepted"] is True
