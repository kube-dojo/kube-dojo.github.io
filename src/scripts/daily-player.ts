/**
 * Daily Dojo interactive client player: the renderer. What to serve next and how answers score
 * come from daily-session.ts; saved progress and the schedule from daily-state.ts.
 *
 * Runs on one pack page, /daily/<pack-id>/, using safe DOM APIs (no innerHTML with dynamic
 * content) and persists state strictly to localStorage (progress in 'kubedojo-daily-v1',
 * display-only statistics in 'kubedojo-daily-stats-v1') with zero network requests. The page
 * inlines only its own pack as JSON ([data-daily-pack]); this module never imports the pack
 * registry, so no other pack's lessons reach the browser. Progress is keyed by unit id, so each
 * pack's units are tracked independently while the streak is shared.
 *
 * Retrieval first, reading second (#4417 design v4, card DD-3):
 * - a new unit is open-book: its idea and worked example, then its questions (R1);
 * - a due review is closed-book: one question at a time with no idea or example. In a unit with
 *   two or more questions, each answer gets only its verdict until the last one is answered; then
 *   every question's full feedback shows, followed by the idea (open after a miss, folded after a
 *   right unit) (R2, R4, R5);
 * - a saved unit that is not due is practice: shown open-book, and nothing is saved (R10, judged
 *   on the record re-read at write time);
 * - a missed question is asked again later in the visit when two other questions come between and
 *   it fits the budget; it never changes the schedule (R7). There is no immediate retry;
 * - options are shuffled with a seed of (item, local date, attempt), so a reload keeps the order (R3).
 *
 * Until the player has rendered its view, the page's inline head script (layouts/DailyDojo.astro)
 * hides the static reading; if the player fails or is late, that script shows the reading with a
 * notice, and a player that starts afterwards treats the page view as practice. Every render is
 * built off the page and committed in one step, so a render that fails leaves the static reading.
 *
 * Answers use native radios plus an explicit "Check answer" button: choosing an answer never
 * records anything, and only the first checked answer per check counts. Checking another answer
 * after the full feedback shows that answer's explanation, marked "Not scored".
 * Feedback is announced through the page's persistent live region ([data-daily-live]).
 */

import { DONE_FOR_TODAY_ROUTE, confirmReset, displayStreak } from './daily-hub';
import {
  DAILY_FEATURE_NAME,
  type DailyCheck,
  type DailyCheckOption,
  type DailyPack,
  type DailyUnit,
} from '../data/daily/types';
import {
  DAILY_SETTINGS,
  DAILY_STORAGE_KEY,
  SESSION_BUDGET_MINUTES,
  applyScoredSession,
  createEmptyState,
  daysBetween,
  discardStatsWithoutRecord,
  formatLocalDate,
  isUnitDue,
  readDailyState,
  recordStatsEvent,
  resetDailyState,
  writeDailyState,
  type DailyProgressState,
  type DailyStorage,
  type SessionOutcome,
} from './daily-state';
import {
  DONT_REMEMBER,
  askedChecks,
  createUnitSession,
  getDailyRecommendation,
  isRightAnswer,
  itemSeconds,
  nextStepAfterResult,
  optionOrder,
  pickInitialUnitId,
  servableReask,
  stepFits,
  unitOutcome,
  unitView,
  visitMinutes,
  type DailyRecommendation,
  type DailyUnitSummary,
  type NextStep,
  type PendingReask,
  type ActiveUnitSession,
  type UnitView,
} from './daily-session';

export interface MountDailyPlayerOptions {
  /** The page's pack; the page script reads it from [data-daily-pack]. */
  pack: DailyPack;
  storage?: DailyStorage;
  now?: () => Date;
}

/** Marks the explanation of an answer checked after the first one for the same check. */
const NOT_SCORED = 'Not scored: only your first answer counts.';

/**
 * The page's reading gate, on <html data-dd-gate>: the inline head script sets "pending" on pack
 * pages and "fallback" when the player does not decide the view in time; the player sets
 * "decided", or "late" when it starts after the fallback.
 */
const GATE_ATTRIBUTE = 'ddGate';

/** "1 minute", and "N minutes" for every other count, including 0. */
function formatMinutes(count: number): string {
  return `${count} ${count === 1 ? 'minute' : 'minutes'}`;
}

/** Whole minutes for a step label, at least 1. */
const stepMinutes = (seconds: number): number => Math.max(1, Math.round(seconds / 60));

/** Attributes that identify a focusable control across a re-render. */
const FOCUS_KEYS = [
  'data-check-option',
  'data-check-submit',
  'data-check-dont-remember',
  'data-unit-select',
  'data-plan-action',
  'data-next-unit',
  'data-reset-storage',
] as const;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function defaultStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  return window.localStorage;
}

/**
 * Verdict ("Correct." or "Not quite.") and the rest of an option's explanation, so the verdict is
 * stated once: most correct-option explanations already open with "Correct.".
 */
function splitVerdict(option: DailyCheckOption): { verdict: string; detail: string } {
  const verdict = option.correct ? 'Correct.' : 'Not quite.';
  const detail = option.explanation.startsWith(verdict)
    ? option.explanation.slice(verdict.length).trimStart()
    : option.explanation;
  return { verdict, detail };
}

/** The verdict alone, for an answer whose full feedback waits for the unit's last question (R4). */
function verdictOnly(check: DailyCheck, answer: string): string {
  if (answer === DONT_REMEMBER) return 'Marked as missed.';
  return isRightAnswer(check, answer) ? 'Correct.' : 'Not quite.';
}

/** Same-site link to a module section: every path segment and the anchor are URI-encoded. */
function moduleSectionHref(modulePath: string, anchor: string): string {
  const segments = modulePath.split('/').filter(Boolean).map(encodeURIComponent);
  return `/${segments.join('/')}/#${encodeURIComponent(anchor)}`;
}

/** An external lab or documentation link: https only, returned URI-encoded; otherwise null. */
function httpsHref(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  try {
    // decodeURI then encodeURI leaves a well-formed URL unchanged and guarantees encoded output.
    return encodeURI(decodeURI(url.href));
  } catch {
    return null;
  }
}

export interface ResolvedLabLink {
  href: string;
  external: boolean;
  kicker: string;
  main: string;
}

/**
 * Resolve a unit's lab link for both SSR and the client player:
 * - Leading-'/' same-site path (rejecting protocol-relative // and /\) renders a same-tab exercise card.
 * - https:// URL renders an external Killercoda card.
 * - Empty or invalid values return null (fail closed; no card rendered).
 */
export function resolveLabLink(raw: string, labId: string): ResolvedLabLink | null {
  const label = labId.trim();
  if (!raw || !label) return null;
  if (raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/\\')) {
    try {
      const parsed = new URL(raw, 'https://same-site.invalid');
      if (parsed.origin !== 'https://same-site.invalid' || !parsed.pathname.startsWith('/') || parsed.pathname.startsWith('//')) {
        return null;
      }
      return {
        href: encodeURI(decodeURI(`${parsed.pathname}${parsed.search}${parsed.hash}`)),
        external: false,
        kicker: 'Hands-on exercise',
        main: `${label} →`,
      };
    } catch {
      return null;
    }
  }
  const href = httpsHref(raw);
  if (!href) return null;
  return { href, external: true, kicker: 'Hands-on Killercoda lab', main: `Launch ${label} ↗` };
}

/** Where focus goes after a render. */
type FocusMove = { kind: 'restore' } | { kind: 'lesson' } | { kind: 'feedback'; checkId: string };

export function mountDailyPlayer(
  root: HTMLElement,
  options: MountDailyPlayerOptions,
): { destroy: () => void } {
  const pack = options.pack;
  const storage = options.storage ?? defaultStorage;
  const now = options.now ?? (() => new Date());
  const validUnitIds = new Set(pack.units.map((unit) => unit.id));
  const doc = root.ownerDocument;
  const gate = doc.documentElement.dataset;

  const statsEl = root.querySelector<HTMLElement>('[data-daily-stats]');
  const noticeEl = root.querySelector<HTMLElement>('[data-daily-notice]');
  const planEl = root.querySelector<HTMLElement>('[data-daily-plan]');
  const navEl = root.querySelector<HTMLElement>('[data-daily-nav]');
  const unitEl = root.querySelector<HTMLElement>('[data-daily-unit]');
  // Persistent polite live region (static in the page, never rebuilt), so answer feedback is announced.
  const liveEl = root.querySelector<HTMLElement>('[data-daily-live]');
  // Unit list disclosure, after the lesson: open beside it on wide screens, closed below it on phones.
  const unitsEl = root.querySelector<HTMLDetailsElement>('details[data-daily-units]');
  const unitsSummaryEl = unitsEl?.querySelector<HTMLElement>('summary') ?? null;
  const view = doc.defaultView;
  if (unitsEl && typeof view?.matchMedia === 'function') {
    const wide = view.matchMedia('(min-width: 56rem)');
    unitsEl.open = wide.matches;
    wide.addEventListener?.('change', (event) => {
      if (event.matches) unitsEl.open = true;
    });
  }

  if (!statsEl || !noticeEl || !planEl || !navEl || !unitEl) {
    return { destroy: () => {} };
  }

  // The page already showed its reading because this player was late or failed: this page view
  // is practice only, since the learner may have read the answers (design v4 card DD-3).
  const lateStart = gate[GATE_ATTRIBUTE] === 'fallback';

  let storageBlockedReason: 'invalid' | 'unavailable' | 'write' | null = null;
  let storageBlockedDetail: string | null = null;
  let state: DailyProgressState = createEmptyState();

  function loadState(): void {
    const res = readDailyState(storage);
    if (res.ok) {
      state = res.state;
      storageBlockedReason = null;
      storageBlockedDetail = null;
    } else {
      state = createEmptyState();
      storageBlockedReason = res.reason === 'invalid' ? 'invalid' : 'unavailable';
      storageBlockedDetail = res.detail;
    }
  }

  loadState();

  function getToday(): string {
    return formatLocalDate(now());
  }

  const initialToday = getToday();
  const initialRec = getDailyRecommendation(pack.units, state, initialToday, SESSION_BUDGET_MINUTES);
  let activeUnitId = pickInitialUnitId(pack.units, initialRec);
  let chosenPlanTrack: 'review' | 'new' | null = null;
  let session = createUnitSession(
    activeUnitId, unitView(state, activeUnitId, initialToday, lateStart), initialToday, savedReviewCount(activeUnitId),
  );
  /** Seconds of units and re-asks finished during this visit; the session budget compares against it. */
  let secondsThisVisit = 0;
  /** First answers given in this visit, re-asks included: the re-ask gap is counted in these. */
  let answeredItems = 0;
  /** Missed items waiting for their re-ask, and the items already re-asked (at most once each). */
  let pendingReasks: PendingReask[] = [];
  const reasked = new Set<string>();
  /** New units missed in this visit: checks still needing a right re-ask, and units whose re-ask failed. */
  const missedNew = new Map<string, Set<string>>();
  const failedNew = new Set<string>();
  /**
   * Each unit's session in this visit. A unit opened again resumes its answers, so a first answer
   * keeps counting (R8), a missed unit is not answered afresh (no immediate retry, R7) and an item
   * counts once toward the re-ask gap.
   */
  const sessions = new Map<string, ActiveUnitSession>([[session.unitId, session]]);

  const clock = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  function findUnit(unitId: string): DailyUnit {
    return pack.units.find((u) => u.id === unitId) ?? pack.units[0];
  }

  function announce(message: string): void {
    if (!liveEl) return;
    // Re-announce an identical message by changing the text node.
    liveEl.textContent = liveEl.textContent === message ? `${message} ` : message;
  }

  function prefersReducedMotion(): boolean {
    return typeof view?.matchMedia !== 'function' || view.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function scrollToLesson(): void {
    const heading = unitEl!.querySelector<HTMLElement>('.dd-lesson-title');
    if (heading && typeof heading.scrollIntoView === 'function') {
      heading.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }
  }

  /**
   * Focus where a newly opened unit starts: the first unanswered question of a closed-book view,
   * otherwise the lesson heading; the lesson heading is brought to the top (below the sticky header).
   */
  function focusLesson(): void {
    const target =
      session.view === 'review' || session.view === 'reask'
        ? unitEl!.querySelector<HTMLElement>('[data-check-question]')
        : unitEl!.querySelector<HTMLElement>('.dd-lesson-title');
    target?.focus({ preventScroll: true });
    scrollToLesson();
  }

  function captureFocus(): { attr: string; value: string } | null {
    const active = doc.activeElement;
    if (!active || !root.contains(active)) return null;
    for (const attr of FOCUS_KEYS) {
      const value = active.getAttribute(attr);
      if (value !== null) return { attr, value };
    }
    return null;
  }

  function restoreFocus(key: { attr: string; value: string }): void {
    for (const node of root.querySelectorAll<HTMLElement>(`[${key.attr}]`)) {
      if (node.getAttribute(key.attr) === key.value) {
        node.focus({ preventScroll: true });
        return;
      }
    }
    // The focused control is gone (for example a reset button): fall back to the lesson heading.
    unitEl!.querySelector<HTMLElement>('.dd-lesson-title')?.focus({ preventScroll: true });
  }

  /**
   * Open a unit and jump to its lesson. A unit answered earlier today resumes its answers. Any
   * other open re-reads saved progress and takes the view the record gives now (R10), keeping an
   * unanswered session (and the answers chosen in it) only while that view is unchanged.
   */
  function openUnit(unitId: string, track: 'review' | 'new' | null = null): void {
    chosenPlanTrack = track;
    const today = getToday();
    const current = unitId === activeUnitId && session.view !== 'reask' ? session : sessions.get(unitId);
    const sameDay = current !== undefined && current.date === today;
    if (sameDay && Object.keys(current.firstOption).length > 0) {
      resume(current);
    } else {
      refreshState();
      const viewNow = unitView(state, unitId, today, lateStart);
      if (sameDay && current.view === viewNow) resume(current);
      else startSession(unitId, viewNow);
    }
    render({ kind: 'lesson' });
  }

  function resume(kept: ActiveUnitSession): void {
    if (kept === session) return;
    activeUnitId = kept.unitId;
    session = kept;
    clearLive();
  }

  /**
   * Ask one queued miss again (rule R7): closed-book, and its own option order (attempt 1). A
   * button left open past the day of the miss, or for a re-ask already taken, opens nothing.
   */
  function openReask(entry: PendingReask): void {
    chosenPlanTrack = null;
    if (!reaskStillServable(entry)) {
      announce('That question is no longer offered for today.');
      render();
      return;
    }
    startSession(entry.unitId, 'reask', entry);
    render({ kind: 'lesson' });
  }

  /** A queued re-ask counts only while it is still queued and its miss was today. */
  function reaskStillServable(entry: PendingReask): boolean {
    return pendingReasks.includes(entry) && entry.date === getToday();
  }

  function startSession(unitId: string, unitViewMode: UnitView, reask: PendingReask | null = null): void {
    activeUnitId = unitId;
    session = createUnitSession(unitId, unitViewMode, getToday(), savedReviewCount(unitId), reask);
    if (unitViewMode !== 'reask') sessions.set(unitId, session);
    clearLive();
  }

  function savedReviewCount(unitId: string): number {
    return Object.hasOwn(state.units, unitId) ? state.units[unitId].reviewCount : 0;
  }

  /** A new question session never inherits the previous one's announcement (it may hold an answer). */
  function clearLive(): void {
    if (liveEl) liveEl.textContent = '';
  }

  /** Re-read saved progress; a record this tab cannot read is reported when it next writes. */
  function refreshState(): void {
    if (storageBlockedReason !== null) return;
    const fresh = readDailyState(storage);
    if (fresh.ok) state = fresh.state;
  }

  /** Answer the active unit's check with an option id, or with DONT_REMEMBER. */
  function answerCheck(unit: DailyUnit, check: DailyCheck, answer: string): void {
    const checks = askedChecks(unit, session);
    const firstAnswer = !Object.hasOwn(session.firstOption, check.id);
    if (firstAnswer) {
      session.firstOption[check.id] = answer;
      answeredItems += 1;
      if (Object.hasOwn(session.shownAt, check.id)) session.answerMs[check.id] = Math.max(0, clock() - session.shownAt[check.id]);
      if (!isRightAnswer(check, answer) && (session.view === 'first' || session.view === 'review')) {
        session.misses.push({ checkId: check.id, answeredAtMiss: answeredItems });
      }
    } else if (!fullFeedbackShown(checks)) {
      // Locked until the unit's last question is answered (R4): nothing to do.
      return;
    }
    session.selectedOption[check.id] = answer;

    const wasFinished = session.recorded;
    const outcome = unitOutcome(checks, session.firstOption);
    if (outcome !== null && !session.recorded) finishSession(unit, checks, outcome);

    if (session.view === 'review' && !fullFeedbackShown(checks)) {
      // Only the verdict until the last question: no option, explanation or idea text (R4).
      announce(`${verdictOnly(check, answer)} Answer the next question.`);
    } else {
      const message = fullFeedbackText(check, answer, session.firstOption[check.id] === answer);
      announce(!wasFinished && session.recorded ? `${message} ${resultSummary()}` : message);
    }
    render({ kind: 'feedback', checkId: check.id });
  }

  /** Whether the asked checks' full feedback is on screen: always outside a review, else once all are answered. */
  function fullFeedbackShown(checks: readonly DailyCheck[]): boolean {
    return session.view !== 'review' || checks.every((c) => Object.hasOwn(session.firstOption, c.id));
  }

  /** The chosen answer's verdict and explanation and, after a miss, the right answer (R4). */
  function fullFeedbackText(check: DailyCheck, answer: string, scored: boolean): string {
    const right = check.options.find((o) => o.correct);
    const chosen = check.options.find((o) => o.id === answer);
    const parts: string[] = [];
    if (chosen) {
      const { verdict, detail } = splitVerdict(chosen);
      parts.push(`${verdict} ${detail}`);
    } else {
      parts.push('Marked as missed.');
    }
    if (right && (!chosen || !chosen.correct)) parts.push(`The right answer: ${right.label}. ${splitVerdict(right).detail}`);
    if (!scored) parts.push(NOT_SCORED);
    return parts.join(' ');
  }

  /**
   * Record the active session once every asked check has a first answer. A new unit and a due
   * review are written through applyScoredSession on a fresh read (rules S-1, R10); practice and
   * re-asks never change the schedule, except a re-ask that completes a missed new unit (R7).
   */
  function finishSession(unit: DailyUnit, checks: readonly DailyCheck[], outcome: SessionOutcome): void {
    const today = getToday();
    session.recorded = true;
    session.recordedOutcome = outcome;

    if (session.view === 'reask') {
      finishReask(unit, checks[0], outcome, today);
      return;
    }
    secondsThisVisit += visitMinutes(unit, state) * 60;
    if (session.view === 'practice') {
      session.unsaved = 'practice';
      session.nextReviewAt = Object.hasOwn(state.units, unit.id) ? state.units[unit.id].nextReviewAt : null;
      return;
    }

    if (session.view === 'first' && outcome === 'missed') {
      missedNew.set(unit.id, new Set(session.misses.map((miss) => miss.checkId)));
    }

    const elapsedDays =
      session.view === 'review' && Object.hasOwn(state.units, unit.id) ? daysBetween(state.units[unit.id].lastReviewedAt, today) : 0;
    const saved = saveScored(unit.id, outcome, today, session.view);
    const savedReview =
      saved && session.view === 'review'
        ? {
            completedAt: state.units[unit.id].completedAt,
            reviewCount: state.units[unit.id].reviewCount,
            lastReviewedAt: state.units[unit.id].lastReviewedAt,
          }
        : null;
    for (const miss of session.misses) {
      if (!reasked.has(`${today}\u0000${unit.id}\u0000${miss.checkId}`)) {
        pendingReasks.push({
          unitId: unit.id,
          checkId: miss.checkId,
          answeredAtMiss: miss.answeredAtMiss,
          newUnit: session.view === 'first',
          date: today,
          savedReview,
        });
      }
    }
    if (saved && session.view === 'review') {
      recordStatsEvent(
        storage,
        {
          kind: 'review',
          unitId: unit.id,
          elapsedDays,
          items: checks.map((c) => ({
            correct: isRightAnswer(c, session.firstOption[c.id]),
            seconds: Object.hasOwn(session.answerMs, c.id) ? session.answerMs[c.id] / 1000 : null,
          })),
        },
        today,
      );
    }
  }

  /**
   * Write one scored session on the fresh record, or nothing when the fresh record no longer
   * matches the view the learner answered in (another tab learned the unit or recorded its
   * review). Returns whether a record was written to storage.
   */
  function saveScored(unitId: string, outcome: SessionOutcome, today: string, answeredAs: 'first' | 'review'): boolean {
    let baseState = state;
    if (storageBlockedReason === null) {
      const fresh = readDailyState(storage);
      if (fresh.ok) {
        baseState = fresh.state;
      } else {
        storageBlockedReason = fresh.reason === 'invalid' ? 'invalid' : 'unavailable';
        storageBlockedDetail = fresh.detail;
      }
    }
    const savedBefore = Object.hasOwn(baseState.units, unitId);
    if ((answeredAs === 'first' && savedBefore) || (answeredAs === 'review' && !isUnitDue(baseState, unitId, today))) {
      state = baseState;
      session.unsaved = 'other-tab';
      session.nextReviewAt = savedBefore ? baseState.units[unitId].nextReviewAt : null;
      return false;
    }
    const applied = applyScoredSession(baseState, unitId, outcome, today, validUnitIds);
    if (!applied.ok) {
      session.unsaved = 'not-applied';
      return false;
    }
    state = applied.state;
    if (applied.state === baseState) {
      session.unsaved = answeredAs === 'first' && outcome === 'missed' ? 'missed-new' : 'not-applied';
      session.nextReviewAt = savedBefore ? baseState.units[unitId].nextReviewAt : null;
      return false;
    }
    session.nextReviewAt = state.units[unitId].nextReviewAt;
    if (storageBlockedReason !== null) return false;
    discardStatsWithoutRecord(storage);
    const written = writeDailyState(storage, state);
    if (!written.ok) {
      storageBlockedReason = 'write';
      storageBlockedDetail = written.detail;
      return false;
    }
    return true;
  }

  function finishReask(unit: DailyUnit, check: DailyCheck, outcome: SessionOutcome, today: string): void {
    // The entry this session opened, and only while it is still today's: a re-ask answered after
    // its day, or already answered, is practice and counts for nothing.
    const opened = session.reask;
    const entry = opened && reaskStillServable(opened) ? opened : null;
    if (opened) {
      reasked.add(`${opened.date}\u0000${opened.unitId}\u0000${opened.checkId}`);
      pendingReasks = pendingReasks.filter((p) => p !== opened);
    }
    secondsThisVisit += itemSeconds(check);
    // Statistics count a re-ask only while the saved record still shows the very review that
    // queued it, and only into statistics that review started: after a reset (rule S-4), a relearn
    // or a later review in another tab, the event is dropped.
    if (storageBlockedReason === null && entry?.savedReview) {
      const fresh = readDailyState(storage);
      const now = fresh.ok && Object.hasOwn(fresh.state.units, unit.id) ? fresh.state.units[unit.id] : null;
      const same =
        now !== null &&
        now.completedAt === entry.savedReview.completedAt &&
        now.reviewCount === entry.savedReview.reviewCount &&
        now.lastReviewedAt === entry.savedReview.lastReviewedAt;
      if (same) {
        recordStatsEvent(storage, { kind: 'reask', correct: outcome === 'correct' }, today, { onlyIfPresent: true });
      }
    }

    session.unsaved = 'practice';
    session.nextReviewAt = Object.hasOwn(state.units, unit.id) ? state.units[unit.id].nextReviewAt : null;
    const waiting = missedNew.get(unit.id);
    if (!entry?.newUnit || !waiting) return;
    if (outcome === 'missed') {
      failedNew.add(unit.id);
      return;
    }
    waiting.delete(check.id);
    // A new unit is learned when every question was right first time or on its re-ask (R7).
    if (waiting.size === 0 && !failedNew.has(unit.id)) {
      missedNew.delete(unit.id);
      session.unsaved = null;
      saveScored(unit.id, 'correct', today, 'first');
      // The unit's first-pass session keeps its first answers, and now shows what was saved.
      const firstPass = sessions.get(unit.id);
      if (firstPass) {
        firstPass.unsaved = session.unsaved;
        firstPass.nextReviewAt = session.nextReviewAt;
        firstPass.learnedOnReask = session.unsaved === null && session.nextReviewAt !== null;
      }
    }
  }

  /** Text of the session result; never claims a save that did not happen. */
  function resultSummary(): string {
    const persisted = storageBlockedReason === null;
    const next = session.nextReviewAt;
    switch (session.unsaved) {
      case 'practice':
        if (session.view === 'reask') {
          if (missedNew.has(session.unitId) || failedNew.has(session.unitId)) {
            return session.recordedOutcome === 'correct'
              ? 'Right this time. Answer the other missed question to learn this unit.'
              : 'Not right this time, so nothing was saved. This unit comes back as a new unit next time.';
          }
          return session.recordedOutcome === 'correct'
            ? 'Right this time. Asking again never changes the review schedule.'
            : 'Not right this time. Asking again never changes the review schedule.';
        }
        if (lateStart) return "Practice only: nothing was saved. Reload for today's closed-book review.";
        return next ? `Practice only: this unit is not due until ${next}, so nothing was saved.` : 'Practice only: nothing was saved.';
      case 'other-tab':
        return next
          ? `Another tab already saved this unit, so nothing was saved here. Next review due ${next}.`
          : 'Another tab already saved this unit, so nothing was saved here.';
      case 'missed-new':
        return 'Not learned yet: a first answer was not right, so nothing was saved. A missed question is asked again later if today\'s practice has room; otherwise this unit comes back next time.';
      case 'not-applied':
        return 'Nothing was saved.';
      default:
        break;
    }
    if (next === null) return 'Nothing was saved.';
    if (session.learnedOnReask) {
      return persisted
        ? `Unit learned on its re-ask! Saved locally — next review due ${next}.`
        : 'Unit learned on its re-ask! Recorded for this visit only (browser storage unavailable).';
    }
    const reviewed = session.view === 'review';
    if (session.recordedOutcome === 'correct') {
      if (!persisted) return `${reviewed ? 'Review' : 'Unit'} complete! Recorded for this visit only (browser storage unavailable).`;
      return `${reviewed ? 'Review' : 'Unit'} complete! Saved locally — next review due ${next}.`;
    }
    return persisted
      ? `Review saved locally. Next review due ${next}.`
      : 'Review recorded for this visit only (browser storage unavailable).';
  }

  function buildNotice(): { nodes: Node[]; hidden: boolean } {
    const nodes: Node[] = [];
    if (lateStart) {
      const late = el('div', 'dd-alert');
      late.dataset.lateStart = '';
      late.appendChild(
        el(
          'p',
          'dd-alert-text',
          "The practice player started late, so this page showed the reading and works as practice: nothing is saved. Reload for today's closed-book review.",
        ),
      );
      nodes.push(late);
    }
    if (!storageBlockedReason) return { nodes, hidden: nodes.length === 0 };
    const banner = el('div', 'dd-alert');
    banner.setAttribute('role', 'alert');
    const msg = el(
      'p',
      'dd-alert-text',
      storageBlockedReason === 'invalid'
        ? `Saved ${DAILY_FEATURE_NAME} progress in localStorage (${DAILY_STORAGE_KEY}) is corrupted (${storageBlockedDetail}). Existing data was left untouched so nothing is overwritten silently.`
        : `Browser storage is not writable (${storageBlockedDetail ?? 'unavailable'}). You can still complete lessons, but progress will not persist across reloads.`,
    );
    banner.appendChild(msg);

    if (storageBlockedReason === 'invalid') {
      const resetBtn = el('button', 'dd-btn dd-btn-secondary', 'Reset saved progress…');
      resetBtn.type = 'button';
      resetBtn.dataset.resetStorage = '';
      resetBtn.addEventListener('click', async () => {
        if (!(await confirmReset(doc))) {
          resetBtn.focus();
          return;
        }
        const cleared = resetDailyState(storage);
        if (cleared.ok) {
          state = cleared.state;
          storageBlockedReason = null;
          storageBlockedDetail = null;
          const rec = getDailyRecommendation(pack.units, state, getToday(), SESSION_BUDGET_MINUTES);
          const unitId = pickInitialUnitId(pack.units, rec);
          chosenPlanTrack = null;
          sessions.clear();
          pendingReasks = [];
          missedNew.clear();
          failedNew.clear();
          startSession(unitId, unitView(state, unitId, getToday(), lateStart));
          announce(`Saved ${DAILY_FEATURE_NAME} progress was reset.`);
          render({ kind: 'lesson' });
        } else {
          storageBlockedReason = 'write';
          storageBlockedDetail = cleared.detail;
          render();
        }
      });
      banner.appendChild(resetBtn);
    }
    nodes.push(banner);
    return { nodes, hidden: false };
  }

  function buildStats(rec: DailyRecommendation): Node[] {
    const nodes: Node[] = [];
    const shownStreak = displayStreak(state, rec.today).current;
    const completedCount = pack.units.filter((u) => Object.hasOwn(state.units, u.id)).length;

    const items: Array<{ label: string; value: string; testKey: string }> = [
      { label: 'Completed', value: `${completedCount} / ${pack.units.length}`, testKey: 'completed' },
      {
        label: 'Streak',
        // Display only: a streak whose last day is before yesterday has ended (saved state is unchanged).
        value: `${shownStreak} ${shownStreak === 1 ? 'day' : 'days'}`,
        testKey: 'streak',
      },
      { label: 'Due today', value: `${rec.dueUnits.length}`, testKey: 'due' },
      { label: 'Best streak', value: `${state.streak.best} ${state.streak.best === 1 ? 'day' : 'days'}`, testKey: 'best' },
    ];

    for (const item of items) {
      const card = el('div', 'dd-stat');
      card.dataset.stat = item.testKey;
      const val = el('span', 'dd-stat-value', item.value);
      const lbl = el('span', 'dd-stat-label', item.label);
      card.append(val, lbl);
      nodes.push(card);
    }

    if (state.streak.resumedAfterGap) {
      const gentleNote = el(
        'p',
        'dd-gentle-note',
        storageBlockedReason === null
          ? 'Welcome back — fresh streak started. All previously completed units remain saved.'
          : 'Welcome back — fresh streak started.',
      );
      gentleNote.dataset.gentleResume = '';
      nodes.push(gentleNote);
    }
    return nodes;
  }

  /**
   * The next step after the active unit's result. The result box and the plan card both use it,
   * so they never lead with different steps.
   */
  function stepAfterResult(rec: DailyRecommendation): NextStep | null {
    const skipNew = new Set([...missedNew.keys(), ...failedNew]);
    const reask = servableReask(pendingReasks, answeredItems, secondsThisVisit, pack.units, getToday());
    return nextStepAfterResult(activeUnitId, rec, pack.units, state, skipNew, reask);
  }

  function stepLabel(step: NextStep): string {
    if (step.track === 'reask') return `ask a missed question again (Unit ${step.target.number}, ~${stepMinutes(step.seconds)} min)`;
    return `${step.track === 'review' ? 'review' : 'start'} Unit ${step.target.number} (~${stepMinutes(step.seconds)} min)`;
  }

  function takeStep(step: NextStep): void {
    if (step.track === 'reask' && step.reask) openReask(step.reask);
    else openUnit(step.target.id, step.track === 'reask' ? null : step.track);
  }

  const minutesDone = (): number => Math.round(secondsThisVisit / 60);

  /** "That's today's practice": "Done for today" leads and the step, if any, stays optional. */
  function buildDoneForToday(box: HTMLElement, step: NextStep | null): Node[] {
    box.dataset.planMode = 'done-for-today';
    const done = el('a', 'dd-btn dd-btn-primary', 'Done for today');
    done.href = DONE_FOR_TODAY_ROUTE;
    done.dataset.doneForToday = '';
    const actions = el('div', 'dd-plan-actions');
    actions.appendChild(done);
    if (step) actions.appendChild(planStepButton(step, 'dd-btn dd-btn-quiet', 'Optional: '));
    box.append(
      el('h2', 'dd-plan-title', "That's today's practice"),
      el(
        'p',
        'dd-plan-desc',
        step
          ? `About ${formatMinutes(minutesDone())} done, today's ${SESSION_BUDGET_MINUTES}-minute practice. Everything else keeps for another day.`
          : `About ${formatMinutes(minutesDone())} done. Nothing else is due in this pack today.`,
      ),
      actions,
    );
    return [box];
  }

  /** A plan-card button for a step. */
  function planStepButton(step: NextStep, className: string, prefix = ''): HTMLButtonElement {
    const text = stepLabel(step);
    const btn = el('button', className, prefix ? `${prefix}${text}` : `${text.charAt(0).toUpperCase()}${text.slice(1)}`);
    btn.type = 'button';
    btn.dataset.planAction = step.track;
    btn.addEventListener('click', () => takeStep(step));
    return btn;
  }

  function buildPlan(rec: DailyRecommendation): Node[] {
    const box = el('div', 'dd-plan-card');
    box.dataset.planMode = rec.mode;

    // While the active unit shows a result, the card offers exactly the result box's next step:
    // it leads when it fits; otherwise "Done for today" leads.
    if (session.recorded) {
      const step = stepAfterResult(rec);
      if (!step || !stepFits(step, secondsThisVisit)) return buildDoneForToday(box, step);
      box.dataset.planMode = 'next-step';
      const done = el('a', 'dd-btn dd-btn-secondary', 'Done for today');
      done.href = DONE_FOR_TODAY_ROUTE;
      done.dataset.doneForToday = '';
      const actions = el('div', 'dd-plan-actions');
      actions.append(planStepButton(step, 'dd-btn dd-btn-primary'), done);
      box.append(
        el('h2', 'dd-plan-title', 'Next step'),
        el(
          'p',
          'dd-plan-desc',
          `About ${formatMinutes(minutesDone())} done. The next step (~${stepMinutes(step.seconds)} min) still fits today's ${SESSION_BUDGET_MINUTES}-minute practice.`,
        ),
        actions,
      );
      return [box];
    }

    // Between units (a unit was finished earlier in this visit, the active one not yet): the same
    // budget rule. The lead step is the first due review, else the next new unit; when it no
    // longer fits, "Done for today" leads and the step stays optional. A learner's earlier pick
    // only sets the emphasis before anything is finished in this visit.
    const used = secondsThisVisit > 0;
    const fits = (minutes: number) => !used || secondsThisVisit + minutes * 60 <= DAILY_SETTINGS.budgetSeconds;
    /**
     * A plan action. Once this visit has finished a unit, a step that no longer fits the budget
     * is never solid: it becomes a quiet "Optional: …" action, as in the result box.
     */
    const planButton = (
      track: 'review' | 'new',
      unit: DailyUnitSummary,
      minutes: number,
      label: string,
      emphasis: 'primary' | 'secondary',
    ): HTMLButtonElement => {
      const btn = fits(minutes)
        ? el('button', `dd-btn dd-btn-${emphasis}`, label)
        : el('button', 'dd-btn dd-btn-quiet', `Optional: ${track === 'review' ? 'review' : 'start'} Unit ${unit.number} (~${minutes} min)`);
      btn.type = 'button';
      btn.dataset.planAction = track;
      btn.addEventListener('click', () => openUnit(unit.id, track));
      return btn;
    };
    const nextStep: NextStep | null = rec.dueUnits.length > 0
      ? { target: rec.dueUnits[0], seconds: rec.nextReviewMinutes * 60, track: 'review' }
      : rec.nextNewUnit
        ? { target: rec.nextNewUnit, seconds: rec.nextNewMinutes * 60, track: 'new' }
        : null;
    if (nextStep && !fits(nextStep.seconds / 60)) return buildDoneForToday(box, nextStep);

    if (rec.mode === 'choice' && rec.dueUnits.length > 0 && rec.nextNewUnit) {
      // A choice exists only while the new unit still fits; otherwise say what still fits.
      const newFits = fits(rec.nextNewMinutes);
      const heading = el('h2', 'dd-plan-title', newFits ? `Choose today's ${rec.budgetMinutes}-minute session` : 'Due review ready');
      const body = el(
        'p',
        'dd-plan-desc',
        newFits
          ? `You have ${rec.dueUnits.length} due ${rec.dueUnits.length === 1 ? 'review' : 'reviews'} (~${rec.nextReviewMinutes} min) and a new unit (~${rec.nextNewMinutes} min). Doing both takes ~${rec.combinedMinutes} min (over the ${rec.budgetMinutes}-minute daily target). Pick one for today:`
          : `About ${formatMinutes(minutesDone())} done. Your due review (~${rec.nextReviewMinutes} min) still fits today's ${rec.budgetMinutes}-minute practice.`,
      );
      const actions = el('div', 'dd-plan-actions');

      // After a finished unit the due review leads (it fits, or the card above would show).
      const reviewBtn = planButton(
        'review',
        rec.dueUnits[0],
        rec.nextReviewMinutes,
        `Review due: #${rec.dueUnits[0].number} ${rec.dueUnits[0].title} (~${rec.nextReviewMinutes} min)`,
        used || chosenPlanTrack === 'review' ? 'primary' : 'secondary',
      );
      const newBtn = planButton(
        'new',
        rec.nextNewUnit,
        rec.nextNewMinutes,
        `Learn new: #${rec.nextNewUnit.number} ${rec.nextNewUnit.title} (~${rec.nextNewMinutes} min)`,
        !used && chosenPlanTrack === 'new' ? 'primary' : 'secondary',
      );

      actions.append(reviewBtn, newBtn);
      box.append(heading, body, actions);
    } else if (rec.mode === 'review' && rec.dueUnits.length > 0) {
      const heading = el('h2', 'dd-plan-title', 'Due review ready');
      const body = el(
        'p',
        'dd-plan-desc',
        `${rec.dueUnits.length} ${rec.dueUnits.length === 1 ? 'unit is' : 'units are'} due for quick recall (~${rec.nextReviewMinutes} min).`,
      );
      const btn = el(
        'button',
        'dd-btn dd-btn-primary',
        `Open due review: #${rec.dueUnits[0].number} ${rec.dueUnits[0].title}`,
      );
      btn.type = 'button';
      btn.dataset.planAction = 'review';
      btn.addEventListener('click', () => openUnit(rec.dueUnits[0].id, 'review'));
      box.append(heading, body, btn);
    } else if (rec.mode === 'both' && rec.dueUnits.length > 0 && rec.nextNewUnit) {
      // Both fit only while this visit's minutes leave room for both; otherwise say what still fits.
      const bothFit = fits(rec.combinedMinutes);
      const heading = el('h2', 'dd-plan-title', bothFit ? 'Quick review + next unit fit today' : 'Due review ready');
      const body = el(
        'p',
        'dd-plan-desc',
        bothFit
          ? `Your due review (~${rec.nextReviewMinutes} min) and next new unit (~${rec.nextNewMinutes} min) fit within ${rec.budgetMinutes} minutes.`
          : `About ${formatMinutes(minutesDone())} done. Your due review (~${rec.nextReviewMinutes} min) still fits today's ${rec.budgetMinutes}-minute practice.`,
      );
      const actions = el('div', 'dd-plan-actions');
      const reviewBtn = planButton('review', rec.dueUnits[0], rec.nextReviewMinutes, `Start review #${rec.dueUnits[0].number}`, 'primary');
      const newBtn = planButton('new', rec.nextNewUnit, rec.nextNewMinutes, `Start new #${rec.nextNewUnit.number}`, 'secondary');
      actions.append(reviewBtn, newBtn);
      box.append(heading, body, actions);
    } else if (rec.mode === 'new' && rec.nextNewUnit) {
      const heading = el('h2', 'dd-plan-title', "Today's 3–5 minute lesson");
      const body = el(
        'p',
        'dd-plan-desc',
        `Up next: Unit ${rec.nextNewUnit.number} — ${rec.nextNewUnit.title} (~${rec.nextNewUnit.estimatedMinutes} min).`,
      );
      const btn = el('button', 'dd-btn dd-btn-primary', `Start Unit ${rec.nextNewUnit.number}`);
      btn.type = 'button';
      btn.dataset.planAction = 'new';
      btn.addEventListener('click', () => openUnit(rec.nextNewUnit!.id, 'new'));
      box.append(heading, body, btn);
    } else {
      // Caught up: nothing due and no new unit, so every unit has a future review date.
      const heading = el('h2', 'dd-plan-title', 'All caught up for today');
      const body = el(
        'p',
        'dd-plan-desc',
        `Next scheduled review: ${rec.nextScheduledDate}. You can still revisit any unit below.`,
      );
      box.append(heading, body);
    }
    return [box];
  }

  function buildNav(today: string): { nodes: Node[]; summary: string } {
    const doneCount = pack.units.filter((u) => Object.hasOwn(state.units, u.id)).length;
    const dueCount = pack.units.filter((u) => isUnitDue(state, u.id, today)).length;
    const summary = `All units (${doneCount} of ${pack.units.length} done${dueCount ? ` · ${dueCount} due` : ''})`;
    const list = el('ol', 'dd-unit-list');
    for (const unit of pack.units) {
      const li = el('li');
      const progress = Object.hasOwn(state.units, unit.id) ? state.units[unit.id] : undefined;
      const isDue = progress !== undefined && progress.nextReviewAt <= today;
      const isActive = unit.id === activeUnitId;

      const btn = el('button', `dd-unit-pill${isActive ? ' is-active' : ''}${isDue ? ' is-due' : ''}${progress && !isDue ? ' is-done' : ''}`);
      btn.type = 'button';
      btn.dataset.unitSelect = unit.id;
      if (isActive) btn.setAttribute('aria-current', 'step');

      const num = el('span', 'dd-pill-num', String(unit.number));
      const title = el('span', 'dd-pill-title', unit.title);
      const badgeText = !progress
        ? 'New'
        : isDue
          ? 'Due'
          : `Done · ${progress.completedAt}`;
      const badge = el('span', 'dd-pill-badge', badgeText);

      btn.append(num, title, badge);
      btn.addEventListener('click', () => openUnit(unit.id));
      li.appendChild(btn);
      list.appendChild(li);
    }
    return { nodes: [list], summary };
  }

  function nextButton(step: NextStep, className: string, prefix = ''): HTMLButtonElement {
    const label =
      step.track === 'reask'
        ? `Ask a missed question again: Unit ${step.target.number}`
        : `Next: Unit ${step.target.number} — ${step.target.title}`;
    const btn = el('button', className, `${prefix}${label} (~${stepMinutes(step.seconds)} min)`);
    btn.type = 'button';
    btn.dataset.nextUnit = step.target.id;
    if (step.track === 'reask') btn.dataset.nextReask = step.reask?.checkId ?? '';
    btn.addEventListener('click', () => takeStep(step));
    return btn;
  }

  /** The idea section, as on a first pass. */
  function ideaSection(unit: DailyUnit): HTMLElement {
    const section = el('section', 'dd-section');
    section.appendChild(el('h3', 'dd-section-label', 'Core idea'));
    section.appendChild(el('p', 'dd-idea', unit.idea));
    return section;
  }

  /** A long line scrolls sideways, so the code block must be keyboard-focusable. */
  function codeBlock(code: string, labelId: string): HTMLElement {
    const pre = el('pre', 'dd-code');
    pre.tabIndex = 0;
    pre.setAttribute('role', 'region');
    pre.setAttribute('aria-labelledby', labelId);
    pre.appendChild(el('code', undefined, code));
    return pre;
  }

  function exampleBody(unit: DailyUnit, heading: HTMLElement): Node[] {
    return [
      codeBlock(unit.workedExample.code, heading.id),
      el('p', 'dd-takeaway', unit.workedExample.takeaway),
    ];
  }

  function exampleSection(unit: DailyUnit): HTMLElement {
    const section = el('section', 'dd-section dd-example');
    const heading = el('h3', 'dd-section-label', `Worked example: ${unit.workedExample.title}`);
    heading.id = 'dd-example-title';
    section.append(heading, ...exampleBody(unit, heading));
    return section;
  }

  /**
   * The reading after a closed-book unit is answered (R5): folded behind "Re-read the idea" after a
   * right unit; after a miss the idea is open and the example folded.
   */
  function readingAfterAnswer(unit: DailyUnit, outcome: SessionOutcome | null): HTMLElement {
    const wrap = el('div', 'dd-reread');
    wrap.dataset.reread = outcome ?? '';
    const exampleDisclosure = el('details', 'dd-disclosure');
    const exampleSummary = el('summary', 'dd-section-label', `Worked example: ${unit.workedExample.title}`);
    exampleSummary.id = 'dd-example-title';
    exampleDisclosure.append(exampleSummary, ...exampleBody(unit, exampleSummary));
    if (outcome === 'correct') {
      const disclosure = el('details', 'dd-disclosure');
      disclosure.append(el('summary', 'dd-section-label', 'Re-read the idea'), el('p', 'dd-idea', unit.idea), exampleDisclosure);
      wrap.appendChild(disclosure);
    } else {
      wrap.append(ideaSection(unit), exampleDisclosure);
    }
    return wrap;
  }

  /** One check: stem, shuffled options, controls and its feedback for the current view. */
  function buildCheck(unit: DailyUnit, check: DailyCheck, today: string, locked: boolean): HTMLElement {
    const closedBook = session.view === 'review' || session.view === 'reask';
    const fieldset = el('fieldset', 'dd-check');
    fieldset.dataset.checkId = check.id;
    const legend = el('legend', 'dd-check-prompt', check.prompt);
    legend.tabIndex = -1;
    legend.dataset.checkQuestion = check.id;
    fieldset.appendChild(legend);
    if (check.code !== undefined) {
      legend.id = `dd-check-question-${check.id}`;
      fieldset.appendChild(codeBlock(check.code, legend.id));
    }

    const answered = Object.hasOwn(session.firstOption, check.id);
    const optionsWrap = el('div', 'dd-options');
    const submittedId = Object.hasOwn(session.selectedOption, check.id) ? session.selectedOption[check.id] : undefined;
    const pendingId = Object.hasOwn(session.pendingOption, check.id) ? session.pendingOption[check.id] : undefined;
    const shownId = pendingId ?? submittedId;
    const promptId = `dd-check-prompt-${check.id}`;

    for (const option of optionOrder(check, today, session.view === 'reask' ? 1 : 0)) {
      const inputId = `dd-option-${check.id}-${option.id}`;
      const isSubmitted = submittedId === option.id;
      // While locked, only the chosen option is marked, so a miss never reveals the right one.
      const mark = isSubmitted ? (option.correct ? ' is-correct' : ' is-incorrect') : '';
      const label = el('label', `dd-option${mark}`);
      label.htmlFor = inputId;
      const input = el('input', 'dd-option-input');
      input.type = 'radio';
      input.id = inputId;
      input.name = `dd-check-${check.id}`;
      input.value = option.id;
      input.checked = shownId === option.id;
      input.disabled = locked;
      input.dataset.checkOption = `${check.id}:${option.id}`;
      input.dataset.correct = String(option.correct);
      // A choice is only remembered (so a re-render keeps it); nothing is recorded until "Check answer".
      const choose = () => {
        session.pendingOption[check.id] = option.id;
        if (session.promptedEmpty[check.id]) {
          delete session.promptedEmpty[check.id];
          fieldset.querySelector(`#${promptId}`)?.remove();
          fieldset.querySelector('[data-check-submit]')?.removeAttribute('aria-describedby');
        }
      };
      input.addEventListener('change', choose);
      input.addEventListener('click', choose);
      label.append(input, el('span', 'dd-option-label', option.label));
      optionsWrap.appendChild(label);
    }
    fieldset.appendChild(optionsWrap);

    if (!locked) {
      const controls = el('div', 'dd-check-controls');
      // Never disabled: pressing it with nothing chosen explains what to do instead.
      const submit = el('button', 'dd-btn dd-btn-secondary dd-check-submit', 'Check answer');
      submit.type = 'button';
      submit.dataset.checkSubmit = check.id;
      submit.addEventListener('click', () => {
        const optionId = Object.hasOwn(session.pendingOption, check.id)
          ? session.pendingOption[check.id]
          : Object.hasOwn(session.selectedOption, check.id) ? session.selectedOption[check.id] : undefined;
        if (!optionId || !check.options.some((o) => o.id === optionId)) {
          session.promptedEmpty[check.id] = true;
          announce('Choose an answer first.');
          render();
          return;
        }
        delete session.pendingOption[check.id];
        delete session.promptedEmpty[check.id];
        answerCheck(unit, check, optionId);
      });
      controls.appendChild(submit);
      if (closedBook && !answered) {
        // Records a miss and shows the answer, never a silent peek (R2).
        const dontRemember = el('button', 'dd-btn dd-btn-quiet', "I don't remember");
        dontRemember.type = 'button';
        dontRemember.dataset.checkDontRemember = check.id;
        dontRemember.addEventListener('click', () => {
          delete session.pendingOption[check.id];
          delete session.promptedEmpty[check.id];
          answerCheck(unit, check, DONT_REMEMBER);
        });
        controls.appendChild(dontRemember);
      }
      fieldset.appendChild(controls);
      if (session.promptedEmpty[check.id]) {
        const prompt = el('p', 'dd-check-empty', 'Choose an answer first.');
        prompt.id = promptId;
        submit.setAttribute('aria-describedby', promptId);
        fieldset.appendChild(prompt);
      }
    }

    if (submittedId !== undefined) fieldset.appendChild(feedbackBox(check, submittedId, locked));
    return fieldset;
  }

  /** The answer's feedback: the verdict alone while locked (R4), otherwise the full feedback. */
  function feedbackBox(check: DailyCheck, answer: string, verdictOnlyBox: boolean): HTMLElement {
    const right = isRightAnswer(check, answer);
    const feedback = el('div', `dd-feedback ${right ? 'dd-feedback-correct' : 'dd-feedback-incorrect'}`);
    feedback.dataset.feedbackStatus = right ? 'correct' : 'incorrect';
    feedback.dataset.feedbackFor = check.id;
    feedback.tabIndex = -1;
    if (verdictOnlyBox) {
      feedback.dataset.feedbackVerdictOnly = '';
      feedback.appendChild(el('strong', undefined, verdictOnly(check, answer)));
      feedback.appendChild(document.createTextNode(' Feedback for every question follows the last one.'));
      return feedback;
    }
    const chosen = check.options.find((o) => o.id === answer);
    if (chosen) {
      const { verdict, detail } = splitVerdict(chosen);
      feedback.appendChild(el('strong', undefined, verdict));
      feedback.appendChild(document.createTextNode(` ${detail}`));
    } else {
      feedback.appendChild(el('strong', undefined, 'Marked as missed.'));
    }
    const correctOption = check.options.find((o) => o.correct);
    if (correctOption && !right) {
      const p = el('p', 'dd-feedback-answer');
      p.append(el('strong', undefined, `The right answer: ${correctOption.label}`), document.createTextNode(` ${splitVerdict(correctOption).detail}`));
      feedback.appendChild(p);
    }
    // One rule: only the first checked answer counts. A later check shows that answer's
    // explanation, marked as not scored, and never changes the result.
    const scored = session.firstOption[check.id] === answer;
    if (!scored || !right) {
      const lead = scored
        ? 'Only your first answer counts. You can check another answer to read its explanation.'
        : NOT_SCORED;
      feedback.appendChild(el('p', 'dd-feedback-hint', `${lead} ${feedbackStatus()}`));
    }
    return feedback;
  }

  function feedbackStatus(): string {
    if (!session.recorded) return 'Answer any remaining checks to finish the unit.';
    switch (session.unsaved) {
      case 'practice':
        return 'Practice: not saved.';
      case 'other-tab':
      case 'not-applied':
        return 'Not saved here.';
      case 'missed-new':
        return 'Not saved yet.';
      default:
        break;
    }
    if (storageBlockedReason !== null) return 'Recorded for this visit only (storage unavailable).';
    return session.nextReviewAt ? `Next review: ${session.nextReviewAt}.` : 'Not saved.';
  }

  function buildUnit(today: string, rec: DailyRecommendation): Node[] {
    const unit = findUnit(activeUnitId);
    const progress = Object.hasOwn(state.units, unit.id) ? state.units[unit.id] : undefined;
    const closedBook = session.view === 'review' || session.view === 'reask';

    const article = el('article', 'dd-lesson');
    article.dataset.unitId = unit.id;
    article.dataset.unitView = session.view;

    // Header
    const header = el('header', 'dd-lesson-header');
    const meta = el('div', 'dd-lesson-meta');
    meta.appendChild(el('span', 'dd-tag dd-tag-num', `Unit ${unit.number} of ${pack.units.length}`));
    if (session.view === 'review') {
      meta.appendChild(el('span', 'dd-tag dd-tag-due', `Due review · ~${unit.reviewMinutes} min`));
    } else if (session.view === 'reask') {
      meta.appendChild(el('span', 'dd-tag dd-tag-due', 'Asked again · not scored'));
    } else if (session.view === 'practice') {
      meta.appendChild(el('span', 'dd-tag dd-tag-time', 'Practice · not saved'));
    } else {
      meta.appendChild(el('span', 'dd-tag dd-tag-time', `~${unit.estimatedMinutes} min`));
    }
    if (progress) {
      const due = progress.nextReviewAt <= today;
      meta.appendChild(el('span', 'dd-tag dd-tag-done', due ? `Due since ${progress.nextReviewAt}` : `Next review: ${progress.nextReviewAt}`));
    }
    const title = el('h2', 'dd-lesson-title', unit.title);
    // Programmatic focus target when an open-book unit is opened (Start, Open, Next, pack change).
    title.id = 'dd-lesson-title';
    title.tabIndex = -1;
    header.append(meta, title);
    article.setAttribute('aria-labelledby', title.id);
    article.appendChild(header);

    // Open-book views read first (R1, R10).
    if (!closedBook) article.append(ideaSection(unit), exampleSection(unit));

    // Questions: choose an answer (native radios), then "Check answer". Choosing never records;
    // the first checked answer per check is the one that counts. A review asks one question at a
    // time and locks each answer, showing only its verdict, until the last one is answered (R4).
    const checks = askedChecks(unit, session);
    const allAnswered = checks.every((c) => Object.hasOwn(session.firstOption, c.id));
    const checksSection = el('section', 'dd-section dd-checks');
    checksSection.appendChild(el('h3', 'dd-section-label', checks.length === 1 ? 'Quick check' : 'Quick checks'));
    for (const check of checks) {
      const answered = Object.hasOwn(session.firstOption, check.id);
      const locked = session.view === 'review' && answered && !allAnswered;
      checksSection.appendChild(buildCheck(unit, check, today, locked));
      if (!Object.hasOwn(session.shownAt, check.id)) session.shownAt[check.id] = clock();
      if (closedBook && !answered) break;
    }
    article.appendChild(checksSection);

    // Closed-book views show the reading only once every asked question is answered (R2, R5).
    if (closedBook && allAnswered) article.appendChild(readingAfterAnswer(unit, session.recordedOutcome));

    // Session result (announced through the live region when it first appears).
    if (session.recorded) {
      const saved = session.unsaved === null && session.nextReviewAt !== null;
      const resultBox = el(
        'div',
        `dd-result ${saved && (session.recordedOutcome === 'correct' || session.learnedOnReask) ? 'dd-result-pass' : 'dd-result-review'}`,
      );
      resultBox.dataset.unitResult = session.recordedOutcome ?? '';
      resultBox.dataset.unitSaved = String(saved && storageBlockedReason === null);
      resultBox.appendChild(el('p', 'dd-result-text', resultSummary()));

      // Stopping point: the next step leads only while it fits the session budget.
      const candidate = stepAfterResult(rec);
      const fits = candidate !== null && stepFits(candidate, secondsThisVisit);
      const actions = el('div', 'dd-result-actions');
      if (candidate && fits) {
        actions.appendChild(nextButton(candidate, 'dd-btn dd-btn-primary'));
      } else if (candidate) {
        resultBox.appendChild(
          el(
            'p',
            'dd-result-stop',
            `That is about ${formatMinutes(minutesDone())}, today's ${SESSION_BUDGET_MINUTES}-minute practice. You can stop here.`,
          ),
        );
      } else {
        resultBox.appendChild(el('p', 'dd-result-stop', 'Nothing else is due in this pack today.'));
      }
      const done = el('a', candidate && fits ? 'dd-btn dd-btn-secondary' : 'dd-btn dd-btn-primary', 'Done for today');
      done.href = DONE_FOR_TODAY_ROUTE;
      done.dataset.doneForToday = '';
      actions.appendChild(done);
      if (candidate && !fits) actions.appendChild(nextButton(candidate, 'dd-btn dd-btn-quiet', 'Optional: '));
      resultBox.appendChild(actions);
      article.appendChild(resultBox);
    }

    // Deep-dive links and official sources point into the lesson, so a closed-book view shows them
    // only after its questions are answered.
    if (!closedBook || allAnswered) article.appendChild(buildFooter(unit));
    return [article];
  }

  function buildFooter(unit: DailyUnit): HTMLElement {
    const footer = el('footer', 'dd-lesson-footer');
    footer.dataset.unitLinks = '';

    const actionsRow = el('div', 'dd-deep-links');
    const parentLink = el('a', 'dd-link-card');
    parentLink.href = moduleSectionHref(pack.parentModulePath, unit.parentAnchor);
    parentLink.dataset.parentLink = '';
    parentLink.append(
      el('span', 'dd-link-kicker', 'Full module section'),
      el('span', 'dd-link-main', `${unit.parentSectionTitle} →`),
    );

    const labSpec = resolveLabLink(unit.labUrl, unit.labId);
    const labLink = labSpec ? el('a', 'dd-link-card') : null;
    if (labSpec && labLink) {
      labLink.href = labSpec.href;
      if (labSpec.external) {
        labLink.target = '_blank';
        labLink.rel = 'noopener noreferrer';
      }
      labLink.dataset.labLink = '';
      labLink.append(
        el('span', 'dd-link-kicker', labSpec.kicker),
        el('span', 'dd-link-main', labSpec.main),
      );
      if (labSpec.external) labLink.appendChild(el('span', 'dd-sr-only', ' (opens in a new tab)'));
    }

    // An empty or unsafe lab URL is left out rather than linked (fail closed).
    actionsRow.append(...(labLink ? [parentLink, labLink] : [parentLink]));
    footer.appendChild(actionsRow);

    const sourcesWrap = el('p', 'dd-sources');
    sourcesWrap.appendChild(el('span', 'dd-sources-label', 'Official documentation: '));
    let linkedSources = 0;
    unit.sources.forEach((src) => {
      const href = httpsHref(src.url);
      if (!href) return; // Only https documentation is linked.
      if (linkedSources > 0) sourcesWrap.appendChild(document.createTextNode(' · '));
      linkedSources += 1;
      const a = el('a', 'dd-source-link', src.title);
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.appendChild(el('span', 'dd-sr-only', ' (opens in a new tab)'));
      sourcesWrap.appendChild(a);
    });
    footer.appendChild(sourcesWrap);
    return footer;
  }

  /**
   * Rebuild every region from state. Every region is built off the page first and then committed
   * in one step, so a render that fails part-way leaves the page as it was (for the first render,
   * the static reading the inline fallback can show). `restore` keeps focus on the same control;
   * `lesson` moves to the opened unit; `feedback` to an answer's feedback.
   */
  function render(focus: FocusMove = { kind: 'restore' }): void {
    const previousFocus = focus.kind === 'restore' ? captureFocus() : null;
    const today = getToday();
    const rec = getDailyRecommendation(pack.units, state, today, SESSION_BUDGET_MINUTES);
    const notice = buildNotice();
    const stats = buildStats(rec);
    const plan = buildPlan(rec);
    const nav = buildNav(today);
    const unit = buildUnit(today, rec);

    noticeEl!.replaceChildren(...notice.nodes);
    noticeEl!.hidden = notice.hidden;
    statsEl!.replaceChildren(...stats);
    planEl!.replaceChildren(...plan);
    navEl!.replaceChildren(...nav.nodes);
    if (unitsSummaryEl) unitsSummaryEl.textContent = nav.summary;
    unitEl!.replaceChildren(...unit);

    if (focus.kind === 'lesson') {
      focusLesson();
    } else if (focus.kind === 'feedback') {
      const box = [...unitEl!.querySelectorAll<HTMLElement>('[data-feedback-for]')].find(
        (node) => node.dataset.feedbackFor === focus.checkId,
      );
      if (box) {
        box.focus({ preventScroll: true });
        // Bring feedback that sits below the controls into view; "nearest" keeps the page's
        // scroll padding, so a box taller than the screen starts below the sticky header.
        if (typeof box.scrollIntoView === 'function') {
          box.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        }
      } else {
        unitEl!.querySelector<HTMLElement>('.dd-lesson-title')?.focus({ preventScroll: true });
      }
    } else if (previousFocus) {
      restoreFocus(previousFocus);
    }
  }

  // A closed-book review starts at its question; an open-book page keeps focus where it is.
  render(session.view === 'review' ? { kind: 'lesson' } : { kind: 'restore' });
  // Only now, with the view fully on the page, may the static reading go (follow-up 1).
  if (lateStart) gate[GATE_ATTRIBUTE] = 'late';
  else if (gate[GATE_ATTRIBUTE] === 'pending') gate[GATE_ATTRIBUTE] = 'decided';
  root.dataset.dailyMounted = 'true';

  return {
    destroy: () => {
      delete root.dataset.dailyMounted;
    },
  };
}

if (typeof document !== 'undefined') {
  const init = () => {
    const root = document.querySelector<HTMLElement>('[data-daily-root]');
    if (!root || root.dataset.dailyMounted === 'true') return;
    let pack: DailyPack | null = null;
    try {
      pack = JSON.parse(root.querySelector('script[data-daily-pack]')?.textContent ?? '') as DailyPack;
    } catch {
      pack = null;
    }
    if (!pack || !Array.isArray(pack.units) || pack.units.length === 0) {
      // Fail closed and say why: show the static first unit's reading now, without waiting.
      if (document.documentElement.dataset[GATE_ATTRIBUTE] === 'pending') document.documentElement.dataset[GATE_ATTRIBUTE] = 'fallback';
      const notice = root.querySelector<HTMLElement>('[data-daily-notice]');
      if (notice) {
        notice.textContent = "This page's lesson data could not be read, so answers can't be checked. Reload the page to try again.";
        notice.setAttribute('role', 'alert');
        notice.hidden = false;
      }
      return;
    }
    mountDailyPlayer(root, { pack });
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
}
