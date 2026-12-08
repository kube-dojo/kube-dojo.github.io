/**
 * Every registered Daily Dojo pack and every withdrawn pack id, validated once at load.
 * Register packs in registry.ts and withdraw them in withdrawn.ts, not here.
 */

import * as registry from './registry';
import { DAILY_WITHDRAWN_PACKS } from './withdrawn';
import { DAILY_ROUTE, dailyItemKindError, type DailyPack, type DailyWithdrawnPack } from './types';

// Type-checks that registry.ts exports only DailyPack constants.
const registered: Record<string, DailyPack> = registry;

/**
 * Normalize a module route pathname so registry lookups agree on leading and trailing slashes.
 * Preserves locale prefixes (such as `/uk/...`) so non-English mirrors never match English packs.
 */
export function normalizeDailyParentPath(pathname: string): string {
  const trimmed = pathname.trim().replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}/` : '/';
}

/**
 * Fail closed on ambiguous progress keys or banner owners: a duplicate pack id, unit id, or
 * normalized parentModulePath would make two lessons share saved state or fight over one banner,
 * so the build stops and names the duplicate.
 */
function validatePacks(packs: readonly DailyPack[]): readonly DailyPack[] {
  if (packs.length === 0) throw new Error('Daily Dojo: registry.ts registers no packs.');
  const packIds = new Set<string>();
  const unitOwners = new Map<string, string>();
  const parentOwners = new Map<string, string>();
  for (const pack of packs) {
    if (packIds.has(pack.id)) throw new Error(`Daily Dojo: duplicate pack id "${pack.id}".`);
    packIds.add(pack.id);
    const normalizedParent = normalizeDailyParentPath(pack.parentModulePath);
    const parentOwner = parentOwners.get(normalizedParent);
    if (parentOwner !== undefined) {
      throw new Error(
        `Daily Dojo: parentModulePath "${normalizedParent}" is used by packs "${parentOwner}" and "${pack.id}".`,
      );
    }
    parentOwners.set(normalizedParent, pack.id);
    if (pack.units.length === 0) throw new Error(`Daily Dojo: pack "${pack.id}" has no units.`);
    for (const unit of pack.units) {
      const owner = unitOwners.get(unit.id);
      if (owner !== undefined) {
        throw new Error(`Daily Dojo: unit id "${unit.id}" is used by packs "${owner}" and "${pack.id}".`);
      }
      unitOwners.set(unit.id, pack.id);
      for (const check of unit.checks) {
        const kindError = dailyItemKindError(check);
        if (kindError !== null) throw new Error(kindError);
      }
    }
  }
  return packs;
}

export const DAILY_PACKS: readonly DailyPack[] = validatePacks(
  Object.values(registered).sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true })),
);

const DAILY_PACKS_BY_PARENT_PATH: ReadonlyMap<string, DailyPack> = new Map(
  DAILY_PACKS.map((pack) => [normalizeDailyParentPath(pack.parentModulePath), pack]),
);

/**
 * Look up the registered Daily Dojo pack for a module route pathname.
 * Returns undefined for unregistered modules, reading-only exclusions, index pages, and non-English routes.
 */
export function findDailyPackByModulePath(
  modulePath: string,
  packs: readonly DailyPack[] = DAILY_PACKS,
): DailyPack | undefined {
  const normalized = normalizeDailyParentPath(modulePath);
  if (packs === DAILY_PACKS) {
    return DAILY_PACKS_BY_PARENT_PATH.get(normalized);
  }
  return packs.find((pack) => normalizeDailyParentPath(pack.parentModulePath) === normalized);
}


/**
 * Every withdrawn record (withdrawn.ts), checked against the registry once at load: an id that is both
 * registered and withdrawn, or withdrawn twice, would give one URL two pages, so the build stops.
 */
function validateWithdrawn(records: readonly DailyWithdrawnPack[]): readonly DailyWithdrawnPack[] {
  const registeredIds = new Set(DAILY_PACKS.map((pack) => pack.id));
  const seen = new Set<string>();
  for (const record of records) {
    if (registeredIds.has(record.id)) {
      throw new Error(`Daily Dojo: "${record.id}" is both registered and withdrawn; remove its withdrawn record.`);
    }
    if (seen.has(record.id)) throw new Error(`Daily Dojo: withdrawn id "${record.id}" is listed twice.`);
    seen.add(record.id);
  }
  return records;
}

export const DAILY_WITHDRAWN: readonly DailyWithdrawnPack[] = validateWithdrawn(DAILY_WITHDRAWN_PACKS);

/** "Module 1.1", from the module segment of the parent path; the lesson title when it has no number. */
export function dailyModuleLabel(pack: DailyPack): string {
  const segments = pack.parentModulePath.split('/').filter(Boolean);
  const moduleNumber = /^module-(\d+(?:\.\d+)*)/.exec(segments[segments.length - 1] ?? '')?.[1];
  return moduleNumber ? `Module ${moduleNumber}` : pack.parentModuleTitle;
}

/** Hub anchor for a track or section ("k8s", "k8s/cka/part1-…"): letters, digits and dashes only. */
export function dailyAnchor(kind: 'track' | 'section', key: string): string {
  return `${kind}-${key.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()}`;
}

/** Route of a pack page. */
export function dailyPackRoute(packId: string): string {
  return `${DAILY_ROUTE}${packId}/`;
}

/**
 * What the hub ships to the browser: no lesson text, only what Today and Your packs need.
 * Each unit is [unit id, review minutes, first-time minutes].
 */
export interface DailyIndexEntry {
  id: string;
  title: string;
  /** Sidebar section the pack's lesson is in ("Zero to Terminal"); first-visit suggestions take one per section. */
  course: string;
  moduleLabel: string;
  units: Array<[string, number, number]>;
}

export function dailyIndexEntry(pack: DailyPack, course: string): DailyIndexEntry {
  return {
    id: pack.id,
    title: pack.title,
    course,
    moduleLabel: dailyModuleLabel(pack),
    units: pack.units.map((unit): [string, number, number] => [unit.id, unit.reviewMinutes, unit.estimatedMinutes]),
  };
}

/** One autogenerated section of the site sidebar (astro.config.mjs), in sidebar order. */
export interface DailySidebarSection {
  /** Content directory the section autogenerates ("prerequisites/zero-to-terminal"). */
  directory: string;
  /** Sidebar label of the section ("Zero to Terminal"). */
  label: string;
  /** Label of the top-level sidebar group it sits in ("Fundamentals"). */
  group: string;
}

/**
 * The curriculum order the hub follows (pack-spec H1), read at build time from the Starlight sidebar
 * config and the docs collection: the autogenerated sections in sidebar order, and every docs entry's
 * `sidebar.order` keyed by entry id ("prerequisites/zero-to-terminal/module-0.1-what-is-a-computer").
 */
export interface DailyCurriculum {
  sections: readonly DailySidebarSection[];
  order: ReadonlyMap<string, number | undefined>;
}

export interface DailyBrowseSection {
  key: string;
  label: string;
  anchor: string;
  packs: DailyPack[];
}

export interface DailyBrowseTrack {
  /** Stable key of the sidebar group ("fundamentals"). */
  track: string;
  label: string;
  /** First path segment of the group's first section ("prerequisites"); picks the track colour. */
  accent: string;
  anchor: string;
  sections: DailyBrowseSection[];
}

function lessonId(pack: DailyPack): string {
  return normalizeDailyParentPath(pack.parentModulePath).replace(/^\/|\/$/g, '');
}

function isUnder(id: string, directory: string): boolean {
  return id === directory || id.startsWith(`${directory}/`);
}

/** The first sidebar section whose directory holds the pack's lesson; the build stops when none does. */
export function dailyPackSection(curriculum: DailyCurriculum, pack: DailyPack): DailySidebarSection {
  const id = lessonId(pack);
  const section = curriculum.sections.find((candidate) => isUnder(id, candidate.directory));
  if (!section) {
    throw new Error(`Daily Dojo: pack "${pack.id}" lesson "${id}" is in no autogenerated sidebar section.`);
  }
  return section;
}

/**
 * Sort key of a lesson inside its section, by the rule Starlight's autogenerated sidebar uses: at each
 * directory level, entries sort by `sidebar.order` (a directory by the lowest order inside it; unset is
 * last), then by name.
 */
function sidebarSortKey(curriculum: DailyCurriculum, directory: string, id: string): Array<[number, string]> {
  const rest = id.slice(directory.length + 1).split('/');
  const key: Array<[number, string]> = [];
  let prefix = directory;
  for (const [index, segment] of rest.entries()) {
    prefix = `${prefix}/${segment}`;
    if (index === rest.length - 1) {
      if (!curriculum.order.has(id)) throw new Error(`Daily Dojo: lesson "${id}" is not in the docs collection.`);
      key.push([curriculum.order.get(id) ?? Number.MAX_VALUE, id]);
    } else {
      let lowest = Number.MAX_VALUE;
      for (const [entryId, order] of curriculum.order) {
        if (isUnder(entryId, prefix)) lowest = Math.min(lowest, order ?? Number.MAX_VALUE);
      }
      key.push([lowest, prefix]);
    }
  }
  return key;
}

function compareSortKeys(a: Array<[number, string]>, b: Array<[number, string]>): number {
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    if (a[i][0] !== b[i][0]) return a[i][0] < b[i][0] ? -1 : 1;
    const byName = a[i][1].localeCompare(b[i][1], 'en');
    if (byName !== 0) return byName;
  }
  return a.length - b.length;
}

/**
 * Packs grouped by sidebar group, then sidebar section, in curriculum order (pack-spec H1): groups and
 * sections in sidebar order, lessons in the order the section's autogenerated sidebar shows them.
 */
export function dailyCurriculumTracks(
  curriculum: DailyCurriculum,
  packs: readonly DailyPack[] = DAILY_PACKS,
): DailyBrowseTrack[] {
  const tracks: DailyBrowseTrack[] = [];
  for (const section of curriculum.sections) {
    const members = packs.filter((pack) => dailyPackSection(curriculum, pack) === section);
    if (members.length === 0) continue;
    const keyed = members.map((pack) => ({ pack, key: sidebarSortKey(curriculum, section.directory, lessonId(pack)) }));
    keyed.sort((a, b) => compareSortKeys(a.key, b.key));
    const trackKey = dailyAnchor('track', section.group).replace(/^track-/, '');
    let track = tracks.find((candidate) => candidate.track === trackKey);
    if (!track) {
      track = {
        track: trackKey,
        label: section.group,
        accent: section.directory.split('/')[0],
        anchor: dailyAnchor('track', trackKey),
        sections: [],
      };
      tracks.push(track);
    }
    track.sections.push({
      key: section.directory,
      label: section.label,
      anchor: dailyAnchor('section', section.directory),
      packs: keyed.map((entry) => entry.pack),
    });
  }
  return tracks;
}

/** Hub index entries in curriculum order; each entry's course is its sidebar section label. */
export function dailyCurriculumIndex(tracks: readonly DailyBrowseTrack[]): DailyIndexEntry[] {
  return tracks.flatMap((track) =>
    track.sections.flatMap((section) => section.packs.map((pack) => dailyIndexEntry(pack, section.label))),
  );
}

/**
 * JSON for an inline <script type="application/json">: "<", ">", "&" and the two JavaScript line
 * separators are written as \u escapes, so lesson text such as "</script>" cannot end the element.
 */
export function serializeForScript(value: unknown): string {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
}
