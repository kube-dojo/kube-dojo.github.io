import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

class Element {
  constructor(tag) { this.tag = tag; this.children = []; this.value = ''; this.style = {}; this.events = {}; this.dataset = {}; this.scrollTop = 0; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  addEventListener(event, callback) { this.events[event] = callback; }
  setAttribute(key, value) { this[key] = value; }
  set textContent(value) { this._text = value; this.children = []; }
  get textContent() { return (this._text || '') + this.children.map(c => c.textContent).join(''); }
  set innerHTML(_) { throw new Error('Unsafe HTML rendering'); }
}
const hasClasses = (el, ...names) => {
  const tokens = (el?.className || '').trim().split(/\s+/).filter(Boolean);
  return names.every(name => tokens.includes(name));
};
const walk = el => [el, ...(el?.children || []).flatMap(walk)];
const normText = el => (el?.textContent || '').replace(/\s+/g, ' ').trim();
const textOutside = (el, excluded) => {
  if (!el || el === excluded) return '';
  return (el._text || '') + el.children.map(c => textOutside(c, excluded)).join('');
};
const parseDecls = cssText => {
  let display = '', wraps = null, nowrap = null;
  for (const [, val] of cssText.matchAll(/(?:^|[;\s])display\s*:\s*([^;]+)/gi)) display = val.trim().toLowerCase();
  for (const [, val] of cssText.matchAll(/(?:^|[;\s])flex-wrap\s*:\s*([^;]+)/gi)) wraps = val.trim().toLowerCase() === 'wrap';
  for (const [, val] of cssText.matchAll(/(?:^|[;\s])white-space\s*:\s*([^;]+)/gi)) nowrap = val.trim().toLowerCase() === 'nowrap';
  return {display, wraps, nowrap};
};
const designCss = readFileSync(new URL('./design-system.css', import.meta.url), 'utf8');
const classRules = new Map();
for (const [, selectors, body] of designCss.matchAll(/([^{}@]+)\{([^{}]+)\}/g)) {
  for (const sel of selectors.split(',')) {
    const m = sel.trim().match(/(?:^|\s)\.([a-zA-Z0-9_-]+)$/);
    if (m) classRules.set(m[1], (classRules.get(m[1]) || '') + ';' + body);
  }
}
const keepsInlinePairTogether = el => {
  let display = '', wraps = false, nowrap = false;
  for (const cls of (el?.className || '').trim().split(/\s+/).filter(Boolean)) {
    const body = classRules.get(cls);
    if (!body) continue;
    const parsed = parseDecls(body);
    if (parsed.display) display = parsed.display;
    if (parsed.wraps !== null) wraps = parsed.wraps;
    if (parsed.nowrap !== null) nowrap = parsed.nowrap;
  }
  if (typeof el?.style === 'string') {
    const parsed = parseDecls(el.style);
    if (parsed.display) display = parsed.display;
    if (parsed.wraps !== null) wraps = parsed.wraps;
    if (parsed.nowrap !== null) nowrap = parsed.nowrap;
  } else if (el?.style) {
    if (el.style.display) display = String(el.style.display).trim().toLowerCase();
    if (el.style.flexWrap) wraps = String(el.style.flexWrap).trim().toLowerCase() === 'wrap';
    if (el.style.whiteSpace) nowrap = String(el.style.whiteSpace).trim().toLowerCase() === 'nowrap';
  }
  if (display === 'contents') return false;
  return (['inline-flex', 'flex'].includes(display) && !wraps) || nowrap;
};
const elements = Object.fromEntries(['cc-summary', 'cc-note', 'cc-tracks', 'cc-rows', 'cc-count', 'cc-search', 'cc-locale', 'cc-status', 'cc-work', 'cc-work-summary', 'last-updated', 'refresh'].map(id => [id, new Element(id)]));
const row = {path: '<img onerror=alert(1)>.mdx', title: 'Stale <Hub> Title', locale: 'en', type: 'hub', receipt_status: 'stale', disposition: null,
  acceptance_recorded: false, unreviewed: true, reasons: ['receipt: stale'], layers: {technical_source: 'unknown'},
  references: {acceptance_refs: ['javascript:alert(1)', '<script>bad()</script>']}, work: {state: 'reviewing', summary: '<script>work</script>', next_action: 'Wait', updated_at: '2026-10-31T09:00:00Z', evidence_refs: ['issue:1'], review: {spent: 4, ceiling: 5}}};
const data = {pages: [row, {...row, path: 'uk/index.md', title: undefined, locale: 'uk', receipt_status: 'missing'}],
  locales: {en: {acceptance_recorded: 10, total: 1089, review_recorded: 41, needs_revision: 30, unreviewed: 1048, stale: 1, invalid: 0},
    uk: {acceptance_recorded: 0, total: 1, review_recorded: 0, needs_revision: 0, unreviewed: 1, stale: 0, invalid: 0}},
  tracks: {en: {shared: {acceptance_recorded: 10, total: 1089, review_recorded: 41, needs_revision: 30, unreviewed: 1048, stale: 1, invalid: 0}},
    uk: {shared: {acceptance_recorded: 0, total: 1, review_recorded: 0, needs_revision: 0, unreviewed: 1, stale: 0, invalid: 0}}},
  parked_locales: ['uk'], status: 'needs_attention', coverage_health: 'unknown', caveat: 'Supplied assertion only', work_summary: {reviewing: 2, blocked: 0}, work_errors: []};
let response = {ok: true, json: async () => data};
let pollTsCalls = 0;
const context = {URLSearchParams, window: {location: {search: ''}, setPollTs(el, payload) { if (el === elements['last-updated'] && payload === data) pollTsCalls += 1; }}, document: {getElementById: id => elements[id], createElement: tag => new Element(tag)},
  fetch: async () => response, setInterval() {}, Date};
vm.runInNewContext(readFileSync(new URL('./content-coverage.js', import.meta.url), 'utf8'), context);
const corpus = {total: 1089, acceptance_recorded: 10, review_recorded: 41, needs_revision: 30, stale: 1, invalid: 0, unreviewed: 1048};
context.corpus = corpus;
assert.deepEqual(Array.from(vm.runInNewContext('coveragePartition(corpus)', context)), [10, 1, 30, 1, 0, 1047]);
assert.equal(vm.runInNewContext('coveragePercent(corpus)', context), '0.9');
assert.equal(vm.runInNewContext('coveragePartition({...corpus, unreviewed: 1000})', context), null);
assert.equal(vm.runInNewContext('coveragePartition({...corpus, needs_revision: 99})', context), null);
vm.runInNewContext(readFileSync(new URL('./quality-coverage.js', import.meta.url), 'utf8'), context);
await new Promise(setImmediate);
assert.match(normText(elements['cc-summary']), /Needs attention.*Health: Unknown/);
assert.match(normText(elements['last-updated']), /Updated .* [A-Z]{2,5}/);
assert.equal(pollTsCalls, 1);
assert.equal(elements['cc-rows'].children.length, 2);
assert.equal(elements['cc-tracks'].children.length, 2);
assert.match(elements['cc-tracks'].children[1].children[0].textContent, /UK \(parked\)/);
const en = elements['cc-tracks'].children[0], uk = elements['cc-tracks'].children[1];
assert.equal(uk.open, false);
assert.match(en.children[0].textContent, /10\/1089 accepted/);
assert.deepEqual(en.children[1].children.map(segment => Number.parseFloat(segment.style.width)), [10, 1, 30, 1, 0, 1047].map(n => n / 1089 * 100));
assert.match(en.children[1]['aria-label'], /No review recorded 1047/);
const legendText = normText(walk(en).find(el => hasClasses(el, 'cc-legend')) || en);
for (const [sign, label, count] of [
  ['✓', 'Accepted', 10],
  ['◐', 'Reviewed, not accepted', 1],
  ['✎', 'Needs revision', 30],
  ['⟳', 'Stale', 1],
  ['✕', 'Invalid', 0],
  ['○', 'No review recorded', 1047],
]) {
  assert.match(legendText, new RegExp(`${sign}\\s*${label}:\\s*${count}(?!\\d)`));
}
assert.match(normText(walk(en).find(el => el.tag === 'button')), /✓\s*Accepted:\s*10(?!\d).*⟳\s*Stale:\s*1(?!\d)/);
uk.open = true;
en.children[3].children[0].events.click();
assert.equal(elements['cc-rows'].children.length, 1);
assert.equal(en.children[3].children[0]['aria-pressed'], 'true');
assert.match(elements['cc-count'].children[0].textContent, /EN Shared/);
elements['cc-count'].children[0].events.click();
assert.equal(en.children[3].children[0]['aria-pressed'], 'false');
elements['cc-locale'].value = ''; elements['cc-locale'].events.input();
assert.equal(elements['cc-rows'].children.length, 2);
const details = elements['cc-rows'].children[0];
assert.equal(details.tag, 'details');
assert.equal(details.children[0].tag, 'summary');
assert.ok(details.children[0].textContent.includes('Stale <Hub> Title'));
assert.ok(details.children[0].textContent.includes('<img onerror=alert(1)>.mdx'));
// Defect class: unlabeled, mislabeled, or boxless/ungrouped coverage/work badges in page-list rows become ambiguous or split across lines.
for (const [label, stateClass, stateText] of [
  ['Page:', 'state-stale', 'Stale'],
  ['Work:', 'state-reviewing', 'In review'],
]) {
  const statePattern = new RegExp(`(?:^|[^A-Za-z])${stateText}(?:$|[^A-Za-z])`);
  const groups = walk(details.children[0]).filter(el => {
    if (!keepsInlinePairTogether(el)) return false;
    const badges = walk(el).filter(node => hasClasses(node, 'state-badge'));
    if (badges.length !== 1 || !hasClasses(badges[0], stateClass)) return false;
    const standaloneLabel = textOutside(el, badges[0]).replace(/\s+/g, ' ').trim();
    return standaloneLabel === label && statePattern.test(normText(badges[0]));
  });
  assert.ok(groups.length > 0, `Expected ${label} grouped with its own ${stateText} badge`);
}
assert.ok(hasClasses(details, 'cc-page', 'state-stale'));
assert.ok(walk(elements['cc-rows'].children[1]).some(el => el.href === '/quality/uk/index'));
assert.equal(details.children.at(-1).children[0].textContent, 'javascript:alert(1)');
assert.equal(details.children.at(-1).children[0].tag, 'li');
assert.match(normText(elements['cc-work-summary']), /In review:\s*2(?!\d)/);
assert.doesNotMatch(normText(elements['cc-work-summary']), /Blocked/);
assert.match(normText(details.children[3]), /In review.*<script>work<\/script>.*Review calls: 4\/5.*not launch permission/);
assert.match(details.children[0].textContent, /process time: Not measured/);
assert.match(details.children[4].textContent, /waits and queue; active effort is not measured/);
response = {ok: true, json: async () => ({...data, pages: [{...row, process_time: {status: 'running', elapsed_seconds: 3661, scope: 'Partial: measured since timing began'}}, data.pages[1]]})};
await elements.refresh.events.click();
assert.match(elements['cc-rows'].children[0].children[0].textContent, /running · 1h 1m 1s · Partial/);
response = {ok: true, json: async () => data};
await elements.refresh.events.click();
const refreshedDetails = elements['cc-rows'].children[0];
refreshedDetails.open = true;
elements['cc-rows'].scrollTop = 42;
let releaseRefresh;
response = {ok: true, json: () => new Promise(resolve => { releaseRefresh = resolve; })};
const pending = elements.refresh.events.click();
await new Promise(setImmediate);
assert.match(elements['cc-summary'].textContent, /refreshing/);
assert.equal(elements['cc-rows'].children[0], refreshedDetails);
releaseRefresh(data); await pending;
assert.equal(elements['cc-rows'].children[0], refreshedDetails);
assert.equal(elements['cc-tracks'].children[0].children[3].children[0], en.children[3].children[0]);
assert.equal(elements['cc-tracks'].children[1].open, true);
assert.equal(refreshedDetails.open, true);
assert.equal(elements['cc-rows'].scrollTop, 42);
response = {ok: true, json: async () => ({...data, pages: [{...row, disposition: 'revise'}, data.pages[1]]})};
await elements.refresh.events.click();
assert.notEqual(elements['cc-rows'].children[0], refreshedDetails);
assert.equal(elements['cc-rows'].children[0].open, true);
assert.equal(elements['cc-rows'].scrollTop, 42);
assert.match(elements['cc-rows'].children[0].children[1].textContent, /revise/);
elements['cc-work'].value = 'blocked'; elements['cc-work'].events.input(); assert.match(elements['cc-count'].textContent, /^0 pages shown/);
elements['cc-work'].value = 'reviewing'; elements['cc-work'].events.input(); assert.equal(elements['cc-count'].textContent, '2 pages shown');
elements['cc-work'].value = ''; elements['cc-work'].events.input();
elements['cc-locale'].value = 'uk'; elements['cc-locale'].events.input();
assert.equal(elements['cc-rows'].children.length, 1);
elements['cc-status'].value = 'stale'; elements['cc-status'].events.input();
assert.match(elements['cc-count'].textContent, /^0 pages shown/);
elements['cc-locale'].value = ''; elements['cc-status'].value = 'unreviewed';
elements['cc-search'].value = ''; elements['cc-search'].events.input();
assert.match(elements['cc-count'].textContent, /^1 pages shown/);
elements['cc-status'].value = 'stale';
elements['cc-search'].value = '.mdx'; elements['cc-search'].events.input();
assert.match(elements['cc-count'].textContent, /^1 pages shown/);
response = {ok: false, status: 503};
const failed = elements.refresh.events.click();
assert.match(elements['cc-summary'].textContent, /refreshing/);
assert.equal(elements['cc-rows'].children.length, 1);
await failed;
assert.ok(walk(elements['cc-summary']).some(el => hasClasses(el, 'state-badge', 'state-unavailable')));
assert.match(normText(elements['cc-summary']), /✕\s*Unavailable.*unavailable \/ unknown: HTTP 503/);
assert.equal(elements['cc-count'].textContent, '');
assert.equal(elements['cc-rows'].children.length, 0);
assert.equal(elements['cc-tracks'].children.length, 0);
elements['cc-search'].events.input();
assert.equal(elements['cc-count'].textContent, '');
assert.equal(elements['cc-rows'].children.length, 0);
response = {ok: true, json: async () => data};
await elements.refresh.events.click();
assert.equal(elements['cc-rows'].children.length, 1);
const one = {acceptance_recorded: 0, total: 1, review_recorded: 0, needs_revision: 0, unreviewed: 1, stale: 0, invalid: 0};
const split = {...data, pages: [row, {...row, path: 'uk/prerequisites/start.mdx', locale: 'uk'}],
  tracks: {...data.tracks, uk: {prerequisites: one}}};
response = {ok: true, json: async () => split};
await elements.refresh.events.click();
elements['cc-locale'].value = 'en'; elements['cc-locale'].events.input();
const ukTrack = elements['cc-tracks'].children[1].children[3].children[0];
ukTrack.events.click();
assert.equal(elements['cc-locale'].value, 'uk');
assert.equal(ukTrack['aria-pressed'], 'true');
assert.equal(elements['cc-rows'].children.length, 1);
assert.match(elements['cc-rows'].children[0].children[0].textContent, /uk\/prerequisites\/start.mdx.*UK/);
assert.match(elements['cc-count'].children[0].textContent, /UK Prerequisites/);
elements['cc-locale'].value = 'en'; elements['cc-locale'].events.input();
assert.equal(ukTrack['aria-pressed'], 'false');
assert.equal(elements['cc-count'].children.length, 0);
ukTrack.events.click();
elements['cc-search'].value = 'absent'; elements['cc-search'].events.input();
assert.match(elements['cc-count'].textContent, /^0 pages shown/);
elements['cc-count'].children[0].events.click();
elements['cc-search'].value = '.mdx'; elements['cc-search'].events.input();
const unknown = {...data, pages: [{...row, path: 'extra/index.mdx', title: undefined, receipt_status: 'invalid', acceptance_recorded: true}],
  tracks: {...data.tracks, en: {extra: data.tracks.en.shared}}};
elements['cc-status'].value = '';
response = {ok: true, json: async () => unknown};
await elements.refresh.events.click();
elements['cc-tracks'].children[0].children[3].children[0].events.click();
assert.ok(hasClasses(elements['cc-rows'].children[0], 'cc-page', 'state-invalid'));
assert.match(normText(elements['cc-rows'].children[0].children[0]), /extra\/index.mdx.*✕\s*Invalid.*EN/);
assert.ok(walk(elements['cc-rows'].children[0]).some(el => el.href === '/quality/extra/index'));
assert.match(elements['cc-rows'].children[0].textContent, /extra\/index.mdx/);
elements['cc-count'].children[0].events.click();
response = {ok: true, json: async () => ({...data, locales: {en: {...data.locales.en, total: -1}}})};
await elements.refresh.events.click();
assert.match(elements['cc-summary'].textContent, /Invalid coverage response/);
assert.equal(elements['cc-count'].textContent, '');
assert.equal(elements['cc-rows'].children.length, 0);
response = {ok: true, json: async () => ({...data, tracks: {...data.tracks, en: {}}})};
await elements.refresh.events.click();
assert.match(elements['cc-summary'].textContent, /Invalid coverage counters/);
assert.equal(elements['cc-tracks'].children.length, 0);
response = {ok: true, json: async () => ({...data, status: 'unavailable'})};
await elements.refresh.events.click();
assert.match(elements['cc-summary'].textContent, /Coverage unavailable/);
assert.equal(elements['cc-tracks'].children.length, 0);
response = {ok: true, json: async () => ({})};
await elements.refresh.events.click();
assert.match(elements['cc-summary'].textContent, /Invalid coverage response/);
let release;
response = {ok: true, json: () => new Promise(resolve => { release = resolve; })};
const older = elements.refresh.events.click();
await new Promise(setImmediate);
response = {ok: false, status: 503};
await elements.refresh.events.click();
release(data); await older;
assert.match(elements['cc-summary'].textContent, /HTTP 503/);
assert.equal(elements['cc-rows'].children.length, 0);

// A track deep link must retain both its track and locale constraints.
context.window.location.search = '?locale=en&track=shared';
elements['cc-status'].value = ''; elements['cc-work'].value = '';
response = {ok: true, json: async () => data};
vm.runInNewContext(readFileSync(new URL('./quality-coverage.js', import.meta.url), 'utf8'), context);
await new Promise(setImmediate);
assert.match(elements['cc-count'].textContent, /^1 pages shown/);
assert.match(elements['cc-count'].children[0].textContent, /EN Shared/);
assert.equal(elements['cc-locale'].value, 'en');

// Defect class: lists larger than 100 entries render all rows at once or fail to expand via "Show more".
elements['cc-count'].children[0].events.click();
elements['cc-locale'].value = '';
const manyPages = Array.from({length: 125}, (_, i) => ({...row, path: `linux/page-${i}.md`, title: `Page ${i}`}));
response = {ok: true, json: async () => ({...data, pages: manyPages})};
await elements.refresh.events.click();
assert.match(normText(elements['cc-count']), /Showing 100 of 125 pages/);
assert.equal(walk(elements['cc-rows']).filter(el => el.tag === 'details').length, 100);
const showMore = walk(elements['cc-rows']).find(el => el.tag === 'button' && /Show more/.test(normText(el)));
assert.ok(showMore, 'Expected a "Show more" button for paginated list');
showMore.events.click();
assert.match(normText(elements['cc-count']), /125 pages shown/);
assert.equal(walk(elements['cc-rows']).filter(el => el.tag === 'details').length, 125);
