import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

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
  source_acceptance?: Record<string, unknown> & { page_digest?: string; seed_digest?: string };
}

const REQUIRED_LAYERS = ['page_presence', 'structural_checks', 'technical_source', 'editorial_review', 'deployed_smoke'];
const SPLIT_MODULES_PATH = 'src/data/split-modules.json';
const COMPACT_SCHEMA = 'kubedojo.source_acceptance.v2';
const COMPACT_KEYS = [
  'schema', 'schema_version', 'page_digest', 'version_taught', 'sources',
  'author', 'checks', 'faults', 'repairs', 'verification', 'exercise',
];
const LAB_PROOF_RE = /^scripts\/labs\/proofs\/[a-z0-9][a-z0-9.-]*\.json$/;
const LAB_RUN_URL_RE = /^https:\/\/github\.com\/kube-dojo\/kube-dojo\.github\.io\/actions\/runs\/[1-9][0-9]*(?:\/job\/[1-9][0-9]*)?$/;
const SHA256_RE = /^sha256:[0-9a-f]{64}$/;
const FAMILY_ALIASES: Readonly<Record<string, string>> = {
  openai: 'openai', codex: 'openai', gpt: 'openai',
  anthropic: 'anthropic', claude: 'anthropic',
  google: 'google', gemini: 'google',
  xai: 'xai', grok: 'xai',
  meta: 'meta', muse: 'meta', llama: 'meta',
  deepseek: 'deepseek',
};
const sha256 = (bytes: Uint8Array) => `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
let cachedSplitModules: readonly unknown[] | null = null;

const isText = (value: unknown, max = 1000): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const hasKeys = (obj: Record<string, unknown>, expected: readonly string[]): boolean =>
  Object.keys(obj).length === expected.length && expected.every((k) => Object.hasOwn(obj, k));

function canonicalFamily(raw: unknown): string | null {
  return typeof raw === 'string' ? (FAMILY_ALIASES[raw.trim().toLowerCase()] ?? null) : null;
}

function modelFamily(model: unknown): string | null {
  if (!isText(model, 200) || model !== model.trim()) return null;
  const tail = model.split(/[/:]/).at(-1) ?? '';
  return canonicalFamily(tail.split('-')[0]);
}

function validActor(value: unknown): [string, string] | null {
  if (!isRecord(value) || !hasKeys(value, ['model', 'family'])) return null;
  const declared = canonicalFamily(value.family);
  const inferred = modelFamily(value.model);
  return declared && inferred && declared === inferred ? [value.model as string, declared] : null;
}

function validHttpsUrl(value: unknown, allowEncyclopedia = true): boolean {
  if (!isText(value) || value !== value.trim() || /[\s\x00-\x1f\x7f]/.test(value)) return false;
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase();
    if (
      parsed.protocol !== 'https:' || parsed.username || parsed.password
      || !host || !host.includes('.') || host.split('.').some((part) => !part)
      || host === 'localhost' || host.endsWith('.local') || /^[0-9.]+$/.test(host)
    ) return false;
    return allowEncyclopedia || !(host === 'wikipedia.org' || host.endsWith('.wikipedia.org'));
  } catch {
    return false;
  }
}

function isEnglishLessonPath(path: string): boolean {
  if (!path || path !== path.trim() || path.startsWith('/') || path.includes('\\')) return false;
  const parts = path.split('/');
  if (parts.length < 2 || parts.some((p) => !p || p === '.' || p === '..')) return false;
  if (parts[0] === 'uk' || parts[0] === 'ai-history') return false;
  const file = parts.at(-1) ?? '';
  return /^module-.*\.(?:md|mdx)$/.test(file);
}

function validFaultsOrRepairs(value: unknown): boolean {
  return value === 'none' || (Array.isArray(value) && value.length > 0 && value.every((item) => isText(item)));
}

function isCompactSourceAccepted(
  sa: Record<string, unknown>,
  path: string,
  pageDigest: string,
  labStatus: string,
  proofRoot: string,
): boolean {
  if (!isEnglishLessonPath(path) || sa.schema_version !== 2 || !hasKeys(sa, COMPACT_KEYS)) return false;
  if (sa.page_digest !== pageDigest || !isText(sa.version_taught, 300)) return false;
  if (!Array.isArray(sa.sources) || sa.sources.length === 0
    || sa.sources.some((u) => !validHttpsUrl(u, false))
    || new Set(sa.sources).size !== sa.sources.length) return false;
  const author = validActor(sa.author);
  const ver = sa.verification;
  if (!author || !isRecord(ver) || !hasKeys(ver, ['outcome', 'fresh_reader', 'reader', 'evidence_ref'])) return false;
  if (ver.outcome !== 'all_facts_verified' || ver.fresh_reader !== true || !validHttpsUrl(ver.evidence_ref)) return false;
  const reader = validActor(ver.reader);
  if (!reader || reader[1] === author[1]) return false;
  if (!Array.isArray(sa.checks) || sa.checks.length === 0) return false;
  const models: string[] = [];
  for (const entry of sa.checks) {
    if (!isRecord(entry) || !hasKeys(entry, ['model', 'checked']) || !modelFamily(entry.model) || !isText(entry.checked)) {
      return false;
    }
    models.push(entry.model as string);
  }
  if (new Set(models).size !== models.length || !models.includes(reader[0])) return false;
  if (!validFaultsOrRepairs(sa.faults) || !validFaultsOrRepairs(sa.repairs)) return false;
  if (sa.faults !== 'none' && sa.repairs === 'none') return false;
  const ex = sa.exercise;
  if (!isRecord(ex) || ex.status !== labStatus) return false;
  if (ex.status === 'not_applicable') {
    return hasKeys(ex, ['status', 'justification']) && isText(ex.justification);
  }
  if (ex.status !== 'pass' || !hasKeys(ex, ['status', 'run_url', 'proof_path', 'proof_sha256', 'result'])) return false;
  if (typeof ex.run_url !== 'string' || !LAB_RUN_URL_RE.test(ex.run_url)) return false;
  if (typeof ex.proof_path !== 'string' || !LAB_PROOF_RE.test(ex.proof_path)) return false;
  if (typeof ex.proof_sha256 !== 'string' || !SHA256_RE.test(ex.proof_sha256) || !isText(ex.result)) return false;
  const proofAbs = resolve(proofRoot, ex.proof_path);
  if (!existsSync(proofAbs)) return false;
  try {
    const rawProof = readFileSync(proofAbs);
    if (sha256(rawProof) !== ex.proof_sha256) return false;
    const doc = JSON.parse(rawProof.toString('utf8')) as Record<string, unknown>;
    return doc.schema === 'kubedojo-lab-proof/1'
      && doc.page === `src/content/docs/${path}`
      && doc.page_sha256 === pageDigest.slice(7)
      && Array.isArray(doc.blocks) && doc.blocks.length > 0;
  } catch {
    return false;
  }
}

/** Read src/data/split-modules.json and fail closed if the file or modules array is missing. */
export function readSplitModules(registryPath: string | URL = SPLIT_MODULES_PATH): readonly unknown[] {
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
  proofRoot: string = process.cwd(),
): boolean {
  if (splitModules.length > 0) {
    throw new Error(
      `Public status does not yet apply split_rollup() for ${splitModules.length} split module(s); update src/scripts/public-status.ts to match scripts/quality/content_coverage.py`,
    );
  }
  const rows = reviews.filter((row) => row.path === path);
  if (rows.length !== 1) return false;
  const [row] = rows;
  const digest = sha256(page);
  const labStatus = row.independent_statuses?.lab_execution ?? '';
  const baseOk = row.page_digest === digest
    && row.disposition === 'retain'
    && Array.isArray(row.acceptance_refs) && row.acceptance_refs.length > 0
    && row.acceptance_refs.every((ref) => isText(ref))
    && REQUIRED_LAYERS.every((layer) => row.independent_statuses?.[layer] === 'pass')
    && (labStatus === 'pass' || labStatus === 'not_applicable');
  if (!baseOk || !isRecord(row.source_acceptance)) return false;
  if (row.source_acceptance.schema === COMPACT_SCHEMA) {
    return isCompactSourceAccepted(row.source_acceptance, path, digest, labStatus, proofRoot);
  }
  return seed !== null
    && row.source_acceptance.page_digest === digest
    && row.source_acceptance.seed_digest === sha256(seed);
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
