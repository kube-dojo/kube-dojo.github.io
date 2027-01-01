// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { transform } from '@astrojs/compiler-rs';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { Window } from 'happy-dom';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type ViteDevServer } from 'vite';
import { normalizeNoticePathname, resolvePageNotice } from '../src/components/page-notice';
import type { PageNotice } from '../src/data/page-notices';

const REPO_ROOT = resolve(import.meta.dirname, '..');
const PAGE_NOTICES_FILE = resolve(REPO_ROOT, 'src/data/page-notices.ts');

const ADVANCED_MERGING_ROUTE = '/prerequisites/git-deep-dive/module-2-advanced-merging/';
const UK_ADVANCED_MERGING_ROUTE = `/uk${ADVANCED_MERGING_ROUTE}`;
const OTHER_LESSON_ROUTE = '/prerequisites/git-deep-dive/module-1-git-internals/';

const EXPECTED_HEADING = 'Be careful with the hands-on exercise';
const EXPECTED_PARAGRAPHS = [
  'If its setup fails, or if you continue in a new terminal, later steps run in whatever folder you are in. They can overwrite files there, such as README.md or configmap.yaml, and change the settings and commits of your own Git repository. We are repairing the exercise.',
  'Until the repair is online, run it only in a new virtual machine or container that you can throw away and that has no access to files or repositories you need. Folders of your computer that are mounted into it count too. Everyone else: read the exercise, but run none of its commands from Setup to Cleanup.',
];

const TITLE_COMPONENTS = [
  ['live PageTitle', 'src/components/PageTitle.astro'],
  ['design-preview PageTitle', 'src/design-preview/PageTitle.astro'],
] as const;

type AstroComponent = Parameters<AstroContainer['renderToString']>[0];

interface RenderPageTitleOptions {
  pathname: string;
  filePath: string;
  title: string;
  revisionPending?: boolean;
}

function createTitleRenderServer(options: { emptyNotices?: boolean } = {}): Promise<ViteDevServer> {
  const { emptyNotices = false } = options;
  return createServer({
    configFile: false,
    logLevel: 'silent',
    plugins: [
      {
        name: 'page-title-render-harness',
        enforce: 'pre',
        resolveId(id) {
          if (id === 'astro:content') return '\0virtual:astro-content';
          if (id === '#kubedojo-progress-routes') return '\0virtual:progress-routes';
          if (id === '#kubedojo-progress-navigation') return '\0virtual:progress-navigation';
          if (id === 'virtual:starlight/user-config') return '\0virtual:starlight-config';
          if (/[?&]astro&type=(style|script)/.test(id)) return '\0virtual:empty';
          return null;
        },
        load(id) {
          if (id === '\0virtual:empty') return '';
          if (id === '\0virtual:astro-content') {
            return 'export async function getCollection() { return []; }';
          }
          if (id === '\0virtual:progress-routes') {
            return 'export const routes = [];';
          }
          if (id === '\0virtual:progress-navigation') {
            return 'export const getSidebarFromConfig = () => []; export const flattenSidebar = () => [];';
          }
          if (id === '\0virtual:starlight-config') {
            return 'export default { sidebar: [] };';
          }
          if (emptyNotices && id === PAGE_NOTICES_FILE) {
            return 'export const PAGE_NOTICES = [];';
          }
          if (id.endsWith('.astro')) {
            return transform(readFileSync(id, 'utf8'), {
              filename: id,
              internalURL: '@astrojs/runtime/compiler-runtime',
              resultScopedSlot: true,
              resolvePath: (specifier: string) => specifier,
            }).code;
          }
          return null;
        },
      },
    ],
  });
}

async function renderPageTitle(
  container: AstroContainer,
  component: AstroComponent,
  { pathname, filePath, title, revisionPending = false }: RenderPageTitleOptions,
): Promise<string> {
  return container.renderToString(component, {
    request: new Request(`https://kube-dojo.github.io${pathname}`),
    locals: {
      starlightRoute: {
        id: pathname.replace(/^\/|\/$/g, ''),
        entry: {
          filePath,
          data: {
            title,
            ...(revisionPending ? { revision_pending: true } : {}),
          },
        },
      },
    },
  });
}

function withParsedHtml<T>(html: string, fn: (doc: Document) => T): T {
  const win = new Window({
    settings: {
      disableJavaScriptEvaluation: true,
      disableCSSFileLoading: true,
      disableJavaScriptFileLoading: true,
      disableIframePageLoading: true,
    },
  });
  try {
    const doc = new win.DOMParser().parseFromString(html, 'text/html') as unknown as Document;
    return fn(doc);
  } finally {
    win.close();
  }
}

function accessibleLabelText(el: Element): string {
  const clone = el.cloneNode(true) as Element;
  for (const hidden of clone.querySelectorAll('[aria-hidden="true"]')) {
    hidden.remove();
  }
  return (clone.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function findLabelledWarnings(doc: Document): Element[] {
  return [...doc.querySelectorAll('aside')].filter((aside) => {
    const labelledBy = aside.getAttribute('aria-labelledby');
    if (!labelledBy) return false;
    const ids = labelledBy.trim().split(/\s+/).filter(Boolean);
    if (ids.length === 0) return false;
    return ids.every((id) => {
      const labelEl = doc.getElementById(id);
      return labelEl !== null && aside.contains(labelEl);
    });
  });
}

function nonDailyAsides(doc: Document): Element[] {
  return [...doc.querySelectorAll('aside')].filter((aside) => !aside.hasAttribute('data-daily-banner'));
}

describe('route-based page notice lookup (#4964)', () => {
  it('normalizes slashes while keeping /uk/ distinct and returns null for an empty list (defect class: route mismatch or notice leaking across locales)', () => {
    const fixture: readonly PageNotice[] = [
      {
        pathname: ADVANCED_MERGING_ROUTE,
        heading: 'Fixture heading',
        paragraphs: ['Fixture paragraph.'],
      },
    ];

    expect(normalizeNoticePathname('prerequisites/git-deep-dive/module-2-advanced-merging')).toBe(
      ADVANCED_MERGING_ROUTE,
    );
    expect(normalizeNoticePathname(UK_ADVANCED_MERGING_ROUTE)).toBe(UK_ADVANCED_MERGING_ROUTE);
    expect(
      resolvePageNotice('prerequisites/git-deep-dive/module-2-advanced-merging', fixture),
    ).toEqual(fixture[0]);
    expect(resolvePageNotice(UK_ADVANCED_MERGING_ROUTE, fixture)).toBeNull();
    expect(resolvePageNotice(OTHER_LESSON_ROUTE, fixture)).toBeNull();
    expect(resolvePageNotice(ADVANCED_MERGING_ROUTE, [])).toBeNull();
  });
});

describe('rendered page notices in PageTitle templates (#4964)', () => {
  let liveServer: ViteDevServer;
  let emptyServer: ViteDevServer;
  let container: AstroContainer;
  const liveComponents = new Map<string, AstroComponent>();
  const emptyComponents = new Map<string, AstroComponent>();

  beforeAll(async () => {
    liveServer = await createTitleRenderServer();
    emptyServer = await createTitleRenderServer({ emptyNotices: true });
    container = await AstroContainer.create();
    for (const [, componentPath] of TITLE_COMPONENTS) {
      const absPath = resolve(REPO_ROOT, componentPath);
      liveComponents.set(componentPath, (await liveServer.ssrLoadModule(absPath)).default);
      emptyComponents.set(componentPath, (await emptyServer.ssrLoadModule(absPath)).default);
    }
  }, 60_000);

  afterAll(async () => {
    await Promise.all([liveServer?.close(), emptyServer?.close()]);
  });

  describe.each(TITLE_COMPONENTS)('%s', (_label, componentPath) => {
    it('renders exactly one labelled warning directly after the title on the English Advanced Merging route (defect class: missing, unlabelled, or misplaced exercise warning in rendered HTML)', async () => {
      const component = liveComponents.get(componentPath)!;
      const html = await renderPageTitle(container, component, {
        pathname: ADVANCED_MERGING_ROUTE,
        filePath: 'src/content/docs/prerequisites/git-deep-dive/module-2-advanced-merging.md',
        title: 'Module 2: Advanced Merging',
      });

      withParsedHtml(html, (doc) => {
        const h1 = doc.querySelector('h1');
        expect(h1?.textContent?.trim()).toBe('Module 2: Advanced Merging');

        const warnings = findLabelledWarnings(doc);
        expect(warnings).toHaveLength(1);
        expect(nonDailyAsides(doc)).toHaveLength(1);

        const warning = warnings[0]!;
        expect(h1?.nextElementSibling).toBe(warning);

        const labelIds = warning.getAttribute('aria-labelledby')!.trim().split(/\s+/);
        const labelText = labelIds
          .map((id) => accessibleLabelText(doc.getElementById(id)!))
          .join(' ');
        expect(labelText).toBe(EXPECTED_HEADING);

        const paragraphs = [...warning.querySelectorAll('p')].map((p) =>
          (p.textContent ?? '').replace(/\s+/g, ' ').trim(),
        );
        expect(paragraphs).toEqual(EXPECTED_PARAGRAPHS);
        expect(warning.querySelectorAll('script')).toHaveLength(0);
      });

      // Even when another banner (such as RevisionBanner) is rendered, the warning stays directly after the title.
      const withRevisionHtml = await renderPageTitle(container, component, {
        pathname: ADVANCED_MERGING_ROUTE,
        filePath: 'src/content/docs/prerequisites/git-deep-dive/module-2-advanced-merging.md',
        title: 'Module 2: Advanced Merging',
        revisionPending: true,
      });

      withParsedHtml(withRevisionHtml, (doc) => {
        const h1 = doc.querySelector('h1');
        const warnings = findLabelledWarnings(doc);
        expect(warnings).toHaveLength(1);
        expect(h1?.nextElementSibling).toBe(warnings[0]);
      });
    });

    it('renders no warning on the Ukrainian route or another lesson (defect class: warning leaks onto repaired Ukrainian page or unrelated lessons)', async () => {
      const component = liveComponents.get(componentPath)!;
      const cases: RenderPageTitleOptions[] = [
        {
          pathname: UK_ADVANCED_MERGING_ROUTE,
          filePath: 'src/content/docs/uk/prerequisites/git-deep-dive/module-2-advanced-merging.md',
          title: 'Модуль 2: Розширене злиття',
        },
        {
          pathname: OTHER_LESSON_ROUTE,
          filePath: 'src/content/docs/prerequisites/git-deep-dive/module-1-git-internals.md',
          title: 'Module 1: Git Internals',
        },
      ];

      for (const routeCase of cases) {
        const html = await renderPageTitle(container, component, routeCase);
        withParsedHtml(html, (doc) => {
          expect(doc.querySelector('h1')?.textContent?.trim()).toBe(routeCase.title);
          expect(findLabelledWarnings(doc)).toHaveLength(0);
          expect(nonDailyAsides(doc)).toHaveLength(0);
          expect(doc.body.textContent ?? '').not.toContain(EXPECTED_HEADING);
          expect(doc.body.textContent ?? '').not.toContain('overwrite files');
        });
      }
    });

    it('renders no warning on the English route when the notice list is empty (defect class: warning remains rendered after #5207 removes its entry)', async () => {
      const component = emptyComponents.get(componentPath)!;
      const html = await renderPageTitle(container, component, {
        pathname: ADVANCED_MERGING_ROUTE,
        filePath: 'src/content/docs/prerequisites/git-deep-dive/module-2-advanced-merging.md',
        title: 'Module 2: Advanced Merging',
      });

      withParsedHtml(html, (doc) => {
        expect(doc.querySelector('h1')?.textContent?.trim()).toBe('Module 2: Advanced Merging');
        expect(findLabelledWarnings(doc)).toHaveLength(0);
        expect(nonDailyAsides(doc)).toHaveLength(0);
        expect(doc.body.textContent ?? '').not.toContain(EXPECTED_HEADING);
        expect(doc.body.textContent ?? '').not.toContain('overwrite files');
      });
    });
  });
});
