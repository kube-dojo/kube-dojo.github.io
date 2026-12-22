#!/usr/bin/env node
// Compare two built sites for the design preview (docs/design/design.md §3, G6).
//
// Usage:
//   node scripts/quality/design-preview-compare.mjs same LEFT RIGHT
//     Exit 1 unless both builds hold the same files with the same bytes.
//   node scripts/quality/design-preview-compare.mjs pages OFF ON
//     Exit 1 when an HTML page of the flag-off build is missing from the flag-on build.
//
// A comparison that has nothing to compare also exits 1.
import { readdirSync, readFileSync, realpathSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_LISTED = 50;

// THE normalisation rule, and the only one. Two builds of one commit differ only in:
//   1. the build time that src/components/PublicStatusPage.astro prints once on each status page;
//   2. the order of the languages in Pagefind's entry file, which varies from build to build.
// Every other byte of these three files, and every byte of every other file, is compared.
const SEARCH_ENTRY = 'pagefind/pagefind-entry.json';
const STATUS_PAGES = new Set(['status/index.html', 'uk/status/index.html']);
const BUILD_TIME =
  /<time datetime="\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z"( data-kd-generated[^>]*)>\d{4}-\d\d-\d\d \d\d:\d\d UTC<\/time>/g;

/**
 * @param {string} path relative to the build directory, with forward slashes
 * @param {Buffer} bytes
 */
export function normalise(path, bytes) {
  if (path === SEARCH_ENTRY) return sortLanguages(bytes);
  if (!STATUS_PAGES.has(path)) return bytes;
  const html = bytes.toString('latin1'); // one character per byte, so nothing else can change
  if ((html.match(BUILD_TIME) ?? []).length !== 1) return bytes;
  return Buffer.from(html.replace(BUILD_TIME, '<time datetime="BUILD TIME"$1>BUILD TIME</time>'), 'latin1');
}

/** @param {Buffer} bytes */
function sortLanguages(bytes) {
  const text = bytes.toString('utf8');
  let entry;
  try {
    entry = JSON.parse(text);
  } catch {
    return bytes;
  }
  // Only when parsing loses nothing (no spacing, no repeated key); otherwise compare the raw bytes.
  if (!entry?.languages || !Buffer.from(JSON.stringify(entry)).equals(bytes)) return bytes;
  entry.languages = Object.fromEntries(Object.entries(entry.languages).sort(([a], [b]) => (a < b ? -1 : 1)));
  return Buffer.from(JSON.stringify(entry));
}

/** @param {string} dir */
function listFiles(dir) {
  const files = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => {
      const path = relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/');
      if (!entry.isFile()) throw new Error(`${path} in ${dir} is not a regular file`);
      return path;
    });
  if (!files.some((path) => path.endsWith('.html'))) throw new Error(`nothing to compare: ${dir} has no HTML page`);
  return new Set(files);
}

/** @param {string} left @param {string} right */
function listBoth(left, right) {
  if (realpathSync(left) === realpathSync(right)) throw new Error('nothing to compare: both paths are the same build');
  return { a: listFiles(left), b: listFiles(right) };
}

/**
 * Compare every file of two builds.
 * @param {string} left
 * @param {string} right
 */
export function compareBuilds(left, right) {
  const { a, b } = listBoth(left, right);
  const paths = [...new Set([...a, ...b])].sort();
  const differences = paths.flatMap((path) => {
    if (!b.has(path)) return [`only in the first build: ${path}`];
    if (!a.has(path)) return [`only in the second build: ${path}`];
    const same = normalise(path, readFileSync(join(left, path))).equals(normalise(path, readFileSync(join(right, path))));
    return same ? [] : [`different: ${path}`];
  });
  return { compared: paths.length, differences };
}

/**
 * HTML pages of the flag-off build that the flag-on build does not have.
 * @param {string} off
 * @param {string} on
 */
export function missingPages(off, on) {
  const { a, b } = listBoth(off, on);
  return [...a].filter((path) => path.endsWith('.html') && !b.has(path)).sort();
}

/** @param {string} title @param {string[]} lines */
function print(title, lines) {
  console.log(title);
  for (const line of lines.slice(0, MAX_LISTED)) console.log(`- ${line}`);
  if (lines.length > MAX_LISTED) console.log(`- and ${lines.length - MAX_LISTED} more`);
}

/** @param {string[]} args */
function main([mode, left, right]) {
  if (!left || !right || !['same', 'pages'].includes(mode)) {
    console.error('usage: design-preview-compare.mjs same LEFT RIGHT | pages OFF ON');
    return 2;
  }
  const { compared, differences } = compareBuilds(left, right);
  if (mode === 'same') {
    print(`${differences.length ? 'FAIL' : 'PASS'}: ${compared} files compared, ${differences.length} differ.`, differences);
    return differences.length ? 1 : 0;
  }
  const missing = missingPages(left, right);
  print(`${missing.length ? 'FAIL' : 'PASS'}: ${missing.length} pages are missing from the flag-on build.`, missing);
  console.log(`The flag-on build differs from the flag-off build in ${differences.length} of ${compared} files.`);
  return missing.length ? 1 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.log(`FAIL: ${error instanceof Error ? error.message : error}`);
    process.exitCode = 1;
  }
}
