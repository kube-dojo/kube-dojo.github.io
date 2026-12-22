/**
 * The course as data, for the design preview (docs/design/design.md §6): lesson order, parts, labs, and
 * the compact files that later cards load. Everything comes from the lessons themselves at build time.
 *
 * A part is a directory that holds lessons. One language's page of a part or lesson is named by its
 * route key: the path that saved progress uses, for example `uk/k8s/cka/part2-workloads-scheduling`.
 */
import { createHash } from 'node:crypto';
import config from 'virtual:starlight/user-config';
import { flattenSidebar, getSidebarFromConfig } from '#kubedojo-progress-navigation';
import { routes } from '#kubedojo-progress-routes';
import registry from '../data/split-modules.json';
import { buildLessonCatalog, lessonRouteKeys, parseSplitRegistry, type SplitModule } from '../scripts/progress-catalog';

type Bit = 0 | 1;
/** Another part: route key, title, and 1 when the page is the English fallback. */
export type Ref = [key: string, title: string, isFallback: Bit];
/** 0 normal, 1 revision pending, 2 QA pending; plus 4 when the page is the English fallback. */
export type FlagBits = number;
/** What the row's own page is to a split module: the original English page, or an unsplit translation. */
export type SplitRelation = 'legacy' | 'whole-module';
export type Row = [key: string, code: string, title: string, labId: string, labDuration: string, flagBits: FlagBits, split?: SplitRow];
export type SplitRow = [relation: SplitRelation, childRows: Row[]];
/** Version 1 of a part file. */
export type Shard = [
  version: 1, partKey: string, partTitle: string, parentDir: string, nextPart: Ref | null,
  rows: Row[], track: string, art: number, partIsFallback: Bit,
];
export type LabTriple = [runtimeKey: string, labId: string, labDuration: string];

/** The fields of a Starlight route that the course needs. */
export interface CourseRoute {
  id: string;
  locale?: string;
  isFallback?: boolean;
  entry: {
    filePath: string;
    data: { title: string; lab?: { id: string; duration: string }; revision_pending?: boolean; qa_pending?: boolean };
  };
}

const LANGUAGES = [undefined, 'uk'];
const withoutLanguage = (key: string) => key.replace(/^uk\//, '');
const parentOf = (key: string) => key.slice(0, Math.max(0, key.lastIndexOf('/')));

function toRow({ id, isFallback, entry }: CourseRoute): Row {
  const { title, lab, revision_pending: revision, qa_pending: qa } = entry.data;
  const code = /\/(?:module|ch)-(\d+(?:\.\d+)*)[^/]*$/.exec(entry.filePath)?.[1] ?? '';
  // One or the other, as PageTitle.astro shows them.
  return [id, code, title, lab?.id ?? '', lab?.duration ?? '', (revision ? 1 : qa ? 2 : 0) | (isFallback ? 4 : 0)];
}

/**
 * Every part of one language, in navigation order.
 * @param all all pages, in every language
 * @param navigation page addresses in the order of the site navigation
 */
export function buildParts(all: CourseRoute[], navigation: string[], language?: string, splits: SplitModule[] = []): Shard[] {
  const catalog = buildLessonCatalog(all.map(({ id, entry }) => ({ source: entry.filePath, pathname: id ? `/${id}/` : '/' })), splits);
  const lessonOf = new Map(catalog.flatMap((lesson) => lessonRouteKeys(lesson).map((key) => [key, lesson] as const)));
  const pages = new Map(all.filter((route) => route.locale === language).map((route) => [route.id, route]));
  const place = new Map<string, number>();
  // A page listed twice keeps its first place, as in Starlight's own previous and next links.
  for (const href of navigation) {
    const key = href.replace(/^\/|\/$/g, '');
    if (!place.has(key)) place.set(key, place.size);
  }
  const placeOf = (key: string) => place.get(key) ?? Infinity;
  const inOrder = (a: string, b: string) => placeOf(a) - placeOf(b) || a.localeCompare(b, 'en', { numeric: true });

  const parts = new Map<string, Row[]>();
  for (const key of [...pages.keys()].filter((id) => lessonOf.has(id)).sort(inOrder)) {
    const split = lessonOf.get(key)!.split;
    // A child of a split module belongs to the module's row, not to a part of its own.
    if (split?.children.some((child) => child.keys.includes(key))) continue;
    const row = toRow(pages.get(key)!);
    if (split) {
      const children = split.children.map(({ keys }) => toRow(pages.get(keys.find((child) => pages.has(child))!)!));
      row.push([split.legacyKeys.includes(key) ? 'legacy' : 'whole-module', children]);
    }
    parts.set(parentOf(key), [...(parts.get(parentOf(key)) ?? []), row]);
  }

  const refs = [...parts].map(([key, rows]): { ref: Ref; listed: boolean } => {
    const page = pages.get(key);
    if (!page) throw new Error(`Course part has lessons but no index page: ${key}`);
    return { ref: [key, page.entry.data.title, page.isFallback ? 1 : 0], listed: place.has(rows[0][0]) };
  });
  return refs.map(({ ref: [key, title, isFallback], listed }, index) => {
    const directory = withoutLanguage(key);
    // The same part has the same picture in both languages.
    const art = createHash('sha256').update(directory).digest()[0] % 4;
    // Parts that the navigation leaves out come last. They follow no part, and none follows them.
    const next = listed && refs[index + 1]?.listed ? refs[index + 1].ref : null;
    return [1, key, title, parentOf(key), next, parts.get(key)!, directory.split('/')[0], art, isFallback];
  });
}

const rowsOf = (part: Shard) => part[5].flatMap((row) => [row, ...(row[6]?.[1] ?? [])]);

/** The labs of exactly this part: not those of a part inside it. */
export const labsOf = (part: Shard): LabTriple[] =>
  rowsOf(part).filter((row) => row[3]).map(([key, , , id, duration]) => [key, id, duration]);

/** One lab list per language and track, so that a page loads only the list it needs. */
export function labLists(parts: Shard[]): Map<string, LabTriple[]> {
  const lists = new Map<string, LabTriple[]>();
  for (const part of parts) {
    const name = part[1].split('/').slice(0, part[1].startsWith('uk/') ? 2 : 1).join('/');
    const labs = labsOf(part);
    if (labs.length) lists.set(name, [...(lists.get(name) ?? []), ...labs]);
  }
  return lists;
}

/** All parts of the site, English first. A new sidebar is made here, so Starlight's cached one stays as it is. */
export const parts = LANGUAGES.flatMap((language) => {
  const sidebar = getSidebarFromConfig(config.sidebar, '/', language);
  const navigation = flattenSidebar(sidebar).map(({ href }: { href: string }) => href);
  return buildParts(routes, navigation, language, parseSplitRegistry(registry));
});

export const partByKey = new Map(parts.map((part) => [part[1], part]));
