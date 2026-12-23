/** `/study-data/labs/<track>.json`: the labs of one track (docs/design/design.md §6). */
import type { APIContext } from 'astro';
import { labLists, parts, type LabTriple } from './course-data';

export const getStaticPaths = () => [...labLists(parts)].map(([track, labs]) => ({ params: { track }, props: { labs } }));

export const GET = ({ props }: APIContext<{ labs: LabTriple[] }>) => Response.json(props.labs);
