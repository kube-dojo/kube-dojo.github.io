/**
 * Lab marks in localStorage: the design preview's counterpart of src/components/LabProgress.ts.
 *
 * Same key and same record as the live file, so that the live site can still read every mark
 * (docs/design/design.md §3 and §8). Two things differ:
 * - every read and write says whether it worked, and a record that cannot be read is never replaced;
 * - an undone lab is "started" again and keeps the time of the undo in `undoneAt`, which the live
 *   code ignores. An older backup therefore cannot bring the completion back.
 */

export const LAB_STORAGE_KEY = 'kubedojo-labs';

export interface LabEntry {
  status: 'started' | 'completed';
  startedAt: string;
  completedAt?: string;
  undoneAt?: string;
}

export type LabProgress = Record<string, LabEntry>;

/** `unavailable`: no access to storage. `invalid`: the saved record cannot be read. `write-failed`: nothing was saved. */
export type LabError = 'unavailable' | 'invalid' | 'write-failed';
export type LabResult<T> = { ok: true; value: T } | { ok: false; error: LabError };

const ok = <T>(value: T): LabResult<T> => ({ ok: true, value });
const fail = (error: LabError): LabResult<never> => ({ ok: false, error });

function isEntry(value: unknown): value is LabEntry {
  if (typeof value !== 'object' || value === null) return false;
  const { status, startedAt } = value as Partial<LabEntry>;
  return (status === 'started' || status === 'completed') && typeof startedAt === 'string';
}

function parse(json: string): LabResult<Record<string, unknown>> {
  try {
    const data: unknown = JSON.parse(json);
    if (typeof data === 'object' && data !== null && !Array.isArray(data)) return ok(data as Record<string, unknown>);
  } catch {
    // Not JSON: the same answer as JSON of the wrong shape.
  }
  return fail('invalid');
}

/** The whole record. It can hold entries that this code does not know; a write keeps them as they are. */
function load(): LabResult<Record<string, unknown>> {
  let raw: string | null;
  try {
    raw = localStorage.getItem(LAB_STORAGE_KEY);
  } catch {
    return fail('unavailable');
  }
  return raw === null ? ok({}) : parse(raw);
}

function save<T>(data: Record<string, unknown>, value: T): LabResult<T> {
  try {
    localStorage.setItem(LAB_STORAGE_KEY, JSON.stringify(data));
  } catch {
    return fail('write-failed');
  }
  return ok(value);
}

/** The present, but always later than `previous`, also when the computer's clock was set back. */
function timeAfter(previous: string | undefined): string {
  const earliest = Date.parse(previous ?? '') + 1;
  return new Date(Math.max(Date.now(), Number.isNaN(earliest) ? 0 : earliest)).toISOString();
}

function change(labId: string, next: (current: LabEntry | null) => LabEntry | null): LabResult<LabEntry | null> {
  const data = load();
  if (!data.ok) return data;
  const current = Object.hasOwn(data.value, labId) ? data.value[labId] : null;
  if (current !== null && !isEntry(current)) return fail('invalid');
  const entry = next(current);
  if (entry === current) return ok(current);
  return save({ ...data.value, [labId]: entry }, entry);
}

/** The lab was opened. Changes nothing when the lab is already started or completed. */
export function markStarted(labId: string): LabResult<LabEntry | null> {
  return change(labId, (current) => current ?? { status: 'started', startedAt: new Date().toISOString() });
}

export function markCompleted(labId: string): LabResult<LabEntry | null> {
  return change(labId, (current) => {
    if (current?.status === 'completed') return current;
    const completedAt = timeAfter(current?.undoneAt);
    return { status: 'completed', startedAt: current?.startedAt ?? completedAt, completedAt };
  });
}

/** Return a completed lab to "in progress". Changes nothing for any other lab. */
export function undoCompleted(labId: string): LabResult<LabEntry | null> {
  return change(labId, (current) => {
    if (current?.status !== 'completed') return current;
    return { status: 'started', startedAt: current.startedAt, undoneAt: timeAfter(current.completedAt) };
  });
}

/** One lab; `null` when it was never opened. */
export function getLabStatus(labId: string): LabResult<LabEntry | null> {
  return change(labId, (current) => current);
}

/** Every lab that this code can read. */
export function getProgress(): LabResult<LabProgress> {
  const data = load();
  if (!data.ok) return data;
  return ok(Object.fromEntries(Object.entries(data.value).filter((pair): pair is [string, LabEntry] => isEntry(pair[1]))));
}

/** All lab marks as JSON, for a backup. */
export function exportProgress(): LabResult<string> {
  const progress = getProgress();
  return progress.ok ? ok(JSON.stringify(progress.value, null, 2)) : progress;
}

/** When the lab was last completed or undone; 0 when it was only started, or the time cannot be read. */
const lastChange = ({ status, completedAt, undoneAt }: LabEntry) => Date.parse((status === 'completed' ? completedAt : undoneAt) ?? '') || 0;

/** The later change wins, so the order in which backups are imported does not matter. */
function replaces(imported: LabEntry, saved: LabEntry): boolean {
  const [theirs, ours] = [lastChange(imported), lastChange(saved)];
  // Without times, a completion still beats a lab that was only started, as on the live site.
  return theirs > ours || (theirs === 0 && ours === 0 && imported.status === 'completed' && saved.status === 'started');
}

/** Merge a backup into the saved marks. Returns how many labs changed. */
export function importProgress(json: string): LabResult<number> {
  const imported = parse(json);
  if (!imported.ok) return imported;
  const data = load();
  if (!data.ok) return data;
  const changed = Object.entries(imported.value).filter(([labId, entry]) => {
    if (!isEntry(entry)) return false;
    if (!Object.hasOwn(data.value, labId)) return true;
    const saved = data.value[labId];
    return isEntry(saved) && replaces(entry, saved);
  });
  if (changed.length === 0) return ok(0);
  return save({ ...data.value, ...Object.fromEntries(changed) }, changed.length);
}
