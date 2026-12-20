// Exam-version marker: lets lesson prose (English and Ukrainian) say "the
// Kubernetes version the CKA exam environment runs" without hard-coding it.
//
//   The exam runs Kubernetes {{exam-version cka}}.
//   Іспит працює на Kubernetes {{exam-version cka}}.
//
// The build replaces each marker with the exam's `kubernetes_minor` from
// docs/pins/kubernetes.yaml (`exam_pin.exams.<key>`), so an exam bump is a pin
// edit. The marker uses a space, not a colon: Starlight runs remark-directive,
// which would parse `:cka` as a text directive and split the marker.
//
// Cache: astro.config.mjs passes the resolved versions as this plugin's
// options. Astro hashes the config (markdown processor options included) and
// clears its content store when that hash changes, so a pin-only edit
// re-renders cached Markdown on the next warm build.
// scripts/quality/exam-version-warm-proof.mjs proves this in CI.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

/** Environment variable that points the build at a different pin file. */
export const EXAM_PIN_ENV = 'KUBEDOJO_EXAM_PIN_FILE';
export const DEFAULT_EXAM_PIN_FILE = fileURLToPath(new URL('../../docs/pins/kubernetes.yaml', import.meta.url));

const MARKER = /\{\{\s*(?:exam-version\s+([a-z][a-z0-9-]*)|kubernetes-latest-stable)\s*\}\}/g;
// Anything that starts like a marker; text still matching after replacement is malformed.
const MARKER_START = /\{\{\s*(?:exam-version|kubernetes-latest-stable)\b/;
const MINOR = /^[1-9]\d*\.\d+$/;

export function examPinFile(env = process.env) {
  return env[EXAM_PIN_ENV] || DEFAULT_EXAM_PIN_FILE;
}

/**
 * Read `exam_pin.exams` and return `{ examKey: "1.37" | null }`. `null` marks an
 * exam without a pinned cluster minor (multiple-choice exams). Any other value
 * fails, naming the exam key.
 */
export function loadExamVersions(pinFile = examPinFile()) {
  return readExamVersions(parse(readFileSync(pinFile, 'utf8')), pinFile);
}

function readExamVersions(doc, pinFile) {
  const exams = doc?.exam_pin?.exams;
  if (!exams || typeof exams !== 'object' || Array.isArray(exams)) {
    throw new Error(`${pinFile}: exam_pin.exams must map exam keys to entries`);
  }
  const versions = {};
  for (const [key, entry] of Object.entries(exams)) {
    const minor = entry?.kubernetes_minor;
    if (minor !== null && (typeof minor !== 'string' || !MINOR.test(minor))) {
      throw new Error(
        `${pinFile}: exam_pin.exams.${key}.kubernetes_minor must be a quoted minor such as "1.37" or null, got ${JSON.stringify(minor)}`,
      );
    }
    versions[key] = minor;
  }
  if (!Object.values(versions).some((minor) => minor !== null)) {
    throw new Error(`${pinFile}: exam_pin.exams has no exam with a pinned kubernetes_minor`);
  }
  return versions;
}

/** Load the options included in Astro's Markdown cache hash from one pin file. */
export function loadKubernetesVersionMarkers(pinFile = examPinFile()) {
  const doc = parse(readFileSync(pinFile, 'utf8'));
  const versions = readExamVersions(doc, pinFile);
  const minors = doc?.latest_stable_track?.supported_minors;
  if (!Array.isArray(minors) || !minors.length || minors.some((minor) => typeof minor !== 'string' || !MINOR.test(minor))) {
    throw new Error(`${pinFile}: latest_stable_track.supported_minors must be a non-empty list of quoted Kubernetes minors`);
  }
  const [latestStable] = minors.toSorted((a, b) => b.localeCompare(a, 'en', { numeric: true }));
  return { versions, latestStable };
}

const HTML_CODE_OPEN = /<(pre|code)\b[^>]*>/gi;

/**
 * True when a marker in raw HTML sits inside a <pre> or <code> element. An
 * element left open in this node runs to its end, as an inline tag in a
 * paragraph does. A marker beside the element, such as in a quiz summary that
 * also shows a command in <code>, is prose.
 */
function markerInHtmlCode(value) {
  const markers = [...value.matchAll(new RegExp(MARKER_START, 'g'))].map((match) => match.index);
  for (const open of value.matchAll(HTML_CODE_OPEN)) {
    const start = open.index + open[0].length;
    const close = value.slice(start).search(new RegExp(`</${open[1]}\\s*>`, 'i'));
    const end = close === -1 ? value.length : start + close;
    if (markers.some((at) => at >= start && at < end)) return true;
  }
  return false;
}

function resolveMarkers(value, versions, latestStable, where) {
  const replaced = value.replace(MARKER, (_marker, key) => {
    if (!key) {
      if (!latestStable) throw new Error(`${where}: kubernetes-latest-stable requires a latest-stable pin`);
      return latestStable;
    }
    if (!Object.hasOwn(versions, key)) {
      const known = Object.keys(versions).filter((k) => versions[k] !== null).join(', ');
      throw new Error(`${where}: unknown exam key "${key}" in {{exam-version ${key}}}; known keys: ${known}`);
    }
    if (versions[key] === null) {
      throw new Error(`${where}: exam "${key}" has no pinned Kubernetes minor (kubernetes_minor: null)`);
    }
    return versions[key];
  });
  if (MARKER_START.test(replaced)) {
    throw new Error(`${where}: malformed exam-version marker or latest-stable marker; use {{exam-version cka}} or {{kubernetes-latest-stable}}`);
  }
  return replaced;
}

/**
 * Remark plugin. Replaces markers in body prose (text and raw HTML nodes) and
 * fails the build on unknown keys, malformed markers and markers outside body
 * prose (frontmatter, headings, link or image attributes, raw HTML code).
 * Code and inline code are separate node types and are never touched.
 */
export function remarkExamVersion(options = {}) {
  const { versions, latestStable } = options;
  if (!versions || typeof versions !== 'object') {
    throw new Error('remarkExamVersion: options.versions is required (see loadExamVersions)');
  }
  return function transformer(tree, file) {
    const where = file?.path || 'Markdown input';
    const frontmatter = file?.data?.astro?.frontmatter;
    if (frontmatter && MARKER_START.test(JSON.stringify(frontmatter))) {
      throw new Error(`${where}: exam-version markers are allowed only in body prose, not in frontmatter`);
    }
    const visit = (node, inHeading) => {
      const here = `${where}:${node.position?.start?.line ?? '?'}`;
      for (const attribute of ['url', 'alt', 'title']) {
        if (typeof node[attribute] === 'string' && MARKER_START.test(node[attribute])) {
          throw new Error(`${here}: exam-version markers are not allowed in a link or image ${attribute}`);
        }
      }
      if ((node.type === 'text' || node.type === 'html') && MARKER_START.test(node.value)) {
        if (inHeading) {
          throw new Error(`${here}: exam-version markers are not allowed in headings (the heading anchor would change on every exam bump)`);
        }
        if (node.type === 'html' && markerInHtmlCode(node.value)) {
          throw new Error(`${here}: exam-version markers are not allowed in raw HTML code; use Markdown prose`);
        }
        node.value = resolveMarkers(node.value, versions, latestStable, here);
      }
      for (const child of node.children ?? []) visit(child, inHeading || node.type === 'heading');
    };
    visit(tree, false);
  };
}
