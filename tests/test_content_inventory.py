from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import pytest


def _load_module():
    path = Path(__file__).resolve().parent.parent / "scripts" / "quality" / "content_inventory.py"
    spec = importlib.util.spec_from_file_location("content_inventory", path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


inventory = _load_module()


def _write(path: Path, *, slug: str | None = None, body: str = "body") -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    route = f'\nslug: "{slug}"' if slug else ""
    path.write_text(f'---\ntitle: "Example"{route}\n---\n\n{body}\n', encoding="utf-8")


def _receipt(docs: Path, rel: str, **changes: object) -> dict[str, object]:
    path = docs / rel
    receipt: dict[str, object] = {
        "path": rel,
        "page_digest": inventory._digest(path.read_bytes()),
        "disposition": "retain",
        "reviewer_refs": ["review:one"],
        "evidence_refs": ["evidence:one"],
        "independent_statuses": {"technical_source": "pass"},
    }
    receipt.update(changes)
    return receipt


def _pages(report: dict[str, object]) -> dict[str, dict[str, object]]:
    return {page["path"]: page for page in report["pages"]}  # type: ignore[index]


def test_en_uk_mapping_and_source_fields(tmp_path: Path) -> None:
    docs = tmp_path / "docs"
    _write(docs / "track/module-1.1-example.md", slug="track/module-1.1-example")
    _write(docs / "uk/track/module-1.1-example.md", slug="uk/track/module-1.1-example")
    _write(docs / "track/index.md")

    pages = _pages(inventory.build_inventory(docs))
    en = pages["track/module-1.1-example.md"]
    uk = pages["uk/track/module-1.1-example.md"]
    hub = pages["track/index.md"]
    assert en["locale"] == "en" and en["type"] == "module"
    assert en["section"] == "track"
    assert en["counterpart"] == "uk/track/module-1.1-example.md"
    assert uk["locale"] == "uk" and uk["counterpart"] == "track/module-1.1-example.md"
    assert en["source_route"] == "track/module-1.1-example"
    assert hub["source_route"] is None
    assert hub["route_validation"] == "not_checked"


def test_new_and_missing_pages_are_reported(tmp_path: Path) -> None:
    docs = tmp_path / "docs"
    _write(docs / "old.md")
    _write(docs / "new.md")
    evidence = tmp_path / "evidence.json"
    evidence.write_text(
        json.dumps({"pages": [_receipt(docs, "old.md"), {
            "path": "removed.md",
            "page_digest": "0" * 64,
            "disposition": "revise",
        }]}),
        encoding="utf-8",
    )

    report = inventory.build_inventory(docs, evidence)
    assert report["new_pages"] == ["new.md"]
    assert report["missing_pages"] == ["removed.md"]
    assert _pages(report)["old.md"]["evidence"]["receipt_status"] == "current"
    assert _pages(report)["old.md"]["evidence"]["status_source"] == "supplied_receipt"
    assert _pages(report)["new.md"]["evidence"]["status_source"] == "unknown"


def test_changed_content_invalidates_receipt(tmp_path: Path) -> None:
    docs = tmp_path / "docs"
    page = docs / "module.md"
    _write(page)
    evidence = tmp_path / "evidence.json"
    evidence.write_text(json.dumps({"pages": [_receipt(docs, "module.md")]}), encoding="utf-8")
    page.write_text(page.read_text(encoding="utf-8") + "changed\n", encoding="utf-8")

    record = _pages(inventory.build_inventory(docs, evidence))["module.md"]
    assert record["evidence"]["receipt_status"] == "stale"
    assert record["evidence"]["status_source"] == "unknown"
    assert set(record["evidence"]["independent_statuses"].values()) == {"unknown"}


def test_headings_and_presence_never_imply_pass(tmp_path: Path, capsys) -> None:
    docs = tmp_path / "docs"
    page = docs / "module.md"
    _write(page, body="## Learning Outcomes\n## Quiz\n## Lab")
    before = page.read_bytes()

    assert inventory.main(["--docs-root", str(docs)]) == 0
    report = json.loads(capsys.readouterr().out)
    record = _pages(report)["module.md"]
    assert record["evidence"]["receipt_status"] == "missing"
    assert set(record["evidence"]["independent_statuses"].values()) == {"unknown"}
    assert page.read_bytes() == before


def test_invalid_receipt_cannot_pass(tmp_path: Path) -> None:
    docs = tmp_path / "docs"
    _write(docs / "module.md")
    evidence = tmp_path / "evidence.json"
    evidence.write_text(json.dumps({"pages": [_receipt(docs, "module.md", evidence_refs=[], independent_statuses={"technical_source": "pass"})]}), encoding="utf-8")

    record = _pages(inventory.build_inventory(docs, evidence))["module.md"]
    assert record["evidence"]["receipt_status"] == "invalid"
    assert set(record["evidence"]["independent_statuses"].values()) == {"unknown"}


def test_duplicate_and_malformed_status_receipts_are_invalid(tmp_path: Path) -> None:
    docs = tmp_path / "docs"
    _write(docs / "module.md")
    receipt = _receipt(docs, "module.md")
    malformed = _receipt(docs, "module.md", independent_statuses={"made_up": "pass"})
    malformed_value = _receipt(docs, "module.md", independent_statuses={"technical_source": []})
    evidence = tmp_path / "evidence.json"
    evidence.write_text(json.dumps({"pages": [receipt, receipt]}), encoding="utf-8")
    duplicate_report = inventory.build_inventory(docs, evidence)
    duplicate = _pages(duplicate_report)["module.md"]
    assert duplicate["evidence"]["receipt_status"] == "invalid"
    assert duplicate_report["receipt_errors"].count("duplicate evidence receipt: module.md") == 1

    evidence.write_text(json.dumps({"pages": [malformed]}), encoding="utf-8")
    unknown_layer = _pages(inventory.build_inventory(docs, evidence))["module.md"]
    assert unknown_layer["evidence"]["receipt_status"] == "invalid"

    evidence.write_text(json.dumps({"pages": [malformed_value]}), encoding="utf-8")
    bad_value = _pages(inventory.build_inventory(docs, evidence))["module.md"]
    assert bad_value["evidence"]["receipt_status"] == "invalid"

    for bad_disposition in ([], {}):
        evidence.write_text(
            json.dumps({"pages": [_receipt(docs, "module.md", disposition=bad_disposition)]}),
            encoding="utf-8",
        )
        bad_receipt = _pages(inventory.build_inventory(docs, evidence))["module.md"]
        assert bad_receipt["evidence"]["receipt_status"] == "invalid"


def test_inventory_source_acceptance_fail_closed(tmp_path: Path) -> None:
    from scripts.quality.source_acceptance import _digest
    from tests.test_source_acceptance import _valid

    docs = tmp_path / "docs"
    rel = "k8s/cka/module-1.1-foo.md"
    page = docs / rel
    _write(page)
    evidence = tmp_path / "evidence.json"
    evidence.write_text(json.dumps({"pages": [_receipt(docs, rel)]}), encoding="utf-8")
    missing = _pages(inventory.build_inventory(docs, evidence))[rel]["evidence"]
    assert missing["receipt_status"] == "current"
    assert missing["independent_statuses"]["technical_source"] == "unknown"
    assert missing["source_acceptance"]["accepted"] is False

    seed = b'{"claims":[{"claim_id":"C001"}]}'
    seeds = tmp_path / "seeds"
    seeds.mkdir()
    (seeds / "k8s-cka-module-1.1-foo.json").write_bytes(seed)
    stale = _valid(page_digest=_digest(page.read_bytes()), seed_digest=_digest(seed))
    stale["page_digest"] = "sha256:" + "d" * 64
    evidence.write_text(json.dumps({"pages": [_receipt(docs, rel, source_acceptance=stale)]}), encoding="utf-8")
    stale_rec = _pages(inventory.build_inventory(docs, evidence, seeds_dir=seeds))[rel]["evidence"]
    assert stale_rec["source_acceptance"]["accepted"] is False
    assert stale_rec["independent_statuses"]["technical_source"] == "unknown"
    ok_receipt = _valid(page_digest=_digest(page.read_bytes()), seed_digest=_digest(seed))
    evidence.write_text(json.dumps({"pages": [_receipt(docs, rel, source_acceptance=ok_receipt)]}), encoding="utf-8")
    ok = _pages(inventory.build_inventory(docs, evidence, seeds_dir=seeds))[rel]["evidence"]
    assert ok["source_acceptance"]["accepted"] is True
    assert ok["independent_statuses"]["technical_source"] == "pass"
    page.write_bytes(page.read_bytes() + b"\nlate pr-head change\n")
    changed = _pages(inventory.build_inventory(docs, evidence, seeds_dir=seeds))[rel]["evidence"]
    assert changed["source_acceptance"]["accepted"] is False
    assert "page_digest_stale" in changed["source_acceptance"]["reasons"]


def test_missing_docs_root_is_an_explicit_cli_error(tmp_path: Path, capsys) -> None:
    missing = tmp_path / "does-not-exist"
    assert inventory.main(["--docs-root", str(missing)]) == 2
    report = json.loads(capsys.readouterr().out)
    assert report["errors"] == ["docs_root does not exist or is not a directory"]
    assert report["pages"] == []


def _split_fixture(docs: Path) -> tuple[str, dict[str, object]]:
    orig = "k8s/cka/part3-services-networking/module-3.1-services.md"
    l1 = "k8s/cka/part3-services-networking/module-3.1-services/lesson-1.md"
    l2 = "k8s/cka/part3-services-networking/module-3.1-services/lesson-2.md"
    cap = "k8s/cka/part3-services-networking/module-3.1-services/capstone.md"
    for rel in (orig, l1, l2, cap):
        _write(docs / rel, body=f"content for {rel}")
    packet: dict[str, object] = {
        "schema": inventory.SPLIT_MODULE_SCHEMA,
        "stream_id": "pilot-cka-3.1",
        "original_digest": inventory._digest((docs / orig).read_bytes()),
        "budget": {
            "ceiling": 3,
            "consumed": 2,
            "rounds": [
                {"round": 1, "new_findings": 2, "status": "done"},
                {"round": 2, "new_findings": 0, "status": "done"},
            ],
        },
        "lessons": [
            {
                "path": l1,
                "page_digest": inventory._digest((docs / l1).read_bytes()),
                "scores": {"D1": 4, "D2": 4, "D3": 4, "D5": 4, "D6": 4},
                "verdict": "APPROVE",
                "disposition": "retain",
                "evidence_refs": ["review:cka-3.1-r2"],
            },
            {
                "path": l2,
                "page_digest": inventory._digest((docs / l2).read_bytes()),
                "scores": {"D1": 5, "D2": 4, "D3": 4, "D5": 4, "D6": 5},
                "verdict": "APPROVE",
                "disposition": "retain",
                "evidence_refs": ["review:cka-3.1-r2"],
            },
        ],
        "rollup": {
            "scores": {"D1": 5, "D2": 4, "D3": 4, "D4": 4, "D5": 4, "D6": 4, "D7": 4, "D8": 4},
            "verdict": "APPROVE",
        },
        "capstone": {
            "applicable": True,
            "receipt": {
                "path": cap,
                "page_digest": inventory._digest((docs / cap).read_bytes()),
                "scores": {"L1": 5, "L2": 4, "L3": 4, "L4": 4, "L5": 4},
                "verdict": "APPROVE",
                "evidence_refs": ["lab:cka-3.1-capstone"],
            },
        },
        "prerequisite_map": {
            "page_order": [orig, l1, l2, cap],
            "items": [
                {
                    "name": "kubectl expose",
                    "kind": "command",
                    "binding": "taught_before_use",
                    "introduced_at": {"page": l1, "step": 1},
                    "first_used_at": {"page": l1, "step": 2},
                },
                {
                    "name": "demo-svc.yaml",
                    "kind": "file",
                    "binding": "created_before_use",
                    "introduced_at": {"page": l1, "step": 2},
                    "first_used_at": {"page": l2, "step": 1},
                },
                {
                    "name": "demo-ns",
                    "kind": "resource",
                    "binding": "shared_setup",
                    "setup_ref": "setup:cka-3.1-ns",
                    "first_used_at": {"page": l2, "step": 1},
                },
                {
                    "name": "KUBECONFIG",
                    "kind": "env_var",
                    "binding": "named_prerequisite",
                    "prerequisite": "k8s/cka/part0-environment/module-0.1-cluster-setup.md",
                    "first_used_at": {"page": cap, "step": 0},
                },
            ],
        },
    }
    return orig, packet


def test_split_module_failing_lesson_blocks_passing_rollup(tmp_path: Path) -> None:
    """Defect class: failing required lesson, stale child digest, or over-budget stream masked by passing rollup."""
    docs = tmp_path / "docs"
    orig, packet = _split_fixture(docs)
    unsplit = "k8s/cka/part2-workloads-scheduling/module-2.1-pods.md"
    _write(docs / unsplit, body="unsplit module")
    evidence = tmp_path / "evidence.json"

    def run_with(split_payload: object) -> dict[str, dict[str, object]]:
        receipts = [
            _receipt(
                docs,
                orig,
                independent_statuses={"editorial_review": "pass", "lab_execution": "pass"},
                split_module=split_payload,
            ),
            _receipt(
                docs,
                unsplit,
                independent_statuses={"editorial_review": "pass", "lab_execution": "pass"},
            ),
        ]
        evidence.write_text(json.dumps({"pages": receipts}), encoding="utf-8")
        return _pages(inventory.build_inventory(docs, evidence))

    ok_pages = run_with(packet)
    assert ok_pages[orig]["evidence"]["split_module"]["accepted"] is True  # type: ignore[index]
    assert ok_pages[orig]["evidence"]["independent_statuses"]["editorial_review"] == "pass"  # type: ignore[index]
    assert "split_module" not in ok_pages[unsplit]["evidence"]  # type: ignore[operator]
    assert ok_pages[unsplit]["evidence"]["independent_statuses"]["editorial_review"] == "pass"  # type: ignore[index]

    # Failing lesson score (D2=3) with passing 8-dimension rollup (33/40, all >= 4) must be refused.
    bad_score = json.loads(json.dumps(packet))
    bad_score["lessons"][1]["scores"]["D2"] = 3
    bad_pages = run_with(bad_score)
    split_ev = bad_pages[orig]["evidence"]["split_module"]  # type: ignore[index]
    assert split_ev["accepted"] is False
    assert any(r.startswith("lesson_score_below_floor:") for r in split_ev["reasons"])
    assert bad_pages[orig]["evidence"]["independent_statuses"]["editorial_review"] == "fail"  # type: ignore[index]
    assert bad_pages[unsplit]["evidence"]["independent_statuses"]["editorial_review"] == "pass"  # type: ignore[index]

    # Non-passing lesson verdict with passing scores must also be refused.
    bad_verdict = json.loads(json.dumps(packet))
    bad_verdict["lessons"][0]["verdict"] = "NEEDS_CHANGES"
    verdict_ev = run_with(bad_verdict)[orig]["evidence"]  # type: ignore[index]
    assert verdict_ev["split_module"]["accepted"] is False
    assert any(r.startswith("lesson_verdict_not_passing:") for r in verdict_ev["split_module"]["reasons"])
    assert verdict_ev["independent_statuses"]["editorial_review"] == "fail"

    # Carried review budget exceeding the three-call ceiling must be refused.
    over_budget = json.loads(json.dumps(packet))
    over_budget["budget"] = {
        "ceiling": 3,
        "consumed": 4,
        "rounds": [
            {"round": 1, "new_findings": 2, "status": "done"},
            {"round": 2, "new_findings": 1, "status": "done"},
            {"round": 3, "new_findings": 1, "status": "done"},
            {"round": 4, "new_findings": 0, "status": "done"},
        ],
    }
    budget_ev = run_with(over_budget)[orig]["evidence"]  # type: ignore[index]
    assert budget_ev["split_module"]["accepted"] is False
    assert "review_budget_exceeded" in budget_ev["split_module"]["reasons"]
    assert budget_ev["independent_statuses"]["editorial_review"] == "fail"

    # Unhashable JSON values (list/dict) in any split enum field must fail closed without raising or dropping siblings.
    enum_mutations = (
        (lambda p, v: p["budget"]["rounds"][0].__setitem__("status", v), "review_rounds_invalid"),
        (lambda p, v: p["lessons"][0].__setitem__("verdict", v), "lesson_verdict_invalid:"),
        (lambda p, v: p["lessons"][0].__setitem__("disposition", v), "lesson_disposition_invalid:"),
        (lambda p, v: p["rollup"].__setitem__("verdict", v), "rollup_verdict_invalid"),
        (lambda p, v: p["capstone"]["receipt"].__setitem__("verdict", v), "capstone_verdict_invalid"),
        (lambda p, v: p["prerequisite_map"]["items"][0].__setitem__("kind", v), "invalid_item_kind:"),
        (
            lambda p, v: p.__setitem__(
                "supporting_pages",
                [{"path": orig, "kind": v, "page_digest": p["original_digest"], "verdict": "APPROVE"}],
            ),
            "supporting_page_kind_invalid:",
        ),
        (
            lambda p, v: p.__setitem__(
                "supporting_pages",
                [{"path": orig, "kind": "overview", "page_digest": p["original_digest"], "verdict": v}],
            ),
            "supporting_page_verdict_invalid:",
        ),
    )
    for mutate, expected_prefix in enum_mutations:
        for bad_val in ([], {}):
            malformed_enum = json.loads(json.dumps(packet))
            mutate(malformed_enum, bad_val)
            pages_out = run_with(malformed_enum)
            ev_out = pages_out[orig]["evidence"]  # type: ignore[index]
            assert ev_out["split_module"]["accepted"] is False
            assert any(r.startswith(expected_prefix) for r in ev_out["split_module"]["reasons"])
            assert ev_out["independent_statuses"]["editorial_review"] == "fail"
            assert ev_out["independent_statuses"]["lab_execution"] == "fail"
            assert pages_out[unsplit]["evidence"]["independent_statuses"]["editorial_review"] == "pass"  # type: ignore[index]
            assert pages_out[unsplit]["evidence"]["independent_statuses"]["lab_execution"] == "pass"  # type: ignore[index]

    # Editing a child lesson invalidates the shared digest-bound packet.
    lesson_path = docs / packet["lessons"][0]["path"]  # type: ignore[index]
    lesson_path.write_text(lesson_path.read_text(encoding="utf-8") + "\nlate edit\n", encoding="utf-8")
    stale_ev = run_with(packet)[orig]["evidence"]  # type: ignore[index]
    assert stale_ev["split_module"]["accepted"] is False
    assert any(r.startswith("lesson_digest_stale:") for r in stale_ev["split_module"]["reasons"])
    assert stale_ev["independent_statuses"]["editorial_review"] == "fail"


def test_split_module_missing_applicable_capstone_receipt_blocks_rollup(tmp_path: Path) -> None:
    """Defect class: missing or failing applicable capstone/lab receipt masked by passing rollup scores."""
    docs = tmp_path / "docs"
    orig, packet = _split_fixture(docs)
    evidence = tmp_path / "evidence.json"

    for lab_claim in ("pass", "not_applicable"):
        missing_cap = json.loads(json.dumps(packet))
        missing_cap["capstone"] = {"applicable": True, "receipt": None}
        receipt = _receipt(
            docs,
            orig,
            independent_statuses={"editorial_review": "pass", "lab_execution": lab_claim},
            split_module=missing_cap,
        )
        evidence.write_text(json.dumps({"pages": [receipt]}), encoding="utf-8")
        ev = _pages(inventory.build_inventory(docs, evidence))[orig]["evidence"]  # type: ignore[index]
        assert ev["split_module"]["accepted"] is False
        assert "capstone_receipt_missing" in ev["split_module"]["reasons"]
        assert ev["independent_statuses"]["editorial_review"] == "fail"
        assert ev["independent_statuses"]["lab_execution"] == "fail"

    # Below-floor lab score (L3=3 even with sum 21/25) must also be refused.
    low_lab = json.loads(json.dumps(packet))
    low_lab["capstone"]["receipt"]["scores"] = {"L1": 5, "L2": 5, "L3": 3, "L4": 4, "L5": 4}
    receipt = _receipt(
        docs,
        orig,
        independent_statuses={"editorial_review": "pass", "lab_execution": "pass"},
        split_module=low_lab,
    )
    evidence.write_text(json.dumps({"pages": [receipt]}), encoding="utf-8")
    low_ev = _pages(inventory.build_inventory(docs, evidence))[orig]["evidence"]  # type: ignore[index]
    assert low_ev["split_module"]["accepted"] is False
    assert "capstone_score_below_floor" in low_ev["split_module"]["reasons"]
    assert low_ev["independent_statuses"]["lab_execution"] == "fail"

    # Applicable capstone receipt omitting path, setting path to null, or carrying an unbound digest must be refused.
    for variant, expected_reason in (
        ("delete_path", "capstone_path_invalid"),
        ("null_path", "capstone_path_invalid"),
        ("unbound_digest", "capstone_digest_stale"),
    ):
        unbound_cap = json.loads(json.dumps(packet))
        if variant == "delete_path":
            del unbound_cap["capstone"]["receipt"]["path"]
            unbound_cap["capstone"]["receipt"]["page_digest"] = "sha256:" + "ab" * 32
        elif variant == "null_path":
            unbound_cap["capstone"]["receipt"]["path"] = None
        else:
            unbound_cap["capstone"]["receipt"]["page_digest"] = "sha256:" + "ab" * 32
        receipt = _receipt(
            docs,
            orig,
            independent_statuses={"editorial_review": "pass", "lab_execution": "pass"},
            split_module=unbound_cap,
        )
        evidence.write_text(json.dumps({"pages": [receipt]}), encoding="utf-8")
        unbound_ev = _pages(inventory.build_inventory(docs, evidence))[orig]["evidence"]  # type: ignore[index]
        assert unbound_ev["split_module"]["accepted"] is False
        assert expected_reason in unbound_ev["split_module"]["reasons"]
        assert unbound_ev["independent_statuses"]["editorial_review"] == "fail"
        assert unbound_ev["independent_statuses"]["lab_execution"] == "fail"

    # Explicitly not-applicable capstone with recorded reason passes.
    na_cap = json.loads(json.dumps(packet))
    na_cap["capstone"] = {"applicable": False, "not_applicable_reason": "Conceptual module has no lab capstone"}
    receipt = _receipt(
        docs,
        orig,
        independent_statuses={"editorial_review": "pass", "lab_execution": "not_applicable"},
        split_module=na_cap,
    )
    evidence.write_text(json.dumps({"pages": [receipt]}), encoding="utf-8")
    na_ev = _pages(inventory.build_inventory(docs, evidence))[orig]["evidence"]  # type: ignore[index]
    assert na_ev["split_module"]["accepted"] is True
    assert na_ev["independent_statuses"]["editorial_review"] == "pass"
    assert na_ev["independent_statuses"]["lab_execution"] == "not_applicable"


def test_prerequisite_map_flags_forward_prerequisite_after_first_use(tmp_path: Path) -> None:
    """Defect class: required command/field/term or consumed resource/file/helper/env_var introduced after first use."""
    docs = tmp_path / "docs"
    orig, packet = _split_fixture(docs)
    l1 = packet["lessons"][0]["path"]  # type: ignore[index]
    l2 = packet["lessons"][1]["path"]  # type: ignore[index]

    assert inventory.validate_prerequisite_map(packet["prerequisite_map"]) == {"valid": True, "violations": []}

    # Cross-lesson forward use (command checked in lesson-1, taught in lesson-2) and same-lesson forward resource.
    forward_map = {
        "page_order": [orig, l1, l2],
        "items": [
            {
                "name": "spec.selector",
                "kind": "field",
                "binding": "taught_before_use",
                "introduced_at": {"page": l2, "step": 1},
                "first_used_at": {"page": l1, "step": 2},
            },
            {
                "name": "helper.sh",
                "kind": "helper",
                "binding": "created_before_use",
                "introduced_at": {"page": l1, "step": 4},
                "first_used_at": {"page": l1, "step": 2},
            },
            {
                "name": "ClusterIP",
                "kind": "term",
                "binding": "taught_before_use",
                "introduced_at": {"page": l1, "step": 3},
                "first_used_at": {"page": l1, "step": 3},
            },
        ],
    }
    direct = inventory.validate_prerequisite_map(forward_map)
    assert direct["valid"] is False
    assert "forward_prerequisite:spec.selector" in direct["violations"]
    assert "forward_prerequisite:helper.sh" in direct["violations"]
    assert "not_before_first_use:ClusterIP" in direct["violations"]

    # Embedding the forward prerequisite map in a split packet blocks rollup acceptance.
    bad_packet = json.loads(json.dumps(packet))
    bad_packet["prerequisite_map"] = forward_map
    evidence = tmp_path / "evidence.json"
    receipt = _receipt(
        docs,
        orig,
        independent_statuses={"editorial_review": "pass", "lab_execution": "pass"},
        split_module=bad_packet,
    )
    evidence.write_text(json.dumps({"pages": [receipt]}), encoding="utf-8")
    ev = _pages(inventory.build_inventory(docs, evidence))[orig]["evidence"]  # type: ignore[index]
    assert ev["split_module"]["accepted"] is False
    assert "forward_prerequisite:spec.selector" in ev["split_module"]["reasons"]
    assert ev["independent_statuses"]["editorial_review"] == "fail"


SPLIT_PARENT = "k8s/cka/part3-services-networking/module-3.1-services"
PRE_SPLIT = "sha256:" + "7" * 64


def _split_page(docs: Path, page_id: str, order: float) -> None:
    path = docs / f"{page_id}.md"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(f'---\ntitle: "T"\nslug: "{page_id}"\nsidebar:\n  order: {order}\n---\n\nbody\n', encoding="utf-8")


def _split_report(tmp_path: Path, modules: list[dict[str, object]], pages: dict[str, float]) -> dict[str, object]:
    docs = tmp_path / "docs"
    _split_page(docs, SPLIT_PARENT, 2)
    for page_id, order in pages.items():
        _split_page(docs, page_id, order)
    registry = tmp_path / "split-modules.json"
    registry.write_text(json.dumps({"schema": inventory.SPLIT_REGISTRY_SCHEMA, "modules": modules}), encoding="utf-8")
    return inventory.build_inventory(docs, split_registry=registry)["split_relations"]  # type: ignore[return-value]


def _split_relations(tmp_path: Path, modules: list[dict[str, object]], pages: dict[str, float]) -> list[str]:
    return _split_report(tmp_path, modules, pages)["errors"]  # type: ignore[return-value]


def _module(*children: str) -> dict[str, object]:
    return {"parent": SPLIT_PARENT, "pre_split_digest": PRE_SPLIT, "required_children": list(children)}


def test_split_relation_missing_child_page_fails_closed(tmp_path: Path) -> None:
    errors = _split_relations(tmp_path, [_module(f"{SPLIT_PARENT}/lesson-1", f"{SPLIT_PARENT}/lesson-2")],
                              {f"{SPLIT_PARENT}/lesson-1": 2.1})
    assert errors == [f"split_relation_missing:{SPLIT_PARENT}/lesson-2"]


def test_split_relation_duplicate_child_or_parent_fails_closed(tmp_path: Path) -> None:
    child = f"{SPLIT_PARENT}/lesson-1"
    errors = _split_relations(tmp_path, [_module(child, child)], {child: 2.1})
    assert f"split_relation_duplicate:{child}" in errors
    # The same parent on two entries with disjoint children is one ambiguous module, not two.
    other = f"{SPLIT_PARENT}/lesson-2"
    relations = _split_report(tmp_path / "parent", [_module(child), _module(other)], {child: 2.1, other: 2.2})
    assert len(relations["modules"]) == 1  # type: ignore[arg-type]
    assert f"split_relation_duplicate:{SPLIT_PARENT}" in relations["modules"][0]["errors"]  # type: ignore[index]


def test_split_relation_orphaned_undeclared_lesson_fails_closed(tmp_path: Path) -> None:
    child = f"{SPLIT_PARENT}/lesson-1"
    relations = _split_report(tmp_path, [_module(child)], {child: 2.1, f"{SPLIT_PARENT}/lesson-9": 2.5})
    orphan = f"split_relation_orphaned:{SPLIT_PARENT}/lesson-9.md"
    # The orphan fails the module whose folder holds it, not only the page itself.
    assert relations["errors"] == [orphan] and relations["modules"][0]["errors"] == [orphan]  # type: ignore[index]
    # Child pages beside an undeclared module leave that module's relations missing.
    errors = _split_relations(tmp_path / "undeclared", [], {child: 2.1})
    assert errors == [f"split_relation_orphaned:{child}.md", f"split_relation_missing:{SPLIT_PARENT}.md"]


def test_split_relation_cyclic_child_declared_as_parent_fails_closed(tmp_path: Path) -> None:
    child = f"{SPLIT_PARENT}/lesson-1"
    nested = {"parent": child, "pre_split_digest": PRE_SPLIT, "required_children": [f"{child}/part-a"]}
    relations = _split_report(tmp_path, [_module(child), nested], {child: 2.1, f"{child}/part-a": 1})
    assert f"split_relation_cyclic:{child}" in relations["errors"]  # type: ignore[operator]
    # Both the outer module and the inner one fail, so neither can roll up.
    assert all(f"split_relation_cyclic:{child}" in module["errors"] for module in relations["modules"])  # type: ignore[union-attr]


def test_split_relation_empty_required_children_fails_closed(tmp_path: Path) -> None:
    errors = _split_relations(tmp_path, [_module()], {})
    assert errors == [f"split_relation_empty:{SPLIT_PARENT}"]


@pytest.mark.parametrize("malformed_first", [False, True], ids=["well-formed-first", "malformed-first"])
def test_duplicate_parent_with_unknown_key_keeps_coverage_honest(tmp_path: Path, malformed_first: bool) -> None:
    """Defect class: an unknown-key entry hides a duplicate parent and inflates split acceptance."""
    from scripts.quality.content_coverage import split_rollup

    docs = tmp_path / "docs"
    orig, packet = _split_fixture(docs)
    lessons = [f"{SPLIT_PARENT}/lesson-1", f"{SPLIT_PARENT}/lesson-2"]
    capstone = f"{SPLIT_PARENT}/capstone"
    for page_id, order in ((SPLIT_PARENT, 2), (lessons[0], 2.1), (lessons[1], 2.2), (capstone, 2.3)):
        _split_page(docs, page_id, order)

    def digest(page_id: str) -> str:
        return inventory._digest((docs / f"{page_id}.md").read_bytes())

    # Rebind the accepted packet to the pages as rewritten with their slugs and sidebar orders.
    packet["original_digest"] = digest(SPLIT_PARENT)
    for lesson, page_id in zip(packet["lessons"], lessons):  # type: ignore[call-overload]
        lesson["page_digest"] = digest(page_id)
    packet["capstone"]["receipt"]["page_digest"] = digest(capstone)  # type: ignore[index]
    unrelated = "k8s/cka/part2-workloads-scheduling/module-2.1-pods.md"
    _write(docs / unrelated, body="unsplit module")
    evidence = tmp_path / "evidence.json"
    evidence.write_text(json.dumps({"pages": [_receipt(docs, orig, split_module=packet)]}), encoding="utf-8")
    well = {"parent": SPLIT_PARENT, "pre_split_digest": PRE_SPLIT, "required_children": lessons,
            "supporting": [{"id": capstone, "role": "capstone"}]}

    def coverage(modules: list[dict[str, object]]) -> tuple[dict, dict, dict]:
        registry = tmp_path / "split-modules.json"
        registry.write_text(json.dumps({"schema": inventory.SPLIT_REGISTRY_SCHEMA, "modules": modules}), encoding="utf-8")
        report = inventory.build_inventory(docs, evidence, split_registry=registry)
        # Every page passes its own gates, so only the relations decide the rollup.
        block, denied = split_rollup(report, {page["path"]: True for page in report["pages"]})
        return report["split_relations"], block, denied

    _, control, _ = coverage([well])
    assert control["error_count"] == 0 and control["original_modules"]["split_accepted"] == 1

    malformed = {**well, "suporting": []}  # a misspelled field on a second declaration of the same parent
    relations, block, denied = coverage([malformed, well] if malformed_first else [well, malformed])
    assert len(relations["modules"]) == 1
    # Both declarations count, and the schema error lands on the owning module, not a registry index.
    assert {f"split_relation_duplicate:{SPLIT_PARENT}", f"split_relation_invalid:{SPLIT_PARENT}"} <= set(
        relations["modules"][0]["errors"])
    assert not [error for error in relations["errors"] if error.startswith("split_relation_invalid:#")]
    assert block["error_count"] and orig in denied
    assert block["modules"][0]["rollup_accepted"] is False and block["original_modules"]["split_accepted"] == 0
    # The unrelated legacy module keeps its acceptance.
    assert block["original_modules"]["legacy_unsplit_accepted"] == 1 and unrelated not in denied


@pytest.mark.parametrize("unique_role", ["lesson", "supporting"])
@pytest.mark.parametrize("unique_first", [False, True], ids=["unique-second", "unique-first"])
def test_duplicate_parent_denies_every_member_in_either_order(
    tmp_path: Path, unique_role: str, unique_first: bool
) -> None:
    """Defect class: entry order decides acceptance of a duplicated parent's pages."""
    from scripts.quality.content_coverage import split_rollup

    shared = f"{SPLIT_PARENT}/lesson-1"
    unique = f"{SPLIT_PARENT}/lesson-2" if unique_role == "lesson" else f"{SPLIT_PARENT}/capstone"
    shared_entry: dict[str, object] = {
        "parent": SPLIT_PARENT, "pre_split_digest": PRE_SPLIT, "required_children": [shared],
    }
    if unique_role == "lesson":
        unique_entry: dict[str, object] = {
            "parent": SPLIT_PARENT, "pre_split_digest": PRE_SPLIT, "required_children": [unique],
        }
    else:
        unique_entry = {
            "parent": SPLIT_PARENT,
            "pre_split_digest": PRE_SPLIT,
            "required_children": [shared],
            "supporting": [{"id": unique, "role": "capstone"}],
        }
    modules = [unique_entry, shared_entry] if unique_first else [shared_entry, unique_entry]
    docs = tmp_path / "docs"
    _split_page(docs, SPLIT_PARENT, 2)
    _split_page(docs, shared, 2.1)
    _split_page(docs, unique, 2.2)
    registry = tmp_path / "split-modules.json"
    registry.write_text(
        json.dumps({"schema": inventory.SPLIT_REGISTRY_SCHEMA, "modules": modules}), encoding="utf-8"
    )
    report = inventory.build_inventory(docs, split_registry=registry)
    _block, denied = split_rollup(report, {page["path"]: True for page in report["pages"]})
    named = {f"{SPLIT_PARENT}.md", f"{shared}.md", f"{unique}.md"}
    assert named <= set(denied)
    # Neither declaration's member list is the module.
    assert report["split_relations"]["modules"][0]["required_children"] == []  # type: ignore[index]
    assert report["split_relations"]["modules"][0]["supporting"] == []  # type: ignore[index]


@pytest.mark.parametrize(
    "order",
    ["peer-first", "peer-between", "peer-last"],
    ids=["Q,P1,P2", "P1,Q,P2", "P1,P2,Q"],
)
def test_duplicate_parent_reservation_does_not_hide_peer_sequence(tmp_path: Path, order: str) -> None:
    """Defect class: a duplicated parent's member reservation hides another module's duplicate sidebar order.

    One declaration of the duplicated parent also names the peer module's first lesson.
    The peer's two lessons share a sidebar order. Reserving the shared lesson while
    denying the duplicate drops it from the peer, so the shared order is reported only
    when the peer is resolved first.
    """
    from scripts.quality.content_coverage import split_rollup

    peer = "k8s/cka/part2-workloads-scheduling/module-2.1-pods"
    first = f"{peer}/lesson-1"
    second = f"{peer}/lesson-2"
    own = f"{SPLIT_PARENT}/lesson-1"
    names_peer = {
        "parent": SPLIT_PARENT,
        "pre_split_digest": PRE_SPLIT,
        "required_children": [own, first],
    }
    other = {
        "parent": SPLIT_PARENT,
        "pre_split_digest": PRE_SPLIT,
        "required_children": [own],
    }
    peer_entry = {
        "parent": peer,
        "pre_split_digest": PRE_SPLIT,
        "required_children": [first, second],
    }
    modules = {
        "peer-first": [peer_entry, names_peer, other],
        "peer-between": [names_peer, peer_entry, other],
        "peer-last": [names_peer, other, peer_entry],
    }[order]
    docs = tmp_path / "docs"
    _split_page(docs, SPLIT_PARENT, 2)
    _split_page(docs, own, 2.1)
    _split_page(docs, peer, 3)
    _split_page(docs, first, 3.1)
    _split_page(docs, second, 3.1)
    registry = tmp_path / "split-modules.json"
    registry.write_text(
        json.dumps({"schema": inventory.SPLIT_REGISTRY_SCHEMA, "modules": modules}),
        encoding="utf-8",
    )
    report = inventory.build_inventory(docs, split_registry=registry)
    relations = report["split_relations"]
    peer_module = next(module for module in relations["modules"] if module["id"] == peer)  # type: ignore[index]
    assert peer_module["required_children"] == [f"{first}.md", f"{second}.md"]
    assert f"split_relation_sequence:{second}" in relations["errors"]  # type: ignore[operator]
    _block, denied = split_rollup(report, {page["path"]: True for page in report["pages"]})  # type: ignore[index]
    assert f"{second}.md" in denied


def test_inventory_compact_english_lesson_without_seed_and_adverse_downgrade(tmp_path: Path) -> None:
    """Defect class: build_inventory requires a citation seed for compact v2 English lessons or fails to downgrade invalid compact records."""
    from tests.test_source_acceptance import COMPACT_LESSON, COMPACT_PROOF_PATH, _compact, _compact_proof_bytes

    docs = tmp_path / "src" / "content" / "docs"
    hub_rel = "k8s/ckad/part0-environment/index.md"
    _write(docs / COMPACT_LESSON, body="CKAD 0.1 body")
    _write(docs / hub_rel, body="Hub body")
    lesson_bytes = (docs / COMPACT_LESSON).read_bytes()
    hub_bytes = (docs / hub_rel).read_bytes()

    proof = _compact_proof_bytes(COMPACT_LESSON, lesson_bytes)
    proof_file = tmp_path / COMPACT_PROOF_PATH
    proof_file.parent.mkdir(parents=True)
    proof_file.write_bytes(proof)

    evidence = tmp_path / "evidence.json"
    ok_row = _receipt(
        docs, COMPACT_LESSON,
        independent_statuses={"technical_source": "pass", "lab_execution": "pass"},
        source_acceptance=_compact(lesson_bytes, proof_bytes=proof),
    )
    hub_row = _receipt(
        docs, hub_rel,
        independent_statuses={"technical_source": "pass", "lab_execution": "not_applicable"},
        source_acceptance=_compact(
            hub_bytes,
            exercise={"status": "not_applicable", "justification": "Hub page."},
        ),
    )
    evidence.write_text(json.dumps({"pages": [ok_row, hub_row]}), encoding="utf-8")
    pages = _pages(inventory.build_inventory(docs, evidence))
    assert pages[COMPACT_LESSON]["evidence"]["source_acceptance"]["accepted"] is True  # type: ignore[index]
    assert pages[COMPACT_LESSON]["evidence"]["independent_statuses"]["technical_source"] == "pass"  # type: ignore[index]
    # Hub page cannot bypass v1 seed rules via compact v2.
    assert pages[hub_rel]["evidence"]["source_acceptance"]["accepted"] is False  # type: ignore[index]
    assert pages[hub_rel]["evidence"]["source_acceptance"]["reasons"] == ["compact_scope_ineligible"]  # type: ignore[index]
    assert pages[hub_rel]["evidence"]["independent_statuses"]["technical_source"] == "unknown"  # type: ignore[index]

    # Mismatched row lab_execution downgrades technical_source to unknown.
    mismatch_row = _receipt(
        docs, COMPACT_LESSON,
        independent_statuses={"technical_source": "pass", "lab_execution": "not_applicable"},
        source_acceptance=_compact(lesson_bytes, proof_bytes=proof),
    )
    evidence.write_text(json.dumps({"pages": [mismatch_row]}), encoding="utf-8")
    mismatched = _pages(inventory.build_inventory(docs, evidence))[COMPACT_LESSON]["evidence"]  # type: ignore[index]
    assert mismatched["source_acceptance"]["reasons"] == ["exercise_status_mismatch"]
    assert mismatched["independent_statuses"]["technical_source"] == "unknown"

    # Modifying the proof file invalidates the bound compact record.
    proof_file.write_bytes(proof + b" ")
    tampered = _pages(inventory.build_inventory(docs, evidence))[COMPACT_LESSON]["evidence"]  # type: ignore[index]
    assert tampered["source_acceptance"]["accepted"] is False
    assert tampered["independent_statuses"]["technical_source"] == "unknown"
