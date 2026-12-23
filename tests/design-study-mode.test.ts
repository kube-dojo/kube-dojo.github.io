import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PRE_PAINT, STUDY_MODE_KEY, initStudyMode, parseStudyMode } from '../src/design-preview/study-mode';

const ISLES = '{"v":1,"mode":"isles"}';
const ATLAS = '{"v":1,"mode":"atlas"}';
let saved: string | null = null;
const storage = {
  getItem: vi.fn((): string | null => saved),
  setItem: vi.fn((_key: string, value: string) => { saved = value; }),
};
const blocked = () => { throw new DOMException('blocked', 'SecurityError'); };

const mode = () => document.documentElement.dataset.mode;
const pressed = () => [...document.querySelectorAll('[aria-pressed="true"]')].map((button) => button.getAttribute('data-study-mode'));
const message = () => document.querySelector('[data-study-alert]')!.textContent;
const click = (name: string) => document.querySelector<HTMLElement>(`[data-study-mode="${name}"] span`)!.click();
const otherTab = (key: string | null) => window.dispatchEvent(Object.assign(new Event('storage'), { key }));

vi.stubGlobal('localStorage', storage);
initStudyMode();

beforeEach(() => {
  storage.getItem.mockReset().mockImplementation(() => saved);
  storage.setItem.mockReset().mockImplementation((_key, value) => { saved = value; });
  const group = '<button data-study-mode="atlas"><span>A</span></button><button data-study-mode="isles"><span>I</span></button>';
  document.body.innerHTML = `<div>${group}</div><div>${group}</div><p data-study-alert="Not saved."></p>`;
  saved = null;
  otherTab(null);
});

describe('the saved look', () => {
  it.each([
    [ISLES, 'isles'], [ATLAS, 'atlas'], [null, 'atlas'], ['', 'atlas'], ['isles', 'atlas'], ['"isles"', 'atlas'], ['null', 'atlas'], ['[]', 'atlas'],
    ['{"v":2,"mode":"isles"}', 'atlas'], ['{"mode":"isles"}', 'atlas'], ['{"v":1,"mode":"dark"}', 'atlas'], ['{"v":1}', 'atlas'],
  ])('reads %j as %s, before the first paint and after it, and leaves it as it is (defect class: two readers that disagree)', (raw, expected) => {
    saved = raw;
    delete document.documentElement.dataset.mode;
    new Function(PRE_PAINT)();
    expect(mode()).toBe(expected);
    expect(parseStudyMode(raw)).toBe(expected);
    otherTab(STUDY_MODE_KEY);
    expect(mode()).toBe(expected);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('is Cloud Atlas when the browser blocks storage (defect class: a script error in the head)', () => {
    storage.getItem.mockImplementation(blocked);
    document.documentElement.dataset.mode = 'isles';
    new Function(PRE_PAINT)();
    expect(mode()).toBe('atlas');
  });

  it('is set by a script of less than 350 bytes (defect class: a head that delays every page)', () => {
    expect(new TextEncoder().encode(PRE_PAINT).length).toBeLessThan(350);
  });
});

describe('the switch', () => {
  it('saves the choice, then shows it on every copy of the switch (defect class: a choice that is lost)', () => {
    click('isles');
    expect(storage.setItem.mock.calls).toEqual([[STUDY_MODE_KEY, ISLES]]);
    expect([mode(), pressed(), message()]).toEqual(['isles', ['isles', 'isles'], '']);
    click('atlas');
    expect([mode(), pressed(), saved]).toEqual(['atlas', ['atlas', 'atlas'], ATLAS]);
  });

  it('changes nothing but the message when the save fails (defect class: an unsaved choice shown as saved)', () => {
    storage.setItem.mockImplementation(blocked);
    click('isles');
    expect([mode(), pressed(), message()]).toEqual(['atlas', ['atlas', 'atlas'], 'Not saved.']);
    storage.setItem.mockImplementation((_key, value) => { saved = value; });
    click('isles');
    expect([mode(), message()]).toEqual(['isles', '']);
  });

  it('does not write when the learner picks the look that is already on (defect class: an unreadable record overwritten without a choice)', () => {
    saved = '{"v":2,"mode":"isles"}';
    click('atlas');
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('follows another tab, and ignores its other keys (defect class: two tabs in different looks)', () => {
    saved = ISLES;
    otherTab('kubedojo-progress');
    expect(mode()).toBe('atlas');
    otherTab(STUDY_MODE_KEY);
    expect([mode(), pressed()]).toEqual(['isles', ['isles', 'isles']]);
    saved = null;
    otherTab(null);
    expect(mode()).toBe('atlas');
  });

  it('follows a change made while the page was in the back-forward cache (defect class: the old look after Back)', () => {
    saved = ISLES;
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
    expect(mode()).toBe('isles');
  });
});
