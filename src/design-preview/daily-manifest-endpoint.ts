/** `/study-data/daily/<track>.json`: the Daily Dojo units of one track (docs/design/design.md §6). */
import type { APIContext } from 'astro';
import { DAILY_PACKS } from '../data/daily/packs';
import { dailyManifests, type ManifestPack } from './daily-manifest';

export const getStaticPaths = () => [...dailyManifests(DAILY_PACKS)].map(([track, packs]) => ({ params: { track }, props: { packs } }));

export const GET = ({ props }: APIContext<{ packs: ManifestPack[] }>) => Response.json(props.packs);
