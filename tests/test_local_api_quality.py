"""Regression tests for the local-API curriculum page, state palette, and retired routes."""
from __future__ import annotations

import importlib.util
import json
import re
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent


def _load_module():
    module_path = REPO_ROOT / "scripts" / "local_api.py"
    spec = importlib.util.spec_from_file_location("local_api_quality", module_path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


local_api = _load_module()


def test_quality_route_remains_real_page(tmp_path: Path) -> None:
    status, body, content_type = local_api.route_request(tmp_path, "/quality")
    assert status == 200
    assert "text/html" in content_type
    assert 'id="cc-summary"' in body
    assert 'id="cc-rows"' in body
    assert 'id="quality-board"' not in body
    assert "Legacy pipeline progress" not in body
    assert '<a class="navlink active" href="/quality"' in body
    assert 'href="/static/design-system.css"' in body
    assert 'data-search-widget' not in body


def test_every_source_state_has_plain_name_and_unique_colour() -> None:
    """Fail if any coverage, work, report, or translation state lacks a plain English name or shares a colour."""
    sys.path.insert(0, str(REPO_ROOT))
    from scripts.quality.content_coverage import WORK_STATES as SOURCE_WORK_STATES

    node_script = (
        "const fs = require('node:fs'), vm = require('node:vm');"
        "const ctx = vm.createContext({});"
        "vm.runInContext(fs.readFileSync('static/content-coverage.js', 'utf8'), ctx);"
        "const out = vm.runInContext('({COVERAGE_STATES, WORK_STATES, REPORT_STATUSES, UK_STATES, UK_CALQUE_STATES})', ctx);"
        "console.log(JSON.stringify(out));"
    )
    js_states = json.loads(subprocess.check_output(["node", "-e", node_script], cwd=REPO_ROOT, text=True, timeout=15))
    assert isinstance(js_states, dict)

    css_text = (REPO_ROOT / "static" / "design-system.css").read_text(encoding="utf-8")
    css_colours: dict[str, str] = {}
    for selectors, colour in re.findall(r"([^{}\n]+)\{\s*--state-color:\s*(#[0-9a-fA-F]{6})\s*;\s*\}", css_text):
        for sel in selectors.split(","):
            m = re.search(r"\.state-([a-z0-9_]+)", sel.strip())
            if m:
                css_colours[m.group(1)] = colour.lower()

    expected_coverage = {"accepted", "current_unaccepted", "needs_revision", "stale", "invalid", "unreviewed"}
    expected_work = {*SOURCE_WORK_STATES, "accepted", "parked", "unknown"}
    expected_report = {"ok", "needs_attention", "unavailable"}
    expected_uk = {"current", "stale", "missing"}
    expected_calque = {"reviewed", "stale", "pending"}

    cov_by_key = {item["key"]: item for item in js_states["COVERAGE_STATES"]}
    assert set(cov_by_key) == expected_coverage
    assert set(js_states["WORK_STATES"]) == expected_work
    assert set(js_states["REPORT_STATUSES"]) == expected_report
    uk_by_key = {item["key"]: item for item in js_states["UK_STATES"]}
    assert set(uk_by_key) == expected_uk
    assert set(js_states["UK_CALQUE_STATES"]) == expected_calque

    all_entries = [
        *cov_by_key.values(),
        *(v for k, v in js_states["WORK_STATES"].items() if k != "accepted"),
        *(v for k, v in js_states["REPORT_STATUSES"].items() if k != "ok"),
        *(v for k, v in uk_by_key.items() if k != "stale"),
        *(v for k, v in js_states["UK_CALQUE_STATES"].items() if k != "stale"),
    ]
    seen_colours: dict[str, str] = {}
    for item in all_entries:
        key = item.get("cssKey") or item["key"]
        label = item.get("label", "")
        sign = item.get("sign", "")
        colour = item.get("color", "").lower()
        assert label and "_" not in label, f"State {key!r} must have a plain English label, got {label!r}"
        assert sign, f"State {key!r} must have a sign beside its colour"
        assert css_colours.get(key) == colour, f"CSS colour for {key!r} ({css_colours.get(key)}) != JS ({colour})"
        assert colour not in seen_colours, f"States {seen_colours[colour]!r} and {key!r} share colour {colour}"
        seen_colours[colour] = key

    # Shared states across surfaces must carry the exact same name, sign, and colour.
    assert js_states["WORK_STATES"]["accepted"] == cov_by_key["accepted"]
    assert uk_by_key["stale"]["label"] == cov_by_key["stale"]["label"]
    assert uk_by_key["stale"]["color"].lower() == cov_by_key["stale"]["color"].lower()
    assert js_states["UK_CALQUE_STATES"]["stale"]["color"].lower() == cov_by_key["stale"]["color"].lower()

    # Server-rendered module detail metadata must stay in lockstep with JS coverage + work states.
    for key in expected_coverage | expected_work:
        expected = cov_by_key.get(key) or js_states["WORK_STATES"][key]
        assert local_api._PAGE_STATE_META.get(key) == (expected["sign"], expected["label"])


def test_retired_quality_and_enqueue_routes_return_404(tmp_path: Path) -> None:
    """Fail if retired legacy board, upgrade-plan, or translation enqueue routes still respond or stay indexed."""
    retired = (
        "/api/quality/board",
        "/api/quality/upgrade-plan",
        "/api/quality/upgrade-plan?target=5.0",
        "/api/translation/v2/enqueue?from_quality=done",
        "/api/translation/v2/enqueue?from_quality=invalid",
    )
    for route in retired:
        status, payload, _ = local_api.route_request(tmp_path, route)
        assert status == 404, f"Expected 404 for retired route {route}, got {status}"
        assert payload["error"] == "not_found"

    schema_paths = {entry["path"] for entry in local_api.build_api_schema()["endpoints"]}
    for path in ("/api/quality/board", "/api/quality/upgrade-plan", "/api/translation/v2/enqueue"):
        assert path not in schema_paths
        assert path not in local_api.CACHE_POLICY

