/**
 * Digest-pinned page notices rendered directly under the page title
 * (`src/components/PageTitle.astro` -> `PageNoticeBanner.astro`).
 *
 * Each entry binds a notice to one route pathname and the exact SHA-256 of its
 * source Markdown file. When the underlying lesson changes (for example when a
 * repair lands), the digest no longer matches and the notice disappears
 * automatically without a separate cleanup commit.
 */

export interface PageNotice {
  /** Route pathname with leading and trailing slash, keeping any `/uk/` prefix intact. */
  readonly pathname: string;
  /** Lowercase hex SHA-256 of the exact source Markdown file bytes this notice applies to. */
  readonly sha256: string;
  /** Short heading announced to sighted readers and screen readers. */
  readonly heading: string;
  /** Body paragraphs rendered in order under the heading. */
  readonly paragraphs: readonly string[];
}

export const PAGE_NOTICES: readonly PageNotice[] = [
  {
    pathname: '/prerequisites/git-deep-dive/module-2-advanced-merging/',
    sha256: '0966e9139bf805c644048388c05095afe8588637841c7ca2ae900592f5aa6883',
    heading: 'Be careful with the hands-on exercise',
    paragraphs: [
      'If its setup fails, or if you continue in a new terminal, later steps can change files, settings and commits in your own Git repository. We are repairing the exercise.',
      'Until the repair is online, run it only on a machine or in a container that nobody else uses and that holds no repository you need. On a shared computer, or beside an important repository, read the exercise, but run none of its commands from Setup to Cleanup.',
    ],
  },
];
