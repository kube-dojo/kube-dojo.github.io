"""Canonical local page inventory, route drift checks, and rendered fact contracts (#4735)."""
from __future__ import annotations

import ast
import importlib.util
import json
import re
import sqlite3
import subprocess
import sys
from dataclasses import dataclass
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

import pytest

REPO_ROOT = Path(__file__).resolve().parent.parent


def _load_local_api():
    module_path = REPO_ROOT / "scripts" / "local_api.py"
    spec = importlib.util.spec_from_file_location("local_api_page_list", module_path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


def _load_telemetry_store():
    module_path = REPO_ROOT / "scripts" / "telemetry_store.py"
    spec = importlib.util.spec_from_file_location("telemetry_store_page_list", module_path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


local_api = _load_local_api()
telemetry_store = _load_telemetry_store()


@dataclass(frozen=True)
class PageStates:
    normal: str
    empty: str
    partly_failed: str
    missing: str


@dataclass(frozen=True)
class PageKind:
    address: str
    route_match: str
    in_nav: bool
    nav_label: str | None
    reads: tuple[str, ...]
    checked_fact: str
    states: PageStates


@dataclass(frozen=True)
class PageRedirect:
    path: str
    status: int
    location: str
    kind: str


# Single authoritative list of all local KubeDojo HTML page kinds on main.
# Issue #4735 originally listed 8 kinds; /quality was retired into a 301 redirect
# to /, leaving these 7 page kinds plus 5 compatibility redirects.
LOCAL_PAGE_KINDS: tuple[PageKind, ...] = (
    PageKind(
        address="/",
        route_match="/",
        in_nav=True,
        nav_label="Coverage",
        reads=(
            "_content_coverage_report(include_activity=False)",
            "_landed_changes(refs/heads/main)",
            "quality.lesson_progress.lesson_progress",
        ),
        checked_fact="track name, lesson title, and lesson count rendered in .coverage-track and What comes next",
        states=PageStates(
            normal="tracks with lessons, recent weekly changes, and next lesson action",
            empty="no lessons or weekly changes ('No lesson changes landed this week.', 'No next lesson is listed.')",
            partly_failed="unreadable Git history, review records, or Daily Dojo registry shows explicit unavailability notices",
            missing="missing published course order reports next lesson cannot be picked",
        ),
    ),
    PageKind(
        address="/operations",
        route_match="/operations",
        in_nav=True,
        nav_label="Operations",
        reads=("/api/pipeline/leases", "/api/pipeline/v2/status"),
        checked_fact="active lease module_key, holder, expiry timestamp and pipeline total_modules count",
        states=PageStates(
            normal="active leases and pipeline status counts rendered side by side",
            empty="database exists with zero active leases ('No active leases in this snapshot.')",
            partly_failed="one endpoint fails (503/invalid) while the other section remains rendered",
            missing="missing .pipeline/v2.db renders 'Lease data unavailable' and 'Unavailable: HTTP 404'",
        ),
    ),
    PageKind(
        address="/artifacts",
        route_match="/artifacts",
        in_nav=True,
        nav_label="Artifacts",
        reads=("_get_artifacts_index (approved artifact dirs; ?include=research opt-in)",),
        checked_fact="artifact title, relative path, and total indexed artifact count",
        states=PageStates(
            normal="approved HTML and Markdown artifacts grouped by category plus Recently updated",
            empty="no artifacts in approved directories ('No artifacts found.')",
            partly_failed="deferred research or excluded docs hidden by default while valid artifacts render",
            missing="missing approved artifact directories skipped cleanly with HTTP 200",
        ),
    ),
    PageKind(
        address="/artifacts/<document>",
        route_match="/artifacts/",
        in_nav=False,
        nav_label=None,
        reads=("serve_artifact_file (approved .md, .html, ?raw=1, and static asset files)",),
        checked_fact="Markdown rendered heading/body, HTML shell iframe src/title, and byte-identical ?raw=1/asset payload",
        states=PageStates(
            normal="Markdown wrapper HTML, HTML iframe shell, or byte-identical raw document/asset",
            empty="empty approved .md/.html file renders shell or empty raw bytes under HTTP 200",
            partly_failed="excluded path, path traversal, or symlink loop rejected with HTTP 404 JSON",
            missing="nonexistent artifact returns HTTP 404 JSON {'error': 'not_found'}",
        ),
    ),
    PageKind(
        address="/uk",
        route_match="/uk",
        in_nav=True,
        nav_label="Translation",
        reads=("/api/uk/board",),
        checked_fact="headline current_pct, #uk-badge current/total ratio, track counts, and #last-updated freshness",
        states=PageStates(
            normal="per-track current/stale/missing counts with real observation timestamp",
            empty="zero English pages renders '0 / 0 current' and 'No tracks'",
            partly_failed="error payload or missing/unreadable generated_at renders 'Age unknown', never fresh; >24h renders stale",
            missing="missing UK pages counted under missing status and missing visitor file falls back to path order",
        ),
    ),
    PageKind(
        address="/quality/<module>",
        route_match="/quality/",
        in_nav=False,
        nav_label=None,
        reads=("_find_quality_board_module (_content_coverage_report)", "build_module_state"),
        checked_fact="module title, Acceptance recorded value, and Receipt status",
        states=PageStates(
            normal="known .md/.mdx module renders acceptance summary, blockers, and gates",
            empty="module with no blockers or active gates renders 'None recorded' and 'No active gates'",
            partly_failed="coverage unavailable while source file exists renders 200 with Acceptance recorded Unknown",
            missing="unknown module returns 404 HTML ('Curriculum page not found'); invalid key returns 400 JSON",
        ),
    ),
    PageKind(
        address="/telemetry",
        route_match="/telemetry",
        in_nav=True,
        nav_label="Build telemetry",
        reads=("/api/telemetry/module-builds?limit=100",),
        checked_fact="#mb-summary records_total, #mb-totals total_tokens, and #mb-runs run_id row",
        states=PageStates(
            normal="recorded module-build runs render summary, total-token card, and runs table",
            empty="zero recorded runs renders '0 module-build records' and 'no module-build records yet'",
            partly_failed="fetch/parse failure renders 'failed to load module builds: ...' in #mb-summary",
            missing="missing telemetry SQLite DB returns 0 records cleanly under HTTP 200",
        ),
    ),
)

LOCAL_PAGE_REDIRECTS: tuple[PageRedirect, ...] = (
    PageRedirect(path="/dashboard", status=301, location="/", kind="legacy_alias_redirect"),
    PageRedirect(path="/quality", status=301, location="/", kind="retired_page_redirect"),
    PageRedirect(path="/quality-board", status=301, location="/", kind="legacy_redirect"),
    PageRedirect(path="/operator", status=302, location="/operations#leases", kind="legacy_anchor_redirect"),
    PageRedirect(path="/pipeline", status=302, location="/operations#pipeline", kind="legacy_anchor_redirect"),
)

ARTIFACT_FILE_MODES: tuple[str, ...] = (
    "render_markdown_artifact_html",
    "render_html_artifact_shell",
    "raw_bytes",
)


def _extract_path_literals(test: ast.expr) -> list[str]:
    """Return every path literal matched in an `if path ...` condition."""
    if (
        isinstance(test, ast.Compare)
        and isinstance(test.left, ast.Name)
        and test.left.id == "path"
        and len(test.ops) == 1
        and len(test.comparators) == 1
    ):
        op = test.ops[0]
        comp = test.comparators[0]
        if isinstance(op, ast.Eq) and isinstance(comp, ast.Constant) and isinstance(comp.value, str):
            return [comp.value]
        if isinstance(op, ast.In) and isinstance(comp, (ast.Set, ast.Tuple, ast.List)):
            return [
                elt.value
                for elt in comp.elts
                if isinstance(elt, ast.Constant) and isinstance(elt.value, str)
            ]
    if (
        isinstance(test, ast.Call)
        and isinstance(test.func, ast.Attribute)
        and isinstance(test.func.value, ast.Name)
        and test.func.value.id == "path"
        and test.func.attr == "startswith"
        and len(test.args) == 1
        and isinstance(test.args[0], ast.Constant)
        and isinstance(test.args[0].value, str)
    ):
        return [test.args[0].value]
    if isinstance(test, ast.BoolOp):
        literals: list[str] = []
        for value in test.values:
            literals.extend(_extract_path_literals(value))
        return literals
    return []


def _iter_if_branches(stmts: list[ast.stmt]):
    for stmt in stmts:
        if isinstance(stmt, ast.If):
            yield stmt
            yield from _iter_if_branches(stmt.orelse)


def _branch_returns_redirect(branch: ast.If) -> bool:
    for node in ast.walk(ast.Module(body=branch.body, type_ignores=[])):
        if (
            isinstance(node, ast.Return)
            and isinstance(node.value, ast.Tuple)
            and node.value.elts
            and isinstance(node.value.elts[0], ast.Constant)
            and node.value.elts[0].value in (301, 302)
        ):
            return True
    return False


def _branch_returns_html(branch: ast.If) -> bool:
    for node in ast.walk(ast.Module(body=branch.body, type_ignores=[])):
        if isinstance(node, ast.Constant) and isinstance(node.value, str) and "text/html" in node.value:
            return True
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == "serve_artifact_file":
            return True
    return False


def extract_route_request_inventory(source: str) -> tuple[set[str], set[str]]:
    """Extract (page_routes, redirect_routes) from `def route_request` AST."""
    tree = ast.parse(source)
    route_fn = next(
        (node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == "route_request"),
        None,
    )
    assert route_fn is not None, "route_request not found in scripts/local_api.py"

    pages: set[str] = set()
    redirects: set[str] = set()
    for branch in _iter_if_branches(route_fn.body):
        literals = _extract_path_literals(branch.test)
        if not literals:
            if _branch_returns_html(branch) or _branch_returns_redirect(branch):
                raise AssertionError(f"Unsupported route_request condition at line {branch.lineno}")
            continue
        if literals == ["/static/"]:
            continue
        if _branch_returns_redirect(branch):
            redirects.update(literals)
            continue
        is_api_or_health = all(lit.startswith("/api/") or lit == "/healthz" for lit in literals)
        if is_api_or_health and not _branch_returns_html(branch):
            continue
        pages.update(literals)
    return pages, redirects


def extract_artifact_file_modes(source: str) -> set[str]:
    """Extract every HTTP 200 payload producer returned by `serve_artifact_file`."""
    tree = ast.parse(source)
    fn = next(
        (node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == "serve_artifact_file"),
        None,
    )
    assert fn is not None, "serve_artifact_file not found in scripts/local_api.py"

    modes: set[str] = set()
    for node in ast.walk(fn):
        if (
            isinstance(node, ast.Return)
            and isinstance(node.value, ast.Tuple)
            and len(node.value.elts) >= 2
            and isinstance(node.value.elts[0], ast.Constant)
            and node.value.elts[0].value == 200
        ):
            payload_expr = node.value.elts[1]
            if isinstance(payload_expr, ast.Call) and isinstance(payload_expr.func, ast.Name):
                modes.add(payload_expr.func.id)
            elif isinstance(payload_expr, ast.Name):
                modes.add(payload_expr.id)
            else:
                modes.add(ast.dump(payload_expr))
    return modes


def assert_inventory_matches_source(source: str, local_nav: tuple[tuple[str, str, str], ...]) -> None:
    """Compare LOCAL_PAGE_KINDS, LOCAL_PAGE_REDIRECTS, and ARTIFACT_FILE_MODES with source."""
    found_pages, found_redirects = extract_route_request_inventory(source)
    listed_pages = {entry.route_match for entry in LOCAL_PAGE_KINDS}
    listed_redirects = {entry.path for entry in LOCAL_PAGE_REDIRECTS}

    extra_pages = sorted(found_pages - listed_pages)
    missing_pages = sorted(listed_pages - found_pages)
    assert not extra_pages and not missing_pages, (
        f"route_request page drift: unregistered={extra_pages}, stale_listed={missing_pages}"
    )

    extra_redirects = sorted(found_redirects - listed_redirects)
    missing_redirects = sorted(listed_redirects - found_redirects)
    assert not extra_redirects and not missing_redirects, (
        f"route_request redirect drift: unregistered={extra_redirects}, stale_listed={missing_redirects}"
    )

    nav_by_href = {href: label for _, href, label in local_nav}
    expected_nav = {entry.address: entry.nav_label for entry in LOCAL_PAGE_KINDS if entry.in_nav}
    assert nav_by_href == expected_nav, f"navigation drift: actual={nav_by_href}, expected={expected_nav}"

    found_modes = extract_artifact_file_modes(source)
    listed_modes = set(ARTIFACT_FILE_MODES)
    extra_modes = sorted(found_modes - listed_modes)
    missing_modes = sorted(listed_modes - found_modes)
    assert not extra_modes and not missing_modes, (
        f"serve_artifact_file mode drift: unregistered={extra_modes}, stale_listed={missing_modes}"
    )


def test_page_list_matches_route_request_navigation_and_file_handler(tmp_path: Path) -> None:
    """Defect class: a local page, redirect, nav entry, or file handler mode is added without updating the page list."""
    source = (REPO_ROOT / "scripts" / "local_api.py").read_text(encoding="utf-8")
    assert_inventory_matches_source(source, local_api._LOCAL_NAV)

    # Every listed page kind declares reads, a checked fact, and all four states.
    for entry in LOCAL_PAGE_KINDS:
        assert entry.address and entry.route_match
        assert entry.reads
        assert entry.checked_fact
        assert entry.states.normal
        assert entry.states.empty
        assert entry.states.partly_failed
        assert entry.states.missing

    # Rendered top navigation on / matches the listed nav pages.
    status, body, content_type = local_api.route_request(tmp_path, "/")
    assert status == 200 and "text/html" in content_type
    nav_html = body.split('<nav class="topnav"', 1)[1].split("</nav>", 1)[0]
    pages_html = nav_html.split('<span class="nav-apps"', 1)[0]
    rendered_links = re.findall(r'class="navlink[^"]*" href="([^"]+)"[^>]*>([^<]+)</a>', pages_html)
    expected_links = [(entry.address, entry.nav_label) for entry in LOCAL_PAGE_KINDS if entry.in_nav]
    assert rendered_links == expected_links


def test_inventory_check_fails_when_unregistered_page_is_added() -> None:
    """Defect class: route inventory check silently accepts an unregistered page, nav link, or file mode."""
    source = (REPO_ROOT / "scripts" / "local_api.py").read_text(encoding="utf-8")

    # 1. Synthetic unregistered HTML route added to route_request must fail.
    injected_page = source.replace(
        '    if path == "/telemetry":',
        '    if path == "/unregistered-view":\n'
        '        return 200, "<html><body>extra</body></html>", "text/html; charset=utf-8"\n'
        '    if path == "/telemetry":',
        1,
    )
    assert injected_page != source
    with pytest.raises(AssertionError, match="/unregistered-view"):
        assert_inventory_matches_source(injected_page, local_api._LOCAL_NAV)

    # 2. Synthetic unregistered top-nav link must fail.
    extra_nav = (*local_api._LOCAL_NAV, ("extra", "/extra-nav", "Extra"))
    with pytest.raises(AssertionError, match="/extra-nav"):
        assert_inventory_matches_source(source, extra_nav)

    # 3. Synthetic unregistered 200 handler mode in serve_artifact_file must fail.
    injected_mode = source.replace(
        "    return 200, raw_bytes, content_type",
        '    if candidate.suffix.lower() == ".pdf":\n'
        '        return 200, render_pdf_shell(repo_root, candidate), "text/html; charset=utf-8"\n'
        "    return 200, raw_bytes, content_type",
        1,
    )
    assert injected_mode != source
    with pytest.raises(AssertionError, match="render_pdf_shell"):
        assert_inventory_matches_source(injected_mode, local_api._LOCAL_NAV)


def test_redirects_and_legacy_aliases_resolve_to_expected_targets(tmp_path: Path) -> None:
    """Defect class: legacy alias or compatibility redirect breaks status code or target location."""
    for redirect in LOCAL_PAGE_REDIRECTS:
        status, location, _ = local_api.route_request(tmp_path, redirect.path)
        assert (status, location) == (redirect.status, redirect.location), redirect.path
        # Query string must not break single-hop redirect resolution.
        status_q, location_q, _ = local_api.route_request(tmp_path, f"{redirect.path}?from=old")
        assert (status_q, location_q) == (redirect.status, redirect.location), f"{redirect.path}?from=old"


def test_missing_module_page_and_invalid_module_key_contracts(tmp_path: Path) -> None:
    """Defect class: missing module fails to return 404 HTML page or invalid key bypasses 400 validation."""
    status, body, content_type = local_api.route_request(tmp_path, "/quality/prerequisites/does-not-exist")
    assert status == 404
    assert "text/html" in content_type
    assert "Curriculum page not found" in body
    assert "prerequisites/does-not-exist" in body
    assert '<a href="/">' in body
    assert '<nav class="topnav"' in body

    bad_status, bad_payload, bad_ct = local_api.route_request(tmp_path, "/quality/../etc/passwd")
    assert bad_status == 400
    assert "application/json" in bad_ct
    assert bad_payload == {"error": "invalid_module_key"}


def test_artifact_document_frames_and_raw_byte_identity(tmp_path: Path) -> None:
    """Defect class: Markdown/HTML artifact frames drop shell markup or ?raw=1/assets mutate bytes."""
    md_path = tmp_path / "docs" / "audits" / "sample-note.md"
    md_path.parent.mkdir(parents=True, exist_ok=True)
    md_path.write_text("# Sample Audit Note\n\nFact line: `alpha-42`.\n", encoding="utf-8")

    raw_html_bytes = (
        b"<!doctype html>\r\n<!-- raw-byte-marker \xc2\xa7 -->\r\n"
        b"<html><head><title>Synthetic Frame</title></head>"
        b"<body><p>caf\xc3\xa9  exact  spaces</p></body></html>\r\n"
    )
    html_path = tmp_path / "docs" / "audits" / "synthetic-frame.html"
    html_path.write_bytes(raw_html_bytes)

    png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    png_path = tmp_path / "docs" / "audits" / "pixel.png"
    png_path.write_bytes(png_bytes)

    # 1. Markdown document wrapper frame
    st_md, body_md, ct_md = local_api.route_request(tmp_path, "/artifacts/docs/audits/sample-note.md")
    assert st_md == 200 and ct_md == "text/html; charset=utf-8"
    assert '<nav class="crumbs"' in body_md
    assert "Sample Audit Note" in body_md
    assert "alpha-42" in body_md
    assert '<span class="pill blue">Markdown</span>' in body_md

    # 2. HTML document wrapper frame (iframe shell)
    st_shell, body_shell, ct_shell = local_api.route_request(tmp_path, "/artifacts/docs/audits/synthetic-frame.html")
    assert st_shell == 200 and ct_shell == "text/html; charset=utf-8"
    assert 'class="artifact-shell"' in body_shell
    assert '<iframe class="artifact-frame"' in body_shell
    assert 'src="/artifacts/docs/audits/synthetic-frame.html?raw=1"' in body_shell
    assert "Synthetic Frame" in body_shell

    # 3. Raw HTML document delivered byte for byte
    st_raw, body_raw, ct_raw = local_api.route_request(tmp_path, "/artifacts/docs/audits/synthetic-frame.html?raw=1")
    assert st_raw == 200 and ct_raw == "text/html; charset=utf-8"
    assert isinstance(body_raw, bytes)
    assert body_raw == raw_html_bytes

    # 4. Raw binary asset delivered byte for byte
    st_png, body_png, ct_png = local_api.route_request(tmp_path, "/artifacts/docs/audits/pixel.png")
    assert st_png == 200 and ct_png == "image/png"
    assert body_png == png_bytes


# ---- Rendered fact verification for every page kind (AC-05) ----


def _write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


class _InlineScriptParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=False)
        self._in_inline_script = False
        self._buf: list[str] = []
        self.scripts: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.lower() == "script" and not any(k.lower() == "src" for k, _ in attrs):
            self._in_inline_script = True
            self._buf = []

    def handle_data(self, data: str) -> None:
        if self._in_inline_script:
            self._buf.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() == "script" and self._in_inline_script:
            body = "".join(self._buf)
            if body.strip():
                self.scripts.append(body)
            self._in_inline_script = False
            self._buf = []


def _extract_inline_scripts(html_doc: str) -> list[str]:
    parser = _InlineScriptParser()
    parser.feed(html_doc)
    parser.close()
    return parser.scripts


def _extract_script_srcs(html_doc: str) -> list[str]:
    return re.findall(r'<script[^>]*\bsrc="([^"]+)"', html_doc)


def _run_node(js_code: str, payload: dict[str, Any]) -> dict[str, Any]:
    proc = subprocess.run(
        ["node", "-e", js_code],
        input=json.dumps(payload),
        capture_output=True,
        text=True,
        check=False,
        timeout=20,
    )
    assert proc.returncode == 0, f"node failed ({proc.returncode}):\n{proc.stderr}"
    return json.loads(proc.stdout)


def _render_operations_dom(ops_html: str, responses: dict[str, tuple[int, Any]]) -> dict[str, str]:
    scripts = []
    for src in _extract_script_srcs(ops_html):
        st, raw, _ = local_api.route_request(REPO_ROOT, src)
        assert st == 200, src
        scripts.append(raw.decode("utf-8"))

    runner = r"""
const fs = require('node:fs');
const vm = require('node:vm');
const input = JSON.parse(fs.readFileSync(0, 'utf8'));

class El {
  constructor(tag = '') { this.tag = tag; this.children = []; this.style = {}; this.events = {}; this.attributes = {}; this.dataset = {}; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; this._text = ''; }
  addEventListener(name, fn) { this.events[name] = fn; }
  setAttribute(name, value) { this.attributes[name] = value; }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return (this._text || '') + this.children.map(c => c.textContent).join(' '); }
}

const ids = ['monitor-refresh', 'leases-body', 'leases-time', 'pipeline-body', 'pipeline-time'];
const nodes = Object.fromEntries(ids.map(id => [id, new El()]));
const ctx = {
  document: { getElementById: id => nodes[id], createElement: tag => new El(tag) },
  fetch: async (url) => {
    const [status, body] = input.responses[url] || [404, { error: 'not_found' }];
    return { ok: status >= 200 && status < 300, status, json: async () => body };
  },
  setInterval() {},
  Date,
};
for (const s of input.scripts) vm.runInNewContext(s, ctx);
(async () => {
  for (let i = 0; i < 6; i++) await new Promise(setImmediate);
  console.log(JSON.stringify({
    leases: nodes['leases-body'].textContent,
    pipeline: nodes['pipeline-body'].textContent,
    leasesTime: nodes['leases-time'].textContent,
    pipelineTime: nodes['pipeline-time'].textContent,
  }));
})();
"""
    return _run_node(runner, {"scripts": scripts, "responses": responses})


def _render_uk_dom(uk_html: str, responses: dict[str, tuple[int, Any]]) -> dict[str, Any]:
    helper_st, helper_bytes, _ = local_api.route_request(REPO_ROOT, "/static/content-coverage.js")
    assert helper_st == 200
    scripts = _extract_inline_scripts(uk_html)

    runner = r"""
const fs = require('node:fs');
const vm = require('node:vm');
const input = JSON.parse(fs.readFileSync(0, 'utf8'));

class ClassList {
  constructor() { this.set = new Set(); }
  add(c) { this.set.add(c); }
  remove(c) { this.set.delete(c); }
  toggle(c, force) {
    if (force === undefined) {
      if (this.set.has(c)) { this.set.delete(c); return false; }
      this.set.add(c); return true;
    }
    if (force) this.set.add(c); else this.set.delete(c);
    return Boolean(force);
  }
  contains(c) { return this.set.has(c); }
}

class El {
  constructor() { this.dataset = {}; this.classList = new ClassList(); this.textContent = ''; this.innerHTML = ''; this.style = {}; this.events = {}; }
  addEventListener(name, fn) { this.events[name] = fn; }
  querySelectorAll() { return []; }
}

const nodes = { '#uk-board': new El(), '#uk-badge': new El(), '#last-updated': new El(), '#refresh': new El() };
const ctx = {
  window: null,
  document: {
    querySelector: sel => nodes[sel] || null,
    querySelectorAll: () => [],
    createElement: () => ({
      _t: '',
      set textContent(v) { this._t = String(v); },
      get innerHTML() { return this._t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); },
    }),
  },
  fetch: async (url) => {
    const [status, body] = input.responses[url] || [404, { error: 'not_found' }];
    return { ok: status >= 200 && status < 300, status, json: async () => body };
  },
  setInterval() {},
  console: { error() {} },
  Date,
};
ctx.window = ctx;
vm.runInNewContext(input.helperJs, ctx);
for (const s of input.scripts) vm.runInNewContext(s, ctx);
(async () => {
  for (let i = 0; i < 6; i++) await new Promise(setImmediate);
  console.log(JSON.stringify({
    badge: nodes['#uk-badge'].textContent,
    board: nodes['#uk-board'].innerHTML,
    lastUpdated: nodes['#last-updated'].textContent,
    pollTs: nodes['#last-updated'].dataset.pollTs ?? null,
    ageUnknown: nodes['#last-updated'].classList.contains('poll-age-unknown'),
  }));
})();
"""
    return _run_node(runner, {"helperJs": helper_bytes.decode("utf-8"), "scripts": scripts, "responses": responses})


def _render_telemetry_dom(
    tel_html: str,
    responses: dict[str, tuple[int, Any]],
    *,
    fail_fetch: bool = False,
) -> dict[str, str]:
    scripts = _extract_inline_scripts(tel_html)
    runner = r"""
const fs = require('node:fs');
const vm = require('node:vm');
const input = JSON.parse(fs.readFileSync(0, 'utf8'));

class El {
  constructor(tag = '') { this.tag = tag; this.children = []; this.className = ''; this._text = ''; }
  appendChild(node) { this.children.push(node); return node; }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map(c => c.textContent).join(' | '); }
}

const nodes = { 'mb-summary': new El('div'), 'mb-totals': new El('div'), 'mb-runs': new El('div') };
const ctx = {
  document: { getElementById: id => nodes[id], createElement: tag => new El(tag) },
  fetch: async (url) => {
    if (input.failFetch) throw new Error('network down');
    const [status, body] = input.responses[url] || [404, { error: 'not_found' }];
    return { ok: status >= 200 && status < 300, status, json: async () => body };
  },
};
for (const s of input.scripts) vm.runInNewContext(s, ctx);
(async () => {
  for (let i = 0; i < 6; i++) await new Promise(setImmediate);
  console.log(JSON.stringify({
    summary: nodes['mb-summary'].textContent,
    totals: nodes['mb-totals'].textContent,
    runs: nodes['mb-runs'].textContent,
  }));
})();
"""
    return _run_node(runner, {"scripts": scripts, "responses": responses, "failFetch": fail_fetch})


def _seed_v2_db(repo_root: Path, *, lease_expires_at: int = 1_800_000_000) -> None:
    db_path = repo_root / ".pipeline" / "v2.db"
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path)
    conn.executescript(
        """
        CREATE TABLE jobs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            module_key TEXT,
            phase TEXT,
            queue_state TEXT,
            model TEXT,
            priority INTEGER,
            leased_by TEXT,
            lease_id TEXT,
            leased_at INTEGER,
            lease_expires_at INTEGER
        );
        CREATE TABLE events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            module_key TEXT,
            type TEXT,
            payload_json TEXT,
            at INTEGER
        );
        """
    )
    conn.execute(
        "INSERT INTO jobs (module_key, phase, queue_state, model, priority, leased_by, lease_id, leased_at, lease_expires_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ("linux/module-1.1-kernel", "review", "leased", "codex", 1, "worker-alpha", "lease-1", 1_700_000_000, lease_expires_at),
    )
    conn.execute(
        "INSERT INTO jobs (module_key, phase, queue_state, model, priority) VALUES (?, ?, ?, ?, ?)",
        ("linux/module-1.2-systemd", "write", "completed", "codex", 1),
    )
    conn.execute(
        "INSERT INTO jobs (module_key, phase, queue_state, model, priority) VALUES (?, ?, ?, ?, ?)",
        ("linux/module-1.3-files", "write", "pending", "codex", 1),
    )
    conn.commit()
    conn.close()


def _seed_common_repo(repo_root: Path) -> None:
    _write(
        repo_root / "src" / "content" / "docs" / "linux" / "module-1.1-kernel.md",
        "---\ntitle: \"Kernel Architecture Truth\"\n---\n\n# Kernel Architecture Truth\n\nBody text.\n",
    )
    _write(
        repo_root / "src" / "content" / "docs" / "uk" / "linux" / "module-1.1-kernel.md",
        "---\ntitle: \"Архітектура ядра\"\n---\n\n# Архітектура ядра\n\nОсновний текст модуля для перевірки.\n",
    )
    _write(
        repo_root / "src" / "content" / "docs" / "linux" / "module-1.2-systemd.md",
        "---\ntitle: \"Systemd Units Truth\"\n---\n\n# Systemd Units Truth\n\nSecond lesson.\n",
    )
    _write(repo_root / "src" / "data" / "daily" / "registry.ts", "// empty daily pack registry\n")
    _write(
        repo_root / "astro.config.mjs",
        "export default {\n  sidebar: [\n    { autogenerate: { directory: 'linux' } },\n  ],\n};\n",
    )
    _write(
        repo_root / "docs" / "content-upgrade" / "page-reviews.json",
        json.dumps({"schema": "kubedojo.page_reviews.v1", "pages": [], "work": []}),
    )
    _write(
        repo_root / "docs" / "content-upgrade" / "execution-plan.md",
        "| 1 | linux | pending |\n",
    )
    _write(
        repo_root / "docs" / "audits" / "fact-audit.md",
        "# Artifact Fact Title\n\nVerified body token `artifact-token-99`.\n",
    )
    _write(
        repo_root / "docs" / "audits" / "fact-frame.html",
        "<!doctype html><title>Frame Fact Title</title><p>Frame body 77</p>",
    )
    _seed_v2_db(repo_root)
    telemetry_store.upsert_run(
        repo_root,
        {
            "run_id": "run-fact-42",
            "track": "k8s",
            "slug": "cka-pods",
            "swarm_used": False,
            "swarm_note": "solo run",
            "source": "finalize_module",
            "participants": [
                {
                    "role": "writer",
                    "agent": "codex",
                    "model": "gpt-6.2-sol",
                    "prompt_tokens": 1200,
                    "response_tokens": 345,
                    "total_tokens": 1545,
                    "token_source": "usage_log",
                    "cost_usd_est": 0.1234,
                }
            ],
        },
    )


def _format_js_datetime(epoch_sec: int) -> str:
    runner = (
        "const fs = require('node:fs'), vm = require('node:vm');"
        "const input = JSON.parse(fs.readFileSync(0, 'utf8'));"
        "const ctx = vm.createContext({ Date });"
        "vm.runInContext(input.helper, ctx);"
        "const formatted = vm.runInContext(`formatDateTimeWithZone(new Date(${input.epoch} * 1000))`, ctx);"
        "console.log(JSON.stringify({ formatted }));"
    )
    helper = (REPO_ROOT / "static" / "content-coverage.js").read_text(encoding="utf-8")
    return _run_node(runner, {"helper": helper, "epoch": epoch_sec})["formatted"]


def assert_page_fact(address: str, rendered: Any, backing: dict[str, Any]) -> None:
    """Compare one concrete shown fact for `address` against its backing data."""
    if address == "/":
        expected_title = backing["first_lesson_title"]
        expected_count = backing["lesson_count"]
        assert expected_title in rendered, f"/ missing lesson title {expected_title!r}"
        assert f"<strong>{expected_count:,}</strong><span>Lessons</span>" in rendered, (
            f"/ missing lesson count {expected_count}"
        )
        return
    if address == "/operations":
        lease = backing["leases"]["active"][0]
        expected_expiry = _format_js_datetime(lease["lease_expires_at"])
        assert lease["module_key"] in rendered["leases"], "missing active lease module_key"
        assert expected_expiry in rendered["leases"], f"wrong or missing lease expiry {expected_expiry!r}"
        total_modules = backing["pipeline"]["total_modules"]
        assert f"{total_modules} modules in the pipeline snapshot" in rendered["pipeline"], (
            f"wrong or missing pipeline total_modules={total_modules}"
        )
        return
    if address == "/artifacts":
        item = backing["artifact"]
        assert item["title"] in rendered, f"/artifacts missing title {item['title']!r}"
        assert item["path"] in rendered, f"/artifacts missing path {item['path']!r}"
        return
    if address == "/artifacts/<document>":
        assert backing["md_heading"] in rendered["md_html"], "Markdown frame missing heading"
        assert backing["raw_href"] in rendered["shell_html"], "HTML frame missing ?raw=1 iframe src"
        assert rendered["raw_bytes"] == backing["expected_raw_bytes"], "raw document bytes do not match disk"
        return
    if address == "/uk":
        totals = backing["board"]["totals"]
        expected_badge = f"{totals['current']} / {totals['total']} current"
        assert expected_badge in rendered["badge"], f"/uk badge mismatch: expected {expected_badge!r}, got {rendered['badge']!r}"
        assert f"<span>{totals['current_pct']}%</span> current" in rendered["board"], "/uk headline pct mismatch"
        return
    if address == "/quality/<module>":
        assert backing["title"] in rendered, f"/quality/<module> missing title {backing['title']!r}"
        expected_acc = "Yes" if backing["acceptance_recorded"] else "No"
        assert (
            f'<span class="module-kv-label">Acceptance recorded</span>'
            f'<span class="module-kv-value">{expected_acc}</span>'
        ) in rendered, f"/quality/<module> Acceptance recorded mismatch (expected {expected_acc})"
        assert (
            f'<span class="module-kv-label">Receipt</span>'
            f'<span class="module-kv-value">{backing["receipt_status"]}</span>'
        ) in rendered, "/quality/<module> Receipt status mismatch"
        return
    if address == "/telemetry":
        payload = backing["telemetry"]
        assert f"{payload['records_total']} module-build records" in rendered["summary"], "telemetry records_total mismatch"
        assert f"total tok | {payload['totals']['total_tokens']}" in rendered["totals"], "telemetry total_tokens mismatch"
        assert payload["runs"][0]["run_id"] in rendered["runs"], "telemetry run_id missing from table"
        return
    raise AssertionError(f"Unhandled page kind in assert_page_fact: {address}")


def _build_page_observation(repo_root: Path, address: str) -> tuple[int, Any, dict[str, Any]]:
    if address == "/":
        st, body, _ = local_api.route_request(repo_root, "/")
        report = local_api._content_coverage_report(repo_root, include_activity=False)
        pages = [p for p in report.get("pages", ()) if p.get("locale") == "en"]
        return st, body, {"first_lesson_title": pages[0]["title"], "lesson_count": len(pages)}
    if address == "/operations":
        st, html_doc, _ = local_api.route_request(repo_root, "/operations")
        leases_st, leases_data, _ = local_api.route_request(repo_root, "/api/pipeline/leases")
        pipe_st, pipe_data, _ = local_api.route_request(repo_root, "/api/pipeline/v2/status")
        assert leases_st == 200 and pipe_st == 200
        dom = _render_operations_dom(
            html_doc,
            {"/api/pipeline/leases": (leases_st, leases_data), "/api/pipeline/v2/status": (pipe_st, pipe_data)},
        )
        return st, dom, {"leases": leases_data, "pipeline": pipe_data}
    if address == "/artifacts":
        st, body, _ = local_api.route_request(repo_root, "/artifacts")
        api_st, index, _ = local_api.route_request(repo_root, "/api/artifacts")
        assert api_st == 200
        first_item = next(item for items in index.values() for item in items if item["path"] == "docs/audits/fact-audit.md")
        return st, body, {"artifact": first_item}
    if address == "/artifacts/<document>":
        st_md, md_html, _ = local_api.route_request(repo_root, "/artifacts/docs/audits/fact-audit.md")
        st_shell, shell_html, _ = local_api.route_request(repo_root, "/artifacts/docs/audits/fact-frame.html")
        st_raw, raw_bytes, _ = local_api.route_request(repo_root, "/artifacts/docs/audits/fact-frame.html?raw=1")
        assert st_md == 200 and st_shell == 200 and st_raw == 200
        disk_bytes = (repo_root / "docs" / "audits" / "fact-frame.html").read_bytes()
        return (
            200,
            {"md_html": md_html, "shell_html": shell_html, "raw_bytes": raw_bytes},
            {
                "md_heading": "Artifact Fact Title",
                "raw_href": "/artifacts/docs/audits/fact-frame.html?raw=1",
                "expected_raw_bytes": disk_bytes,
            },
        )
    if address == "/uk":
        st, html_doc, _ = local_api.route_request(repo_root, "/uk")
        api_st, board, _ = local_api.route_request(repo_root, "/api/uk/board")
        assert api_st == 200
        dom = _render_uk_dom(html_doc, {"/api/uk/board": (api_st, board)})
        return st, dom, {"board": board}
    if address == "/quality/<module>":
        st, body, _ = local_api.route_request(repo_root, "/quality/linux/module-1.1-kernel")
        report = local_api._content_coverage_report(repo_root, include_activity=False)
        page = next(p for p in report["pages"] if p["path"] == "linux/module-1.1-kernel.md")
        return st, body, {
            "title": page["title"],
            "acceptance_recorded": bool(page.get("acceptance_recorded")),
            "receipt_status": str(page.get("receipt_status") or "missing"),
        }
    if address == "/telemetry":
        st, html_doc, _ = local_api.route_request(repo_root, "/telemetry")
        api_st, payload, _ = local_api.route_request(repo_root, "/api/telemetry/module-builds?limit=100")
        assert api_st == 200
        dom = _render_telemetry_dom(html_doc, {"/api/telemetry/module-builds?limit=100": (api_st, payload)})
        return st, dom, {"telemetry": payload}
    raise AssertionError(f"Unhandled page kind: {address}")


@pytest.mark.parametrize("page_kind", LOCAL_PAGE_KINDS, ids=lambda p: p.address)
def test_every_page_kind_shows_exact_backing_fact(tmp_path: Path, page_kind: PageKind) -> None:
    """Defect class: rendered local page disagrees with its backing data while returning HTTP 200."""
    _seed_common_repo(tmp_path)
    status, rendered, backing = _build_page_observation(tmp_path, page_kind.address)
    assert status == 200
    assert_page_fact(page_kind.address, rendered, backing)


@pytest.mark.parametrize("page_kind", LOCAL_PAGE_KINDS, ids=lambda p: p.address)
def test_wrong_fact_under_http_200_fails_for_every_page_kind(
    tmp_path: Path, monkeypatch, page_kind: PageKind
) -> None:
    """Defect class: wrong displayed fact under HTTP 200 slips past a status-only page check."""
    _seed_common_repo(tmp_path)
    status, rendered, backing = _build_page_observation(tmp_path, page_kind.address)
    assert status == 200

    # Tamper the producer/API response so HTTP 200 actually renders a wrong fact,
    # then verify assert_page_fact rejects it against the real backing data.
    if page_kind.address == "/":
        orig_report = local_api._content_coverage_report
        def _tampered_report(*args, **kwargs):
            rep = json.loads(json.dumps(orig_report(*args, **kwargs)))
            rep["pages"] = [p for p in rep.get("pages", []) if p.get("locale") != "en"]
            return rep
        monkeypatch.setattr(local_api, "_content_coverage_report", _tampered_report)
        st, tampered_html, _ = local_api.route_request(tmp_path, "/")
        assert st == 200
        with pytest.raises(AssertionError):
            assert_page_fact(page_kind.address, tampered_html, backing)
    elif page_kind.address == "/operations":
        # Wrong lease expiry under HTTP 200 (explicit #4735 fault class).
        wrong_leases = json.loads(json.dumps(backing["leases"]))
        wrong_leases["active"][0]["lease_expires_at"] += 86400
        _, html_doc, _ = local_api.route_request(tmp_path, "/operations")
        tampered = _render_operations_dom(
            html_doc,
            {"/api/pipeline/leases": (200, wrong_leases), "/api/pipeline/v2/status": (200, backing["pipeline"])},
        )
        with pytest.raises(AssertionError):
            assert_page_fact(page_kind.address, tampered, backing)
    elif page_kind.address == "/artifacts":
        orig_get_index = local_api._get_artifacts_index
        def _tampered_index(*args, **kwargs):
            idx = json.loads(json.dumps(orig_get_index(*args, **kwargs)))
            for items in idx.values():
                for item in items:
                    if item.get("path") == backing["artifact"]["path"]:
                        item["title"] = "Wrong Artifact Title"
                        item["path"] = "docs/audits/wrong-path.md"
                        item["url"] = "/artifacts/docs/audits/wrong-path.md"
            return idx
        monkeypatch.setattr(local_api, "_get_artifacts_index", _tampered_index)
        st, tampered_html, _ = local_api.route_request(tmp_path, "/artifacts")
        assert st == 200
        with pytest.raises(AssertionError):
            assert_page_fact(page_kind.address, tampered_html, backing)
    elif page_kind.address == "/artifacts/<document>":
        orig_serve = local_api.serve_artifact_file
        def _tampered_serve(repo_root, rel_path, query=None):
            st, body, ct = orig_serve(repo_root, rel_path, query)
            if query and query.get("raw") == ["1"] and isinstance(body, bytes):
                return st, body + b"x", ct
            return st, body, ct
        monkeypatch.setattr(local_api, "serve_artifact_file", _tampered_serve)
        st_raw, tampered_raw, _ = local_api.route_request(tmp_path, "/artifacts/docs/audits/fact-frame.html?raw=1")
        assert st_raw == 200
        tampered = {**rendered, "raw_bytes": tampered_raw}
        with pytest.raises(AssertionError):
            assert_page_fact(page_kind.address, tampered, backing)
    elif page_kind.address == "/uk":
        wrong_board = json.loads(json.dumps(backing["board"]))
        wrong_board["totals"]["current"] += 99
        _, html_doc, _ = local_api.route_request(tmp_path, "/uk")
        tampered = _render_uk_dom(html_doc, {"/api/uk/board": (200, wrong_board)})
        with pytest.raises(AssertionError):
            assert_page_fact(page_kind.address, tampered, backing)
    elif page_kind.address == "/quality/<module>":
        orig_find = local_api._find_quality_board_module
        def _tampered_find(repo_root, module_key):
            mod = json.loads(json.dumps(orig_find(repo_root, module_key)))
            mod["acceptance_recorded"] = not bool(mod.get("acceptance_recorded"))
            return mod
        monkeypatch.setattr(local_api, "_find_quality_board_module", _tampered_find)
        st, tampered_html, _ = local_api.route_request(tmp_path, "/quality/linux/module-1.1-kernel")
        assert st == 200
        with pytest.raises(AssertionError):
            assert_page_fact(page_kind.address, tampered_html, backing)
    elif page_kind.address == "/telemetry":
        # Mismatched token total under HTTP 200 (explicit #4735 fault class).
        wrong_tel = json.loads(json.dumps(backing["telemetry"]))
        wrong_tel["totals"]["total_tokens"] += 9999
        _, html_doc, _ = local_api.route_request(tmp_path, "/telemetry")
        tampered = _render_telemetry_dom(html_doc, {"/api/telemetry/module-builds?limit=100": (200, wrong_tel)})
        with pytest.raises(AssertionError):
            assert_page_fact(page_kind.address, tampered, backing)
    else:
        raise AssertionError(f"Unhandled page kind: {page_kind.address}")


def test_declared_empty_and_partly_failed_states_render_honestly(tmp_path: Path, monkeypatch) -> None:
    """Defect class: empty, missing, or partly failed backing sources crash or pretend to be healthy."""
    # Partly-failed/missing repo for /: missing ledger, practice registry, and course order
    st_home, body_home, _ = local_api.route_request(tmp_path, "/")
    assert st_home == 200
    assert "review records are unavailable" in body_home
    assert "Daily Dojo registry could not be read" in body_home

    # True empty lesson list for / (valid empty ledger, hub-only docs, registry, and course order)
    empty_home_root = tmp_path / "empty-home"
    _write(empty_home_root / "src" / "content" / "docs" / "linux" / "index.md", "---\ntitle: Linux\n---\n")
    _write(empty_home_root / "docs" / "content-upgrade" / "page-reviews.json", json.dumps({"schema": "kubedojo.page_reviews.v1", "pages": [], "work": []}))
    _write(empty_home_root / "src" / "data" / "daily" / "registry.ts", "// empty\n")
    _write(empty_home_root / "astro.config.mjs", "export default {\n  sidebar: [\n    { autogenerate: { directory: 'linux' } },\n  ],\n};\n")
    _write(empty_home_root / "docs" / "content-upgrade" / "execution-plan.md", "| 1 | linux | pending |\n")
    monkeypatch.setattr(local_api, "_landed_changes", lambda *_args, **_kwargs: [])
    st_empty_home, body_empty_home, _ = local_api.route_request(empty_home_root, "/")
    assert st_empty_home == 200
    assert "No next lesson is listed." in body_empty_home
    assert "No lesson changes landed this week." in body_empty_home

    st_art, body_art, _ = local_api.route_request(tmp_path, "/artifacts")
    assert st_art == 200 and "No artifacts found." in body_art

    st_uk, uk_html, _ = local_api.route_request(tmp_path, "/uk")
    uk_api_st, uk_empty, _ = local_api.route_request(tmp_path, "/api/uk/board")
    assert st_uk == 200 and uk_api_st == 200
    uk_dom = _render_uk_dom(uk_html, {"/api/uk/board": (200, uk_empty)})
    assert "0 / 0 current" in uk_dom["badge"] and "No tracks" in uk_dom["board"]

    st_tel, tel_html, _ = local_api.route_request(tmp_path, "/telemetry")
    tel_api_st, tel_empty, _ = local_api.route_request(tmp_path, "/api/telemetry/module-builds?limit=100")
    assert st_tel == 200 and tel_api_st == 200
    tel_dom = _render_telemetry_dom(tel_html, {"/api/telemetry/module-builds?limit=100": (200, tel_empty)})
    assert "0 module-build records" in tel_dom["summary"]
    assert "no module-build records yet" in tel_dom["runs"]
    tel_err = _render_telemetry_dom(tel_html, {}, fail_fetch=True)
    assert "failed to load module builds:" in tel_err["summary"]

    # Operations missing DB vs empty (zero active leases) vs partly failed
    st_ops, ops_html, _ = local_api.route_request(tmp_path, "/operations")
    assert st_ops == 200
    leases_st, leases_missing, _ = local_api.route_request(tmp_path, "/api/pipeline/leases")
    pipe_st, pipe_missing, _ = local_api.route_request(tmp_path, "/api/pipeline/v2/status")
    assert leases_st == 200 and pipe_st == 404
    ops_missing = _render_operations_dom(
        ops_html,
        {"/api/pipeline/leases": (leases_st, leases_missing), "/api/pipeline/v2/status": (pipe_st, pipe_missing)},
    )
    assert "Lease data unavailable" in ops_missing["leases"]
    assert "Unavailable: HTTP 404" in ops_missing["pipeline"]

    _seed_v2_db(tmp_path)
    leases_ok_st, leases_ok, _ = local_api.route_request(tmp_path, "/api/pipeline/leases")
    assert leases_ok_st == 200
    ops_empty = _render_operations_dom(
        ops_html,
        {
            "/api/pipeline/leases": (200, {**leases_ok, "count": 0, "active": []}),
            "/api/pipeline/v2/status": (200, {"total_modules": 0, "counts": {"pending": 0}}),
        },
    )
    assert "No active leases in this snapshot." in ops_empty["leases"]

    ops_partial = _render_operations_dom(
        ops_html,
        {"/api/pipeline/leases": (200, leases_ok), "/api/pipeline/v2/status": (503, {"error": "down"})},
    )
    assert "linux/module-1.1-kernel" in ops_partial["leases"]
    assert "Unavailable: HTTP 503" in ops_partial["pipeline"]

    # /quality/<module> empty state (no blockers or active gates) and partly failed
    _write(
        tmp_path / "src" / "content" / "docs" / "linux" / "module-1.1-kernel.md",
        "---\ntitle: \"Kernel Fallback\"\n---\n\nBody.\n",
    )
    orig_find_mod = local_api._find_quality_board_module
    orig_build_mod_state = local_api.build_module_state
    monkeypatch.setattr(
        local_api,
        "_find_quality_board_module",
        lambda root, key: {**(orig_find_mod(root, key) or {}), "title": "Clean Module", "reasons": []},
    )
    monkeypatch.setattr(
        local_api,
        "build_module_state",
        lambda root, key: {**orig_build_mod_state(root, key), "diagnostics": []},
    )
    st_mod_empty, body_mod_empty, _ = local_api.route_request(tmp_path, "/quality/linux/module-1.1-kernel")
    assert st_mod_empty == 200
    assert "None recorded" in body_mod_empty
    assert "No active gates" in body_mod_empty
    monkeypatch.undo()

    monkeypatch.setattr(
        local_api,
        "_content_coverage_report",
        lambda *_args, **_kwargs: {"status": "unavailable", "errors": ["ledger unreadable"], "pages": []},
    )
    st_mod, body_mod, _ = local_api.route_request(tmp_path, "/quality/linux/module-1.1-kernel")
    assert st_mod == 200
    assert "Kernel Fallback" in body_mod
    assert '<span class="module-kv-label">Acceptance recorded</span><span class="module-kv-value">Unknown</span>' in body_mod
    assert "ledger unreadable" in body_mod
