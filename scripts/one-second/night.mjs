// Only the scheduled reporting job runs this entry point. No browser, npm
// dependencies or PR artifacts run in the job that can write issues.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { SHARDS } from './pages.mjs';

const title = 'ONE SECOND — repeat mobile performance failures';
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const dayBefore = day => new Date(Date.parse(day) - 86400000).toISOString().slice(0, 10);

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

export function compare(day, rows, previous) {
  if (previous && previous.day !== dayBefore(day)) throw Error('Stale nightly evidence');
  // An oversized but fast page still fails the candidate gate. Only elapsed
  // time can establish two successive slow nights for a ticket.
  const slow = rows.filter(r => r.failures.some(f => f === 'ready' || f === 'rest')).map(r => r.path);
  const repeat = slow.filter(path => previous?.slow.includes(path));
  const fresh = repeat.filter(path => !previous.alerted.includes(path));
  return { state: { day, slow, alerted: repeat }, fresh };
}

// Keep a single open ticket. A closed ticket still covers its original night
// on retries, and yesterday's alerted list suppresses an uninterrupted streak.
export function notify(day, fresh, run, gh) {
  if (!fresh.length) return;
  const marker = '<!-- one-second:' + day + ' -->';
  const tickets = gh('api', '--paginate', 'repos/{owner}/{repo}/issues?creator=github-actions%5Bbot%5D&state=all&per_page=100',
    '--jq', `.[] | select(.pull_request == null and .title == "${title}" and .user.login == "github-actions[bot]") | [.state, .body] | @json`);
  if (tickets.trim().split('\n').filter(Boolean).map(line => JSON.parse(line))
    .some(([state, body]) => state === 'open' || body?.includes(marker))) return;
  const body = [marker, `${fresh.length} pages exceeded the mobile budget on ${dayBefore(day)} and ${day} UTC.`,
    ...fresh.slice(0, 30).map(path => '- `' + path + '`'), 'Full measurements in ' + run].join('\n');
  gh('issue', 'create', '--title', title, '--body', body);
}

if (import.meta.main) {
  const { GITHUB_EVENT_NAME, GITHUB_REF, GITHUB_RUN_ID, GITHUB_REPOSITORY } = process.env;
  if (GITHUB_EVENT_NAME !== 'schedule' || GITHUB_REF !== 'refs/heads/main') throw Error('Expected scheduled main');
  const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', timeout: 90000 });
  const day = gh('api', 'repos/{owner}/{repo}/actions/runs/' + GITHUB_RUN_ID, '--jq', '.created_at').slice(0, 10);
  if (day !== new Date().toISOString().slice(0, 10)) throw Error('Refusing a rerun of an older night');
  const rows = combine(Array.from({ length: SHARDS }, (_, i) => read('parts/part-' + i + '.json')));
  const missing = rows.filter(r => r.error);
  if (missing.length === rows.length) throw Error('No verified measurements');
  if (missing.length) console.log('::warning::Unverified pages: ' + missing.length + '. See the shard reports.');
  const [prior] = JSON.parse(gh('run', 'list', '--workflow', 'one-second.yml', '--event', 'schedule',
    '--branch', 'main', '--status', 'success', '--created', dayBefore(day), '--limit', '1',
    '--json', 'databaseId,attempt'));
  if (prior) gh('run', 'download', String(prior.databaseId), '--name', 'night-' + prior.attempt, '--dir', 'prior');
  const { state, fresh } = compare(day, rows, prior && read('prior/night.json'));
  console.log({ day, pages: rows.length, unverified: missing.length,
    slow: state.slow.length, repeated: state.alerted.length, fresh: fresh.length });
  notify(day, fresh, 'https://github.com/' + GITHUB_REPOSITORY + '/actions/runs/' + GITHUB_RUN_ID, gh);
  writeFileSync('night.json', JSON.stringify(state));
}
