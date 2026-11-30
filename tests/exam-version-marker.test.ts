// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { loadExamVersions, remarkExamVersion } from '../scripts/quality/exam-version-marker.mjs';
import {
  compare,
  createScanProcessor,
  formatBaseline,
  readBaseline,
  runCheck,
  scanMarkdown,
} from '../scripts/quality/check-exam-version-literals.mjs';

// Deliberately different minors per exam, so a marker that resolves the wrong
// key renders the wrong number.
const PIN = `exam_pin:
  exams:
    cka:
      kubernetes_minor: "1.40"
    ckad:
      kubernetes_minor: "1.41"
    cks:
      kubernetes_minor: "1.42"
    kcna:
      kubernetes_minor: null
`;

const scratch: string[] = [];
function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), 'exam-version-test-'));
  scratch.push(dir);
  return dir;
}
afterEach(() => {
  while (scratch.length) rmSync(scratch.pop()!, { recursive: true, force: true });
});

function pinFile(text: string) {
  const file = join(tempDir(), 'kubernetes.yaml');
  writeFileSync(file, text);
  return file;
}

async function render(markdown: string, frontmatter: Record<string, unknown> = {}) {
  const versions = loadExamVersions(pinFile(PIN));
  const processor = await createMarkdownProcessor({
    remarkPlugins: [[remarkExamVersion, { versions }]],
    syntaxHighlight: false,
  });
  const result = await processor.render(markdown, { fileURL: new URL('file:///lesson.md'), frontmatter });
  return result.code;
}

describe('loadExamVersions (pin entries per exam)', () => {
  it('returns each exam minor and null for exams without a pinned cluster', () => {
    expect(loadExamVersions(pinFile(PIN))).toEqual({ cka: '1.40', ckad: '1.41', cks: '1.42', kcna: null });
  });

  it('fails with the exam key on an unquoted, missing or malformed minor', () => {
    expect(() => loadExamVersions(pinFile(PIN.replace('"1.41"', '1.41')))).toThrow(/exams\.ckad\.kubernetes_minor/);
    expect(() => loadExamVersions(pinFile(PIN.replace('kubernetes_minor: "1.42"', 'name: CKS')))).toThrow(/exams\.cks\.kubernetes_minor/);
    expect(() => loadExamVersions(pinFile(PIN.replace('"1.40"', '"v1.40"')))).toThrow(/exams\.cka\.kubernetes_minor/);
  });

  it('fails when the pin has no exams map', () => {
    expect(() => loadExamVersions(pinFile('exam_pin:\n  kubernetes_minor: "1.37"\n'))).toThrow(/exam_pin\.exams/);
  });
});

describe('remarkExamVersion (marker rendering)', () => {
  it('renders each exam its own pinned minor in English and Ukrainian prose', async () => {
    const html = await render(
      'The CKA exam runs Kubernetes {{exam-version cka}}, CKAD {{exam-version ckad}} and CKS **{{exam-version cks}}**.\n\n' +
        'Іспит CKA працює на Kubernetes {{exam-version cka}}; CKS — на [Kubernetes {{exam-version cks}}](/k8s/cks/).\n',
    );
    expect(html).toContain('The CKA exam runs Kubernetes 1.40, CKAD 1.41 and CKS <strong>1.42</strong>.');
    expect(html).toContain('Іспит CKA працює на Kubernetes 1.40; CKS — на <a href="/k8s/cks/">Kubernetes 1.42</a>.');
  });

  it('renders markers in raw HTML text such as a quiz summary', async () => {
    const html = await render('<details>\n<summary>Which minor does the CKAD exam run? {{exam-version ckad}}</summary>\n\nAnswer.\n\n</details>\n');
    expect(html).toContain('<summary>Which minor does the CKAD exam run? 1.41</summary>');
  });

  it('renders a marker beside raw-HTML <code> and refuses one inside it (over-broad or missing raw-HTML code refusal)', async () => {
    const html = await render('<details>\n<summary>A {{exam-version cka}} node runs <code>kubelet --version</code>.</summary>\n\nAnswer.\n\n</details>\n');
    expect(html).toContain('<summary>A 1.40 node runs <code>kubelet --version</code>.</summary>');
    await expect(render('<summary>Run <code>kind create cluster --image {{exam-version cka}}</code>.</summary>\n')).rejects.toThrow(/not allowed in raw HTML code/);
    await expect(render('<pre>\nkubeadm upgrade apply v{{exam-version cka}}\n</pre>\n')).rejects.toThrow(/not allowed in raw HTML code/);
  });

  it('leaves fenced code and inline code untouched (code is not prose)', async () => {
    const html = await render('Use `{{exam-version cka}}` in prose.\n\n```markdown\nKubernetes {{exam-version cka}}\n```\n');
    expect(html).toContain('<code>{{exam-version cka}}</code>');
    expect(html).toContain('Kubernetes {{exam-version cka}}\n</code></pre>');
  });

  it('fails the build on an unknown exam key, naming the key', async () => {
    await expect(render('Kubernetes {{exam-version cksa}}.')).rejects.toThrow(/unknown exam key "cksa"/);
  });

  it('fails on an exam without a pinned minor', async () => {
    await expect(render('Kubernetes {{exam-version kcna}}.')).rejects.toThrow(/"kcna" has no pinned Kubernetes minor/);
  });

  it('fails on a malformed marker instead of rendering it raw', async () => {
    await expect(render('Kubernetes {{exam-version CKA}}.')).rejects.toThrow(/malformed exam-version marker/);
    await expect(render('Kubernetes {{exam-version:cka}}.')).rejects.toThrow(/malformed exam-version marker/);
  });

  it('fails on markers outside body prose (headings, link targets, frontmatter)', async () => {
    await expect(render('## Kubernetes {{exam-version cka}}\n')).rejects.toThrow(/not allowed in headings/);
    await expect(render('[docs](https://example.test/{{exam-version cka}})\n')).rejects.toThrow(/link or image url/);
    await expect(render('Body.\n', { title: 'CKA {{exam-version cka}}' })).rejects.toThrow(/not in frontmatter/);
  });
});

async function scan(markdown: string) {
  return scanMarkdown(markdown, await createScanProcessor());
}

describe('scanMarkdown (Kubernetes minor literals in lesson prose)', () => {
  it('finds minors in prose, tables and raw HTML but not in code', async () => {
    const { occurrences, findings } = await scan(
      '---\ntitle: Lesson\n---\n\nUse a Kubernetes 1.35+ cluster.\n\n| Version | Note |\n| --- | --- |\n| v1.36.2 | patch |\n\n' +
        '<summary>Upgrade to 1.34?</summary>\n\n`kindest/node:v1.35.0` and HTTP/1.1 and TLS 1.3\n\n```bash\nkubeadm upgrade apply v1.35.0\n```\n',
    );
    expect(findings).toEqual([]);
    expect(occurrences.map((o) => [o.literal, o.line])).toEqual([
      ['1.35', 5],
      ['v1.36.2', 9],
      ['1.34', 11],
    ]);
  });

  it('flags older minors after the pin moves (any minor counts, not only the pin)', async () => {
    const { occurrences } = await scan('This lab targets Kubernetes 1.36 even though the exam runs 1.37.\n');
    expect(occurrences.map((o) => o.literal)).toEqual(['1.36', '1.37']);
  });

  it('exempts only the minors an exception comment names, in its own paragraph', async () => {
    const { occurrences, findings } = await scan(
      'Sidecars became stable in 1.33 on Kubernetes 1.35. <!-- exam-version-literal: historical 1.33 -->\n\nKubernetes 1.33 again.\n',
    );
    expect(findings).toEqual([]);
    expect(occurrences.map((o) => o.literal)).toEqual(['1.35', '1.33']);
  });

  it('reports invalid and unused exceptions so annotations cannot rot', async () => {
    const { findings } = await scan(
      'Kubernetes 1.35. <!-- exam-version-literal: because 1.35 -->\n\nNo literal here. <!-- exam-version-literal: example 1.30 -->\n',
    );
    expect(findings.map((f) => f.problem)).toEqual([
      expect.stringMatching(/invalid exception/),
      expect.stringMatching(/unused exception for 1\.30/),
    ]);
  });
});

describe('baseline (per-occurrence grandfathering)', () => {
  const lesson = 'Run a Kubernetes 1.35 cluster.\n\nThe API was removed in 1.25.\n';

  it('round-trips through the baseline file format', async () => {
    const { occurrences } = await scan(lesson);
    const files = { 'lessons/a.md': occurrences.map(({ literal, context }) => ({ literal, context, kind: 'claim' })) };
    expect(readBaseline(formatBaseline(files))).toEqual(files);
    expect(readBaseline(formatBaseline({}))).toEqual({});
  });

  it('rejects a new literal even in a grandfathered file, and reports removed ones as stale', async () => {
    const baseline = { 'lessons/a.md': (await scan(lesson)).occurrences.map(({ literal, context }) => ({ literal, context })) };
    const edited = (await scan(`${lesson}\nThe exam now runs Kubernetes 1.37.\n`)).occurrences;
    const { added, stale } = compare({ 'lessons/a.md': edited }, baseline);
    expect(added.map((o) => o.literal)).toEqual(['1.37']);
    expect(stale).toEqual([]);
    const renewed = (await scan('Run a Kubernetes {{exam-version cka}} cluster.\n\nThe API was removed in 1.25.\n')).occurrences;
    expect(compare({ 'lessons/a.md': renewed }, baseline).stale.map((o) => o.literal)).toEqual(['1.35']);
  });

  it('runCheck passes on the baselined tree, fails on an addition, and --prune only removes entries', async () => {
    const root = tempDir();
    mkdirSync(join(root, 'lessons'));
    writeFileSync(join(root, 'lessons/a.md'), lesson);
    const entries = (await scan(lesson)).occurrences.map(({ literal, context }) => ({ literal, context }));
    writeFileSync(join(root, 'baseline.yaml'), formatBaseline({ 'lessons/a.md': entries }));
    const options = { root, baselineFile: 'baseline.yaml', scanRoots: ['lessons'] };

    expect(await runCheck(options)).toMatchObject({ added: [], stale: [], findings: [] });

    writeFileSync(join(root, 'lessons/a.md'), 'Run a Kubernetes {{exam-version cka}} cluster.\n\nThe API was removed in 1.25.\n\nKubernetes 1.36 is new.\n');
    const failed = await runCheck(options);
    expect(failed.added.map((o) => o.literal)).toEqual(['1.36']);
    expect(failed.stale.map((o) => o.literal)).toEqual(['1.35']);

    const pruned = await runCheck({ ...options, prune: true });
    expect(pruned.pruned.map((o) => o.literal)).toEqual(['1.35']);
    expect(pruned.added.map((o) => o.literal)).toEqual(['1.36']);
    const kept = readBaseline(readFileSync(join(root, 'baseline.yaml'), 'utf8'));
    expect(kept['lessons/a.md'].map((o) => o.literal)).toEqual(['1.25']);
  });
});
