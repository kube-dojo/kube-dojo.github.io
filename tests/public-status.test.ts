import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isAccepted, isStatusPage, readSplitModules, summarizeFlags, summarizeUpgrade, usesDailyDojo, type PageReview } from '../src/scripts/public-status';

describe('public status scope', () => {
  it('includes English modules, chapters and reference pages', () => {
    for (const id of ['k8s/cka/module-1.1-intro', 'ai-history/ch-05-the-neural-abstraction', 'linux/reference']) {
      expect(isStatusPage(`src/content/docs/${id}.md`)).toBe(true);
    }
  });
  it('excludes Ukrainian sources, index pages and shared pages', () => {
    for (const id of ['uk/k8s/cka/module-1.1-intro', 'k8s/cka/index', 'index', 'status', 'glossary']) {
      expect(isStatusPage(`src/content/docs/${id}.mdx`)).toBe(false);
    }
  });
  it('uses the source filename when Astro collapses an index ID', () => {
    const entry = { id: 'ai-history', filePath: 'src/content/docs/ai-history/index.md' };
    expect(isStatusPage(entry.filePath)).toBe(false);
  });
  it('refuses to publish a denominator with unknown source identity', () => {
    expect(() => isStatusPage(undefined)).toThrow('known docs source path');
    expect(() => isStatusPage('elsewhere/ai/history.md')).toThrow('known docs source path');
  });
});

describe('queue flags are not acceptance', () => {
  it('counts overlap once and preserves both category counts', () => {
    expect(summarizeFlags([
      {}, { revisionPending: true }, { qaPending: true }, { revisionPending: true, qaPending: true },
    ])).toEqual({ total: 4, rework: 2, review: 2, flagged: 3, unflagged: 1 });
  });
  it('makes no acceptance claim from missing, false or malformed flags', () => {
    expect(summarizeFlags([{}, { revisionPending: false }, { qaPending: 'true' }]))
      .toEqual({ total: 3, rework: 0, review: 0, flagged: 0, unflagged: 3 });
  });
  it('does not consume unbound verification flags or stale receipts', () => {
    const entries = [{ revisionPending: false, citations_verified: true, receipt: { revision: 'old' } }];
    expect(summarizeFlags(entries)).toEqual(summarizeFlags([{}]));
    expect(summarizeFlags(entries)).not.toHaveProperty('accepted');
  });
  it('keeps an empty scope at zero without a completion percentage', () => {
    expect(summarizeFlags([])).toEqual({ total: 0, rework: 0, review: 0, flagged: 0, unflagged: 0 });
  });
});

describe('upgrade progress', () => {
  const path = 'prerequisites/zero-to-terminal/module-0.1-what-is-a-computer.md';
  const page = Buffer.from('accepted lesson text');
  const seed = Buffer.from('{"claims":[]}');
  const digest = (bytes: Uint8Array) => `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
  const layers = { page_presence: 'pass', structural_checks: 'pass', technical_source: 'pass', editorial_review: 'pass', deployed_smoke: 'pass', lab_execution: 'not_applicable' };
  const review: PageReview = {
    path, page_digest: digest(page), disposition: 'retain', acceptance_refs: ['lead decision'], independent_statuses: layers,
    source_acceptance: { page_digest: digest(page), seed_digest: digest(seed) },
  };

  it('stops counting an accepted lesson when its page or claim seed has changed since (defect class: stale acceptance shown as progress)', () => {
    expect(isAccepted([review], path, page, seed)).toBe(true);
    expect(isAccepted([review], path, Buffer.from('accepted lesson text, edited'), seed)).toBe(false);
    expect(isAccepted([review], path, page, Buffer.from('{"claims":["new"]}'))).toBe(false);
    expect(isAccepted([review], path, page, null)).toBe(false);
    // Updating only the outer digest does not renew the source acceptance.
    const edited = Buffer.from('accepted lesson text, edited');
    expect(isAccepted([{ ...review, page_digest: digest(edited) }], path, edited, seed)).toBe(false);
  });

  it('does not count an incomplete, ambiguous or missing record (defect class: a review in progress shown as accepted)', () => {
    const rejected: PageReview[][] = [
      [], [review, review],
      [{ ...review, disposition: 'revise' }], [{ ...review, acceptance_refs: [] }], [{ ...review, source_acceptance: undefined }],
      ...Object.keys(layers).map((layer) => [{ ...review, independent_statuses: { ...layers, [layer]: 'pending' } }]),
    ];
    for (const reviews of rejected) expect(isAccepted(reviews, path, page, seed), JSON.stringify(reviews)).toBe(false);
  });

  it('needs a pack only where the track uses Daily Dojo (defect class: an accepted lesson without its pack shown as upgraded)', () => {
    expect(summarizeUpgrade([
      { accepted: true, hasPack: true, usesDojo: true },
      { accepted: true, hasPack: false, usesDojo: true },
      { accepted: false, hasPack: true, usesDojo: true },
      { accepted: true, hasPack: false, usesDojo: false },
      { accepted: false, hasPack: false, usesDojo: false },
    ])).toEqual({ total: 5, accepted: 3, packs: 2, upgraded: 2 });
  });

  it('requires packs in the decided tracks only (defect class: a similar directory name changes the rule)', () => {
    for (const id of ['prerequisites/zero-to-terminal/module-0.1', 'k8s/cka/part2/module-2.1', 'k8s/ckad/a', 'k8s/cks/a', 'k8s/kcna/a', 'k8s/kcsa/a']) {
      expect(usesDailyDojo(id), id).toBe(true);
    }
    for (const id of ['k8s/ckne/part0/module-0.1', 'k8s/capa/a', 'k8s/releases/v1.38', 'ai-history/ch-10-the-imitation-game', 'linux/a']) {
      expect(usesDailyDojo(id), id).toBe(false);
    }
  });

  it('fails closed when split-modules.json registers a split module not yet rolled up (defect class: split overview counted as accepted while required child or packet fails)', () => {
    // Fails immediately in CI as soon as src/data/split-modules.json gets its first entry without split_rollup() support.
    expect(readSplitModules()).toEqual([]);
    expect(isAccepted([review], path, page, seed)).toBe(true);
    expect(() => isAccepted([review], path, page, seed, [{ id: 'k8s/cka/part3-services-networking/module-3.1-services' }]))
      .toThrow(/split_rollup/);

    const dir = mkdtempSync(join(tmpdir(), 'split-modules-'));
    try {
      const populated = join(dir, 'populated.json');
      writeFileSync(populated, JSON.stringify({ schema: 'kubedojo.split_modules.v1', modules: [{ id: 'k8s/cka/m' }] }));
      expect(() => isAccepted([review], path, page, seed, readSplitModules(populated))).toThrow(/split_rollup/);

      const malformed = join(dir, 'malformed.json');
      writeFileSync(malformed, JSON.stringify({ schema: 'kubedojo.split_modules.v1' }));
      expect(() => readSplitModules(malformed)).toThrow(/modules array/);
      expect(() => readSplitModules(join(dir, 'missing.json'))).toThrow();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('accepts a seedless compact v2 English lesson with bound proof and rejects stale, mismatched, or non-lesson compact records (defect class: compact v2 lesson rejected without seed or accepted with missing/stale/mismatched evidence)', () => {
    const lessonPath = 'k8s/ckad/part0-environment/module-0.1-ckad-overview.md';
    const proofRel = 'scripts/labs/proofs/ckad-0.1-ckad-overview.json';
    const lessonBytes = Buffer.from('---\ntitle: CKAD 0.1\n---\nLesson body\n');
    const dir = mkdtempSync(join(tmpdir(), 'public-status-compact-'));
    try {
      const writeProof = (page = `src/content/docs/${lessonPath}`, sha = digest(lessonBytes).slice(7)) => {
        const bytes = Buffer.from(JSON.stringify({
          schema: 'kubedojo-lab-proof/1', page, page_sha256: sha, blocks: [{ n: 1, run: 'required' }],
        }));
        mkdirSync(join(dir, 'scripts/labs/proofs'), { recursive: true });
        writeFileSync(join(dir, proofRel), bytes);
        return bytes;
      };
      const proofBytes = writeProof();
      const compact = (overrides: Record<string, unknown> = {}) => ({
        schema: 'kubedojo.source_acceptance.v2', schema_version: 2,
        page_digest: digest(lessonBytes), version_taught: 'Kubernetes 1.37',
        sources: ['https://kubernetes.io/docs/concepts/workloads/pods/'],
        author: { model: 'gpt-6.3-astra', family: 'openai' },
        checks: [
          { model: 'gpt-6.3-astra', checked: 'Drafted lesson.' },
          { model: 'gemini-4-neon-high', checked: 'Fresh reader verified all facts.' },
        ],
        faults: 'none', repairs: 'none',
        verification: {
          outcome: 'all_facts_verified', fresh_reader: true,
          reader: { model: 'gemini-4-neon-high', family: 'google' },
          evidence_ref: 'https://github.com/kube-dojo/kube-dojo.github.io/pull/1#issuecomment-1',
        },
        exercise: {
          status: 'pass',
          run_url: 'https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/1000001/job/2000001',
          proof_path: proofRel, proof_sha256: digest(proofBytes), result: 'All blocks passed.',
        },
        ...overrides,
      });
      const row = (sa: Record<string, unknown>, lab = 'pass', p = lessonPath, bytes = lessonBytes): PageReview => ({
        path: p, page_digest: digest(bytes), disposition: 'retain', acceptance_refs: ['lead:accepted'],
        independent_statuses: { ...layers, lab_execution: lab }, source_acceptance: sa,
      });

      // Valid compact v2 lesson passes without any citation seed (both lab=pass and lab=not_applicable).
      expect(isAccepted([row(compact())], lessonPath, lessonBytes, null, [], dir)).toBe(true);
      const naRow = row(compact({ exercise: { status: 'not_applicable', justification: 'No runnable commands.' } }), 'not_applicable');
      expect(isAccepted([naRow], lessonPath, lessonBytes, null, [], dir)).toBe(true);

      // Adverse cases: stale page, non-lesson scope, same-family/spoofed reader, incomplete outcome, unrepaired faults,
      // bad source, mismatched lab status, missing/tampered/wrong-page proof all fail closed.
      expect(isAccepted([row(compact())], lessonPath, Buffer.from('edited'), null, [], dir)).toBe(false);
      expect(isAccepted([row(compact({ exercise: { status: 'not_applicable', justification: 'Hub.' } }), 'not_applicable', 'k8s/ckad/index.md')], 'k8s/ckad/index.md', lessonBytes, null, [], dir)).toBe(false);
      expect(isAccepted([row(compact({ exercise: { status: 'not_applicable', justification: 'UK.' } }), 'not_applicable', `uk/${lessonPath}`)], `uk/${lessonPath}`, lessonBytes, null, [], dir)).toBe(false);
      expect(isAccepted([row(compact({
        checks: [{ model: 'gpt-6.3-astra', checked: 'Draft.' }, { model: 'gpt-6.2-sol', checked: 'Read.' }],
        verification: { outcome: 'all_facts_verified', fresh_reader: true, reader: { model: 'gpt-6.2-sol', family: 'openai' }, evidence_ref: 'https://github.com/kube-dojo/kube-dojo.github.io/pull/1#issuecomment-1' },
      }))], lessonPath, lessonBytes, null, [], dir)).toBe(false);
      expect(isAccepted([row(compact({ verification: { outcome: 'partial', fresh_reader: true, reader: { model: 'gemini-4-neon-high', family: 'google' }, evidence_ref: 'https://github.com/kube-dojo/kube-dojo.github.io/pull/1#issuecomment-1' } }))], lessonPath, lessonBytes, null, [], dir)).toBe(false);
      expect(isAccepted([row(compact({ faults: ['Bad flag'], repairs: 'none' }))], lessonPath, lessonBytes, null, [], dir)).toBe(false);
      expect(isAccepted([row(compact({ sources: ['https://en.wikipedia.org/wiki/Kubernetes'] }))], lessonPath, lessonBytes, null, [], dir)).toBe(false);
      expect(isAccepted([row(compact(), 'not_applicable')], lessonPath, lessonBytes, null, [], dir)).toBe(false);
      expect(isAccepted([row(compact())], lessonPath, lessonBytes, null, [], join(dir, 'missing'))).toBe(false);

      // Tampering proof bytes or pointing proof at another lesson fails closed.
      writeFileSync(join(dir, proofRel), Buffer.concat([proofBytes, Buffer.from(' ')]));
      expect(isAccepted([row(compact())], lessonPath, lessonBytes, null, [], dir)).toBe(false);
      const wrongPageProof = writeProof('src/content/docs/k8s/ckad/part0-environment/module-0.2-other.md');
      expect(isAccepted([row(compact({ exercise: { ...compact().exercise as Record<string, unknown>, proof_sha256: digest(wrongPageProof) } }))], lessonPath, lessonBytes, null, [], dir)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
