"""Read-only projection of existing curriculum evidence for the monitor."""

import json
import math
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
PACK_EXPORT = re.compile(r"export \{ (\w+) \} from ['\"]\./([0-9a-z.-]+)['\"];?")
PACK_ROUTE = re.compile(r"^const MODULE_PATH = ['\"](/[^'\"\n]+)['\"];?$", re.MULTILINE)
SIDEBAR = re.compile(r"^(?P<indent>[ \t]*)sidebar:\s*\[\n(?P<body>.*?)^(?P=indent)\],?\s*$",
                     re.MULTILINE | re.DOTALL)
SIDEBAR_ENTRY = re.compile(
    r"\bautogenerate\s*:\s*\{\s*directory\s*:\s*['\"](?P<directory>[\w./-]+)['\"]"
    r"|\blink\s*:\s*['\"]/(?P<link>[\w./-]+)['\"]"
)
PLAN_SECTION = re.compile(r"^\| \d+ \| ((?:prerequisites|linux)(?:/[\w-]+)*) \|", re.MULTILINE)
FOUNDATION_SECTION = re.compile(r"^\| \[[^]]+\]\(/(platform/foundations/[\w-]+)/\) \|", re.MULTILINE)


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


def _published_order(repo: Path) -> tuple[dict[str, int], dict[str, int], dict[str, int], dict[str, int]]:
    """Read the sidebar, first-milestone plan and Platform Foundations section order."""
    directories: dict[str, int] = {}
    links: dict[str, int] = {}
    plan: dict[str, int] = {}
    foundations: dict[str, int] = {}
    try:
        sidebar = SIDEBAR.search((repo / "astro.config.mjs").read_text(encoding="utf-8"))
        if sidebar:
            body = "\n".join(line for line in sidebar["body"].splitlines() if not line.lstrip().startswith("//"))
            for position, entry in enumerate(SIDEBAR_ENTRY.finditer(body)):
                if directory := entry["directory"]:
                    directories.setdefault(directory.strip("/"), position)
                elif link := entry["link"]:
                    links.setdefault(link.strip("/"), position)
    except (OSError, UnicodeError):
        pass
    try:
        source = (repo / "docs/content-upgrade/execution-plan.md").read_text(encoding="utf-8")
        plan = {section: position for position, section in enumerate(PLAN_SECTION.findall(source))}
    except (OSError, UnicodeError):
        pass
    # The sidebar declares Foundations as one group. The hub lists its sections and common starting point.
    try:
        source = (repo / DOCS / "platform/foundations/index.md").read_text(encoding="utf-8")
        foundations = {section: position for position, section in enumerate(FOUNDATION_SECTION.findall(source))}
    except (OSError, UnicodeError):
        pass
    return directories, links, plan, foundations


def _course_order(path: Path, slug: str, order: Any, published: tuple[dict, dict, dict, dict]) -> tuple:
    directories, links, plan, foundations = published
    course = next((plan[parent.as_posix()] for parent in path.parents if parent.as_posix() in plan), None)
    if course is None:
        course = links.get(slug)
    if course is None:
        course = next((directories[parent.as_posix()] for parent in Path(slug).parents
                       if parent.as_posix() in directories), math.inf)
    subsection = next((foundations[parent.as_posix()] for parent in path.parents
                       if parent.as_posix() in foundations), math.inf)
    numeric = type(order) is int or (type(order) is float and math.isfinite(order))
    position = order if numeric else math.inf
    return course, subsection, tuple(map(_natural, path.parts[:-1])), position, _natural(path.stem)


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
    published = _published_order(repo)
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
            custom_slug = metadata.get("slug")
            slug = custom_slug.strip("/") if isinstance(custom_slug, str) and custom_slug else path.with_suffix("").as_posix()
            practice = slug in packs if packs is not None else None
            track = path.parts[0] if len(path.parts) > 1 else "shared"
            sidebar = metadata.get("sidebar")
            lab = "pass" if source in run_passes else page["layers"]["lab_execution"]
            title = page.get("title") or metadata.get("title") or "Untitled lesson"
            tracks.setdefault(track, []).append({
                "order": _course_order(path, slug, sidebar.get("order") if isinstance(sidebar, dict) else None,
                                       published),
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
            "practice_known": packs is not None, "records_known": coverage.get("status") != "unavailable",
            "order_known": bool(published[0] and published[2])}
