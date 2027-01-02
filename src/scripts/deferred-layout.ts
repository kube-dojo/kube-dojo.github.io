const DEFER_CLASS = 'kd-defer-layout';
const POST_LOAD_REVEAL_MS = 1000;

function decodeHashId(hash: string): string | null {
  if (!hash || hash.length < 2) return null;
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return hash.slice(1);
  }
}

function getTopInset(): number {
  const header = document.querySelector('header')?.getBoundingClientRect().height || 0;
  const mobileToc = document.querySelector('mobile-starlight-toc nav');
  const mobileTocHeight =
    mobileToc && (typeof mobileToc.checkVisibility !== 'function' || mobileToc.checkVisibility())
      ? mobileToc.getBoundingClientRect().height
      : 0;
  return header + mobileTocHeight;
}

function findViewportAnchor(topInset: number): { element: Element; top: number } | null {
  const container = document.querySelector('.sl-markdown-content');
  if (!container) return null;
  const children = container.children;
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    const rect = child.getBoundingClientRect();
    if (rect.height > 0 && rect.bottom > topInset) {
      return { element: child, top: rect.top };
    }
  }
  const last = children[children.length - 1];
  return last ? { element: last, top: last.getBoundingClientRect().top } : null;
}

function isSamePageHashLink(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  const link = target.closest('a[href]');
  if (!(link instanceof HTMLAnchorElement) || !link.hash) return false;
  return link.origin === window.location.origin && link.pathname === window.location.pathname;
}

/**
 * One-shot reveal for `.kd-defer-layout` (added inline in Head.astro on fresh
 * top-of-page navigations so offscreen lesson blocks skip initial layout).
 *
 * Removes `.kd-defer-layout` at most once — synchronously before same-page anchor
 * clicks, on first scroll/resize/BFCache restore, or after load settles — and
 * aborts all listeners immediately afterward so native browser heights handle
 * every subsequent jump, reload, back navigation, find-in-page, and rotation.
 */
export function initDeferredLayout(postLoadDelayMs = POST_LOAD_REVEAL_MS): () => void {
  const root = document.documentElement;
  if (!root.classList.contains(DEFER_CLASS)) return () => {};

  const abort = new AbortController();
  const { signal } = abort;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const cleanup = () => {
    abort.abort();
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const reveal = (preserveScroll: boolean) => {
    if (!root.classList.contains(DEFER_CLASS)) {
      cleanup();
      return;
    }
    const anchor = preserveScroll && window.scrollY > 0 ? findViewportAnchor(getTopInset()) : null;
    root.classList.remove(DEFER_CLASS);
    cleanup();
    if (anchor) {
      const drift = anchor.element.getBoundingClientRect().top - anchor.top;
      if (Math.abs(drift) >= 1) {
        window.scrollBy({ top: drift, left: 0, behavior: 'instant' });
      }
    }
  };

  document.addEventListener(
    'click',
    (event) => {
      if (event.defaultPrevented) return;
      if (isSamePageHashLink(event.target)) {
        reveal(false);
      }
    },
    { capture: true, signal },
  );

  window.addEventListener(
    'hashchange',
    () => {
      if (!root.classList.contains(DEFER_CLASS)) return;
      reveal(false);
      const id = decodeHashId(window.location.hash);
      const target = id ? document.getElementById(id) : null;
      if (target) target.scrollIntoView({ behavior: 'instant' });
    },
    { signal },
  );

  window.addEventListener('scroll', () => reveal(true), { passive: true, signal });
  window.addEventListener('resize', () => reveal(true), { passive: true, signal });
  window.addEventListener(
    'pageshow',
    (event) => {
      if (event.persisted) reveal(true);
    },
    { signal },
  );

  const schedulePostLoad = () => {
    if (signal.aborted || timer !== null) return;
    timer = setTimeout(() => {
      timer = null;
      reveal(true);
    }, postLoadDelayMs);
  };

  if (document.readyState === 'complete') {
    schedulePostLoad();
  } else {
    window.addEventListener('load', schedulePostLoad, { once: true, signal });
  }

  return cleanup;
}

if (typeof document !== 'undefined') {
  initDeferredLayout();
}
