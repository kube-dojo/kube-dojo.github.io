/**
 * Daily Dojo shared types and constants (one source of truth for every pack).
 * A pack file (for example cka-module-5.1.ts) exports one DailyPack built from these types;
 * registry.ts registers it. The feature name lives only here.
 */

export const DAILY_FEATURE_NAME = 'Daily Dojo';
export const DAILY_ROUTE = '/daily/';
export const DAILY_MIN_UNIT_WORDS = 120;
export const DAILY_MAX_UNIT_WORDS = 450;
export const DAILY_MAX_ITEM_WORDS = 200;

export interface DailySource {
  title: string;
  url: string;
}

export interface DailyCheckOption {
  id: string;
  label: string;
  correct: boolean;
  explanation: string;
}

/** Item kinds the player can show. A kind is added here only together with its renderer and checks. */
export const DAILY_ITEM_KINDS = ['choice'] as const;
export type DailyItemKind = (typeof DAILY_ITEM_KINDS)[number];

/**
 * A multiple-choice item. An item with no `kind` is a choice item. The player shuffles its options
 * (pack-spec §10, R3) unless `fixedOrder` gives the written reason to keep the authored order.
 */
export interface DailyChoiceItem {
  kind?: 'choice';
  id: string;
  prompt: string;
  /** Plain text shown with the question. */
  code?: string;
  /** Id of the original item in this unit. Variants cannot have variants of their own. */
  variantOf?: string;
  options: readonly DailyCheckOption[];
  fixedOrder?: string;
}

/** One item of a unit: a union of the item kinds, of which only `choice` exists today. */
export type DailyCheck = DailyChoiceItem;

/**
 * Why an item cannot be shown, or null when it can. Fails closed on any kind this player does not
 * render, so a pack using a newer kind stops the build instead of showing it wrong, and on a
 * `fixedOrder` without a written reason (pack-spec Q5).
 */
export function dailyItemKindError(item: { readonly id?: unknown; readonly kind?: unknown; readonly fixedOrder?: unknown }): string | null {
  if (item.kind !== undefined && !(DAILY_ITEM_KINDS as readonly unknown[]).includes(item.kind)) {
    return `Daily Dojo: item "${String(item.id)}" has unknown kind "${String(item.kind)}"; known kinds: ${DAILY_ITEM_KINDS.join(', ')}.`;
  }
  if (item.fixedOrder !== undefined && (typeof item.fixedOrder !== 'string' || item.fixedOrder.trim() === '')) {
    return `Daily Dojo: item "${String(item.id)}" sets fixedOrder without a written reason; state why its options keep their authored order.`;
  }
  return null;
}

export interface DailyWorkedExample {
  title: string;
  language: 'bash' | 'yaml' | 'text';
  code: string;
  takeaway: string;
}

export interface DailyUnit {
  /** Progress key in localStorage: never rename a published id, and keep it unique across all packs. */
  id: string;
  number: number;
  title: string;
  estimatedMinutes: number;
  reviewMinutes: number;
  idea: string;
  workedExample: DailyWorkedExample;
  checks: readonly DailyCheck[];
  parentAnchor: string;
  parentSectionTitle: string;
  labId: string;
  labUrl: string;
  sources: readonly DailySource[];
}

export interface DailyPack {
  /** Unique pack id; its page is /daily/<id>/ (an old /daily/#<id> link reaches it through the hub). */
  id: string;
  title: string;
  subtitle: string;
  parentModulePath: string;
  parentModuleTitle: string;
  labId: string;
  labUrl: string;
  units: readonly DailyUnit[];
}

/**
 * A published pack id that no longer serves practice (pack-spec rule G2). /daily/<id>/ and the hub's
 * /daily/#<id> answer it with a notice that links the lesson at parentModulePath.
 */
export interface DailyWithdrawnPack {
  id: string;
  parentModulePath: string;
}

/** One group per original item, in its authored order, followed by its variants in authored order. */
export function dailyCheckGroups(checks: readonly DailyCheck[]): [DailyCheck, ...DailyCheck[]][] {
  const groups = new Map<string, [DailyCheck, ...DailyCheck[]]>();
  for (const check of checks) {
    if (check.variantOf === undefined) groups.set(check.id, [check]);
  }
  for (const check of checks) {
    if (check.variantOf !== undefined) groups.get(check.variantOf)?.push(check);
  }
  return [...groups.values()];
}

function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

export function countItemWords(check: DailyCheck): number {
  return countWords(check.prompt) + countWords(check.code ?? '') + check.options.reduce(
    (total, option) => total + countWords(option.label) + countWords(option.explanation),
    0,
  );
}

/** Count the reading and the first item of each group, as shown on the first pass. */
export function countUnitWords(unit: DailyUnit): number {
  const reading = [
    unit.title,
    unit.idea,
    unit.workedExample.title,
    unit.workedExample.code,
    unit.workedExample.takeaway,
  ].join(' ');
  return dailyCheckGroups(unit.checks).reduce(
    (total, [first]) => total + countItemWords(first),
    countWords(reading),
  );
}
