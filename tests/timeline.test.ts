// @vitest-environment node
/**
 * Build-time timeline component (docs/timeline-component.md). Each case names the defect
 * class it catches; the Mermaid timeline it replaces had the first two (#2290).
 */
import { describe, expect, it } from 'vitest';
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import {
  buildScale,
  parseTimeline,
  remarkTimeline,
  timelineElement,
  TimelineError,
  type HastElement,
} from '../src/components/timeline.ts';

const PAGE = 'src/content/docs/ai-history/ch-test.md';

function scaleOf(yaml: string) {
  const timeline = parseTimeline(yaml, PAGE, 'en');
  return { timeline, scale: buildScale(timeline) };
}

function elements(node: HastElement, tagName: string): HastElement[] {
  const found = node.tagName === tagName ? [node] : [];
  for (const child of node.children) if (child.type === 'element') found.push(...elements(child, tagName));
  return found;
}

function classed(node: HastElement, className: string): HastElement[] {
  const found = (node.properties.className as string[] | undefined)?.includes(className) ? [node] : [];
  for (const child of node.children) if (child.type === 'element') found.push(...classed(child, className));
  return found;
}

describe('timeline component', () => {
  it('places events in proportion to elapsed time', () => {
    // Defect class: an evenly spaced list posing as a timeline (no time scale).
    const { timeline, scale } = scaleOf(`events:
  - {date: 1947-02-20, label: Lecture}
  - {date: 1948, label: Report}
  - {date: 1950-10, label: Paper}
  - {date: 1952-01-10, label: Broadcast}`);
    const at = timeline.events.map((event) => scale.x(event.start));
    const time = timeline.events.map((event) => event.start);
    expect(scale.breaks).toEqual([]);
    for (let i = 1; i < at.length; i++) {
      expect((at[i] - at[0]) / (at[at.length - 1] - at[0])).toBeCloseTo((time[i] - time[0]) / (time[time.length - 1] - time[0]), 9);
    }
    const steps = at.slice(1).map((value, i) => value - at[i]);
    expect(Math.max(...steps) / Math.min(...steps)).toBeGreaterThan(2);
  });

  it('breaks only a gap that dwarfs the rest and keeps the remaining stretches to one scale', () => {
    // Defect class: a long gap crushing close events, or short gaps broken out of scale.
    const { timeline, scale } = scaleOf('events: [{date: 1815, label: A}, {date: 1820, label: B}, {date: 1843, label: C}, {date: 1950, label: D}]');
    expect(scale.breaks).toHaveLength(1);
    const [a, b, c] = timeline.events.map((event) => scale.x(event.start));
    const [ta, tb, tc] = timeline.events.map((event) => event.start);
    expect((b - a) / (c - a)).toBeCloseTo((tb - ta) / (tc - ta), 9);
    expect(scaleOf('events: [{date: 2016, label: A}, {date: 2022, label: B}]').scale.breaks).toEqual([]);
    expect(scaleOf('events: [{date: 1948/1949, label: A}, {date: 1951, label: B}]').scale.breaks).toEqual([]);
    expect(scaleOf('axis: number\nevents: [{at: 1, when: a, label: A}, {at: 100, when: b, label: B}, {at: 200, when: c, label: C}]').scale.breaks).toEqual([]);
  });

  it('fails on malformed event data naming page, event and field', () => {
    // Defect class: malformed data rendered silently or failing without saying where.
    const cases: Array<[string, RegExp]> = [
      ['events: [{date: 1950-13, label: A}, {date: 1951, label: B}]', /event 1 field "date"/],
      ['events: [{date: 1951, label: A}, {date: 1950, label: B}]', /event 2 starts before/],
      ['events: [{date: 1950, label: A, colour: red}, {date: 1951, label: B}]', /event 1 has unknown key "colour"/],
      ['events: [{date: 1950, label: "a; b"}, {date: 1951, label: B}]', /event 1 field "label"/],
      ['events: [{date: 1950, label: A}]', /field "events"/],
      ['events: [{date: 1951/1951-06, label: A}, {date: 1952, label: B}]', /event 1 field "date"/],
      ['axis: number\nevents: [{at: .nan, when: a, label: A}, {at: 1, when: b, label: B}]', /event 1 field "at"/],
      ['axis:\nevents: [{date: 1950, label: A}, {date: 1951, label: B}]', /field "axis"/],
    ];
    for (const [yaml, where] of cases) {
      let error: unknown;
      try {
        parseTimeline(yaml, PAGE, 'en');
      } catch (caught) {
        error = caught;
      }
      expect(error, yaml).toBeInstanceOf(TimelineError);
      expect((error as Error).message, yaml).toContain(PAGE);
      expect((error as Error).message, yaml).toMatch(where);
    }
  });

  it('renders one list item per event with the detail as one unsplit text node', () => {
    // Defect class: one event split mechanically into several bullets at " : " or ";".
    const detail = 'Four-way conversation : Turing, Newman; broadcast 14 January.';
    const figure = timelineElement(parseTimeline(`events:
  - {date: 1952-01-10, label: Recorded, detail: "${detail}"}
  - {date: 1952-02, label: Later}`, PAGE, 'en'));
    const list = elements(figure, 'ol');
    expect(list).toHaveLength(1);
    expect(list[0].children.every((child) => child.type === 'element' && child.tagName === 'li')).toBe(true);
    expect(list[0].children).toHaveLength(2);
    const details = classed(figure, 'kd-tl__detail');
    expect(details).toHaveLength(1);
    expect(details[0].children).toEqual([{ type: 'text', value: detail }]);
    expect(elements(figure, 'details')).toEqual([]);
    expect(elements(figure, 'figcaption')[0].children).toEqual([{ type: 'text', value: 'Timeline, 1952' }]);
  });

  it('emits time datetime only for valid calendar dates', () => {
    // Defect class: invalid markup (an ISO interval or a version number as a datetime).
    const times = (yaml: string) => elements(timelineElement(parseTimeline(yaml, PAGE, 'en')), 'time')
      .map((element) => element.properties.dateTime);
    expect(times('events: [{date: 1950-10, label: A}, {date: 1958/1959, label: B}]')).toEqual(['1950-10', '1958', '1959']);
    expect(times('events: [{date: 1950, label: A}, {date: 1958/1959, when: Late 1950s, label: B}]')).toEqual(['1950']);
    expect(times('axis: number\nevents: [{at: 19, when: v1.19, label: A}, {at: 22, when: v1.22, label: B}]')).toEqual([]);
  });

  it('the remark plugin replaces only timeline fences and localizes by page path', async () => {
    // Defect class: the plugin swallowing other fences (Mermaid) or using the wrong locale.
    const processor = await createMarkdownProcessor({ remarkPlugins: [remarkTimeline], syntaxHighlight: false });
    const markdown = [
      '```mermaid', 'flowchart LR', '  A --> B', '```', '',
      '```timeline', 'events:', '  - {date: 1947-02-20, label: A}', '  - {date: 1950-10, label: B}', '```', '',
    ].join('\n');
    const english = (await processor.render(markdown, { fileURL: new URL('file:///repo/src/content/docs/ai-history/ch.md') })).code;
    expect(english).toContain('<code class="language-mermaid">');
    expect(english).not.toContain('language-timeline');
    expect(english).toContain('Timeline, 1947–1950');
    expect(english).toContain('20 February 1947');
    const ukrainian = (await processor.render(markdown, { fileURL: new URL('file:///repo/src/content/docs/uk/ai-history/ch.md') })).code;
    expect(ukrainian).toContain('Хронологія, 1947–1950');
    expect(ukrainian).toContain('20 лютого 1947');
    expect(ukrainian).toContain('Жовтень 1950');
  });
});
