/**
 * Site timeline component (design: docs/timeline-component.md).
 *
 * A fenced ```timeline block of YAML events is validated and replaced at build
 * time by server-rendered HTML: a to-scale axis for wide screens and an ordered
 * event list that is the accessible content and the phone layout. No client
 * JavaScript. Malformed data fails the build with the page, event and field.
 */
import path from 'node:path';
import { parse as parseYaml } from 'yaml';

export type Locale = 'en' | 'uk';
type Axis = 'calendar' | 'number';

export class TimelineError extends Error {
  constructor(where: string, reason: string) {
    super(`timeline: ${where}: ${reason}`);
    this.name = 'TimelineError';
  }
}

/** One stated date: its ISO text (for <time datetime>), reader text and period. */
interface DatePart {
  iso: string;
  display: string;
  start: number;
  end: number;
}

export interface TimelineEvent {
  /** Axis value of the marker: the start of the stated period (or `at`). */
  start: number;
  /** Axis value where the event stops occupying the axis: `start` for a point, the end for an interval. */
  end: number;
  interval: boolean;
  /** The stated dates (one, or two for an interval); empty on a number axis. */
  dates: DatePart[];
  /** Reader text replacing the formatted date (required on a number axis). */
  when: string | null;
  label: string;
  detail: string | null;
}

export interface Timeline {
  axis: Axis;
  caption: string;
  events: TimelineEvent[];
}

const LIMITS = { minEvents: 2, maxEvents: 24, label: 60, detail: 220, when: 32, title: 60 };
const TOP_KEYS = new Set(['events', 'axis', 'title']);
const EVENT_KEYS = new Set(['date', 'at', 'label', 'detail', 'when']);
const DATE_RE = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;

const WORDS: Record<Locale, { timeline: string; months: string[]; monthsOf: string[] }> = {
  en: {
    timeline: 'Timeline',
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    monthsOf: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  },
  uk: {
    timeline: 'Хронологія',
    months: ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'],
    monthsOf: ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'],
  },
};

type Fail = (reason: string) => never;

function datePart(text: string, locale: Locale, fail: Fail): DatePart {
  const invalid = () => fail(`"${text}" is not a valid YYYY, YYYY-MM or YYYY-MM-DD date`);
  const match = DATE_RE.exec(text);
  if (!match) return invalid();
  const year = Number(match[1]);
  const month = match[2] === undefined ? null : Number(match[2]);
  const day = match[3] === undefined ? null : Number(match[3]);
  if (year < 1000 || year > 2999) fail(`"${text}" is outside the years 1000 to 2999`);
  if (month !== null && (month < 1 || month > 12)) invalid();
  const words = WORDS[locale];
  if (day !== null) {
    if (day < 1 || day > new Date(Date.UTC(year, month!, 0)).getUTCDate()) invalid();
    const name = locale === 'en' ? words.months[month! - 1] : words.monthsOf[month! - 1];
    return { iso: text, display: `${day} ${name} ${year}`, start: Date.UTC(year, month! - 1, day), end: Date.UTC(year, month! - 1, day + 1) };
  }
  if (month !== null) {
    return { iso: text, display: `${words.months[month - 1]} ${year}`, start: Date.UTC(year, month - 1, 1), end: Date.UTC(year, month, 1) };
  }
  return { iso: text, display: String(year), start: Date.UTC(year, 0, 1), end: Date.UTC(year + 1, 0, 1) };
}

function plainText(value: unknown, max: number, fail: Fail): string {
  if (typeof value !== 'string') fail('must be text');
  const text = (value as string).trim();
  if (!text) fail('must not be empty');
  if (/[\r\n]/.test(text)) fail('must be one line');
  const length = [...text].length;
  if (length > max) fail(`is ${length} characters; the limit is ${max}`);
  return text;
}

/** Parse and validate one timeline block. `where` names the page for error messages. */
export function parseTimeline(source: string, where: string, locale: Locale): Timeline {
  const failAt = (field: string): Fail => (reason: string): never => {
    throw new TimelineError(where, field ? `${field} ${reason}` : reason);
  };
  let data: unknown;
  try {
    data = parseYaml(source, { schema: 'core', uniqueKeys: true });
  } catch (error) {
    throw new TimelineError(where, `invalid YAML: ${(error as Error).message.split('\n')[0]}`);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) failAt('')('the block must be a mapping with an "events" list');
  const top = data as Record<string, unknown>;
  for (const key of Object.keys(top)) if (!TOP_KEYS.has(key)) failAt('')(`unknown key "${key}"`);

  // Only an omitted key takes the default; an explicit null or blank value is refused.
  const axisValue = top.axis === undefined ? 'calendar' : top.axis;
  if (axisValue !== 'calendar' && axisValue !== 'number') failAt('field "axis"')('must be "calendar" or "number"');
  const axis = axisValue as Axis;
  const title = top.title === undefined ? null : plainText(top.title, LIMITS.title, failAt('field "title"'));

  const list = top.events;
  if (!Array.isArray(list)) return failAt('field "events"')('must be a list');
  if (list.length < LIMITS.minEvents || list.length > LIMITS.maxEvents) {
    failAt('field "events"')(`has ${list.length} event(s); a timeline needs ${LIMITS.minEvents} to ${LIMITS.maxEvents}`);
  }

  const events = list.map((raw, index): TimelineEvent => {
    const at = (field: string) => failAt(`event ${index + 1}${field ? ` field "${field}"` : ''}`);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) at('')('must be a mapping');
    const entry = raw as Record<string, unknown>;
    for (const key of Object.keys(entry)) if (!EVENT_KEYS.has(key)) at('')(`has unknown key "${key}"`);

    const label = plainText(entry.label, LIMITS.label, at('label'));
    if (label.includes(';')) at('label')('must not contain a semicolon; keep it to a few words');
    if (label.endsWith('.') && !label.endsWith('...')) at('label')('must not end with a full stop; it is a label, not a sentence');
    const detail = entry.detail === undefined ? null : plainText(entry.detail, LIMITS.detail, at('detail'));
    const when = entry.when === undefined ? null : plainText(entry.when, LIMITS.when, at('when'));

    if (axis === 'number') {
      if (entry.date !== undefined) at('date')('is not allowed on a number axis; use "at"');
      const value = entry.at;
      if (typeof value !== 'number' || !Number.isFinite(value)) return at('at')('must be a finite number');
      if (when === null) at('when')('is required on a number axis');
      return { start: value, end: value, interval: false, dates: [], when, label, detail };
    }

    if (entry.at !== undefined) at('at')('is only allowed with "axis: number"');
    const rawDate = entry.date;
    if (rawDate === undefined) at('date')('is required');
    if (typeof rawDate !== 'string' && !(typeof rawDate === 'number' && Number.isInteger(rawDate))) {
      at('date')('must be a date such as 1948, 1950-10, 1947-02-20 or 1958/1959');
    }
    const text = String(rawDate);
    const parts = text.split('/');
    if (parts.length > 2) at('date')(`"${text}" has more than one "/"`);
    const first = datePart(parts[0], locale, at('date'));
    if (parts.length === 1) return { start: first.start, end: first.start, interval: false, dates: [first], when, label, detail };
    const last = datePart(parts[1], locale, at('date'));
    if (last.start < first.end) at('date')(`interval "${text}" must end in a period after the one it starts in`);
    return { start: first.start, end: last.end, interval: true, dates: [first, last], when, label, detail };
  });

  events.forEach((event, index) => {
    if (index && event.start < events[index - 1].start) {
      failAt(`event ${index + 1}`)('starts before the event above it; write events in time order');
    }
  });
  if (axis === 'number' && events.every((event) => event.start === events[0].start)) {
    failAt('field "events"')('every event has the same "at"; a number axis needs at least two values');
  }

  let caption = title;
  if (caption === null) {
    caption = WORDS[locale].timeline;
    if (axis === 'calendar') {
      const firstYear = new Date(events[0].start).getUTCFullYear();
      const lastYear = Math.max(...events.map((event) => new Date(event.interval ? event.end - 1 : event.start).getUTCFullYear()));
      caption += firstYear === lastYear ? `, ${firstYear}` : `, ${firstYear}–${lastYear}`;
    }
  }
  return { axis, caption, events };
}

// ===== Scale =====

/** A gap longer than this share of the span is drawn as a break of BREAK_WIDTH. */
export const BREAK_THRESHOLD = 0.3;
export const BREAK_RATIO = 3;
export const BREAK_WIDTH = 0.06;
/** Empty margin at each end of the axis, and the scale run kept on each side of a break. */
const EDGE = 0.04;
const BREAK_KEEP = 0.04;
const MIN_TICK_SPACING = 0.09;
const MIN_MINOR_SPACING = 0.04;
const TICK_STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500];
const YEAR_MS = 365.2425 * 24 * 3600 * 1000;

export interface Scale {
  /** First and last axis value that events occupy. */
  lo: number;
  hi: number;
  /** Axis values cut out of the line, as [from, to]; each is drawn BREAK_WIDTH wide. */
  breaks: Array<[number, number]>;
  /** Drawn runs of the line as [from, to] in axis values (including the end margins). */
  stretches: Array<[number, number]>;
  /** Axis width (0..1) per axis unit in unbroken stretches. */
  unit: number;
  x: (value: number) => number;
}

export function buildScale(timeline: Timeline): Scale {
  const { events } = timeline;
  const lo = events[0].start;
  let hi = Math.max(...events.map((event) => event.end));
  if (hi === lo) hi = lo + (events[0].dates[0] ? events[0].dates[0].end - events[0].dates[0].start : 1);
  const span = hi - lo;

  // Gaps between everything occupied so far and the next event, so a break never cuts a bar.
  const all: Array<[number, number]> = [];
  let reach = events[0].end;
  for (const event of events.slice(1)) {
    if (event.start > reach) all.push([reach, event.start]);
    reach = Math.max(reach, event.end);
  }
  // Break the k longest gaps when each is over BREAK_THRESHOLD of the span and at least
  // BREAK_RATIO times the longest gap that stays to scale (or, when every gap would break,
  // the length left to scale); take the largest such k.
  const length = ([a, b]: [number, number]) => b - a;
  const sorted = [...all].sort((p, q) => length(q) - length(p));
  const kept = (count: number) => (count < sorted.length
    ? length(sorted[count])
    : span - sorted.reduce((sum, gap) => sum + length(gap), 0));
  let count = sorted.filter((gap) => length(gap) > BREAK_THRESHOLD * span).length;
  while (count > 0 && length(sorted[count - 1]) < BREAK_RATIO * kept(count)) count -= 1;
  const chosen = new Set(sorted.slice(0, count));
  const gaps = all.filter((gap) => chosen.has(gap));
  // Break only while some stretch keeps a nonzero length to scale; otherwise draw it all linearly.
  const cut = gaps.reduce((sum, [a, b]) => sum + (b - a), 0);
  const linear0 = span - cut;
  const keep = BREAK_KEEP * linear0;
  const breaks: Array<[number, number]> = linear0 > 0 ? gaps.map(([a, b]) => [a + keep, b - keep]) : [];
  const linear = span - breaks.reduce((sum, [a, b]) => sum + (b - a), 0);
  const unit = (1 - 2 * EDGE - BREAK_WIDTH * breaks.length) / linear;

  const x = (value: number): number => {
    let position = EDGE;
    let from = lo;
    for (const [a, b] of breaks) {
      if (value <= a) break;
      if (value < b) return position + (a - from) * unit + BREAK_WIDTH * ((value - a) / (b - a));
      position += (a - from) * unit + BREAK_WIDTH;
      from = b;
    }
    return Math.min(1, Math.max(0, position + (value - from) * unit));
  };

  const margin = EDGE / unit;
  const stretches: Array<[number, number]> = [];
  let cursor = lo - margin;
  for (const [a, b] of breaks) {
    stretches.push([cursor, a]);
    cursor = b;
  }
  stretches.push([cursor, hi + margin]);
  return { lo, hi, breaks, stretches, unit, x };
}

export interface Tick {
  x: number;
  /** Year label, or null for an unlabelled quarter tick. */
  year: number | null;
}

/** Labelled year ticks in each stretch, plus quarter ticks when quarters are wide enough. */
export function buildTicks(timeline: Timeline, scale: Scale): Tick[] {
  if (timeline.axis !== 'calendar') return [];
  const ticks: Tick[] = [];
  const perYear = scale.unit * YEAR_MS;
  const step = TICK_STEPS.find((years) => years * perYear >= MIN_TICK_SPACING) ?? TICK_STEPS[TICK_STEPS.length - 1];
  const quarters = step === 1 && perYear / 4 >= MIN_MINOR_SPACING;
  for (const [a, b] of scale.stretches) {
    const inRange = (value: number) => value >= a && value <= b;
    const before = ticks.length;
    for (let year = new Date(a).getUTCFullYear(); Date.UTC(year, 0, 1) <= b; year += 1) {
      if (year % step === 0 && inRange(Date.UTC(year, 0, 1))) ticks.push({ x: scale.x(Date.UTC(year, 0, 1)), year });
      if (!quarters) continue;
      for (const month of [3, 6, 9]) {
        if (inRange(Date.UTC(year, month, 1))) ticks.push({ x: scale.x(Date.UTC(year, month, 1)), year: null });
      }
    }
    if (!ticks.slice(before).some((tick) => tick.year !== null)) {
      // A stretch too short for a year tick still names its year where its first event sits.
      const first = timeline.events.find((event) => event.start >= a && event.start <= b);
      if (first) ticks.push({ x: scale.x(first.start), year: new Date(first.start).getUTCFullYear() });
    }
  }
  return ticks.sort((p, q) => p.x - q.x);
}

/** Flag width and spacing in grid columns (of 100). */
const COLUMNS = 100;
export const FLAG_SPAN = 24;
const FLAG_GAP = 1;

export interface Flag {
  /** Grid line (0..100) of the event marker. */
  column: number;
  /** First and last grid line of the flag box. */
  from: number;
  to: number;
  /** True when the flag runs left from its marker (it would pass the right edge otherwise). */
  end: boolean;
  lane: number;
}

/** Place each event's flag in the first lane where it keeps a gap to every other flag. */
export function placeFlags(timeline: Timeline, scale: Scale): Flag[] {
  const lanes: Array<Array<[number, number]>> = [];
  return timeline.events.map((event) => {
    const column = Math.round(scale.x(event.start) * COLUMNS);
    const end = column + FLAG_SPAN > COLUMNS;
    const from = end ? column - FLAG_SPAN : column;
    const to = from + FLAG_SPAN;
    let lane = lanes.findIndex((boxes) => boxes.every(([a, b]) => to + FLAG_GAP <= a || from >= b + FLAG_GAP));
    if (lane === -1) {
      lane = lanes.length;
      lanes.push([]);
    }
    lanes[lane].push([from, to]);
    return { column, from, to, end, lane };
  });
}

// ===== HTML (hast; text is always a text node, never parsed as HTML) =====

interface HastText {
  type: 'text';
  value: string;
}
export interface HastElement {
  type: 'element';
  tagName: string;
  properties: Record<string, unknown>;
  children: Array<HastElement | HastText>;
}
type Child = HastElement | HastText | string | null;

function h(tagName: string, properties: Record<string, unknown>, children: Child[] = []): HastElement {
  return {
    type: 'element',
    tagName,
    properties,
    children: children.filter((child): child is HastElement | HastText | string => child !== null)
      .map((child) => (typeof child === 'string' ? { type: 'text', value: child } : child)),
  };
}

const pct = (value: number) => `${(value * 100).toFixed(3)}%`;

/** Reader text of an event's date. */
export function displayDate(event: TimelineEvent): string {
  if (event.when !== null) return event.when;
  const [first, last] = event.dates;
  if (!last) return first.display;
  return `${first.display}${first.display.includes(' ') || last.display.includes(' ') ? ' – ' : '–'}${last.display}`;
}

/** The date element of the list: <time> for each stated calendar date unless `when` replaces it. */
function dateElement(event: TimelineEvent): HastElement {
  const className = ['kd-tl__date'];
  if (event.dates.length === 0) return h('span', { className }, [event.when]);
  if (event.dates.length === 1) return h('time', { className, dateTime: event.dates[0].iso }, [displayDate(event)]);
  if (event.when !== null) return h('span', { className }, [event.when]);
  const [first, last] = event.dates;
  const separator = first.display.includes(' ') || last.display.includes(' ') ? ' – ' : '–';
  return h('span', { className }, [
    h('time', { dateTime: first.iso }, [first.display]),
    separator,
    h('time', { dateTime: last.iso }, [last.display]),
  ]);
}

function chartElement(timeline: Timeline, scale: Scale): HastElement {
  const flags = placeFlags(timeline, scale);
  const lanes = Math.max(...flags.map((flag) => flag.lane)) + 1;
  const above = Math.ceil(lanes / 2);
  const axisRow = above + 1;
  const rowOf = (lane: number) => (lane % 2 === 0 ? above - lane / 2 : axisRow + 1 + (lane - 1) / 2);

  const line: HastElement[] = [];
  scale.stretches.forEach(([a, b]) => {
    line.push(h('span', { className: ['kd-tl__line'], style: `left:${pct(scale.x(a))};width:${pct(scale.x(b) - scale.x(a))}` }));
  });
  for (const [a] of scale.breaks) {
    line.push(h('span', { className: ['kd-tl__break'], style: `left:${pct(scale.x(a))};width:${pct(BREAK_WIDTH)}` }));
  }
  for (const tick of buildTicks(timeline, scale)) {
    line.push(tick.year === null
      ? h('span', { className: ['kd-tl__tick', 'kd-tl__tick--minor'], style: `left:${pct(tick.x)}` })
      : h('span', { className: ['kd-tl__tick'], style: `left:${pct(tick.x)}` }, [String(tick.year)]));
  }
  timeline.events.forEach((event, index) => {
    if (event.interval) {
      line.push(h('span', { className: ['kd-tl__span'], style: `left:${pct(scale.x(event.start))};width:${pct(scale.x(event.end) - scale.x(event.start))}` }));
    }
    line.push(h('span', { className: ['kd-tl__dot'], style: `left:${flags[index].column}%` }));
  });

  const cells: HastElement[] = [h('div', { className: ['kd-tl__axis'], style: `grid-row:${axisRow}` }, line)];
  timeline.events.forEach((event, index) => {
    const flag = flags[index];
    const row = rowOf(flag.lane);
    const side = flag.lane % 2 === 0 ? 'above' : 'below';
    const poleRows = side === 'above' ? `${row} / ${axisRow + 1}` : `${axisRow} / ${row + 1}`;
    const poleColumn = flag.end ? `${flag.column} / ${flag.column + 1}` : `${flag.column + 1} / ${flag.column + 2}`;
    cells.push(h('span', {
      className: ['kd-tl__pole', `kd-tl__pole--${side}`, ...(flag.end ? ['kd-tl__pole--end'] : [])],
      style: `grid-column:${poleColumn};grid-row:${poleRows}`,
    }));
    cells.push(h('div', {
      className: ['kd-tl__flag', `kd-tl__flag--${side}`, ...(flag.end ? ['kd-tl__flag--end'] : [])],
      style: `grid-column:${flag.from + 1} / ${flag.to + 1};grid-row:${row}`,
    }, [
      h('span', { className: ['kd-tl__flag-date'] }, [displayDate(event)]),
      h('span', { className: ['kd-tl__flag-label'] }, [event.label]),
    ]));
  });
  return h('div', { className: ['kd-tl__chart'], ariaHidden: 'true' }, cells);
}

function listElement(timeline: Timeline, scale: Scale): HastElement {
  const gapEnds = new Set(scale.breaks.map(([, b]) => b));
  const { events } = timeline;
  const gapAfter = (index: number) => index + 1 < events.length
    && scale.breaks.length > 0
    && [...gapEnds].some((b) => events[index].start < b && events[index + 1].start >= b);
  return h('ol', { className: ['kd-tl__list'] }, events.map((event, index) => h('li', {
    className: ['kd-tl__item', ...(gapAfter(index) ? ['kd-tl__item--gap-after'] : [])],
  }, [
    dateElement(event),
    ' ',
    h('span', { className: ['kd-tl__label'] }, [event.label]),
    event.detail === null ? null : ' ',
    event.detail === null ? null : h('span', { className: ['kd-tl__detail'] }, [event.detail]),
  ])));
}

/** The figure for one timeline: caption, to-scale axis (decorative) and the event list. */
export function timelineElement(timeline: Timeline): HastElement {
  const scale = buildScale(timeline);
  return h('figure', { className: ['kd-tl', 'not-content'] }, [
    h('figcaption', { className: ['kd-tl__caption'] }, [timeline.caption]),
    chartElement(timeline, scale),
    listElement(timeline, scale),
  ]);
}

// ===== Remark plugin =====

interface MdastNode {
  type: string;
  lang?: string | null;
  value?: string;
  children?: MdastNode[];
  data?: Record<string, unknown>;
}

export function localeOf(filePath: string): Locale {
  return /(?:^|[\\/])src[\\/]content[\\/]docs[\\/]uk[\\/]/.test(filePath) ? 'uk' : 'en';
}

/** Replace every ```timeline fence with the rendered timeline figure. */
export function remarkTimeline() {
  return (tree: MdastNode, file: { path?: string; cwd?: string }) => {
    const filePath = file.path ?? '';
    const where = filePath ? path.relative(file.cwd ?? process.cwd(), filePath) : '(unknown page)';
    const locale = localeOf(filePath);
    const walk = (node: MdastNode) => {
      node.children?.forEach((child, index) => {
        if (child.type === 'code' && child.lang === 'timeline') {
          const figure = timelineElement(parseTimeline(child.value ?? '', where, locale));
          node.children![index] = {
            type: 'kdTimeline',
            data: { hName: figure.tagName, hProperties: figure.properties, hChildren: figure.children },
          };
        } else {
          walk(child);
        }
      });
    };
    walk(tree);
  };
}
