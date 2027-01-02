/**
 * Route-based page notices rendered directly under the page title
 * (`src/components/PageTitle.astro` -> `PageNoticeBanner.astro`).
 *
 * Each entry binds a notice to one route pathname and stays active until its
 * entry is removed from this list (for example, `#5207` removes the
 * Advanced Merging entry alongside the exercise repair).
 */

export interface PageNotice {
  /** Route pathname with leading and trailing slash, keeping any `/uk/` prefix intact. */
  readonly pathname: string;
  /** Short heading announced to sighted readers and screen readers. */
  readonly heading: string;
  /** Body paragraphs rendered in order under the heading. */
  readonly paragraphs: readonly string[];
}

export const PAGE_NOTICES: readonly PageNotice[] = [];
