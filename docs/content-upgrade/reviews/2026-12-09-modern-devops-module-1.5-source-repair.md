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
| Evaluate further investment with repeated requests, manual fulfillment, and maturity levels | "Platform as a product" (investment levels); "When not to build, or thicken, a platform"; the decision flow | Quiz 2; Quiz 4; Task 5; the first transfer case; success criterion 3 |
| Formulate a golden path: template, documentation, request path, support boundary | "Golden paths and self-service" (path, drift, self-service, the button prediction); the worked catalog example | Quiz 6; Task 3; Task 4; the second transfer case; success criterion 4 |
| Measure with measures that change a roadmap decision | "Measuring a platform" and its table | Quiz 5; Quiz 7; Task 6; the fourth transfer case; success criterion 5 |

## Section map from main's page

Every material cut below names its effect on the stated outcomes. No stated outcome was removed. Outcome wording was narrowed where main's wording promised what no captured source supports (for example main's outcome 3 "deployment flow, ownership, and support metrics" became repeated requests, manual fulfillment, and maturity levels).

| Main lines | Main content | Disposition | Effect on the outcomes |
| --- | --- | --- | --- |
| 1–25 | Frontmatter, banner, five outcomes | Kept title, slug, order, time range. Prerequisites now link Modules 1.1–1.4. Outcomes kept with sourced wording. | None removed. |
| 27–33 | Payments-company scenario with tool names, team counts, and the "you build it" story | Kept as a shorter `Hypothetical scenario:` without product names, followed by the white paper's account of responsibility shifting to product teams. | Same motivation, now sourced. |
| 35–58 | "Breaking point": cognitive-load story, three anti-patterns, platform contract, `kubectl` aside, Kubernetes 1.35+ mentions | Cognitive load now uses the glossary's three load types and the maturity model's first interface level. Ticket operations, copied infrastructure, and the local expert survive as the maturity model's adoption, interface, and investment examples. The `kubectl` aside and the version pins were cut. | No outcome depended on the aside or the version. |
| 60–83 | What platform engineering is; renaming; product accountability; opinionated not authoritarian; city analogy; emotional trap; prediction | Definition from the glossary and white paper. Renaming now uses the maturity model's dedicated-team level. Product thinking uses the white paper's attributes and team jobs. The city analogy and the "emotional trap" paragraph were cut; the optional-and-composable attribute carries "opinionated, not authoritarian". | Outcome 1 keeps the boundary; outcome 3 keeps the investment levels. |
| 85–110 | Golden paths, narrow first workload with named stack, what paths encode, abstraction level, richer contract, inspection prediction, escape hatch, deprecation policy | Golden path, drift, and self-service come from the white paper and the maturity model. The abstraction question is now the white paper's encapsulate-but-configure-and-observe rule with the maturity model's API example. The escape hatch is the white paper's graph-database example. The named stack and the "hide Kubernetes" prediction were cut. Deprecation is carried by the maturity model's point that most work comes after release. | Outcome 4 keeps template, documentation, request path, and support boundary; outcome 1 keeps the escape hatch. |
| 112–134 | IDP four-layer architecture and the orchestrator diagram | The diagram was corrected, not deleted: it now shows platform users, the three interface types, and the two provider types the white paper names (see "Diagrams"). The orchestrator box and its tool labels were removed because no captured source defines them. | Outcome 1 keeps the boundary figure. The orchestrator concept is no longer taught; self-service is taught from the white paper's attribute instead. |
| 136–217 | Backstage history and leadership claim; catalog YAML with plugin annotations; Port; Humanitec and Score YAML; Kratix YAML; tool comparison | Vendor prose was cut. One Backstage descriptor example remains, reduced to fields the pinned descriptor-format page documents and labelled as an adaptation with fictional names. Tool names otherwise appear only in the dated capability table. | Outcome 4 keeps a concrete catalog artifact. No outcome required Port, Humanitec, Score, or Kratix. |
| 219–237 | Role clarity, five-row comparison table, incident test, automotive analogy | Three glossary definitions and a three-row table by problem, actor, and product. The incident test survives as labelled advice. The automotive analogy and unsourced KPI rows were cut. | Outcome 2 kept. |
| 239–255 | When not to build: cost, Series-A story, platform of one, 40–50 engineer threshold, lead time, onboarding, shadow tax, incident chaos | Cost from the maturity model; the platform of one survives as a labelled scenario; signals now cite the maturity model's adoption and investment examples. The headcount threshold, the "quarter of their week", and the "first half hour" figures were cut as unsourced quantities. | Outcome 3 kept without invented thresholds. |
| 257–271 | Patterns and anti-patterns prose | Merged into the sections that teach each idea and into Common Mistakes, to remove the repetition the baseline editorial found. | None. |
| 273–292 | Decision framework prose and prediction | Replaced by a labelled decision flow (new Mermaid figure) whose three questions rest on sourced sections. | Outcome 3 kept. |
| 294–299 | Did You Know (Backstage date, Team Topologies year, Gartner forecast, DORA) | Replaced by three facts from the captured sources. | None depended on these. |
| 301–312 | Seven common mistakes | Kept as seven rows, each with a sourced cause and a labelled fix. | None. |
| 313–348 | Seven quiz questions | Kept seven, rewritten against the sourced teaching; the Crossplane startup question became a twelve-person-company question without tool names. | All five outcomes assessed. |
| 350–489 | FinTech-Fast exercise, six tasks with single solutions, cards A–D | Kept the company and six tasks, each with two hint tiers and feedback. The Terraform state-lock wait was cut because no task used it; the four waits now feed the tasks. Cards A–D were replaced by four transfer cases that practise different outcomes. | All outcomes practised; success criteria rewritten to match the tasks. |
| 491–518 | Success criteria, twelve-link source list, "Next Module" paraphrase | Success criteria match the tasks. Sources are the six captured sources. The next-module line is a title-and-route link. | None. |

## Diagrams

`git grep -n` for a mermaid fence on main's page finds one (line 120). The repaired page has two (lines 45 and 254).

| Figure | Disposition |
| --- | --- |
| Main line 120, portal to orchestrator to CI/CD, IaC, and runtime with tool labels | Corrected and kept as the boundary figure. Every node is a role the white paper or glossary names: platform users, web portal, APIs and CLIs, golden-path templates and documentation, third-party providers such as cloud service providers, and internal infrastructure teams. The caption says it is the lesson's drawing of the white paper's relationship, not a required architecture. |
| New, line 254 | Decision flow, labelled as lesson advice and as this lesson's summary, not a published model. |

## Lab decision

`lab_execution: not_applicable`. The exercise is a design exercise. The exact check is in "Lab inventory" below and binds the final blob.
