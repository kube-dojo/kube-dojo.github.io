// @vitest-environment node
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { DAILY_PACKS, DAILY_WITHDRAWN } from '../src/data/daily/packs';
import { GET, getStaticPaths } from '../src/design-preview/daily-manifest-endpoint';

const LIMIT = 3584; // docs/design/design.md §6, gzip level 9

type Pack = [string, string, string[]];
const files = await Promise.all(getStaticPaths().map(async ({ params, props }) => {
  const body = await GET({ props } as Parameters<typeof GET>[0]).text();
  const packs = JSON.parse(body) as Pack[];
  return { track: params.track, body, packs };
}));
const listed = files.flatMap((file) => file.packs);

describe('the Daily Dojo lists of the preview build', () => {
  it('hold every registered pack once, with its lesson and units (defect class: a lesson without its units)', () => {
    const expected = DAILY_PACKS.map((pack) => [pack.id, pack.parentModulePath.replace(/^\/|\/$/g, ''), pack.units.map((unit) => unit.id)]);
    const byId = (a: unknown[], b: unknown[]) => (String(a[0]) < String(b[0]) ? -1 : 1);
    expect([...listed].sort(byId)).toEqual(expected.sort(byId));
  });

  it('hold no withdrawn pack (defect class: a link to practice that was withdrawn)', () => {
    const withdrawn = new Set(DAILY_WITHDRAWN.map((record) => record.id));
    expect(withdrawn.size).toBeGreaterThan(0);
    expect(listed.filter(([id]) => withdrawn.has(id))).toEqual([]);
  });

  it('are one sorted file per track, with the lessons of that track (defect class: a page whose list is missing or wrong)', () => {
    const trackOf = (lesson: string) => lesson.split('/')[0];
    const tracks = new Set(DAILY_PACKS.map((pack) => trackOf(pack.parentModulePath.replace(/^\//, ''))));
    expect(files.map(({ track }) => track).sort()).toEqual([...tracks].sort());
    for (const { track, packs } of files) {
      expect(packs.map(([id]) => id)).toEqual(packs.map(([id]) => id).sort());
      expect(packs.filter(([, lesson]) => trackOf(lesson) !== track)).toEqual([]);
    }
  });

  it('hold IDs only (defect class: question text or answers in a public list)', () => {
    const isId = (value: string) => /^[a-z0-9][a-z0-9./-]*$/.test(value);
    expect(listed.flat(2).filter((value) => !isId(value))).toEqual([]);
  });

  it.each(files)('stay within the size limit: $track (defect class: a list that outgrows the page budget)', ({ body }) => {
    expect(gzipSync(body, { level: 9 }).length).toBeLessThanOrEqual(LIMIT);
  });
});
