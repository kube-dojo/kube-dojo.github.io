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

  function refresh(): void {
    const result = getLabStatus(labId!);
    show(result.ok ? result.value?.status ?? 'new' : 'unknown');
    report(result.ok ? undefined : result.error);
  }

  function act(change: (labId: string) => LabResult<unknown>): void {
    const result = change(labId!);
    if (result.ok) refresh();
    else report(result.error);
  }

  banner.querySelector('[data-lab-launch]')?.addEventListener('click', () => act(markStarted));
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
