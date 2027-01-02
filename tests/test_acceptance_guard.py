"""Acceptance-loss guard (#4099): synthetic git repositories, real builder code.

Every case builds its own repository under tmp_path with the repository's
builder files and synthetic pages, seeds and ledger rows; nothing reads live
repository state or the network.
"""

import hashlib
import json
import shutil
import subprocess
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path
from zipfile import ZipFile

import pytest

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "scripts"))
from quality import acceptance_guard, source_acceptance
from quality.content_coverage import build_coverage

from scripts.quality import record_deployed_smoke

BUILDER = (
    "__init__.py",
    "acceptance_guard.py",
    "content_coverage.py",
    "content_inventory.py",
    "source_acceptance.py",
)
SNAP = "sha256:" + "a" * 64
PASS_LAYERS = (
    "page_presence",
    "structural_checks",
    "technical_source",
    "editorial_review",
    "deployed_smoke",
)


def git(root: Path, *args: str) -> str:
    return subprocess.run(
        [
            "git",
            "-C",
            str(root),
            "-c",
            "user.name=t",
            "-c",
            "user.email=t@example.invalid",
            "-c",
            "commit.gpgsign=false",
            *args,
        ],
        capture_output=True,
        check=True,
        text=True,
    ).stdout.strip()


def digest(data: bytes) -> str:
    return "sha256:" + hashlib.sha256(data).hexdigest()


def page_text(name: str, extra: str = "") -> str:
    return f"---\ntitle: {name}\n---\nUse `kubectl get pods` to list {name}.\n{extra}"


class Site:
    """A synthetic repository: pages, seeds and a ledger driven by the real builder."""

    def __init__(self, root: Path) -> None:
        self.root = root
        git(root.parent, "init", "-q", "-b", "main", str(root))
        for name in BUILDER:
            target = root / "scripts/quality" / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(REPO / "scripts/quality" / name, target)
        self.ledger = root / "docs/content-upgrade/page-reviews.json"
        self.ledger.parent.mkdir(parents=True, exist_ok=True)
        self.rows: dict[str, dict] = {}

    def page(self, rel: str, text: str | None = None) -> Path:
        path = self.root / "src/content/docs" / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text if text is not None else page_text(rel))
        return path

    def seed(self, rel: str, claims: tuple[str, ...] = ("C001",)) -> Path:
        path = (
            self.root
            / "docs/citation-seeds"
            / (Path(rel).with_suffix("").as_posix().replace("/", "-") + ".json")
        )
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps({"claims": [{"claim_id": c} for c in claims]}))
        return path

    def receipt(
        self, rel: str, *, accepted: bool = True, refs: list[str] | None = None
    ) -> dict:
        """A schema-valid current receipt bound to the page and seed bytes on disk now."""
        page = self.page_path(rel).read_bytes()
        seed = self.seed_path(rel).read_bytes()
        claims = [c["claim_id"] for c in json.loads(seed)["claims"]]
        row = {
            "path": rel,
            "page_digest": digest(page),
            "disposition": "retain",
            "reviewer_refs": list(refs) if refs else ["review:independent"],
            "evidence_refs": list(refs) if refs else ["evidence:run"],
            "independent_statuses": {
                **dict.fromkeys(PASS_LAYERS, "pass"),
                "lab_execution": "not_applicable",
            },
            "source_acceptance": {
                "schema": "kubedojo.source_acceptance.v1",
                "schema_version": 1,
                "disposition": "applicable",
                "page_digest": digest(page),
                "seed_digest": digest(seed),
                "coverage": {
                    "material_claim_ids": claims,
                    "reviewed_claim_ids": claims,
                    "uncovered_claim_ids": [],
                },
                "claims": [
                    {
                        "claim_id": c,
                        "verdict": "SUPPORTED",
                        "source": {
                            "retrieval_uri": "https://example.test/src",
                            "snapshot_digest": SNAP,
                        },
                    }
                    for c in claims
                ],
                "author": {"family": "openai"},
                "verifier": {"identity": "verify-run-1", "family": "google"},
                "run": {"status": "complete", "identity": "verify-run-1"},
            },
        }
        if accepted:
            row["acceptance_refs"] = ["lead:ACCEPT for this digest"]
        self.rows[rel] = row
        return row

    def page_path(self, rel: str) -> Path:
        return self.root / "src/content/docs" / rel

    def seed_path(self, rel: str) -> Path:
        return (
            self.root
            / "docs/citation-seeds"
            / (Path(rel).with_suffix("").as_posix().replace("/", "-") + ".json")
        )

    def add(self, rel: str, *, accepted: bool = True) -> None:
        self.page(rel)
        self.seed(rel)
        self.receipt(rel, accepted=accepted)

    def write_ledger(self, **extra) -> None:
        self.ledger.write_text(
            json.dumps({"pages": list(self.rows.values()), **extra}, indent=1)
        )

    def commit(self, message: str = "c") -> str:
        git(self.root, "add", "-A")
        git(self.root, "commit", "-q", "--allow-empty", "-m", message)
        return git(self.root, "rev-parse", "HEAD")


def run_guard(site: Site, tmp_path: Path, *args: str) -> tuple[int, dict]:
    out = tmp_path / "report.json"
    code = acceptance_guard.main(
        ["--repo", str(site.root), "--report-json", str(out), *args]
    )
    return code, json.loads(out.read_text())


def pair(base: str, head: str) -> tuple[str, ...]:
    return ("--base", base, "--head", head)


def presentation_edit(path: Path) -> None:
    """The #3980 shape: inline-code backticks rewritten as HTML code elements."""
    path.write_text(
        path.read_text().replace("`kubectl get pods`", "<code>kubectl get pods</code>")
    )


@pytest.mark.parametrize("stales", [1, 10])
def test_bulk_format_only_replay_reports_stales_without_failing(tmp_path, stales):
    """Defect class: a bulk presentation PR that only stales non-accepted receipts is wrongly blocked."""
    site = Site(tmp_path / "repo")
    for rel in ("hub/index.md", "other/index.md"):
        site.add(rel)
    for i in range(stales):
        site.add(f"track/module-{i}.md", accepted=False)
    site.write_ledger()
    base = site.commit()
    for i in range(stales):
        presentation_edit(site.page_path(f"track/module-{i}.md"))
    code, report = run_guard(site, tmp_path, *pair(base, site.commit()))
    result = report["result"]
    assert code == 0 and report["outcome"] == "pass"
    assert result["losses"] == [] and result["restamps"] == []
    assert result["base_accepted"] == result["head_accepted"] == 2
    assert len(result["newly_stale"]) == stales


def test_ledger_only_reset_fails_every_removal(tmp_path):
    """Defect class: a #3797-shaped reset moving every row to superseded_pages passes silently."""
    site = Site(tmp_path / "repo")
    for i in range(18):
        site.add(f"prerequisites/module-{i}.md")
    site.write_ledger()
    base = site.commit()
    rows = list(site.rows.values())
    site.ledger.write_text(
        json.dumps(
            {
                "pages": [],
                "superseded_pages": rows,
                "superseded": {"order": "OO-RESET", "reason": "Workflow change"},
            }
        )
    )
    code, report = run_guard(site, tmp_path, *pair(base, site.commit()))
    assert code == 1
    assert len(report["result"]["losses"]) == 18
    assert all(loss["changed"] == ["ledger_row"] for loss in report["result"]["losses"])
    assert report["result"]["head_accepted"] == 0


@pytest.mark.parametrize(
    "pointer", ["unapproved", "unrelated", "pr_authored", "partial_scope"]
)
def test_decision_pointers_never_authorize_a_reset(tmp_path, pointer):
    """Defect class: a decision link or pending record in the candidate waives lost acceptances."""
    site = Site(tmp_path / "repo")
    for rel in ("a/index.md", "b/index.md"):
        site.add(rel)
    site.write_ledger()
    decisions = site.root / "docs/decisions"
    decisions.mkdir(parents=True)
    if pointer == "unrelated":
        (decisions / "2026-01-01-other.md").write_text("Chosen option: rename a page\n")
    base = site.commit()
    record = {
        "unapproved": "pending/reset.md",
        "unrelated": "2026-01-01-other.md",
        "pr_authored": "2026-12-04-reset.md",
        "partial_scope": "2026-12-04-reset-a.md",
    }[pointer]
    if pointer != "unrelated":
        (decisions / record).parent.mkdir(parents=True, exist_ok=True)
        (decisions / record).write_text(
            "Chosen option: reset\nDecision maker: operator\nPaths: a/index.md\n"
        )
    # partial_scope: the pointer covers a/index.md only; b/index.md is lost uncovered.
    moved = (
        list(site.rows.values())
        if pointer != "partial_scope"
        else [site.rows["a/index.md"]]
    )
    site.ledger.write_text(
        json.dumps(
            {
                "pages": [],
                "superseded_pages": moved,
                "superseded": {
                    "decision": f"docs/decisions/{record}",
                    "paths": ["a/index.md"],
                },
            }
        )
    )
    code, report = run_guard(site, tmp_path, *pair(base, site.commit()))
    assert code == 1
    assert sorted(loss["path"] for loss in report["result"]["losses"]) == [
        "a/index.md",
        "b/index.md",
    ]


def test_copied_review_refs_with_refreshed_digests_fail(tmp_path):
    """Defect class: a changed accepted page keeps acceptance by refreshing digests on its old review refs."""
    site = Site(tmp_path / "repo")
    site.add("hub/index.md")
    site.write_ledger()
    base = site.commit()
    old_refs = site.rows["hub/index.md"]["reviewer_refs"]
    site.page(
        "hub/index.md", page_text("hub/index.md", "A new claim that nobody reviewed.\n")
    )
    site.receipt("hub/index.md", refs=old_refs)
    site.write_ledger()
    code, report = run_guard(site, tmp_path, *pair(base, site.commit()))
    assert code == 1
    assert report["result"]["head_accepted"] == 1  # the builder alone would keep it
    assert [r["path"] for r in report["result"]["restamps"]] == ["hub/index.md"]
    assert report["result"]["restamps"][0]["changed"] == ["ledger_row", "page"]


def test_changed_claims_seed_only_and_missing_proof_are_judged_per_path(tmp_path):
    """Defect class: one disposition is applied to every affected page instead of per path."""
    site = Site(tmp_path / "repo")
    for rel in (
        "claims/index.md",
        "seedonly/index.md",
        "seedrefresh/index.md",
        "untouched/index.md",
    ):
        site.add(rel)
    site.write_ledger()
    base = site.commit()
    site.page(
        "claims/index.md", page_text("claims/index.md", "Changed claim.\n")
    )  # old receipt kept
    site.seed("seedonly/index.md", ("C001", "C002"))  # receipt kept
    site.seed("seedrefresh/index.md", ("C001", "C002"))
    site.receipt("seedrefresh/index.md")  # refreshed with no rebind proof
    site.write_ledger()
    code, report = run_guard(site, tmp_path, *pair(base, site.commit()))
    result = report["result"]
    assert code == 1
    losses = {loss["path"]: loss["changed"] for loss in result["losses"]}
    assert losses == {"claims/index.md": ["page"], "seedonly/index.md": ["seed"]}
    assert [(r["path"], r["changed"]) for r in result["restamps"]] == [
        ("seedrefresh/index.md", ["ledger_row", "seed"])
    ]
    assert result["preserved"] == ["untouched/index.md"]


def test_presentation_change_on_accepted_pages_needs_a_real_rebind(tmp_path):
    """Defect class: the #3980 presentation rewrite of accepted pages passes as harmless."""
    site = Site(tmp_path / "repo")
    for rel in ("kept/index.md", "restamped/index.md"):
        site.add(rel)
    site.write_ledger()
    base = site.commit()
    for rel in ("kept/index.md", "restamped/index.md"):
        presentation_edit(site.page_path(rel))
    site.receipt("restamped/index.md")
    site.write_ledger()
    code, report = run_guard(site, tmp_path, *pair(base, site.commit()))
    assert code == 1
    assert [loss["path"] for loss in report["result"]["losses"]] == ["kept/index.md"]
    assert [r["path"] for r in report["result"]["restamps"]] == ["restamped/index.md"]


def json_sha(value):
    canonical = json.dumps(
        value, sort_keys=True, ensure_ascii=False, separators=(",", ":")
    ).encode("utf-8")
    return hashlib.sha256(canonical).hexdigest()


def rebind_fixture(tmp_path, path="hub/index.md"):
    site = Site(tmp_path / "repo")

    def digests():
        return {
            "page": hashlib.sha256(site.page_path(path).read_bytes()).hexdigest(),
            "seed": hashlib.sha256(site.seed_path(path).read_bytes()).hexdigest(),
            "ledger_row": json_sha(site.rows[path]),
        }

    site.add(path)
    site.write_ledger()
    initial = site.commit("accepted hub")
    old = digests()
    presentation_edit(site.page_path(path))
    new_row = site.receipt(path, refs=["independent-review-for-new-page"])
    site.write_ledger()
    record = {
        "schema": "kubedojo.acceptance_rebind.v1",
        "path": path,
        "old": old,
        "new": digests(),
        "review": {
            "identity": "review-2",
            "family": "anthropic",
            "reference": "review:approved-new-lineage",
            "verdict": "APPROVE",
            "receipt_sha256": json_sha(new_row["source_acceptance"]),
        },
    }
    return site, initial, record


def stage_rebind(site, record, *, path=None):
    file = site.root / f"docs/content-upgrade/rebinds/{path or record['path']}.json"
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text(json.dumps(record), encoding="utf-8")
    git(site.root, "add", "--", str(file))


def commit_rebind(site, record, *, path=None):
    stage_rebind(site, record, path=path)
    git(site.root, "commit", "-qm", "reviewed rebind record only")
    return git(site.root, "rev-parse", "HEAD")


@pytest.mark.parametrize("reviewer_family", ["anthropic", "claude"])
def test_restamp_passes_only_with_matching_base_rebind_record(
    tmp_path, capsys, reviewer_family
):
    """Defect class: the guard rejects an exact, reviewed rebind committed ahead of the edit."""
    site, initial, record = rebind_fixture(tmp_path)
    record["review"]["family"] = reviewer_family
    base = commit_rebind(site, record)
    code, report = run_guard(site, tmp_path, *pair(initial, base))
    assert code == 0 and report["fast_path"] is True

    head = site.commit("content and current receipt")
    code, report = run_guard(site, tmp_path, *pair(base, head))
    assert code == 0 and report["guard_source"] == "base"
    assert report["result"]["restamps"] == []
    assert report["result"]["rebound"] == [
        {"path": "hub/index.md", "changed": ["ledger_row", "page"]}
    ]
    assert "**REBOUND (1)**" in capsys.readouterr().out


def test_rebind_record_added_by_candidate_is_ignored(tmp_path):
    """Defect class: a content PR grants itself a rebind with a candidate-side record."""
    site, base, record = rebind_fixture(tmp_path)
    stage_rebind(site, record)
    code, report = run_guard(site, tmp_path, *pair(base, site.commit()))
    assert code == 1 and report["result"]["rebound"] == []
    assert report["result"]["restamps"][0]["detail"].startswith(
        "rebind_record_missing:"
    )


@pytest.mark.parametrize("side", ["old", "new"])
@pytest.mark.parametrize("field", ["page", "seed", "ledger_row"])
def test_rebind_record_with_mismatched_page_seed_or_ledger_digest_fails(
    tmp_path, side, field
):
    """Defect class: a record for different page, seed or ledger lineage is accepted."""
    site, _, record = rebind_fixture(tmp_path)
    record[side][field] = "0" * 64
    base = commit_rebind(site, record)
    code, report = run_guard(site, tmp_path, *pair(base, site.commit()))
    assert code == 1 and report["result"]["rebound"] == []
    assert (
        report["result"]["restamps"][0]["detail"]
        == f"rebind_{side}_{field}_digest_mismatch"
    )


@pytest.mark.parametrize("location", ["hub/index.md", "other/index.md"])
def test_rebind_record_for_another_path_does_not_cover(tmp_path, location):
    """Defect class: an unrelated record covers a page via its filename or matching digests alone."""
    site, _, record = rebind_fixture(tmp_path)
    record["path"] = "other/index.md"
    base = commit_rebind(site, record, path=location)
    code, report = run_guard(site, tmp_path, *pair(base, site.commit()))
    reason = report["result"]["restamps"][0]["detail"]
    assert code == 1 and report["result"]["rebound"] == []
    if location == "hub/index.md":
        assert reason == "rebind_record_path_mismatch"
    else:
        assert reason.startswith("rebind_record_missing:")


@pytest.mark.parametrize(
    ("field", "value", "reason"),
    [
        ("review", None, "rebind_review_missing_or_invalid"),
        ("identity", " ", "rebind_review_missing_or_invalid"),
        ("reference", "", "rebind_review_missing_or_invalid"),
        ("verdict", "BLOCKED", "rebind_review_missing_or_invalid"),
        ("family", " OpEnAi ", "rebind_reviewer_not_independent"),
        ("family", "codex", "rebind_reviewer_not_independent"),
        ("family", "gpt", "rebind_reviewer_not_independent"),
        ("family", "unknown", "rebind_reviewer_not_independent"),
        ("family", "OpenAI Codex", "rebind_reviewer_not_independent"),
        ("family", "not-a-family", "rebind_reviewer_not_independent"),
        ("author_family", "codex", "rebind_reviewer_not_independent"),
        ("author_family", "not-a-family", "rebind_reviewer_not_independent"),
        ("receipt_sha256", "0" * 64, "rebind_review_receipt_digest_mismatch"),
    ],
)
def test_rebind_record_without_independent_review_is_refused(
    tmp_path, field, value, reason
):
    """Defect class: missing, same-family or wrong-receipt review authorizes a rebind."""
    site, _, record = rebind_fixture(tmp_path)
    if field == "review":
        del record[field]
    elif field == "author_family":
        row = site.rows[record["path"]]
        receipt = row["source_acceptance"]
        receipt["author"]["family"] = value
        record["new"]["ledger_row"] = json_sha(row)
        record["review"]["receipt_sha256"] = json_sha(receipt)
        record["review"]["family"] = "openai"
        site.write_ledger()
    else:
        record["review"][field] = value
    base = commit_rebind(site, record)
    code, report = run_guard(site, tmp_path, *pair(base, site.commit()))
    assert code == 1 and report["result"]["rebound"] == []
    assert report["result"]["restamps"][0]["detail"] == reason


def test_loss_is_never_covered_by_rebind_record(tmp_path):
    """Defect class: a matching base record accepts a candidate with no current builder acceptance."""
    site, _, record = rebind_fixture(tmp_path)
    row = site.rows["hub/index.md"]
    del row["acceptance_refs"]
    record["new"]["ledger_row"] = json_sha(row)
    site.write_ledger()
    base = commit_rebind(site, record)
    code, report = run_guard(site, tmp_path, *pair(base, site.commit()))
    assert code == 1 and report["result"]["rebound"] == []
    assert report["result"]["restamps"] == []
    assert report["result"]["losses"] == [
        {
            "path": "hub/index.md",
            "changed": ["ledger_row", "page"],
            "reasons": ["no valid lead acceptance references"],
        }
    ]


PILOT = "prerequisites/cloud-native-101/index.md"
PILOT_SITE = "https://pages.example.test/"
PILOT_ROUTE = "prerequisites/cloud-native-101/"
PILOT_TARGET = "prerequisites/kubernetes-basics/module-1.1-first-cluster/"
PILOT_NOW = datetime(2026, 12, 7, 12, tzinfo=UTC)
PILOT_EXPECT = "Reviewed pilot content"
PILOT_LINKS = [PILOT_ROUTE + "module-1.1/", PILOT_TARGET + "#set-up"]


def pending_fixture(tmp_path, monkeypatch, path=PILOT):
    site, initial, record = rebind_fixture(tmp_path, path)
    monkeypatch.setattr(acceptance_guard, "utc_now", lambda: PILOT_NOW)
    monkeypatch.setattr(record_deployed_smoke, "utc_now", lambda: PILOT_NOW)
    site.rows[path]["independent_statuses"]["deployed_smoke"] = "pending"
    record["new"]["ledger_row"] = json_sha(site.rows[path])
    record["pending_deployment"] = {
        "pull_request": 4315 if path == PILOT else 5000, "lead": "stream driver for epic:13636",
        "deadline": "2026-12-08T18:00:00Z", "expect": [PILOT_EXPECT], "links": PILOT_LINKS if path == PILOT else [],
    }
    site.write_ledger()
    return site, initial, record


@pytest.mark.parametrize(("defect", "reason"), [
    ("none", None),
    ("no_base_record", "pending_deployment_record_changed_in_candidate"),
    ("record_becomes_link", "pending_deployment_record_changed_in_candidate"),
    ("other_pr", "pending_deployment_wrong_pr"),
    ("wrong_digest", "rebind_new_seed_digest_mismatch"),
    ("missing_layer", "pending_deployment_requires_all_other_layers"),
    ("missing_lab_status", "pending_deployment_requires_all_other_layers"),
    ("missing_lead", "pending_deployment_lead_missing"),
    ("missing_deadline", "pending_deployment_record_invalid"),
    ("expired", "pending_deployment_deadline_expired"),
    ("second_page", "pending_deployment_additional_affected_path"),
    ("split_parent", "pending_deployment_split_parent"),
])
def test_pending_rebind_requires_exact_base_record_and_only_smoke_missing(
    tmp_path, monkeypatch, capsys, defect, reason,
):
    """A pending exception covers only the exact independently reviewed transition."""
    site, initial, record = pending_fixture(tmp_path, monkeypatch)
    row = site.rows[PILOT]
    if defect == "wrong_digest":
        record["new"]["seed"] = "0" * 64
    elif defect == "missing_layer":
        row["independent_statuses"]["editorial_review"] = "unknown"
    elif defect == "missing_lab_status":
        del row["independent_statuses"]["lab_execution"]
    elif defect == "missing_lead":
        record["pending_deployment"]["lead"] = " "
    elif defect == "missing_deadline":
        del record["pending_deployment"]["deadline"]
    elif defect == "expired":
        record["pending_deployment"]["deadline"] = "2026-12-07T11:59:59Z"
    elif defect == "second_page":
        site.page("other/index.md")
    elif defect == "split_parent":
        registry = site.root / "src/data/split-modules.json"
        registry.parent.mkdir()
        registry.write_text(json.dumps({
            "schema": "kubedojo.split_modules.v1",
            "modules": [{"parent": PILOT.removesuffix(".md"), "required_children": [],
                         "supporting": [], "pre_split_digest": row["page_digest"]}],
        }))
    record["new"]["ledger_row"] = json_sha(row)
    site.write_ledger()
    if defect == "no_base_record":
        stage_rebind(site, record)
        base = initial
    else:
        base = commit_rebind(site, record)
    if defect == "record_becomes_link":
        record_path = site.root / acceptance_guard.PILOT_RECORD
        encoded_record = record_path.read_text()
        record_path.unlink()
        record_path.symlink_to(encoded_record)
    head = site.commit()
    tree = git(site.root, "rev-parse", f"{head}^{{tree}}")
    merge = git(site.root, "commit-tree", tree, "-p", base, "-p", head, "-m", "GitHub merge candidate")
    git(site.root, "checkout", "--detach", merge)
    event = tmp_path / "pull-request.json"
    event.write_text(json.dumps({"pull_request": {
        "number": 4300 if defect == "other_pr" else 4315, "head": {"sha": head},
    }}))
    code, report = run_guard(site, tmp_path, "--event-name", "pull_request", "--event-path", str(event))
    result = report["result"]
    assert result["base_accepted"] == 1 and result["head_accepted"] == 0
    if reason:
        assert code == 1 and result["pending_deployment"] == []
        assert result["losses"][0]["reasons"][0] == reason
    else:
        assert code == 0 and result["losses"] == []
        assert result["pending_deployment"] == [{
            "path": PILOT, "lead": "stream driver for epic:13636", "deadline": "2026-12-08T18:00:00Z",
        }]
        assert "PENDING DEPLOYMENT (acceptance withheld)" in capsys.readouterr().out
        coverage = build_coverage(site.root)
        pilot = next(page for page in coverage["pages"] if page["path"] == PILOT)
        assert pilot["layers"]["deployed_smoke"] == "pending"
        assert not pilot["acceptance_recorded"] and coverage["locales"]["en"]["acceptance_recorded"] == 0


def mock_pilot_live(site, landed, monkeypatch):
    state = {"head": landed, "environment": PILOT_SITE, "merged_at": "2026-12-07T11:30:00Z"}
    run_url = "https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/918"

    def github(*args):
        if args[0] == "pr":
            assert args[1:3] == ("view", "4315")
            return {"state": "MERGED", "baseRefName": "main", "mergeCommit": {"oid": landed}, "mergedAt": state["merged_at"]}
        if args[0] == "run":
            return {"headSha": state["head"], "conclusion": "success", "status": "completed", "url": run_url}
        endpoint = args[1]
        if "deployments?" in endpoint:
            return [{"id": 82, "sha": state["head"]}]
        if endpoint.endswith("/statuses"):
            return [{"state": "success", "log_url": run_url, "environment_url": state["environment"]}]
        if endpoint.endswith("/pages"):
            return {"html_url": PILOT_SITE}
        pytest.fail(f"unexpected GitHub call: {args}")

    html = {
        PILOT_ROUTE: f'<main>{PILOT_EXPECT}<a href="module-1.1/">Lesson</a>'
                    '<a href="../kubernetes-basics/module-1.1-first-cluster/#set-up">Tools</a></main>',
        PILOT_ROUTE + "module-1.1/": "<main>Lesson</main>",
        PILOT_TARGET: '<main><h2 id="set-up">Set up</h2></main>',
    }
    requests = []

    def live(url):
        assert url.startswith(PILOT_SITE)
        route = url.removeprefix(PILOT_SITE)
        requests.append(route)
        if route not in html:
            raise OSError("deployed route unavailable")
        return html[route].encode()

    monkeypatch.setattr(record_deployed_smoke, "gh_json", github)
    monkeypatch.setattr(record_deployed_smoke, "live_html", live)
    output = site.root / "docs/content-upgrade/reviews/cn101-pilot-deployed-smoke.json"
    output.parent.mkdir()
    args = ["--repo-root", str(site.root), "--page", f"src/content/docs/{PILOT}",
            "--pending-rebind", "--output", str(output)]
    return state, html, requests, output, args


@pytest.mark.parametrize("defect", ["preview", "before_landing", "wrong_inputs"])
def test_preview_and_wrong_deployment_never_promote(tmp_path, monkeypatch, defect, capsys):
    """A preview, stale deploy or different ledger cannot mint adoption evidence."""
    site, _, record = pending_fixture(tmp_path, monkeypatch)
    base = commit_rebind(site, record)
    landed = site.commit("pilot landed")
    state, _, requests, output, args = mock_pilot_live(site, landed, monkeypatch)
    if defect == "preview":
        state["environment"] = "https://preview.example.test/"
    elif defect == "before_landing":
        state["head"] = base
    else:
        site.seed_path(PILOT).write_text('{"claims": []}')
        state["head"] = site.commit("wrong deployed seed")
        git(site.root, "checkout", "--detach", landed)
    with pytest.raises(SystemExit) as exc:
        record_deployed_smoke.main(args)
    assert exc.value.code == 1 and not output.exists() and requests == []
    assert {"preview": "Pages environment URL mismatch",
            "before_landing": "deployment predates or excludes the pilot landing",
            "wrong_inputs": "deployed transition differs from the reviewed inputs"}[defect] in capsys.readouterr().err


@pytest.mark.parametrize("defect", [None, "route", "link", "anchor"])
def test_live_smoke_checks_affected_routes_links_and_anchors(tmp_path, monkeypatch, defect, capsys):
    """HTTP 200 on the hub alone cannot establish that its reviewed links work."""
    site, _, record = pending_fixture(tmp_path, monkeypatch)
    commit_rebind(site, record)
    _, html, requests, output, args = mock_pilot_live(site, site.commit(), monkeypatch)
    if defect == "route":
        del html[PILOT_ROUTE + "module-1.1/"]
    elif defect == "link":
        html[PILOT_ROUTE] = html[PILOT_ROUTE].replace('href="module-1.1/"', 'href="wrong/"')
    elif defect == "anchor":
        html[PILOT_TARGET] = "<main>Set up</main>"
    if defect:
        with pytest.raises(SystemExit) as exc:
            record_deployed_smoke.main(args)
        assert exc.value.code == 1 and not output.exists()
        assert {"route": "deployed route unavailable", "link": "required link missing",
                "anchor": "required anchor missing"}[defect] in capsys.readouterr().err
    else:
        assert record_deployed_smoke.main(args) == 0
        assert requests == [PILOT_ROUTE, PILOT_ROUTE + "module-1.1/", PILOT_TARGET]
        assert json.loads(output.read_text())["publication"]["http"]["links"] == dict.fromkeys(PILOT_LINKS, True)


@pytest.mark.parametrize("defect", ["failed", "overdue"])
def test_failed_or_overdue_smoke_keeps_acceptance_withheld_and_routes_recovery(
    tmp_path, monkeypatch, defect, capsys,
):
    """Failed or expired smoke is surfaced and cannot be adopted as a pass."""
    site, initial, record = pending_fixture(tmp_path, monkeypatch)
    commit_rebind(site, record)
    landed = site.commit()
    state, html, _, output, args = mock_pilot_live(site, landed, monkeypatch)
    if defect == "overdue":
        state["merged_at"] = (PILOT_NOW - timedelta(hours=25)).isoformat()
    else:
        html[PILOT_ROUTE] = "<main>unexpected content</main>"
    with pytest.raises(SystemExit) as exc:
        record_deployed_smoke.main(args)
    assert exc.value.code == 1 and not output.exists()
    error = capsys.readouterr().err
    assert ("expired" if defect == "overdue" else "expected strings missing") in error
    assert "Keep acceptance withheld and route reviewed recovery to the pilot lead" in error
    row = site.rows[PILOT]
    row["independent_statuses"]["deployed_smoke"] = "fail"
    row["evidence_refs"].append(f"reviewed deployment incident: {defect}")
    site.write_ledger()
    failed = site.commit("record deployment failure")
    code, result = run_guard(site, tmp_path, *pair(landed, failed))
    assert code == 0 and result["result"]["head_accepted"] == 0
    pilot = next(page for page in build_coverage(site.root)["pages"] if page["path"] == PILOT)
    assert pilot["layers"]["deployed_smoke"] == "fail" and not pilot["acceptance_recorded"]

    record_path = site.root / acceptance_guard.PILOT_RECORD
    record_path.unlink()
    row["independent_statuses"]["deployed_smoke"] = "pass"
    site.write_ledger()
    code, result = run_guard(site, tmp_path, *pair(failed, site.commit("attempt premature restoration")))
    assert code == 1 and result["result"]["head_accepted"] == 0
    assert result["result"]["deployment_errors"] == ["pending_deployment_failed_requires_reviewed_recovery"]

    git(site.root, "checkout", "--detach", failed)
    row["independent_statuses"]["deployed_smoke"] = "fail"
    if defect == "failed":
        site.page(PILOT, page_text("Recovered pilot"))
    else:
        site.page(PILOT, git(site.root, "show", f"{initial}:src/content/docs/{PILOT}") + "\n")
        record_path.unlink()
    recovered = site.commit("reviewed fix or revert with acceptance withheld")
    code, result = run_guard(site, tmp_path, *pair(failed, recovered))
    assert code == 0 and result["result"]["head_accepted"] == 0

    if defect == "failed":
        record_path.unlink()
        retired = site.commit("retire failed pilot record while unaccepted")
        code, result = run_guard(site, tmp_path, *pair(recovered, retired))
        assert code == 0 and result["result"]["head_accepted"] == 0
    else:
        retired = recovered
    state["head"] = retired
    html[PILOT_ROUTE] = "<main>Use kubectl</main>"
    recovery_proof = output.with_name("cn101-recovery-smoke.json")
    assert record_deployed_smoke.main([
        "--repo-root", str(site.root), "--page", f"src/content/docs/{PILOT}",
        "--expect", "Use kubectl", "--output", str(recovery_proof),
    ]) == 0
    restored = site.receipt(PILOT, refs=["independent recovery review"])
    restored["evidence_refs"].append(recovery_proof.relative_to(site.root).as_posix())
    site.write_ledger()
    code, result = run_guard(site, tmp_path, *pair(retired, site.commit("adopt recovered live evidence")))
    assert code == 0 and result["result"]["gains"] == [PILOT]
    assert result["result"]["deployment_promotions"] == []


@pytest.mark.parametrize("defect", [None, "preview_receipt", "changed_row", "expired"])
def test_live_receipt_promotes_exact_transition_once(tmp_path, monkeypatch, defect):
    """Only a timely, bound receipt can promote the pending row once."""
    site, _, record = pending_fixture(tmp_path, monkeypatch)
    commit_rebind(site, record)
    landed = site.commit()
    _, _, _, output, args = mock_pilot_live(site, landed, monkeypatch)
    assert record_deployed_smoke.main(args) == 0
    if defect == "preview_receipt":
        value = json.loads(output.read_text())
        value["publication"]["http"]["deployment"]["url"] = "https://preview.example.test/918"
        output.write_text(json.dumps(value))
    elif defect == "changed_row":
        site.rows[PILOT]["acceptance_refs"].append("additional unreviewed decision")
    elif defect == "expired":
        monkeypatch.setattr(acceptance_guard, "utc_now", lambda: PILOT_NOW + timedelta(hours=24))
    site.rows[PILOT]["independent_statuses"]["deployed_smoke"] = "pass"
    smoke_sha = hashlib.sha256(output.read_bytes()).hexdigest()
    site.rows[PILOT]["evidence_refs"].append(f"{output.relative_to(site.root)}#sha256:{smoke_sha}")
    site.write_ledger()
    adoption = site.commit()
    code, report = run_guard(site, tmp_path, *pair(landed, adoption))
    result = report["result"]
    if defect:
        assert code == 1 and result["deployment_promotions"] == [] and result["head_accepted"] == 0
        assert result["deployment_errors"] == [{
            "preview_receipt": "pending_deployment_receipt_publication_invalid",
            "changed_row": "pending_deployment_adoption_row_mismatch",
            "expired": "pending_deployment_expired_or_invalid_window",
        }[defect]]
    else:
        assert code == 0 and result["deployment_promotions"] == [PILOT] and result["head_accepted"] == 1
        output.write_text(output.read_text() + "\n")
        code, replay = run_guard(site, tmp_path, *pair(adoption, site.commit()))
        assert code == 1 and replay["result"]["deployment_promotions"] == []
        assert replay["result"]["deployment_errors"] == ["pending_deployment_live_receipt_changed_after_adoption"]


ROLLOUT = "next/index.md"
ROLLOUT_RUN = 923
ROLLOUT_SITE = "https://kube-dojo.github.io/"
ROLLOUT_HTML = f"<main>{PILOT_EXPECT}</main>".encode()


def mock_reporter(site, monkeypatch, landed, *, merge_time="2026-12-07T11:30:00Z"):
    repo = acceptance_guard.PILOT_REPOSITORY
    run_url = f"https://github.com/{repo}/actions/runs/{ROLLOUT_RUN}"
    run = {"headSha": landed, "conclusion": "success", "status": "completed", "url": run_url}
    calls = []

    def public(endpoint):
        if "/pulls/" in endpoint:
            return {"merged": True, "base": {"ref": "main"}, "merge_commit_sha": landed, "merged_at": merge_time}
        if "/deployments?" in endpoint:
            return [{"id": 82, "sha": landed}]
        if endpoint.endswith("/statuses"):
            return [{"state": "success", "log_url": run_url, "environment_url": ROLLOUT_SITE}]
        pytest.fail(f"unexpected public request: {endpoint}")

    def github(*args):
        if args[:2] == ("run", "view"):
            return run
        if args == ("api", f"repos/{repo}/actions/runs/{ROLLOUT_RUN}"):
            return {
                "id": ROLLOUT_RUN, "path": ".github/workflows/deploy.yml",
                "head_branch": "main", "head_repository": {"full_name": repo},
                "head_sha": landed, "status": "completed", "conclusion": "success",
                "html_url": run_url, "updated_at": "2026-12-07T11:40:00Z",
            }
        pytest.fail(f"unexpected GitHub request: {args}")

    def artifact(repository, run_id, routes):
        assert repository == repo and run_id == ROLLOUT_RUN and routes == {"next/"}
        calls.append("artifact")
        return {"id": 52, "digest": "sha256:" + "a" * 64}, {"next/": ROLLOUT_HTML}

    def live(url):
        calls.append(url)
        assert url == ROLLOUT_SITE + "next/"
        return ROLLOUT_HTML

    monkeypatch.setattr(record_deployed_smoke, "public_json", public)
    monkeypatch.setattr(record_deployed_smoke, "gh_json", github)
    monkeypatch.setattr(record_deployed_smoke, "artifact_html", artifact)
    monkeypatch.setattr(record_deployed_smoke, "live_html", live)
    monkeypatch.setenv("GITHUB_RUN_ID", "3013")
    monkeypatch.setenv("GITHUB_RUN_ATTEMPT", "1")
    return calls


def landed_rollout(tmp_path, monkeypatch):
    site, _, record = pending_fixture(tmp_path, monkeypatch, ROLLOUT)
    commit_rebind(site, record)
    with monkeypatch.context() as dated:
        dated.setenv("GIT_COMMITTER_DATE", "2026-12-07T11:30:00Z")
        landed = site.commit("pending rollout landed")
    mock_reporter(site, monkeypatch, landed)
    return site, landed


def run_reporter(site, tmp_path, *args):
    output = tmp_path / "reporter.json"
    code = record_deployed_smoke.main([
        "report", "--repo-root", str(site.root), "--output", str(output), *args,
    ])
    return code, json.loads(output.read_text())["records"]


def stage_reported_receipt(site, report):
    receipt = report["receipt"]
    relative = acceptance_guard.smoke_receipt_path(ROLLOUT, 5000)
    output = site.root / relative
    output.parent.mkdir(parents=True)
    output.write_bytes(acceptance_guard.canonical_json(receipt) + b"\n")
    assert digest(output.read_bytes()) == report["receipt_sha256"]
    row = site.rows[ROLLOUT]
    row["independent_statuses"]["deployed_smoke"] = "pass"
    row["evidence_refs"].append(f"{relative}#{report['receipt_sha256']}")
    site.write_ledger()
    return output


def mock_schedule(monkeypatch, landed):
    repo = acceptance_guard.PILOT_REPOSITORY
    state = {"deployments": [], "previous": None, "previous_event": "schedule", "foreign_artifact_queries": 0}
    old_public = record_deployed_smoke.public_json
    queried = []

    def run(run_id):
        created = next(created for _, number, created in state["deployments"] if number == run_id)
        completed = (acceptance_guard.utc_timestamp(created) + timedelta(minutes=2)).isoformat()
        return {
            "id": run_id, "path": ".github/workflows/deploy.yml", "head_sha": landed, "event": "push",
            "head_branch": "main", "head_repository": {"full_name": repo},
            "status": "completed", "conclusion": "success", "updated_at": completed,
            "html_url": f"https://github.com/{repo}/actions/runs/{run_id}",
        }

    def github(*args):
        if args[:2] == ("run", "view"):
            metadata = run(int(args[2]))
            return {"headSha": landed, "conclusion": "success", "status": "completed", "url": metadata["html_url"]}
        endpoint = args[1]
        if "/workflows/deploy.yml/runs?" in endpoint:
            if not state["deployments"]:
                return {"workflow_runs": []}
            trusted = run(state["deployments"][0][1])
            # Newer untrusted runs listed under branch main: a tag named main and a fork pull request.
            return {"workflow_runs": [
                {**trusted, "id": 990, "event": "workflow_dispatch", "head_sha": "a" * 40},
                {**trusted, "id": 991, "event": "pull_request", "head_repository": {"full_name": "fork/site"}},
                trusted,
            ]}
        if endpoint.startswith(f"repos/{repo}/actions/artifacts?"):
            state["foreign_artifact_queries"] += 1
            return {"artifacts": [{
                "id": 66, "name": "rebind-smoke-report", "expired": False,
                "created_at": "2026-12-07T12:21:00Z", "workflow_run": {"id": 3012},
            }]}
        history = f"repos/{repo}/actions/workflows/rebind-smoke-report.yml/runs?branch=main&event="
        if endpoint.startswith(history) and endpoint.endswith("&status=completed&per_page=100&page=1"):
            event = endpoint.removeprefix(history).split("&", 1)[0]
            assert event in {"workflow_run", "schedule", "workflow_dispatch"}
            prior = [{
                "id": prior_id, "path": record_deployed_smoke.REPORT_WORKFLOW, "event": state["previous_event"],
                "head_branch": "main", "head_repository": {"full_name": repo}, "head_sha": landed,
                "status": "completed", "conclusion": "failure", "created_at": updated, "updated_at": updated,
            } for prior_id, updated in ((3014, "2026-12-07T12:17:00Z"), (3013, "2026-12-07T12:01:00Z"))] if state["previous"] else []
            if prior:
                prior.insert(0, {**prior[0], "id": 3015, "event": "workflow_dispatch", "head_sha": "a" * 40,
                                 "created_at": "2026-12-07T12:18:00Z", "updated_at": "2026-12-07T12:18:00Z"})
            prior = [item for item in prior if item["event"] == event]
            return {"workflow_runs": prior, "total_count": len(prior)}
        if endpoint == f"repos/{repo}/actions/runs/3015/artifacts?name=rebind-smoke-report":
            pytest.fail("looked up an artifact for a run outside main history")
        if endpoint == f"repos/{repo}/actions/runs/3014/artifacts?name=rebind-smoke-report":
            return {"artifacts": []}
        if endpoint == f"repos/{repo}/actions/runs/3013/artifacts?name=rebind-smoke-report":
            return {"artifacts": [{
                "id": 65, "name": "rebind-smoke-report", "expired": False,
                "created_at": "2026-12-07T12:01:00Z", "workflow_run": {"id": 3013},
            }]}
        if "/actions/runs/" in endpoint:
            return run(int(endpoint.rsplit("/", 1)[-1]))
        pytest.fail(f"unexpected scheduled GitHub request: {args}")

    def public(endpoint):
        if "/deployments?" in endpoint:
            return [{"id": deployment_id, "sha": landed, "created_at": created}
                    for deployment_id, _, created in state["deployments"]]
        if endpoint.endswith("/statuses"):
            deployment_id = int(endpoint.split("/")[-2])
            queried.append(deployment_id)
            for index, (candidate, run_id, _) in enumerate(state["deployments"]):
                if candidate == deployment_id:
                    success = {
                        "state": "success", "environment_url": ROLLOUT_SITE,
                        "created_at": run(run_id)["updated_at"], "log_url": run(run_id)["html_url"],
                    }
                    return [{"state": "inactive"}, success] if index else [success]
            pytest.fail(f"unknown deployment: {deployment_id}")
        return old_public(endpoint)

    def download(repository, artifact, archive):
        assert repository == repo and artifact["id"] == 65
        with ZipFile(archive, "w") as archive_zip:
            archive_zip.writestr("rebind-smoke-report.json", json.dumps(state["previous"]))

    def artifact(repository, run_id, routes):
        assert repository == repo and run_id == state["deployments"][0][1] and routes == {"next/"}
        return {"id": 52, "digest": "sha256:" + "a" * 64}, {"next/": ROLLOUT_HTML}

    monkeypatch.setattr(record_deployed_smoke, "gh_json", github)
    monkeypatch.setattr(record_deployed_smoke, "public_json", public)
    monkeypatch.setattr(record_deployed_smoke, "download_artifact", download)
    monkeypatch.setattr(record_deployed_smoke, "artifact_html", artifact)
    return state, queried


def test_smoke_report_refuses_stale_html_that_still_contains_expected_strings(tmp_path, monkeypatch):
    """A cached HTML response can contain every expected string and still be the wrong bytes."""
    site, _ = landed_rollout(tmp_path, monkeypatch)
    monkeypatch.setattr(record_deployed_smoke, "live_html", lambda _: ROLLOUT_HTML + b"<!-- old layout -->")
    code, records = run_reporter(site, tmp_path, "--deployment-run", str(ROLLOUT_RUN))
    assert code == 1 and len(records) == 1
    assert records[0]["reason"] == "pending_deployment_served_html_mismatch: next/"
    assert "receipt" not in records[0]


def test_smoke_report_refuses_superseded_deployment(tmp_path, monkeypatch):
    """A delayed completion event must not mint a receipt for a run that Pages replaced."""
    site, landed = landed_rollout(tmp_path, monkeypatch)
    calls = mock_reporter(site, monkeypatch, landed)
    code, records = run_reporter(site, tmp_path, "--deployment-run", "911")
    assert code == 1 and len(records) == 1 and calls == []
    assert records[0]["reason"] == "pending_deployment_superseded_pages_run"

    state, queried = mock_schedule(monkeypatch, landed)
    state["deployments"] = [
        (82, 923, "2026-12-07T11:38:00Z"),
        (81, 922, "2026-12-07T11:33:00Z"),
    ]
    first = tmp_path / "first-schedule"
    first.mkdir()
    code, records = run_reporter(site, first, "--scheduled")
    assert code == 1 and len(records) == 2
    by_id = {item["deployment_id"]: item for item in records}
    assert by_id[81]["reason"] == "pending_deployment_superseded_before_verification"
    assert by_id[81]["pages_run_id"] == 922 and by_id[82]["status"] == "pass"
    assert json.loads((first / "reporter.json").read_text())["pages_run_id"] == 923

    # The next scheduled run was missed. The following run retains the old
    # verified receipt and accounts for both deployments since that artifact.
    state["previous"] = json.loads((first / "reporter.json").read_text())
    state["deployments"][:0] = [
        (84, 925, "2026-12-07T12:15:00Z"),
        (83, 924, "2026-12-07T12:05:00Z"),
    ]
    monkeypatch.setenv("GITHUB_RUN_ID", "3016")
    monkeypatch.setattr(record_deployed_smoke, "utc_now", lambda: PILOT_NOW + timedelta(minutes=46))
    for event in ("workflow_run", "schedule", "workflow_dispatch"):
        state["previous_event"] = event
        queried.clear()
        after_gap = tmp_path / f"after-missed-schedule-{event}"
        after_gap.mkdir()
        code, records = run_reporter(site, after_gap, "--scheduled")
        assert code == 1 and len(records) == 4
        outcomes = {item["deployment_id"]: item for item in records}
        assert outcomes[81] == by_id[81] and outcomes[82] == by_id[82]
        assert outcomes[83]["reason"] == "pending_deployment_superseded_before_verification"
        assert outcomes[84]["receipt"]["reporter_run_id"] == 3016
        assert 81 not in queried and 82 not in queried
    assert state["foreign_artifact_queries"] == 0

    # A rerun keeps its original place in the run list and never publishes a complete report.
    monkeypatch.setenv("GITHUB_RUN_ATTEMPT", "2")
    rerun = tmp_path / "rerun"
    rerun.mkdir()
    code, records = run_reporter(site, rerun, "--scheduled")
    assert code == 1 and records == [{"status": "failure", "reason": "pending_deployment_report_rerun_refused"}]
    assert "reconciled" not in json.loads((rerun / "reporter.json").read_text())


def test_previous_reports_refuses_cut_off_history_after_landing(monkeypatch):
    """Defect class: reusing a stale rebind report snapshot when a trusted-trigger run
    list is cut off and every listed run was created after the landing, so an unlisted
    run may hold a newer report; includes an empty list whose total_count is above zero."""
    repo = acceptance_guard.PILOT_REPOSITORY
    landed_at = datetime(2026, 12, 7, 12, 0, tzinfo=UTC)
    trusted = "b" * 40

    def stamp(minutes):
        return (landed_at + timedelta(minutes=minutes)).isoformat().replace("+00:00", "Z")

    def listed(run_id, minutes):
        return {
            "id": run_id, "path": record_deployed_smoke.REPORT_WORKFLOW, "event": "schedule",
            "head_branch": "main", "head_repository": {"full_name": repo}, "head_sha": trusted,
            "status": "completed", "created_at": stamp(minutes), "updated_at": stamp(minutes),
        }

    empty = {"workflow_runs": [], "total_count": 0}
    pages = {"workflow_run": empty, "workflow_dispatch": empty}

    def github(*args):
        endpoint = args[1]
        for event, history in pages.items():
            if f"&event={event}&" in endpoint:
                start = (int(endpoint.rsplit("&page=", 1)[1]) - 1) * 100
                return {**history, "workflow_runs": history["workflow_runs"][start:start + 100]}
        assert endpoint.endswith("/artifacts?name=rebind-smoke-report"), endpoint
        return {"artifacts": [{"id": 7, "name": "rebind-smoke-report", "expired": False, "created_at": stamp(1)}]}

    def download(repository, artifact, archive):
        with ZipFile(archive, "w") as archive_zip:
            archive_zip.writestr("rebind-smoke-report.json", json.dumps({
                "schema": record_deployed_smoke.REPORT_SCHEMA, "reconciled": True, "records": [{"path": "reused"}],
            }))

    monkeypatch.setattr(record_deployed_smoke, "gh_json", github)
    monkeypatch.setattr(record_deployed_smoke, "download_artifact", download)
    monkeypatch.setattr(record_deployed_smoke, "main_first_parents", lambda root, revision: {trusted})

    def previous():
        return record_deployed_smoke.previous_reports(None, "HEAD", repo, 1, landed_at)

    # Every listed run was created after the landing; a complete list, read across
    # pages, reuses the newest report.
    pages["schedule"] = {"workflow_runs": [listed(1000 - i, 600 - i) for i in range(150)], "total_count": 150}
    assert previous() == [{"path": "reused"}]
    # Past the explicit page bound, one unlisted run, possibly rerun since, may hold a
    # newer report.
    limit = record_deployed_smoke.REPORT_HISTORY_PAGES * 100
    pages["schedule"] = {"workflow_runs": [listed(1000 - i, 600 - i) for i in range(limit + 1)], "total_count": limit + 1}
    with pytest.raises(record_deployed_smoke.REPORT_ERRORS, match="previous_report_history_incomplete"):
        previous()
    pages["schedule"] = {"workflow_runs": [], "total_count": 5}
    with pytest.raises(record_deployed_smoke.REPORT_ERRORS, match="previous_report_history_incomplete"):
        previous()
    # The list is ordered by creation: a cut-off list that reaches a run created before the
    # landing is complete for this purpose, even when that run was updated after the landing.
    earliest = {**listed(101, 100), "created_at": stamp(-60)}
    pages["schedule"] = {"workflow_runs": [listed(200 - i, 100 - i) for i in range(99)] + [earliest], "total_count": 300}
    assert previous() == [{"path": "reused"}]


def test_previous_reports_does_not_resume_older_run_after_rerun(monkeypatch):
    repo = acceptance_guard.PILOT_REPOSITORY
    head = "b" * 40
    landed = datetime(2026, 12, 7, 12, 0, tzinfo=UTC)
    older = "2026-12-07T12:10:00Z"
    newest = "2026-12-07T12:20:00Z"
    rerun = "2026-12-07T12:30:00Z"
    base = {"path": record_deployed_smoke.REPORT_WORKFLOW, "event": "schedule", "status": "completed",
            "head_branch": "main", "head_repository": {"full_name": repo}, "head_sha": head}
    runs = [
        {**base, "id": 102, "created_at": newest, "updated_at": newest},
        {**base, "id": 103, "created_at": newest, "updated_at": newest},
        {**base, "id": 101, "created_at": older, "updated_at": rerun},
    ]

    def github(_command, endpoint):
        if "/artifacts?" in endpoint:
            run_id = int(endpoint.split("/")[-2])
            return {"artifacts": [{"id": run_id, "name": record_deployed_smoke.REPORT_ARTIFACT,
                                   "expired": False, "created_at": newest if run_id > 101 else older}]}
        listed = runs if "&event=schedule&" in endpoint else []
        return {"workflow_runs": listed, "total_count": len(listed)}

    def download(_repository, artifact, archive):
        with ZipFile(archive, "w") as archive_zip:
            archive_zip.writestr("rebind-smoke-report.json", json.dumps({
                "schema": record_deployed_smoke.REPORT_SCHEMA, "reconciled": True,
                "records": [{"reporter_id": artifact["id"]}],
            }))

    monkeypatch.setattr(record_deployed_smoke, "gh_json", github)
    monkeypatch.setattr(record_deployed_smoke, "download_artifact", download)
    monkeypatch.setattr(record_deployed_smoke, "main_first_parents", lambda root, revision: {head})

    assert record_deployed_smoke.previous_reports(None, "HEAD", repo, 104, landed) == [{"reporter_id": 103}]


def test_adoption_refuses_modified_smoke_receipt(tmp_path, monkeypatch):
    """Changing recorded bytes after the row binds them invalidates the transition."""
    site, landed = landed_rollout(tmp_path, monkeypatch)
    code, records = run_reporter(site, tmp_path, "--deployment-run", str(ROLLOUT_RUN))
    assert code == 0 and len(records) == 1 and records[0]["status"] == "pass"
    output = stage_reported_receipt(site, records[0])
    modified = json.loads(output.read_bytes())
    modified["publication"]["http"]["deployment_id"] += 1
    output.write_bytes(acceptance_guard.canonical_json(modified) + b"\n")
    code, report = run_guard(site, tmp_path, *pair(landed, site.commit()))
    assert code == 1 and report["result"]["deployment_promotions"] == []
    assert report["result"]["deployment_errors"] == ["pending_deployment_adoption_row_mismatch"]


def test_adoption_after_effective_deadline_is_refused_despite_green_ci(tmp_path, monkeypatch):
    """The real landing time can invalidate an adoption approved by earlier PR CI."""
    site, landed = landed_rollout(tmp_path, monkeypatch)
    code, records = run_reporter(site, tmp_path)
    assert code == 0
    stage_reported_receipt(site, records[0])
    monkeypatch.setenv("GIT_COMMITTER_DATE", "2026-12-07T12:05:00Z")
    on_time = site.commit("on-time adoption")
    code, report = run_guard(site, tmp_path, *pair(landed, on_time))
    assert code == 0 and report["result"]["deployment_promotions"] == [ROLLOUT]
    assert build_coverage(site.root)["locales"]["en"]["acceptance_recorded"] == 1
    git(site.root, "reset", "--soft", landed)
    monkeypatch.setenv("GIT_COMMITTER_DATE", "2026-12-08T11:30:00Z")
    late = site.commit("same adoption landed at expiry")
    assert git(site.root, "rev-parse", f"{late}^{{tree}}") == git(site.root, "rev-parse", f"{on_time}^{{tree}}")
    coverage = build_coverage(site.root)
    assert coverage["locales"]["en"]["acceptance_recorded"] == 0
    assert "pending_deployment_expired_or_invalid_window" in coverage["pages"][0]["reasons"]
    report = record_deployed_smoke.report_pending(site.root, late, acceptance_guard.PILOT_REPOSITORY, None, 3013)
    assert report["records"][0]["status"] == "failure"
    assert report["records"][0]["reason"] == "pending_deployment_expired_or_invalid_window"


@pytest.mark.parametrize(("recorded", "expected"), [
    ("2026-12-08T11:29:59Z", "2026-12-08T11:29:59Z"),
    ("2026-12-08T11:30:01Z", "2026-12-08T11:30:00Z"),
])
def test_effective_deadline_is_earlier_of_recorded_and_landing_plus_24h(recorded, expected):
    """Moving either deadline later must leave the other as the hard cutoff."""
    merged = acceptance_guard.utc_timestamp("2026-12-07T11:30:00Z")
    assert acceptance_guard.effective_deadline({"deadline": recorded}, merged) == acceptance_guard.utc_timestamp(expected)


def test_reporter_reports_overdue_pending_record_without_an_executor(tmp_path, monkeypatch):
    """Scheduled reporting detects expiry even when the branch and deployment stay still."""
    site, landed = landed_rollout(tmp_path, monkeypatch)
    state, _ = mock_schedule(monkeypatch, landed)
    assert state["deployments"] == []
    timestamp = acceptance_guard.utc_timestamp("2026-12-08T11:30:00Z")
    monkeypatch.setattr(record_deployed_smoke, "utc_now", lambda: timestamp)
    monkeypatch.setattr(record_deployed_smoke, "active_deployment", lambda *a, **k: pytest.fail("overdue record reached Pages"))
    code, records = run_reporter(site, tmp_path, "--scheduled")
    assert code == 1 and len(records) == 1
    assert records[0]["landing_sha"] == landed
    assert {key: records[0][key] for key in ("effective_deadline", "lead", "path", "reason", "status")} == {
        "effective_deadline": timestamp.isoformat(),
        "lead": "stream driver for epic:13636",
        "path": ROLLOUT,
        "reason": "pending_deployment_overdue",
        "status": "overdue",
    }

    monkeypatch.setattr(record_deployed_smoke, "previous_reports", lambda *args: pytest.fail("unusable landing read report history"))

    def unavailable_landing(*args):
        raise OSError("GitHub landing unavailable")

    monkeypatch.setattr(record_deployed_smoke, "reviewed_landing", unavailable_landing)
    unknown = tmp_path / "unknown-landing"
    unknown.mkdir()
    code, records = run_reporter(site, unknown, "--scheduled")
    assert code == 1 and records[0]["reason"] == "OSError"
    assert not json.loads((unknown / "reporter.json").read_text())["reconciled"]

    row = site.rows[ROLLOUT]
    row["independent_statuses"]["deployed_smoke"] = "fail"
    row["evidence_refs"].append("reviewed expiry incident")
    site.write_ledger()
    site.commit("record a reviewed failure for recovery")
    recovery = tmp_path / "reviewed-recovery"
    recovery.mkdir()
    code, records = run_reporter(site, recovery, "--scheduled")
    assert code == 1 and records == [{
        "lead": "stream driver for epic:13636",
        "path": ROLLOUT,
        "reason": "pending_deployment_awaiting_reviewed_recovery",
        "status": "failure",
    }]
    assert json.loads((recovery / "reporter.json").read_text())["reconciled"]


def test_admission_stop_refuses_a_second_pending_record_while_reporting_continues(tmp_path, monkeypatch):
    """An existing overdue record still occupies the program's pending slot."""
    site, landed = landed_rollout(tmp_path, monkeypatch)
    other = "other/index.md"
    site.add(other)
    site.write_ledger()
    site.commit("another accepted page")
    before = acceptance_guard.fingerprint(site.root, acceptance_guard.ledger_rows(site.ledger)[other], other)
    presentation_edit(site.page_path(other))
    row = site.receipt(other)
    row["independent_statuses"]["deployed_smoke"] = "pending"
    site.write_ledger()
    record = {
        "schema": acceptance_guard.REBIND_SCHEMA, "path": other, "old": before,
        "new": acceptance_guard.fingerprint(site.root, acceptance_guard.ledger_rows(site.ledger)[other], other),
        "review": {"identity": "r", "family": "anthropic", "reference": "review:r",
                   "verdict": "APPROVE", "receipt_sha256": json_sha(row["source_acceptance"])},
        "pending_deployment": {"pull_request": 5001, "lead": "review lead", "expect": ["second"],
                               "links": [], "deadline": "2026-12-09T12:00:00Z"},
    }
    base = commit_rebind(site, record)
    candidate = site.commit("another pending page")
    after_expiry = acceptance_guard.utc_timestamp("2026-12-08T11:30:00Z")
    monkeypatch.setattr(record_deployed_smoke, "utc_now", lambda: after_expiry)
    monkeypatch.setattr(acceptance_guard, "utc_now", lambda: after_expiry)
    tree = git(site.root, "rev-parse", f"{candidate}^{{tree}}")
    merge = git(site.root, "commit-tree", tree, "-p", base, "-p", candidate, "-m", "GitHub merge candidate")
    git(site.root, "checkout", "--detach", merge)
    event = tmp_path / "second-admission.json"
    event.write_text(json.dumps({"pull_request": {"number": 5001, "head": {"sha": candidate}}}))
    code, guard = run_guard(site, tmp_path, "--event-name", "pull_request", "--event-path", str(event))
    assert code == 1 and guard["result"]["pending_deployment"] == []
    assert guard["result"]["deployment_errors"] == ["pending_deployment_admission_stop"]
    git(site.root, "checkout", "--detach", base)
    code, records = run_reporter(site, tmp_path)
    assert code == 1 and [(r["path"], r["status"]) for r in records] == [(ROLLOUT, "overdue")]
    assert git(site.root, "merge-base", landed, base) == landed


def test_new_base_acceptance_after_branch_point_is_protected(tmp_path):
    """Defect class: comparing against the branch point misses an acceptance landed on base later."""
    site = Site(tmp_path / "repo")
    site.add("old/index.md")
    site.page("late/index.md")
    site.seed("late/index.md")
    site.write_ledger()
    fork = site.commit("fork")
    git(site.root, "checkout", "-q", "-b", "topic")
    site.page("late/index.md", page_text("late/index.md", "Typo fix.\n"))
    topic = site.commit("topic edits late page")
    git(site.root, "checkout", "-q", "main")
    site.rows.pop("late/index.md", None)
    site.page("late/index.md")
    site.receipt("late/index.md")
    site.write_ledger()
    main_tip = site.commit("accept late page on main")
    git(site.root, "merge", "-q", "--no-ff", "--no-edit", topic)
    event = tmp_path / "event.json"
    event.write_text(json.dumps({"pull_request": {"head": {"sha": topic}}}))
    code, report = run_guard(
        site, tmp_path, "--event-name", "pull_request", "--event-path", str(event)
    )
    assert report["base"] == main_tip != fork
    assert code == 1
    assert [loss["path"] for loss in report["result"]["losses"]] == ["late/index.md"]


def test_merge_group_event_uses_the_group_base_and_candidate(tmp_path):
    """Defect class: a merge-group run compares the wrong pair or trusts a checkout that is not the candidate."""
    site = Site(tmp_path / "repo")
    site.add("hub/index.md")
    site.write_ledger()
    base = site.commit()
    site.rows.clear()
    site.write_ledger()
    head = site.commit()
    event = tmp_path / "event.json"
    event.write_text(json.dumps({"merge_group": {"base_sha": base, "head_sha": head}}))
    code, report = run_guard(
        site, tmp_path, "--event-name", "merge_group", "--event-path", str(event)
    )
    assert (code, report["event"], report["base"], report["head"]) == (
        1,
        "merge_group",
        base,
        head,
    )
    assert [loss["path"] for loss in report["result"]["losses"]] == ["hub/index.md"]
    git(site.root, "checkout", "-q", base)
    code, report = run_guard(
        site, tmp_path, "--event-name", "merge_group", "--event-path", str(event)
    )
    assert (code, report["refusal"]["code"]) == (2, "not_merge_candidate")


def test_builder_change_that_drops_base_acceptance_fails(tmp_path):
    """Defect class: a candidate builder edit reclassifies base acceptances and waives the comparison,
    on the base data or, when the data changed too, on the post-merge candidate data."""
    site = Site(tmp_path / "repo")
    site.add("hub/index.md")
    site.write_ledger()
    base = site.commit()
    builder = site.root / "scripts/quality/content_coverage.py"
    builder.write_text(
        builder.read_text().replace(
            "        accepted = (\n", "        accepted = False and (\n", 1
        )
    )
    code, report = run_guard(site, tmp_path, *pair(base, site.commit()))
    result = report["result"]
    assert report["builder_changed"] is True
    assert (
        result["losses"] == [] and result["head_accepted"] == 1
    )  # trusted base builder on candidate data
    assert code == 1 and result["builder_reclassified"] == ["hub/index.md"]
    # Builder and ledger change together; only the candidate builder on the
    # candidate data (the post-merge state) drops the acceptance.
    git(site.root, "checkout", "-q", base)
    builder.write_text(
        builder.read_text().replace(
            "        accepted = (\n",
            '        accepted = json.loads(evidence_path.read_text()).get("schema_version") != 2 and (\n',
            1,
        )
    )
    site.write_ledger(schema_version=2)
    code, report = run_guard(site, tmp_path, *pair(base, site.commit()))
    result = report["result"]
    assert result["losses"] == [] and result["head_accepted"] == 1
    assert code == 1 and result["builder_reclassified"] == ["hub/index.md"]
    assert {"base_data_head_builder", "head_data_head_builder"} <= set(
        report["timings"]
    )


@pytest.mark.parametrize(("problem", "reason"), [
    ("legacy-shape", "verifier_class_invalid"),
    ("bindings-missing", "guidance_bindings_invalid"),
    ("wrong-author-class", "guidance_bindings_invalid"),
    ("stale-policy", "guidance_bindings_invalid"),
    ("changed-editor", "guidance_bindings_invalid"),
    ("stale-premise-quote", "guidance_premise_evidence"),
    ("missing-lineage", "guidance_lineage_invalid"),
])
def test_source_acceptance_refuses_guidance_receipt_without_bindings(tmp_path, problem, reason):
    site = Site(tmp_path / "repo")
    rel = "hub/guide.md"
    site.add(rel)
    page, seed = site.page_path(rel), site.seed_path(rel)
    page.write_text("---\ntitle: Guide\n---\nAdvice: Start with Alpha because Alpha has one module.\n")
    policy = "author-guidance-v1"
    author = {"identity": "fixture-author", "family": "openai", "evidence_ref": "fixture/work"}
    uri = "https://example.test/alpha"
    seed.write_text(json.dumps({
        "guidance_policy": policy, "author": author,
        "claims": [{"claim_id": "C01", "claim_class": "author_guidance", "candidate_source_refs": [uri],
                    "premises": {"P1": "Alpha has one module."}}],
        "sources": {uri: {"retrieval_uri": uri, "snapshot_digest": SNAP, "text": "Alpha has one module."}},
        "parent": {"seed_digest": "sha256:" + "1" * 64, "page_digest": "sha256:" + "2" * 64},
    }))
    receipt = site.receipt(rel)["source_acceptance"]
    editorial = {
        "schema": "kubedojo.source_editorial.v1", "page_digest": digest(page.read_bytes()), "approved_claim_ids": ["C01"],
        "reviewer": {"identity": "fixture-editor", "family": "anthropic", "evidence_ref": "fixture/approval"},
    }
    row = {
        "claim_id": "C01", "verdict": "SUPPORTED", "verifier_class": "author_guidance",
        "advice_label": {"text": "Advice:", "line": 4}, "rationale": "Advice is explicitly labelled.",
        "premises": [{"premise_id": "P1", "premise_text": "Alpha has one module.", "verdict": "SUPPORTED",
                      "source": {"retrieval_uri": uri, "snapshot_digest": SNAP, "quote": "Alpha has one module.",
                                 "locator": "line 1"}, "rationale": "The source states the count."}],
    }
    binding = {"author_class": "author_guidance", "verifier_class": "author_guidance", "policy_version": policy,
               "judgment_digest": source_acceptance.canonical_digest(row),
               "editorial_digest": source_acceptance.canonical_digest(editorial)}
    legacy = receipt["claims"]
    receipt.update(author=author, guidance_policy=policy, claims=[row], editorial=editorial, guidance={"C01": binding})
    receipt["lineage"] = {
        "guidance_policy_transition": {"previous": None, "current": policy}, "guidance": {"C01": dict(binding)},
        "carried": [], "reverified": [{"claim_id": "C01", "reason": "claim_class_changed"}], "adjudications": [],
        "parent_seed_digest": "sha256:" + "1" * 64, "parent_page_digest": "sha256:" + "2" * 64,
    }
    site.write_ledger()
    assert source_acceptance.bind_page(site.root, rel, page.read_bytes())["accepted"] is True
    if problem == "legacy-shape":
        receipt["claims"] = legacy
        del receipt["guidance_policy"], receipt["guidance"], receipt["editorial"], receipt["lineage"]
    elif problem == "bindings-missing":
        del receipt["guidance"]
    elif problem == "wrong-author-class":
        binding["author_class"] = "factual"
    elif problem == "stale-policy":
        receipt["guidance_policy"] = "author-guidance-older"
    elif problem == "changed-editor":
        editorial["reviewer"]["identity"] = "other-editor"
    elif problem == "stale-premise-quote":
        row["premises"][0]["source"]["quote"] = "Alpha has two modules."
    else:
        del receipt["lineage"]
    site.write_ledger()
    assert source_acceptance.bind_page(site.root, rel, page.read_bytes()) == {
        "schema": "kubedojo.source_acceptance.v1", "accepted": False, "reasons": [reason],
    }


@pytest.mark.parametrize(("problem", "reason"), [
    ("legacy receipt", "lab_run_bindings_missing"),
    ("forged seal", "lab_run_bindings_invalid"),
    ("stale checkout", "lab_run_checkout_mismatch"),
])
def test_source_acceptance_refuses_lab_run_receipt_without_bindings(tmp_path, problem, reason):
    """The archived builder cannot accept a legacy or restamped lab verdict."""
    site = Site(tmp_path / "repo")
    rel = "hub/lab.md"
    site.add(rel)
    site.write_ledger()
    base = site.commit()
    page, seed = site.page_path(rel), site.seed_path(rel)
    proof = "scripts/labs/proofs/pilot.json"
    uri = f"lab-run://789/{proof}/b1s1/stdout"
    checkout = "1" * 40
    observation = {"command": "printf one", "exit_status": 0}
    for name, body in (("stdout", "one"), ("stderr", "")):
        observation[name] = {"text": body, "sha256": digest(body.encode())[7:]}
    row_digest = source_acceptance.canonical_digest(observation)
    index = {
        "schema": "kubedojo.lab_run.v1", "repository": source_acceptance.LAB_REPOSITORY,
        "workflow_path": source_acceptance.LAB_WORKFLOW, "workflow_revision": checkout,
        "ref": "refs/heads/main", "event": "push", "run_id": 123, "run_attempt": 1, "job_id": 456,
        "tools": {name: "fixture 1.0" for name in ("bash", "kind", "kubectl", "docker", "buildx", "compose", "git", "curl", "image")},
        "page": f"src/content/docs/{rel}", "page_sha256": digest(page.read_bytes())[7:],
        "checkout": "2" * 40 if problem == "stale checkout" else checkout,
        "proof": proof, "proof_sha256": "3" * 64, "blocks": {"1": "PASS"},
        "statements": {"b1s1": row_digest[7:]},
    }
    seed.write_text(json.dumps({
        "module_path": index["page"], "page_commit": checkout,
        "claims": [{"claim_id": "C01", "kind": "lab_run", "lab_observation": "stdout", "candidate_source_refs": [uri]}],
        "sources": {uri: {
            "retrieval_uri": uri, "snapshot_digest": row_digest, "observation": observation,
            "lab_run": {"artifact_id": 789, "proof": proof, "statement": "b1s1", "scope": "stdout"},
        }},
        "lab_runs": {"789": {"manifest": f"{source_acceptance.canonical_digest(index)[7:]}  pilot/index.json\n",
                             "archive_digest": SNAP,
                             "proofs": {proof: index}}},
    }))
    receipt = site.receipt(rel)["source_acceptance"]
    if problem != "legacy receipt":
        receipt["lab_run"] = {"C01": [SNAP]}
        receipt["claims"][0].update(lab_observation="stdout", rationale="The fixture printed one.",
                                    source={"retrieval_uri": uri, "snapshot_digest": row_digest,
                                            "locator": "block 1 statement 1 stdout", "quote": "one"})
    site.write_ledger()
    local = source_acceptance.bind_page(site.root, rel, page.read_bytes())
    assert local == {"schema": "kubedojo.source_acceptance.v1", "accepted": False, "reasons": [reason]}
    code, report = run_guard(site, tmp_path, *pair(base, site.commit()))
    assert code == 1
    assert report["result"]["head_accepted"] == 0
    assert [row["path"] for row in report["result"]["losses"]] == [rel]


REOPEN_ORDER = "https://github.com/kube-dojo/kube-dojo.github.io/issues/4964#issuecomment-8303640747"


def reopened_entry(
    site: Site, rel: str, *, page_sha256: str | None = None, order: str = REOPEN_ORDER
) -> dict[str, str]:
    return {
        "path": rel,
        "page_sha256": (
            page_sha256
            if page_sha256 is not None
            else hashlib.sha256(site.page_path(rel).read_bytes()).hexdigest()
        ),
        "order": order,
    }


def write_reopened(site: Site, payload: dict | str) -> Path:
    target = site.root / acceptance_guard.REOPENED
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(
        payload if isinstance(payload, str) else json.dumps(payload, indent=2) + "\n",
        encoding="utf-8",
    )
    return target


def test_reopened_list_at_base_allows_matching_page_loss_and_reports_order(tmp_path, capsys):
    """Defect class: a listed page with matching base text hash is still blocked from reopening."""
    site = Site(tmp_path / "repo")
    for rel in ("a/index.md", "b/index.md"):
        site.add(rel)
    site.write_ledger()
    write_reopened(
        site,
        {
            "schema": acceptance_guard.REOPENED_SCHEMA,
            "pages": [reopened_entry(site, "a/index.md")],
        },
    )
    base = site.commit("base with reopened list")

    site.page("a/index.md", page_text("a/index.md", "Improved lesson text.\n"))
    code, report = run_guard(site, tmp_path, *pair(base, site.commit("edit reopened page")))
    out = capsys.readouterr().out
    result = report["result"]
    assert code == 0 and report["outcome"] == "pass"
    assert result["losses"] == [] and result["restamps"] == []
    assert result["base_accepted"] == 2 and result["head_accepted"] == 1
    assert result["preserved"] == ["b/index.md"]
    assert result["reopened"] == [
        {"path": "a/index.md", "changed": ["page"], "order": REOPEN_ORDER}
    ]
    assert "**REOPENED (1)**" in out
    assert "`a/index.md`" in out and REOPEN_ORDER in out

    # Deleting a listed page is still a loss, not a reopen.
    git(site.root, "checkout", "-q", base)
    site.page_path("a/index.md").unlink()
    code, report = run_guard(site, tmp_path, *pair(base, site.commit("delete listed page")))
    assert code == 1 and report["result"]["reopened"] == []
    assert [loss["path"] for loss in report["result"]["losses"]] == ["a/index.md"]


@pytest.mark.parametrize("base_has_other", [False, True])
def test_reopened_list_only_in_candidate_opens_nothing(tmp_path, base_has_other):
    """Defect class: a pull request opens an accepted page for itself via candidate reopened.json."""
    site = Site(tmp_path / "repo")
    for rel in ("a/index.md", "b/index.md"):
        site.add(rel)
    site.write_ledger()
    if base_has_other:
        write_reopened(
            site,
            {
                "schema": acceptance_guard.REOPENED_SCHEMA,
                "pages": [reopened_entry(site, "b/index.md")],
            },
        )
    base = site.commit("base")

    pages = [reopened_entry(site, "a/index.md")]
    if base_has_other:
        pages.append(reopened_entry(site, "b/index.md"))
    write_reopened(site, {"schema": acceptance_guard.REOPENED_SCHEMA, "pages": pages})
    site.page("a/index.md", page_text("a/index.md", "Self-opened edit.\n"))
    code, report = run_guard(site, tmp_path, *pair(base, site.commit("candidate adds reopened")))
    assert code == 1 and report["outcome"] == "fail"
    assert report["result"]["reopened"] == []
    assert [loss["path"] for loss in report["result"]["losses"]] == ["a/index.md"]


def test_unlisted_page_loss_still_fails_when_reopened_list_exists(tmp_path):
    """Defect class: an unlisted page loses acceptance alongside a listed page without failing."""
    site = Site(tmp_path / "repo")
    for rel in ("listed/index.md", "unlisted/index.md"):
        site.add(rel)
    site.write_ledger()
    write_reopened(
        site,
        {
            "schema": acceptance_guard.REOPENED_SCHEMA,
            "pages": [reopened_entry(site, "listed/index.md")],
        },
    )
    base = site.commit("base")

    site.page("listed/index.md", page_text("listed/index.md", "Edited listed.\n"))
    site.page("unlisted/index.md", page_text("unlisted/index.md", "Edited unlisted.\n"))
    code, report = run_guard(site, tmp_path, *pair(base, site.commit("edit both")))
    assert code == 1 and report["outcome"] == "fail"
    assert [row["path"] for row in report["result"]["reopened"]] == ["listed/index.md"]
    assert [loss["path"] for loss in report["result"]["losses"]] == ["unlisted/index.md"]


def test_reopened_entry_with_wrong_base_hash_fails(tmp_path):
    """Defect class: a listed page with a stale or mismatched base text hash is reopened."""
    site = Site(tmp_path / "repo")
    site.add("a/index.md")
    site.write_ledger()
    write_reopened(
        site,
        {
            "schema": acceptance_guard.REOPENED_SCHEMA,
            "pages": [reopened_entry(site, "a/index.md", page_sha256="0" * 64)],
        },
    )
    base = site.commit("base with wrong hash")

    site.page("a/index.md", page_text("a/index.md", "Changed text.\n"))
    code, report = run_guard(site, tmp_path, *pair(base, site.commit("edit page")))
    assert code == 1 and report["outcome"] == "fail"
    assert report["result"]["reopened"] == []
    assert [loss["path"] for loss in report["result"]["losses"]] == ["a/index.md"]
    assert "reopened_page_digest_mismatch" in report["result"]["losses"][0]["reasons"]


def test_reopened_page_restamp_still_fails_without_rebind_record(tmp_path):
    """Defect class: reopening waives the re-stamp check when a listed page stays accepted."""
    site = Site(tmp_path / "repo")
    site.add("a/index.md")
    site.write_ledger()
    write_reopened(
        site,
        {
            "schema": acceptance_guard.REOPENED_SCHEMA,
            "pages": [reopened_entry(site, "a/index.md")],
        },
    )
    base = site.commit("base")

    site.page("a/index.md", page_text("a/index.md", "Unreviewed restamp.\n"))
    site.receipt("a/index.md")
    site.write_ledger()
    code, report = run_guard(site, tmp_path, *pair(base, site.commit("restamp listed page")))
    assert code == 1 and report["outcome"] == "fail"
    assert report["result"]["reopened"] == []
    assert [r["path"] for r in report["result"]["restamps"]] == ["a/index.md"]
    assert report["result"]["restamps"][0]["detail"].startswith("rebind_record_missing:")


@pytest.mark.parametrize(
    "defect",
    [
        "invalid_json",
        "noop_commit_invalid_json",
        "wrong_schema",
        "missing_pages",
        "missing_path",
        "missing_hash",
        "missing_order",
        "bad_hash",
        "bad_order",
        "duplicate_path",
        "extra_field",
        "uk_path",
        "symlink",
    ],
)
def test_broken_or_missing_field_in_base_reopened_list_refuses(tmp_path, defect):
    """Defect class: a broken or incomplete base reopened.json passes or silently falls back."""
    site = Site(tmp_path / "repo")
    site.add("a/index.md")
    site.write_ledger()
    entry = reopened_entry(site, "a/index.md")
    if defect in ("invalid_json", "noop_commit_invalid_json"):
        write_reopened(site, "{broken json")
    elif defect == "symlink":
        target = site.root / acceptance_guard.REOPENED
        target.parent.mkdir(parents=True, exist_ok=True)
        target.symlink_to("other.json")
    else:
        payload: dict = {"schema": acceptance_guard.REOPENED_SCHEMA, "pages": [entry]}
        if defect == "wrong_schema":
            payload["schema"] = "kubedojo.acceptance_reopened.v0"
        elif defect == "missing_pages":
            del payload["pages"]
        elif defect == "missing_path":
            del entry["path"]
        elif defect == "missing_hash":
            del entry["page_sha256"]
        elif defect == "missing_order":
            del entry["order"]
        elif defect == "bad_hash":
            entry["page_sha256"] = "not-a-sha256"
        elif defect == "bad_order":
            entry["order"] = "https://example.invalid/4964"
        elif defect == "duplicate_path":
            payload["pages"].append(dict(entry))
        elif defect == "extra_field":
            entry["extra"] = "unexpected"
        elif defect == "uk_path":
            entry["path"] = "uk/a/index.md"
        write_reopened(site, payload)
    base = site.commit("base with broken reopened list")

    if defect != "noop_commit_invalid_json":
        site.page("a/index.md", page_text("a/index.md", "Edited.\n"))
    code, report = run_guard(site, tmp_path, *pair(base, site.commit("candidate")))
    assert code == 2 and report["outcome"] == "refused"
    assert report["refusal"]["code"] == "reopened_invalid"


def test_builder_change_gets_no_help_from_reopened_list(tmp_path):
    """Defect class: a changed builder drops an acceptance and gets waived by reopened.json."""
    site = Site(tmp_path / "repo")
    site.add("a/index.md")
    site.write_ledger()
    write_reopened(
        site,
        {
            "schema": acceptance_guard.REOPENED_SCHEMA,
            "pages": [reopened_entry(site, "a/index.md")],
        },
    )
    base = site.commit("base with reopened list")

    builder = site.root / "scripts/quality/content_coverage.py"
    builder.write_text(
        builder.read_text().replace(
            "        accepted = (\n", "        accepted = False and (\n", 1
        )
    )
    code, report = run_guard(site, tmp_path, *pair(base, site.commit("builder drops listed")))
    assert code == 1 and report["builder_changed"] is True
    assert report["result"]["reopened"] == []
    assert report["result"]["builder_reclassified"] == ["a/index.md"]

    # Builder and listed page changed together: candidate builder still gets no waiver.
    git(site.root, "checkout", "-q", base)
    builder.write_text(builder.read_text() + "\n# touch builder\n")
    site.page("a/index.md", page_text("a/index.md", "Edited alongside builder.\n"))
    code, report = run_guard(site, tmp_path, *pair(base, site.commit("builder + page")))
    assert code == 1 and report["builder_changed"] is True
    assert report["result"]["builder_reclassified"] == ["a/index.md"]


def test_candidate_that_breaks_valid_base_reopened_list_is_refused(tmp_path):
    """Defect class: a PR breaks docs/content-upgrade/reopened.json and passes via fast path."""
    site = Site(tmp_path / "repo")
    site.add("a/index.md")
    site.write_ledger()
    entry = reopened_entry(site, "a/index.md")
    write_reopened(
        site,
        {"schema": acceptance_guard.REOPENED_SCHEMA, "pages": [entry]},
    )
    base = site.commit("base with valid reopened list")

    write_reopened(
        site,
        {"schema": acceptance_guard.REOPENED_SCHEMA, "pages": [entry, dict(entry)]},
    )
    code, report = run_guard(site, tmp_path, *pair(base, site.commit("duplicate entry in candidate")))
    assert code == 2 and report["outcome"] == "refused"
    assert report["refusal"]["code"] == "reopened_invalid"


def test_listed_page_set_to_pending_without_base_record_stays_a_loss(tmp_path):
    """Defect class: a reopened entry waives a broken pending-deployment transition."""
    site = Site(tmp_path / "repo")
    site.add("a/index.md")
    site.write_ledger()
    write_reopened(
        site,
        {
            "schema": acceptance_guard.REOPENED_SCHEMA,
            "pages": [reopened_entry(site, "a/index.md")],
        },
    )
    base = site.commit("base with reopened list")

    site.page("a/index.md", page_text("a/index.md", "Edited with pending smoke.\n"))
    row = site.receipt("a/index.md")
    row["independent_statuses"]["deployed_smoke"] = "pending"
    site.write_ledger()
    code, report = run_guard(site, tmp_path, *pair(base, site.commit("pending without base record")))
    assert code == 1 and report["outcome"] == "fail"
    assert report["result"]["reopened"] == []
    assert report["result"]["pending_deployment"] == []
    assert [loss["path"] for loss in report["result"]["losses"]] == ["a/index.md"]
    assert "pending_deployment_record_changed_in_candidate" in report["result"]["losses"][0]["reasons"]


def _add_compact_lesson(
    site: Site,
    rel: str = "k8s/ckad/part0-environment/module-0.1-ckad-overview.md",
    *,
    text: str | None = None,
) -> Path:
    proof_rel = "scripts/labs/proofs/ckad-0.1-ckad-overview.json"
    if text is not None or not site.page_path(rel).exists():
        site.page(rel, text if text is not None else page_text(rel))
    page_bytes = site.page_path(rel).read_bytes()
    proof_bytes = json.dumps({
        "schema": "kubedojo-lab-proof/1",
        "page": f"src/content/docs/{rel}",
        "page_sha256": digest(page_bytes).removeprefix("sha256:"),
        "section": "## Hands-On Exercise",
        "blocks": [{"n": 1, "run": "required", "statements": 2}],
    }).encode("utf-8")
    proof_path = site.root / proof_rel
    proof_path.parent.mkdir(parents=True, exist_ok=True)
    proof_path.write_bytes(proof_bytes)
    site.rows[rel] = {
        "path": rel,
        "page_digest": digest(page_bytes),
        "disposition": "retain",
        "reviewer_refs": ["https://github.com/kube-dojo/kube-dojo.github.io/pull/5401#issuecomment-1"],
        "evidence_refs": ["https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/53286048107"],
        "acceptance_refs": ["lead:ACCEPT compact v2"],
        "independent_statuses": {**dict.fromkeys(PASS_LAYERS, "pass"), "lab_execution": "pass"},
        "source_acceptance": {
            "schema": "kubedojo.source_acceptance.v2",
            "schema_version": 2,
            "page_digest": digest(page_bytes),
            "version_taught": "Kubernetes 1.35 (CKAD exam pin)",
            "sources": ["https://v1-35.docs.kubernetes.io/docs/concepts/workloads/pods/"],
            "author": {"model": "gpt-6.3-astra", "family": "openai"},
            "checks": [
                {"model": "gpt-6.3-astra", "checked": "Drafted CKAD 0.1."},
                {"model": "gemini-4-neon-high", "checked": "Fresh reader checked every fact against official docs."},
            ],
            "faults": "none",
            "repairs": "none",
            "verification": {
                "outcome": "all_facts_verified",
                "fresh_reader": True,
                "reader": {"model": "gemini-4-neon-high", "family": "google"},
                "evidence_ref": "https://github.com/kube-dojo/kube-dojo.github.io/pull/5401#issuecomment-1",
            },
            "exercise": {
                "status": "pass",
                "run_url": "https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/53286048107/job/165019768370",
                "proof_path": proof_rel,
                "proof_sha256": digest(proof_bytes),
                "result": "All required blocks passed on isolated kind cluster.",
            },
        },
    }
    return proof_path


def test_compact_seedless_lesson_gain_loss_proof_drift_restamp_and_reopen(tmp_path):
    """Defect class: guard fails a seedless compact v2 gain, or misses loss, proof drift, or silent re-stamp on an accepted compact lesson."""
    rel = "k8s/ckad/part0-environment/module-0.1-ckad-overview.md"
    site = Site(tmp_path / "repo")
    site.add("hub/index.md")
    site.page(rel, page_text(rel))
    site.write_ledger()
    base0 = site.commit("base with legacy hub and unaccepted lesson")

    # 1. Gain of a seedless compact v2 English lesson passes.
    proof_path = _add_compact_lesson(site, rel)
    site.write_ledger()
    base = site.commit("gain compact v2 lesson")
    code, report = run_guard(site, tmp_path, *pair(base0, base))
    assert code == 0 and report["outcome"] == "pass"
    assert report["result"]["gains"] == [rel]
    assert report["result"]["head_accepted"] == 2

    # 2. Editing the bound proof file alone (without touching docs or ledger) must fail as a loss, never fast-path.
    proof_path.write_text(proof_path.read_text() + "\n")
    code, report = run_guard(site, tmp_path, *pair(base, site.commit("proof file modified")))
    assert code == 1 and report["fast_path"] is False
    assert [loss["path"] for loss in report["result"]["losses"]] == [rel]

    # 3. Silent re-stamp (edited page + refreshed proof + refreshed compact row without reopen) fails as restamp.
    git(site.root, "checkout", "-q", base)
    site.page(rel, page_text(rel, "Unreviewed extra line.\n"))
    _add_compact_lesson(site, rel)
    site.write_ledger()
    code, report = run_guard(site, tmp_path, *pair(base, site.commit("silent restamp compact")))
    assert code == 1 and [r["path"] for r in report["result"]["restamps"]] == [rel]

    # 4. Authorized reopen via base reopened.json allows revising an accepted seedless compact lesson.
    git(site.root, "checkout", "-q", base)
    write_reopened(
        site,
        {"schema": acceptance_guard.REOPENED_SCHEMA, "pages": [reopened_entry(site, rel)]},
    )
    reopen_base = site.commit("authorize reopen of compact lesson")
    site.page(rel, page_text(rel, "Authorized revision.\n"))
    code, report = run_guard(site, tmp_path, *pair(reopen_base, site.commit("reopened revision")))
    assert code == 0 and report["outcome"] == "pass"
    assert [item["path"] for item in report["result"]["reopened"]] == [rel]
