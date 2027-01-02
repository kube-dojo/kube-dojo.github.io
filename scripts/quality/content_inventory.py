"""Build a deterministic, read-only inventory of KubeDojo content pages."""

from __future__ import annotations

import argparse
import hashlib
import json
from collections import Counter
from pathlib import Path
from typing import Any

import yaml

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DOCS_ROOT = REPO_ROOT / "src" / "content" / "docs"
DISPOSITIONS = {"retain", "revise", "expand"}
STATUS_VALUES = {"pending", "pass", "fail", "unknown", "not_applicable"}
SPLIT_MODULE_SCHEMA = "kubedojo.split_module.v1"
SPLIT_REGISTRY_SCHEMA = "kubedojo.split_modules.v1"
SPLIT_SUPPORTING_ROLES = frozenset({"setup", "reference", "capstone"})
SPLIT_ENTRY_KEYS = frozenset({"parent", "pre_split_digest", "required_children", "supporting"})
LESSON_DIMENSIONS = ("D1", "D2", "D3", "D5", "D6")
MODULE_DIMENSIONS = ("D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8")
LAB_DIMENSIONS = ("L1", "L2", "L3", "L4", "L5")
RUBRIC_SCORE_MIN = 1
RUBRIC_SCORE_MAX = 5
RUBRIC_FLOOR = 4
MODULE_PASS_SUM = 33
LAB_PASS_SUM = 21
SPLIT_PILOT_MAX_ROUNDS = 3
PASSING_VERDICTS = frozenset({"APPROVE", "APPROVE_WITH_NITS"})
REVIEW_VERDICTS = frozenset({"APPROVE", "APPROVE_WITH_NITS", "NEEDS_CHANGES", "BLOCKED"})
ROUND_STATUSES = frozenset({"done", "failed", "incomplete"})
SUPPORTING_PAGE_KINDS = frozenset({"overview", "reference"})
TAUGHT_ITEM_KINDS = frozenset({"command", "field", "term"})
CONSUMED_ITEM_KINDS = frozenset({"resource", "file", "helper", "env_var"})
TAUGHT_BINDINGS = frozenset({"taught_before_use", "named_prerequisite"})
CONSUMED_BINDINGS = frozenset({"created_before_use", "shared_setup", "named_prerequisite"})
EVIDENCE_LAYERS = (
    "page_presence",
    "structural_checks",
    "technical_source",
    "editorial_review",
    "lab_execution",
    "translation_fidelity",
    "deployed_smoke",
    "learner_data",
)


def _frontmatter(text: str) -> tuple[dict[str, Any], list[str]]:
    """Parse leading YAML without inferring a route from the file path."""
    lines = text.splitlines()
    if not lines or lines[0].strip() != "---":
        return {}, ["missing frontmatter"]
    try:
        end = lines.index("---", 1)
    except ValueError:
        return {}, ["unterminated frontmatter"]
    try:
        value = yaml.safe_load("\n".join(lines[1:end])) or {}
    except yaml.YAMLError as exc:
        return {}, [f"invalid frontmatter: {exc.__class__.__name__}"]
    if not isinstance(value, dict):
        return {}, ["frontmatter is not a mapping"]
    return value, []


def _locale(rel: Path) -> str:
    return "uk" if rel.parts and rel.parts[0] == "uk" else "en"


def _source_section(rel: Path, locale: str) -> str:
    parts = rel.parts[1:] if locale == "uk" else rel.parts
    return Path(*parts[:-1]).as_posix() if len(parts) > 1 else ""


def _page_type(rel: Path) -> str:
    if rel.name in {"index.md", "index.mdx"}:
        return "hub"
    if rel.stem.startswith("module-"):
        return "module"
    if rel.stem.startswith("ch-") and "ai-history" in rel.parts:
        return "chapter"
    if "lab" in rel.parts or rel.stem.startswith("lab-"):
        return "lab"
    return "page"


def _expected_counterpart(rel: Path, locale: str) -> str:
    if locale == "uk":
        return Path(*rel.parts[1:]).as_posix()
    return Path("uk", rel).as_posix()


def _digest(data: bytes) -> str:
    return f"sha256:{hashlib.sha256(data).hexdigest()}"


def _unknown_evidence(receipt_status: str) -> dict[str, Any]:
    return {
        "receipt_status": receipt_status,
        "status_source": "unknown",
        "disposition": None,
        "reviewer_refs": [],
        "evidence_refs": [],
        "independent_statuses": {layer: "unknown" for layer in EVIDENCE_LAYERS},
    }


def _normalise_digest(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    value = value.strip().lower()
    if len(value) == 64:
        value = f"sha256:{value}"
    if len(value) != 71 or not value.startswith("sha256:"):
        return None
    return value if all(char in "0123456789abcdef" for char in value[7:]) else None


def _is_int(value: Any) -> bool:
    return type(value) is int


def _is_nonempty_str(value: Any, *, max_len: int = 300) -> bool:
    return isinstance(value, str) and bool(value.strip()) and len(value) <= max_len


def _is_safe_rel_path(value: Any) -> bool:
    return _is_nonempty_str(value) and not Path(value).is_absolute() and ".." not in Path(value).parts


def _is_nonempty_str_list(value: Any) -> bool:
    return isinstance(value, list) and bool(value) and all(_is_nonempty_str(item, max_len=1000) for item in value)


def _in_str_set(value: Any, allowed: set[str] | frozenset[str]) -> bool:
    return isinstance(value, str) and value in allowed


def _validate_scores(
    scores: Any,
    dimensions: tuple[str, ...],
    *,
    min_sum: int | None = None,
    prefix: str,
) -> list[str]:
    if not isinstance(scores, dict) or set(scores) != set(dimensions):
        return [f"{prefix}_scores_invalid"]
    for dim in dimensions:
        val = scores[dim]
        if not _is_int(val) or not (RUBRIC_SCORE_MIN <= val <= RUBRIC_SCORE_MAX):
            return [f"{prefix}_scores_invalid"]
    reasons: list[str] = []
    if any(scores[dim] < RUBRIC_FLOOR for dim in dimensions):
        reasons.append(f"{prefix}_score_below_floor")
    if min_sum is not None and sum(scores.values()) < min_sum:
        reasons.append(f"{prefix}_score_below_sum")
    return reasons


def _parse_position(loc: Any, page_index: dict[str, int]) -> tuple[int, int] | None:
    if not isinstance(loc, dict):
        return None
    page = loc.get("page")
    step = loc.get("step")
    if not isinstance(page, str) or page not in page_index:
        return None
    if not _is_int(step) or step < 0:
        return None
    return (page_index[page], step)


def _check_introduced_before_use(
    loc: Any,
    first_pos: tuple[int, int],
    page_index: dict[str, int],
    name: str,
    *,
    required: bool,
) -> str | None:
    intro_pos = _parse_position(loc, page_index)
    if intro_pos is None:
        return f"missing_or_invalid_introduced_at:{name}" if required else f"invalid_introduced_at:{name}"
    if intro_pos > first_pos:
        return f"forward_prerequisite:{name}"
    if intro_pos == first_pos:
        return f"not_before_first_use:{name}"
    return None


def validate_prerequisite_map(prereq_map: Any) -> dict[str, Any]:
    """Validate a frozen split-module exit-to-teaching/prerequisite map (R1).

    Flags missing bindings and any required command, field, term, resource,
    file, helper, or environment variable first used before its teaching or
    creation. Fails closed on malformed input.
    """
    if prereq_map is None:
        return {"valid": False, "violations": ["prereq_map_missing"]}
    if not isinstance(prereq_map, dict):
        return {"valid": False, "violations": ["prereq_map_not_object"]}
    page_order = prereq_map.get("page_order")
    if (
        not isinstance(page_order, list)
        or not page_order
        or not all(_is_safe_rel_path(page) for page in page_order)
        or len(set(page_order)) != len(page_order)
    ):
        return {"valid": False, "violations": ["invalid_page_order"]}
    page_index = {page: idx for idx, page in enumerate(page_order)}
    items = prereq_map.get("items")
    if not isinstance(items, list) or not items:
        return {"valid": False, "violations": ["invalid_items"]}

    violations: list[str] = []
    for idx, item in enumerate(items):
        if not isinstance(item, dict):
            violations.append(f"item_not_object:{idx}")
            continue
        raw_name = item.get("name")
        if not _is_nonempty_str(raw_name, max_len=200):
            violations.append(f"invalid_item_name:{idx}")
            continue
        name = raw_name.strip()
        kind = item.get("kind")
        if _in_str_set(kind, TAUGHT_ITEM_KINDS):
            allowed_bindings = TAUGHT_BINDINGS
        elif _in_str_set(kind, CONSUMED_ITEM_KINDS):
            allowed_bindings = CONSUMED_BINDINGS
        else:
            violations.append(f"invalid_item_kind:{name}")
            continue

        first_pos = _parse_position(item.get("first_used_at"), page_index)
        if first_pos is None:
            violations.append(f"invalid_first_used_at:{name}")
            continue

        binding = item.get("binding")
        if not _in_str_set(binding, allowed_bindings):
            violations.append(f"invalid_binding:{name}")
            continue

        if binding in {"taught_before_use", "created_before_use"}:
            err = _check_introduced_before_use(
                item.get("introduced_at"), first_pos, page_index, name, required=True
            )
            if err:
                violations.append(err)
            continue

        ref_key, err_code = (
            ("setup_ref", "missing_setup_ref")
            if binding == "shared_setup"
            else ("prerequisite", "missing_prerequisite_ref")
        )
        if not _is_nonempty_str(item.get(ref_key)):
            violations.append(f"{err_code}:{name}")
        if item.get("introduced_at") is not None:
            err = _check_introduced_before_use(
                item["introduced_at"], first_pos, page_index, name, required=False
            )
            if err:
                violations.append(err)
    return {"valid": not violations, "violations": list(dict.fromkeys(violations))}


def validate_split_module_packet(
    packet: Any,
    *,
    original_digest: str,
    page_digests: dict[str, str] | None = None,
) -> dict[str, Any]:
    """Validate one shared digest-bound split-module review packet (R1-R3).

    Fails closed when any required lesson fails its D1/D2/D3/D5/D6 >= 4 floor,
    when the 8-dimension rollup fails (>= 4 each, >= 33/40), when an applicable
    capstone/lab receipt is missing or fails (L1-L5 >= 4 each, >= 21/25), when
    the carried 3-call budget is exceeded or unconverged, when any digest is
    stale, or when the prerequisite map flags a forward or unbound item.
    """
    if packet is None:
        return {"schema": SPLIT_MODULE_SCHEMA, "accepted": False, "reasons": ["split_packet_missing"]}
    if not isinstance(packet, dict):
        return {"schema": SPLIT_MODULE_SCHEMA, "accepted": False, "reasons": ["split_packet_not_object"]}

    reasons: list[str] = []
    if packet.get("schema") != SPLIT_MODULE_SCHEMA:
        reasons.append("schema_invalid")
    if not _is_nonempty_str(packet.get("stream_id")):
        reasons.append("stream_id_missing")

    want_orig = _normalise_digest(original_digest)
    got_orig = _normalise_digest(packet.get("original_digest"))
    if want_orig is None or got_orig is None:
        reasons.append("original_digest_invalid")
    elif got_orig != want_orig:
        reasons.append("original_digest_stale")

    budget = packet.get("budget")
    if not isinstance(budget, dict):
        reasons.append("review_budget_missing")
    else:
        ceiling = budget.get("ceiling")
        consumed = budget.get("consumed")
        rounds = budget.get("rounds")
        ceiling_ok = _is_int(ceiling) and 1 <= ceiling <= SPLIT_PILOT_MAX_ROUNDS
        consumed_ok = _is_int(consumed) and consumed >= 0
        if not ceiling_ok:
            reasons.append("review_ceiling_invalid")
        if not consumed_ok:
            reasons.append("review_consumed_invalid")
        elif ceiling_ok:
            if consumed == 0:
                reasons.append("review_round_missing")
            elif consumed > ceiling:
                reasons.append("review_budget_exceeded")
        if not isinstance(rounds, list) or (consumed_ok and len(rounds) != consumed):
            reasons.append("review_rounds_invalid")
        elif rounds:
            rounds_valid = True
            for idx, rec in enumerate(rounds, 1):
                if (
                    not isinstance(rec, dict)
                    or not _is_int(rec.get("round"))
                    or rec["round"] != idx
                    or not _is_int(rec.get("new_findings"))
                    or rec["new_findings"] < 0
                    or not _in_str_set(rec.get("status"), ROUND_STATUSES)
                ):
                    reasons.append("review_rounds_invalid")
                    rounds_valid = False
                    break
                if idx < len(rounds) and rec["status"] == "done" and rec["new_findings"] == 0:
                    reasons.append("review_continued_after_convergence")
            if rounds_valid:
                last = rounds[-1]
                if last["status"] != "done" or last["new_findings"] != 0:
                    reasons.append("review_not_converged")

    lessons = packet.get("lessons")
    lesson_paths: list[str] = []
    if not isinstance(lessons, list) or not lessons:
        reasons.append("lessons_missing")
    else:
        seen_lessons: set[str] = set()
        for lesson in lessons:
            if not isinstance(lesson, dict):
                reasons.append("lesson_invalid")
                continue
            lpath = lesson.get("path")
            if not _is_safe_rel_path(lpath):
                reasons.append("lesson_path_invalid")
                continue
            if lpath in seen_lessons:
                reasons.append(f"duplicate_lesson_path:{lpath}")
                continue
            seen_lessons.add(lpath)
            lesson_paths.append(lpath)
            ldigest = _normalise_digest(lesson.get("page_digest"))
            if ldigest is None:
                reasons.append(f"lesson_digest_invalid:{lpath}")
            elif page_digests is not None:
                if lpath not in page_digests:
                    reasons.append(f"lesson_page_missing:{lpath}")
                elif ldigest != page_digests[lpath]:
                    reasons.append(f"lesson_digest_stale:{lpath}")
            lverdict = lesson.get("verdict")
            if not _in_str_set(lverdict, REVIEW_VERDICTS):
                reasons.append(f"lesson_verdict_invalid:{lpath}")
            elif lverdict not in PASSING_VERDICTS:
                reasons.append(f"lesson_verdict_not_passing:{lpath}")
            ldisp = lesson.get("disposition")
            if not _in_str_set(ldisp, DISPOSITIONS):
                reasons.append(f"lesson_disposition_invalid:{lpath}")
            elif ldisp != "retain":
                reasons.append(f"lesson_disposition_not_retain:{lpath}")
            if not _is_nonempty_str_list(lesson.get("evidence_refs")):
                reasons.append(f"lesson_evidence_missing:{lpath}")
            for score_reason in _validate_scores(lesson.get("scores"), LESSON_DIMENSIONS, prefix="lesson"):
                reasons.append(f"{score_reason}:{lpath}")

    if "supporting_pages" in packet and packet["supporting_pages"] is not None:
        supporting = packet["supporting_pages"]
        if not isinstance(supporting, list):
            reasons.append("supporting_pages_invalid")
        else:
            seen_supporting: set[str] = set()
            for spage in supporting:
                if not isinstance(spage, dict):
                    reasons.append("supporting_page_invalid")
                    continue
                spath = spage.get("path")
                if not _is_safe_rel_path(spath) or spath in seen_supporting:
                    reasons.append("supporting_page_path_invalid")
                    continue
                seen_supporting.add(spath)
                if not _in_str_set(spage.get("kind"), SUPPORTING_PAGE_KINDS):
                    reasons.append(f"supporting_page_kind_invalid:{spath}")
                sdigest = _normalise_digest(spage.get("page_digest"))
                if sdigest is None:
                    reasons.append(f"supporting_page_digest_invalid:{spath}")
                elif page_digests is not None:
                    if spath not in page_digests:
                        reasons.append(f"supporting_page_missing:{spath}")
                    elif sdigest != page_digests[spath]:
                        reasons.append(f"supporting_page_digest_stale:{spath}")
                sverdict = spage.get("verdict")
                if not _in_str_set(sverdict, REVIEW_VERDICTS):
                    reasons.append(f"supporting_page_verdict_invalid:{spath}")
                elif sverdict not in PASSING_VERDICTS:
                    reasons.append(f"supporting_page_verdict_not_passing:{spath}")

    rollup = packet.get("rollup")
    if not isinstance(rollup, dict):
        reasons.append("rollup_missing")
    else:
        rverdict = rollup.get("verdict")
        if not _in_str_set(rverdict, REVIEW_VERDICTS):
            reasons.append("rollup_verdict_invalid")
        elif rverdict not in PASSING_VERDICTS:
            reasons.append("rollup_verdict_not_passing")
        reasons.extend(_validate_scores(rollup.get("scores"), MODULE_DIMENSIONS, min_sum=MODULE_PASS_SUM, prefix="rollup"))

    capstone = packet.get("capstone")
    if not isinstance(capstone, dict) or type(capstone.get("applicable")) is not bool:
        reasons.append("capstone_invalid")
    elif capstone["applicable"] is False:
        if not _is_nonempty_str(capstone.get("not_applicable_reason")):
            reasons.append("capstone_not_applicable_reason_missing")
    else:
        cap_receipt = capstone.get("receipt")
        if cap_receipt is None:
            reasons.append("capstone_receipt_missing")
        elif not isinstance(cap_receipt, dict):
            reasons.append("capstone_receipt_invalid")
        else:
            cpath = cap_receipt.get("path")
            cdigest = _normalise_digest(cap_receipt.get("page_digest"))
            if not _is_safe_rel_path(cpath):
                reasons.append("capstone_path_invalid")
            if cdigest is None:
                reasons.append("capstone_digest_invalid")
            elif _is_safe_rel_path(cpath) and page_digests is not None:
                if cpath not in page_digests:
                    reasons.append("capstone_page_missing")
                elif cdigest != page_digests[cpath]:
                    reasons.append("capstone_digest_stale")
            cverdict = cap_receipt.get("verdict")
            if not _in_str_set(cverdict, REVIEW_VERDICTS):
                reasons.append("capstone_verdict_invalid")
            elif cverdict not in PASSING_VERDICTS:
                reasons.append("capstone_verdict_not_passing")
            if not _is_nonempty_str_list(cap_receipt.get("evidence_refs")):
                reasons.append("capstone_evidence_missing")
            reasons.extend(_validate_scores(cap_receipt.get("scores"), LAB_DIMENSIONS, min_sum=LAB_PASS_SUM, prefix="capstone"))

    prereq_result = validate_prerequisite_map(packet.get("prerequisite_map"))
    if not prereq_result["valid"]:
        reasons.extend(prereq_result["violations"])
    else:
        order_set = set(packet["prerequisite_map"]["page_order"])
        for lpath in lesson_paths:
            if lpath not in order_set:
                reasons.append(f"lesson_missing_from_prereq_map:{lpath}")

    deduped = list(dict.fromkeys(reasons))
    return {"schema": SPLIT_MODULE_SCHEMA, "accepted": not deduped, "reasons": deduped}


def default_split_registry(docs_root: Path) -> Path | None:
    """The shipped registry sits beside the docs tree; other roots declare none."""
    root = docs_root.resolve()
    if root.parts[-3:] == ("src", "content", "docs"):
        return root.parents[2] / "src" / "data" / "split-modules.json"
    return None


def _is_page_id(value: Any) -> bool:
    return (
        _is_safe_rel_path(value)
        and not value.startswith(("/", "uk/"))
        and Path(value).suffix not in {".md", ".mdx"}
        and "" not in value.split("/")
    )


def _page_for_id(page_id: str, rel_paths: set[str]) -> str | None:
    for suffix in (".md", ".mdx"):
        if f"{page_id}{suffix}" in rel_paths:
            return f"{page_id}{suffix}"
    return None


def _sidebar_order(frontmatter: dict[str, Any]) -> float | int | None:
    sidebar = frontmatter.get("sidebar")
    order = sidebar.get("order") if isinstance(sidebar, dict) else None
    return order if type(order) in {int, float} else None


def _declared_ids(entry: Any) -> tuple[str | None, list[str]]:
    """Every valid ID an entry declares (parent, then members), read before any check rejects it."""
    if not isinstance(entry, dict):
        return None, []
    parent, children, supporting = entry.get("parent"), entry.get("required_children"), entry.get("supporting")
    members = [child for child in children if _is_page_id(child)] if isinstance(children, list) else []
    if isinstance(supporting, list):
        members += [item["id"] for item in supporting if isinstance(item, dict) and _is_page_id(item.get("id"))]
    return (parent if _is_page_id(parent) else None), members


def _load_split_registry(path: Path | None) -> tuple[list[Any], list[str]]:
    if path is None or not path.exists():
        return [], []
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, UnicodeError, ValueError):
        return [], ["split_registry_unreadable"]
    if not isinstance(data, dict) or data.get("schema") != SPLIT_REGISTRY_SCHEMA:
        return [], ["split_registry_schema_invalid"]
    if not isinstance(data.get("modules"), list):
        return [], ["split_registry_modules_invalid"]
    return data["modules"], []


def _duplicate_declaration_errors(entry: dict[str, Any], parent: str) -> list[str]:
    """Shape errors for a repeated parent declaration.

    The first row already owns the module. This entry still counts: an unknown
    key, a bad digest, or an empty member list fails that module in either order.
    """
    errors: list[str] = []
    if set(entry) - SPLIT_ENTRY_KEYS or _normalise_digest(entry.get("pre_split_digest")) is None:
        errors.append(f"split_relation_invalid:{parent}")
    children = entry.get("required_children")
    if not isinstance(children, list) or not all(_is_page_id(child) for child in children):
        errors.append(f"split_relation_invalid:{parent}")
    elif not children:
        errors.append(f"split_relation_empty:{parent}")
    supporting = entry.get("supporting", [])
    if not isinstance(supporting, list) or not all(
        isinstance(item, dict)
        and set(item) == {"id", "role"}
        and _is_page_id(item.get("id"))
        and _in_str_set(item.get("role"), SPLIT_SUPPORTING_ROLES)
        for item in supporting
    ):
        errors.append(f"split_relation_invalid:{parent}")
    return errors


def _note_duplicate_members(
    parent: str,
    declared_members: list[str],
    entry: dict[str, Any],
    rel_paths: set[str],
    frontmatters: dict[str, dict[str, Any]],
    own: list[str],
    member_ids: dict[str, int],
    roles: dict[str, dict[str, str]],
) -> None:
    """Deny every member this declaration names, and record a role when it states one.

    A duplicated parent has no canonical member list. Skipping a later entry would
    let entry order decide which of those pages stay accepted. This pass does not
    reserve the member id: the module that declares it in the ordinary pass still
    has to validate it, including a sidebar sequence shared with a sibling.
    """
    role_of: dict[str, str] = {}
    children = entry.get("required_children")
    supporting = entry.get("supporting", [])
    if isinstance(children, list) and all(_is_page_id(child) for child in children):
        role_of.update((child, "lesson") for child in children)
    if isinstance(supporting, list) and all(
        isinstance(item, dict)
        and set(item) == {"id", "role"}
        and _is_page_id(item.get("id"))
        and _in_str_set(item.get("role"), SPLIT_SUPPORTING_ROLES)
        for item in supporting
    ):
        role_of.update((item["id"], item["role"]) for item in supporting)
    parent_path = _page_for_id(parent, rel_paths)
    for member in declared_members:
        own.append(f"split_relation_duplicate:{member}")
        if member == parent or member in member_ids:
            continue
        if not member.startswith(f"{parent}/"):
            own.append(f"split_relation_orphaned:{member}")
        path = _page_for_id(member, rel_paths)
        if path is None:
            own.append(f"split_relation_missing:{member}")
        elif frontmatters.get(path, {}).get("slug") != member:
            own.append(f"split_relation_route:{member}")
        if path is not None and path not in roles and member in role_of:
            roles[path] = {"role": role_of[member], "parent": parent_path or parent}


def validate_split_relations(
    registry_path: Path | None,
    rel_paths: set[str],
    frontmatters: dict[str, dict[str, Any]],
    digests: dict[str, str],
    packets: dict[str, Any],
) -> dict[str, Any]:
    """Resolve declared parent / required-child / role relations, failing closed.

    Every split module page must be declared: a page under a directory that has
    a sibling page of the same name is a child of that page, and every declared
    page sets ``slug`` to its ID. Errors name the relation class (missing,
    duplicate, orphaned, cyclic, empty, stale, invalid, route, sequence) and the
    page or ID they belong to.

    Duplicates and cycles are counted over every valid ID the whole registry
    declares, including IDs in malformed or duplicate entries, so the result
    never depends on entry order or on which declaration is well formed. A
    parent declared more than once denies every member any declaration names
    and keeps no child list from one of them. An entry without a valid parent
    ID has no module to fail; it is reported by registry index, which leaves
    coverage health unknown.
    """
    modules_in, errors = _load_split_registry(registry_path)
    declared = [_declared_ids(entry) for entry in modules_in]
    parent_claims = Counter(parent for parent, _ in declared if parent)
    member_claims = Counter(member for _, members in declared for member in members)
    modules: list[dict[str, Any]] = []
    roles: dict[str, dict[str, str]] = {}
    # Both map an ID to its row in ``modules`` (not its registry index).
    member_ids: dict[str, int] = {}
    parent_rows: dict[str, int] = {}

    for index, entry in enumerate(modules_in):
        parent = declared[index][0]
        if parent is None:
            errors.append(f"split_relation_invalid:#{index}")
            continue
        own: list[str] = []
        if set(entry) - SPLIT_ENTRY_KEYS:
            own.append(f"split_relation_invalid:{parent}")
        if parent in parent_rows:
            # One ambiguous module. This entry's shape errors and members still count.
            row = parent_rows[parent]
            extra = _duplicate_declaration_errors(entry, parent)
            _note_duplicate_members(
                parent, declared[index][1], entry, rel_paths, frontmatters,
                extra, member_ids, roles,
            )
            modules[row]["errors"].extend(extra)
            errors.extend(extra)
            continue
        if parent_claims[parent] > 1:
            own.append(f"split_relation_duplicate:{parent}")
        row = len(modules)
        parent_rows[parent] = row
        children = entry.get("required_children")
        supporting = entry.get("supporting", [])
        pre_split = _normalise_digest(entry.get("pre_split_digest"))
        if pre_split is None:
            own.append(f"split_relation_invalid:{parent}")
        if not isinstance(children, list) or not all(_is_page_id(child) for child in children):
            own.append(f"split_relation_invalid:{parent}")
            children = []
        elif not children:
            own.append(f"split_relation_empty:{parent}")
        if not isinstance(supporting, list) or not all(
            isinstance(item, dict) and set(item) == {"id", "role"} and _is_page_id(item.get("id"))
            and _in_str_set(item.get("role"), SPLIT_SUPPORTING_ROLES)
            for item in supporting
        ):
            own.append(f"split_relation_invalid:{parent}")
            supporting = []
        parent_path = _page_for_id(parent, rel_paths)
        if parent_path is None:
            own.append(f"split_relation_missing:{parent}")
        elif frontmatters.get(parent_path, {}).get("slug") != parent:
            own.append(f"split_relation_route:{parent}")
        if parent_claims[parent] > 1:
            # No entry's member list is the module. Deny every ID this one names.
            _note_duplicate_members(
                parent, declared[index][1], entry, rel_paths, frontmatters,
                own, member_ids, roles,
            )
            resolved = []
            child_paths = []
        else:
            members = [(child, "lesson") for child in children] + [(item["id"], item["role"]) for item in supporting]
            resolved = []
            for member, role in members:
                if member_claims[member] > 1 or member == parent:
                    own.append(f"split_relation_duplicate:{member}")
                if member in member_ids or member == parent:
                    continue
                member_ids[member] = row
                if not member.startswith(f"{parent}/"):
                    own.append(f"split_relation_orphaned:{member}")
                path = _page_for_id(member, rel_paths)
                if path is None:
                    own.append(f"split_relation_missing:{member}")
                elif frontmatters.get(path, {}).get("slug") != member:
                    # The sidebar and progress keys follow routes; a route must equal its declared ID.
                    own.append(f"split_relation_route:{member}")
                resolved.append((member, role, path))
            child_paths = [path for member, role, path in resolved if role == "lesson"]
        packet = packets.get(parent_path) if parent_path else None
        if parent_claims[parent] == 1 and isinstance(packet, dict):
            lessons = packet.get("lessons")
            lesson_paths = (
                [item.get("path") if isinstance(item, dict) else None for item in lessons]
                if isinstance(lessons, list) else []
            )
            capstone = packet.get("capstone")
            receipt = capstone.get("receipt") if isinstance(capstone, dict) else None
            capstone_path = receipt.get("path") if isinstance(receipt, dict) else None
            declared_capstones = {path for _, role, path in resolved if role == "capstone"}
            if not all(_is_safe_rel_path(path) for path in lesson_paths) or (
                isinstance(receipt, dict) and not _is_safe_rel_path(capstone_path)
            ):
                own.append(f"split_relation_invalid:{parent}")
            elif set(lesson_paths) != set(child_paths) or (
                isinstance(receipt, dict) and capstone_path not in declared_capstones
            ):
                own.append(f"split_relation_stale:{parent}")
        if parent_claims[parent] == 1 and parent_path is not None and all(path for _, _, path in resolved):
            own.extend(_split_sequence_errors(parent, parent_path, resolved, rel_paths, frontmatters))
        uk_path = f"uk/{parent_path}" if parent_path else None
        modules.append({
            "id": parent,
            "parent": parent_path,
            "pre_split_digest": pre_split,
            "required_children": child_paths,
            "supporting": [{"path": path, "role": role} for _, role, path in resolved if role != "lesson"],
            "uk_fidelity": {
                "path": uk_path,
                "bound_en_digest": pre_split,
                "current_en_digest": digests.get(parent_path),
                "drift": digests.get(parent_path) != pre_split,
            } if uk_path in rel_paths else None,
            "errors": own,
        })
        if parent_path:
            roles[parent_path] = {"role": "overview", "parent": parent_path}
        for _, role, path in resolved:
            if path:
                roles[path] = {"role": role, "parent": parent_path or parent}
        errors.extend(own)

    # Every relation error lands on each module it concerns, so the rollup that
    # scores that module fails with it (errors alone only deny pages by name).
    for parent, row in parent_rows.items():
        if member_claims[parent]:
            errors.append(f"split_relation_cyclic:{parent}")
            for owner in {member_ids.get(parent, row), row}:
                modules[owner]["errors"].append(f"split_relation_cyclic:{parent}")

    declared_parents = {module["parent"] for module in modules if module["parent"]}
    for path in sorted(packets):
        if path not in declared_parents:
            errors.append(f"split_relation_missing:{path}")
    for path in sorted(rel_paths):
        parts = path.split("/")
        nested = any(_page_for_id("/".join(parts[:i]), rel_paths) for i in range(1, len(parts)))
        if nested and path not in roles:
            errors.append(f"split_relation_orphaned:{path}")
            plain = path.removeprefix("uk/")
            owners = [module for module in modules if plain.startswith(f"{module['id']}/")]
            for module in owners:
                module["errors"].append(f"split_relation_orphaned:{path}")
            if not owners:
                # Child pages beside an undeclared module: that module's relations are missing.
                ancestor = next(
                    _page_for_id("/".join(parts[:i]), rel_paths)
                    for i in range(len(parts) - 1, 0, -1)
                    if _page_for_id("/".join(parts[:i]), rel_paths)
                )
                errors.append(f"split_relation_missing:{ancestor}")

    for module in modules:
        module["errors"] = list(dict.fromkeys(module["errors"]))
    return {
        "schema": SPLIT_REGISTRY_SCHEMA,
        "modules": modules,
        "roles": roles,
        "errors": list(dict.fromkeys(errors)),
    }


def _split_sequence_errors(
    parent: str,
    parent_path: str,
    resolved: list[tuple[str, str, str | None]],
    rel_paths: set[str],
    frontmatters: dict[str, dict[str, Any]],
) -> list[str]:
    """Child pages must sort right after the overview, in declared lesson order.

    Starlight sorts a directory by its lowest child order, so these bounds keep
    the sidebar group and previous/next sequence between the overview and the
    next sibling module.
    """
    errors: list[str] = []
    low = _sidebar_order(frontmatters.get(parent_path, {}))
    folder = parent_path.rsplit("/", 1)[0] if "/" in parent_path else ""
    sibling_orders = [
        order
        for path in rel_paths
        if path != parent_path and (path.rsplit("/", 1)[0] if "/" in path else "") == folder
        for order in [_sidebar_order(frontmatters.get(path, {}))]
        if order is not None and low is not None and order > low
    ]
    high = min(sibling_orders) if sibling_orders else None
    if low is None:
        return [f"split_relation_sequence:{parent}"]
    orders: dict[str, float | int] = {}
    for member, _, path in resolved:
        order = _sidebar_order(frontmatters.get(path or "", {}))
        if order is None or order <= low or (high is not None and order >= high) or order in orders.values():
            errors.append(f"split_relation_sequence:{member}")
        else:
            orders[member] = order
    lessons = [member for member, role, _ in resolved if role == "lesson" and member in orders]
    if [orders[m] for m in lessons] != sorted(orders[m] for m in lessons):
        errors.append(f"split_relation_sequence:{parent}")
    return errors


def _receipt_evidence(receipt: Any, page_digest: str) -> tuple[dict[str, Any], str]:
    """Validate one receipt; invalid input can never retain a passing status."""
    if not isinstance(receipt, dict):
        return _unknown_evidence("invalid"), "receipt is not an object"
    supplied_value = receipt.get("page_digest", receipt.get("source_digest", receipt.get("digest")))
    if _normalise_digest(supplied_value) != page_digest:
        supplied = _normalise_digest(supplied_value)
        if supplied is None:
            return _unknown_evidence("invalid"), "missing or invalid page_digest"
        return _unknown_evidence("stale"), "page_digest does not match source"

    disposition = receipt.get("disposition")
    if not isinstance(disposition, str) or disposition not in DISPOSITIONS:
        return _unknown_evidence("invalid"), "disposition must be retain, revise, or expand"
    statuses = receipt.get("independent_statuses", receipt.get("statuses"))
    if not isinstance(statuses, dict):
        return _unknown_evidence("invalid"), "independent_statuses must be an object"
    if any(not isinstance(key, str) or key not in EVIDENCE_LAYERS for key in statuses):
        return _unknown_evidence("invalid"), "independent statuses contain an unknown layer"
    if any(not isinstance(value, str) or value not in STATUS_VALUES for value in statuses.values()):
        return _unknown_evidence("invalid"), "independent statuses contain an invalid value"
    refs = {}
    for key in ("reviewer_refs", "evidence_refs"):
        value = receipt.get(key, [])
        if not isinstance(value, list) or not value or any(
            not isinstance(item, str) or not item.strip() for item in value
        ):
            return _unknown_evidence("invalid"), f"{key} must be a list of non-empty strings"
        refs[key] = value
    merged_statuses = {layer: "unknown" for layer in EVIDENCE_LAYERS}
    merged_statuses.update(statuses)
    return {
        "receipt_status": "current",
        "status_source": "supplied_receipt",
        "disposition": disposition,
        "reviewer_refs": refs["reviewer_refs"],
        "evidence_refs": refs["evidence_refs"],
        "independent_statuses": merged_statuses,
    }, ""


def _load_receipts(path: Path | None) -> tuple[dict[str, Any], list[str], bool]:
    if path is None:
        return {}, [], False
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, UnicodeError, json.JSONDecodeError) as exc:
        return {}, [f"evidence input unavailable or invalid: {exc.__class__.__name__}"], True
    records = payload.get("pages") if isinstance(payload, dict) else None
    if isinstance(records, list):
        entries = records
    elif isinstance(records, dict):
        entries = [dict(value, path=key) if isinstance(value, dict) else value for key, value in records.items()]
    else:
        return {}, ["evidence input must contain pages as a list or object"], True
    receipts: dict[str, Any] = {}
    errors: list[str] = []
    for entry in entries:
        key = entry.get("path") if isinstance(entry, dict) else None
        if not isinstance(key, str) or not key or Path(key).is_absolute() or ".." in Path(key).parts:
            errors.append("evidence input contains an invalid page path")
            continue
        if key in receipts:
            errors.append(f"duplicate evidence receipt: {key}")
            receipts[key] = None
        else:
            receipts[key] = entry
    return receipts, errors, False


def _bind_source_acceptance():
    try:
        from . import source_acceptance as sa
    except ImportError:
        import importlib
        import sys
        import types
        pkg = sys.modules.setdefault("quality", types.ModuleType("quality"))
        pkg.__path__ = [str(Path(__file__).resolve().parent)]
        sa = importlib.import_module("quality.source_acceptance")
    return sa.bind_source_acceptance, sa.load_seed_bytes, sa.nested_source_receipt


def build_inventory(
    docs_root: Path,
    evidence_path: Path | None = None,
    *,
    seeds_dir: Path | None = None,
    split_registry: Path | None = None,
    proofs_root: Path | None = None,
) -> dict[str, Any]:
    """Return inventory JSON data without writing files or changing runtime state."""
    docs_root = docs_root.resolve()
    if not docs_root.is_dir():
        return {
            "schema": "kubedojo.content_inventory.v1",
            "docs_root": str(docs_root),
            "page_count": 0,
            "pages": [],
            "new_pages": [],
            "missing_pages": [],
            "stale_receipts": [],
            "invalid_receipts": [],
            "receipt_errors": [],
            "split_relations": {"schema": SPLIT_REGISTRY_SCHEMA, "modules": [], "roles": {}, "errors": []},
            "errors": ["docs_root does not exist or is not a directory"],
        }
    source_paths = sorted(
        (path for path in docs_root.rglob("*") if path.is_file() and path.suffix in {".md", ".mdx"}),
        key=lambda path: path.relative_to(docs_root).as_posix(),
    )
    rel_paths = {path.relative_to(docs_root).as_posix() for path in source_paths}
    receipts, receipt_errors, invalid_input = _load_receipts(evidence_path)
    bind_sa, load_seed, nested_receipt = _bind_source_acceptance()
    seed_root = seeds_dir
    proof_root = proofs_root
    root = docs_root.resolve()
    if root.parts[-3:] == ("src", "content", "docs"):
        if seed_root is None:
            seed_root = root.parents[2] / "docs" / "citation-seeds"
        if proof_root is None:
            proof_root = root.parents[2]
    pages: list[dict[str, Any]] = []
    digests_by_path: dict[str, str] = {}
    split_pages: list[tuple[dict[str, Any], dict[str, Any]]] = []
    frontmatters: dict[str, dict[str, Any]] = {}

    for path in source_paths:
        rel = path.relative_to(docs_root)
        rel_str = rel.as_posix()
        locale = _locale(rel)
        expected = _expected_counterpart(rel, locale)
        raw = path.read_bytes()
        digest = _digest(raw)
        digests_by_path[rel_str] = digest
        try:
            text = raw.decode("utf-8")
        except UnicodeDecodeError:
            text = ""
        frontmatter, source_warnings = _frontmatter(text)
        frontmatters[rel_str] = frontmatter
        route = frontmatter.get("slug")
        route = route.strip() if isinstance(route, str) and route.strip() else None
        page = {
            "path": rel_str,
            "locale": locale,
            "type": _page_type(rel),
            "section": _source_section(rel, locale),
            "source_digest": digest,
            "counterpart": expected if expected in rel_paths else None,
            "counterpart_expected": expected,
            "counterpart_present": expected in rel_paths,
            "source_route": route,
            "route_source": "frontmatter.slug" if route is not None else None,
            "route_validation": "not_checked",
            "source_warnings": source_warnings,
        }
        if invalid_input:
            page["evidence"] = _unknown_evidence("invalid")
        elif evidence_path is None or rel_str not in receipts:
            page["evidence"] = _unknown_evidence("missing")
        elif receipts[rel_str] is None:
            page["evidence"] = _unknown_evidence("invalid")
        else:
            evidence, error = _receipt_evidence(receipts[rel_str], page["source_digest"])
            page["evidence"] = evidence
            if error:
                receipt_errors.append(f"{rel_str}: {error}")
        entry = None if invalid_input else receipts.get(rel_str)
        result = bind_sa(
            nested_receipt(entry),
            page_bytes=raw,
            seed_bytes=load_seed(seed_root, rel_str),
            page_rel=rel_str,
            lab_status=page["evidence"]["independent_statuses"].get("lab_execution"),
            proof_root=proof_root,
        )
        page["evidence"]["source_acceptance"] = result
        statuses = page["evidence"]["independent_statuses"]
        if result.get("accepted") is not True and statuses.get("technical_source") == "pass":
            statuses["technical_source"] = "unknown"
        if isinstance(entry, dict) and "split_module" in entry:
            split_pages.append((page, entry))
        pages.append(page)

    for page, entry in split_pages:
        split_result = validate_split_module_packet(
            entry.get("split_module"),
            original_digest=page["source_digest"],
            page_digests=digests_by_path,
        )
        page["evidence"]["split_module"] = split_result
        if split_result["accepted"] is not True:
            statuses = page["evidence"]["independent_statuses"]
            if statuses.get("editorial_review") == "pass":
                statuses["editorial_review"] = "fail"
            if statuses.get("lab_execution") in {"pass", "not_applicable"}:
                statuses["lab_execution"] = "fail"

    relations = validate_split_relations(
        split_registry if split_registry is not None else default_split_registry(docs_root),
        rel_paths,
        frontmatters,
        digests_by_path,
        {page["path"]: entry.get("split_module") for page, entry in split_pages},
    )
    for page in pages:
        page["split"] = relations["roles"].get(page["path"])

    receipt_paths = set(receipts)
    return {
        "schema": "kubedojo.content_inventory.v1",
        "docs_root": str(docs_root),
        "page_count": len(pages),
        "pages": pages,
        "new_pages": sorted(rel_paths - receipt_paths) if evidence_path is not None and not invalid_input else [],
        "missing_pages": sorted(receipt_paths - rel_paths) if evidence_path is not None and not invalid_input else [],
        "stale_receipts": sorted(
            page["path"] for page in pages if page["evidence"]["receipt_status"] == "stale"
        ),
        "invalid_receipts": sorted(
            page["path"] for page in pages if page["evidence"]["receipt_status"] == "invalid"
        ),
        "receipt_errors": sorted(receipt_errors),
        "split_relations": relations,
        "errors": [],
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--docs-root", type=Path, default=DEFAULT_DOCS_ROOT)
    parser.add_argument("--evidence", "--evidence-json", type=Path)
    args = parser.parse_args(argv)
    report = build_inventory(args.docs_root, args.evidence)
    print(json.dumps(report, ensure_ascii=False, indent=2, sort_keys=True))
    return 2 if report["errors"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
