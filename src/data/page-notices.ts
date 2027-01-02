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

export const PAGE_NOTICES: readonly PageNotice[] = [
  {
    pathname: '/prerequisites/git-deep-dive/module-2-advanced-merging/',
    heading: 'Be careful with the hands-on exercise',
    paragraphs: [
      'If its setup fails, or if you continue in a new terminal, later steps run in whatever folder you are in. They can overwrite files there, such as README.md or configmap.yaml, and change the settings and commits of your own Git repository. We are repairing the exercise.',
      'Until the repair is online, run it only in a new virtual machine or container that you can throw away and that has no access to files or repositories you need. Folders of your computer that are mounted into it count too. Everyone else: read the exercise, but run none of its commands from Setup to Cleanup.',
    ],
  },
];
