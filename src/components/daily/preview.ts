/**
 * Daily Dojo owner preview (#2278, #4143): the three packs rebuilt to docs/daily-dojo/pack-spec.md.
 * Only these ids serve practice; every other published /daily/<id>/ route keeps the rebuild notice.
 * Local preview wiring only; the full build replaces this list with the green-only registry (G1, G2).
 */
import { DAILY_INDEX, DAILY_PACKS, type DailyIndexEntry } from '../../data/daily/packs';
import type { DailyPack } from '../../data/daily/types';

export const DAILY_PREVIEW_IDS: readonly string[] = ['ztt-module-0.1', 'philosophy-dead-ends', 'cka-module-2.1'];

export const DAILY_PREVIEW_PACKS: readonly DailyPack[] = DAILY_PACKS.filter((pack) =>
  DAILY_PREVIEW_IDS.includes(pack.id),
);

if (DAILY_PREVIEW_PACKS.length !== DAILY_PREVIEW_IDS.length) {
  throw new Error('Daily Dojo preview: a preview pack id is not registered.');
}

// Sidebar labels for the sections the preview covers (astro.config.mjs), so each card names its
// track and lesson number (pack-spec H3), for example "Zero to Terminal · Module 0.1".
const SECTION_LABELS: Readonly<Record<string, string>> = {
  'prerequisites/zero-to-terminal': 'Zero to Terminal',
  'prerequisites/philosophy-design': 'Philosophy & Design',
};

export function dailyPreviewCourse(pack: DailyPack): string {
  const [track, section] = pack.parentModulePath.split('/').filter(Boolean);
  if (track === 'k8s' && section) return section.toUpperCase();
  return SECTION_LABELS[`${track}/${section}`] ?? section ?? track;
}

export const DAILY_PREVIEW_INDEX: readonly DailyIndexEntry[] = DAILY_INDEX.filter((entry) =>
  DAILY_PREVIEW_IDS.includes(entry.id),
).map((entry) => ({
  ...entry,
  course: dailyPreviewCourse(DAILY_PREVIEW_PACKS.find((pack) => pack.id === entry.id)!),
}));

export const DAILY_PREVIEW_COURSES: readonly string[] = [...new Set(DAILY_PREVIEW_INDEX.map((entry) => entry.course))];
