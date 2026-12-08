/**
 * Daily Dojo session planner: which unit to serve, what the next step is, whether it fits the
 * session budget, how a unit's answers score, and the order its options are shown in. Pure
 * functions over the pack's units and the saved record: no DOM and no storage. The player
 * (daily-player.ts) renders what this module decides and writes through daily-state.ts.
 */

import { dailyCheckGroups, type DailyCheck, type DailyUnit } from '../data/daily/types';
import {
  DAILY_SETTINGS,
  SESSION_BUDGET_MINUTES,
  isValidCalendarDate,
  type DailyProgressState,
  type DailySettings,
  type SessionOutcome,
} from './daily-state';

export interface DailyUnitSummary {
  id: string;
  number: number;
  title: string;
  estimatedMinutes: number;
  reviewMinutes: number;
}

export type SessionPlanMode = 'new' | 'review' | 'choice' | 'both' | 'caught-up';

export interface DailyRecommendation {
  mode: SessionPlanMode;
  today: string;
  budgetMinutes: number;
  dueUnits: DailyUnitSummary[];
  nextNewUnit: DailyUnitSummary | null;
  nextReviewMinutes: number;
  nextNewMinutes: number;
  combinedMinutes: number;
  nextScheduledDate: string | null;
}

/**
 * How the active unit is shown (#4417 design v4 §2):
 * - `first`: a unit with no saved record; open-book, and a right unit is saved as learned (R1);
 * - `review`: a saved unit that is due; closed-book, and the result is saved (R2, R4, R5);
 * - `practice`: a saved unit that is not due, or any unit once the page showed its reading
 *   fallback; open-book, and nothing is saved (R10);
 * - `reask`: one missed item asked again later in the visit, closed-book; never changes the
 *   schedule, except that it can complete a new unit (R7).
 */
export type UnitView = 'first' | 'review' | 'practice' | 'reask';

/** "I don't remember": a first answer that is a miss and names no option. */
export const DONT_REMEMBER = '#dont-remember';

/** The answers given so far to the active unit, and what its recorded result was. */
export interface ActiveUnitSession {
  unitId: string;
  view: UnitView;
  /** Local date the session was opened; an answered session is resumed only on that date. */
  date: string;
  /** Saved review count when this session opened, fixing its item choices through scoring. */
  reviewCount: number;
  /** In a re-ask, the queued miss it serves: its one item, and the entry it consumes. */
  reask: PendingReask | null;
  /** First submitted option per check (or DONT_REMEMBER): the only attempt that counts. */
  firstOption: Record<string, string>;
  /** Last submitted ("Check answer") option per check; its explanation is shown. */
  selectedOption: Record<string, string>;
  /** Chosen radio not yet submitted. Choosing never writes state. */
  pendingOption: Record<string, string>;
  /** Checks whose "Check answer" was pressed with nothing chosen. */
  promptedEmpty: Record<string, boolean>;
  /** Milliseconds from showing each check to its first answer, for the display-only statistics. */
  answerMs: Record<string, number>;
  /** When each check was first shown (a clock in milliseconds). */
  shownAt: Record<string, number>;
  /** First answers that missed, with the visit's answered-item count at each miss (rule R7). */
  misses: Array<{ checkId: string; answeredAtMiss: number }>;
  recorded: boolean;
  recordedOutcome: SessionOutcome | null;
  /** The saved due date after this session, or null when nothing was saved for the unit. */
  nextReviewAt: string | null;
  /** Why a finished session saved nothing, when it did not. */
  unsaved: 'practice' | 'other-tab' | 'missed-new' | 'not-applied' | null;
  /** A missed new unit that a right re-ask later saved as learned (rule R7). */
  learnedOnReask: boolean;
}

/** A step the learner can take next, with the seconds it would add to this visit. */
export interface NextStep {
  target: DailyUnitSummary;
  seconds: number;
  track: 'reask' | 'review' | 'new';
  /** For a re-ask, the queued miss it serves. */
  reask?: PendingReask;
}

/** A missed item waiting for its re-ask (rule R7). */
export interface PendingReask {
  unitId: string;
  checkId: string;
  /** Items answered in this visit when the miss happened; the gap is counted from here. */
  answeredAtMiss: number;
  /** The missed unit was new: a right re-ask can complete it. */
  newUnit: boolean;
  /** Local date of the miss: a re-ask is served only on that date. */
  date: string;
  /**
   * The saved review that queued this re-ask, as written (first completion, review count and
   * date). Its statistics count only while the saved record still shows that same review; a
   * reset and relearn gives the unit a new completion date. Null when nothing was saved.
   */
  savedReview: { completedAt: string; reviewCount: number; lastReviewedAt: string } | null;
}

export function createUnitSession(
  unitId: string,
  view: UnitView,
  date: string,
  reviewCount: number,
  reask: PendingReask | null = null,
): ActiveUnitSession {
  return {
    unitId,
    view,
    date,
    reviewCount,
    reask,
    firstOption: {},
    selectedOption: {},
    pendingOption: {},
    promptedEmpty: {},
    answerMs: {},
    shownAt: {},
    misses: [],
    recorded: false,
    recordedOutcome: null,
    nextReviewAt: null,
    unsaved: null,
    learnedOnReask: false,
  };
}

/** The view a unit opens in. Once the page has shown its reading fallback, every unit is practice. */
export function unitView(state: DailyProgressState, unitId: string, today: string, fallbackShown: boolean): UnitView {
  if (fallbackShown) return 'practice';
  if (!Object.hasOwn(state.units, unitId)) return 'first';
  return state.units[unitId].nextReviewAt <= today ? 'review' : 'practice';
}

/** Pick one item per group (R6), or repeat the exact missed item in a re-ask (R7). */
export function askedChecks(unit: Pick<DailyUnit, 'checks'>, session: Pick<ActiveUnitSession, 'view' | 'reviewCount' | 'reask'>): readonly DailyCheck[] {
  if (session.view === 'reask') return unit.checks.filter((check) => check.id === session.reask?.checkId);
  const index = session.view === 'review' ? session.reviewCount : 0;
  return dailyCheckGroups(unit.checks).map((group) => group[index % group.length]);
}

/**
 * Determine what to show the learner today.
 * When at least one review is due AND a new unit remains, and doing one due review
 * plus the next new unit would exceed the 5-minute budget, return mode='choice' so
 * the learner picks review or new instead of being overloaded.
 */
export function getDailyRecommendation(
  units: readonly DailyUnitSummary[],
  state: DailyProgressState,
  today: string,
  budgetMinutes: number = SESSION_BUDGET_MINUTES,
): DailyRecommendation {
  if (!isValidCalendarDate(today)) {
    throw new Error(`Invalid calendar date: ${today}`);
  }

  const dueUnits = units
    .filter((unit) => {
      const progress = Object.hasOwn(state.units, unit.id) ? state.units[unit.id] : undefined;
      return progress !== undefined && progress.nextReviewAt <= today;
    })
    .sort((a, b) => {
      const dueA = state.units[a.id].nextReviewAt;
      const dueB = state.units[b.id].nextReviewAt;
      if (dueA !== dueB) return dueA < dueB ? -1 : 1;
      return a.number - b.number;
    });

  const nextNewUnit = units.find((unit) => !Object.hasOwn(state.units, unit.id)) ?? null;

  const nextReviewMinutes = dueUnits.length > 0 ? dueUnits[0].reviewMinutes : 0;
  const nextNewMinutes = nextNewUnit ? nextNewUnit.estimatedMinutes : 0;
  const combinedMinutes = nextReviewMinutes + nextNewMinutes;

  let nextScheduledDate: string | null = null;
  for (const unit of units) {
    const progress = Object.hasOwn(state.units, unit.id) ? state.units[unit.id] : undefined;
    if (!progress || progress.nextReviewAt <= today) continue;
    if (nextScheduledDate === null || progress.nextReviewAt < nextScheduledDate) {
      nextScheduledDate = progress.nextReviewAt;
    }
  }

  let mode: SessionPlanMode;
  if (dueUnits.length > 0 && nextNewUnit !== null) {
    mode = combinedMinutes > budgetMinutes ? 'choice' : 'both';
  } else if (dueUnits.length > 0) {
    mode = 'review';
  } else if (nextNewUnit !== null) {
    mode = 'new';
  } else {
    mode = 'caught-up';
  }

  return {
    mode,
    today,
    budgetMinutes,
    dueUnits,
    nextNewUnit,
    nextReviewMinutes,
    nextNewMinutes,
    combinedMinutes,
    nextScheduledDate,
  };
}

/** The unit a pack page opens first: the oldest due review, else the next new unit, else unit 1. */
export function pickInitialUnitId(units: readonly DailyUnitSummary[], recommendation: DailyRecommendation): string {
  if (recommendation.mode === 'review' || recommendation.mode === 'both' || recommendation.mode === 'choice') {
    if (recommendation.dueUnits.length > 0) return recommendation.dueUnits[0].id;
  }
  if (recommendation.nextNewUnit) return recommendation.nextNewUnit.id;
  return units[0].id;
}

/** Whether a first answer (an option id or DONT_REMEMBER) is the check's correct option. */
export function isRightAnswer(check: DailyCheck, answer: string | undefined): boolean {
  return answer !== undefined && check.options.some((o) => o.id === answer && o.correct);
}

/**
 * The result once every asked check has a first answer: correct only when every first answer is
 * right. Null while a check is still unanswered.
 */
export function unitOutcome(checks: readonly DailyCheck[], firstOption: Readonly<Record<string, string>>): SessionOutcome | null {
  if (!checks.every((item) => Object.hasOwn(firstOption, item.id))) return null;
  return checks.every((item) => isRightAnswer(item, firstOption[item.id])) ? 'correct' : 'missed';
}

/** Minutes a recorded unit adds to this visit: a review of a saved unit is shorter than a first attempt. */
export function visitMinutes(unit: Pick<DailyUnit, 'id' | 'estimatedMinutes' | 'reviewMinutes'>, before: DailyProgressState): number {
  return Object.hasOwn(before.units, unit.id) ? unit.reviewMinutes : unit.estimatedMinutes;
}

const words = (text: string): number => text.split(/\s+/).filter(Boolean).length;

/**
 * Modelled seconds to answer one item (#4417 design §1.3): its stem, code, and options read at the set
 * reading speed, the decide time, and the correct option's explanation.
 */
export function itemSeconds(
  check: DailyCheck,
  settings: Pick<DailySettings, 'readingWordsPerMinute' | 'decideSeconds'> = DAILY_SETTINGS,
): number {
  const correct = check.options.find((o) => o.correct);
  const read = words(check.prompt) + words(check.code ?? '') +
    check.options.reduce((sum, o) => sum + words(o.label), 0) + (correct ? words(correct.explanation) : 0);
  return Math.round((read * 60) / settings.readingWordsPerMinute + settings.decideSeconds);
}

/** 32-bit FNV-1a of a string: the seed of an item's option order. */
function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * The order an item's options are shown in (rule R3): shuffled with a seed of (item id, local date,
 * attempt), so a reload on the same day shows the same order and a re-ask (attempt 1) may differ.
 * An item with `fixedOrder` keeps its authored order.
 */
export function optionOrder<T>(check: { id: string; options: readonly T[]; fixedOrder?: string }, today: string, attempt: number): T[] {
  const order = [...check.options];
  if (typeof check.fixedOrder === 'string') return order;
  let seed = fnv1a(`${check.id}\u0000${today}\u0000${attempt}`);
  const random = () => {
    // mulberry32
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/**
 * The first re-ask that may be served now (rule R7): missed today, at least `reaskGapItems` other items answered
 * since the miss, and its modelled cost still inside the session budget. Null when none fits; an
 * unserved re-ask carries over through the schedule (a missed review is already due tomorrow, and
 * a missed new unit stays new).
 */
export function servableReask(
  pending: readonly PendingReask[],
  answeredItems: number,
  secondsThisVisit: number,
  units: readonly DailyUnit[],
  today: string,
  settings: Pick<DailySettings, 'reaskGapItems' | 'budgetSeconds' | 'readingWordsPerMinute' | 'decideSeconds'> = DAILY_SETTINGS,
): NextStep | null {
  for (const entry of pending) {
    // A miss from an earlier day is already due again as a review: it is not re-asked.
    if (entry.date !== today) continue;
    if (answeredItems - entry.answeredAtMiss < settings.reaskGapItems) continue;
    const unit = units.find((u) => u.id === entry.unitId);
    const check = unit?.checks.find((c) => c.id === entry.checkId);
    if (!unit || !check) continue;
    const seconds = itemSeconds(check, settings);
    if (secondsThisVisit + seconds > settings.budgetSeconds) continue;
    return { target: unit, seconds, track: 'reask', reask: entry };
  }
  return null;
}

/**
 * The next step after the active unit's result: a re-ask that fits, else the next due review,
 * else the next new unit, never the active unit or a new unit missed in this visit (it waits for
 * its re-ask or comes back on a later visit). There is no immediate retry (rule R7).
 */
export function nextStepAfterResult(
  activeUnitId: string,
  recommendation: DailyRecommendation,
  units: readonly DailyUnitSummary[],
  state: DailyProgressState,
  skipNew: ReadonlySet<string>,
  reask: NextStep | null,
): NextStep | null {
  if (reask) return reask;
  const nextDue = recommendation.dueUnits.find((u) => u.id !== activeUnitId);
  if (nextDue) return { target: nextDue, seconds: nextDue.reviewMinutes * 60, track: 'review' };
  const nextNew = units.find((u) => u.id !== activeUnitId && !skipNew.has(u.id) && !Object.hasOwn(state.units, u.id));
  return nextNew ? { target: nextNew, seconds: nextNew.estimatedMinutes * 60, track: 'new' } : null;
}

/** Whether a step still fits this visit's session budget. */
export function stepFits(step: NextStep, secondsThisVisit: number, budgetSeconds: number = DAILY_SETTINGS.budgetSeconds): boolean {
  return secondsThisVisit + step.seconds <= budgetSeconds;
}
