import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  CKA_MODULE_5_1_PACK,
  CKA_MODULE_5_1_UNITS,
  PARENT_LAB_URL,
} from '../src/data/daily/cka-module-5.1';
import {
  DAILY_INDEX,
  DAILY_PACKS,
  findDailyPackByModulePath,
  serializeForScript,
} from '../src/data/daily/packs';
import { hasLegacyInlineDailyBanner } from '../src/components/daily-banner';
import {
  DAILY_FEATURE_NAME,
  DAILY_MAX_UNIT_WORDS,
  countUnitWords,
  type DailyPack,
} from '../src/data/daily/types';
import {
  DAILY_STORAGE_KEY,
  REVIEW_INTERVALS_DAYS,
  SESSION_BUDGET_MINUTES,
  addDays,
  applyUnitSession,
  createEmptyState,
  daysBetween,
  formatLocalDate,
  getDailyRecommendation,
  isValidCalendarDate,
  parseDailyState,
  readDailyState,
  recordUnitSession,
  resetDailyState,
  type DailyStorage,
} from '../src/scripts/daily-state';
import { mountDailyPlayer } from '../src/scripts/daily-player';
import {
  computeHubProgress,
  displayStreak,
  mountDailyHub,
  resolveLegacyHash,
  startedPacks,
  type HubIndexEntry,
} from '../src/scripts/daily-hub';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const validUnitIds = new Set(CKA_MODULE_5_1_UNITS.map((u) => u.id));

function memoryStorage(initial: string | null = null, opts: { failRead?: boolean; failWrite?: boolean } = {}) {
  let raw = initial;
  const writes: string[] = [];
  const storage: DailyStorage = () => ({
    getItem(key: string) {
      expect(key).toBe(DAILY_STORAGE_KEY);
      if (opts.failRead) throw new Error('SecurityError');
      return raw;
    },
    setItem(key: string, value: string) {
      expect(key).toBe(DAILY_STORAGE_KEY);
      if (opts.failWrite) throw new Error('QuotaExceededError');
      writes.push(value);
      raw = value;
    },
    removeItem(key: string) {
      expect(key).toBe(DAILY_STORAGE_KEY);
      if (opts.failWrite) throw new Error('QuotaExceededError');
      raw = null;
    },
  });
  return { storage, writes, raw: () => raw };
}

describe('calendar date helpers', () => {
  it('validates real calendar dates and rejects impossible ones', () => {
    expect(isValidCalendarDate('2026-11-28')).toBe(true);
    expect(isValidCalendarDate('2024-02-29')).toBe(true);
    expect(isValidCalendarDate('2026-02-29')).toBe(false);
    expect(isValidCalendarDate('2026-02-30')).toBe(false);
    expect(isValidCalendarDate('2026-13-01')).toBe(false);
    expect(isValidCalendarDate('not-a-date')).toBe(false);
  });

  it('adds days cleanly across month and year boundaries without DST drift', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-07', 3)).toBe('2026-03-10');
    expect(daysBetween('2026-11-28', '2026-12-01')).toBe(3);
    expect(formatLocalDate(new Date(2026, 10, 28, 23, 30))).toBe('2026-11-28');
  });
});

describe('Daily Dojo state transitions (AC-02)', () => {
  it('does not record an incorrect first session as a completion or start a streak', () => {
    const state = createEmptyState();
    const unitId = CKA_MODULE_5_1_UNITS[0].id;
    expect(applyUnitSession(state, unitId, 'missed', '2026-12-03', validUnitIds)).toEqual({
      ok: true,
      state,
    });
  });

  it('schedules tomorrow on first completion, advances on correct reviews, and resets to tomorrow on miss', () => {
    const unitId = CKA_MODULE_5_1_UNITS[0].id;
    let state = createEmptyState();

    // First completion on day 1 -> interval index 0 (+1 day)
    const r1 = applyUnitSession(state, unitId, 'correct', '2026-11-28', validUnitIds);
    expect(r1.ok).toBe(true);
    if (!r1.ok) throw new Error('expected ok');
    state = r1.state;
    expect(state.units[unitId]).toEqual({
      completedAt: '2026-11-28',
      lastReviewedAt: '2026-11-28',
      nextReviewAt: '2026-11-29',
      intervalIndex: 0,
      reviewCount: 1,
      lastOutcome: 'correct',
    });
    const legacy = {
      ...state,
      units: { [unitId]: { ...state.units[unitId], lastOutcome: 'missed' } },
    };
    const legacyStorage = memoryStorage(JSON.stringify(legacy));
    expect(readDailyState(legacyStorage.storage)).toEqual({ ok: true, state: legacy });
    expect(legacyStorage.writes).toHaveLength(0);

    // Review on day 2 (correct) -> advances to index 1 (+3 days)
    const r2 = applyUnitSession(state, unitId, 'correct', '2026-11-29', validUnitIds);
    expect(r2.ok).toBe(true);
    if (!r2.ok) throw new Error('expected ok');
    state = r2.state;
    expect(state.units[unitId].intervalIndex).toBe(1);
    expect(state.units[unitId].nextReviewAt).toBe('2026-12-02');
    expect(state.units[unitId].reviewCount).toBe(2);

    // Review on day 5 (correct) -> advances to index 2 (+7 days)
    const r3 = applyUnitSession(state, unitId, 'correct', '2026-12-02', validUnitIds);
    expect(r3.ok).toBe(true);
    if (!r3.ok) throw new Error('expected ok');
    state = r3.state;
    expect(state.units[unitId].intervalIndex).toBe(2);
    expect(state.units[unitId].nextReviewAt).toBe('2026-12-09');

    // Review on day 12 (missed) -> resets to index 0 (due tomorrow)
    const r4 = applyUnitSession(state, unitId, 'missed', '2026-12-09', validUnitIds);
    expect(r4.ok).toBe(true);
    if (!r4.ok) throw new Error('expected ok');
    state = r4.state;
    expect(state.units[unitId].intervalIndex).toBe(0);
    expect(state.units[unitId].nextReviewAt).toBe('2026-12-10');
    expect(state.units[unitId].lastOutcome).toBe('missed');
    expect(state.units[unitId].completedAt).toBe('2026-11-28');
    expect(state.streak).toEqual(r3.state.streak);

    // Caps interval index at the highest step (30 days)
    let capped = state;
    let day = '2026-12-10';
    for (let i = 0; i < REVIEW_INTERVALS_DAYS.length + 3; i += 1) {
      const step = applyUnitSession(capped, unitId, 'correct', day, validUnitIds);
      if (!step.ok) throw new Error('expected ok');
      capped = step.state;
      day = capped.units[unitId].nextReviewAt;
    }
    expect(capped.units[unitId].intervalIndex).toBe(REVIEW_INTERVALS_DAYS.length - 1);
  });

  it('tracks a gentle streak across same-day, consecutive-day, multi-day gap, and backward clock', () => {
    const u1 = CKA_MODULE_5_1_UNITS[0].id;
    const u2 = CKA_MODULE_5_1_UNITS[1].id;
    let state = createEmptyState();

    // Day 1
    let res = applyUnitSession(state, u1, 'correct', '2026-11-28', validUnitIds);
    if (!res.ok) throw new Error('expected ok');
    state = res.state;
    expect(state.streak).toEqual({ current: 1, best: 1, lastActiveDate: '2026-11-28', resumedAfterGap: false });

    // Same day second unit does not double-count streak
    res = applyUnitSession(state, u2, 'correct', '2026-11-28', validUnitIds);
    if (!res.ok) throw new Error('expected ok');
    state = res.state;
    expect(state.streak.current).toBe(1);

    // Next day increments streak and best
    res = applyUnitSession(state, u1, 'correct', '2026-11-29', validUnitIds);
    if (!res.ok) throw new Error('expected ok');
    state = res.state;
    expect(state.streak).toEqual({ current: 2, best: 2, lastActiveDate: '2026-11-29', resumedAfterGap: false });

    // 4-day gap: gentle resume resets current to 1, preserves best=2 and completed units
    res = applyUnitSession(state, u2, 'correct', '2026-12-03', validUnitIds);
    if (!res.ok) throw new Error('expected ok');
    state = res.state;
    expect(state.streak).toEqual({ current: 1, best: 2, lastActiveDate: '2026-12-03', resumedAfterGap: true });
    expect(Object.keys(state.units)).toHaveLength(2);

    // Backward device clock does not corrupt streak
    res = applyUnitSession(state, u1, 'correct', '2026-12-01', validUnitIds);
    if (!res.ok) throw new Error('expected ok');
    state = res.state;
    expect(state.streak.current).toBe(1);
    expect(state.streak.lastActiveDate).toBe('2026-12-03');
  });

  it('offers the review-or-new choice when a due review plus next new unit exceeds 5 minutes', () => {
    const u1 = CKA_MODULE_5_1_UNITS[0].id;
    const base = createEmptyState();
    const afterDay1 = applyUnitSession(base, u1, 'correct', '2026-11-28', validUnitIds);
    if (!afterDay1.ok) throw new Error('expected ok');

    // Same day: no due review yet -> mode is 'new'
    const sameDay = getDailyRecommendation(CKA_MODULE_5_1_UNITS, afterDay1.state, '2026-11-28', SESSION_BUDGET_MINUTES);
    expect(sameDay.mode).toBe('new');
    expect(sameDay.dueUnits).toHaveLength(0);
    expect(sameDay.nextNewUnit?.id).toBe(CKA_MODULE_5_1_UNITS[1].id);

    // Next day: Unit 1 is due (2 min) + Unit 2 is new (4 min) = 6 min > 5 min -> mode is 'choice'
    const nextDay = getDailyRecommendation(CKA_MODULE_5_1_UNITS, afterDay1.state, '2026-11-29', SESSION_BUDGET_MINUTES);
    expect(nextDay.mode).toBe('choice');
    expect(nextDay.dueUnits.map((u) => u.id)).toEqual([u1]);
    expect(nextDay.nextNewUnit?.id).toBe(CKA_MODULE_5_1_UNITS[1].id);
    expect(nextDay.combinedMinutes).toBe(6);

    // With a higher budget (6 min), both fit -> mode is 'both'
    const wider = getDailyRecommendation(CKA_MODULE_5_1_UNITS, afterDay1.state, '2026-11-29', 6);
    expect(wider.mode).toBe('both');

    // All 10 completed on day 1 -> caught-up on day 1, review-only on day 2
    let allDone = createEmptyState();
    for (const unit of CKA_MODULE_5_1_UNITS) {
      const r = applyUnitSession(allDone, unit.id, 'correct', '2026-11-28', validUnitIds);
      if (!r.ok) throw new Error('expected ok');
      allDone = r.state;
    }
    const caughtUp = getDailyRecommendation(CKA_MODULE_5_1_UNITS, allDone, '2026-11-28');
    expect(caughtUp.mode).toBe('caught-up');
    expect(caughtUp.nextScheduledDate).toBe('2026-11-29');

    const reviewOnly = getDailyRecommendation(CKA_MODULE_5_1_UNITS, allDone, '2026-11-29');
    expect(reviewOnly.mode).toBe('review');
    expect(reviewOnly.dueUnits).toHaveLength(10);
    expect(reviewOnly.nextNewUnit).toBeNull();
  });

  it('fails closed on corrupt storage, unavailable storage, write failure, and unknown units without clobbering', () => {
    const corrupt = memoryStorage('{"version":99}');
    const readCorrupt = readDailyState(corrupt.storage);
    expect(readCorrupt.ok).toBe(false);
    if (readCorrupt.ok) throw new Error('expected failure');
    expect(readCorrupt.reason).toBe('invalid');
    expect(corrupt.writes).toHaveLength(0);

    const recordOnCorrupt = recordUnitSession(
      corrupt.storage,
      CKA_MODULE_5_1_UNITS[0].id,
      'correct',
      '2026-11-28',
      validUnitIds,
    );
    expect(recordOnCorrupt).toMatchObject({ ok: false, reason: 'invalid' });
    expect(corrupt.raw()).toBe('{"version":99}');

    expect(parseDailyState('not json')).toMatchObject({ ok: false, reason: 'invalid' });
    expect(
      parseDailyState(
        JSON.stringify({
          version: 1,
          streak: { current: 2, best: 1, lastActiveDate: '2026-11-28', resumedAfterGap: false },
          units: {},
        }),
      ),
    ).toMatchObject({ ok: false, reason: 'invalid' });

    const unavail = memoryStorage(null, { failRead: true });
    expect(readDailyState(unavail.storage)).toMatchObject({ ok: false, reason: 'unavailable' });

    const failWrite = memoryStorage(null, { failWrite: true });
    expect(
      recordUnitSession(failWrite.storage, CKA_MODULE_5_1_UNITS[0].id, 'correct', '2026-11-28', validUnitIds),
    ).toMatchObject({ ok: false, reason: 'write' });

    const clean = memoryStorage(null);
    expect(recordUnitSession(clean.storage, 'does-not-exist', 'correct', '2026-11-28', validUnitIds)).toMatchObject({
      ok: false,
      reason: 'unknown-unit',
    });
    expect(
      recordUnitSession(clean.storage, CKA_MODULE_5_1_UNITS[0].id, 'correct', '2026-02-30', validUnitIds),
    ).toMatchObject({ ok: false, reason: 'invalid-date' });
    expect(clean.writes).toHaveLength(0);

    // Explicit reset clears corrupted data cleanly
    const resetRes = resetDailyState(corrupt.storage);
    expect(resetRes.ok).toBe(true);
    expect(corrupt.raw()).toBeNull();
  });
});

// Starlight heading ids (github-slugger): lowercase, drop punctuation except - and _, spaces to -.
function headingSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/ /g, '-');
}

// One allowlist: each official host maps to its documentation path prefixes.
// Every other host or path (blogs, dated coredns.io/YYYY/... posts, community/contributing pages) fails closed.
const OFFICIAL_DAILY_DOC_PREFIXES: Readonly<Record<string, readonly string[]>> = {
  'kubernetes.io': ['/docs/'],
  'kubectl.docs.kubernetes.io': ['/references/', '/guides/', '/faq/', '/installation/'],
  'helm.sh': ['/docs/'],
  'etcd.io': ['/docs/'],
  'kind.sigs.k8s.io': ['/docs/'],
  'gateway-api.sigs.k8s.io': ['/docs/', '/guides/', '/reference/'],
  'coredns.io': ['/manual/', '/plugins/', '/explugins/'],
  'istio.io': ['/docs/', '/latest/docs/', '/v1.32/docs/'],
  'docs.cilium.io': ['/en/'],
  'git-scm.com': ['/docs/', '/book/'],
  'pubs.opengroup.org': ['/onlinepubs/'],
  'rfc-editor.org': ['/rfc/rfc1034.txt', '/rfc/rfc3986.txt', '/rfc/rfc9110.txt'],
  'curl.se': ['/docs/manpage.html', '/libcurl/c/libcurl-errors.html'],
  'nginx.org': ['/en/docs/beginners_guide.html'],
  'developer.mozilla.org': ['/en-US/docs/Web/WebDriver/Reference/Classic/Commands/NewSession'],
  'www.gnu.org': [
    '/software/bash/manual/',
    '/software/coreutils/manual/html_node/cat-invocation.html',
    '/software/coreutils/manual/html_node/pwd-invocation.html',
  ],
  'man7.org': ['/linux/man-pages/'],
  'manpages.debian.org': [
    '/bookworm/nano/nano.1.en.html',
    '/bookworm/nano/nanorc.5.en.html',
    '/bookworm/bind9-dnsutils/nslookup.1.en.html',
  ],
  'learn.microsoft.com': ['/en-us/powershell/'],
  'docs.aws.amazon.com': [
    '/AmazonS3/latest/userguide/Welcome.html',
    '/AWSEC2/latest/UserGuide/concepts.html',
    '/AWSEC2/latest/UserGuide/how-ec2-instance-stop-start-works.html',
    '/whitepapers/latest/aws-overview/six-advantages-of-cloud-computing.html',
    '/whitepapers/latest/aws-overview/types-of-cloud-computing.html',
  ],
};

function isOfficialDailyDocUrl(raw: string): boolean {
  const parsed = new URL(raw);
  if (parsed.protocol !== 'https:') return false;
  const prefixes = Object.hasOwn(OFFICIAL_DAILY_DOC_PREFIXES, parsed.hostname)
    ? OFFICIAL_DAILY_DOC_PREFIXES[parsed.hostname]
    : undefined;
  if (!prefixes) return false;
  return prefixes.some((prefix) => parsed.pathname.startsWith(prefix));
}

// Defect class: banner unit count drifts from the pack.
// The parent page names the count in "(N units" / "(N юніт…"; N must be the pack length.
const SHORT_ON_TIME_UNIT_COUNT =
  /\*\*Short on time\?\*\*[^\n]*\[Daily Dojo\]\([^)\n]*\)\s*\((\d+) units,/;
const UK_SHORT_ON_TIME_UNIT_COUNT =
  /\*\*Обмаль часу\?\*\*[^\n]*\[Daily Dojo\]\([^)\n]*\)\s*\((\d+) юніт/;

function bannerUnitCounts(markdown: string, pattern: RegExp): number[] {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  return [...markdown.matchAll(new RegExp(pattern.source, flags))].map((match) => Number(match[1]));
}

function bannerCountDrift(counts: readonly number[], packUnits: number): string | null {
  if (counts.length !== 1) return `expected one banner unit count, found ${counts.length}`;
  if (counts[0] !== packUnits) return `banner says ${counts[0]}, pack has ${packUnits}`;
  return null;
}

describe('Daily Dojo pack content and zero-analytics invariants (AC-01, AC-03, AC-04)', () => {
  it('every registered pack defines valid units within 450 words each with official docs and real parent anchors', () => {
    expect(DAILY_PACKS.length).toBeGreaterThanOrEqual(1);
    expect(DAILY_PACKS.map((p) => p.id)).toContain(CKA_MODULE_5_1_PACK.id);
    expect(CKA_MODULE_5_1_UNITS).toHaveLength(10);
    const seenPackIds = new Set<string>();
    // Unit ids key saved progress, so they must be unique across all packs, not just within one.
    const seenIds = new Set<string>();

    for (const pack of DAILY_PACKS) {
      expect(seenPackIds.has(pack.id)).toBe(false);
      seenPackIds.add(pack.id);
      expect(pack.parentModulePath).toMatch(/^\/[a-z0-9./-]+\/$/);
      const parentMd = readFileSync(
        resolve(repoRoot, `src/content/docs${pack.parentModulePath.replace(/\/$/, '')}.md`),
        'utf8',
      );
      const headings = parentMd
        .split('\n')
        .filter((line) => /^#{2,4} /.test(line))
        .map((line) => line.replace(/^#{2,4} /, ''));
      // Registry lookup must resolve the parent route to this pack; if a legacy inline banner is
      // still present during migration, its href must point to this pack.
      expect(findDailyPackByModulePath(pack.parentModulePath)?.id).toBe(pack.id);
      if (hasLegacyInlineDailyBanner(parentMd)) {
        const escapedId = pack.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        expect(parentMd).toMatch(new RegExp(`\\[Daily Dojo\\]\\(/daily/(?:#${escapedId}|${escapedId}/?)\\)`));
      }

      for (const [index, unit] of pack.units.entries()) {
        expect(unit.number).toBe(index + 1);
        expect(seenIds.has(unit.id), `unit id ${unit.id} is not unique across packs`).toBe(false);
        seenIds.add(unit.id);

        const words = countUnitWords(unit);
        expect(words, `unit ${unit.id} exceeds ${DAILY_MAX_UNIT_WORDS} words (${words})`).toBeLessThanOrEqual(
          DAILY_MAX_UNIT_WORDS,
        );
        expect(words, `unit ${unit.id} is unexpectedly short (${words})`).toBeGreaterThanOrEqual(120);

        expect(unit.checks.length).toBeGreaterThanOrEqual(1);
        expect(unit.checks.length).toBeLessThanOrEqual(2);
        for (const check of unit.checks) {
          expect(check.options.some((o) => o.correct)).toBe(true);
          expect(check.options.some((o) => !o.correct)).toBe(true);
          for (const opt of check.options) {
            expect(opt.explanation.trim().length).toBeGreaterThan(15);
          }
        }

        expect(unit.labId).toBe(pack.labId);
        expect(unit.labUrl).toBe(pack.labUrl);
        expect(unit.sources.length).toBeGreaterThanOrEqual(1);
        for (const src of unit.sources) {
          expect(isOfficialDailyDocUrl(src.url), `${unit.id} ${src.url}`).toBe(true);
        }

        // The parent section title must be a heading in the parent module, and the anchor must be its id.
        expect(headings, `unit ${unit.id} parent heading`).toContain(unit.parentSectionTitle);
        expect(unit.parentAnchor).toBe(headingSlug(unit.parentSectionTitle));
      }
    }

    // A planted non-official host fails. Blogs, dated posts, and non-doc paths on allowed hosts fail.
    expect(isOfficialDailyDocUrl('https://example.com/docs/not-official/')).toBe(false);
    expect(isOfficialDailyDocUrl('https://helm.sh/blog/helm-4-released/')).toBe(false);
    expect(isOfficialDailyDocUrl('https://kubernetes.io/blog/')).toBe(false);
    expect(isOfficialDailyDocUrl('https://coredns.io/2026/07/10/coredns-1.14.6-release/')).toBe(false);
    expect(isOfficialDailyDocUrl('https://coredns.io/community/')).toBe(false);
    expect(isOfficialDailyDocUrl('https://kubectl.docs.kubernetes.io/contributing/')).toBe(false);
    expect(isOfficialDailyDocUrl('https://gateway-api.sigs.k8s.io/contributing/')).toBe(false);
    expect(isOfficialDailyDocUrl('http://helm.sh/docs/topics/charts/')).toBe(false);
    expect(isOfficialDailyDocUrl('https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/labels/')).toBe(
      true,
    );
    expect(isOfficialDailyDocUrl('https://coredns.io/plugins/errors/')).toBe(true);
    expect(isOfficialDailyDocUrl('https://coredns.io/manual/toc/')).toBe(true);
    expect(isOfficialDailyDocUrl('https://coredns.io/explugins/')).toBe(true);
    expect(isOfficialDailyDocUrl('https://gateway-api.sigs.k8s.io/guides/')).toBe(true);
    expect(isOfficialDailyDocUrl('https://gateway-api.sigs.k8s.io/reference/')).toBe(true);
    expect(isOfficialDailyDocUrl('https://etcd.io/docs/')).toBe(true);
    expect(isOfficialDailyDocUrl('https://kind.sigs.k8s.io/docs/user/quick-start/')).toBe(true);
  });

  it('keeps the feature name in one constant and omits all analytics from the standalone layout/route', () => {
    expect(DAILY_FEATURE_NAME).toBe('Daily Dojo');

    const layoutSrc = readFileSync(resolve(repoRoot, 'src/layouts/DailyDojo.astro'), 'utf8');
    const pageSrc = readFileSync(resolve(repoRoot, 'src/pages/daily/index.astro'), 'utf8');
    const stateSrc = readFileSync(resolve(repoRoot, 'src/scripts/daily-state.ts'), 'utf8');
    const playerSrc = readFileSync(resolve(repoRoot, 'src/scripts/daily-player.ts'), 'utf8');

    // No hardcoded duplicate feature-name string literal in layout, route, state, or player
    expect(layoutSrc).toContain('DAILY_FEATURE_NAME');
    expect(layoutSrc).not.toMatch(/['"`]Daily Dojo['"`]/);
    expect(pageSrc).toContain('DAILY_FEATURE_NAME');
    expect(pageSrc).not.toMatch(/['"`]Daily Dojo['"`]/);
    expect(stateSrc).not.toMatch(/['"`]Daily Dojo['"`]/);
    expect(playerSrc).toContain('DAILY_FEATURE_NAME');
    expect(playerSrc).not.toMatch(/['"`]Daily Dojo['"`]/);

    // Zero analytics script tags in standalone layout and route
    expect(layoutSrc).not.toMatch(/<script[^>]*count\.js/i);
    expect(layoutSrc).not.toMatch(/data-goatcounter/i);
    expect(pageSrc).not.toMatch(/count\.js|goatcounter/i);
    expect(pageSrc).not.toMatch(/<script\b|DailyHub|daily-hub/);
  });

  it('fails when a Short on time banner unit count drifts from the pack', () => {
    const seeded =
      '**Short on time?** Practice this module in 3–5 minute bite-size lessons with [Daily Dojo](/daily/#seed) (4 units, browser-only progress, no analytics).';
    const seededUk =
      '**Обмаль часу?** Відпрацюйте цей модуль у [Daily Dojo](/daily/#seed) (4 юнітів, прогрес зберігається лише в браузері, без аналітики).';
    // The same comparison the pages use. A wrong count, a missing count, or two counts is a drift.
    expect(bannerCountDrift(bannerUnitCounts(seeded, SHORT_ON_TIME_UNIT_COUNT), 9)).toBe(
      'banner says 4, pack has 9',
    );
    expect(bannerCountDrift(bannerUnitCounts(seededUk, UK_SHORT_ON_TIME_UNIT_COUNT), 9)).toBe(
      'banner says 4, pack has 9',
    );
    expect(bannerCountDrift(bannerUnitCounts('no banner here', SHORT_ON_TIME_UNIT_COUNT), 8)).toBe(
      'expected one banner unit count, found 0',
    );
    expect(bannerCountDrift([8, 8], 8)).toBe('expected one banner unit count, found 2');

    for (const pack of DAILY_PACKS) {
      const parentMd = readFileSync(
        resolve(repoRoot, `src/content/docs${pack.parentModulePath.replace(/\/$/, '')}.md`),
        'utf8',
      );
      // Pages without a legacy inline line render their live unit count from DAILY_PACKS via
      // PageTitle.astro; pages that still carry a legacy inline line must keep exact unit-count parity.
      if (hasLegacyInlineDailyBanner(parentMd) || parentMd.includes('**Short on time?**')) {
        expect(
          bannerCountDrift(bannerUnitCounts(parentMd, SHORT_ON_TIME_UNIT_COUNT), pack.units.length),
          `${pack.id} Short on time banner`,
        ).toBeNull();
      }

      const ukPath = resolve(repoRoot, `src/content/docs/uk${pack.parentModulePath.replace(/\/$/, '')}.md`);
      if (!existsSync(ukPath)) continue;
      const ukMd = readFileSync(ukPath, 'utf8');
      if (!ukMd.includes('**Обмаль часу?**')) continue;
      expect(
        bannerCountDrift(bannerUnitCounts(ukMd, UK_SHORT_ON_TIME_UNIT_COUNT), pack.units.length),
        `${pack.id} Ukrainian banner`,
      ).toBeNull();
    }
  });
});

// Choose an answer (radio) in one check, then press that check's "Check answer" button.
function answer(root: HTMLElement, correct: boolean, checkIndex = 0): void {
  const fieldset = root.querySelectorAll<HTMLFieldSetElement>('.dd-check')[checkIndex];
  fieldset.querySelector<HTMLInputElement>(`input[type="radio"][data-correct="${correct}"]`)!.click();
  fieldset.querySelector<HTMLButtonElement>('[data-check-submit]')!.click();
}

describe('Daily Dojo player DOM workflow', () => {
  it('completes a unit, persists across remount, and shows the 5-minute choice UI on the due date', () => {
    const store = memoryStorage(null);
    let currentDay = new Date(2026, 10, 28, 10, 0, 0);

    function createShell(): HTMLElement {
      const root = document.createElement('main');
      root.dataset.dailyRoot = '';
      root.innerHTML =
        '<div data-daily-stats></div><div data-daily-notice hidden></div><section data-daily-plan></section><nav data-daily-nav></nav><section data-daily-unit></section>';
      return root;
    }

    const root1 = createShell();
    mountDailyPlayer(root1, { pack: CKA_MODULE_5_1_PACK, storage: store.storage, now: () => currentDay });

    // Unit 1 is active and exposes parent anchor and lab links
    expect(root1.querySelector('[data-unit-id]')?.getAttribute('data-unit-id')).toBe(CKA_MODULE_5_1_UNITS[0].id);
    expect(root1.querySelector('[data-parent-link]')?.getAttribute('href')).toBe(
      `${CKA_MODULE_5_1_PACK.parentModulePath}#${CKA_MODULE_5_1_UNITS[0].parentAnchor}`,
    );
    expect(root1.querySelector('[data-lab-link]')?.getAttribute('href')).toBe(PARENT_LAB_URL);

    // Choosing an answer records nothing; "Check answer" with nothing chosen asks for a choice.
    root1.querySelector<HTMLButtonElement>('[data-check-submit]')!.click();
    expect(root1.querySelector('.dd-check-empty')?.textContent).toBe('Choose an answer first.');
    root1.querySelector<HTMLInputElement>('input[data-correct="true"]')!.click();
    expect(root1.querySelector('[data-feedback-status]')).toBeNull();
    expect(store.writes.length).toBe(0);
    // Opening the already-active unit keeps the chosen answer.
    root1.querySelector<HTMLButtonElement>('[data-plan-action="new"]')!.click();
    expect(root1.querySelector<HTMLInputElement>('input[data-correct="true"]')?.checked).toBe(true);

    // Check the correct answer on Unit 1
    root1.querySelector<HTMLButtonElement>('[data-check-submit]')!.click();

    expect(root1.querySelector('[data-feedback-status]')?.getAttribute('data-feedback-status')).toBe('correct');
    expect(root1.querySelector('[data-unit-result]')?.getAttribute('data-unit-result')).toBe('correct');
    expect(root1.querySelector('[data-stat="completed"] .dd-stat-value')?.textContent).toBe('1 / 10');
    expect(store.writes.length).toBe(1);
    // Stopping point: unit 2 (4 min) after unit 1 (4 min) exceeds the 5-minute session, so the
    // neutral "Done for today" leads and the next unit is an optional, secondary action.
    const firstAction = root1.querySelector('.dd-result-actions > :first-child');
    expect(firstAction?.textContent).toBe('Done for today');
    expect(firstAction?.getAttribute('href')).toBe('/daily/?today=done');
    expect(root1.querySelector('.dd-result-stop')?.textContent).toContain('You can stop here.');
    expect(root1.querySelector('[data-next-unit]')?.textContent).toMatch(/^Optional: Next: Unit 2/);
    // The plan card above follows the same rule: no primary Start once the budget is used.
    expect(root1.querySelector('[data-plan-mode]')?.getAttribute('data-plan-mode')).toBe('done-for-today');
    expect(root1.querySelector('.dd-plan-card .dd-btn-primary')?.textContent).toBe('Done for today');
    expect(root1.querySelector('[data-plan-action]')?.textContent).toMatch(/^Optional: start Unit 2/);

    // Advance clock to tomorrow and remount (simulating reload the next day)
    currentDay = new Date(2026, 10, 29, 10, 0, 0);
    const root2 = createShell();
    mountDailyPlayer(root2, { pack: CKA_MODULE_5_1_PACK, storage: store.storage, now: () => currentDay });

    expect(root2.querySelector('[data-stat="completed"] .dd-stat-value')?.textContent).toBe('1 / 10');
    expect(root2.querySelector('[data-stat="due"] .dd-stat-value')?.textContent).toBe('1');
    expect(root2.querySelector('[data-plan-mode]')?.getAttribute('data-plan-mode')).toBe('choice');

    // Choice UI lets learner switch between new unit and due review
    const learnNewBtn = root2.querySelector<HTMLButtonElement>('[data-plan-action="new"]');
    const reviewDueBtn = root2.querySelector<HTMLButtonElement>('[data-plan-action="review"]');
    expect(learnNewBtn).not.toBeNull();
    expect(reviewDueBtn).not.toBeNull();

    learnNewBtn!.click();
    expect(root2.querySelector('[data-unit-id]')?.getAttribute('data-unit-id')).toBe(CKA_MODULE_5_1_UNITS[1].id);

    reviewDueBtn!.click();
    expect(root2.querySelector('[data-unit-id]')?.getAttribute('data-unit-id')).toBe(CKA_MODULE_5_1_UNITS[0].id);

    // Complete due review of Unit 1 correctly (+3 days -> 2026-12-02), then check a distractor to compare explanations:
    // hint must reflect the saved 2026-12-02 date rather than falsely claiming tomorrow (F2).
    answer(root2, true);
    expect(root2.querySelector('[data-unit-result]')?.getAttribute('data-unit-result')).toBe('correct');
    const writesAfterReview = store.writes.length;
    answer(root2, false);
    expect(store.writes.length).toBe(writesAfterReview);
    expect(root2.querySelector('[data-unit-result]')?.getAttribute('data-unit-result')).toBe('correct');
    const postReviewHint = root2.querySelector('.dd-feedback-hint')?.textContent ?? '';
    expect(postReviewHint).toContain('2026-12-02');
    expect(postReviewHint).not.toContain('tomorrow');

    // On a two-check unit (Unit 8), answering only check 1 wrong must not claim the unit is already scheduled for tomorrow (F2).
    const beforeAbandon = store.raw();
    root2.querySelector<HTMLButtonElement>('[data-unit-select="service-endpoints-before-dns"]')!.click();
    root2.querySelector<HTMLInputElement>('[data-check-option="svc-q1:a"]')!.click();
    root2.querySelector<HTMLButtonElement>('[data-check-submit="svc-q1"]')!.click();
    const partialHint = root2.querySelector('.dd-feedback-hint')?.textContent ?? '';
    expect(partialHint).not.toContain('tomorrow');
    expect(root2.querySelector('[data-unit-result]')).toBeNull();
    root2.querySelector<HTMLButtonElement>('[data-unit-select="observe-before-mutating"]')!.click();
    expect(store.raw()).toBe(beforeAbandon);

    // When storage write fails, neither the result box, wrong-option hint, nor multi-day streak banner claims persistence (F5).
    const readOnlyStore = memoryStorage(null, { failWrite: true });
    let roDay = new Date(2026, 10, 29, 10, 0, 0);
    const root3 = createShell();
    mountDailyPlayer(root3, { pack: CKA_MODULE_5_1_PACK, storage: readOnlyStore.storage, now: () => roDay });
    answer(root3, true);
    expect(root3.querySelector('.dd-result-text')?.textContent).toContain('this visit only');
    expect(root3.querySelector('.dd-result-text')?.textContent).not.toContain('Saved locally');
    answer(root3, false);
    expect(root3.querySelector('.dd-feedback-hint')?.textContent).toContain('this visit only');
    expect(root3.querySelector('.dd-feedback-hint')?.textContent).not.toContain('stays saved');

    // Keep the page open across a 3-day gap with writes blocked: streak banner must not claim prior completions remain saved.
    roDay = new Date(2026, 11, 2, 10, 0, 0);
    root3.querySelector<HTMLButtonElement>('[data-unit-select="isolate-by-layer"]')!.click();
    answer(root3, true);
    const gentleBanner = root3.querySelector('[data-gentle-resume]')?.textContent ?? '';
    expect(gentleBanner).toContain('fresh streak started');
    expect(gentleBanner).not.toContain('remain saved');
  });

  it("Daily Dojo pack pages share one saved store and keep each pack's progress separate (defect class: cross-pack progress bleed)", () => {
    const template = CKA_MODULE_5_1_UNITS[0];
    const secondPack: DailyPack = {
      id: 'second-pack',
      title: 'Second Pack',
      subtitle: 'Two in-test units',
      parentModulePath: '/k8s/second/',
      parentModuleTitle: 'Second Module',
      labId: 'second-lab',
      labUrl: 'https://killercoda.com/kubedojo/scenario/second-lab',
      units: [
        { ...template, id: 'second-a', number: 1, title: 'Second A' },
        { ...template, id: 'second-b', number: 2, title: 'Second B' },
      ],
    };
    const store = memoryStorage(null);
    let day = new Date(2026, 10, 28, 10, 0, 0);
    function shell(): HTMLElement {
      const root = document.createElement('main');
      root.innerHTML =
        '<div data-daily-stats></div><div data-daily-notice hidden></div><section data-daily-plan></section><nav data-daily-nav></nav><section data-daily-unit></section>';
      return root;
    }
    const completed = (root: HTMLElement) => root.querySelector('[data-stat="completed"] .dd-stat-value')?.textContent;

    // Completing a unit on pack B's page leaves pack A's count unchanged while the shared streak advances.
    const rootB = shell();
    mountDailyPlayer(rootB, { pack: secondPack, storage: store.storage, now: () => day });
    expect(rootB.querySelector('[data-unit-id]')?.getAttribute('data-unit-id')).toBe('second-a');
    answer(rootB, true);
    expect(completed(rootB)).toBe('1 / 2');
    expect(Object.keys(JSON.parse(store.raw()!).units)).toEqual(['second-a']);
    const rootA = shell();
    mountDailyPlayer(rootA, { pack: CKA_MODULE_5_1_PACK, storage: store.storage, now: () => day });
    expect(completed(rootA)).toBe('0 / 10');
    expect(rootA.querySelector('[data-stat="streak"] .dd-stat-value')?.textContent).toBe('1 day');

    // Next day each page counts only its own pack's due units; opening a page writes nothing.
    day = new Date(2026, 10, 29, 10, 0, 0);
    const writesBefore = store.writes.length;
    const nextB = shell();
    mountDailyPlayer(nextB, { pack: secondPack, storage: store.storage, now: () => day });
    const nextA = shell();
    mountDailyPlayer(nextA, { pack: CKA_MODULE_5_1_PACK, storage: store.storage, now: () => day });
    expect(nextB.querySelector('[data-stat="due"] .dd-stat-value')?.textContent).toBe('1');
    expect(nextA.querySelector('[data-stat="due"] .dd-stat-value')?.textContent).toBe('0');
    expect(store.writes.length).toBe(writesBefore);
  });

});

// A real record written by the base /daily/ player before the hub and per-pack pages (captured from
// the base build on 2026-12-03: CKA 1.1 units 1 and 3 right, unit 2 missed first, CKAD 4.1 unit 1
// right), plus one entry whose unit is no longer registered.
const PRE_REDESIGN_RECORD = {
  version: 1,
  streak: { current: 1, best: 1, lastActiveDate: '2026-12-03', resumedAfterGap: false },
  units: {
    'cka-1-1-component-map': { completedAt: '2026-12-03', lastReviewedAt: '2026-12-03', nextReviewAt: '2026-12-04', intervalIndex: 0, reviewCount: 1, lastOutcome: 'correct' },
    'cka-1-1-health-endpoints': { completedAt: '2026-12-03', lastReviewedAt: '2026-12-03', nextReviewAt: '2026-12-04', intervalIndex: 0, reviewCount: 1, lastOutcome: 'correct' },
    'ckad-4-1-create-sources': { completedAt: '2026-12-03', lastReviewedAt: '2026-12-03', nextReviewAt: '2026-12-04', intervalIndex: 0, reviewCount: 1, lastOutcome: 'correct' },
    'retired-unit': { completedAt: '2026-11-20', lastReviewedAt: '2026-11-27', nextReviewAt: '2026-12-04', intervalIndex: 1, reviewCount: 2, lastOutcome: 'missed' },
  },
};

describe('Daily Dojo hub (/daily/)', () => {
  const index: HubIndexEntry[] = JSON.parse(serializeForScript(DAILY_INDEX));

  it('sends an old /daily/#<pack-id> link to that pack page and reports unknown or malformed ids (defect class: an old /daily/#<pack> link not reaching its pack)', () => {
    const anchors = new Set(['browse', 'today', 'section-k8s-cka-part1-cluster-architecture']);
    expect(resolveLegacyHash('#cka-module-5.1', index, anchors)).toEqual({ kind: 'pack', id: 'cka-module-5.1', route: '/daily/cka-module-5.1/' });
    expect(resolveLegacyHash('#%63kad-module-4.1', index, anchors)).toEqual({ kind: 'pack', id: 'ckad-module-4.1', route: '/daily/ckad-module-4.1/' });
    expect(resolveLegacyHash('', index, anchors)).toEqual({ kind: 'none' });
    expect(resolveLegacyHash('#browse', index, anchors)).toEqual({ kind: 'anchor' });
    expect(resolveLegacyHash('#section-k8s-cka-part1-cluster-architecture', index, anchors)).toEqual({ kind: 'anchor' });
    expect(resolveLegacyHash('#no-such-pack', index, anchors)).toEqual({ kind: 'unknown', text: 'no-such-pack' });
    expect(resolveLegacyHash('#%E0%A4%A', index, anchors)).toEqual({ kind: 'unknown', text: '%E0%A4%A' });

    // Every registered pack id resolves to its own page, and the hub navigates there with a replace.
    for (const entry of index) {
      expect(resolveLegacyHash(`#${encodeURIComponent(entry.id)}`, index, anchors)).toMatchObject({ route: `/daily/${entry.id}/` });
    }
    const root = document.createElement('main');
    root.innerHTML = `<script type="application/json" data-daily-index>${serializeForScript(DAILY_INDEX)}</script>`;
    const visited: string[] = [];
    mountDailyHub(root, { hash: '#cka-module-5.1', navigate: (route) => visited.push(route), storage: memoryStorage(null).storage });
    expect(visited).toEqual(['/daily/cka-module-5.1/']);
  });

  it('loads saved progress written before the hub and per-pack pages, without changing it (defect class: saved progress from before the change not loading)', () => {
    const raw = JSON.stringify(PRE_REDESIGN_RECORD);
    const store = memoryStorage(raw);
    const read = readDailyState(store.storage);
    expect(read.ok).toBe(true);
    if (!read.ok) throw new Error('expected ok');

    const progress = computeHubProgress(index, read.state, '2026-12-04');
    const byId = new Map(progress.packs.map((p) => [p.entry.id, p]));
    expect(byId.get('cka-module-1.1')).toMatchObject({ done: 2, hasNew: true, lastReviewedAt: '2026-12-03' });
    expect(byId.get('cka-module-1.1')!.due.map((d) => d[0])).toEqual(['cka-1-1-component-map', 'cka-1-1-health-endpoints']);
    expect(byId.get('ckad-module-4.1')).toMatchObject({ done: 1 });
    expect(byId.get('ckad-module-4.1')!.due).toHaveLength(1);
    expect(progress.orphanUnitIds).toEqual(['retired-unit']);
    expect(startedPacks(progress).map((p) => p.entry.id).sort()).toEqual(['cka-module-1.1', 'ckad-module-4.1']);
    expect(displayStreak(read.state, '2026-12-04').current).toBe(1);
    expect(displayStreak(read.state, '2026-12-06')).toEqual({ current: 0, best: 1, daysSince: 3 });

    // The hub and the pack page both show it, and opening either writes nothing.
    const hub = document.createElement('main');
    hub.innerHTML = `<script type="application/json" data-daily-index>${serializeForScript(DAILY_INDEX)}</script><section data-hub-today hidden><h2>Today</h2></section><section data-hub-yours hidden><h2>Your packs</h2></section><p data-hub-orphans hidden></p><span data-pack-status="cka-module-1.1"></span>`;
    mountDailyHub(hub, { hash: '', storage: store.storage, now: () => new Date(2026, 11, 4, 9, 0, 0) });
    expect(hub.querySelector('[data-hub-continue]')?.getAttribute('href')).toBe('/daily/cka-module-1.1/');
    expect(hub.querySelector('[data-pack-status="cka-module-1.1"]')?.textContent).toBe('2 of 8 done · 2 due');
    expect(hub.querySelector('[data-your-pack="ckad-module-4.1"]')).not.toBeNull();
    expect(hub.querySelector('[data-hub-orphans]')?.textContent).toBe('1 saved entry is not in the current catalogue; it is kept.');

    const pack = DAILY_PACKS.find((p) => p.id === 'cka-module-1.1')!;
    const page = document.createElement('main');
    page.innerHTML =
      '<div data-daily-stats></div><div data-daily-notice hidden></div><section data-daily-plan></section><nav data-daily-nav></nav><section data-daily-unit></section>';
    mountDailyPlayer(page, { pack, storage: store.storage, now: () => new Date(2026, 11, 4, 9, 0, 0) });
    expect(page.querySelector('[data-stat="completed"] .dd-stat-value')?.textContent).toBe('2 / 8');
    expect(page.querySelector('[data-stat="due"] .dd-stat-value')?.textContent).toBe('2');
    expect(store.writes).toHaveLength(0);
    expect(store.raw()).toBe(raw);
  });
});
