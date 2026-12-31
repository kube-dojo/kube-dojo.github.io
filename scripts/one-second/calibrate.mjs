// TEMPORARY, removed before review: main against main, and one planted page, with the real gate.
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from './check.mjs';
import { gate } from './gate.mjs';
import { inventory, sample } from './pages.mjs';
import { measure } from './phone.mjs';

const [dist, run, part] = process.argv.slice(2);
const all = sample(await inventory(name => readFileSync(join(dist, name), 'utf8')), dist).filter(page => page.path !== '/test/');
const pages = all.filter((_, i) => i % 4 === +part);
const median = trials => trials.map(t => t.ready).sort((a, b) => a - b)[2];

async function compare(kind, list, pr) {
  const servers = { main: await serve(dist), pr: await serve(pr) };
  const origins = { main: servers.main.origin, pr: servers.pr.origin };
  const seen = [];
  const probe = async url => {
    const trials = await measure(url);
    seen.push([url.startsWith(origins.main) ? 'main' : 'pr', new URL(url).pathname, Math.round(median(trials))]);
    return trials;
  };
  for (const { page, outcome } of await gate(list, origins, () => false, { probe })) {
    const of = side => seen.filter(([s, path]) => s === side && path === page.path).map(([, , ready]) => ready);
    console.log('CAL ' + JSON.stringify({ kind, run: +run, path: page.path, outcome, main: of('main'), pr: of('pr') }));
  }
  servers.main.close();
  servers.pr.close();
}

await compare('same', pages, dist);
const page = pages[run % pages.length];
cpSync(dist, 'planted', { recursive: true });
const name = join('planted', page.path, page.path.endsWith('/') ? 'index.html' : '');
const html = readFileSync(name, 'utf8');
const planted = html.replace(/<body[^>]*>/, '$&<script>for (const end = performance.now() + 600; performance.now() < end;);</script>');
if (planted === html) throw Error('Nothing planted');
writeFileSync(name, planted);
await compare('planted', [page], 'planted');
