"""Consistency checks for the Kubernetes 1.38 lesson impact map (#4776).

The map in ``docs/content-upgrade/k8s-1.38-impact-map.md`` drives the 1.38 page-upgrade cards.
Each check below targets one defect class:

* stale page reference: a row names a lesson page that does not exist (for example after a split
  or rename), so its card points at nothing;
* unsourced row: an affected-page row has no anchor into the 1.38 changelog section or the 1.38
  release blog, so the impact claim cannot be traced upstream;
* missed page: an English lesson still names a surface that 1.38 removed (feature gate, kubectl
  environment variable, API version or `kubectl explain` output), yet no row maps it, so no card
  upgrades it;
* wrong translation flag: the row's ``uk`` column disagrees with whether the Ukrainian counterpart
  exists, so the card under- or over-scopes the translation work.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
MAP_PATH = ROOT / "docs" / "content-upgrade" / "k8s-1.38-impact-map.md"
DOCS = ROOT / "src" / "content" / "docs"

CHANGELOG_PIN = (
    "https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/"
    "CHANGELOG/CHANGELOG-1.38.md#L"
)
# "Changelog since v1.37.0" part of the v1.38.0 section in the pinned file.
CHANGELOG_SECTION = range(200, 918)
BLOG_ANCHOR = 'blog "'

# Surfaces that Kubernetes 1.38 removed (pinned changelog, "Changelog since v1.37.0").
REMOVED_SURFACES = re.compile(
    r"\b(?:"
    r"AllowOverwriteTerminationGracePeriodSeconds|AggregatedDiscoveryRemoveBetaType|"
    r"CRDValidationRatcheting|CustomResourceFieldSelectors|DynamicResourceAllocation|"
    r"ExecProbeTimeout|KubeletTracing|MatchLabelKeysInPodAffinity|NodeSwap|"
    r"PodGroupPreemptionPolicy|PodSchedulingReadiness|RecoverVolumeExpansionFailure|"
    r"RelaxedEnvironmentVariableValidation|SeparateTaintEvictionController|"
    r"ServiceAccountTokenPodNodeInfo|SupplementalGroupsPolicy|SystemdWatchdog|"
    r"WinDSR|WinOverlay|WindowsHostNetwork|"
    r"KUBECTL_REMOTE_COMMAND_WEBSOCKETS|KUBECTL_PORT_FORWARD_WEBSOCKETS|"
    r"plaintext-openapiv2"
    r")\b"
    r"|metrics\.k8s\.io/v1alpha1|apidiscovery\.k8s\.io/v2beta1"
)

ROW = re.compile(r"^\| (?P<id>M\d{2}) \| `(?P<page>[^`]+)` \| (?P<rest>.*)\|\s*$")


def affected_rows(text: str) -> list[dict[str, str]]:
    rows = []
    for line in text.splitlines():
        match = ROW.match(line)
        if match:
            cells = [cell.strip() for cell in match.group("rest").split(" | ")]
            rows.append(
                {
                    "id": match.group("id"),
                    "page": match.group("page"),
                    "source": cells[2],
                    "uk": cells[5],
                    "line": line,
                }
            )
    return rows


def missing_pages(text: str, docs: Path) -> list[str]:
    return [
        f"{row['id']} {row['page']}"
        for row in affected_rows(text)
        if not (docs / row["page"]).is_file()
    ]


def unsourced_rows(text: str) -> list[str]:
    bad = []
    for row in affected_rows(text):
        lines = [
            int(n)
            for n in re.findall(re.escape(CHANGELOG_PIN) + r"(\d+)\)", row["source"])
        ]
        in_section = [n for n in lines if n in CHANGELOG_SECTION]
        if lines != in_section or not (in_section or BLOG_ANCHOR in row["source"]):
            bad.append(f"{row['id']} {row['source'][:80]}")
    return bad


def unmapped_removed_surface_pages(text: str, docs: Path) -> list[str]:
    mapped = {row["page"] for row in affected_rows(text)}
    hits = []
    for path in sorted(docs.rglob("*.md*")):
        rel = path.relative_to(docs).as_posix()
        if rel.startswith(("uk/", "k8s/releases/")) or rel in mapped:
            continue
        if REMOVED_SURFACES.search(path.read_text(encoding="utf-8")):
            hits.append(rel)
    return hits


def wrong_translation_flags(text: str, docs: Path) -> list[str]:
    bad = []
    for row in affected_rows(text):
        exists = (docs / "uk" / row["page"]).is_file()
        if row["uk"] != ("yes" if exists else "no"):
            bad.append(f"{row['id']} uk={row['uk']} exists={exists}")
    return bad


@pytest.fixture(scope="module")
def impact_map() -> str:
    return MAP_PATH.read_text(encoding="utf-8")


def test_map_has_affected_rows(impact_map):
    assert len(affected_rows(impact_map)) >= 1


def test_stale_page_reference_every_mapped_page_exists(impact_map):
    assert missing_pages(impact_map, DOCS) == []


def test_unsourced_row_every_row_cites_the_138_changelog_or_blog(impact_map):
    assert unsourced_rows(impact_map) == []


def test_missed_page_every_lesson_naming_a_removed_138_surface_is_mapped(impact_map):
    assert unmapped_removed_surface_pages(impact_map, DOCS) == []


def test_wrong_translation_flag_uk_column_matches_counterpart(impact_map):
    assert wrong_translation_flags(impact_map, DOCS) == []


def _fixture_docs(tmp_path: Path) -> Path:
    docs = tmp_path / "docs"
    (docs / "k8s").mkdir(parents=True)
    (docs / "k8s" / "mapped.md").write_text("The NodeSwap gate.\n", encoding="utf-8")
    (docs / "k8s" / "unmapped.md").write_text(
        "Set KUBECTL_PORT_FORWARD_WEBSOCKETS=false.\n", encoding="utf-8"
    )
    (docs / "k8s" / "clean.md").write_text(
        "No removed surface here.\n", encoding="utf-8"
    )
    return docs


def _fixture_row(page: str, source: str, uk: str = "no") -> str:
    return f"| M01 | `{page}` | 1 | change | {source} | action | C1 | {uk} | no |"


def test_checks_detect_each_defect_class(tmp_path):
    docs = _fixture_docs(tmp_path)
    good = f"[CL L476]({CHANGELOG_PIN}476) PR 140536"
    assert missing_pages(_fixture_row("k8s/gone.md", good), docs) == ["M01 k8s/gone.md"]
    assert unsourced_rows(_fixture_row("k8s/mapped.md", "PR 140536")) != []
    assert (
        unsourced_rows(
            _fixture_row("k8s/mapped.md", f"[CL L1500]({CHANGELOG_PIN}1500)")
        )
        != []
    )
    assert unsourced_rows(_fixture_row("k8s/mapped.md", good)) == []
    assert unmapped_removed_surface_pages(
        _fixture_row("k8s/mapped.md", good), docs
    ) == ["k8s/unmapped.md"]
    assert (
        wrong_translation_flags(_fixture_row("k8s/mapped.md", good, uk="yes"), docs)
        != []
    )
