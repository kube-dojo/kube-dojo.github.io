import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VERIFICATION_NAME = 'google-site-verification';
const VERIFICATION_TOKEN = '6k4x4JikPHSL3eiMTEwmg3ZB6lOTKvwTYMdACIenZpU';
const EXPECTED_META_TAG = `<meta name="${VERIFICATION_NAME}" content="${VERIFICATION_TOKEN}" />`;

function extractBlock(source: string, openMarker: string, closeMarker: string): string {
  const start = source.indexOf(openMarker);
  expect(start, `missing ${openMarker}`).toBeGreaterThan(-1);
  const end = source.indexOf(closeMarker, start + openMarker.length);
  expect(end, `missing ${closeMarker} after ${openMarker}`).toBeGreaterThan(-1);
  return source.slice(start, end + closeMarker.length);
}

describe('Google Search Console site verification', () => {
  it('includes the exact verification meta tag in Homepage.astro <head> (defect class: missing or altered verification meta tag on custom homepage layout)', () => {
    const homepage = readFileSync(resolve(repoRoot, 'src/layouts/Homepage.astro'), 'utf8');
    const head = extractBlock(homepage, '<head>', '</head>');
    expect(head).toContain(EXPECTED_META_TAG);
  });

  it('includes the exact verification meta tag in astro.config.mjs Starlight head config (defect class: missing or altered verification meta tag on Starlight pages)', () => {
    const config = readFileSync(resolve(repoRoot, 'astro.config.mjs'), 'utf8');
    const starlightIdx = config.indexOf('starlight({');
    expect(starlightIdx, 'missing starlight({').toBeGreaterThan(-1);
    const headStart = config.indexOf('head: [', starlightIdx);
    expect(headStart, 'missing Starlight head: [').toBeGreaterThan(-1);
    const headEnd = config.indexOf('],', headStart);
    expect(headEnd, 'missing closing ], for Starlight head').toBeGreaterThan(-1);
    const headConfig = config.slice(headStart, headEnd + 2);
    expect(headConfig).toMatch(
      new RegExp(
        `\\{\\s*tag:\\s*'meta',\\s*attrs:\\s*\\{[^}]*name:\\s*'${VERIFICATION_NAME}',[^}]*content:\\s*'${VERIFICATION_TOKEN}',?[^}]*\\},?\\s*\\}`,
      ),
    );
  });
});
