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
`Spring 1956`) and three non-calendar sequences: Kubernetes minor versions
(`k8s/ckad/part3-observability/module-3.5`), `Year 1` to `Year 4`
(`on-premises/operations/module-7.5`) and day offsets in an example month
(`platform/disciplines/data-ai/mlops/module-5.2`). None of the 95 blocks uses Mermaid
`section`.

## Options, simplest first

| Option | Verdict |
| --- | --- |
| A. Frontmatter `timeline:` events, drawn by an existing Starlight override (`PageTitle.astro`) | Rejected. An override renders in a fixed slot at the top of the page. In the book the timeline sits after the summary and the cast; on module pages it sits inside a section (for example under "Staggered Refresh Strategy" in module 7.5, inside a "Pause and predict" sequence in module 5.2). Moving it changes the reading order. Keeping it in place needs a body marker plus frontmatter data: two places for one thing. |
| B. A fenced `timeline` block holding YAML, replaced at build time by a small remark plugin | **Chosen.** The data stays exactly where the chart is today, in the page's own bytes. The page stays `.md`. Output is server-rendered HTML and CSS with no client JavaScript. The YAML parser (`yaml`) is already a dependency. |
| C. A `:::timeline` container directive with list items | Rejected. Date, label and detail would need a hand-made grammar inside list items, which repeats defect 2 (splitting text on separators). Starlight turns unknown directives back into text. |
| D. MDX component | Not allowed: pages stay `.md` at their current paths. |

Option B needs no `Timeline.astro` and no change to `content.config.ts` or `PageTitle.astro`.
The whole component is one module, `src/components/timeline.ts`, and one stylesheet,
`src/components/timeline.css`, registered in `astro.config.mjs`.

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
| `title` | no | Caption text, at most 60 characters. Default: the localized word for "Timeline" and the date range, for example "Timeline, 1947–1952". It must not repeat the chapter summary. |

Event keys (no others are allowed):

| Key | Required | Limits |
| --- | --- | --- |
| `date` | calendar axis | ISO 8601 date at the precision the source states: `YYYY`, `YYYY-MM` or `YYYY-MM-DD`, or an interval `start/end` of two such dates with `end` after `start`. Years 1000 to 2999. Never more precise than the source. |
| `at` | number axis | A number. Not allowed on a calendar axis, and `date` is not allowed on a number axis. |
| `label` | yes | 1 to 60 characters, a few words. No semicolon, no line break, no final full stop. |
| `detail` | no | At most 220 characters, one plain sentence, no line break. |
| `when` | number axis; optional on calendar | At most 32 characters. Replaces the formatted date when the formatted date would say something other than the source: `1970s`, `Early 1951`, `Spring 1956`, `v1.19`, `Year 1`, `Jan 10`. |

Rules:

- **Order.** Events are written in time order (by the start of each event's period).
  Equal dates are allowed. The build fails on an event that comes before the previous one,
  so the reading order of the list and the order on the axis are always the same.
- **Precision.** A year-precision event sits at the middle of its year, a month-precision
  event at the middle of its month, a day at the day. An interval is drawn as a bar from the
  start of its first period to the end of its last. The displayed date is formatted from
  `date` in the page's locale (`20 February 1947`, `October 1950`, `1948`; Ukrainian
  `20 лютого 1947 р.`), unless `when` is given.
- **One event per entry.** One date, one label, at most one detail sentence. Several things
  that happened on the same date are separate events with the same `date`.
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

- **Calendar axis.** The axis runs from 1 January of the first event's year to 1 January
  after the last event's year. Positions are linear in time (UTC milliseconds).
- **Long gaps.** A gap between two neighbouring events that is longer than 30 % of the
  axis span is drawn as a break: a short fixed stretch (6 % of the width) with a break mark
  and no ticks. The remaining stretches share one common scale, so close events keep their
  real spacing. A gap is only broken when at least one unbroken stretch of nonzero length
  remains; a timeline is never all breaks. Example: 1815, 1843, 1950 breaks the 1843–1950
  gap and keeps 1815–1843 to scale.
- **Ticks.** In each unbroken stretch, year ticks at the smallest step from 1, 2, 5, 10,
  20, 25, 50 and 100 years that keeps ticks at least 9 % of the width apart.
- **Number axis.** Linear from the smallest to the largest `at`, the same break rule, no
  ticks; each event shows its `when`.

## Layout

The block renders as one `<figure class="kd-tl">` with a visible caption. It is not
collapsed and has no `<details>` wrapper. It contains two parts built from the same data:

1. **The axis** (desktop): a horizontal line, to scale, left to right, with year ticks,
   break marks, a dot for each event (a bar for an interval) and a short flag for each
   event holding its date and label. Flags are placed on a 100-column CSS grid, so rows grow
   with the text and never overlap. Each flag starts at its event's position and runs right
   (it runs left near the right end). Flags are assigned at build time to the first free
   lane; lanes alternate above and below the line. The axis is decorative for assistive
   technology (`aria-hidden="true"`) because the list below carries the same content.
2. **The event list**: an ordered list, one item per event, with the date first as
   `<time datetime="…">`, the label in bold and the detail sentence after it.

| Width | What shows |
| --- | --- |
| Figure 36 rem or wider (container query; the 1280 px desktop page) | The axis, and directly below it the event list as compact rows (date, label, detail). |
| Narrower (390 px phone) | The axis is hidden. The event list is drawn as a vertical timeline: a continuous line on the left, a dot per event, the date first, then label and detail, in time order. Long gaps show as a dashed stretch of the line with the gap in years. |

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
`timeline: src/content/docs/ai-history/ch-10-the-imitation-game.md event 3 field "date":
"1950-13" is not a valid YYYY, YYYY-MM or YYYY-MM-DD date`. It never drops or repairs a bad
event. It checks YAML syntax, unknown keys, required keys, the date grammar and calendar
validity, interval order, event order, the axis/field pairing and the length and character
limits above.

## What happens to Mermaid timelines

- This pilot converts only Chapter 10. The other 94 blocks keep rendering through
  `src/scripts/mermaid-renderer.ts` until the conversion child replaces them after the
  owner approves the pilot.
- That conversion child deletes the timeline branch of `mermaid-renderer.ts` (the
  `detectType(source) === 'timeline'` case, `parseTimeline`, `timelineElement` and their
  types), the `.kd-timeline*` rules in `src/css/custom.css`, and the Mermaid census part of
  `tests/timeline-render-e2e.mjs` (or points it at `.kd-tl`). In the same PR the plugin
  starts refusing any `mermaid` fence whose first statement is `timeline`, so no new one
  can come back. Mermaid itself stays for every other diagram type.
- `scripts/check_reader_aids.py` and `docs/research/ai-history/READER_AIDS.md` require a
  Mermaid Timeline inside `<details>`. The READER_AIDS entry changes in this pilot; the
  checker changes with the conversion (it is outside this pilot's paths).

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
- No era bands: the census has no Mermaid sections, and gaps are shown as breaks.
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
