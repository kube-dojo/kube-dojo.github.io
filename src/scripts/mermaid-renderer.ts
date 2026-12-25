import mermaid from 'mermaid';

declare global {
  interface Window {
    __kdMermaid?: { refresh: () => void };
  }
}

const MERMAID_PRE_SELECTOR = 'pre[data-language="mermaid"]';
const state = {
  renderCount: 0,
  lastTheme: null as string | null,
};

function currentTheme(): 'light' | 'dark' {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

function getMermaidBlocks(root: ParentNode = document): HTMLPreElement[] {
  return Array.from(root.querySelectorAll(MERMAID_PRE_SELECTOR));
}

function getHost(pre: HTMLPreElement): HTMLElement {
  return (pre.closest('figure') || pre.closest('.expressive-code') || pre) as HTMLElement;
}

function getDiagramSource(pre: HTMLPreElement): string {
  // Expressive Code wraps each rendered line in `.ec-line` divs. We walk
  // those directly and join with `\n`. Earlier code used `pre.innerText`,
  // but `innerText` collapses lines that share a layout block — which
  // for tightly-packed diagrams (no blank-line separators between every
  // statement) produced one giant single-line string and broke parsing.
  const ecLines = pre.querySelectorAll('.ec-line');
  if (ecLines.length > 0) {
    return Array.from(ecLines)
      .map((line) => (line.textContent || '').replace(/\u00a0/g, ' '))
      .join('\n')
      .trim();
  }
  // Fallback for non-Expressive-Code rendered blocks.
  return (pre.innerText || pre.textContent || '').replace(/\u00a0/g, ' ').trim();
}

function prepareHost(pre: HTMLPreElement): HTMLElement | null {
  const host = getHost(pre);
  const source = getDiagramSource(pre);
  if (!source) return null;

  host.classList.add('kd-mermaid-host');
  host.dataset.mermaidState = 'loading';
  host.dataset.mermaidSource = source;

  let mount = host.querySelector('.kd-mermaid__mount') as HTMLDivElement | null;
  if (!mount) {
    mount = document.createElement('div');
    mount.className = 'kd-mermaid__mount';
    mount.setAttribute('aria-live', 'polite');
    pre.insertAdjacentElement('afterend', mount);
  }

  return host;
}

async function renderHost(host: HTMLElement): Promise<void> {
  const mount = host.querySelector('.kd-mermaid__mount') as HTMLDivElement | null;
  const source = host.dataset.mermaidSource;
  if (!mount || !source) return;

  host.dataset.mermaidState = 'loading';
  mount.replaceChildren();

  mermaid.initialize({
    startOnLoad: false,
    // Diagrams are author-trusted Markdown, not user input. Keep loose mode so
    // existing labels using <br>, <b>, and <i> render correctly.
    securityLevel: 'loose',
    theme: currentTheme() === 'light' ? 'default' : 'dark',
    layout: 'dagre',
    look: 'classic',
    themeVariables: {
      fontSize: '18px',
      // Git graphs use a separate, smaller label size than the general font.
      commitLabelFontSize: '15px',
      commitLabelColor: currentTheme() === 'light' ? '#111111' : '#ffffff',
      commitLabelBackground: currentTheme() === 'light' ? '#ffffff' : '#0f172a',
      // The default light palette uses pale fills for these mindmap sections.
      // The dark theme's own background of line labels, #585858, gives their text a contrast of 4.43 (#4956).
      ...(currentTheme() === 'light' ? { cScaleLabel0: '#111', cScaleLabel3: '#111' } : { edgeLabelBackground: '#505050' }),
    },
  });

  const renderId = `kd-mermaid-${++state.renderCount}`;
  try {
    if (mermaid.detectType(source) === 'timeline') {
      // Page text, not a status update: a live region would read the whole list aloud.
      mount.removeAttribute('aria-live');
      mount.replaceChildren(timelineElement(await parseTimeline(source)));
      host.dataset.mermaidState = 'ready';
      return;
    }
    const { svg, bindFunctions } = await mermaid.render(renderId, source);
    mount.innerHTML = svg;
    bindFunctions?.(mount);
    host.dataset.mermaidState = 'ready';
    attachZoomHandler(host);
  } catch (error) {
    host.dataset.mermaidState = 'error';
    console.error('Mermaid render failed:', error);
  }
}

// ===== Timelines =====
//
// Mermaid draws a timeline as one fixed-width SVG column per period, so a
// chapter timeline is 1800-2000 px wide. Scaled into the prose column, its
// 18 px text shrank to about 6 px on desktop and 4 px on mobile (#4142).
// Timelines therefore render as an HTML list that reflows at any width, read
// with Mermaid's own timeline parser.

interface TimelineTask {
  section: string;
  task: string;
  events: string[];
}

interface Timeline {
  title: string;
  tasks: TimelineTask[];
}

interface TimelineDb {
  getCommonDb(): { getDiagramTitle(): string };
  getTasks(): TimelineTask[];
}

function isTimelineDb(db: unknown): db is TimelineDb {
  const candidate = db as Partial<TimelineDb> | null;
  return typeof candidate?.getTasks === 'function' && typeof candidate.getCommonDb === 'function';
}

// Mermaid keeps one shared diagram title and one timeline store, and this parse
// runs outside mermaid.render's own queue: callers must not render any other
// diagram while it runs (refresh renders one diagram at a time).
async function parseTimeline(source: string): Promise<Timeline> {
  const { db } = await mermaid.mermaidAPI.getDiagramFromText(source);
  if (!isTimelineDb(db)) {
    throw new TypeError('Mermaid timeline parser no longer exposes getTasks and getCommonDb');
  }
  const tasks = db.getTasks().map(({ section, task, events }) => ({
    section: section.trim(),
    task: task.trim(),
    events: events.map((event) => event.trim()),
  }));
  if (!tasks.length) throw new Error('Timeline has no periods');
  return { title: db.getCommonDb().getDiagramTitle().trim(), tasks };
}

function textElement(tag: string, className: string, text: string): HTMLElement {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = text;
  return element;
}

function timelineElement({ title, tasks }: Timeline): HTMLElement {
  const root = document.createElement('div');
  root.className = 'kd-timeline';
  if (title) root.append(textElement('div', 'kd-timeline__title', title));

  let list: HTMLOListElement | null = null;
  let section = '';
  for (const task of tasks) {
    if (!list || task.section !== section) {
      section = task.section;
      if (section) root.append(textElement('div', 'kd-timeline__section', section));
      list = document.createElement('ol');
      list.className = 'kd-timeline__list';
      root.append(list);
    }
    const entry = document.createElement('li');
    entry.className = 'kd-timeline__entry';
    entry.append(textElement('div', 'kd-timeline__period', task.task));
    if (task.events.length) {
      const events = document.createElement('ul');
      events.className = 'kd-timeline__events';
      events.append(...task.events.map((event) => textElement('li', '', event)));
      entry.append(events);
    }
    list.append(entry);
  }
  return root;
}

// ===== Click-to-enlarge modal =====
//
// Inline SVGs are constrained to fit the prose column for clean reading
// flow. Clicking a diagram opens a fullscreen modal where the SVG renders
// at its natural size (with both-axis scrolling if needed), so the user
// can read every event/label without horizontal-scrolling inside the
// column.

let modalEl: HTMLDivElement | null = null;
let modalContentEl: HTMLDivElement | null = null;
let lastFocusedEl: HTMLElement | null = null;

function ensureModal(): HTMLDivElement {
  if (modalEl) return modalEl;
  modalEl = document.createElement('div');
  modalEl.className = 'kd-mermaid-modal';
  modalEl.dataset.state = 'closed';
  modalEl.setAttribute('role', 'dialog');
  modalEl.setAttribute('aria-modal', 'true');
  modalEl.setAttribute('aria-label', 'Diagram, full size');
  modalEl.innerHTML =
    '<button class="kd-mermaid-modal__close" type="button" aria-label="Close diagram (Escape)">&times;</button>' +
    '<div class="kd-mermaid-modal__content"></div>';
  modalContentEl = modalEl.querySelector('.kd-mermaid-modal__content');

  const closeBtn = modalEl.querySelector<HTMLButtonElement>('.kd-mermaid-modal__close');
  closeBtn?.addEventListener('click', closeModal);
  modalEl.addEventListener('click', (event) => {
    if (event.target === modalEl) closeModal();
  });

  document.body.appendChild(modalEl);
  return modalEl;
}

function openModal(svg: SVGElement): void {
  ensureModal();
  if (!modalEl || !modalContentEl) return;

  const clone = svg.cloneNode(true) as SVGElement;
  // Strip Mermaid's inline max-width and any width/height attrs the inline
  // copy carried, then size the clone to its viewBox so the modal renders
  // it at natural pixel size (otherwise an SVG with only a viewBox collapses
  // to 0×0 inside a flex container that has no intrinsic width).
  clone.removeAttribute('style');
  clone.removeAttribute('width');
  clone.removeAttribute('height');
  const viewBox = clone.getAttribute('viewBox');
  if (viewBox) {
    const parts = viewBox.split(/\s+/).map(Number);
    if (parts.length === 4 && parts.every((n) => Number.isFinite(n))) {
      const [, , vw, vh] = parts;
      clone.setAttribute('width', String(Math.round(vw)));
      clone.setAttribute('height', String(Math.round(vh)));
    }
  }

  modalContentEl.replaceChildren(clone);
  lastFocusedEl = document.activeElement as HTMLElement | null;
  modalEl.dataset.state = 'open';
  document.body.dataset.kdModalOpen = 'true';

  const closeBtn = modalEl.querySelector<HTMLButtonElement>('.kd-mermaid-modal__close');
  closeBtn?.focus();
}

function closeModal(): void {
  if (!modalEl) return;
  modalEl.dataset.state = 'closed';
  delete document.body.dataset.kdModalOpen;
  if (modalContentEl) modalContentEl.replaceChildren();
  if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
    lastFocusedEl.focus();
  }
  lastFocusedEl = null;
}

// A button's name says which diagram it opens: the heading above it, and a number when that heading has
// more than one (#4956).
function nameZoomButtons(): void {
  const headings = Array.from(document.querySelectorAll('main :is(h1, h2, h3, h4, h5, h6)'));
  const groups = new Map<string, Element[]>();
  for (const mount of document.querySelectorAll('.kd-mermaid__mount[role="button"]')) {
    const above = headings.filter((one) => one.compareDocumentPosition(mount) === Node.DOCUMENT_POSITION_FOLLOWING);
    const title = above.at(-1)?.textContent?.trim() || document.title;
    groups.set(title, [...(groups.get(title) ?? []), mount]);
  }
  for (const [title, mounts] of groups) {
    mounts.forEach((mount, index) => {
      const number = mounts.length > 1 ? `, diagram ${index + 1} of ${mounts.length}` : '';
      mount.setAttribute('aria-label', `Open diagram full size: ${title}${number}`);
    });
  }
}

// The diagram is the button, not the figure: the figure also holds the code block's copy button, and a
// button inside a button is out of reach for screen readers and the keyboard (#4951).
function attachZoomHandler(host: HTMLElement): void {
  if (host.dataset.kdMermaidZoomable === 'true') return;
  const mount = host.querySelector<HTMLElement>('.kd-mermaid__mount');
  if (!mount) return;
  host.dataset.kdMermaidZoomable = 'true';
  mount.tabIndex = 0;
  mount.setAttribute('role', 'button');

  const trigger = (event: Event) => {
    const svg = mount.querySelector<SVGElement>('svg');
    if (!svg || host.dataset.mermaidState !== 'ready') return;
    event.preventDefault();
    // The focus returns here when the diagram closes, also after a click on the words above it.
    mount.focus({ preventScroll: true });
    openModal(svg);
  };

  // A click on "Click to enlarge", which CSS draws in the figure, opens the diagram too.
  host.addEventListener('click', (event) => {
    if (!(event.target instanceof Element && event.target.closest('.copy'))) trigger(event);
  });
  mount.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') trigger(event);
  });
}


async function refresh(root: ParentNode = document): Promise<void> {
  document.documentElement.classList.add('js-mermaid');
  const hosts = getMermaidBlocks(root).map(prepareHost).filter(Boolean) as HTMLElement[];
  // Recorded before rendering, so the theme observer queues another pass only
  // when the theme really changes (Starlight re-sets the same theme on load).
  state.lastTheme = currentTheme();

  // One diagram at a time: a timeline parse touches Mermaid's shared diagram
  // title, which another diagram's render reads after awaiting its layout (#4142).
  for (const host of hosts) {
    await renderHost(host);
    nameZoomButtons();
  }
}

// A refresh triggered while one runs (a theme change mid-render) waits its turn.
let refreshQueue: Promise<void> = Promise.resolve();

function runRefresh(): void {
  refreshQueue = refreshQueue.then(() => refresh()).catch((error) => {
    console.error('Mermaid initialization failed:', error);
    document.querySelectorAll<HTMLElement>('.kd-mermaid-host').forEach((host) => {
      host.dataset.mermaidState = 'error';
    });
  });
}

if (window.__kdMermaid?.refresh) {
  window.__kdMermaid.refresh();
} else {
  window.__kdMermaid = { refresh: runRefresh };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', runRefresh, { once: true });
  } else {
    runRefresh();
  }

  document.addEventListener('astro:page-load', runRefresh);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && modalEl?.dataset.state === 'open') closeModal();
  });

  const themeObserver = new MutationObserver(() => {
    const theme = currentTheme();
    if (theme !== state.lastTheme && document.querySelector('.kd-mermaid-host')) {
      runRefresh();
    }
  });

  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
}
