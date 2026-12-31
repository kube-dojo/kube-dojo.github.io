// Compare the pages that a pull request changes with the same pages of main, as a phone sees them.
//   node scripts/one-second/gate.mjs MAIN PR N/M     part N (from 0) of M of the changed pages
//   node scripts/one-second/gate.mjs MAIN PR /page/  one page, to repeat a measurement
// MAIN and PR are built sites. Exit 1: a page became slower. Exit 2: not measured, which is neither slow nor a pass.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compareBuilds } from '../quality/design-preview-compare.mjs';
import { check, serve } from './check.mjs';
import { inventory, sample } from './pages.mjs';

const LIMIT = 1000; // ms, as in check.mjs
// Main against main, ten runs of 37 pages on GitHub: at most 236 ms apart. A planted 600 ms block: at least 387 ms.
export const MARGIN = 300; // ms
// The job has 10 minutes. Stop early enough to say which pages are missing.
const BUDGET = 7 * 60_000;

const file = path => path.slice(1) + (path.endsWith('/') ? 'index.html' : '');

// The largest changed pages of each kind. A changed file that pages load under a fixed name can slow all of them.
export async function select(main, pr) {
  const pages = await inventory(name => readFileSync(join(pr, name), 'utf8'));
  const changed = new Set(compareBuilds(main, pr).differences.map(line => line.slice(line.indexOf(': ') + 2)));
  const own = pages.filter(page => changed.has(file(page.path)));
  const shared = [...changed].some(name => existsSync(join(main, name)) && existsSync(join(pr, name)) &&
    !/\.(html|xml|txt)$|^pagefind\//.test(name));
  const chosen = [...sample(own, pr), ...shared ? sample(pages, pr) : []];
  return { changed: own.length, pages: chosen.filter((page, i) => chosen.findIndex(p => p.path === page.path) === i) };
}

const lost = row => row.failures.includes('unverified');
const time = row => row.ready === 'unfinished' ? Infinity : row.ready;

function classify({ main, pr }) {
  // A fault thrown inside the page, the same on both sides, was there before. Chrome's own faults are not of this kind.
  if (lost(pr)) return main && lost(main) && main.error === pr.error && /^\w*Error: /.test(pr.error) ? 'note' : 'unmeasured';
  if (time(pr) < LIMIT) return 'pass';
  if (!main) return 'slower';
  if (lost(main)) return 'unmeasured';
  return time(pr) - time(main) > MARGIN ? 'slower' : 'note';
}

// Only a second look, in the opposite order, can stop a pull request.
export async function gate(pages, origins, isNew, { probe, deadline = Infinity } = {}) {
  const results = [];
  for (const [i, page] of pages.entries()) {
    let result;
    for (const flip of [0, 1]) {
      if (Date.now() > deadline) {
        result = { page, outcome: 'unmeasured', pr: { error: 'No time left in this job' } };
        break;
      }
      const rows = {};
      for (const side of (i + flip) % 2 ? ['pr', 'main'] : ['main', 'pr'])
        if (side === 'pr' || !isNew(page)) [rows[side]] = await check([page], origins[side], probe);
      result = { page, outcome: classify(rows), ...rows };
      if (['pass', 'note'].includes(result.outcome)) break;
    }
    results.push(result);
  }
  return results;
}

const ms = row => row.ready === 'unfinished' ? 'more than 8,000 ms' : Math.round(row.ready).toLocaleString('en') + ' ms';

function report(results, repeat) {
  const causes = new Map();
  for (const { page, outcome, main, pr } of results) {
    const before = main ? lost(main) ? 'not measured' : ms(main) : 'no value, because the page is new';
    if (outcome === 'slower') {
      console.log(`::error title=Slower page::This pull request makes ${page.path} too slow for a reader on a phone. ` +
        `Time until the page can be read and tapped: on main ${before}, now ${ms(pr)}. It must stay under ${LIMIT} ms.`);
      console.log(`To repeat this measurement, run:\n  ${repeat(page.path)}`);
    } else if (outcome === 'note') {
      console.log(lost(pr) ? `Note: ${page.path} cannot be measured, neither on main nor now: ${pr.error}`
        : `Note: ${page.path} misses ${LIMIT} ms, but it is not clearly slower than before: on main ${before}, now ${ms(pr)}.`);
    } else if (outcome === 'unmeasured') {
      const cause = pr.error ?? 'on main: ' + main.error;
      causes.set(cause, [...causes.get(cause) ?? [], page.path]);
    }
  }
  for (const [cause, paths] of causes) unmeasured(`${cause}. Pages without a result: ${paths.join(' ')}`);
  const count = outcome => results.filter(r => r.outcome === outcome).length;
  console.log(`${results.length} pages: ${count('pass')} under ${LIMIT} ms, ${count('slower')} slower, ` +
    `${count('note')} notes, ${count('unmeasured')} not measured`);
  return count('slower') ? 1 : count('unmeasured') ? 2 : 0;
}

function unmeasured(cause) {
  console.log('::error title=Not measured::Not measured. This says nothing about the speed of the pages. Cause: ' + cause);
  return 2;
}

async function run(main, pr, what) {
  for (const [dir, name] of [[main, 'main'], [pr, 'the pull request']])
    if (!existsSync(join(dir, 'sitemap-index.xml'))) return unmeasured(`the build of ${name} is missing (${dir})`);
  const [part, parts] = what.split('/').map(Number);
  let pages;
  if (what.startsWith('/')) {
    pages = (await inventory(name => readFileSync(join(pr, name), 'utf8'))).filter(page => page.path === what);
    if (!pages.length) return unmeasured('the pull request has no page ' + what);
  } else {
    const all = await select(main, pr);
    pages = all.pages.filter((_, i) => i % parts === part);
    console.log(`${all.changed} pages changed, ${all.pages.length} selected, ${pages.length} in this part`);
  }
  const servers = { main: await serve(main), pr: await serve(pr) };
  try {
    const results = await gate(pages, { main: servers.main.origin, pr: servers.pr.origin },
      page => !existsSync(join(main, file(page.path))), { deadline: Date.now() + BUDGET });
    const { GITHUB_RUN_ID: id, GITHUB_REPOSITORY: repo } = process.env;
    const fetch = id ? `gh run download ${id} --repo ${repo} --pattern 'site-*' --dir sites && ` : '';
    return report(results, path => `${fetch}node scripts/one-second/gate.mjs ${main} ${pr} ${path}`);
  } finally {
    servers.main.close();
    servers.pr.close();
  }
}

if (import.meta.main) {
  const [main, pr, what = ''] = process.argv.slice(2);
  if (!/^(\/.*|\d+\/[1-9]\d*)$/.test(what)) {
    console.log('usage: node scripts/one-second/gate.mjs MAIN PR N/M | /page/');
    process.exitCode = 2;
  } else process.exitCode = await run(main, pr, what).catch(error => unmeasured(error.message));
}
