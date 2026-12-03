/**
 * Daily Dojo interactive client player.
 *
 * Runs on one pack page, /daily/<pack-id>/, using safe DOM APIs (no innerHTML with dynamic
 * content) and persists state strictly to localStorage['kubedojo-daily-v1'] with zero network
 * requests. The page inlines only its own pack as JSON ([data-daily-pack]); this module never
 * imports the pack registry, so no other pack's lessons reach the browser. Progress is keyed by
 * unit id, so each pack's units are tracked independently while the streak is shared.
 *
 * A visit has a stopping point: after each recorded unit the next unit is offered first only
 * while it fits the 5-minute session budget; otherwise "Done for today" leads, and any further
 * practice is a clearly optional, secondary action. The exit is always visible.
 *
 * Answers use native radios plus an explicit "Check answer" button: choosing an answer never
 * records anything, and only the first checked answer per check counts. Checking another answer
 * afterwards shows that answer's explanation, marked "Not scored", and leaves the result as it is.
 * Every re-render keeps keyboard focus on the same control, and opening a unit moves focus to its
 * lesson heading.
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
  DAILY_STORAGE_KEY,
  SESSION_BUDGET_MINUTES,
  applyUnitSession,
  createEmptyState,
  formatLocalDate,
  getDailyRecommendation,
  readDailyState,
  resetDailyState,
  writeDailyState,
  type DailyProgressState,
  type DailyRecommendation,
  type DailyStorage,
  type DailyUnitSummary,
  type SessionOutcome,
} from './daily-state';

export interface MountDailyPlayerOptions {
  /** The page's pack; the page script reads it from [data-daily-pack]. */
  pack: DailyPack;
  storage?: DailyStorage;
  now?: () => Date;
}

interface ActiveUnitSession {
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
interface NextStep {
  target: DailyUnitSummary;
  minutes: number;
  track: 'retry' | 'review' | 'new';
}

/** Marks the explanation of an answer checked after the first one for the same check. */
const NOT_SCORED = 'Not scored: only your first answer counts.';

/** "1 minute", and "N minutes" for every other count, including 0. */
function formatMinutes(count: number): string {
  return `${count} ${count === 1 ? 'minute' : 'minutes'}`;
}

/** Attributes that identify a focusable control across a re-render. */
const FOCUS_KEYS = [
  'data-check-option',
  'data-check-submit',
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

function clearNode(node: Element): void {
  while (node.firstChild) node.removeChild(node.firstChild);
}

function defaultStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  return window.localStorage;
}

function pickInitialUnitId(pack: DailyPack, recommendation: DailyRecommendation): string {
  if (recommendation.mode === 'review' || recommendation.mode === 'both' || recommendation.mode === 'choice') {
    if (recommendation.dueUnits.length > 0) return recommendation.dueUnits[0].id;
  }
  if (recommendation.nextNewUnit) return recommendation.nextNewUnit.id;
  return pack.units[0].id;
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

function createUnitSession(unitId: string): ActiveUnitSession {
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

export function mountDailyPlayer(
  root: HTMLElement,
  options: MountDailyPlayerOptions,
): { destroy: () => void } {
  const pack = options.pack;
  const storage = options.storage ?? defaultStorage;
  const now = options.now ?? (() => new Date());
  const validUnitIds = new Set(pack.units.map((unit) => unit.id));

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
  const view = root.ownerDocument.defaultView;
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

  const initialToday = formatLocalDate(now());
  const initialRec = getDailyRecommendation(pack.units, state, initialToday, SESSION_BUDGET_MINUTES);
  let activeUnitId = pickInitialUnitId(pack, initialRec);
  let chosenPlanTrack: 'review' | 'new' | null = null;
  let session = createUnitSession(activeUnitId);
  /** Minutes of units recorded during this visit; the session budget compares against it. */
  let minutesThisVisit = 0;

  function getToday(): string {
    return formatLocalDate(now());
  }

  function findUnit(unitId: string): DailyUnit {
    return pack.units.find((u) => u.id === unitId) ?? pack.units[0];
  }

  function announce(message: string): void {
    if (!liveEl) return;
    // Re-announce an identical message by changing the text node.
    liveEl.textContent = liveEl.textContent === message ? `${message} ` : message;
  }

  function prefersReducedMotion(): boolean {
    const view = root.ownerDocument.defaultView;
    return typeof view?.matchMedia !== 'function' || view.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /** Focus the active lesson heading and bring it to the top (below the sticky header). */
  function focusLesson(): void {
    const heading = unitEl!.querySelector<HTMLElement>('.dd-lesson-title');
    if (!heading) return;
    heading.focus({ preventScroll: true });
    if (typeof heading.scrollIntoView === 'function') {
      heading.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }
  }

  function captureFocus(): { attr: string; value: string } | null {
    const active = root.ownerDocument.activeElement;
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
   * Open a unit and jump to its lesson. Opening the unit that is already active keeps the
   * answers chosen so far; it only moves focus and scroll to the lesson heading.
   */
  function openUnit(unitId: string, track: 'review' | 'new' | null = null): void {
    chosenPlanTrack = track;
    if (unitId !== activeUnitId) {
      activeUnitId = unitId;
      session = createUnitSession(unitId);
    }
    render('lesson');
  }

  /** Start a unit from a clean attempt (Retry, or after a reset). */
  function restartUnit(unitId: string): void {
    activeUnitId = unitId;
    chosenPlanTrack = null;
    session = createUnitSession(unitId);
    render('lesson');
  }

  function handleCheckSubmit(unit: DailyUnit, check: DailyCheck): void {
    // The shown radio is either a new choice or the answer already checked.
    const optionId = Object.hasOwn(session.pendingOption, check.id)
      ? session.pendingOption[check.id]
      : Object.hasOwn(session.selectedOption, check.id) ? session.selectedOption[check.id] : undefined;
    const option = optionId ? check.options.find((o) => o.id === optionId) : undefined;
    if (!option) {
      session.promptedEmpty[check.id] = true;
      announce('Choose an answer first.');
      render();
      return;
    }
    delete session.pendingOption[check.id];
    delete session.promptedEmpty[check.id];
    const wasRecorded = session.recorded;
    recordAnswer(unit, check, option);
    const { verdict: label, detail } = splitVerdict(option);
    const verdict = `${label} ${detail}${session.firstOption[check.id] === option.id ? '' : ` ${NOT_SCORED}`}`;
    announce(!wasRecorded && session.recorded ? `${verdict} ${resultSummary()}` : verdict);
    render();
  }

  function recordAnswer(unit: DailyUnit, check: DailyCheck, option: DailyCheckOption): void {
    if (!Object.hasOwn(session.firstOption, check.id)) {
      session.firstOption[check.id] = option.id;
    }
    session.selectedOption[check.id] = option.id;

    const allAnswered = unit.checks.every((item) => Object.hasOwn(session.firstOption, item.id));
    if (allAnswered && !session.recorded) {
      const firstCorrect = (item: DailyCheck) =>
        item.options.some((o) => o.id === session.firstOption[item.id] && o.correct);
      const outcome: SessionOutcome = unit.checks.every(firstCorrect)
        ? 'correct'
        : 'missed';
      const today = getToday();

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

      const applied = applyUnitSession(baseState, unit.id, outcome, today, validUnitIds);
      if (applied.ok) {
        // A review of a saved unit is shorter than a first attempt; either way the time was spent.
        minutesThisVisit += Object.hasOwn(baseState.units, unit.id) ? unit.reviewMinutes : unit.estimatedMinutes;
        state = applied.state;
        session.recorded = true;
        session.recordedOutcome = outcome;
        session.nextReviewAt = Object.hasOwn(state.units, unit.id) ? state.units[unit.id].nextReviewAt : null;
        if (state !== baseState && storageBlockedReason === null) {
          const written = writeDailyState(storage, state);
          if (!written.ok) {
            storageBlockedReason = 'write';
            storageBlockedDetail = written.detail;
          }
        }
      }
    }
  }

  /** Text of the recorded-session result; distinguishes a saved result from one kept in memory. */
  function resultSummary(): string {
    const persisted = storageBlockedReason === null;
    if (session.nextReviewAt === null) {
      return 'Not complete yet: a first answer was not right. Retry this unit to complete it.';
    }
    if (session.recordedOutcome === 'correct') {
      return persisted
        ? `Unit complete! Saved locally — next review due ${session.nextReviewAt}.`
        : 'Unit complete! Recorded for this visit only (browser storage unavailable).';
    }
    return persisted
      ? `Review saved locally. Next review due ${session.nextReviewAt}.`
      : 'Review recorded for this visit only (browser storage unavailable).';
  }

  function renderNotice(): void {
    clearNode(noticeEl!);
    if (!storageBlockedReason) {
      noticeEl!.hidden = true;
      return;
    }
    noticeEl!.hidden = false;
    if (!storageBlockedReason) return;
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
        if (!(await confirmReset(root.ownerDocument))) {
          resetBtn.focus();
          return;
        }
        const cleared = resetDailyState(storage);
        if (cleared.ok) {
          state = cleared.state;
          storageBlockedReason = null;
          storageBlockedDetail = null;
          announce(`Saved ${DAILY_FEATURE_NAME} progress was reset.`);
          const rec = getDailyRecommendation(pack.units, state, getToday(), SESSION_BUDGET_MINUTES);
          restartUnit(pickInitialUnitId(pack, rec));
        } else {
          storageBlockedReason = 'write';
          storageBlockedDetail = cleared.detail;
          render();
        }
      });
      banner.appendChild(resetBtn);
    }

    noticeEl!.appendChild(banner);
  }

  function renderStats(rec: DailyRecommendation): void {
    clearNode(statsEl!);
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
      statsEl!.appendChild(card);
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
      statsEl!.appendChild(gentleNote);
    }
  }

  /**
   * The next step after the active unit's recorded result, in one order: Retry after a missed
   * first attempt, else the next due review, else the next new unit (never the active unit).
   * The result box and the plan card both use it, so they never lead with different steps.
   */
  function nextStepAfterResult(rec: DailyRecommendation): NextStep | null {
    const unit = findUnit(activeUnitId);
    if (session.nextReviewAt === null) return { target: unit, minutes: unit.estimatedMinutes, track: 'retry' };
    const nextDue = rec.dueUnits.find((u) => u.id !== unit.id);
    if (nextDue) return { target: nextDue, minutes: nextDue.reviewMinutes, track: 'review' };
    if (rec.nextNewUnit && rec.nextNewUnit.id !== unit.id) {
      return { target: rec.nextNewUnit, minutes: rec.nextNewUnit.estimatedMinutes, track: 'new' };
    }
    return null;
  }

  /** Whether a step still fits this visit's session budget. */
  function stepFits(step: NextStep): boolean {
    return minutesThisVisit + step.minutes <= SESSION_BUDGET_MINUTES;
  }

  /** "That's today's practice": "Done for today" leads and the step, if any, stays optional. */
  function renderDoneForToday(box: HTMLElement, step: NextStep | null): void {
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
          ? `About ${formatMinutes(minutesThisVisit)} done, today's ${SESSION_BUDGET_MINUTES}-minute practice. Everything else keeps for another day.`
          : `About ${formatMinutes(minutesThisVisit)} done. Nothing else is due in this pack today.`,
      ),
      actions,
    );
    planEl!.appendChild(box);
  }

  /** A plan-card button for a step: Retry restarts the active unit; the others open their unit. */
  function planStepButton(step: NextStep, className: string, prefix = ''): HTMLButtonElement {
    const action =
      step.track === 'retry' ? 'retry this unit' : `${step.track === 'review' ? 'review' : 'start'} Unit ${step.target.number}`;
    const text = `${action} (~${step.minutes} min)`;
    const btn = el('button', className, prefix ? `${prefix}${text}` : `${text.charAt(0).toUpperCase()}${text.slice(1)}`);
    btn.type = 'button';
    btn.dataset.planAction = step.track;
    btn.addEventListener('click', () =>
      step.track === 'retry' ? restartUnit(step.target.id) : openUnit(step.target.id, step.track as 'review' | 'new'),
    );
    return btn;
  }

  function renderPlan(rec: DailyRecommendation): void {
    clearNode(planEl!);
    const box = el('div', 'dd-plan-card');
    box.dataset.planMode = rec.mode;

    // While the active unit shows a recorded result, the card offers exactly the result box's
    // next step: it leads when it fits; otherwise "Done for today" leads.
    if (session.recorded) {
      const step = nextStepAfterResult(rec);
      if (!step || !stepFits(step)) {
        renderDoneForToday(box, step);
        return;
      }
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
          `About ${formatMinutes(minutesThisVisit)} done. The next step (~${step.minutes} min) still fits today's ${SESSION_BUDGET_MINUTES}-minute practice.`,
        ),
        actions,
      );
      planEl!.appendChild(box);
      return;
    }

    // Between units (a unit was recorded earlier in this visit, the active one not yet): the same
    // budget rule. The lead step is the first due review, else the next new unit; when it no
    // longer fits, "Done for today" leads and the step stays optional. A learner's earlier pick
    // only sets the emphasis before anything is recorded in this visit.
    const used = minutesThisVisit > 0;
    const fits = (minutes: number) => !used || minutesThisVisit + minutes <= SESSION_BUDGET_MINUTES;
    /**
     * A plan action. Once this visit has recorded a unit, a step that no longer fits the budget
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
      ? { target: rec.dueUnits[0], minutes: rec.nextReviewMinutes, track: 'review' }
      : rec.nextNewUnit
        ? { target: rec.nextNewUnit, minutes: rec.nextNewMinutes, track: 'new' }
        : null;
    if (nextStep && !fits(nextStep.minutes)) {
      renderDoneForToday(box, nextStep);
      return;
    }

    if (rec.mode === 'choice' && rec.dueUnits.length > 0 && rec.nextNewUnit) {
      // A choice exists only while the new unit still fits; otherwise say what still fits.
      const newFits = fits(rec.nextNewMinutes);
      const heading = el('h2', 'dd-plan-title', newFits ? `Choose today's ${rec.budgetMinutes}-minute session` : 'Due review ready');
      const body = el(
        'p',
        'dd-plan-desc',
        newFits
          ? `You have ${rec.dueUnits.length} due ${rec.dueUnits.length === 1 ? 'review' : 'reviews'} (~${rec.nextReviewMinutes} min) and a new unit (~${rec.nextNewMinutes} min). Doing both takes ~${rec.combinedMinutes} min (over the ${rec.budgetMinutes}-minute daily target). Pick one for today:`
          : `About ${formatMinutes(minutesThisVisit)} done. Your due review (~${rec.nextReviewMinutes} min) still fits today's ${rec.budgetMinutes}-minute practice.`,
      );
      const actions = el('div', 'dd-plan-actions');

      // After a recorded unit the due review leads (it fits, or the card above would show).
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
          : `About ${formatMinutes(minutesThisVisit)} done. Your due review (~${rec.nextReviewMinutes} min) still fits today's ${rec.budgetMinutes}-minute practice.`,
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

    planEl!.appendChild(box);
  }

  function renderNav(today: string): void {
    clearNode(navEl!);
    if (unitsSummaryEl) {
      const doneCount = pack.units.filter((u) => Object.hasOwn(state.units, u.id)).length;
      const dueCount = pack.units.filter((u) => Object.hasOwn(state.units, u.id) && state.units[u.id].nextReviewAt <= today).length;
      unitsSummaryEl.textContent = `All units (${doneCount} of ${pack.units.length} done${dueCount ? ` · ${dueCount} due` : ''})`;
    }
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
    navEl!.appendChild(list);
  }

  function nextButton(
    target: DailyUnitSummary,
    minutes: number,
    retry: boolean,
    className: string,
    prefix = '',
  ): HTMLButtonElement {
    const btn = el(
      'button',
      className,
      `${prefix}${retry ? 'Retry this unit' : `Next: Unit ${target.number} — ${target.title}`} (~${minutes} min)`,
    );
    btn.type = 'button';
    btn.dataset.nextUnit = target.id;
    btn.addEventListener('click', () => (retry ? restartUnit(target.id) : openUnit(target.id)));
    return btn;
  }

  function renderUnit(today: string, rec: DailyRecommendation): void {
    clearNode(unitEl!);
    const unit = findUnit(activeUnitId);
    const progress = Object.hasOwn(state.units, unit.id) ? state.units[unit.id] : undefined;
    const isDue = progress !== undefined && progress.nextReviewAt <= today;

    const article = el('article', 'dd-lesson');
    article.dataset.unitId = unit.id;

    // Header
    const header = el('header', 'dd-lesson-header');
    const meta = el('div', 'dd-lesson-meta');
    meta.appendChild(el('span', 'dd-tag dd-tag-num', `Unit ${unit.number} of ${pack.units.length}`));
    const duration = isDue ? `Due review · ~${unit.reviewMinutes} min` : `~${unit.estimatedMinutes} min`;
    meta.appendChild(el('span', `dd-tag ${isDue ? 'dd-tag-due' : 'dd-tag-time'}`, duration));
    if (progress) {
      meta.appendChild(
        el(
          'span',
          'dd-tag dd-tag-done',
          isDue ? `Due since ${progress.nextReviewAt}` : `Next review: ${progress.nextReviewAt}`,
        ),
      );
    }
    const title = el('h2', 'dd-lesson-title', unit.title);
    // Programmatic focus target when a unit is opened (Start, Open, Next, Retry, pack change).
    title.id = 'dd-lesson-title';
    title.tabIndex = -1;
    header.append(meta, title);
    article.setAttribute('aria-labelledby', title.id);
    article.appendChild(header);

    // Core idea
    const ideaSection = el('section', 'dd-section');
    ideaSection.appendChild(el('h3', 'dd-section-label', 'Core idea'));
    ideaSection.appendChild(el('p', 'dd-idea', unit.idea));
    article.appendChild(ideaSection);

    // Worked example: the code block scrolls sideways on phones, so it must be keyboard-focusable.
    const exSection = el('section', 'dd-section dd-example');
    const exHeading = el('h3', 'dd-section-label', `Worked example: ${unit.workedExample.title}`);
    exHeading.id = 'dd-example-title';
    const pre = el('pre', 'dd-code');
    pre.tabIndex = 0;
    pre.setAttribute('role', 'region');
    pre.setAttribute('aria-labelledby', exHeading.id);
    pre.appendChild(el('code', undefined, unit.workedExample.code));
    exSection.append(exHeading, pre, el('p', 'dd-takeaway', unit.workedExample.takeaway));
    article.appendChild(exSection);

    // Active checks: choose an answer (native radios), then "Check answer". Choosing never records;
    // the first checked answer per check is the one that counts.
    const checksSection = el('section', 'dd-section dd-checks');
    checksSection.appendChild(
      el('h3', 'dd-section-label', unit.checks.length === 1 ? 'Quick check' : 'Quick checks'),
    );

    for (const check of unit.checks) {
      const fieldset = el('fieldset', 'dd-check');
      fieldset.dataset.checkId = check.id;
      fieldset.appendChild(el('legend', 'dd-check-prompt', check.prompt));

      const optionsWrap = el('div', 'dd-options');
      const submittedId = Object.hasOwn(session.selectedOption, check.id) ? session.selectedOption[check.id] : undefined;
      const pendingId = Object.hasOwn(session.pendingOption, check.id) ? session.pendingOption[check.id] : undefined;
      const shownId = pendingId ?? submittedId;
      const promptId = `dd-check-prompt-${check.id}`;

      for (const option of check.options) {
        const inputId = `dd-option-${check.id}-${option.id}`;
        const isSubmitted = submittedId === option.id;
        const label = el(
          'label',
          `dd-option${isSubmitted ? (option.correct ? ' is-correct' : ' is-incorrect') : ''}`,
        );
        label.htmlFor = inputId;
        const input = el('input', 'dd-option-input');
        input.type = 'radio';
        input.id = inputId;
        input.name = `dd-check-${check.id}`;
        input.value = option.id;
        input.checked = shownId === option.id;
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

      // Never disabled: pressing it with nothing chosen explains what to do instead.
      const submit = el('button', 'dd-btn dd-btn-secondary dd-check-submit', 'Check answer');
      submit.type = 'button';
      submit.dataset.checkSubmit = check.id;
      submit.addEventListener('click', () => handleCheckSubmit(unit, check));
      fieldset.appendChild(submit);
      if (session.promptedEmpty[check.id]) {
        const prompt = el('p', 'dd-check-empty', 'Choose an answer first.');
        prompt.id = promptId;
        submit.setAttribute('aria-describedby', promptId);
        fieldset.appendChild(prompt);
      }

      const chosen = submittedId ? check.options.find((o) => o.id === submittedId) : undefined;
      if (chosen) {
        const feedback = el(
          'div',
          `dd-feedback ${chosen.correct ? 'dd-feedback-correct' : 'dd-feedback-incorrect'}`,
        );
        feedback.dataset.feedbackStatus = chosen.correct ? 'correct' : 'incorrect';
        const { verdict, detail } = splitVerdict(chosen);
        feedback.appendChild(el('strong', undefined, verdict));
        feedback.appendChild(document.createTextNode(` ${detail}`));
        // One rule: only the first checked answer counts. A later check shows that answer's
        // explanation, marked as not scored, and never changes the result.
        const scored = session.firstOption[check.id] === chosen.id;
        if (!scored || !chosen.correct) {
          const persisted = storageBlockedReason === null;
          let status = 'Answer any remaining checks to finish the unit.';
          if (session.recorded && session.nextReviewAt === null) {
            status = 'Retry this unit to complete it.';
          } else if (session.recorded) {
            status = persisted
              ? `Next review: ${session.nextReviewAt}.`
              : 'Recorded for this visit only (storage unavailable).';
          }
          const lead = scored
            ? 'Only your first answer counts. You can check another answer to read its explanation.'
            : NOT_SCORED;
          feedback.appendChild(el('p', 'dd-feedback-hint', `${lead} ${status}`));
        }
        fieldset.appendChild(feedback);
      }

      checksSection.appendChild(fieldset);
    }
    article.appendChild(checksSection);

    // Session completion result (announced through the live region when it first appears).
    if (session.recorded) {
      const resultBox = el(
        'div',
        `dd-result ${session.recordedOutcome === 'correct' ? 'dd-result-pass' : 'dd-result-review'}`,
      );
      resultBox.dataset.unitResult = session.recordedOutcome ?? '';
      resultBox.appendChild(el('p', 'dd-result-text', resultSummary()));

      // Stopping point: the next step leads only while it fits the session budget.
      const candidate = nextStepAfterResult(rec);
      const retry = candidate?.track === 'retry';
      const fits = candidate !== null && stepFits(candidate);
      const actions = el('div', 'dd-result-actions');
      if (candidate && fits) {
        actions.appendChild(nextButton(candidate.target, candidate.minutes, retry, 'dd-btn dd-btn-primary'));
      } else if (candidate) {
        resultBox.appendChild(
          el(
            'p',
            'dd-result-stop',
            `That is about ${formatMinutes(minutesThisVisit)}, today's ${SESSION_BUDGET_MINUTES}-minute practice. You can stop here.`,
          ),
        );
      } else {
        resultBox.appendChild(el('p', 'dd-result-stop', 'Nothing else is due in this pack today.'));
      }
      const done = el('a', candidate && fits ? 'dd-btn dd-btn-secondary' : 'dd-btn dd-btn-primary', 'Done for today');
      done.href = DONE_FOR_TODAY_ROUTE;
      done.dataset.doneForToday = '';
      actions.appendChild(done);
      if (candidate && !fits) {
        actions.appendChild(nextButton(candidate.target, candidate.minutes, retry, 'dd-btn dd-btn-quiet', 'Optional: '));
      }
      resultBox.appendChild(actions);
      article.appendChild(resultBox);
    }

    // Deep-dive links & official sources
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

    article.appendChild(footer);
    unitEl!.appendChild(article);
  }

  /**
   * Rebuild every region from state. `restore` puts focus back on the same control (or on the
   * lesson heading if that control is gone); `lesson` moves focus and scroll to the lesson heading.
   */
  function render(focus: 'restore' | 'lesson' = 'restore'): void {
    const previousFocus = focus === 'restore' ? captureFocus() : null;
    const today = getToday();
    const rec = getDailyRecommendation(pack.units, state, today, SESSION_BUDGET_MINUTES);
    renderNotice();
    renderStats(rec);
    renderPlan(rec);
    renderNav(today);
    renderUnit(today, rec);
    if (focus === 'lesson') focusLesson();
    else if (previousFocus) restoreFocus(previousFocus);
  }

  render();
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
      // Fail closed and say why: the static first unit stays readable.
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
