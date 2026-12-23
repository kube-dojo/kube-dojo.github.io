/**
 * The learner's choice between the two looks, Cloud Atlas and Kube Isles (docs/design/design.md §8).
 * `data-mode` on <html> is what the page shows. PRE_PAINT sets it in the head; this module changes it
 * after a choice was saved, or when another tab saved one.
 */
export type StudyMode = 'atlas' | 'isles';

export const STUDY_MODE_KEY = 'kubedojo-study-mode';

/** Anything but a valid Kube Isles record is Cloud Atlas. It must agree with `parseStudyMode`. */
export const PRE_PAINT = `(()=>{let m="atlas";try{let s=JSON.parse(localStorage.getItem("${STUDY_MODE_KEY}"));if(s.v===1&&s.mode==="isles")m=s.mode}catch{}document.documentElement.dataset.mode=m})()`;

export function parseStudyMode(raw: string | null): StudyMode {
  try {
    const saved = JSON.parse(raw ?? 'null');
    return saved?.v === 1 && saved.mode === 'isles' ? 'isles' : 'atlas';
  } catch {
    return 'atlas';
  }
}

/** The saved mode, or undefined when the browser does not let the site read it. */
function savedMode(): StudyMode | undefined {
  try {
    return parseStudyMode(localStorage.getItem(STUDY_MODE_KEY));
  } catch {
    return undefined;
  }
}

function show(mode: StudyMode): void {
  document.documentElement.dataset.mode = mode;
  for (const button of document.querySelectorAll('[data-study-mode]')) {
    button.setAttribute('aria-pressed', String(button.getAttribute('data-study-mode') === mode));
  }
}

function report(failed: boolean): void {
  for (const alert of document.querySelectorAll<HTMLElement>('[data-study-alert]')) {
    alert.textContent = failed ? alert.dataset.studyAlert! : '';
  }
}

function refresh(): void {
  show(savedMode() ?? 'atlas');
}

function choose(mode: StudyMode): void {
  report(false);
  if (mode === document.documentElement.dataset.mode) return;
  try {
    localStorage.setItem(STUDY_MODE_KEY, JSON.stringify({ v: 1, mode }));
  } catch {
    report(true);
    return;
  }
  show(mode);
}

/** Bind once per page load. The listeners sit on the document, so buttons may come and go. */
export function initStudyMode(): void {
  refresh();
  document.addEventListener('click', (event) => {
    const button = event.target instanceof Element && event.target.closest('[data-study-mode]');
    if (button) choose(button.getAttribute('data-study-mode') === 'isles' ? 'isles' : 'atlas');
  });
  // Another tab saved a choice; the key is null when that tab cleared everything.
  window.addEventListener('storage', (event) => {
    if (event.key === STUDY_MODE_KEY || event.key === null) refresh();
  });
  // A page that the Back button restores missed the storage events in between.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) refresh();
  });
  document.addEventListener('astro:page-load', refresh);
}
