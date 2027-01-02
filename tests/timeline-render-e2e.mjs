#!/usr/bin/env node
/**
 * Defect class: timeline text renders below readable size (#4142).
 *
 * Mermaid drew each timeline as a 1800-2000 px wide SVG that the prose column
 * scaled down, so its text rendered at about 6 px on desktop and 4 px on
 * mobile. This check runs headless Chrome over the built dist/ (Node
 * built-ins and the Chrome DevTools Protocol, no extra npm dependencies):
 *
 * 1. Census: every page whose source in src/content/docs holds Mermaid
 *    timelines renders exactly that many timeline figures, and module 1.1
 *    (Kubernetes Origins and Orchestration Tradeoffs) has no Gantt chart.
 * 2. On every page with a timeline, at 1366 px and 390 px in light and dark
 *    themes, every timeline text node renders at 14 px or more (computed size
 *    times the on-screen scale), stays inside its figure and the viewport, and
 *    has a contrast ratio of 4.5:1 or more against its background. Each
 *    timeline must render as the HTML list, not as an SVG, show only text from
 *    its own source, and its title must not appear in another diagram (Mermaid
 *    keeps one shared diagram title).
 * 3. Timeline component (docs/timeline-component.md): every page whose source
 *    holds ```timeline blocks renders exactly that many figure.kd-tl, outside
 *    any details block. At both widths and themes every visible text renders at
 *    14 px or more with 4.5:1 contrast inside its figure, every label and detail
 *    comes from that figure's own block, and axe-core finds no violation in it.
 * 4. Defect class (#4951): a diagram that is a button around its own copy button, so that copying opens the
 *    diagram and the keyboard cannot copy. On a lesson with diagrams no control stands inside a button, and
 *    copy and enlarge each do only their own work with mouse, keyboard and touch.
 * 5. Defect class (#4956): a diagram button whose name does not say which diagram it opens, and line labels
 *    below 4.5:1 in the dark theme.
 */

import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkLazyDiagrams } from './mermaid-lazy-render-e2e.mjs';
import { checkLessonNavigation } from './lesson-navigation-e2e.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(repoRoot, 'dist');
const docsDir = path.join(repoRoot, 'src', 'content', 'docs');
const ganttPageRoute = '/prerequisites/philosophy-design/module-1.1-why-kubernetes-won/';
const diagramPageRoute = '/ai/foundations/module-1.2-what-are-llms/';
const axeSource = readFileSync(path.join(repoRoot, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8');

const MIN_FONT_PX = 14;
const MIN_CONTRAST = 4.5;
const VIEWPORTS = [
  { width: 1366, height: 900, mobile: false },
  { width: 390, height: 844, mobile: true },
];
const THEMES = ['light', 'dark'];
const BROWSERS = 3;
const TIMELINE_SOURCE = /^\s*timeline\b/i;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
};

function walkFiles(dir, accept) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...walkFiles(full, accept));
    else if (accept(entry.name)) found.push(full);
  }
  return found;
}

// The built route of a docs source file: its frontmatter slug, else its path.
function sourceRoute(file, text) {
  const front = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '';
  const slug = /^slug:\s*["']?([^"'\n]+?)["']?\s*$/m.exec(front)?.[1];
  const id = slug ?? path.relative(docsDir, file).replace(/\.mdx?$/, '').split(path.sep).join('/').replace(/(^|\/)index$/, '');
  return id ? `/${id}/` : '/';
}

// Every docs page whose source holds a Mermaid timeline or a ```timeline component block,
// with the count of each and the component blocks' source text.
function sourceTimelinePages() {
  const pages = [];
  for (const file of walkFiles(docsDir, (name) => /\.mdx?$/.test(name))) {
    const text = readFileSync(file, 'utf8');
    const timelines = [...text.matchAll(/^```mermaid[^\n]*\n([\s\S]*?)^```/gm)]
      .filter(([, body]) => TIMELINE_SOURCE.test(body)).length;
    const components = [...text.matchAll(/^```timeline[ \t]*\n([\s\S]*?)^```/gm)].map(([, body]) => body);
    if (timelines || components.length) pages.push({ route: sourceRoute(file, text), timelines, components });
  }
  return pages.sort((a, b) => a.route.localeCompare(b.route));
}

function findChromeBinary() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  for (const candidate of ['google-chrome', 'chromium', 'chromium-browser']) {
    const res = spawnSync('which', [candidate], { encoding: 'utf8' });
    if (res.status === 0 && res.stdout.trim()) return res.stdout.trim();
  }
  throw new Error('No Chrome/Chromium binary found (set CHROME_BIN to override).');
}

function readStaticFile(urlPath) {
  const root = path.resolve(distDir);
  const safeRel = path.normalize(decodeURIComponent(urlPath)).replace(/^(\.\.(\/|\\|$))+/, '').replace(/^[/\\]+/, '');
  const candidate = path.resolve(root, safeRel);
  if (candidate !== root && !candidate.startsWith(`${root}${path.sep}`)) return null;
  for (const target of [candidate, path.join(candidate, 'index.html')]) {
    try {
      return { filePath: target, body: readFileSync(target) };
    } catch (err) {
      if (err && ['ENOENT', 'EISDIR', 'ENOTDIR'].includes(err.code)) continue;
      throw err;
    }
  }
  return null;
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const file = readStaticFile(new URL(req.url ?? '/', 'http://127.0.0.1').pathname);
      if (!file) {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const type = MIME_TYPES[path.extname(file.filePath).toLowerCase()] ?? 'application/octet-stream';
      res.writeHead(200, { 'content-type': type });
      res.end(file.body);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') reject(new Error('Failed to bind ephemeral port'));
      else resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

// A cold CI runner can take well over 15 s to start Chrome; 60 s still fails a hung start.
function waitForDevToolsUrl(proc, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for Chrome DevTools. stderr:\n${stderr}`)), timeoutMs);
    const onData = (chunk) => {
      stderr += chunk.toString('utf8');
      const match = /DevTools listening on (ws:\/\/\S+)/.exec(stderr);
      if (match) {
        clearTimeout(timer);
        proc.stderr.off('data', onData);
        resolve(match[1]);
      }
    };
    proc.stderr.on('data', onData);
    proc.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early with code ${code}. stderr:\n${stderr}`));
    });
  });
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.waiters = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve());
      this.ws.addEventListener('error', (err) => reject(err));
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id) {
        const entry = this.pending.get(msg.id);
        if (!entry) return;
        this.pending.delete(msg.id);
        if (msg.error) entry.reject(new Error(`CDP ${entry.method}: ${msg.error.message}`));
        else entry.resolve(msg.result);
        return;
      }
      this.waiters = this.waiters.filter((waiter) => {
        if (waiter.method !== msg.method || waiter.sessionId !== msg.sessionId) return true;
        waiter.resolve(msg.params);
        return false;
      });
    });
    this.ws.addEventListener('close', () => {
      for (const entry of this.pending.values()) entry.reject(new Error(`CDP socket closed during ${entry.method}`));
      this.pending.clear();
    });
  }

  async send(method, params = {}, sessionId = undefined) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }));
    });
  }

  once(method, sessionId, timeoutMs, label) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${label}`)), timeoutMs);
      this.waiters.push({ method, sessionId, resolve: (params) => { clearTimeout(timer); resolve(params); } });
    });
  }
}

async function evaluate(cdp, sessionId, expression, context = 'Page') {
  const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
  if (res.exceptionDetails) {
    throw new Error(`${context} evaluation failed: ${res.exceptionDetails.exception?.description ?? res.exceptionDetails.text}`);
  }
  return res.result?.value;
}

// A deferred diagram cannot settle until it approaches the viewport. Visit
// each in turn, including those inside collapsed lesson sections.
const settle = (themeFrames = 0) => `new Promise((resolve, reject) => {
  const pending = () => [...document.querySelectorAll('.kd-mermaid-host')]
    .find((host) => host.dataset.mermaidState !== 'ready' && host.dataset.mermaidState !== 'error');
  const hasActiveAnimation = () => document.getAnimations().some((animation) =>
    (animation.pending || (animation.playState !== 'finished' && animation.playState !== 'idle'))
    && animation.effect?.getTiming().iterations !== Infinity);

  let frame;
  let visiting;
  let framesRemaining = ${themeFrames};
  const timer = setTimeout(() => {
    cancelAnimationFrame(frame);
    if (framesRemaining > 0) reject(new Error('theme frames did not finish'));
    else reject(new Error(pending() ? 'diagrams did not finish rendering' : 'animations did not finish'));
  }, 20000);

  // A transition can report finished while its captured completion promise stalls.
  const checkFrame = () => {
    const host = pending();
    if (host && visiting !== host) {
      visiting = host;
      host.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
    if (framesRemaining > 0 || host || hasActiveAnimation()) {
      frame = requestAnimationFrame(() => {
        framesRemaining = Math.max(0, framesRemaining - 1);
        checkFrame();
      });
      return;
    }
    clearTimeout(timer);
    resolve(true);
  };
  checkFrame();
})`;

// Switch the Starlight theme, let the renderer observe it, then wait for the re-render.
const setTheme = (theme) => `(() => {
  document.documentElement.dataset.theme = ${JSON.stringify(theme)};
  return ${settle(2)};
})()`;

// Colour, contrast and text-measurement helpers shared by both page measurements.
const TEXT_HELPERS = `
  const MIN_FONT_PX = ${MIN_FONT_PX};
  const MIN_CONTRAST = ${MIN_CONTRAST};
  const parseColor = (value) => {
    const match = /^rgba?\\(([^)]+)\\)$/.exec(value.trim());
    if (!match) return null;
    const parts = match[1].split(/[\\s,/]+/).filter(Boolean).map(Number);
    if (parts.length < 3 || parts.some((n) => !Number.isFinite(n))) return null;
    return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
  };
  const luminance = ({ r, g, b }) => {
    const channel = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const over = (top, bottom) => ({
    r: top.r * top.a + bottom.r * (1 - top.a),
    g: top.g * top.a + bottom.g * (1 - top.a),
    b: top.b * top.a + bottom.b * (1 - top.a),
    a: 1,
  });
  // Composite the background layers under an element; null when it cannot be known.
  const background = (element) => {
    const layers = [];
    for (let node = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.backgroundImage !== 'none' || Number(style.opacity) !== 1) return null;
      const color = parseColor(style.backgroundColor);
      if (!color) return null;
      if (color.a > 0) layers.push(color);
      if (color.a === 1) return layers.reverse().reduce((under, layer) => over(layer, under));
    }
    return null;
  };
  // Font size on screen and contrast of one text element; pushes readable failures.
  const measureText = (element, failures, totals) => {
    const label = JSON.stringify(element.textContent.trim().slice(0, 40));
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    let size = parseFloat(style.fontSize);
    if (element instanceof SVGGraphicsElement) {
      const matrix = element.getScreenCTM();
      size *= matrix ? Math.hypot(matrix.a, matrix.b) : 0;
    } else if (element.offsetWidth && Math.abs(box.width - element.offsetWidth) >= 1) {
      // offsetWidth is rounded to a whole pixel, so only a larger difference is a scaling transform.
      size *= box.width / element.offsetWidth;
    }
    totals.minFont = Math.min(totals.minFont, size);
    if (!(size >= MIN_FONT_PX)) failures.push(label + ' renders at ' + size.toFixed(1) + ' px');
    if (element instanceof SVGElement) return;
    const fg = parseColor(style.color);
    const bg = background(element);
    if (!fg || !bg) {
      failures.push(label + ' has no determinable colours (' + style.color + ')');
      return;
    }
    const L1 = luminance(over(fg, bg));
    const L2 = luminance(bg);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    totals.minContrast = Math.min(totals.minContrast, ratio);
    if (!(ratio >= MIN_CONTRAST)) failures.push(label + ' contrast ' + ratio.toFixed(2) + ':1');
  };
`;

// Measures every text node of every Mermaid timeline on the page; returns readable failures.
const MEASURE = `(() => {
  ${TEXT_HELPERS}
  const report = [];
  const allHosts = [...document.querySelectorAll('.kd-mermaid-host')];
  const isTimeline = (host) => /^\\s*timeline\\b/i.test(host.dataset.mermaidSource || '');
  const hosts = allHosts.filter(isTimeline);
  const others = allHosts.filter((host) => !isTimeline(host));
  for (const [index, host] of hosts.entries()) {
    const failures = [];
    const mount = host.querySelector('.kd-mermaid__mount');
    if (host.dataset.mermaidState !== 'ready' || !mount) {
      report.push({ index, texts: 0, minFont: null, minContrast: null, failures: ['timeline did not render'] });
      continue;
    }
    const mountBox = mount.getBoundingClientRect();
    if (mount.scrollWidth > mount.clientWidth + 1) failures.push('figure scrolls horizontally (' + mount.scrollWidth + ' > ' + mount.clientWidth + ' px)');
    if (mountBox.left < -0.5 || mountBox.right > innerWidth + 0.5) failures.push('figure overflows the viewport');
    // Buttons in the figure (the code block's copy button) draw over the figure.
    const buttons = [...host.querySelectorAll('button')].map((b) => b.getBoundingClientRect()).filter((r) => r.width && r.height);
    const walker = document.createTreeWalker(mount, NodeFilter.SHOW_TEXT);
    const elements = new Set();
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const element = node.parentElement;
      if (!node.textContent.trim() || !element || element.closest('style, title, desc, defs')) continue;
      elements.add(element);
      const range = document.createRange();
      range.selectNodeContents(node);
      const label = JSON.stringify(node.textContent.trim().slice(0, 40));
      const lines = [...range.getClientRects()].filter((r) => r.width && r.height);
      if (!lines.length) failures.push(label + ' is not visible');
      for (const line of lines) {
        if (line.left < mountBox.left - 0.5 || line.right > mountBox.right + 0.5) failures.push(label + ' is clipped');
        if (buttons.some((b) => line.left < b.right && b.left < line.right && line.top < b.bottom && b.top < line.bottom)) {
          failures.push(label + ' is covered by a button');
        }
      }
    }
    const totals = { minFont: Infinity, minContrast: Infinity };
    for (const element of elements) measureText(element, failures, totals);
    const { minFont, minContrast } = totals;
    if (!elements.size) failures.push('timeline has no text');
    if (mount.querySelector('svg') || !mount.querySelector('.kd-timeline')) failures.push('timeline is not rendered as the HTML list');
    // Each figure must show its own source, not another timeline's data.
    const source = (host.dataset.mermaidSource || '').replace(/\\s+/g, ' ');
    for (const item of mount.querySelectorAll('.kd-timeline__title, .kd-timeline__period, .kd-timeline__events li')) {
      const text = item.textContent.replace(/\\s+/g, ' ').trim();
      if (!source.includes(text)) failures.push(JSON.stringify(text.slice(0, 40)) + ' is not in the source of this figure');
    }
    // Mermaid keeps one shared diagram title: no other diagram may show this timeline's title.
    const title = mount.querySelector('.kd-timeline__title')?.textContent.replace(/\\s+/g, ' ').trim();
    for (const other of title ? others : []) {
      const shown = (other.querySelector('.kd-mermaid__mount')?.textContent || '').replace(/\\s+/g, ' ');
      if (shown.includes(title) && !(other.dataset.mermaidSource || '').replace(/\\s+/g, ' ').includes(title)) {
        failures.push('title ' + JSON.stringify(title.slice(0, 40)) + ' also shows in a ' + (other.dataset.mermaidSource || '').trim().split(/\\s/)[0] + ' diagram');
      }
    }
    report.push({
      index,
      texts: elements.size,
      minFont: Number.isFinite(minFont) ? Number(minFont.toFixed(2)) : null,
      minContrast: Number.isFinite(minContrast) ? Number(minContrast.toFixed(2)) : null,
      failures: failures.slice(0, 5),
    });
  }
  return report;
})()`;

// Measures every visible text of every timeline component figure (docs/timeline-component.md)
// against its ```timeline source, then runs axe-core on the figure.
const measureComponents = (sources) => `(async () => {
  ${TEXT_HELPERS}
  const sources = ${JSON.stringify(sources)}.map((text) => text.replace(/\\s+/g, ' '));
  const report = [];
  for (const [index, figure] of [...document.querySelectorAll('figure.kd-tl')].entries()) {
    const failures = [];
    const box = figure.getBoundingClientRect();
    if (figure.scrollWidth > figure.clientWidth + 1) failures.push('figure scrolls horizontally (' + figure.scrollWidth + ' > ' + figure.clientWidth + ' px)');
    if (box.left < -0.5 || box.right > innerWidth + 0.5) failures.push('figure overflows the viewport');
    if (figure.closest('details')) failures.push('figure is inside a collapsed-by-default details block');
    const walker = document.createTreeWalker(figure, NodeFilter.SHOW_TEXT);
    const elements = new Set();
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const element = node.parentElement;
      if (!node.textContent.trim() || !element || !element.getClientRects().length) continue;
      elements.add(element);
      const range = document.createRange();
      range.selectNodeContents(node);
      const label = JSON.stringify(node.textContent.trim().slice(0, 40));
      for (const line of [...range.getClientRects()].filter((r) => r.width && r.height)) {
        if (line.left < box.left - 0.5 || line.right > box.right + 0.5) failures.push(label + ' is clipped');
      }
    }
    const totals = { minFont: Infinity, minContrast: Infinity };
    for (const element of elements) measureText(element, failures, totals);
    if (!elements.size) failures.push('timeline has no visible text');
    const items = [...figure.querySelectorAll('ol.kd-tl__list > li')];
    if (!items.length) failures.push('figure has no event list');
    if (items.some((item) => !item.getClientRects().length)) failures.push('event list is not visible');
    // Each figure shows its own source: every label and detail appears in its fence.
    const source = sources[index] ?? '';
    for (const item of figure.querySelectorAll('.kd-tl__label, .kd-tl__detail')) {
      const text = item.textContent.replace(/\\s+/g, ' ').trim();
      if (!source.includes(text)) failures.push(JSON.stringify(text.slice(0, 40)) + ' is not in the source of this figure');
    }
    const axeResult = await axe.run(figure, { resultTypes: ['violations'] });
    for (const violation of axeResult.violations) failures.push('axe ' + violation.id + ' (' + violation.nodes.length + ' nodes)');
    report.push({
      index,
      texts: elements.size,
      minFont: Number.isFinite(totals.minFont) ? Number(totals.minFont.toFixed(2)) : null,
      minContrast: Number.isFinite(totals.minContrast) ? Number(totals.minContrast.toFixed(2)) : null,
      failures: failures.slice(0, 5),
    });
  }
  return report;
})()`;

async function loadPage(cdp, sessionId, baseUrl, route) {
  const loaded = cdp.once('Page.loadEventFired', sessionId, 30000, `${route} load`);
  await cdp.send('Page.navigate', { url: `${baseUrl}${route}` }, sessionId);
  await loaded;
  // Readers open the collapsed "Timeline" details; measure it open.
  await evaluate(cdp, sessionId, `document.querySelectorAll('details').forEach((d) => {
    if (d.querySelector('.kd-mermaid-host')) d.open = true;
  })`);
  await evaluate(cdp, sessionId, settle(), `${route} initial render`);
}

async function checkPage(cdp, sessionId, baseUrl, page) {
  await loadPage(cdp, sessionId, baseUrl, page.route);
  if (page.components.length) await evaluate(cdp, sessionId, `${axeSource}; true`);

  const failures = [];
  const results = [];
  for (const viewport of VIEWPORTS) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { ...viewport, deviceScaleFactor: 1 }, sessionId);
    for (const theme of THEMES) {
      const where = `${page.route} at ${viewport.width}px ${theme}`;
      await evaluate(cdp, sessionId, setTheme(theme), where);
      const report = await evaluate(cdp, sessionId, MEASURE);
      if (report.length !== page.timelines) {
        failures.push(`${where}: found ${report.length} timeline hosts, expected ${page.timelines}`);
      }
      for (const figure of report) {
        results.push(figure);
        for (const failure of figure.failures) failures.push(`${where}, timeline ${figure.index + 1}: ${failure}`);
      }
      const components = await evaluate(cdp, sessionId, measureComponents(page.components));
      if (components.length !== page.components.length) {
        failures.push(`${where}: found ${components.length} timeline component figures, expected ${page.components.length}`);
      }
      for (const figure of components) {
        results.push(figure);
        for (const failure of figure.failures) failures.push(`${where}, timeline component ${figure.index + 1}: ${failure}`);
      }
    }
  }
  return { failures, results };
}

// Copy and enlarge on the first diagram of a lesson.
async function checkDiagramButtons(cdp, sessionId, baseUrl) {
  const run = (expression) => evaluate(cdp, sessionId, expression, diagramPageRoute);
  const input = (type, params) => cdp.send(`Input.dispatch${type}Event`, params, sessionId);
  const press = async (key, code, windowsVirtualKeyCode, text) => {
    await input('Key', { type: 'keyDown', key, code, windowsVirtualKeyCode, text });
    await input('Key', { type: 'keyUp', key, code, windowsVirtualKeyCode });
  };
  const click = async ({ x, y }) => {
    await input('Mouse', { type: 'mouseMoved', x, y });
    for (const type of ['mousePressed', 'mouseReleased']) await input('Mouse', { type, x, y, button: 'left', clickCount: 1 });
  };
  const tap = async ({ x, y }) => {
    await input('Touch', { type: 'touchStart', touchPoints: [{ x, y }] });
    await input('Touch', { type: 'touchEnd', touchPoints: [] });
  };
  // The middle of an element, scrolled into the window: a diagram can be taller than the window.
  const at = (selector) => run(`(() => {
    const one = document.querySelector(${JSON.stringify(selector)});
    one.scrollIntoView({ block: 'center', behavior: 'instant' });
    const box = one.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  })()`);
  const copy = '.kd-mermaid-host .copy button';
  const diagram = '.kd-mermaid-host .kd-mermaid__mount';
  // What one action did: the copied text and whether the full-size diagram is open. Then close the diagram.
  const expectOnly = async (what, label) => {
    const done = await run(`new Promise((resolve) => {
      const end = performance.now() + 1500;
      const look = () => {
        const seen = { copied: window.copied === document.querySelector('.kd-mermaid-host').dataset.mermaidSource, enlarged: Boolean(document.querySelector('.kd-mermaid-modal[data-state=open] svg')) };
        if (seen.copied || seen.enlarged || performance.now() > end) resolve(seen);
        else requestAnimationFrame(look);
      };
      look();
    })`);
    assert.deepEqual(done, { copied: what === 'copy', enlarged: what === 'enlarge' }, label);
    if (what === 'enlarge') await press('Escape', 'Escape', 27);
    assert.equal(await run(`window.copied = null; document.querySelector('.kd-mermaid-modal[data-state=open]') === null`), true, `${label}: Escape closes the diagram`);
    if (what === 'enlarge') assert.equal(await run(`document.activeElement === document.querySelector(${JSON.stringify(diagram)})`), true, `${label}: the focus returns to the diagram`);
  };

  await run(`localStorage.setItem('starlight-theme', 'dark')`);
  for (const viewport of VIEWPORTS) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { ...viewport, deviceScaleFactor: 1 }, sessionId);
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: viewport.mobile }, sessionId);
    await loadPage(cdp, sessionId, baseUrl, diagramPageRoute);
    await run(`navigator.clipboard.writeText = async (text) => { window.copied = text.trim(); };
      ${axeSource}; true`);
    const nested = await run(`[...document.querySelectorAll('main :is(button, [role=button]) :is(button, [role=button], a[href], [tabindex])')].map((one) => one.outerHTML.slice(0, 80))`);
    assert.deepEqual(nested, [], `${diagramPageRoute}: a control stands inside a button`);
    const violations = await run(`axe.run('.kd-mermaid-host', { runOnly: ['nested-interactive', 'button-name', 'aria-allowed-attr'] }).then((result) => result.violations.map((one) => one.id))`);
    assert.deepEqual(violations, [], `${diagramPageRoute}: axe-core`);
    const names = await run(`[...document.querySelectorAll(${JSON.stringify(diagram)})].map((one) => one.getAttribute('aria-label'))`);
    assert.ok(names.length > 1 && names.every((name) => /^Open diagram full size: \S/.test(name)) && new Set(names).size === names.length,
      `${diagramPageRoute}: the buttons do not say which diagram they open: ${names.join(' | ')}`);
    const labels = await run(`axe.run('.kd-mermaid-host .edgeLabel', { runOnly: ['color-contrast'] }).then((result) => ({
      checked: result.passes.concat(result.violations).length, low: result.violations.flatMap((one) => one.nodes.map((node) => node.any[0].message)).slice(0, 2),
    }))`);
    assert.equal(await run(`document.documentElement.dataset.theme`), 'dark');
    assert.ok(labels.checked > 0, `${diagramPageRoute}: no line label was checked`);
    assert.deepEqual(labels.low, [], `${diagramPageRoute}: line labels in the dark theme`);

    const [point, way] = viewport.mobile ? [tap, 'touch'] : [click, 'mouse'];
    await point(await at(copy));
    await expectOnly('copy', `copy with ${way}`);
    await point(await at(diagram));
    await expectOnly('enlarge', `enlarge with ${way}`);
    // The words "Click to enlarge" stand in the figure, just above the diagram.
    const words = await run(`(() => {
      document.activeElement.blur();
      const box = document.querySelector('.kd-mermaid-host').getBoundingClientRect();
      scrollBy({ top: box.top - innerHeight / 2, behavior: 'instant' });
      return { x: box.x + box.width / 2, y: document.querySelector('.kd-mermaid-host').getBoundingClientRect().top + 8 };
    })()`);
    await point(words);
    await expectOnly('enlarge', `enlarge with ${way} on the words above the diagram`);
    if (viewport.mobile) continue;
    // Escape gave the focus back to the diagram; the next Tab stop is its copy button.
    await press('Enter', 'Enter', 13, '\r');
    await expectOnly('enlarge', 'enlarge with Enter');
    await press(' ', 'Space', 32, ' ');
    await expectOnly('enlarge', 'enlarge with Space');
    await press('Tab', 'Tab', 9);
    assert.equal(await run(`document.activeElement === document.querySelector(${JSON.stringify(copy)})`), true, 'Tab goes from the diagram to its copy button');
    await press('Enter', 'Enter', 13, '\r');
    await expectOnly('copy', 'copy with Enter');
  }
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false }, sessionId);
}

// No Gantt chart on module 1.1 (item 1 of the header).
async function checkNoGantt(cdp, sessionId, baseUrl) {
  await loadPage(cdp, sessionId, baseUrl, ganttPageRoute);
  const gantt = await evaluate(cdp, sessionId, `({
    heading: document.querySelector('h1')?.textContent ?? '',
    kinds: [...document.querySelectorAll('.kd-mermaid-host')].map((host) => (host.dataset.mermaidSource || '').trim().split(/\\s/)[0]),
  })`);
  assert.match(gantt.heading, /^Module 1\.1: Kubernetes Origins and Orchestration Tradeoffs$/, `${ganttPageRoute} did not load`);
  assert.deepEqual(gantt.kinds.filter((kind) => /^gantt$/i.test(kind)), [], `${ganttPageRoute} must not carry the Gantt milestone chart`);
  await checkLazyDiagrams(cdp, sessionId, (expression) => evaluate(cdp, sessionId, expression, 'deferred diagrams'));
}

// Starts a Chrome of its own, passes its page to `work`, and always stops it.
async function withChrome(work) {
  const userDataDir = mkdtempSync(path.join(os.tmpdir(), 'kubedojo-timeline-e2e-'));
  const chrome = spawn(findChromeBinary(), [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--hide-scrollbars',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'], detached: true });
  let cdp;
  try {
    cdp = new CdpClient(await waitForDevToolsUrl(chrome));
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    await cdp.send('Page.enable', {}, sessionId);
    await cdp.send('Runtime.enable', {}, sessionId);
    await work(cdp, sessionId);
  } finally {
    cdp?.ws.close();
    try {
      process.kill(-chrome.pid, 'SIGKILL');
    } catch {
      chrome.kill('SIGKILL');
    }
    rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}

async function run() {
  const pages = sourceTimelinePages();
  const figures = pages.reduce((sum, page) => sum + page.timelines, 0);
  const componentFigures = pages.reduce((sum, page) => sum + page.components.length, 0);
  assert(figures > 0, 'No Mermaid timelines found in src/content/docs');

  const { server, baseUrl } = await startStaticServer();
  const failures = [];
  let checked = 0;
  let minFont = Infinity;
  let minContrast = Infinity;
  const measure = (page) => async (cdp, sessionId) => {
    const result = await checkPage(cdp, sessionId, baseUrl, page);
    failures.push(...result.failures);
    for (const figure of result.results) {
      if (figure.minFont !== null) minFont = Math.min(minFont, figure.minFont);
      if (figure.minContrast !== null) minContrast = Math.min(minContrast, figure.minContrast);
    }
    checked += 1;
  };
  // Each browser takes the next task when it is free. They are separate processes, because Chrome
  // draws no frames in a background tab. The button check comes last: it leaves touch input changed.
  const tasks = [
    ...pages.map(measure),
    (cdp, sessionId) => checkNoGantt(cdp, sessionId, baseUrl),
    (cdp, sessionId) => checkLessonNavigation(cdp, sessionId, baseUrl),
    (cdp, sessionId) => checkDiagramButtons(cdp, sessionId, baseUrl),
  ];
  try {
    const browsers = await Promise.allSettled(Array.from({ length: BROWSERS }, () => withChrome(async (cdp, sessionId) => {
      for (let task = tasks.shift(); task; task = tasks.shift()) await task(cdp, sessionId);
    })));
    for (const browser of browsers) if (browser.status === 'rejected') throw browser.reason;
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(() => resolve()));
  }

  assert.equal(checked, pages.length, 'not every page with a timeline was checked');
  assert.deepEqual(failures.slice(0, 40), [], `${failures.length} timeline rendering failures`);
  console.log(`Verified ${figures} Mermaid timelines and ${componentFigures} timeline components on ${checked} pages at ${VIEWPORTS.map((v) => `${v.width}px`).join(' and ')}, `
    + `${THEMES.join(' and ')}: smallest text ${minFont} px, lowest contrast ${minContrast}:1; module 1.1 has no Gantt chart. `
    + 'Copy and enlarge of a diagram work with mouse, keyboard and touch.');
}

run().catch((err) => {
  process.stderr.write(`${err.stack ?? err.message}\n`);
  process.exit(1);
});
