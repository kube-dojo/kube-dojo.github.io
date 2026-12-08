# Philosophy & Design hub candidate

The candidate syncs the Philosophy & Design hub with its four module pages on `main` under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278). It is held: the hub on `main` is accepted, so the candidate lands only through a reviewed pending rebind record ([#4099](https://github.com/kube-dojo/kube-dojo.github.io/issues/4099)) and a later landing PR.

## What changes

| Line | Before | Candidate | Ground (module page on `main` a6ece8cc) |
| --- | --- | --- | --- |
| 11 | "Module 1.4 explains technologies the curriculum skips and the criteria behind those choices." | "Module 1.4 uses technologies the curriculum skips to practice checking lifecycle, operational fit, and ownership before you adopt or replace a tool." | Module 1.4 opening section and Decision Framework |
| 17 | "Module 1.1: Why Kubernetes Won", 80–110 min, "Historical context and adoption factors" | "Module 1.1: Kubernetes Origins and Orchestration Tradeoffs", 60–80 min, "Historical context and orchestration tradeoffs" | Module 1.1 title and header |
| 18 | 80–110 min | 65–90 min | Module 1.2 header |
| 19 | 80–110 min | 45–60 min | Module 1.3 header (labelled study advice) |
| 20 | "Technologies we skip and why" | "Technologies we skip and how to evaluate them" | Module 1.4 outcomes and Decision Framework |
| 22 | 320–440 minutes (about 5 hours 20 minutes–7 hours 20 minutes) | 250–340 minutes (about 4 hours 10 minutes–5 hours 40 minutes) | 60+65+45+80 = 250; 80+90+60+110 = 340 |
| 24 | "The Kubernetes 1.35 documentation" and three `v1-35.docs.kubernetes.io` links | "The Kubernetes documentation" and the same three pages on unversioned kubernetes.io | Module 1.2 (Kubernetes Version 1.37) cites unversioned kubernetes.io pages |

Title, sidebar order, the intro on lines 7 and 9, the Module 1.2 and 1.3 rows, the other link targets and Continue Learning are unchanged. Every statement was censused class by class against the module pages (census in [#4469](https://github.com/kube-dojo/kube-dojo.github.io/pull/4469)).

## Source rounds

The author is `claude-opus-5-5` (Anthropic). Every verifier batch ran `gpt-6.2-sol` (OpenAI) on Codex, read-only and pinned to the PR head. Round 1 is a fresh round without a parent seed: the previous seed (PHD001 to PHD012) used another claim inventory and shape, so no prior verdict was carried.

| Round | Seed parent | Claims | Result | Head pinned |
| --- | --- | --- | --- | --- |
| 1 | none | 21 | 20 SUPPORTED, PDH002 UNSUPPORTED, zero omissions | `101d710caf7d` |
| 2 | round 1 | 21 | 21/21 SUPPORTED; PDH002 re-verified (`source_changed`), 20 carried, zero omissions | `b899545d535a` |

PDH002 is the `sidebar.order: 0` frontmatter. Round 1 found that the Starlight reference and the module orders 2 to 5 did not show which link group the value sorts in. Round 2 added `astro.config.mjs`, which autogenerates the Philosophy & Design sidebar group from this directory, as a candidate. The page bytes did not change. Zero verdict flips.

Five attempts produced no verdict and stay out of the merged sets. Attempts `r1b1a`, `r1b2a`, `r1b1b` and `r1b2b` replied BLOCKED because the batch packet was not at a path the read-only verifier could read; it was then staged in each task's own inputs directory. Attempt `r2b1a` was pinned to the round 1 head and the builder refused it with `head_moved`, because the committed round 1 verdicts sit on a later head; it was rerun as `r2b1b` pinned to that head. The packets passed the coverage check with no waivers in both rounds.

## Editorial

One whole-page call by `gemini-4-neon-high` (Google, AGY), read-only and pinned to `101d710caf7d`, at the final page bytes. Rubric `docs/quality-rubric.md` D1 to D8: the hub has no exercise, so D3, D4, D5 and D8 were rated proportionately for a navigation hub as `docs/review-contract.md` allows, and L1 to L5 do not apply. This follows the Kubernetes Basics and Cloud Native 101 hub precedent.

| Round | Page SHA-256 | Verdict | Scores | Mandatory fix |
| --- | --- | --- | --- | --- |
| [1](2026-12-08-philosophy-design-hub-editorial-round-1.json) | `a22347bd…` | APPROVE_WITH_NITS | D1 4, D2 5, D3 4, D4 4, D5 4, D6 5, D7 4, D8 4; total 34 | none |

Its three optional notes were not applied, so the reviewed bytes stand: a closer wording for "learning priorities of this curriculum" on line 7, a clause saying which module uses a local cluster, and the parent Prerequisites index still naming Module 1.1 "Why Kubernetes Won" (outside this candidate).

## Final bytes

| Input | SHA-256 |
| --- | --- |
| Hub page | `a22347bda120d9af7729f486c1621159ff34048927b38f044604634d7b8b3842` |
| Seed | `c3d127ce3ab76dadf7b09bd691bd38765123589eac017093e5acbcfb7959e404` |
| Packet, round 2 (not committed) | `454c572a1ca8b49002c712cd9b226b5b9b48c919b00274ffa991696d94edaa00` |
| Parent seed (round 1, not committed) | `e05b399676ccd6db912849e704645a38e74a0df57bf917d73ac8780f109a1d14` |
| [Round 1 verdicts](2026-12-08-philosophy-design-hub-round-1-source-verdicts.json) | `f8c7611ca8ab39882f3f80dfc22444d48e2466c844b9bcc0559d07471e811dbe` |
| [Round 2 verdicts](2026-12-08-philosophy-design-hub-round-2-source-verdicts.json) | `45c2930489294bcc86b33e3044205098308765f336271f8d82fec97432734077` |
| [Source receipt](2026-12-08-philosophy-design-hub-round-2-source-acceptance.json) | `b863152588c977906de4bce119c476ca781194608c662036b72bcecd48af6b17` |
| [Editorial round 1](2026-12-08-philosophy-design-hub-editorial-round-1.json) | `168473cd9233d4e9d557352f383b472d46aba4786be10f0a3a8ebdb8d94f879f` |

`build_source_receipt check` with the retained captures returned `accepted: true` with no reasons, raw bytes and redactions re-derived. A copy of the receipt with PDH002 set to CONTRADICTED was refused with `claim_verdict`.

## Residuals

- Landing needs a reviewed pending rebind record for the hub on `main`, then the landing PR and deployed smoke. Owner: the stream lead for `epic:13636`.
- The seed binds the module pages at `main` a6ece8cc. If a module page changes before the hub lands, the claims citing it bind a superseded blob and need a fix round against the new blob before the rebind. Owner: the hub rebind child.
- The Prerequisites index (`src/content/docs/prerequisites/index.md` line 75) still names Module 1.1 "Why Kubernetes Won". Owner: the stream lead for `epic:13636`.
