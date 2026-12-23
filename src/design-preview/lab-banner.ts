/**
 * Behaviour of the lab banner (LabBanner.astro). What the banner shows always comes from storage, read
 * again after every change, so it can never show a mark that was not saved. All text is in the markup.
 */
import { LAB_STORAGE_KEY, getLabStatus, markCompleted, markStarted, undoCompleted, type LabError, type LabResult } from './LabProgress';

type State = 'new' | 'started' | 'completed' | 'unknown';
type Outcome = (state: State) => boolean;

function bind(banner: HTMLElement): void {
  const labId = banner.dataset.labId;
  const alert = banner.querySelector<HTMLElement>('[data-lab-alert]');
  if (!labId || !alert || banner.dataset.labBound) return;
  banner.dataset.labBound = 'true';
  /** The outcome of a change that could not be saved: is it true for the saved state? */
  let unsaved: Outcome | undefined;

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

  /** The message about a failed save stays until the saved state is what the learner asked for, whoever saved it. */
  function refresh(): void {
    const result = getLabStatus(labId!);
    const state = result.ok ? result.value?.status ?? 'new' : 'unknown';
    show(state);
    if (!result.ok) return report(result.error);
    if (unsaved?.(state)) unsaved = undefined;
    report(unsaved && 'write-failed');
  }

  function act(change: (labId: string) => LabResult<unknown>, outcome: Outcome): void {
    if (!change(labId!).ok) unsaved = outcome;
    refresh();
  }

  const launch = banner.querySelector<HTMLElement>('[data-lab-launch]');
  const open = () => act(markStarted, (state) => state !== 'new');
  launch?.addEventListener('click', open);
  // The middle button also opens the lab, but browsers send `auxclick` for it, as they do for the right button.
  launch?.addEventListener('auxclick', (event) => { if (event.button === 1) open(); });
  banner.querySelector('[data-lab-complete]')?.addEventListener('click', () => act(markCompleted, (state) => state === 'completed'));
  banner.querySelector('[data-lab-undo]')?.addEventListener('click', () => act(undoCompleted, (state) => state !== 'completed'));
  // The same lab changed in another tab; the key is null when that tab cleared everything.
  window.addEventListener('storage', (event) => {
    if (event.key === LAB_STORAGE_KEY || event.key === null) refresh();
  });
  refresh();
}

export function initLabBanners(): void {
  document.querySelectorAll<HTMLElement>('[data-lab-banner]').forEach(bind);
}
