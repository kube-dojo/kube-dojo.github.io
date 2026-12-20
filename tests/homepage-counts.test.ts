// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getHomepageStrings } from '../src/i18n/homepage';
import {
  HOMEPAGE_TRACKS,
  computeHomepageCounts,
  type DocsEntryLike,
  type HomepageCounts,
} from '../src/lib/homepage-counts';
import splitRegistry from '../src/data/split-modules.json';
import { parseSplitRegistry } from '../src/scripts/progress-catalog';

const REPO_ROOT = resolve(import.meta.dirname, '..');
const DOCS_ROOT = join(REPO_ROOT, 'src', 'content', 'docs');
const DOCS_EXT = /\.(md|mdx|markdown|mdown|mkdn|mkd|mdwn)$/;

function walkDocsEntries(dir: string): DocsEntryLike[] {
  const entries: DocsEntryLike[] = [];
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, item.name);
    if (item.isDirectory()) {
      entries.push(...walkDocsEntries(full));
      continue;
    }
    if (!item.isFile()) continue;
    const rel = relative(DOCS_ROOT, full).replace(/\\/g, '/');
    if (item.name.startsWith('_') || /\.staging\./.test(rel) || !DOCS_EXT.test(item.name)) {
      continue;
    }
    const head = readFileSync(full, 'utf8').slice(0, 600);
    const frontmatter = head.startsWith('---\n') ? head.slice(4, head.indexOf('\n---', 4)) : '';
    const draft = /^draft:\s*true\b/m.test(frontmatter);
    entries.push({ filePath: `src/content/docs/${rel}`, data: { draft } });
  }
  return entries;
}

function makeSyntheticCounts(values: {
  fundamentals: number;
  linux: number;
  cloud: number;
  certifications: number;
  platform: number;
  onPremises: number;
  ai: number;
  aiMlEngineering: number;
  ukTotal: number;
  platformToolkits: number;
  cka: number;
  ckadAndCks: number;
}): HomepageCounts {
  const orderedTracks = HOMEPAGE_TRACKS.map((track, idx) => ({
    id: track.id,
    dir: track.dir,
    terminalName: track.terminalName,
    enModules: values[track.id],
    ukModules: idx === 0 ? values.ukTotal : 0,
  }));
  const tracks = Object.fromEntries(
    orderedTracks.map((track) => [track.id, track]),
  ) as HomepageCounts['tracks'];
  const totalModules = orderedTracks.reduce((sum, track) => sum + track.enModules, 0);
  return {
    totalModules,
    trackCount: orderedTracks.length,
    k8sModules: values.certifications,
    ukModules: values.ukTotal,
    tracks,
    orderedTracks,
    subcounts: {
      platformToolkits: values.platformToolkits,
      cka: values.cka,
      ckadAndCks: values.ckadAndCks,
    },
  };
}

describe('Homepage build-time counts', () => {
  it('excludes hubs, quizzes, bridges, Release Radar, book chapters, shared pages, staging, drafts, split children, and orphan translations (defect class: homepage module counter misclassifies non-module or orphan entries)', () => {
    const entries: DocsEntryLike[] = [
      // Included English modules
      { filePath: 'src/content/docs/prerequisites/ztt/module-0.1-computer.md' },
      { filePath: 'src/content/docs/k8s/cka/part1/module-1.1-pods.md' },
      { filePath: 'src/content/docs/k8s/ckad/part1/module-1.1-build.md' },
      { filePath: 'src/content/docs/k8s/cks/part1/module-1.1-hardening.mdx' },
      { filePath: 'src/content/docs/platform/toolkits/gitops/module-1.1-argocd.md' },
      { filePath: 'src/content/docs/platform/foundations/module-1.1-systems.md' },
      // Excluded non-module, staging, draft, underscore, and split-child entries
      { filePath: 'src/content/docs/prerequisites/index.md' },
      { filePath: 'src/content/docs/k8s/cka/part1/part1-cumulative-quiz.md' },
      { filePath: 'src/content/docs/k8s/bridges/onprem-readiness.md' },
      { filePath: 'src/content/docs/k8s/releases/v1.38.md' },
      { filePath: 'src/content/docs/cloud/hyperscaler-rosetta-stone.md' },
      { filePath: 'src/content/docs/ai-history/ch-01-intro.md' },
      { filePath: 'src/content/docs/404.mdx' },
      { filePath: 'src/content/docs/changelog.md' },
      { filePath: 'src/content/docs/prerequisites/ztt/module-0.2-draft.md', data: { draft: true } },
      { filePath: 'src/content/docs/prerequisites/ztt/module-0.3-wip.staging.md' },
      { filePath: 'src/content/docs/prerequisites/ztt/_module-0.4-hidden.md' },
      { filePath: 'src/content/docs/prerequisites/ztt/module-0.1-computer/module-part-a.md' },
      // Ukrainian translations: one exact match, one cross-extension match, one orphan (must be excluded), one hub
      { filePath: 'src/content/docs/uk/prerequisites/ztt/module-0.1-computer.md' },
      { filePath: 'src/content/docs/uk/k8s/cks/part1/module-1.1-hardening.md' },
      { filePath: 'src/content/docs/uk/linux/foundations/module-9.9-orphan.md' },
      { filePath: 'src/content/docs/uk/prerequisites/index.md' },
      { filePath: 'src/content/docs/uk/ai-history/ch-01-intro.md' },
    ];

    const splitChildren = new Set(['prerequisites/ztt/module-0.1-computer/module-part-a']);
    const counts = computeHomepageCounts(entries, splitChildren);

    expect(counts.totalModules).toBe(6);
    expect(counts.trackCount).toBe(8);
    expect(counts.k8sModules).toBe(3);
    expect(counts.ukModules).toBe(2);
    expect(counts.tracks.fundamentals).toMatchObject({ enModules: 1, ukModules: 1 });
    expect(counts.tracks.certifications).toMatchObject({ enModules: 3, ukModules: 1 });
    expect(counts.tracks.platform).toMatchObject({ enModules: 2, ukModules: 0 });
    expect(counts.tracks.linux).toMatchObject({ enModules: 0, ukModules: 0 });
    expect(counts.subcounts).toEqual({
      platformToolkits: 1,
      cka: 1,
      ckadAndCks: 2,
    });

    expect(() => computeHomepageCounts([{ filePath: undefined }])).toThrow('known docs source path');
    expect(() => computeHomepageCounts([{ filePath: 'other/path/module-1.md' }])).toThrow('known docs source path');
    expect(() => computeHomepageCounts([{ filePath: 'src/content/docs/linux/../ai/module-1.md' }])).toThrow('Invalid docs source path');
    expect(() => computeHomepageCounts([
      { filePath: 'src/content/docs/ai/module-1.md' },
      { filePath: 'src/content/docs/ai/module-1.mdx' },
    ])).toThrow('Duplicate English module ID');
  });

  it('matches the live src/content/docs collection exactly across all tracks, translations, and sub-counts (defect class: homepage count helper disagrees with live content collection)', () => {
    const entries = walkDocsEntries(DOCS_ROOT);
    const counts = computeHomepageCounts(entries);

    // Independent reference count directly from walked files
    const trackDirs = new Set<string>(HOMEPAGE_TRACKS.map((track) => track.dir));
    const splitChildren = new Set(parseSplitRegistry(splitRegistry).flatMap((split) => split.requiredChildren));
    const enIds = new Set<string>();
    const ukIds = new Set<string>();
    for (const entry of entries) {
      if (entry.data?.draft) continue;
      const rel = entry.filePath!.slice('src/content/docs/'.length);
      const isUk = rel.startsWith('uk/');
      const id = (isUk ? rel.slice(3) : rel).replace(DOCS_EXT, '');
      const parts = id.split('/');
      if (parts.length < 2 || !trackDirs.has(parts[0]) || !parts.at(-1)!.startsWith('module-')) continue;
      if (splitChildren.has(id)) continue;
      if (isUk) ukIds.add(id);
      else enIds.add(id);
    }

    const expectedUk = [...ukIds].filter((id) => enIds.has(id));
    expect(counts.totalModules).toBe(enIds.size);
    expect(counts.totalModules).toBeGreaterThan(0);
    expect(counts.trackCount).toBe(HOMEPAGE_TRACKS.length);
    expect(counts.ukModules).toBe(expectedUk.length);
    expect(counts.k8sModules).toBe([...enIds].filter((id) => id.startsWith('k8s/')).length);
    expect(counts.subcounts.platformToolkits).toBe([...enIds].filter((id) => id.startsWith('platform/toolkits/')).length);
    expect(counts.subcounts.cka).toBe([...enIds].filter((id) => id.startsWith('k8s/cka/')).length);
    expect(counts.subcounts.ckadAndCks).toBe(
      [...enIds].filter((id) => id.startsWith('k8s/ckad/') || id.startsWith('k8s/cks/')).length,
    );

    let sumEn = 0;
    let sumUk = 0;
    for (const track of counts.orderedTracks) {
      const expectedTrackEn = [...enIds].filter((id) => id.startsWith(`${track.dir}/`)).length;
      const expectedTrackUk = expectedUk.filter((id) => id.startsWith(`${track.dir}/`)).length;
      expect(track.enModules, `${track.dir} EN`).toBe(expectedTrackEn);
      expect(track.ukModules, `${track.dir} UK`).toBe(expectedTrackUk);
      sumEn += track.enModules;
      sumUk += track.ukModules;
    }
    expect(sumEn).toBe(counts.totalModules);
    expect(sumUk).toBe(counts.ukModules);
  });

  it('propagates count changes into all EN/UK homepage strings and keeps layout and i18n free of hand-coded counts, dates, and blanket Ready claims (defect class: hard-coded counts, stale updated date, or blanket readiness claim reintroduced)', () => {
    const layoutSource = readFileSync(join(REPO_ROOT, 'src', 'layouts', 'Homepage.astro'), 'utf8');
    const i18nSource = readFileSync(join(REPO_ROOT, 'src', 'i18n', 'homepage.ts'), 'utf8');

    // No literal numbers inside stat-num spans or old hand-typed counts/dates/Ready claims
    expect(layoutSource).not.toMatch(/<span class="stat-num">\s*\d+/);
    expect(layoutSource).not.toMatch(/\bReady\b/);
    expect(layoutSource).not.toMatch(/ztt=ready|ai=ready|ai-ml=expanded|cert-prep=live/);
    expect(i18nSource).not.toMatch(/heroUpdated|Updated\s+[A-Z][a-z]+\s+\d+|Оновлено\s+\d+/);
    expect(i18nSource).not.toMatch(/\d+\+?\s+(?:toolkit\s+)?modules?\b/i);
    expect(i18nSource).not.toMatch(/\d+\+?\s+модул/i);
    expect(i18nSource).not.toMatch(/~\d+\s*(?:h\b|год)/);

    const countsOne = makeSyntheticCounts({
      fundamentals: 1,
      linux: 1,
      cloud: 21,
      certifications: 1,
      platform: 41,
      onPremises: 1,
      ai: 1,
      aiMlEngineering: 1,
      ukTotal: 1,
      platformToolkits: 1,
      cka: 1,
      ckadAndCks: 1,
    });
    const countsMany = makeSyntheticCounts({
      fundamentals: 12,
      linux: 37,
      cloud: 92,
      certifications: 198,
      platform: 242,
      onPremises: 57,
      ai: 37,
      aiMlEngineering: 124,
      ukTotal: 398,
      platformToolkits: 112,
      cka: 41,
      ckadAndCks: 57,
    });

    const enOne = getHomepageStrings('en', countsOne);
    const enMany = getHomepageStrings('en', countsMany);
    expect(enOne.statCerts).toBe('K8s track module');
    expect(enOne.statTranslations).toBe('Ukrainian module');
    expect(enOne.trackFundMeta).toBe('📚 1 module');
    expect(enOne.trackPlatDesc).toContain('1 toolkit module.');
    expect(enOne.pathStep2Mod).toBe('1 module');
    expect(enMany.trackFundMeta).toBe('📚 12 modules');
    expect(enMany.trackCertMeta).toBe('📚 198 modules');
    expect(enMany.trackPlatMeta).toBe('📚 242 modules');
    expect(enMany.trackPlatDesc).toContain('112 toolkit modules.');
    expect(enMany.pathStep3Mod).toBe('57 modules');
    expect(enMany.pathStep4Mod).toBe('92 / 37 / 124 modules');
    expect(enMany.pathStep6Mod).toBe('57+ modules');

    const ukOne = getHomepageStrings('uk', countsOne);
    const ukMany = getHomepageStrings('uk', countsMany);
    // countsOne.totalModules === 68 (many), k8s === 1 (one), ukTotal === 1 (one)
    expect(ukOne.statModules).toBe('Модулів');
    expect(ukOne.statCerts).toBe('Модуль K8s-треку');
    expect(ukOne.statTranslations).toBe('Український модуль');
    expect(ukOne.trackFundMeta).toBe('📚 1 модуль');
    expect(ukOne.trackPlatDesc).toContain('1 модуль інструментарію.');
    expect(ukOne.pathStep4Mod).toBe('21 / 1 / 1 модуль');

    // countsMany.totalModules === 799 (many), trackCount === 8 (many), k8s === 198 (many), ukTotal === 398 (many)
    expect(ukMany.tracksDesc).toMatch(/^8 структурованих треків /);
    expect(ukMany.trackFundMeta).toBe('📚 12 модулів');
    expect(ukMany.trackCloudMeta).toBe('📚 92 модулі');
    expect(ukMany.trackCertMeta).toBe('📚 198 модулів');
    expect(ukMany.trackPlatMeta).toBe('📚 242 модулі');
    expect(ukMany.trackPlatDesc).toContain('112 модулів інструментарію.');
    expect(ukMany.trackAimlMeta).toBe('📚 124 модулі');
    expect(ukMany.pathStep2Mod).toBe('41 модуль');
    expect(ukMany.pathStep3Mod).toBe('57 модулів');
    expect(ukMany.pathStep4Mod).toBe('92 / 37 / 124 модулі');
    expect(ukMany.pathStep5Mod).toBe('242 модулі');
    expect(ukMany.pathStep6Mod).toBe('57+ модулів');

    // Verify 831 -> 'one' -> 'Модуль'
    const counts831 = makeSyntheticCounts({
      fundamentals: 44,
      linux: 37,
      cloud: 92,
      certifications: 198,
      platform: 242,
      onPremises: 57,
      ai: 37,
      aiMlEngineering: 124,
      ukTotal: 398,
      platformToolkits: 112,
      cka: 41,
      ckadAndCks: 57,
    });
    expect(counts831.totalModules).toBe(831);
    expect(getHomepageStrings('uk', counts831).statModules).toBe('Модуль');
  });
});
