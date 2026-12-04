import { parseProgress, type ProgressData } from './progress-data';
import { lessonCompletion, type Lesson } from './progress-catalog';

export const PROGRESS_KEY = 'kubedojo-progress';
export type ProgressStorage = () => Pick<Storage, 'getItem' | 'setItem'>;
export type StateResult =
  | { ok: true; data: ProgressData }
  | { ok: false; reason: 'unavailable' | 'invalid' | 'unknown-lesson' | 'legacy' | 'timestamp' | 'write'; raw?: string };

/** The accessor is called inside try: even obtaining window.localStorage can throw. */
export function readSavedProgress(storage: ProgressStorage): StateResult {
  let raw: string | null;
  try { raw = storage().getItem(PROGRESS_KEY); }
  catch { return { ok: false, reason: 'unavailable' }; }
  const parsed = parseProgress(raw);
  return parsed.ok ? parsed : { ok: false, reason: 'invalid', raw: parsed.raw };
}

/**
 * What one runtime route marks. `lesson`: an unsplit lesson, shared by its
 * language routes. `whole-module`: an unsplit translation of a split module.
 * `child`: one required lesson of a split module. `legacy`: the original
 * English route of a split module, which records no new completion.
 */
export type RouteRole = 'lesson' | 'whole-module' | 'child' | 'legacy';
export interface LessonRouteMatch { lesson: Lesson; role: RouteRole; keys: string[] }

export function findLessonRoute(catalog: Lesson[], routeKey: string): LessonRouteMatch | undefined {
  for (const lesson of catalog) {
    if (lesson.keys.includes(routeKey)) {
      return { lesson, role: lesson.split ? 'whole-module' : 'lesson', keys: lesson.keys };
    }
    if (!lesson.split) continue;
    if (lesson.split.legacyKeys.includes(routeKey)) return { lesson, role: 'legacy', keys: lesson.split.legacyKeys };
    const child = lesson.split.children.find(item => item.keys.includes(routeKey));
    if (child) return { lesson, role: 'child', keys: child.keys };
  }
  return undefined;
}

/** Whole-lesson completion across every basis (see lessonCompletion). */
export function lessonIsComplete(lesson: Lesson, data: ProgressData): boolean {
  return lessonCompletion(lesson, key => Object.hasOwn(data, key)).complete;
}

/** Completion of what this route marks: a child, a translation, or the shared lesson. */
export function routeIsComplete(match: LessonRouteMatch, data: ProgressData): boolean {
  return match.role === 'lesson' || match.role === 'legacy'
    ? lessonIsComplete(match.lesson, data)
    : match.keys.some(key => Object.hasOwn(data, key));
}

/** Visible basis for a split module's original route or its unsplit translation. */
export function describeSplitProgress(match: LessonRouteMatch, data: ProgressData): string[] {
  const split = match.lesson.split;
  if (!split) return [];
  const result = lessonCompletion(match.lesson, key => Object.hasOwn(data, key));
  if (match.role === 'whole-module') {
    const lines = ['This translation follows the English module as it was before the module was split into lessons. ' +
      'Its mark counts the module once and is separate from the English lessons.'];
    if (split.englishDigest && split.englishDigest !== split.preSplitDigest) {
      lines.push('The English module has changed since that revision.');
    }
    return lines;
  }
  if (match.role !== 'legacy') return [];
  const lines = [`${result.children!.completed} of ${result.children!.total} required lessons marked complete.`];
  if (result.basis.includes('required-lessons')) lines.push('All required lessons are complete, so this module counts as complete.');
  if (result.basis.includes('legacy')) {
    lines.push('You marked this module complete before it was split into lessons. ' +
      'That earlier mark is kept as history and does not complete any lesson.');
  }
  if (result.basis.includes('whole-module')) {
    lines.push('A translation of this module is marked complete. It counts the module once and does not complete any English lesson.');
  }
  return lines;
}

/** Explicit user action. Read fresh before writing; this is not a cross-tab transaction. */
export function setLessonComplete(
  storage: ProgressStorage, catalog: Lesson[], routeKey: string, complete: boolean, timestamp = Date.now(),
): StateResult {
  const match = findLessonRoute(catalog, routeKey);
  if (!match) return { ok: false, reason: 'unknown-lesson' };
  // A split module's original route keeps old marks as history; it never creates or removes them.
  if (match.role === 'legacy') return { ok: false, reason: 'legacy' };
  if (complete && (!Number.isSafeInteger(timestamp) || timestamp <= 0)) {
    return { ok: false, reason: 'timestamp' };
  }
  const existing = readSavedProgress(storage);
  if (!existing.ok) return existing;
  const entries = new Map(Object.entries(existing.data));
  if (complete) {
    entries.set(routeKey, timestamp);
  } else {
    // Undo what this route marks: the shared unsplit lesson (all language routes),
    // or only this split child or this translation.
    for (const key of match.keys) entries.delete(key);
  }
  const data = Object.fromEntries(entries);
  try { storage().setItem(PROGRESS_KEY, JSON.stringify(data)); }
  catch { return { ok: false, reason: 'write' }; }
  return { ok: true, data };
}
