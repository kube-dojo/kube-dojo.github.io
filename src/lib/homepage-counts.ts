import splitRegistry from '../data/split-modules.json';
import { parseSplitRegistry } from '../scripts/progress-catalog';

/**
 * Build-time source of truth for homepage curriculum counts.
 *
 * Counting definition (AC-01):
 * - Homepage tracks: the 8 curriculum tracks presented on the homepage, in
 *   display order (`prerequisites`, `linux`, `cloud`, `k8s`, `platform`,
 *   `on-premises`, `ai`, `ai-ml-engineering`).
 * - English module: a published `docs` collection entry whose docs-relative
 *   file path is under `src/content/docs/<track>/` (not `uk/`), is not a
 *   `.staging.*` or `_`-prefixed file, has a supported Markdown/MDX extension,
 *   is not a registered split-module required child (so a split module counts
 *   as one module, matching `src/scripts/progress-catalog.ts`), and whose
 *   filename stem starts with `module-`. This excludes `index.*` hub pages,
 *   cumulative quizzes, bridge guides, Release Radar pages, standalone
 *   reference guides, top-level shared pages (`404`, `changelog`, `glossary`,
 *   `progress`, `status`), and `ai-history` book chapters (`ch-*`).
 * - Ukrainian module (translation count): a published `docs` collection entry
 *   under `src/content/docs/uk/<track>/` matching the same `module-*` rules
 *   whose corresponding English module ID (`<track>/.../<stem>`, ignoring
 *   extension differences) exists in the English module set. Counts inventory
 *   presence only; makes no translation-acceptance or freshness claim.
 * - Sub-counts (`platformToolkits`, `cka`, `ckadAndCks`): filtered subsets of
 *   the same English module set (`platform/toolkits/`, `k8s/cka/`, and
 *   `k8s/ckad/` + `k8s/cks/`).
 */

export const HOMEPAGE_TRACKS = [
  { id: 'fundamentals', dir: 'prerequisites', terminalName: 'fundamentals' },
  { id: 'linux', dir: 'linux', terminalName: 'linux' },
  { id: 'cloud', dir: 'cloud', terminalName: 'cloud' },
  { id: 'certifications', dir: 'k8s', terminalName: 'certifications' },
  { id: 'platform', dir: 'platform', terminalName: 'platform' },
  { id: 'onPremises', dir: 'on-premises', terminalName: 'on-premises' },
  { id: 'ai', dir: 'ai', terminalName: 'ai' },
  { id: 'aiMlEngineering', dir: 'ai-ml-engineering', terminalName: 'ai-ml-engineering' },
] as const;

export type TrackId = (typeof HOMEPAGE_TRACKS)[number]['id'];
export type TrackDir = (typeof HOMEPAGE_TRACKS)[number]['dir'];

export interface TrackCounts {
  id: TrackId;
  dir: TrackDir;
  terminalName: string;
  enModules: number;
  ukModules: number;
}

export interface HomepageCounts {
  totalModules: number;
  trackCount: number;
  k8sModules: number;
  ukModules: number;
  tracks: Record<TrackId, TrackCounts>;
  orderedTracks: readonly TrackCounts[];
  subcounts: {
    platformToolkits: number;
    cka: number;
    ckadAndCks: number;
  };
}

export interface DocsEntryLike {
  filePath?: string;
  data?: {
    draft?: boolean;
  };
}

const DOCS_PREFIX = 'src/content/docs/';
const DOCS_EXTENSION = /\.(md|mdx|markdown|mdown|mkdn|mkd|mdwn)$/;

const TRACK_BY_DIR = new Map<string, (typeof HOMEPAGE_TRACKS)[number]>(
  HOMEPAGE_TRACKS.map((track) => [track.dir, track]),
);

const DEFAULT_SPLIT_CHILD_IDS: ReadonlySet<string> = new Set(
  parseSplitRegistry(splitRegistry).flatMap((split) => split.requiredChildren),
);

export function computeHomepageCounts(
  entries: readonly DocsEntryLike[],
  splitChildIds: ReadonlySet<string> = DEFAULT_SPLIT_CHILD_IDS,
): HomepageCounts {
  const enModuleIds = new Set<string>();
  const ukCandidateIds = new Set<string>();

  for (const entry of entries) {
    const filePath = entry.filePath;
    if (!filePath?.startsWith(DOCS_PREFIX)) {
      throw new Error(`Homepage counts require a known docs source path: ${String(filePath)}`);
    }
    const relative = filePath.slice(DOCS_PREFIX.length);
    const rawParts = relative.split('/');
    if (rawParts.some((part) => !part || part === '.' || part === '..')) {
      throw new Error(`Invalid docs source path: ${filePath}`);
    }
    if (entry.data?.draft === true) continue;
    const filename = rawParts.at(-1)!;
    if (filename.startsWith('_') || /\.staging\./.test(relative) || !DOCS_EXTENSION.test(filename)) {
      continue;
    }

    const isUk = rawParts[0] === 'uk';
    const canonicalPath = (isUk ? relative.slice(3) : relative).replace(DOCS_EXTENSION, '');
    const parts = canonicalPath.split('/');
    if (parts.length < 2) continue;

    const trackDir = parts[0];
    if (!TRACK_BY_DIR.has(trackDir)) continue;

    const stem = parts.at(-1)!;
    if (!stem.startsWith('module-')) continue;
    if (splitChildIds.has(canonicalPath)) continue;

    if (isUk) {
      if (ukCandidateIds.has(canonicalPath)) {
        throw new Error(`Duplicate Ukrainian module ID: ${canonicalPath}`);
      }
      ukCandidateIds.add(canonicalPath);
    } else {
      if (enModuleIds.has(canonicalPath)) {
        throw new Error(`Duplicate English module ID: ${canonicalPath}`);
      }
      enModuleIds.add(canonicalPath);
    }
  }

  const perTrackEn = new Map<TrackId, number>(HOMEPAGE_TRACKS.map((track) => [track.id, 0]));
  const perTrackUk = new Map<TrackId, number>(HOMEPAGE_TRACKS.map((track) => [track.id, 0]));

  let platformToolkits = 0;
  let cka = 0;
  let ckadAndCks = 0;

  for (const id of enModuleIds) {
    const track = TRACK_BY_DIR.get(id.split('/')[0])!;
    perTrackEn.set(track.id, (perTrackEn.get(track.id) ?? 0) + 1);
    if (id.startsWith('platform/toolkits/')) platformToolkits += 1;
    if (id.startsWith('k8s/cka/')) cka += 1;
    if (id.startsWith('k8s/ckad/') || id.startsWith('k8s/cks/')) ckadAndCks += 1;
  }

  for (const id of ukCandidateIds) {
    if (!enModuleIds.has(id)) continue;
    const track = TRACK_BY_DIR.get(id.split('/')[0])!;
    perTrackUk.set(track.id, (perTrackUk.get(track.id) ?? 0) + 1);
  }

  const orderedTracks: TrackCounts[] = HOMEPAGE_TRACKS.map((track) => ({
    id: track.id,
    dir: track.dir,
    terminalName: track.terminalName,
    enModules: perTrackEn.get(track.id) ?? 0,
    ukModules: perTrackUk.get(track.id) ?? 0,
  }));

  const tracks = Object.fromEntries(
    orderedTracks.map((track) => [track.id, track]),
  ) as Record<TrackId, TrackCounts>;

  const totalModules = orderedTracks.reduce((sum, track) => sum + track.enModules, 0);
  const ukModules = orderedTracks.reduce((sum, track) => sum + track.ukModules, 0);

  return {
    totalModules,
    trackCount: orderedTracks.length,
    k8sModules: tracks.certifications.enModules,
    ukModules,
    tracks,
    orderedTracks,
    subcounts: {
      platformToolkits,
      cka,
      ckadAndCks,
    },
  };
}
