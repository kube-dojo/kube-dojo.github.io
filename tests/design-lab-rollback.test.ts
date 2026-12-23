import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as live from '../src/components/LabProgress';
import * as preview from '../src/design-preview/LabProgress';

// If the new design is withdrawn, the live code reads what the new code saved (docs/design/design.md §3).
const saved = new Map<string, string>();
beforeEach(() => {
  saved.clear();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => { saved.set(key, value); },
  });
  preview.markStarted('started');
  preview.markCompleted('completed');
  preview.markCompleted('undone');
  preview.undoCompleted('undone');
  preview.markCompleted('completed-again');
  preview.undoCompleted('completed-again');
  preview.markCompleted('completed-again');
  return () => vi.unstubAllGlobals();
});

const statuses = () => Object.fromEntries(Object.entries(live.getProgress()).map(([id, entry]) => [id, entry.status]));
const expected = { started: 'started', completed: 'completed', undone: 'started', 'completed-again': 'completed' };

describe('the live code on records of the preview', () => {
  it('reads every lab, and an undone lab as in progress (defect class: a rollback that loses marks or brings credit back)', () => {
    expect(statuses()).toEqual(expected);
    expect(live.getLabStatus('undone')?.status).toBe('started');
    expect(live.getTrackProgress('')).toEqual({ completed: 2, started: 2, total: 4 });
  });

  it('keeps every lab when it writes (defect class: a rollback that loses marks at the first click)', () => {
    live.markStarted('undone');
    expect(statuses()).toEqual(expected);
    live.markCompleted('undone');
    live.markStarted('new');
    expect(statuses()).toEqual({ ...expected, undone: 'completed', new: 'started' });
  });

  it('exports and imports the records (defect class: a backup that the live code cannot read)', () => {
    const backup = live.exportProgress();
    saved.clear();
    expect(live.importProgress(backup)).toBe(4);
    expect(statuses()).toEqual(expected);
  });

  it('writes records that the preview reads again (defect class: marks lost when the new design returns)', () => {
    live.markCompleted('undone');
    expect(preview.getLabStatus('undone')).toMatchObject({ ok: true, value: { status: 'completed' } });
    expect(preview.undoCompleted('undone')).toMatchObject({ ok: true, value: { status: 'started' } });
  });
});
