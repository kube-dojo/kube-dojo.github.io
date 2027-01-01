/**
 * Build-time resolution of digest-pinned page notices (`src/data/page-notices.ts`).
 *
 * Reads a matched page's raw source bytes via `route.entry.filePath` (so
 * `src/content.config.ts` keeps `retainBody: false`) and returns the notice only
 * while the source file's SHA-256 matches the pinned digest.
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { PAGE_NOTICES, type PageNotice } from '../data/page-notices';

/**
 * Normalize a route pathname to start and end with `/`, preserving any `/uk/` prefix.
 */
export function normalizeNoticePathname(pathname: string): string {
  const stripped = pathname.trim().replace(/^\/+|\/+$/g, '');
  return stripped.length === 0 ? '/' : `/${stripped}/`;
}

export interface ResolvePageNoticeOptions {
  /** Raw route pathname (for example `Astro.url.pathname`), keeping any `/uk/` prefix intact. */
  pathname: string;
  /** Source path from `route.entry.filePath`. */
  entryFilePath: string | undefined;
  /** Notice list to match against (defaults to `PAGE_NOTICES`). */
  notices?: readonly PageNotice[];
  /** Repository root used to resolve relative `entryFilePath` values (defaults to `process.cwd()`). */
  rootDir?: string;
  /** Raw source byte reader (defaults to `readFileSync(path)`). */
  readBytes?: (resolvedPath: string) => Uint8Array;
}

/**
 * Resolve the active digest-pinned notice for a Starlight route.
 *
 * Returns `null` immediately for routes with no configured notice (zero disk I/O),
 * and returns `null` when the source file's SHA-256 does not match any pinned
 * digest for that route (so notices disappear automatically once a repair lands).
 *
 * Fails closed if a route matches a configured notice pathname but `entryFilePath`
 * is missing or unreadable, preventing a build-loader change from silently dropping
 * a safety warning.
 */
export function resolvePageNotice(options: ResolvePageNoticeOptions): PageNotice | null {
  const {
    pathname,
    entryFilePath,
    notices = PAGE_NOTICES,
    rootDir = process.cwd(),
    readBytes = (filePath: string) => readFileSync(filePath),
  } = options;

  const normalizedPath = normalizeNoticePathname(pathname);
  const candidates = notices.filter(
    (notice) => normalizeNoticePathname(notice.pathname) === normalizedPath,
  );
  if (candidates.length === 0) {
    return null;
  }

  if (typeof entryFilePath !== 'string' || entryFilePath.trim().length === 0) {
    throw new Error(
      `Page notice: missing route.entry.filePath for "${normalizedPath}".`,
    );
  }

  const resolvedPath = isAbsolute(entryFilePath) ? entryFilePath : resolve(rootDir, entryFilePath);
  let bytes: Uint8Array;
  try {
    bytes = readBytes(resolvedPath);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Page notice: failed to read source file "${entryFilePath}" for "${normalizedPath}": ${message}`,
      { cause: err },
    );
  }

  const actualSha256 = createHash('sha256').update(bytes).digest('hex');
  return (
    candidates.find((notice) => notice.sha256.trim().toLowerCase() === actualSha256) ?? null
  );
}
