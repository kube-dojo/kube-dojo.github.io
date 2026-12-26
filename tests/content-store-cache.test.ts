// @vitest-environment node
// The rendered lessons that build-check.yml takes over from deploy.yml.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, matchesGlob, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const REPO = fileURLToPath(new URL('..', import.meta.url));
type Step = { uses?: string; run?: string; if?: string; with?: Record<string, string>; env?: Record<string, string>; parallel?: Step[] };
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
  it('keeps the warm proof on the same Node options as the PR render without changing module resolution', () => {
    // The deploy cache key does not include NODE_OPTIONS. A loader or --conditions
    // here could change rendered lessons without invalidating that cache.
    const render = check.find((step) => step.run?.includes('npm run build'));
    const proof = check.find((step) => step.run?.includes('exam-version-warm-proof.mjs'));
    const options = render?.env?.NODE_OPTIONS;
    expect(options).toMatch(/^--max-semi-space-size=[1-9]\d*$/);
    expect(proof?.env?.NODE_OPTIONS).toBe(options);
  });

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

  it('never reach the live site (defect class: the deployed pages come from a cache)', () => {
    const cached = deploy.filter((step) => step.uses?.startsWith('actions/cache'));
    expect(cached).toEqual(cache(deploy, '/save'));
    const build = deploy.findIndex((step) => step.run === 'npm run build');
    expect(build).toBeGreaterThan(-1);
    expect(deploy.indexOf(cached[0])).toBeGreaterThan(build);
  });
});
