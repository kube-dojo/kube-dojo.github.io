import { afterEach, describe, expect, it, vi } from 'vitest';
import head from '../../src/components/Head.astro?raw';
import { initDeferredLayout } from '../../src/scripts/deferred-layout';

function runHeadInlineScripts() {
  const template = head.split(/^---$/m)[2] ?? '';
  const container = document.createElement('div');
  container.innerHTML = template;
  for (const script of container.querySelectorAll('script')) {
    if (script.hasAttribute('is:inline') && !script.src) {
      new Function(script.textContent || '')();
    }
  }
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.documentElement.className = '';
  document.body.innerHTML = '';
  window.location.hash = '';
});

describe('deferred offscreen lesson layout', () => {
  it('enables kd-defer-layout only on fresh top-of-page navigations and does not drop it synchronously on load', () => {
    vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type: 'navigate' } as PerformanceNavigationTiming]);
    runHeadInlineScripts();
    expect(document.documentElement.classList.contains('kd-defer-layout')).toBe(true);
    expect(document.documentElement.classList.contains('kd-parsing')).toBe(false);

    // Must not clear synchronously on window.load (the old .kd-parsing load-time spike).
    window.dispatchEvent(new Event('load'));
    expect(document.documentElement.classList.contains('kd-defer-layout')).toBe(true);
  });

  it('skips kd-defer-layout on fragment links, reloads, and back_forward navigations', () => {
    vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type: 'reload' } as PerformanceNavigationTiming]);
    runHeadInlineScripts();
    expect(document.documentElement.classList.contains('kd-defer-layout')).toBe(false);

    vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type: 'back_forward' } as PerformanceNavigationTiming]);
    runHeadInlineScripts();
    expect(document.documentElement.classList.contains('kd-defer-layout')).toBe(false);

    vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type: 'navigate' } as PerformanceNavigationTiming]);
    window.location.hash = '#task-5';
    runHeadInlineScripts();
    expect(document.documentElement.classList.contains('kd-defer-layout')).toBe(false);
  });

  it('reveals full layout synchronously on capture-phase click of a same-page anchor link before default navigation', () => {
    document.documentElement.classList.add('kd-defer-layout');
    document.body.innerHTML = '<nav><a id="jump" href="#task-5">Task 5</a></nav>';

    const cleanup = initDeferredLayout(1000);
    let classDuringBubble: boolean | null = null;
    const link = document.getElementById('jump') as HTMLAnchorElement;
    link.addEventListener('click', (event) => {
      event.preventDefault();
      classDuringBubble = document.documentElement.classList.contains('kd-defer-layout');
    });

    link.click();
    expect(classDuringBubble).toBe(false);
    expect(document.documentElement.classList.contains('kd-defer-layout')).toBe(false);
    cleanup();
  });

  it('reveals once on scroll and adjusts scrollY once to keep the visible anchor stationary', () => {
    document.documentElement.classList.add('kd-defer-layout');
    document.body.innerHTML = `
      <header></header>
      <div class="sl-markdown-content">
        <p id="above">Above</p>
        <div id="visible">Task 5</div>
      </div>
    `;
    const above = document.getElementById('above')!;
    const visible = document.getElementById('visible')!;

    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(2000);
    const scrollBySpy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const deferred = document.documentElement.classList.contains('kd-defer-layout');
      if (this.tagName === 'HEADER') return { top: 0, bottom: 56, height: 56 } as DOMRect;
      if (this === above) return { top: -200, bottom: -100, height: 100 } as DOMRect;
      if (this === visible) {
        const top = deferred ? 120 : 120 + 480;
        return { top, bottom: top + 40, height: 40 } as DOMRect;
      }
      return { top: 0, bottom: 0, height: 0 } as DOMRect;
    });

    const cleanup = initDeferredLayout(1000);
    window.dispatchEvent(new Event('scroll'));

    expect(document.documentElement.classList.contains('kd-defer-layout')).toBe(false);
    expect(scrollBySpy).toHaveBeenCalledTimes(1);
    expect(scrollBySpy).toHaveBeenCalledWith({ top: 480, left: 0, behavior: 'instant' });

    // Listeners are torn down after the single reveal: further scrolls never touch scrollBy.
    window.dispatchEvent(new Event('scroll'));
    window.dispatchEvent(new Event('resize'));
    expect(scrollBySpy).toHaveBeenCalledTimes(1);
    cleanup();
  });

  it('reveals automatically after window load settles', () => {
    vi.useFakeTimers();
    document.documentElement.classList.add('kd-defer-layout');
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');

    const cleanup = initDeferredLayout(1000);
    window.dispatchEvent(new Event('load'));
    expect(document.documentElement.classList.contains('kd-defer-layout')).toBe(true);

    vi.advanceTimersByTime(1000);
    expect(document.documentElement.classList.contains('kd-defer-layout')).toBe(false);
    cleanup();
  });
});
