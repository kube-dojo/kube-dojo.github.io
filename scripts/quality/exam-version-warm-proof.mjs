#!/usr/bin/env node
// Warm-rebuild proof for the exam-version marker (design condition P2).
//
// Builds the full site twice with a fixture pin. Between the builds only the
// pin changes (CKA moves 9.10 -> 9.11, CKAD stays 9.20); the Markdown and
// Astro's content cache stay in place. Then it checks, for an English and a
// Ukrainian fixture page, that:
//   - the generated HTML and the Pagefind index show the new CKA minor,
//   - CKAD still shows its own fixture minor,
//   - every code block is byte-for-byte identical and still shows the raw marker.
// The fixture pages (tests/fixtures/exam-version-marker/) are copied into the
// content tree for the run and removed afterwards.
//
// Usage: node scripts/quality/exam-version-warm-proof.mjs [--if-changed BASE]
//   --if-changed BASE  run only when `git diff --name-only BASE HEAD` touches the
//                      marker's inputs (TRIGGER_PATHS below); if the diff
//                      cannot be read, run anyway.
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { parse, stringify } from 'yaml';
import { DEFAULT_EXAM_PIN_FILE, EXAM_PIN_ENV } from './exam-version-marker.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const fixtureDir = join(root, 'tests/fixtures/exam-version-marker');
const pages = [
  { fixture: 'en.md', target: 'src/content/docs/k8s/releases/exam-version-marker-proof.md', url: '/k8s/releases/exam-version-marker-proof/', cka: 'The CKA exam environment runs Kubernetes', ckad: 'The CKAD exam environment runs Kubernetes' },
  { fixture: 'uk.md', target: 'src/content/docs/uk/k8s/releases/exam-version-marker-proof.md', url: '/uk/k8s/releases/exam-version-marker-proof/', cka: 'Іспит CKA працює на Kubernetes', ckad: 'Іспит CKAD працює на Kubernetes' },
];
const BEFORE = { cka: '9.10', ckad: '9.20' };
const AFTER = { cka: '9.11', ckad: '9.20' };
// The raw marker's name; Expressive Code may wrap the braces in separate spans.
const RAW_MARKER_NAME = 'exam-version';
const SIGNATURE = 'pagefind_dcd';
// Exact paths whose change can affect how the pin reaches rendered pages, or the
// proof itself. The literal check and its baseline are not inputs: every lesson
// renewal prunes the baseline and must not pay for two extra builds.
const TRIGGER_PATHS = [
  /^astro\.config\.mjs$/,
  /^src\/content\.config\.ts$/,
  /^docs\/pins\/kubernetes\.yaml$/,
  /^package\.json$/,
  /^package-lock\.json$/,
  /^\.github\/workflows\/build-check\.yml$/,
  /^scripts\/quality\/exam-version-marker\.mjs$/,
  /^scripts\/quality\/exam-version-warm-proof\.mjs$/,
  /^tests\/fixtures\/exam-version-marker\/.+$/,
];
const isTrigger = (path) => TRIGGER_PATHS.some((pattern) => pattern.test(path));

function shouldRun(base) {
  // --no-renames lists both sides of a rename, so moving a trigger file away
  // (or a fixture into a subdirectory) still runs the proof.
  const diff = spawnSync('git', ['diff', '--no-renames', '--name-only', base, 'HEAD'], { cwd: root, encoding: 'utf8' });
  if (diff.status !== 0) {
    console.log(`warm proof: cannot diff ${base}..HEAD (${(diff.stderr || '').trim()}); running it`);
    return true;
  }
  const hit = diff.stdout.split('\n').some(isTrigger);
  console.log(hit ? 'warm proof: marker inputs changed; running it' : 'warm proof: no marker input changed; skipped');
  return hit;
}

function writePin(file, minors) {
  const doc = parse(readFileSync(DEFAULT_EXAM_PIN_FILE, 'utf8'));
  for (const [exam, minor] of Object.entries(minors)) {
    if (!doc?.exam_pin?.exams?.[exam]) throw new Error(`real pin has no exam_pin.exams.${exam}`);
    doc.exam_pin.exams[exam].kubernetes_minor = minor;
  }
  writeFileSync(file, stringify(doc));
}

function build(pinFile) {
  return new Promise((resolve, reject) => {
    const child = spawn('npm', ['run', 'build'], { cwd: root, env: { ...process.env, [EXAM_PIN_ENV]: pinFile }, stdio: ['ignore', 'pipe', 'inherit'] });
    let log = '';
    child.stdout.on('data', (chunk) => {
      log += chunk;
      process.stdout.write(chunk);
    });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve(log) : reject(new Error(`npm run build exited ${code}`))));
  });
}

const codeBlocks = (html) => html.match(/<pre[\s\S]*?<\/pre>/g) ?? [];

function pagefindContent() {
  const dir = join(root, 'dist/pagefind/fragment');
  const byUrl = new Map();
  for (const name of readdirSync(dir)) {
    // Same decoding as pagefind.js: optional gzip, then a 12-byte signature.
    let data = readFileSync(join(dir, name));
    if (data.subarray(0, 12).toString() !== SIGNATURE) data = gunzipSync(data);
    if (data.subarray(0, 12).toString() !== SIGNATURE) throw new Error(`${name}: not a Pagefind fragment`);
    const fragment = JSON.parse(data.subarray(12).toString('utf8'));
    byUrl.set(fragment.url, fragment.content);
  }
  return byUrl;
}

function snapshot() {
  const search = pagefindContent();
  return pages.map((page) => {
    const html = readFileSync(join(root, 'dist', page.url, 'index.html'), 'utf8');
    const content = search.get(page.url);
    if (content === undefined) throw new Error(`Pagefind has no fragment for ${page.url}`);
    // The checked sentences are single text nodes, so the raw HTML is searched directly.
    return { page, html, code: codeBlocks(html), search: content };
  });
}

function check(condition, message, failures) {
  console.log(`${condition ? 'PASS' : 'FAIL'} ${message}`);
  if (!condition) failures.push(message);
}

function verify(label, shots, minors, failures) {
  for (const { page, html, search } of shots) {
    check(html.includes(`${page.cka} ${minors.cka}`), `${label} ${page.url} HTML shows CKA ${minors.cka}`, failures);
    check(html.includes(`${page.ckad} ${minors.ckad}`), `${label} ${page.url} HTML shows CKAD ${minors.ckad}`, failures);
    check(search.includes(`${page.cka} ${minors.cka}`), `${label} ${page.url} Pagefind shows CKA ${minors.cka}`, failures);
  }
}

async function main() {
  const at = process.argv.indexOf('--if-changed');
  if (at !== -1 && !shouldRun(process.argv[at + 1] ?? 'HEAD^1')) return 0;
  const scratch = mkdtempSync(join(tmpdir(), 'exam-version-proof-'));
  const pinFile = join(scratch, 'kubernetes.yaml');
  const failures = [];
  const copied = []; // only pages this run created are removed afterwards
  try {
    for (const page of pages) {
      const target = join(root, page.target);
      if (existsSync(target)) throw new Error(`${page.target} already exists; refusing to overwrite it`);
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(join(fixtureDir, page.fixture), target);
      copied.push(target);
    }
    writePin(pinFile, BEFORE);
    await build(pinFile);
    const before = snapshot();
    verify('before', before, BEFORE, failures);
    for (const shot of before) {
      const raw = shot.code.length > 0 && shot.code.every((block) => block.includes(RAW_MARKER_NAME) && !block.includes(BEFORE.cka));
      check(raw, `before ${shot.page.url} code blocks keep the raw marker`, failures);
    }
    const cache = join(root, 'node_modules/.astro');
    const warm = existsSync(cache) && readdirSync(cache).some((name) => name.startsWith('data-store'));
    check(warm, 'content data store persisted for the warm rebuild', failures);

    writePin(pinFile, AFTER); // the only change between the two builds
    const log = await build(pinFile);
    console.log(`warm rebuild log ${log.includes('Clearing content store') ? 'shows' : 'does not show'} "Clearing content store"`);
    const after = snapshot();
    verify('after', after, AFTER, failures);
    after.forEach((shot, index) => {
      check(!shot.html.includes(`${shot.page.cka} ${BEFORE.cka}`), `after ${shot.page.url} HTML no longer shows CKA ${BEFORE.cka}`, failures);
      check(!shot.search.includes(`${shot.page.cka} ${BEFORE.cka}`), `after ${shot.page.url} Pagefind no longer shows CKA ${BEFORE.cka}`, failures);
      const same = shot.code.length === before[index].code.length && shot.code.every((block, i) => block === before[index].code[i]);
      check(same, `after ${shot.page.url} code blocks byte-identical to the first build`, failures);
    });
  } finally {
    for (const target of copied) rmSync(target, { force: true });
    rmSync(scratch, { recursive: true, force: true });
  }
  console.log(failures.length ? `warm proof FAILED: ${failures.length} check(s)` : 'warm proof passed');
  return failures.length ? 1 : 0;
}

process.exitCode = await main();
