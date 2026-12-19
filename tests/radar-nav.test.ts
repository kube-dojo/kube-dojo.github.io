// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { loadK8sReleaseFacts } from '../src/data/k8s-release-facts';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const CERT_TRACK_INDEXES = [
  'src/content/docs/k8s/index.md',
  'src/content/docs/k8s/cka/index.md',
  'src/content/docs/k8s/ckad/index.md',
  'src/content/docs/k8s/cks/index.md',
  'src/content/docs/k8s/kcna/index.md',
  'src/content/docs/k8s/kcsa/index.md',
  'src/content/docs/k8s/cnpe/index.md',
  'src/content/docs/k8s/cnpa/index.md',
  'src/content/docs/k8s/pca/index.md',
  'src/content/docs/k8s/ica/index.md',
  'src/content/docs/k8s/cca/index.md',
  'src/content/docs/k8s/cgoa/index.md',
  'src/content/docs/k8s/cba/index.md',
  'src/content/docs/k8s/otca/index.md',
  'src/content/docs/k8s/kca/index.md',
  'src/content/docs/k8s/capa/index.md',
  'src/content/docs/k8s/finops/index.md',
];

const tempDirs: string[] = [];
afterEach(() => {
  while (tempDirs.length) rmSync(tempDirs.pop()!, { recursive: true, force: true });
});

function writeTempPin(content: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'radar-facts-test-'));
  tempDirs.push(dir);
  const file = join(dir, 'kubernetes.yaml');
  writeFileSync(file, content, 'utf8');
  return file;
}

describe('Release Radar single data source (#4764)', () => {
  it('derives newest covered release and exam versions from a pin file (detects stale hardcoded copy)', () => {
    const file = writeTempPin(`
latest_stable_track:
  supported_minors: ["1.38", "1.40", "1.39"]
  as_of: "2027-02-01"
  source: "https://kubernetes.io/releases/"
exam_pin:
  verified_date: "2027-02-02"
  exams:
    cka:
      name: "CKA"
      format: "performance-based"
      kubernetes_minor: "1.39"
    ckad:
      name: "CKAD"
      format: "performance-based"
      kubernetes_minor: "1.38"
    cks:
      name: "CKS"
      format: "performance-based"
      kubernetes_minor: "1.39"
    kcna:
      name: "KCNA"
      format: "multiple-choice"
      kubernetes_minor: null
`);

    const facts = loadK8sReleaseFacts(file);
    expect(facts.newestCoveredRelease).toBe('1.40');
    expect(facts.supportedMinors).toEqual(['1.40', '1.39', '1.38']);
    expect(facts.supportedAsOf).toBe('2027-02-01');
    expect(facts.examVerifiedDate).toBe('2027-02-02');
    expect(facts.exams.cka.kubernetesMinor).toBe('1.39');
    expect(facts.exams.ckad.kubernetesMinor).toBe('1.38');
    expect(facts.exams.cks.kubernetesMinor).toBe('1.39');
    expect(facts.exams.kcna.kubernetesMinor).toBeNull();
  });

  it('rejects missing or malformed supported_minors instead of silently showing stale facts', () => {
    expect(() => loadK8sReleaseFacts(writeTempPin('exam_pin:\n  exams: {}\n'))).toThrow(
      /latest_stable_track\.supported_minors/,
    );
    expect(() =>
      loadK8sReleaseFacts(
        writeTempPin('latest_stable_track:\n  supported_minors: [1.37]\nexam_pin:\n  exams: {}\n'),
      ),
    ).toThrow(/quoted minors/);
  });

  it('loads the repository docs/pins/kubernetes.yaml cleanly', () => {
    const facts = loadK8sReleaseFacts(resolve(repoRoot, 'docs/pins/kubernetes.yaml'));
    expect(facts.newestCoveredRelease).toMatch(/^[1-9]\d*\.\d+$/);
    expect(facts.exams.cka.kubernetesMinor).toMatch(/^[1-9]\d*\.\d+$/);
    expect(facts.exams.ckad.kubernetesMinor).toMatch(/^[1-9]\d*\.\d+$/);
    expect(facts.exams.cks.kubernetesMinor).toMatch(/^[1-9]\d*\.\d+$/);
  });

  it('keeps the Radar index MDX bound to k8s-release-facts rather than hardcoding covered release', () => {
    const mdx = readFileSync(resolve(repoRoot, 'src/content/docs/k8s/releases/index.mdx'), 'utf8');
    expect(mdx).toContain("import { k8sReleaseFacts } from '../../../../data/k8s-release-facts'");
    expect(mdx).toContain('covers up to Kubernetes {k8sReleaseFacts.newestCoveredRelease}');
    expect(mdx).not.toMatch(/covers up to Kubernetes \d+\.\d+/);
  });
});

describe('Release Radar discoverability links (#4764)', () => {
  it('links to /k8s/releases/ from both EN and UK top-level navigation in Header.astro', () => {
    const header = readFileSync(resolve(repoRoot, 'src/components/Header.astro'), 'utf8');
    const matches = header.match(/\['\/k8s\/releases\/',\s*'Release Radar'\]/g) ?? [];
    expect(matches.length).toBeGreaterThanOrEqual(2);
  });

  it('links to /k8s/releases/ from the standalone homepage', () => {
    const home = readFileSync(resolve(repoRoot, 'src/layouts/Homepage.astro'), 'utf8');
    expect(home).toContain('href="/k8s/releases/"');
  });

  it('links to /k8s/releases/ from every Kubernetes certification track index', () => {
    for (const relPath of CERT_TRACK_INDEXES) {
      const content = readFileSync(resolve(repoRoot, relPath), 'utf8');
      expect(content, `${relPath} must link to /k8s/releases/`).toContain('(/k8s/releases/)');
    }
  });
});
