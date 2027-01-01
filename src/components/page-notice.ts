/**
 * Build-time lookup of route-based page notices (`src/data/page-notices.ts`).
 *
 * A notice stays on its route until its entry is removed from
 * `src/data/page-notices.ts`.
 */

import { PAGE_NOTICES, type PageNotice } from '../data/page-notices';

/**
 * Normalize a route pathname to start and end with `/`, preserving any `/uk/` prefix.
 */
export function normalizeNoticePathname(pathname: string): string {
  const stripped = pathname.trim().replace(/^\/+|\/+$/g, '');
  return stripped.length === 0 ? '/' : `/${stripped}/`;
}

/**
 * Resolve the active page notice for a Starlight route pathname.
 *
 * Preserves any `/uk/` prefix so English and Ukrainian routes are matched
 * independently. Returns `null` when no entry matches.
 */
export function resolvePageNotice(
  pathname: string,
  notices: readonly PageNotice[] = PAGE_NOTICES,
): PageNotice | null {
  const normalizedPath = normalizeNoticePathname(pathname);
  return (
    notices.find((notice) => normalizeNoticePathname(notice.pathname) === normalizedPath) ?? null
  );
}
