/**
 * A split module keeps one combined lesson ID. Only its required English child
 * lessons satisfy the English rollup; the original English route is legacy
 * history and never child evidence; an unsplit translation keeps its own key.
 */
export interface SplitChild { id: string; keys: string[] }
export interface SplitRelation {
  children: SplitChild[];
  legacyKeys: string[];
  /** The English revision that unsplit translations of this module still follow. */
  preSplitDigest: string;
  /** Digest of the current English source, when the catalog builder knew it. */
  englishDigest?: string;
}
export interface Lesson {
  id: string;
  track: string;
  kind: 'module' | 'chapter';
  /** Whole-lesson keys. For a split module: only its unsplit translations. */
  keys: string[];
  split?: SplitRelation;
}
export interface LessonRoute { source: string; pathname: string; digest?: string }
export interface SplitModule { parent: string; requiredChildren: string[]; preSplitDigest: string }

export const SPLIT_REGISTRY_SCHEMA = 'kubedojo.split_modules.v1';
const SPLIT_ENTRY_KEYS = new Set(['parent', 'pre_split_digest', 'required_children', 'supporting']);
const DIGEST = /^sha256:[0-9a-f]{64}$/;
const DOCS_EXTENSION = /\.(md|mdx|markdown|mdown|mkdn|mkd|mdwn)$/;

/** Fail closed on a registry the catalog cannot apply exactly. */
export function parseSplitRegistry(value: unknown): SplitModule[] {
  const registry = value as { schema?: unknown; modules?: unknown } | null;
  if (!registry || registry.schema !== SPLIT_REGISTRY_SCHEMA || !Array.isArray(registry.modules)) {
    throw new Error('Invalid split module registry');
  }
  return registry.modules.map((item: unknown) => {
    const entry = item as Record<string, unknown> | null;
    const parent = entry?.parent;
    const children = entry?.required_children;
    const digest = entry?.pre_split_digest;
    const unknown = entry && typeof entry === 'object' && !Array.isArray(entry)
      ? Object.keys(entry).filter(key => !SPLIT_ENTRY_KEYS.has(key)) : ['invalid'];
    if (unknown.length || typeof parent !== 'string' || !parent || !Array.isArray(children) ||
      children.some(child => typeof child !== 'string' || !child) ||
      typeof digest !== 'string' || !DIGEST.test(digest)) {
      throw new Error(`Invalid split module entry: ${String(parent)}`);
    }
    return { parent, requiredChildren: children as string[], preSplitDigest: digest };
  });
}

/** Use source identity for translations, but actual runtime paths for saved keys. */
export function buildLessonCatalog(routes: LessonRoute[], splits: SplitModule[] = []): Lesson[] {
  const lessons = new Map<string, Lesson>();
  const seenPaths = new Set<string>();
  const childOf = new Map<string, string>();
  for (const split of splits) {
    if (!split.requiredChildren.length) throw new Error(`Split module has no required children: ${split.parent}`);
    for (const child of split.requiredChildren) {
      if (!child.startsWith(`${split.parent}/`)) throw new Error(`Split child is outside its parent: ${child}`);
      if (childOf.has(child)) throw new Error(`Duplicate split child: ${child}`);
      childOf.set(child, split.parent);
    }
  }
  for (const split of splits) {
    if (childOf.has(split.parent)) throw new Error(`Nested split module: ${split.parent}`);
  }
  const splitByParent = new Map(splits.map(split => [split.parent, split]));
  if (splitByParent.size !== splits.length) throw new Error('Duplicate split module parent');
  const childKeys = new Map<string, string[]>();
  const legacy = new Map<string, string[]>();
  const englishDigests = new Map<string, string>();

  for (const { source, pathname, digest } of routes) {
    if (!pathname.startsWith('/') || pathname.startsWith('//') || /[?#]/.test(pathname) ||
      new URL(pathname, 'https://catalog.invalid').pathname !== pathname) {
      throw new Error(`Invalid lesson pathname: ${pathname}`);
    }
    if (seenPaths.has(pathname)) throw new Error(`Duplicate lesson pathname: ${pathname}`);
    seenPaths.add(pathname);
    if (!source.startsWith('src/content/docs/')) continue;
    const relative = source.slice('src/content/docs/'.length);
    if (relative.split('/').some(part => !part || part === '.' || part === '..')) {
      throw new Error(`Invalid lesson source: ${source}`);
    }
    if (/\.staging\./.test(relative) || !DOCS_EXTENSION.test(relative)) continue;
    const translated = relative.startsWith('uk/');
    const id = relative.replace(/^uk\//, '').replace(DOCS_EXTENSION, '');
    const key = pathname.replace(/^\/|\/$/g, '');
    if (childOf.has(id)) {
      // Split children are English sources; a translated child would need its own rollup.
      if (translated) throw new Error(`Translated split child is unsupported: ${id}`);
      const keys = childKeys.get(id) ?? [];
      if (!keys.includes(key)) keys.push(key);
      childKeys.set(id, keys);
      continue;
    }
    const parts = id.split('/');
    const name = parts.at(-1)!;
    const kind = name.startsWith('module-') ? 'module'
      : parts[0] === 'ai-history' && name.startsWith('ch-') ? 'chapter' : null;
    if (!kind || parts.length < 2) continue;
    const lesson = lessons.get(id) ?? { id, track: parts[0], kind, keys: [] };
    lessons.set(id, lesson);
    if (splitByParent.has(id) && !translated) {
      // The original English route now leads to the overview: legacy history only.
      const keys = legacy.get(id) ?? [];
      if (!keys.includes(key)) keys.push(key);
      legacy.set(id, keys);
      if (digest) englishDigests.set(id, digest);
      continue;
    }
    // Slash variants can refer to the same saved key; never count them twice.
    if (!lesson.keys.includes(key)) lesson.keys.push(key);
  }

  for (const split of splits) {
    const lesson = lessons.get(split.parent);
    if (!lesson || lesson.kind !== 'module') throw new Error(`Split parent is not a module lesson: ${split.parent}`);
    const children = split.requiredChildren.map(id => {
      const keys = childKeys.get(id);
      if (!keys) throw new Error(`Split child has no route: ${id}`);
      return { id, keys: keys.sort() };
    });
    lesson.split = { children, legacyKeys: (legacy.get(split.parent) ?? []).sort(), preSplitDigest: split.preSplitDigest };
    const englishDigest = englishDigests.get(split.parent);
    if (englishDigest) lesson.split.englishDigest = englishDigest;
  }
  for (const lesson of lessons.values()) {
    // Registered children never become lessons, so any module here is unregistered.
    const parent = splits.find(split => lesson.id.startsWith(`${split.parent}/`));
    if (parent) throw new Error(`Unregistered module under split parent: ${lesson.id}`);
  }

  const owners = new Map<string, string>();
  for (const lesson of lessons.values()) {
    for (const key of lessonRouteKeys(lesson)) {
      const owner = owners.get(key);
      if (owner) throw new Error(`Ambiguous lesson key: ${key}`);
      owners.set(key, lesson.id);
    }
    lesson.keys.sort();
  }
  return [...lessons.values()].sort((a, b) => a.id.localeCompare(b.id));
}

/** Every saved key this lesson recognizes, including split children and legacy routes. */
export function lessonRouteKeys(lesson: Lesson): string[] {
  return [
    ...lesson.keys,
    ...(lesson.split?.legacyKeys ?? []),
    ...(lesson.split?.children.flatMap(child => child.keys) ?? []),
  ];
}

export type CompletionBasis = 'whole-module' | 'required-lessons' | 'legacy';
export interface LessonCompletion {
  complete: boolean;
  basis: CompletionBasis[];
  children?: { completed: number; total: number };
}

/** One combined result per lesson; each satisfied basis is listed, never counted twice. */
export function lessonCompletion(lesson: Lesson, has: (key: string) => boolean): LessonCompletion {
  const basis: CompletionBasis[] = [];
  if (lesson.keys.some(has)) basis.push('whole-module');
  if (!lesson.split) return { complete: basis.length > 0, basis };
  const completed = lesson.split.children.filter(child => child.keys.some(has)).length;
  const total = lesson.split.children.length;
  if (total > 0 && completed === total) basis.push('required-lessons');
  if (lesson.split.legacyKeys.some(has)) basis.push('legacy');
  return { complete: basis.length > 0, basis, children: { completed, total } };
}

/** Pass keys only after progress-data validation; completion is self-reported. */
export function countLessonProgress(catalog: Lesson[], completedKeys: Iterable<string>) {
  const keys = new Set(completedKeys);
  const has = (key: string) => keys.has(key);
  const recognized = new Set(catalog.flatMap(lessonRouteKeys));
  const tracks: Record<string, { total: number; completed: number }> = Object.create(null);
  let completed = 0;
  let legacyOnly = 0;
  for (const lesson of catalog) {
    const row = tracks[lesson.track] ??= { total: 0, completed: 0 };
    row.total++;
    const result = lessonCompletion(lesson, has);
    if (result.complete) { row.completed++; completed++; }
    if (result.basis.length === 1 && result.basis[0] === 'legacy') legacyOnly++;
  }
  return {
    total: catalog.length, completed, tracks, legacyOnly,
    unknownKeys: [...keys].filter(key => !recognized.has(key)),
  };
}
