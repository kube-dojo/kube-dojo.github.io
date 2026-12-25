// @vitest-environment node
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, posix, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parse } from 'yaml';
import { counterparts, previewEntries, selectDesign } from '../src/design-preview/select.mjs';

// Git gives GIT_DIR and others to its hooks. Without this, the scratch repositories below would be the
// developer's own repository when a hook runs the tests.
for (const name of Object.keys(process.env)) if (name.startsWith('GIT_')) delete process.env[name];

const REPO = fileURLToPath(new URL('..', import.meta.url));
const FLAG = 'KUBEDOJO_DESIGN_PREVIEW';
const PREVIEW_DIR = 'src/design-preview';
const read = (path: string, root = REPO) => readFileSync(join(root, path), 'utf8');
const workflow = (name: string) => parse(read(`.github/workflows/${name}`));

let scratch: string;
beforeEach(() => { scratch = mkdtempSync(join(tmpdir(), 'design-preview-flag-')); });
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(scratch, { recursive: true, force: true });
});

function put(path: string, content: string) {
  mkdirSync(dirname(join(scratch, path)), { recursive: true });
  writeFileSync(join(scratch, path), content);
}

function loadConfig(value: string | undefined) {
  vi.resetModules();
  vi.stubEnv(FLAG, value);
  return import('../astro.config.mjs');
}

describe('the preview flag', () => {
  it('is on for 1, off for 0, and the committed default when unset (defect class: a build that is not the one asked for)', async () => {
    expect((await loadConfig('1')).designPreview).toBe(true);
    expect((await loadConfig('0')).designPreview).toBe(false);
    const unset = await loadConfig(undefined);
    expect(unset.designPreview).toBe(unset.DESIGN_PREVIEW_DEFAULT);
  });

  it.each(['', 'true', 'on', '01', ' 1'])('stops the build for %j and names the variable (defect class: a typo builds the wrong site)', async (value) => {
    await expect(loadConfig(value)).rejects.toThrow(FLAG);
  });

  it('is off by default (defect class: the new design goes public by accident)', async () => {
    const { DESIGN_PREVIEW_DEFAULT } = await loadConfig(undefined);
    expect(
      DESIGN_PREVIEW_DEFAULT,
      'Turning the committed default on makes the new design public. That needs the owner\'s GO at that moment, recorded by claude-cto (docs/design/design.md §3, Cutover). An earlier approval does not count.',
    ).toBe(false);
  });

  it('is read once, in astro.config.mjs (defect class: a file that decides for itself which site it is in)', () => {
    expect(read('astro.config.mjs').split(FLAG)).toHaveLength(2);
    expect(liveFiles(REPO).filter((file) => file !== 'astro.config.mjs' && read(file).includes(FLAG))).toEqual([]);
    const previewFiles = readdirSync(join(REPO, PREVIEW_DIR), { recursive: true, encoding: 'utf8' }).filter((file) => statSync(join(REPO, PREVIEW_DIR, file)).isFile());
    expect(previewFiles.filter((file) => read(join(PREVIEW_DIR, file)).includes(`env.${FLAG}`))).toEqual([]);
  });
});

describe('the selection', () => {
  const live = {
    components: { Head: './src/components/Head.astro', Footer: './src/components/Footer.astro' },
    customCss: ['./src/css/custom.css', './src/components/timeline.css'],
    alias: { '~live': '/live' },
  };
  const home = { find: /^(\.\.\/)+layouts\/Homepage\.astro$/, replacement: `/${PREVIEW_DIR}/Homepage.astro` };
  const entries = {
    components: { Head: `./${PREVIEW_DIR}/Head.astro` },
    customCss: { './src/css/custom.css': `./${PREVIEW_DIR}/custom.css` },
    alias: [home],
    routes: [{ pattern: '/shards.json', entrypoint: new URL('file:///shards.ts') }],
  };

  it('takes the counterpart with the flag on (defect class: a preview that shows the live file)', () => {
    const on = selectDesign(true, live, entries);
    expect(on.components).toEqual({ Head: `./${PREVIEW_DIR}/Head.astro`, Footer: './src/components/Footer.astro' });
    expect(on.customCss).toEqual([`./${PREVIEW_DIR}/custom.css`, './src/components/timeline.css']);
    expect(on.alias).toEqual([home, { find: '~live', replacement: '/live' }]);
    const injectRoute = vi.fn();
    for (const integration of on.integrations) integration.hooks['astro:config:setup']({ injectRoute });
    expect(injectRoute.mock.calls).toEqual([[{ ...entries.routes[0], prerender: true }]]);
  });

  it('refuses a stylesheet that the live site does not list (defect class: a preview that shows the live file)', () => {
    const customCss = { 'src/css/custom.css': `./${PREVIEW_DIR}/custom.css` };
    expect(() => selectDesign(true, live, { ...entries, customCss })).toThrow('src/css/custom.css');
  });

  it('takes the live files with the flag off (defect class: preview code on the live site)', () => {
    expect(selectDesign(false, live, entries)).toEqual({ ...live, integrations: [] });
  });

  it('selects nothing from the preview directory in the live configuration (defect class: preview code on the live site)', async () => {
    const { design } = await loadConfig(undefined);
    expect(design.integrations).toEqual([]);
    expect(JSON.stringify([design.components, design.customCss, design.alias])).not.toContain(`${PREVIEW_DIR}/`);
  });

  it('takes counterparts only from the preview directory (defect class: a preview file that the import guard does not watch)', () => {
    const { components, customCss, alias, routes } = previewEntries;
    const files = [
      ...Object.values(components),
      ...Object.values(customCss),
      ...alias.map((entry) => entry.replacement),
      ...routes.map((route) => fileURLToPath(route.entrypoint)),
    ];
    expect(files.filter((file) => !posix.normalize(relative(REPO, join(file.startsWith(REPO) ? '' : REPO, file))).startsWith(`${PREVIEW_DIR}/`))).toEqual([]);
  });
});

/** Files that can reach the built site: src/ without the preview directory, the build's own settings, and every file these name by relative path. */
function liveFiles(root: string): string[] {
  const queue = ['astro.config.mjs', 'package.json', 'tsconfig.json'].filter((file) => existsSync(join(root, file)));
  for (const entry of readdirSync(join(root, 'src'), { recursive: true, withFileTypes: true })) {
    const path = relative(root, join(entry.parentPath, entry.name));
    if (!entry.isDirectory() && !path.startsWith(`${PREVIEW_DIR}/`)) queue.push(path);
  }
  const files = new Set<string>();
  for (const file of queue) {
    if (files.has(file)) continue;
    files.add(file);
    if (!/\.(astro|css|[cm]?[jt]sx?|json|mdx)$/.test(file)) continue;
    // Any quoted relative path counts: import, import(), new URL(), @import, "extends".
    for (const [, specifier] of read(file, root).matchAll(/['"`](\.{1,2}\/[^'"`\n?]+)/g)) {
      const target = relative(root, join(root, dirname(file), specifier));
      const found = ['', '.ts', '.mjs', '.js'].map((extension) => target + extension)
        .find((path) => statSync(join(root, path), { throwIfNoEntry: false })?.isFile());
      if (found && !found.startsWith('..') && !found.startsWith(`${PREVIEW_DIR}/`)) queue.push(found);
    }
  }
  return [...files];
}

/**
 * Live files that reach into the preview directory. Naming the directory at all is enough, so the
 * kind of import does not matter. `import.meta.glob` could match it without naming it.
 */
function reachesPreview(root: string): string[] {
  const flagSwitch = /^import \{ resolvePreviewFlag, selectDesign \} from '\.\/src\/design-preview\/select\.mjs';$/m;
  return liveFiles(root).filter((file) => {
    if (relative(realpathSync(root), realpathSync(join(root, file))).startsWith(`${PREVIEW_DIR}/`)) return true;
    const text = file === 'astro.config.mjs' ? read(file, root).replace(flagSwitch, '') : read(file, root);
    // Lesson prose may use the words; only a path can load a file.
    return file.endsWith('.md') ? text.includes('design-preview/') : /design-preview|import\.meta\.glob/.test(text);
  });
}

describe('no preview code can reach the live build', () => {
  it('holds for this repository (defect class: a live page that loads preview code)', () => {
    expect(
      reachesPreview(REPO),
      `These files can reach the live site and name ${PREVIEW_DIR}, or use import.meta.glob, which can match it unnamed. Select preview files in ${PREVIEW_DIR}/select.mjs instead.`,
    ).toEqual([]);
  });

  it.each([
    ['a static import', 'src/pages/index.astro', "---\nimport Home from '../design-preview/Home.astro';\n---\n"],
    ['a side-effect import', 'src/scripts/a.ts', 'import "../design-preview/a";'],
    ['a dynamic import', 'src/scripts/a.ts', 'const a = await import(`../design-preview/a.ts`);'],
    ['a re-export', 'src/lib/a.ts', "export * from '../design-preview/a';"],
    ['a CSS import', 'src/css/custom.css', '@import url(../design-preview/atlas.css);'],
    ['a script in a page', 'src/components/Head.astro', '<script src="../design-preview/mode.ts"></script>'],
    ['an import in MDX content', 'src/content/docs/progress.mdx', "import P from '../../design-preview/P.astro';"],
    ['an image in a lesson', 'src/content/docs/a.md', '![chart](../../design-preview/isles.svg)'],
    ['a glob that does not name the directory', 'src/lib/a.ts', "export default import.meta.glob('../**/*.astro');"],
    ['a script that the config loads', 'scripts/load.mjs', "import x from '../src/design-preview/x.mjs';"],
    ['a file that such a script names with new URL', 'scripts/entry.ts', "import x from '../src/design-preview/x';"],
    ['an entry in the config outside the flag switch', 'astro.config.mjs', "import { resolvePreviewFlag, selectDesign } from './src/design-preview/select.mjs';\nconst css = ['./src/design-preview/atlas.css'];"],
    ['a TypeScript path alias', 'tsconfig.json', '{"compilerOptions":{"paths":{"@d/*":["./src/design-preview/*"]}}}'],
    ['a path alias in a file that tsconfig.json extends', 'tsconfig.paths.json', '{"compilerOptions":{"paths":{"@d/*":["./src/design-preview/*"]}}}'],
    ['a package import alias', 'package.json', '{"imports":{"#d/*":"./src/design-preview/*"}}'],
  ])('is caught: %s (defect class: preview code that the guard does not see)', (_name, path, content) => {
    put('astro.config.mjs', "import { resolvePreviewFlag, selectDesign } from './src/design-preview/select.mjs';\nimport './scripts/load.mjs';\n");
    put('scripts/load.mjs', "new URL('./entry.ts', import.meta.url);");
    put('scripts/entry.ts', '');
    put('tsconfig.json', '{"extends":"./tsconfig.paths.json"}');
    put('tsconfig.paths.json', '{}');
    put('src/content/docs/prose.md', 'The design-preview build is not public.');
    put('src/design-preview/select.mjs', "import './own-file.mjs';");
    expect(reachesPreview(scratch)).toEqual([]);
    put(path, content);
    expect(reachesPreview(scratch)).toEqual([path]);
  });

  it('does not depend on the name of the checkout (defect class: every live file reported in a worktree called ...design-preview)', () => {
    put('kd-design-preview/astro.config.mjs', '');
    put('kd-design-preview/src/lib/a.ts', '');
    expect(reachesPreview(join(scratch, 'kd-design-preview'))).toEqual([]);
  });

  it('is caught: a symbolic link (defect class: preview code that the guard does not see)', () => {
    put('astro.config.mjs', '');
    put('src/design-preview/a.ts', '');
    mkdirSync(join(scratch, 'src/lib'));
    symlinkSync('../design-preview/a.ts', join(scratch, 'src/lib/a.ts'));
    expect(reachesPreview(scratch)).toEqual(['src/lib/a.ts']);
  });
});

describe('live fixes reach the counterparts', () => {
  it.each(Object.entries(counterparts))('%s was checked against the current live file (defect class: the public switch brings a fixed defect back)', (counterpart, { live: file, sha256 }) => {
    expect(
      createHash('sha256').update(read(file)).digest('hex'),
      `${file} changed, but its design preview counterpart ${counterpart} was not checked against the change. Either carry the change into ${counterpart}, or say in the PR why it does not need it. Then put the new SHA-256 of ${file} into \`counterparts\` in ${PREVIEW_DIR}/select.mjs.`,
    ).toBe(sha256);
  });

  it('names every counterpart (defect class: a counterpart whose live file nobody watches)', () => {
    const names = new Set(liveFiles(REPO).filter((file) => file.startsWith('src/') && !file.startsWith('src/content/')).map((file) => basename(file)));
    const sameName = readdirSync(join(REPO, PREVIEW_DIR), { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile() && names.has(entry.name)).map((entry) => relative(REPO, join(entry.parentPath, entry.name)));
    const selected = [...Object.values(previewEntries.components), ...Object.values(previewEntries.customCss), ...previewEntries.alias.map((entry) => entry.replacement)]
      .map((file) => relative(REPO, join(file.startsWith(REPO) ? '' : REPO, file)));
    expect(Object.keys(counterparts).sort()).toEqual([...new Set([...sameName, ...selected])].sort());
  });
});

describe('the live deployment and the preview download', () => {
  it.each([
    ['deploy.yml', ['build', 'deploy']],
    ['design-preview-artifact.yml', ['preview']],
  ])('%s runs every job only for main (defect class: a manual run publishes or offers another branch)', (file, names) => {
    const { jobs } = workflow(file);
    expect(Object.keys(jobs)).toEqual(expect.arrayContaining(names));
    for (const [name, job] of Object.entries<{ if?: string }>(jobs)) {
      expect(job.if, `${file} job "${name}"`).toBe("github.ref == 'refs/heads/main'");
    }
  });

  it('keeps pull request code and the download in separate workflows (defect class: a pull request changes what the owner opens)', () => {
    expect(workflow('design-preview-artifact.yml').on).toEqual({ workflow_dispatch: null });
    expect(Object.keys(workflow('design-preview.yml').on).sort()).toEqual(['pull_request', 'push']);
  });

  it('never sets the flag (defect class: the new design goes public without the owner\'s GO)', () => {
    expect(read('.github/workflows/deploy.yml')).not.toContain(FLAG);
    expect(read('package.json')).not.toContain(FLAG);
  });

  it('exists in deploy.yml only (defect class: the preview workflow publishes)', () => {
    const others = readdirSync(join(REPO, '.github/workflows')).filter((name) => name !== 'deploy.yml');
    expect(others.filter((name) => /pages["']?: *["']?write|write-all|\/deploy-pages@|\/upload-pages-artifact@/.test(read(`.github/workflows/${name}`)))).toEqual([]);
  });
});

describe('design-preview.yml', () => {
  const { jobs } = workflow('design-preview.yml');
  const script = (job: string, id: string) => jobs[job].steps.find((step: { id?: string }) => step.id === id).run;
  const git = (cwd: string, ...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], { cwd, encoding: 'utf8' }).trim();
  const commit = (cwd: string, message: string) => {
    git(cwd, 'commit', '-q', '--allow-empty', '-m', message);
    return git(cwd, 'rev-parse', 'HEAD');
  };

  /** Run a step the way the runner does, with `gh` answering from files and `sleep` returning at once. */
  function step(job: string, cwd: string, env: Record<string, string>, id = 'pairs') {
    put('step.sh', script(job, id));
    put('bin/gh', '#!/bin/bash\nsha=${2#*/commits/}; sha=${sha%/pulls}\necho "$sha" >> "$FAKE/calls"\n[ -f "$FAKE/$sha" ] || { echo \'{"message":"error"}\'; exit 1; }\njq -r "$4" "$FAKE/$sha"\n');
    put('bin/sleep', '#!/bin/bash\n');
    for (const name of ['calls', 'output', 'summary']) put(name, '');
    execFileSync('chmod', ['+x', join(scratch, 'bin/gh'), join(scratch, 'bin/sleep')]);
    const { status, stdout, stderr } = spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', join(scratch, 'step.sh')], {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, PATH: `${join(scratch, 'bin')}:${process.env.PATH}`, FAKE: scratch, GITHUB_OUTPUT: join(scratch, 'output'), GITHUB_STEP_SUMMARY: join(scratch, 'summary'), GITHUB_REPOSITORY: 'o/r', ...env },
    });
    const output = read('output', scratch);
    return { status, log: stdout + stderr, summary: read('summary', scratch), calls: read('calls', scratch).split('\n').filter(Boolean), pairs: output ? JSON.parse(output.replace(/^pairs=/, '')) : [] };
  }

  it('puts no expression into a shell command (defect class: a title or branch name that runs as code)', () => {
    const runs = Object.values<{ steps: { run?: string }[] }>({ ...jobs, ...workflow('design-preview-artifact.yml').jobs }).flatMap((job) => job.steps.flatMap((item) => item.run ?? []));
    expect(runs.length).toBeGreaterThan(0);
    expect(runs.filter((run) => run.includes('${{'))).toEqual([]);
  });

  it('gives every check of the preview to exactly one job (defect class: a misspelled condition skips a check and the run stays green)', () => {
    const { strategy, steps } = jobs.preview;
    const conditions = steps.flatMap((item: { if?: string; run?: string }) => (/^(python3|node) /.test(item.run ?? '') ? [item.if] : []));
    expect(conditions).toHaveLength(5);
    expect(new Set(conditions)).toEqual(new Set(strategy.matrix.check.map((name: string) => `matrix.check == '${name}'`)));
  });

  describe('after landing', () => {
    let repo: string;
    let before: string;
    const pull = (sha: string, labels: string[], more = {}) =>
      put(sha, JSON.stringify([{ merged_at: '2026-12-22T00:00:00Z', base: { ref: 'main' }, title: 'x', labels: labels.map((name) => ({ name })), ...more }]));
    const landed = (after: string) => step('landed', repo, { BEFORE: before, AFTER: after });

    beforeEach(() => {
      repo = join(scratch, 'repo');
      mkdirSync(repo);
      git(repo, 'init', '-q', '-b', 'main');
      before = commit(repo, 'before');
    });

    it('compares an earlier design commit of the push, not only the last commit (defect class: a design commit nobody compared)', () => {
      const design = commit(repo, 'design');
      const other = commit(repo, 'other');
      const second = commit(repo, 'second design');
      const last = commit(repo, 'last');
      pull(design, ['content', 'design-card']);
      pull(other, ['design-card-old']);
      pull(second, ['design-card']);
      pull(last, []);
      expect(landed(last)).toMatchObject({ status: 0, pairs: [{ base: before, commit: design }, { base: other, commit: second }] });
    });

    it('stops without a comparison when no commit is a design commit, and says so (defect class: an empty run read as evidence)', () => {
      const last = commit(repo, 'content');
      pull(last, ['content']);
      expect(landed(last)).toMatchObject({ status: 0, pairs: [], calls: [last], summary: expect.stringContaining('Compared nothing') });
    });

    it('fails for a commit without a merged pull request, after asking again, and still compares the others (defect class: an unknown commit read as harmless)', () => {
      const design = commit(repo, 'design');
      const direct = commit(repo, 'direct');
      pull(design, ['design-card']);
      for (const answer of [undefined, '[]']) {
        if (answer) put(direct, answer);
        const result = landed(direct);
        expect(result).toMatchObject({ status: 1, pairs: [{ base: before, commit: design }], summary: expect.stringContaining(`${direct}\`: no merged pull request`) });
        expect(result.calls.filter((sha) => sha === direct)).toHaveLength(5);
      }
      pull(direct, ['content'], { merged_at: null });
      expect(landed(direct).status).toBe(1);
    });

    it.each([['an unknown start', '0'.repeat(40)], ['an empty range', '']])('fails for %s (defect class: a rewritten main read as "no design commit")', (_name, start) => {
      const last = commit(repo, 'content');
      pull(last, []);
      expect(step('landed', repo, { BEFORE: start || last, AFTER: last }).status).not.toBe(0);
    });

    it('treats script text in a title or label as text (defect class: script injection)', () => {
      const attack = '$(touch pwned)`touch pwned`"; touch pwned #';
      const last = commit(repo, attack);
      pull(last, [attack, 'design-card'], { title: attack });
      expect(landed(last)).toMatchObject({ status: 0, pairs: [{ base: before, commit: last }] });
      expect(existsSync(join(repo, 'pwned'))).toBe(false);
    });
  });

  describe('on a pull request', () => {
    let origin: string;
    let base: string;
    let head: string;
    const file = (name: string, content: string) => {
      writeFileSync(join(origin, name), content);
      git(origin, 'add', name);
      return commit(origin, name);
    };
    const resolve = () => step('pull-request', scratch, { GITHUB_SERVER_URL: pathToFileURL(scratch).href, GITHUB_REPOSITORY: 'origin', HEAD_SHA: head });
    const merge = (baseSha: string, headSha: string) => {
      const checkout = join(scratch, 'checkout');
      rmSync(checkout, { recursive: true, force: true });
      git(scratch, 'clone', '-q', pathToFileURL(origin).href, 'checkout');
      const result = step('build', checkout, { BASE_SHA: baseSha, HEAD_SHA: headSha }, 'merge');
      return { ...result, sha: git(checkout, 'rev-parse', 'HEAD'), parents: git(checkout, 'show', '-s', '--format=%P', 'HEAD') };
    };

    beforeEach(() => {
      origin = join(scratch, 'origin');
      mkdirSync(origin);
      git(origin, 'init', '-q', '-b', 'main');
      base = file('page', 'live');
      git(origin, 'switch', '-q', '-c', 'pr');
      head = file('design', 'new');
      git(origin, 'switch', '-q', 'main');
    });

    it('takes the current tip of main as the base, also after main moves without a push to the PR (defect class: evidence for an old base)', () => {
      expect(resolve()).toMatchObject({ status: 0, pairs: [{ base, commit: head }] });
      const moved = file('other', 'landed');
      expect(resolve()).toMatchObject({ status: 0, pairs: [{ base: moved, commit: head }] });
    });

    it('fails when the tip of main cannot be read (defect class: a comparison without a base)', () => {
      git(origin, 'switch', '-q', 'pr');
      git(origin, 'branch', '-q', '-D', 'main');
      expect(resolve()).toMatchObject({ pairs: [] });
      expect(resolve().status).not.toBe(0);
    });

    it('tests the merge of exactly these two commits and prints all three SHAs (defect class: a run that tested something else)', () => {
      const moved = file('other', 'landed');
      const first = merge(moved, head);
      expect(first).toMatchObject({ status: 0, parents: `${moved} ${head}` });
      for (const sha of [moved, head, first.sha]) expect(first.summary).toContain(sha);
      expect(merge(moved, head).sha).toBe(first.sha);
    });

    it('refuses a site that was built from another commit (defect class: a repeated run compares an archive of its first attempt)', () => {
      const unpack = (built: Record<string, string>) => {
        rmSync(join(scratch, 'temp'), { recursive: true, force: true });
        mkdirSync(join(scratch, 'temp/built'), { recursive: true });
        for (const [site, sha] of Object.entries(built)) {
          put(`site/${site}/built-commit`, `${sha}\n`);
          execFileSync('tar', ['--zstd', '-cf', join(scratch, `temp/built/${site}.tar.zst`), '-C', join(scratch, 'site', site), 'built-commit']);
        }
        return step('compare', origin, { BASE_SHA: base, GITHUB_EVENT_NAME: 'pull_request', RUNNER_TEMP: join(scratch, 'temp') }, 'unpack').status;
      };
      git(origin, 'switch', '-q', 'pr');
      const good = { base, commit: head, preview: head };
      expect(unpack(good)).toBe(0);
      expect(unpack({ ...good, base: head })).toBe(1);
      expect(unpack({ ...good, commit: base })).toBe(1);
      expect(unpack({ ...good, preview: base })).toBe(1);
      expect(unpack({ base, commit: head })).not.toBe(0);
    });

    it('fails on a conflict and when main already has the head (defect class: a base compared with itself)', () => {
      expect(merge(head, base).status).not.toBe(0);
      const conflict = file('design', 'other');
      expect(merge(conflict, head).status).not.toBe(0);
    });
  });
});
