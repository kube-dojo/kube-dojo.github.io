import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { hasLegacyInlineDailyBanner, resolveDailyBanner } from '../src/components/daily-banner';
import { CKA_MODULE_2_1_PACK } from '../src/data/daily/cka-module-2.1';
import {
  DAILY_PACKS,
  findDailyPackByModulePath,
  normalizeDailyParentPath,
} from '../src/data/daily/packs';
import { DAILY_FEATURE_NAME, type DailyPack } from '../src/data/daily/types';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function sha256File(filePath: string): string {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

describe('Daily Dojo registry-rendered module banner (#4107)', () => {
  it('suppresses the registry banner on a registered module with a legacy inline line so exactly one banner renders (defect class: duplicate Daily Dojo banner on registered module with legacy inline line)', () => {
    // Keep the fixture registered even while the live pack is withdrawn for re-acceptance.
    const tmp = mkdtempSync(join(tmpdir(), 'kd-daily-banner-legacy-'));
    try {
      const relPath = 'src/content/docs/k8s/cka/part2-workloads-scheduling/module-2.1-pods.md';
      const fullPath = join(tmp, relPath);
      mkdirSync(dirname(fullPath), { recursive: true });
      writeFileSync(
        fullPath,
        [
          '---',
          'title: "Module 2.1: Pods"',
          '---',
          '',
          '> **Complexity**: [MEDIUM]',
          '',
          '**Short on time?** Practice this module in 3–5 minute bite-size lessons with [Daily Dojo](/daily/#cka-module-2.1) (8 units, browser-only progress, no analytics).',
          '',
          '## Learning Outcomes',
        ].join('\n'),
        'utf8',
      );

      expect(
        resolveDailyBanner({
          pathname: CKA_MODULE_2_1_PACK.parentModulePath,
          entryFilePath: relPath,
          packs: [CKA_MODULE_2_1_PACK],
          rootDir: tmp,
        }),
      ).toBeNull();
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }

    // Across the live registry, every registered English module renders exactly one banner:
    // parents with a legacy inline line suppress the registry banner (null), while parents
    // without one (pack-only additions or post-migration pages) render the registry banner.
    for (const pack of DAILY_PACKS) {
      const relPath = `src/content/docs${pack.parentModulePath.replace(/\/$/, '')}.md`;
      const source = readFileSync(resolve(repoRoot, relPath), 'utf8');
      const resolved = resolveDailyBanner({
        pathname: pack.parentModulePath,
        entryFilePath: relPath,
        rootDir: repoRoot,
      });
      if (hasLegacyInlineDailyBanner(source)) {
        expect(
          resolved,
          `${pack.id} must not render a second banner while legacy line exists`,
        ).toBeNull();
      } else {
        expect(
          resolved,
          `${pack.id} must render the registry banner when legacy line is absent`,
        ).toEqual({
          packId: pack.id,
          href: `/daily/#${pack.id}`,
          unitCount: pack.units.length,
          featureName: DAILY_FEATURE_NAME,
        });
      }
    }
  });

  it('renders one registry banner with the registered pack route when a registered module has no legacy inline line (defect class: missing or mislinked registry Daily Dojo banner when legacy inline line is absent)', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'kd-daily-banner-reg-'));
    try {
      const relPath = 'src/content/docs/k8s/cka/part2-workloads-scheduling/module-2.1-pods.md';
      const fullPath = join(tmp, relPath);
      mkdirSync(dirname(fullPath), { recursive: true });
      // Include a fenced code example mentioning [Daily Dojo](/daily/#cka-module-2.1) to prove
      // code blocks never falsely suppress the real registry banner.
      writeFileSync(
        fullPath,
        [
          '---',
          'title: "Module 2.1: Pods"',
          '---',
          '',
          '```markdown',
          '**Short on time?** [Daily Dojo](/daily/#cka-module-2.1)',
          '```',
          '',
          'Inline ```code``` should not open a fence either.',
          '',
          '## Learning Outcomes',
        ].join('\n'),
        'utf8',
      );

      const banner = resolveDailyBanner({
        pathname: 'k8s/cka/part2-workloads-scheduling/module-2.1-pods',
        entryFilePath: relPath,
        packs: [CKA_MODULE_2_1_PACK],
        rootDir: tmp,
      });

      // Inline ```code``` spans must NOT open a code fence and hide a following legacy banner.
      expect(
        hasLegacyInlineDailyBanner(
          [
            '---',
            'title: "Inline fence check"',
            '---',
            'Inline ```code``` span.',
            '**Short on time?** Practice with [Daily Dojo](/daily/#cka-module-2.1) (8 units, browser-only progress, no analytics).',
          ].join('\n'),
        ),
      ).toBe(true);

      expect(banner).toEqual({
        packId: CKA_MODULE_2_1_PACK.id,
        href: `/daily/#${CKA_MODULE_2_1_PACK.id}`,
        unitCount: CKA_MODULE_2_1_PACK.units.length,
        featureName: DAILY_FEATURE_NAME,
      });
      // Lessons link a pack through the hub fragment (pack-spec G3).
      expect(banner?.href).toBe('/daily/#cka-module-2.1');

      // Fail closed when a registered module's source filePath is missing or unreadable,
      // preventing silent duplicate banners if the build loader cannot supply filePath.
      expect(() =>
        resolveDailyBanner({
          pathname: CKA_MODULE_2_1_PACK.parentModulePath,
          entryFilePath: undefined,
          packs: [CKA_MODULE_2_1_PACK],
          rootDir: tmp,
        }),
      ).toThrow(/missing route\.entry\.filePath/);

      expect(() =>
        resolveDailyBanner({
          pathname: CKA_MODULE_2_1_PACK.parentModulePath,
          entryFilePath: 'src/content/docs/does-not-exist.md',
          packs: [CKA_MODULE_2_1_PACK],
          rootDir: tmp,
        }),
      ).toThrow(/failed to read source file/);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }

    // DailyBanner.astro keeps the feature name in one constant and ships zero scripts/analytics.
    const bannerSrc = readFileSync(resolve(repoRoot, 'src/components/DailyBanner.astro'), 'utf8');
    expect(bannerSrc).toContain('DAILY_FEATURE_NAME');
    expect(bannerSrc).not.toMatch(/['"`]Daily Dojo['"`]/);
    expect(bannerSrc).not.toMatch(/<script\b/i);
    expect(bannerSrc).not.toMatch(/count\.js|goatcounter/i);
  });

  it('renders no banner on unregistered modules, index pages, and Ukrainian mirrors (defect class: spurious Daily Dojo banner on unregistered module or non-English mirror)', () => {
    const packs = [CKA_MODULE_2_1_PACK];
    const unregisteredPaths = [
      '/prerequisites/zero-to-terminal/module-0.1-what-is-a-computer/',
      '/k8s/cka/part1-cluster-architecture/',
      '/changelog/',
      '/',
    ];
    for (const pathname of unregisteredPaths) {
      expect(findDailyPackByModulePath(pathname, packs)).toBeUndefined();
      expect(
        resolveDailyBanner({
          pathname,
          entryFilePath: undefined,
          packs,
        }),
      ).toBeNull();
    }

    // Ukrainian mirror of a registered English module must never receive an English registry banner.
    const ukPathname = `/uk${CKA_MODULE_2_1_PACK.parentModulePath}`;
    expect(normalizeDailyParentPath(ukPathname)).toBe(ukPathname);
    expect(findDailyPackByModulePath(ukPathname)).toBeUndefined();
    expect(
      resolveDailyBanner({
        pathname: ukPathname,
        entryFilePath: undefined,
        isUk: true,
      }),
    ).toBeNull();
    expect(
      resolveDailyBanner({
        pathname: ukPathname,
        entryFilePath: undefined,
        isUk: false,
      }),
    ).toBeNull();
  });

  it('renders no banner on reviewed reading-only exclusions (defect class: spurious Daily Dojo banner on reading-only exclusion page)', () => {
    const readingOnlyRoutes = [
      '/ai-history/ch-01-the-laws-of-thought/',
      '/ai-history/',
      '/k8s/releases/v1.37/',
      '/k8s/releases/exam-version-policy/',
    ];
    for (const pathname of readingOnlyRoutes) {
      expect(findDailyPackByModulePath(pathname)).toBeUndefined();
      expect(
        resolveDailyBanner({
          pathname,
          entryFilePath: undefined,
        }),
      ).toBeNull();
    }
  });

  it('renders a banner after registering a new pack in a controlled fixture while leaving the parent Markdown SHA-256 digest unchanged (defect class: pack registration mutating parent Markdown bytes or failing to render banner without inline edit)', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'kd-daily-banner-packonly-'));
    try {
      const targetRoute = '/prerequisites/zero-to-terminal/module-0.1-what-is-a-computer/';
      const relPath = 'src/content/docs/prerequisites/zero-to-terminal/module-0.1-what-is-a-computer.md';
      const fullPath = join(tmp, relPath);
      mkdirSync(dirname(fullPath), { recursive: true });
      writeFileSync(
        fullPath,
        [
          '---',
          'title: "Module 0.1: What Is a Computer?"',
          '---',
          '',
          '## Learning Outcomes',
          '',
          '- Trace how the CPU, memory, and storage interact when running a program.',
        ].join('\n'),
        'utf8',
      );

      const digestBefore = sha256File(fullPath);
      const packsBeforeRegistration = [CKA_MODULE_2_1_PACK];

      // Before pack registration: no banner renders.
      expect(
        resolveDailyBanner({
          pathname: targetRoute,
          entryFilePath: relPath,
          packs: packsBeforeRegistration,
          rootDir: tmp,
        }),
      ).toBeNull();

      // Add a pack only in the registry array without touching the parent Markdown file.
      const fixturePack: DailyPack = {
        ...CKA_MODULE_2_1_PACK,
        id: 'ztt-module-0.1',
        title: 'What Is a Computer?',
        parentModulePath: targetRoute,
        parentModuleTitle: 'Module 0.1: What Is a Computer?',
        units: CKA_MODULE_2_1_PACK.units.slice(0, 3).map((u, idx) => ({
          ...u,
          id: `fixture-ztt-u${idx + 1}`,
          number: idx + 1,
        })),
      };
      const extendedPacks: readonly DailyPack[] = [...packsBeforeRegistration, fixturePack];

      const rendered = resolveDailyBanner({
        pathname: targetRoute,
        entryFilePath: relPath,
        packs: extendedPacks,
        rootDir: tmp,
      });

      expect(rendered).toEqual({
        packId: 'ztt-module-0.1',
        href: '/daily/#ztt-module-0.1',
        unitCount: 3,
        featureName: DAILY_FEATURE_NAME,
      });

      // Parent Markdown bytes remain identical.
      expect(sha256File(fullPath)).toBe(digestBefore);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});
