// Only the scheduled reporting job runs this entry point. No browser, npm
// dependencies or PR artifacts run in the job that can write issues.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SHARDS } from './pages.mjs';

const title = 'ONE SECOND — repeat mobile performance failures';
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const dayBefore = day => new Date(Date.parse(day) - 86400000).toISOString().slice(0, 10);

export function readParts(dir) {
  const names = readdirSync(dir);
  return Array.from({ length: SHARDS }, (_, i) => {
    const attempts = names.filter(name => /^phone-\d+-\d+$/.test(name) && name.endsWith('-' + i));
    const latest = attempts.sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))[0];
    if (!latest) throw Error('Missing shard ' + i);
    return read(join(dir, latest, 'part-' + i + '.json'));
  });
}

export function combine(parts) {
  const paths = parts[0].paths;
  if (!paths.length || parts.length !== SHARDS || new Set(paths).size !== paths.length)
    throw Error('Incomplete nightly inventory');
  const rows = parts.flatMap((part, shard) => {
    if (JSON.stringify(part.paths) !== JSON.stringify(paths) ||
        part.rows.length !== paths.filter((_, i) => i % SHARDS === shard).length ||
        part.rows.some((row, i) => row.path !== paths[i * SHARDS + shard]))
      throw Error('Sitemap changed or shard incomplete');
    return part.rows;
  });
  return rows;
}

// Name every unmeasured page and refuse a result that lacks too many of them.
export function unmeasured(rows, share) {
  const lost = rows.filter(r => r.failures.includes('unverified')).map(r => r.path);
  if (lost.length) console.log('::warning::Not measured: ' + lost.join(' '));
  if (lost.length > rows.length * share) throw Error(lost.length + ' of ' + rows.length + ' pages not measured');
}

export function compare(day, rows, previous) {
  if (previous && previous.day !== dayBefore(day)) throw Error('Stale nightly evidence');
  // An oversized but fast page still fails the candidate gate. Only elapsed
  // time can establish two successive slow nights for a ticket.
  const slow = rows.filter(r => r.failures.some(f => f === 'ready' || f === 'rest')).map(r => r.path);
  const repeat = slow.filter(path => previous?.slow.includes(path));
  const fresh = repeat.filter(path => !previous.alerted.includes(path));
  // A page not measured tonight keeps its entry from last night, neither cleared nor counted as slow again.
  const kept = (list = []) => list.filter(path => rows.some(r => r.path === path && r.failures.includes('unverified')));
  return { state: { day, slow: [...slow, ...kept(previous?.slow)], alerted: [...repeat, ...kept(previous?.alerted)] }, fresh };
}

// Keep a single open ticket. A closed ticket still covers its original night
// on retries, and yesterday's alerted list suppresses an uninterrupted streak.
export function notify(day, fresh, run, gh) {
  if (!fresh.length) return;
  const marker = '<!-- one-second:' + day + ' -->';
  const issues = 'repos/{owner}/{repo}/issues';
  const records = (url, query) => gh('api', '--paginate', url, '--jq', query)
    .trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
  const tickets = records(issues + '?creator=github-actions%5Bbot%5D&state=all&per_page=100',
    `.[] | select(.pull_request == null and .title == "${title}" and .user.login == "github-actions[bot]") | [.number, .state, .body, .closed_at] | @json`);
  const ticket = tickets.find(([, state]) => state === 'open') ??
    tickets.find(([, , body, closed]) => body?.includes(marker) || closed?.startsWith(day));
  let number = ticket?.[0];
  const comments = number ? records(issues + '/' + number + '/comments?per_page=100',
    '.[] | select(.user.login == "github-actions[bot]") | .body | @json') : [];
  const reports = [ticket?.[2], ...comments].filter(body => ticket?.[1] === 'open' || body?.includes(marker));
  const listed = new Set(reports.join('\n').split('\n'));
  // Nobody reads a closed ticket. Pages it does not name yet need a new one.
  if (ticket?.[1] !== 'open') number = undefined;
  const lines = fresh.map(path => '- `' + path + '`').filter(line => !listed.has(line));
  // Keep the entire list on one ticket, including later additions. The caller
  // commits the alerted state only after all writes succeed.
  while (lines.length) {
    let body = [marker, `Slow on ${day} UTC and when last measured before that. Measurements in ${run}`].join('\n');
    if (lines[0].length > 50000) throw Error('Path exceeds issue size');
    while (lines.length && body.length + lines[0].length < 60000) body += '\n' + lines.shift();
    if (number) gh('issue', 'comment', String(number), '--body', body);
    else number = gh('issue', 'create', '--title', title, '--body', body)?.trim();
  }
}

if (import.meta.main) {
  const { GITHUB_EVENT_NAME, GITHUB_REF, GITHUB_RUN_ID, GITHUB_REPOSITORY } = process.env;
  if (GITHUB_EVENT_NAME !== 'schedule' || GITHUB_REF !== 'refs/heads/main') throw Error('Expected scheduled main');
  const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', timeout: 90000 });
  const day = gh('api', 'repos/{owner}/{repo}/actions/runs/' + GITHUB_RUN_ID, '--jq', '.created_at').slice(0, 10);
  if (day !== new Date().toISOString().slice(0, 10)) throw Error('Refusing a rerun of an older night');
  const rows = combine(readParts('parts'));
  // 1%, 23 of 2,300 pages: room for single pages, not for the 38 withdrawn notices with their own tap target.
  unmeasured(rows, 0.01);
  const [prior] = JSON.parse(gh('run', 'list', '--workflow', 'one-second.yml', '--event', 'schedule',
    '--branch', 'main', '--status', 'success', '--created', dayBefore(day), '--limit', '1',
    '--json', 'databaseId,attempt'));
  if (prior) gh('run', 'download', String(prior.databaseId), '--name', 'night-' + prior.attempt, '--dir', 'prior');
  else console.log('::warning::No result from the night before. Counting starts again.');
  const { state, fresh } = compare(day, rows, prior && read('prior/night.json'));
  console.log({ day, pages: rows.length, slowWhenLastMeasured: state.slow.length, alerted: state.alerted.length, fresh: fresh.length });
  notify(day, fresh, 'https://github.com/' + GITHUB_REPOSITORY + '/actions/runs/' + GITHUB_RUN_ID, gh);
  writeFileSync('night.json', JSON.stringify(state));
}
