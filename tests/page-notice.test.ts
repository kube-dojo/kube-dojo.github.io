// @vitest-environment node
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { normalizeNoticePathname, resolvePageNotice } from '../src/components/page-notice';
import { PAGE_NOTICES, type PageNotice } from '../src/data/page-notices';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ADVANCED_MERGING_ROUTE = '/prerequisites/git-deep-dive/module-2-advanced-merging/';
const ADVANCED_MERGING_FILE =
  'src/content/docs/prerequisites/git-deep-dive/module-2-advanced-merging.md';

function sha256Bytes(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

describe('digest-pinned page notices (#4964)', () => {
  it('returns the notice when the page file matches the pinned digest and clears it for any other digest (defect class: missing exercise warning on affected digest or stale warning surviving repair)', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'kd-page-notice-fixture-'));
    try {
      const fullPath = join(tmp, ADVANCED_MERGING_FILE);
      mkdirSync(dirname(fullPath), { recursive: true });
      const affectedBytes = Buffer.from('# Advanced Merging\nunsafe exercise fixture\n', 'utf8');
      const affectedDigest = sha256Bytes(affectedBytes);
      writeFileSync(fullPath, affectedBytes);

      const fixtureNotices: readonly PageNotice[] = [
        {
          pathname: ADVANCED_MERGING_ROUTE,
          sha256: affectedDigest,
          heading: 'Be careful with the hands-on exercise',
          paragraphs: [
            'First safety warning paragraph.',
            'Second safety guidance paragraph.',
          ],
        },
      ];

      // Matching digest -> notice is active.
      const active = resolvePageNotice({
        pathname: ADVANCED_MERGING_ROUTE,
        entryFilePath: ADVANCED_MERGING_FILE,
        notices: fixtureNotices,
        rootDir: tmp,
      });
      expect(active).toEqual(fixtureNotices[0]);

      // Path normalization tolerates missing leading/trailing slashes.
      expect(
        resolvePageNotice({
          pathname: 'prerequisites/git-deep-dive/module-2-advanced-merging',
          entryFilePath: ADVANCED_MERGING_FILE,
          notices: fixtureNotices,
          rootDir: tmp,
        }),
      ).toEqual(fixtureNotices[0]);

      // Any single-byte change (simulating #5207 landing) clears the notice automatically.
      writeFileSync(fullPath, Buffer.concat([affectedBytes, Buffer.from('\n')]));
      expect(
        resolvePageNotice({
          pathname: ADVANCED_MERGING_ROUTE,
          entryFilePath: ADVANCED_MERGING_FILE,
          notices: fixtureNotices,
          rootDir: tmp,
        }),
      ).toBeNull();
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('resolves the live English Advanced Merging notice strictly by the live file digest so #5207 clears it without touching this test (defect class: live notice out of sync with live lesson bytes)', () => {
    const configured = PAGE_NOTICES.find(
      (entry) => normalizeNoticePathname(entry.pathname) === ADVANCED_MERGING_ROUTE,
    );
    expect(configured).toBeDefined();

    const liveBytes = readFileSync(resolve(repoRoot, ADVANCED_MERGING_FILE));
    const liveDigest = sha256Bytes(liveBytes);
    const resolved = resolvePageNotice({
      pathname: ADVANCED_MERGING_ROUTE,
      entryFilePath: ADVANCED_MERGING_FILE,
      rootDir: repoRoot,
    });

    if (liveDigest === configured!.sha256.trim().toLowerCase()) {
      expect(resolved).toEqual(configured);
      expect(resolved?.heading.trim().length).toBeGreaterThan(0);
      expect(resolved?.paragraphs.length).toBeGreaterThanOrEqual(2);
    } else {
      expect(resolved).toBeNull();
    }

    // Even while the live file matches, a modified copy with one changed byte clears the live notice.
    const tmp = mkdtempSync(join(tmpdir(), 'kd-page-notice-live-changed-'));
    try {
      const fullPath = join(tmp, ADVANCED_MERGING_FILE);
      mkdirSync(dirname(fullPath), { recursive: true });
      writeFileSync(fullPath, Buffer.concat([liveBytes, Buffer.from('\n')]));
      expect(
        resolvePageNotice({
          pathname: ADVANCED_MERGING_ROUTE,
          entryFilePath: ADVANCED_MERGING_FILE,
          rootDir: tmp,
        }),
      ).toBeNull();
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('returns null without reading disk on the Ukrainian mirror and all other routes (defect class: exercise warning leaks onto repaired Ukrainian page or unrelated lessons)', () => {
    let reads = 0;
    const failOnRead = () => {
      reads += 1;
      throw new Error('unexpected disk read for route with no configured notice');
    };

    const unaffectedRoutes = [
      `/uk${ADVANCED_MERGING_ROUTE}`,
      '/prerequisites/git-deep-dive/module-1-git-internals/',
      '/prerequisites/git-deep-dive/',
      '/k8s/cka/part2-workloads-scheduling/module-2.1-pods/',
      '/',
    ];

    for (const pathname of unaffectedRoutes) {
      expect(
        resolvePageNotice({
          pathname,
          entryFilePath: ADVANCED_MERGING_FILE,
          readBytes: failOnRead,
        }),
      ).toBeNull();
    }
    expect(reads).toBe(0);
    expect(normalizeNoticePathname(`/uk${ADVANCED_MERGING_ROUTE}`)).toBe(
      `/uk${ADVANCED_MERGING_ROUTE}`,
    );
  });

  it('fails closed when a matched route has a missing or unreadable source file (defect class: build loader change silently drops a safety notice)', () => {
    expect(() =>
      resolvePageNotice({
        pathname: ADVANCED_MERGING_ROUTE,
        entryFilePath: undefined,
      }),
    ).toThrow(/missing route\.entry\.filePath/);

    expect(() =>
      resolvePageNotice({
        pathname: ADVANCED_MERGING_ROUTE,
        entryFilePath: '   ',
      }),
    ).toThrow(/missing route\.entry\.filePath/);

    expect(() =>
      resolvePageNotice({
        pathname: ADVANCED_MERGING_ROUTE,
        entryFilePath: 'src/content/docs/does-not-exist.md',
        rootDir: repoRoot,
      }),
    ).toThrow(/failed to read source file/);
  });

  it('wires PageNoticeBanner directly under the title using the raw pathname and ships accessible, script-free markup (defect class: notice placed below other banners, strips /uk/, or lacks screen-reader label)', () => {
    const pageTitleSrc = readFileSync(resolve(repoRoot, 'src/components/PageTitle.astro'), 'utf8');
    expect(pageTitleSrc).toMatch(/resolvePageNotice\(\s*\{[\s\S]*pathname:\s*Astro\.url\.pathname/);
    const titlePos = pageTitleSrc.indexOf('<h1 id={PAGE_TITLE_ID}');
    const noticePos = pageTitleSrc.indexOf('<PageNoticeBanner');
    const revisionPos = pageTitleSrc.indexOf('<RevisionBanner');
    const dailyPos = pageTitleSrc.indexOf('<DailyBanner');
    expect(titlePos).toBeGreaterThan(-1);
    expect(noticePos).toBeGreaterThan(titlePos);
    expect(noticePos).toBeLessThan(revisionPos);
    expect(noticePos).toBeLessThan(dailyPos);

    const bannerSrc = readFileSync(
      resolve(repoRoot, 'src/components/PageNoticeBanner.astro'),
      'utf8',
    );
    expect(bannerSrc).toMatch(/<aside\b[^>]*aria-labelledby="kd-page-notice-heading"/);
    expect(bannerSrc).toMatch(/<h2\b[^>]*id="kd-page-notice-heading"/);
    expect(bannerSrc).not.toMatch(/<script\b/i);
    expect(bannerSrc).not.toMatch(/count\.js|goatcounter/i);
  });
});
