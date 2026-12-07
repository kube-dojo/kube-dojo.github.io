/**
 * Daily Dojo hub (/daily/): Today, Your packs, track/section progressive disclosure and search.
 *
 * Reads the small catalogue index the page inlines ([data-daily-index]) and the saved progress
 * in localStorage['kubedojo-daily-v1'] (same key and version-1 format as the pack pages). It never
 * writes progress except through the confirmed reset, and it sends no network requests.
 * The Browse catalogue is static HTML inside native <details> and works without JavaScript.
 */

import { DAILY_FEATURE_NAME, DAILY_ROUTE, type DailyWithdrawnPack } from '../data/daily/types';
import {
  SESSION_BUDGET_MINUTES,
  createEmptyState,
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

const SAME_SITE_LESSON_PATH = /^\/[a-z0-9][a-z0-9./-]*\/$/;

export type LegacyHashTarget =
  | { kind: 'none' }
  | { kind: 'pack'; id: string; route: string }
  | { kind: 'anchor' }
  | { kind: 'withdrawn'; id: string; lessonPath: string }
  | { kind: 'unknown'; text: string };

/**
 * What an incoming /daily/#<fragment> means. A decoded fragment naming a registered pack goes to that
 * pack's page; one naming a withdrawn pack gets a notice linking its lesson (pack-spec G3); a fragment
 * naming an element on the hub (a section or group anchor) is a normal anchor; anything else, malformed
 * escapes included, is reported, never swapped for another pack.
 */
export function resolveLegacyHash(
  hash: string,
  index: readonly HubIndexEntry[],
  hubAnchors: ReadonlySet<string>,
  withdrawn: readonly DailyWithdrawnPack[] = [],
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
  const retired = withdrawn.find((record) => record.id === decoded);
  // The lesson link is read from the page, so it is used only when it is a plain same-site lesson path.
  if (retired && SAME_SITE_LESSON_PATH.test(retired.parentModulePath)) {
    return { kind: 'withdrawn', id: retired.id, lessonPath: retired.parentModulePath };
  }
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

const MAX_STARTERS = 3;
const MAX_VISIBLE_YOUR_PACKS = 5;
const MAX_SEARCH_RESULTS = 60;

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

interface IndexedRow {
  id: string;
  title: string;
  meta: string;
  trackLabel: string;
  sectionLabel: string;
  haystack: string;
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
  let withdrawn: DailyWithdrawnPack[] = [];
  try {
    withdrawn = JSON.parse(root.querySelector<HTMLScriptElement>('script[data-daily-withdrawn]')?.textContent ?? '[]');
  } catch {
    withdrawn = []; // An unreadable list only loses the withdrawn notice; the fragment is then reported as unknown.
  }

  const hubAnchors = new Set(Array.from(doc.querySelectorAll<HTMLElement>('[id]'), (node) => node.id));
  const navigate = options.navigate ?? ((route: string) => window.location.replace(route));
  let target = resolveLegacyHash(options.hash ?? window.location.hash, index, hubAnchors, withdrawn);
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
  const filterWrap = root.querySelector<HTMLElement>('[data-hub-filter]');
  const filterInput = root.querySelector<HTMLInputElement>('[data-hub-filter-input]');
  const countEl = root.querySelector<HTMLElement>('[data-hub-filter-count]');
  const clearBtn = root.querySelector<HTMLButtonElement>('[data-hub-filter-clear]');
  const resultsEl = root.querySelector<HTMLElement>('[data-hub-results]');
  const trackBar = root.querySelector<HTMLElement>('[data-hub-track-bar]');
  const tracksWrap = root.querySelector<HTMLElement>('[data-hub-tracks]');

  const trackEls = Array.from(root.querySelectorAll<HTMLDetailsElement>('[data-hub-track]'));
  const trackTabEls = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-hub-track-tab]'));
  let activeTrack = trackEls[0]?.dataset.hubTrack ?? '';
  let latestProgressById = new Map<string, PackProgress>();

  const announce = (message: string) => {
    if (live) live.textContent = live.textContent === message ? `${message}\u00A0` : message;
  };

  // Build search metadata directly from the rendered DOM + index (no duplicated data-search bloat).
  const indexedRows: IndexedRow[] = Array.from(root.querySelectorAll<HTMLElement>('[data-pack-row]'), (row) => {
    const id = row.dataset.packId ?? row.querySelector<HTMLElement>('[data-pack-status]')?.dataset.packStatus ?? '';
    const title = row.querySelector('.dd-hub-pack-title')?.textContent?.trim()
      ?? row.querySelector('a')?.textContent?.trim() ?? id;
    const meta = row.querySelector('.dd-hub-pack-meta')?.textContent?.trim() ?? '';
    const sectionEl = row.closest<HTMLElement>('[data-hub-section]');
    const trackEl = row.closest<HTMLElement>('[data-hub-track]');
    const sectionLabel = sectionEl?.querySelector('.dd-hub-section-title')?.textContent?.trim() ?? '';
    const trackLabel = trackEl?.querySelector('.dd-hub-track-title')?.textContent?.trim() ?? '';
    const haystack = `${title} ${meta} ${id} ${sectionLabel} ${trackLabel}`.toLowerCase();
    return { id, title, meta, trackLabel, sectionLabel, haystack };
  });

  function setActiveTrack(trackKey: string): void {
    if (trackEls.length === 0) return;
    activeTrack = trackKey;
    if (trackEls.length > 1) {
      root.dataset.hubTabsActive = 'true';
      for (const tab of trackTabEls) {
        const selected = tab.dataset.hubTrackTab === trackKey;
        tab.setAttribute('aria-pressed', selected ? 'true' : 'false');
        tab.classList.toggle('is-active', selected);
      }
      for (const tEl of trackEls) {
        const selected = tEl.dataset.hubTrack === trackKey;
        tEl.hidden = !selected;
        tEl.open = selected;
      }
    } else {
      trackEls[0].open = true;
    }
  }

  // Optional course/subgroup filter chips inside tracks that have multiple prefixes (e.g. CKA / CKAD).
  function initSubfilters(): void {
    for (const tEl of trackEls) {
      const trackKey = tEl.dataset.hubTrack ?? '';
      const subBar = tEl.querySelector<HTMLElement>(`[data-hub-subfilter="${trackKey}"]`);
      if (!subBar) continue;
      const sections = Array.from(tEl.querySelectorAll<HTMLDetailsElement>('[data-hub-section]'));
      const groups = new Map<string, number>();
      for (const sec of sections) {
        const sub = sec.dataset.hubSubgroup ?? '';
        if (sub) groups.set(sub, (groups.get(sub) ?? 0) + 1);
      }
      if (groups.size < 2) {
        subBar.hidden = true;
        continue;
      }
      subBar.setAttribute('role', 'group');
      subBar.setAttribute('aria-label', 'Filter sections by group');
      const chips: HTMLButtonElement[] = [];
      const applySub = (chosen: string) => {
        for (const c of chips) {
          const on = (c.dataset.subChoice ?? '') === chosen;
          c.setAttribute('aria-pressed', on ? 'true' : 'false');
          c.classList.toggle('is-active', on);
        }
        for (const sec of sections) {
          sec.hidden = chosen !== '' && (sec.dataset.hubSubgroup ?? '') !== chosen;
        }
      };
      const addChip = (value: string, label: string, count: number) => {
        const btn = el(doc, 'button', 'dd-hub-subchip');
        btn.type = 'button';
        btn.dataset.subChoice = value;
        btn.setAttribute('aria-pressed', value === '' ? 'true' : 'false');
        if (value === '') btn.classList.add('is-active');
        btn.append(el(doc, 'span', undefined, label), el(doc, 'span', 'dd-hub-subchip-n', String(count)));
        btn.addEventListener('click', () => applySub(value));
        chips.push(btn);
        subBar.appendChild(btn);
      };
      addChip('', 'All', sections.length);
      for (const [name, count] of groups) addChip(name, name, count);
      subBar.hidden = false;
    }
  }

  function revealAnchor(hash: string): void {
    const id = hash.replace(/^#/, '');
    if (!id) return;
    let decoded: string;
    try {
      decoded = decodeURIComponent(id);
    } catch {
      return;
    }
    const node = doc.getElementById(decoded);
    if (!node || !root.contains(node)) return;
    const enclosingTrack = node.closest<HTMLDetailsElement>('[data-hub-track]');
    if (enclosingTrack?.dataset.hubTrack) {
      setActiveTrack(enclosingTrack.dataset.hubTrack);
      // Reset any active subgroup chip that might hide the anchored section.
      const allChip = enclosingTrack.querySelector<HTMLButtonElement>('[data-sub-choice=""]');
      if (allChip && allChip.getAttribute('aria-pressed') !== 'true') allChip.click();
    }
    const enclosingSection = node.closest<HTMLDetailsElement>('[data-hub-section]');
    if (enclosingSection) {
      enclosingSection.hidden = false;
      enclosingSection.open = true;
    }
  }

  function formatStatusText(p: PackProgress | undefined): { text: string; kind: 'none' | 'new' | 'active' | 'due' | 'done' } {
    if (!p) return { text: '', kind: 'none' };
    if (p.done === 0) return { text: 'Not started', kind: 'new' };
    const text = `${p.done} of ${p.entry.units.length} done${p.due.length ? ` · ${p.due.length} due` : ''}`;
    if (p.due.length > 0) return { text, kind: 'due' };
    if (p.done >= p.entry.units.length) return { text, kind: 'done' };
    return { text, kind: 'active' };
  }

  function render(): void {
    const today = formatLocalDate(now());
    const read = readDailyState(storage);
    const notices: HTMLElement[] = [];
    if (target.kind === 'withdrawn') {
      const p = el(doc, 'p', 'dd-alert', 'Practice for this lesson is not available yet. ');
      p.setAttribute('role', 'status');
      p.dataset.withdrawnPack = target.id;
      p.append(link(doc, target.lessonPath, 'Open the full lesson'), '.');
      notices.push(p);
    }
    if (target.kind === 'unknown') {
      const p = el(doc, 'p', 'dd-alert', `No ${DAILY_FEATURE_NAME} pack is named "${target.text}". Search or pick one below.`);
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
    latestProgressById = new Map(progress?.packs.map((p) => [p.entry.id, p]) ?? []);
    renderToday(state, progress, today);
    renderYours(progress);
    renderStatuses(progress);
    if (filterInput && filterInput.value.trim() !== '') {
      applyFilter(false);
    }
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
    if (!state || !progress) {
      // Saved progress is unreadable or storage is blocked (the notice above says which). The
      // newcomer path needs no saved progress, so Today still offers Start here (pack-spec H2).
      state = createEmptyState();
      progress = computeHubProgress(index, state, today);
    }
    const started = startedPacks(progress);
    const streak = displayStreak(state, today);

    const head = el(doc, 'div', 'dd-hub-panel-head');
    const headLeft = el(doc, 'div');
    headLeft.append(
      el(doc, 'p', 'dd-hub-eyebrow', started.length === 0 ? 'Start here' : 'Daily session'),
      el(doc, 'h2', undefined, 'Today'),
    );
    headLeft.querySelector('h2')!.id = 'today-title';
    head.appendChild(headLeft);

    if (streak.current > 0) {
      head.appendChild(el(doc, 'span', 'dd-hub-streak-pill', `${streak.current}-day streak · best ${streak.best}`));
    } else if (streak.daysSince !== null && streak.daysSince > 1) {
      head.appendChild(el(doc, 'span', 'dd-hub-streak-pill is-idle', `Last active ${streak.daysSince}d ago`));
    }

    const body = el(doc, 'div', 'dd-hub-body');

    if (started.length === 0) {
      // First visit (pack-spec H2): start at the first pack in curriculum order, which the
      // server-rendered index already follows, then offer one pack from each later course.
      const starters: PackProgress[] = [];
      const seen = new Set<string>();
      for (const p of progress.packs) {
        if (seen.has(p.entry.course) || starters.length >= MAX_STARTERS) continue;
        seen.add(p.entry.course);
        starters.push(p);
      }
      const lead = starters[0];
      if (lead) {
        const card = el(doc, 'div', 'dd-hub-start-card');
        const info = el(doc, 'div', 'dd-hub-start-info');
        info.append(
          el(doc, 'span', 'dd-hub-chip', `${lead.entry.course} · ${lead.entry.moduleLabel}`),
          el(doc, 'p', 'dd-hub-start-title', lead.entry.title),
          el(doc, 'p', 'dd-hub-lead', `${lead.entry.units.length} units · 3–5 minutes each. Read one idea, check yourself, and build a streak.`),
        );
        const cta = link(doc, packRoute(lead.entry.id), 'Start first lesson \u2192', 'dd-btn dd-btn-primary dd-hub-cta');
        cta.dataset.hubStart = lead.entry.id;
        card.append(info, cta);
        body.appendChild(card);
      }
      if (starters.length > 1) {
        const altWrap = el(doc, 'div', 'dd-hub-alt-starts');
        altWrap.appendChild(el(doc, 'p', 'dd-hub-alt-label', 'Or start in another area'));
        const grid = el(doc, 'ul', 'dd-hub-alt-grid');
        for (const p of starters.slice(1)) {
          const li = el(doc, 'li');
          const a = link(doc, packRoute(p.entry.id), '', 'dd-hub-alt-card');
          a.append(
            el(doc, 'span', 'dd-hub-chip', `${p.entry.course} · ${p.entry.moduleLabel}`),
            el(doc, 'span', 'dd-hub-alt-title', p.entry.title),
            el(doc, 'span', 'dd-hub-alt-meta', `${p.entry.units.length} units \u2192`),
          );
          li.appendChild(a);
          grid.appendChild(li);
        }
        altWrap.appendChild(grid);
        body.appendChild(altWrap);
      }
    } else {
      const duePacks = progress.packs
        .filter((p) => p.due.length > 0)
        .sort((a, b) => (a.due[0][1] < b.due[0][1] ? -1 : a.due[0][1] > b.due[0][1] ? 1 : 0));
      const continuePack = started.find((p) => p.due.length > 0 || p.hasNew);

      if (streak.current === 0 && streak.daysSince !== null && streak.daysSince > 1) {
        body.appendChild(
          el(doc, 'p', 'dd-hub-lead', `Last practised ${streak.daysSince} days ago. Any unit starts a new streak.`),
        );
      }
      if (doneForToday) {
        body.appendChild(el(doc, 'p', 'dd-hub-lead', "You're done for today. Anything left keeps for another day."));
      }

      if (continuePack) {
        const cCard = el(doc, 'div', 'dd-hub-continue-card');
        const cInfo = el(doc, 'div', 'dd-hub-continue-info');
        cInfo.append(
          el(doc, 'span', 'dd-hub-chip', `${continuePack.entry.course} · ${continuePack.entry.moduleLabel}`),
          el(doc, 'p', 'dd-hub-start-title', continuePack.entry.title),
          el(
            doc,
            'p',
            'dd-hub-lead',
            `${continuePack.done} of ${continuePack.entry.units.length} units done${continuePack.due.length ? ` · ${continuePack.due.length} due today` : ''}`,
          ),
        );
        const go = link(
          doc,
          packRoute(continuePack.entry.id),
          `${doneForToday ? 'Optional: continue' : 'Continue'} \u2192`,
          doneForToday ? 'dd-btn dd-btn-quiet' : 'dd-btn dd-btn-primary dd-hub-cta',
        );
        go.dataset.hubContinue = continuePack.entry.id;
        go.setAttribute('aria-label', `${doneForToday ? 'Optional: continue' : 'Continue'}: ${continuePack.entry.title}`);
        cCard.append(cInfo, go);
        body.appendChild(cCard);
      }

      if (duePacks.length > 0) {
        const reviews = duePacks.reduce((n, p) => n + p.due.length, 0);
        const minutes = duePacks.reduce((n, p) => n + p.due.reduce((m, d) => m + d[2], 0), 0);
        const dueBox = el(doc, 'div', 'dd-hub-due-box');
        dueBox.appendChild(
          el(
            doc,
            'p',
            'dd-hub-due-summary',
            `${reviews} ${reviews === 1 ? 'review' : 'reviews'} due in ${duePacks.length} ${duePacks.length === 1 ? 'pack' : 'packs'} (about ${minutes} min).${
              minutes > SESSION_BUDGET_MINUTES ? ` A ${SESSION_BUDGET_MINUTES}-minute session covers part of it; the rest keeps.` : ''
            }`,
          ),
        );
        const list = el(doc, 'ul', 'dd-hub-due-list');
        for (const p of duePacks.slice(0, 6)) {
          const li = el(doc, 'li');
          const a = link(doc, packRoute(p.entry.id), '', 'dd-hub-due-row');
          a.append(
            el(doc, 'span', 'dd-hub-due-name', p.entry.title),
            el(doc, 'span', 'dd-hub-badge is-due', `${p.due.length} due`),
          );
          li.appendChild(a);
          list.appendChild(li);
        }
        dueBox.appendChild(list);
        body.appendChild(dueBox);
      } else {
        const upcoming = started
          .filter((p) => p.nextReviewAt !== null)
          .sort((a, b) => (a.nextReviewAt! < b.nextReviewAt! ? -1 : 1))[0];
        body.appendChild(
          el(
            doc,
            'p',
            'dd-hub-caught-up',
            upcoming
              ? `All caught up. Next review: ${humanDate(upcoming.nextReviewAt!)} (${upcoming.entry.title}).`
              : 'All caught up.',
          ),
        );
      }
    }

    todayEl.replaceChildren(head, body);
    todayEl.hidden = false;
  }

  function buildYourPackRow(p: PackProgress): HTMLLIElement {
    const li = el(doc, 'li', 'dd-hub-pack');
    li.dataset.yourPack = p.entry.id;
    const top = el(doc, 'div', 'dd-hub-pack-head');
    top.appendChild(link(doc, packRoute(p.entry.id), p.entry.title, 'dd-hub-your-link'));
    if (p.due.length > 0) {
      top.appendChild(el(doc, 'span', 'dd-hub-badge is-due', `${p.due.length} due`));
    } else if (p.done >= p.entry.units.length) {
      top.appendChild(el(doc, 'span', 'dd-hub-badge is-done', 'Done'));
    }
    const bar = el(doc, 'progress');
    bar.max = p.entry.units.length;
    bar.value = p.done;
    bar.setAttribute('aria-label', `${p.entry.title}: ${p.done} of ${p.entry.units.length} units done`);
    const meta = el(
      doc,
      'span',
      'dd-hub-meta',
      `${p.done} of ${p.entry.units.length} units${p.due.length ? ` · ${p.due.length} due` : ''}`,
    );
    li.append(top, bar, meta);
    return li;
  }

  function renderYours(progress: HubProgress | null): void {
    if (!yoursEl) return;
    const started = progress ? startedPacks(progress) : [];
    if (started.length === 0) {
      yoursEl.hidden = true;
      return;
    }
    const head = el(doc, 'div', 'dd-hub-panel-head');
    const headLeft = el(doc, 'div');
    headLeft.append(
      el(doc, 'p', 'dd-hub-eyebrow', 'In progress'),
      el(doc, 'h2', undefined, 'Your packs'),
    );
    headLeft.querySelector('h2')!.id = 'your-packs-title';
    head.append(headLeft, el(doc, 'span', 'dd-hub-count-pill', String(started.length)));

    const list = el(doc, 'ul', 'dd-hub-packs');
    for (const p of started.slice(0, MAX_VISIBLE_YOUR_PACKS)) {
      list.appendChild(buildYourPackRow(p));
    }
    const children: HTMLElement[] = [head, list];
    if (started.length > MAX_VISIBLE_YOUR_PACKS) {
      const more = el(doc, 'details', 'dd-hub-more-packs');
      more.appendChild(el(doc, 'summary', undefined, `Show all ${started.length} started packs`));
      const extraList = el(doc, 'ul', 'dd-hub-packs');
      for (const p of started.slice(MAX_VISIBLE_YOUR_PACKS)) {
        extraList.appendChild(buildYourPackRow(p));
      }
      more.appendChild(extraList);
      children.push(more);
    }
    yoursEl.replaceChildren(...children);
    yoursEl.hidden = false;
  }

  function renderStatuses(progress: HubProgress | null): void {
    const byId = new Map(progress?.packs.map((p) => [p.entry.id, p]) ?? []);
    for (const node of root.querySelectorAll<HTMLElement>('[data-pack-status]')) {
      const status = formatStatusText(byId.get(node.dataset.packStatus ?? ''));
      node.textContent = status.text;
      node.dataset.statusKind = status.kind;
    }
  }

  function applyFilter(shouldAnnounce = true): void {
    const query = (filterInput?.value ?? '').trim().toLowerCase();
    const tokens = query.split(/\s+/).filter(Boolean);
    const searching = tokens.length > 0;

    if (clearBtn) clearBtn.hidden = !searching;
    if (trackBar) trackBar.hidden = searching || trackEls.length <= 1;
    if (tracksWrap) tracksWrap.hidden = searching;
    for (const node of root.querySelectorAll<HTMLElement>('[data-hub-hide-on-search]')) {
      node.hidden = searching;
    }

    if (!searching) {
      if (resultsEl) {
        resultsEl.replaceChildren();
        resultsEl.hidden = true;
      }
      if (countEl) countEl.textContent = '';
      return;
    }

    const matches = indexedRows.filter((item) => tokens.every((t) => item.haystack.includes(t)));
    const shown = matches.slice(0, MAX_SEARCH_RESULTS);

    if (resultsEl) {
      if (shown.length === 0) {
        const empty = el(doc, 'p', 'dd-hub-empty', `No packs match "${query}". Try a topic name, course (CKA, CKAD), or module number.`);
        resultsEl.replaceChildren(empty);
      } else {
        const ul = el(doc, 'ul', 'dd-hub-pack-grid dd-hub-results-grid');
        for (const item of shown) {
          const li = el(doc, 'li', 'dd-hub-pack-card');
          const a = link(doc, packRoute(item.id), '', 'dd-hub-pack-link');
          const crumb = item.sectionLabel ? `${item.trackLabel} › ${item.sectionLabel}` : item.trackLabel;
          a.append(
            el(doc, 'span', 'dd-hub-result-crumb', crumb),
            el(doc, 'span', 'dd-hub-pack-title', item.title),
            el(doc, 'span', 'dd-hub-pack-meta', item.meta),
          );
          const status = formatStatusText(latestProgressById.get(item.id));
          const st = el(doc, 'span', 'dd-hub-pack-status', status.text);
          st.dataset.statusKind = status.kind;
          li.append(a, st);
          ul.appendChild(li);
        }
        const nodes: HTMLElement[] = [ul];
        if (matches.length > shown.length) {
          nodes.push(
            el(
              doc,
              'p',
              'dd-hub-search-cap',
              `Showing the first ${shown.length} of ${matches.length} matches. Add another word to narrow further.`,
            ),
          );
        }
        resultsEl.replaceChildren(...nodes);
      }
      resultsEl.hidden = false;
    }

    const message =
      matches.length === 0
        ? `No packs match "${query}".`
        : `${matches.length} of ${indexedRows.length} packs match.`;
    if (countEl) countEl.textContent = message;
    if (shouldAnnounce) announce(message);
  }

  // Wire up track tabs when multiple tracks exist.
  if (trackBar && trackEls.length > 1) {
    trackBar.hidden = false;
    for (const tab of trackTabEls) {
      tab.addEventListener('click', () => {
        const key = tab.dataset.hubTrackTab ?? '';
        if (key) setActiveTrack(key);
      });
    }
    setActiveTrack(activeTrack);
  }

  initSubfilters();

  if (filterWrap && filterInput) {
    filterWrap.hidden = false;
    filterInput.addEventListener('input', () => applyFilter(true));
    clearBtn?.addEventListener('click', () => {
      filterInput.value = '';
      applyFilter(false);
      filterInput.focus();
    });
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
  if (target.kind === 'anchor') revealAnchor(options.hash ?? window.location.hash);
  if (target.kind === 'unknown') filterInput?.focus();

  // A fragment typed or followed while the hub is open gets the same treatment as on load.
  doc.defaultView?.addEventListener('hashchange', () => {
    const nextHash = doc.defaultView!.location.hash;
    target = resolveLegacyHash(nextHash, index, hubAnchors, withdrawn);
    if (target.kind === 'pack') {
      navigate(target.route);
      return;
    }
    render();
    if (target.kind === 'anchor') revealAnchor(nextHash);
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
