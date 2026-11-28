#!/usr/bin/env node
// Rejects new hard-coded Kubernetes minor versions in CKA/CKAD/CKS lesson prose
// (English and Ukrainian). Lessons state the exam version with the
// {{exam-version <exam>}} marker (scripts/quality/exam-version-marker.mjs).
//
// What counts: a two-digit Kubernetes minor such as 1.35, v1.35, 1.35.8 or
// 1.35+ in body prose, table cells, raw HTML text, or the frontmatter title or
// description. Fenced code, inline code and math are not prose and are skipped.
// Any minor counts, so older minors are still caught after the pin moves.
//
// Exceptions (documented in src/content/docs/k8s/releases/exam-version-policy.md):
//   <!-- exam-version-literal: historical 1.33 -->  a dated fact about a past release
//   <!-- exam-version-literal: example 1.35 -->     tied to a version-specific artifact
//                                                    (kind image, kubeadm config, versioned docs,
//                                                    compatibility table, another project's version)
// The comment exempts only the minors it names, only in the paragraph, table
// cell or HTML block that contains it. An exception naming a minor that block
// does not contain is reported as unused.
//
// Baseline: existing occurrences are grandfathered one by one in
// scripts/quality/exam-version-literal-baseline.yaml (path, literal, nearby
// text). A new occurrence fails even in a grandfathered file. An entry whose
// occurrence is gone also fails, so each renewal drops its file's entries:
// run with --prune, which only removes entries and never adds them.
//
// Usage: node scripts/quality/check-exam-version-literals.mjs [--prune] [--root DIR] [--baseline FILE]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMarkdownProcessor, parseFrontmatter } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import { parse } from 'yaml';

export const SCAN_ROOTS = [
  'src/content/docs/k8s/cka',
  'src/content/docs/k8s/ckad',
  'src/content/docs/k8s/cks',
  'src/content/docs/uk/k8s/cka',
  'src/content/docs/uk/k8s/ckad',
  'src/content/docs/uk/k8s/cks',
];
export const DEFAULT_BASELINE = 'scripts/quality/exam-version-literal-baseline.yaml';
export const EXCEPTION_REASONS = ['historical', 'example'];
const CONTEXT_CHARS = 30;
const LITERAL = /(?<![\p{L}\p{N}_./-])v?1\.([1-9]\d)(?:\.\d+)?(?![\p{L}\p{N}_]|\.\d)/gu;
const EXCEPTION = /<!--\s*exam-version-literal:\s*([\s\S]*?)-->/g;
const UNIT_TYPES = new Set(['paragraph', 'heading', 'tableCell', 'html']);
const SKIP_TYPES = new Set(['code', 'inlineCode', 'math', 'inlineMath', 'yaml', 'definition']);

const repoRoot = fileURLToPath(new URL('../../', import.meta.url));

function listMarkdown(root, scanRoot) {
  const dir = join(root, scanRoot);
  return readdirSync(dir, { recursive: true })
    .map(String)
    .filter((name) => /\.mdx?$/.test(name) && !name.includes('.staging.'))
    .filter((name) => !name.split(/[\\/]/).pop().startsWith('_'))
    .map((name) => join(scanRoot, name).split(sep).join('/'))
    .sort();
}

/** Blank out HTML comments and tags while keeping offsets and newlines. */
function htmlText(value) {
  const blank = (match) => match.replace(/[^\n]/g, ' ');
  return value.replace(/<!--[\s\S]*?-->/g, blank).replace(/<[^>]*>/g, blank);
}

function parseExceptions(source, line, findings) {
  const exempt = new Map();
  for (const match of source.matchAll(EXCEPTION)) {
    const [reason, ...minors] = match[1].trim().split(/\s+/);
    if (!EXCEPTION_REASONS.includes(reason) || minors.length === 0 || minors.some((m) => !/^1\.[1-9]\d$/.test(m))) {
      findings.push({ line, problem: `invalid exception "${match[0]}"; write <!-- exam-version-literal: historical|example 1.NN [1.NN ...] -->` });
      continue;
    }
    for (const minor of minors) exempt.set(minor, { reason, used: false });
  }
  return exempt;
}

/** Concatenate a unit's prose text, keeping each piece's start line for reporting. */
function collectProse(node, pieces, exceptionSources) {
  if (SKIP_TYPES.has(node.type)) return;
  if (node.type === 'text') {
    pieces.push({ value: node.value, line: node.position?.start?.line ?? 1 });
    return;
  }
  if (node.type === 'html') {
    exceptionSources.push(node.value);
    pieces.push({ value: htmlText(node.value), line: node.position?.start?.line ?? 1 });
    return;
  }
  for (const child of node.children ?? []) collectProse(child, pieces, exceptionSources);
}

function scanUnit(pieces, exceptionSources, fallbackLine, occurrences, findings) {
  const text = pieces.map((piece) => piece.value).join('');
  const exempt = parseExceptions(exceptionSources.join('\n'), pieces[0]?.line ?? fallbackLine, findings);
  const lineAt = (offset) => {
    let start = 0;
    for (const piece of pieces) {
      if (offset < start + piece.value.length) {
        return piece.line + (piece.value.slice(0, offset - start).match(/\n/g)?.length ?? 0);
      }
      start += piece.value.length;
    }
    return fallbackLine;
  };
  for (const match of text.matchAll(LITERAL)) {
    const minor = `1.${match[1]}`;
    const exception = exempt.get(minor);
    if (exception) {
      exception.used = true;
      continue;
    }
    const begin = Math.max(0, match.index - CONTEXT_CHARS);
    const end = Math.min(text.length, match.index + match[0].length + CONTEXT_CHARS);
    occurrences.push({
      literal: match[0],
      context: text.slice(begin, end).replace(/\s+/g, ' ').trim(),
      line: lineAt(match.index),
    });
  }
  for (const [minor, exception] of exempt) {
    if (!exception.used) {
      findings.push({ line: pieces[0]?.line ?? fallbackLine, problem: `unused exception for ${minor} (${exception.reason}): this block has no ${minor} literal` });
    }
  }
}

function collectUnits(node, units) {
  if (SKIP_TYPES.has(node.type)) return;
  if (UNIT_TYPES.has(node.type)) {
    units.push(node);
    return;
  }
  for (const child of node.children ?? []) collectUnits(child, units);
}

/** Scan one Markdown source. Returns { occurrences, findings }. */
export async function scanMarkdown(source, processor) {
  const occurrences = [];
  const findings = [];
  const { frontmatter, content } = parseFrontmatter(source, { frontmatter: 'empty-with-spaces' });
  for (const field of ['title', 'description']) {
    if (typeof frontmatter?.[field] === 'string') {
      scanUnit([{ value: frontmatter[field], line: 1 }], [], 1, occurrences, findings);
    }
  }
  let tree;
  await processor.render(content, { capture: (captured) => { tree = captured; } });
  const units = [];
  collectUnits(tree, units);
  for (const unit of units) {
    const pieces = [];
    const exceptionSources = [];
    if (unit.type === 'html') collectProse(unit, pieces, exceptionSources);
    else for (const child of unit.children ?? []) collectProse(child, pieces, exceptionSources);
    scanUnit(pieces, exceptionSources, unit.position?.start?.line ?? 1, occurrences, findings);
  }
  return { occurrences, findings };
}

/** The site's Markdown parser plus a plugin that hands back the syntax tree. */
export async function createScanProcessor() {
  let capture = null;
  const remarkCapture = () => (tree) => {
    capture?.(structuredClone(tree));
  };
  const processor = await createMarkdownProcessor({
    remarkPlugins: [remarkMath, remarkCapture],
    syntaxHighlight: false,
  });
  return {
    async render(content, { capture: callback }) {
      capture = callback;
      try {
        await processor.render(content);
      } finally {
        capture = null;
      }
    },
  };
}

const keyOf = (entry) => `${entry.literal}\u0000${entry.context}`;

export function readBaseline(text) {
  const doc = parse(text) ?? {};
  const files = doc.files ?? {};
  if (typeof files !== 'object' || Array.isArray(files)) throw new Error('baseline: "files" must be a mapping of path to occurrences');
  for (const [path, entries] of Object.entries(files)) {
    if (!Array.isArray(entries)) throw new Error(`baseline: ${path} must list occurrences`);
    for (const entry of entries) {
      if (typeof entry?.literal !== 'string' || typeof entry?.context !== 'string') {
        throw new Error(`baseline: every ${path} occurrence needs string "literal" and "context"`);
      }
    }
  }
  return files;
}

const BASELINE_HEADER = `# Grandfathered Kubernetes minor literals in CKA/CKAD/CKS lesson prose.
# Read by scripts/quality/check-exam-version-literals.mjs; policy and exceptions:
# src/content/docs/k8s/releases/exam-version-policy.md.
#
# One entry per existing occurrence: the literal and about ${CONTEXT_CHARS} characters of
# prose on each side. New occurrences are never added here. When a lesson is
# renewed, convert its claims to {{exam-version <exam>}} or annotate historical
# and example literals, then run the check with --prune to drop the entries.
#
# kind is a triage hint recorded at baselining; the renewal decides from the sentence:
#   claim       the sentence states the version lessons target; convert to the marker
#   historical  a dated fact about a past release; annotate it historical
#   example     tied to a versioned link, kind image, kubeadm config or version skew; annotate it example
`;

export function formatBaseline(files) {
  const paths = Object.keys(files).filter((path) => files[path].length > 0).sort();
  if (paths.length === 0) return `${BASELINE_HEADER}files: {}\n`;
  const blocks = paths.map((path) => {
    const lines = files[path].map((entry) => {
      const kind = entry.kind ? `, kind: ${entry.kind}` : '';
      return `    - {literal: ${JSON.stringify(entry.literal)}, context: ${JSON.stringify(entry.context)}${kind}}`;
    });
    return `  ${JSON.stringify(path)}:\n${lines.join('\n')}\n`;
  });
  // A blank line between files keeps parallel prunes of different files mergeable.
  return `${BASELINE_HEADER}files:\n${blocks.join('\n')}`;
}

/** Compare current occurrences with the baseline as per-file multisets. */
export function compare(current, baseline) {
  const added = [];
  const stale = [];
  const kept = {};
  for (const path of new Set([...Object.keys(current), ...Object.keys(baseline)])) {
    const remaining = new Map();
    for (const entry of baseline[path] ?? []) remaining.set(keyOf(entry), [...(remaining.get(keyOf(entry)) ?? []), entry]);
    kept[path] = [];
    for (const occurrence of current[path] ?? []) {
      const matches = remaining.get(keyOf(occurrence));
      if (matches?.length) kept[path].push(matches.shift());
      else added.push({ path, ...occurrence });
    }
    for (const entries of remaining.values()) for (const entry of entries) stale.push({ path, ...entry });
  }
  return { added, stale, kept };
}

export async function runCheck({ root = repoRoot, baselineFile = DEFAULT_BASELINE, scanRoots = SCAN_ROOTS, prune = false } = {}) {
  const processor = await createScanProcessor();
  const current = {};
  const findings = [];
  for (const scanRoot of scanRoots) {
    for (const path of listMarkdown(root, scanRoot)) {
      const result = await scanMarkdown(readFileSync(join(root, path), 'utf8'), processor);
      if (result.occurrences.length) current[path] = result.occurrences;
      for (const finding of result.findings) findings.push({ path, ...finding });
    }
  }
  const baselinePath = join(root, baselineFile);
  const baseline = readBaseline(readFileSync(baselinePath, 'utf8'));
  const { added, stale, kept } = compare(current, baseline);
  if (prune && stale.length) writeFileSync(baselinePath, formatBaseline(kept));
  return { added, stale: prune ? [] : stale, pruned: prune ? stale : [], findings };
}

function report({ added, stale, pruned, findings }, baselineFile) {
  for (const entry of pruned) console.log(`pruned ${entry.path}: ${entry.literal} "${entry.context}"`);
  for (const finding of findings) console.error(`${finding.path}:${finding.line}: ${finding.problem}`);
  for (const entry of added) {
    console.error(`${entry.path}:${entry.line}: new Kubernetes minor literal "${entry.literal}" in lesson prose: "${entry.context}"`);
  }
  if (added.length) {
    console.error(
      'For the exam environment version write {{exam-version cka}} (or ckad, cks). For a dated past-release fact or a\n' +
        'version-specific example keep the literal and add <!-- exam-version-literal: historical 1.NN --> or\n' +
        '<!-- exam-version-literal: example 1.NN --> to the same paragraph. See /k8s/releases/exam-version-policy/.',
    );
  }
  for (const entry of stale) console.error(`${entry.path}: baseline entry no longer present: ${entry.literal} "${entry.context}"`);
  if (stale.length) {
    console.error(`Drop entries for occurrences you removed: node scripts/quality/check-exam-version-literals.mjs --prune (edits ${baselineFile}).`);
  }
  const failed = added.length + stale.length + findings.length;
  console.log(`exam-version literals: ${added.length} new, ${stale.length} stale baseline entries, ${findings.length} invalid or unused exceptions, ${pruned.length} pruned`);
  return failed === 0;
}

function parseArgs(argv) {
  const options = { prune: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--prune') options.prune = true;
    else if (arg === '--root') options.root = argv[(i += 1)];
    else if (arg === '--baseline') options.baselineFile = argv[(i += 1)];
    else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node scripts/quality/check-exam-version-literals.mjs [--prune] [--root DIR] [--baseline FILE]');
      console.log('Fails on new Kubernetes minor literals in CKA/CKAD/CKS lesson prose and on stale baseline entries.');
      console.log('--prune removes baseline entries whose occurrence is gone; it never adds entries.');
      process.exit(0);
    } else {
      console.error(`unknown argument: ${arg}`);
      process.exit(2);
    }
  }
  if (options.root === undefined) delete options.root;
  if (options.baselineFile === undefined) delete options.baselineFile;
  return options;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const options = parseArgs(process.argv.slice(2));
  const result = await runCheck(options);
  const ok = report(result, options.baselineFile ?? DEFAULT_BASELINE);
  process.exitCode = ok ? 0 : 1;
}
