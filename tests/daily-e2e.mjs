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
function answerFirstPass(correct) {
  const count = document.querySelectorAll('.dd-check').length;
  for (let i = 0; i < count; i += 1) {
    const want = i === 0 ? correct : true;
    document.querySelectorAll('.dd-check')[i].querySelector(`input[type="radio"][data-correct="${want}"]`).click();
    const submit = document.querySelectorAll('.dd-check')[i].querySelector('[data-check-submit]');
    submit.focus();
    submit.click();
  }
}


// Answer the active unit's questions in order, the first right or wrong and any others right. A due
// review shows one question at a time, so each next question is looked up after the previous answer.
function answerReview(correct) {
  for (let i = 0; i < 6; i += 1) {
    const open = [...document.querySelectorAll('.dd-check')].find((f) => f.querySelector('[data-check-submit]') && !f.querySelector('[data-feedback-for]'));
    if (!open) return;
    const want = i === 0 ? correct : true;
    open.querySelector(`input[type="radio"][data-correct="${want}"]`).click();
    const submit = open.querySelector('[data-check-submit]');
    submit.focus();
    submit.click();
  }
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
    const handlers = this.listeners.get(method) ?? new Set();
    handlers.add(handler);
    this.listeners.set(method, handlers);
    return () => handlers.delete(handler);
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

// Match the destination's main-frame commit. Waiting for full load is optional because the
// closed-book checks deliberately hold a module request while inspecting the new document.
async function waitForNavigation(cdp, sessionId, action, { url, waitForLoad = false } = {}) {
  let loaderId;
  const loaded = new Set();
  const matches = (frameId, eventSession) => frameId === cdp.mainFrameId && eventSession === sessionId;
  let resolveNavigation;
  const navigation = new Promise((resolve) => {
    resolveNavigation = resolve;
  });
  const offCommit = cdp.on('Page.frameNavigated', ({ frame }, eventSession) => {
    if (!matches(frame.id, eventSession) || (url && frame.url !== url)) return;
    loaderId = frame.loaderId;
    if (!waitForLoad || loaded.has(loaderId)) resolveNavigation();
  });
  const offLoad = waitForLoad && cdp.on('Page.lifecycleEvent', (event, eventSession) => {
    if (event.name !== 'load' || !matches(event.frameId, eventSession)) return;
    loaded.add(event.loaderId);
    if (event.loaderId === loaderId) resolveNavigation();
  });
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timed out waiting for navigation to ${url ?? 'the reloaded page'}`)), 10000);
  });
  try {
    await Promise.race([Promise.all([navigation, action()]), timeout]);
  } finally {
    clearTimeout(timer);
    offCommit();
    if (offLoad) offLoad();
  }
}

function navigate(cdp, sessionId, url) {
  return waitForNavigation(cdp, sessionId, async () => {
    const { errorText } = await cdp.send('Page.navigate', { url }, sessionId);
    if (errorText) throw new Error(`Could not navigate to ${url}: ${errorText}`);
  }, { url });
}

const replacedContext = /^CDP Runtime\.(?:evaluate|callFunctionOn): (?:Inspected target navigated or closed|Cannot find context with specified id|Execution context was destroyed)\.?$/;

async function waitForCondition(cdp, sessionId, condition, label, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const ready = typeof condition === 'string'
        ? (await cdp.send('Runtime.evaluate', { expression: `Boolean(${condition})`, returnByValue: true }, sessionId)).result?.value
        : await condition();
      if (ready === true) return;
    } catch (error) {
      if (!replacedContext.test(error.message)) throw error;
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`Timed out waiting for condition: ${label}`);
}

async function evalValue(cdp, sessionId, expression, ...args) {
  const options = { returnByValue: true, awaitPromise: true };
  const res = typeof expression === 'function'
    ? await cdp.send('Runtime.callFunctionOn', {
      ...options,
      functionDeclaration: expression.toString(),
      executionContextId: cdp.pageContextId,
      arguments: args.map((value) => ({ value })),
    }, sessionId)
    : await cdp.send('Runtime.evaluate', { ...options, expression }, sessionId);
  if (res.exceptionDetails) {
    throw new Error(`Page evaluation failed: ${res.exceptionDetails.text}`);
  }
  return res.result?.value;
}

async function setClock(cdp, sessionId, instant) {
  const fixedMs = Date.parse(instant);
  if (!Number.isFinite(fixedMs)) throw new Error(`Invalid test clock instant: ${instant}`);
  const { identifier } = await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => {
      const fixedMs = ${fixedMs};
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

// Brings the page to the top and returns the scroll position the next axe run will see. The player starts a
// smooth scroll to the lesson heading when it mounts or re-renders; that animation is still running, and
// re-applies its own offset, after a single scrollTo(0, 0). So wait until the scroll position holds for
// several frames, scroll to the top without animation, and give the browser two frames to apply it.
async function scrollToTop(cdp, sessionId) {
  return evalValue(cdp, sessionId, async () => {
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    let held = 0;
    let last = window.scrollY;
    for (let waited = 0; held < 6; waited++) {
      if (waited > 600) throw new Error(`The page kept scrolling for ${waited} frames (scrollY ${window.scrollY})`);
      await frame();
      held = window.scrollY === last ? held + 1 : 0;
      last = window.scrollY;
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    await frame();
    await frame();
    return window.scrollY;
  });
}

// Fails when the current page state has a serious or critical axe violation at either width or theme.
// Transitions are switched off first, so axe reads each theme's settled colours without waiting. The
// page is read from the top, re-checked after every width and theme change: axe's target-size rule
// counts a link the sticky site header covers at the current scroll position as too small, which says
// nothing about the link itself.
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
      await evalValue(cdp, sessionId, setTheme, theme);
      assert.equal(await scrollToTop(cdp, sessionId), 0, `${label} at ${width}px ${theme}: the page is at the top before axe runs`);
      const violations = await evalValue(cdp, sessionId, (tags) => axe.run(document, { runOnly: { type: 'tag', values: tags } })
        .then((r) => r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }))), AXE_TAGS);
      assert.deepEqual(violations, [], `axe serious/critical violations on ${label} at ${width}px ${theme}: ${JSON.stringify(violations)}`);
    }
  }
  await evalValue(cdp, sessionId, setTheme, originalTheme);
  await evalValue(cdp, sessionId, 'document.querySelector("style[data-e2e-no-transitions]")?.remove()');
  await cdp.send('Emulation.clearDeviceMetricsOverride', {}, sessionId);
}

async function reloadPack(cdp, sessionId) {
  await waitForNavigation(cdp, sessionId, () => cdp.send('Page.reload', {}, sessionId));
  await waitForCondition(cdp, sessionId,
    'document.querySelector("[data-daily-root]")?.dataset.dailyMounted === "true"', 'pack mounted after reload');
}

const text = (cdp, sessionId, selector) =>
  evalValue(cdp, sessionId, (query) => document.querySelector(query)?.textContent.trim() ?? null, selector);
const click = (cdp, sessionId, selector) =>
  evalValue(cdp, sessionId, (query) => document.querySelector(query).click(), selector);
const setTheme = (theme) => { document.documentElement.dataset.theme = theme; };
const storeDailyRecord = (record) => { localStorage.setItem('kubedojo-daily-v1', record); };
const savedRecord = async (cdp, sessionId) =>
  JSON.parse(await evalValue(cdp, sessionId, 'window.localStorage.getItem("kubedojo-daily-v1")'));


// One headless Chrome on a static server over dist/, with one attached page session.
async function launchBrowser() {
  const chromeBin = findChromeBinary();
  const userDataDir = mkdtempSync(path.join(os.tmpdir(), 'kubedojo-daily-e2e-'));
  const { server, baseUrl } = await startStaticServer(dist);
  const chrome = spawn(
    chromeBin,
    ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--remote-debugging-port=0', `--user-data-dir=${userDataDir}`, 'about:blank'],
    { stdio: ['ignore', 'ignore', 'pipe'], detached: true },
  );
  let cdp;
  const close = async () => {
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
  };
  try {
    cdp = new CdpClient(await waitForDevToolsPort(chrome));
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    await cdp.send('Page.enable', {}, sessionId);
    const { frameTree } = await cdp.send('Page.getFrameTree', {}, sessionId);
    cdp.mainFrameId = frameTree.frame.id;
    cdp.on('Runtime.executionContextCreated', ({ context }, eventSession) => {
      if (eventSession === sessionId && context.auxData?.isDefault && context.auxData.frameId === cdp.mainFrameId) {
        cdp.pageContextId = context.id;
      }
    });
    await cdp.send('Runtime.enable', {}, sessionId);
    await cdp.send('Network.enable', {}, sessionId);
    return { cdp, sessionId, baseUrl, close };
  } catch (error) {
    await close();
    throw error;
  }
}

async function main({ timezoneId, firstInstant, nextInstant, today, tomorrow, reviewDate, retryDate }) {
  const axe = timezoneId === 'UTC';
  const { cdp, sessionId, baseUrl, close } = await launchBrowser();
  try {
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
    await navigate(cdp, sessionId, `${baseUrl}/daily/`);
    await waitForCondition(cdp, sessionId, 'document.querySelector("[data-daily-hub]")?.dataset.dailyMounted === "true"', 'hub mounted');
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-hub-start]")?.getAttribute("href")'), packRoute);
    assert.equal(await evalValue(cdp, sessionId, 'getComputedStyle(document.querySelector("[data-hub-yours]")).display'), 'none');
    if (axe) await assertNoSeriousAxe(cdp, sessionId, 'hub first visit');
    recordingDaily = false;

    // The lesson's Daily Dojo link goes through the hub, which replaces itself: Back returns to the lesson.
    await navigate(cdp, sessionId, `${baseUrl}${lessonPath}`);
    const lessonLink = `a[href="/daily/#${walkPack.id}"]`;
    await waitForCondition(cdp, sessionId, async () => {
      const links = await evalValue(cdp, sessionId,
        'document.readyState === "complete" ? Array.from(document.links, (link) => link.getAttribute("href")) : []');
      return links.includes(`/daily/#${walkPack.id}`);
    }, 'lesson Daily Dojo link');
    recordingDaily = true;
    await waitForNavigation(cdp, sessionId, () => click(cdp, sessionId, lessonLink), { url: `${baseUrl}${packRoute}` });
    await waitForCondition(cdp, sessionId, async () => (await evalValue(cdp, sessionId,
      'document.querySelector("[data-daily-root]")?.dataset.dailyMounted === "true" ? location.pathname : null')) === packRoute,
    'the lesson link reaches the pack page');
    const history = await cdp.send('Page.getNavigationHistory', {}, sessionId);
    assert.equal(new URL(history.entries[history.currentIndex].url).pathname, packRoute);
    assert.equal(new URL(history.entries[history.currentIndex - 1].url).pathname, lessonPath, 'Back from the pack page returns to the lesson');
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelectorAll("[data-unit-select]").length'), walkPack.units.length);
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-unit-id]").dataset.unitId'), unit1.id);
    // A first pass is open-book: the idea and the worked example come before the question (R1).
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-unit-view]")?.dataset.unitView'), 'first');
    assert.equal(await text(cdp, sessionId, '.dd-idea'), unit1.idea);
    assert.equal(await evalValue(cdp, sessionId, 'document.documentElement.dataset.ddGate'), 'decided');
    if (axe) await assertNoSeriousAxe(cdp, sessionId, 'pack first visit');

    // A right answer saves the unit, due tomorrow; focus moves to the feedback and the live region speaks.
    await evalValue(cdp, sessionId, answerFirstPass, true);
    await waitForCondition(cdp, sessionId, 'document.querySelector(\'[data-unit-result="correct"]\')', 'unit 1 recorded correct');
    assert.equal(await evalValue(cdp, sessionId, 'document.activeElement?.dataset.feedbackFor ?? document.activeElement?.tagName'), unit1.checks.at(-1).id);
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

    // A missed first attempt saves nothing, and there is no immediate "Retry this unit" (R7).
    await evalValue(cdp, sessionId, answerFirstPass, false);
    await waitForCondition(cdp, sessionId, 'document.querySelector(\'[data-unit-result="missed"]\')', 'unit 2 recorded missed');
    assert.match(await text(cdp, sessionId, '.dd-result-text'), /^Not learned yet/);
    assert.equal(await evalValue(cdp, sessionId, '[...document.querySelectorAll("button")].some((b) => /Retry/.test(b.textContent))'), false);
    if (axe) await assertNoSeriousAxe(cdp, sessionId, 'answered wrong');
    // Opening another unit and coming back resumes the missed attempt; a right answer now is not scored.
    await click(cdp, sessionId, `[data-unit-select="${unit1.id}"]`);
    await click(cdp, sessionId, `[data-unit-select="${unit2.id}"]`);
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-unit-result]")?.dataset.unitResult'), 'missed');
    await evalValue(cdp, sessionId, answerFirstPass, true);
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-unit-result]")?.dataset.unitResult'), 'missed');
    assert.deepEqual(await savedRecord(cdp, sessionId), afterUnit1);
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
    await evalValue(cdp, sessionId, answerReview, true);
    await waitForCondition(cdp, sessionId, 'document.querySelector(\'[data-unit-result="correct"]\')', 'due review recorded');
    const afterReview = await savedRecord(cdp, sessionId);
    assert.equal(afterReview.streak.current, 2);
    assert.deepEqual(afterReview.units[unit1.id], {
      completedAt: today, lastReviewedAt: tomorrow, nextReviewAt: reviewDate, intervalIndex: 1, reviewCount: 2, lastOutcome: 'correct',
    });
    await evalValue(cdp, sessionId, answerFirstPass, false);
    assert.match(await text(cdp, sessionId, '.dd-feedback-hint'), new RegExp(`^Not scored: only your first answer counts\\. Next review: ${reviewDate}\\.$`));
    assert.deepEqual(await savedRecord(cdp, sessionId), afterReview);

    // On a later visit the reviewed unit is not due, so opening it is practice and saves nothing (R10).
    await reloadPack(cdp, sessionId);
    await click(cdp, sessionId, `[data-unit-select="${unit1.id}"]`);
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-unit-view]")?.dataset.unitView'), 'practice');
    await evalValue(cdp, sessionId, answerFirstPass, false);
    assert.equal(await text(cdp, sessionId, '.dd-result-text'), `Practice only: this unit is not due until ${reviewDate}, so nothing was saved.`);
    assert.deepEqual(await savedRecord(cdp, sessionId), afterReview);

    // A missed due review resets the unit to one day.
    await evalValue(cdp, sessionId, storeDailyRecord, JSON.stringify(afterUnit1));
    await reloadPack(cdp, sessionId);
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-unit-view]")?.dataset.unitView'), 'review');
    await evalValue(cdp, sessionId, answerReview, false);
    assert.match(await text(cdp, sessionId, '.dd-feedback-hint'), new RegExp(`Next review: ${retryDate}`));
    assert.match(await text(cdp, sessionId, '.dd-result-text'), new RegExp(`Next review due ${retryDate}`));

    // A version-1 record saved before (every unit done, a stored miss) loads and is not rewritten.
    const legacyRaw = JSON.stringify({
      ...afterUnit1,
      units: Object.fromEntries(walkPack.units.map((unit) => [unit.id, { ...afterUnit1.units[unit1.id], nextReviewAt: retryDate, lastOutcome: 'missed' }])),
    });
    await evalValue(cdp, sessionId, storeDailyRecord, legacyRaw);
    await reloadPack(cdp, sessionId);
    assert.equal(await evalValue(cdp, sessionId, 'localStorage.getItem("kubedojo-daily-v1")'), legacyRaw);
    assert.match(await text(cdp, sessionId, '[data-plan-mode="caught-up"]'), new RegExp(`Next scheduled review: ${retryDate}`));

    // The hub shows that progress and writes nothing.
    await navigate(cdp, sessionId, `${baseUrl}/daily/`);
    await waitForCondition(cdp, sessionId, 'document.querySelector("[data-daily-hub]")?.dataset.dailyMounted === "true"', 'hub mounted (returning)');
    const total = walkPack.units.length;
    assert.equal(await text(cdp, sessionId, `[data-pack-status="${walkPack.id}"]`), `${total} of ${total} done`);
    assert.match(await text(cdp, sessionId, '[data-hub-today]'), /All caught up/);
    assert.equal(await evalValue(cdp, sessionId, 'localStorage.getItem("kubedojo-daily-v1")'), legacyRaw, 'opening the hub writes nothing');
    if (axe) await assertNoSeriousAxe(cdp, sessionId, 'hub returning');

    // The active unit's module-section and exercise links, then the section anchor in the lesson.
    await navigate(cdp, sessionId, `${baseUrl}${packRoute}`);
    await waitForCondition(cdp, sessionId, 'document.querySelector("[data-daily-root]")?.dataset.dailyMounted === "true"', 'pack page mounted again');
    const activeId = await evalValue(cdp, sessionId, 'document.querySelector("[data-unit-id]").dataset.unitId');
    const active = walkPack.units.find((unit) => unit.id === activeId);
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-parent-link]").getAttribute("href")'), `${lessonPath}#${active.parentAnchor}`);
    const labHref = await evalValue(cdp, sessionId, 'document.querySelector("[data-lab-link]")?.getAttribute("href") ?? null');
    assert.equal(labHref, active.labUrl, 'the exercise link is the unit\'s lab URL');
    await cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: nextClock }, sessionId);
    recordingDaily = false;
    await waitForNavigation(cdp, sessionId, () => click(cdp, sessionId, '[data-parent-link]'), { url: `${baseUrl}${lessonPath}` });
    await waitForCondition(cdp, sessionId, async () => {
      const { route, ids } = await evalValue(cdp, sessionId,
        '({ route: location.pathname, ids: Array.from(document.querySelectorAll("[id]"), (node) => node.id) })');
      return route === lessonPath && ids.includes(active.parentAnchor);
    }, 'module-section anchor');

    // No analytics, external or failed request from any /daily/ page.
    assert.deepEqual(dailyRequests.filter((url) => /count\.js|goatcounter/i.test(url)), [], 'analytics requests on /daily/');
    assert.deepEqual(dailyRequests.filter((url) => !url.startsWith(baseUrl) && !url.startsWith('data:')), [], 'external requests on /daily/');
    assert.deepEqual(dailyHttpErrors, [], 'HTTP >= 400 responses on /daily/');
    console.log(`Walked ${walkPack.id} in ${timezoneId}: ${dailyRequests.length} same-site /daily/ requests, none to analytics or other hosts${axe ? '; axe clean in 6 states x 2 widths x 2 themes' : ''}.`);
  } finally {
    await close();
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

// Part 3: closed-book review on pack pages (#4417 design v4 card DD-3 and follow-ups 1 and 3), in UTC
// on 2026-12-10 with seeded saved progress. Each case names the defect class it fails for.
const REVIEW_DAY = '2026-12-10';
const DEADLINE_MS = Number(read('src/scripts/daily-state.ts').match(/^ {2}playerStartDeadlineMs: (\d+),$/m)?.[1]);
assert(DEADLINE_MS > 0, 'playerStartDeadlineMs is set');

// A record where each listed unit was learned yesterday and is due today.
function dueRecord(unitIds) {
  return JSON.stringify({
    version: 1,
    streak: { current: 1, best: 1, lastActiveDate: '2026-12-09', resumedAfterGap: false },
    units: Object.fromEntries(unitIds.map((id) => [id, {
      completedAt: '2026-12-09', lastReviewedAt: '2026-12-09', nextReviewAt: REVIEW_DAY, intervalIndex: 0, reviewCount: 1, lastOutcome: 'correct',
    }])),
  });
}
const packOf = (id) => inlineJson(readBuiltPage(`daily/${id}`), 'data-daily-pack');
const unitById = (id) => DAILY_UNITS.get(id);
const DAILY_UNITS = new Map(packs.flatMap((pack) => packOf(pack.id).units.map((unit) => [unit.id, { pack: pack.id, unit }])));
// The player's entry module on a pack page: the page module whose import graph holds the player.
function playerEntry(packId) {
  const html = readBuiltPage(`daily/${packId}`);
  const entries = [...html.matchAll(/<script type="module" src="(\/_astro\/[^"]+\.js)"/g)].map((m) => m[1]);
  const entry = entries.find((src) => dailyScripts(`src="${src}"`).some((script) => script.text.includes('data-daily-root')));
  assert(entry, `/daily/${packId}/ loads the player as a module script`);
  return entry;
}

// Text a learner can reach: the rendered page without scripts (the inline pack data is not shown).
const PAGE_TEXT = `(() => { const copy = document.body.cloneNode(true); copy.querySelectorAll('script, style').forEach((n) => n.remove()); return copy.textContent.replace(/\\s+/g, ' '); })()`;
const squash = (value) => value.replace(/\s+/g, ' ').trim();
async function axText(cdp, sessionId) {
  const { nodes } = await cdp.send('Accessibility.getFullAXTree', {}, sessionId);
  return squash(nodes.filter((node) => !node.ignored).map((node) => `${node.name?.value ?? ''} ${node.value?.value ?? ''}`).join(' '));
}
const isVisible = (cdp, sessionId, selector) =>
  evalValue(cdp, sessionId, (query) => document.querySelector(query)?.checkVisibility() ?? false, selector);
const storedKeys = `JSON.stringify([localStorage.getItem("kubedojo-daily-v1"), localStorage.getItem("kubedojo-daily-stats-v1")])`;
const explanationText = (option) => squash(option.explanation.replace(/^(Correct\.|Not quite\.)\s*/, ''));

async function closedBook() {
  const { cdp, sessionId, baseUrl, close } = await launchBrowser();
  try {
    await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'UTC' }, sessionId);
    await setClock(cdp, sessionId, `${REVIEW_DAY}T12:00:00Z`);
    await cdp.send('Accessibility.enable', {}, sessionId);
    await cdp.send('Page.setLifecycleEventsEnabled', { enabled: true }, sessionId);
    // Every live-region text, in order, from page start.
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `window.ddLive = [];
        new MutationObserver(() => {
          const live = document.querySelector('[data-daily-live]');
          const said = live ? live.textContent.trim() : '';
          if (said && said !== window.ddLive.at(-1)) window.ddLive.push(said);
        }).observe(document, { subtree: true, childList: true, characterData: true });`,
    }, sessionId);

    // The player's module request: passed, aborted, answered with a throwing body, or held.
    let moduleMode = 'pass';
    let held = [];
    await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*/_astro/*', requestStage: 'Request' }] }, sessionId);
    let entryPath = '';
    cdp.on('Fetch.requestPaused', (params) => {
      const isEntry = entryPath && new URL(params.request.url).pathname === entryPath;
      if (!isEntry || moduleMode === 'pass') {
        cdp.send('Fetch.continueRequest', { requestId: params.requestId }, sessionId).catch(() => {});
      } else if (moduleMode === 'abort') {
        cdp.send('Fetch.failRequest', { requestId: params.requestId, errorReason: 'Aborted' }, sessionId).catch(() => {});
      } else if (moduleMode === 'throw') {
        cdp.send('Fetch.fulfillRequest', {
          requestId: params.requestId,
          responseCode: 200,
          responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }],
          body: Buffer.from('throw new Error("injected player failure");').toString('base64'),
        }, sessionId).catch(() => {});
      } else {
        held.push(params.requestId);
      }
    });
    const release = async () => {
      for (const requestId of held) await cdp.send('Fetch.continueRequest', { requestId }, sessionId);
      held = [];
    };

    async function openSeeded(packId, raw, { wait = 'mounted' } = {}) {
      entryPath = playerEntry(packId);
      await navigate(cdp, sessionId, `${baseUrl}/daily/`);
      await waitForCondition(cdp, sessionId, 'document.readyState === "complete"', 'hub loaded for seeding');
      await evalValue(cdp, sessionId, (record) => {
        localStorage.clear();
        if (record !== null) localStorage.setItem('kubedojo-daily-v1', record);
      }, raw);
      await navigate(cdp, sessionId, `${baseUrl}/daily/${packId}/`);
      if (wait === 'mounted') {
        await waitForCondition(cdp, sessionId, 'document.querySelector("[data-daily-root]")?.dataset.dailyMounted === "true"', `/daily/${packId}/ mounted`);
      } else {
        await waitForCondition(cdp, sessionId, 'document.readyState !== "loading"', `/daily/${packId}/ parsed`);
      }
    }

    const first = packOf(expected[0].id);
    const staticUnit = first.units[0];

    // Lost reading: with JavaScript off, even with a due record saved, the idea and the worked
    // example are shown and in the accessibility tree.
    await openSeeded(first.id, dueRecord([staticUnit.id]));
    await cdp.send('Emulation.setScriptExecutionDisabled', { value: true }, sessionId);
    await waitForNavigation(cdp, sessionId, () => cdp.send('Page.reload', {}, sessionId), { waitForLoad: true });
    let ax = await axText(cdp, sessionId);
    await cdp.send('Emulation.setScriptExecutionDisabled', { value: false }, sessionId);
    for (const fragment of [staticUnit.idea, staticUnit.workedExample.takeaway, 'Turn on JavaScript to check answers']) {
      assert(ax.includes(squash(fragment)), `JavaScript off: "${fragment.slice(0, 60)}" is in the accessibility tree`);
    }
    assert(!ax.includes('The practice player did not start'), 'JavaScript off: no fallback notice');

    // Closed-book leak: with a due record and the player held back, the static reading is neither
    // shown nor in the accessibility tree; once the player starts, only the question shows.
    moduleMode = 'hold';
    await openSeeded(first.id, dueRecord([staticUnit.id]), { wait: 'parsed' });
    await waitForCondition(cdp, sessionId, 'document.readyState === "complete" || document.readyState === "interactive"', 'page parsed with the player held');
    assert.equal(await evalValue(cdp, sessionId, 'document.documentElement.dataset.ddGate'), 'pending');
    assert.equal(await isVisible(cdp, sessionId, '.dd-idea'), false, 'held player: idea hidden');
    assert.equal(await isVisible(cdp, sessionId, '.dd-code'), false, 'held player: example hidden');
    ax = await axText(cdp, sessionId);
    assert(!ax.includes(squash(staticUnit.idea)), 'held player: the idea is not in the accessibility tree');
    assert(!ax.includes(squash(staticUnit.workedExample.takeaway)), 'held player: the example is not in the accessibility tree');
    moduleMode = 'pass';
    await release();
    await waitForCondition(cdp, sessionId, 'document.querySelector("[data-daily-root]")?.dataset.dailyMounted === "true"', 'released player mounted');
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-unit-view]")?.dataset.unitView'), 'review');
    let pageText = await evalValue(cdp, sessionId, PAGE_TEXT);
    assert(!pageText.includes(squash(staticUnit.idea)) && !pageText.includes(squash(staticUnit.workedExample.takeaway)), 'review: no reading before the answer');
    assert(pageText.includes(squash(staticUnit.checks[0].prompt)), 'review: the question shows');
    ax = await axText(cdp, sessionId);
    assert(!ax.includes(squash(staticUnit.idea)), 'review: the idea is not in the accessibility tree');
    // Keyboard: focus starts on the question; Tab, Space and Enter answer it; focus moves to the feedback.
    assert.equal(await evalValue(cdp, sessionId, 'document.activeElement?.dataset.checkQuestion'), staticUnit.checks[0].id, 'focus on the question at load');
    const record = await evalValue(cdp, sessionId, storedKeys);
    await assertNoSeriousAxe(cdp, sessionId, 'closed-book question');
    // On a short phone screen, so the feedback starts below the button that was pressed.
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 360, height: 460, deviceScaleFactor: 1, mobile: true }, sessionId);
    await keyboardAnswerWrong(cdp, sessionId, staticUnit.checks[0]);
    assert.equal(await evalValue(cdp, sessionId, 'document.activeElement?.dataset.feedbackFor'), staticUnit.checks[0].id, 'focus on the feedback after answering');
    // The scroll may be animated, so wait for the feedback's top to settle below the sticky header.
    await waitForCondition(cdp, sessionId, `(() => {
      const box = document.activeElement.getBoundingClientRect();
      const header = document.querySelector('.dd-site-header').getBoundingClientRect();
      return box.top >= header.bottom && box.top < window.innerHeight;
    })()`, 'the focused feedback is scrolled into view, below the sticky header', 3000);
    await cdp.send('Emulation.clearDeviceMetricsOverride', {}, sessionId);
    // Screen reader: the verdict and the right answer are announced through the live region.
    const right = staticUnit.checks[0].options.find((o) => o.correct);
    const said = await evalValue(cdp, sessionId, 'window.ddLive.at(-1)');
    assert.match(said, /^Not quite\./);
    assert(said.includes(`The right answer: ${right.label}`), `live region names the right answer: ${said}`);
    if (staticUnit.checks.length === 1) {
      // After a missed single-question review the idea opens (R5) and the review is saved.
      assert.equal(await isVisible(cdp, sessionId, '[data-reread] .dd-idea'), true);
      assert.notEqual(await evalValue(cdp, sessionId, storedKeys), record);
      await assertNoSeriousAxe(cdp, sessionId, 'closed-book feedback and reading');
    }

    // Lost reading and scoring write from a non-scoring view: the player module aborted, throwing, or
    // held past the deadline. The reading and the notice show and are in the accessibility tree, and
    // neither storage key changes. A held player released late treats the page as practice.
    for (const mode of ['abort', 'throw', 'hold']) {
      moduleMode = mode;
      // For a failed load the page's deadline timer is held, never run, so only the module error
      // listener can show the reading; the other modes need the deadline.
      const holdDeadline = mode === 'abort'
        ? (await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
          source: `(() => {
            const realSetTimeout = window.setTimeout;
            window.setTimeout = function (callback, delay, ...rest) {
              if (delay === ${DEADLINE_MS}) { window.ddHeldDeadline = callback; return 0; }
              return realSetTimeout.call(this, callback, delay, ...rest);
            };
          })();`,
        }, sessionId)).identifier
        : null;
      const seeded = dueRecord([staticUnit.id]);
      await openSeeded(first.id, seeded, { wait: 'parsed' });
      await waitForCondition(cdp, sessionId, 'document.documentElement.dataset.ddGate === "fallback"', `${mode}: fallback shown`, DEADLINE_MS + 10000);
      if (holdDeadline) {
        await cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: holdDeadline }, sessionId);
        assert.equal(await evalValue(cdp, sessionId, 'typeof window.ddHeldDeadline'), 'function', 'abort: the deadline was held, so the error listener showed the reading');
      }
      assert.equal(await isVisible(cdp, sessionId, '.dd-idea'), true, `${mode}: idea visible`);
      assert.equal(await isVisible(cdp, sessionId, '.dd-code'), true, `${mode}: example visible`);
      assert.equal(await isVisible(cdp, sessionId, '[data-daily-fallback-notice]'), true, `${mode}: notice visible`);
      ax = await axText(cdp, sessionId);
      assert(ax.includes(squash(staticUnit.idea)), `${mode}: the idea is in the accessibility tree`);
      assert(ax.includes('The practice player did not start'), `${mode}: the notice is in the accessibility tree`);
      const expectKeys = JSON.stringify([seeded, null]);
      assert.equal(await evalValue(cdp, sessionId, storedKeys), expectKeys, `${mode}: storage unchanged`);
      if (mode === 'abort') await assertNoSeriousAxe(cdp, sessionId, 'fallback notice');
      if (mode === 'hold') {
        moduleMode = 'pass';
        await release();
        await waitForCondition(cdp, sessionId, 'document.querySelector("[data-daily-root]")?.dataset.dailyMounted === "true"', 'late player mounted');
        assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-unit-view]")?.dataset.unitView'), 'practice');
        assert.match(await text(cdp, sessionId, '[data-late-start]'), /Reload for today's closed-book review/);
        await evalValue(cdp, sessionId, answerReview, true);
        await waitForCondition(cdp, sessionId, 'document.querySelector("[data-unit-result]")', 'late practice answered');
        assert.equal(await evalValue(cdp, sessionId, storedKeys), expectKeys, 'answering after a late start writes nothing');
      }
    }

    // Lost reading (follow-up 1): rendering fails after the first question is drawn. The static
    // reading and the notice stay, storage is unchanged, and nothing on the page can be answered.
    moduleMode = 'pass';
    const { identifier: injected } = await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(() => {
        const append = Node.prototype.appendChild;
        let drawn = false;
        Node.prototype.appendChild = function (child) {
          if (drawn) { Node.prototype.appendChild = append; throw new Error('injected render failure'); }
          const result = append.call(this, child);
          if (child && child.nodeName === 'FIELDSET') drawn = true;
          return result;
        };
      })();`,
    }, sessionId);
    const seededForRecovery = dueRecord([staticUnit.id]);
    await openSeeded(first.id, seededForRecovery, { wait: 'parsed' });
    await waitForCondition(cdp, sessionId, 'document.documentElement.dataset.ddGate === "fallback"', 'render failure: fallback shown', DEADLINE_MS + 10000);
    await cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: injected }, sessionId);
    assert.equal(await isVisible(cdp, sessionId, '.dd-idea'), true, 'render failure: idea visible');
    assert.equal(await isVisible(cdp, sessionId, '.dd-code'), true, 'render failure: example visible');
    assert.equal(await isVisible(cdp, sessionId, '[data-daily-fallback-notice]'), true, 'render failure: notice visible');
    assert((await axText(cdp, sessionId)).includes(squash(staticUnit.idea)), 'render failure: the idea is in the accessibility tree');
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelectorAll("[data-check-submit], input[type=radio]").length'), 0, 'render failure: nothing can be answered');
    assert.equal(await evalValue(cdp, sessionId, storedKeys), JSON.stringify([seededForRecovery, null]), 'render failure: storage unchanged');

    // Closed-book leak (R4, follow-up 3): in a review of a two-question unit, a miss or "I don't
    // remember" on question 1 shows and announces only its verdict. No idea text, no question-1
    // explanation, and (in the live region) no question-1 option is shown before question 2 is answered.
    for (const unitId of ['cn101-1-2-r1-compose-or-kubernetes', 'ztt-0-9-r1-which-htop']) {
      const { pack, unit } = unitById(unitId);
      assert.equal(unit.checks.length, 2, `${unitId} has two questions`);
      for (const how of ['wrong', 'dont-remember']) {
        await openSeeded(pack, dueRecord([unitId]));
        assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-unit-id]").dataset.unitId'), unitId);
        assert.equal(await evalValue(cdp, sessionId, 'document.querySelectorAll(".dd-check").length'), 1, `${unitId}: one question at a time`);
        const liveBefore = await evalValue(cdp, sessionId, 'window.ddLive.length');
        const [q1, q2] = unit.checks;
        if (how === 'wrong') {
          await click(cdp, sessionId, `[data-check-option="${q1.id}:${q1.options.find((o) => !o.correct).id}"]`);
          await click(cdp, sessionId, `[data-check-submit="${q1.id}"]`);
        } else {
          await click(cdp, sessionId, `[data-check-dont-remember="${q1.id}"]`);
        }
        await waitForCondition(cdp, sessionId, () => evalValue(cdp, sessionId,
          (id) => Boolean(document.querySelector(`[data-check-question="${id}"]`)), q2.id),
        `${unitId} ${how}: question 2 shown`);
        const banned = [unit.idea, unit.workedExample.takeaway, ...q1.options.map(explanationText)].map(squash);
        pageText = await evalValue(cdp, sessionId, PAGE_TEXT);
        ax = await axText(cdp, sessionId);
        for (const fragment of banned) {
          assert(!pageText.includes(fragment), `${unitId} ${how}: page shows "${fragment.slice(0, 60)}" before question 2`);
          assert(!ax.includes(fragment), `${unitId} ${how}: accessibility tree has "${fragment.slice(0, 60)}" before question 2`);
        }
        const live = (await evalValue(cdp, sessionId, 'window.ddLive')).slice(liveBefore);
        assert.equal(live.length, 1, `${unitId} ${how}: one announcement for question 1`);
        for (const fragment of [...banned, ...q1.options.map((o) => squash(o.label))]) {
          assert(!squash(live[0]).includes(fragment), `${unitId} ${how}: live region said "${fragment.slice(0, 60)}" before question 2`);
        }
        assert.match(live[0], how === 'wrong' ? /^Not quite\. / : /^Marked as missed\. /);
        if (unitId.startsWith('cn101') && how === 'wrong') await assertNoSeriousAxe(cdp, sessionId, 'verdict only before the last question');
        // Answering question 2 shows every question's full feedback, then the open idea (R4, R5).
        await click(cdp, sessionId, `[data-check-option="${q2.id}:${q2.options.find((o) => o.correct).id}"]`);
        await click(cdp, sessionId, `[data-check-submit="${q2.id}"]`);
        await waitForCondition(cdp, sessionId, 'document.querySelector("[data-unit-result]")', `${unitId} ${how}: unit answered`);
        pageText = await evalValue(cdp, sessionId, PAGE_TEXT);
        assert(pageText.includes(explanationText(q1.options.find((o) => o.correct))), `${unitId} ${how}: question 1's right answer after the last question`);
        assert.equal(await isVisible(cdp, sessionId, '[data-reread] .dd-idea'), true, `${unitId} ${how}: the idea opens after a miss`);
        assert.equal(JSON.parse(await evalValue(cdp, sessionId, 'localStorage.getItem("kubedojo-daily-v1")')).units[unitId].lastOutcome, 'missed');
      }
    }

    // Unstable shuffle: a reload the same day shows every question's options in the same order.
    const shuffleUnit = unitById('cn101-1-2-r1-compose-or-kubernetes');
    await openSeeded(shuffleUnit.pack, dueRecord([shuffleUnit.unit.id]));
    const order = 'JSON.stringify([...document.querySelectorAll("[data-check-option]")].map((n) => n.dataset.checkOption))';
    const before = await evalValue(cdp, sessionId, order);
    await reloadPack(cdp, sessionId);
    assert.equal(await evalValue(cdp, sessionId, order), before, 'the option order survives a reload');

    // Scoring write from a non-scoring view: a re-ask is served after two other questions, fits the
    // budget and never changes the schedule; another tab's earlier save makes this tab write nothing.
    const reaskPack = packs.map((pack) => packOf(pack.id)).find((pack) => pack.units.filter((u) => u.checks.length === 1 && u.reviewMinutes === 1).length >= 3);
    const [ra, rb, rc] = reaskPack.units.filter((u) => u.checks.length === 1 && u.reviewMinutes === 1);
    await openSeeded(reaskPack.id, dueRecord([ra.id, rb.id, rc.id]));
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-unit-id]").dataset.unitId'), ra.id);
    await evalValue(cdp, sessionId, answerReview, false);
    for (const next of [rb, rc]) {
      assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-next-unit]")?.dataset.nextReask ?? null'), null, 'no re-ask before two other questions');
      await click(cdp, sessionId, `[data-next-unit="${next.id}"]`);
      await evalValue(cdp, sessionId, answerReview, true);
    }
    const beforeReask = await evalValue(cdp, sessionId, 'localStorage.getItem("kubedojo-daily-v1")');
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-next-unit]")?.dataset.nextReask'), ra.checks[0].id, 'the re-ask is offered');
    await evalValue(cdp, sessionId, 'document.querySelector("[data-next-reask]").click()');
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-unit-view]")?.dataset.unitView'), 'reask');
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector(".dd-idea")'), null, 'a re-ask is closed-book');
    assert.equal(await text(cdp, sessionId, '[data-daily-live]'), '', 'a re-ask opens with nothing left in the live region');
    await assertNoSeriousAxe(cdp, sessionId, 're-ask');
    await evalValue(cdp, sessionId, answerReview, true);
    assert.match(await text(cdp, sessionId, '.dd-result-text'), /^Right this time\. Asking again never changes the review schedule\.$/);
    assert.equal(await evalValue(cdp, sessionId, 'localStorage.getItem("kubedojo-daily-v1")'), beforeReask, 'a re-ask writes no progress');
    assert.deepEqual(JSON.parse(await evalValue(cdp, sessionId, 'localStorage.getItem("kubedojo-daily-stats-v1")')).reasked, [1, 1]);

    // Practice (R10): on a later visit the reviewed unit opens open-book and writes neither key.
    await reloadPack(cdp, sessionId);
    await click(cdp, sessionId, `[data-unit-select="${rb.id}"]`);
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-unit-view]")?.dataset.unitView'), 'practice');
    const beforePractice = await evalValue(cdp, sessionId, storedKeys);
    await assertNoSeriousAxe(cdp, sessionId, 'practice');
    await evalValue(cdp, sessionId, answerReview, false);
    assert.equal(await evalValue(cdp, sessionId, storedKeys), beforePractice, 'practice writes nothing');

    // R10 on the fresh record: another tab saves this review while it is open; this tab writes nothing.
    await openSeeded(reaskPack.id, dueRecord([ra.id]));
    const otherTab = JSON.stringify({ ...JSON.parse(dueRecord([ra.id])), units: { [ra.id]: { completedAt: '2026-12-09', lastReviewedAt: REVIEW_DAY, nextReviewAt: '2026-12-13', intervalIndex: 1, reviewCount: 2, lastOutcome: 'correct' } } });
    await evalValue(cdp, sessionId, storeDailyRecord, otherTab);
    await evalValue(cdp, sessionId, answerReview, false);
    assert.equal(await evalValue(cdp, sessionId, 'localStorage.getItem("kubedojo-daily-v1")'), otherTab, 'another tab\'s save is kept byte for byte');
    assert.match(await text(cdp, sessionId, '.dd-result-text'), /^Another tab already saved this unit/);

    // R10 when a unit opens: another tab saves a due review before this tab opens that unit, so it
    // opens as practice, reading included, never as a closed-book review.
    await openSeeded(reaskPack.id, dueRecord([ra.id, rb.id]));
    const rbSaved = JSON.stringify({ ...JSON.parse(dueRecord([ra.id, rb.id])), units: { ...JSON.parse(dueRecord([ra.id, rb.id])).units, [rb.id]: { completedAt: '2026-12-09', lastReviewedAt: REVIEW_DAY, nextReviewAt: '2026-12-13', intervalIndex: 1, reviewCount: 2, lastOutcome: 'correct' } } });
    await evalValue(cdp, sessionId, storeDailyRecord, rbSaved);
    await click(cdp, sessionId, `[data-unit-select="${rb.id}"]`);
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-unit-view]")?.dataset.unitView'), 'practice', 'the view follows the record as saved now');

    console.log('Part 3: closed-book review, reading fallback (aborted, throwing, late and failed-render player), two-question verdicts, shuffle, re-ask, practice and R10 proofs passed; axe clean on the new states.');
  } finally {
    await close();
  }
}

// Keyboard only: from the focused question, Tab to the first wrong option, select it with Space,
// Tab to "Check answer" and press Enter.
async function keyboardAnswerWrong(cdp, sessionId, check) {
  const key = async (keyName, code, keyCode, extra = {}) => {
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: keyCode, ...extra }, sessionId);
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: keyCode }, sessionId);
  };
  const wrongId = check.options.find((o) => !o.correct).id;
  for (let i = 0; i < 8; i += 1) {
    await key('Tab', 'Tab', 9);
    if (await evalValue(cdp, sessionId, 'document.activeElement?.dataset.checkOption') === `${check.id}:${wrongId}`) break;
    // Radios in one group are one Tab stop; arrow keys move within it.
    if (await evalValue(cdp, sessionId, 'document.activeElement?.name') === `dd-check-${check.id}`) {
      for (let j = 0; j < check.options.length; j += 1) {
        if (await evalValue(cdp, sessionId, 'document.activeElement?.dataset.checkOption') === `${check.id}:${wrongId}`) break;
        await key('ArrowDown', 'ArrowDown', 40);
      }
      break;
    }
  }
  assert.equal(await evalValue(cdp, sessionId, 'document.activeElement?.dataset.checkOption'), `${check.id}:${wrongId}`, 'keyboard reaches the option');
  await key(' ', 'Space', 32, { text: ' ' });
  assert.equal(await evalValue(cdp, sessionId, 'document.activeElement?.checked'), true, 'Space selects the option');
  await key('Tab', 'Tab', 9);
  assert.equal(await evalValue(cdp, sessionId, 'document.activeElement?.dataset.checkSubmit'), check.id, 'keyboard reaches Check answer');
  // The button sits at the bottom of the screen, so its feedback appears below the fold.
  await evalValue(cdp, sessionId, 'document.activeElement.scrollIntoView({ block: "end" })');
  await key('Enter', 'Enter', 13, { text: '\r' });
  await waitForCondition(cdp, sessionId, () => evalValue(cdp, sessionId,
    (id) => Boolean(document.querySelector(`[data-feedback-for="${id}"]`)), check.id), 'keyboard answer checked');
}

await closedBook();

// DD-4 defect classes: the saved review count picks the wrong item, scoring swaps the item
// mid-session, a standalone question is skipped, or a code question has a serious axe finding.
async function reviewVariants() {
  const { cdp, sessionId, baseUrl, close } = await launchBrowser();
  try {
    const pack = packOf(expected[0].id);
    const unit = pack.units[0];
    const [original] = unit.checks;
    const variant = {
      ...original,
      id: 'alternate-situation',
      prompt: 'Predict what this command prints.',
      code: 'printf "%s\\n" "A deliberately long argument so the code block can scroll without widening the question on a phone."',
      variantOf: original.id,
    };
    const standalone = { ...original, id: 'standalone-question', prompt: 'What else should you check?' };
    unit.checks = [original, variant, standalone];
    const fixture = readBuiltPage(`daily/${pack.id}`).replace(
      /(<script type="application\/json" data-daily-pack>)[\s\S]*?(<\/script>)/,
      (_, opening, closing) => opening + JSON.stringify(pack).replaceAll('<', '\\u003c') + closing,
    );
    const url = `${baseUrl}/daily/${pack.id}/`;
    await cdp.send('Fetch.enable', { patterns: [{ urlPattern: url }] }, sessionId);
    cdp.on('Fetch.requestPaused', ({ requestId }) => {
      cdp.send('Fetch.fulfillRequest', {
        requestId,
        responseCode: 200,
        responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }],
        body: Buffer.from(fixture).toString('base64'),
      }, sessionId).catch(() => {});
    });
    await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'UTC' }, sessionId);
    const firstClock = await setClock(cdp, sessionId, `${REVIEW_DAY}T12:00:00Z`);
    await navigate(cdp, sessionId, `${baseUrl}/daily/`);
    await waitForCondition(cdp, sessionId, 'document.readyState === "complete"', 'hub loaded for variant seeding');
    await evalValue(cdp, sessionId, storeDailyRecord, dueRecord([unit.id]));
    await navigate(cdp, sessionId, url);
    await waitForCondition(cdp, sessionId, 'document.querySelector("[data-daily-root]")?.dataset.dailyMounted === "true"', 'variant fixture mounted');

    const shownIds = () => evalValue(cdp, sessionId, 'Array.from(document.querySelectorAll("[data-check-id]"), (node) => node.dataset.checkId)');
    async function score(first, savedCount) {
      assert.deepEqual(await shownIds(), [first], 'one question before the first answer');
      await evalValue(cdp, sessionId, answerReview, true);
      assert.deepEqual(await shownIds(), [first, standalone.id], 'the scored review keeps its two displayed items');
      assert.equal(await evalValue(cdp, sessionId, 'document.querySelector(\'[data-unit-result="correct"]\')?.dataset.unitSaved'), 'true');
      assert.equal((await savedRecord(cdp, sessionId)).units[unit.id].reviewCount, savedCount);
    }

    assert.equal(await text(cdp, sessionId, '[data-check-id] pre code'), variant.code);
    await assertNoSeriousAxe(cdp, sessionId, 'DD-4 code question');
    await score(variant.id, 2);

    await cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: firstClock }, sessionId);
    await setClock(cdp, sessionId, '2026-12-13T12:00:00Z');
    await reloadPack(cdp, sessionId);
    await score(original.id, 3);
    console.log('DD-4: two scored reviews rotated the pair and repeated the standalone item. Code fixture axe clean at 360px and 1280px in light and dark.');
  } finally {
    await close();
  }
}

await reviewVariants();

// Defect class (#4951, #4956): a narrow window with a scroll bar, where a wide font makes the page scroll
// sideways, on Daily Dojo and the home pages, which share a header, or puts Starlight's page list button over
// Menu on a lesson. Letter spacing stands in for the font, so the result does not depend on the machine's fonts.
async function narrowWindow() {
  const { cdp, sessionId, baseUrl, close } = await launchBrowser();
  const lesson = '/ai/foundations/module-1.2-what-are-llms/';
  try {
    for (const width of [320, 390]) {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width, height: 700, deviceScaleFactor: 1, mobile: false }, sessionId);
      for (const route of ['/daily/', packRoute, '/', '/uk/', ...(width === 320 ? [lesson] : [])]) {
        await navigate(cdp, sessionId, `${baseUrl}${route}`);
        const ready = route.startsWith('/daily/') ? 'document.querySelector("[data-daily-hub], [data-daily-root]")?.dataset.dailyMounted === "true"' : 'document.readyState === "complete"';
        await waitForCondition(cdp, sessionId, ready, `${route} mounted`);
        for (const spacing of ['0', '0.1em']) {
          const where = `${route} in a ${width} px window with letter spacing ${spacing}`;
          const { scroll, client, menu, pages } = await evalValue(cdp, sessionId, (value) => {
            document.head.insertAdjacentHTML('beforeend', `<style>* { letter-spacing: ${value} !important; transition: none !important; }</style>`);
            const { scrollWidth, clientWidth } = document.documentElement;
            const box = (selector) => document.querySelector(selector)?.getBoundingClientRect().toJSON();
            return { scroll: scrollWidth, client: clientWidth, menu: box('.kd-menu-toggle'), pages: box('.sl-menu-button') };
          }, spacing);
          assert(client < width, `${where}: the scroll bar takes no room`);
          assert(scroll <= client, `${where} scrolls sideways: ${scroll} > ${client}`);
          if (route === lesson) assert(menu.width && menu.right <= pages.left, `${where}: the page list button covers Menu (${menu.right} > ${pages.left})`);
        }
      }
    }
    // What the lesson's bar leaves out at this width is in the page list.
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 700, deviceScaleFactor: 1, mobile: false }, sessionId);
    await navigate(cdp, sessionId, `${baseUrl}${lesson}`);
    await waitForCondition(cdp, sessionId, 'document.readyState === "complete"', `${lesson} loaded`);
    const theme = await evalValue(cdp, sessionId, () => {
      const shown = () => [...document.querySelectorAll('starlight-theme-select select')].filter((one) => one.checkVisibility({ visibilityProperty: true })).length;
      if (shown()) return true;
      document.querySelector('.sl-menu-button')?.click();
      return shown() > 0;
    });
    assert(theme, `${lesson}: no theme select in the bar or in the page list at 320 px`);
    console.log('Narrow window: no sideways scroll at 320 and 390 px with a scroll bar and a wide font; Menu is not covered.');
  } finally {
    await close();
  }
}

await narrowWindow();
