/**
 * Which Daily Dojo units belong to which lesson, for the design preview (docs/design/design.md §6).
 * IDs only, never lesson or question text.
 */
import { normalizeDailyParentPath } from '../data/daily/packs';
import type { DailyPack } from '../data/daily/types';

/** Pack ID, the lesson's route key, and the unit IDs in the order of the pack. */
export type ManifestPack = [packId: string, lessonKey: string, unitIds: string[]];

/** One list per track, sorted by pack ID, so that a page loads only the list it needs. */
export function dailyManifests(packs: readonly DailyPack[]): Map<string, ManifestPack[]> {
  const lists = new Map<string, ManifestPack[]>();
  for (const pack of packs.toSorted((a, b) => (a.id < b.id ? -1 : 1))) {
    const lessonKey = normalizeDailyParentPath(pack.parentModulePath).slice(1, -1);
    const track = lessonKey.split('/')[0];
    lists.set(track, [...(lists.get(track) ?? []), [pack.id, lessonKey, pack.units.map((unit) => unit.id)]]);
  }
  return lists;
}
