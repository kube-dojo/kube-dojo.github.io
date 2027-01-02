import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  DAILY_PACKS,
  DAILY_WITHDRAWN,
  dailyIndexEntry,
  findDailyPackByModulePath,
  serializeForScript,
  validatePacks,
} from '../src/data/daily/packs';
import { DAILY_WITHDRAWN_PACKS } from '../src/data/daily/withdrawn';
import { hasLegacyInlineDailyBanner } from '../src/components/daily-banner';
import {
  DAILY_FEATURE_NAME,
  DAILY_MAX_UNIT_WORDS,
  countUnitWords,
  dailyItemKindError,
  type DailyPack,
  type DailyUnit,
  type DailyWithdrawnPack,
} from '../src/data/daily/types';
import {
  DAILY_SETTINGS,
  DAILY_STATS_KEY,
  DAILY_STORAGE_KEY,
  REVIEW_INTERVALS_DAYS,
  SESSION_BUDGET_MINUTES,
  addDays,
  applyScoredSession,
  applyUnitSession,
  createEmptyState,
  daysBetween,
  formatLocalDate,
  isValidCalendarDate,
  parseDailyState,
  readDailyState,
  recordUnitSession,
  resetDailyState,
  rungOf,
  type DailyStorage,
  type SessionOutcome,
} from '../src/scripts/daily-state';
// The state engine as shipped before #4417 (a7ef14adb), frozen: the "old tab" of the shared-record test.
import * as shipped from './fixtures/daily-state-a7ef14adb/daily-state';
import { mountDailyPlayer } from '../src/scripts/daily-player';
import { getDailyRecommendation, optionOrder } from '../src/scripts/daily-session';
import {
  computeHubProgress,
  displayStreak,
  mountDailyHub,
  resolveLegacyHash,
  startedPacks,
  type HubIndexEntry,
} from '../src/scripts/daily-hub';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// The state, player and hub tests own their data: in-test packs shaped like real ones, so they keep
// testing the player and the hub whichever packs are registered. The player pack keeps the ten unit
// ids, the two-check unit and the 4-minute/2-minute timings the assertions below rely on.
const FIXTURE_LAB_URL = 'https://killercoda.com/kubedojo/scenario/fixture-lab';

function fixtureUnit(id: string, number: number, checkIds: readonly string[] = [`${id}-q1`]): DailyUnit {
  return {
    id,
    number,
    title: `Fixture unit ${number}`,
    estimatedMinutes: 4,
    reviewMinutes: 2,
    idea: `Fixture idea for unit ${number}.`,
    workedExample: { title: 'Fixture example', language: 'text', code: 'fixture', takeaway: 'Fixture takeaway.' },
    checks: checkIds.map((checkId) => ({
      id: checkId,
      prompt: `Fixture question ${checkId}?`,
      options: [
        { id: 'a', label: 'Wrong answer A', correct: false, explanation: 'Fixture explanation of a wrong answer.' },
        { id: 'b', label: 'Right answer B', correct: true, explanation: 'Fixture explanation of the right answer.' },
        { id: 'c', label: 'Wrong answer C', correct: false, explanation: 'Fixture explanation of another wrong answer.' },
      ],
    })),
    parentAnchor: `fixture-section-${number}`,
    parentSectionTitle: `Fixture section ${number}`,
    labId: 'fixture-lab',
    labUrl: FIXTURE_LAB_URL,
    sources: [{ title: 'Fixture source', url: 'https://kubernetes.io/docs/' }],
  };
}

function fixturePack(id: string, parentModulePath: string, unitIds: readonly string[], twoChecks: Record<string, readonly string[]> = {}): DailyPack {
  return {
    id,
    title: `Fixture pack ${id}`,
    subtitle: 'In-test pack',
    parentModulePath,
    parentModuleTitle: `Fixture module ${id}`,
    labId: 'fixture-lab',
    labUrl: FIXTURE_LAB_URL,
    units: unitIds.map((unitId, index) => fixtureUnit(unitId, index + 1, twoChecks[unitId])),
  };
}

const FIXTURE_PACK = fixturePack(
  'fixture-player-pack',
  '/k8s/fixture/module-9.1-fixture/',
  [
    'observe-before-mutating',
    'isolate-by-layer',
    'follow-pod-lifecycle',
    'describe-before-logs',
    'previous-and-multicontainer-logs',
    'exit-codes-and-oom',
    'running-is-not-ready',
    'service-endpoints-before-dns',
    'storage-bind-vs-mount',
    'repair-small-validate-path',
  ],
  { 'service-endpoints-before-dns': ['svc-q1', 'svc-q2'] },
);
const FIXTURE_UNITS = FIXTURE_PACK.units;
const validUnitIds = new Set(FIXTURE_UNITS.map((u) => u.id));

// Browser storage holding the progress record and the display-only statistics; `writes` lists the
// progress writes only. Any other key fails the test.
function memoryStorage(initial: string | null = null, opts: { failRead?: boolean; failWrite?: boolean } = {}) {
  const values = new Map<string, string>();
  if (initial !== null) values.set(DAILY_STORAGE_KEY, initial);
  const writes: string[] = [];
  const known = (key: string) => {
    if (key !== DAILY_STORAGE_KEY && key !== DAILY_STATS_KEY) throw new Error(`unexpected storage key ${key}`);
  };
  const storage: DailyStorage = () => ({
    getItem(key: string) {
      known(key);
      if (opts.failRead) throw new Error('SecurityError');
      return values.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      known(key);
      if (opts.failWrite) throw new Error('QuotaExceededError');
      if (key === DAILY_STORAGE_KEY) writes.push(value);
      values.set(key, value);
    },
    removeItem(key: string) {
      known(key);
      if (opts.failWrite) throw new Error('QuotaExceededError');
      values.delete(key);
    },
  });
  return { storage, writes, raw: () => values.get(DAILY_STORAGE_KEY) ?? null, stats: () => values.get(DAILY_STATS_KEY) ?? null };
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
    const unitId = FIXTURE_UNITS[0].id;
    expect(applyUnitSession(state, unitId, 'missed', '2026-12-03', validUnitIds)).toEqual({
      ok: true,
      state,
    });
  });

  it('schedules tomorrow on first completion, advances on correct reviews, and resets to tomorrow on miss', () => {
    const unitId = FIXTURE_UNITS[0].id;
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
    const u1 = FIXTURE_UNITS[0].id;
    const u2 = FIXTURE_UNITS[1].id;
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
    const u1 = FIXTURE_UNITS[0].id;
    const base = createEmptyState();
    const afterDay1 = applyUnitSession(base, u1, 'correct', '2026-11-28', validUnitIds);
    if (!afterDay1.ok) throw new Error('expected ok');

    // Same day: no due review yet -> mode is 'new'
    const sameDay = getDailyRecommendation(FIXTURE_UNITS, afterDay1.state, '2026-11-28', SESSION_BUDGET_MINUTES);
    expect(sameDay.mode).toBe('new');
    expect(sameDay.dueUnits).toHaveLength(0);
    expect(sameDay.nextNewUnit?.id).toBe(FIXTURE_UNITS[1].id);

    // Next day: Unit 1 is due (2 min) + Unit 2 is new (4 min) = 6 min > 5 min -> mode is 'choice'
    const nextDay = getDailyRecommendation(FIXTURE_UNITS, afterDay1.state, '2026-11-29', SESSION_BUDGET_MINUTES);
    expect(nextDay.mode).toBe('choice');
    expect(nextDay.dueUnits.map((u) => u.id)).toEqual([u1]);
    expect(nextDay.nextNewUnit?.id).toBe(FIXTURE_UNITS[1].id);
    expect(nextDay.combinedMinutes).toBe(6);

    // With a higher budget (6 min), both fit -> mode is 'both'
    const wider = getDailyRecommendation(FIXTURE_UNITS, afterDay1.state, '2026-11-29', 6);
    expect(wider.mode).toBe('both');

    // All 10 completed on day 1 -> caught-up on day 1, review-only on day 2
    let allDone = createEmptyState();
    for (const unit of FIXTURE_UNITS) {
      const r = applyUnitSession(allDone, unit.id, 'correct', '2026-11-28', validUnitIds);
      if (!r.ok) throw new Error('expected ok');
      allDone = r.state;
    }
    const caughtUp = getDailyRecommendation(FIXTURE_UNITS, allDone, '2026-11-28');
    expect(caughtUp.mode).toBe('caught-up');
    expect(caughtUp.nextScheduledDate).toBe('2026-11-29');

    const reviewOnly = getDailyRecommendation(FIXTURE_UNITS, allDone, '2026-11-29');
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
      FIXTURE_UNITS[0].id,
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
      recordUnitSession(failWrite.storage, FIXTURE_UNITS[0].id, 'correct', '2026-11-28', validUnitIds),
    ).toMatchObject({ ok: false, reason: 'write' });

    const clean = memoryStorage(null);
    expect(recordUnitSession(clean.storage, 'does-not-exist', 'correct', '2026-11-28', validUnitIds)).toMatchObject({
      ok: false,
      reason: 'unknown-unit',
    });
    expect(
      recordUnitSession(clean.storage, FIXTURE_UNITS[0].id, 'correct', '2026-02-30', validUnitIds),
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

// One allowlist: each official host maps to its documentation path prefixes. Rebuilt packs add the
// exact recorded source paths of their accepted claims (pack-spec S4), never a wider prefix.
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
  'glossary.cncf.io': ['/devops/index.md', '/site-reliability-engineering/index.md'],
  'www.conventionalcommits.org': ['/en/v1.0.0/'],
  'pubs.opengroup.org': ['/onlinepubs/'],
  'rfc-editor.org': ['/rfc/rfc1034.txt', '/rfc/rfc3986.txt', '/rfc/rfc9110.txt'],
  'curl.se': ['/docs/manpage.html', '/libcurl/c/libcurl-errors.html'],
  'nginx.org': ['/en/docs/beginners_guide.html'],
  'developer.mozilla.org': [
    '/en-US/docs/Web/WebDriver/Reference/Classic/Commands/NewSession',
    '/en-US/docs/Learn_web_development/Getting_started/Environment_setup/Command_line',
  ],
  'www.gnu.org': [
    '/software/bash/manual/',
    '/software/coreutils/manual/html_node/cat-invocation.html',
    '/software/coreutils/manual/html_node/pwd-invocation.html',
    '/software/coreutils/manual/html_node/Setting-Permissions.html',
    '/software/coreutils/manual/html_node/df-invocation.html',
    '/software/coreutils/manual/html_node/mv-invocation.html',
  ],
  'man7.org': ['/linux/man-pages/'],
  'manpages.debian.org': [
    '/bookworm/nano/nano.1.en.html',
    '/bookworm/nano/nanorc.5.en.html',
    '/bookworm/bind9-dnsutils/nslookup.1.en.html',
    '/stable/bash/bash.1.en.html',
    '/trixie/hostname/hostname.1.en.html',
    '/trixie/apt/apt-get.8.en.html',
    '/trixie/apt/apt.8.en.html',
    '/trixie/bash/bash.1.en.html',
    '/trixie/dpkg-dev/deb-control.5.en.html',
    '/trixie/dpkg/dpkg.1.en.html',
    '/trixie/htop/htop.1.en.html',
    '/trixie/sudo/sudo.8.en.html',
  ],
  'learn.microsoft.com': [
    '/en-us/powershell/',
    '/en-us/azure/virtual-machines/overview',
    '/en-us/windows/terminal/',
    '/en-us/windows/terminal/faq',
    '/en-us/windows/win32/memory/working-set',
    '/en-us/azure/architecture/best-practices/transient-faults',
    '/en-us/azure/architecture/guide/architecture-styles/microservices',
    '/en-us/azure/architecture/microservices/design/gateway',
    '/en-us/azure/architecture/microservices/design/interservice-communication',
    '/en-us/azure/architecture/patterns/asynchronous-request-reply',
    '/en-us/azure/architecture/patterns/queue-based-load-leveling',
    '/en-us/dotnet/architecture/cloud-native/leverage-containers-orchestrators',
    '/en-us/dotnet/architecture/microservices/architect-microservice-container-applications/maintain-microservice-apis',
    '/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures',
    '/azure/azure-monitor/fundamentals/service-level-indicators-create',
  ],
  'docs.aws.amazon.com': [
    '/AmazonS3/latest/userguide/Welcome.html',
    '/AWSEC2/latest/UserGuide/concepts.html',
    '/AWSEC2/latest/UserGuide/how-ec2-instance-stop-start-works.html',
    '/whitepapers/latest/aws-overview/six-advantages-of-cloud-computing.html',
    '/whitepapers/latest/aws-overview/types-of-cloud-computing.html',
    '/AWSEC2/latest/UserGuide/EC2_GetStarted.html',
    '/AWSEC2/latest/UserGuide/TroubleshootingInstancesConnecting.html',
    '/AmazonRDS/latest/UserGuide/Welcome.html',
    '/prescriptive-guidance/latest/cloud-design-patterns/strangler-fig.html',
  ],
  'argo-cd.readthedocs.io': [
    '/en/stable/user-guide/auto_sync/',
  ],
  'attic.apache.org': [
    '/projects/mesos.html',
  ],
  'aws.amazon.com': [
    '/builders-library/making-retries-safe-with-idempotent-APIs/',
    '/compliance/shared-responsibility-model/',
  ],
  'contribute.cncf.io': [
    '/projects/lifecycle/',
  ],
  'csrc.nist.gov': [
    '/glossary/term/volatile_memory',
    '/pubs/sp/800/145/final',
  ],
  'developer.hashicorp.com': [
    '/nomad/docs/drivers/java',
    '/terraform/cli/commands/plan',
    '/terraform/cli/workspaces',
    '/terraform/language/modules/develop',
    '/terraform/tutorials/aws-get-started/infrastructure-as-code',
    '/terraform/tutorials/state/resource-drift',
  ],
  'docs.ansible.com': [
    '/projects/ansible/latest/playbook_guide/playbooks_intro.html',
  ],
  'docs.docker.com': [
    '/build/building/multi-platform/',
    '/build/cache/',
    '/build/cache/optimize/',
    '/compose/',
    '/compose/how-tos/production/',
    '/engine/containers/resource_constraints/',
    '/engine/containers/start-containers-automatically/',
    '/engine/manage-resources/contexts/',
    '/engine/network/port-publishing/',
    '/engine/storage/drivers/',
    '/engine/storage/volumes/',
    '/engine/swarm/',
    '/get-started/docker-concepts/the-basics/what-is-an-image/',
    '/learn/content/what-is-a-container/',
    '/reference/cli/docker/container/create/',
    '/reference/cli/docker/container/exec/',
    '/reference/cli/docker/container/inspect/',
    '/reference/cli/docker/container/logs/',
    '/reference/cli/docker/container/ls/',
    '/reference/cli/docker/container/port/',
    '/reference/cli/docker/container/run/',
    '/reference/cli/docker/container/stop/',
    '/reference/cli/docker/container/top/',
    '/reference/cli/docker/image/pull/',
    '/reference/cli/docker/inspect/',
    '/reference/cli/docker/version/',
    '/reference/compose-file/services/',
    '/reference/compose-file/volumes/',
    '/reference/dockerfile/',
  ],
  'docs.github.com': [
    '/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository',
    '/en/pull-requests/collaborating-with-pull-requests/working-with-forks/fork-a-repo',
    '/en/pull-requests/collaborating-with-pull-requests/working-with-forks/syncing-a-fork',
    '/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/about-merge-methods-on-github',
    '/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches',
    '/en/repositories/working-with-files/managing-large-files/about-large-files-on-github',
  ],
  'docs.kernel.org': [
    '/admin-guide/cgroup-v2.html',
    '/admin-guide/mm/concepts.html',
  ],
  'github.com': [
    '/Homebrew/brew/blob/7.0.19/docs/FAQ.md',
    '/Homebrew/brew/blob/7.0.19/docs/Installation.md',
    '/cncf/landscape',
    '/containernetworking/cni',
    '/yannh/kubeconform/blob/v0.8.0/Readme.md',
  ],
  'grafana.com': [
    '/docs/learning-paths/explore-time-series/read-time/',
  ],
  'hub.docker.com': [
    '/_/nginx',
  ],
  'man.openbsd.org': [
    '/ssh',
    '/ssh-keygen',
    '/ssh_config.5',
    '/sshd',
  ],
  'manpages.ubuntu.com': [
    '/manpages/stonking/man1/fish-doc.1.html',
  ],
  'mesos.apache.org': [
    '/documentation/architecture/',
  ],
  'opentelemetry.io': [
    '/docs/concepts/signals/logs/',
    '/docs/concepts/signals/metrics/',
    '/docs/concepts/signals/traces/',
  ],
  'physics.nist.gov': [
    '/cuu/Units/binary.html',
  ],
  'prometheus.io': [
    '/docs/introduction/overview/',
  ],
  'raw.githubusercontent.com': [
    '/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-pkg/deb/debsystem.cc',
    '/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-main.cc',
    '/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-show.cc',
    '/aquasecurity/trivy/main/docs/guide/target/container_image.md',
    '/argoproj/argo-cd/v3.6.4/docs/core_concepts.md',
    '/argoproj/argo-cd/v3.6.4/docs/operator-manual/notifications/catalog.md',
    '/argoproj/argo-cd/v3.6.4/docs/user-guide/auto_sync.md',
    '/argoproj/argo-cd/v3.6.4/docs/user-guide/best_practices.md',
    '/argoproj/argo-cd/v3.6.4/docs/user-guide/tracking_strategies.md',
    '/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-maturity-model/v1/index.md',
    '/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-whitepaper/latest/index.md',
    '/cncf/tag-app-delivery/cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d/platforms-wg/glossary/_index.md',
    '/fluxcd/kustomize-controller/v1.10.2/docs/spec/v1/kustomizations.md',
    '/git-lfs/git-lfs/v3.8.1/commands/command_track.go',
    '/git-lfs/git-lfs/v3.8.1/docs/man/git-lfs-install.adoc',
    '/git-lfs/git-lfs/v3.8.1/docs/man/git-lfs-migrate.adoc',
    '/git-lfs/git-lfs/v3.8.1/docs/man/git-lfs-track.adoc',
    '/git-lfs/git-lfs/v3.8.1/docs/spec.md',
    '/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-add.adoc',
    '/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc',
    '/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-push.adoc',
    '/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc',
    '/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/gitignore.adoc',
    '/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/glossary-content.adoc',
    '/git/git/v2.56.1/Documentation/blame-options.adoc',
    '/git/git/v2.56.1/Documentation/config/core.adoc',
    '/git/git/v2.56.1/Documentation/config/gc.adoc',
    '/git/git/v2.56.1/Documentation/config/gpg.adoc',
    '/git/git/v2.56.1/Documentation/config/rebase.adoc',
    '/git/git/v2.56.1/Documentation/config/rerere.adoc',
    '/git/git/v2.56.1/Documentation/config/stash.adoc',
    '/git/git/v2.56.1/Documentation/diff-options.adoc',
    '/git/git/v2.56.1/Documentation/git-add.adoc',
    '/git/git/v2.56.1/Documentation/git-bisect.adoc',
    '/git/git/v2.56.1/Documentation/git-blame.adoc',
    '/git/git/v2.56.1/Documentation/git-branch.adoc',
    '/git/git/v2.56.1/Documentation/git-checkout.adoc',
    '/git/git/v2.56.1/Documentation/git-cherry-pick.adoc',
    '/git/git/v2.56.1/Documentation/git-clone.adoc',
    '/git/git/v2.56.1/Documentation/git-commit-graph.adoc',
    '/git/git/v2.56.1/Documentation/git-commit.adoc',
    '/git/git/v2.56.1/Documentation/git-config.adoc',
    '/git/git/v2.56.1/Documentation/git-diff.adoc',
    '/git/git/v2.56.1/Documentation/git-fetch.adoc',
    '/git/git/v2.56.1/Documentation/git-gc.adoc',
    '/git/git/v2.56.1/Documentation/git-grep.adoc',
    '/git/git/v2.56.1/Documentation/git-init.adoc',
    '/git/git/v2.56.1/Documentation/git-log.adoc',
    '/git/git/v2.56.1/Documentation/git-ls-remote.adoc',
    '/git/git/v2.56.1/Documentation/git-maintenance.adoc',
    '/git/git/v2.56.1/Documentation/git-ls-tree.adoc',
    '/git/git/v2.56.1/Documentation/git-merge-base.adoc',
    '/git/git/v2.56.1/Documentation/git-merge.adoc',
    '/git/git/v2.56.1/Documentation/git-push.adoc',
    '/git/git/v2.56.1/Documentation/git-rebase.adoc',
    '/git/git/v2.56.1/Documentation/git-reflog.adoc',
    '/git/git/v2.56.1/Documentation/git-remote.adoc',
    '/git/git/v2.56.1/Documentation/git-rerere.adoc',
    '/git/git/v2.56.1/Documentation/git-reset.adoc',
    '/git/git/v2.56.1/Documentation/git-restore.adoc',
    '/git/git/v2.56.1/Documentation/git-rev-list.adoc',
    '/git/git/v2.56.1/Documentation/git-rev-parse.adoc',
    '/git/git/v2.56.1/Documentation/git-revert.adoc',
    '/git/git/v2.56.1/Documentation/git-show.adoc',
    '/git/git/v2.56.1/Documentation/git-sparse-checkout.adoc',
    '/git/git/v2.56.1/Documentation/git-stash.adoc',
    '/git/git/v2.56.1/Documentation/git-status.adoc',
    '/git/git/v2.56.1/Documentation/git-submodule.adoc',
    '/git/git/v2.56.1/Documentation/git-switch.adoc',
    '/git/git/v2.56.1/Documentation/git-tag.adoc',
    '/git/git/v2.56.1/Documentation/git-verify-commit.adoc',
    '/git/git/v2.56.1/Documentation/git-worktree.adoc',
    '/git/git/v2.56.1/Documentation/git.adoc',
    '/git/git/v2.56.1/Documentation/gitdiffcore.adoc',
    '/git/git/v2.56.1/Documentation/githooks.adoc',
    '/git/git/v2.56.1/Documentation/gitmodules.adoc',
    '/git/git/v2.56.1/Documentation/gitrepository-layout.adoc',
    '/git/git/v2.56.1/Documentation/gitsubmodules.adoc',
    '/git/git/v2.56.1/Documentation/glossary-content.adoc',
    '/git/git/v2.56.1/Documentation/merge-options.adoc',
    '/git/git/v2.56.1/Documentation/pretty-formats.adoc',
    '/git/git/v2.56.1/Documentation/pretty-options.adoc',
    '/git/git/v2.56.1/Documentation/rev-list-options.adoc',
    '/git/git/v2.56.1/Documentation/revisions.adoc',
    '/git/git/v2.56.1/Documentation/technical/partial-clone.adoc',
    '/git/git/v2.56.1/builtin/bisect.c',
    '/git/git/v2.56.1/builtin/blame.c',
    '/git/git/v2.56.1/builtin/checkout.c',
    '/git/git/v2.56.1/builtin/commit.c',
    '/git/git/v2.56.1/builtin/merge.c',
    '/git/git/v2.56.1/builtin/reset.c',
    '/git/git/v2.56.1/commit.c',
    '/git/git/v2.56.1/contrib/subtree/git-subtree.adoc',
    '/git/git/v2.56.1/diffcore-pickaxe.c',
    '/git/git/v2.56.1/pretty.c',
    '/git/git/v2.56.1/remote.c',
    '/git/git/v2.56.1/rerere.c',
    '/git/git/v2.56.1/revision.c',
    '/git/git/v2.56.1/sequencer.c',
    '/git/git/v2.56.1/t/t3404-rebase-interactive.sh',
    '/git/git/v2.56.1/transport.c',
    '/git/git/v2.56.1/wt-status.c',
    '/kubernetes/api/v0.37.0/apps/v1/types.go',
    '/kubernetes/api/v0.37.0/core/v1/types.go',
    '/kubernetes/apimachinery/v0.37.0/pkg/apis/meta/v1/types.go',
    '/kubernetes/cli-runtime/v0.37.0/pkg/genericclioptions/config_flags.go',
    '/kubernetes/client-go/v0.37.0/tools/clientcmd/api/types.go',
    '/kubernetes/client-go/v0.37.0/tools/clientcmd/client_config.go',
    '/kubernetes/cri-api/v0.37.0/pkg/apis/runtime/v1/api.proto',
    '/kubernetes/kubernetes/v1.37.0/cmd/kubeadm/app/apis/kubeadm/v1beta4/defaults.go',
    '/kubernetes/kubernetes/v1.37.0/pkg/apis/apps/validation/validation.go',
    '/kubernetes/kubernetes/v1.37.0/pkg/apis/core/validation/validation.go',
    '/kubernetes/kubernetes/v1.37.0/pkg/controller/controller_utils.go',
    '/kubernetes/kubernetes/v1.37.0/pkg/controller/deployment/sync.go',
    '/kubernetes/kubernetes/v1.37.0/pkg/controller/endpointslice/endpointslice_controller.go',
    '/kubernetes/kubernetes/v1.37.0/pkg/controller/replicaset/replica_set.go',
    '/kubernetes/kubernetes/v1.37.0/pkg/kubelet/images/image_manager.go',
    '/kubernetes/kubernetes/v1.37.0/pkg/kubelet/images/types.go',
    '/kubernetes/kubernetes/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go',
    '/kubernetes/kubernetes/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_manager.go',
    '/kubernetes/kubernetes/v1.37.0/pkg/kubelet/kubelet_pods.go',
    '/kubernetes/kubernetes/v1.37.0/pkg/kubelet/prober/prober.go',
    '/kubernetes/kubernetes/v1.37.0/pkg/kubelet/util/manager/watch_based_manager.go',
    '/kubernetes/kubernetes/v1.37.0/pkg/printers/internalversion/printers.go',
    '/kubernetes/kubernetes/v1.37.0/pkg/volume/configmap/configmap.go',
    '/kubernetes/kubernetes/v1.37.0/pkg/volume/secret/secret.go',
    '/kubernetes/kubernetes/v1.37.0/plugin/pkg/admission/limitranger/admission.go',
    '/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/api/apps/v1/types.go',
    '/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/api/core/v1/types.go',
    '/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/apimachinery/pkg/api/meta/errors.go',
    '/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/apimachinery/pkg/apis/meta/v1/types.go',
    '/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/apimachinery/pkg/labels/selector.go',
    '/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/cli-runtime/pkg/resource/mapper.go',
    '/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/cli-runtime/pkg/resource/visitor.go',
    '/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/endpointslice/utils.go',
    '/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/apply/apply.go',
    '/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/factory_client_access.go',
    '/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go',
    '/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollback.go',
    '/kubernetes/kubectl/v0.37.3/pkg/cmd/version/version.go',
    '/kubernetes-sigs/kind/v0.33.0/pkg/cluster/internal/kubeadm/config.go',
    '/kubernetes-sigs/kind/v0.33.0/pkg/cluster/internal/providers/docker/provider.go',
    '/kubernetes/kubernetes/v1.37.0/vendor/sigs.k8s.io/yaml/yaml.go',
    '/kubernetes/kubernetes/v1.37.3/staging/src/k8s.io/kubectl/pkg/cmd/diff/diff.go',
    '/kubernetes/kubernetes/v1.37.3/vendor/go.yaml.in/yaml/v2/decode.go',
    '/kubernetes/website/7ed77d72f3314a6b144448b473b94e7845973fdc/content/en/docs/concepts/configuration/secret.md',
    '/mdn/content/main/files/en-us/learn_web_development/getting_started/environment_setup/command_line/index.md',
    '/open-gitops/documents/v1.0.0/GLOSSARY.md',
    '/open-gitops/documents/v1.0.0/PRINCIPLES.md',
    '/open-telemetry/opentelemetry-specification/v1.63.0/specification/logs/data-model.md',
    '/open-telemetry/opentelemetry-specification/v1.63.0/specification/overview.md',
    '/open-telemetry/opentelemetry-specification/v1.63.0/specification/trace/data-model.md',
    '/prometheus/docs/05422021747fe0809176829dd730cf35f01893fe/docs/concepts/data_model.md',
    '/prometheus/docs/05422021747fe0809176829dd730cf35f01893fe/docs/concepts/metric_types.md',
    '/prometheus/docs/05422021747fe0809176829dd730cf35f01893fe/docs/introduction/overview.md',
    '/prometheus/prometheus/v3.16.0/docs/querying/functions.md',
    '/slsa-framework/slsa/v1.2/docs/spec/v1.1/levels.md',
    '/vim/vim/master/runtime/doc/intro.txt',
  ],
  'support.apple.com': [
    '/en-tm/guide/terminal/apd5265185d-f365-44cb-8b09-71a064a42125/mac',
    '/guide/activity-monitor/view-memory-usage-actmntr1004/mac',
    '/guide/mac-help/delete-files-and-folders-on-mac-mchlp1093/mac',
  ],
  'support.microsoft.com': [
    '/en-au/accessibility/windows/use-a-screen-reader-to-navigate-windows-support-tools',
    '/en-gb/visio/create-a-basic-flowchart-in-visio',
    '/en-us/office/collab-files/what-is-autosave',
    '/en-us/windows/tips-to-improve-pc-performance-in-windows-b3b3ef5b-5953-fb6a-2528-4bbed82fba96',
  ],
  'training.linuxfoundation.org': [
    '/certification/certified-kubernetes-administrator-cka/',
    '/certification/certified-kubernetes-application-developer-ckad/',
    '/certification/certified-kubernetes-security-specialist/',
  ],
  'v1-35.docs.kubernetes.io': [
    '/docs/concepts/containers/cri/',
    '/docs/concepts/overview/components/',
    '/docs/setup/production-environment/container-runtimes/',
  ],
  'www.cncf.io': [
    '/about/faq/',
    '/projects/',
  ],
  'www.iana.org': [
    '/assignments/iana-ipv4-special-registry/iana-ipv4-special-registry.xhtml',
  ],
  'www.rfc-editor.org': [
    '/rfc/rfc1034',
    '/rfc/rfc1918',
    '/rfc/rfc3022',
    '/rfc/rfc3986.txt',
    '/rfc/rfc4251',
    '/rfc/rfc4252',
    '/rfc/rfc4648',
    '/rfc/rfc6335',
    '/rfc/rfc7468.html',
    '/rfc/rfc791.html',
    '/rfc/rfc792.html',
    '/rfc/rfc9110.html',
    '/rfc/rfc9110.txt',
    '/rfc/rfc9293',
    '/rfc/rfc9499.html',
  ],
  'yaml.org': [
    '/spec/1.2.2/',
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

// pack-spec Q7a: reviews hide the unit's idea and worked example, so a stem never points back at them,
// at "above", or at another item. Each match is returned in stem order.
const STEM_BACK_REFERENCES: readonly RegExp[] = [
  /\babove\b/gi,
  /\b(?:the|this|that) (?:worked )?example\b/gi,
  /\b(?:previous|earlier|last|first|second|other|next) (?:question|item|check|unit|example|scenario)\b/gi,
  /\bas (?:before|shown)\b/gi,
];
// "that two-worker cluster": a demonstrative whose noun the stem has not introduced before it.
const STEM_DEMONSTRATIVE =
  /\b(?:that|this|these|those|the same)\s+(?:[\w-]+\s+){0,2}?(cluster|configuration|scenario|test|item|question|check|unit)s?\b/gi;

function stemBackReferences(stem: string): string[] {
  const found: Array<{ index: number; text: string }> = [];
  for (const pattern of STEM_BACK_REFERENCES) {
    for (const match of stem.matchAll(pattern)) found.push({ index: match.index, text: match[0] });
  }
  for (const match of stem.matchAll(STEM_DEMONSTRATIVE)) {
    const introduced = new RegExp(`\\b${match[1]}`, 'i').test(stem.slice(0, match.index));
    if (!introduced) found.push({ index: match.index, text: match[0] });
  }
  return found.sort((a, b) => a.index - b.index).map((reference) => reference.text);
}

describe('Daily Dojo pack content and zero-analytics invariants (AC-01, AC-03, AC-04)', () => {
  it('every registered pack defines valid units within 450 words each with official docs and real parent anchors', () => {
    expect(DAILY_PACKS.length).toBeGreaterThanOrEqual(1);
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
        expect(unit.checks.length).toBeLessThanOrEqual(4);
        for (const check of unit.checks) {
          // pack-spec Q2: three options (a fourth only for a fourth named misconception), one correct.
          expect(check.options.length, `${check.id} options`).toBeGreaterThanOrEqual(3);
          expect(check.options.length, `${check.id} options`).toBeLessThanOrEqual(4);
          expect(check.options.filter((o) => o.correct), `${check.id} correct options`).toHaveLength(1);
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

  it('every review stem stands alone with the idea and example hidden (pack-spec Q7a; defect class: a review stem that depends on hidden context, such as the example, "above" or another item)', () => {
    // A backstop for the reading the spec requires, not a substitute: it catches the wording that points
    // back at the example or another item. docs/daily-dojo/stem-and-pair-audit.md records the reading.
    const offenders: string[] = [];
    for (const pack of DAILY_PACKS) {
      for (const unit of pack.units) {
        for (const check of unit.checks) {
          const references = stemBackReferences(check.prompt);
          if (references.length > 0) offenders.push(`${check.id}: ${references.join(', ')}`);
        }
      }
    }
    expect(offenders, 'stems that refer to hidden context (pack-spec Q7a)').toEqual([]);

    // The stem #4424 rewrote, and the other forms Q7a names, are flagged.
    expect(
      stemBackReferences(
        'You deploy two replicas on that two-worker cluster, and both are Ready. Have you shown that they run on different workers?',
      ),
    ).toEqual(['that two-worker cluster']);
    expect(stemBackReferences('Using the example above, which command fits?')).toEqual(['the example', 'above']);
    expect(stemBackReferences('As in the previous question, what happens to the Pod?')).toEqual(['previous question']);
    // A demonstrative whose noun the stem itself introduced is not a back-reference.
    expect(
      stemBackReferences('You create a kind cluster with two workers and deploy two replicas to that cluster. Where do they run?'),
    ).toEqual([]);
  });

  it("every registered pack's parent lesson is source-accepted in docs/content-upgrade/page-reviews.json, and the registered and withdrawn id sets are disjoint (defect class: a pack published for a non-green module, or an id both live and withdrawn)", () => {
    const venvPython = resolve(repoRoot, '.venv/bin/python');
    const pythonBin = existsSync(venvPython)
      ? venvPython
      : existsSync('/usr/bin/python3')
        ? '/usr/bin/python3'
        : 'python3';
    const validator = resolve(repoRoot, 'scripts/quality/source_acceptance.py');

    // Delegate to scripts/quality/source_acceptance.py so Daily Dojo uses the one canonical
    // acceptance validator for both legacy v1 seeded rows and compact v2 seedless English lessons.
    function checkLessons(root: string, lessons: readonly string[]): Record<string, string[]> {
      const stdout = execFileSync(pythonBin, ['-I', '-B', validator], {
        input: JSON.stringify({ repo_root: root, lessons }),
        encoding: 'utf8',
      });
      return JSON.parse(stdout) as Record<string, string[]>;
    }

    const liveLessons = DAILY_PACKS.map((pack) => `${pack.parentModulePath.replace(/^\/|\/$/g, '')}.md`);
    const missingLesson = 'prerequisites/zero-to-terminal/no-such-lesson.md';
    const liveResults = checkLessons(repoRoot, [...liveLessons, missingLesson]);
    for (const pack of DAILY_PACKS) {
      const lesson = `${pack.parentModulePath.replace(/^\/|\/$/g, '')}.md`;
      expect(liveResults[lesson], `${pack.id} lesson ${lesson}`).toEqual([]);
    }
    // A planted lesson with no acceptance record fails the same check.
    expect(liveResults[missingLesson]).toEqual(['no review record']);

    // Isolated synthetic check: a new seedless compact v2 English lesson passes without any citation
    // seed, while stale/same-family/unverified-exercise/non-lesson compact rows fail closed.
    const scratch = mkdtempSync(resolve(tmpdir(), 'daily-compact-'));
    try {
      const sha = (buf: Buffer) => `sha256:${createHash('sha256').update(buf).digest('hex')}`;
      const lessonRel = 'k8s/ckad/part0-environment/module-0.1-ckad-overview.md';
      const hubRel = 'k8s/ckad/part0-environment/index.md';
      const proofRel = 'scripts/labs/proofs/ckad-0.1-ckad-overview.json';
      const lessonBytes = Buffer.from('---\ntitle: CKAD 0.1\n---\nLesson body\n');
      const hubBytes = Buffer.from('---\ntitle: CKAD Hub\n---\nHub body\n');
      const proofBytes = Buffer.from(JSON.stringify({
        schema: 'kubedojo-lab-proof/1',
        page: `src/content/docs/${lessonRel}`,
        page_sha256: sha(lessonBytes).slice(7),
        blocks: [{ n: 1, run: 'required', statements: 1 }],
      }));
      mkdirSync(resolve(scratch, 'src/content/docs/k8s/ckad/part0-environment'), { recursive: true });
      mkdirSync(resolve(scratch, 'scripts/labs/proofs'), { recursive: true });
      mkdirSync(resolve(scratch, 'docs/content-upgrade'), { recursive: true });
      writeFileSync(resolve(scratch, 'src/content/docs', lessonRel), lessonBytes);
      writeFileSync(resolve(scratch, 'src/content/docs', hubRel), hubBytes);
      writeFileSync(resolve(scratch, proofRel), proofBytes);

      const compactRecord = (overrides: Record<string, unknown> = {}) => ({
        schema: 'kubedojo.source_acceptance.v2',
        schema_version: 2,
        page_digest: sha(lessonBytes),
        version_taught: 'Kubernetes 1.35 (CKAD exam pin)',
        sources: ['https://v1-35.docs.kubernetes.io/docs/concepts/workloads/pods/'],
        author: { model: 'gpt-6.3-astra', family: 'openai' },
        checks: [
          { model: 'gpt-6.3-astra', checked: 'Drafted lesson.' },
          { model: 'gemini-4-neon-high', checked: 'Fresh reader verified all facts.' },
        ],
        faults: 'none',
        repairs: 'none',
        verification: {
          outcome: 'all_facts_verified',
          fresh_reader: true,
          reader: { model: 'gemini-4-neon-high', family: 'google' },
          evidence_ref: 'https://github.com/kube-dojo/kube-dojo.github.io/pull/5401#issuecomment-1',
        },
        exercise: {
          status: 'pass',
          run_url: 'https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/53286048107/job/165019768370',
          proof_path: proofRel,
          proof_sha256: sha(proofBytes),
          result: 'All required blocks passed.',
        },
        ...overrides,
      });
      const baseRow = (path: string, bytes: Buffer, sourceAcceptance: Record<string, unknown>, labStatus = 'pass') => ({
        path,
        page_digest: sha(bytes),
        disposition: 'retain',
        reviewer_refs: ['https://github.com/kube-dojo/kube-dojo.github.io/pull/5401#issuecomment-1'],
        evidence_refs: ['https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/53286048107'],
        acceptance_refs: ['lead:accepted'],
        independent_statuses: {
          page_presence: 'pass',
          structural_checks: 'pass',
          technical_source: 'pass',
          editorial_review: 'pass',
          deployed_smoke: 'pass',
          lab_execution: labStatus,
        },
        source_acceptance: sourceAcceptance,
      });

      const writeLedger = (pages: unknown[]) =>
        writeFileSync(resolve(scratch, 'docs/content-upgrade/page-reviews.json'), JSON.stringify({ pages }));

      // Valid compact v2 English lesson with zero citation seeds passes.
      writeLedger([
        baseRow(lessonRel, lessonBytes, compactRecord()),
        baseRow(hubRel, hubBytes, compactRecord({
          page_digest: sha(hubBytes),
          exercise: { status: 'not_applicable', justification: 'Hub.' },
        }), 'not_applicable'),
      ]);
      const okCheck = checkLessons(scratch, [lessonRel, hubRel]);
      expect(okCheck[lessonRel]).toEqual([]);
      expect(okCheck[hubRel]).toContain('source_acceptance:compact_scope_ineligible');

      // Adverse compact v2 cases fail closed: same-family reader, unverified exercise, stale digest.
      writeLedger([baseRow(lessonRel, lessonBytes, compactRecord({
        checks: [
          { model: 'gpt-6.3-astra', checked: 'Drafted.' },
          { model: 'gpt-6.2-sol', checked: 'Read.' },
        ],
        verification: {
          outcome: 'all_facts_verified',
          fresh_reader: true,
          reader: { model: 'gpt-6.2-sol', family: 'openai' },
          evidence_ref: 'https://github.com/kube-dojo/kube-dojo.github.io/pull/5401#issuecomment-1',
        },
      }))]);
      expect(checkLessons(scratch, [lessonRel])[lessonRel]).toContain('source_acceptance:reviewer_not_independent');

      writeLedger([baseRow(lessonRel, lessonBytes, compactRecord({
        exercise: { status: 'partial', result: 'Only half passed.' },
      }))]);
      expect(checkLessons(scratch, [lessonRel])[lessonRel]).toContain('source_acceptance:exercise_not_verified');

      writeLedger([baseRow(lessonRel, lessonBytes, compactRecord({
        page_digest: `sha256:${'d'.repeat(64)}`,
      }))]);
      expect(checkLessons(scratch, [lessonRel])[lessonRel]).toContain('source_acceptance:page_digest_stale');
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }

    // Disjoint and complete: each published id either serves practice or is withdrawn, never both.
    const registered = new Set(DAILY_PACKS.map((pack) => pack.id));
    const withdrawnIds = DAILY_WITHDRAWN_PACKS.map((record) => record.id);
    expect(new Set(withdrawnIds).size, 'withdrawn ids are unique').toBe(withdrawnIds.length);
    expect(withdrawnIds.filter((id) => registered.has(id)), 'ids both registered and withdrawn').toEqual([]);
    expect(DAILY_WITHDRAWN).toEqual(DAILY_WITHDRAWN_PACKS);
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
    mountDailyPlayer(root1, { pack: FIXTURE_PACK, storage: store.storage, now: () => currentDay });

    // Unit 1 is active and exposes parent anchor and lab links
    expect(root1.querySelector('[data-unit-id]')?.getAttribute('data-unit-id')).toBe(FIXTURE_UNITS[0].id);
    expect(root1.querySelector('[data-parent-link]')?.getAttribute('href')).toBe(
      `${FIXTURE_PACK.parentModulePath}#${FIXTURE_UNITS[0].parentAnchor}`,
    );
    expect(root1.querySelector('[data-lab-link]')?.getAttribute('href')).toBe(FIXTURE_LAB_URL);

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
    mountDailyPlayer(root2, { pack: FIXTURE_PACK, storage: store.storage, now: () => currentDay });

    expect(root2.querySelector('[data-stat="completed"] .dd-stat-value')?.textContent).toBe('1 / 10');
    expect(root2.querySelector('[data-stat="due"] .dd-stat-value')?.textContent).toBe('1');
    expect(root2.querySelector('[data-plan-mode]')?.getAttribute('data-plan-mode')).toBe('choice');

    // Choice UI lets learner switch between new unit and due review
    const learnNewBtn = root2.querySelector<HTMLButtonElement>('[data-plan-action="new"]');
    const reviewDueBtn = root2.querySelector<HTMLButtonElement>('[data-plan-action="review"]');
    expect(learnNewBtn).not.toBeNull();
    expect(reviewDueBtn).not.toBeNull();

    learnNewBtn!.click();
    expect(root2.querySelector('[data-unit-id]')?.getAttribute('data-unit-id')).toBe(FIXTURE_UNITS[1].id);

    reviewDueBtn!.click();
    expect(root2.querySelector('[data-unit-id]')?.getAttribute('data-unit-id')).toBe(FIXTURE_UNITS[0].id);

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
    mountDailyPlayer(root3, { pack: FIXTURE_PACK, storage: readOnlyStore.storage, now: () => roDay });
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
    const template = FIXTURE_UNITS[0];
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
    mountDailyPlayer(rootA, { pack: FIXTURE_PACK, storage: store.storage, now: () => day });
    expect(completed(rootA)).toBe('0 / 10');
    expect(rootA.querySelector('[data-stat="streak"] .dd-stat-value')?.textContent).toBe('1 day');

    // Next day each page counts only its own pack's due units; opening a page writes nothing.
    day = new Date(2026, 10, 29, 10, 0, 0);
    const writesBefore = store.writes.length;
    const nextB = shell();
    mountDailyPlayer(nextB, { pack: secondPack, storage: store.storage, now: () => day });
    const nextA = shell();
    mountDailyPlayer(nextA, { pack: FIXTURE_PACK, storage: store.storage, now: () => day });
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

// Hub fixtures with the legacy pack ids and unit ids the saved record above was written against.
const HUB_FIXTURE_PACKS: readonly DailyPack[] = [
  fixturePack('cka-module-1.1', '/k8s/cka/part1-cluster-architecture/module-1.1-control-plane/', [
    'cka-1-1-component-map',
    'cka-1-1-request-path',
    'cka-1-1-health-endpoints',
    'cka-1-1-etcd-checks',
    'cka-1-1-scheduler-signals',
    'cka-1-1-leader-leases',
    'cka-1-1-static-pods',
    'cka-1-1-failed-transition',
  ]),
  fixturePack('ckad-module-4.1', '/k8s/ckad/part4-environment/module-4.1-configmaps/', [
    'ckad-4-1-create-sources',
    'ckad-4-1-object-rules',
    'ckad-4-1-env-envfrom',
  ]),
];
const HUB_FIXTURE_WITHDRAWN: readonly DailyWithdrawnPack[] = [
  { id: 'retired-pack', parentModulePath: '/k8s/cka/part9-retired/module-9.9-retired/' },
  { id: 'unsafe-pack', parentModulePath: '//example.com/' },
];

describe('Daily Dojo hub (/daily/)', () => {
  const index: HubIndexEntry[] = JSON.parse(
    serializeForScript(HUB_FIXTURE_PACKS.map((pack) => dailyIndexEntry(pack, pack.id.startsWith('ckad') ? 'CKAD' : 'CKA'))),
  );

  it('sends an old /daily/#<pack-id> link to that pack page or its withdrawn notice and reports unknown or malformed ids (defect class: an old /daily/#<pack> link not reaching its pack or its lesson)', () => {
    const anchors = new Set(['browse', 'today', 'section-k8s-cka-part1-cluster-architecture']);
    expect(resolveLegacyHash('#cka-module-1.1', index, anchors)).toEqual({ kind: 'pack', id: 'cka-module-1.1', route: '/daily/cka-module-1.1/' });
    expect(resolveLegacyHash('#%63kad-module-4.1', index, anchors)).toEqual({ kind: 'pack', id: 'ckad-module-4.1', route: '/daily/ckad-module-4.1/' });
    expect(resolveLegacyHash('', index, anchors)).toEqual({ kind: 'none' });
    expect(resolveLegacyHash('#browse', index, anchors)).toEqual({ kind: 'anchor' });
    expect(resolveLegacyHash('#section-k8s-cka-part1-cluster-architecture', index, anchors)).toEqual({ kind: 'anchor' });
    expect(resolveLegacyHash('#no-such-pack', index, anchors)).toEqual({ kind: 'unknown', text: 'no-such-pack' });
    expect(resolveLegacyHash('#%E0%A4%A', index, anchors)).toEqual({ kind: 'unknown', text: '%E0%A4%A' });
    // A withdrawn id gets its lesson notice; a lesson link that is not a plain same-site path is refused.
    expect(resolveLegacyHash('#retired-pack', index, anchors, HUB_FIXTURE_WITHDRAWN)).toEqual({
      kind: 'withdrawn',
      id: 'retired-pack',
      lessonPath: '/k8s/cka/part9-retired/module-9.9-retired/',
    });
    expect(resolveLegacyHash('#unsafe-pack', index, anchors, HUB_FIXTURE_WITHDRAWN)).toEqual({ kind: 'unknown', text: 'unsafe-pack' });
    expect(resolveLegacyHash('#retired-pack', index, anchors)).toEqual({ kind: 'unknown', text: 'retired-pack' });

    // The live catalogue: every registered id reaches its page and every withdrawn id its lesson (pack-spec G3).
    const liveIndex: HubIndexEntry[] = JSON.parse(serializeForScript(DAILY_PACKS.map((pack) => dailyIndexEntry(pack, 'live'))));
    for (const pack of DAILY_PACKS) {
      expect(resolveLegacyHash(`#${pack.id}`, liveIndex, anchors, DAILY_WITHDRAWN)).toEqual({ kind: 'pack', id: pack.id, route: `/daily/${pack.id}/` });
    }
    for (const record of DAILY_WITHDRAWN) {
      expect(resolveLegacyHash(`#${record.id}`, liveIndex, anchors, DAILY_WITHDRAWN)).toEqual({
        kind: 'withdrawn',
        id: record.id,
        lessonPath: record.parentModulePath,
      });
    }

    // Every registered pack id resolves to its own page, and the hub navigates there with a replace.
    for (const entry of index) {
      expect(resolveLegacyHash(`#${encodeURIComponent(entry.id)}`, index, anchors)).toMatchObject({ route: `/daily/${entry.id}/` });
    }
    const root = document.createElement('main');
    root.innerHTML = `<script type="application/json" data-daily-index>${serializeForScript(index)}</script>`;
    const visited: string[] = [];
    mountDailyHub(root, { hash: '#cka-module-1.1', navigate: (route) => visited.push(route), storage: memoryStorage(null).storage });
    expect(visited).toEqual(['/daily/cka-module-1.1/']);

    // On the hub, a withdrawn fragment shows the notice with its lesson link and navigates nowhere.
    const hub = document.createElement('main');
    hub.innerHTML = `<script type="application/json" data-daily-index>${serializeForScript(index)}</script><script type="application/json" data-daily-withdrawn>${serializeForScript(HUB_FIXTURE_WITHDRAWN)}</script><div data-hub-notice hidden></div>`;
    const hubVisits: string[] = [];
    mountDailyHub(hub, { hash: '#retired-pack', navigate: (route) => hubVisits.push(route), storage: memoryStorage(null).storage });
    expect(hubVisits).toEqual([]);
    const notice = hub.querySelector('[data-withdrawn-pack="retired-pack"]');
    expect(notice?.textContent).toBe('Practice for this lesson is not available yet. Open the full lesson.');
    expect(notice?.querySelector('a')?.getAttribute('href')).toBe('/k8s/cka/part9-retired/module-9.9-retired/');
    expect(hub.querySelector<HTMLElement>('[data-hub-notice]')?.hidden).toBe(false);

    // A browser that blocks storage still gets Start here on the first pack (pack-spec H2).
    const blocked = document.createElement('main');
    blocked.innerHTML = `<script type="application/json" data-daily-index>${serializeForScript(index)}</script><section data-hub-today><h2>Today</h2></section><div data-hub-notice hidden></div>`;
    mountDailyHub(blocked, { hash: '', storage: memoryStorage(null, { failRead: true }).storage });
    expect(blocked.querySelector<HTMLElement>('[data-hub-today]')?.hidden).toBe(false);
    expect(blocked.querySelector('[data-hub-today] .dd-hub-cta')?.getAttribute('href')).toBe(`/daily/${index[0].id}/`);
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
    hub.innerHTML = `<script type="application/json" data-daily-index>${serializeForScript(index)}</script><section data-hub-today hidden><h2>Today</h2></section><section data-hub-yours hidden><h2>Your packs</h2></section><p data-hub-orphans hidden></p><span data-pack-status="cka-module-1.1"></span>`;
    mountDailyHub(hub, { hash: '', storage: store.storage, now: () => new Date(2026, 11, 4, 9, 0, 0) });
    expect(hub.querySelector('[data-hub-continue]')?.getAttribute('href')).toBe('/daily/cka-module-1.1/');
    expect(hub.querySelector('[data-pack-status="cka-module-1.1"]')?.textContent).toBe('2 of 8 done · 2 due');
    expect(hub.querySelector('[data-your-pack="ckad-module-4.1"]')).not.toBeNull();
    expect(hub.querySelector('[data-hub-orphans]')?.textContent).toBe('1 saved entry is not in the current catalogue; it is kept.');

    const pack = HUB_FIXTURE_PACKS.find((p) => p.id === 'cka-module-1.1')!;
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

describe('Daily Dojo saved progress shared by old and new player code (#4417 design v4 §5)', () => {
  it('keeps every correct review, the best streak and earned due dates, and never shows an old tab "corrupted" (defect class: a correct review, a longer best streak or an earned due date lost, or an old tab shown "corrupted", when old and new player code share saved progress)', () => {
    // The old tab runs this frozen copy; its hash pins it so it cannot drift with src/.
    const fixturePath = resolve(repoRoot, 'tests/fixtures/daily-state-a7ef14adb/daily-state.ts');
    expect(createHash('sha256').update(readFileSync(fixturePath)).digest('hex')).toBe(
      '352a5ba453a3237fa067ea38b7413c809e3e0fcf26a3c085783fdec1183bb40b',
    );

    // Writers. "shipped" is a tab loaded before DD-1. "dd1" is the DD-1 transition alone. "dd3" is
    // this code's scored write, applyScoredSession, which adds rule R10 (a learned unit that is not
    // due on the fresh record writes nothing). DD-7 does not exist yet, so "dd7" is modelled as the
    // same write with maxRung raised to 6 and no compatibility rule for old tabs.
    type Writer = 'shipped' | 'dd1' | 'dd3' | 'dd7';
    const DD7_SETTINGS = { ...DAILY_SETTINGS, maxRung: 6 };
    const [U1, U2, U3] = FIXTURE_UNITS.map((unit) => unit.id);

    // Rule S-1: every write parses a fresh copy with that tab's own parser, applies, then serialises.
    function write(raw: string | null, writer: Writer, unitId: string, outcome: SessionOutcome, today: string): string | null {
      const parsed = writer === 'shipped' ? shipped.parseDailyState(raw) : parseDailyState(raw);
      if (!parsed.ok) throw new Error(`the ${writer} tab shows saved progress as corrupted: ${parsed.detail}`);
      const state = parsed.state;
      let applied;
      if (writer === 'shipped') applied = shipped.applyUnitSession(state, unitId, outcome, today, validUnitIds);
      else if (writer === 'dd1') applied = applyUnitSession(state, unitId, outcome, today, validUnitIds);
      else applied = applyScoredSession(state, unitId, outcome, today, validUnitIds, writer === 'dd7' ? DD7_SETTINGS : DAILY_SETTINGS);
      if (!applied.ok) throw new Error(`${writer} write failed: ${applied.detail}`);
      return applied.state === state ? raw : JSON.stringify(applied.state);
    }
    const run = (steps: ReadonlyArray<[Writer, string, SessionOutcome, string]>, start: string | null = null) =>
      steps.reduce<string | null>((raw, [writer, unitId, outcome, today]) => write(raw, writer, unitId, outcome, today), start);
    const unitOf = (raw: string | null, unitId: string) => JSON.parse(raw!).units[unitId];

    // P1: a new tab records a miss, then an old tab records a correct review the same day; it survives.
    for (const newTab of ['dd1', 'dd3'] as const) {
      const p1 = run([[newTab, U1, 'correct', '2026-12-01'], [newTab, U1, 'missed', '2026-12-02'], ['shipped', U1, 'correct', '2026-12-02']]);
      expect(unitOf(p1, U1)).toEqual({
        completedAt: '2026-12-01',
        lastReviewedAt: '2026-12-02',
        nextReviewAt: '2026-12-05',
        intervalIndex: 1,
        reviewCount: 3,
        lastOutcome: 'correct',
      });
      expect(JSON.parse(p1!).streak).toMatchObject({ current: 2, best: 2, lastActiveDate: '2026-12-02' });
    }

    // P2: the old tab answers first (due Dec 5), then a new tab misses the not-due unit the same day.
    // The modelled DD-3 tab only practises; the DD-1 tab does exactly what the old code does (P9).
    const p2 = run([['shipped', U1, 'correct', '2026-12-01'], ['shipped', U1, 'correct', '2026-12-02']]);
    expect(write(p2, 'dd3', U1, 'missed', '2026-12-02')).toBe(p2);
    expect(write(p2, 'dd1', U1, 'missed', '2026-12-02')).toBe(write(p2, 'shipped', U1, 'missed', '2026-12-02'));

    // P3, P3b: a modelled DD-7 tab earns rung 5 on Dec 27 (due 2027-02-25). A DD-1 or DD-3 tab answering
    // the same day writes nothing (S-7, R10); answering the due review keeps rung 5 (S-6, not past the cap).
    const rung4 = JSON.stringify({
      version: 1,
      streak: { current: 1, best: 1, lastActiveDate: '2026-11-27', resumedAfterGap: false },
      units: {
        [U1]: { completedAt: '2026-10-01', lastReviewedAt: '2026-11-27', nextReviewAt: '2026-12-27', intervalIndex: 4, reviewCount: 6, lastOutcome: 'correct' },
      },
    });
    const earned5 = write(rung4, 'dd7', U1, 'correct', '2026-12-27');
    expect(unitOf(earned5, U1)).toMatchObject({ lastReviewedAt: '2026-12-27', nextReviewAt: '2027-02-25', intervalIndex: 4, reviewCount: 7 });
    expect(rungOf(unitOf(earned5, U1))).toBe(5);
    for (const newTab of ['dd1', 'dd3'] as const) {
      for (const outcome of ['correct', 'missed'] as const) {
        expect(write(earned5, newTab, U1, outcome, '2026-12-27'), `${newTab} ${outcome}`).toBe(earned5);
      }
      const due5 = write(earned5, newTab, U1, 'correct', '2027-02-25');
      expect(unitOf(due5, U1)).toMatchObject({ nextReviewAt: '2027-04-26', intervalIndex: 4, reviewCount: 8 });
      expect(rungOf(unitOf(due5, U1))).toBe(5);
    }
    // P3c, recorded for §5.1 and DD-7: an old tab in the same case erases the earned rung. This is why
    // maxRung stays 4 until DD-7 ships a compatibility rule (assertion 7 below proves no rung 5 exists).
    expect(unitOf(write(earned5, 'shipped', U1, 'correct', '2026-12-27'), U1)).toMatchObject({ nextReviewAt: '2027-01-26', intervalIndex: 4 });
    expect(unitOf(write(earned5, 'shipped', U1, 'missed', '2026-12-27'), U1)).toMatchObject({ nextReviewAt: '2026-12-28', intervalIndex: 0 });

    // P4: split streaks. Old tab days 1-10, gap, new tab days 13-15, old tab day 16: best 10, current 4.
    for (const newTab of ['dd1', 'dd3'] as const) {
      const days: Array<[Writer, string, SessionOutcome, string]> = [];
      for (let day = 1; day <= 16; day += 1) {
        if (day === 11 || day === 12) continue;
        const writer: Writer = day >= 13 && day <= 15 ? newTab : 'shipped';
        days.push([writer, FIXTURE_UNITS[day % FIXTURE_UNITS.length].id, 'correct', addDays('2026-11-30', day)]);
      }
      expect(JSON.parse(run(days)!).streak).toMatchObject({ current: 4, best: 10 });
    }

    // P5: an old tab resets; the new code then reads no record as an empty state, with no alert.
    const p5 = memoryStorage(p2);
    expect(shipped.resetDailyState(p5.storage).ok).toBe(true);
    expect(readDailyState(p5.storage)).toEqual({ ok: true, state: createEmptyState() });
    const p5Page = document.createElement('main');
    p5Page.innerHTML =
      '<div data-daily-stats></div><div data-daily-notice hidden></div><section data-daily-plan></section><nav data-daily-nav></nav><section data-daily-unit></section>';
    mountDailyPlayer(p5Page, { pack: FIXTURE_PACK, storage: p5.storage, now: () => new Date(2026, 11, 3, 9, 0, 0) });
    expect(p5Page.querySelector('.dd-alert')).toBeNull();

    // P6: one record with rung-5 and rung-6 units reads the same in the old and new code: same done
    // and due units and next date, in the planner and the hub.
    const p6 = JSON.stringify({
      version: 1,
      streak: { current: 1, best: 3, lastActiveDate: '2026-12-27', resumedAfterGap: false },
      units: {
        [U1]: { completedAt: '2026-10-01', lastReviewedAt: '2026-12-27', nextReviewAt: '2027-02-25', intervalIndex: 4, reviewCount: 7, lastOutcome: 'correct' },
        [U2]: { completedAt: '2026-08-01', lastReviewedAt: '2026-12-20', nextReviewAt: '2027-04-19', intervalIndex: 4, reviewCount: 8, lastOutcome: 'correct' },
        [U3]: { completedAt: '2026-12-01', lastReviewedAt: '2026-12-20', nextReviewAt: '2026-12-27', intervalIndex: 2, reviewCount: 3, lastOutcome: 'correct' },
      },
    });
    const oldRead = shipped.parseDailyState(p6);
    const newRead = parseDailyState(p6);
    if (!oldRead.ok || !newRead.ok) throw new Error('P6 record must parse in both');
    expect([rungOf(newRead.state.units[U1]), rungOf(newRead.state.units[U2]), rungOf(newRead.state.units[U3])]).toEqual([5, 6, 2]);
    const p6Index: HubIndexEntry[] = JSON.parse(serializeForScript([dailyIndexEntry(FIXTURE_PACK, 'Fixture')]));
    for (const today of ['2026-12-27', '2027-02-25', '2027-04-19']) {
      const before = shipped.getDailyRecommendation(FIXTURE_UNITS, oldRead.state, today);
      const after = getDailyRecommendation(FIXTURE_UNITS, newRead.state, today);
      expect(after.dueUnits.map((u) => u.id), today).toEqual(before.dueUnits.map((u) => u.id));
      expect([after.mode, after.nextNewUnit?.id, after.nextScheduledDate], today).toEqual([before.mode, before.nextNewUnit?.id, before.nextScheduledDate]);
      const hub = computeHubProgress(p6Index, newRead.state, today).packs[0];
      expect([hub.done, hub.due.length], today).toEqual([3, before.dueUnits.length]);
    }

    // P8: two new tabs open at once, each recording a different unit, end with what one tab records.
    const shell = () => {
      const page = document.createElement('main');
      page.innerHTML =
        '<div data-daily-stats></div><div data-daily-notice hidden></div><section data-daily-plan></section><nav data-daily-nav></nav><section data-daily-unit></section>';
      return page;
    };
    const p8Day = () => new Date(2026, 11, 3, 9, 0, 0);
    const twoTabs = memoryStorage(null);
    const tabA = shell();
    const tabB = shell();
    mountDailyPlayer(tabA, { pack: FIXTURE_PACK, storage: twoTabs.storage, now: p8Day });
    mountDailyPlayer(tabB, { pack: FIXTURE_PACK, storage: twoTabs.storage, now: p8Day });
    answer(tabA, true);
    tabB.querySelector<HTMLButtonElement>(`[data-unit-select="${U2}"]`)!.click();
    answer(tabB, true);
    const oneTab = memoryStorage(null);
    const tab = shell();
    mountDailyPlayer(tab, { pack: FIXTURE_PACK, storage: oneTab.storage, now: p8Day });
    answer(tab, true);
    tab.querySelector<HTMLButtonElement>(`[data-unit-select="${U2}"]`)!.click();
    answer(tab, true);
    expect(twoTabs.raw()).toBe(oneTab.raw());
    expect(Object.keys(JSON.parse(twoTabs.raw()!).units)).toEqual([U1, U2]);

    // P10: the round-3 path with every new writer at maxRung 4. A new tab learns a unit and answers each
    // due review right until rung 5 or 6 would be earned; an old tab then answers the same day. No
    // record above rung 4 exists, and each record equals an old-tab-only run of the same answers.
    for (const newTab of ['dd1', 'dd3'] as const) {
      for (const reviews of [5, 6]) {
        for (const oldOutcome of ['correct', 'missed'] as const) {
          let mixed: string | null = null;
          let oldOnly: string | null = null;
          let today = '2026-12-01';
          for (let step = 0; step <= reviews; step += 1) {
            mixed = write(mixed, newTab, U1, 'correct', today);
            oldOnly = write(oldOnly, 'shipped', U1, 'correct', today);
            expect(mixed).toBe(oldOnly);
            expect(rungOf(unitOf(mixed, U1))).toBeLessThanOrEqual(4);
            today = unitOf(mixed, U1).nextReviewAt;
          }
          const reviewedOn = unitOf(mixed, U1).lastReviewedAt;
          mixed = write(mixed, 'shipped', U1, oldOutcome, reviewedOn);
          oldOnly = write(oldOnly, 'shipped', U1, oldOutcome, reviewedOn);
          expect(mixed, `${newTab} ${reviews} ${oldOutcome}`).toBe(oldOnly);
          expect(shipped.parseDailyState(mixed).ok).toBe(true);
        }
      }
    }

    // Generated interleavings (fixed seeds, 500 runs of 60 writes on three units): set A has every
    // writer at maxRung 4; set B adds the modelled DD-7 writer. After every write: (1) the frozen parser
    // accepts the record; (2) the best streak never falls; (3) reviewCount equals the sessions written;
    // (4) lastReviewedAt is the last written session's date; (5) no DD-1-or-later write moves a due date
    // earlier or lowers a rung, except a miss on a due unit and, for the DD-1 writer only, a miss on a
    // not-due unit at rung 0-4 (today's behaviour). In set A also: (6) P9, the DD-1 transition equals
    // the frozen one on every record and every answer and day tried; (7) no record is above rung 4.
    const mulberry32 = (seed: number) => () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const violations: string[] = [];
    // P9 on the refusals too: an unknown unit and an impossible date fail the same way in both.
    for (const [id, day] of [['not-a-unit', '2026-12-01'], [U1, '2026-02-30']]) {
      expect(applyUnitSession(createEmptyState(), id, 'correct', day, validUnitIds)).toEqual(
        shipped.applyUnitSession(shipped.createEmptyState(), id, 'correct', day, validUnitIds),
      );
    }
    const counts = { writes: 0, p9Comparisons: 0, highestRungB: 0, s7Skips: 0, dd1NotDueMisses: 0 };
    const sets: ReadonlyArray<[string, readonly Writer[], number]> = [
      ['A', ['shipped', 'dd1', 'dd3'], 1000],
      ['B', ['shipped', 'dd1', 'dd3', 'dd7'], 2000],
    ];
    for (const [set, writers, seedBase] of sets) {
      for (let runIndex = 0; runIndex < 250; runIndex += 1) {
        const rand = mulberry32(seedBase + runIndex);
        let raw: string | null = null;
        let today = '2026-12-01';
        let best = 0;
        const sessions: Record<string, number> = {};
        const lastSession: Record<string, string> = {};
        for (let step = 0; step < 60; step += 1) {
          const unitId = [U1, U2, U3][Math.floor(rand() * 3)];
          const writer = writers[Math.floor(rand() * writers.length)];
          const outcome: SessionOutcome = rand() < 0.75 ? 'correct' : 'missed';
          const before = raw === null ? undefined : JSON.parse(raw).units[unitId];
          if (before && rand() < 0.5 && before.nextReviewAt > today) today = before.nextReviewAt;
          else today = addDays(today, Math.floor(rand() * 3));
          const where = `set ${set} run ${runIndex} step ${step} ${writer} ${unitId} ${outcome} ${today}`;

          if (set === 'A' && raw !== null && step % 4 === 0) {
            const parsedOld = shipped.parseDailyState(raw);
            const parsedNew = parseDailyState(raw);
            if (!parsedOld.ok || !parsedNew.ok) throw new Error(where);
            for (const id of [U1, U2, U3]) {
              const saved = parsedOld.state.units[id];
              const days = saved ? [saved.lastReviewedAt, addDays(saved.nextReviewAt, -1), saved.nextReviewAt, addDays(saved.nextReviewAt, 7)] : [today];
              for (const day of days) {
                for (const answer of ['correct', 'missed'] as const) {
                  counts.p9Comparisons += 1;
                  const expected = JSON.stringify(shipped.applyUnitSession(parsedOld.state, id, answer, day, validUnitIds));
                  const actual = JSON.stringify(applyUnitSession(parsedNew.state, id, answer, day, validUnitIds));
                  if (actual !== expected) violations.push(`(6) ${where}: ${id} ${answer} ${day} gives ${actual}, frozen ${expected}`);
                }
              }
            }
          }

          const after = write(raw, writer, unitId, outcome, today);
          counts.writes += 1;
          if (after === null) continue;
          // P7 (assertion 1): every record a new writer stores passes the frozen v1 parser (rule S-2).
          if (!shipped.parseDailyState(after).ok) violations.push(`(1) ${where}`);
          const stored = JSON.parse(after);
          if (stored.streak.best < best) violations.push(`(2) ${where}: best ${best} -> ${stored.streak.best}`);
          best = stored.streak.best;
          const wrote = after !== raw;
          if (wrote) {
            sessions[unitId] = (sessions[unitId] ?? 0) + 1;
            lastSession[unitId] = today;
          }
          const now = stored.units[unitId];
          if (now !== undefined) {
            if (now.reviewCount !== sessions[unitId]) violations.push(`(3) ${where}: reviewCount ${now.reviewCount}, sessions ${sessions[unitId]}`);
            if (now.lastReviewedAt !== lastSession[unitId]) violations.push(`(4) ${where}: ${now.lastReviewedAt} vs ${lastSession[unitId]}`);
          }
          if (before !== undefined && writer !== 'shipped') {
            const due = before.nextReviewAt <= today;
            if (writer === 'dd1' && !wrote && rungOf(before) > 4 && !due) counts.s7Skips += 1;
            const allowed = outcome === 'missed' && (due || (writer === 'dd1' && rungOf(before) <= 4));
            if (writer === 'dd1' && outcome === 'missed' && !due && rungOf(before) <= 4) counts.dd1NotDueMisses += 1;
            if (!allowed && (now.nextReviewAt < before.nextReviewAt || rungOf(now) < rungOf(before))) {
              violations.push(`(5) ${where}: ${JSON.stringify(before)} -> ${JSON.stringify(now)}`);
            }
          }
          for (const [id, saved] of Object.entries(stored.units) as Array<[string, Parameters<typeof rungOf>[0]]>) {
            const rung = rungOf(saved);
            if (set === 'A' && rung > 4) violations.push(`(7) ${where}: ${id} at rung ${rung}`);
            if (set === 'B') counts.highestRungB = Math.max(counts.highestRungB, rung);
          }
          raw = after;
        }
      }
    }
    expect(violations.slice(0, 5)).toEqual([]);
    // The generated runs reach the cases the rules are about, so a pass is not vacuous.
    expect(counts.writes).toBe(30000);
    expect(counts.p9Comparisons).toBeGreaterThan(40000);
    expect(counts.highestRungB).toBe(6);
    expect(counts.s7Skips).toBeGreaterThan(0);
    expect(counts.dd1NotDueMisses).toBeGreaterThan(0);
  });
});

it('validates and renders choice fixtures (defect classes: extra or missing questions, lost code, invalid variant links, item count or word limits)', () => {
  const [unit] = FIXTURE_UNITS;
  const [original] = unit.checks;
  const variant = { ...original, id: 'alternate', variantOf: original.id, prompt: 'Alternate situation?' };
  const code = 'printf "<tag> & value"\n';
  const rows: { name: string; changes: Partial<DailyUnit>; expected: object }[] = [
    {
      name: 'choice with variantOf: alternate incorrectly shown or counted on the first pass',
      changes: {
        idea: 'idea '.repeat(365),
        checks: [original, { ...variant, prompt: 'situation '.repeat(120) }],
      },
      expected: { items: [original.id], code: null },
    },
    {
      name: 'choice with code: whitespace or literal markup lost',
      changes: { checks: [{ ...original, kind: 'choice', code }, variant], idea: 'idea '.repeat(100) },
      expected: { items: [original.id], code },
    },
    {
      name: 'invalid variantOf: chain accepted',
      changes: { checks: [original, variant, { ...variant, id: 'chain', variantOf: variant.id }] },
      expected: { error: expect.stringMatching(/item "chain" variantOf "alternate" must name an original item/) },
    },
    {
      name: 'five-item unit: item-count cap ignored',
      changes: { checks: [original, ...Array.from({ length: 4 }, (_, i) => ({ ...variant, id: `variant-${i}` }))] },
      expected: { error: expect.stringMatching(/must have 2–4 items \(found 5\)/) },
    },
    {
      name: 'large alternate: per-item cap ignores code or non-first items',
      changes: { checks: [original, { ...variant, code: 'code '.repeat(201) }] },
      expected: { error: expect.stringMatching(/item "alternate" exceeds 200 words/) },
    },
    {
      name: 'large first pass: unit cap ignored',
      changes: { idea: 'idea '.repeat(451), checks: [original, variant] },
      expected: { error: expect.stringMatching(/must have 120–450 first-pass words/) },
    },
  ];

  for (const { name, changes, expected } of rows) {
    const pack = { ...FIXTURE_PACK, units: [{ ...unit, ...changes }] };
    const page = document.createElement('main');
    page.innerHTML = '<div data-daily-stats></div><div data-daily-notice></div><div data-daily-plan></div><nav data-daily-nav></nav><section data-daily-unit></section>';
    const run = () => {
      try {
        validatePacks([pack]);
      } catch (error) {
        return { error: error instanceof Error ? error.message : String(error) };
      }
      const { destroy } = mountDailyPlayer(page, { pack, storage: memoryStorage().storage });
      try {
        return {
          items: Array.from(page.querySelectorAll('[data-check-id]'), (node) => node.getAttribute('data-check-id')),
          code: page.querySelector('[data-check-id] pre code')?.textContent ?? null,
        };
      } finally {
        destroy();
      }
    };
    expect(run(), name).toEqual(expected);
  }
});

describe('Daily Dojo closed-book review on pack pages (#4417 card DD-3)', () => {
  it('shuffles options with a seed of item, date and attempt, and keeps authored order only for a fixedOrder with a written reason (defect class: unstable shuffle)', () => {
    const items = DAILY_PACKS.flatMap((pack) => pack.units.flatMap((unit) => unit.checks));
    const ids = (options: readonly { id: string }[]) => options.map((o) => o.id).join('');
    let moved = 0;
    for (const item of items) {
      const order = optionOrder(item, '2026-12-08', 0);
      // A reload the same day shows the same order, and every option is shown exactly once.
      expect(ids(optionOrder(item, '2026-12-08', 0)), item.id).toBe(ids(order));
      expect([...ids(order)].sort().join(''), item.id).toBe([...ids(item.options)].sort().join(''));
      if (ids(order) !== ids(item.options)) moved += 1;
    }
    // The seed actually shuffles: most items leave authored order, and a later day or a re-ask can differ.
    expect(moved).toBeGreaterThan(items.length / 2);
    const sample = items[0];
    const days = ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'];
    expect(new Set(days.map((day) => ids(optionOrder(sample, day, 0)))).size).toBeGreaterThan(1);
    // The attempt is part of the seed: on one day, most items' re-ask order differs from the first.
    const reordered = items.filter((item) => ids(optionOrder(item, '2026-12-08', 0)) !== ids(optionOrder(item, '2026-12-08', 1)));
    expect(reordered.length).toBeGreaterThan(items.length / 2);

    // fixedOrder keeps the authored order, and the build refuses one without a written reason.
    const fixed = { ...sample, fixedOrder: 'Lines of a manifest stay in file order.' };
    for (const day of days) expect(ids(optionOrder(fixed, day, 0))).toBe(ids(sample.options));
    expect(dailyItemKindError(fixed)).toBeNull();
    for (const reason of ['', '   ', true, 1]) {
      expect(dailyItemKindError({ ...sample, fixedOrder: reason }), String(reason)).toMatch(/fixedOrder without a written reason/);
    }
    expect(items.every((item) => dailyItemKindError(item) === null)).toBe(true);
  });

  it('saves nothing from practice, from a review another tab already saved, or after the page showed its reading, and counts statistics only for saved closed-book reviews (defect class: scoring write from a non-scoring view)', () => {
    const shell = () => {
      const page = document.createElement('main');
      page.innerHTML =
        '<div data-daily-live></div><div data-daily-stats></div><div data-daily-notice hidden></div><section data-daily-plan></section><nav data-daily-nav></nav><section data-daily-unit></section>';
      return page;
    };
    const [U1, U2] = FIXTURE_UNITS.map((unit) => unit.id);
    const learned = (next: string) => ({ completedAt: '2026-12-01', lastReviewedAt: '2026-12-01', nextReviewAt: next, intervalIndex: 0, reviewCount: 1, lastOutcome: 'correct' });
    const record = JSON.stringify({
      version: 1,
      streak: { current: 1, best: 1, lastActiveDate: '2026-12-01', resumedAfterGap: false },
      units: { [U1]: learned('2026-12-02'), [U2]: learned('2026-12-09') },
    });
    const day = () => new Date(2026, 11, 2, 9, 0, 0);

    // A due review is closed-book: the question, no idea or example, focus on the question.
    const store = memoryStorage(record);
    const page = shell();
    document.body.appendChild(page);
    mountDailyPlayer(page, { pack: FIXTURE_PACK, storage: store.storage, now: day });
    expect(page.querySelector('[data-unit-view]')?.getAttribute('data-unit-view')).toBe('review');
    expect(page.querySelector('.dd-idea')).toBeNull();
    expect(page.querySelector("[data-check-dont-remember]")).not.toBeNull();

    // Another tab records this review first: answering here writes nothing and says so (R10).
    const otherTab = JSON.stringify({ ...JSON.parse(record), units: { ...JSON.parse(record).units, [U1]: { ...learned('2026-12-05'), lastReviewedAt: '2026-12-02', intervalIndex: 1, reviewCount: 2 } } });
    store.storage().setItem(DAILY_STORAGE_KEY, otherTab);
    const writes = store.writes.length;
    answer(page, true);
    expect(store.writes.length).toBe(writes);
    expect(store.raw()).toBe(otherTab);
    expect(store.stats()).toBeNull();
    expect(page.querySelector('.dd-result-text')?.textContent).toMatch(/^Another tab already saved this unit, so nothing was saved here/);
    expect(page.querySelector('.dd-result-text')?.textContent).not.toMatch(/Saved locally/);

    // A saved unit that is not due is practice: open-book, and neither key changes.
    page.querySelector<HTMLButtonElement>(`[data-unit-select="${U2}"]`)!.click();
    expect(page.querySelector('[data-unit-view]')?.getAttribute('data-unit-view')).toBe('practice');
    expect(page.querySelector('.dd-idea')).not.toBeNull();
    answer(page, false);
    expect(store.raw()).toBe(otherTab);
    expect(store.stats()).toBeNull();
    expect(page.querySelector('.dd-result-text')?.textContent).toBe('Practice only: this unit is not due until 2026-12-09, so nothing was saved.');
    expect(page.querySelector('[data-next-unit]')?.textContent ?? '').not.toMatch(/Retry/);

    // A saved closed-book review writes the record and starts the statistics; a reset clears both.
    const fresh = memoryStorage(record);
    const reviewPage = shell();
    document.body.appendChild(reviewPage);
    mountDailyPlayer(reviewPage, { pack: FIXTURE_PACK, storage: fresh.storage, now: day });
    answer(reviewPage, false);
    expect(JSON.parse(fresh.raw()!).units[U1]).toMatchObject({ lastReviewedAt: '2026-12-02', nextReviewAt: '2026-12-03', lastOutcome: 'missed', reviewCount: 2 });
    expect(JSON.parse(fresh.stats()!)).toMatchObject({ version: 1, since: '2026-12-02', firstTry: { '1-2': [0, 1] }, lapses: { [U1]: 1 } });
    expect(resetDailyState(fresh.storage).ok).toBe(true);
    expect([fresh.raw(), fresh.stats()]).toEqual([null, null]);

    // Reopening an answered unit resumes it: its first answer still counts and a later one is not
    // scored. A re-ask comes only after two other questions, opens with an empty live region, and a
    // reset made meanwhile in another tab leaves both keys empty.
    const shortPack: DailyPack = { ...FIXTURE_PACK, units: FIXTURE_UNITS.map((unit) => ({ ...unit, reviewMinutes: 1 })) };
    const [S1, S2, S3] = shortPack.units.map((unit) => unit.id);
    const visit = memoryStorage(JSON.stringify({ ...JSON.parse(record), units: { [S1]: learned('2026-12-02'), [S2]: learned('2026-12-02'), [S3]: learned('2026-12-02') } }));
    const visitPage = shell();
    document.body.appendChild(visitPage);
    mountDailyPlayer(visitPage, { pack: shortPack, storage: visit.storage, now: day });
    answer(visitPage, false);
    const afterMiss = visit.raw();
    visitPage.querySelector<HTMLButtonElement>(`[data-unit-select="${S2}"]`)!.click();
    visitPage.querySelector<HTMLButtonElement>(`[data-unit-select="${S1}"]`)!.click();
    expect(visitPage.querySelector('[data-unit-result]')?.getAttribute('data-unit-result')).toBe('missed');
    answer(visitPage, true);
    expect(visitPage.querySelector('[data-unit-result]')?.getAttribute('data-unit-result')).toBe('missed');
    expect(visit.raw()).toBe(afterMiss);
    for (const next of [S2, S3]) {
      expect(visitPage.querySelector('[data-next-reask]')).toBeNull();
      visitPage.querySelector<HTMLButtonElement>(`[data-unit-select="${next}"]`)!.click();
      answer(visitPage, true);
    }
    visitPage.querySelector<HTMLButtonElement>('[data-next-reask]')!.click();
    expect(visitPage.querySelector('[data-unit-view]')?.getAttribute('data-unit-view')).toBe('reask');
    expect(visitPage.querySelector('[data-daily-live]')?.textContent).toBe('');
    expect(resetDailyState(visit.storage).ok).toBe(true);
    answer(visitPage, true);
    expect([visit.raw(), visit.stats()]).toEqual([null, null]);

    // A re-ask's statistics belong to the review that queued it: after a reset and a relearn of the
    // same unit in another tab, answering the old re-ask leaves the statistics empty.
    const relearn = memoryStorage(JSON.stringify({ ...JSON.parse(record), units: { [S1]: learned('2026-12-02'), [S2]: learned('2026-12-02'), [S3]: learned('2026-12-02') } }));
    const relearnPage = shell();
    document.body.appendChild(relearnPage);
    mountDailyPlayer(relearnPage, { pack: shortPack, storage: relearn.storage, now: day });
    answer(relearnPage, false);
    for (const next of [S2, S3]) {
      relearnPage.querySelector<HTMLButtonElement>(`[data-unit-select="${next}"]`)!.click();
      answer(relearnPage, true);
    }
    relearnPage.querySelector<HTMLButtonElement>('[data-next-reask]')!.click();
    expect(resetDailyState(relearn.storage).ok).toBe(true);
    const relearned = JSON.stringify({ ...JSON.parse(record), units: { [S1]: { ...learned('2026-12-03'), completedAt: '2026-12-02', lastReviewedAt: '2026-12-02' } } });
    relearn.storage().setItem(DAILY_STORAGE_KEY, relearned);
    answer(relearnPage, true);
    expect([relearn.raw(), relearn.stats()]).toEqual([relearned, null]);

    // The same after a reset from an older tab, which keeps the statistics key: the relearned record
    // repeats the review count and date but not the completion date, so the statistics stay as they were.
    const olderTab = memoryStorage(JSON.stringify({ ...JSON.parse(record), units: { [S1]: learned('2026-12-02'), [S2]: learned('2026-12-02'), [S3]: learned('2026-12-02') } }));
    const olderPage = shell();
    document.body.appendChild(olderPage);
    mountDailyPlayer(olderPage, { pack: shortPack, storage: olderTab.storage, now: day });
    answer(olderPage, false);
    for (const next of [S2, S3]) {
      olderPage.querySelector<HTMLButtonElement>(`[data-unit-select="${next}"]`)!.click();
      answer(olderPage, true);
    }
    olderPage.querySelector<HTMLButtonElement>('[data-next-reask]')!.click();
    const statsBefore = olderTab.stats();
    expect(statsBefore).not.toBeNull();
    olderTab.storage().removeItem(DAILY_STORAGE_KEY);
    const replacement = JSON.stringify({ ...JSON.parse(record), units: { [S1]: { completedAt: '2026-12-02', lastReviewedAt: '2026-12-02', nextReviewAt: '2026-12-03', intervalIndex: 0, reviewCount: 2, lastOutcome: 'correct' } } });
    olderTab.storage().setItem(DAILY_STORAGE_KEY, replacement);
    answer(olderPage, true);
    expect([olderTab.raw(), olderTab.stats()]).toEqual([replacement, statsBefore]);

    // A re-ask button left open past midnight opens nothing the next day and counts nothing.
    let nightDay = new Date(2026, 11, 2, 23, 0, 0);
    const night = memoryStorage(JSON.stringify({ ...JSON.parse(record), units: { [S1]: learned('2026-12-02'), [S2]: learned('2026-12-02'), [S3]: learned('2026-12-02') } }));
    const nightPage = shell();
    document.body.appendChild(nightPage);
    mountDailyPlayer(nightPage, { pack: shortPack, storage: night.storage, now: () => nightDay });
    answer(nightPage, false);
    for (const next of [S2, S3]) {
      nightPage.querySelector<HTMLButtonElement>(`[data-unit-select="${next}"]`)!.click();
      answer(nightPage, true);
    }
    const nightStats = night.stats();
    nightDay = new Date(2026, 11, 3, 0, 30, 0);
    nightPage.querySelector<HTMLButtonElement>('[data-next-reask]')!.click();
    expect(nightPage.querySelector('[data-unit-view]')?.getAttribute('data-unit-view')).not.toBe('reask');
    expect(nightPage.querySelector('[data-next-reask]')).toBeNull();
    expect(night.stats()).toBe(nightStats);

    // A re-ask opened before midnight and answered after it is practice: the statistics stay as they were.
    let lateDay = new Date(2026, 11, 2, 23, 0, 0);
    const late2 = memoryStorage(JSON.stringify({ ...JSON.parse(record), units: { [S1]: learned('2026-12-02'), [S2]: learned('2026-12-02'), [S3]: learned('2026-12-02') } }));
    const latePage2 = shell();
    document.body.appendChild(latePage2);
    mountDailyPlayer(latePage2, { pack: shortPack, storage: late2.storage, now: () => lateDay });
    answer(latePage2, false);
    for (const next of [S2, S3]) {
      latePage2.querySelector<HTMLButtonElement>(`[data-unit-select="${next}"]`)!.click();
      answer(latePage2, true);
    }
    latePage2.querySelector<HTMLButtonElement>('[data-next-reask]')!.click();
    const lateStats = late2.stats();
    lateDay = new Date(2026, 11, 3, 0, 30, 0);
    answer(latePage2, true);
    expect(late2.stats()).toBe(lateStats);

    // The view follows the record as saved now: the selected due unit, reviewed meanwhile in
    // another tab, opens as practice; a unit practised yesterday and due today opens as a review.
    let clockDay = new Date(2026, 11, 2, 9, 0, 0);
    const views = memoryStorage(JSON.stringify({ ...JSON.parse(record), units: { [S1]: learned('2026-12-02'), [S2]: learned('2026-12-03') } }));
    const viewsPage = shell();
    document.body.appendChild(viewsPage);
    mountDailyPlayer(viewsPage, { pack: shortPack, storage: views.storage, now: () => clockDay });
    const viewOf = () => viewsPage.querySelector('[data-unit-view]')?.getAttribute('data-unit-view');
    expect(viewOf()).toBe('review');
    views.storage().setItem(DAILY_STORAGE_KEY, JSON.stringify({ ...JSON.parse(views.raw()!), units: { ...JSON.parse(views.raw()!).units, [S1]: { ...learned('2026-12-05'), lastReviewedAt: '2026-12-02', intervalIndex: 1, reviewCount: 2 } } }));
    viewsPage.querySelector<HTMLButtonElement>(`[data-unit-select="${S1}"]`)!.click();
    expect(viewOf()).toBe('practice');
    viewsPage.querySelector<HTMLButtonElement>(`[data-unit-select="${S2}"]`)!.click();
    expect(viewOf()).toBe('practice');
    answer(viewsPage, true);
    viewsPage.querySelector<HTMLButtonElement>(`[data-unit-select="${S3}"]`)!.click();
    clockDay = new Date(2026, 11, 3, 9, 0, 0);
    viewsPage.querySelector<HTMLButtonElement>(`[data-unit-select="${S2}"]`)!.click();
    expect(viewOf()).toBe('review');
    expect(viewsPage.querySelector('[data-unit-result]')).toBeNull();

    // A new unit learned through its re-ask shows that save when it is opened again.
    const tinyPack: DailyPack = { ...FIXTURE_PACK, units: FIXTURE_UNITS.map((unit) => ({ ...unit, reviewMinutes: 1, estimatedMinutes: 1 })) };
    const [T1, T2, T3] = tinyPack.units.map((unit) => unit.id);
    const learnStore = memoryStorage(null);
    const learnPage = shell();
    document.body.appendChild(learnPage);
    mountDailyPlayer(learnPage, { pack: tinyPack, storage: learnStore.storage, now: day });
    answer(learnPage, false);
    for (const next of [T2, T3]) {
      learnPage.querySelector<HTMLButtonElement>(`[data-unit-select="${next}"]`)!.click();
      answer(learnPage, true);
    }
    learnPage.querySelector<HTMLButtonElement>('[data-next-reask]')!.click();
    answer(learnPage, true);
    expect(JSON.parse(learnStore.raw()!).units[T1]).toMatchObject({ completedAt: '2026-12-02', nextReviewAt: '2026-12-03' });
    learnPage.querySelector<HTMLButtonElement>(`[data-unit-select="${T2}"]`)!.click();
    learnPage.querySelector<HTMLButtonElement>(`[data-unit-select="${T1}"]`)!.click();
    expect(learnPage.querySelector('[data-unit-saved]')?.getAttribute('data-unit-saved')).toBe('true');
    expect(learnPage.querySelector('.dd-result')?.classList.contains('dd-result-pass')).toBe(true);
    expect(learnPage.querySelector('.dd-result-text')?.textContent).toContain('2026-12-03');

    // Once the page showed its reading because the player was late, every view is practice.
    document.documentElement.dataset.ddGate = 'fallback';
    try {
      const late = memoryStorage(record);
      const latePage = shell();
      document.body.appendChild(latePage);
      mountDailyPlayer(latePage, { pack: FIXTURE_PACK, storage: late.storage, now: day });
      expect(latePage.querySelector('[data-unit-view]')?.getAttribute('data-unit-view')).toBe('practice');
      expect(latePage.querySelector('[data-late-start]')?.textContent).toMatch(/Reload for today's closed-book review/);
      answer(latePage, true);
      expect(late.raw()).toBe(record);
      expect(late.stats()).toBeNull();
      expect(document.documentElement.dataset.ddGate).toBe('late');
    } finally {
      delete document.documentElement.dataset.ddGate;
      document.body.replaceChildren();
    }
  });
});
