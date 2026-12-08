/**
 * Daily Dojo session planner: which unit to serve, what the next step is, whether it fits the
 * session budget, and how a unit's answers score. Pure functions over the pack's units and the
 * saved record: no DOM and no storage. The player (daily-player.ts) renders what this module
 * decides and writes through daily-state.ts.
 */

import type { DailyUnit } from '../data/daily/types';
import {
  SESSION_BUDGET_MINUTES,
  isValidCalendarDate,
  type DailyProgressState,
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

/** The answers given so far to the active unit, and what its recorded result was. */
export interface ActiveUnitSession {
  unitId: string;
  /** First submitted option per check: the only attempt that counts. */
  firstOption: Record<string, string>;
  /** Last submitted ("Check answer") option per check; its explanation is shown. */
  selectedOption: Record<string, string>;
  /** Chosen radio not yet submitted. Choosing never writes state. */
  pendingOption: Record<string, string>;
  /** Checks whose "Check answer" was pressed with nothing chosen. */
  promptedEmpty: Record<string, boolean>;
  recorded: boolean;
  recordedOutcome: SessionOutcome | null;
  nextReviewAt: string | null;
}

/** A step the learner can take next, with the minutes it would add to this visit. */
export interface NextStep {
  target: DailyUnitSummary;
  minutes: number;
  track: 'retry' | 'review' | 'new';
}

export function createUnitSession(unitId: string): ActiveUnitSession {
  return {
    unitId,
    firstOption: {},
    selectedOption: {},
    pendingOption: {},
    promptedEmpty: {},
    recorded: false,
    recordedOutcome: null,
    nextReviewAt: null,
  };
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

/**
 * The unit's result once every check has a first answer: correct only when every first answer
 * is right. Null while a check is still unanswered.
 */
export function unitOutcome(unit: Pick<DailyUnit, 'checks'>, firstOption: Readonly<Record<string, string>>): SessionOutcome | null {
  if (!unit.checks.every((item) => Object.hasOwn(firstOption, item.id))) return null;
  const firstCorrect = unit.checks.every((item) => item.options.some((o) => o.id === firstOption[item.id] && o.correct));
  return firstCorrect ? 'correct' : 'missed';
}

/** Minutes a recorded unit adds to this visit: a review of a saved unit is shorter than a first attempt. */
export function visitMinutes(unit: Pick<DailyUnit, 'id' | 'estimatedMinutes' | 'reviewMinutes'>, before: DailyProgressState): number {
  return Object.hasOwn(before.units, unit.id) ? unit.reviewMinutes : unit.estimatedMinutes;
}

/**
 * The next step after the active unit's recorded result, in one order: Retry after a missed
 * first attempt (nothing saved, so no next review date), else the next due review, else the next
 * new unit (never the active unit).
 */
export function nextStepAfterResult(
  unit: DailyUnitSummary,
  recommendation: DailyRecommendation,
  nextReviewAt: string | null,
): NextStep | null {
  if (nextReviewAt === null) return { target: unit, minutes: unit.estimatedMinutes, track: 'retry' };
  const nextDue = recommendation.dueUnits.find((u) => u.id !== unit.id);
  if (nextDue) return { target: nextDue, minutes: nextDue.reviewMinutes, track: 'review' };
  if (recommendation.nextNewUnit && recommendation.nextNewUnit.id !== unit.id) {
    return { target: recommendation.nextNewUnit, minutes: recommendation.nextNewUnit.estimatedMinutes, track: 'new' };
  }
  return null;
}

/** Whether a step still fits this visit's session budget. */
export function stepFits(step: NextStep, minutesThisVisit: number, budgetMinutes: number = SESSION_BUDGET_MINUTES): boolean {
  return minutesThisVisit + step.minutes <= budgetMinutes;
}
