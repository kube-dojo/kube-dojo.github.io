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
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "scripts"))
from quality import acceptance_guard

BUILDER = (
    "__init__.py",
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
            "reviewer_refs": refs or ["review:independent"],
            "evidence_refs": refs or ["evidence:run"],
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
