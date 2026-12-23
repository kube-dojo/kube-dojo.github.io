import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { transform } from '@astrojs/compiler-rs';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { createServer } from 'vite';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { parse } from 'yaml';
import {
  LAB_STORAGE_KEY,
  exportProgress,
  getLabStatus,
  getProgress,
  importProgress,
  markCompleted,
  markStarted,
  undoCompleted,
} from '../src/design-preview/LabProgress';
import { initLabBanners } from '../src/design-preview/lab-banner';

const LAB = 'cka-2.1-pods';
let saved: string | null;
const storage = {
  getItem: vi.fn((): string | null => saved),
  setItem: vi.fn((_key: string, value: string) => { saved = value; }),
};

beforeEach(() => {
  saved = null;
  storage.getItem.mockReset().mockImplementation(() => saved);
  storage.setItem.mockReset().mockImplementation((_key, value) => { saved = value; });
  vi.stubGlobal('localStorage', storage);
  vi.useFakeTimers({ now: new Date('2026-12-22T12:00:00.000Z') });
  return () => { vi.unstubAllGlobals(); vi.useRealTimers(); };
});

const blocked = () => { throw new DOMException('blocked', 'SecurityError'); };
const full = () => { throw new DOMException('full', 'QuotaExceededError'); };
const at = (time: string) => vi.setSystemTime(new Date(time));
const status = () => { const result = getLabStatus(LAB); return result.ok ? result.value?.status ?? null : result.error; };

const reads = { getLabStatus: () => getLabStatus(LAB), getProgress, exportProgress };
const writes = {
  markStarted: () => markStarted(LAB),
  markCompleted: () => markCompleted(LAB),
  undoCompleted: () => undoCompleted(LAB),
  importProgress: () => importProgress(JSON.stringify({ [LAB]: { status: 'completed', startedAt: '2026-01-01', completedAt: '2026-01-01' } })),
};

describe('saving a lab mark', () => {
  it('goes from not started to in progress, completed and back (defect class: a change that is reported but not saved)', () => {
    expect(status()).toBeNull();
    expect(markStarted(LAB)).toEqual({ ok: true, value: { status: 'started', startedAt: '2026-12-22T12:00:00.000Z' } });
    at('2026-12-22T13:00:00.000Z');
    expect(markCompleted(LAB)).toMatchObject({ ok: true, value: { status: 'completed', startedAt: '2026-12-22T12:00:00.000Z', completedAt: '2026-12-22T13:00:00.000Z' } });
    at('2026-12-22T14:00:00.000Z');
    const undone = { status: 'started', startedAt: '2026-12-22T12:00:00.000Z', undoneAt: '2026-12-22T14:00:00.000Z' };
    expect(undoCompleted(LAB)).toEqual({ ok: true, value: undone });
    expect(JSON.parse(saved!)).toEqual({ [LAB]: undone });
  });

  it('opening a completed or undone lab changes nothing (defect class: a launch that gives or takes credit)', () => {
    markCompleted(LAB);
    markStarted(LAB);
    expect(status()).toBe('completed');
    undoCompleted(LAB);
    const before = saved;
    markStarted(LAB);
    expect(saved).toBe(before);
  });

  it.each(Object.entries({ ...reads, ...writes }))('%s says when storage is unavailable (defect class: a swallowed storage error)', (_name, call) => {
    storage.getItem.mockImplementation(blocked);
    expect(call()).toEqual({ ok: false, error: 'unavailable' });
    vi.stubGlobal('localStorage', undefined);
    expect(call()).toEqual({ ok: false, error: 'unavailable' });
  });

  describe.each(['{"cka-2.1-pods":', '[]', 'null', '"text"'])('with the unreadable record %s', (record) => {
    it.each(Object.entries({ ...reads, ...writes }))('%s says so and leaves it alone (defect class: an unreadable record replaced by an empty one)', (_name, call) => {
      saved = record;
      expect(call()).toEqual({ ok: false, error: 'invalid' });
      expect(storage.setItem).not.toHaveBeenCalled();
    });
  });

  it('keeps an entry that it does not know, and does not change that lab (defect class: a write that loses another lab)', () => {
    const unknown = { status: 'paused', startedAt: '2026-01-01' };
    saved = JSON.stringify({ other: unknown, [LAB]: unknown });
    expect(markCompleted(LAB)).toEqual({ ok: false, error: 'invalid' });
    expect(markCompleted('third').ok).toBe(true);
    expect(JSON.parse(saved)).toMatchObject({ other: unknown, [LAB]: unknown, third: { status: 'completed' } });
    expect(getProgress()).toMatchObject({ ok: true, value: { third: { status: 'completed' } } });
  });

  it.each(Object.entries(writes))('%s says when the write failed (defect class: "saved" shown for a mark that is lost)', (name, call) => {
    if (name === 'undoCompleted') markCompleted(LAB);
    const before = saved;
    storage.setItem.mockImplementation(full);
    expect(call()).toEqual({ ok: false, error: 'write-failed' });
    expect(saved).toBe(before);
  });
});

describe('merging a backup', () => {
  const completed = (completedAt: string) => ({ status: 'completed', startedAt: '2026-12-01T00:00:00.000Z', completedAt });
  const undone = (undoneAt: string) => ({ status: 'started', startedAt: '2026-12-01T00:00:00.000Z', undoneAt });
  const started = { status: 'started', startedAt: '2026-12-01T00:00:00.000Z' };
  const EARLY = '2026-12-02T00:00:00.000Z';
  const LATE = '2026-12-03T00:00:00.000Z';

  it.each([
    ['an older completion does not replace a newer undo', undone(LATE), completed(EARLY), false],
    ['a newer completion replaces an older undo', undone(EARLY), completed(LATE), true],
    ['a newer undo replaces an older completion', completed(EARLY), undone(LATE), true],
    ['an older undo does not replace a newer completion', completed(LATE), undone(EARLY), false],
    ['a completion without a time does not replace an undo', undone(EARLY), { status: 'completed', startedAt: EARLY }, false],
    ['a completion replaces a lab that was only started', started, completed(EARLY), true],
    ['also when the completion has no time', started, { status: 'completed', startedAt: EARLY }, true],
    ['a newer completion replaces an older completion', completed(EARLY), completed(LATE), true],
    ['an older completion does not replace a newer completion', completed(LATE), completed(EARLY), false],
    ['a newer undo replaces an older undo', undone(EARLY), undone(LATE), true],
    ['a started lab does not replace a completion', completed(EARLY), started, false],
    ['an undo is kept when both are in progress', started, undone(EARLY), true],
    ['an unknown entry is not imported', started, { status: 'paused', startedAt: LATE }, false],
  ])('%s (defect class: a merge that ignores the order of events)', (_name, current, imported, taken) => {
    saved = JSON.stringify({ [LAB]: current });
    expect(importProgress(JSON.stringify({ [LAB]: imported }))).toEqual({ ok: true, value: taken ? 1 : 0 });
    expect(JSON.parse(saved)[LAB]).toEqual(taken ? imported : current);
  });

  it('gives the same result for every order of the backups (defect class: a result that depends on which file is imported first)', () => {
    const backups = [started, completed('2026-12-02T12:00:00.000Z'), undone('2026-12-02T13:00:00.000Z'), completed('2026-12-02T14:00:00.000Z')];
    const orders = (items: object[]): object[][] => (items.length < 2 ? [items] : items.flatMap((item, i) => orders(items.toSpliced(i, 1)).map((rest) => [item, ...rest])));
    for (const [last, all] of [[backups[3], backups], [backups[2], backups.slice(0, 3)]] as const) {
      for (const order of orders([...all])) {
        saved = null;
        for (const entry of order) importProgress(JSON.stringify({ [LAB]: entry }));
        expect(JSON.parse(saved!)[LAB]).toEqual(last);
      }
    }
  });

  it('a backup made before the undo does not bring the completion back, also when the clock was set back (defect class: an undone lab that returns)', () => {
    markCompleted(LAB);
    const backup = exportProgress();
    at('2026-12-22T11:00:00.000Z');
    undoCompleted(LAB);
    expect(backup.ok && importProgress(backup.value)).toEqual({ ok: true, value: 0 });
    expect(status()).toBe('started');
    markCompleted(LAB);
    const undoneOnly = JSON.stringify({ [LAB]: undone('2026-12-22T12:00:00.001Z') });
    expect(importProgress(undoneOnly)).toEqual({ ok: true, value: 0 });
    expect(status()).toBe('completed');
  });

  it.each(['not json', '[]'])('refuses the backup %j and changes nothing (defect class: a bad file that empties the record)', (backup) => {
    markCompleted(LAB);
    const before = saved;
    expect(importProgress(backup)).toEqual({ ok: false, error: 'invalid' });
    expect(saved).toBe(before);
  });

  it('uses the key of the live site (defect class: marks that the live site cannot find)', () => {
    markStarted(LAB);
    expect(LAB_STORAGE_KEY).toBe('kubedojo-labs');
    expect(storage.setItem).toHaveBeenCalledWith('kubedojo-labs', expect.any(String));
  });
});

describe('the lab banner', () => {
  const html: Record<string, string> = {};
  const LESSONS = ['k8s/cka/part2-workloads-scheduling/module-2.1-pods.md', 'k8s/ckad/part2-deployment/module-2.3-kustomize.md'];
  /** The lab of a real lesson, as its English (`''`) or Ukrainian (`'uk/'`) page gives it. */
  const labOf = (locale: string, lesson: string) => parse(readFileSync(resolve(import.meta.dirname, '../src/content/docs', locale, lesson), 'utf8').split(/^---$/m)[1]).lab;

  // The real markup of LabBanner.astro, compiled the way Astro does it, without its style and script.
  beforeAll(async () => {
    const server = await createServer({
      configFile: false,
      logLevel: 'silent',
      plugins: [{
        name: 'lab-banner-markup',
        enforce: 'pre',
        resolveId: (id) => (/astro&type=(style|script)/.test(id) ? '\0empty' : null),
        load(id) {
          if (id === '\0empty') return '';
          if (!id.endsWith('.astro')) return null;
          return transform(readFileSync(id, 'utf8'), {
            filename: id,
            internalURL: '@astrojs/runtime/compiler-runtime',
            resultScopedSlot: true,
            resolvePath: (specifier: string) => specifier,
          }).code;
        },
      }],
    });
    try {
      const { default: LabBanner } = await server.ssrLoadModule(resolve(import.meta.dirname, '../src/design-preview/LabBanner.astro'));
      const container = await AstroContainer.create();
      for (const lesson of LESSONS) {
        for (const locale of ['', 'uk/']) {
          html[locale + lesson] = await container.renderToString(LabBanner, { props: { ...labOf(locale, lesson), id: LAB }, request: new Request(`https://kube-dojo.github.io/${locale}k8s/`) });
        }
      }
    } finally {
      await server.close();
    }
  }, 60_000);

  const banner = () => document.querySelector<HTMLElement>('[data-lab-banner]')!;
  const find = (selector: string) => banner().querySelector<HTMLElement>(selector)!;
  // Only the banner: its script stays out, because the test calls the script's function itself.
  const open = (locale = '', lesson = LESSONS[0]) => {
    document.body.replaceChildren(new DOMParser().parseFromString(html[locale + lesson], 'text/html').querySelector('[data-lab-banner]')!);
    initLabBanners();
  };
  const press = (selector: string) => { find(selector).focus(); find(selector).click(); };
  /** What a learner can see: the state, the buttons and the message. */
  const seen = () => ({
    state: find('[role="status"] > :not([hidden])').textContent!.replace(/\s+/g, ' ').trim(),
    buttons: [...banner().querySelectorAll('button')].filter((button) => !button.hidden).map((button) => button.textContent),
    alert: find('[role="alert"]').textContent,
  });
  const NEW = { state: '▷ Not started yet', buttons: [], alert: '' };
  const STARTED = { state: '◔ In progress', buttons: ['Mark as completed'], alert: '' };
  const COMPLETED = { state: '✓ Completed', buttons: ['Undo completion'], alert: '' };

  it('launch, complete, undo: shows what is saved, and opening the lab gives no credit (defect class: credit without a saved mark)', () => {
    open();
    expect(seen()).toEqual(NEW);
    press('[data-lab-launch]');
    expect(seen()).toEqual(STARTED);
    expect(status()).toBe('started');
    press('[data-lab-complete]');
    expect(seen()).toEqual(COMPLETED);
    expect(status()).toBe('completed');
    expect(document.activeElement).toBe(find('[data-lab-undo]'));
    press('[data-lab-undo]');
    expect(seen()).toEqual(STARTED);
    expect(status()).toBe('started');
    expect(document.activeElement).toBe(find('[data-lab-complete]'));
    open();
    expect(seen()).toEqual(STARTED);
  });

  it.each([
    ['[data-lab-launch]', () => {}, NEW],
    ['[data-lab-complete]', () => markStarted(LAB), STARTED],
    ['[data-lab-undo]', () => markCompleted(LAB), COMPLETED],
  ])('a failed write on %s keeps the old state and shows an alert, until a write works (defect class: a failed save shown as saved)', (button, before, old) => {
    before();
    open();
    storage.setItem.mockImplementation(full);
    press(button);
    expect(seen()).toEqual({ ...old, alert: expect.stringContaining('not saved') });
    expect(document.activeElement).toBe(find(button));
    storage.setItem.mockImplementation((_key, value) => { saved = value; });
    press(button);
    expect(seen().alert).toBe('');
    expect(seen().state).not.toBe(old.state);
  });

  it('counts a middle click as opening the lab, and a right click not (defect class: an opened lab that stays "not started")', () => {
    open();
    const click = (button: number) => find('[data-lab-launch]').dispatchEvent(new MouseEvent('auxclick', { button, bubbles: true, cancelable: true }));
    click(2);
    expect(seen()).toEqual(NEW);
    expect(click(1)).toBe(true); // Not cancelled: the browser still opens the lab.
    expect(seen()).toEqual(STARTED);
    expect(status()).toBe('started');
  });

  it('keeps the alert of a failed save until this lab changes (defect class: a lost mark whose message disappears)', () => {
    const otherTab = (change: () => unknown) => {
      storage.setItem.mockImplementation((_key, value) => { saved = value; });
      change();
      window.dispatchEvent(Object.assign(new Event('storage'), { key: LAB_STORAGE_KEY }));
    };
    markStarted(LAB);
    markCompleted('other');
    open();
    storage.setItem.mockImplementation(full);
    press('[data-lab-complete]');
    const failed = { ...STARTED, alert: expect.stringContaining('not saved') };
    otherTab(() => undoCompleted('other'));
    expect(seen()).toEqual(failed);
    press('[data-lab-launch]'); // Opens the lab again; there is nothing to save.
    expect(seen()).toEqual(failed);
    saved = null; // Another tab cleared everything: the completion is still not saved.
    window.dispatchEvent(Object.assign(new Event('storage'), { key: null }));
    expect(seen()).toEqual({ ...NEW, alert: failed.alert });
    otherTab(() => markCompleted(LAB));
    expect(seen()).toEqual(COMPLETED);
  });

  it('shows no alert when another tab saved the same change in the same moment (defect class: "Completed" next to "not saved")', () => {
    markStarted(LAB);
    open();
    storage.setItem.mockImplementationOnce(() => { markCompleted(LAB); return full(); });
    press('[data-lab-complete]');
    expect(seen()).toEqual(COMPLETED);
    window.dispatchEvent(Object.assign(new Event('storage'), { key: LAB_STORAGE_KEY }));
    expect(seen()).toEqual(COMPLETED);
  });

  it.each([
    ['blocked storage', () => { storage.getItem.mockImplementation(blocked); }, 'does not let the site save'],
    ['an unreadable record', () => { saved = '{'; }, 'cannot be read'],
  ])('with %s, says that progress is unavailable and offers no mark (defect class: unknown progress shown as "not started")', (_name, breakStorage, message) => {
    breakStorage();
    open();
    expect(seen()).toEqual({ state: '! Progress unavailable', buttons: [], alert: expect.stringContaining(message) });
  });

  it('follows a change in another tab (defect class: two tabs that disagree)', () => {
    open();
    markCompleted(LAB);
    window.dispatchEvent(Object.assign(new Event('storage'), { key: LAB_STORAGE_KEY }));
    expect(seen()).toEqual(COMPLETED);
    saved = null;
    window.dispatchEvent(Object.assign(new Event('storage'), { key: null }));
    expect(seen()).toEqual(NEW);
  });

  /** The parts of the banner that a learner can see now, by name. */
  const parts = () => {
    const visible = (selector: string) => [...banner().querySelectorAll<HTMLElement>(selector)].filter((part) => !part.hidden).map((part) => {
      const copy = part.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('[hidden]').forEach((hidden) => hidden.remove());
      return copy.textContent!.replace(/\s+/g, ' ').trim();
    }).filter(Boolean);
    const selectors = { title: '.kd-lab-title', state: '[role="status"]', facts: 'li', launch: '[data-lab-launch]', complete: '[data-lab-complete]', undo: '[data-lab-undo]', alert: '[role="alert"]', note: '.kd-lab-note' };
    const found = new Map([['label', [banner().getAttribute('aria-label')!]]]);
    for (const [name, selector] of Object.entries(selectors)) if (visible(selector).length > 0) found.set(name, visible(selector));
    return found;
  };

  it.each([
    ['before launch', () => {}, ''],
    ['in progress', () => { markStarted(LAB); }, ''],
    ['completed', () => { markCompleted(LAB); }, ''],
    ['after a failed save', () => { storage.setItem.mockImplementation(full); }, '[data-lab-launch]'],
    ['with blocked storage', () => { storage.getItem.mockImplementation(blocked); }, ''],
    ['with an unreadable record', () => { saved = '{'; }, ''],
  ])('%s, shows the same parts in both languages, each in its own language (defect class: English text on a Ukrainian page)', (_name, prepare, button) => {
    prepare();
    const [en, uk] = ['', 'uk/'].map((locale) => { open(locale); if (button) press(button); return parts(); });
    expect([...uk.keys()]).toEqual([...en.keys()]);
    expect([...uk.values()].flat().filter((text) => /[a-z]/i.test(text.replace(/Killercoda|Kubernetes/g, '')))).toEqual([]);
    expect([...en.values()].flat().filter((text) => /[а-яіїєґ]/i.test(text))).toEqual([]);
  });

  it.each(LESSONS)('gives the same facts about the lab of %s in both languages (defect class: two durations for one lab)', (lesson) => {
    const ukrainian: Record<string, string> = {
      'Kubernetes cluster': 'Кластер Kubernetes',
      'Beginner level': 'Початковий рівень',
      'Intermediate level': 'Середній рівень',
      'Advanced level': 'Високий рівень',
    };
    const [en, uk] = ['', 'uk/'].map((locale) => { open(locale, lesson); return parts().get('facts')!; });
    expect(en).toHaveLength(3);
    expect(uk).toEqual(en.map((fact) => ukrainian[fact] ?? fact.replace(/\bmin(utes)?\b/, 'хв').replace('-', '–')));
    expect(labOf('uk/', lesson).id).toBe(labOf('', lesson).id);
  });
});
