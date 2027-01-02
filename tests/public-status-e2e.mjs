/**
 * Verify the recent changes and the generation time on the built status pages (#4815).
 *
 * Defect class: the build cannot read Git history (a shallow checkout), so the public page says that
 * nothing changed although content landed. Git is asked here independently of the component. The
 * workflow part covers the deploy build, which no pull request runs.
 * Needs the built dist/ (npm run build) and full history.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { isStatusPage } from '../src/scripts/public-status.ts';
import { checkBuiltPageNotices } from './page-notice-e2e.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });

for (const [file, job] of [['deploy.yml', 'build'], ['build-check.yml', 'astro-build']]) {
  const { steps } = parse(readFileSync(`${root}.github/workflows/${file}`, 'utf8')).jobs[job];
  const checkout = steps.find((step) => step.uses?.startsWith('actions/checkout@'));
  assert.equal(checkout?.with?.['fetch-depth'], 0, `${file}: the build needs full history for the status page`);
}
assert.equal(git('rev-parse', '--is-shallow-repository').trim(), 'false', 'this check needs full history');

// One day inside the page's two-week window, so a commit at its edge cannot make this flaky.
const landed = git('log', '--since=13 days ago', '--name-only', '--format=', '--', 'src/content/docs/')
  .split('\n')
  // The page can list only pages that still exist, so a deleted or renamed-away path does not count.
  .filter((path) => path.endsWith('.md') && isStatusPage(path) && existsSync(`${root}${path}`));

for (const page of ['status', 'uk/status']) {
  const html = readFileSync(`${root}dist/${page}/index.html`, 'utf8');
  const generated = html.match(/<time datetime="([^"]+)" data-kd-generated/)?.[1];
  assert(Date.now() - Date.parse(generated) < 24 * 3600 * 1000, `${page}: no current generation time (${generated})`);
  const recent = html.match(/<section data-kd-recent[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert(recent, `${page}: no recent-changes section`);
  const rows = [...recent.matchAll(/<time datetime="(\d{4}-\d\d-\d\d)"[^>]*>[^<]+<\/time>\s*<a href="(\/[^"]+\/)"[^>]*>([^<]+)<\/a>/g)];
  if (landed.length) assert(rows.length > 0, `${page}: ${landed.length} content changes landed, none is listed`);
  console.log(`${page}: generated ${generated}, ${rows.length} recent changes listed`);
}

// Defect class: a Starlight update renames a route field, and the breadcrumb above the title disappears
// from every page without an error. The second page is in a folder that has no page of its own.
for (const [page, links] of [
  ['k8s/cka/part2-workloads-scheduling/module-2.1-pods', ['/k8s/', '/k8s/cka/', '/k8s/cka/part2-workloads-scheduling/']],
  ['platform/toolkits/cicd-delivery/gitops-deployments', ['/platform/', '/platform/toolkits/']],
  ['uk/k8s/cka/part2-workloads-scheduling', ['/uk/k8s/', '/uk/k8s/cka/']],
]) {
  const main = readFileSync(`${root}dist/${page}/index.html`, 'utf8').split('<main')[1];
  const breadcrumb = main.match(/<nav class="kd-bc"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? '';
  assert.deepEqual([...breadcrumb.matchAll(/<a href="([^"]+)"/g)].map(([, href]) => href), links, `${page}: wrong breadcrumb links`);
}

checkBuiltPageNotices(`${root}dist`);
