# Timeline conversion for AI history and course pages

The conversion replaces 89 Mermaid timelines with 87 visible timeline components and two ordered lists. The English Chapter 10 pilot supplies the component format and the dates for its Ukrainian mirror. [Component design](../../timeline-component.md) · [Chapter 10 pilot](2026-12-07-ai-history-chapter-10-timeline.md)

| Pages | Count | Disposition |
| --- | ---: | --- |
| English AI history | 71 | Calendar timeline |
| Ukrainian AI history | 10 | Calendar timeline with the English anchors and Ukrainian copy |
| English Philosophy 1.1 | 1 | Calendar timeline |
| Ukrainian Philosophy 1.1 | 1 | Calendar timeline with the English anchors and Ukrainian copy |
| English CKAD 3.5, on-premises 7.5, and MLOps 5.2 | 3 | Number timeline for Kubernetes minors, replacement years, and calendar days in a worked example |
| Ukrainian CKAD 3.5 | 1 | Number timeline with the English anchors and Ukrainian copy |
| English generative AI 1.2 and engineering leadership 1.6 | 2 | Ordered lists for product stages and changes in engineering judgment |

The PR's class census names every page. Main at `21c56270711f09d60e18df77a70bbdfd1fd833e3` had 91 pages with Mermaid timelines. This conversion covers 89. Philosophy 1.4 in English and Ukrainian goes through its own accepted-page review. The Mermaid timeline renderer and its browser coverage support those two pages until then. [Reviewed one-PR scope exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2290#issuecomment-7483997846)

## Editorial decisions

- The conversion uses facts already in each page or its chapter research timeline. An entry names one event and can add one sentence. Separate dated events from a single Mermaid row get their own entries where the page gives the dates. Approximate date labels retain their wording at an anchor for the start of the period.
- Boole's school appears as a mid-1830s event in both languages because the page accounts differ on its year. The English prose contains the more specific account and the Lincoln Herald bibliography citation.
- Philosophy 1.1 carries the cited Mesos and Docker Engine milestones from the English course page into both languages. The two ordered lists keep the teaching sequence without assigning arbitrary values to the gaps between stages.
- The December 1948 Ashby entry in both languages states the publication and venue. The chapter's research timeline attests the publication metadata.

## Verification

The local component parser checks all 790 events in the new fences. The comparison against the starting revision found one replaced block per scoped page and byte equality outside that block. The changed chapter reader-aid check passed for all 71 English chapters.

This shell comparison produces an empty diff for the 12 converted Ukrainian mirrors, including the English pilot as the reference for Ukrainian Chapter 10.

```bash
timeline_anchors() {
  sed -n '/^```timeline$/,/^```$/p' "$1" | sed -nE 's/^  - (date|at): /\1 /p'
}
for mirror in src/content/docs/uk/ai-history/ch-0[1-9]-*.md \
  src/content/docs/uk/ai-history/ch-10-*.md \
  src/content/docs/uk/k8s/ckad/part3-observability/module-3.5-api-deprecations.md \
  src/content/docs/uk/prerequisites/philosophy-design/module-1.1-why-kubernetes-won.md
do
  english=${mirror/\/uk\//\/}
  diff -u <(timeline_anchors "$english") <(timeline_anchors "$mirror") || exit 1
done
```

The Ukrainian author checked the inflected forms with VESUM, queried Russian-shadow signals, and searched both the structured index and the full text of Antonenko-Davydovych. The conversion PR carries the exact-revision review and browser evidence.

## Wide-chart gutter

The browser census exposed a calendar year label that extended past the figure edge. On Chapter 62, the 2021 tick sits at 0.041% of the axis. Its centered label began half a pixel outside the figure at 1366 px, in both themes. The wide chart now gives the labels more room at both ends. The tick positions remain proportional to the dates. The existing browser test checks every component, including the English Chapter 10 pilot.

Chromium reported finished transitions whose completion promises stayed unresolved. The first bounded wait exposed the same failure during a theme change in CI. The browser check now reads live finite-animation states on each frame. The original 20-second deadline covers the initial two frames after a theme change, diagram rendering and animation settlement. A theme-change timeout reports the page, viewport and theme. The rendering and accessibility assertions still run on every timeline. [Hosted failure log](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47848408982/job/146730311411) · [Web Animations playback states](https://developer.mozilla.org/en-US/docs/Web/API/Animation/playState)

## Reseed at next preparation

- Generative AI 1.2, Tokenization and text processing
- On-premises operations 7.5, Capacity expansion
- MLOps 5.2, Feature stores
- Philosophy and design 1.1, Why Kubernetes won

Source rounds use the updated page bytes. The conversion supplies no acceptance or source verdict for a chapter or course page.
