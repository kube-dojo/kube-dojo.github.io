// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { parse } from 'yaml';
import { progressIntegration } from '../scripts/progress-integration.mjs';
import type * as CourseData from '../src/design-preview/course-data';
import type { CourseRoute, Shard } from '../src/design-preview/course-data';

const REPO = fileURLToPath(new URL('..', import.meta.url));
const DOCS = 'src/content/docs';

// The lessons as their files say, read without Astro: the expected values below come from here.
interface Page { id: string; file: string; data: CourseRoute['entry']['data'] & { slug?: string } }
const pages: Page[] = readdirSync(join(REPO, DOCS), { recursive: true, encoding: 'utf8' })
  .filter((file) => /(^|\/)[^_/][^/]*\.mdx?$/.test(file) && !file.includes('.staging.'))
  .map((file) => {
    const data = parse(/^---\n([\s\S]*?)\n---/.exec(readFileSync(join(REPO, DOCS, file), 'utf8'))?.[1] ?? '') ?? {};
    return { id: data.slug ?? file.replace(/\.mdx?$/, '').replace(/(^|\/)index$/, '').toLowerCase(), file, data };
  });
const isLesson = ({ file }: Page) => /(^|\/)module-[^/]*$|^(uk\/)?ai-history\/ch-[^/]*$/.test(file);
const byFile = new Map(pages.map((page) => [page.file, page]));
const english = pages.filter((page) => isLesson(page) && !page.file.startsWith('uk/'));
/** What a reader of each language gets: the lesson in that language, or the English one instead. */
const lessons = {
  en: english,
  uk: [
    ...pages.filter((page) => isLesson(page) && page.file.startsWith('uk/')),
    ...english.filter((page) => !byFile.has(`uk/${page.file}`)).map((page) => ({ ...page, id: `uk/${page.id}` })),
  ],
};

let server: ViteDevServer;
let course: typeof CourseData;
let navigation: Record<'en' | 'uk', string[]>;

/** The Starlight options of this site, as astro.config.mjs passes them. */
async function starlightOptions() {
  const starlight = vi.fn(() => ({ name: 'starlight', hooks: {} }));
  vi.doMock('@astrojs/starlight', () => ({ default: starlight }));
  await import('../astro.config.mjs');
  return (starlight.mock.calls as unknown[][])[0][0];
}

// Load the module as the build does, with Starlight's own routing and navigation code. Only the two
// things that a full build would supply are given here: the pages and the site options.
beforeAll(async () => {
  const { StarlightConfigSchema } = await import(join(REPO, 'node_modules/@astrojs/starlight/dist/utils/user-config.js'));
  const user = StarlightConfigSchema.parse(await starlightOptions());
  const entries = pages.map(({ id, file, data }) => ({
    id: id || 'index', filePath: `${DOCS}/${file}`, data: { draft: false, ...data, sidebar: { hidden: false, attrs: {}, ...(data as { sidebar?: object }).sidebar } },
  }));
  const virtual: Record<string, string> = {
    'virtual:starlight/user-config': `export default ${JSON.stringify(user)}`,
    'virtual:starlight/project-context': `export default ${JSON.stringify({ root: `file://${REPO}`, srcDir: `file://${REPO}src/`, build: { format: 'directory' }, trailingSlash: 'always' })}`,
    'virtual:starlight/user-images': 'export const logos = {}',
    'astro:content': `const all = ${JSON.stringify(entries)}; export const getCollection = async (_, keep = () => true) => all.filter(keep);`,
  };
  let alias = {};
  progressIntegration().hooks['astro:config:setup']({ injectRoute: () => {}, updateConfig: ({ vite }: { vite: { resolve: { alias: object } } }) => { alias = vite.resolve.alias; } });
  server = await createServer({
    root: REPO, configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true }, resolve: { alias },
    server: { middlewareMode: true, watch: null, ws: false }, ssr: { noExternal: [/@astrojs\/starlight/] },
    plugins: [{ name: 'site', enforce: 'pre', resolveId: (id) => (id in virtual ? `\0${id}` : undefined), load: (id) => virtual[id.slice(1)] }],
  });
  course = await server.ssrLoadModule('/src/design-preview/course-data.ts') as typeof CourseData;
  const starlight = await server.ssrLoadModule('#kubedojo-progress-navigation');
  const hrefs = (locale?: string) => starlight.flattenSidebar(starlight.getSidebar('/', locale)).map(({ href }: { href: string }) => href.replace(/^\/|\/$/g, ''));
  navigation = { en: hrefs(), uk: hrefs('uk') };
}, 120_000);
afterAll(() => server?.close());

const languages = ['en', 'uk'] as const;
const partsIn = (language: 'en' | 'uk') => course.parts.filter(([, key]) => key.startsWith('uk/') === (language === 'uk'));
const keys = (part: Shard) => part[5].map(([key]) => key);

describe('the course on this site', () => {
  it.each(languages)('%s: every part has the labs its lessons name, and only those (defect class: a wrong total, a missing part, a parent that takes a child part\'s labs)', (language) => {
    const expected = new Map<string, string[][]>();
    for (const { id, data } of lessons[language]) {
      expected.set(dirname(id), [...(expected.get(dirname(id)) ?? []), ...(data.lab ? [[id, data.lab.id, data.lab.duration]] : [])]);
    }
    const found = new Map(partsIn(language).map((part) => [part[1], course.labsOf(part)]));
    expect([...found.keys()].sort()).toEqual([...expected.keys()].sort());
    for (const [part, labs] of expected) expect(found.get(part)!.toSorted(), part).toEqual(labs.toSorted());
  });

  it.each(languages)('%s: every lesson is listed once, in the order of the site navigation (defect class: a lost lesson, or a next part that is not next)', (language) => {
    const parts = partsIn(language);
    expect(parts.flatMap(keys).toSorted()).toEqual(lessons[language].map(({ id }) => id).toSorted());
    // A lesson that the navigation leaves out comes after the others.
    const place = (key: string) => (navigation[language].includes(key) ? navigation[language].indexOf(key) : Infinity);
    for (const part of parts) {
      const places = keys(part).map(place);
      expect(places, part[1]).toEqual(places.toSorted((a, b) => (a < b ? -1 : 1)));
    }
    const first = parts.map((part) => Math.min(...keys(part).map(place)));
    expect(first).toEqual(first.toSorted((a, b) => (a < b ? -1 : 1)));
    const listed = parts.filter((_, index) => Number.isFinite(first[index])).map((part) => part[1]);
    expect(parts.map((part) => part[4]?.[0])).toEqual(parts.map((part) => (listed.includes(part[1]) ? listed[listed.indexOf(part[1]) + 1] : undefined)));
  });

  it('gives a Ukrainian part without its own index page the English title, and says so (defect class: a Ukrainian part that disappears)', () => {
    const missing = partsIn('uk').filter(([, key]) => !pages.some(({ id }) => id === key));
    expect(missing.map(([, key]) => key)).toContain('uk/linux/foundations/networking');
    for (const [, key, title, , , , , , isFallback] of missing) {
      expect([title, isFallback]).toEqual([pages.find(({ id }) => id === key.slice(3))!.data.title, 1]);
    }
    expect(partsIn('uk').filter((part) => part[8] === 1)).toHaveLength(missing.length);
  });

  it('leaves the cached sidebar of the pages alone (defect class: a wrong current page in the site navigation)', async () => {
    const starlight = await server.ssrLoadModule('#kubedojo-progress-navigation');
    const lesson = lessons.en[0].id;
    const current = () => starlight.flattenSidebar(cached).filter((link: { isCurrent: boolean }) => link.isCurrent).map((link: { href: string }) => link.href);
    const cached = starlight.getSidebar(`/${lesson}/`, undefined);
    server.moduleGraph.invalidateModule((await server.moduleGraph.getModuleByUrl('/src/design-preview/course-data.ts'))!);
    await server.ssrLoadModule('/src/design-preview/course-data.ts');
    expect(current()).toEqual([`/${lesson}/`]);
  });
});

describe('a part file, version 1', () => {
  const page = (id: string, data: Partial<CourseRoute['entry']['data']> = {}, more: Partial<CourseRoute> = {}): CourseRoute => {
    const uk = id.startsWith('uk/');
    return { id, locale: uk ? 'uk' : undefined, entry: { filePath: `${DOCS}/${id}.md`, data: { title: id.split('/').at(-1)!, ...data } }, ...more };
  };
  const index = (id: string) => page(id, {}, { entry: { filePath: `${DOCS}/${id}/index.md`, data: { title: `Part ${id}` } } });
  const fallback = (route: CourseRoute): CourseRoute => ({ ...route, id: `uk/${route.id}`, locale: 'uk', isFallback: true });

  it('has the fields of design §6, with flags for revision, QA and the English fallback (defect class: a reader that decodes the wrong field)', () => {
    const english = [
      index('k8s/a'), index('k8s/b'),
      page('k8s/a/module-1.10-ten', { revision_pending: true, qa_pending: true }),
      page('k8s/a/module-1.2-two', { lab: { id: 'a-1.2', duration: '40 min' } }),
      page('k8s/b/module-2-one', { qa_pending: true }),
    ];
    const translated = page('uk/k8s/a/module-1.2-two', { title: 'Два' });
    const all = [...english, translated, ...english.filter(({ id }) => `uk/${id}` !== translated.id).map(fallback)];
    const navigation = ['/k8s/a/', '/k8s/a/module-1.2-two/', '/k8s/a/module-1.10-ten/', '/k8s/b/module-2-one/'];
    const art = (part: Shard) => part[7];
    const parts = course.buildParts(all, navigation);
    expect(parts).toEqual([
      [1, 'k8s/a', 'Part k8s/a', 'k8s', ['k8s/b', 'Part k8s/b', 0], [
        ['k8s/a/module-1.2-two', '1.2', 'module-1.2-two', 'a-1.2', '40 min', 0],
        ['k8s/a/module-1.10-ten', '1.10', 'module-1.10-ten', '', '', 1],
      ], 'k8s', art(parts[0]), 0],
      [1, 'k8s/b', 'Part k8s/b', 'k8s', null, [['k8s/b/module-2-one', '2', 'module-2-one', '', '', 2]], 'k8s', art(parts[1]), 0],
    ]);
    const ukrainian = course.buildParts(all, navigation.map((href) => `/uk${href}`), 'uk');
    expect(ukrainian[0]).toEqual([1, 'uk/k8s/a', 'Part k8s/a', 'uk/k8s', ['uk/k8s/b', 'Part k8s/b', 1], [
      ['uk/k8s/a/module-1.2-two', '1.2', 'Два', '', '', 0],
      ['uk/k8s/a/module-1.10-ten', '1.10', 'module-1.10-ten', '', '', 5],
    ], 'k8s', art(parts[0]), 1]);
    expect(ukrainian[1][5][0][5]).toBe(6);
    // sha256("k8s/a") and sha256("k8s/b") start with these bytes; the picture is the byte modulo 4.
    expect(parts.map(art)).toEqual([3, 1]);
  });

  it('puts the lessons of a split module inside its row (defect class: a split module counted as several lessons, or its labs lost)', () => {
    const english = [
      index('ai/x'), page('ai/x/module-1-big'),
      page('ai/x/module-1-big/a', { lab: { id: 'x-a', duration: '20 min' } }), page('ai/x/module-1-big/b'),
    ];
    const translated = page('uk/ai/x/module-1-big', { title: 'Великий' });
    const all = [...english, translated, ...english.filter(({ id }) => `uk/${id}` !== translated.id).map(fallback)];
    const splits = [{ parent: 'ai/x/module-1-big', requiredChildren: ['ai/x/module-1-big/a', 'ai/x/module-1-big/b'], preSplitDigest: '' }];
    const [part] = course.buildParts(all, ['/ai/x/module-1-big/'], undefined, splits);
    expect(part[5]).toEqual([['ai/x/module-1-big', '1', 'module-1-big', '', '', 0, ['legacy', [
      ['ai/x/module-1-big/a', '', 'a', 'x-a', '20 min', 0], ['ai/x/module-1-big/b', '', 'b', '', '', 0],
    ]]]]);
    expect(course.labsOf(part)).toEqual([['ai/x/module-1-big/a', 'x-a', '20 min']]);
    const untranslated = all.filter((route) => route !== translated).concat(fallback(english[1]));
    expect(course.buildParts(untranslated, [], 'uk', splits)[0][5][0].slice(5)).toEqual([4, ['legacy', expect.any(Array)]]);
    const [ukrainian] = course.buildParts(all, [], 'uk', splits);
    expect(ukrainian[5][0][6]).toEqual(['whole-module', [
      ['uk/ai/x/module-1-big/a', '', 'a', 'x-a', '20 min', 4], ['uk/ai/x/module-1-big/b', '', 'b', '', '', 4],
    ]]);
  });

  it('is not made for a part without an index page: the build stops (defect class: a link to a page that does not exist)', () => {
    expect(() => course.buildParts([page('k8s/a/module-1-one')], [])).toThrow('no index page: k8s/a');
  });
});

describe('the files in the build', () => {
  it('are one per part and one lab list per track and language (defect class: a part or lab that no file has)', async () => {
    const shards = await server.ssrLoadModule('/src/design-preview/part-shard-endpoint.ts');
    const paths = shards.getStaticPaths();
    expect(paths.map(({ params }: { params: { part: string } }) => params.part)).toEqual(course.parts.map((part) => part[1]));
    expect(await shards.GET(paths[0]).json()).toEqual(course.parts[0]);
    const triples = await server.ssrLoadModule('/src/design-preview/lab-triples-endpoint.ts');
    const lists = await Promise.all(triples.getStaticPaths().map(async (path: { params: { track: string } }) =>
      ((await triples.GET(path).json()) as string[][]).map((lab) => [path.params.track, ...lab])));
    const expected = languages.flatMap((language) => lessons[language]).filter(({ data }) => data.lab)
      .map(({ id, data }) => [/^(uk\/)?[^/]+/.exec(id)![0], id, data.lab!.id, data.lab!.duration]);
    expect(lists.flat().toSorted()).toEqual(expected.toSorted());
  });

  it('need Starlight\'s navigation: the build stops with its name when it moves (defect class: a silent change of the lesson order)', async () => {
    vi.resetModules();
    vi.doMock('node:fs', async (original) => ({ ...await original<typeof import('node:fs')>(), existsSync: (file: URL) => !file.pathname.endsWith('/navigation.js') }));
    const { progressIntegration: moved } = await import('../scripts/progress-integration.mjs');
    vi.doUnmock('node:fs');
    expect(() => moved().hooks['astro:config:setup']({ injectRoute: () => {}, updateConfig: () => {} }))
      .toThrow('cannot resolve Starlight runtime: ./utils/navigation.js');
  });
});
