// Built-site verification for issue #4764 (Release Radar navigation & facts).
// Run after `npm run build`: node tests/radar-nav-dist.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = resolve(repoRoot, 'dist');
const pinPath = resolve(repoRoot, 'docs/pins/kubernetes.yaml');

if (!existsSync(distDir)) {
  throw new Error(`dist/ not found at ${distDir}; run \`npm run build\` first.`);
}

const pin = parse(readFileSync(pinPath, 'utf8'));
const compareMinors = (a, b) => {
  const [am, an] = a.split('.').map(Number);
  const [bm, bn] = b.split('.').map(Number);
  return am - bm || an - bn;
};
const newest = [...pin.latest_stable_track.supported_minors].sort(compareMinors).at(-1);

const radarHtmlPath = resolve(distDir, 'k8s/releases/index.html');
assert.ok(existsSync(radarHtmlPath), 'dist/k8s/releases/index.html must exist');
const radarHtml = readFileSync(radarHtmlPath, 'utf8');
assert.ok(
  radarHtml.includes(`covers up to Kubernetes ${newest}`),
  `Radar page must show "covers up to Kubernetes ${newest}"`,
);
for (const examKey of ['cka', 'ckad', 'cks']) {
  const minor = pin.exam_pin.exams[examKey].kubernetes_minor;
  assert.ok(
    radarHtml.includes(examKey.toUpperCase()) && radarHtml.includes(`Kubernetes v${minor}`),
    `Radar page must display ${examKey.toUpperCase()} version Kubernetes v${minor}`,
  );
}

const navAndBodyChecks = [
  'index.html',
  'k8s/index.html',
  'k8s/cka/index.html',
  'k8s/ckad/index.html',
  'k8s/cks/index.html',
  'k8s/kcna/index.html',
  'k8s/kcsa/index.html',
  'k8s/cnpe/index.html',
  'k8s/cnpa/index.html',
  'k8s/pca/index.html',
  'k8s/ica/index.html',
  'k8s/cca/index.html',
  'k8s/cgoa/index.html',
  'k8s/cba/index.html',
  'k8s/otca/index.html',
  'k8s/kca/index.html',
  'k8s/capa/index.html',
  'k8s/finops/index.html',
];

const NAV_LINK_RE = /<nav[^>]*aria-label="Primary"[^>]*>[\s\S]*?href="\/k8s\/releases\/"[^>]*>Release Radar<\/a>[\s\S]*?<\/nav>/;
const MOBILE_NAV_LINK_RE = /<nav[^>]*aria-label="Primary mobile"[^>]*>[\s\S]*?href="\/k8s\/releases\/"[^>]*>Release Radar<\/a>[\s\S]*?<\/nav>/;
const BODY_LINK_RE = /href="\/k8s\/releases\/"/g;

for (const relHtml of navAndBodyChecks) {
  const filePath = resolve(distDir, relHtml);
  assert.ok(existsSync(filePath), `missing built page: ${relHtml}`);
  const html = readFileSync(filePath, 'utf8');
  assert.match(html, NAV_LINK_RE, `${relHtml}: desktop primary nav must link to /k8s/releases/`);
  assert.match(html, MOBILE_NAV_LINK_RE, `${relHtml}: mobile primary nav must link to /k8s/releases/`);
  // Must have at least 3 links: desktop nav + mobile nav + page body link.
  const totalMatches = html.match(BODY_LINK_RE) ?? [];
  assert.ok(
    totalMatches.length >= 3,
    `${relHtml}: expected /k8s/releases/ in desktop nav, mobile nav, and page body (found ${totalMatches.length})`,
  );
}

// Sample non-k8s pages to prove the global header carries Release Radar everywhere.
const samplePages = [
  'prerequisites/index.html',
  'linux/index.html',
  'cloud/index.html',
  'platform/index.html',
  'daily/index.html',
  'uk/index.html',
];
for (const relHtml of samplePages) {
  const filePath = resolve(distDir, relHtml);
  if (!existsSync(filePath)) continue;
  const html = readFileSync(filePath, 'utf8');
  assert.match(html, NAV_LINK_RE, `${relHtml}: desktop primary nav must link to /k8s/releases/`);
  assert.match(html, MOBILE_NAV_LINK_RE, `${relHtml}: mobile primary nav must link to /k8s/releases/`);
}

console.log(
  `radar-nav-dist PASS: Radar covers up to Kubernetes ${newest}; verified ${navAndBodyChecks.length} pages with nav+body links and ${samplePages.length} sampled global-nav pages.`,
);
