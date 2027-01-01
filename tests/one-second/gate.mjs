import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { gate, MARGIN, select } from '../../scripts/one-second/gate.mjs';
import { SITE } from '../../scripts/one-second/pages.mjs';

const root = mkdtempSync(join(tmpdir(), 'gate-'));
const big = Array.from({ length: 12 }, (_, i) => '/k8s/module-big-' + i + '/');
const paths = ['/', '/uk/', '/k8s/module-small/', '/uk/k8s/module-one/', '/daily/', '/daily/live/', '/daily/cka-module-1.1/', ...big];
const html = text => '<meta name="viewport" content="width=device-width"><main><h1>Notice</h1><p>' + text +
  ' <a href="/lesson/" data-withdrawn-lesson>Read lesson</a></p></main>';
const main = join(root, 'main');
for (const path of [...paths, '/uk/404/']) {
  mkdirSync(join(main, path), { recursive: true });
  writeFileSync(join(main, path, 'index.html'), html(path.includes('big') ? path.repeat(200) : path));
}
writeFileSync(join(main, '404.html'), html('error'));
writeFileSync(join(main, 'count.js'), 'one');
writeFileSync(join(main, 'sitemap-index.xml'), `<sitemapindex><sitemap><loc>${SITE}/sitemap-0.xml</loc></sitemap></sitemapindex>`);
writeFileSync(join(main, 'sitemap-0.xml'), '<urlset>' + paths.map(p => `<url><loc>${SITE}${p}</loc></url>`).join('') + '</urlset>');

function branch(name, files) {
  const dir = join(root, name);
  cpSync(main, dir, { recursive: true });
  for (const [path, text] of Object.entries(files)) writeFileSync(join(dir, path), text);
  return dir;
}

// Ready times per look. A string is the fault that the measuring code throws.
async function outcome(before, now, isNew = false) {
  const looks = { main: [before].flat(), pr: [now].flat() }, calls = [];
  const probe = async url => {
    const side = url.split('/')[2];
    calls.push(side);
    const ready = looks[side].length > 1 ? looks[side].shift() : looks[side][0];
    if (typeof ready === 'string') throw Error(ready);
    return Array(5).fill({ ready, rest: 0, bytes: 1 });
  };
  const [result] = await gate([{ path: '/a/', limit: 9 }], { main: 'http://main', pr: 'http://pr' }, () => isNew, { probe });
  return [result.outcome, calls];
}

test('only a page that misses the second and is worse by more than the margin stops a pull request', async () => {
  for (const [before, now, isNew, expected] of [
    [300, 999, false, 'pass'],
    [700, 1000 + MARGIN, false, 'slower'],
    [1500, 1500 + MARGIN, false, 'note'],
    [1500, 1501 + MARGIN, false, 'slower'],
    [1500, Infinity, false, 'slower'],
    [Infinity, Infinity, false, 'note'],
    [null, 999, true, 'pass'],
    [null, 1000, true, 'slower'],
  ]) assert.equal((await outcome(before, now, isNew))[0], expected, before + ' to ' + now);
});

test('a slow moment of the runner stops nobody, because the second look in the opposite order decides', async () => {
  assert.deepEqual(await outcome(700, [2000, 700]), ['pass', ['main', 'pr', 'pr', 'main']]);
  assert.deepEqual(await outcome(700, 2000), ['slower', ['main', 'pr', 'pr', 'main']]);
});

test('a page without a result is never slow and never passes, unless the same fault was on main', async () => {
  const fault = 'Error: Main text not visible';
  for (const [before, now, expected] of [
    [700, fault, 'unmeasured'],
    [fault, 1500, 'unmeasured'],
    ['Chrome startup timeout', 'Chrome startup timeout', 'unmeasured'],
    [fault, fault, 'note'],
    [700, [fault, 700], 'pass'],
  ]) assert.equal((await outcome(before, now))[0], expected, before + ' to ' + now);
});

test('pages after the time limit of the job are reported as not measured', async () => {
  const [result] = await gate([{ path: '/a/', limit: 9 }], {}, () => false,
    { probe: async () => Array(5).fill({ ready: 1, rest: 0, bytes: 1 }), deadline: 0 });
  assert.equal(result.outcome, 'unmeasured');
});

test('a changed small lesson is measured, and a changed shared file brings in every kind of page', async () => {
  const lesson = await select(main, branch('lesson', { 'k8s/module-small/index.html': 'new' }));
  assert.deepEqual(lesson.pages.map(page => page.path), ['/k8s/module-small/']);
  const shared = await select(main, branch('shared', { 'k8s/module-small/index.html': 'new', 'count.js': 'two' }));
  assert.ok(['/k8s/module-small/', '/', '/uk/', '/daily/'].every(path => shared.pages.some(page => page.path === path)));
});

const cli = (pr, what, env = {}) => spawnSync(process.execPath, [join(import.meta.dirname, '../../scripts/one-second/gate.mjs'), main, pr, what],
  { encoding: 'utf8', env: { ...process.env, GITHUB_RUN_ID: '', ...env } });

test('a missing Chrome or a missing build says "not measured" with the cause', () => {
  const pr = branch('chrome', { 'index.html': html('changed') });
  const chrome = cli(pr, '0/1', { CHROME_BIN: '/nonexistent' });
  assert.equal(chrome.status, 2);
  assert.match(chrome.stdout, /Not measured\..*Cause: .*nonexistent/);
  rmSync(join(pr, 'sitemap-index.xml'));
  const build = cli(pr, '0/1');
  assert.equal(build.status, 2);
  assert.match(build.stdout, /Not measured\..*Cause: the build of the pull request is missing/);
  assert.doesNotMatch(chrome.stdout + build.stdout, /too slow/);
});

test('a planted slowdown is found in real Chrome, with both times and a command that repeats it', () => {
  const block = '<script>for (const end = performance.now() + 1100; performance.now() < end;);</script>';
  const pr = branch('planted', { 'daily/live/index.html': block + html('planted') });
  const { status, stdout } = cli(pr, '0/1');
  assert.equal(status, 1, stdout);
  assert.match(stdout, /makes \/daily\/live\/ too slow.*on main \d+ ms, now 1,\d+ ms/);
  assert.ok(stdout.includes(`gate.mjs ${main} ${pr} /daily/live/`));
});
