import { describe, expect, it } from 'vitest';
import { buildLessonCatalog, countLessonProgress, lessonCompletion } from '../src/scripts/progress-catalog';
import { prepareProgressImport } from '../src/scripts/progress-data';
import {
  findLessonRoute, lessonIsComplete, PROGRESS_KEY, readSavedProgress, routeIsComplete, setLessonComplete,
} from '../src/scripts/progress-state';

const catalog = buildLessonCatalog([
  { source: 'src/content/docs/ai/module-1.md', pathname: '/ai/lesson/' },
  { source: 'src/content/docs/uk/ai/module-1.md', pathname: '/uk/ai/lesson/' },
]);
function fixture(initial: string | null, failWrite = false) {
  let raw = initial;
  const writes: string[] = [];
  const storage = () => ({
    getItem(key: string) { expect(key).toBe(PROGRESS_KEY); return raw; },
    setItem(key: string, value: string) {
      expect(key).toBe(PROGRESS_KEY);
      if (failWrite) throw new Error('Quota exceeded');
      writes.push(value); raw = value;
    },
  });
  return { storage, writes, raw: () => raw };
}

describe('shared lesson completion', () => {
  it('reflects a Ukrainian mark in the shared lesson and preserves unrelated keys', () => {
    const f = fixture('{"retired":17}');
    const result = setLessonComplete(f.storage, catalog, 'uk/ai/lesson', true, 100);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('Expected write');
    expect(lessonIsComplete(catalog[0], result.data)).toBe(true);
    expect(countLessonProgress(catalog, Object.keys(result.data))).toMatchObject({ completed: 1, unknownKeys: ['retired'] });
    expect(JSON.parse(f.raw()!)).toEqual({ retired: 17, 'uk/ai/lesson': 100 });
  });

  it('explicit undo removes both language marks but retains other records', () => {
    const f = fixture('{"ai/lesson":1,"uk/ai/lesson":2,"retired":17}');
    expect(setLessonComplete(f.storage, catalog, 'ai/lesson', false)).toEqual({ ok: true, data: { retired: 17 } });
    expect(JSON.parse(f.raw()!)).toEqual({ retired: 17 });
  });

  it('reads fresh state on each operation', () => {
    const f = fixture(null);
    setLessonComplete(f.storage, catalog, 'ai/lesson', true, 100);
    setLessonComplete(f.storage, catalog, 'uk/ai/lesson', true, 101);
    expect(readSavedProgress(f.storage)).toEqual({ ok: true, data: { 'ai/lesson': 100, 'uk/ai/lesson': 101 } });
  });

  it('retains malformed raw data and performs no write', () => {
    const f = fixture('null');
    expect(setLessonComplete(f.storage, catalog, 'ai/lesson', true)).toEqual({ ok: false, reason: 'invalid', raw: 'null' });
    expect(f.writes).toHaveLength(0);
    expect(f.raw()).toBe('null');
  });

  it('reports unavailable storage access and failed persistence', () => {
    expect(readSavedProgress(() => { throw new Error('SecurityError'); })).toEqual({ ok: false, reason: 'unavailable' });
    const f = fixture('{"retired":17}', true);
    expect(setLessonComplete(f.storage, catalog, 'ai/lesson', true)).toEqual({ ok: false, reason: 'write' });
    expect(f.raw()).toBe('{"retired":17}');
  });

  it('refuses non-lessons and invalid completion timestamps without writes', () => {
    const f = fixture(null);
    expect(setLessonComplete(f.storage, catalog, 'progress', true)).toMatchObject({ ok: false, reason: 'unknown-lesson' });
    expect(setLessonComplete(f.storage, catalog, 'ai/lesson', true, NaN)).toMatchObject({ ok: false, reason: 'timestamp' });
    expect(f.writes).toHaveLength(0);
  });
});

describe('split module progress (#4104)', () => {
  const P = 'k8s/cka/part3-services-networking/module-3.1-services';
  const C1 = `${P}/lesson-1`, C2 = `${P}/lesson-2`, UK = `uk/${P}`;
  const doc = (path: string) => `src/content/docs/${path}.md`;
  const split = buildLessonCatalog([
    { source: doc(P), pathname: `/${P}/` },
    { source: doc(`uk/${P}`), pathname: `/${UK}/` },
    { source: doc(C1), pathname: `/${C1}/` },
    { source: doc(C1), pathname: `/uk/${C1}/` },
    { source: doc(C2), pathname: `/${C2}/` },
  ], [{ parent: P, requiredChildren: [C1, C2], preSplitDigest: `sha256:${'7'.repeat(64)}` }]);
  const completion = (data: Record<string, number>) => lessonCompletion(split[0], key => Object.hasOwn(data, key));

  it('EN child: a partial or translated-route child set never completes the rollup early', () => {
    const f = fixture(null);
    setLessonComplete(f.storage, split, C1, true, 10);
    expect(completion(JSON.parse(f.raw()!))).toEqual({ complete: false, basis: [], children: { completed: 1, total: 2 } });
    setLessonComplete(f.storage, split, C2, true, 11);
    expect(completion(JSON.parse(f.raw()!))).toMatchObject({ complete: true, basis: ['required-lessons'] });
    expect(countLessonProgress(split, Object.keys(JSON.parse(f.raw()!)))).toMatchObject({ total: 1, completed: 1 });
    // Undoing one child through its fallback route removes only that child.
    setLessonComplete(f.storage, split, `uk/${C1}`, false);
    expect(JSON.parse(f.raw()!)).toEqual({ [C2]: 11 });
  });

  it('legacy EN seed: an old module mark is history, counted once, never child evidence or rewritable', () => {
    const f = fixture(JSON.stringify({ [P]: 5 }));
    const data = JSON.parse(f.raw()!);
    expect(completion(data)).toEqual({ complete: true, basis: ['legacy'], children: { completed: 0, total: 2 } });
    expect(countLessonProgress(split, Object.keys(data))).toMatchObject({ completed: 1, legacyOnly: 1, unknownKeys: [] });
    expect(routeIsComplete(findLessonRoute(split, C1)!, data)).toBe(false);
    expect(setLessonComplete(f.storage, split, P, false)).toEqual({ ok: false, reason: 'legacy' });
    expect(setLessonComplete(f.storage, split, P, true, 9)).toEqual({ ok: false, reason: 'legacy' });
    expect(f.writes).toHaveLength(0);
  });

  it('UK click/undo: the unsplit translation and the EN children never change each other', () => {
    const f = fixture(JSON.stringify({ [P]: 5, [C1]: 10 }));
    setLessonComplete(f.storage, split, UK, true, 20);
    const marked = JSON.parse(f.raw()!);
    expect(routeIsComplete(findLessonRoute(split, UK)!, marked)).toBe(true);
    expect(routeIsComplete(findLessonRoute(split, C2)!, marked)).toBe(false);
    expect(completion(marked)).toMatchObject({ basis: ['whole-module', 'legacy'], children: { completed: 1, total: 2 } });
    setLessonComplete(f.storage, split, UK, false);
    expect(JSON.parse(f.raw()!)).toEqual({ [P]: 5, [C1]: 10 });
    setLessonComplete(f.storage, split, UK, true, 21);
    setLessonComplete(f.storage, split, C1, false);
    expect(JSON.parse(f.raw()!)).toEqual({ [P]: 5, [UK]: 21 });
  });

  it('import/export: both route keys merge into one combined ID without losing history or double counting', () => {
    const exported = JSON.stringify({ [P]: 5, [UK]: 6, [C1]: 7 });
    const merged = prepareProgressImport(JSON.stringify({ [C2]: 8, [UK]: 3 }), exported);
    if (!merged.ok) throw new Error('Expected import');
    expect(merged.data).toEqual({ [C2]: 8, [UK]: 6, [P]: 5, [C1]: 7 });
    expect(readSavedProgress(fixture(merged.serialized).storage)).toEqual({ ok: true, data: merged.data });
    expect(completion(merged.data).basis).toEqual(['whole-module', 'required-lessons', 'legacy']);
    expect(countLessonProgress(split, Object.keys(merged.data))).toMatchObject({ total: 1, completed: 1, legacyOnly: 0, unknownKeys: [] });
  });
});
