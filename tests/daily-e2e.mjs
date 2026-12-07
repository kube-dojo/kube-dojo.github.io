/**
 * Verify the published Daily Dojo in the built HTML (#2278, #4143; docs/daily-dojo/pack-spec.md).
 * Inspects the response bodies before any browser script runs:
 * - the hub lists exactly the registered packs, in curriculum order (sidebar section order from
 *   astro.config.mjs, then each lesson's sidebar.order), and "Start here" opens the first one (H1, H2);
 * - each registered /daily/<id>/ serves practice for its own pack, and each withdrawn id serves a notice
 *   linking its lesson (G2);
 * - every /daily/ link anywhere on the built site reaches the hub, a built pack page, or a hub fragment
 *   naming a registered or withdrawn id, so no inbound lesson link lands on a 404 (G3);
 * - lessons with a registered pack link it through /daily/#<id>, and the English home page links
 *   Daily Dojo from the hero and both header layouts (#4076).
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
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
  `Verified the hub (${packs.length} packs in curriculum order, Start here ${expected[0].id}), ` +
    `${packs.length} practice pages, ${withdrawn.length} withdrawn notices, ` +
    `and every /daily/ link on ${pages} built pages (${fragments.size} distinct hub fragments).`,
);
