import { beforeEach, describe, expect, it, vi } from 'vitest';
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
