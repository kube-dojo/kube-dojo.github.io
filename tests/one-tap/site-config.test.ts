// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { design } from '../../astro.config.mjs';

const REPO = resolve(import.meta.dirname, '../..');

describe('one-second site wiring', () => {
  it('overrides Starlight TableOfContents and MobileTableOfContents so lessons avoid :has() DOM scans on load', () => {
    expect(design.components).toHaveProperty('TableOfContents');
    expect(design.components).toHaveProperty('MobileTableOfContents');
    const desktopSrc = readFileSync(resolve(REPO, design.components.TableOfContents), 'utf8');
    const mobileSrc = readFileSync(resolve(REPO, design.components.MobileTableOfContents), 'utf8');
    expect(desktopSrc).not.toContain('components-internals/TableOfContents/starlight-toc');
    expect(mobileSrc).not.toContain('components-internals/TableOfContents/starlight-toc');
  });
});
