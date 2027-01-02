import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import head from '../../src/components/Head.astro?raw';

const customCss = readFileSync(resolve(import.meta.dirname, '../../src/css/custom.css'), 'utf8');

afterEach(() => {
  vi.restoreAllMocks();
  document.documentElement.className = '';
});

describe('offscreen lesson content containment', () => {
  it('does not toggle a root .kd-parsing class on window load (which forces a full-page style+layout spike)', () => {
    const template = head.split(/^---$/m)[2] ?? '';
    const container = document.createElement('div');
    container.innerHTML = template;

    vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading');
    vi.stubGlobal('matchMedia', () => ({ matches: true }));

    for (const script of container.querySelectorAll('script')) {
      if (script.hasAttribute('is:inline') && !script.src) {
        new Function(script.textContent || '')();
      }
    }

    expect(document.documentElement.classList.contains('kd-parsing')).toBe(false);
    window.dispatchEvent(new Event('load'));
    expect(document.documentElement.classList.contains('kd-parsing')).toBe(false);
  });

  it('applies screen-only content-visibility: auto to offscreen markdown blocks without .kd-parsing gating', () => {
    expect(customCss).not.toContain('.kd-parsing');
    expect(customCss).toMatch(/@media\s+screen[\s\S]*\.sl-markdown-content\s*>\s*:nth-child\(n\+\d+\)[\s\S]*content-visibility:\s*auto/);
    expect(customCss).toMatch(/contain-intrinsic-block-size:\s*auto\s+\d/);
  });
});
