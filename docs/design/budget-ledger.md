# Design preview: measured sizes

What the new design adds to a page, card by card, against the limits in [`design.md`](design.md) §6. Sizes are gzip level 9, in bytes. Each card adds its numbers here from the "Measure what the preview adds to a page" step of its `design-preview.yml` run, which fails above a limit.

To measure two builds of one commit yourself, flag off and flag on:

```bash
node scripts/quality/design-budget.mjs <flag-off dist> <flag-on dist>
```

How to read the numbers:

- **Page size** is every file the page loads by itself, including `/progress-catalog.json` and `/count.js`, which the live site already has. In the added size, whatever the live page also loads cancels out. A kind of file that shrinks counts as 0, so it never hides one that grows. Each data file is compared only with itself, so one that the preview drops never hides a new one.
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

The home page draws about 60 frames a second for as long as it is open. The cause is the endless `pulse` animation of the badge in `src/layouts/Homepage.astro`. The preview's home page has no such animation since Card 2 and draws no frames.

## Card 1b, first half (`#4834`): lab counts and part files

Added by the preview, measured in run [51270380556](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/51270380556) on 23 December 2026 (merge `cce23ce8d`, flag off and flag on):

| Page | HTML | CSS | JavaScript | Data | Total | Limit |
|---|---:|---:|---:|---:|---:|---:|
| Home, English and Ukrainian | 0 | 0 | 0 | 0 | 0 | 25,600 |
| Track | 0 | 3 | 0 | 0 | 3 | 25,600 |
| Part | 44 | 3 | 0 | 0 | 47 | 25,600 |
| Part, Ukrainian | 28 | 3 | 0 | 0 | 31 | 25,600 |
| Lesson with a lab | 0 | 3 | 0 | 0 | 3 | 25,600 |
| Progress | 0 | 3 | 0 | 0 | 3 | 25,600 |
| Daily Dojo | 0 | 0 | 0 | 0 | 0 | 25,600 |

Idle work is the same as on the live site. No page loads the data files yet, so they are not part of these totals.

| Data files | Count | Largest | Limit | Room left |
|---|---:|---:|---:|---:|
| Part files | 284 | 2,504 (`uk/ai-history`, 73 chapters) | 3,072 | 568 |
| Lab lists | 6 | 1,434 (`k8s`, 88 labs) | 2,304 | 870 |

The largest English part file is AI History with 2,216 bytes.

## Card 1b, second half (`#4835`): lab banner and Daily Dojo lists

Added by the preview with the lab banner, the first half included, measured in run [51286564536](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/51286564536) on 23 December 2026 (merge `dbfa3106d`, flag off and flag on):

| Page | HTML | CSS | JavaScript | Data | Total | Limit |
|---|---:|---:|---:|---:|---:|---:|
| Home, English and Ukrainian | 0 | 0 | 0 | 0 | 0 | 25,600 |
| Track | 0 | 514 | 0 | 0 | 514 | 25,600 |
| Part | 320 | 514 | 0 | 0 | 834 | 25,600 |
| Part, Ukrainian | 304 | 514 | 0 | 0 | 818 | 25,600 |
| Lesson with a lab | 1,091 | 514 | 0 | 0 | 1,605 | 25,600 |
| Progress | 0 | 514 | 0 | 0 | 514 | 25,600 |
| Daily Dojo | 0 | 0 | 0 | 0 | 0 | 25,600 |

The banner's script is part of the page itself: 847 bytes on a lesson with a lab, against the limit of 15,360 for script and data. Idle work is the same as on the live site.

The Daily Dojo lists, one file per track in `study-data/daily/` (run [51286551115](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/51286551115)). No page loads them yet, so they add nothing to a page. `tests/design-daily-manifest.test.ts` fails when a file is over the limit.

| File | Packs | Units | Size | Limit | Room left |
|---|---:|---:|---:|---:|---:|
| `daily/k8s.json` | 3 | 20 | 381 | 3,584 | 3,203 |
| `daily/prerequisites.json` | 43 | 210 | 3,340 | 3,584 | 244 |

A new pack adds roughly 70 to 80 bytes, so the `prerequisites` list has room for about three more.

## Card 2 (`#4836`): the two looks, the header, the home page and the page list

Added by the preview, everything before included, measured in run [51338958010](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/51338958010) on 23 December 2026 (merge `1d17b962a`, flag off and flag on):

| Page | HTML | CSS | JavaScript | Data | Total | Limit |
|---|---:|---:|---:|---:|---:|---:|
| Home | 151 | 489 | 0 | 0 | 640 | 25,600 |
| Home, Ukrainian | 191 | 489 | 0 | 0 | 680 | 25,600 |
| Track | 388 | 2,053 | 0 | 0 | 2,441 | 25,600 |
| Part | 658 | 2,053 | 0 | 0 | 2,711 | 25,600 |
| Part, Ukrainian | 723 | 2,053 | 0 | 0 | 2,776 | 25,600 |
| Lesson with a lab | 1,481 | 2,053 | 0 | 0 | 3,534 | 25,600 |
| Progress | 393 | 2,053 | 0 | 0 | 2,446 | 25,600 |
| Daily Dojo | 3 | 0 | 0 | 0 | 3 | 25,600 |

The scripts are part of the pages themselves: at most 929 bytes, on a lesson with a lab, against the limit of 15,360 for script and data. The script that sets the look before the first paint has 174 bytes, uncompressed; its limit is 350.

No page does any work while idle. The home page, which draws 600 frames in 10 seconds on the live site, draws none in the preview.
