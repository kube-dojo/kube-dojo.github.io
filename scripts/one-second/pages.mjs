import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzip9 } from '../quality/design-budget.mjs';

export const SITE = 'https://kube-dojo.github.io';
export const SHARDS = 12;

// Total cold transfer, including subresources. Reserve at least a quarter of
// one second at 9 Mbit/s for latency and rendering, more on simpler templates.
const kib = {
  home: 256, track: 512, part: 512, lesson: 768, chapter: 768, quiz: 512,
  release: 512, guide: 512, status: 512, progress: 512, changelog: 512,
  glossary: 512, daily: 512, pack: 256, notice: 64, test: 64, error: 256,
};
const withdrawn = new Set(Array.from(
  readFileSync(new URL('../../src/data/daily/withdrawn.ts', import.meta.url), 'utf8')
    .matchAll(/\bid: '([^']+)'/g), m => m[1]));

function kind(path, parents) {
  const parts = path.replace(/^\/uk\//, '/').split('/').filter(Boolean);
  const leaf = parts.at(-1);
  if (!leaf) return 'home';
  if (path === '/404.html' || path === '/uk/404/') return 'error';
  if (parts[0] === 'daily') return !parts[1] ? 'daily' : withdrawn.has(leaf) ? 'notice' : 'pack';
  if (parts.length === 1 && ['progress', 'status', 'glossary', 'changelog', 'test'].includes(leaf)) return leaf;
  if (leaf.startsWith('module-')) return 'lesson';
  if (leaf.startsWith('ch-')) return 'chapter';
  if (leaf.endsWith('quiz')) return 'quiz';
  if (parts.includes('releases') && leaf !== 'releases') return 'release';
  if (leaf.startsWith('part')) return 'part';
  return parents.has(path) || parts.length === 1 ? 'track' : 'guide';
}

// Accept the static Astro sitemap format only. Never chase off-site links,
// partial XML, arbitrary files, query strings, or an unbounded index.
export async function inventory(read) {
  async function locations(file, root, entry, pattern, limit) {
    const xml = await read(file);
    const paths = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), ([, url]) => {
      const path = new URL(url).pathname;
      if (SITE + path !== url || !pattern.test(path)) throw Error('Unexpected sitemap URL');
      return path;
    });
    if (!xml.includes('<' + root) || !xml.trimEnd().endsWith('</' + root + '>') ||
        !paths.length || paths.length > limit || paths.length !== xml.split('<' + entry + '>').length - 1 ||
        new Set(paths).size !== paths.length) throw Error('Incomplete or oversized ' + file);
    return paths;
  }
  const maps = await locations('/sitemap-index.xml', 'sitemapindex', 'sitemap', /^\/sitemap-\d+\.xml$/, 10);
  const paths = [];
  for (const map of maps) paths.push(...await locations(map, 'urlset', 'url', /^\/(?:[\w-][\w.-]*\/)*$/, 4000));
  if (paths.length > 4000 || new Set(paths).size !== paths.length) throw Error('Oversized or overlapping maps');
  // Both public error templates are served directly but omitted by Starlight.
  for (const path of ['/404.html', '/uk/404/']) if (!paths.includes(path)) paths.push(path);
  const parents = new Set(paths.map(p => p.slice(0, p.lastIndexOf('/', p.length - 2) + 1)));
  const pages = paths.sort().map(path => {
    const type = kind(path, parents);
    return { path, kind: (path.startsWith('/uk/') ? 'uk/' : 'en/') + type, limit: kib[type] * 1024 };
  });
  const kinds = new Set(pages.map(p => p.kind));
  for (const name of ['en/home', 'uk/home', 'en/lesson', 'uk/lesson', 'en/daily', 'en/pack', 'en/notice']) {
    if (!kinds.has(name)) throw Error('Missing ' + name);
  }
  return pages;
}

// The largest compressed HTML per locale and kind, plus the ten largest overall.
export function sample(pages, dist) {
  const ranked = pages.map(page => ({
    ...page, html: gzip9(readFileSync(join(dist, page.path, page.path.endsWith('/') ? 'index.html' : ''))),
  })).sort((a, b) => b.html - a.html);
  const seen = new Set();
  return ranked.filter(({ kind }, index) => {
    const keep = index < 10 || !seen.has(kind);
    seen.add(kind);
    return keep;
  });
}
