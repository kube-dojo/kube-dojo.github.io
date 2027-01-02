import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from quality.content_coverage import build_coverage
from quality.content_inventory import EVIDENCE_LAYERS, _digest
from test_source_acceptance import _valid


def test_recorded_work_is_current_isolated_and_never_promotes(tmp_path):
    docs, evidence, receipt = setup_pages(tmp_path)
    record = {'path': receipt['path'], 'page_digest': receipt['page_digest'], 'state': 'reviewing',
              'updated_at': '2026-10-31T09:00:00Z', 'summary': 'Review running', 'next_action': 'Wait for result',
              'evidence_refs': ['issue:1'], 'review': {'spent': 4, 'ceiling': 5}}
    baseline = build_coverage(tmp_path)['locales']
    def report(rows):
        evidence.write_text(json.dumps({'pages': [receipt], 'work': rows}))
        return build_coverage(tmp_path)
    valid = report([record]); page = next(p for p in valid['pages'] if p['path'] == receipt['path'])
    assert page['work']['state'] == 'reviewing' and page['work']['review'] == {'spent': 4, 'ceiling': 5}
    assert valid['locales'] == baseline and not page['acceptance_recorded'] and valid['work_summary']['reviewing'] == 1
    assert next(p for p in valid['pages'] if p['path'] == 'index.md')['work']['state'] == 'unknown'
    assert next(p for p in valid['pages'] if p['locale'] == 'uk')['work']['state'] == 'parked'
    for bad in ({**record, 'state': 'accepted'}, {**record, 'page_digest': 'sha256:' + '0'*64},
                {**record, 'review': {'spent': True}}, {**record, 'updated_at': 'yesterday'}, {**record, 'summary': ''}):
        result = report([bad]); item = next(p for p in result['pages'] if p['path'] == receipt['path'])
        assert item['work']['state'] == 'unknown' and result['work_errors'] and result['locales'] == baseline
    result = report([record, record]); assert result['work_errors'] and result['work_summary']['unknown'] == 3
    result = report([{**record, 'path': 'no-such-page.md'}]); assert result['work_errors'] and result['locales'] == baseline
    result = report('not a list'); assert result['work_errors'] and result['locales'] == baseline
    (docs / receipt['path']).write_text('new bytes')
    assert next(p for p in report([record])['pages'] if p['path'] == receipt['path'])['work']['state'] == 'unknown'


def setup_pages(root):
    docs = root / "src/content/docs"
    for rel in ("index.md", "linux/index.md", "prerequisites/module-one.md", "uk/linux/index.md"):
        page = docs / rel
        page.parent.mkdir(parents=True, exist_ok=True)
        page.write_text("---\ntitle: Test\n---\nBody\n")
    evidence = root / "docs/content-upgrade/page-reviews.json"
    evidence.parent.mkdir(parents=True)
    receipt = {"path": "linux/index.md", "acceptance_refs": ["lead:accepted"],
               "page_digest": _digest((docs / "linux/index.md").read_bytes()),
               "disposition": "revise", "reviewer_refs": ["review:1"], "evidence_refs": ["evidence:1"],
               "independent_statuses": dict.fromkeys(EVIDENCE_LAYERS, "pass")}
    evidence.write_text(json.dumps({"pages": [receipt]}))
    return docs, evidence, receipt


def test_grouping_and_stale_new_removed(tmp_path):
    docs, _, _ = setup_pages(tmp_path)
    report = build_coverage(tmp_path)
    assert report["locales"]["en"]["total"] == 3
    assert report["locales"]["uk"]["total"] == 1
    assert report["tracks"]["en"]["shared"]["total"] == 1
    assert report["sections"]["en"]["linux"]["needs_revision"] == 1
    assert report["milestones"]["prerequisites_linux"]["total"] == 2
    (docs / "linux/index.md").write_text("changed")
    report = build_coverage(tmp_path)
    assert report["locales"]["en"]["stale"] == 1
    assert report["locales"]["en"]["acceptance_recorded"] == 0
    assert report["locales"]["en"]["review_recorded"] == 0
    (docs / "linux/index.md").unlink()
    (docs / "new.md").write_text("new")
    report = build_coverage(tmp_path)
    assert report["missing_pages"] == ["linux/index.md"]
    assert "new.md" in report["new_pages"]
    assert report["coverage_health"] == "unknown"


def test_no_automatic_acceptance(tmp_path):
    docs, evidence, receipt = setup_pages(tmp_path)
    (docs / "index.md").unlink()
    (docs / "prerequisites/module-one.md").unlink()
    receipt.update(disposition="retain", acceptance_refs=["lead:acceptance"])
    evidence.write_text(json.dumps({"pages": [receipt]}))
    report = build_coverage(tmp_path)
    assert report["locales"]["en"]["review_recorded"] == 1
    assert report["locales"]["en"]["acceptance_recorded"] == 0  # no bound source evidence
    assert report["locales"]["en"]["unreviewed"] == 0
    assert report["locales"]["en"]["needs_revision"] == 0
    assert report["status"] == "needs_attention"
    row = next(page for page in report["pages"] if page["path"] == "linux/index.md")
    assert row["acceptance_recorded"] is False and row["review_recorded"] is True
    assert row["layers"]["technical_source"] == "unknown"
    assert row["references"]["acceptance_refs"] == ["lead:acceptance"]
    assert "technical_source: unknown" in row["reasons"]


def test_missing_and_malformed_input(tmp_path):
    _, evidence, _ = setup_pages(tmp_path)
    for value in ("{", '{"pages": false}', '{"pages":' + "9" * 5000 + "}", "[" * 2000):
        evidence.write_text(value)
        report = build_coverage(tmp_path)
        assert report["status"] == "unavailable" and report["coverage_health"] == "unknown"
        assert (report["receipt_errors"] or report["errors"]) and report["locales"]["en"]["review_recorded"] == 0
    evidence.unlink()
    assert build_coverage(tmp_path)["status"] == "unavailable"


def test_explicit_acceptance_gates(tmp_path, monkeypatch):
    from quality import content_coverage
    _, evidence, receipt = setup_pages(tmp_path)
    original = content_coverage.build_inventory

    def validated_inventory(*args, **kwargs):
        result = original(*args, **kwargs)
        for page in result["pages"]:
            if page["path"] == receipt["path"]:
                page["evidence"]["independent_statuses"]["technical_source"] = "pass"
        return result

    # Isolate the acceptance predicate; real source rejection is tested above.
    monkeypatch.setattr(content_coverage, "build_inventory", validated_inventory)
    receipt.update(disposition="retain")
    receipt["independent_statuses"].update(translation_fidelity="unknown", learner_data="unknown",
                                           lab_execution="not_applicable")
    for refs, expected in ((None, 0), ([], 0), ([" "], 0), (["lead:accepted"], 1)):
        receipt["acceptance_refs"] = refs
        evidence.write_text(json.dumps({"pages": [receipt]}))
        report = build_coverage(tmp_path)
        for locale, totals in report["locales"].items():
            rows = [page for page in report["pages"] if page["locale"] == locale]
            for key, count in totals.items():
                assert count == (len(rows) if key == "total" else sum(row[key] for row in rows))
        assert report["locales"]["en"]["acceptance_recorded"] == expected
        assert next(p for p in report['pages'] if p['path'] == receipt['path'])['work']['state'] == ('accepted' if expected else 'unknown')
    receipt["independent_statuses"]["deployed_smoke"] = "unknown"
    evidence.write_text(json.dumps({"pages": [receipt]}))
    assert build_coverage(tmp_path)["locales"]["en"]["acceptance_recorded"] == 0
    receipt["independent_statuses"]["deployed_smoke"] = "pass"
    for disposition in ("revise", "expand"):
        receipt["disposition"] = disposition
        evidence.write_text(json.dumps({"pages": [receipt]}))
        assert build_coverage(tmp_path)["locales"]["en"]["acceptance_recorded"] == 0


def test_malformed_seed_is_unavailable(tmp_path, monkeypatch):
    from quality import content_coverage
    docs, evidence, _ = setup_pages(tmp_path)
    seed = tmp_path / "docs/citation-seeds/linux-index.json"
    seed.parent.mkdir(parents=True)
    seed.write_text('{"secret": "do-not-expose"}')
    report = build_coverage(tmp_path)
    assert report["locales"]["en"]["acceptance_recorded"] == 0 and "do-not-expose" not in json.dumps(report)
    assert report["status"] == "unavailable" or all(p["evidence"]["independent_statuses"]["technical_source"] == "unknown" for p in content_coverage.build_inventory(docs, evidence)["pages"])
    monkeypatch.setattr(content_coverage, "build_inventory", lambda *a, **kw: (_ for _ in ()).throw(TypeError("secret")))
    report = build_coverage(tmp_path)
    assert report["status"] == "unavailable" and report["coverage_health"] == "unknown"
    assert "inventory unavailable: TypeError" in report["errors"] and "secret" not in json.dumps(report)

def test_empty_english_is_unavailable(tmp_path):
    docs, evidence, _ = setup_pages(tmp_path)
    for rel in ("index.md", "linux/index.md", "prerequisites/module-one.md"):
        (docs / rel).unlink()
    evidence.write_text('{"pages": []}')
    report = build_coverage(tmp_path)
    assert report["status"] == "unavailable" and report["coverage_health"] == "unknown"


def test_row_projection_stale_mdx_and_private_receipts(tmp_path):
    docs, evidence, receipt = setup_pages(tmp_path)
    (docs / "index.mdx").write_text("---\ntitle: Hub\n---\n")
    receipt.update(private_trace="secret", source_acceptance={"private": "secret"})
    evidence.write_text(json.dumps({"pages": [receipt]}))
    (docs / "linux/index.md").write_text("changed")
    report = build_coverage(tmp_path)
    rows = {page["path"]: page for page in report["pages"]}
    assert rows["index.mdx"]["type"] == "hub"
    assert rows["uk/linux/index.md"]["locale"] == "uk"
    stale = rows[receipt["path"]]
    assert stale["stale"] and not stale["acceptance_recorded"] and stale["unreviewed"]
    assert "receipt: stale" in stale["reasons"] and "secret" not in json.dumps(report)


def test_nested_source_run_reason_is_bounded_public_vocabulary(tmp_path):
    _, evidence, receipt = setup_pages(tmp_path)
    seed = b'{"claims":[{"claim_id":"C001"}]}'
    seeds = tmp_path / "docs/citation-seeds"
    seeds.mkdir()
    (seeds / "linux-index.json").write_bytes(seed)
    nested = _valid(page_digest=receipt["page_digest"], seed_digest=_digest(seed))
    receipt["source_acceptance"] = nested
    for status, reason in (("complete", None), ("failed", "source: run_status:failed"),
                           ("SYNTHETIC_SECRET" * 10000, "source: invalid_or_unknown"),
                           ({"trace": "SYNTHETIC_SECRET" * 10000}, "source: invalid_or_unknown")):
        nested["run"]["status"] = status
        evidence.write_text(json.dumps({"pages": [receipt]}))
        row = next(p for p in build_coverage(tmp_path)["pages"] if p["path"] == receipt["path"])
        assert row["receipt_status"] == "current"
        assert row["layers"]["technical_source"] == ("pass" if reason is None else "unknown")
        assert ([r for r in row["reasons"] if r.startswith("source: ")] == ([] if reason is None else [reason]))
        assert "SYNTHETIC_SECRET" not in json.dumps(row)


def test_split_relation_stale_packet_lessons_fail_closed(tmp_path):
    """A packet bound to an older required-children set must not carry acceptance (stale relation)."""
    parent = "k8s/cka/part3-services-networking/module-3.1-services"
    docs = tmp_path / "src/content/docs"
    for page_id, order in ((parent, 2), (f"{parent}/lesson-1", 2.1), (f"{parent}/lesson-2", 2.2)):
        (docs / f"{page_id}.md").parent.mkdir(parents=True, exist_ok=True)
        (docs / f"{page_id}.md").write_text(f'---\ntitle: T\nslug: "{page_id}"\nsidebar:\n  order: {order}\n---\nBody\n')
    registry = tmp_path / "src/data/split-modules.json"
    registry.parent.mkdir(parents=True)
    registry.write_text(json.dumps({"schema": "kubedojo.split_modules.v1", "modules": [{
        "parent": parent, "pre_split_digest": "sha256:" + "7" * 64,
        "required_children": [f"{parent}/lesson-1", f"{parent}/lesson-2"]}]}))
    rows = [{"path": rel, "acceptance_refs": ["lead:accepted"], "page_digest": _digest((docs / rel).read_bytes()),
             "disposition": "retain", "reviewer_refs": ["review:1"], "evidence_refs": ["evidence:1"],
             "independent_statuses": dict.fromkeys(EVIDENCE_LAYERS, "pass")}
            for rel in (f"{parent}.md", f"{parent}/lesson-1.md", f"{parent}/lesson-2.md")]
    rows[0]["split_module"] = {"lessons": [{"path": f"{parent}/lesson-1.md"}]}
    ledger = tmp_path / "docs/content-upgrade/page-reviews.json"
    ledger.parent.mkdir(parents=True)
    ledger.write_text(json.dumps({"pages": rows}))
    report = build_coverage(tmp_path)
    assert f"split_relation_stale:{parent}" in report["split"]["errors"]
    assert report["coverage_health"] == "unknown" and report["split"]["modules"][0]["rollup_accepted"] is False
    overview = next(p for p in report["pages"] if p["path"] == f"{parent}.md")
    assert not overview["acceptance_recorded"] and "split_relation: split_relation_stale" in overview["reasons"]
    assert report["split"]["lessons"] == {"eligible": 0, "accepted": 0}


def test_malformed_split_packet_path_does_not_empty_coverage(tmp_path):
    """Malformed lesson or capstone paths must leave unrelated acceptance visible."""
    docs, ledger, legacy = setup_pages(tmp_path)
    legacy_path = "prerequisites/module-one.md"
    seed = b'{"claims":[{"claim_id":"C001"}]}'
    seeds = tmp_path / "docs/citation-seeds"
    seeds.mkdir()
    (seeds / "prerequisites-module-one.json").write_bytes(seed)
    legacy.update(path=legacy_path, disposition="retain", page_digest=_digest((docs / legacy_path).read_bytes()))
    legacy["source_acceptance"] = _valid(page_digest=legacy["page_digest"], seed_digest=_digest(seed))

    parent = "prerequisites/module-split"
    lesson = f"{parent}/lesson"
    capstone = f"{parent}/capstone"
    for page_id, order in ((parent, 2), (lesson, 2.1), (capstone, 2.2)):
        path = docs / f"{page_id}.md"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(f"---\ntitle: Fixture\nslug: {page_id}\nsidebar:\n  order: {order}\n---\nBody\n")
    registry = tmp_path / "src/data/split-modules.json"
    registry.parent.mkdir()
    registry.write_text(json.dumps({"schema": "kubedojo.split_modules.v1", "modules": [{
        "parent": parent,
        "pre_split_digest": "sha256:" + "7" * 64,
        "required_children": [lesson],
        "supporting": [{"id": capstone, "role": "capstone"}],
    }]}))

    parent_path = f"{parent}.md"
    overview = {**legacy, "path": parent_path, "page_digest": _digest((docs / parent_path).read_bytes())}
    for split_packet in (
        {"lessons": [{"path": []}]},
        {"lessons": [{"path": f"{lesson}.md"}], "capstone": {"applicable": True, "receipt": {"path": {}}}},
    ):
        ledger.write_text(json.dumps({"pages": [legacy, {**overview, "split_module": split_packet}]}))
        report = build_coverage(tmp_path)
        assert report["locales"]["en"]["acceptance_recorded"] == 1
        assert report["split"]["original_modules"]["legacy_unsplit_accepted"] == 1
        assert report["split"]["errors"] == [f"split_relation_invalid:{parent}"]
        rows = {page["path"]: page for page in report["pages"]}
        assert rows[legacy_path]["acceptance_recorded"] is True
        assert rows[parent_path]["acceptance_recorded"] is False


def test_compact_english_lesson_accepted_without_seed_and_bounded_reasons(tmp_path):
    """Defect class: coverage denies a valid seedless compact v2 English lesson or hides its bounded failure reasons."""
    from test_source_acceptance import COMPACT_LESSON, COMPACT_PROOF_PATH, _compact, _compact_proof_bytes

    docs = tmp_path / "src/content/docs"
    lesson = docs / COMPACT_LESSON
    lesson.parent.mkdir(parents=True, exist_ok=True)
    lesson.write_text("---\ntitle: CKAD 0.1\n---\nLesson body\n")
    page_bytes = lesson.read_bytes()
    proof = _compact_proof_bytes(COMPACT_LESSON, page_bytes)
    proof_file = tmp_path / COMPACT_PROOF_PATH
    proof_file.parent.mkdir(parents=True)
    proof_file.write_bytes(proof)

    row = {
        "path": COMPACT_LESSON,
        "page_digest": _digest(page_bytes),
        "disposition": "retain",
        "reviewer_refs": ["https://github.com/kube-dojo/kube-dojo.github.io/pull/5401#issuecomment-1"],
        "evidence_refs": ["https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/53286048107"],
        "acceptance_refs": ["lead:accepted for exact digest"],
        "independent_statuses": dict.fromkeys(EVIDENCE_LAYERS, "pass"),
        "source_acceptance": _compact(page_bytes, proof_bytes=proof),
    }
    ledger = tmp_path / "docs/content-upgrade/page-reviews.json"
    ledger.parent.mkdir(parents=True)
    ledger.write_text(json.dumps({"pages": [row]}))

    ok = build_coverage(tmp_path)
    assert ok["locales"]["en"]["acceptance_recorded"] == 1
    page_row = next(p for p in ok["pages"] if p["path"] == COMPACT_LESSON)
    assert page_row["acceptance_recorded"] is True and page_row["reasons"] == []

    # Editorial and deployment gates remain mandatory even with a valid compact source record.
    no_smoke = json.loads(json.dumps(row))
    no_smoke["independent_statuses"]["deployed_smoke"] = "pending"
    ledger.write_text(json.dumps({"pages": [no_smoke]}))
    assert build_coverage(tmp_path)["locales"]["en"]["acceptance_recorded"] == 0

    # Adverse compact failures withhold acceptance and emit bounded public reason codes.
    bad_exercise = json.loads(json.dumps(row))
    bad_exercise["source_acceptance"]["exercise"] = {"status": "partial", "result": "SYNTHETIC_SECRET"}
    ledger.write_text(json.dumps({"pages": [bad_exercise]}))
    bad_report = build_coverage(tmp_path)
    bad_page = next(p for p in bad_report["pages"] if p["path"] == COMPACT_LESSON)
    assert bad_page["acceptance_recorded"] is False
    assert "source: exercise_not_verified" in bad_page["reasons"]
    assert "SYNTHETIC_SECRET" not in json.dumps(bad_report)
