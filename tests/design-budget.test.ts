// @vitest-environment node
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { additions, dataFiles, FILE_LIMITS, inlineBytes, LIMITS, routeProblems } from '../scripts/quality/design-budget.mjs';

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
