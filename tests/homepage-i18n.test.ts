import { describe, it, expect } from 'vitest';
import {
  SUPPORTED_LOCALES,
  getHomepageStrings,
  pluralizeEn,
  pluralizeUk,
  type HomepageLocale,
} from '../src/i18n/homepage';
import { computeHomepageCounts, type HomepageCounts } from '../src/lib/homepage-counts';

const SAMPLE_COUNTS: HomepageCounts = computeHomepageCounts([
  { filePath: 'src/content/docs/prerequisites/zero-to-terminal/module-0.1-intro.md' },
  { filePath: 'src/content/docs/linux/foundations/module-1.1-cli.md' },
  { filePath: 'src/content/docs/cloud/aws/module-1.1-iam.md' },
  { filePath: 'src/content/docs/k8s/cka/part1/module-1.1-pods.md' },
  { filePath: 'src/content/docs/k8s/ckad/part1/module-1.1-containers.md' },
  { filePath: 'src/content/docs/k8s/cks/part1/module-1.1-rbac.md' },
  { filePath: 'src/content/docs/platform/toolkits/gitops/module-1.1-argo.md' },
  { filePath: 'src/content/docs/on-premises/rack/module-1.1-metal.md' },
  { filePath: 'src/content/docs/ai/foundations/module-1.1-llms.md' },
  { filePath: 'src/content/docs/ai-ml-engineering/rag/module-1.1-rag.md' },
  { filePath: 'src/content/docs/uk/prerequisites/zero-to-terminal/module-0.1-intro.md' },
]);

describe('Homepage translations', () => {
  const locales: readonly HomepageLocale[] = SUPPORTED_LOCALES;

  it('has at least en and uk locales', () => {
    expect(locales).toContain('en');
    expect(locales).toContain('uk');
  });

  it('all locales have the same keys', () => {
    const enKeys = Object.keys(getHomepageStrings('en', SAMPLE_COUNTS)).sort();
    for (const locale of locales) {
      const keys = Object.keys(getHomepageStrings(locale, SAMPLE_COUNTS)).sort();
      expect(keys).toEqual(enKeys);
    }
  });

  it('no locale has empty strings (except prefix)', () => {
    const allowEmpty = ['prefix']; // en prefix is intentionally ''
    for (const locale of locales) {
      const t = getHomepageStrings(locale, SAMPLE_COUNTS);
      for (const [key, val] of Object.entries(t)) {
        if (typeof val === 'string' && !allowEmpty.includes(key)) {
          expect(val.length, `${locale}.${key} is empty`).toBeGreaterThan(0);
        }
      }
    }
  });

  it('whereRows has the same number of entries across locales', () => {
    const enCount = getHomepageStrings('en', SAMPLE_COUNTS).whereRows.length;
    for (const locale of locales) {
      expect(getHomepageStrings(locale, SAMPLE_COUNTS).whereRows.length, `${locale} whereRows count`).toBe(enCount);
    }
  });

  it('whereRows have valid [desc, label, href] tuples', () => {
    for (const locale of locales) {
      for (const row of getHomepageStrings(locale, SAMPLE_COUNTS).whereRows) {
        expect(row).toHaveLength(3);
        expect(row[2], `${locale} href should start with /`).toMatch(/^\//);
      }
    }
  });

  it('uk locale uses correct prefix /uk', () => {
    const uk = getHomepageStrings('uk', SAMPLE_COUNTS);
    expect(uk.prefix).toBe('/uk');
    expect(uk.langSwitchHref).toBe('/');
  });

  it('en locale uses empty prefix', () => {
    const en = getHomepageStrings('en', SAMPLE_COUNTS);
    expect(en.prefix).toBe('');
    expect(en.langSwitchHref).toBe('/uk/');
  });

  // EN-fallback allowlist: tracks with no uk/ translation yet. Linking these to
  // /uk/<track>/ would 404 (no content exists), so the UK homepage intentionally
  // points them at the EN page until a translation lands. Starlight serves the EN
  // page under the same URL. Remove an entry here once uk/<track> content exists.
  // See #1965 (owner decision: accept EN fallback for untranslated tracks).
  const UK_EN_FALLBACK_HREFS = ['/ai/', '/ai-ml-engineering/'];

  it('uk whereRows hrefs include /uk/ prefix (except documented EN-fallback tracks)', () => {
    for (const row of getHomepageStrings('uk', SAMPLE_COUNTS).whereRows) {
      if (UK_EN_FALLBACK_HREFS.includes(row[2])) continue; // documented untranslated track — EN fallback
      expect(row[2], `UK href "${row[2]}" should start with /uk/`).toMatch(/^\/uk\//);
    }
  });

  it('en whereRows hrefs do not include /uk/ prefix', () => {
    for (const row of getHomepageStrings('en', SAMPLE_COUNTS).whereRows) {
      expect(row[2], `EN href "${row[2]}" should not start with /uk/`).not.toMatch(/^\/uk\//);
    }
  });

  it('no Russicisms in Ukrainian text', () => {
    const russicisms = /[ыёъэ]/;
    const t = getHomepageStrings('uk', SAMPLE_COUNTS);
    for (const [key, val] of Object.entries(t)) {
      if (typeof val === 'string') {
        expect(val, `uk.${key} contains Russicism`).not.toMatch(russicisms);
      }
    }
  });

  it('selects Ukrainian one/few/many/other plural forms via Intl.PluralRules (defect class: wrong Ukrainian numeral agreement on edge counts)', () => {
    const forms = { one: 'модуль', few: 'модулі', many: 'модулів', other: 'модуля' };
    for (const n of [1, 21, 41, 831]) {
      expect(pluralizeUk(n, forms), `n=${n}`).toBe('модуль');
    }
    for (const n of [2, 3, 4, 22, 44, 92, 124, 242]) {
      expect(pluralizeUk(n, forms), `n=${n}`).toBe('модулі');
    }
    for (const n of [0, 5, 11, 12, 13, 14, 19, 37, 57, 112, 198, 398]) {
      expect(pluralizeUk(n, forms), `n=${n}`).toBe('модулів');
    }
    expect(pluralizeUk(1.5, forms)).toBe('модуля');
    expect(pluralizeEn(1, 'module', 'modules')).toBe('module');
    expect(pluralizeEn(0, 'module', 'modules')).toBe('modules');
    expect(pluralizeEn(2, 'module', 'modules')).toBe('modules');
  });
});
