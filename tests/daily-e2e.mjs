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
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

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

const HUB_COMPRESSED_BUDGET_BYTES = 150 * 1024;
const SYNTH_TRACK_ORDER = [
  'k8s', 'prerequisites', 'linux', 'cloud', 'platform', 'on-premises', 'ai', 'ai-ml-engineering',
];
const SYNTH_LABELS = {
  k8s: 'Certifications', platform: 'Platform', prerequisites: 'Fundamentals',
  cloud: 'Cloud', linux: 'Linux', 'on-premises': 'On-Premises',
  ai: 'AI', 'ai-ml-engineering': 'AI/ML Engineering',
  cka: 'CKA', ckad: 'CKAD', cks: 'CKS', kcna: 'KCNA', kcsa: 'KCSA',
  extending: 'Extending K8s', disciplines: 'Disciplines', foundations: 'Foundations',
  toolkits: 'Toolkits', sre: 'SRE', gitops: 'GitOps', devsecops: 'DevSecOps',
  mlops: 'MLOps', aiops: 'AIOps', finops: 'FinOps', iac: 'IaC',
};

function escHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function titleCase(words) {
  return words.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function walkEnglishModuleFiles(dir, relPrefix = '') {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (relPrefix === '' && entry.name === 'uk') continue;
    const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...walkEnglishModuleFiles(full, rel));
    else if (/^module-.*\.md$/.test(entry.name)) found.push(rel);
  }
  return found;
}

function readFrontmatterField(filePath, field) {
  if (!existsSync(filePath)) return null;
  const text = readFileSync(filePath, 'utf8');
  if (!text.startsWith('---')) return null;
  const end = text.indexOf('\n---', 3);
  if (end < 0) return null;
  const fm = text.slice(3, end);
  const re = field === 'label' ? /^\s+label:\s*(.+)$/m : /^title:\s*(.+)$/m;
  const raw = re.exec(fm)?.[1]?.trim();
  return raw ? raw.replace(/^["']|["']$/g, '').trim() : null;
}

// Build a synthetic full-curriculum hub page (~831 packs across 8 tracks) using the built
// /daily/index.html layout, CSS, and hub script so scalability and no-JS checks run in CI.
function buildSyntheticFullHub(realHubHtml) {
  const docsDir = path.join(repoRoot, 'src', 'content', 'docs');
  const files = walkEnglishModuleFiles(docsDir).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const segLabel = (seg, topLevel) => {
    if (!topLevel && seg === 'prerequisites') return 'Prerequisites';
    if (Object.hasOwn(SYNTH_LABELS, seg)) return SYNTH_LABELS[seg];
    const part = /^part(\d+)-(.+)/.exec(seg);
    return part ? `Part ${part[1]}: ${titleCase(part[2])}` : titleCase(seg);
  };
  const anchor = (kind, key) => `${kind}-${key.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()}`;
  const seenIds = new Set();
  const packs = files.map((rel, idx) => {
    const noExt = rel.replace(/\.mdx?$/, '');
    const segs = noExt.split('/');
    const track = segs[0];
    const middle = segs.slice(1, -1);
    const leaf = segs[segs.length - 1];
    const modMatch = /^module-(\d+(?:\.\d+)*)-(.+)$/.exec(leaf);
    const modNum = modMatch ? modMatch[1] : `${idx + 1}`;
    const rawTitle = readFrontmatterField(path.join(docsDir, rel), 'title');
    const cleanTitle = (rawTitle ?? (modMatch ? titleCase(modMatch[2]) : titleCase(leaf)))
      .replace(/^Module\s+\d+(?:\.\d+)*[:\s—–-]+/i, '').trim();
    let id = track === 'k8s' && /^(cka|ckad)$/.test(segs[1] ?? '') && modMatch
      ? `${segs[1]}-module-${modNum}`
      : `${track}-${middle.join('-')}-m${modNum}`.replace(/[^a-z0-9.-]+/gi, '-').toLowerCase();
    if (seenIds.has(id)) {
      let n = 2;
      while (seenIds.has(`${id}-${n}`)) n += 1;
      id = `${id}-${n}`;
    }
    seenIds.add(id);
    const course = track === 'k8s' && segs[1] ? segLabel(segs[1], false) : segLabel(track, true);
    const sectionLabel = middle.map((s, i) => {
      const idxPath = path.join(docsDir, track, ...middle.slice(0, i + 1), 'index.md');
      if (Object.hasOwn(SYNTH_LABELS, s) && s !== 'prerequisites') return SYNTH_LABELS[s];
      if (s === 'prerequisites') return 'Prerequisites';
      const fmLabel = readFrontmatterField(idxPath, 'label') ?? readFrontmatterField(idxPath, 'title');
      const pm = /^part(\d+)-/.exec(s);
      if (pm && fmLabel && !/^Part\s+\d+/i.test(fmLabel)) return `Part ${pm[1]}: ${fmLabel}`;
      return fmLabel ?? segLabel(s, false);
    }).join(' › ');
    return {
      id,
      title: track === 'k8s' && segs[1] && !cleanTitle.toUpperCase().startsWith(segs[1].toUpperCase())
        ? `${segLabel(segs[1], false)} ${cleanTitle}`
        : cleanTitle,
      course,
      track,
      trackLabel: segLabel(track, true),
      sectionKey: `${track}/${middle.join('/')}`,
      sectionLabel: sectionLabel || segLabel(track, true),
      moduleLabel: modMatch ? `Module ${modNum}` : cleanTitle,
      units: Array.from({ length: 8 }, (_, u) => [`${id}-u${u + 1}`, 2, 4]),
    };
  });

  const tracks = [];
  for (const p of packs) {
    let t = tracks.find((x) => x.track === p.track);
    if (!t) {
      t = { track: p.track, label: p.trackLabel, anchor: anchor('track', p.track), sections: [] };
      tracks.push(t);
    }
    let s = t.sections.find((x) => x.key === p.sectionKey);
    if (!s) {
      s = { key: p.sectionKey, label: p.sectionLabel, anchor: anchor('section', p.sectionKey), packs: [] };
      t.sections.push(s);
    }
    s.packs.push(p);
  }
  tracks.sort((a, b) => {
    const ai = SYNTH_TRACK_ORDER.indexOf(a.track);
    const bi = SYNTH_TRACK_ORDER.indexOf(b.track);
    return (ai >= 0 ? ai : 99) - (bi >= 0 ? bi : 99) || a.label.localeCompare(b.label, 'en');
  });

  const orderedPacks = tracks.flatMap((t) => t.sections.flatMap((s) => s.packs));
  const index = orderedPacks.map((p) => ({
    id: p.id, title: p.title, course: p.course, moduleLabel: p.moduleLabel, units: p.units,
  }));
  const starters = [];
  const seenCourse = new Set();
  const cka = index.find((e) => e.id === 'cka-module-1.1') ?? index.find((e) => e.course === 'CKA');
  if (cka) { starters.push(cka); seenCourse.add(cka.course); }
  for (const course of ['CKA', 'CKAD', 'Fundamentals', 'CKS']) {
    if (starters.length >= 3) break;
    if (seenCourse.has(course)) continue;
    const m = index.find((e) => e.course === course);
    if (m) { starters.push(m); seenCourse.add(m.course); }
  }
  for (const e of index) {
    if (starters.length >= 3) break;
    if (seenCourse.has(e.course)) continue;
    seenCourse.add(e.course);
    starters.push(e);
  }
  const primary = starters[0];
  const alts = starters.slice(1);
  const totalSections = tracks.reduce((n, t) => n + t.sections.length, 0);

  const mainOpen = '<main id="main" tabindex="-1">';
  const mainStart = realHubHtml.indexOf(mainOpen);
  const mainEnd = realHubHtml.indexOf('</main>', mainStart);
  assert(mainStart >= 0 && mainEnd > mainStart, 'Built /daily/index.html must contain <main id="main">');
  const scriptTag = /<script type="module"[^>]*><\/script>/.exec(realHubHtml.slice(mainStart, mainEnd))?.[0] ?? '';
  const serializedIndex = JSON.stringify(index).replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

  const railHtml = `<aside class="dd-exp-rail" role="group" aria-label="Curriculum tracks" data-hub-track-bar hidden><p class="dd-exp-rail-label">Tracks (${tracks.length})</p><div class="dd-exp-rail-list">${tracks.map((t, i) => {
    const cnt = t.sections.reduce((n, s) => n + s.packs.length, 0);
    return `<button type="button" class="dd-exp-track-btn" data-track-accent="${escHtml(t.track)}" data-hub-track-tab="${escHtml(t.track)}" aria-pressed="${i === 0 ? 'true' : 'false'}" aria-controls="${escHtml(t.anchor)}"><span class="dd-exp-track-dot" aria-hidden="true"></span><span class="dd-exp-track-name">${escHtml(t.label)}</span><span class="dd-exp-track-cnt">${cnt}</span></button>`;
  }).join('')}</div></aside>`;

  const tracksHtml = tracks.map((t, ti) => {
    const cnt = t.sections.reduce((n, s) => n + s.packs.length, 0);
    const secsHtml = t.sections.map((s) => {
      const subIdx = s.label.indexOf(' › ');
      const sub = subIdx > 0 ? s.label.slice(0, subIdx) : '';
      const packItems = s.packs.map((p) =>
        `<li class="dd-hub-pack-card" data-pack-row data-pack-id="${escHtml(p.id)}"><a class="dd-hub-pack-link" href="/daily/${escHtml(p.id)}/"><span class="dd-hub-pack-title">${escHtml(p.title)}</span><span class="dd-hub-pack-meta">${escHtml(p.moduleLabel)} · 8 units · up to 4 min</span></a><span class="dd-hub-pack-status" data-pack-status="${escHtml(p.id)}"></span></li>`,
      ).join('');
      return `<details class="dd-hub-section dd-exp-sec" id="${escHtml(s.anchor)}" data-hub-section="${escHtml(s.key)}" data-hub-subgroup="${escHtml(sub)}" data-browse-group><summary class="dd-hub-section-summary"><span class="dd-hub-section-title">${escHtml(s.label)}</span><span class="dd-hub-section-right"><span class="dd-hub-section-count">${s.packs.length}</span><span class="dd-hub-chevron" aria-hidden="true"></span></span></summary><ul class="dd-hub-pack-grid dd-exp-pack-list">${packItems}</ul></details>`;
    }).join('');
    return `<details class="dd-hub-track dd-exp-pane" id="${escHtml(t.anchor)}" data-hub-track="${escHtml(t.track)}" data-track-accent="${escHtml(t.track)}" data-browse-group${ti === 0 ? ' open' : ''}><summary class="dd-hub-track-summary"><span class="dd-hub-track-title">${escHtml(t.label)}</span><span class="dd-hub-track-meta">${t.sections.length} sections · ${cnt} packs</span><span class="dd-hub-chevron" aria-hidden="true"></span></summary><div class="dd-exp-pane-head"><h3 class="dd-exp-pane-title"><span class="dd-exp-track-dot" aria-hidden="true"></span>${escHtml(t.label)}</h3><span class="dd-exp-pane-meta">${t.sections.length} sections · ${cnt} packs</span></div><div class="dd-hub-subfilter" data-hub-subfilter="${escHtml(t.track)}" hidden></div><div class="dd-exp-sec-grid">${secsHtml}</div></details>`;
  }).join('');

  const mainBody = `<div class="dd-main dd-hub dd-exp" data-daily-hub data-hub-layout="explorer"><div class="dd-sr-only" aria-live="polite" aria-atomic="true" data-daily-live></div>`
    + `<script type="application/json" data-daily-index>${serializedIndex}</script>`
    + `<header class="dd-exp-header"><div class="dd-exp-header-top"><div class="dd-exp-header-copy"><span class="dd-exp-kicker">5-min spaced practice · browser-only</span><h1>Daily Dojo</h1><p class="dd-exp-sub">Master ${orderedPacks.length} curriculum modules across ${tracks.length} tracks in 3–5 minute active-recall units — browser-only progress, zero analytics.</p></div><div class="dd-exp-kpis" aria-label="Catalogue summary"><div class="dd-exp-kpi"><span class="dd-exp-kpi-v">${orderedPacks.length}</span><span class="dd-exp-kpi-l">Packs</span></div><div class="dd-exp-kpi"><span class="dd-exp-kpi-v">${tracks.length}</span><span class="dd-exp-kpi-l">Tracks</span></div><div class="dd-exp-kpi"><span class="dd-exp-kpi-v">${totalSections}</span><span class="dd-exp-kpi-l">Sections</span></div></div></div><div class="dd-hub-search dd-exp-search" data-hub-filter hidden><label class="dd-sr-only" for="dd-filter-input">Search all packs</label><div class="dd-hub-search-row"><div class="dd-hub-search-field"><input id="dd-filter-input" type="search" autocomplete="off" placeholder="Jump to any of ${orderedPacks.length} packs…" data-hub-filter-input></div><button type="button" class="dd-btn dd-btn-secondary" data-hub-filter-clear hidden>Clear</button></div><p class="dd-hub-search-count" data-hub-filter-count></p></div></header>`
    + `<div class="dd-hub-notice" data-hub-notice hidden></div><div class="dd-hub-results" data-hub-results hidden></div>`
    + `<div class="dd-exp-deck" data-hub-top data-hub-hide-on-search><section id="today" class="dd-hub-panel dd-exp-today" data-hub-today aria-labelledby="today-title"><div class="dd-hub-panel-head"><div><p class="dd-hub-eyebrow">Start here</p><h2 id="today-title">Today</h2></div></div><div class="dd-hub-body"><div class="dd-hub-start-card"><div class="dd-hub-start-info"><span class="dd-hub-chip">${escHtml(primary.course)} · ${escHtml(primary.moduleLabel)}</span><p class="dd-hub-start-title">${escHtml(primary.title)}</p></div><a class="dd-btn dd-btn-primary dd-hub-cta" href="/daily/${escHtml(primary.id)}/" data-hub-start>Start first lesson →</a></div><div class="dd-hub-alt-starts"><p class="dd-hub-alt-label">Or start in another area</p><ul class="dd-hub-alt-grid">${alts.map((e) => `<li><a class="dd-hub-alt-card" href="/daily/${escHtml(e.id)}/"><span class="dd-hub-chip">${escHtml(e.course)} · ${escHtml(e.moduleLabel)}</span><span class="dd-hub-alt-title">${escHtml(e.title)}</span></a></li>`).join('')}</ul></div></div></section><section id="your-packs" class="dd-hub-panel dd-exp-yours" data-hub-yours aria-labelledby="your-packs-title" hidden><div class="dd-hub-panel-head"><div><p class="dd-hub-eyebrow">In progress</p><h2 id="your-packs-title">Your packs</h2></div></div></section></div>`
    + `<section id="browse" class="dd-exp-browse" aria-labelledby="browse-title" data-hub-hide-on-search><div class="dd-exp-browse-head"><h2 id="browse-title">Curriculum directory</h2><p class="dd-hub-lead">Pick a track, then open a section to view its packs.</p></div><div class="dd-exp-workbench has-rail" data-hub-workbench>${railHtml}<div class="dd-hub-tracks dd-exp-main-pane" data-hub-tracks>${tracksHtml}</div></div></section>`
    + `<section id="saved-progress" class="dd-hub-saved" aria-labelledby="saved-progress-title"><div class="dd-hub-saved-copy"><h2 id="saved-progress-title">Saved progress</h2><p>Progress for all ${orderedPacks.length} packs is stored only in this browser.</p><p class="dd-hub-orphans" data-hub-orphans hidden></p></div><button type="button" class="dd-btn dd-btn-secondary dd-hub-reset-btn" data-hub-reset hidden>Reset saved progress…</button></section></div>${scriptTag}`;

  return {
    html: realHubHtml.slice(0, mainStart + mainOpen.length) + mainBody + realHubHtml.slice(mainEnd),
    packCount: orderedPacks.length,
    trackCount: tracks.length,
    packIds: orderedPacks.map((p) => p.id),
  };
}

function startStaticServer(rootDir, virtualFiles = new Map()) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = new URL(req.url ?? '/', 'http://127.0.0.1').pathname;
      if (virtualFiles.has(urlPath)) {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end(virtualFiles.get(urlPath));
        return;
      }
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

  const synthHub = buildSyntheticFullHub(dailyHtml);
  const synthHtmlGz = zlib.gzipSync(Buffer.from(synthHub.html, 'utf8'), { level: 6 }).length;
  const hubAssetsGz = dailyScripts(dailyHtml).reduce((sum, s) => sum + zlib.gzipSync(Buffer.from(s.text, 'utf8'), { level: 6 }).length, 0);
  assert(
    synthHtmlGz + hubAssetsGz <= HUB_COMPRESSED_BUDGET_BYTES,
    `Synthetic ${synthHub.packCount}-pack hub compressed size (${synthHtmlGz + hubAssetsGz} bytes) exceeds 150 KB budget`,
  );

  const chromeBin = findChromeBinary();
  const userDataDir = mkdtempSync(path.join(os.tmpdir(), 'kubedojo-daily-e2e-'));
  const virtualFiles = new Map([['/daily-synth-831/', Buffer.from(synthHub.html, 'utf8')]]);
  const { server, baseUrl } = await startStaticServer(distDir, virtualFiles);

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

    // Step 0: the hub on a first visit offers one clear primary CTA (CKA starter first) + course
    // suggestions, keeps Your packs hidden, and passes axe.
    recordingDaily = true;
    await cdp.send('Page.navigate', { url: `${baseUrl}/daily/` }, sessionId);
    await waitForCondition(cdp, sessionId, 'document.querySelector("[data-daily-hub]")?.dataset.dailyMounted === "true"', 'hub mounted');
    const expectedFirstVisit = [];
    const seenCourses = new Set();
    const ckaLead = hubIndex.find((e) => e.id === 'cka-module-1.1') ?? hubIndex.find((e) => e.course === 'CKA');
    if (ckaLead) { expectedFirstVisit.push(`/daily/${ckaLead.id}/`); seenCourses.add(ckaLead.course); }
    for (const course of ['CKA', 'CKAD', 'Fundamentals', 'CKS']) {
      if (expectedFirstVisit.length >= 3) break;
      if (seenCourses.has(course)) continue;
      const m = hubIndex.find((e) => e.course === course);
      if (m) { expectedFirstVisit.push(`/daily/${m.id}/`); seenCourses.add(m.course); }
    }
    for (const entry of hubIndex) {
      if (expectedFirstVisit.length >= 3) break;
      if (seenCourses.has(entry.course)) continue;
      seenCourses.add(entry.course);
      expectedFirstVisit.push(`/daily/${entry.id}/`);
    }
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-hub-today] [data-hub-start]")?.getAttribute("href")'),
      expectedFirstVisit[0], 'First-visit primary CTA must point to the CKA starting pack');
    assert.deepEqual(await evalValue(cdp, sessionId, 'Array.from(document.querySelectorAll("[data-hub-today] a"), (a) => a.getAttribute("href"))'),
      expectedFirstVisit);
    assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-hub-yours]").hidden'), true);
    assert.equal(
      await evalValue(cdp, sessionId, 'getComputedStyle(document.querySelector("[data-hub-yours]")).display'),
      'none',
      'Your packs is marked hidden and must not be visible',
    );
    if (timezoneId === 'UTC') await assertNoSeriousAxe(cdp, sessionId, 'hub first visit');
    // Filtering must actually hide the browse directory and show only matching results, not only set [hidden].
    const filtered = await evalValue(cdp, sessionId, `(() => {
      const shown = (el) => getComputedStyle(el).display !== 'none';
      const clear = document.querySelector('[data-hub-filter-clear]');
      const results = document.querySelector('[data-hub-results]');
      const tracks = document.querySelector('[data-hub-tracks]');
      const clearShownBefore = shown(clear);
      const resultsShownBefore = shown(results);
      const filterShown = shown(document.querySelector('[data-hub-filter]'));
      const input = document.querySelector('[data-hub-filter-input]');
      const totalRows = document.querySelectorAll('[data-pack-row]').length;
      input.value = 'helm';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const matchedLinks = [...results.querySelectorAll('a[href^="/daily/"]')];
      const after = {
        clearShownBefore,
        resultsShownBefore,
        filterShown,
        clearShownAfter: shown(clear),
        resultsShownAfter: shown(results),
        tracksShownAfter: shown(tracks),
        count: document.querySelector('[data-hub-filter-count]').textContent,
        totalRows,
        matchedCount: matchedLinks.length,
        allVisibleMatchHelm: matchedLinks.every((a) => a.textContent.toLowerCase().includes('helm') || a.getAttribute('href').toLowerCase().includes('helm')),
      };
      clear.click();
      return {
        ...after,
        clearShownCleared: shown(clear),
        resultsShownCleared: shown(results),
        tracksShownCleared: shown(tracks),
      };
    })()`);
    assert.equal(filtered.filterShown, true, 'The filter box stays hidden after JavaScript removes the hidden attribute');
    assert.equal(filtered.clearShownBefore, false, 'Clear filter is visible with an empty filter');
    assert.equal(filtered.resultsShownBefore, false, 'Search results panel is visible before any query');
    assert.equal(filtered.clearShownAfter, true, 'Clear filter stays hidden after a query');
    assert.equal(filtered.resultsShownAfter, true, 'Search results panel stays hidden after a query');
    assert.equal(filtered.tracksShownAfter, false, 'Catalogue tracks stay visible while search results are active');
    assert.equal(filtered.allVisibleMatchHelm, true, 'A non-matching pack appeared in search results');
    assert.ok(filtered.matchedCount >= 1 && filtered.matchedCount < filtered.totalRows, `helm matched ${filtered.matchedCount} of ${filtered.totalRows} packs`);
    assert.equal(filtered.count, `${filtered.matchedCount} of ${filtered.totalRows} packs match.`);
    assert.equal(filtered.clearShownCleared, false, 'Clear button stays visible after clearing search');
    assert.equal(filtered.resultsShownCleared, false, 'Search results panel stays visible after clearing search');
    assert.equal(filtered.tracksShownCleared, true, 'Catalogue tracks stay hidden after clearing search');
    recordingDaily = false;

    // Approved check 1 (#4089): at the synthetic 831-pack registry the first screen shows no more
    // than one track's sections expanded, reaches any pack in <=3 actions, and passes axe
    // (defect class: hub collapses into an unscalable flat list).
    if (timezoneId === 'UTC') {
      await cdp.send('Page.navigate', { url: `${baseUrl}/daily-synth-831/` }, sessionId);
      await waitForCondition(cdp, sessionId, 'document.querySelector("[data-daily-hub]")?.dataset.dailyMounted === "true"', 'synthetic 831-pack hub mounted');
      assert.equal(await evalValue(cdp, sessionId, 'document.querySelectorAll("[data-hub-track]").length'), synthHub.trackCount);
      assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-hub-track]:not([hidden])")?.dataset.hubTrack'), 'k8s',
        'Certifications (k8s) track must appear first in curriculum order');
      assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-hub-today] [data-hub-start]")?.getAttribute("href")'),
        '/daily/cka-module-1.1/', 'First-visit Start here must suggest the CKA starting pack at 831-pack scale');
      assert.equal(await evalValue(cdp, sessionId, 'document.querySelectorAll("[data-hub-track]:not([hidden])").length'), 1,
        'At most one track may be expanded on the first screen at 831 packs');
      assert.equal(await evalValue(cdp, sessionId, 'document.querySelectorAll("[data-hub-section][open]").length'), 0,
        'Sections must start collapsed so the first screen is not a flat pack list');
      // Reach a pack in another track in 3 actions: (1) select Platform track -> (2) open section -> (3) pack link visible
      await evalValue(cdp, sessionId, 'document.querySelector(\'[data-hub-track-tab="platform"]\').click()');
      assert.equal(await evalValue(cdp, sessionId, 'document.querySelectorAll("[data-hub-track]:not([hidden])").length'), 1);
      assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-hub-track]:not([hidden])")?.dataset.hubTrack'), 'platform');
      await evalValue(cdp, sessionId, 'document.querySelector(\'[data-hub-track="platform"] [data-hub-section] > summary\').click()');
      assert.match(
        await evalValue(cdp, sessionId, 'document.querySelector(\'[data-hub-track="platform"] [data-hub-section][open] a[href^="/daily/"]\')?.getAttribute("href") ?? ""'),
        /^\/daily\/[^/]+\/$/,
      );
      // Reach a pack via search in 2 actions: (1) type query -> (2) matching pack link rendered
      await evalValue(cdp, sessionId, `(() => {
        const input = document.querySelector('#dd-filter-input');
        input.value = 'methodology';
        input.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      assert.ok(await evalValue(cdp, sessionId, 'document.querySelectorAll("[data-hub-results] a[href^=\\"/daily/\\"]").length >= 1'),
        'Search must surface matching pack links directly');
      await evalValue(cdp, sessionId, 'document.querySelector("[data-hub-filter-clear]").click()');
      await assertNoSeriousAxe(cdp, sessionId, 'synthetic 831-pack hub');

      // Approved check 2 (#4089): without JavaScript every pack is still reachable by links
      // (defect class: catalogue unreachable without scripts).
      await cdp.send('Emulation.setScriptExecutionDisabled', { value: true }, sessionId);
      await cdp.send('Page.navigate', { url: `${baseUrl}/daily/` }, sessionId);
      await waitForCondition(cdp, sessionId, 'document.readyState === "complete" && document.querySelector("[data-daily-hub]") !== null', 'real hub loaded without JS');
      const noJsRealHrefs = new Set(await evalValue(cdp, sessionId,
        'Array.from(document.querySelectorAll("[data-hub-tracks] a[href^=\\"/daily/\\"]"), (a) => a.getAttribute("href"))'));
      for (const entry of hubIndex) {
        assert.ok(noJsRealHrefs.has(`/daily/${entry.id}/`), `Pack ${entry.id} must be reachable by link without JS`);
      }
      assert.equal(await evalValue(cdp, sessionId, 'document.querySelector("[data-hub-start]")?.getAttribute("href")'),
        expectedFirstVisit[0], 'First-visit primary CTA link must work without JS');

      await cdp.send('Page.navigate', { url: `${baseUrl}/daily-synth-831/` }, sessionId);
      await waitForCondition(cdp, sessionId, 'document.readyState === "complete" && document.querySelector("[data-daily-hub]") !== null', 'synthetic 831-pack hub loaded without JS');
      assert.equal(await evalValue(cdp, sessionId, 'document.querySelectorAll("[data-hub-track][open]").length'), 1,
        'Without JS, at most one track <details> is open by default');
      assert.equal(await evalValue(cdp, sessionId, 'document.querySelectorAll("[data-hub-tracks] a[href^=\\"/daily/\\"]").length'), synthHub.packCount,
        'Without JS, all synthetic packs must exist as real links in the static catalogue');
      await evalValue(cdp, sessionId, 'document.querySelector(\'[data-hub-track="platform"] > summary\').click()');
      await evalValue(cdp, sessionId, 'document.querySelector(\'[data-hub-track="platform"] [data-hub-section] > summary\').click()');
      assert.equal(await evalValue(cdp, sessionId, 'document.querySelector(\'[data-hub-track="platform"] [data-hub-section]\').open'), true,
        'Native <details> must open sections without JavaScript');
      await cdp.send('Emulation.setScriptExecutionDisabled', { value: false }, sessionId);
    }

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
    await cdp.send('Page.navigate', { url: `${baseUrl}/daily/#section-k8s-cka-part5-troubleshooting` }, sessionId);
    await waitForCondition(cdp, sessionId, 'document.getElementById("section-k8s-cka-part5-troubleshooting")?.open === true', 'section breadcrumb anchor opens its section');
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
