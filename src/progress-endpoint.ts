import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { APIContext } from 'astro';
import { routes } from '#kubedojo-progress-routes';
import { slugToPathname } from '#kubedojo-progress-slugs';
import { formatCanonical } from '#kubedojo-progress-canonical';
import format from 'virtual:kubedojo-progress-format';
import registry from './data/split-modules.json';
import { buildLessonCatalog, parseSplitRegistry } from './scripts/progress-catalog';

export function GET(context: APIContext) {
  if (!context.site) throw new Error('Progress catalog requires site metadata');
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  const splits = parseSplitRegistry(registry);
  const parents = new Set(splits.map(split => `src/content/docs/${split.parent}`));
  const lessons = buildLessonCatalog(routes.map(route => {
    const url = new URL(base + slugToPathname(route.id).slice(1), context.site);
    const pathname = new URL(formatCanonical(url.href, format)).pathname;
    const source = route.entry.filePath;
    // Only split parents need their current English bytes, to show translation drift.
    const digest = source && parents.has(source.replace(/\.(md|mdx)$/, ''))
      ? `sha256:${createHash('sha256').update(readFileSync(source)).digest('hex')}`
      : undefined;
    return { source, pathname, digest };
  }), splits);
  return new Response(JSON.stringify({ schemaVersion: 1, lessons }), {
    headers: { 'Content-Type': 'application/json' },
  });
}
