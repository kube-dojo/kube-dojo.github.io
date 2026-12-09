# Modern DevOps 1.5 source verification repair 1

This record repairs the 23 negative claims and 24 negative premises of [round 1](2026-12-09-modern-devops-module-1.5-round1-round-record.md) under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) and the [single-page diff exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627). The round-1 verdicts are the prior set: [combined verdicts](2026-12-09-modern-devops-module-1.5-round1-source-verdicts.json), SHA-256 `62fb0775d76506a5499dde349c191ba2264573ad06f24223c103b2e720200608`.

## Author

Claude Opus 5.5 (Anthropic) wrote this repair, the same family that wrote the lesson and the parent seed ([preparation record](2026-12-09-modern-devops-module-1.5-source-repair.md)). The lesson commits carry the trailer `X-Agent: claude/turn-kd-40-md15fix1`. GPT-6.2 Sol (OpenAI), the round-1 verifier, verifies the fix round; the author never verifies it.

## Inputs and outputs

| Item | Before (round 1) | After (this repair) |
| --- | --- | --- |
| Lesson | blob `04bf248bc5be5620289368a00fc27a562995c4b8`, SHA-256 `72432d3a9e09e47542be86bf9e69d0965147cb0ef86ff834de9302c9686f79e9`, 582 lines | blob `0795bd859d95b1bb02dc521eef6275904bec4592`, SHA-256 `00e85a667b000b7ff7708d77f356443e510a1f602e00dff971a6d5ad25a91f6c`, 584 lines |
| Seed | SHA-256 `560d4ad3fb6d0b251cec231902c517b98fe22bf28af85056bb03ea41d793ad66` | SHA-256 `b90cb45451aa7b602b3ce353a8ffcfa91671a11a15cfeb845391bac579f4bd39`, `parent` = the round-1 seed and page |

The seed keeps all 140 claim IDs (42 advice) and the same 14 sources; no claim was added or removed and no external source was recaptured. Main's `seed` with `--parent-seed` and main's `packet` with the round-1 prior set exited 0, with no literal gap and no link gap, so no waiver is recorded. The TruffleHog 3.99.0 binary matched the Fleet workflow's pinned archive digest, and no captured text needed a redaction.

## Finding classes and dispositions

| Class | Members | Disposition |
| --- | --- | --- |
| 1 Advice outcome no source states | `MD15-G001` (+I1), `MD15-G002` (+I1), `MD15-G003` (+I2), `MD15-G005` (+I1), `MD15-G014` (+I3), `MD15-G024` (+I6), `MD15-G042` (+I3) | Each recommendation stays; each unsourced effect clause is cut. G001 now gives the glossary's reason (the capability is the part that is often durable). G002 says where to write the split, not what users then know. G003 ends after "watch one of them try". G005 labels the button "a request form that a person fulfills" and binds the "most common size first" step to the white paper's priority on common use cases (P2). G014 drops "watching a request" and, after review round 1, says the total does not show which step waits, so look at the request's steps before automating. G024 drops "easy to turn into a target" and applies Goodhart's Law only if the visit count becomes a target. G042 ends at recording which questions the group answers. |
| 2 Repository review and catalog registration | `MD15-G013` (+I1, I2), `MD15-G025` (+I1) | The review outcome is cut. Both now say to put the descriptor in the golden-path template and to register it with the catalog when the template publishes a new repository, citing only the publish-then-register sequence of the Template example on the already-seeded Backstage descriptor-format page (G013 P2, G025 P1; G025 gains that candidate). |
| 3 Shared workflow update path | `MD15-G004` (+I1), `MD15-G033` (+I4) | The central-reference mechanism is dropped. Both now say which files teams own and that later fixes need a documented upgrade process with tooling and support, which the maturity model's centrally enabled operations level states (G004 P2, G033 P4). No reusable-workflow source was added. |
| 4 Premise outside the candidate's scope | `MD15-G009` (+I2), `MD15-G017` (+I1), `MD15-G029` (+I3), `MD15-G031` (+I2) | G009 gains the white paper, maturity model and Backstage candidates, with premises for service catalogs, documented ownership and a register (P4, P5), and the owner field (P6); its unsourced effect clause is cut. G017's row now returns "what users need to use and observe the capability, such as" the three items in the maturity model's database example (P5). G029 gains the Backstage candidate for the owner and dashboard link (P4). G031 states the schema, query and data split as this exercise's choice, not a rule from the white paper. |
| 5 No external candidate | `MD15-G036` (+I1), `MD15-G038` (+I1, I2), `MD15-C087` | G036 gains the Platforms Working Group glossary (platform and portal definitions, P1). G038 now compares the white paper's named measures with a visit count none of its groups names (P1) and cites the maturity model's multiple-angles statement for "not one survey alone" (P2). C087 becomes `mixed` with the white paper as a candidate. |
| 6 Work after release read as cost | `MD15-C042`, `MD15-C062` | Both say "work", as the model does: "Most of the work comes after launch" and "most of the work to provide a capability comes after its initial release". |
| 7 Scenario facts beyond the setup | `MD15-G011` (+I1..I4), `MD15-G016` (+I3), `MD15-C066` | The early-stage scenario now states the facts its advice uses: managed database and storage, one shared pipeline and no team deployment or provisioning scripts, a wiki of procedures for the provider's own self-service console, which creates each service in a few minutes (no standard request waits on a manual step, no single expert), and no written expectations yet. The decision flow's low-demand branch now asks whether a provider runs the capability: yes leads to a documented procedure over that provider, no to the escape hatch (G016 P8, the white paper's optional-and-composable attribute); the paragraph under the diagram explains both. Quiz 1 asks "how should each one be routed?" and its advice routes each complaint to the group that answers its question. |

All 23 negative claims and 24 negative premises are covered. Every member is re-verified in the fix round: the touched ones as `touched`, the seed-only ones as `source_changed`, and G011 as `prior_disputed`.

## Class-first census

Each class was applied to the whole page and seed, not only to its members. Members are listed above; this table gives the other claims each class reached.

| Class | Other claims checked | Disposition |
| --- | --- | --- |
| 1 | Every advice claim's effect or reason clause (all 42) | Cut or bound (review round 1 added the diagnosis rows below): G009 "so a reliability incident does not compete…" cut; G019 "so the production incident does not wait behind template work…" cut (now a routing instruction); G015 "so the team notices…" replaced by the maturity model's multiple-angles statement (P3); G027 now says a mandate can raise usage while, in the model's example, teams whose needs are not met still find the process difficult (P2 binds mandates as external impetus); G039 drops "watching one request shows where they wait"; after review round 1, G014, G024 and G039 no longer say that locating a wait needs a time for each step (each says the total does not show which step waits, and G014 and G039 say to look at the steps before automating), and G014 and G039 no longer promise that interviews find what to fix (each says to follow a low score with interviews); G014 and G039 "whether to keep investing" bound to the model's as-product example in which usage data informs funding decisions (G014 P6 with the maturity model added as a candidate, G039 P7). Unchanged because each reason is a stated premise or a direct consequence of the advice's own content: G006, G007, G010, G020, G021, G022, G026, G028, G030, G032, G034, G035, G037, G040, G041, G043; carried: G008, G012. |
| 2 | Every review, approval or registration statement | Only G013 and G025 asserted a review or catalog outcome. G035 ("every new service starts with an owner and a dashboard link" if the template creates the file) follows from the file's fields. The approval waits in the exercise and the Transfer case are scenario facts. |
| 3 | Every shared or reusable workflow update statement | G004 and G033 only. Task 3's prompt (C083) and the success criterion (C093) still ask for "a way for template fixes to reach existing services"; the answer now names the documented upgrade process. G032 and G043 cite the model's drift text unchanged. |
| 4 | Every advice premise naming a capability, field, applicability or responsibility | G041 keeps the queue response "as in the maturity model's database API example" for one named capability. G006 and G033 cite the model's three items for databases. C076 cites the Backstage fields with that candidate. |
| 5 | Every claim with no external candidate | Added candidates where the text attributes something to a source: G025 (Backstage), C077 (Quiz 7 stem now asks what "the maturity model's mandate example" shows; `mixed` with the maturity model), C082 (Task 2 hint names the white paper's rule; `mixed` with the white paper). The remaining page-only claims (G019, G026, G028 and the scenario, quiz and task stems) attribute nothing outside the lesson. |
| 6 | Every cost, funding or effort-share statement | Task 5 hint (C086) and its answer (G037) said "where most of a capability's cost falls"; both now say "when most of the work to provide a capability happens". The success criterion (C093) now says "the work it places after release". Unchanged: line 31 and the funding-and-time sentences (the model's own words), the expense sentence from the white paper, the "Budgeting only for the launch" row (its cell says work), and the advice to budget for upkeep. |
| 7 | Every scenario, quiz, worked example or case whose answer needs a setup fact | Quiz 7's stem no longer presupposes that the model says a mandate "can hide" something. After review round 1, the Transfer SRE case states that every product team's release now waits in the SRE group's queue for approval (G042 relies on that queue), and the incident items no longer promise that a catalog removes the delay: Task 1's hint (G028) and answer (G029), Quiz 6's stem and Task 4's prompt now ask which capability records the owner and dashboard. Quiz 4, Quiz 5, Quiz 6, both pause-and-predict prompts, the FinTech-Fast tasks and the four Transfer cases state the facts their answers use; G031's split is now stated as the exercise's choice. |

## Diagrams

The page keeps both Mermaid diagrams. The platform-boundary figure is unchanged. The decision flow is corrected, not removed: on the low-demand branch, a provider question and an escape-hatch node were added, and the stay-thin node now follows that question's "yes" (lines 273–275).

## Reseed and fix-round plan

The fix-round packet carries 18 verdicts and re-verifies 122 claims: 51 `affected` (an edit in their block), 40 `source_changed` (they cite the page itself, the preparation record, sibling modules 1.2 and 1.4 that changed on main since preparation, or a new candidate), 19 `touched`, 11 `guidance_label_changed` (their advice labels moved two lines with the diagram) and 1 `prior_disputed`. Carried: C007, C008, C096, C097, C030, G008, C031, C032, C033, G012, C048, C049, C050, C063, C064, C065, C094, C095. The census scope is `changed`, over lines 33–75, 90–138, 151–188, 211–284, 291–360 and 372–572. The packet SHA-256 is `68a633e1ed2eab7b5bbb2b642fab4d130f30c9b6604665c4c696c3f50f85b3e4`.

| Batch | Claims | Count | Advice |
| --- | --- | ---: | ---: |
| 1 | MD15-C001 to MD15-C013 (and the changed-range census) | 12 | 1 |
| 2 | MD15-C014 to MD15-C022 | 12 | 2 |
| 3 | MD15-C023 to MD15-C034 | 12 | 4 |
| 4 | MD15-C035 to MD15-G010 | 12 | 2 |
| 5 | MD15-C045 to MD15-C058 | 12 | 1 |
| 6 | MD15-G013 to MD15-C067 | 12 | 6 |
| 7 | MD15-G019 to MD15-G024 | 12 | 5 |
| 8 | MD15-C075 to MD15-G029 | 12 | 5 |
| 9 | MD15-C082 to MD15-G036 | 12 | 7 |
| 10 | MD15-G037 to MD15-C092 | 12 | 6 |
| 11 | MD15-G043 to MD15-C093 | 2 | 1 |

## Lab

The repair adds no runnable block. Main's `lab_proof.py inventory` on blob `0795bd85` finds one block in `## Hands-On Exercise`: the YAML catalog entry under Task 4 at line 457, `run: skip`, block SHA-256 `497ada250d4d9f00fd699d7c7d8e2befdae440d116c9b33885caf4ef20211387` (unchanged from round 1). The page has four fences, two `mermaid` (lines 45 and 268) and two `yaml` (lines 217 and 456), and no shell or console fence. No claim uses `lab_run` evidence. The lead decides `lab_execution: not_applicable` at acceptance.

## Editorial

Gemini 4 Neon High editorial 1 (task `turn-kd-40-md15fix1-ed1`, pinned head `0c9da36064dec8016aa60b6f5d4c33f8d8f779f8`) approved the first repaired bytes with 35/40, 23/25, 42 of 42 advice claims and no material finding. Review round 1 then changed the page, so editorial 2 (task `turn-kd-40-md15fix1-ed2`, pinned head `6613fa08e26983cfb2deda1f6a849119f612f716`) judged the final bytes: APPROVE, 35/40 for the lesson (D1 5, D2 4, D3 4, D4 4, D5 5, D6 4, D7 4, D8 5), 23/25 for the exercise (L1 5, L2 4, L3 5, L4 4, L5 5), 42 of 42 advice claims, class checks a–g and the decision flow passed, and no material finding. Both editorials' nits are declined so the approved bytes stay unchanged. The guidance JSON binds editorial 2 and the final page digest. [Editorial 1](2026-12-09-modern-devops-module-1.5-fix-1-editorial.md) · [Editorial 2](2026-12-09-modern-devops-module-1.5-fix-1-editorial-2.md) · [Fix-1 guidance editorial](2026-12-09-modern-devops-module-1.5-fix-1-guidance-editorial.json)

## Review of record, round 1, and its repair

GPT-6.2 Sol (OpenAI, Codex, high effort; task `turn-kd-40-md15fix1-rv1`) reviewed head `8e06acd3aeb8737c2a315154a98847c7ffda79ea` and requested changes with four P2 findings. It reproduced the packet digest and counts, the editorial hash and the 42 guidance IDs. Each finding is fixed in the page and, where a claim changed, in the seed; the class-first census rows above include the siblings each finding reached.

| Finding | Class | Fix |
| --- | --- | --- |
| F1 | Diagnosis stated as a requirement or guarantee | G014, G024 and G039 say the total latency does not show which step waits (G014 and G039: look at the steps before automating) and that a low survey score is followed by interviews, not that interviews find what to fix. |
| F2 | Setup facts behind an investment or queue judgment | The early-stage scenario rules out provisioning scripts and manual waits (provider self-service console); the SRE case says every product team's release waits in the SRE group's queue for approval. |
| F3 | Descriptor generation credited to the cited example | G013 and G025 say to put the descriptor in the template and register it when the template publishes a repository; the Backstage example is cited only for publish-then-register. |
| F4 | Capability promised to remove an incident delay | Task 1's hint (G028) and answer (G029), Quiz 6's stem and Task 4's prompt ask which capability records the owner and dashboard. |

## Verification before review

Main's `verify_module --skip-source-check` passed the lesson at tier T0 with all gates true. The packet built with exit 0 and no coverage gap.
