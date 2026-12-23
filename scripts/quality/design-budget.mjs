#!/usr/bin/env node
// Measure what the design preview adds to a page (docs/design/design.md §6, "Budget B").
//
// Usage:
//   node scripts/quality/design-budget.mjs OFF ON
//     OFF and ON are the flag-off and flag-on dist/ of one commit. Prints Markdown tables.
//     Exit 1 above any limit below.
//
// Sizes are gzip level 9 of the built files. Needs Chrome or Chromium (CHROME_BIN overrides):
// a page's requests, and its work while nobody touches it, are what a real browser does.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const IDLE_MS = 10_000;
const SETTLE_MS = 3000;
const MARK = 'design-budget';
const AT_ONCE = 4;

/** Limits in gzip-9 bytes. `scriptData` is JavaScript, inline scripts and fetched data. */
export const LIMITS = { total: 25 * 1024, scriptData: 15 * 1024, homeScriptData: 8448 };

/** The largest allowed file in each folder of study-data/, the data files that exist only in the preview. */
export const FILE_LIMITS = { parts: 3072, labs: 2304, daily: 3584 };

/**
 * One page per route type. A card whose feature loads something on first use names that use in `firstUse`,
 * as JavaScript for the preview page: the `action`, for example a click, and `done`, which becomes true when
 * the feature shows its result. Every request until then counts. It fails when the use does not finish.
 * @type {Route[]}
 */
export const ROUTES = [
  { type: 'Home', path: '/' },
  { type: 'Home, Ukrainian', path: '/uk/' },
  { type: 'Track', path: '/k8s/cka/' },
  { type: 'Part', path: '/k8s/cka/part2-workloads-scheduling/' },
  { type: 'Part, Ukrainian', path: '/uk/k8s/cka/part2-workloads-scheduling/' },
  { type: 'Lesson with a lab', path: '/k8s/cka/part2-workloads-scheduling/module-2.1-pods/' },
  { type: 'Progress', path: '/progress/' },
  { type: 'Daily Dojo', path: '/daily/' },
];

/** Work in a trace, by kind. Frames are counted, because an endless CSS animation draws without script, layout or paint. */
const WORK = {
  script: ['EvaluateScript', 'FunctionCall', 'TimerFire', 'FireAnimationFrame', 'FireIdleCallback', 'EventDispatch', 'RunMicrotasks'],
  layout: ['Layout', 'UpdateLayoutTree'],
  paint: ['PrePaint', 'Paint', 'Layerize'],
  frames: ['DrawFrame'],
};
/** @param {Record<string, number>} idle @param {string} kind */
const amount = (idle, kind) => (kind === 'frames' ? `${idle.frames} frames` : `${idle[kind].toFixed(1)} ms of ${kind}`);

/** @typedef {{ url: string, kind: 'html' | 'css' | 'js' | 'data' | 'other', bytes: number }} Resource */
/** @typedef {{ type: string, path: string, firstUse?: { action: string, done: string } }} Route */
/** @typedef {{ resources: Resource[], inline: number, idle: Record<string, number> }} Page */

/** @param {string | Buffer} content */
export const gzip9 = (content) => gzipSync(content, { level: 9 }).length;

/** Compressed size of the scripts and data written into the page itself. @param {string} html */
export function inlineBytes(html) {
  const inline = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(([, code]) => code).join('\n');
  return inline ? gzip9(inline) : 0;
}

/**
 * What the flag adds to one route. A file that the live page also loads, such as `/progress-catalog.json`
 * on a lesson, cancels out. A kind that shrinks counts as 0, so it never hides one that grows. Each data
 * file is compared only with itself, so one that the preview drops never hides a new one.
 * @param {Page} off
 * @param {Page} on
 */
export function additions(off, on) {
  /** @param {Page} page @param {string} kind */
  const sum = (page, kind) => page.resources.filter((item) => item.kind === kind).reduce((bytes, item) => bytes + item.bytes, 0);
  /** @param {string} kind */
  const added = (kind) => Math.max(0, sum(on, kind) - sum(off, kind));
  const [html, css, js, other] = ['html', 'css', 'js', 'other'].map(added);
  const live = new Map(off.resources.map((item) => [item.url, item.bytes]));
  const data = on.resources.filter((item) => item.kind === 'data').reduce((bytes, item) => bytes + Math.max(0, item.bytes - (live.get(item.url) ?? 0)), 0);
  const inline = Math.max(0, on.inline - off.inline);
  return { html, css, js, data, other, total: html + css + js + data + other, scriptData: js + data + inline };
}

/**
 * Every limit that a route breaks, as readable lines.
 * @param {{ type: string, path: string }} route
 * @param {Page} off
 * @param {Page} on
 */
export function routeProblems(route, off, on) {
  const { total, scriptData } = additions(off, on);
  const scriptLimit = route.type.startsWith('Home') ? LIMITS.homeScriptData : LIMITS.scriptData;
  const problems = [];
  if (total > LIMITS.total) problems.push(`${route.path} adds ${total} bytes; the limit is ${LIMITS.total}`);
  if (scriptData > scriptLimit) problems.push(`${route.path} adds ${scriptData} bytes of script and data; the limit is ${scriptLimit}`);
  for (const kind of Object.keys(WORK)) {
    // A page that is already busy on the live site is recorded, not failed: the design did not cause it.
    if (on.idle[kind] > 0 && !(off.idle[kind] > 0)) problems.push(`${route.path} needs ${amount(on.idle, kind)} while idle; the limit is 0`);
  }
  return problems;
}

/**
 * The data files of the preview build: how many there are and the largest, per folder.
 * @param {string} off
 * @param {string} on
 */
export function dataFiles(off, on) {
  const root = join(on, 'study-data');
  /** @type {Map<string, { count: number, largest: number, path: string }>} */
  const folders = new Map();
  /** @type {string[]} */
  const problems = [];
  if (existsSync(join(off, 'study-data'))) problems.push('study-data/ is in the flag-off build; it belongs to the preview only');
  const files = existsSync(root) ? readdirSync(root, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()) : [];
  for (const entry of files) {
    const path = relative(root, join(entry.parentPath, entry.name));
    const folder = path.split('/')[0];
    const bytes = gzip9(readFileSync(join(root, path)));
    const limit = FILE_LIMITS[folder];
    if (!limit) problems.push(`study-data/${path} is in a folder without a limit`);
    else if (bytes > limit) problems.push(`study-data/${path} is ${bytes} bytes; the limit is ${limit}`);
    const seen = folders.get(folder) ?? { count: 0, largest: 0, path };
    folders.set(folder, { count: seen.count + 1, ...(bytes > seen.largest ? { largest: bytes, path } : { largest: seen.largest, path: seen.path }) });
  }
  for (const folder of ['parts', 'labs']) if (!folders.has(folder)) problems.push(`study-data/${folder}/ has no files, so nothing was measured`);
  return { folders, problems };
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webp': 'image/webp',
};

/** @param {string} dist @param {string} pathname */
function builtFile(dist, pathname) {
  const path = join(dist, normalize(decodeURIComponent(pathname)));
  return path.endsWith('/') ? join(path, 'index.html') : path;
}

/** @param {string} dist */
export async function serve(dist) {
  const server = http.createServer((request, response) => {
    const file = builtFile(dist, new URL(request.url ?? '/', 'http://localhost').pathname);
    if (!existsSync(file)) return void response.writeHead(404).end();
    response.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
  });
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', () => resolve(undefined)); });
  return { origin: `http://127.0.0.1:${server.address().port}`, close: () => { server.closeAllConnections(); server.close(); } };
}

export function launchChrome() {
  const binary = process.env.CHROME_BIN ?? ['google-chrome', 'chromium', 'chromium-browser'].flatMap((name) => (process.env.PATH ?? '').split(':').map((dir) => join(dir, name))).find((path) => existsSync(path));
  if (!binary) throw new Error('No Chrome or Chromium found (set CHROME_BIN)');
  const profile = mkdtempSync(join(tmpdir(), 'design-budget-'));
  const chrome = spawn(binary, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-first-run', '--disable-extensions', '--disable-component-update', '--disable-background-networking', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { detached: true, stdio: ['ignore', 'ignore', 'pipe'] });
  const stopped = new Promise((resolve) => { chrome.once('exit', resolve).once('error', resolve); });
  const address = new Promise((resolve, reject) => {
    let log = '';
    chrome.stderr.on('data', (chunk) => {
      log += chunk;
      const found = /DevTools listening on (ws:\S+)/.exec(log);
      if (found) resolve(found[1]);
    });
    chrome.once('error', reject).once('exit', (code) => reject(new Error(`Chrome stopped with code ${code}: ${log}`)));
  });
  address.catch(() => {}); // reported by connect()
  /** @type {WebSocket | undefined} */
  let socket;
  let closed = false;
  let id = 0;
  const waiting = new Map();
  /** @type {Set<(message: { method: string, params: any }) => void>} */
  const listeners = new Set();
  return {
    listeners,
    closed: () => closed,
    async connect() {
      const opened = new WebSocket(await address);
      socket = opened;
      await new Promise((resolve, reject) => { opened.onopen = resolve; opened.onerror = () => reject(new Error('Chrome refused the DevTools connection')); });
      opened.onmessage = ({ data }) => {
        const message = JSON.parse(String(data));
        if (!message.id) for (const listener of listeners) listener(message);
        else if (message.error) waiting.get(message.id).reject(new Error(message.error.message));
        else waiting.get(message.id).resolve(message.result);
      };
    },
    /** @param {string} method @param {object} [params] @param {string} [sessionId] */
    send: (method, params = {}, sessionId) => new Promise((resolve, reject) => {
      waiting.set(++id, { resolve, reject });
      /** @type {WebSocket} */ (socket).send(JSON.stringify({ id, method, params, sessionId }));
    }),
    async close() {
      closed = true;
      socket?.close();
      // The whole process group at once: a child that outlives Chrome still writes to the profile.
      try {
        if (chrome.pid) process.kill(-chrome.pid, 'SIGKILL');
      } catch {
        // The group is already gone.
      }
      await stopped;
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    },
  };
}

/** @param {number} ms */
export const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/**
 * What the page does in a given time when nobody touches it.
 * @param {ReturnType<typeof launchChrome>} chrome
 * @param {string} sessionId
 * @param {string} path
 * @param {number} ms
 */
async function watch(chrome, sessionId, path, ms) {
  /** @type {{ name: string, ts: number, dur?: number, pid: number, args?: any }[]} */
  const trace = [];
  const complete = new Promise((resolve) => {
    chrome.listeners.add(function collect({ method, params }) {
      if (method === 'Tracing.dataCollected') trace.push(...params.value);
      if (method === 'Tracing.tracingComplete') resolve(chrome.listeners.delete(collect));
    });
  });
  await chrome.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'devtools.timeline.frame', 'disabled-by-default-devtools.timeline.frame'] } });
  await chrome.send('Runtime.evaluate', { expression: `console.timeStamp('${MARK}')` }, sessionId);
  await sleep(ms + 200);
  await chrome.send('Tracing.end');
  await complete;
  // Chrome traces all its processes. The mark names the page's own, and 0.2 s later its trace is only the page.
  const mark = trace.find((event) => event.name === 'TimeStamp' && event.args.data.message === MARK);
  if (!mark) throw new Error(`${path}: the trace has no mark, so nothing was measured`);
  const own = trace.filter((event) => event.pid === mark.pid && event.ts > mark.ts + 200_000);
  return Object.fromEntries(Object.entries(WORK).map(([kind, names]) =>
    [kind, own.filter((event) => names.includes(event.name)).reduce((sum, event) => sum + (kind === 'frames' ? 1 : (event.dur ?? 0) / 1000), 0)]));
}

/**
 * Open one page of a build in its own browser, watch it while idle, and then use it.
 * @param {string} dist
 * @param {Route} route its `firstUse` runs after the idle time
 * @param {number} [idleMs]
 * @param {number} [limitMs]
 * @returns {Promise<Page>}
 */
export async function measure(dist, route, idleMs = IDLE_MS, limitMs = 120_000) {
  const chrome = launchChrome();
  /** @type {Awaited<ReturnType<typeof serve>> | undefined} */
  let site;
  /** @type {NodeJS.Timeout | undefined} */
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${route.path} was not measured within ${limitMs / 1000} s`)), limitMs); });
  try {
    site = await serve(dist);
    return await Promise.race([late, observe(site, chrome, dist, route, idleMs)]);
  } finally {
    clearTimeout(timer);
    site?.close();
    await chrome.close();
  }
}

/**
 * @param {Awaited<ReturnType<typeof serve>>} site
 * @param {ReturnType<typeof launchChrome>} chrome
 * @param {string} dist
 * @param {Route} route
 * @param {number} idleMs
 * @returns {Promise<Page>}
 */
async function observe(site, chrome, dist, { path, firstUse }, idleMs) {
  await chrome.connect();
  const { targetInfos } = await chrome.send('Target.getTargets');
  const { targetId } = targetInfos.find((/** @type {{ type: string }} */ info) => info.type === 'page');
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true });
  /** @type {Map<string, Resource>} */
  const resources = new Map();
  let last = Date.now();
  let loaded = false;
  let external = '';
  chrome.listeners.add(({ method, params }) => {
    if (method === 'Page.loadEventFired') loaded = true;
    if (method.startsWith('Network.')) last = Date.now();
    if (method !== 'Network.responseReceived' || params.response.url.startsWith('data:')) return;
    const url = new URL(params.response.url);
    if (url.origin !== site.origin) external = url.href;
    const kind = { Document: 'html', Stylesheet: 'css', Script: 'js', Fetch: 'data', XHR: 'data' }[params.type] ?? 'other';
    const file = builtFile(dist, url.pathname);
    if (existsSync(file)) resources.set(url.pathname, { url: url.pathname, kind, bytes: gzip9(readFileSync(file)) });
  });
  await chrome.send('Network.enable', {}, sessionId);
  await chrome.send('Page.enable', {}, sessionId);
  await chrome.send('Page.navigate', { url: site.origin + path }, sessionId);
  /** @param {() => boolean | Promise<boolean>} condition */
  const until = async (condition) => {
    while (!(await condition())) {
      if (chrome.closed()) throw new Error(`${path}: the browser is closed`); // the time limit has passed
      await sleep(100);
    }
  };
  const requestsDone = async () => {
    await until(() => loaded && Date.now() - last >= 1500);
    if (external) throw new Error(`${path} requests ${external}, which this script cannot measure`);
  };
  await requestsDone();
  // The page has started when it does nothing for 3 seconds. One that never stops is measured all the same.
  for (let tries = 0; tries < 5; tries += 1) {
    const { script, layout, paint } = await watch(chrome, sessionId, path, SETTLE_MS);
    if (script + layout + paint === 0) break;
  }
  const idle = await watch(chrome, sessionId, path, idleMs);
  if (firstUse) {
    /** @param {string} expression */
    const run = async (expression) => {
      const { result, exceptionDetails } = await chrome.send('Runtime.evaluate', { expression, awaitPromise: true, userGesture: true, returnByValue: true }, sessionId);
      if (exceptionDetails) throw new Error(`${path}: first use failed: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
      return result.value;
    };
    await run(firstUse.action);
    await until(async () => Boolean(await run(firstUse.done)));
    last = Date.now();
    await requestsDone();
  }
  return { resources: [...resources.values()], inline: inlineBytes(readFileSync(builtFile(dist, path), 'utf8')), idle };
}

/** @param {string} off @param {string} on */
async function main(off, on) {
  if (realpathSync(off) === realpathSync(on)) throw new Error('nothing to compare: both paths are the same build');
  // The live build does not have the feature, so only the preview is used.
  const jobs = ROUTES.flatMap((route) => [{ route: { ...route, firstUse: undefined }, dist: off }, { route, dist: on }]);
  /** @type {Map<string, Page>} */
  const pages = new Map();
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) pages.set(`${job.dist} ${job.route.path}`, await measure(job.dist, job.route));
  })).finally(() => { jobs.length = 0; });
  const rows = ROUTES.map((route) => {
    const [live, preview] = [off, on].map((dist) => /** @type {Page} */ (pages.get(`${dist} ${route.path}`)));
    return { route, live, preview, added: additions(live, preview), problems: routeProblems(route, live, preview) };
  });
  const size = (/** @type {Page} */ page) => page.resources.reduce((bytes, item) => bytes + item.bytes, 0);
  const idle = (/** @type {Page} */ page) => Object.keys(WORK).map((kind) => page.idle[kind].toFixed(kind === 'frames' ? 0 : 1)).join(' / ');
  console.log('| Page | Live size | Added: HTML | CSS | JS | Data | Other | Total | Script and data |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const { route, live, added } of rows) console.log(`| ${route.type} \`${route.path}\` | ${size(live)} | ${added.html} | ${added.css} | ${added.js} | ${added.data} | ${added.other} | ${added.total} | ${added.scriptData} |`);
  console.log('\nWork during 10 idle seconds: script / layout / paint in ms / frames drawn:\n\n| Page | Live | Preview |\n|---|---:|---:|');
  for (const { route, live, preview } of rows) console.log(`| ${route.type} \`${route.path}\` | ${idle(live)} | ${idle(preview)} |`);
  const files = dataFiles(off, on);
  if (files.folders.size) console.log('\n| Data files | Count | Largest | Limit | Largest file |\n|---|---:|---:|---:|---|');
  for (const [folder, { count, largest, path }] of files.folders) console.log(`| \`study-data/${folder}/\` | ${count} | ${largest} | ${FILE_LIMITS[folder]} | \`${path}\` |`);
  const problems = [...rows.flatMap((row) => row.problems), ...files.problems];
  console.log(`\n${problems.length ? 'FAIL' : 'PASS'}: ${problems.length} problems. Sizes are gzip-9 bytes.`);
  for (const problem of problems) console.log(`- ${problem}`);
  return problems.length ? 1 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [off, on] = process.argv.slice(2);
  if (!off || !on) {
    console.error('usage: design-budget.mjs OFF ON');
    process.exitCode = 2;
  } else {
    try {
      process.exitCode = await main(off, on);
    } catch (error) {
      console.log(`FAIL: ${error instanceof Error ? error.message : error}`);
      process.exitCode = 1;
    }
  }
}
