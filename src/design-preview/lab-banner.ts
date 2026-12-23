/**
 * Behaviour of the lab banner (LabBanner.astro). What the banner shows always comes from storage, read
 * again after every change, so it can never show a mark that was not saved. All text is in the markup.
 */
import { LAB_STORAGE_KEY, getLabStatus, markCompleted, markStarted, undoCompleted, type LabError, type LabResult } from './LabProgress';

type State = 'new' | 'started' | 'completed' | 'unknown';

function bind(banner: HTMLElement): void {
  const labId = banner.dataset.labId;
  const alert = banner.querySelector<HTMLElement>('[data-lab-alert]');
  if (!labId || !alert || banner.dataset.labBound) return;
  banner.dataset.labBound = 'true';
  /** This lab's saved mark, as JSON, when a change to it could not be saved. */
  let unsaved: string | undefined;

  /** Each part names the states it belongs to. The keyboard focus moves on when its button goes away. */
  function show(state: State): void {
    const focused = banner.contains(document.activeElement) ? document.activeElement : null;
    banner.dataset.labState = state;
    for (const part of banner.querySelectorAll<HTMLElement>('[data-lab-show]')) {
      part.hidden = !part.dataset.labShow!.split(' ').includes(state);
    }
    if (focused instanceof HTMLElement && focused.hidden) {
      (banner.querySelector<HTMLElement>('button:not([hidden])') ?? banner.querySelector<HTMLElement>('[data-lab-launch]'))?.focus();
    }
  }

  function report(error?: LabError): void {
    alert!.replaceChildren(...(error ? [alert!.getAttribute(`data-${error}`) ?? ''] : []));
  }

  /** The message about a failed save stays until this lab's mark changes: another lab's change does not save it. */
  function refresh(): void {
    const result = getLabStatus(labId!);
    show(result.ok ? result.value?.status ?? 'new' : 'unknown');
    if (!result.ok) return report(result.error);
    if (JSON.stringify(result.value) !== unsaved) unsaved = undefined;
    report(unsaved === undefined ? undefined : 'write-failed');
  }

  function act(change: (labId: string) => LabResult<unknown>): void {
    const result = change(labId!);
    if (result.ok) return refresh();
    const saved = getLabStatus(labId!);
    if (result.error === 'write-failed' && saved.ok) unsaved = JSON.stringify(saved.value);
    report(result.error);
  }

  const launch = banner.querySelector<HTMLElement>('[data-lab-launch]');
  launch?.addEventListener('click', () => act(markStarted));
  // The middle button also opens the lab, but browsers send `auxclick` for it, as they do for the right button.
  launch?.addEventListener('auxclick', (event) => { if (event.button === 1) act(markStarted); });
  banner.querySelector('[data-lab-complete]')?.addEventListener('click', () => act(markCompleted));
  banner.querySelector('[data-lab-undo]')?.addEventListener('click', () => act(undoCompleted));
  // The same lab changed in another tab; the key is null when that tab cleared everything.
  window.addEventListener('storage', (event) => {
    if (event.key === LAB_STORAGE_KEY || event.key === null) refresh();
  });
  refresh();
}

export function initLabBanners(): void {
  document.querySelectorAll<HTMLElement>('[data-lab-banner]').forEach(bind);
}
