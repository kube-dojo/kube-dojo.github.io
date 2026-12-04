import { lessonRouteKeys, type Lesson } from './progress-catalog';

let pending: Promise<Lesson[]> | undefined;

const isKeyList = (value: unknown, allowEmpty: boolean): value is string[] =>
  Array.isArray(value) && (allowEmpty || value.length > 0) && value.every(key => typeof key === 'string' && key);

function validSplit(split: unknown): boolean {
  if (split === undefined) return true;
  const value = split as Lesson['split'];
  return !!value && typeof value === 'object' && isKeyList(value.legacyKeys, true) &&
    typeof value.preSplitDigest === 'string' && /^sha256:[0-9a-f]{64}$/.test(value.preSplitDigest) &&
    (value.englishDigest === undefined || typeof value.englishDigest === 'string') &&
    Array.isArray(value.children) && value.children.length > 0 &&
    value.children.every(child => child && typeof child.id === 'string' && child.id && isKeyList(child.keys, false));
}

/** Cache successful loads per page session; failed requests can be retried. */
export function loadLessonCatalog(): Promise<Lesson[]> {
  return pending ??= fetch(`${import.meta.env.BASE_URL.replace(/\/?$/, '/')}progress-catalog.json`)
    .then(async response => {
      if (!response.ok) throw new Error('Progress catalog is unavailable');
      const value = await response.json();
      if (value?.schemaVersion !== 1 || !Array.isArray(value.lessons)) throw new Error('Invalid progress catalog');
      const ids = new Set<string>();
      const keys = new Set<string>();
      for (const lesson of value.lessons) {
        // A split module may have no unsplit translation, so its whole-module keys can be empty.
        if (!lesson || typeof lesson.id !== 'string' || !lesson.id || ids.has(lesson.id) ||
          typeof lesson.track !== 'string' || !lesson.track || !['module', 'chapter'].includes(lesson.kind) ||
          !validSplit(lesson.split) || !isKeyList(lesson.keys, lesson.split !== undefined)) {
          throw new Error('Invalid progress lesson');
        }
        ids.add(lesson.id);
        for (const key of lessonRouteKeys(lesson)) {
          if (keys.has(key)) throw new Error('Invalid progress route');
          keys.add(key);
        }
      }
      return value.lessons as Lesson[];
    }).catch(error => { pending = undefined; throw error; });
}
