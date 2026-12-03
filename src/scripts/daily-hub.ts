/**
 * Daily Dojo hub (/daily/): Today, Your packs and the Browse filter.
 *
 * Reads the small catalogue index the page inlines ([data-daily-index]) and the saved progress
 * in localStorage['kubedojo-daily-v1'] (same key and version-1 format as the pack pages). It never
 * writes progress except through the confirmed reset, and it sends no network requests.
 * The Browse list is static HTML and works without JavaScript.
 */

import { DAILY_FEATURE_NAME, DAILY_ROUTE } from '../data/daily/types';
import {
  SESSION_BUDGET_MINUTES,
  daysBetween,
  formatLocalDate,
  readDailyState,
  resetDailyState,
  type DailyProgressState,
  type DailyStorage,
} from './daily-state';

/** Hub index entry as inlined by the page: units are [unit id, review minutes, first-time minutes]. */
export interface HubIndexEntry {
  id: string;
  title: string;
  /** Course the pack belongs to ("CKA"); first-visit suggestions take one pack per course. */
  course: string;
  moduleLabel: string;
  units: Array<[string, number, number]>;
}

/**
 * Address of a pack page. Built from the constant route and the URI-encoded id, never from text
 * read back out of the page, so it can only ever be a same-site path.
 */
export function packRoute(packId: string): string {
  return `${DAILY_ROUTE}${encodeURIComponent(packId)}/`;
}

/** Where "Done for today" leads: the hub, told the learner chose to stop, so it does not nudge on. */
export const DONE_FOR_TODAY_ROUTE = `${DAILY_ROUTE}?today=done`;

export type LegacyHashTarget =
  | { kind: 'none' }
  | { kind: 'pack'; id: string; route: string }
  | { kind: 'anchor' }
  | { kind: 'unknown'; text: string };

/**
 * What an incoming /daily/#<fragment> means. A decoded fragment naming a known pack goes to that
 * pack's page; a fragment naming an element on the hub (a section or group anchor) is a normal
 * anchor; anything else, malformed escapes included, is reported, never swapped for another pack.
 */
export function resolveLegacyHash(
  hash: string,
  index: readonly HubIndexEntry[],
  hubAnchors: ReadonlySet<string>,
): LegacyHashTarget {
  const raw = hash.replace(/^#/, '');
  if (raw === '') return { kind: 'none' };
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return { kind: 'unknown', text: raw };
  }
  const pack = index.find((entry) => entry.id === decoded);
  if (pack) return { kind: 'pack', id: pack.id, route: packRoute(pack.id) };
  if (hubAnchors.has(decoded)) return { kind: 'anchor' };
  return { kind: 'unknown', text: decoded };
}

export interface PackProgress {
  entry: HubIndexEntry;
  done: number;
  /** Saved units due today or earlier, earliest first: [unit id, due date, review minutes]. */
  due: Array<[string, string, number]>;
  hasNew: boolean;
  /** Latest lastReviewedAt of this pack's saved units, or null when none is saved. */
  lastReviewedAt: string | null;
  /** Earliest future review date, or null. */
  nextReviewAt: string | null;
}

export interface HubProgress {
  packs: PackProgress[];
  /** Saved unit ids that no registered pack contains (kept, never deleted). */
  orphanUnitIds: string[];
}

/** Progress for every pack, computed from the catalogue index and saved state; nothing is written. */
export function computeHubProgress(
  index: readonly HubIndexEntry[],
  state: DailyProgressState,
  today: string,
): HubProgress {
  const known = new Set<string>();
  const packs = index.map((entry): PackProgress => {
    let done = 0;
    let lastReviewedAt: string | null = null;
    let nextReviewAt: string | null = null;
    const due: Array<[string, string, number]> = [];
    for (const [unitId, reviewMinutes] of entry.units) {
      known.add(unitId);
      const saved = Object.hasOwn(state.units, unitId) ? state.units[unitId] : undefined;
      if (!saved) continue;
      done += 1;
      if (lastReviewedAt === null || saved.lastReviewedAt > lastReviewedAt) lastReviewedAt = saved.lastReviewedAt;
      if (saved.nextReviewAt <= today) due.push([unitId, saved.nextReviewAt, reviewMinutes]);
      else if (nextReviewAt === null || saved.nextReviewAt < nextReviewAt) nextReviewAt = saved.nextReviewAt;
    }
    due.sort((a, b) => (a[1] === b[1] ? 0 : a[1] < b[1] ? -1 : 1));
    return { entry, done, due, hasNew: done < entry.units.length, lastReviewedAt, nextReviewAt };
  });
  const orphanUnitIds = Object.keys(state.units).filter((unitId) => !known.has(unitId));
  return { packs, orphanUnitIds };
}

/** Packs the learner has started, most recently practised first. */
export function startedPacks(progress: HubProgress): PackProgress[] {
  return progress.packs
    .filter((p) => p.lastReviewedAt !== null)
    .sort((a, b) => (a.lastReviewedAt === b.lastReviewedAt ? 0 : a.lastReviewedAt! > b.lastReviewedAt! ? -1 : 1));
}

/**
 * The streak as of today, for display only: a streak whose last active day is before yesterday
 * has ended, even though saved state only updates on the next completion.
 */
export function displayStreak(state: DailyProgressState, today: string): { current: number; best: number; daysSince: number | null } {
  const last = state.streak.lastActiveDate;
  if (last === null) return { current: 0, best: state.streak.best, daysSince: null };
  const daysSince = daysBetween(last, today);
  return { current: daysSince <= 1 ? state.streak.current : 0, best: state.streak.best, daysSince };
}

/** "Fri 4 Dec" in the learner's locale, for a local calendar date string. */
export function humanDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(y, m - 1, d));
}

function el<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function link(doc: Document, href: string, text: string, className?: string): HTMLAnchorElement {
  const a = el(doc, 'a', className, text);
  a.href = href;
  return a;
}

/**
 * Ask before a reset with the layout's <dialog data-daily-reset-dialog>. Cancel has initial focus;
 * Escape and Cancel keep everything. Resolves true only when Reset was chosen.
 */
export function confirmReset(doc: Document): Promise<boolean> {
  const dialog = doc.querySelector<HTMLDialogElement>('[data-daily-reset-dialog]');
  if (!dialog || typeof dialog.showModal !== 'function') return Promise.resolve(false);
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'reset'), { once: true });
    dialog.returnValue = '';
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>('[value="cancel"]')?.focus();
  });
}

export interface MountDailyHubOptions {
  storage?: DailyStorage;
  now?: () => Date;
  /** Navigation used for a legacy pack link; defaults to location.replace (Back skips the hub). */
  navigate?: (route: string) => void;
  hash?: string;
  /** The query string; "?today=done" arrives from "Done for today". */
  search?: string;
}

export function mountDailyHub(root: HTMLElement, options: MountDailyHubOptions = {}): void {
  const doc = root.ownerDocument;
  const storage = options.storage ?? (() => window.localStorage);
  const now = options.now ?? (() => new Date());
  const indexEl = root.querySelector<HTMLScriptElement>('script[data-daily-index]');
  let index: HubIndexEntry[];
  try {
    index = JSON.parse(indexEl?.textContent ?? '');
  } catch {
    return; // Browse stays usable; Today and Your packs need the index.
  }

  const hubAnchors = new Set(Array.from(doc.querySelectorAll<HTMLElement>('[id]'), (node) => node.id));
  const navigate = options.navigate ?? ((route: string) => window.location.replace(route));
  let target = resolveLegacyHash(options.hash ?? window.location.hash, index, hubAnchors);
  if (target.kind === 'pack') {
    navigate(target.route);
    return;
  }

  const doneForToday = new URLSearchParams(options.search ?? window.location.search).get('today') === 'done';
  const live = root.querySelector<HTMLElement>('[data-daily-live]');
  const noticeEl = root.querySelector<HTMLElement>('[data-hub-notice]');
  const todayEl = root.querySelector<HTMLElement>('[data-hub-today]');
  const yoursEl = root.querySelector<HTMLElement>('[data-hub-yours]');
  const orphansEl = root.querySelector<HTMLElement>('[data-hub-orphans]');
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-hub-reset]');
  const filterInput = root.querySelector<HTMLInputElement>('[data-hub-filter-input]');

  const announce = (message: string) => {
    if (live) live.textContent = live.textContent === message ? `${message} ` : message;
  };

  function render(): void {
    const today = formatLocalDate(now());
    const read = readDailyState(storage);
    const notices: HTMLElement[] = [];
    if (target.kind === 'unknown') {
      const p = el(doc, 'p', 'dd-alert', `No ${DAILY_FEATURE_NAME} pack is named "${target.text}". Pick one below.`);
      p.setAttribute('role', 'status');
      p.dataset.unknownPack = target.text;
      notices.push(p);
    }
    if (!read.ok) {
      const p = el(
        doc,
        'p',
        'dd-alert',
        read.reason === 'invalid'
          ? `Saved progress in this browser can't be read (${read.detail}). Nothing was changed. Every pack below still works; "Reset saved progress" under Saved progress clears it.`
          : "This browser isn't saving progress (storage is blocked). Every pack still works; results last only until you leave the page.",
      );
      p.setAttribute('role', read.reason === 'invalid' ? 'alert' : 'status');
      notices.push(p);
    }
    if (noticeEl) {
      noticeEl.replaceChildren(...notices);
      noticeEl.hidden = notices.length === 0;
    }

    const state = read.ok ? read.state : null;
    const progress = state ? computeHubProgress(index, state, today) : null;
    renderToday(state, progress, today);
    renderYours(progress);
    renderStatuses(progress);
    if (orphansEl) {
      const n = progress?.orphanUnitIds.length ?? 0;
      orphansEl.textContent =
        n === 0 ? '' : `${n} saved ${n === 1 ? 'entry is' : 'entries are'} not in the current catalogue; ${n === 1 ? 'it is' : 'they are'} kept.`;
      orphansEl.hidden = n === 0;
    }
    if (resetBtn) resetBtn.hidden = !(read.ok || read.reason === 'invalid');
  }

  function renderToday(state: DailyProgressState | null, progress: HubProgress | null, today: string): void {
    if (!todayEl) return;
    const body = el(doc, 'div', 'dd-hub-body');
    if (!state || !progress) {
      todayEl.hidden = true;
      return;
    }
    const started = startedPacks(progress);
    const streak = displayStreak(state, today);
    if (streak.current > 0) {
      body.appendChild(el(doc, 'p', 'dd-hub-streak', `${streak.current}-day streak · best ${streak.best}`));
    } else if (streak.daysSince !== null && streak.daysSince > 1) {
      body.appendChild(
        el(doc, 'p', 'dd-hub-streak', `Last practised ${streak.daysSince} days ago. Any unit starts a new streak.`),
      );
    }

    if (started.length === 0) {
      // First visit: one suggestion per course, in catalogue order (fewer when fewer courses exist).
      body.appendChild(el(doc, 'p', 'dd-hub-lead', 'Pick a pack to start. Each unit takes 3–5 minutes.'));
      const list = el(doc, 'ul', 'dd-hub-list');
      const seen = new Set<string>();
      for (const p of progress.packs) {
        if (seen.has(p.entry.course) || seen.size >= 3) continue;
        seen.add(p.entry.course);
        const li = el(doc, 'li');
        li.appendChild(link(doc, packRoute(p.entry.id), `${p.entry.title} (${p.entry.moduleLabel})`));
        list.appendChild(li);
      }
      body.appendChild(list);
    } else {
      const duePacks = progress.packs.filter((p) => p.due.length > 0).sort((a, b) => (a.due[0][1] < b.due[0][1] ? -1 : a.due[0][1] > b.due[0][1] ? 1 : 0));
      const continuePack = started.find((p) => p.due.length > 0 || p.hasNew);
      if (doneForToday) {
        body.appendChild(el(doc, 'p', 'dd-hub-lead', "You're done for today. Anything left keeps for another day."));
      }
      if (continuePack) {
        // After "Done for today" the next step is optional, never the lead action.
        const go = link(
          doc,
          packRoute(continuePack.entry.id),
          `${doneForToday ? 'Optional: continue' : 'Continue'}: ${continuePack.entry.title}`,
          doneForToday ? 'dd-btn dd-btn-quiet' : 'dd-btn dd-btn-primary',
        );
        go.dataset.hubContinue = continuePack.entry.id;
        body.appendChild(go);
      }
      if (duePacks.length > 0) {
        const reviews = duePacks.reduce((n, p) => n + p.due.length, 0);
        const minutes = duePacks.reduce((n, p) => n + p.due.reduce((m, d) => m + d[2], 0), 0);
        body.appendChild(
          el(
            doc,
            'p',
            'dd-hub-lead',
            `${reviews} ${reviews === 1 ? 'review' : 'reviews'} due in ${duePacks.length} ${duePacks.length === 1 ? 'pack' : 'packs'} (about ${minutes} min).${
              minutes > SESSION_BUDGET_MINUTES ? ` A ${SESSION_BUDGET_MINUTES}-minute session covers part of it; the rest keeps.` : ''
            }`,
          ),
        );
        const list = el(doc, 'ul', 'dd-hub-list');
        for (const p of duePacks) {
          const li = el(doc, 'li');
          li.append(link(doc, packRoute(p.entry.id), p.entry.title), doc.createTextNode(` — ${p.due.length} due`));
          list.appendChild(li);
        }
        body.appendChild(list);
      } else {
        const upcoming = started.filter((p) => p.nextReviewAt !== null).sort((a, b) => (a.nextReviewAt! < b.nextReviewAt! ? -1 : 1))[0];
        body.appendChild(
          el(
            doc,
            'p',
            'dd-hub-lead',
            upcoming
              ? `All caught up. Next review: ${humanDate(upcoming.nextReviewAt!)} (${upcoming.entry.title}).`
              : 'All caught up.',
          ),
        );
      }
    }
    const heading = todayEl.querySelector('h2');
    todayEl.replaceChildren(...(heading ? [heading] : []), body);
    todayEl.hidden = false;
  }

  function renderYours(progress: HubProgress | null): void {
    if (!yoursEl) return;
    const started = progress ? startedPacks(progress) : [];
    if (started.length === 0) {
      yoursEl.hidden = true;
      return;
    }
    const heading = yoursEl.querySelector('h2');
    const list = el(doc, 'ul', 'dd-hub-packs');
    for (const p of started) {
      const li = el(doc, 'li', 'dd-hub-pack');
      li.dataset.yourPack = p.entry.id;
      const bar = el(doc, 'progress');
      bar.max = p.entry.units.length;
      bar.value = p.done;
      bar.setAttribute('aria-label', `${p.entry.title}: ${p.done} of ${p.entry.units.length} units done`);
      li.append(
        link(doc, packRoute(p.entry.id), p.entry.title),
        bar,
        el(doc, 'span', 'dd-hub-meta', `${p.done} of ${p.entry.units.length} units${p.due.length ? ` · ${p.due.length} due` : ''}`),
      );
      list.appendChild(li);
    }
    yoursEl.replaceChildren(...(heading ? [heading] : []), list);
    yoursEl.hidden = false;
  }

  function renderStatuses(progress: HubProgress | null): void {
    const byId = new Map(progress?.packs.map((p) => [p.entry.id, p]) ?? []);
    for (const node of root.querySelectorAll<HTMLElement>('[data-pack-status]')) {
      const p = byId.get(node.dataset.packStatus ?? '');
      node.textContent = !p
        ? ''
        : p.done === 0
          ? 'Not started'
          : `${p.done} of ${p.entry.units.length} done${p.due.length ? ` · ${p.due.length} due` : ''}`;
    }
  }

  // Browse filter: narrows rows by title or module number; groups with no match are hidden.
  const filterWrap = root.querySelector<HTMLElement>('[data-hub-filter]');
  const countEl = root.querySelector<HTMLElement>('[data-hub-filter-count]');
  const clearBtn = root.querySelector<HTMLButtonElement>('[data-hub-filter-clear]');
  const rows = Array.from(root.querySelectorAll<HTMLElement>('[data-pack-row]'));
  function applyFilter(): void {
    const query = (filterInput?.value ?? '').trim().toLowerCase();
    const tokens = query.split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const row of rows) {
      const match = tokens.every((t) => (row.dataset.search ?? '').includes(t));
      row.hidden = !match;
      if (match) shown += 1;
    }
    for (const group of root.querySelectorAll<HTMLElement>('[data-browse-group]')) {
      group.hidden = group.querySelector('[data-pack-row]:not([hidden])') === null;
    }
    if (clearBtn) clearBtn.hidden = query === '';
    const message =
      query === ''
        ? `Showing all ${rows.length} packs.`
        : shown === 0
          ? `No packs match "${query}".`
          : `${shown} of ${rows.length} packs match.`;
    if (countEl) countEl.textContent = message;
    if (query !== '') announce(message);
  }
  if (filterWrap && filterInput) {
    filterWrap.hidden = false;
    filterInput.addEventListener('input', applyFilter);
    clearBtn?.addEventListener('click', () => {
      filterInput.value = '';
      applyFilter();
      filterInput.focus();
    });
    applyFilter();
  }

  resetBtn?.addEventListener('click', async () => {
    if (!(await confirmReset(doc))) {
      resetBtn.focus();
      return;
    }
    const cleared = resetDailyState(storage);
    announce(cleared.ok ? `Saved ${DAILY_FEATURE_NAME} progress was reset.` : `Saved progress could not be cleared (${cleared.detail}).`);
    render();
    resetBtn.focus();
  });

  render();
  if (target.kind === 'unknown') filterInput?.focus();
  // A fragment typed or followed while the hub is open gets the same treatment as on load.
  doc.defaultView?.addEventListener('hashchange', () => {
    target = resolveLegacyHash(doc.defaultView!.location.hash, index, hubAnchors);
    if (target.kind === 'pack') {
      navigate(target.route);
      return;
    }
    render();
    if (target.kind === 'unknown') filterInput?.focus();
  });
  root.dataset.dailyMounted = 'true';
}

if (typeof document !== 'undefined') {
  const init = () => {
    const root = document.querySelector<HTMLElement>('[data-daily-hub]');
    if (root && root.dataset.dailyMounted !== 'true') mountDailyHub(root);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
}
