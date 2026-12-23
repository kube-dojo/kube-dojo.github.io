/** `/study-data/parts/<part>.json`: one part of the course (docs/design/design.md §6). */
import type { APIContext } from 'astro';
import { parts, type Shard } from './course-data';

export const getStaticPaths = () => parts.map((shard) => ({ params: { part: shard[1] }, props: { shard } }));

export const GET = ({ props }: APIContext<{ shard: Shard }>) => Response.json(props.shard);
