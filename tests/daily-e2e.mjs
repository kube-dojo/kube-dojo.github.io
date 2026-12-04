/**
 * Verify the published Daily Dojo notice in the built HTML (#4143).
 * Inspect the response body before any browser script runs.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const dist = new URL('../dist/', import.meta.url);
const curriculumStart = '/prerequisites/zero-to-terminal/';
const modulePath = 'k8s/cka/part1-cluster-architecture/module-1.1-control-plane/';
const beginnerModulePath = 'prerequisites/zero-to-terminal/module-0.1-what-is-a-computer/';
const registry = readFileSync(new URL('../src/data/daily/registry.ts', import.meta.url), 'utf8');
const packs = [...registry.matchAll(/^export \{[^}]+\} from '\.\/([^']+)';$/gm)]
  .map(([, pack]) => pack);

function readBuiltPage(path) {
  return readFileSync(new URL(`${path}index.html`, dist), 'utf8');
}

function linkTargets(html) {
  return [...html.matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>/g)].map(([, href]) => href);
}

function dailyLinks(html) {
  return linkTargets(html).filter((href) => href.startsWith('/daily/'));
}

assert(packs.includes('cka-module-1.1'));
assert(packs.includes('ztt-module-0.1'));

const notice = readBuiltPage('daily/');
const main = notice.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
assert(main, 'The notice must have a main landmark');
assert.deepEqual([...main.matchAll(/<h1\b[^>]*>([^<]*)<\/h1>/g)].map(([, heading]) => heading), ['Daily Dojo']);
assert.match(main, /We're rebuilding Daily Dojo\./);
assert.deepEqual(linkTargets(main), [curriculumStart]);
assert.doesNotMatch(notice, /data-daily-|data-hub-|count\.js|goatcounter/i);

for (const pack of packs) {
  assert.equal(readBuiltPage(`daily/${pack}/`), notice, `/daily/${pack}/ must serve the same static notice`);
}

assert.deepEqual(dailyLinks(readBuiltPage('')), [], 'The homepage must not promote Daily Dojo');
const ckaModule = readBuiltPage(modulePath);
const beginnerModule = readBuiltPage(beginnerModulePath);
assert.doesNotMatch(ckaModule, /class="[^"]*\bkd-daily-banner\b/);
assert.doesNotMatch(beginnerModule, /class="[^"]*\bkd-daily-banner\b/);
assert.deepEqual(dailyLinks(ckaModule), ['/daily/#cka-module-1.1'], modulePath);
assert.deepEqual(dailyLinks(beginnerModule), [], beginnerModulePath);
assert.match(readBuiltPage(curriculumStart.slice(1)), /<h1\b[^>]*>Zero to Terminal<\/h1>/);

console.log(`Verified ${packs.length + 1} static Daily Dojo notices, the curriculum link, homepage, and module navigation.`);
