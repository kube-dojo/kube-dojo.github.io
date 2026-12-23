import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Regression test for issue #2266: custom home header overflow at ~1027px.
// Production QA measured document.scrollWidth 1268 vs clientWidth 1027, with
// `.kd-right` / `.kd-search` past the viewport and the search label clipped.

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const header = readFileSync(resolve(repoRoot, 'src/components/Header.astro'), 'utf8');

function mediaBlock(source: string, query: string): string {
  const needle = `@media (${query})`;
  const start = source.indexOf(needle);
  expect(start, `missing ${needle}`).toBeGreaterThan(-1);
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    if (source[i] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(open, i + 1);
    }
  }
  throw new Error(`unclosed ${needle}`);
}

describe('home header overflow (#2266)', () => {
  it('marks the standalone homepage header so collapse can be scoped', () => {
    expect(header).toContain("'kd-header-standalone': standalone");
  });

  it('collapses every header at 84rem, wide enough for the 10-link nav and its controls (#2266, #4076)', () => {
    expect(header).toMatch(/^\s*\[DAILY_ROUTE, DAILY_FEATURE_NAME\],$/m);

    // Measured in a production build: the standalone header needs ~1,268 px (#2266) and the
    // Starlight header with the "Daily Dojo" nav link, Search, Theme, GitHub and the language
    // select ~1,316 px.
    const rem = 84;
    expect(rem * 16).toBeGreaterThanOrEqual(1268);
    expect(rem * 16).toBeGreaterThanOrEqual(1316);

    const block = mediaBlock(header, 'max-width: 84rem');
    expect(block).toMatch(/\.kd-nav[^{]*\{[^}]*display:\s*none/);
    expect(block).toContain('.kd-menu-toggle');
    expect(block).not.toContain('.kd-header-standalone');
    // The language switch and GitHub have no place in Menu, so this collapse keeps them.
    expect(block).not.toMatch(/\.kd-lang|\.kd-social/);
  });

  it('hides the nav at one point only, and the language switch only in the narrow layout', () => {
    expect(header).not.toContain('@media (max-width: 80rem)');
    const narrow = mediaBlock(header, 'max-width: 50rem');
    expect(narrow).not.toContain('.kd-nav');
    expect(narrow).toMatch(/\.kd-lang[^{]*\{[^}]*display:\s*none/);
  });

  it('lets standalone search size to its label instead of clipping to Sear…', () => {
    expect(header).toMatch(
      /\.kd-header-standalone \.kd-search :global\(button\)\s*\{[^}]*max-width:\s*none[^}]*width:\s*auto/,
    );
    expect(header).toMatch(/\.kd-header-standalone \.kd-search\s*\{[^}]*min-width:\s*0/);
    expect(header).toMatch(/\.kd-header-standalone \.kd-search :global\(kbd\)\s*\{[^}]*display:\s*none/);
  });

  it('keeps the JS menu closer in sync with the CSS collapse query', () => {
    expect(header).toContain("const navCollapseQuery = '(max-width: 84rem)'");
    expect(header).not.toMatch(/innerWidth\s*>\s*800/);
  });
});

// The design preview's header (tests/design-e2e.mjs measures it in a browser).
describe('the preview header (#4836)', () => {
  const preview = readFileSync(resolve(repoRoot, 'src/design-preview/Header.astro'), 'utf8');
  const widths = (kind: string) => [...preview.matchAll(new RegExp(`@media \\(${kind}-width: ([\\d.]+)rem\\)`, 'g'))].map(([, rem]) => Number(rem));

  it('shows the links and the settings in the bar or in Menu, never in neither (defect class: a width at which a link or setting is nowhere)', () => {
    for (const [region, shown] of [['.kd-nav', '.kd-menu'], ['.kd-right .kd-settings', '.kd-menu .kd-settings']]) {
      const hides = (selector: string, kind: string) => widths(kind).find((rem) => mediaBlock(preview, `${kind}-width: ${rem}rem`).includes(`${selector} { display: none; }`));
      const narrow = hides(region, 'max')!;
      expect(narrow, region).toBeGreaterThan(0);
      // The two rules meet without a gap: `min-width` starts 0.01rem above `max-width`.
      expect(hides(shown, 'min'), shown).toBeCloseTo(narrow + 0.01, 5);
    }
  });

  it('holds every setting in both places (defect class: a setting that a phone cannot reach)', () => {
    const settings = [...preview.matchAll(/<div class="kd-settings"[\s\S]*?<\/div>/g)].map(([markup]) => markup);
    expect(settings).toHaveLength(2);
    for (const markup of settings) for (const one of ['<StudyMode />', '<ThemeSelect />', '<LanguageSelect />', 'kd-lang-link', '<SocialIcons />']) expect(markup).toContain(one);
  });
});
