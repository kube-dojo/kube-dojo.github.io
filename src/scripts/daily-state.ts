/**
 * Daily Dojo browser-only state engine.
 *
 * Stores all progress in one localStorage key (`kubedojo-daily-v1`).
 * No cookies, accounts, server calls, or analytics.
 *
 * Follows Design Charter #7 (fail closed and say why): malformed storage or
 * invalid dates/unit IDs return typed errors and never silently clobber saved data.
 */

export const DAILY_STORAGE_KEY = 'kubedojo-daily-v1';
export const DAILY_STATE_VERSION = 1 as const;

/**
 * Highest `intervalIndex` a version-1 record can hold. This is part of the stored format, not a
 * setting: every parser since launch rejects a larger index, so rungs above it are stored at this
 * index and told apart by their gap (see rungOf).
 */
export const V1_MAX_INTERVAL_INDEX = 4;

/** The Daily Dojo's tunable values, in one place (design charter rule 1: settings, not constants). */
export interface DailySettings {
  /** Review interval in days for each rung of the ladder. */
  readonly ladderDays: readonly number[];
  /** Highest rung a correct review promotes to. A unit already above it keeps its rung. */
  readonly maxRung: number;
  /** Length of one day's practice session. */
  readonly budgetSeconds: number;
  /** Reading speed the session planner assumes for lesson text. */
  readonly readingWordsPerMinute: number;
  /** Seconds the planner allows to decide one item, on top of reading it. */
  readonly decideSeconds: number;
  /** Other items that must come between a missed item and its re-ask. */
  readonly reaskGapItems: number;
  /** A new unit is offered by default only while the due queue costs at most this. */
  readonly newUnitThrottleSeconds: number;
  /** How long the page waits for the player to start before showing the reading; null until measured. */
  readonly playerStartDeadlineMs: number | null;
}

/**
 * Daily Dojo settings (#4417 design v4, §7 card DD-1). Values the site uses today keep today's
 * values: the ladder up to 30 days and the 5-minute budget. `maxRung` stays 4 (30 days) until card
 * DD-7 ships an approved rule that keeps 60- and 120-day due dates safe from tabs loaded before
 * this change (design §5.1). The other values are named for later cards and read by nothing yet:
 * reading speed and decide time (planner, DD-6), re-ask gap (DD-3), new-unit throttle (DD-6), and
 * the player start deadline, which DD-3 sets from a measurement.
 */
export const DAILY_SETTINGS: DailySettings = Object.freeze({
  ladderDays: Object.freeze([1, 3, 7, 14, 30, 60, 120]),
  maxRung: 4,
  budgetSeconds: 300,
  readingWordsPerMinute: 150,
  decideSeconds: 8,
  reaskGapItems: 2,
  newUnitThrottleSeconds: 180,
  playerStartDeadlineMs: null,
});

/** The intervals a learner can reach today: rungs 0 to maxRung. */
export const REVIEW_INTERVALS_DAYS: readonly number[] = DAILY_SETTINGS.ladderDays.slice(0, DAILY_SETTINGS.maxRung + 1);
export const SESSION_BUDGET_MINUTES = DAILY_SETTINGS.budgetSeconds / 60;

export type SessionOutcome = 'correct' | 'missed';

export interface UnitProgress {
  completedAt: string;
  lastReviewedAt: string;
  nextReviewAt: string;
  intervalIndex: number;
  reviewCount: number;
  lastOutcome: SessionOutcome;
}

export interface StreakState {
  current: number;
  best: number;
  lastActiveDate: string | null;
  resumedAfterGap: boolean;
}

export interface DailyProgressState {
  version: typeof DAILY_STATE_VERSION;
  streak: StreakState;
  units: Record<string, UnitProgress>;
}

export type DailyStorage = () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export type DailyStateResult =
  | { ok: true; state: DailyProgressState }
  | {
      ok: false;
      reason: 'unavailable' | 'invalid' | 'write' | 'unknown-unit' | 'invalid-date';
      detail: string;
      raw?: string;
    };

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function formatLocalDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidCalendarDate(value: string): boolean {
  if (typeof value !== 'string') return false;
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

function toUtcDayNumber(dateStr: string): number {
  const match = DATE_RE.exec(dateStr);
  if (!match) throw new Error(`Invalid calendar date: ${dateStr}`);
  const ms = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Math.floor(ms / 86_400_000);
}

export function addDays(dateStr: string, days: number): string {
  if (!isValidCalendarDate(dateStr)) {
    throw new Error(`Invalid calendar date: ${dateStr}`);
  }
  if (!Number.isInteger(days)) {
    throw new Error(`Day offset must be an integer: ${days}`);
  }
  const match = DATE_RE.exec(dateStr)!;
  const next = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days));
  const y = next.getUTCFullYear();
  const m = String(next.getUTCMonth() + 1).padStart(2, '0');
  const d = String(next.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysBetween(fromDate: string, toDate: string): number {
  if (!isValidCalendarDate(fromDate) || !isValidCalendarDate(toDate)) {
    throw new Error(`Invalid calendar date range: ${fromDate} -> ${toDate}`);
  }
  return toUtcDayNumber(toDate) - toUtcDayNumber(fromDate);
}

export function createEmptyState(): DailyProgressState {
  return {
    version: DAILY_STATE_VERSION,
    streak: {
      current: 0,
      best: 0,
      lastActiveDate: null,
      resumedAfterGap: false,
    },
    units: {},
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseDailyState(raw: string | null): DailyStateResult {
  if (raw === null) {
    return { ok: true, state: createEmptyState() };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reason: 'invalid', detail: 'Saved progress is not valid JSON.', raw };
  }
  if (!isPlainObject(parsed)) {
    return { ok: false, reason: 'invalid', detail: 'Saved progress must be a JSON object.', raw };
  }
  if (parsed.version !== DAILY_STATE_VERSION) {
    return {
      ok: false,
      reason: 'invalid',
      detail: `Unsupported daily state version: ${String(parsed.version)}.`,
      raw,
    };
  }
  if (!isPlainObject(parsed.streak) || !isPlainObject(parsed.units)) {
    return { ok: false, reason: 'invalid', detail: 'Saved progress is missing streak or units.', raw };
  }

  const streakRaw = parsed.streak;
  if (
    typeof streakRaw.current !== 'number' ||
    !Number.isInteger(streakRaw.current) ||
    streakRaw.current < 0 ||
    typeof streakRaw.best !== 'number' ||
    !Number.isInteger(streakRaw.best) ||
    streakRaw.best < 0 ||
    streakRaw.best < streakRaw.current
  ) {
    return { ok: false, reason: 'invalid', detail: 'Saved streak counts are invalid.', raw };
  }
  if (
    streakRaw.lastActiveDate !== null &&
    (typeof streakRaw.lastActiveDate !== 'string' || !isValidCalendarDate(streakRaw.lastActiveDate))
  ) {
    return { ok: false, reason: 'invalid', detail: 'Saved streak date is invalid.', raw };
  }
  if (typeof streakRaw.resumedAfterGap !== 'boolean') {
    return { ok: false, reason: 'invalid', detail: 'Saved streak resume flag is invalid.', raw };
  }

  const units: Record<string, UnitProgress> = {};
  for (const [unitId, entry] of Object.entries(parsed.units)) {
    if (!isPlainObject(entry)) {
      return { ok: false, reason: 'invalid', detail: `Unit progress entry "${unitId}" must be an object.`, raw };
    }
    if (
      typeof entry.completedAt !== 'string' ||
      !isValidCalendarDate(entry.completedAt) ||
      typeof entry.lastReviewedAt !== 'string' ||
      !isValidCalendarDate(entry.lastReviewedAt) ||
      typeof entry.nextReviewAt !== 'string' ||
      !isValidCalendarDate(entry.nextReviewAt)
    ) {
      return { ok: false, reason: 'invalid', detail: `Unit "${unitId}" contains an invalid date.`, raw };
    }
    if (
      typeof entry.intervalIndex !== 'number' ||
      !Number.isInteger(entry.intervalIndex) ||
      entry.intervalIndex < 0 ||
      entry.intervalIndex > V1_MAX_INTERVAL_INDEX
    ) {
      return { ok: false, reason: 'invalid', detail: `Unit "${unitId}" has an out-of-range interval index.`, raw };
    }
    if (
      typeof entry.reviewCount !== 'number' ||
      !Number.isInteger(entry.reviewCount) ||
      entry.reviewCount < 1
    ) {
      return { ok: false, reason: 'invalid', detail: `Unit "${unitId}" has an invalid review count.`, raw };
    }
    if (entry.lastOutcome !== 'correct' && entry.lastOutcome !== 'missed') {
      return { ok: false, reason: 'invalid', detail: `Unit "${unitId}" has an invalid outcome.`, raw };
    }
    units[unitId] = {
      completedAt: entry.completedAt,
      lastReviewedAt: entry.lastReviewedAt,
      nextReviewAt: entry.nextReviewAt,
      intervalIndex: entry.intervalIndex,
      reviewCount: entry.reviewCount,
      lastOutcome: entry.lastOutcome,
    };
  }

  return {
    ok: true,
    state: {
      version: DAILY_STATE_VERSION,
      streak: {
        current: streakRaw.current,
        best: streakRaw.best,
        lastActiveDate: streakRaw.lastActiveDate,
        resumedAfterGap: streakRaw.resumedAfterGap,
      },
      units,
    },
  };
}

export function readDailyState(storage: DailyStorage): DailyStateResult {
  let raw: string | null;
  try {
    raw = storage().getItem(DAILY_STORAGE_KEY);
  } catch {
    return {
      ok: false,
      reason: 'unavailable',
      detail: 'Browser storage is unavailable in this session.',
    };
  }
  return parseDailyState(raw);
}

export function writeDailyState(storage: DailyStorage, state: DailyProgressState): DailyStateResult {
  try {
    storage().setItem(DAILY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    return {
      ok: false,
      reason: 'write',
      detail: 'Could not save progress to browser localStorage.',
    };
  }
  return { ok: true, state };
}

export function resetDailyState(storage: DailyStorage): DailyStateResult {
  try {
    storage().removeItem(DAILY_STORAGE_KEY);
  } catch {
    return {
      ok: false,
      reason: 'write',
      detail: 'Could not clear browser localStorage.',
    };
  }
  return { ok: true, state: createEmptyState() };
}

/**
 * A saved unit's rung on the review ladder. Rungs up to V1_MAX_INTERVAL_INDEX are the stored
 * index. Higher rungs are stored at that index with the higher rung's interval between the last
 * review and the due date; any other interval there reads as V1_MAX_INTERVAL_INDEX, which only
 * ever schedules the unit sooner.
 */
export function rungOf(
  progress: Pick<UnitProgress, 'intervalIndex' | 'lastReviewedAt' | 'nextReviewAt'>,
  settings: Pick<DailySettings, 'ladderDays'> = DAILY_SETTINGS,
): number {
  if (progress.intervalIndex < V1_MAX_INTERVAL_INDEX) return progress.intervalIndex;
  const gap = daysBetween(progress.lastReviewedAt, progress.nextReviewAt);
  for (let rung = settings.ladderDays.length - 1; rung > V1_MAX_INTERVAL_INDEX; rung -= 1) {
    if (gap === settings.ladderDays[rung]) return rung;
  }
  return V1_MAX_INTERVAL_INDEX;
}

/**
 * Pure transition: update completion, gentle streak, and next due date.
 * - First correct session: completes the unit and schedules a review for tomorrow (rung 0).
 * - Review answered correctly: moves up one rung, never above `maxRung`; a unit already at or
 *   above `maxRung` keeps its rung, so a correct review never lowers it (rule S-6).
 * - Missed review: resets the unit to rung 0 (due tomorrow) without updating the streak.
 * - Missed first session: leaves all progress intact.
 * - A unit above V1_MAX_INTERVAL_INDEX that is not due yet is left exactly as saved, whatever the
 *   answer, so an earned long interval is never cut short (rule S-7).
 * With `maxRung` 4 this writes exactly what the transition before #4417 wrote on every record
 * that transition could produce.
 */
export function applyUnitSession(
  state: DailyProgressState,
  unitId: string,
  outcome: SessionOutcome,
  today: string,
  validUnitIds: ReadonlySet<string>,
  settings: Pick<DailySettings, 'ladderDays' | 'maxRung'> = DAILY_SETTINGS,
): DailyStateResult {
  if (!validUnitIds.has(unitId)) {
    return { ok: false, reason: 'unknown-unit', detail: `Unknown daily unit: ${unitId}` };
  }
  if (!isValidCalendarDate(today)) {
    return { ok: false, reason: 'invalid-date', detail: `Invalid calendar date: ${today}` };
  }

  const existing = Object.hasOwn(state.units, unitId) ? state.units[unitId] : undefined;
  if (outcome === 'missed' && !existing) return { ok: true, state };
  const currentRung = existing ? rungOf(existing, settings) : null;
  if (existing && currentRung !== null && currentRung > V1_MAX_INTERVAL_INDEX && existing.nextReviewAt > today) {
    return { ok: true, state };
  }

  let nextStreak = state.streak;
  if (outcome === 'correct') {
    const gap = state.streak.lastActiveDate === null ? null : daysBetween(state.streak.lastActiveDate, today);
    if (gap === null || gap > 0) {
      const current = gap === 1 ? state.streak.current + 1 : 1;
      nextStreak = {
        current,
        best: Math.max(state.streak.best, current),
        lastActiveDate: today,
        resumedAfterGap: gap !== null && gap > 1,
      };
    }
  }

  let nextRung = 0;
  if (currentRung !== null && outcome === 'correct') {
    nextRung = currentRung >= settings.maxRung ? currentRung : currentRung + 1;
  }
  const nextUnit: UnitProgress = {
    completedAt: existing ? existing.completedAt : today,
    lastReviewedAt: today,
    nextReviewAt: addDays(today, settings.ladderDays[nextRung]),
    intervalIndex: Math.min(nextRung, V1_MAX_INTERVAL_INDEX),
    reviewCount: existing ? existing.reviewCount + 1 : 1,
    lastOutcome: outcome,
  };

  return {
    ok: true,
    state: {
      version: DAILY_STATE_VERSION,
      streak: nextStreak,
      units: {
        ...state.units,
        [unitId]: nextUnit,
      },
    },
  };
}

export function recordUnitSession(
  storage: DailyStorage,
  unitId: string,
  outcome: SessionOutcome,
  today: string,
  validUnitIds: ReadonlySet<string>,
): DailyStateResult {
  const current = readDailyState(storage);
  if (!current.ok) return current;
  const updated = applyUnitSession(current.state, unitId, outcome, today, validUnitIds);
  if (!updated.ok || updated.state === current.state) return updated;
  return writeDailyState(storage, updated.state);
}
