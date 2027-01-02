import { afterEach, describe, expect, it, vi } from 'vitest';
import { registerTocElements } from '../../src/scripts/toc';

function mountLessonPage() {
  document.body.innerHTML = `
    <header style="height: 56px"></header>
    <starlight-toc data-min-h="2" data-max-h="3">
      <nav aria-labelledby="starlight__on-this-page">
        <h2 id="starlight__on-this-page">On this page</h2>
        <ul>
          <li><a href="#_top"><span>Overview</span></a></li>
          <li><a href="#section-1"><span>Section 1</span></a></li>
          <li><a href="#war-story"><span>War Story</span></a></li>
          <li><a href="#section-2"><span>Section 2</span></a></li>
        </ul>
      </nav>
    </starlight-toc>
    <mobile-starlight-toc data-min-h="2" data-max-h="3">
      <nav aria-labelledby="starlight__on-this-page--mobile">
        <details id="starlight__mobile-toc">
          <summary id="starlight__on-this-page--mobile"><span class="toggle">On this page</span><span class="display-current"></span></summary>
          <div class="dropdown">
            <ul class="isMobile">
              <li><a href="#_top"><span>Overview</span></a></li>
              <li><a href="#section-1"><span>Section 1</span></a></li>
              <li><a href="#war-story"><span>War Story</span></a></li>
              <li><a href="#section-2"><span>Section 2</span></a></li>
            </ul>
          </div>
        </details>
      </nav>
    </mobile-starlight-toc>
    <main>
      <h1 id="_top">Lesson</h1>
      <div class="sl-markdown-content">
        <h2 id="section-1">Section 1</h2>
        <div class="expressive-code"><pre><code>echo 1</code></pre></div>
        <div class="kd-warstory" id="war-story"><div class="kd-warstory-header">War Story</div></div>
        <h2 id="section-2">Section 2</h2>
        <p>Bottom content</p>
      </div>
    </main>
  `;
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
  window.location.hash = '';
});

describe('table of contents performance and behavior', () => {
  it('initializes at top of page with zero :has() queries and zero layout reads, then updates on scroll and hashchange', async () => {
    const qsaSpy = vi.spyOn(document, 'querySelectorAll');
    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect');

    registerTocElements();
    mountLessonPage();
    await Promise.resolve();

    const selectors = qsaSpy.mock.calls.map(([sel]) => String(sel));
    expect(selectors.filter((sel) => sel.includes(':has('))).toEqual([]);
    expect(rectSpy).not.toHaveBeenCalled();

    const desktop = document.querySelector('starlight-toc')!;
    const mobile = document.querySelector('mobile-starlight-toc')!;
    expect(desktop.querySelector('a[aria-current="true"]')?.getAttribute('href')).toBe('#_top');
    expect(mobile.querySelector('a[aria-current="true"]')?.getAttribute('href')).toBe('#_top');
    expect(mobile.querySelector('.display-current')?.textContent).toBe('Overview');

    // Simulate scrolling so #war-story (a non-heading card created by content-enhancer) is at the top.
    const tops: Record<string, number> = {
      _top: -800,
      'section-1': -400,
      'war-story': 80,
      'section-2': 500,
    };
    rectSpy.mockImplementation(function (this: HTMLElement) {
      const top = this.tagName === 'HEADER' ? 0 : (tops[this.id] ?? 0);
      const height = this.tagName === 'HEADER' ? 56 : 32;
      return { top, bottom: top + height, left: 0, right: 390, width: 390, height, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    });

    const rafCallbacks: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });

    window.dispatchEvent(new Event('scroll'));
    while (rafCallbacks.length) rafCallbacks.shift()!(0);

    expect(desktop.querySelector('a[aria-current="true"]')?.getAttribute('href')).toBe('#war-story');
    expect(mobile.querySelector('a[aria-current="true"]')?.getAttribute('href')).toBe('#war-story');
    expect(mobile.querySelector('.display-current')?.textContent).toBe('War Story');

    // Hash navigation to a bottom heading highlights it immediately.
    window.location.hash = '#section-2';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    while (rafCallbacks.length) rafCallbacks.shift()!(0);
    expect(desktop.querySelector('a[aria-current="true"]')?.getAttribute('href')).toBe('#section-2');
    expect(mobile.querySelector('.display-current')?.textContent).toBe('Section 2');
  });

  it('closes the mobile TOC dropdown on link click, outside click, and Escape with focus restored', async () => {
    registerTocElements();
    mountLessonPage();
    await Promise.resolve();

    const details = document.querySelector<HTMLDetailsElement>('#starlight__mobile-toc')!;
    const summary = details.querySelector<HTMLElement>('summary')!;
    const link = details.querySelector<HTMLAnchorElement>('a[href="#section-1"]')!;

    // Link click closes dropdown
    details.open = true;
    link.click();
    expect(details.open).toBe(false);

    // Outside click closes dropdown
    details.open = true;
    document.querySelector('main')!.click();
    expect(details.open).toBe(false);

    // Escape closes dropdown and returns focus to summary when focus was inside
    details.open = true;
    link.focus();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(details.open).toBe(false);
    expect(document.activeElement).toBe(summary);
  });

  it('refreshes a newly visible TOC on window resize before any further scroll', async () => {
    registerTocElements();
    mountLessonPage();
    await Promise.resolve();

    const desktop = document.querySelector('starlight-toc')!;
    const mobile = document.querySelector('mobile-starlight-toc')!;
    const desktopNav = desktop.querySelector('nav')!;
    const mobileNav = mobile.querySelector('nav')!;

    let desktopVisible = false;
    (desktopNav as HTMLElement & { checkVisibility: () => boolean }).checkVisibility = () => desktopVisible;
    (mobileNav as HTMLElement & { checkVisibility: () => boolean }).checkVisibility = () => !desktopVisible;

    const tops: Record<string, number> = {
      _top: -1200,
      'section-1': -600,
      'war-story': -200,
      'section-2': 80,
    };
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const top = this.tagName === 'HEADER' ? 0 : (tops[this.id] ?? 0);
      const height = this.tagName === 'HEADER' ? 56 : 32;
      return { top, bottom: top + height, left: 0, right: 390, width: 390, height, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    });

    const rafCallbacks: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });

    // Scroll while on mobile: mobile TOC updates, hidden desktop TOC stays stale on Overview.
    window.dispatchEvent(new Event('scroll'));
    while (rafCallbacks.length) rafCallbacks.shift()!(0);
    expect(mobile.querySelector('a[aria-current="true"]')?.getAttribute('href')).toBe('#section-2');
    expect(desktop.querySelector('a[aria-current="true"]')?.getAttribute('href')).toBe('#_top');

    // Widen across the breakpoint without scrolling: desktop TOC must catch up immediately.
    desktopVisible = true;
    window.dispatchEvent(new Event('resize'));
    while (rafCallbacks.length) rafCallbacks.shift()!(0);
    expect(desktop.querySelector('a[aria-current="true"]')?.getAttribute('href')).toBe('#section-2');
  });
});
