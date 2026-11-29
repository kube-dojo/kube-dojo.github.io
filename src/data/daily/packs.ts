/**
 * Every registered Daily Dojo pack, validated once at load.
 * Register packs in registry.ts, not here.
 */

import * as registry from './registry';
import type { DailyPack } from './types';

// Type-checks that registry.ts exports only DailyPack constants.
const registered: Record<string, DailyPack> = registry;

/**
 * Fail closed on ambiguous progress keys: a duplicate pack id or unit id would make two
 * lessons share one saved state, so the build stops and names the duplicate.
 */
function validatePacks(packs: readonly DailyPack[]): readonly DailyPack[] {
  if (packs.length === 0) throw new Error('Daily Dojo: registry.ts registers no packs.');
  const packIds = new Set<string>();
  const unitOwners = new Map<string, string>();
  for (const pack of packs) {
    if (packIds.has(pack.id)) throw new Error(`Daily Dojo: duplicate pack id "${pack.id}".`);
    packIds.add(pack.id);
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
