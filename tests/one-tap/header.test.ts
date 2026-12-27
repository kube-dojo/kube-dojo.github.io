import { expect, it } from 'vitest';
import header from '../../src/components/Header.astro?raw';

it('does not lose the first Menu click while the rest of the lesson is still parsing', () => {
  // Use the real controls, omitting the Astro frontmatter and child components.
  const template = header.split(/^---$/m)[2];
  const controls = template.slice(template.indexOf('<button'), template.indexOf('<style>'));
  document.body.innerHTML = '<div class="kd-header-shell"><div><div>' + controls;

  // Only classic inline scripts after the controls have run at this point.
  // Astro bundles ordinary <script> tags as deferred modules.
  for (const script of document.body.querySelectorAll('script')) {
    if (script.hasAttribute('is:inline') && !script.type && !script.src) new Function(script.textContent!)();
  }

  const toggle = document.querySelector('button')!;
  const panel = document.getElementById(toggle.getAttribute('aria-controls')!)!;
  toggle.click();
  expect(panel.hidden).toBe(false);
  expect(toggle.getAttribute('aria-expanded')).toBe('true');
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  expect(panel.hidden).toBe(true);
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(toggle);
});
