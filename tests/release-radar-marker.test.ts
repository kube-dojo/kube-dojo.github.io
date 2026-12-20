// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { afterEach, describe, expect, it } from 'vitest';
import { stringify } from 'yaml';
import { loadKubernetesVersionMarkers, remarkExamVersion } from '../scripts/quality/exam-version-marker.mjs';

const scratch: string[] = [];
afterEach(() => {
  for (const dir of scratch.splice(0)) rmSync(dir, { recursive: true });
});

function pinFile(supportedMinors: unknown[]) {
  const dir = mkdtempSync(join(tmpdir(), 'radar-marker-test-'));
  scratch.push(dir);
  const file = join(dir, 'kubernetes.yaml');
  writeFileSync(file, stringify({
    exam_pin: { exams: { cka: { kubernetes_minor: '1.29' } } },
    latest_stable_track: { supported_minors: supportedMinors },
  }));
  return file;
}

describe('Release Radar version marker', () => {
  it('renders the numerically newest supported minor even when the pin is unordered', async () => {
    const options = loadKubernetesVersionMarkers(pinFile(['1.9', '1.10', '1.8']));
    const processor = await createMarkdownProcessor({ remarkPlugins: [[remarkExamVersion, options]] });
    const result = await processor.render('Coverage {{kubernetes-latest-stable}}. Exam {{exam-version cka}}.');
    expect(result.code).toContain('Coverage 1.10. Exam 1.29.');
  });

  it('rejects a missing or unquoted supported minor before it can render false coverage', () => {
    for (const invalid of [[], [1.38]]) {
      expect(() => loadKubernetesVersionMarkers(pinFile(invalid))).toThrow(/latest_stable_track\.supported_minors/);
    }
  });
});
