"""Read-only projection of existing curriculum evidence for the monitor."""

import json
import re
from collections import Counter
from datetime import datetime
from pathlib import Path
from typing import Any

from .content_inventory import _digest, _frontmatter
from .source_acceptance import canonical_digest, load_seed_bytes, validate_lab_index

DOCS = Path("src/content/docs")
UPGRADE_START = "2026-10-25T00:00:00Z"
TRACKS = {
    "prerequisites": "Fundamentals", "linux": "Linux", "k8s": "Kubernetes",
    "cloud": "Cloud", "platform": "Platform Engineering", "on-premises": "On-Premises",
    "ai": "AI", "ai-ml-engineering": "AI/ML Engineering", "ai-history": "History of AI",
}
FUNDAMENTALS = ("zero-to-terminal", "cloud-native-101", "kubernetes-basics",
                "philosophy-design", "git-deep-dive", "modern-devops")
LINUX = ("everyday-use", "system-essentials", "container-primitives", "networking",
         "administration", "performance", "troubleshooting", "shell-scripting", "hardening")
PACK_EXPORT = re.compile(r"export \{ (\w+) \} from ['\"]\./([0-9a-z.-]+)['\"];?")
PACK_ROUTE = re.compile(r"^const MODULE_PATH = ['\"](/[^'\"\n]+)['\"];?$", re.MULTILINE)


def _practice_routes(repo: Path) -> set[str] | None:
    directory = repo / "src/data/daily"
    try:
        routes = set()
        registry = (directory / "registry.ts").read_text(encoding="utf-8")
        for line in registry.splitlines():
            if not re.match(r"\s*export\b", line):
                continue
            export = PACK_EXPORT.fullmatch(line.strip())
            if not export:
                return None
            name, module = export.groups()
            source = (directory / f"{module}.ts").read_text(encoding="utf-8")
            pack = re.search(rf"^export const {name}: DailyPack = \{{\n(.*?)^\}}", source, re.MULTILINE | re.DOTALL)
            route = PACK_ROUTE.search(source)
            if not pack or not route or not re.search(r"^\s*parentModulePath: MODULE_PATH,", pack[1], re.MULTILINE):
                return None
            routes.add(route[1].strip("/"))
        # A comment-only registry is the valid representation of zero active packs.
        return routes
    except (OSError, UnicodeError):
        return None


def _natural(value: str) -> tuple:
    return tuple(int(part) if i % 2 else part for i, part in enumerate(re.split(r"([0-9]+)", value)))


def _course_order(path: Path, order: Any) -> tuple:
    track, *sections = path.parts[:-1]
    published = {"prerequisites": FUNDAMENTALS, "linux": LINUX}.get(track, ())
    section = sections[-1] if sections else ""
    course = published.index(section) if section in published else len(published)
    return course, tuple(map(_natural, sections)), order if type(order) is int else float("inf"), _natural(path.stem)


def _lab_runs(repo: Path) -> tuple[set[str], set[str]]:
    """Use retained hosted results only when the page and proof still match the run."""
    pages, passed = set(), set()
    for path in (repo / "scripts/labs/proofs").glob("*.json"):
        try:
            proof = path.read_bytes()
            spec = json.loads(proof)
            page = spec["page"]
            rel = Path(page).relative_to(DOCS)
            if ".." in rel.parts:
                continue
            pages.add(page)
            seed = load_seed_bytes(repo / "docs/citation-seeds", rel.as_posix())
            if not seed:
                continue
            runs = json.loads(seed).get("lab_runs", {})
            page_sha = _digest((repo / page).read_bytes()).removeprefix("sha256:")
            proof_sha = _digest(proof).removeprefix("sha256:")
            required = {str(i) for i, block in enumerate(spec["blocks"], 1) if block["run"] == "required"}
            for artifact, run in runs.items():
                key = path.relative_to(repo).as_posix()
                index = run["proofs"].get(key)
                if not index or index.get("page") != page or index.get("page_sha256") != page_sha:
                    continue
                if index.get("proof") != key or index.get("proof_sha256") != proof_sha:
                    continue
                manifest = f"{canonical_digest(index).removeprefix('sha256:')}  {path.stem}/index.json"
                if manifest not in run["manifest"].splitlines():
                    continue
                validate_lab_index(index, int(artifact))
                if required and all(index["blocks"].get(block) == "PASS" for block in required):
                    passed.add(page)
                    break
        except (OSError, ValueError, TypeError, KeyError, AttributeError):
            continue
    return pages, passed


def _needs(page: dict, practice: bool | None, changed: bool, lab: str, has_lab: bool) -> list[str]:
    pending = []
    layers = page["layers"]
    if not page["review_recorded"]:
        pending.append("Check the updated lesson" if changed else "Check the lesson")
    else:
        if page["needs_revision"]:
            pending.append("Make the corrections from the review")
        for field, action in (
            ("structural_checks", "Check the lesson structure"),
            ("technical_source", "Check the sources"),
            ("editorial_review", "Review the teaching"),
            ("deployed_smoke", "Check the published lesson"),
        ):
            if layers[field] != "pass":
                pending.append(action)
    if lab in {"fail", "pending"} or (has_lab and lab != "pass"):
        pending.append("Run the exercise and record the result")
    elif page["review_recorded"] and lab == "unknown":
        pending.append("Confirm whether the exercise needs a run")
    if not page["acceptance_recorded"] and not pending:
        pending.append("Record acceptance")
    if practice is False:
        pending.append("Add Daily Dojo practice")
    return pending


def lesson_progress(repo: Path, coverage: dict, changes: list[dict] | None, week_start: datetime) -> dict:
    """Use page receipts for check/run/acceptance, the active pack registry for practice."""
    packs = _practice_routes(repo)
    labs, run_passes = _lab_runs(repo)
    paths = {path for change in changes or [] for path in change["paths"]}
    weekly_paths = dict.fromkeys(path for change in changes or []
                                 if datetime.fromisoformat(change["date"]) >= week_start
                                 for path in change["paths"])
    excluded = Counter()
    weekly = Counter()
    weekly_titles = {}
    tracks = {track: [] for track in TRACKS}
    for page in coverage.get("pages", []):
        path = Path(page["path"])
        split_role = (page.get("split") or {}).get("role")
        if page["locale"] == "uk":
            excluded["Ukrainian pages on hold"] += 1
        elif path.stem == "404":
            excluded["Error pages"] += 1
        elif page["type"] == "hub" or split_role == "overview":
            excluded["Index pages"] += 1
        elif split_role == "lesson" or (split_role is None and page["type"] in {"module", "chapter", "lab"}):
            source = (DOCS / path).as_posix()
            try:
                metadata, _ = _frontmatter((repo / source).read_text(encoding="utf-8"))
            except (OSError, UnicodeError):
                metadata = {}
            slug = metadata.get("slug") or path.with_suffix("").as_posix()
            practice = slug.strip("/") in packs if packs is not None and isinstance(slug, str) else None
            track = path.parts[0] if len(path.parts) > 1 else "shared"
            sidebar = metadata.get("sidebar")
            lab = "pass" if source in run_passes else page["layers"]["lab_execution"]
            title = page.get("title") or metadata.get("title") or "Untitled lesson"
            tracks.setdefault(track, []).append({
                "order": _course_order(path if len(path.parts) > 1 else Path("shared") / path,
                                       sidebar.get("order") if isinstance(sidebar, dict) else None),
                "title": title,
                "checked": page["review_recorded"], "lab": lab == "pass",
                "practice": practice, "accepted": page["acceptance_recorded"],
                "needs": _needs(page, practice, source in paths, lab, source in labs),
            })
            if source in weekly_paths:
                weekly[track] += 1
                weekly_paths[source] = (track, title)
        else:
            excluded["Other pages"] += 1
    rows = [(TRACKS.get(track, track.replace("-", " ").title()), sorted(lessons, key=lambda x: x["order"]))
            for track, lessons in tracks.items() if lessons]
    for row in weekly_paths.values():
        if row:
            weekly_titles.setdefault(*row)
    recent = [(TRACKS.get(track, track.title()), count, weekly_titles[track])
              for track, count in weekly.most_common(5)]
    if len(weekly) > 5:
        recent = recent[:4] + [("Other tracks", sum(weekly.values()) - sum(n for _, n, _ in recent[:4]), None)]
    return {"tracks": rows, "excluded": excluded, "recent": recent if changes is not None else None,
            "practice_known": packs is not None, "records_known": coverage.get("status") != "unavailable"}
