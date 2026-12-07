# Chapter 10 timeline conversion (#2290, #2289)

## Change

The Chapter 10 Timeline aid moves from a collapsed Mermaid `timeline` block to the site
timeline component ([design](../../timeline-component.md)). Only the Timeline block changes.
The `<details>` wrapper, the Mermaid fence and its title are replaced by one ` ```timeline `
block of four dated events. Every other line of the chapter is byte-identical to main
`b7c12d1acbf18d498c7ebb18dd740314599c74f0` (the source repair from #4348).

| | Before (main `b7c12d1ac`) | After (commit `a9b0e0fb3`) |
|---|---|---|
| Chapter lines | 112 | 114 |
| Chapter SHA-256 | `30a2f854e45cdcfaa5dc424f6ab80948f9cf29984c085e0c79173760c1e75333` | `407ddf4e1f6cb9bd968704ff9e12c703ed599130ee93a36837114771b9297378` |
| Seed SHA-256 | `768c0a23ff75074c8c13f419ab56f14edf7cdcfd3ca83ae5c27ff516eee425b3` | `b2571228805bb08db9f417915a3d3c3ceb539535b45490c57dbe15937cd00417` |
| Claims | 53 | 50 |

## Timeline events

Each event uses only facts that the #4348 record lists as checked timeline events. Labels are
a few words; each detail is one sentence built from the claimed wording.

| Date | Label | Claim IDs |
|---|---|---|
| 20 February 1947 | London Mathematical Society lecture on the ACE | CH10-T47-A, CH10-T47-B, CH10-T47-D |
| 1948 | NPL report "Intelligent Machinery" | CH10-T48-A, CH10-T48-B, CH10-T48-C |
| October 1950 | "Computing Machinery and Intelligence" in *Mind* | CH10-T50-A, CH10-T50-B, CH10-T50-E |
| 10 January 1952 | BBC discussion recorded | CH10-T52-A, CH10-T52-B (detail: broadcast on 14 January) |

After the review of record (round 1, finding F3), two details follow their captured sources
more closely: the 1948 entry says the machines "could be trained with rewards and
punishments" (the source speaks of training P-type unorganised machines through "reward" and
"punishment" inputs), and the 1950 entry says the game is "ideally played through a
teleprinter" (Turing: "The ideal arrangement is to have a teleprinter").

Three checked facts leave the timeline because an entry now holds one event and at most one
detail sentence: CH10-T48-D (the two-room chess experiment), CH10-T50-C (the nine objections)
and CH10-T50-D (the forecast figures). The chapter prose still covers them under its own
claims. The cortex analogy in CH10-T48-B and the *Mind* volume and page numbers in
CH10-T50-A are also left out of the entries.

## Seed

The seed was rebuilt as a full inventory for the converted page, without `--parent-seed`. The
pilot seed has no verdict set yet, and the source receipt procedure (section 3) reseeds without
a parent in that case: a parent-seeded packet needs the parent's committed verdicts. The
chapter's source round therefore verifies all 50 claims once, on the converted page. Every
claim ID from the pilot seed is kept. The 39 claims outside the timeline keep their wording,
kind, class and sources and move to their new line numbers. Ten timeline claims take the
event wording above; CH10-T47-B is unchanged. The one author-guidance claim, CH10-033, keeps
its three premises.

The seed author is claude-opus-5-5 (Anthropic, Claude Code). The twelve external sources
were captured again on 2026-12-07 with the main builder. Eleven match the pilot seed's
snapshot digests. The IEEE Spectrum article's snapshot changed, so the claims that cite it
(CH10-T52-A, CH10-T52-B, and the broadcast claims CH10-031 and CH10-037) are bound to the
new capture. The raw captures are retained with the task's artifacts for the source round.

Main's builder (blob `12b396707ad4093f3030d8ea684670253619699c`) exited 0 for `seed` and
`packet`. It used the pinned secret scanner, TruffleHog 3.99.0, checked against the Fleet
checksum. The scratch packet has SHA-256
`2b9e4fbb786dabe2d87f356243a9548537afbbbe081123e91871a3e4df67e762`, and its candidate literal
and link checks passed without waivers. The author census covers every line of the
timeline block: each event's date, label and detail lines fall inside a claim span.

## Note for the conversion of other chapters

The builder treats everything before a page's first `##` heading as context for every claim.
Each chapter's Timeline block sits there, so converting it reopens every claim of that
chapter, not only its timeline claims. Converting a chapter before its source round avoids
verifying it twice.
