import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

class Element {
  constructor(tag = '') { this.tag = tag; this.children = []; this.style = {}; this.events = {}; this.attributes = {}; this.dataset = {}; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  addEventListener(name, fn) { this.events[name] = fn; }
  setAttribute(name, value) { this.attributes[name] = value; }
  set textContent(value) { this.ownText = String(value); this.children = []; }
  get textContent() { return (this.ownText || '') + this.children.map(x => x.textContent).join(''); }
  set innerHTML(_) { throw Error('Unsafe HTML'); }
}
const script = readFileSync(new URL('./monitor.js', import.meta.url), 'utf8');
const helper = readFileSync(new URL('./content-coverage.js', import.meta.url), 'utf8');
const tick = () => new Promise(setImmediate);
function setup(view, responder) {
  const ids = ['monitor-refresh', 'coverage-body', 'coverage-time', 'work-body', ...['leases', 'pipeline'].flatMap(x => [`${x}-body`, `${x}-time`])];
  const nodes = Object.fromEntries(ids.map(id => [id, new Element()]));
  const context = {document: {body: {dataset: {monitorView: view}}, getElementById: id => nodes[id], createElement: tag => new Element(tag)},
    fetch: responder, setInterval() {}, Date};
  vm.runInNewContext(helper, context); vm.runInNewContext(script, context);
  return nodes;
}
const response = body => ({ok: true, json: async () => body});
const en = {total: 3, acceptance_recorded: 1, review_recorded: 2, needs_revision: 0, unreviewed: 1, stale: 0, invalid: 0};
const uk = {total: 1, acceptance_recorded: 0, review_recorded: 0, needs_revision: 0, unreviewed: 1, stale: 0, invalid: 0};
const coverage = {status: 'needs_attention', coverage_health: 'known', parked_locales: ['uk'], locales: {en, uk},
  tracks: {en: {prerequisites: en}, uk: {linux: uk}}, work_errors: ['invalid or stale work record: linux/unknown.md (recorded 2026-10-31; the page was last changed by #7 on 2026-11-01)'],
  recent_changes: Array.from({length: 12}, (_, i) => ({title: `merged <${i}>`, date: '2026-12-21T10:00:00Z', url: `https://github.com/kube-dojo/kube-dojo.github.io/pull/${i}`})), pages: [
    {path: 'prerequisites/full lesson.md', locale: 'en', acceptance_recorded: false, work: {state: 'reviewing', summary: '<script>literal</script>', next_action: 'Wait', updated_at: '2026-10-31T09:00:00Z', review: {spent: 4, ceiling: 5}}},
    {path: 'linux/unknown.md', locale: 'en', acceptance_recorded: false, work: {state: 'unknown'}},
    {path: 'linux/accepted.md', locale: 'en', acceptance_recorded: true, work: {state: 'accepted'}},
    {path: 'uk/linux/index.md', locale: 'uk', acceptance_recorded: false, work: {state: 'parked'}}]};
let current = response(coverage);
const overview = setup('overview', async () => current);
await tick();
assert.match(overview['coverage-body'].textContent, /1 of 3 pages accepted/);
assert.match(overview['coverage-body'].textContent, /Ukrainian \(parked\)/);
assert.match(overview['coverage-body'].textContent, /Reviewed, not accepted.*Needs revision.*Stale.*Invalid.*No review recorded/);
assert.equal(overview['coverage-body'].children[0].children[0].children[3].children[0].href, '/quality?locale=en&search=prerequisites%2F');
const parked = overview['coverage-body'].children[0].children[1];
assert.equal(parked.tag, 'details'); assert.equal(parked.open, false);
parked.open = true; parked.events.toggle();
const foldOf = () => overview['work-body'].children[0].children[0].children.at(-1);
assert.equal(foldOf().open, false); foldOf().open = true; foldOf().events.toggle();
assert.match(overview['work-body'].textContent, /<script>literal<\/script>/);
assert.match(overview['work-body'].textContent, /Review calls: 4\/5 total allowance; not launch permission/);
assert.match(overview['work-body'].textContent, /Accepted: 1.*In review: 1.*Not recorded: 1/);
const [merged, , , staleRecords, workRow] = overview['work-body'].children[0].children;
// Defect class (#4815): merged work missing from the overview, or shown only when work records are valid.
for (let i = 0; i < 12; i += 1) assert(merged.textContent.includes(`merged <${i}>`));
assert.equal(merged.children[1].children[0].href, 'https://github.com/kube-dojo/kube-dojo.github.io/pull/0');
assert.match(staleRecords.textContent, /Invalid or stale work records: 1.*linux\/unknown\.md.*#7/);
assert.doesNotMatch(workRow.textContent, /linux\/unknown/);
assert.equal(workRow.children[0].children[1].href, '/quality?locale=en&search=prerequisites%2Ffull%20lesson.md');
await overview['monitor-refresh'].events.click();
assert.equal(overview['coverage-body'].children[0].children[1].open, true);
assert.equal(foldOf().open, true);
current = {ok: false, status: 503}; await overview['monitor-refresh'].events.click();
assert.match(overview['coverage-body'].textContent, /Unavailable: HTTP 503/);
assert.match(overview['work-body'].textContent, /unavailable/);
current = response({...coverage, tracks: {en: {}, uk: {linux: uk}}}); await overview['monitor-refresh'].events.click();
assert.match(overview['coverage-body'].textContent, /Invalid track counters/);
assert.match(overview['work-body'].textContent, /merged <0>.*Recorded work unavailable/);
current = response({...coverage, pages: [{...coverage.pages[0], work: {state: 'accepted'}}, ...coverage.pages.slice(1)]});
await overview['monitor-refresh'].events.click();
assert.match(overview['coverage-body'].textContent, /Invalid recorded-work response/);

let releaseOld; let count = 0;
const race = setup('overview', () => ++count === 1 ? new Promise(resolve => { releaseOld = resolve; }) : Promise.resolve(response(coverage)));
await race['monitor-refresh'].events.click(); releaseOld({ok: false, status: 500}); await tick();
assert.match(race['coverage-body'].textContent, /1 of 3 pages accepted/);

const payloads = {
  '/api/pipeline/leases': {exists: true, count: 1, active: [{module_key: '<lease>', phase: 'review', leased_by: 'worker', lease_expires_at: 1800000000}]},
  '/api/pipeline/v2/status': {total_modules: 1, counts: {done: 1}},
};
let failPipeline = false;
const ops = setup('operations', async url => failPipeline && url === '/api/pipeline/v2/status' ? {ok: false, status: 503} : response(payloads[url]));
await tick();
assert.match(ops['leases-body'].textContent, /<lease>/);
assert.match(ops['pipeline-body'].textContent, /not page acceptance/);
failPipeline = true; await ops['monitor-refresh'].events.click();
assert.match(ops['pipeline-body'].textContent, /Unavailable: HTTP 503/);
assert.doesNotMatch(ops['pipeline-body'].textContent, /done/);
assert.match(ops['leases-body'].textContent, /<lease>/);
payloads['/api/pipeline/leases'] = {exists: false, count: 0, active: []};
await ops['monitor-refresh'].events.click();
assert.match(ops['leases-body'].textContent, /Lease data unavailable/);
console.log('monitor UI: coverage, safe text, race protection and independent operational failures passed');
