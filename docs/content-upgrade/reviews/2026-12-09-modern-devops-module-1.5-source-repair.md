# Modern DevOps 1.5 source preparation

## Baseline

On 2026-12-09, `origin/main` at `fe71556ae17764df992242436bcfac9a38c50eac` contained the 518-line English lesson, Git blob `d58f7890520c382ae0d3275c3e38675ca12cb5a9`, SHA-256 `ba0182d8e1ebb5a5801914016cbd3822032a59ad74e213555d8f7637a91d50dc`. This preparation is grok-4.7 (xAI, native Grok CLI, high effort). The round verifier sits outside xAI. [Prerequisites card](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) · [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

The first repair, the page the second editorial scored, is commit `1e899687d2dbf97458daabbd118f7d65ba5fbb91`, blob `23f92722bfc491b7d66216f6ffa62407f77edf48`, 338 lines, SHA-256 `2eac139f5f37ea3e318cebdabd236dd1860163a06299c9ee516290d94b578607`. The page bytes this record now binds are commit `5aefe2df0a3de2b2bbef263b19d23e7510c8d05b`, blob `4f208c1d40ca87abde6e6bddca6bdca702255921`, 395 lines, SHA-256 `355a74a3709d7de923f925a60cf21ca0385f92e4a560e83f03bc2b0ee3023eea`.

## Independent baseline diagnosis

Gemini 4 Neon High (Google, native AGY, high effort) reviewed the unchanged 518-line page on pinned head `b29041b2117a9cedcb73c6a17353fe6e238d7b21`. Read-only task `turn-kd-39-md15prep-ed1`, nonce `8e38cd6468864653b74edf6fd0bdf795`, started 2026-12-09T04:48:44Z, finished 2026-12-09T04:54:01Z. The reply's own `date -u` is Wed Dec 9 04:49:06 AM UTC 2026. Prompt SHA-256 `9df68769e040b0da7a63fd165b3172cbddf402f21545bcaa73237700a5427fc2`. Raw result SHA-256 `304e11baa1cf5e75cd45ff9b26cc09437717e1041bea0aca378b9ebc82d3788d`. The verbatim reply, with host paths replaced by `[redacted]`, is [2026-12-09-modern-devops-module-1.5-baseline-editorial.md](2026-12-09-modern-devops-module-1.5-baseline-editorial.md).

Verdict `NEEDS_CHANGES` on those baseline bytes. Citation Gate FAIL. Module sum 25/40 (D1=4, D2–D8=3). Lab sum 14/25 (L1=4, L2=2, L3=3, L4=2, L5=3). All five prediction clauses failed. Those scores are not scores of the repaired page.

## Scope and outcomes

The learner arrives from Modern DevOps 1.1–1.4. The lesson teaches the durable platform spine: a platform as a product for internal users, a golden path as a template plus documentation, self-service with an escape hatch, cognitive load, the thinnest viable layer, the different questions answered by platform engineering, site reliability engineering, and DevOps, and when not to thicken the platform. Tool names from the white paper's example table stay in one dated snapshot. No Kubernetes behaviour is taught, so the page states no Kubernetes version.

| Outcome | Where the repaired page teaches and checks it |
| --- | --- |
| Design a platform boundary with an escape hatch | White-paper definition, optional-and-composable attribute, the graph-database example, and the worked-example boundary table. Exercise task 6 and success criterion 1. |
| Compare platform engineering, SRE, and DevOps by the question each answers | Three glossary paragraphs, the comparison table, the incident advice, quiz 1, exercise task 1, and success criterion 2. |
| Evaluate further investment by the cost of a higher maturity level | Maturity-model funding sentence, provisional interface, and adoption states. Exercise task 5, the wiki transfer case, and success criterion 3. |
| Formulate a golden path as a template and documentation | White-paper golden-path example, the maturity model's paved-road level, quiz 2, exercise task 6, and success criterion 4. |
| Measure with satisfaction, request-to-fulfillment, and the four DORA metrics the white paper names | The measuring section (the three groups and the smallest viable effort), quiz 5, exercise task 4, and success criterion 5. |

No stated outcome was removed. The cuts below remove unsourced vendor tours, invented quantities, and a Kubernetes version pin. Effect on each stated outcome: none. The same outcomes are still taught from the CNCF Platforms White Paper, the Platform Engineering Maturity Model, the Platforms Working Group glossary, and the Cloud Native Glossary entries for DevOps and site reliability engineering, at tag-app-delivery `cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d` and the glossary markdown pages captured with this preparation.

## Findings and cuts

| Baseline finding | Disposition | Outcome effect |
| --- | --- | --- |
| F1. Unsourced vendor, chronology, Gartner, DORA, and bare Sources claims | Cut Port, Humanitec, Kratix, Score, the Backstage chronology, the 2019 Team Topologies date, and the Gartner figure. DORA metrics remain only as the four names the white paper attributes to Google's DevOps Research and Assessment institute. Sources are the five captured pages, each linked inline. | None. The measurement outcome still names those four metrics. |
| F2. Vendor facts outside one dated snapshot | One snapshot table, headed as of 2026-12, copies the white paper's capability rows and the header "Example CNCF/CDF Projects." Projects in a cell are peers under that header. | None. |
| F3. "Most recognizable" leadership wording | Cut. | None. |
| F4. Invented quantities (40–50 engineers, a quarter of their week, the first half hour) | Cut. | None. The investment outcome uses the maturity model's funding and time cost. |
| F5. Combined or synthetic YAML | Cut every fence, including the Backstage, Score, and Kratix examples. | None. The exercise is a design exercise and does not ask for a file format. |
| F6. Next Module paraphrase and a title that was not the sibling's title | Next Module is the exact title and route of Module 1.6. Prerequisites are the exact titles and routes of Modules 1.1–1.4. | None. |
| F7. Kubernetes 1.35+ against exam pin 1.37 | Cut. The page no longer states a Kubernetes version or a Kubernetes behaviour. | None. |
| F8. Prediction cards that duplicated prompts, lacked a heading, or inverted polarity | One in-body pause before the self-service reveal. Four transfer cases under "Transfer: four platform decisions," each with the failure hidden until the learner writes. | None. The evaluate and formulate outcomes are what those cases practise. |
| F9. Untaught Crossplane quiz, a success criterion with no task, NestJS/EKS, and a kubectl aside | Cut. Quiz items now ask only what the white paper or the glossaries state. | None. |
| F10. Patterns repeated as Common Mistakes without a new decision | Both tables remain, and each row is a labelled lesson-advice cell tied to a captured sentence. | None. |

Hub drift: none. The hub row is still "Platform Engineering Concepts", 80–110 min, "Explore internal developer platforms and their operating models." This preparation does not edit the hub.

## Editorial on the first repair

Gemini 4 Neon High (Google, native AGY, high effort) reviewed the 338-line page on pinned head `e0bb8b6e6e9394a42bfca40d2bab4d7933393366`. Read-only task `turn-kd-39-md15prep-ed2`, nonce `5ef758243ce949288529c28ed4e21b67`, started 2026-12-09T05:26:06Z, finished 2026-12-09T05:31:13Z, duration 297.303 seconds, return code 0. The reply's own `date -u` is Wed Dec 9 05:26:26 AM UTC 2026. Prompt SHA-256 `fa7fb3a391bb1541f28a8504c1267d2818dc22bc43f0a47ab2cf6a498fc5b14d`. Raw result SHA-256 `aa13dc4ff6571bc78c3f9b590406a3ed036e9debb8226a1687f9d6fc5c121894`. The worktree was clean on exit. Those scores belong to the 338-line page, not to the 395-line page.

Verdict `NEEDS_CHANGES`. Citation Gate PASS. All 40 guidance claims on that page carried an advice label and did not overclaim their premises. Module sum 25/40 (D1=3, D2=3, D3=3, D4=4, D5=3, D6=3, D7=3, D8=3). Lab sum 15/25 (L1=4, L2=2, L3=3, L4=2, L5=4). Prediction clauses 2 and 3 failed. Clauses 1 and 4 passed. The reply did not mark clause 5 as a failure.

| Finding on the 338-line page | Disposition on the 395-line page | Outcome effect |
| --- | --- | --- |
| Outcome 5 (measure) was untaught in the body and then tested by quiz 5, task 4, and success criterion 5 | Added `## Measuring a platform` before the patterns: the white paper's three groups, the named metrics, and the smallest viable effort. Quiz 5 is now a funding scenario whose advice starts from a named measure. Task 4 states which roadmap decision each measure can change. | The measure outcome is now taught in the body before it is checked. |
| The in-body pause used self-service and cognitive load before those sections and repeated transfer card 3 | The pause now asks who keeps the backing implementation, the split already taught above it. | None. |
| The comparison row labelled SRE practitioners as the people served | The row is now "Primary actor named in the cited definition." The platform cell names the platform team. | None. |
| Transfer card titles and one task summary leaked the sourced conclusion | Card 1 is "A director wants the highest label" / "Evaluate the proposal." Card 3 is "A response that says ready" / "Read the feedback." Task 5's summary is "Compare the two options." The sourced conclusion stays inside the advice disclosure. | None. |
| Success criterion 2 had no exercise task, and quiz 2 was recall | Task 1 classifies the manual approval as the DevOps question and the database wait as the platform question, and it says this scenario does not state a production failure. Quiz 2 is a scenario whose advice opens on the white paper's golden path. | The compare outcome now has an exercise task. The formulate outcome now has a scenario as well as task 6. |
| No hint before the answer, and the hardest task came first | Six tasks, each with a pointer hint before the answer, ordered from classification to the integrated path. A stretch asks for one capability the slice will not operate. | None. The five stated outcomes remain. The stretch practises the boundary outcome's escape hatch. |
| `## Did You Know?` repeated the thinnest-viable-platform sentence | Section deleted. That sentence remains in the cognitive-load section. | None. |
| The mistake row "Promising equal support for every database" repeated the pattern row | Row deleted. The pattern row still says to start with one capability and to publish the escape hatch. | None. |
| No worked example before the exercise, and Modules 1.1–1.4 were named only in the prerequisites | One worked example immediately before the exercise. It links Modules 1.1–1.4 by exact title and route and restates white-paper sentences already on the page. | None. |

Also applied: the phrase "The same paper" now carries the white-paper link; "the CNCF glossary" is "the glossary entries below"; the transfer opener is "These cases practise the outcomes listed at the top of this lesson." The two "Stay inside those words" sentences were removed.

## Lab applicability

`lab_execution: not_applicable`.

The inventory on the 338-line blob `23f92722bfc491b7d66216f6ffa62407f77edf48` at 2026-12-09T05:16:31Z also returned `blocks: []` (`hands_on_exercise_lines=226..327`). That check does not bind the current page.

Exact check on blob `4f208c1d40ca87abde6e6bddca6bdca702255921` (395 lines), page SHA-256 `355a74a3709d7de923f925a60cf21ca0385f92e4a560e83f03bc2b0ee3023eea`. `scripts.labs.lab_proof inventory` at 2026-12-09T05:39:20Z, default section `## Hands-On Exercise`, returned `blocks: []`. That section match is a prefix, so it covers line 237 `## Hands-On Exercise: Design one platform slice` through the next `## ` heading at line 385 (`## Sources`). `hands_on_exercise_lines=237..384`. `fences_in_exercise=[]`. `shell_or_console_fences_anywhere=[]`. `other_fences=[]`. A search of the whole page found no opening fence. The exercise asks the learner to design on paper. Illustrative names in the snapshot table are the white paper's example cells, not commands. No lab-proof file is part of this preparation.

## Source packet and omission census

The 170-claim seed (SHA-256 `c1c2c02bc3ff50c7e3c07c9a2e7bc97fedbd07f6492b8c0a374e203e32159b49`, 40 `author_guidance`, packet SHA-256 `5876a37f25a31918e66fb1ed9784be22bca6548195af11d522e19ab0d3f46883`) bound the 338-line page and is superseded.

The main builder reseeded the [canonical seed](../../citation-seeds/prerequisites-modern-devops-module-1.5-platform-engineering.json) at the 395-line page bytes on 2026-12-09T05:38:49Z. 199 claims, 42 `author_guidance`, 11 sources (6 git objects: this page and the five sibling lessons that are linked, plus 5 HTTPS captures). Seed SHA-256 `3ed8b259c32cdd379c00ba5c4e763e97eb23f0337ab968e43d02684ffad4b612`. Scratch packet rebuilt 2026-12-09T05:42:09Z, exit 0, SHA-256 `63227a5d7482f7d66dfacd3d8d52c1fbc7b91a56cf1e5e89e8914ffdb9d42291`, `guidance_policy` `author-guidance-v1`. Literal gaps 0. Link gaps 0. Waivers: none. No lab-proof file is a candidate.

The claim spans are a partition of lines 1–395: every line is in exactly one span. Uncovered statements: zero.

| Lines | What the claims cover |
| --- | --- |
| 1–16 | Frontmatter, complexity, time, and the four prerequisite title-and-route links. |
| 17–26 | Learning outcomes. These are the lesson's intentions. |
| 27–51 | The opening hypothetical, the white paper's reasons to invest, the glossary definition, the pause, and the thinnest-layer paragraph. |
| 52–77 | Platform as a product, golden path, self-service, and the three labelled advice paragraphs. |
| 78–107 | Cognitive load, thinnest viable platform, the three glossary entries, and the comparison table. |
| 108–145 | When not to thicken the platform, the dated snapshot, and every capability row. |
| 146–151 | The measuring section: three groups, named metrics, and the smallest viable effort. |
| 152–182 | Pattern rows, the decision list, and the common-mistake rows. Each advice row is its own guidance claim. |
| 183–226 | Quiz prompts and the sourced answers. |
| 227–236 | The worked example: sibling title-and-route links and the white-paper boundary table. |
| 237–384 | Design exercise, six tasks with hints, four transfer cases, and the success criteria. Hypotheticals cite this page. Advice cites the captures. |
| 385–395 | The five source links and the Module 1.6 title-and-route link. |

Round batches, at most 12 claims, in seed order. Batch 1 also carries the whole-page omission census above.

| Batch | Claims |
| --- | --- |
| 1 | MD15-C001–MD15-C012, plus this census |
| 2 | MD15-C013–MD15-C023 |
| 3 | MD15-C024–MD15-C033 |
| 4 | MD15-G004–MD15-C042 |
| 5 | MD15-C043–MD15-C051 |
| 6 | MD15-C052–MD15-C063 |
| 7 | MD15-C064–MD15-G016 |
| 8 | MD15-G017–MD15-G025 |
| 9 | MD15-G026–MD15-C079 |
| 10 | MD15-G030–MD15-C088 |
| 11 | MD15-C089–MD15-C100 |
| 12 | MD15-C101–MD15-C110 |
| 13 | MD15-C111–MD15-C121 |
| 14 | MD15-C122–MD15-C131 |
| 15 | MD15-C132–MD15-G039 |
| 16 | MD15-C142–MD15-G042 |
| 17 | MD15-C151–MD15-C157 (7) |

The guidance record for the next editorial is [2026-12-09-modern-devops-module-1.5-guidance-record.md](2026-12-09-modern-devops-module-1.5-guidance-record.md). 42 `author_guidance` claims.

## Editorial on the 395-line page

Gemini 4 Neon High (Google, native AGY, high effort) reviewed the 395-line page on pinned head `e5b87a5cd2447a45d90f7577fe33256633a0a978`. Read-only task `turn-kd-39-md15prep-ed3`, nonce `015d4ade4b564f16a29acabf09670e3c`, started 2026-12-09T05:44:51Z, finished 2026-12-09T05:51:14Z, duration 371.397 seconds, return code 0. The reply's own `date -u` is Wed Dec 9 05:45:15 AM UTC 2026. Prompt SHA-256 `befe16ac7375d4be7d9b35ba1b1c53a7ed72caf703b2d530c2e55ac42242a528`. Raw result SHA-256 `7590d04563011e364d6614234e1e756cceff12624b8a7f6c9dfc45734bdcd72b`. The worktree was clean on exit. The page digest matched `355a74a3709d7de923f925a60cf21ca0385f92e4a560e83f03bc2b0ee3023eea`.

Verdict `NEEDS_CHANGES`. Citation Gate PASS. 41 of 42 guidance claims had no premise overclaim. `MD15-G019` (line 169) overclaims: it calls pipelines, databases, and observability the white paper's starting set, where the paper's wording is a hedged example.

Module sum 29/40 (D1=5, D2=3, D3=3, D4=4, D5=4, D6=3, D7=3, D8=4). Lab sum 19/25 (L1=4, L2=4, L3=4, L4=3, L5=4). Prediction clauses 1, 4, and 5 passed. Clauses 2 and 3 failed.

| Finding | Where | Status |
| --- | --- | --- |
| Transfer card 2 repeats quiz 2 | Lines 350–357 and 191–195 | Open. Awaiting the lead's decision before another page edit. |
| Worked example sits under the quiz and does not walk the opening scenario | Lines 227–235 | Open. Same hold. |
| Closed starting set, and the examples are named before the challenges sentence | Lines 169, 72, and 112. Claim `MD15-G019` | Open. Same hold. |
| Hints only point at a section | Lines 245–329 | Open. This is the L4 miss. |
| One pause, then a long passive stretch, an ungrouped snapshot, and repeated pattern prose | Lines 52–182 | Open. This is the D3, D6, and D7 miss. |
| Card 3 summary says "Read the feedback" | Line 362 | Open. This is the clause 3 miss. |

This was the one repeat the brief allows. No further editorial is launched until the lead decides. The page bytes are unchanged by this section.
