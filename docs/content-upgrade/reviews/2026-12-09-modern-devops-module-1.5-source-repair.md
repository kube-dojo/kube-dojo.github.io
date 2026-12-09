# Modern DevOps 1.5 source preparation

## Baseline

On 2026-12-09, `origin/main` at `fe71556ae17764df992242436bcfac9a38c50eac` contained the 518-line English lesson, Git blob `d58f7890520c382ae0d3275c3e38675ca12cb5a9`, SHA-256 `ba0182d8e1ebb5a5801914016cbd3822032a59ad74e213555d8f7637a91d50dc`. This preparation is grok-4.7 (xAI, native Grok CLI, high effort). The round verifier sits outside xAI. [Prerequisites card](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) · [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

The repaired page is commit `1e899687d2dbf97458daabbd118f7d65ba5fbb91`, blob `23f92722bfc491b7d66216f6ffa62407f77edf48`, 338 lines, SHA-256 `2eac139f5f37ea3e318cebdabd236dd1860163a06299c9ee516290d94b578607`.

## Independent baseline diagnosis

Gemini 4 Neon High (Google, native AGY, high effort) reviewed the unchanged 518-line page on pinned head `b29041b2117a9cedcb73c6a17353fe6e238d7b21`. Read-only task `turn-kd-39-md15prep-ed1`, nonce `8e38cd6468864653b74edf6fd0bdf795`, started 2026-12-09T04:48:44Z, finished 2026-12-09T04:54:01Z. The reply's own `date -u` is Wed Dec 9 04:49:06 AM UTC 2026. Prompt SHA-256 `9df68769e040b0da7a63fd165b3172cbddf402f21545bcaa73237700a5427fc2`. Raw result SHA-256 `304e11baa1cf5e75cd45ff9b26cc09437717e1041bea0aca378b9ebc82d3788d`. The verbatim reply, with host paths replaced by `[redacted]`, is [2026-12-09-modern-devops-module-1.5-baseline-editorial.md](2026-12-09-modern-devops-module-1.5-baseline-editorial.md).

Verdict `NEEDS_CHANGES` on those baseline bytes. Citation Gate FAIL. Module sum 25/40 (D1=4, D2–D8=3). Lab sum 14/25 (L1=4, L2=2, L3=3, L4=2, L5=3). All five prediction clauses failed. Those scores are not scores of the repaired page.

## Scope and outcomes

The learner arrives from Modern DevOps 1.1–1.4. The lesson teaches the durable platform spine: a platform as a product for internal users, a golden path as a template plus documentation, self-service with an escape hatch, cognitive load, the thinnest viable layer, the different questions answered by platform engineering, site reliability engineering, and DevOps, and when not to thicken the platform. Tool names from the white paper's example table stay in one dated snapshot. No Kubernetes behaviour is taught, so the page states no Kubernetes version.

| Outcome | Where the repaired page teaches and checks it |
| --- | --- |
| Design a platform boundary with an escape hatch | White-paper definition, optional-and-composable attribute, and the graph-database example. Exercise task 1 and success criterion 1. |
| Compare platform engineering, SRE, and DevOps by the question each answers | Three glossary paragraphs, the comparison table, the incident advice, quiz 1, and success criterion 2. |
| Evaluate further investment by the cost of a higher maturity level | Maturity-model funding sentence, provisional interface, and adoption states. Exercise task 3, the wiki transfer case, and success criterion 3. |
| Formulate a golden path as a template and documentation | White-paper golden-path example and the maturity model's paved-road level. Exercise task 1 and success criterion 4. |
| Measure with satisfaction, request-to-fulfillment, and the four DORA metrics the white paper names | White-paper measurement groups. Exercise task 4 and success criterion 5. |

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

## Lab applicability

`lab_execution: not_applicable`.

Exact check on blob `23f92722bfc491b7d66216f6ffa62407f77edf48` (338 lines), page SHA-256 `2eac139f5f37ea3e318cebdabd236dd1860163a06299c9ee516290d94b578607`. `scripts.labs.lab_proof inventory` at 2026-12-09T05:16:31Z, default section `## Hands-On Exercise`, returned `blocks: []`. That section match is a prefix, so it covers line 226 `## Hands-On Exercise: Design one platform slice` through the next `## ` heading at line 328 (`## Sources`). `hands_on_exercise_lines=226..327`. `fences_in_exercise=[]`. `shell_or_console_fences_anywhere=[]`. `other_fences=[]`. A search of the whole page found no opening fence. The exercise asks the learner to design on paper. Illustrative names in the snapshot table are the white paper's example cells, not commands.

## Source packet and omission census

The main builder prepared the [canonical seed](../../citation-seeds/prerequisites-modern-devops-module-1.5-platform-engineering.json) at the repaired page bytes. 170 claims, 40 `author_guidance`, 11 sources (6 git objects: this page and the five sibling lessons that are linked, plus 5 HTTPS captures). Seed SHA-256 `c1c2c02bc3ff50c7e3c07c9a2e7bc97fedbd07f6492b8c0a374e203e32159b49`. Scratch packet SHA-256 `5876a37f25a31918e66fb1ed9784be22bca6548195af11d522e19ab0d3f46883`. Seed and packet both exited 0. Literal gaps 0. Link gaps 0. Waivers: none. No lab-proof file is a candidate.

The claim spans are a partition of lines 1–338: every line is in exactly one span, and every non-blank line is inside that span's claim text. Uncovered statements: zero.

| Lines | What the claims cover |
| --- | --- |
| 1–16 | Frontmatter, complexity, time, and the four prerequisite title-and-route links. |
| 17–26 | Learning outcomes. These are the lesson's intentions. |
| 27–51 | The opening hypothetical, the white paper's reasons to invest, the glossary definition, and the thinnest-layer paragraph. |
| 52–77 | Platform as a product, golden path, self-service, and the three labelled advice paragraphs. |
| 78–107 | Cognitive load, thinnest viable platform, the three glossary entries, and the comparison table. |
| 108–145 | When not to thicken the platform, the dated snapshot, and every capability row. |
| 146–181 | Pattern rows, the decision list, the Team Topologies glossary bullet, and the common-mistake rows. Each advice row is its own guidance claim. |
| 182–225 | Quiz prompts and the sourced answers. |
| 226–327 | Design exercise, five tasks, four transfer cases, and the success criteria. Hypotheticals cite this page. Advice cites the captures. |
| 328–338 | The five source links and the Module 1.6 title-and-route link. |

Round batches, at most 12 claims, in seed order. Batch 1 also carries the whole-page omission census above.

| Batch | Claims |
| --- | --- |
| 1 | MD15-C001–MD15-C012, plus this census |
| 2 | MD15-C013–MD15-C023 |
| 3 | MD15-C024–MD15-C033 |
| 4 | MD15-G004–MD15-C042 |
| 5 | MD15-C043–MD15-C051 |
| 6 | MD15-C052–MD15-C063 |
| 7 | MD15-C064–MD15-G018 |
| 8 | MD15-G019–MD15-G026 |
| 9 | MD15-G027–MD15-C079 |
| 10 | MD15-G030–MD15-C089 |
| 11 | MD15-C090–MD15-C099 |
| 12 | MD15-C100–MD15-C109 |
| 13 | MD15-G036–MD15-C118 |
| 14 | MD15-C119–MD15-C128 |
| 15 | MD15-C129–MD15-C130 (2) |

The guidance record for the final editorial is [2026-12-09-modern-devops-module-1.5-guidance-record.md](2026-12-09-modern-devops-module-1.5-guidance-record.md).
