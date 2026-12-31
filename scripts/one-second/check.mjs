import { createServer } from 'node:http';
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { extname, join, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { unmeasured } from './night.mjs';
import { inventory, sample, SHARDS, SITE } from './pages.mjs';
import { measure } from './phone.mjs';

export function verdict({ path, kind, limit }, trials) {
  function median(key) {
    const values = trials.map(t => t[key]);
    if (values.length !== 5 || !values.every(v => typeof v === 'number' && v >= 0)) throw Error('Incomplete trials');
    return values.sort((a, b) => a - b)[2];
  }
  const ready = median('ready'), rest = median('rest'), bytes = median('bytes');
  const failures = [];
  if (ready >= 1000) failures.push('ready');
  if (rest > 2000) failures.push('rest');
  if (bytes > limit) failures.push('bytes');
  const elapsed = value => Number.isFinite(value) ? value : 'unfinished';
  return { path, kind, ready: elapsed(ready), rest: elapsed(rest), bytes, limit, failures };
}

export async function check(pages, origin, probe = measure) {
  const rows = [];
  for (const page of pages) {
    try {
      rows.push(verdict(page, await probe(origin + page.path)));
    } catch (error) {
      rows.push({ ...page, error: error.message.slice(0, 180), failures: ['unverified'] });
    }
    console.log(JSON.stringify(rows.at(-1)));
  }
  return rows;
}

// Serve the candidate compressed, like Pages. Never serve a path outside dist.
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
export async function serve(dist) {
  const root = realpathSync(dist);
  const server = createServer((req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
      const file = realpathSync(join(root, path, path.endsWith('/') ? 'index.html' : ''));
      if (!file.startsWith(root + sep)) throw Error('Outside build');
      const type = mime[extname(file)] ?? 'application/octet-stream';
      const compress = /text|json|svg/.test(type);
      const data = readFileSync(file);
      if (compress) res.setHeader('content-encoding', 'gzip');
      res.setHeader('content-type', type + (type.startsWith('text/') ? '; charset=utf-8' : ''));
      res.end(compress ? gzipSync(data) : data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  return { origin: 'http://127.0.0.1:' + server.address().port, close: () => server.close() };
}

async function publicMap(path) {
  const response = await fetch(SITE + path, { redirect: 'error', signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw Error(path + ' HTTP ' + response.status);
  let xml = '';
  for await (const chunk of response.body) {
    xml += Buffer.from(chunk).toString();
    if (xml.length > 4_000_000) throw Error('Oversized sitemap');
  }
  return xml;
}

export async function candidate(dist, probe) {
  const pages = await inventory(file => readFileSync(join(dist, file), 'utf8'));
  const selected = sample(pages, dist);
  console.log(`Testing ${selected.length} of ${pages.length} pages`);
  const server = await serve(dist);
  try {
    const rows = await check(selected, server.origin, probe);
    return rows.some(row => row.failures.length) ? 1 : 0;
  } finally {
    server.close();
  }
}

if (import.meta.main) {
  const [mode, arg] = process.argv.slice(2);
  if (mode === 'candidate') process.exitCode = await candidate(arg ?? 'dist');
  else if (mode === 'night' && Number.isInteger(+arg) && +arg >= 0 && +arg < SHARDS) {
    const pages = await inventory(publicMap);
    const rows = await check(pages.filter((_, i) => i % SHARDS === +arg), SITE);
    unmeasured(rows, 0.05); // Above 9 of a part's 192 pages, end red without a file: "Re-run failed jobs" repeats it.
    writeFileSync('part-' + arg + '.json', JSON.stringify({ paths: pages.map(p => p.path), rows }));
  } else {
    console.log('node scripts/one-second/check.mjs candidate [dist]   Check the built site, exit 1 over budget.\n' +
      'node scripts/one-second/check.mjs night N   Public sitemap shard 0–11, scheduled runs only.');
    if (mode !== '--help') process.exitCode = 2;
  }
}
