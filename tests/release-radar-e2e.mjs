/**
 * Check the built HTML for missing Radar links and hard-coded versions.
 * Run after a normal build, then repeat against a different pin without editing any page:
 *   node tests/release-radar-e2e.mjs --write-probe-pin "$TMPDIR/radar-pin.yaml"
 *   KUBEDOJO_EXAM_PIN_FILE="$TMPDIR/radar-pin.yaml" npm run build
 *   KUBEDOJO_EXAM_PIN_FILE="$TMPDIR/radar-pin.yaml" node tests/release-radar-e2e.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Window } from 'happy-dom';
import { parse, stringify } from 'yaml';

const root = new URL('../', import.meta.url);
const radarRoute = '/k8s/releases/';
const exams = ['cka', 'ckad', 'cks'];
const tracks = [
  'cka', 'ckad', 'cks', 'kcna', 'kcsa', 'capa', 'cba', 'cca', 'cgoa',
  'cnpa', 'cnpe', 'finops', 'ica', 'kca', 'lfcs', 'otca', 'pca',
];
const pinFile = process.env.KUBEDOJO_EXAM_PIN_FILE || new URL('docs/pins/kubernetes.yaml', root);
const pin = parse(readFileSync(pinFile, 'utf8'));

function verifyBuiltSite() {
  const window = new Window({ settings: { disableJavaScriptEvaluation: true, disableCSSFileLoading: true } });
  const parser = new window.DOMParser();
  const load = (route) => parser.parseFromString(readFileSync(new URL(`dist${route}index.html`, root), 'utf8'), 'text/html');
  const verifyLink = (page, selector, route, label) => {
    const links = [...page.querySelectorAll(`${selector} a[href="${radarRoute}"]`)];
    assert(links.some((link) => link.textContent.trim() === label), `${route}: missing ${label} in ${selector}`);
  };

  try {
    const radar = load(radarRoute);
    assert.equal(radar.querySelector('h1')?.textContent.trim(), 'Kubernetes Release Radar');

    for (const route of ['/', '/uk/', '/k8s/', '/uk/k8s/', '/daily/', '/linux/']) {
      verifyLink(load(route), 'nav[aria-label="Primary"]', route, 'Release Radar');
    }
    for (const route of ['/linux/', '/uk/k8s/']) {
      verifyLink(load(route), '.kd-sb', route, 'Release Radar');
    }
    for (const track of tracks) {
      const route = `/k8s/${track}/`;
      verifyLink(load(route), 'main', route, 'Kubernetes Release Radar');
    }

    const latest = pin.latest_stable_track.supported_minors.reduce((a, b) => {
      const [aMajor, aMinor] = a.split('.').map(Number);
      const [bMajor, bMinor] = b.split('.').map(Number);
      return bMajor > aMajor || (bMajor === aMajor && bMinor > aMinor) ? b : a;
    });
    const [cka, ckad, cks] = exams.map((exam) => pin.exam_pin.exams[exam].kubernetes_minor);
    const content = radar.querySelector('main').textContent;
    assert(content.includes(`covers up to Kubernetes ${latest}.`), `Radar coverage should show Kubernetes ${latest}`);
    assert(content.includes(`CKA ${cka}, CKAD ${ckad}, and CKS ${cks}.`), 'Radar should show the three individual exam pins');
    verifyLink(load('/'), '.hero-cta', '/', 'Release Radar');
    console.log(`Release Radar links pass on home, ${tracks.length} certification indexes, and shared navigation. Coverage: ${latest}; CKA: ${cka}; CKAD: ${ckad}; CKS: ${cks}.`);
  } finally {
    window.close();
  }
}

if (process.argv[2] === '--write-probe-pin') {
  assert(process.argv[3], 'A destination path is required for the probe pin');
  pin.latest_stable_track.supported_minors = ['9.9', '9.10', '8.99'];
  exams.forEach((exam, index) => {
    pin.exam_pin.exams[exam].kubernetes_minor = `8.${91 + index}`;
  });
  writeFileSync(process.argv[3], stringify(pin), { flag: 'wx' });
} else {
  verifyBuiltSite();
}
