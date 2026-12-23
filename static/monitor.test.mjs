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
function setup(responder) {
  const ids = ['monitor-refresh', ...['leases', 'pipeline'].flatMap(x => [`${x}-body`, `${x}-time`])];
  const nodes = Object.fromEntries(ids.map(id => [id, new Element()]));
  const context = {document: {getElementById: id => nodes[id], createElement: tag => new Element(tag)},
    fetch: responder, setInterval() {}, Date};
  vm.runInNewContext(helper, context); vm.runInNewContext(script, context);
  return nodes;
}
const response = body => ({ok: true, json: async () => body});
const payloads = {
  '/api/pipeline/leases': {exists: true, count: 1, active: [{module_key: '<lease>', phase: 'review', leased_by: 'worker', lease_expires_at: 1800000000}]},
  '/api/pipeline/v2/status': {total_modules: 1, counts: {done: 1}},
};
let failPipeline = false;
const ops = setup(async url => failPipeline && url === '/api/pipeline/v2/status' ? {ok: false, status: 503} : response(payloads[url]));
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
console.log('monitor UI: safe text and independent operational failures passed');
