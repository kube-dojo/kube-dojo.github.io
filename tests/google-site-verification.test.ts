// @vitest-environment node
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import config, { hasSiteVerificationMeta } from '../astro.config.mjs';

const TOKEN = '6k4x4JikPHSL3eiMTEwmg3ZB6lOTKvwTYMdACIenZpU';
const VALID_HEAD = `<meta name="google-site-verification" content="${TOKEN}">`;
const CHECK_PAGES = ['index.html', 'uk/index.html', 'prerequisites/index.html'];

function htmlPage(headContent: string, bodyContent = ''): string {
  return `<!doctype html><html><head>${headContent}</head><body>${bodyContent}</body></html>`;
}

function getVerificationHook() {
  const integration = config.integrations.find(
    (item) => item && typeof item === 'object' && 'name' in item && item.name === 'kubedojo-google-site-verification-check',
  );
  if (!integration || !('hooks' in integration) || !integration.hooks['astro:build:done']) {
    throw new Error('Missing kubedojo-google-site-verification-check astro:build:done hook');
  }
  return integration.hooks['astro:build:done'];
}

function withBuiltDir(pages: Record<string, string>, fn: (dir: URL) => void): void {
  const root = mkdtempSync(resolve(tmpdir(), 'gsc-verify-'));
  try {
    for (const [rel, content] of Object.entries(pages)) {
      const fullPath = resolve(root, rel);
      mkdirSync(dirname(fullPath), { recursive: true });
      writeFileSync(fullPath, content, 'utf8');
    }
    fn(pathToFileURL(`${root}/`));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe('Google Search Console verification build check', () => {
  it('accepts valid meta elements regardless of attribute order, quotes, or self-closing slash (defect class: false failure on valid HTML meta formatting)', () => {
    expect(hasSiteVerificationMeta(htmlPage(`<meta name="google-site-verification" content="${TOKEN}" />`))).toBe(true);
    expect(hasSiteVerificationMeta(htmlPage(`<meta content='${TOKEN}' name='google-site-verification'>`))).toBe(true);
    expect(hasSiteVerificationMeta(htmlPage(`<meta NAME="GOOGLE-SITE-VERIFICATION" CONTENT="${TOKEN}">`))).toBe(true);
    expect(hasSiteVerificationMeta(htmlPage(`<meta data-x="</head>">${VALID_HEAD}`))).toBe(true);
  });

  it('rejects missing, altered, commented-out, body-only, script-embedded, template-inert, and non-matching attributes (defect class: false pass when built head lacks the verification meta element)', () => {
    expect(hasSiteVerificationMeta(htmlPage(''))).toBe(false);
    expect(hasSiteVerificationMeta(htmlPage('<meta name="google-site-verification" content="wrong">'))).toBe(false);
    expect(hasSiteVerificationMeta(htmlPage(`<!-- ${VALID_HEAD} -->`))).toBe(false);
    expect(hasSiteVerificationMeta(htmlPage('', VALID_HEAD))).toBe(false);
    expect(hasSiteVerificationMeta(htmlPage(`<script>const x = '${VALID_HEAD}';</script\t\n bar>`))).toBe(false);
    expect(hasSiteVerificationMeta(htmlPage(`<style>/* ${VALID_HEAD} */</style>`))).toBe(false);
    expect(hasSiteVerificationMeta(htmlPage(`<template>${VALID_HEAD}</template>`))).toBe(false);
    expect(hasSiteVerificationMeta(htmlPage(`<meta data-name="google-site-verification" content="${TOKEN}">`))).toBe(false);
    expect(hasSiteVerificationMeta(htmlPage(`<meta -name="google-site-verification" content="${TOKEN}">`))).toBe(false);
    expect(hasSiteVerificationMeta(htmlPage(`<meta name="google-site-verification" data-content="${TOKEN}">`))).toBe(false);
    expect(hasSiteVerificationMeta(htmlPage(`<meta data-note='name="google-site-verification" content="${TOKEN}"'>`))).toBe(false);
    expect(hasSiteVerificationMeta(htmlPage(`<meta name="other" name="google-site-verification" content="${TOKEN}">`))).toBe(false);
  });

  it('fails the astro:build:done hook if any checked built page loses or comments out the verification tag (defect class: silent omission on built homepage or Starlight page)', () => {
    const hook = getVerificationHook();
    const validPages = Object.fromEntries(CHECK_PAGES.map((page) => [page, htmlPage(VALID_HEAD)]));

    withBuiltDir(validPages, (dir) => {
      expect(() => hook({ dir } as never)).not.toThrow();
    });

    for (const page of CHECK_PAGES) {
      withBuiltDir({ ...validPages, [page]: htmlPage(`<!-- ${VALID_HEAD} -->`) }, (dir) => {
        expect(() => hook({ dir } as never), `expected failure when ${page} comments out meta`).toThrow(
          new RegExp(`Missing google-site-verification meta tag in built <head> of ${page}`),
        );
      });
    }
  });
});
