function decodeHashId(hash: string): string | null {
  if (!hash || hash.length < 2) return null;
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return hash.slice(1);
  }
}

interface TocTarget {
  link: HTMLAnchorElement;
  target: HTMLElement;
}

/**
 * Lightweight replacement for Starlight's built-in <starlight-toc>.
 *
 * Starlight's default script runs `:not(:has(h1#_top,:where(h2,h3)[id]))` across
 * every sibling block of `<main>` twice (desktop + mobile) and observes hundreds
 * of blocks at load time, adding 200-380 ms on long lessons on a phone.
 *
 * Instead, look up only the TOC's own link targets via `document.getElementById`
 * (O(1) per heading, also matching cards like `.kd-warstory[id]` created by
 * content-enhancer), skip layout reads at initial top-of-page load, and update
 * on passive `scroll` / `hashchange` only for the currently visible TOC element.
 */
export class StarlightTOC extends HTMLElement {
  protected _current: HTMLAnchorElement | null = null;
  private _links: HTMLAnchorElement[] = [];
  private _targets: TocTarget[] | null = null;
  private _raf = 0;
  private _abort: AbortController | null = null;

  get current(): HTMLAnchorElement | null {
    return this._current;
  }

  set current(link: HTMLAnchorElement | null) {
    if (!link || link === this._current) return;
    if (this._current) this._current.removeAttribute('aria-current');
    link.setAttribute('aria-current', 'true');
    this._current = link;
  }

  connectedCallback(): void {
    if (this.querySelector('a')) {
      this.setup();
    } else {
      queueMicrotask(() => {
        if (this.isConnected) this.setup();
      });
    }
  }

  disconnectedCallback(): void {
    this._abort?.abort();
    this._abort = null;
    if (this._raf) {
      window.cancelAnimationFrame(this._raf);
      this._raf = 0;
    }
  }

  protected setup(): void {
    this._abort?.abort();
    this._abort = new AbortController();
    const { signal } = this._abort;

    this._links = [...this.querySelectorAll<HTMLAnchorElement>('a')];
    this._current = this.querySelector<HTMLAnchorElement>('a[aria-current="true"]');
    this._targets = null;

    if (!this._current && this._links[0]) {
      this.current = this._links[0];
    }

    const scheduleUpdate = () => {
      if (this._raf) return;
      this._raf = window.requestAnimationFrame(() => {
        this._raf = 0;
        this.updateFromScroll();
      });
    };

    const onHashChange = () => {
      const hash = window.location.hash;
      const match = hash ? this._links.find((link) => link.hash === hash) : undefined;
      if (match) {
        this.current = match;
      } else {
        scheduleUpdate();
      }
    };

    window.addEventListener('scroll', scheduleUpdate, { passive: true, signal });
    window.addEventListener('hashchange', onHashChange, { passive: true, signal });
    window.addEventListener('resize', scheduleUpdate, { passive: true, signal });

    if (window.location.hash) {
      onHashChange();
    } else if (window.scrollY > 0) {
      scheduleUpdate();
    }
  }

  protected isVisible(): boolean {
    const nav = this.querySelector('nav');
    if (!nav) return false;
    if (typeof nav.checkVisibility === 'function') return nav.checkVisibility();
    return true;
  }

  private resolveTargets(): TocTarget[] {
    if (this._targets && this._targets.every((item) => item.target.isConnected)) {
      return this._targets;
    }
    const resolved: TocTarget[] = [];
    for (const link of this._links) {
      const id = decodeHashId(link.hash);
      const target = id ? document.getElementById(id) : null;
      if (target) resolved.push({ link, target });
    }
    this._targets = resolved;
    return resolved;
  }

  private updateFromScroll(): void {
    if (!this.isVisible()) return;
    const targets = this.resolveTargets();
    if (!targets.length) return;

    const headerHeight = document.querySelector('header')?.getBoundingClientRect().height || 0;
    const summaryHeight = this.querySelector('summary')?.getBoundingClientRect().height || 0;
    const offset = headerHeight + summaryHeight + 48;

    let active = targets[0];
    for (const item of targets) {
      if (item.target.getBoundingClientRect().top <= offset) {
        active = item;
      } else {
        break;
      }
    }
    this.current = active.link;
  }
}

export class MobileStarlightTOC extends StarlightTOC {
  private _menuAbort: AbortController | null = null;

  override get current(): HTMLAnchorElement | null {
    return super.current;
  }

  override set current(link: HTMLAnchorElement | null) {
    super.current = link;
    if (!link) return;
    const display = this.querySelector<HTMLSpanElement>('.display-current');
    if (display) display.textContent = link.textContent;
  }

  protected override setup(): void {
    super.setup();
    this._menuAbort?.abort();
    this._menuAbort = new AbortController();
    const { signal } = this._menuAbort;

    const details = this.querySelector('details');
    if (!details) return;

    const closeToC = () => {
      details.open = false;
    };

    details.querySelectorAll('a').forEach((anchor) => {
      anchor.addEventListener('click', closeToC, { signal });
    });

    window.addEventListener(
      'click',
      (event) => {
        if (event.target instanceof Node && !details.contains(event.target)) closeToC();
      },
      { signal },
    );

    window.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape' && details.open) {
          const hasFocus = details.contains(document.activeElement);
          closeToC();
          if (hasFocus) details.querySelector<HTMLElement>('summary')?.focus();
        }
      },
      { signal },
    );
  }

  override disconnectedCallback(): void {
    this._menuAbort?.abort();
    this._menuAbort = null;
    super.disconnectedCallback();
  }
}

export function registerTocElements(): void {
  if (typeof customElements === 'undefined') return;
  if (!customElements.get('starlight-toc')) {
    customElements.define('starlight-toc', StarlightTOC);
  }
  if (!customElements.get('mobile-starlight-toc')) {
    customElements.define('mobile-starlight-toc', MobileStarlightTOC);
  }
}

registerTocElements();
