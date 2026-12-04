/**
 * Every registered Daily Dojo pack, validated once at load.
 * Register packs in registry.ts, not here.
 */

import { segmentLabel } from '../curriculum-labels';
import * as registry from './registry';
import { DAILY_ROUTE, type DailyPack } from './types';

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
 * Course a pack belongs to, read from its parent module path (/k8s/cka/... is "CKA").
 * Paths outside the certification track fall back to their track segment.
 */
export function dailyPackCourse(pack: DailyPack): string {
  const [track, course] = pack.parentModulePath.split('/').filter(Boolean);
  return track === 'k8s' && course ? course.toUpperCase() : track;
}

/** Courses with at least one registered pack, in pack order ("CKA", "CKAD"). */
export const DAILY_COURSES: readonly string[] = [...new Set(DAILY_PACKS.map(dailyPackCourse))];

/** Where a pack sits in the curriculum, read from its parent module path. */
export interface DailyPackPlace {
  /** First path segment ("k8s"). */
  track: string;
  trackLabel: string;
  /** Path segments between the track and the module ("cka/part1-cluster-architecture"). */
  section: string;
  sectionLabel: string;
  /** "Module 1.1", from the module segment. */
  moduleLabel: string;
}

export function dailyPackPlace(pack: DailyPack): DailyPackPlace {
  const segments = pack.parentModulePath.split('/').filter(Boolean);
  const track = segments[0];
  const middle = segments.slice(1, -1);
  const moduleNumber = /^module-(\d+(?:\.\d+)*)/.exec(segments[segments.length - 1] ?? '')?.[1];
  return {
    track,
    trackLabel: segmentLabel(track),
    section: middle.join('/'),
    sectionLabel: middle.map((segment) => segmentLabel(segment)).join(' › '),
    moduleLabel: moduleNumber ? `Module ${moduleNumber}` : pack.parentModuleTitle,
  };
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
  course: string;
  moduleLabel: string;
  units: Array<[string, number, number]>;
}

export const DAILY_INDEX: readonly DailyIndexEntry[] = DAILY_PACKS.map((pack) => ({
  id: pack.id,
  title: pack.title,
  course: dailyPackCourse(pack),
  moduleLabel: dailyPackPlace(pack).moduleLabel,
  units: pack.units.map((unit): [string, number, number] => [unit.id, unit.reviewMinutes, unit.estimatedMinutes]),
}));

export interface DailyBrowseSection {
  key: string;
  label: string;
  anchor: string;
  packs: DailyPack[];
}

export interface DailyBrowseTrack {
  track: string;
  label: string;
  anchor: string;
  sections: DailyBrowseSection[];
}

/** Every pack grouped track, then course and part, in curriculum (numeric path) order. */
export function dailyBrowseTracks(packs: readonly DailyPack[] = DAILY_PACKS): DailyBrowseTrack[] {
  const ordered = [...packs].sort((a, b) =>
    a.parentModulePath.localeCompare(b.parentModulePath, 'en', { numeric: true }),
  );
  const tracks: DailyBrowseTrack[] = [];
  for (const pack of ordered) {
    const place = dailyPackPlace(pack);
    let track = tracks.find((t) => t.track === place.track);
    if (!track) {
      track = { track: place.track, label: place.trackLabel, anchor: dailyAnchor('track', place.track), sections: [] };
      tracks.push(track);
    }
    const key = `${place.track}/${place.section}`;
    let section = track.sections.find((s) => s.key === key);
    if (!section) {
      section = { key, label: place.sectionLabel || place.trackLabel, anchor: dailyAnchor('section', key), packs: [] };
      track.sections.push(section);
    }
    section.packs.push(pack);
  }
  return tracks;
}

/**
 * JSON for an inline <script type="application/json">: "<", ">", "&" and the two JavaScript line
 * separators are written as \u escapes, so lesson text such as "</script>" cannot end the element.
 */
export function serializeForScript(value: unknown): string {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
}
