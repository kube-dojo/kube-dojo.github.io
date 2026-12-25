"""Exercise the receipt builder against committed lesson and review bytes."""

import json
from unittest.mock import Mock

import pytest
import test_build_source_receipt

from scripts.quality import build_source_receipt as builder

fake_scanner = test_build_source_receipt.fake_scanner

PAGE = "src/content/docs/pilot.md"
AUTHOR = {"identity": "fixture", "family": "openai", "evidence_ref": "fixture/author"}


def commit(root, path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text)
    builder.git(root, "add", str(path))
    builder.git(root, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.test",
                "commit", "-qm", "fixture")


def claim(cid, line, text, source=None):
    return {"claim_id": cid, "line_start": line, "line_end": line, "claim_text": text,
            "kind": "external" if source else "internal",
            "candidate_sources": [{"capture": str(source)} if source else {"path": PAGE}]}


def inventory(root, page, claims, **options):
    builder.git(root, "init", "-q")
    commit(root, root / PAGE, page)
    proposals = {"author": AUTHOR, "claims": claims, **options}
    path = root / "seed.json"
    path.write_text(json.dumps(builder.seed(root, PAGE, proposals, root / "captures")))
    return path, proposals


def report(root, path, capsys):
    assert builder.main(["--repo-root", str(root), "coverage", "--seed", str(path)]) == 0
    return json.loads(capsys.readouterr().out)


def test_uncovered_fence_lines_include_output_comments_and_nested_markers(tmp_path, capsys):
    """A claim on one command must not hide the rest of a lab or solution block."""
    page = (
        "---\ntitle: Lab\n---\n## Exercise\n  ````bash\nrun\n  \n# output\n```\n  ````\n"
        "~~~text\n| --- | --- |\nrun\n~~~\n```\nresult\n```\n"
    )
    first = claim("run", 6, "run")
    path, _ = inventory(tmp_path, page, [first, {**first, "claim_id": "overlap"}])
    assert report(tmp_path, path, capsys)["fenced"] == {
        "non_blank": 6, "covered": 1, "uncovered_count": 5, "uncovered": [8, 9, 12, 13, 16],
    }


def test_undisposed_lines_block_packet_until_committed_and_bound(tmp_path, capsys):
    """An omitted line, stale decision or invented claim cannot complete the packet."""
    page = "---\ntitle: Lab\n---\n## Try\n| Name | Port |\n| :--- | ---: |\n| web | 80 |\n\n```\nrun\n```\n"
    path, proposals = inventory(tmp_path, page, [claim("title", 2, "title: Lab")])
    with pytest.raises(builder.BatchRefusal) as refusal:
        builder.packet(tmp_path, path)
    assert refusal.value.code == "undisposed_lines"
    assert report(tmp_path, path, capsys)["page"]["uncovered"] == [4, 5, 7, 10]
    record = tmp_path / builder.REVIEW_DIR / "decisions.json"
    record.parent.mkdir(parents=True)
    decisions = [{"line": 4, "reason": "Heading"}, {"line": 5, "reason": "Column labels"},
                 {"line": 7, "claim_id": "port"}, {"line": 10, "reason": "Example input"}]
    proposals["claims"].append(claim("port", 7, "| web | 80 |"))
    data = {"page_digest": builder.digest(page.encode()), "decisions": decisions}

    def reseed():
        path.write_text(json.dumps(builder.seed(tmp_path, PAGE, proposals, dispositions=record)))
        return builder.packet(tmp_path, path)

    record.write_text(json.dumps(data))
    with pytest.raises(ValueError, match="committed"):
        reseed()
    for bad in ({"decisions": decisions[:-1]}, {"decisions": decisions + decisions[:1]},
                {"decisions": [*decisions[:-1], {"line": 10, "reason": " "}]},
                {"decisions": [*decisions[:-1], {"line": 10, "claim_id": "title"}]},
                {"page_digest": builder.digest(b"old page")}):
        commit(tmp_path, record, json.dumps({**data, **bad}))
        with pytest.raises(ValueError):
            reseed()
    commit(tmp_path, record, json.dumps(data))
    reseed()
    assert report(tmp_path, path, capsys)["page"] == {
        "non_blank": 5, "covered_before": 1, "covered_after": 2, "uncovered_count": 3, "uncovered": [4, 5, 10],
        "claimed": 1, "non_assertive": 3, "undisposed": [],
    }
    record.write_text("{}")
    with pytest.raises(ValueError, match="committed"):
        builder.packet(tmp_path, path)
    commit(tmp_path, record, json.dumps(data, indent=2))
    with pytest.raises(ValueError, match="stale"):
        builder.packet(tmp_path, path)


def test_seeded_capture_with_exact_clause_requires_candidate_or_waiver(tmp_path, monkeypatch, capsys):
    """An exact second clause in another capture is a gap, unlike a substring or a case change."""
    def capture(name, contents):
        url = f"https://kubernetes.io/docs/{name}/"
        monkeypatch.setattr(builder.fetch_citation, "_fetch_once", Mock(return_value=(
            {"status": 200, "truncated": False, "final_url": url, "content_type": "text/plain"},
            contents.encode(),
        )))
        path = tmp_path / f"{name}.json"
        builder.write_json(path, builder.capture(url))
        return path

    # Shared structure is not an assertion, even when its bytes match across captures.
    structure = "}\nspec:\nfi\nEOF\n"
    first = capture("first", "Pods run.\n" + structure)
    second = capture("second", "A different fact.\nPods restart.\n" + structure)
    decoy = capture("decoy", "pods restart.\nPods restart. Sometimes.\n Pods restart.\n")
    page = "Pods run. Pods restart.\n" + structure + "A different fact.\nA third fact.\n"
    path, proposals = inventory(tmp_path, page, [
        {**claim("A", 1, "Pods run. Pods restart.\n" + structure.rstrip(), first), "line_end": 5},
        claim("B", 6, "A different fact.", second), claim("C", 7, "A third fact.", decoy),
    ])
    url = builder.read_json(second)["retrieval_uri"]
    with pytest.raises(builder.BatchRefusal) as refusal:
        builder.packet(tmp_path, path)
    assert refusal.value.code == "candidate_coverage_gap"
    assert report(tmp_path, path, capsys)["seeded_not_candidate"] == [
        {"claim_id": "A", "source": url, "lines": [2], "waived": False},
    ]
    proposals["coverage_waivers"] = [{"claim_id": "A", "kind": "capture", "literal": url,
                                      "reason": "Another edition of the same specification."}]
    path.write_text(json.dumps(builder.seed(tmp_path, PAGE, proposals, tmp_path / "captures")))
    assert builder.packet(tmp_path, path)["coverage_waivers"] == proposals["coverage_waivers"]
    del proposals["coverage_waivers"]
    proposals["claims"][0]["candidate_sources"].append({"capture": str(second)})
    path.write_text(json.dumps(builder.seed(tmp_path, PAGE, proposals, tmp_path / "captures")))
    assert builder.packet(tmp_path, path)["claims"][0]["candidate_source_refs"] == [
        builder.read_json(first)["retrieval_uri"], url,
    ]
    proposals["claims"][0]["stating_lines"] = ["A different fact."]
    path.write_text(json.dumps(builder.seed(tmp_path, PAGE, proposals, tmp_path / "captures")))
    packet_path = tmp_path / "packet.json"
    builder.write_json(packet_path, builder.packet(tmp_path, path))
    batch = builder.batch_packet(packet_path, "parent", 1)
    assert "stating_lines" not in batch["claims"][0]
    proposals["claims"][0]["candidate_sources"].pop()
    path.write_text(json.dumps(builder.seed(tmp_path, PAGE, proposals, tmp_path / "captures")))
    with pytest.raises(builder.BatchRefusal) as refusal:
        builder.packet(tmp_path, path, check_coverage=False)
    assert url in str(refusal.value)
    assert report(tmp_path, path, capsys)["seeded_not_candidate"][0]["lines"] == [1, 2]
