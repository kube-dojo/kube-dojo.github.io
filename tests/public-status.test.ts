import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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
});
