import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// The colours of the design preview against the table in docs/design/design.md §4.
const read = (path: string) => readFileSync(resolve(import.meta.dirname, '..', path), 'utf8');
type Palette = Record<string, string>;

const SELECTORS = {
  'Atlas Light': ':root',
  'Atlas Dark': ":root[data-theme='dark']",
  'Isles Light': ":root[data-mode='isles']",
  'Isles Dark': ":root[data-mode='isles'][data-theme='dark']",
};
const css = read('src/design-preview/tokens.css');
const styled = Object.fromEntries(Object.entries(SELECTORS).map(([name, selector]) => {
  const start = css.indexOf(`\n${selector} {\n`);
  const block = css.slice(start, css.indexOf('\n}', start));
  return [name, Object.fromEntries([...block.matchAll(/(--[\w-]+): (#[0-9a-f]{6});/g)].map(([, token, value]) => [token, value]))];
})) as Record<string, Palette>;

/** The design's table: one row holds one token, or several divided by slashes, for the four palettes. */
const design: Record<string, Palette> = Object.fromEntries(Object.keys(SELECTORS).map((name) => [name, {}]));
const table = read('docs/design/design.md').split('## 4.')[1].split('### Verified')[0];
for (const line of table.split('\n').filter((row) => row.startsWith('| `--'))) {
  const [tokens, ...values] = line.split('|').slice(1, 6).map((cell) => [...cell.matchAll(/`([^`]+)`/g)].map(([, code]) => code));
  Object.values(design).forEach((palette, column) => tokens.forEach((token, index) => { palette[token] = values[column][index]; }));
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(one: string, two: string) {
  const [dark, light] = [luminance(one), luminance(two)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

describe.each(Object.keys(SELECTORS))('%s', (name) => {
  const palette = styled[name];
  const tooLow = (pairs: [string, string][], least: number) => pairs
    .map(([front, back]) => ({ pair: `${front} on ${back}`, ratio: contrast(palette[front], palette[back]) }))
    .filter(({ ratio }) => !(ratio >= least));
  const onPages = (fronts: string[]) => fronts.flatMap((front) => ['--paper', '--panel', '--soft'].map((back): [string, string] => [front, back]));

  it('has the approved colours (defect class: a palette that drifts from the approved design)', () => {
    expect(Object.keys(palette)).toHaveLength(21);
    expect(palette).toEqual(design[name]);
  });

  it('keeps text at 4.5:1 or more (defect class: text that is hard to read)', () => {
    expect(tooLow([
      ...onPages(['--ink', '--sub', '--muted', '--blue', '--deep']),
      ['--on-fill', '--blue'], ['--on-fill', '--deep'],
      ['--ok-fg', '--ok-bg'], ['--prog-fg', '--prog-bg'], ['--warn-fg', '--warn-bg'],
    ], 4.5)).toEqual([]);
  });

  it('keeps borders and the focus ring at 3:1 or more (defect class: a control or a focus nobody sees)', () => {
    expect(tooLow([
      ...onPages(['--line', '--focus', '--chart-frame']),
      ['--ok-bd', '--ok-bg'], ['--prog-bd', '--prog-bg'], ['--warn-bd', '--warn-bg'],
    ], 3)).toEqual([]);
  });
});
