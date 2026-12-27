import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { candidate, serve, verdict } from '../../scripts/one-second/check.mjs';
import { combine, compare, notify } from '../../scripts/one-second/night.mjs';
import { inventory, sample, SHARDS, SITE } from '../../scripts/one-second/pages.mjs';
import { measure } from '../../scripts/one-second/phone.mjs';

const dist = mkdtempSync(join(tmpdir(), 'phone-'));
const paths = ['/', '/uk/', '/k8s/module-one/', '/uk/k8s/module-one/', '/daily/', '/daily/live/',
  '/daily/cka-module-1.1/', ...Array.from({ length: 11 }, (_, i) => '/k8s/module-big-' + i + '/')];
const index = '<sitemapindex><sitemap><loc>' + SITE + '/sitemap-0.xml</loc></sitemap></sitemapindex>';
const map = '<urlset>' + paths.map(p => '<url><loc>' + SITE + p + '</loc></url>').join('') + '</urlset>';
writeFileSync(join(dist, 'sitemap-index.xml'), index);
writeFileSync(join(dist, 'sitemap-0.xml'), map);
writeFileSync(join(dist, '404.html'), 'error');
for (const path of [...paths, '/uk/404/']) {
  mkdirSync(join(dist, path), { recursive: true });
  writeFileSync(join(dist, path, 'index.html'), path.includes('big') ? 'a'.repeat(5000) : 'tiny');
}

test('heavy lessons cannot crowd out error pages, small locales, Daily notices or packs', async () => {
  const all = await inventory(file => file.includes('index') ? index : map);
  const selected = sample(all, dist);
  assert.equal(selected.filter(p => p.path.includes('big')).length, 10);
  for (const path of ['/404.html', '/uk/404/', ...paths.slice(0, 7).filter(p => p !== '/k8s/module-one/')])
    assert.ok(selected.some(page => page.path === path), path);
});

test('a foreign page or truncated sitemap cannot silently shrink coverage', async () => {
  for (const xml of [map.replace(SITE, 'https://other.invalid'), map.slice(0, -5)])
    await assert.rejects(inventory(file => file.includes('index') ? index : xml));
});

const fast = { ready: 500, rest: 100, bytes: 10000 };
const trials = fault => [fault, fast, fault, fast, fault];
for (const [name, fault] of Object.entries({ ready: { ready: 1000 }, rest: { rest: 2001 }, bytes: { bytes: 900000 } })) {
  test('candidate refuses a median breach in ' + name + ' alone', async () => {
    const exit = await candidate(dist, async url => trials(url.endsWith('/uk/') ? { ...fast, ...fault } : fast));
    assert.equal(exit, 1);
  });
}

test('two outliers cannot outweigh three good loads, and four trials cannot pass', async () => {
  const page = { limit: fast.bytes };
  const loads = trials({ ...fast, rest: 2000 });
  loads[1] = loads[3] = { ready: 5000, rest: Infinity, bytes: 999999 };
  assert.deepEqual(verdict(page, loads).failures, []);
  assert.equal(await candidate(dist, async () => loads), 0);
  assert.throws(() => verdict(page, loads.slice(1)));
});

test('load alone cannot pass invisible text, undecodable pictures or an inert menu', async t => {
  const server = await serve(dist);
  t.after(server.close);
  const html = `<meta name="viewport" content="width=device-width">
    <button class="kd-menu-toggle" aria-expanded="false">Menu</button>
    <nav id="kd-mobile-nav" hidden>Lessons</nav>
    <main><h1>Lesson</h1><p>Read this first.</p></main>
    <script>document.querySelector('button').onclick = event => {
      if (event.isTrusted && event.pointerType === 'touch' && innerWidth === 390 && innerHeight === 844) {
        event.target.setAttribute('aria-expanded', 'true');
        document.querySelector('nav').hidden = false;
      }
    }</script>`;
  const run = text => {
    writeFileSync(join(dist, 'index.html'), text);
    return measure(server.origin + '/');
  };
  await assert.rejects(run(html.replace('<p>', '<p style="opacity:0">')), /Main text/);
  await assert.rejects(run(html.replace('<p>', '<img src="data:image/png,invalid"><p>')), /decod/i);
  await assert.rejects(run(html.replace('onclick', 'oninvalid')), /Tap did not/);
  const result = await run(html);
  assert.equal(result.length, 5);
  assert.ok(result.every(row => row.ready > 0 && row.bytes > 0 && Number.isFinite(row.rest)));
});

test('missing shard data or inconsistent maps cannot be reported as a complete night', () => {
  const parts = Array.from({ length: SHARDS }, (_, i) => ({
    paths, rows: paths.filter((_, n) => n % SHARDS === i).map(path => ({ path })),
  }));
  assert.equal(combine(parts).length, paths.length);
  assert.throws(() => combine(parts.slice(1)));
  parts[0].rows.pop();
  assert.throws(() => combine(parts));
});

test('different pages, skipped nights and reruns cannot open duplicate tickets', () => {
  const slow = path => ({ path, failures: ['ready'] });
  const rows = [slow('/'), { path: '/uk/', failures: ['rest'] },
    { path: '/daily/notice/', failures: ['bytes'] }, { path: '/test/', failures: ['unverified'] }];
  const first = compare('2026-12-31', rows);
  assert.deepEqual(first.fresh, []);
  assert.throws(() => compare('2026-12-31', rows, first.state));
  assert.throws(() => compare('2027-01-02', rows, first.state));
  const second = compare('2027-01-01', [slow('/daily/'), ...rows], first.state);
  assert.deepEqual(second.fresh.sort(), ['/', '/uk/']);
  assert.deepEqual(compare('2027-01-02', rows, second.state).fresh, []);
  const created = [];
  let state = 'open';
  const offline = (command, ...args) => {
    if (command === 'api') return created.map(body => JSON.stringify([state, body])).join('\n');
    assert.equal(command, 'issue');
    assert.equal(args[0], 'create');
    created.push(args.at(-1));
  };
  const send = result => notify(result.state.day, result.fresh, 'offline', offline);
  send(first);
  assert.equal(created.length, 0);
  send(second);
  send(second);
  state = 'closed';
  send(second);
  assert.equal(created.length, 1);
});
