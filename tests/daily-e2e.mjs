#!/usr/bin/env node
/**
 * Daily Dojo Slice 1 end-to-end browser verification (#3919).
 *
 * Uses Node built-ins + headless Chrome DevTools Protocol (CDP) with zero extra
 * npm dependencies:
 * 1. Verifies the built hub and every built pack page contain zero count.js / goatcounter, and
 *    that each pack page ships only its own pack: its inline JSON holds exactly its own unit ids
 *    and no Daily script it loads holds any unit id (defect class: a route sending other packs'
 *    lessons to the browser).
 * 2. Verifies all 10 unit parent anchors exist as real heading IDs in the built
 *    parent module HTML.
 * 3. Serves dist/ on 127.0.0.1 (ephemeral port) and runs a real headless Chrome
 *    walkthrough:
 *    - Hub first visit: one suggestion per course
 *    - Parent module banner -> old /daily/#cka-module-5.1 link -> /daily/cka-module-5.1/, with the
 *      hub replaced in history so Back returns to the module (defect class: an old
 *      /daily/#<pack> link not reaching its pack)
 *    - Choose an answer, then "Check answer" on Unit 1 (correct) -> reload persistence
 *    - Answer Unit 2 incorrectly and verify progress is unchanged after reload
 *    - Advance browser date by +1 day -> due review + 5-min choice UI
 *    - Switch between new unit and due review, complete due review -> interval advances
 *    - Verify parent anchor link navigation and Killercoda lab link
 * 4. Records every network request on /daily/ and fails if ANY analytics or
 *    external request occurs.
 * 5. Runs axe-core (devDependency) on first visit, a correct answer, a missed answer and the
 *    review-or-new choice, each at 360 and 1280 px in light and dark themes, and fails on any
 *    serious or critical violation (defect class: a Daily Dojo page state that fails WCAG
 *    contrast, labelling or keyboard rules).
 */

import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(repoRoot, 'dist');
const dailyHtmlPath = path.join(distDir, 'daily', 'index.html');
const packRoute = '/daily/cka-module-5.1/';
const parentModulePath = '/k8s/cka/part5-troubleshooting/module-5.1-methodology/';
const parentHtmlPath = path.join(
  distDir,
  'k8s',
  'cka',
  'part5-troubleshooting',
  'module-5.1-methodology',
  'index.html',
);

const AXE_SOURCE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

// Choose the correct or a wrong answer in one check, then press that check's "Check answer".
function answerExpression(correct, checkIndex = 0) {
  return `(() => {
    const fieldset = document.querySelectorAll('.dd-check')[${checkIndex}];
    fieldset.querySelector('input[type="radio"][data-correct="${correct}"]').click();
    const submit = fieldset.querySelector('[data-check-submit]');
    submit.focus();
    submit.click();
  })()`;
}

const EXPECTED_ANCHORS = [
  '11-observe-the-symptom-without-mutating-the-cluster',
  '13-isolate-by-layer-not-by-guess',
  '14-inspect-evidence-in-an-order-that-matches-the-lifecycle',
  '32-describe-before-logs',
  '33-logs-and-previous-logs',
  '43-exit-codes-and-termination-reasons',
  '44-running-does-not-mean-ready',
  'service-path-debugging',
  'storage-triage',
  '16-validate-the-workload-path-not-just-the-object-status',
];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function findChromeBinary() {
  if (process.env.CHROME_BIN) {
    return process.env.CHROME_BIN;
  }
  for (const candidate of ['google-chrome', 'chromium', 'chromium-browser']) {
    const res = spawnSync('which', [candidate], { encoding: 'utf8' });
    if (res.status === 0 && res.stdout.trim()) return res.stdout.trim();
  }
  throw new Error('No Chrome/Chromium binary found (set CHROME_BIN to override).');
}

function readStaticFile(rootDir, urlPath) {
  const resolvedRoot = path.resolve(rootDir);
  const decoded = decodeURIComponent(urlPath);
  const safeRel = path.normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, '').replace(/^[/\\]+/, '');
  const candidate = path.resolve(resolvedRoot, safeRel);
  if (candidate !== resolvedRoot && !candidate.startsWith(`${resolvedRoot}${path.sep}`)) {
    return null;
  }
  const tryPaths = candidate === resolvedRoot ? [path.join(resolvedRoot, 'index.html')] : [candidate, path.join(candidate, 'index.html')];
  for (const target of tryPaths) {
    try {
      return { filePath: target, body: readFileSync(target) };
    } catch (err) {
      if (err && (err.code === 'ENOENT' || err.code === 'EISDIR' || err.code === 'ENOTDIR')) {
        continue;
      }
      throw err;
    }
  }
  return null;
}

// The page's module scripts and every chunk they import, read from dist/.
function dailyScripts(html) {
  const seen = new Map();
  const queue = [...html.matchAll(/src="(\/_astro\/[^"]+\.js)"/g)].map((m) => m[1]);
  while (queue.length > 0) {
    const file = queue.shift();
    if (seen.has(file)) continue;
    const text = readFileSync(path.join(distDir, file), 'utf8');
    seen.set(file, text);
    for (const m of text.matchAll(/from\s*"\.\/([^"]+\.js)"|import\s*"\.\/([^"]+\.js)"/g)) queue.push(`/_astro/${m[1] ?? m[2]}`);
  }
  return [...seen].map(([file, text]) => ({ file, text }));
}

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = new URL(req.url ?? '/', 'http://127.0.0.1').pathname;
      const file = readStaticFile(rootDir, urlPath);
      if (!file) {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const ext = path.extname(file.filePath).toLowerCase();
      res.writeHead(200, { 'content-type': MIME_TYPES[ext] ?? 'application/octet-stream' });
      res.end(file.body);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Failed to bind ephemeral port'));
        return;
      }
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

// A cold CI runner can take well over 15 s to start Chrome; 60 s still fails a hung start.
async function waitForDevToolsPort(proc, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    let stderrBuf = '';
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for Chrome DevTools WS URL. stderr:\n${stderrBuf}`));
    }, timeoutMs);

    const onData = (chunk) => {
      stderrBuf += chunk.toString('utf8');
      const match = /DevTools listening on (ws:\/\/[^\s]+)/.exec(stderrBuf);
      if (match) {
        clearTimeout(timer);
        proc.stderr.off('data', onData);
        resolve(match[1]);
      }
    };
    proc.stderr.on('data', onData);
    proc.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early with code ${code}. stderr:\n${stderrBuf}`));
    });
  });
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve());
      this.ws.addEventListener('error', (err) => reject(err));
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id) {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          if (msg.error) entry.reject(new Error(`CDP ${entry.method}: ${msg.error.message}`));
          else entry.resolve(msg.result);
        }
      } else if (msg.method) {
        const handlers = this.listeners.get(msg.method) ?? [];
        for (const handler of handlers) handler(msg.params, msg.sessionId);
      }
    });
    this.ws.addEventListener('close', () => {
      for (const entry of this.pending.values()) {
        entry.reject(new Error(`CDP socket closed while waiting for ${entry.method}`));
      }
      this.pending.clear();
    });
  }

  on(method, handler) {
    const list = this.listeners.get(method) ?? [];
    list.push(handler);
    this.listeners.set(method, list);
  }

  async send(method, params = {}, sessionId = undefined) {
    await this.ready;
    const id = this.nextId++;
    const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify(payload));
    });
  }

  async close() {
    this.ws.close();
  }
}

async function waitForCondition(cdp, sessionId, expression, label, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await cdp.send(
      'Runtime.evaluate',
      { expression: `Boolean(${expression})`, returnByValue: true },
      sessionId,
    );
    if (res.result?.value === true) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`Timed out waiting for condition: ${label}`);
}

async function evalValue(cdp, sessionId, expression) {
  const res = await cdp.send(
    'Runtime.evaluate',
    { expression, returnByValue: true, awaitPromise: true },
    sessionId,
  );
  if (res.exceptionDetails) {
    throw new Error(`Page evaluation failed: ${res.exceptionDetails.text}`);
  }
  return res.result?.value;
}

async function setClock(cdp, sessionId, instant) {
  const { identifier } = await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => {
      const fixedMs = Date.parse(${JSON.stringify(instant)});
      const RealDate = Date;
      window.Date = class extends RealDate {
        constructor(...args) {
          if (args.length === 0) super(fixedMs);
          else super(...args);
        }
        static now() { return fixedMs; }
      };
    })();`,
  }, sessionId);
  return identifier;
}

// Fails when the current page state has a serious or critical axe violation at either width or theme.
async function assertNoSeriousAxe(cdp, sessionId, label) {
  await evalValue(cdp, sessionId, AXE_SOURCE);
  const originalTheme = await evalValue(cdp, sessionId, 'document.documentElement.dataset.theme');
  for (const width of [360, 1280]) {
    await cdp.send('Emulation.setDeviceMetricsOverride',
      { width, height: width === 360 ? 780 : 900, deviceScaleFactor: 1, mobile: width === 360 }, sessionId);
    for (const theme of ['light', 'dark']) {
      await evalValue(cdp, sessionId, `document.documentElement.dataset.theme = ${JSON.stringify(theme)}`);
      // Let colour transitions finish so axe reads the settled colours.
      await new Promise((resolve) => setTimeout(resolve, 400));
      const violations = await evalValue(cdp, sessionId, `axe.run(document, { runOnly: { type: 'tag', values: ${JSON.stringify(AXE_TAGS)} } })
        .then((r) => r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) })))`);
      assert.deepEqual(violations, [], `axe serious/critical violations on ${label} at ${width}px ${theme}: ${JSON.stringify(violations)}`);
    }
  }
  await evalValue(cdp, sessionId, `document.documentElement.dataset.theme = ${JSON.stringify(originalTheme)}`);
  await cdp.send('Emulation.clearDeviceMetricsOverride', {}, sessionId);
}

async function reloadDaily(cdp, sessionId) {
  await evalValue(cdp, sessionId, 'window.dailyTestBeforeReload = true');
  await cdp.send('Page.reload', {}, sessionId);
  await waitForCondition(cdp, sessionId,
    '!window.dailyTestBeforeReload && document.querySelector("[data-daily-root]")?.dataset.dailyMounted === "true"',
    '/daily/ mounted after reload');
}

async function main({ timezoneId, today, tomorrow, reviewDate, retryDate }) {
  const startTime = Date.now();

  // 1. Static built HTML assertions (AC-01 + parent anchor check)
  let dailyHtml;
  try {
    dailyHtml = readFileSync(dailyHtmlPath, 'utf8');
  } catch (err) {
    throw new Error(`Missing built Daily Dojo page: ${dailyHtmlPath} (run npm run build first)`, { cause: err });
  }
  assert(!/count\.js/i.test(dailyHtml), 'Built dist/daily/index.html must NOT reference count.js');
  assert(!/goatcounter/i.test(dailyHtml), 'Built dist/daily/index.html must NOT reference goatcounter');
  const indexMatch = /<script type="application\/json" data-daily-index>([\s\S]*?)<\/script>/.exec(dailyHtml);
  assert(indexMatch, 'Built /daily/ hub must inline its pack index (script[data-daily-index])');
  const hubIndex = JSON.parse(indexMatch[1]);
  const allUnitIds = hubIndex.flatMap((entry) => entry.units.map((unit) => unit[0]));
  assert(hubIndex.length > 1 && allUnitIds.length > hubIndex.length, 'Hub index lists the packs and their units');
  for (const entry of hubIndex) {
    const packHtmlPath = path.join(distDir, 'daily', entry.id, 'index.html');
    assert(existsSync(packHtmlPath), `Missing built pack page ${`/daily/${entry.id}/`}`);
    const packHtml = readFileSync(packHtmlPath, 'utf8');
    assert(!/count\.js|goatcounter/i.test(packHtml), `${`/daily/${entry.id}/`} must NOT reference analytics`);
    const packMatch = /<script type="application\/json" data-daily-pack>([\s\S]*?)<\/script>/.exec(packHtml);
    assert(packMatch, `${`/daily/${entry.id}/`} must inline its own pack (script[data-daily-pack])`);
    const inline = JSON.parse(packMatch[1]);
    assert.deepEqual(inline.units.map((unit) => unit.id), entry.units.map((unit) => unit[0]),
      `${`/daily/${entry.id}/`} inlines exactly its own units`);
    for (const script of dailyScripts(packHtml)) {
      const leaked = allUnitIds.filter((unitId) => script.text.includes(`"${unitId}"`) || script.text.includes(`\`${unitId}\``));
      assert.deepEqual(leaked, [], `${`/daily/${entry.id}/`} script ${script.file} must not carry lesson data`);
    }
  }

  let parentHtml;
  try {
    parentHtml = readFileSync(parentHtmlPath, 'utf8');
  } catch (err) {
    throw new Error(`Missing built parent module page: ${parentHtmlPath}`, { cause: err });
  }
  for (const anchor of EXPECTED_ANCHORS) {
    assert(
      parentHtml.includes(`id="${anchor}"`),
      `Built parent module HTML is missing expected anchor id="${anchor}"`,
    );
  }

  const chromeBin = findChromeBinary();
  const userDataDir = mkdtempSync(path.join(os.tmpdir(), 'kubedojo-daily-e2e-'));
  const { server, baseUrl } = await startStaticServer(distDir);

  const chrome = spawn(
    chromeBin,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'], detached: true },
  );

  let cdp;
  try {
    const browserWsUrl = await waitForDevToolsPort(chrome);
    cdp = new CdpClient(browserWsUrl);

    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    await cdp.send('Page.enable', {}, sessionId);
    await cdp.send('Runtime.enable', {}, sessionId);
    await cdp.send('Network.enable', {}, sessionId);
    await cdp.send('Emulation.setTimezoneOverride', { timezoneId }, sessionId);
    const initialClockId = await setClock(cdp, sessionId, '2026-12-03T23:30:00Z');

    const allRequests = [];
    let recordingDaily = false;
    const dailyRequests = [];
    const dailyHttpErrors = [];

    cdp.on('Network.requestWillBeSent', (params) => {
      const url = params.request?.url ?? '';
      allRequests.push(url);
      if (recordingDaily) dailyRequests.push(url);
    });
    cdp.on('Network.responseReceived', (params) => {
      if (!recordingDaily) return;
      const status = params.response?.status ?? 0;
      const url = params.response?.url ?? '';
      if (status >= 400) dailyHttpErrors.push({ url, status });
    });

    // Step 0: the hub on a first visit suggests one pack per course and passes axe.
    recordingDaily = true;
    await cdp.send('Page.navigate', { url: `${baseUrl}/daily/` }, sessionId);
    await waitForCondition(cdp, sessionId, 'document.querySelector("[data-daily-hub]")?.dataset.dailyMounted === "true"', 'hub mounted');
    assert.deepEqual(await evalValue(cdp, sessionId, 'Array.from(document.querySelectorAll("[data-hub-today] a"), (a) => a.getAttribute("href"))'),
      ['/daily/cka-module-1.1/', '/daily/ckad-module-2.5/', '/daily/cks-module-1.3/']);
    assert.equal(
      await evalValue(cdp, sessionId, 'getComputedStyle(document.querySelector("[data-hub-yours]")).display'),
      'none',
      'Your packs is marked hidden and must not be visible',
    );
    if (timezoneId === 'UTC') await assertNoSeriousAxe(cdp, sessionId, 'hub first visit');
    // Filtering must hide non-matching rows and their groups, not only set the hidden attribute.
    const filtered = await evalValue(cdp, sessionId, `(() => {
      const shown = (el) => getComputedStyle(el).display !== 'none';
      const clear = document.querySelector('[data-hub-filter-clear]');
      const clearShownBefore = shown(clear);
      const filterShown = shown(document.querySelector('[data-hub-filter]'));
      const input = document.querySelector('[data-hub-filter-input]');
      input.value = 'helm';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const rows = [...document.querySelectorAll('[data-pack-row]')];
      const groups = [...document.querySelectorAll('[data-browse-group]')];
      const matches = (row) => (row.dataset.search ?? '').includes('helm');
      return {
        clearShownBefore,
        filterShown,
        clearShownAfter: shown(clear),
        count: document.querySelector('[data-hub-filter-count]').textContent,
        rows: rows.length,
        shownRows: rows.filter(shown).length,
        rowMismatch: rows.filter((row) => shown(row) !== matches(row)).length,
        groups: groups.length,
        groupLeak: groups.filter((group) => shown(group) === (group.querySelector('[data-pack-row]:not([hidden])') === null)).length,
      };
    })()`);
    assert.equal(filtered.filterShown, true, 'The filter box stays hidden after JavaScript removes the hidden attribute');
    assert.equal(filtered.clearShownBefore, false, 'Clear filter is visible with an empty filter');
    assert.equal(filtered.clearShownAfter, true, 'Clear filter stays hidden after a query');
    assert.equal(filtered.rowMismatch, 0, 'A row is visible even though it does not match, or hidden even though it does');
    assert.equal(filtered.groupLeak, 0, 'A browse group is visible with no matching row, or hidden while it still has one');
    assert.ok(filtered.shownRows >= 1 && filtered.shownRows < filtered.rows, `helm matched ${filtered.shownRows} of ${filtered.rows} rows`);
    assert.ok(filtered.groups > 1, 'expected more than one browse group');
    assert.equal(filtered.count, `${filtered.shownRows} of ${filtered.rows} packs match.`);
    recordingDaily = false;

    // Step 1: Open parent module and click the Daily Dojo banner link -> /daily/#cka-module-5.1
    await cdp.send('Page.navigate', { url: `${baseUrl}${parentModulePath}` }, sessionId);
    await waitForCondition(
      cdp,
      sessionId,
      'document.readyState === "complete" && document.querySelector(\'a[href="/daily/#cka-module-5.1"]\')',
      'parent module banner link',
    );
    const bannerText = await evalValue(
      cdp,
      sessionId,
      'document.querySelector(\'a[href="/daily/#cka-module-5.1"]\').textContent.trim()',
    );
    assert.equal(bannerText, 'Daily Dojo');

    // Start recording /daily/ network traffic right before clicking the banner link
    recordingDaily = true;
    await evalValue(cdp, sessionId, 'document.querySelector(\'a[href="/daily/#cka-module-5.1"]\').click()');
    await waitForCondition(
      cdp,
      sessionId,
      `window.location.pathname === "${packRoute}" && document.querySelector("[data-daily-root]")?.dataset.dailyMounted === "true"`,
      'old /daily/#cka-module-5.1 link reaches the pack page',
    );
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("h1").textContent'),
      'CKA Troubleshooting Methodology', 'The CKA 5.1 banner must open the CKA 5.1 pack');
    const history = await cdp.send('Page.getNavigationHistory', {}, sessionId);
    assert.equal(new URL(history.entries[history.currentIndex].url).pathname, packRoute);
    assert.equal(new URL(history.entries[history.currentIndex - 1].url).pathname, parentModulePath,
      'Back from the pack page returns to the module (the hub hop is replaced)');
    if (timezoneId === 'UTC') await assertNoSeriousAxe(cdp, sessionId, 'first visit');

    const unitCount = await evalValue(cdp, sessionId, 'document.querySelectorAll("[data-unit-select]").length');
    assert.equal(unitCount, 10, 'Expected 10 pilot units rendered on /daily/');

    // Step 2: Answer Unit 1 correctly -> feedback + localStorage saved
    await evalValue(cdp, sessionId, answerExpression(true));
    await waitForCondition(
      cdp,
      sessionId,
      'document.querySelector(\'[data-feedback-status="correct"]\') && document.querySelector(\'[data-unit-result="correct"]\')',
      'Unit 1 correct feedback and completion',
    );
    // Keyboard focus stays on the check's button after the re-render, and the live region speaks.
    assert.equal(await evalValue(cdp, sessionId, 'document.activeElement?.dataset.checkSubmit ?? document.activeElement?.tagName'),
      await evalValue(cdp, sessionId, 'document.querySelector(".dd-check").dataset.checkId'));
    assert.match(await evalValue(cdp, sessionId, 'document.querySelector("[data-daily-live]").textContent'),
      /^Correct\. (?!Correct\.).*Unit complete!/);
    if (timezoneId === 'UTC') await assertNoSeriousAxe(cdp, sessionId, 'answered correct');

    const savedAfterUnit1 = JSON.parse(
      await evalValue(cdp, sessionId, 'window.localStorage.getItem("kubedojo-daily-v1")'),
    );
    assert.equal(savedAfterUnit1.version, 1);
    assert.equal(savedAfterUnit1.streak.current, 1);
    const unit1NextReview = savedAfterUnit1.units['observe-before-mutating'].nextReviewAt;
    assert.equal(unit1NextReview, tomorrow);
    assert.equal(savedAfterUnit1.streak.lastActiveDate, today);
    assert.equal(await evalValue(cdp, sessionId,
      'document.querySelector(\'[data-unit-select="observe-before-mutating"] .dd-pill-badge\').textContent'),
    `Done · ${today}`, `Done date is one day off across the time-zone boundary in ${timezoneId}`);
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector(".dd-tag-done").textContent'),
      `Next review: ${tomorrow}`);
    assert.match(await evalValue(cdp, sessionId, 'document.querySelector(".dd-result-text").textContent'),
      new RegExp(`next review due ${tomorrow}`));

    // Step 3: Reload /daily/ and confirm persistence across reload
    await reloadDaily(cdp, sessionId);
    const completedAfterReload = await evalValue(
      cdp,
      sessionId,
      'document.querySelector(\'[data-stat="completed"] .dd-stat-value\').textContent.trim()',
    );
    assert.equal(completedAfterReload, '1 / 10');
    const activeAfterReload = await evalValue(
      cdp,
      sessionId,
      'document.querySelector("[data-unit-id]").getAttribute("data-unit-id")',
    );
    assert.equal(activeAfterReload, 'isolate-by-layer');

    // Step 4: An incorrect outcome must not record a completion or advance the streak.
    await evalValue(cdp, sessionId, answerExpression(false));
    await waitForCondition(
      cdp,
      sessionId,
      'document.querySelector(\'[data-feedback-status="incorrect"]\') && document.querySelector(\'[data-unit-result="missed"]\')',
      'Unit 2 incorrect feedback and missed result',
    );
    if (timezoneId === 'UTC') await assertNoSeriousAxe(cdp, sessionId, 'answered missed');
    await reloadDaily(cdp, sessionId);
    assert.deepEqual(JSON.parse(await evalValue(cdp, sessionId,
      'window.localStorage.getItem("kubedojo-daily-v1")')), savedAfterUnit1);
    assert.equal(await evalValue(cdp, sessionId,
      'document.querySelector(\'[data-unit-select="isolate-by-layer"] .dd-pill-badge\').textContent'), 'New');

    // Step 5: Advance browser date by +1 day (to tomorrow = unit1NextReview) and reload
    await cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: initialClockId }, sessionId);
    const clockScriptId = await setClock(cdp, sessionId, '2026-12-04T23:30:00Z');

    await cdp.send('Page.reload', {}, sessionId);
    await waitForCondition(
      cdp,
      sessionId,
      'document.querySelector("[data-daily-root]")?.dataset.dailyMounted === "true" && document.querySelector(\'[data-plan-mode="choice"]\')',
      'due review + 5-min choice UI on tomorrow',
    );

    const dueCount = await evalValue(
      cdp,
      sessionId,
      'document.querySelector(\'[data-stat="due"] .dd-stat-value\').textContent.trim()',
    );
    assert.equal(dueCount, '1', 'Only Unit 1 should be due tomorrow');
    if (timezoneId === 'UTC') await assertNoSeriousAxe(cdp, sessionId, 'review-or-new choice');

    // Test review-or-new choice switching
    await evalValue(cdp, sessionId, 'document.querySelector(\'[data-plan-action="new"]\').click()');
    const chosenNewUnit = await evalValue(
      cdp,
      sessionId,
      'document.querySelector("[data-unit-id]").getAttribute("data-unit-id")',
    );
    assert.equal(chosenNewUnit, 'isolate-by-layer');

    await evalValue(cdp, sessionId, 'document.querySelector(\'[data-plan-action="review"]\').click()');
    const chosenReviewUnit = await evalValue(
      cdp,
      sessionId,
      'document.querySelector("[data-unit-id]").getAttribute("data-unit-id")',
    );
    assert.equal(chosenReviewUnit, 'observe-before-mutating');
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector(".dd-tag-done").textContent'),
      `Due since ${tomorrow}`);

    // Complete due review of Unit 1 correctly -> interval advances from 0 (1d) to 1 (3d), streak -> 2
    await evalValue(cdp, sessionId, answerExpression(true));
    await waitForCondition(
      cdp,
      sessionId,
      'document.querySelector(\'[data-unit-result="correct"]\')',
      'due review completed',
    );
    const savedAfterReview = JSON.parse(
      await evalValue(cdp, sessionId, 'window.localStorage.getItem("kubedojo-daily-v1")'),
    );
    assert.equal(savedAfterReview.streak.current, 2);
    assert.equal(savedAfterReview.units['observe-before-mutating'].intervalIndex, 1);
    assert.equal(savedAfterReview.units['observe-before-mutating'].nextReviewAt, reviewDate);
    // Checking a distractor afterwards is marked as not scored; the first checked answer counts.
    await evalValue(cdp, sessionId, answerExpression(false));
    assert.match(await evalValue(cdp, sessionId, 'document.querySelector(".dd-feedback-hint").textContent'),
      new RegExp(`^Not scored: only your first answer counts\\. Next review: ${reviewDate}\\.$`));
    assert.deepEqual(JSON.parse(await evalValue(cdp, sessionId, 'window.localStorage.getItem("kubedojo-daily-v1")')),
      savedAfterReview);

    // A missed review can reschedule a completed unit without counting as streak activity.
    // Re-opening the active unit keeps its answers, so start a fresh attempt from another unit.
    await evalValue(cdp, sessionId, 'document.querySelector(\'[data-unit-select="isolate-by-layer"]\').click()');
    await evalValue(cdp, sessionId, 'document.querySelector(\'[data-unit-select="observe-before-mutating"]\').click()');
    await evalValue(cdp, sessionId, answerExpression(false));
    assert.match(await evalValue(cdp, sessionId, 'document.querySelector(".dd-feedback-hint").textContent'),
      new RegExp(`Next review: ${retryDate}`));
    assert.match(await evalValue(cdp, sessionId, 'document.querySelector(".dd-result-text").textContent'),
      new RegExp(`Next review due ${retryDate}`));

    // A version 1 record written before the fix still loads, including a stored miss.
    const legacy = {
      ...savedAfterUnit1,
      units: Object.fromEntries((await evalValue(cdp, sessionId,
        'Array.from(document.querySelectorAll("[data-unit-select]"), (el) => el.dataset.unitSelect)'))
        .map((id) => [id, {
          ...savedAfterUnit1.units['observe-before-mutating'],
          nextReviewAt: retryDate,
          lastOutcome: 'missed',
        }])),
    };
    const legacyRaw = JSON.stringify(legacy);
    await evalValue(cdp, sessionId, `localStorage.setItem("kubedojo-daily-v1", ${JSON.stringify(legacyRaw)})`);
    await reloadDaily(cdp, sessionId);
    assert.equal(await evalValue(cdp, sessionId, 'localStorage.getItem("kubedojo-daily-v1")'), legacyRaw);
    assert.match(await evalValue(cdp, sessionId, 'document.querySelector(\'[data-plan-mode="caught-up"]\').textContent'),
      new RegExp(`Next scheduled review: ${retryDate}`));

    // Step 5b: the hub shows that progress, and old links that name no pack stay on the hub.
    await cdp.send('Page.navigate', { url: `${baseUrl}/daily/` }, sessionId);
    await waitForCondition(cdp, sessionId, 'document.querySelector("[data-daily-hub]")?.dataset.dailyMounted === "true"', 'hub mounted (returning)');
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector(\'[data-pack-status="cka-module-5.1"]\').textContent'), '10 of 10 done');
    assert.notEqual(await evalValue(cdp, sessionId, 'document.querySelector(\'[data-your-pack="cka-module-5.1"]\')'), null);
    assert.match(await evalValue(cdp, sessionId, 'document.querySelector("[data-hub-today]").textContent'), /All caught up/);
    assert.equal(await evalValue(cdp, sessionId, 'localStorage.getItem("kubedojo-daily-v1")'), legacyRaw, 'Opening the hub writes nothing');
    if (timezoneId === 'UTC') await assertNoSeriousAxe(cdp, sessionId, 'hub returning');
    await cdp.send('Page.navigate', { url: `${baseUrl}/daily/#no-such-pack` }, sessionId);
    await waitForCondition(cdp, sessionId, 'document.querySelector("[data-unknown-pack]")', 'unknown pack notice');
    assert.equal(await evalValue(cdp, sessionId, 'location.pathname'), '/daily/');
    assert.equal(await evalValue(cdp, sessionId, 'document.activeElement?.id'), 'dd-filter-input');
    await cdp.send('Page.navigate', { url: `${baseUrl}/daily/#browse` }, sessionId);
    await waitForCondition(cdp, sessionId, 'document.querySelector("[data-daily-hub]")?.dataset.dailyMounted === "true" && location.hash === "#browse"', 'hub anchor');
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-unknown-pack]")'), null);
    await cdp.send('Page.navigate', { url: `${baseUrl}${packRoute}` }, sessionId);
    await waitForCondition(cdp, sessionId, 'document.querySelector("[data-daily-root]")?.dataset.dailyMounted === "true"', 'pack page mounted again');

    // Step 6: Verify parent anchor link and Killercoda lab link on the active unit
    const links = await evalValue(
      cdp,
      sessionId,
      `(() => ({
        parentHref: document.querySelector('[data-parent-link]').getAttribute('href'),
        labHref: document.querySelector('[data-lab-link]').getAttribute('href'),
      }))()`,
    );
    assert.equal(
      links.parentHref,
      `${parentModulePath}#11-observe-the-symptom-without-mutating-the-cluster`,
    );
    assert.equal(links.labHref, 'https://killercoda.com/kubedojo/scenario/cka-5.1-methodology');

    // Remove date shim before navigating back to parent anchor
    await cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: clockScriptId }, sessionId);

    // Stop recording /daily/ network traffic BEFORE navigating back to the Starlight parent module
    recordingDaily = false;

    // Follow parent anchor link and verify target heading exists in DOM
    await evalValue(cdp, sessionId, 'document.querySelector("[data-parent-link]").click()');
    await waitForCondition(
      cdp,
      sessionId,
      'window.location.pathname === "/k8s/cka/part5-troubleshooting/module-5.1-methodology/" && Boolean(document.getElementById("11-observe-the-symptom-without-mutating-the-cluster"))',
      'parent module anchor target',
    );

    // Assert ZERO analytics or external requests occurred throughout /daily/
    const analyticsHits = dailyRequests.filter((url) => /count\.js|goatcounter/i.test(url));
    const externalHits = dailyRequests.filter((url) => !url.startsWith(baseUrl) && !url.startsWith('data:'));

    assert.deepEqual(analyticsHits, [], `Analytics requests detected on /daily/: ${JSON.stringify(analyticsHits)}`);
    assert.deepEqual(externalHits, [], `External requests detected on /daily/: ${JSON.stringify(externalHits)}`);
    assert.deepEqual(dailyHttpErrors, [], `HTTP >=400 responses on /daily/: ${JSON.stringify(dailyHttpErrors)}`);

    const summary = {
      ok: true,
      timezoneId,
      completedAt: today,
      dueAt: tomorrow,
      durationMs: Date.now() - startTime,
      unitsRendered: unitCount,
      parentAnchorsVerified: EXPECTED_ANCHORS.length,
      dailyNetworkRequestsTotal: dailyRequests.length,
      dailyAnalyticsRequests: analyticsHits.length,
      dailyExternalRequests: externalHits.length,
      dailyHttpErrors: dailyHttpErrors.length,
      dailyRequestUrls: dailyRequests,
      streakAfterDueReview: savedAfterReview.streak.current,
      unit1IntervalIndexAfterDueReview: savedAfterReview.units['observe-before-mutating'].intervalIndex,
      unit1NextReviewAfterDueReview: savedAfterReview.units['observe-before-mutating'].nextReviewAt,
    };
    process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
  } finally {
    if (cdp) {
      await cdp.send('Browser.close').catch(() => {});
      await cdp.close().catch(() => {});
    }
    if (chrome.exitCode === null) {
      const exited = new Promise((resolve) => chrome.once('exit', resolve));
      const termTimer = setTimeout(() => {
        if (chrome.exitCode === null && chrome.pid) {
          try {
            process.kill(-chrome.pid, 'SIGTERM');
          } catch {}
        }
      }, 1500);
      const killTimer = setTimeout(() => {
        if (chrome.exitCode === null && chrome.pid) {
          try {
            process.kill(-chrome.pid, 'SIGKILL');
          } catch {}
        }
      }, 4000);
      await exited;
      clearTimeout(termTimer);
      clearTimeout(killTimer);
    }
    server.closeAllConnections();
    await new Promise((resolve) => server.close(() => resolve()));
    rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}

async function run() {
  await main({
    timezoneId: 'UTC', today: '2026-12-03', tomorrow: '2026-12-04', reviewDate: '2026-12-07', retryDate: '2026-12-05',
  });
  await main({
    timezoneId: 'Europe/Kyiv', today: '2026-12-04', tomorrow: '2026-12-05', reviewDate: '2026-12-08', retryDate: '2026-12-06',
  });
}

run().catch((err) => {
  process.stderr.write(`${err.stack ?? err.message}\n`);
  process.exit(1);
});
