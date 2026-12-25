from __future__ import annotations

import importlib.util
import json
import re
import sqlite3
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parent.parent


def _load_module():
    module_path = REPO_ROOT / "scripts" / "local_api.py"
    spec = importlib.util.spec_from_file_location("local_api_poll_stale", module_path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


def _load_ui_fragments():
    module_path = REPO_ROOT / "scripts" / "local_api" / "routes" / "ui_fragments.py"
    spec = importlib.util.spec_from_file_location("ui_fragments_poll_stale", module_path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


def _set_poll_ts_body(script: str) -> str:
    match = re.search(
        r"window\.setPollTs = function setPollTs\(el, payload\) \{.*?\n  \};",
        script,
        re.DOTALL,
    )
    assert match is not None
    return match.group(0)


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


def _run_node(js_code: str, env_payload: dict) -> dict:
    proc = subprocess.run(
        ["node", "-e", js_code],
        input=json.dumps(env_payload),
        capture_output=True,
        text=True,
        check=False,
        timeout=20,
    )
    assert proc.returncode == 0, f"node failed ({proc.returncode}):\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"
    return json.loads(proc.stdout)


local_api = _load_module()
ui_fragments = _load_ui_fragments()


POLL_PAGES = ("/uk",)

SET_POLL_TS_CALL_SITES = (
    ("/uk", "setPollTs($('#last-updated'), board)"),
)


def test_poll_stale_script_marks_elements_older_than_24h() -> None:
    """Defect class: poll-stale script drops the 24-hour staleness threshold or setPollTs hook."""
    script = ui_fragments.render_poll_stale_script()
    assert "setPollTs" in script
    assert "poll-stale" in script
    assert "24 * 60 * 60 * 1000" in script


def test_set_poll_ts_toggles_stale_immediately() -> None:
    """Defect class: setPollTs clears poll-stale unconditionally instead of toggling on age."""
    script = ui_fragments.render_poll_stale_script()
    body = _set_poll_ts_body(script)
    assert "STALE_MS" in body
    assert 'classList.toggle("poll-stale", stale)' in body
    assert "classList.remove" not in body


def test_set_poll_ts_reapplies_stale_for_old_cached_timestamp() -> None:
    """Defect class: stale cached refresh clears poll-stale before data becomes fresh."""
    script = ui_fragments.render_poll_stale_script()
    body = _set_poll_ts_body(script)
    assert "Date.now() - tsMs > STALE_MS" in body
    assert "el.dataset.pollTs" in body
    assert 'classList.toggle("poll-stale", stale)' in body


def test_auto_refresh_pages_include_poll_stale_assets(tmp_path: Path) -> None:
    """Defect class: polling page omits poll-stale CSS or freshness script."""
    for route in POLL_PAGES:
        status, body, content_type = local_api.route_request(tmp_path, route)
        assert status == 200, route
        assert "text/html" in content_type, route
        assert ".poll-stale" in body, route
        assert ".poll-age-unknown" in body, route
        assert "setPollTs" in body, route
        assert "markStalePolls" in body, route


@pytest.mark.parametrize("route,needle", SET_POLL_TS_CALL_SITES)
def test_auto_refresh_page_wires_set_poll_ts_in_refresh_handler(
    tmp_path: Path, route: str, needle: str
) -> None:
    """Defect class: polling page forgets to feed refreshed payload into setPollTs."""
    status, body, _ = local_api.route_request(tmp_path, route)
    assert status == 200, route
    assert needle in body, route


def test_missing_or_unreadable_observation_time_shows_age_unknown_never_fresh(tmp_path: Path) -> None:
    """Defect class: missing or unreadable observation time falls back to Date.now() and looks fresh."""
    script_html = ui_fragments.render_poll_stale_script()
    inline_script = _extract_inline_scripts(script_html)[0]

    status, uk_html, _ = local_api.route_request(tmp_path, "/uk")
    assert status == 200
    uk_scripts = _extract_inline_scripts(uk_html)
    helper_status, helper_bytes, _ = local_api.route_request(REPO_ROOT, "/static/content-coverage.js")
    assert helper_status == 200

    node_runner = r"""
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
  toArray() { return [...this.set].sort(); }
}

class FakeEl {
  constructor(id = '') {
    this.id = id;
    this.dataset = {};
    this.classList = new ClassList();
    this.textContent = '';
    this.innerHTML = '';
    this.style = {};
    this.events = {};
  }
  addEventListener(name, fn) { this.events[name] = fn; }
  querySelectorAll() { return []; }
}

const FIXED_NOW = 1700100000000; // 2023-11-16T02:00:00Z
const RealDate = Date;
class FixedDate extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(FIXED_NOW);
    else super(...args);
  }
  static now() { return FIXED_NOW; }
}

// 1. Direct setPollTs contract checks
const directEl = new FakeEl('direct');
const directCtx = {
  window: {},
  document: { querySelectorAll: (sel) => sel === '[data-poll-ts]' && 'pollTs' in directEl.dataset ? [directEl] : [] },
  setInterval() {},
  Date: FixedDate,
};
vm.runInNewContext(input.pollScript, directCtx);
const setPollTs = directCtx.window.setPollTs;

const cases = {};
function snap(el) {
  return {
    pollTs: el.dataset.pollTs ?? null,
    pollAge: el.dataset.pollAge ?? null,
    stale: el.classList.contains('poll-stale'),
    unknown: el.classList.contains('poll-age-unknown'),
    text: el.textContent,
  };
}

// Fresh observation (60s old)
const freshSec = Math.floor(FIXED_NOW / 1000) - 60;
directEl.textContent = 'Updated recently';
setPollTs(directEl, { generated_at: freshSec });
cases.fresh = snap(directEl);

// Missing and unreadable observation times must never substitute Date.now()
for (const [label, payload] of [
  ['missing_empty_obj', {}],
  ['null_field', { generated_at: null }],
  ['empty_string', { generated_at: '' }],
  ['garbage_string', { generated_at: 'not-a-timestamp' }],
  ['zero', { generated_at: 0 }],
  ['boolean_true', { generated_at: true }],
]) {
  setPollTs(directEl, { generated_at: freshSec });
  directEl.textContent = 'Updated previously';
  setPollTs(directEl, payload);
  cases[label] = snap(directEl);
}

// markStalePolls also catches unreadable data-poll-ts already present on the element
const preloadedEl = new FakeEl('preloaded');
preloadedEl.dataset.pollTs = 'corrupt';
preloadedEl.textContent = 'Updated earlier';
const preloadCtx = {
  window: {},
  document: { querySelectorAll: (sel) => sel === '[data-poll-ts]' ? [preloadedEl] : [] },
  setInterval() {},
  Date: FixedDate,
};
vm.runInNewContext(input.pollScript, preloadCtx);
cases.preloaded_corrupt = snap(preloadedEl);

// Real time older than 24 hours stays stale
const staleSec = Math.floor(FIXED_NOW / 1000) - (25 * 3600);
directEl.textContent = 'Updated long ago';
setPollTs(directEl, { generated_at: staleSec });
cases.stale_25h = snap(directEl);

// Real ISO-8601 time older than 24 hours is parsed and marked stale
directEl.textContent = 'Updated ISO';
setPollTs(directEl, { generated_at: '2023-11-14T00:00:00Z' });
cases.stale_iso = snap(directEl);

// 2. End-to-end /uk page checks with missing and stale generated_at
async function runUkPage(payload) {
  const nodes = {
    '#uk-board': new FakeEl('uk-board'),
    '#uk-badge': new FakeEl('uk-badge'),
    '#last-updated': new FakeEl('last-updated'),
    '#refresh': new FakeEl('refresh'),
  };
  const ctx = {
    window: null,
    document: {
      querySelector: (sel) => nodes[sel] || null,
      querySelectorAll: (sel) => sel === '[data-poll-ts]' && 'pollTs' in nodes['#last-updated'].dataset ? [nodes['#last-updated']] : [],
      createElement: () => ({
        _t: '',
        set textContent(v) { this._t = String(v); },
        get innerHTML() { return this._t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); },
      }),
    },
    fetch: async () => ({ ok: true, status: 200, json: async () => payload }),
    setInterval() {},
    console: { error() {} },
    Date: FixedDate,
  };
  ctx.window = ctx;
  vm.runInNewContext(input.helperJs, ctx);
  for (const s of input.ukScripts) {
    vm.runInNewContext(s, ctx);
  }
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  return snap(nodes['#last-updated']);
}

(async () => {
  const ukMissing = await runUkPage({ totals: { total: 2, current: 1, stale: 1, missing: 0, current_pct: 50, reviewed: 0, reviewed_pct: 0 }, tracks: [] });
  const ukStale = await runUkPage({ generated_at: staleSec, totals: { total: 2, current: 1, stale: 1, missing: 0, current_pct: 50, reviewed: 0, reviewed_pct: 0 }, tracks: [] });
  const ukError = await runUkPage({ error: 'HTTP 503', url: '/api/uk/board' });
  console.log(JSON.stringify({ cases, ukMissing, ukStale, ukError, freshSec, staleSec }));
})();
"""

    result = _run_node(
        node_runner,
        {
            "pollScript": inline_script,
            "helperJs": helper_bytes.decode("utf-8"),
            "ukScripts": uk_scripts,
        },
    )
    cases = result["cases"]

    assert cases["fresh"]["pollTs"] == str(result["freshSec"])
    assert cases["fresh"]["stale"] is False
    assert cases["fresh"]["unknown"] is False

    for label in (
        "missing_empty_obj",
        "null_field",
        "empty_string",
        "garbage_string",
        "zero",
        "boolean_true",
        "preloaded_corrupt",
    ):
        state = cases[label]
        assert state["pollTs"] is None, f"{label}: fabricated data-poll-ts={state['pollTs']!r}"
        assert state["unknown"] is True, f"{label}: expected poll-age-unknown class"
        assert state["stale"] is False, f"{label}: unknown age must not masquerade as stale"
        assert "age unknown" in state["text"].lower(), f"{label}: text={state['text']!r}"

    assert cases["stale_25h"]["pollTs"] == str(result["staleSec"])
    assert cases["stale_25h"]["stale"] is True
    assert cases["stale_25h"]["unknown"] is False

    assert cases["stale_iso"]["stale"] is True
    assert cases["stale_iso"]["unknown"] is False

    # End-to-end /uk page assertions
    assert result["ukMissing"]["pollTs"] is None
    assert result["ukMissing"]["unknown"] is True
    assert "age unknown" in result["ukMissing"]["text"].lower()
    assert "updated" not in result["ukMissing"]["text"].lower()

    assert result["ukError"]["pollTs"] is None
    assert result["ukError"]["unknown"] is True
    assert "age unknown" in result["ukError"]["text"].lower()

    assert result["ukStale"]["pollTs"] == str(result["staleSec"])
    assert result["ukStale"]["stale"] is True
    assert result["ukStale"]["unknown"] is False


def test_late_arriving_older_poll_response_does_not_overwrite_newer_page_state(tmp_path: Path) -> None:
    """Defect class: delayed older poll response arrives after a newer response and overwrites page state."""
    status, uk_html, _ = local_api.route_request(tmp_path, "/uk")
    assert status == 200
    uk_scripts = _extract_inline_scripts(uk_html)

    ops_status, ops_html, _ = local_api.route_request(REPO_ROOT, "/operations")
    assert ops_status == 200
    ops_scripts = []
    for src in _extract_script_srcs(ops_html):
        st, raw, _ = local_api.route_request(REPO_ROOT, src)
        assert st == 200, src
        ops_scripts.append(raw.decode("utf-8"))

    helper_status, helper_bytes, _ = local_api.route_request(REPO_ROOT, "/static/content-coverage.js")
    assert helper_status == 200

    node_runner = r"""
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

class DomEl {
  constructor(tag = '') {
    this.tag = tag;
    this.children = [];
    this.style = {};
    this.events = {};
    this.attributes = {};
    this.dataset = {};
    this.classList = new ClassList();
    this.innerHTML = '';
    this._ownText = '';
  }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; this._ownText = ''; }
  addEventListener(name, fn) { this.events[name] = fn; }
  setAttribute(name, value) { this.attributes[name] = value; }
  set textContent(v) { this._ownText = String(v); this.children = []; }
  get textContent() { return this._ownText + this.children.map(x => x.textContent).join(''); }
  querySelectorAll() { return []; }
}

const flush = async () => {
  for (let i = 0; i < 6; i++) await new Promise(setImmediate);
};

async function testUkOutOfOrder() {
  const nodes = {
    '#uk-board': new DomEl('div'),
    '#uk-badge': new DomEl('span'),
    '#last-updated': new DomEl('span'),
    '#refresh': new DomEl('button'),
  };
  let call = 0;
  let resolveFirst;
  const firstPromise = new Promise((r) => { resolveFirst = r; });

  const olderBoard = {
    generated_at: 1700001000,
    totals: { total: 10, current: 1, stale: 8, missing: 1, current_pct: 10, reviewed: 0, reviewed_pct: 0 },
    tracks: [{ track: 'OlderTrack', total: 10, current: 1, stale: 8, missing: 1, current_pct: 10, reviewed: 0, reviewed_pct: 0, pages: [] }],
  };
  const newerBoard = {
    generated_at: 1700002000,
    totals: { total: 10, current: 9, stale: 1, missing: 0, current_pct: 90, reviewed: 5, reviewed_pct: 50 },
    tracks: [{ track: 'NewerTrack', total: 10, current: 9, stale: 1, missing: 0, current_pct: 90, reviewed: 5, reviewed_pct: 50, pages: [] }],
  };

  const ctx = {
    window: null,
    document: {
      querySelector: (sel) => nodes[sel] || null,
      querySelectorAll: () => [],
      createElement: () => ({
        _t: '',
        set textContent(v) { this._t = String(v); },
        get innerHTML() { return this._t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); },
      }),
    },
    fetch: async () => {
      call += 1;
      if (call === 1) {
        const body = await firstPromise;
        return { ok: true, status: 200, json: async () => body };
      }
      return { ok: true, status: 200, json: async () => newerBoard };
    },
    setInterval() {},
    console: { error() {} },
    Date,
  };
  ctx.window = ctx;
  vm.runInNewContext(input.helperJs, ctx);
  for (const s of input.ukScripts) vm.runInNewContext(s, ctx);
  await flush();

  // Trigger a second refresh while request 1 is still pending
  nodes['#refresh'].events.click();
  await flush();
  const afterNewer = {
    calls: call,
    badge: nodes['#uk-badge'].textContent,
    board: nodes['#uk-board'].innerHTML,
    pollTs: nodes['#last-updated'].dataset.pollTs ?? null,
    loading: nodes['#refresh'].classList.contains('loading'),
  };

  // Now release the delayed older response
  resolveFirst(olderBoard);
  await flush();
  const afterLateOlder = {
    calls: call,
    badge: nodes['#uk-badge'].textContent,
    board: nodes['#uk-board'].innerHTML,
    pollTs: nodes['#last-updated'].dataset.pollTs ?? null,
    loading: nodes['#refresh'].classList.contains('loading'),
  };

  // Also check late-arriving rejection cannot overwrite a newer success
  let rejectThird;
  const thirdPromise = new Promise((_, rej) => { rejectThird = rej; });
  thirdPromise.catch(() => {});
  const newestBoard = {
    generated_at: 1700003000,
    totals: { total: 10, current: 10, stale: 0, missing: 0, current_pct: 100, reviewed: 10, reviewed_pct: 100 },
    tracks: [{ track: 'NewestTrack', total: 10, current: 10, stale: 0, missing: 0, current_pct: 100, reviewed: 10, reviewed_pct: 100, pages: [] }],
  };
  ctx.fetch = async () => {
    call += 1;
    if (call === 3) {
      await thirdPromise;
      return { ok: true, status: 200, json: async () => olderBoard };
    }
    return { ok: true, status: 200, json: async () => newestBoard };
  };
  nodes['#refresh'].events.click(); // call 3 (delayed error)
  nodes['#refresh'].events.click(); // call 4 (fast success)
  await flush();
  rejectThird(new Error('late timeout'));
  await flush();
  const afterLateError = {
    badge: nodes['#uk-badge'].textContent,
    board: nodes['#uk-board'].innerHTML,
    pollTs: nodes['#last-updated'].dataset.pollTs ?? null,
    unknown: nodes['#last-updated'].classList.contains('poll-age-unknown'),
  };

  return { afterNewer, afterLateOlder, afterLateError };
}

async function testOperationsOutOfOrder() {
  const ids = ['monitor-refresh', 'leases-body', 'leases-time', 'pipeline-body', 'pipeline-time'];
  const nodes = Object.fromEntries(ids.map((id) => [id, new DomEl()]));
  let leaseCalls = 0;
  let pipeCalls = 0;
  let releaseOldLease, releaseOldPipe;
  const oldLeaseP = new Promise((r) => { releaseOldLease = r; });
  const oldPipeP = new Promise((r) => { releaseOldPipe = r; });

  const ctx = {
    document: {
      getElementById: (id) => nodes[id],
      createElement: (tag) => new DomEl(tag),
    },
    fetch: async (url) => {
      if (url === '/api/pipeline/leases') {
        leaseCalls += 1;
        if (leaseCalls === 1) {
          const data = await oldLeaseP;
          return { ok: true, status: 200, json: async () => data };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            exists: true,
            count: 1,
            active: [{ module_key: 'newer/module', phase: 'review', leased_by: 'worker-new', lease_expires_at: 1800000000 }],
          }),
        };
      }
      pipeCalls += 1;
      if (pipeCalls === 1) {
        const data = await oldPipeP;
        return { ok: true, status: 200, json: async () => data };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ total_modules: 7, counts: { done: 7 } }),
      };
    },
    setInterval() {},
    Date,
  };
  for (const s of input.opsScripts) vm.runInNewContext(s, ctx);
  await flush();

  // Trigger newer refresh while initial request is still pending
  nodes['monitor-refresh'].events.click();
  await flush();

  // Release delayed older responses
  releaseOldLease({
    exists: true,
    count: 1,
    active: [{ module_key: 'older/module', phase: 'write', leased_by: 'worker-old', lease_expires_at: 1700000000 }],
  });
  releaseOldPipe({ total_modules: 1, counts: { pending_write: 1 } });
  await flush();

  return {
    leasesText: nodes['leases-body'].textContent,
    pipelineText: nodes['pipeline-body'].textContent,
  };
}

(async () => {
  const uk = await testUkOutOfOrder();
  const ops = await testOperationsOutOfOrder();
  console.log(JSON.stringify({ uk, ops }));
})();
"""

    result = _run_node(
        node_runner,
        {
            "helperJs": helper_bytes.decode("utf-8"),
            "ukScripts": uk_scripts,
            "opsScripts": ops_scripts,
        },
    )
    uk = result["uk"]
    assert uk["afterNewer"]["calls"] == 2
    assert "9 / 10 current" in uk["afterNewer"]["badge"]
    assert "NewerTrack" in uk["afterNewer"]["board"]
    assert uk["afterNewer"]["pollTs"] == "1700002000"

    assert "9 / 10 current" in uk["afterLateOlder"]["badge"]
    assert "NewerTrack" in uk["afterLateOlder"]["board"]
    assert "OlderTrack" not in uk["afterLateOlder"]["board"]
    assert uk["afterLateOlder"]["pollTs"] == "1700002000"
    assert uk["afterLateOlder"]["loading"] is False

    assert "10 / 10 current" in uk["afterLateError"]["badge"]
    assert "NewestTrack" in uk["afterLateError"]["board"]
    assert uk["afterLateError"]["pollTs"] == "1700003000"
    assert uk["afterLateError"]["unknown"] is False

    ops = result["ops"]
    assert "newer/module" in ops["leasesText"]
    assert "older/module" not in ops["leasesText"]
    assert "7 modules in the pipeline snapshot" in ops["pipelineText"]
    assert "1 modules in the pipeline snapshot" not in ops["pipelineText"]


def _seed_v2_db(repo_root: Path) -> None:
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
            lease_id TEXT,
            type TEXT,
            payload_json TEXT,
            at INTEGER
        );
        """
    )
    conn.execute(
        "INSERT INTO jobs (module_key, phase, queue_state, model, priority, leased_by, lease_id, leased_at, lease_expires_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ("linux/module-1.1", "review", "leased", "codex", 1, "worker-a", "lease-1", 1700000000, 2000000000),
    )
    conn.commit()
    conn.close()


def test_status_producers_emit_observation_timestamp(tmp_path: Path, monkeypatch) -> None:
    """Defect class: status API producers omit generated_at so clients cannot tell observation age."""
    (tmp_path / "src" / "content" / "docs").mkdir(parents=True, exist_ok=True)

    # Missing-DB lease and stuck responses still know when the check ran.
    leases_missing = local_api.build_pipeline_leases(tmp_path, now_seconds=1_700_000_123)
    assert leases_missing["generated_at"] == 1_700_000_123
    stuck_missing = local_api.build_pipeline_stuck(tmp_path, now_seconds=1_700_000_124)
    assert stuck_missing["generated_at"] == 1_700_000_124

    _seed_v2_db(tmp_path)
    leases_present = local_api.build_pipeline_leases(tmp_path, now_seconds=1_700_000_200)
    assert leases_present["generated_at"] == 1_700_000_200
    assert leases_present["queried_at_seconds"] == 1_700_000_200

    stuck_present = local_api.build_pipeline_stuck(tmp_path, now_seconds=1_700_000_201)
    assert stuck_present["generated_at"] == 1_700_000_201

    for route in (
        "/api/uk/board",
        "/api/telemetry/module-builds",
        "/api/pipeline/leases",
        "/api/pipeline/v2/status",
        "/api/pipeline/v2/stuck",
        "/api/content/coverage",
        "/api/tracks/readiness",
        "/api/navigation/status",
        "/api/delivery/status",
        "/api/quality/scores",
        "/api/citations/status",
        "/api/reviews",
        "/api/briefing/book",
        "/api/status/summary",
        "/api/missing-modules/status",
        "/api/translation/v2/status",
        "/api/labs/status",
        "/api/ztt/status",
    ):
        status, payload, _ = local_api.route_request(tmp_path, route)
        assert status == 200, f"{route} returned {status}"
        assert isinstance(payload, dict), route
        ts = payload.get("generated_at")
        assert ts is not None and (
            (isinstance(ts, (int, float)) and not isinstance(ts, bool) and ts > 0)
            or (isinstance(ts, str) and len(ts) >= 10)
        ), f"{route} missing valid generated_at: {ts!r}"

    # Cached coverage report must keep its original observation time on cache hit.
    with local_api._CONTENT_COVERAGE_LOCK:
        local_api._CONTENT_COVERAGE_CACHE.clear()
    clock = [1_700_000_500.0]
    monkeypatch.setattr(local_api.time, "time", lambda: clock[0])
    first = local_api._content_coverage_report(tmp_path, include_activity=False)
    clock[0] = 1_700_099_999.0
    second = local_api._content_coverage_report(tmp_path, include_activity=False)
    assert first["generated_at"] == 1_700_000_500
    assert second["generated_at"] == 1_700_000_500
