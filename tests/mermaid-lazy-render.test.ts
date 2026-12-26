import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';

const { imports, render, parse } = vi.hoisted(() => ({
  imports: { count: 0 },
  render: vi.fn(async (_id: string, _source: string) => ({ svg: '<svg></svg>' })),
  parse: vi.fn(async () => ({
    db: {
      getCommonDb: () => ({ getDiagramTitle: () => 'History' }),
      getTasks: () => [{ task: 'Today', section: '', events: [] }],
    },
  })),
}));

vi.mock('mermaid', () => {
  imports.count++;
  return { default: {
    initialize: vi.fn(), detectType: (source: string) => source.split('\n')[0],
    render, mermaidAPI: { getDiagramFromText: parse },
  } };
});

let enter: (host: Element) => void;
let idle: () => void;
let startupImports: number;
const refresh = () => window.__kdMermaid!.refresh();

beforeAll(async () => {
  vi.stubGlobal('requestIdleCallback', (callback: () => void) => { idle = callback; });
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: IntersectionObserverCallback) {
      enter = (target) => callback([{ target, isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  await import('../src/scripts/mermaid-renderer');
  await vi.dynamicImportSettled();
  startupImports = imports.count;
});

afterAll(() => vi.unstubAllGlobals());

beforeEach(() => {
  render.mockClear();
  parse.mockClear();
  document.body.replaceChildren();
});

function lesson(...sources: string[]) {
  for (const source of sources) {
    const figure = document.createElement('figure');
    const pre = document.createElement('pre');
    pre.dataset.language = 'mermaid';
    pre.textContent = source;
    figure.append(pre);
    document.body.append(figure);
  }
  refresh();
  return [...document.querySelectorAll('figure')];
}

it('does not import Mermaid at startup on a lesson without diagrams', () => {
  expect(startupImports).toBe(0);
});

it('warms the module at idle without drawing distant diagrams, even on a jump to the last one', async () => {
  const [first, last] = lesson('first', 'last');
  idle();
  await vi.dynamicImportSettled();
  expect(imports.count).toBe(1);
  expect(render).not.toHaveBeenCalled();
  enter(last);
  await vi.waitFor(() => expect(last.querySelector('svg')).toBeTruthy());
  expect(render.mock.calls.map(([, source]) => source)).toEqual(['last']);
  expect(first.querySelector('svg')).toBeNull();
});

it('serializes a print flush with the active SVG and does not render overlapping requests twice', async () => {
  const [first, history, last] = lesson('graph', 'timeline', 'last');
  const gate = Promise.withResolvers<{ svg: string }>();
  render.mockReturnValueOnce(gate.promise);
  enter(first);
  await vi.waitFor(() => expect(render).toHaveBeenCalledOnce());
  window.dispatchEvent(new Event('beforeprint'));
  enter(history);
  await vi.dynamicImportSettled();
  expect(parse).not.toHaveBeenCalled();
  gate.resolve({ svg: '<svg></svg>' });
  await vi.waitFor(() => expect(last.querySelector('svg')).toBeTruthy());
  expect(history.querySelector('.kd-timeline')?.textContent).toContain('Today');
  expect(parse).toHaveBeenCalledOnce();
  expect(render.mock.calls.map(([, source]) => source)).toEqual(['graph', 'last']);
});

it('renders all diagrams without IntersectionObserver and ignores callbacks from the previous page', async () => {
  const [old] = lesson('old');
  const stale = enter;
  document.body.replaceChildren();
  const observer = window.IntersectionObserver;
  vi.stubGlobal('IntersectionObserver', undefined);
  const [, last] = lesson('one', 'two');
  vi.stubGlobal('IntersectionObserver', observer);
  stale(old);
  await vi.waitFor(() => expect(last.querySelector('svg')).toBeTruthy());
  expect(render.mock.calls.map(([, source]) => source)).toEqual(['one', 'two']);
});
