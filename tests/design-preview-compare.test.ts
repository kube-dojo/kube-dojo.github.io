// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { compareBuilds } from '../scripts/quality/design-preview-compare.mjs';

const SCRIPT = fileURLToPath(new URL('../scripts/quality/design-preview-compare.mjs', import.meta.url));

const statusPage = (generated: string, changed = '2026-12-20') =>
  `<p>Generated: <time datetime="${generated}" data-kd-generated data-astro-cid-x>${generated.slice(0, 16).replace('T', ' ')} UTC</time></p>` +
  `<li><time datetime="${changed}">${changed}</time></li>`;

const en = '"en":{"hash":"en_1","page_count":2}';
const uk = '"uk":{"hash":"uk_1","page_count":2}';
const searchEntry = (...languages: string[]) => `{"version":"1.5.2","languages":{${languages.join()}},"include_characters":["_","‿"]}`;

const site = (generated: string, ...languages: string[]): Record<string, string | Buffer> => ({
  'index.html': '<h1>Головна</h1>',
  'lesson/index.html': '<h1>Lesson</h1>',
  'status/index.html': statusPage(generated),
  'uk/status/index.html': statusPage(generated),
  '_astro/page.Ab12.js': 'export const a = 1;',
  'pagefind/index/en_1.pf_index': Buffer.from([0x1f, 0x8b, 0xff, 0x00]),
  'pagefind/pagefind-entry.json': searchEntry(...languages),
});

let root: string;
let left: string;
let right: string;

function put(dir: string, path: string, content: string | Buffer) {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), content);
}

const run = (...args: string[]) => {
  const { status, stdout } = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
  return { status, stdout };
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'design-preview-compare-'));
  left = join(root, 'left');
  right = join(root, 'right');
  for (const [path, content] of Object.entries(site('2026-12-22T10:00:00.000Z', uk, en))) put(left, path, content);
  for (const [path, content] of Object.entries(site('2026-12-22T10:07:31.123Z', en, uk))) put(right, path, content);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('design preview: flag-off builds must be the same (G6)', () => {
  it('passes when only the build time on the two status pages and the language order of the search entry differ (defect class: every run is red)', () => {
    expect(compareBuilds(left, right)).toEqual({ compared: 7, differences: [] });
    expect(run('same', left, right)).toMatchObject({ status: 0, stdout: expect.stringContaining('PASS: 7 files compared') });
  });

  // Defect class: a live change that the comparison does not see.
  it.each<[string, () => void, string]>([
    ['a changed byte in a page', () => put(right, 'index.html', '<h1>Головнa</h1>'), 'different: index.html'],
    ['a changed byte in a binary file', () => put(right, 'pagefind/index/en_1.pf_index', Buffer.from([0x1f, 0x8b, 0xfe, 0x00])), 'different: pagefind/index/en_1.pf_index'],
    ['another search index for one language', () => put(right, 'pagefind/pagefind-entry.json', searchEntry(en, uk.replace('uk_1', 'uk_2'))), 'different: pagefind/pagefind-entry.json'],
    ['a language missing from the search entry', () => put(right, 'pagefind/pagefind-entry.json', searchEntry(en)), 'different: pagefind/pagefind-entry.json'],
    ['a repeated language in the search entry', () => put(right, 'pagefind/pagefind-entry.json', searchEntry(uk.replace('uk_1', 'uk_2'), en, uk)), 'different: pagefind/pagefind-entry.json'],
    ['other spacing in the search entry', () => put(right, 'pagefind/pagefind-entry.json', `${searchEntry(uk, en)}\n`), 'different: pagefind/pagefind-entry.json'],
    ['an added file', () => put(right, 'new.json', '{}'), 'only in the second build: new.json'],
    ['an added hidden file', () => put(right, '.hidden', ''), 'only in the second build: .hidden'],
    ['a removed file', () => rmSync(join(right, '_astro/page.Ab12.js')), 'only in the first build: _astro/page.Ab12.js'],
    ['a renamed asset with the same bytes', () => renameSync(join(right, '_astro/page.Ab12.js'), join(right, '_astro/page.Zz99.js')), 'only in the second build: _astro/page.Zz99.js'],
    ['another <time> on a status page', () => put(right, 'status/index.html', statusPage('2026-12-22T10:07:31.123Z', '2026-12-21')), 'different: status/index.html'],
    ['a full timestamp without the build-time marker', () => {
      const page = (generated: string) => statusPage(generated).replace(' data-kd-generated', '');
      put(left, 'status/index.html', page('2026-12-22T10:00:00.000Z'));
      put(right, 'status/index.html', page('2026-12-22T10:07:31.123Z'));
    }, 'different: status/index.html'],
    ['a second build-time element', () => put(right, 'uk/status/index.html', statusPage('2026-12-22T10:07:31.123Z').repeat(2)), 'different: uk/status/index.html'],
    ['other content inside the build-time element', () => put(right, 'status/index.html', statusPage('2026-12-22T10:07:31.123Z').replace(' UTC<', ' UTC, new<')), 'different: status/index.html'],
    ['a build-time element on another page', () => {
      put(left, 'lesson/index.html', statusPage('2026-12-22T10:00:00.000Z'));
      put(right, 'lesson/index.html', statusPage('2026-12-22T10:07:31.123Z'));
    }, 'different: lesson/index.html'],
  ])('fails for %s', (_name, change, expected) => {
    change();
    expect(compareBuilds(left, right).differences).toContain(expected);
    expect(run('same', left, right)).toMatchObject({ status: 1, stdout: expect.stringContaining(expected) });
  });

  // Defect class: a broken workflow step that compares nothing and is read as a pass.
  it.each<[string, () => string[]]>([
    ['an empty build', () => { rmSync(right, { recursive: true }); mkdirSync(right); return [left, right]; }],
    ['two empty builds', () => { for (const dir of [left, right]) { rmSync(dir, { recursive: true }); mkdirSync(dir); } return [left, right]; }],
    ['a missing build', () => [left, join(root, 'none')]],
    ['a build compared with itself', () => [left, `${root}/right/../left`]],
    ['a missing argument', () => [left]],
  ])('fails when there is nothing to compare: %s', (_name, args) => {
    const paths = args();
    for (const mode of ['same', 'pages']) expect(run(mode, ...paths).status, mode).not.toBe(0);
  });
});

describe('design preview: no page may disappear from the flag-on build', () => {
  it('fails for a missing HTML page and names it (defect class: a learner URL lost at the cutover)', () => {
    rmSync(join(right, 'lesson/index.html'));
    expect(run('pages', left, right)).toMatchObject({ status: 1, stdout: expect.stringContaining('- lesson/index.html') });
  });

  it('allows new pages, changed pages and replaced assets (defect class: the design itself is refused)', () => {
    put(right, 'new/index.html', '<h1>New</h1>');
    put(right, 'index.html', '<h1>Atlas</h1>');
    renameSync(join(right, '_astro/page.Ab12.js'), join(right, '_astro/page.Zz99.js'));
    expect(run('pages', left, right)).toMatchObject({ status: 0, stdout: expect.stringContaining('differs from the flag-off build in 4 of 9 files') });
  });
});
