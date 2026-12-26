// @vitest-environment node
// The rendered lessons that deploy.yml, build-check.yml and nightly-full-build.yml take over from the last deploy.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, matchesGlob, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const REPO = fileURLToPath(new URL('..', import.meta.url));
type Step = { uses?: string; run?: string; if?: string; with?: Record<string, string>; parallel?: Step[] };
const steps = (file: string, job: string): Step[] =>
  parse(readFileSync(join(REPO, '.github/workflows', file), 'utf8')).jobs[job].steps.flatMap((step: Step) => step.parallel ?? [step]);
const check = steps('build-check.yml', 'astro-build');
const deploy = steps('deploy.yml', 'build');
const cache = (list: Step[], action: string) => list.filter((step) => step.uses?.startsWith(`actions/cache${action}@`));
const [restore] = cache(check, '/restore');
const patterns = [...restore.with!.key.match(/hashFiles\(([^)]*)\)/)![1].matchAll(/'([^']+)'/g)].map(([, pattern]) => pattern);

/** Whether hashFiles() reads the file: the last pattern that matches it decides. */
function inKey(file: string) {
  let matched = false;
  for (const pattern of patterns) {
    const exclude = pattern.startsWith('!');
    if (matchesGlob(file, exclude ? pattern.slice(1) : pattern)) matched = !exclude;
  }
  return matched;
}

/** The repository files that a module loads: relative imports, and files named in new URL(). */
function inputs(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file)) return seen;
  seen.add(file);
  if (!/\.(mjs|js|ts)$/.test(file)) return seen;
  for (const [, , name] of readFileSync(join(REPO, file), 'utf8').matchAll(/(from\s+|import\s*\(?\s*|new URL\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) {
    const path = resolve(dirname(join(REPO, file)), name);
    if (existsSync(path) && /\.[a-z]+$/.test(path)) inputs(relative(REPO, path), seen);
  }
  return seen;
}

describe('the stored lessons of main', () => {
  it('are found by the check under the key that deploy.yml saves (defect class: the cache never hits)', () => {
    const [saved] = cache(deploy, '/save');
    expect(saved.with).toEqual({ path: restore.with!.path, key: restore.with!.key });
    expect(restore.with!.key).toBe(`${restore.with!['restore-keys']}\${{ github.sha }}`);
  });

  it('are dropped when anything that decides how a lesson renders changes (defect class: a pull request is checked with stale pages)', () => {
    const files = ['astro.config.mjs', 'src/content.config.ts'].flatMap((root) => [...inputs(root)]);
    // Proves that the walk follows imports and data files.
    expect(files).toEqual(expect.arrayContaining(['src/components/timeline.ts', 'scripts/quality/exam-version-marker.mjs', 'docs/pins/kubernetes.yaml']));
    expect([...files, 'package.json', 'package-lock.json', '.npmrc', 'tsconfig.json'].filter((file) => !inKey(file))).toEqual([]);
    expect(inKey('src/content/docs/index.mdx')).toBe(false);
  });

  it('are the only cached lessons a deploy may build from (defect class: the live site gets lessons that another configuration rendered)', () => {
    const cached = deploy.filter((step) => step.uses?.startsWith('actions/cache'));
    expect(cached).toEqual([...cache(deploy, '/restore'), ...cache(deploy, '/save')]);
    expect(cached.map((step) => step.if)).toEqual([undefined, undefined]);
    expect(cached[0].with).toEqual(restore.with);
    const build = deploy.findIndex((step) => step.run === 'npm run build');
    expect(deploy.indexOf(cached[0])).toBeLessThan(build);
    expect(deploy.indexOf(cached[1])).toBeGreaterThan(build);
  });
});

describe('the full build each night', () => {
  const nightly = steps('nightly-full-build.yml', 'compare');
  const setup = nightly.slice(0, -1);
  const compare = nightly.at(-1)!;

  it('starts from the same steps and the same store as a deploy, and never saves one (defect class: the night checks something else than what is live)', () => {
    const { on } = parse(readFileSync(join(REPO, '.github/workflows/nightly-full-build.yml'), 'utf8'));
    expect(on.schedule).toHaveLength(1);
    const what = ({ uses, run, with: inputs, if: condition }: Step) => ({ uses, run, inputs, condition });
    const build = deploy.findIndex((step) => step.run === 'npm run build');
    expect(cache(setup, '/restore')).toHaveLength(1);
    expect(setup.map(what)).toEqual(deploy.slice(0, build).map(what));
  });

  /** Runs the last step on a site of one page: the stored lesson if there is a store, else a fresh one. */
  function night(stored?: string) {
    const root = mkdtempSync(join(tmpdir(), 'nightly-full-build-'));
    try {
      const summary = join(root, 'summary');
      mkdirSync(join(root, 'bin'));
      symlinkSync(join(REPO, 'scripts'), join(root, 'scripts'));
      // The status pages depend on the time that Git sees: without a fixed one, no two builds are the same.
      writeFileSync(join(root, 'bin/npm'), `#!/bin/bash
[ "$*" = "run build" ] && mkdir dist || exit 9
echo build >> builds
{ cat node_modules/.astro/data-store/lesson 2> /dev/null || echo new; } > dist/index.html
echo "\${GIT_TEST_DATE_NOW:-$(date +%N)}" > dist/now
`, { mode: 0o755 });
      if (stored !== undefined) {
        mkdirSync(join(root, 'node_modules/.astro/data-store'), { recursive: true });
        writeFileSync(join(root, 'node_modules/.astro/data-store/lesson'), `${stored}\n`);
      }
      const { status, stdout } = spawnSync('bash', ['--noprofile', '--norc', '-e', '-c', compare.run!], {
        cwd: root,
        encoding: 'utf8',
        env: { PATH: `${join(root, 'bin')}:${dirname(process.execPath)}:${process.env.PATH}`, STORE: stored === undefined ? '' : 'content-store-x', RUNNER_TEMP: root, GITHUB_STEP_SUMMARY: summary },
      });
      const builds = existsSync(join(root, 'builds')) ? readFileSync(join(root, 'builds'), 'utf8').split('\n').length - 1 : 0;
      return { status, stdout, builds, summary: readFileSync(summary, 'utf8') };
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }

  it('fails and names the page when a stored lesson is old (defect class: an old lesson stays on the live site and nobody hears of it)', () => {
    const { status, stdout, summary } = night('old');
    expect(status).toBe(1);
    expect(stdout).toContain('::error');
    expect(summary).toContain('different: index.html');
  });

  it('passes when both builds are the same (defect class: every night is red)', () => {
    expect(night('new')).toMatchObject({ status: 0, builds: 2 });
  });

  it('fails when there is no store to compare with (defect class: a night that proves nothing is green)', () => {
    expect(night()).toMatchObject({ status: 1, builds: 0, stdout: expect.stringContaining('::error') });
  });
});
