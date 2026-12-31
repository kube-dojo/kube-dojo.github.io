import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, matchesGlob } from 'node:path';
import { createServer } from 'node:http';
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

function reporter() {
  const repo = join(import.meta.dirname, '../..');
  const workflow = readFileSync(join(repo, '.github/workflows/one-second.yml'), 'utf8');
  const setting = (key, attempt, shard) => RegExp(key + ': (phone-.*)').exec(workflow)[1]
    .replace('${{ github.run_attempt }}', attempt).replace('${{ matrix.shard }}', shard);
  const dir = mkdtempSync(join(tmpdir(), 'night-'));
  writeFileSync(join(dir, 'gh'), '#!/bin/sh\ncase "$1" in api) date -u +%FT%TZ;; *) echo "[]";; esac\n', { mode: 0o755 });
  // Lay the files out as upload-artifact and download-artifact do with the
  // names in the workflow. The report runs in attempt 10.
  function upload(attempt, shard, failures, all = paths, lost = []) {
    const name = setting('name', attempt, shard);
    if (!matchesGlob(name, setting('pattern', 10))) return;
    const root = join(dir, 'parts', workflow.includes('merge-multiple: true') ? '' : name);
    mkdirSync(root, { recursive: true });
    const rows = all.filter((_, n) => n % SHARDS === shard).map(path => lost.includes(path)
      ? { path, error: 'No visible tap target', failures: ['unverified'] } : { path, failures });
    writeFileSync(join(root, 'part-' + shard + '.json'), JSON.stringify({ paths: all, rows }));
  }
  const report = () => execFileSync(process.execPath, [join(repo, 'scripts/one-second/night.mjs')], { cwd: dir, stdio: 'pipe',
    env: { PATH: dir + ':' + process.env.PATH, GITHUB_EVENT_NAME: 'schedule', GITHUB_REF: 'refs/heads/main', GITHUB_RUN_ID: '1' } });
  return { dir, upload, report };
}

test('re-running failed jobs completes the night from the shards that already succeeded', () => {
  const { dir, upload, report } = reporter();
  for (let shard = 0; shard < SHARDS; shard++) if (shard !== 7) upload(1, shard, ['ready']);
  assert.throws(report);
  upload(2, 7, []);
  upload(10, 7, ['ready']);
  report();
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'night.json'))).slow.sort(), paths.toSorted());
});

test('a part whose Chrome does not start ends red and leaves no file', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'part-'));
  const site = `globalThis.fetch = async url => new Response(url.includes('index') ? '${index}' : '${map}')`;
  assert.throws(() => execFileSync(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(site),
    join(import.meta.dirname, '../../scripts/one-second/check.mjs'), 'night', '0'],
  { cwd, stdio: 'pipe', env: { ...process.env, CHROME_BIN: '/nonexistent' } }), /2 of 2 pages not measured/);
  assert.ok(!existsSync(join(cwd, 'part-0.json')));
});

const many = Array.from({ length: 300 }, (_, i) => '/page-' + i + '/');
for (const [name, lost, red] of [
  ['one part without Chrome ends red', many.filter((_, i) => i % SHARDS === 7), true],
  ['the tap target gone on all normal pages ends red', many.slice(5), true],
  ['just over one percent ends red', many.slice(0, 4), true],
  ['three single pages are named and stay green', many.slice(0, 3), false],
]) {
  test('a night with unmeasured pages: ' + name, () => {
    const { dir, upload, report } = reporter();
    for (let shard = 0; shard < SHARDS; shard++) upload(1, shard, [], many, lost);
    if (red) assert.throws(report, /pages not measured/);
    else assert.ok(String(report()).includes(lost.join(' ')));
    assert.equal(existsSync(join(dir, 'night.json')), !red);
  });
}

test('a page too slow to finish its visit is reported as slow, and one stall is only an outlier', async t => {
  let visits = 0;
  const server = createServer((req, res) => {
    if (req.url !== '/') return void res.writeHead(404).end();
    const visit = ++visits;
    if (visit === 1) return; // the browser closes this connection at its deadline
    const busy = visit === 3 ? '<script>for (const end = performance.now() + 9000; performance.now() < end;);</script>' : '';
    res.setHeader('content-type', 'text/html');
    setTimeout(() => res.end('<meta name="viewport" content="width=device-width">' + busy + '<main><h1>Notice</h1>' +
      '<p><a href="/lesson/" data-withdrawn-lesson>Read lesson</a></p></main>'), visit === 2 ? 6500 : 0);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const loads = await measure('http://127.0.0.1:' + server.address().port + '/');
  assert.equal(visits, 5);
  assert.deepEqual(loads.map(load => load.ready > 6000), [true, true, true, false, false]);
  const page = { path: '/', limit: 60000 };
  assert.ok(Number.isFinite(verdict(page, [loads[0], fast, fast, loads[3], loads[4]]).ready));
  const row = verdict(page, loads);
  assert.deepEqual(compare('2027-01-02', [row], compare('2027-01-01', [row]).state).fresh, ['/']);
});

// The issues of one repository. The real jq runs the script's own queries.
function tracker() {
  const issues = [], user = { login: 'github-actions[bot]' };
  const gh = (command, action, ref, ...rest) => {
    const body = rest.at(-1);
    if (command === 'api') {
      const number = /issues\/(\d+)\/comments/.exec(ref)?.[1];
      return execFileSync('jq', ['-r', body], { encoding: 'utf8',
        input: JSON.stringify(number ? issues[number - 1].notes : issues.toReversed()) });
    }
    assert.equal(command, 'issue');
    if (action === 'comment') return void issues[ref.split('/').at(-1) - 1].notes.push({ user, body });
    assert.equal(action, 'create');
    issues.push({ number: issues.length + 1, state: 'open', title: rest[0], body, user, closed_at: null, notes: [] });
    return 'https://github.com/o/r/issues/' + issues.length + '\n';
  };
  const night = (day, slow, previous) => {
    const { state, fresh } = compare(day, slow.map(path => ({ path, failures: ['ready'] })), previous);
    notify(day, fresh, 'offline', gh);
    return state;
  };
  const named = path => issues.some(issue => issue.state === 'open' &&
    [issue, ...issue.notes].some(({ body }) => body.includes('`' + path + '`')));
  return { issues, gh, night, named };
}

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
  const { issues, gh } = tracker();
  const send = result => notify(result.state.day, result.fresh, 'offline', gh);
  send(first);
  assert.equal(issues.length, 0);
  send(second);
  send(second);
  Object.assign(issues[0], { state: 'closed', closed_at: '2027-01-01T08:30:00Z' });
  send(second);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].notes.length, 0);
});

test('a page that first repeats while a ticket is open is named on that ticket, once', () => {
  const { issues, night, named } = tracker();
  const second = night('2027-01-02', ['/a/', '/b/'], night('2027-01-01', ['/a/']));
  assert.ok(named('/a/') && !named('/b/'));
  assert.deepEqual(night('2027-01-03', ['/a/', '/b/'], second).alerted, ['/a/', '/b/']);
  assert.ok(named('/b/'));
  night('2027-01-03', ['/a/', '/b/'], second);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].notes.length, 1);
});

test('a slow page that could not be measured for a night keeps its count and its alert', () => {
  let last;
  const fresh = ['ready', 'unverified', 'ready', 'unverified', 'ready'].map((failure, i) =>
    (last = compare('2027-01-0' + (i + 1), [{ path: '/a/', failures: [failure] }], last?.state)).fresh);
  assert.deepEqual(fresh, [[], [], ['/a/'], [], []]);
});

test('the thirty-first page is named too', () => {
  const { night, named } = tracker();
  const pages = Array.from({ length: 31 }, (_, i) => '/page-' + i + '/');
  assert.ok(night('2027-01-02', pages, night('2027-01-01', pages)).alerted.every(named));
});

test('a rerun after the ticket was closed names a further page on an open ticket', () => {
  const { issues, night, named } = tracker();
  const first = night('2027-01-01', ['/a/', '/b/']);
  night('2027-01-02', ['/a/'], first);
  Object.assign(issues[0], { state: 'closed', closed_at: '2027-01-02T08:30:00Z' });
  night('2027-01-02', ['/a/', '/b/'], first);
  assert.ok(named('/b/') && !named('/a/'));
});
