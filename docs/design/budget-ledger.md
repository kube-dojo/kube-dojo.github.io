# Design preview: measured sizes

What the new design adds to a page, card by card, against the limits in [`design.md`](design.md) §6. Sizes are gzip level 9, in bytes. Each card adds its numbers here from the "Measure what the preview adds to a page" step of its `design-preview.yml` run, which fails above a limit.

To measure two builds of one commit yourself, flag off and flag on:

```bash
node scripts/quality/design-budget.mjs <flag-off dist> <flag-on dist>
```

How to read the numbers:

- **Page size** is every file the page loads by itself, including `/progress-catalog.json` and `/count.js`, which the live site already has. In the added size, whatever the live page also loads cancels out. A kind of file that shrinks counts as 0, so it never hides one that grows.
- **Idle work** is what the page does in 10 seconds when nobody touches it: script, layout and paint time in the page's own process, and the frames it draws. The frames matter because an endless CSS animation keeps drawing without any script, layout or paint. A page that is quiet on the live site must stay at 0 in the preview. A page that is already busy there is recorded, not failed.

## Baseline: the live site at `84701552a` (22 December 2026)

| Page | Size | Script / layout / paint in 10 s | Frames in 10 s |
|---|---:|---:|---:|
| Home `/` | 50,146 | 0 / 0 / 0 ms | 599 |
| Home, Ukrainian `/uk/` | 50,948 | 0 / 0 / 0 ms | 599 |
| Track `/k8s/cka/` | 278,916 | 0 / 0 / 0 ms | 0 |
| Part `/k8s/cka/part2-workloads-scheduling/` | 277,493 | 0 / 0 / 0 ms | 0 |
| Part, Ukrainian `/uk/k8s/cka/part2-workloads-scheduling/` | 279,547 | 0 / 0 / 0 ms | 0 |
| Lesson with a lab `/k8s/cka/part2-workloads-scheduling/module-2.1-pods/` | 338,296 | 0 / 0 / 0 ms | 0 |
| Progress `/progress/` | 268,207 | 0 / 0 / 0 ms | 0 |
| Daily Dojo `/daily/` | 63,294 | 0 / 0 / 0 ms | 0 |

The home page draws about 60 frames a second for as long as it is open. The cause is the endless `pulse` animation of the badge in `src/layouts/Homepage.astro`. Card 4 replaces that part of the page, so the preview's home page should reach 0 there.

## Daily Dojo list (#4835)

One file per track in `study-data/daily/`; no page loads it yet, so it adds nothing to a page. The limit is 3,584 bytes for each file. `tests/design-daily-manifest.test.ts` fails above it.

| File | Packs | Units | Size | Room left |
|---|---:|---:|---:|---:|
| `daily/k8s.json` | 3 | 20 | 381 | 3,203 |
| `daily/prerequisites.json` | 43 | 210 | 3,340 | 244 |

A new pack adds roughly 70 to 80 bytes, so the `prerequisites` list has room for about three more.
