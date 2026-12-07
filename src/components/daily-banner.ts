/**
 * Build-time resolution of the registry-rendered Daily Dojo module banner (#4107).
 *
 * Reads a registered module's source Markdown via `route.entry.filePath` (so
 * `src/content.config.ts` keeps `retainBody: false`) and suppresses the registry
 * banner whenever the page still carries a legacy inline Daily Dojo banner line.
 */

import { readFileSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { DAILY_PACKS, findDailyPackByModulePath } from '../data/daily/packs';
import { DAILY_FEATURE_NAME, DAILY_ROUTE, type DailyPack } from '../data/daily/types';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const LEGACY_INLINE_DAILY_BANNER_RE = new RegExp(
  `\\[${escapeRegExp(DAILY_FEATURE_NAME)}\\]\\(${escapeRegExp(DAILY_ROUTE)}(?:#[a-z0-9.-]+|[a-z0-9.-]+\\/?)\\)`,
);

const FRONTMATTER_RE = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/;
// CommonMark §4.5: backtick info strings cannot contain backticks (prevents inline ```code``` spans opening a fence).
const FENCE_OPEN_RE = /^\s*(?:(`{3,})[^`]*$|(~{3,}).*$)/;

/**
 * Detect whether a module's Markdown body already carries a legacy inline Daily Dojo pack link.
 * Ignores YAML frontmatter and fenced code blocks so documentation examples never suppress a banner.
 */
export function hasLegacyInlineDailyBanner(markdown: string): boolean {
  const body = markdown.replace(FRONTMATTER_RE, '');
  let activeFenceChar: '`' | '~' | null = null;
  let activeFenceLength = 0;

  for (const line of body.split(/\r?\n/)) {
    if (activeFenceChar !== null) {
      const closeRe = new RegExp(`^\\s*${activeFenceChar}{${activeFenceLength},}\\s*$`);
      if (closeRe.test(line)) {
        activeFenceChar = null;
        activeFenceLength = 0;
      }
      continue;
    }

    const fenceOpen = FENCE_OPEN_RE.exec(line);
    if (fenceOpen) {
      const marker = fenceOpen[1] ?? fenceOpen[2];
      activeFenceChar = marker[0] as '`' | '~';
      activeFenceLength = marker.length;
      continue;
    }

    if (LEGACY_INLINE_DAILY_BANNER_RE.test(line)) {
      return true;
    }
  }

  return false;
}

export interface ResolveDailyBannerOptions {
  /** Raw route pathname (for example `Astro.url.pathname`), keeping any `/uk/` prefix intact. */
  pathname: string;
  /** Source path from `route.entry.filePath`. */
  entryFilePath: string | undefined;
  /** Explicit Ukrainian route flag; Ukrainian mirrors never receive an English registry banner. */
  isUk?: boolean;
  /** Pack registry to match against (defaults to `DAILY_PACKS`). */
  packs?: readonly DailyPack[];
  /** Repository root used to resolve relative `entryFilePath` values (defaults to `process.cwd()`). */
  rootDir?: string;
  /** Source file reader (defaults to `readFileSync(path, 'utf8')`). */
  readSource?: (resolvedPath: string) => string;
}

export interface DailyBannerModel {
  packId: string;
  href: string;
  unitCount: number;
  featureName: string;
}

/**
 * Resolve the registry-rendered Daily Dojo banner for a Starlight route.
 *
 * Fails closed if a route matches a registered pack but its source file cannot be resolved or read,
 * because silently falling back could render a duplicate banner alongside an unread legacy line.
 */
export function resolveDailyBanner(options: ResolveDailyBannerOptions): DailyBannerModel | null {
  const {
    pathname,
    entryFilePath,
    isUk = false,
    packs = DAILY_PACKS,
    rootDir = process.cwd(),
    readSource = (filePath: string) => readFileSync(filePath, 'utf8'),
  } = options;

  if (isUk || pathname === '/uk' || pathname.startsWith('/uk/')) {
    return null;
  }

  const pack = findDailyPackByModulePath(pathname, packs);
  if (!pack) {
    return null;
  }

  if (typeof entryFilePath !== 'string' || entryFilePath.trim().length === 0) {
    throw new Error(
      `Daily Dojo: missing route.entry.filePath for registered pack "${pack.id}" at "${pathname}".`,
    );
  }

  const resolvedPath = isAbsolute(entryFilePath) ? entryFilePath : resolve(rootDir, entryFilePath);
  let source: string;
  try {
    source = readSource(resolvedPath);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Daily Dojo: failed to read source file "${entryFilePath}" for pack "${pack.id}": ${message}`,
      { cause: err },
    );
  }

  if (hasLegacyInlineDailyBanner(source)) {
    return null;
  }

  return {
    packId: pack.id,
    // Lessons link a pack through the hub fragment, which always loads (pack-spec G3).
    href: `${DAILY_ROUTE}#${pack.id}`,
    unitCount: pack.units.length,
    featureName: DAILY_FEATURE_NAME,
  };
}
