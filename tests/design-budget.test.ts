// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { additions, dataFiles, FILE_LIMITS, inlineBytes, LIMITS, measure, routeProblems } from '../scripts/quality/design-budget.mjs';

let root: string;
let off: string;
let on: string;
// Random text does not compress, so its size is close to its length.
const noise = (bytes: number) => randomBytes(bytes).toString('latin1');
function put(path: string, content: string) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content, 'latin1');
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'design-budget-test-'));
  [off, on] = [join(root, 'off'), join(root, 'on')];
  put('off/index.html', '');
  put('on/study-data/parts/k8s/cka/part1.json', '[1]');
  put('on/study-data/labs/k8s.json', '[]');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('data files', () => {
  it('pass within the limits (defect class: every run is red)', () => {
    expect(dataFiles(off, on)).toMatchObject({ problems: [] });
    expect(dataFiles(off, on).folders.get('parts')).toMatchObject({ count: 1, path: 'parts/k8s/cka/part1.json' });
  });

  it.each(Object.entries(FILE_LIMITS))('fail for a file in %s above %i bytes, also when it is not the last one (defect class: an oversized file that nobody reports)', (folder, limit) => {
    put(`on/study-data/${folder}/big.json`, noise(limit + 1));
    put(`on/study-data/${folder}/small.json`, '[]');
    expect(dataFiles(off, on).problems).toEqual([expect.stringMatching(new RegExp(`^study-data/${folder}/big.json is \\d+ bytes; the limit is ${limit}$`))]);
  });

  it('fail in a folder without a limit and in the flag-off build (defect class: preview data that nobody limits, or on the live site)', () => {
    put('on/study-data/other/a.json', '[]');
    put('off/study-data/labs/k8s.json', '[]');
    expect(dataFiles(off, on).problems).toEqual([expect.stringContaining('flag-off build'), expect.stringContaining('study-data/other/a.json')]);
  });

  it('fail when the preview has none (defect class: a check that passes because there is nothing to check)', () => {
    rmSync(join(on, 'study-data'), { recursive: true });
    expect(dataFiles(off, on).problems).toEqual([expect.stringContaining('study-data/parts/ has no files'), expect.stringContaining('study-data/labs/ has no files')]);
  });
});

describe('one page', () => {
  const page = (js: number, more: object = {}) => ({
    inline: 0, idle: { script: 0, layout: 0, paint: 0, frames: 0 },
    resources: [{ url: '/', kind: 'html', bytes: 1000 }, { url: '/a.js', kind: 'js', bytes: js }, { url: '/progress-catalog.json', kind: 'data', bytes: 9000 }],
    ...more,
  }) as Parameters<typeof additions>[0];
  const part = { type: 'Part', path: '/k8s/' };

  it('counts only what the flag adds, and a kind that shrinks hides nothing (defect class: added bytes that are not counted)', () => {
    const live = page(500, { inline: 10, resources: [{ url: '/', kind: 'html', bytes: 1000 }, { url: '/a.css', kind: 'css', bytes: 800 }] });
    const preview = page(500, { inline: 30, resources: [{ url: '/', kind: 'html', bytes: 1100 }, { url: '/b.js', kind: 'js', bytes: 200 }, { url: '/s.json', kind: 'data', bytes: 50 }, { url: '/x.svg', kind: 'other', bytes: 5 }] });
    expect(additions(live, preview)).toEqual({ html: 100, css: 0, js: 200, data: 50, other: 5, total: 355, scriptData: 270 });
    expect(additions(page(500), page(500)).total).toBe(0);
  });

  it('counts the course catalogue where the live page does not load it (defect class: a file that is exempt by its name)', () => {
    const withoutCatalogue = page(0, { resources: [{ url: '/', kind: 'html', bytes: 1000 }] });
    expect(additions(withoutCatalogue, page(0))).toMatchObject({ data: 9000, scriptData: 9000 });
    expect(routeProblems({ type: 'Home', path: '/' }, withoutCatalogue, page(0))).toEqual(['/ adds 9000 bytes of script and data; the limit is 8448']);
  });

  it('counts new data in full when the preview drops the catalogue (defect class: a removed file that hides a new one)', () => {
    const preview = page(0, { resources: [{ url: '/', kind: 'html', bytes: 1000 }, { url: '/new.json', kind: 'data', bytes: 8000 }] });
    expect(additions(page(0), preview)).toMatchObject({ data: 8000, scriptData: 8000 });
  });

  it('fails above each limit and not at it (defect class: a page over budget that passes)', () => {
    expect(routeProblems(part, page(0), page(LIMITS.scriptData))).toEqual([]);
    expect(routeProblems(part, page(0), page(LIMITS.scriptData + 1))).toHaveLength(1);
    expect(routeProblems(part, page(0), page(LIMITS.total + 1))).toHaveLength(2);
    expect(routeProblems({ type: 'Home', path: '/' }, page(0), page(LIMITS.homeScriptData + 1))).toHaveLength(1);
  });

  it('fails when a quiet page starts to work while idle (defect class: a page that drains a battery)', () => {
    const busy = page(0, { idle: { script: 0, layout: 0, paint: 0.4, frames: 600 } });
    expect(routeProblems(part, page(0), busy)).toEqual(['/k8s/ needs 0.4 ms of paint while idle; the limit is 0', '/k8s/ needs 600 frames while idle; the limit is 0']);
    expect(routeProblems(part, busy, busy)).toEqual([]);
  });

  it('counts scripts and data written into the page, not linked ones (defect class: inline data outside the budget)', () => {
    expect(inlineBytes('<script src="/a.js"></script><p>text</p>')).toBe(0);
    expect(inlineBytes(`<script type="application/json">${noise(500).replaceAll('<', '')}</script>`)).toBeGreaterThan(400);
  });
});

describe('in a real browser', () => {
  const hasChrome = Boolean(process.env.CHROME_BIN) || ['google-chrome', 'chromium', 'chromium-browser'].some((name) => spawnSync('which', [name]).status === 0);

  it.skipIf(!hasChrome)('counts what the page loads when it is first used, and fails when the use is not possible (defect class: a feature over budget that loads after the check)', async () => {
    put('off/index.html', '<!doctype html><title>x</title>');
    put('on/index.html', `<!doctype html><title>x</title><button onclick="setTimeout(async () => { await fetch('/big.json'); document.title = 'ready'; }, 2100)">Resume</button>`);
    put('on/big.json', noise(LIMITS.total + 1000));
    const route = { type: 'Part', path: '/' };
    const click = { action: "document.querySelector('button').click()", done: "document.title === 'ready'" };
    const [live, unused, used, missing] = await Promise.allSettled([
      measure(off, route, 300), measure(on, route, 300), measure(on, { ...route, firstUse: click }, 300), measure(off, { ...route, firstUse: click }, 300),
    ]);
    if (live.status !== 'fulfilled' || unused.status !== 'fulfilled' || used.status !== 'fulfilled') throw new Error(JSON.stringify([live, unused, used]));
    expect(routeProblems(route, live.value, unused.value)).toEqual([]);
    expect(routeProblems(route, live.value, used.value)).toHaveLength(2);
    expect(missing).toMatchObject({ status: 'rejected', reason: { message: expect.stringContaining('first use failed') } });
  }, 120_000);

  it.skipIf(!hasChrome)('keeps work that comes back after a quiet time, and not the work of the start (defect class: a timer that the check misses)', async () => {
    const timer = (code: string) => `<!doctype html><title>x</title><p id="p"></p><script>${code}</script>`;
    put('on/index.html', timer("setInterval(() => { p.textContent = Date.now(); }, 4000)"));
    put('off/index.html', timer("setTimeout(() => { p.textContent = 'late'; }, 2500)"));
    const [endless, late] = await Promise.all([on, off].map((dist) => measure(dist, { type: 'Part', path: '/' }, 5000)));
    expect(endless.idle.script).toBeGreaterThan(0);
    expect(late.idle).toEqual({ script: 0, layout: 0, paint: 0, frames: 0 });
  }, 120_000);

  it.skipIf(!hasChrome)('gives up on a page that never finishes loading, and the process ends (defect class: a job that hangs for hours)', () => {
    mkdirSync(join(root, 'tmp'));
    put('run.mjs', `
      import http from 'node:http';
      import { measure } from ${JSON.stringify(new URL('../scripts/quality/design-budget.mjs', import.meta.url).href)};
      const never = http.createServer(() => {}).listen(0, '127.0.0.1', async () => {
        never.unref();
        const { mkdirSync, writeFileSync } = await import('node:fs');
        mkdirSync('slow');
        writeFileSync('slow/index.html', '<!doctype html><title>x</title><img src="http://127.0.0.1:' + never.address().port + '/">');
        await measure('slow', { type: 'Part', path: '/' }, 300, 4000).catch((error) => console.log(error.message));
      });`);
    const { status, signal, stdout } = spawnSync(process.execPath, ['run.mjs'], { cwd: root, encoding: 'utf8', timeout: 60_000, env: { ...process.env, TMPDIR: join(root, 'tmp') } });
    expect({ status, signal, stdout }).toEqual({ status: 0, signal: null, stdout: '/ was not measured within 4 s\n' });
    expect(readdirSync(join(root, 'tmp')).filter((name) => name.startsWith('design-budget-'))).toEqual([]);
  }, 70_000);

  it('stops at once and leaves nothing behind when the browser does not start (defect class: a job that hangs for hours)', () => {
    put('tmp/keep', '');
    put('on/index.html', '');
    const { status, stdout, signal } = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/quality/design-budget.mjs', import.meta.url)), off, on], {
      encoding: 'utf8', timeout: 20_000, env: { ...process.env, CHROME_BIN: '/bin/false', TMPDIR: join(root, 'tmp') },
    });
    expect({ status, signal, stdout }).toEqual({ status: 1, signal: null, stdout: expect.stringContaining('Chrome stopped with code 1') });
    expect(readdirSync(join(root, 'tmp'))).toEqual(['keep']);
  }, 30_000);
});
