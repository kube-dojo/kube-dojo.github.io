import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

/** Queue metadata only: no source, editorial, lab or translation acceptance. */
export function isStatusPage(filePath: string | undefined): boolean {
  const prefix = 'src/content/docs/';
  if (!filePath?.startsWith(prefix)) throw new Error('Status scope requires a known docs source path');
  const id = filePath.slice(prefix.length).replace(/\.[^.]+$/, '');
  const roots = new Set(['ai', 'ai-history', 'ai-ml-engineering', 'cloud', 'k8s',
    'linux', 'on-premises', 'platform', 'prerequisites']);
  return roots.has(id.split('/')[0]) && id.split('/').at(-1) !== 'index';
}

export function summarizeFlags(entries: readonly { revisionPending?: unknown; qaPending?: unknown }[]) {
  const rework = entries.filter((entry) => entry.revisionPending === true).length;
  const review = entries.filter((entry) => entry.qaPending === true).length;
  const flagged = entries.filter((entry) => entry.revisionPending === true || entry.qaPending === true).length;
  return { total: entries.length, rework, review, flagged, unflagged: entries.length - flagged };
}

/** One row of docs/content-upgrade/page-reviews.json, as far as this page reads it. */
export interface PageReview {
  path?: string;
  page_digest?: string;
  disposition?: string;
  acceptance_refs?: unknown;
  independent_statuses?: Record<string, string>;
  source_acceptance?: { page_digest?: string; seed_digest?: string };
}

const REQUIRED_LAYERS = ['page_presence', 'structural_checks', 'technical_source', 'editorial_review', 'deployed_smoke'];
const SPLIT_MODULES_URL = new URL('../data/split-modules.json', import.meta.url);
const sha256 = (bytes: Uint8Array) => `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
let cachedSplitModules: readonly unknown[] | null = null;

/** Read src/data/split-modules.json and fail closed if the file or modules array is missing. */
export function readSplitModules(registryPath: string | URL = SPLIT_MODULES_URL): readonly unknown[] {
  const parsed = JSON.parse(readFileSync(registryPath, 'utf8')) as { modules?: unknown };
  if (!Array.isArray(parsed?.modules)) {
    throw new Error('Split-module registry must provide a modules array');
  }
  return parsed.modules;
}

function defaultSplitModules(): readonly unknown[] {
  cachedSplitModules ??= readSplitModules();
  return cachedSplitModules;
}

/**
 * Accepted at its present content, by the rule of scripts/quality/content_coverage.py: the record must
 * match today's page and claim-seed bytes. The full receipt is checked in CI by acceptance_guard.py.
 * Refuses non-empty split-module registries until split_rollup() is mirrored here (#4886 F1).
 */
export function isAccepted(
  reviews: readonly PageReview[],
  path: string,
  page: Uint8Array,
  seed: Uint8Array | null,
  splitModules: readonly unknown[] = defaultSplitModules(),
): boolean {
  if (splitModules.length > 0) {
    throw new Error(
      `Public status does not yet apply split_rollup() for ${splitModules.length} split module(s); update src/scripts/public-status.ts to match scripts/quality/content_coverage.py`,
    );
  }
  const rows = reviews.filter((row) => row.path === path);
  if (rows.length !== 1 || seed === null) return false;
  const [row] = rows;
  const digest = sha256(page);
  return row.page_digest === digest
    && row.source_acceptance?.page_digest === digest
    && row.source_acceptance?.seed_digest === sha256(seed)
    && row.disposition === 'retain'
    && Array.isArray(row.acceptance_refs) && row.acceptance_refs.length > 0
    && REQUIRED_LAYERS.every((layer) => row.independent_statuses?.[layer] === 'pass')
    && ['pass', 'not_applicable'].includes(row.independent_statuses?.lab_execution ?? '');
}

/** The tracks that use Daily Dojo (decided on #4883), by content directory. This is the only list. */
export const DAILY_DOJO_TRACKS: Record<string, { en: string; uk: string }> = {
  prerequisites: { en: 'Fundamentals', uk: 'Основи' },
  'k8s/cka': { en: 'CKA', uk: 'CKA' },
  'k8s/ckad': { en: 'CKAD', uk: 'CKAD' },
  'k8s/cks': { en: 'CKS', uk: 'CKS' },
  'k8s/kcna': { en: 'KCNA', uk: 'KCNA' },
  'k8s/kcsa': { en: 'KCSA', uk: 'KCSA' },
};

export function usesDailyDojo(id: string): boolean {
  return Object.keys(DAILY_DOJO_TRACKS).some((directory) => id.startsWith(`${directory}/`));
}

/** Upgraded means accepted and, where the lesson's track uses Daily Dojo, practised by a pack. */
export function summarizeUpgrade(lessons: readonly { accepted: boolean; hasPack: boolean; usesDojo: boolean }[]) {
  return {
    total: lessons.length,
    accepted: lessons.filter((lesson) => lesson.accepted).length,
    packs: lessons.filter((lesson) => lesson.hasPack).length,
    upgraded: lessons.filter((lesson) => lesson.accepted && (lesson.hasPack || !lesson.usesDojo)).length,
  };
}
