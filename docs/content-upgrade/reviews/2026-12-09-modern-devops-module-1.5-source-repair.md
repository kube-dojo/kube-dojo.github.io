# Modern DevOps 1.5 source-round preparation, second writer (#2278)

Recorded 2026-12-09T07:04:25Z (`date -u` printed `Wed Dec  9 07:04:25 AM UTC 2026`). This record describes the page this preparation seeds. It replaces the earlier preparation record of the same name from [PR #4577](https://github.com/kube-dojo/kube-dojo.github.io/pull/4577), which described a different candidate page.

Writer: Claude Opus 5.5 (Anthropic), dispatch task `turn-kd-39-md15prep2`, commits carry `X-Agent: claude/turn-kd-39-md15prep2`. The round verifier will be GPT 6.2 Sol (OpenAI), outside Anthropic. [Prerequisites card](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) · [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Takeover and credit

Lead ruling MD15P-HANDOFF (turn-kd-39) moved the page to this writer after the Grok 4.7 (xAI) preparation in PR #4577 stopped below the editorial floors after four Neon editorials (module 25, 25, 29, 28 of 40; lab 14, 15, 19, 19 of 25). That preparation's last commit is `3424aa79c462a14799f2c0d20cf096c19927c292`. This preparation keeps from it:

- The five captured CNCF sources, unchanged: the Platforms White Paper, the Platform Engineering Maturity Model and the Platforms Working Group glossary at tag-app-delivery `cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d`, and the Cloud Native Glossary markdown pages for DevOps and site reliability engineering.
- The white paper's capability table as the single dated tool table, the three-discipline comparison table, and the FinTech-Fast design exercise frame.
- The baseline editorial on main's bytes, [2026-12-09-modern-devops-module-1.5-baseline-editorial.md](2026-12-09-modern-devops-module-1.5-baseline-editorial.md), and the fourth editorial on Grok's last page, [2026-12-09-modern-devops-module-1.5-ed4-editorial.md](2026-12-09-modern-devops-module-1.5-ed4-editorial.md). Both are Gemini 4 Neon High calls made by the earlier preparation. The baseline call is this preparation's diagnosis of main's bytes.

The page on main before both preparations has a mixed authoring history; its teaching structure (the "you build it, you run it" problem, golden paths with an escape hatch, an inspectable abstraction, a service catalog, the role split, and when not to build) is the base this preparation rebuilt on sourced ground.

## Baseline

`origin/main` at `3f4d775791aa7fc8dcecfe1601b238158a279bd8` holds the 518-line lesson, Git blob `d58f7890520c382ae0d3275c3e38675ca12cb5a9`, SHA-256 `ba0182d8e1ebb5a5801914016cbd3822032a59ad74e213555d8f7637a91d50dc`. The baseline editorial reviewed those bytes on pinned head `b29041b2117a9cedcb73c6a17353fe6e238d7b21`: `NEEDS_CHANGES`, Citation Gate FAIL, module 25/40 (D1 4, D2–D8 3), lab 14/25 (L1 4, L2 2, L3 3, L4 2, L5 3), all five prediction clauses failed.

## Page metadata

The title is "Module 1.5: Platform Engineering Concepts", the published slug is `prerequisites/modern-devops/module-1.5-platform-engineering`, the sidebar order is 6 and `revision_pending` is false. The complexity is MEDIUM. The 80–110 minute planning range comes from the existing lesson and the Modern DevOps hub table. It allows time for a long-form read and the design exercise. The entry prerequisites are Modules 1.1 to 1.4 of this section, because the hub says to continue to 1.5 after 1.1–1.4. The next module is Module 1.6, "Security Practices (DevSecOps)". The capability table's heading date, 2026-12, is the retrieval date of the white-paper capture, 2026-12-09. The page states no Kubernetes version and teaches no Kubernetes behaviour.

## Outcomes and where they are taught

| Outcome (page lines 19–23) | Teaching | Practice and assessment |
| --- | --- | --- |
| Design a boundary between platform interfaces, provider implementations, and product-team capabilities | "What an internal platform is" (provide and implement, capability and provider, the figure, the identity prediction); "The shape of a good abstraction"; "Optional paths and the escape hatch" | Quiz 3; Task 2; success criterion 1 |
| Compare platform engineering, SRE, and DevOps by the problem each addresses | "Platform engineering, site reliability engineering, and DevOps" and its table | Quiz 1; Task 1; the third transfer case; success criterion 2 |
| Evaluate further investment with repeated requests, manual fulfillment, and maturity levels | "Reading the maturity model" (aspects and level names); "Platform as a product" (investment levels); "When not to build, or thicken, a platform"; the decision flow | Quiz 2; Quiz 4; Task 5; the first transfer case; success criterion 3 |
| Formulate a golden path: template, documentation, request path, support boundary | "Golden paths and self-service" (path, drift, self-service, the button prediction); the worked catalog example | Quiz 6; Task 3; Task 4; the second transfer case; success criterion 4 |
| Measure with measures that change a roadmap decision | "Measuring a platform" and its table | Quiz 5; Quiz 7; Task 6; the fourth transfer case; success criterion 5 |

## Section map from main's page

Every material cut below names its effect on the stated outcomes. No stated outcome was removed. Outcome wording was narrowed where main's wording promised what no captured source supports. Each narrowing:

| Main's outcome | Repaired outcome | Each dimension of main's outcome and where it went |
| --- | --- | --- |
| 1. Design an Internal Developer Platform architecture that reduces cognitive load while preserving developer autonomy | Design a boundary between platform interfaces, provider implementations, and product-team capabilities | IDP architecture: the four-layer design (portal, catalog, templates, orchestrator) is no longer designed; the learner designs the boundary the white paper describes (figure, Task 2). Reducing cognitive load: kept, taught from the glossary's three load types and the white paper's attribute. Preserving autonomy: kept as the optional-and-composable escape hatch (Quiz 3, Task 2). |
| 2. Compare Platform Engineering, SRE, and DevOps by their customers, artifacts, and operating models | Compare them by the problem each one addresses | Customers: dropped, the glossary definitions do not state one. Artifacts: kept as the table's "what does it produce" row. Operating models: dropped, the definitions do not state one. Main's five-row table (goal, customer, artifacts, operating model, KPIs) became three rows the definitions support: the problem addressed, who does the work, and what it produces. Still assessed in Quiz 1, Task 1, and the third transfer case. |
| 3. Evaluate whether an organization is ready for a platform initiative using deployment flow, ownership, and support metrics | Evaluate whether further investment is worth its cost, using repeated requests, manual fulfillment, and maturity-model levels | Deployment flow: dropped as a readiness threshold; delivery measures now appear only under measurement (DORA row, Task 6). Ownership: moved from a readiness signal to catalog practice (the worked catalog example, Quiz 6, Task 4); it no longer feeds the investment decision. Support metrics: dropped, no captured source gives them. The investment decision now rests on three signals: several teams repeating the same work, routine work that depends on one expert, and standard requests that wait on manual steps, plus the maturity model's cost of each higher level (decision flow, Quiz 4, Task 5, first transfer case). |
| 4. Formulate Golden Paths that encode safe defaults without turning the platform into a cage | Formulate a golden path: template, documentation, request path, support boundary | Encoding safe defaults: the list of specific defaults (base images, probes, alert severities) was dropped; "compliant and tested patterns" comes from the maturity model's standard-tooling level. Not a cage: kept as the optional-and-composable escape hatch and the support boundary (Task 3). |
| 5. Measure platform adoption and developer satisfaction with product-style feedback loops and engineering metrics | Measure with measures that can change a roadmap decision, from the white paper's groups | Adoption: kept as active users and retention. Developer satisfaction: kept as satisfaction surveys such as NPS. Product-style feedback loops: kept as the white paper's research methods (interviews, hackathons, issue trackers and surveys, observation) in Task 6. Engineering metrics: kept as the four DORA metrics. Dropped: unsourced KPIs named on main (voluntary adoption rate, self-service success rate, time-to-first-commit as a KPI). |

| Main lines | Main content | Disposition | Effect on the outcomes |
| --- | --- | --- | --- |
| 1–25 | Frontmatter, banner, five outcomes | Kept title, slug, order, time range. Prerequisites now link Modules 1.1–1.4. Outcomes kept with sourced wording. | None removed. |
| 27–33 | Payments-company scenario with tool names, team counts, and the "you build it" story | Kept as a shorter `Hypothetical scenario:` without product names, followed by the white paper's account of responsibility shifting to product teams. | Same motivation, now sourced. |
| 35–58 | "Breaking point": cognitive-load story, three anti-patterns, platform contract, `kubectl` aside, Kubernetes 1.35+ mentions | Cognitive load now uses the glossary's three load types and the maturity model's first interface level. Ticket operations, copied infrastructure, and the local expert survive as the maturity model's adoption, interface, and investment examples. The `kubectl` aside and the version pins were cut. | No outcome depended on the aside or the version. |
| 60–83 | What platform engineering is; renaming; product accountability; opinionated not authoritarian; city analogy; emotional trap; prediction | Definition from the glossary and white paper. Renaming now uses the maturity model's dedicated-team level. Product thinking uses the white paper's attributes and team jobs. The city analogy and the "emotional trap" paragraph were cut; the optional-and-composable attribute carries "opinionated, not authoritarian". | Outcome 1 keeps the boundary; outcome 3 keeps the investment levels. |
| 85–110 | Golden paths, narrow first workload with named stack, what paths encode, abstraction level, richer contract, inspection prediction, escape hatch, deprecation policy | Golden path, drift, and self-service come from the white paper and the maturity model. The abstraction question is now the white paper's encapsulate-but-configure-and-observe rule with the maturity model's API example. The escape hatch is the white paper's graph-database example. The named stack and the "hide Kubernetes" prediction were cut. Deprecation is carried by the maturity model's point that most work comes after release. | Outcome 4 keeps template, documentation, request path, and support boundary; outcome 1 keeps the escape hatch. |
| 112–134 | IDP four-layer architecture and the orchestrator diagram | The diagram was corrected, not deleted: it now shows platform users, the three interface types, and the two provider types the white paper names (see "Diagrams"). The orchestrator box and its tool labels were removed because no captured source defines them. | Outcome 1 keeps the boundary figure. The orchestrator concept is no longer taught; self-service is taught from the white paper's attribute instead. |
| 136–217 | Backstage history and leadership claim; catalog YAML with plugin annotations; Port; Humanitec and Score YAML; Kratix YAML; tool comparison | Vendor prose was cut. One Backstage descriptor example remains, reduced to fields the pinned descriptor-format page documents and labelled as an adaptation with fictional names. Tool names otherwise appear only in the dated capability table. | Outcome 4 keeps a concrete catalog artifact. No outcome required Port, Humanitec, Score, or Kratix. |
| 219–237 | Role clarity, five-row comparison table (goal, customer, artifacts, operating model, KPIs), incident test, automotive analogy | Three glossary definitions and a three-row table by problem addressed, who does the work, and what it produces. The customer, operating-model and KPI rows were cut because the glossary definitions state none of them. The incident test survives as labelled advice. The automotive analogy was cut. | Outcome 2 kept, narrowed from "customers, artifacts, and operating models" to "the problem each one addresses" (see the narrowing table above). |
| 239–255 | When not to build: cost, Series-A story, platform of one, 40–50 engineer threshold, lead time, onboarding, shadow tax, incident chaos | Cost from the maturity model; the platform of one survives as a labelled scenario; signals now cite the maturity model's adoption and investment examples. The headcount threshold, the "quarter of their week", and the "first half hour" figures were cut as unsourced quantities. | Outcome 3 kept without invented thresholds. |
| 257–271 | Patterns and anti-patterns prose | Merged into the sections that teach each idea and into Common Mistakes, to remove the repetition the baseline editorial found. | None. |
| 273–292 | Decision framework prose and prediction | Replaced by a labelled decision flow (new Mermaid figure) whose three questions rest on sourced sections. | Outcome 3 kept. |
| 294–299 | Did You Know (Backstage date, Team Topologies year, Gartner forecast, DORA) | Replaced by three facts from the captured sources. | None depended on these. |
| 301–312 | Seven common mistakes | Kept as seven rows, each with a sourced cause and a labelled fix. | None. |
| 313–348 | Seven quiz questions | Kept seven, rewritten against the sourced teaching; the Crossplane startup question became a twelve-person-company question without tool names. | All five outcomes assessed. |
| 350–489 | FinTech-Fast exercise, six tasks with single solutions, cards A–D | Kept the company and six tasks, each with two hint tiers and feedback. The Terraform state-lock wait was cut because no task used it; the four waits now feed the tasks. Cards A–D were replaced by four transfer cases that practise different outcomes. | All outcomes practised; success criteria rewritten to match the tasks. |
| 491–518 | Success criteria, twelve-link source list, "Next Module" paraphrase | Success criteria match the tasks. Sources are the six captured sources. The next-module line is a title-and-route link. | None. |

## Diagrams

`git grep -n` for a mermaid fence on main's page finds one (line 120). The repaired page has two (lines 45 and 268).

| Figure | Disposition |
| --- | --- |
| Main line 120, portal to orchestrator to CI/CD, IaC, and runtime with tool labels | Corrected and kept as the boundary figure. Every node is a role the white paper or glossary names: platform users, web portal, APIs and CLIs, golden-path templates and documentation, third-party providers such as cloud service providers, and internal infrastructure teams. The caption says it is the lesson's drawing of the white paper's relationship, not a required architecture. |
| New, line 268 | Decision flow, labelled as lesson advice and as this lesson's summary, not a published model. |

## Lab decision

`lab_execution: not_applicable`. The exercise is a design exercise. The exact check is in "Lab inventory" below and binds the final blob.

## Lab inventory (exact check)

Recorded 2026-12-09T08:11:04Z (`date -u` printed `Wed Dec  9 08:11:04 AM UTC 2026`). `scripts/labs/lab_proof.py inventory` on the page reports one block in "## Hands-On Exercise": Task 4's YAML answer, language `yaml`, `run: skip`.

- Page blob `04bf248bc5be5620289368a00fc27a562995c4b8`, 582 lines, SHA-256 `72432d3a9e09e47542be86bf9e69d0965147cb0ef86ff834de9302c9686f79e9`.
- Exercise range: lines 359–562 ("## Hands-On Exercise: Design one platform slice" up to "### Success Criteria" at line 563).
- Fences in the exercise: one, lines 454–473, `yaml`, a catalog descriptor that answers Task 4. It is a reference artifact, not a command.
- Shell or console fences anywhere on the page: zero (`grep -cE '^```(bash|sh|shell|console|zsh)'` prints 0).
- Other fences: `mermaid` at 45–61 (boundary figure) and 268–279 (decision flow); `yaml` at 217–236 (the worked catalog example).

The learner runs no command, so no lab proof file is written and the seed has no `lab_run` candidate. A page change after this check needs a new check on the new blob.

## Fourth-editorial findings on the Grok page

| Finding | Disposition on this page |
| --- | --- |
| 1. Figure named tools no capture states, placed Crossplane in a different capability, added an unsourced orchestrator box and edges | The figure was redrawn from the white paper's relationship of users, platform interfaces, and capability providers. No tool name, no orchestrator box. Every node is seeded in MD15-C013; its caption, which names the white paper and the glossary, in MD15-C014. |
| 2. Opening prediction asked about a term before it was defined; MD15-G001 tied self-service to the orchestrator box | The first prediction (line 65) uses only terms taught in lines 35–63: portal, API, provider. Self-service is defined at line 112 before the second prediction at line 116. No advice refers to an orchestrator. |
| 3. Transfer opener promised practice the cards did not give | The opener names four topics, one per card: investment, a self-service response, the discipline split, measurement. |
| 4. Hints were one tier and restated prompts | Each of the six tasks has "Hint 1: where to look" and "Hint 2: a common mistake", then the feedback. Six of each. |
| 5. A state-file lock introduced and never used; disclaimer copy | The lock was cut. The four waits each feed a task (wait 1: Tasks 1 and 3; wait 2: Tasks 1, 2, and 6; wait 3: Task 1; wait 4: Tasks 1 and 4). No disclaimer sentence remains. |
| Nits | The starting-capability sentence names pipelines, databases, and observability where the white paper states them. The table heading reads "from the white paper, retrieved 2026-12" and names the commit. The decision list became one labelled flow. Common Mistakes rows give a sourced cause and a labelled fix. The route links in the old worked example were removed. Quiz answers label their advice. |

## Baseline-editorial findings on main's page

| Finding | Disposition |
| --- | --- |
| F1 unsourced facts and an untraceable source list | Every claim is seeded against six captured sources or committed files. The source list holds exactly those six. |
| F2 vendor facts outside one dated table | Tool names appear in the dated capability table and in one labelled Backstage descriptor example. |
| F3 leadership wording | Removed. |
| F4 invented quantities | Removed (headcount threshold, "a quarter of their week", "the first half hour"). |
| F5 combined YAML presented as upstream | Both YAML blocks start with comments saying they are lesson examples adapted from the descriptor format with fictional names; every field is documented on the captured page. |
| F6 next-module paraphrase | Title-and-route link only. |
| F7 Kubernetes 1.35+ mentions | Removed; no version is stated. |
| F8 prediction-card defects | Two in-body predictions with closed feedback; four transfer cards under their own heading after Task 6; no canned transitions. |
| F9 untaught assessment items; missing hints | Crossplane appears only in the table; quiz and tasks test taught material; two hint tiers per task. |
| F10 repetition between patterns and mistakes | One Common Mistakes table; the patterns prose was folded into the teaching sections. |

## Editorial 1 on this draft and its repair

Gemini 4 Neon High, task `turn-kd-39-md15prep2-ed1`, pinned head `b663cd62d8822fd4c9dc57fc25adedeb1e3b7e64`, 568-line page SHA-256 `a6a1af822cc069d237d0b285f25eddb4cad85d1000b06c78820f04af5017e79a`: NEEDS_CHANGES. Citation Gate PASS. Module 30/40 (D1 5, D2 3, D3 4, D4 4, D5 3, D6 3, D7 4, D8 4). Lab 22/25 (L1 5, L2 4, L3 5, L4 4, L5 4). Clause 3 FAIL. Guidance 43 of 43 labelled with no overclaim. Verbatim: [2026-12-09-modern-devops-module-1.5-prep2-editorial-1.md](2026-12-09-modern-devops-module-1.5-prep2-editorial-1.md).

| Class | Members | Repair | Outcome effect |
| --- | --- | --- | --- |
| Maturity-model aspects and level names used before they are taught; Quiz 2 grades "standard tooling" | The editorial's 14 member lines (investment, interface, operations, adoption, and measurement level references, and Quiz 2) | New section "Reading the maturity model" (line 76) with the model's own table of five aspects and four level names, and its independence and no-level-is-good-or-bad statements, before any level is used. The golden-path, standard-tooling, and self-service paragraphs now name the interface level. The Did You Know bullet that first named the aspects was replaced, since the map now teaches it. | Outcome 3 gains the map it relies on. No outcome removed. |
| Transfer `<summary>` lines that state or nudge the answer | Card 2 ("Check what the response leaves out"), Card 3 ("Split the charter") | Neutral summaries: "Evaluate the response", "Review the charter". The other card summaries ("Weigh the proposal", "Read the numbers") and the in-body summaries were checked and name no answer. | None. |
| Quiz scenario already answered in the body | Quiz 4 repeated the twelve-engineer portal scenario | Quiz 4 now gives mixed signals (repeated deployment scripts, no manual waits, no single expert) and asks which of two investments to fund. Card 1 moved to a company that already has a golden path and self-service database, so it no longer echoes the body scenario. | Outcome 3 still assessed, now on new conditions. |
| Nits | Caption vs users box; `default/` namespace; G016 range; Card 1 surface | The caption names the glossary for the users box; the worked-example bullet explains the `default` namespace. G016 ends at the last flow node; the fence close is not a claim. | None. |

The PR's "Incident dedup gate" check also failed on head `b663cd62`: the gate assigns the Log4Shell incident to another module, and the draft repeated it as the maturity model's operations example. That sentence was removed; the point it illustrated (most of a capability's cost comes after release) stays, sourced to the same paragraph of the maturity model.

## Class census before review

Recorded 2026-12-09T08:11:04Z. Commands run with `git grep` on the page at the bytes above.

| Class | Command | Members | Disposition |
| --- | --- | --- | --- |
| Audit voice, and the removed incident | `git grep -nE "does not say|does not state|does not describe|the page|this sentence|pinned|Log4Shell"` | 0 | None remain. |
| Universal words | `git grep -nwiE "always|never|only|all|every"` | 26 lines | Each is source-stated ("only when" managed providers or internal teams do not offer a capability; "instructs all teams"), inside a labelled scenario, prompt, or case, or inside labelled advice. One advice row was narrowed from "every capability" to "each capability a user provisions". |
| Tool and platform names outside the dated table (review F4 class) | `git grep -nE "Backstage|Crossplane|Argo|Port\b|Humanitec|Kratix|Terraform|GitHub Actions|Jenkins|Helm|Kubernetes|AWS|GCP|Azure"` | 11 lines | Table rows 197–204; Backstage only in the labelled worked example (215, 218), Quiz 6 (343), Task 4 (438, 455), and the source list (578). "on Kubernetes" was removed from the golden-path sentence. |
| Kubernetes version | `git grep -nE "1\.3[0-9]"` | 0 | None. |
| Invented quantities | `git grep -nE "[0-9]+ ?%|[0-9]{2,} (engineers|minutes|days|teams)"` | 1 | Line 11, the hub's planning range. |
| Hint tiers | `git grep -c "Hint 1"` / `"Hint 2"` | 6 / 6 | One of each per task. |
| Summaries that name an answer | every `<summary>` under the transfer heading and the two predictions | 0 after repair | See editorial 1 repair. |
| Measure-to-conclusion sentences (review F1, F2, F6; ruling MD15P2-ED4) | `git grep -n -i -E 'latency|retention|NPS|survey score|lead time|template count|visit count'` | 8 lines (measurement table rows, Quiz 5, Task 6, the fourth transfer case) | Each says what the measure shows and what it cannot locate: retention not why teams leave; an overall survey score not what to fix; end-to-end latency not which step waits; lead time not which step slows delivery; the template count not whether teams kept the template. Step timing, observation and interviews locate the cause. |
| Advice without a label | guidance record | 42 of 42 labelled | Every guidance span opens with **Lesson advice.** or sits under a labelled column header. |

## Guidance claims

42 `author_guidance` claims (MD15-G001 to MD15-G043; G023 was retired with the old Quiz 4). Premises and candidate sources per claim are in [2026-12-09-modern-devops-module-1.5-guidance-record.md](2026-12-09-modern-devops-module-1.5-guidance-record.md). No premise cites the lesson itself.

## Seed and packet

Canonical seed `docs/citation-seeds/prerequisites-modern-devops-module-1.5-platform-engineering.json`, SHA-256 `560d4ad3fb6d0b251cec231902c517b98fe22bf28af85056bb03ea41d793ad66`: 140 claims, 14 sources (6 external captures, 8 committed files). The scratch packet from main's builder (`build_source_receipt packet`, builder unchanged from main `3f4d775791aa7fc8dcecfe1601b238158a279bd8`) exited 0 with no candidate-coverage gap and no waiver; packet SHA-256 `4443347787dd81a4323aeff01aa7014ad7d8ee29b80188dea949cb7506aea477`. No lab-proof file is a candidate.


## Editorial 2 (bytes before the review fixes)

Gemini 4 Neon High, task `turn-kd-39-md15prep2-ed2`, pinned head `c193e7ec1d63b85c3a75474abc9512230da8a641`, 580-line page SHA-256 `76aad8c456b4baa14bebb76241e8171c1f06316e55001ed91742731a78516c82`: APPROVE. Citation Gate PASS. Module 35/40 (D1 5, D2 4, D3 4, D4 4, D5 5, D6 4, D7 4, D8 5), lab 23/25 (L1 5, L2 4, L3 5, L4 4, L5 5). Clauses 1–5 PASS. Guidance 42 of 42 labelled with no overclaim. All three editorial-1 classes verified resolved. Verbatim: [2026-12-09-modern-devops-module-1.5-prep2-editorial-2.md](2026-12-09-modern-devops-module-1.5-prep2-editorial-2.md).

Carried nits (not material): a phrase that other portal tools use their own catalog schemas (no captured source states it, so it is not added); an optional third in-body prediction in the second half; an optional stretch prompt after Task 6; MD15-G016's span ends on the last flow node rather than the closing fence, which states nothing. Owner of the optional teaching nits: the next writer who changes this page.

## Review of record, round 1, and its repair

GPT 6.2 Sol (OpenAI, native Codex, high effort), task `turn-kd-39-md15prep2-rv1`, exact head `23fc0cc7d29fef2943de0a11e00f50156e8b3635`: CHANGES_REQUESTED, recorded on PR #4585. The reviewer confirmed the packet exit 0, zero uncovered material lines, 42 labelled guidance claims, the lab inventory, and the editorial binding. Five P2 findings:

| Finding | Class and members (census on the page) | Repair | Outcome effect |
| --- | --- | --- | --- |
| F1 latency taught as proof of self-service | A measure presented as evidence of a property it does not measure. `git grep -n -i latency` members: the measurement table's efficiency row, Quiz 5 feedback, Task 6 feedback | Each now says latency shows where requests still wait and whether automating that step is next; self-service needs standard requests to complete without an operator. | Outcome 5 sharper; no outcome removed. |
| F2 NPS treated as repeat adoption | Same class. Members: the satisfaction row, Quiz 5 feedback, Task 6 feedback | Active use and retention answer whether teams keep returning; a survey answers how users rate the experience. | Outcome 5 sharper. |
| F3 no-provider branch forces building | Decision branches that skip the value check. Members: the decision flow's third branch and its caption | A fourth question (is the capability required and worth its upkeep) with a build exit and a wait exit; the caption cites the white paper's "required capability" wording and the maturity model's benefit-versus-investment advice. | Outcome 3 keeps a wait option. |
| F4 platform name outside the dated table | Tool or platform names outside the table and the labelled example (census row above) | "on Kubernetes" removed from the golden-path sentence. | None. |
| F5 dropped comparison dimensions not named | Outcome narrowings not spelled out. Members: all five outcomes | The narrowing table under "Section map from main's page" names what each outcome dropped and what the page now covers; the role-clarity row names the cut customer, operating-model and KPI rows. | None; record only. |

Editorial 3 (task `turn-kd-39-md15prep2-ed3`, head `bfff30c0edac8207185e3626c4b416e43d427d6d`, 582-line page SHA-256 `baf762281442a99c5738e09d99f7b5d6188fb44a52a649aaf6014b6d910fc544`) approved the round-1 repair: module 35/40, lab 23/25, guidance 42 of 42, no material finding. Verbatim: [2026-12-09-modern-devops-module-1.5-prep2-editorial-3.md](2026-12-09-modern-devops-module-1.5-prep2-editorial-3.md).

## Review of record, round 2, and its repair

GPT 6.2 Sol, task `turn-kd-39-md15prep2-rv2`, exact head `bfff30c0edac8207185e3626c4b416e43d427d6d`: CHANGES_REQUESTED, recorded on PR #4585. F1 to F5 resolved. Two new P2 findings:

| Finding | Class and members | Repair | Outcome effect |
| --- | --- | --- | --- |
| F6 the round-1 rewording let end-to-end latency and an overall survey score locate the step or part to fix | Measure-to-conclusion sentences (census row above): the three measurement-table rows, Quiz 5, Task 6, and the fourth transfer case | Each measure now flags a problem and says what it cannot locate; step timing, observation of a request, and interviews locate it. Lead ruling MD15P2-ED4 set the class rule. | Outcome 5 sharper; no outcome removed. |
| F7 the record did not say where main's "ownership" readiness dimension went | Every dimension of main's five outcomes | The narrowing table now gives each dimension of each of main's outcomes a disposition; ownership moved from a readiness signal to catalog practice, and the three investment signals are named. | None; record only. |

Lead ruling MD15P2-ED4 granted a fourth editorial (confirmation) on the repaired bytes, run in parallel with review round 3 on the same head.

### Omission census

Generated from the seed at page SHA-256 `72432d3a9e09e47542be86bf9e69d0965147cb0ef86ff834de9302c9686f79e9` (582 lines). Every non-blank line was read, including frontmatter, banner, tables, quiz answers, hints, the source list, and the next-module line. The table maps each claim span to its claim. Lines outside every span are listed after it; none states a claim.

| Claim | Lines | Kind | Opening words |
| --- | --- | --- | --- |
| MD15-C001 | 1–6 | internal | --- |
| MD15-C002 | 9–9 | internal | > **Complexity**: `[MEDIUM]` |
| MD15-C003 | 11–11 | internal | > **Time to Complete**: 80–110 minutes (long-form read + design exerci |
| MD15-C004 | 13–13 | internal | > **Prerequisites**: [Module 1.1: Infrastructure as Code](/prerequisit |
| MD15-C005 | 19–23 | mixed | - **Design** an internal platform boundary that separates the interfac |
| MD15-C006 | 27–27 | internal | **Hypothetical scenario:** A payments company has eight product teams. |
| MD15-C007 | 29–29 | external | The [CNCF Platforms White Paper](https://raw.githubusercontent.com/cnc |
| MD15-C008 | 31–31 | mixed | Modules 1.1 to 1.4 covered infrastructure as code, GitOps, CI/CD pipel |
| MD15-C009 | 35–35 | external | The [Platforms Working Group glossary](https://raw.githubusercontent.c |
| MD15-C010 | 37–37 | external | The white paper separates two jobs: a platform **provides** capabiliti |
| MD15-C011 | 39–39 | external | The same paper says a platform team does not necessarily run compute,  |
| MD15-C012 | 41–41 | external | The glossary gives the two sides of that line their own names. A **pla |
| MD15-G001 | 43–43 | external / guidance | **Lesson advice.** Name each offering by its capability (a database, a |
| MD15-C013 | 46–60 | external | flowchart LR |
| MD15-C014 | 63–63 | external | This figure is the lesson's drawing of the relationship the white pape |
| MD15-C015 | 65–65 | mixed | **Pause and predict.** A portal page in your platform has a button tha |
| MD15-C016 | 70–70 | external | The white paper uses this exact case. The platform team may manage the |
| MD15-G002 | 72–72 | external / guidance | **Lesson advice.** Write that split on the portal page itself, so a us |
| MD15-C096 | 78–78 | external | Several sections below place a situation on the [Platform Engineering  |
| MD15-C097 | 80–86 | external | / Aspect / The question it asks / 1. Provisional / 2. Operational / 3. |
| MD15-C098 | 88–88 | mixed | The model says each aspect is meant to be evaluated and evolved indepe |
| MD15-C017 | 92–92 | external | The white paper's first attribute of a successful platform is **platfo |
| MD15-C018 | 94–94 | external | That changes who sits on the team. The glossary's **platform team** is |
| MD15-C019 | 96–96 | external | The white paper gives a platform team three jobs: research user requir |
| MD15-C020 | 98–98 | external | Renaming a team does not make that change. The maturity model describe |
| MD15-C021 | 100–100 | external | The white paper also warns that platform teams which release features  |
| MD15-G003 | 102–102 | external / guidance | **Lesson advice.** When a path has low adoption, find out why before a |
| MD15-C022 | 106–106 | external | The white paper describes a reusable supply chain workflow for buildin |
| MD15-C023 | 108–108 | external | The model is plain about what a path at that level does not yet do. At |
| MD15-G004 | 110–110 | external / guidance | **Lesson advice.** Design the path for the changes that come after day |
| MD15-C024 | 112–112 | external | A path becomes **self-service** when users can request and receive a c |
| MD15-C025 | 114–114 | external | Self-service has limits the model names. A solution may be easy to cre |
| MD15-C026 | 116–116 | internal | **Pause and predict.** A portal has a "New database" button. Clicking  |
| MD15-C027 | 121–121 | external | It is not self-service yet. The white paper's self-service attribute i |
| MD15-G005 | 123–123 | external / guidance | **Lesson advice.** Until the automation returns the result, label the  |
| MD15-C028 | 129–129 | external | The white paper's attribute **reduced cognitive load for users** sets  |
| MD15-G006 | 131–131 | external / guidance | **Lesson advice.** Test an abstraction with three questions before you |
| MD15-C029 | 135–135 | external | The white paper's attribute **optional and composable** keeps the plat |
| MD15-G007 | 137–137 | external / guidance | **Lesson advice.** Publish the escape hatch next to the golden path, a |
| MD15-C030 | 141–141 | external | The glossary defines **cognitive load** as a quantification of the men |
| MD15-G008 | 143–143 | external / guidance | **Lesson advice.** Map the three loads onto one real task before you d |
| MD15-C031 | 145–145 | external | The maturity model describes that extraneous load at its first interfa |
| MD15-C032 | 147–147 | external | The **thinnest viable platform (TVP)**, in the glossary, is a concept  |
| MD15-C033 | 149–149 | external | A platform team carries cognitive load of its own, and the white paper |
| MD15-C034 | 153–153 | external | The Cloud Native Glossary notes similarities between DevOps and SRE, a |
| MD15-C035 | 155–155 | external | [DevOps](https://glossary.cncf.io/devops/index.md), in the Cloud Nativ |
| MD15-C036 | 157–157 | external | [Site reliability engineering (SRE)](https://glossary.cncf.io/site-rel |
| MD15-C037 | 159–159 | external | **Platform engineering**, in the Platforms Working Group glossary, is  |
| MD15-C038 | 161–163 | external | / Question / DevOps / Site reliability engineering / Platform engineer |
| MD15-C039 | 164–164 | external | / Who does the work in its definition? / A team that owns the applicat |
| MD15-C040 | 165–165 | external | / What does it produce? / A change in culture and processes, with one  |
| MD15-G009 | 167–167 | external / guidance | **Lesson advice.** When a problem lands, ask which question it is befo |
| MD15-C041 | 171–171 | external | The maturity model is explicit about cost. Each additional level of ma |
| MD15-C042 | 173–173 | external | Most of that cost arrives after launch. The model says most of the wor |
| MD15-C043 | 175–175 | external | A lower level can be the right choice. The model's first interface lev |
| MD15-C044 | 177–177 | external | When a platform is worth starting, the white paper suggests starting s |
| MD15-G010 | 179–183 | external / guidance | **Lesson advice.** Look for these signals before you fund a dedicated  |
| MD15-C045 | 185–185 | internal | **Hypothetical scenario:** An early-stage company has twelve engineers |
| MD15-G011 | 187–187 | external / guidance | **Lesson advice.** None of the signals above is true yet. The wiki of  |
| MD15-C046 | 189–189 | mixed | ## Capability snapshot from the white paper, retrieved 2026-12 |
| MD15-C047 | 191–191 | mixed | The table keeps the white paper's organization by capability, which fi |
| MD15-G012 | 193–193 | external / guidance | **Lesson advice.** Treat the project cells as examples, not recommenda |
| MD15-C048 | 195–201 | external | / Capability / What the capability does / Example CNCF/CDF projects / |
| MD15-C049 | 202–205 | external | / Development environments / Enable research and development of applic |
| MD15-C050 | 206–209 | external | / Messaging and event services / Enable applications to communicate wi |
| MD15-C051 | 213–213 | external | Knowing what exists, and who owns it, is a platform capability in its  |
| MD15-C052 | 215–215 | external | To make that concrete, this example uses the [descriptor format of Bac |
| MD15-C053 | 218–235 | external | # Lesson example adapted from the Backstage descriptor format. |
| MD15-C054 | 238–240 | external | What each field records: |
| MD15-C055 | 241–241 | external | - `spec.owner` names the single entity, commonly a team, that bears ul |
| MD15-C056 | 242–242 | external | - `spec.lifecycle` records the component's lifecycle state. The well-k |
| MD15-C057 | 243–243 | external | - `spec.system` names the system the component belongs to, and `spec.d |
| MD15-C058 | 244–244 | external | - `links` holds external hyperlinks related to the entity, such as an  |
| MD15-G013 | 246–246 | external / guidance | **Lesson advice.** Keep the descriptor in the service's own repository |
| MD15-C059 | 250–250 | external | The white paper says platform teams should continuously gather user fe |
| MD15-G014 | 252–256 | external / guidance | / Group / Example measures the white paper names / Lesson advice: a de |
| MD15-C060 | 258–258 | external | The paper adds that the ultimate measure of a platform's success is th |
| MD15-C061 | 260–260 | external | The maturity model warns about two ways measurement fails. At its firs |
| MD15-G015 | 262–262 | external / guidance | **Lesson advice.** Before you add a measure, write down the roadmap de |
| MD15-G016 | 266–278 | external / guidance | **Lesson advice.** Use this flow when someone asks whether to buy, bui |
| MD15-C062 | 281–281 | mixed | The first question separates the SRE question from the platform questi |
| MD15-C063 | 285–285 | external | - The Platform Engineering Maturity Model was created after the Platfo |
| MD15-C064 | 286–286 | external | - The white paper's example of meeting users where they are is one cap |
| MD15-C065 | 287–287 | external | - In the Platforms Working Group glossary, platform users can include  |
| MD15-G017 | 291–295 | external / guidance | / Mistake / What goes wrong / Better move / |
| MD15-G018 | 296–299 | external / guidance | / Mandating migration before the path works for users / The white pape |
| MD15-C066 | 303–303 | internal | <details><summary>1. Users are seeing checkout errors in production. I |
| MD15-C067 | 305–305 | external | The checkout errors are the site reliability question: the glossary's  |
| MD15-G019 | 307–307 | internal / guidance | **Lesson advice.** Keep them in separate queues, or at least label the |
| MD15-C068 | 311–311 | internal | <details><summary>2. A team published a project template and a README  |
| MD15-C069 | 313–313 | external | It is the second interface level, standard tooling. The model describe |
| MD15-G020 | 315–315 | external / guidance | **Lesson advice.** Find the step that needs the author, and either doc |
| MD15-C070 | 319–319 | internal | <details><summary>3. A recommendation team needs a graph database. The |
| MD15-C071 | 321–321 | external | The white paper's optional-and-composable attribute covers this exact  |
| MD15-G021 | 323–323 | external / guidance | **Lesson advice.** Let the team proceed on the escape hatch, and say p |
| MD15-C072 | 327–327 | internal | <details><summary>4. Three of a company's six product teams each keep  |
| MD15-G022 | 329–329 | external / guidance | **Lesson advice.** Fund the golden path for deployment. Only one of th |
| MD15-C073 | 331–331 | external | The maturity model's first adoption level describes product teams that |
| MD15-C074 | 335–335 | internal | <details><summary>5. Six months after launch, the platform team report |
| MD15-G024 | 337–337 | external / guidance | **Lesson advice.** Use measures from the white paper's groups, each fo |
| MD15-C075 | 341–341 | internal | <details><summary>6. During an incident, nobody can say who owns a pay |
| MD15-C076 | 343–343 | external | The web-portal capability, which in the white paper's table publishes  |
| MD15-G025 | 345–345 | internal / guidance | **Lesson advice.** Make the golden-path template create the descriptor |
| MD15-C077 | 349–349 | internal | <details><summary>7. Adoption of a new path is low, and a director wan |
| MD15-G026 | 351–351 | internal / guidance | **Lesson advice.** Learn why teams are not choosing the path first. |
| MD15-C078 | 353–353 | external | The white paper's ways to learn requirements are user interviews, hack |
| MD15-G027 | 355–355 | external / guidance | **Lesson advice.** A mandate can make usage numbers rise while that mi |
| MD15-C079 | 361–366 | internal | **Hypothetical scenario:** You are the platform product lead at FinTec |
| MD15-C080 | 368–368 | internal | Design the first slice of FinTech-Fast's platform, not the whole platf |
| MD15-C081 | 370–376 | internal | ### Task 1: Sort the waits by question |
| MD15-G028 | 382–382 | internal / guidance | **Lesson advice.** Do not file the incident wait only under reliabilit |
| MD15-G029 | 388–388 | external / guidance | **Lesson advice.** Waits 1 and 2 are platform questions: product teams |
| MD15-C082 | 392–398 | internal | ### Task 2: Draw the boundary for the database |
| MD15-G030 | 404–404 | external / guidance | **Lesson advice.** Do not put "run the database servers" on the platfo |
| MD15-G031 | 410–410 | external / guidance | **Lesson advice.** The platform team manages the request interface (a  |
| MD15-C083 | 414–420 | mixed | ### Task 3: One golden path |
| MD15-G032 | 426–426 | external / guidance | **Lesson advice.** Do not stop at the template. The maturity model war |
| MD15-G033 | 432–432 | external / guidance | **Lesson advice.** Pick the shape most teams already build, such as a  |
| MD15-C084 | 436–442 | internal | ### Task 4: A catalog entry |
| MD15-G034 | 448–448 | external / guidance | **Lesson advice.** Do not name a person as the owner, or use the owner |
| MD15-C085 | 455–472 | external | # Lesson example adapted from the Backstage descriptor format. |
| MD15-G035 | 475–475 | external / guidance | **Lesson advice.** Compare yours field by field. The owner is a team,  |
| MD15-C086 | 479–485 | mixed | ### Task 5: Thin layer or a portal from scratch |
| MD15-G036 | 491–491 | internal / guidance | **Lesson advice.** Do not treat the portal as the platform. Ask which  |
| MD15-G037 | 497–497 | external / guidance | **Lesson advice.** Prefer the thin layer. The white paper's ways to re |
| MD15-C087 | 501–507 | internal | ### Task 6: Measures and a feedback loop |
| MD15-G038 | 513–513 | internal / guidance | **Lesson advice.** Avoid a measure that no decision depends on, such a |
| MD15-G039 | 519–519 | external / guidance | **Lesson advice.** User satisfaction and productivity: active users an |
| MD15-C088 | 523–525 | internal | ### Transfer: four platform decisions |
| MD15-C089 | 527–527 | internal | **A director wants the top level.** A company with five product teams  |
| MD15-G040 | 532–532 | external / guidance | **Lesson advice.** The mistake is treating a level as the goal. The ma |
| MD15-C090 | 536–536 | internal | **A response that says "ready".** A team requests a message queue thro |
| MD15-G041 | 541–541 | external / guidance | **Lesson advice.** The mistake is hiding configuration and observation |
| MD15-C091 | 545–545 | internal | **A new SRE group inherits everything.** A company forms an SRE group  |
| MD15-G042 | 550–550 | external / guidance | **Lesson advice.** The mistake is one group answering three different  |
| MD15-C092 | 554–554 | internal | **The target that moved.** A platform team was given a target for the  |
| MD15-G043 | 559–559 | external / guidance | **Lesson advice.** The mistake is a measure that became a target, whic |
| MD15-C093 | 565–569 | internal | - [ ] Design a boundary for one capability that separates the platform |
| MD15-C094 | 573–578 | external | - [CNCF Platforms White Paper](https://raw.githubusercontent.com/cncf/ |
| MD15-C095 | 582–582 | internal | [Module 1.6: Security Practices (DevSecOps)](/prerequisites/modern-dev |

Lines outside every claim span:

- banner separator: 4 lines (7, 10, 12, 15)
- heading: 21 lines (17, 25, 33, 76, 90, 104, 127, 133, 139, 151, 169, 211, 248, 264, 283, 289, 301, 359, 563, 571, 580)
- fence marker: 7 lines (45, 61, 217, 236, 279, 454, 473)
- details or summary tag: 55 lines (67, 68, 74, 118, 119, 125, 309, 317, 325, 333, 339, 347, 357, 378, 380, 384, 386, 390, 400, 402, 406, 408, 412, 422, 424, 428, 430, 434, 444, 446, 450, 452, 477, 487, 489, 493, 495, 499, 509, 511, 515, 517, 521, 529, 530, 534, 538, 539, 543, 547, 548, 552, 556, 557, 561)

Uncovered statements: 0.

### Round batch plan

140 claims, 42 of them `author_guidance`, at most 12 per batch. Batch 1 also carries the whole-page omission census.

| Batch | Claims | Count |
| --- | --- | --- |
| 1 | MD15-C001 to MD15-C012 | 12 |
| 2 | MD15-G001 to MD15-C019 | 12 |
| 3 | MD15-C020 to MD15-C028 | 12 |
| 4 | MD15-G006 to MD15-C037 | 12 |
| 5 | MD15-C038 to MD15-C046 | 12 |
| 6 | MD15-C047 to MD15-C057 | 12 |
| 7 | MD15-C058 to MD15-C065 | 12 |
| 8 | MD15-G017 to MD15-C072 | 12 |
| 9 | MD15-G022 to MD15-C079 | 12 |
| 10 | MD15-C080 to MD15-G034 | 12 |
| 11 | MD15-C085 to MD15-C090 | 12 |
| 12 | MD15-G041 to MD15-C095 | 8 |
