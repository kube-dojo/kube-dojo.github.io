# Timeline component — design note

Status: pilot design for #2290 (AI history book, Chapter 10 first). Written 2026-12-07.

## Problem

Today a timeline is a Mermaid `timeline` fence inside a collapsed `<details>` block.
`src/scripts/mermaid-renderer.ts` parses it in the browser and turns it into a bulleted
HTML list. On the live Chapter 10 page that output has five defects:

1. It is a vertical list with equal spacing, not a time axis: 1947, 1948, 1950 and 1952
   sit the same distance apart.
2. The renderer splits each line at every ` : ` and turns the parts into bullets, so one
   sentence becomes two bullets.
3. The entries are research-note shorthand (keyword chains with semicolons and slashes),
   not text written for readers.
4. Each date carries two or three bullets that mix the event with a summary of the chapter.
5. The chart title repeats the `<summary>` line, and the block is collapsed by default.

Scope (census of `src/content/docs` at `e56e4435b`): 95 Mermaid `timeline` blocks in 92
files. 72 English book chapters, 10 Ukrainian chapters, 7 English module pages and 3
Ukrainian module mirrors. The period labels use years (410), year-months, full dates,
ranges (`1948-1949`, `2019-10 / 2020-03`), approximate periods (`1970s`, `Early 1951`,
`Spring 1956`) and five non-calendar sequences: Kubernetes minor versions
(`k8s/ckad/part3-observability/module-3.5`), `Year 1` to `Year 4`
(`on-premises/operations/module-7.5`), days in an example month
(`platform/disciplines/data-ai/mlops/module-5.2`), product stages from "Prototype" to
"Mature platform" (`ai-ml-engineering/generative-ai/module-1.2`) and counted failures
from "First failure" to "Tenth failure"
(`platform/foundations/engineering-leadership/module-1.6`). None of the 95 blocks uses
Mermaid `section`.

The five non-calendar blocks map to `axis: number` (below): versions as `at: 19` with
`when: v1.19` (never `1.19` as a decimal, which would sort 1.2 after 1.19), years and days
as their numbers, failure counts as their counts, and named stages as consecutive numbers
1, 2, 3 with the stage name in `when`. For the stage and failure blocks the conversion
child should first ask whether a timeline is the right aid at all; an ordered list or a
table may teach the sequence better, and that is an editorial call per page.

## Options, simplest first

| Option | Verdict |
| --- | --- |
| A. Frontmatter `timeline:` events, drawn by an existing Starlight override (`PageTitle.astro`) | Rejected. An override renders in a fixed slot at the top of the page. In the book the timeline sits after the summary and the cast; on module pages it sits inside a section (for example under "Staggered Refresh Strategy" in module 7.5, inside a "Pause and predict" sequence in module 5.2). Moving it changes the reading order. Keeping it in place needs a body marker plus frontmatter data: two places for one thing. |
| B. A fenced `timeline` block holding YAML, replaced at build time by a small remark plugin | **Chosen.** The data stays exactly where the chart is today, in the page's own bytes. The page stays `.md`. Output is server-rendered HTML and CSS with no client JavaScript. The YAML parser (`yaml`) is already a dependency. |
| C. A `:::timeline` container directive with list items | Rejected. Date, label and detail would need a hand-made grammar inside list items, which repeats defect 2 (splitting text on separators). Starlight turns unknown directives back into text. |
| D. MDX component | Not allowed: pages stay `.md` at their current paths. |

Option B needs no `Timeline.astro` and no change to `content.config.ts` or `PageTitle.astro`.
The whole component is one module, `src/components/timeline.ts`, and one stylesheet,
`src/components/timeline.css`, registered in `astro.config.mjs`. The plugin joins the
existing `markdown.processor` remark plugins, so it replaces the fence before Expressive
Code (a rehype step) ever sees it. The config imports the module with its `.ts` extension;
Astro's base tsconfig sets `allowImportingTsExtensions`, so `// @ts-check` accepts it.
The plugin builds the output as hast nodes: every text field becomes a text node and is
escaped by the HTML serializer; no field is ever parsed as HTML.

## Data format

A fenced block with the language `timeline`, placed where the timeline should appear.
The example shows the shape only; its wording is illustrative, not checked chapter content:

````markdown
```timeline
events:
  - date: 1947-02-20
    label: Lecture on the ACE
    detail: One plain sentence that a checked source supports.
  - date: 1948
    label: Report written
  - date: 1970/1979
    when: 1970s
    label: A decade-long development
```
````

Top-level keys (no others are allowed):

| Key | Required | Meaning |
| --- | --- | --- |
| `events` | yes | 2 to 24 events, written in time order. |
| `axis` | no | `calendar` (default) or `number`. |
| `title` | no | Caption text, 1 to 60 characters, one line. Default: the localized word for "Timeline" plus, on a calendar axis, the year range ("Timeline, 1947–1952"); on a number axis the word alone. |

Event keys (no others are allowed). These limits are enforced by the build:

| Key | Required | Accepted values |
| --- | --- | --- |
| `date` | calendar axis | A YAML string or integer holding an ISO 8601 date: `YYYY`, `YYYY-MM` or `YYYY-MM-DD` (a real calendar date, years 1000 to 2999), or an interval `start/end` of two such dates in which `end` lies in a period after the whole `start` period (`1958/1959`, `2019-10/2020-03`; `1951/1951-06` is refused). |
| `at` | number axis | A finite YAML number (`.nan` and `.inf` are refused). Not allowed on a calendar axis; `date` is not allowed on a number axis. |
| `label` | yes | Text, 1 to 60 characters after trimming, one line, no semicolon, no final full stop. |
| `detail` | no | Text, 1 to 220 characters after trimming, one line. |
| `when` | number axis; optional on calendar | Text, 1 to 32 characters after trimming, one line. Replaces the formatted date: `1970s`, `Early 1951`, `Spring 1956`, `v1.19`, `Year 1`, `Jan 10`. |

Editorial rules, which review checks and the build cannot (counting sentences or judging
precision would be a guess):

- `date` is never more precise than the source. A coarse or seasonal date is an interval
  over the period the source allows plus `when` for the reader text (`date: 1963-09/1963-11`,
  `when: Fall 1963`), or the plain year when the source gives only the year.
- `detail` is one plain sentence for readers, not a keyword chain.
- The caption does not repeat the chapter summary.

Rules the build enforces:

- **Anchor and order.** Every event is placed at the start of its stated period: 1 January
  for a year, the 1st for a month, the day itself for a day, the start of an interval.
  Events are written in time order by that anchor; equal anchors are allowed. The build
  fails on an event whose anchor is earlier than the one above it. Order and placement use
  the same anchor, so the list order and the axis order are always the same. Example: in
  Chapter 8, `1948` then `1948-06-21` is valid and draws 1948 first; `1963-07-01` then a
  plain `1963` is refused (write `Fall 1963` as `1963-09/1963-11` with `when`).
- **Display.** The date is formatted from `date` in the page's locale (`20 February 1947`,
  `October 1950`, `1948`; Ukrainian `20 лютого 1947`, `Жовтень 1950`, matching the
  Ukrainian chapters' existing style), unless `when` is given. An interval shows both
  dates with an en dash.
- **One event per entry.** One date, one label, at most one detail. Several things that
  happened on the same date are separate events with the same `date`.
- **Sources.** Only dated events that the chapter's checked sources support. Each event is
  its own seed claim: the claim's span is exactly that event's lines in the fence, and the
  conversion record lists the claim ID, date and label of every event. The page carries no
  claim IDs, so a reseed that renumbers claims never forces a page edit.

### What the source receipt sees

The fence lines are code lines for `scripts/quality/build_source_receipt.py`, as the
Mermaid lines are today. The builder looks for flags, field paths, JSON pairs and
`kubectl`/`kind`/`bash` commands in code lines; plain event text has none, so no new
literal gaps appear. Module pages whose labels name a flag (for example an API version
change) need that literal in a cited source, exactly as today.

Known limit of the builder, not of this format: the builder treats everything before the
first `##` heading (frontmatter and introduction, "block 0") as context for every claim on
the page. Every book chapter's Timeline block is in block 0, so replacing it reopens every
claim in the chapter, not only the timeline claims. Moving the block under a heading does
not help: deleting the old block is itself an edit in block 0. The conversion child should
budget a full re-verification per chapter, or the receipt builder's block-0 rule should
change first (that is a builder decision for the content-upgrade stream, outside this pilot).

## Scale rule

All positions are fractions of the axis width, computed at build time.

- **Bounds.** The axis spans from the first anchor to the last point the events occupy (the
  last anchor, or the end of an interval that reaches further). An interval ends at the end
  of its end period, an exclusive bound: `1948/1949` ends on 1 January 1950, `2019-10/2020-03`
  on 1 April 2020, a day on the next day. A 4 % margin is left empty
  at each end. When every event has the same anchor, the span is that event's stated period.
  Positions are linear in time (UTC milliseconds) or in `at`.
- **Gaps.** A gap runs from the furthest point occupied so far (anchors and interval ends)
  to the next anchor; overlapping intervals therefore make no gap, and a break never cuts
  a bar.
- **Breaks.** Sort the gaps by length. Break the `k` longest gaps for the largest `k` where
  each of them is longer than 30 % of the span and at least 3 times the longest gap that
  stays to scale; when no gap would stay to scale, the comparison is with the length left to
  scale (the span minus all gaps), so `1948/1949` then `1951` keeps its 1-year gap next to
  the 2-year bar. Then keep breaking only if something remains to scale (the span minus the
  broken gaps is longer than zero); otherwise draw the whole axis linearly. Each break keeps
  4 % of the remaining linear length on both of its sides, so no marker sits on a break
  seam, and is drawn as a fixed 6 % stretch with a dashed line and a `//` mark. All unbroken
  stretches share one scale. Examples: Chapter 10 (gaps of 0.9, 2.8 and 1.3 years) has no
  break; 1815, 1843, 1950 breaks 1844–1950; 2016, 2022 has one gap and nothing left to scale,
  so it stays linear; a number axis at 1, 100, 200 stays linear (99 is not 3 times 100).
- **Ticks** (calendar only). One step for the whole axis: the smallest of 1, 2, 5, 10, 20,
  25, 50, 100, 200 and 500 years that keeps labelled year ticks at least 9 % of the width
  apart. With a 1-year step and quarters at least 4 % wide, unlabelled quarter ticks are
  added (so short spans such as December 2024 to April 2026 still show their months). A
  stretch with no labelled tick labels its first event's year at that event.
- **Number axis.** The same bounds, gaps and breaks; no ticks; each event shows its `when`.
  A number axis whose events all share one `at` is refused.

## Layout

The block renders as one `<figure class="kd-tl not-content">` with a visible
`<figcaption>`. `not-content` keeps Starlight's prose styles out of it. It is not collapsed
and has no `<details>` wrapper. It contains two parts built from the same data:

1. **The axis** (wide only): a horizontal line, to scale, left to right, with ticks, break
   marks, a dot for each event (plus a bar for an interval) and a flag for each event holding
   its date and label. Geometry, all decided at build time:
   - The chart is a CSS grid of 100 equal columns, so its grid lines are numbered 1 to 101.
     An event at position `x` gets `c = round(100 × x)` (0 to 100) and sits on grid line
     `c + 1`; its dot is drawn at `c` % so dot, pole and flag edge share one vertical line.
   - Every flag spans 24 columns (24 % of the axis, about 138 px at the 36 rem minimum
     width). It runs right from line `c + 1` to `c + 25`; when `c + 24 > 100` it runs left
     instead, from line `c − 23` to `c + 1`, so no flag leaves the axis.
   - Lanes: each flag goes into the first lane where it is at least 1 column clear of every
     flag already there. Even lanes (0, 2, …) stack above the line, odd lanes below, the
     lowest lane nearest the line.
   - Grid rows size to their text, so a wrapped label makes its row taller instead of
     overlapping; labels break long words (`overflow-wrap: anywhere`).
   - Each flag's border on its marker side continues as a pole down (or up) to its dot. A
     pole from an outer lane passes behind the flags of inner lanes (they have an opaque
     background), so it never crosses their text.
   - Dots that fall on the same or neighbouring columns overlap; each still has its own
     pole and flag, which tell them apart.
   The axis is decorative for assistive technology (`aria-hidden="true"`, nothing
   focusable inside) because the list carries the same content.
2. **The event list**: an `<ol>` with one `<li>` per event and nothing else as its
   children. Each item has the date first, then the label in bold, then the detail. A single
   calendar date is `<time datetime="1950-10">` (valid year, month and date strings); an
   interval is two `<time>` elements joined by an en dash; a `when` text on an interval and
   every number-axis date are plain `<span>` text (an ISO interval or a version number is
   not a valid `datetime`).

| Width | What shows |
| --- | --- |
| Figure 36 rem or wider (container query; the 1280 px desktop page) | The axis, and directly below it the event list as compact rows (date, label, detail). |
| Narrower (390 px phone) | The axis is hidden. The event list is drawn as a vertical timeline: a continuous line on the left, a dot per event, the date first, then label and detail, in time order. Where the axis has a break, the stretch of line after the event before it is dashed and longer; this is CSS on that `<li>`, with no extra list item and no added text. |

The detail sentence is always visible directly below its label, so nothing depends on
hover. That gives:

- **Keyboard and touch:** nothing to open; the detail is plain text in reading order.
- **No JavaScript:** the block is static HTML and CSS.
- **Screen readers:** a figure with a caption, then an ordered list of dated items.
  Dates are `<time>` elements with machine-readable `datetime` values.
- **Print:** the axis and the list both print; the colours use the theme variables.
- **Dark mode:** colours come from Starlight's theme variables, so both themes work
  without extra rules. Text contrast stays at 4.5:1 or more, and text is at least 14 px.

## Locales

A Ukrainian mirror carries the same block with the same `date` (or `at`) values and its own
`label`, `detail`, `when` and `title`. The plugin reads the locale from the page path
(`src/content/docs/uk/…` is Ukrainian) and formats dates and the default caption in that
locale ("Хронологія", as the Ukrainian chapters already use). Keeping the dates of a mirror
equal to the English page is the conversion child's check, not a build rule in this pilot.

## Build-time validation

The plugin validates every `timeline` fence and fails the build on the first error, with
the page path, the event number, the field and the reason, for example:
`timeline: src/content/docs/ai-history/ch-10-the-imitation-game.md: event 3 field "date"
"1950-13" is not a valid YYYY, YYYY-MM or YYYY-MM-DD date`. It never drops or repairs a bad
event. It checks YAML syntax and duplicate keys, unknown keys, required keys, value types,
the date grammar and calendar validity, interval order, event order, the axis/field pairing
and the length and character limits in the table above. The editorial rules are left to
review.

## What happens to Mermaid timelines

- This pilot converts only Chapter 10. The other 94 blocks keep rendering through
  `src/scripts/mermaid-renderer.ts` until the conversion child replaces them after the
  owner approves the pilot.
- That conversion child deletes the timeline branch of `mermaid-renderer.ts` (the
  `detectType(source) === 'timeline'` case, `parseTimeline`, `isTimelineDb`,
  `textElement`, `timelineElement` and their types), the `.kd-timeline*` rules in
  `src/css/custom.css`, and the Mermaid timeline census in `tests/timeline-render-e2e.mjs`
  (keeping its module 1.1 Gantt guard). In the same PR the plugin starts refusing any
  `mermaid` fence whose first statement is `timeline`, so no new one can come back.
  Mermaid itself stays for every other diagram type.
- Browser checks. `tests/timeline-render-e2e.mjs` (required CI) only finds Mermaid
  timelines, so after this pilot Chapter 10 would leave its font-size, contrast and overflow
  checks. This pilot proposes extending it to census ` ```timeline ` fences against rendered
  `.kd-tl` figures and to run the same checks plus axe-core (already a dev dependency) on
  `.kd-tl` at 1366 and 390 px, light and dark. Changing a test needs the CTO's approval of
  that specific test and a path grant; until then the pilot proves Chapter 10 with a local
  run of the same checks and records it.
- `scripts/check_reader_aids.py` requires a Mermaid Timeline inside `<details>` and would
  report Chapter 10 as failing. It is a local audit tool, not a CI gate. The pilot asks for a
  path grant to accept a ` ```timeline ` fence (outside `<details>`) as the Timeline aid;
  without the grant, the conversion child changes it.
- `docs/research/ai-history/READER_AIDS.md` changes in this pilot.

## Design charter

- Rule 6 (delete before adding): the component replaces the renderer's timeline branch and
  its CSS rather than adding a second renderer next to them for good; the deletion is
  scheduled in the conversion PR. No new runtime dependency, no Astro component, no
  schema change.
- Rule 7 (fail closed and say why): malformed data fails the build with a typed message;
  no fallback rendering. `axis` and `title` are documented defaults for omitted optional
  keys only.
- Rules 2 and 5: the proposed vitest cases use inline fixtures only, and each names the
  defect class it catches.
- Rules 1, 3 and 4 are not touched: product code, no host settings, no new dependencies.

## Not built in this pilot

- No hover popovers, tooltips, zoom, pan or client JavaScript.
- No era bands: the census has no Mermaid sections, and long gaps are shown as breaks.
- No month labels on ticks (quarter ticks are unlabelled), so no abbreviated month names
  need localizing.
- No dates before year 1000 or BCE dates.
- No build check that English and Ukrainian mirrors carry the same dates.
- No automatic conversion from Mermaid; each block is rewritten from checked sources.
- No book-wide timeline (see the follow-up below).

## Follow-up (not in this pilot)

One book-wide timeline on the AI history index page: the key events of every chapter on a
single axis from 1815 to today, each marker linking to its chapter. It would read the
`timeline` fences of all chapters at build time (a marker per event flagged `key: true`,
or the first event of each chapter), use the same scale rule with breaks, and render with
the same stylesheet. It needs a decision on which events count as key, so it waits for the
owner's approval of this pilot.

## Design review log

Round 1 (2026-12-07, read-only, pinned to `012ea859d`): gemini-4-neon-high (Google family,
AGY), verdict REVISE. Dispositions, all applied in round 2 of this note:

- D1 (blocker, order vs placement): fixed. Placement and order now use one anchor, the
  start of the stated period; coarse and seasonal dates become intervals with `when`.
- D2 (blocker, scale): fixed. Bounds from the first anchor to the last occupied point with
  4 % margins; gaps over occupied intervals; breaks need 30 % of the span and 3 times the
  longest kept gap, keep scale on both sides, and are dropped when nothing would stay to
  scale; quarter ticks on short spans; single-anchor and zero-span number axes handled.
- D3 (major, grid geometry): fixed. Flag span, flip rule, lane gutter, row sizing, poles
  and coincident dots are specified.
- D4 (major, semantics): fixed. `<time>` only for valid single dates (pairs for
  intervals), `<span>` otherwise; nothing but `<li>` in the list; gap marking by CSS;
  `not-content` on the figure.
- D5 (major, census): fixed. Five non-calendar blocks and their mapping; number-axis
  default caption specified.
- D6 (major, checks): partly fixed. Deletion list completed; the e2e extension and the
  `check_reader_aids.py` change are proposed and need a test approval and path grants
  (outside this pilot's paths), with a local run of the same checks as interim proof.
- D7 (minor, validation): fixed: enforced and editorial rules separated, types and
  interval comparison specified, hast output stated. The `.ts` import concern does not
  apply: Astro's base tsconfig sets `allowImportingTsExtensions`.

Round 2 (2026-12-07, read-only, pinned to `8bb6d8dfb`): gemini-4-neon-high (Google family,
AGY), verdict APPROVE with three minor findings, all applied after the round: grid lines
stated 1-based, the interval end defined as the end of its end period, and the break rule's
comparison defined when no gap stays to scale.
