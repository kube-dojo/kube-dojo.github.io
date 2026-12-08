/**
 * Verify the published Daily Dojo (#2278, #4143, #4417; docs/daily-dojo/pack-spec.md), in two parts.
 *
 * Part 1, the built HTML, read before any browser script runs:
 * - the hub lists exactly the registered packs, in curriculum order (sidebar section order from
 *   astro.config.mjs, then each lesson's sidebar.order), and "Start here" opens the first one (H1, H2);
 * - each registered /daily/<id>/ serves practice for its own pack, and each withdrawn id serves a notice
 *   linking its lesson (G2);
 * - every /daily/ link anywhere on the built site reaches the hub, a built pack page, or a hub fragment
 *   naming a registered or withdrawn id, so no inbound lesson link lands on a 404 (G3);
 * - lessons with a registered pack link it through /daily/#<id>, and the English home page links
 *   Daily Dojo from the hero and both header layouts (#4076);
 * - each pack page ships only its own pack: no Daily script it loads carries any unit id.
 *
 * Part 2, a real headless Chrome walkthrough over the Chrome DevTools Protocol (restored from the
 * walkthrough removed in #4144, now on the first pack in curriculum order), in UTC and Europe/Kyiv.
 * Defect class: a visible change, or a serious or critical accessibility finding, introduced by a change
 * to the Daily Dojo engine (#4417 card DD-1; the baseline later cards are compared with):
 * - the lesson's Daily Dojo link reaches the pack page through the hub, which replaces itself in history;
 * - answering a unit right saves it (due tomorrow) and survives a reload; a missed first attempt saves
 *   nothing; the next day shows the due review and the review-or-new plan, the review advances to
 *   3 days and a missed review resets to 1 day; a later answer is "Not scored"; a saved record from
 *   before is loaded unchanged; the hub shows that progress and writes nothing;
 * - the module-section and exercise links resolve, and the module-section anchor exists;
 * - no analytics, external or failed request is made from any /daily/ page;
 * - axe-core finds no serious or critical violation on the hub (first and returning visit) and the
 *   pack page (first visit, a right answer, a missed answer, the next-day plan), each at 360 and
 *   1280 px in light and dark themes.
 * Needs the built dist/ (npm run build) and a Chrome or Chromium binary (CHROME_BIN overrides).
 */
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import http from 'node:http';
import os from 'node:os';
import path, { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');
const read = (path) => readFileSync(join(root, path), 'utf8');
const readBuiltPage = (path) => readFileSync(join(dist, path, 'index.html'), 'utf8');

// Registered packs: id and lesson path from each pack file named in registry.ts.
const registry = read('src/data/daily/registry.ts');
const packs = [...registry.matchAll(/^export \{ \w+ \} from '\.\/([^']+)';$/gm)].map(([, file]) => {
  const source = read(`src/data/daily/${file}.ts`);
  const id = source.match(/^ {2}id: '([^']+)',$/m)?.[1];
  const lesson = source.match(/^const MODULE_PATH = '([^']+)';$/m)?.[1];
  assert(id && lesson, `${file}: pack id and MODULE_PATH`);
  return { id, lesson };
});
const withdrawn = [...read('src/data/daily/withdrawn.ts').matchAll(/\{ id: '([^']+)', parentModulePath: '([^']+)' \}/g)].map(
  ([, id, lesson]) => ({ id, lesson }),
);
assert(packs.length > 0 && withdrawn.length > 0);
const registeredIds = new Set(packs.map((pack) => pack.id));
const withdrawnIds = new Set(withdrawn.map((record) => record.id));
assert.deepEqual([...registeredIds].filter((id) => withdrawnIds.has(id)), [], 'an id is both registered and withdrawn');

// Expected curriculum order: first sidebar section (astro.config.mjs) holding the lesson, then the
// subdirectory path inside it, then the lesson's sidebar.order.
const config = read('astro.config.mjs');
const sections = [];
for (const [, label, directory] of config.matchAll(/\{ label: '([^']+)'[^\n]*?autogenerate: \{ directory: '([^']+)'/g)) {
  if (!sections.some((section) => section.directory === directory)) sections.push({ label, directory });
}
function place(lesson) {
  const id = lesson.replace(/^\/|\/$/g, '');
  const index = sections.findIndex((section) => id === section.directory || id.startsWith(`${section.directory}/`));
  assert(index >= 0, `${lesson} is in no sidebar section`);
  const markdown = read(`src/content/docs/${id}.md`);
  const order = Number(markdown.match(/^sidebar:\n(?: {2}\w+:[^\n]*\n)*? {2}order: (\d+)$/m)?.[1] ?? Number.MAX_VALUE);
  const subdir = id.slice(sections[index].directory.length + 1).split('/').slice(0, -1).join('/');
  return { index, subdir, order, label: sections[index].label };
}
// Astro's text escaping (escapeHTML in astro/runtime/server/escape.js): every &, <, >, ' and ".
const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' };
const escapeHtml = (text) => text.replace(/[&<>'"]/g, (character) => htmlEntities[character]);
const expected = [...packs].sort((a, b) => {
  const pa = place(a.lesson);
  const pb = place(b.lesson);
  return pa.index - pb.index || pa.subdir.localeCompare(pb.subdir, 'en', { numeric: true }) || pa.order - pb.order;
});

const linkTargets = (html) => [...html.matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>/g)].map(([, href]) => href);
const dailyLinks = (html) => linkTargets(html).filter((href) => href.startsWith('/daily/'));
const inlineJson = (html, attribute) => {
  const raw = html.match(new RegExp(`<script type="application/json" ${attribute}>([\\s\\S]*?)</script>`))?.[1];
  assert(raw, `inline JSON ${attribute}`);
  return JSON.parse(raw);
};

// Hub: registered packs only, in curriculum order, newcomer starts at the first one.
const hub = readBuiltPage('daily');
assert.match(hub, /data-daily-hub/);
assert.doesNotMatch(hub, /count\.js|goatcounter/i);
const index = inlineJson(hub, 'data-daily-index');
assert.deepEqual(index.map((entry) => entry.id), expected.map((pack) => pack.id), 'hub index order');
assert.deepEqual(
  index.map((entry) => entry.course),
  expected.map((pack) => place(pack.lesson).label),
  'each card names its sidebar section (H3)',
);
assert.deepEqual(
  [...hub.matchAll(/data-pack-row data-pack-id="([^"]+)"/g)].map(([, id]) => id),
  expected.map((pack) => pack.id),
  'hub directory order',
);
assert.deepEqual(
  [...hub.matchAll(/<span class="dd-hub-pack-meta"[^>]*>\s*([^<·]+?) · (Module [\d.]+) · /g)].map(([, track, module]) => `${track.trim()} · ${module}`),
  expected.map((pack) => `${escapeHtml(place(pack.lesson).label)} · Module ${pack.lesson.match(/module-(\d+(?:\.\d+)*)/)[1]}`),
  'each catalogue card names its track and lesson number (H3)',
);
assert.equal(hub.match(/href="([^"]+)" data-hub-start/)?.[1], `/daily/${expected[0].id}/`, 'Start here');
assert.equal(expected[0].id, 'ztt-module-0.1', 'the first Fundamentals pack starts the newcomer path');
assert.deepEqual(
  inlineJson(hub, 'data-daily-withdrawn').map((record) => [record.id, record.parentModulePath]),
  withdrawn.map((record) => [record.id, record.lesson]),
);

// Without JavaScript, every /daily/#<id> still has a static target on the hub: a registered id links
// its pack page and a withdrawn id its lesson (G3).
const direct = hub.match(/<noscript>(?:(?!<\/noscript>)[\s\S])*?data-hub-direct-links[\s\S]*?<\/noscript>/)?.[0];
assert(direct, 'the hub has no-script pack links');
const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
for (const pack of packs) {
  assert.match(direct, new RegExp(`<li id="${escapeRe(pack.id)}"[^>]*>\\s*<a [^>]*href="/daily/${escapeRe(pack.id)}/"`), `no-script target ${pack.id}`);
}
for (const record of withdrawn) {
  assert.match(direct, new RegExp(`<li id="${escapeRe(record.id)}"[^>]*>[^<]*<a [^>]*href="${escapeRe(record.lesson)}"`), `no-script target ${record.id}`);
}

// Registered ids serve practice for their own pack; withdrawn ids serve the lesson notice.
for (const pack of packs) {
  const html = readBuiltPage(`daily/${pack.id}`);
  assert.equal(inlineJson(html, 'data-daily-pack').id, pack.id, `/daily/${pack.id}/ practice`);
  assert.match(html, /data-daily-root/);
  assert.doesNotMatch(html, /data-daily-withdrawn-notice|count\.js|goatcounter/i);
}
for (const record of withdrawn) {
  const html = readBuiltPage(`daily/${record.id}`);
  assert.match(html, /data-daily-withdrawn-notice/, `/daily/${record.id}/ notice`);
  assert.doesNotMatch(html, /data-daily-pack|data-daily-root/);
  assert.equal(html.match(/href="([^"]+)" data-withdrawn-lesson/)?.[1], record.lesson, `/daily/${record.id}/ lesson link`);
}

// Every /daily/ link on the built site reaches a page that exists (no 404).
function* htmlFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* htmlFiles(path);
    else if (entry.name.endsWith('.html')) yield path;
  }
}
let pages = 0;
const fragments = new Set();
// A hub fragment may also name an element on the hub itself (a track or section anchor, Today, ...).
const hubElementIds = new Set([...hub.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id));
for (const file of htmlFiles(dist)) {
  pages += 1;
  for (const href of dailyLinks(readFileSync(file, 'utf8'))) {
    const url = new URL(href, 'https://kube-dojo.github.io');
    assert(existsSync(join(dist, url.pathname, 'index.html')), `${file}: ${href} has no built page`);
    if (url.pathname === '/daily/' && url.hash) {
      const id = decodeURIComponent(url.hash.slice(1));
      fragments.add(id);
      assert(
        registeredIds.has(id) || withdrawnIds.has(id) || hubElementIds.has(id),
        `${file}: ${href} names no pack, withdrawn id or hub anchor`,
      );
    }
  }
}

// Lessons: a registered pack's lesson links it; a withdrawn pack's lesson has no banner.
for (const pack of packs) {
  const html = readBuiltPage(pack.lesson.slice(1));
  const links = dailyLinks(html);
  // Lessons link a pack only through the hub fragment, which always loads (G3).
  assert(links.includes(`/daily/#${pack.id}`), `${pack.lesson} links /daily/#${pack.id} (${links.join(', ')})`);
  assert(!links.includes(`/daily/${pack.id}/`), `${pack.lesson} links the pack page directly`);
}
const withdrawnLesson = readBuiltPage('k8s/cka/part1-cluster-architecture/module-1.1-control-plane');
assert.doesNotMatch(withdrawnLesson, /class="[^"]*\bkd-daily-banner\b/);
assert(dailyLinks(withdrawnLesson).includes('/daily/'), 'the header links the hub');
const englishHome = readBuiltPage('');
for (const [region, markup] of [
  ['hero', /<div class="hero-cta"[^>]*>[\s\S]*?<\/div>/],
  ['desktop navigation', /<nav class="kd-nav"[^>]*>[\s\S]*?<\/nav>/],
  ['mobile menu', /<nav class="kd-mobile-nav"[^>]*>[\s\S]*?<\/nav>/],
]) {
  assert.deepEqual(dailyLinks(englishHome.match(markup)?.[0] ?? ''), ['/daily/'], `English home page ${region}`);
}
assert.deepEqual(dailyLinks(readBuiltPage('uk')), [], 'the Ukrainian home page has no Daily Dojo link');

console.log(
  `Part 1: verified the hub (${packs.length} packs in curriculum order, Start here ${expected[0].id}), ` +
    `${packs.length} practice pages, ${withdrawn.length} withdrawn notices, ` +
    `and every /daily/ link on ${pages} built pages (${fragments.size} distinct hub fragments).`,
);

// Part 1 (continued): each pack page ships only its own pack, so no other pack's lessons reach the browser.
// The page's module scripts and every chunk they import, read from dist/.
function dailyScripts(html) {
  const seen = new Map();
  const queue = [...html.matchAll(/src="(\/_astro\/[^"]+\.js)"/g)].map((m) => m[1]);
  while (queue.length > 0) {
    const file = queue.shift();
    if (seen.has(file)) continue;
    const text = readFileSync(join(dist, file), 'utf8');
    seen.set(file, text);
    for (const m of text.matchAll(/from\s*"\.\/([^"]+\.js)"|import\s*"\.\/([^"]+\.js)"/g)) queue.push(`/_astro/${m[1] ?? m[2]}`);
  }
  return [...seen].map(([file, text]) => ({ file, text }));
}
const allUnitIds = index.flatMap((entry) => entry.units.map((unit) => unit[0]));
for (const pack of packs) {
  const html = readBuiltPage(`daily/${pack.id}`);
  assert.deepEqual(
    inlineJson(html, 'data-daily-pack').units.map((unit) => unit.id),
    index.find((entry) => entry.id === pack.id).units.map((unit) => unit[0]),
    `/daily/${pack.id}/ inlines exactly its own units`,
  );
  for (const script of dailyScripts(html)) {
    const leaked = allUnitIds.filter((unitId) => script.text.includes(`"${unitId}"`) || script.text.includes(`\`${unitId}\``));
    assert.deepEqual(leaked, [], `/daily/${pack.id}/ script ${script.file} must not carry lesson data`);
  }
}

// Part 2: the browser walkthrough on the first pack in curriculum order.
const walkPack = inlineJson(readBuiltPage(`daily/${expected[0].id}`), 'data-daily-pack');
const packRoute = `/daily/${walkPack.id}/`;
const lessonPath = walkPack.parentModulePath;
const [unit1, unit2] = walkPack.units;
assert(unit1 && unit2, `${walkPack.id} needs at least two units for the walkthrough`);
const lessonHtml = readBuiltPage(lessonPath.slice(1));
for (const unit of walkPack.units) {
  assert(lessonHtml.includes(`id="${unit.parentAnchor}"`), `${lessonPath} has no heading id="${unit.parentAnchor}" (${unit.id})`);
}
// The next day's plan, as the player computes it: one due review plus the next new unit.
const nextDayPlan = unit1.reviewMinutes + unit2.estimatedMinutes > 5 ? 'choice' : 'both';
const AXE_SOURCE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

// Answer every check of the active unit: the first check right or wrong, any others right.
// Each "Check answer" re-renders the unit, so every check is looked up again.
function answerExpression(correct) {
  return `(() => {
    const count = document.querySelectorAll('.dd-check').length;
    for (let i = 0; i < count; i += 1) {
      const want = i === 0 ? '${correct}' : 'true';
      document.querySelectorAll('.dd-check')[i].querySelector('input[type="radio"][data-correct="' + want + '"]').click();
      const submit = document.querySelectorAll('.dd-check')[i].querySelector('[data-check-submit]');
      submit.focus();
      submit.click();
    }
  })()`;
}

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
// Transitions are switched off first, so axe reads each theme's settled colours without waiting.
async function assertNoSeriousAxe(cdp, sessionId, label) {
  await evalValue(cdp, sessionId, AXE_SOURCE);
  await evalValue(cdp, sessionId, `(() => {
    const style = document.createElement('style');
    style.dataset.e2eNoTransitions = '';
    style.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }';
    document.head.appendChild(style);
  })()`);
  const originalTheme = await evalValue(cdp, sessionId, 'document.documentElement.dataset.theme');
  for (const width of [360, 1280]) {
    await cdp.send('Emulation.setDeviceMetricsOverride',
      { width, height: width === 360 ? 780 : 900, deviceScaleFactor: 1, mobile: width === 360 }, sessionId);
    for (const theme of ['light', 'dark']) {
      await evalValue(cdp, sessionId, `document.documentElement.dataset.theme = ${JSON.stringify(theme)}`);
      const violations = await evalValue(cdp, sessionId, `axe.run(document, { runOnly: { type: 'tag', values: ${JSON.stringify(AXE_TAGS)} } })
        .then((r) => r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) })))`);
      assert.deepEqual(violations, [], `axe serious/critical violations on ${label} at ${width}px ${theme}: ${JSON.stringify(violations)}`);
    }
  }
  await evalValue(cdp, sessionId, `document.documentElement.dataset.theme = ${JSON.stringify(originalTheme)}`);
  await evalValue(cdp, sessionId, 'document.querySelector("style[data-e2e-no-transitions]")?.remove()');
  await cdp.send('Emulation.clearDeviceMetricsOverride', {}, sessionId);
}

async function reloadPack(cdp, sessionId) {
  await evalValue(cdp, sessionId, 'window.dailyTestBeforeReload = true');
  await cdp.send('Page.reload', {}, sessionId);
  await waitForCondition(cdp, sessionId,
    '!window.dailyTestBeforeReload && document.querySelector("[data-daily-root]")?.dataset.dailyMounted === "true"',
    `${packRoute} mounted after reload`);
}

const text = (cdp, sessionId, selector) =>
  evalValue(cdp, sessionId, `document.querySelector(${JSON.stringify(selector)})?.textContent.trim() ?? null`);
const savedRecord = async (cdp, sessionId) =>
  JSON.parse(await evalValue(cdp, sessionId, 'window.localStorage.getItem("kubedojo-daily-v1")'));

async function main({ timezoneId, firstInstant, nextInstant, today, tomorrow, reviewDate, retryDate }) {
  const axe = timezoneId === 'UTC';
  const chromeBin = findChromeBinary();
  const userDataDir = mkdtempSync(path.join(os.tmpdir(), 'kubedojo-daily-e2e-'));
  const { server, baseUrl } = await startStaticServer(dist);
  const chrome = spawn(
    chromeBin,
    ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--remote-debugging-port=0', `--user-data-dir=${userDataDir}`, 'about:blank'],
    { stdio: ['ignore', 'ignore', 'pipe'], detached: true },
  );

  let cdp;
  try {
    cdp = new CdpClient(await waitForDevToolsPort(chrome));
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    await cdp.send('Page.enable', {}, sessionId);
    await cdp.send('Runtime.enable', {}, sessionId);
    await cdp.send('Network.enable', {}, sessionId);
    await cdp.send('Emulation.setTimezoneOverride', { timezoneId }, sessionId);
    const firstClock = await setClock(cdp, sessionId, firstInstant);

    let recordingDaily = false;
    const dailyRequests = [];
    const dailyHttpErrors = [];
    cdp.on('Network.requestWillBeSent', (params) => {
      if (recordingDaily) dailyRequests.push(params.request?.url ?? '');
    });
    cdp.on('Network.responseReceived', (params) => {
      if (recordingDaily && (params.response?.status ?? 0) >= 400) {
        dailyHttpErrors.push({ url: params.response.url, status: params.response.status });
      }
    });

    // The hub on a first visit: Start here opens the first pack, Your packs stays hidden.
    recordingDaily = true;
    await cdp.send('Page.navigate', { url: `${baseUrl}/daily/` }, sessionId);
    await waitForCondition(cdp, sessionId, 'document.querySelector("[data-daily-hub]")?.dataset.dailyMounted === "true"', 'hub mounted');
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-hub-start]")?.getAttribute("href")'), packRoute);
    assert.equal(await evalValue(cdp, sessionId, 'getComputedStyle(document.querySelector("[data-hub-yours]")).display'), 'none');
    if (axe) await assertNoSeriousAxe(cdp, sessionId, 'hub first visit');
    recordingDaily = false;

    // The lesson's Daily Dojo link goes through the hub, which replaces itself: Back returns to the lesson.
    await cdp.send('Page.navigate', { url: `${baseUrl}${lessonPath}` }, sessionId);
    const lessonLink = `a[href="/daily/#${walkPack.id}"]`;
    await waitForCondition(cdp, sessionId, `document.readyState === "complete" && document.querySelector(${JSON.stringify(lessonLink)})`, 'lesson Daily Dojo link');
    recordingDaily = true;
    await evalValue(cdp, sessionId, `document.querySelector(${JSON.stringify(lessonLink)}).click()`);
    await waitForCondition(cdp, sessionId,
      `location.pathname === ${JSON.stringify(packRoute)} && document.querySelector("[data-daily-root]")?.dataset.dailyMounted === "true"`,
      'the lesson link reaches the pack page');
    const history = await cdp.send('Page.getNavigationHistory', {}, sessionId);
    assert.equal(new URL(history.entries[history.currentIndex].url).pathname, packRoute);
    assert.equal(new URL(history.entries[history.currentIndex - 1].url).pathname, lessonPath, 'Back from the pack page returns to the lesson');
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelectorAll("[data-unit-select]").length'), walkPack.units.length);
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-unit-id]").dataset.unitId'), unit1.id);
    if (axe) await assertNoSeriousAxe(cdp, sessionId, 'pack first visit');

    // A right answer saves the unit, due tomorrow; focus stays on the control and the live region speaks.
    await evalValue(cdp, sessionId, answerExpression(true));
    await waitForCondition(cdp, sessionId, 'document.querySelector(\'[data-unit-result="correct"]\')', 'unit 1 recorded correct');
    assert.equal(await evalValue(cdp, sessionId, 'document.activeElement?.dataset.checkSubmit ?? document.activeElement?.tagName'), unit1.checks.at(-1).id);
    assert.match(await text(cdp, sessionId, '[data-daily-live]'), /^Correct\. (?!Correct\.).*Unit complete!/);
    if (axe) await assertNoSeriousAxe(cdp, sessionId, 'answered right');
    const afterUnit1 = await savedRecord(cdp, sessionId);
    assert.deepEqual(afterUnit1, {
      version: 1,
      streak: { current: 1, best: 1, lastActiveDate: today, resumedAfterGap: false },
      units: { [unit1.id]: { completedAt: today, lastReviewedAt: today, nextReviewAt: tomorrow, intervalIndex: 0, reviewCount: 1, lastOutcome: 'correct' } },
    });
    assert.equal(await text(cdp, sessionId, `[data-unit-select="${unit1.id}"] .dd-pill-badge`), `Done · ${today}`, `done date in ${timezoneId}`);
    assert.equal(await text(cdp, sessionId, '.dd-tag-done'), `Next review: ${tomorrow}`);
    assert.match(await text(cdp, sessionId, '.dd-result-text'), new RegExp(`next review due ${tomorrow}`));

    // It survives a reload, and the page then opens the next new unit.
    await reloadPack(cdp, sessionId);
    assert.equal(await text(cdp, sessionId, '[data-stat="completed"] .dd-stat-value'), `1 / ${walkPack.units.length}`);
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-unit-id]").dataset.unitId'), unit2.id);

    // A missed first attempt saves nothing.
    await evalValue(cdp, sessionId, answerExpression(false));
    await waitForCondition(cdp, sessionId, 'document.querySelector(\'[data-unit-result="missed"]\')', 'unit 2 recorded missed');
    if (axe) await assertNoSeriousAxe(cdp, sessionId, 'answered wrong');
    await reloadPack(cdp, sessionId);
    assert.deepEqual(await savedRecord(cdp, sessionId), afterUnit1);
    assert.equal(await text(cdp, sessionId, `[data-unit-select="${unit2.id}"] .dd-pill-badge`), 'New');

    // The next day: one due review and the review-or-new plan.
    await cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: firstClock }, sessionId);
    const nextClock = await setClock(cdp, sessionId, nextInstant);
    await reloadPack(cdp, sessionId);
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-plan-mode]")?.dataset.planMode'), nextDayPlan);
    assert.equal(await text(cdp, sessionId, '[data-stat="due"] .dd-stat-value'), '1');
    if (axe) await assertNoSeriousAxe(cdp, sessionId, 'next-day plan');
    await evalValue(cdp, sessionId, 'document.querySelector(\'[data-plan-action="new"]\').click()');
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-unit-id]").dataset.unitId'), unit2.id);
    await evalValue(cdp, sessionId, 'document.querySelector(\'[data-plan-action="review"]\').click()');
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-unit-id]").dataset.unitId'), unit1.id);
    assert.equal(await text(cdp, sessionId, '.dd-tag-done'), `Due since ${tomorrow}`);

    // The right review moves the unit to 3 days and the streak to 2; a later answer is not scored.
    await evalValue(cdp, sessionId, answerExpression(true));
    await waitForCondition(cdp, sessionId, 'document.querySelector(\'[data-unit-result="correct"]\')', 'due review recorded');
    const afterReview = await savedRecord(cdp, sessionId);
    assert.equal(afterReview.streak.current, 2);
    assert.deepEqual(afterReview.units[unit1.id], {
      completedAt: today, lastReviewedAt: tomorrow, nextReviewAt: reviewDate, intervalIndex: 1, reviewCount: 2, lastOutcome: 'correct',
    });
    await evalValue(cdp, sessionId, answerExpression(false));
    assert.match(await text(cdp, sessionId, '.dd-feedback-hint'), new RegExp(`^Not scored: only your first answer counts\\. Next review: ${reviewDate}\\.$`));
    assert.deepEqual(await savedRecord(cdp, sessionId), afterReview);

    // A missed review resets the unit to one day. Re-opening the active unit keeps its answers, so
    // a fresh attempt starts from another unit.
    await evalValue(cdp, sessionId, `document.querySelector('[data-unit-select="${unit2.id}"]').click()`);
    await evalValue(cdp, sessionId, `document.querySelector('[data-unit-select="${unit1.id}"]').click()`);
    await evalValue(cdp, sessionId, answerExpression(false));
    assert.match(await text(cdp, sessionId, '.dd-feedback-hint'), new RegExp(`Next review: ${retryDate}`));
    assert.match(await text(cdp, sessionId, '.dd-result-text'), new RegExp(`Next review due ${retryDate}`));

    // A version-1 record saved before (every unit done, a stored miss) loads and is not rewritten.
    const legacyRaw = JSON.stringify({
      ...afterUnit1,
      units: Object.fromEntries(walkPack.units.map((unit) => [unit.id, { ...afterUnit1.units[unit1.id], nextReviewAt: retryDate, lastOutcome: 'missed' }])),
    });
    await evalValue(cdp, sessionId, `localStorage.setItem("kubedojo-daily-v1", ${JSON.stringify(legacyRaw)})`);
    await reloadPack(cdp, sessionId);
    assert.equal(await evalValue(cdp, sessionId, 'localStorage.getItem("kubedojo-daily-v1")'), legacyRaw);
    assert.match(await text(cdp, sessionId, '[data-plan-mode="caught-up"]'), new RegExp(`Next scheduled review: ${retryDate}`));

    // The hub shows that progress and writes nothing.
    await cdp.send('Page.navigate', { url: `${baseUrl}/daily/` }, sessionId);
    await waitForCondition(cdp, sessionId, 'document.querySelector("[data-daily-hub]")?.dataset.dailyMounted === "true"', 'hub mounted (returning)');
    const total = walkPack.units.length;
    assert.equal(await text(cdp, sessionId, `[data-pack-status="${walkPack.id}"]`), `${total} of ${total} done`);
    assert.match(await text(cdp, sessionId, '[data-hub-today]'), /All caught up/);
    assert.equal(await evalValue(cdp, sessionId, 'localStorage.getItem("kubedojo-daily-v1")'), legacyRaw, 'opening the hub writes nothing');
    if (axe) await assertNoSeriousAxe(cdp, sessionId, 'hub returning');

    // The active unit's module-section and exercise links, then the section anchor in the lesson.
    await cdp.send('Page.navigate', { url: `${baseUrl}${packRoute}` }, sessionId);
    await waitForCondition(cdp, sessionId, 'document.querySelector("[data-daily-root]")?.dataset.dailyMounted === "true"', 'pack page mounted again');
    const activeId = await evalValue(cdp, sessionId, 'document.querySelector("[data-unit-id]").dataset.unitId');
    const active = walkPack.units.find((unit) => unit.id === activeId);
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-parent-link]").getAttribute("href")'), `${lessonPath}#${active.parentAnchor}`);
    const labHref = await evalValue(cdp, sessionId, 'document.querySelector("[data-lab-link]")?.getAttribute("href") ?? null');
    assert.equal(labHref, active.labUrl, 'the exercise link is the unit\'s lab URL');
    await cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: nextClock }, sessionId);
    recordingDaily = false;
    await evalValue(cdp, sessionId, 'document.querySelector("[data-parent-link]").click()');
    await waitForCondition(cdp, sessionId,
      `location.pathname === ${JSON.stringify(lessonPath)} && Boolean(document.getElementById(${JSON.stringify(active.parentAnchor)}))`,
      'module-section anchor');

    // No analytics, external or failed request from any /daily/ page.
    assert.deepEqual(dailyRequests.filter((url) => /count\.js|goatcounter/i.test(url)), [], 'analytics requests on /daily/');
    assert.deepEqual(dailyRequests.filter((url) => !url.startsWith(baseUrl) && !url.startsWith('data:')), [], 'external requests on /daily/');
    assert.deepEqual(dailyHttpErrors, [], 'HTTP >= 400 responses on /daily/');
    console.log(`Walked ${walkPack.id} in ${timezoneId}: ${dailyRequests.length} same-site /daily/ requests, none to analytics or other hosts${axe ? '; axe clean in 6 states x 2 widths x 2 themes' : ''}.`);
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

// 23:30 UTC on Dec 3 is already Dec 4 in Kyiv, so the saved dates must follow the learner's local day.
await main({
  timezoneId: 'UTC', firstInstant: '2026-12-03T23:30:00Z', nextInstant: '2026-12-04T23:30:00Z',
  today: '2026-12-03', tomorrow: '2026-12-04', reviewDate: '2026-12-07', retryDate: '2026-12-05',
});
await main({
  timezoneId: 'Europe/Kyiv', firstInstant: '2026-12-03T23:30:00Z', nextInstant: '2026-12-04T23:30:00Z',
  today: '2026-12-04', tomorrow: '2026-12-05', reviewDate: '2026-12-08', retryDate: '2026-12-06',
});
