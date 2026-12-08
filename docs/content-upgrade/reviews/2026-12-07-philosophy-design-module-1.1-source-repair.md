# Philosophy & Design 1.1 source-round preparation

## Baseline

The 507-line lesson at `40b52993fb4451b91036c454f9f9cbf3bc4da08e` has blob `bb78997cf3ca8861339108db76b828c1c1570e76` and SHA-256 `4eefb18bbcb0bea0e7ecdcf478083a71bd0eed21f966232ddd9be4b586e1ea4d`. The 2026-12-07 UTC lab inventory returned zero exercise blocks. Lines 403–451 contain a written reflection. Five `text` fences outside the exercise present comparison notes and a desired-state illustration. One `timeline` fence presents historical milestones. No shell or console fence appears on the page.

The audience has completed Cloud Native 101 and Kubernetes Basics. The repair keeps the comparison of orchestrators, the use of evidence in evaluating platforms, the diagnosis of operating risks, and the written adoption argument. The learner will compare documented mechanisms and operating responsibilities. Current market rankings and cluster operation are outside the practice scope.

GPT-6.2 Sol (OpenAI, Codex) prepared the repair. The assigned title is “Module 1.1: Kubernetes Origins and Orchestration Tradeoffs.” The canonical slug is `prerequisites/philosophy-design/module-1.1-why-kubernetes-won`, sidebar order is 2, and the English page is available for study (`revision_pending: false`). `[MEDIUM]` reflects the source evaluation and comparison of two platforms. The 60–80 minute planning estimate allows 25–30 minutes for the lesson, 10–15 for the quiz, and 25–35 for the written comparison and source checks. The practice uses linked sources and a place to write.

## Independent baseline editorial

Gemini 4 Neon High (Google, native AGY, high effort) returned `NEEDS_CHANGES` for the unchanged lesson on checkpoint `01864a69a60d6e2282e5d982cc01e375222acc98`. The read-only task `turn-kd-35-pd11prep-ed1`, nonce `b8247a40e977423f8b479868b2322e12`, settled at 23:55:02 UTC on 2026-12-07. The sealed reply in the handoff archive has SHA-256 `65f03ee3ea7a8a4243da6c481695c809c665f7f1ddcc3aaf42dce08a10f4594e`. D1–D8 were 4, 3, 3, 4, 3, 3, 3, 3 (26/40). L1–L5 were 3, 3, 3, 2, 3 (14/25).

| Finding | Disposition |
| --- | --- |
| ED-01. Same-scenario example gave away the exercise and the success criteria asked for unprompted work. | Move the worked example before the exercise and use a Java batch job. Use numbered stages for the launch-team reflection, two optional hints and mistake-specific feedback. Ask for the same evidence, comparison, and revised decision that the checklist evaluates. |
| ED-02. Duplicated and unframed predictions, and transfer before the exercise. | Keep individual in-theory predictions with closed, descriptive answers. Move the distinct desired-count transfer diagnosis after the exercise tasks. Retire the duplicate build-or-buy card and bare prompts. |
| ED-03. Thin side-by-side comparison, undelivered Borg lessons, and blurred governance. | Compare the four declarations and their operating dependencies in a dated peer table. Teach Borg's co-placement and Kubernetes' flexible label grouping. Distinguish the Steering Committee and special interest groups from CNCF's legal and logistical support. Assess documented operating mechanisms directly. Nomad licensing goes beyond this comparison's workload and maintenance questions. |
| ED-04. Imprecise ordering and missing GKE and Nomad milestones. | Describe Classic Swarm's 2014 origin in the Swarm comparison without assigning a start month. Use month-level chronology for the timeline, including the Container Engine alpha and the upstream Nomad version record. Separate the 2015 contribution announcement from 2016 acceptance. |
| ED-05. Alias aside forecast a shell exercise. | Remove the aside. |
| ED-06. Duplicated milestones and leaked editing notes. | Link each timeline row locally and consolidate repeated general cautions into decision questions. The dates of the Mesos board retirement and Attic move remain distinct. The February 2024 board-report aside had no effect on a learner's comparison and was removed. |
| ED-07. Winner framing, survey prevalence, and uneven vendor advice. | Change the title and chronology heading, remove the survey statistic and ownership stereotypes, and compare responsibilities and exit requirements. Preserve the existing route. |
| ED-08. Time and exercise format gave the wrong expectation. | Use a revised planning estimate, declare the writing setup, and identify the exercise as a written reflection. |
| ED-09. Stale versions and mismatched body and source references. | Use the live canonical v1.37 documentation for retained Kubernetes mechanisms. Reconcile body and source-list references. |

The quiz now directly assesses a single-server workload decision. The retirement duplication and Pokémon GO attribution nits disappear with those cuts. The short illustrative imperative/declarative contrast remains. The out-of-scope alias instruction in the module-quality authoring rule belongs to the curriculum tooling lead if that rule is revisited.

## Omission census and repair decisions

| Baseline lines | Statements and evidence to reconcile | Repair and effect on outcomes |
| --- | --- | --- |
| 1–25 | Frontmatter, banner, prerequisite links, and the promise to evaluate broad provider adoption | Give the page a descriptive title at its existing route. Bind banner metadata and sibling routes to committed repository evidence. The evaluation outcome now asks for evidence of specific managed offerings. It no longer asks learners to prove broad adoption. |
| 27–59 | Market framing, an apparent release target, local alias conventions, claims about packaging and orchestration, and unsupported failure guarantees | Keep the launch prediction and the placement, recovery, and coordination problems. Cut the release preview, alias aside, ease-of-use and performance claims, and the implication that an orchestrator guarantees recovery. Ground the operating model in the image, scheduler, Deployment, ReplicaSet, and Service references. The risk-diagnosis outcome gains concrete components to investigate. |
| 62–124 | Repeated capability fences, inferred operating burden, project snapshots | Keep each contender, resource offers, Marathon and Chronos, SwarmKit licensing, mixed workloads, and self-managed operating costs. Consolidate repetitive fences into the sourced project descriptions. Leave other Nomad drivers, Kubernetes component lists, and ranking adjectives out of the comparison. The platform comparison outcome still covers all named projects. |
| 128–160 | Roles blurred in the reconciliation account, a replica guarantee in the example, rollout/status claims, and tangential extension examples | Keep the imperative/declarative example, the prediction, and configuration as an operating record. Distinguish the API server, data store, Deployment and ReplicaSet controllers, scheduler, and kubelet. Replace the guarantee with an unschedulable-Pod case. Move extension teaching to its own section and remove the Flux and Istio detours. The diagnosis and evaluation outcomes retain reconciliation and extension mechanisms. |
| 164–193 | Dates, donation as a single event, governance, cloud support, case study interpretation, and unsupported adoption inferences | Keep the research lineage, provider examples, Spotify's reported reasons, and the CRD mechanism. Separate project governance from foundation hosting. Remove the CNCF project-name inventory and Prometheus origins aside, generic integration claims, and the extra admission, mesh, and storage examples. The evaluation outcome keeps a documented extension, a permission boundary, a governance document, and named offerings. |
| 196–247 and 300–310 | Timeline labels and dates, survey prevalence, Pokémon GO load, isolated trivia, and several repeated event descriptions | Replace the duplicated chronology with local source links for the retained milestones. Separate founding intent from formal hosting. Cut the survey figure, Pokémon GO traffic example, Docker demo and Desktop announcements, Docker Enterprise acquisition, Mesos activity-report aside, name and logo trivia, and duplicate dates. Retain the distinct Mesos top-level-project milestone and identify how to find the Apache archive. The evaluation outcome still asks learners to distinguish a dated event from one team's stated adoption reasons. |
| 251–297 and 313–328 | Universal recommendations, assumptions about competing products, and duplicate evaluation questions | Consolidate the evaluation questions around recovery, extension ownership, governance, and deployability. Keep the private-orchestrator and simple-service decisions as conditional advice. Cut unsupported assumptions about costs, extension substitutability, vendor intent, and market position. The evaluation, diagnosis, and recommendation outcomes keep their decision criteria. |
| 330–451 | Factual premises in prompts, answers, and reflection, vague success criteria, and references to live tests as if required here | Keep the intent-drift case, eight assessment topics, a source-to-decision worked example, and the written deliverable. Retire the duplicate retrieval case about building a scheduler. Add a simple-service assessment, a fixed initial failure requirement, and a changed constraint for transfer. Shorten repeated explanations of Spotify and distinguish a future test from the present reflection. The recommendation still requires primary evidence, an inference, a simpler-option boundary, and a concrete test proposal. |
| 455–507 | Source-list links and labels, plus a next-lesson paraphrase | Match the sources list to the references used in the lesson. Capture every retained target and use the exact title and route for the next lesson. |

## Lab applicability

The 2026-12-08 UTC `scripts/labs/lab_proof.py inventory` returned an empty block list for SHA-256 `b65e49206973cd20a87ae370db4c868bc8eb80954a5c3ee62a8a75ddf3f647fe`. The exercise asks for a written decision and a proposed future test.

```json
{
  "lab_execution": "not_applicable",
  "lab_not_applicable_check": {
    "page_blob": "15a1c466a494879d5b8538bb037af8e7148adf8c",
    "lines": 366,
    "hands_on_exercise_lines": "260..305",
    "fences_in_exercise": [],
    "shell_or_console_fences_anywhere": [],
    "non_mermaid_fences": [
      {"lines": "85..90", "lang": "text", "role": "illustrative contrast between an imperative instruction and a declared target"}
    ]
  }
}
```

## Hub and follow-up

The Philosophy & Design hub still shows “Module 1.1: Why Kubernetes Won” and 80–110 minutes. The lesson now shows the title and estimate above. The slug and the hub description “Historical context and adoption factors” still fit. The Prerequisites lead owns the hub reconciliation. The lead also owns the applicability ruling and the first independent source round. [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Frozen inventory

The main builder produced the canonical seed and the scratch packet at the repaired page bytes. The seed contains 135 claims, including 23 labelled advice claims, and 57 sources, including six committed repository sources. All 366 lines are accounted for in the author census. The packet reported zero uncovered literals and links with zero waivers. The first independent batch will review the whole-page census. The remaining batches will check their assigned claims, with at most 12 claims per batch across 12 batches.

| Repaired lines | Census focus |
| --- | --- |
| 1–31 | Each title, route, sidebar, timing, level and setup assertion has a repository candidate. Outcomes and scenario parameters are local teaching decisions. |
| 35–133 | The operating model, contender descriptions and capability table, control loop, history, governance, and integrations bind to the relevant first-party documentation. The illustrative fence states the two stipulated instructions. |
| 137–166 | Every retained milestone has a primary source. The prediction answer distinguishes provider availability, project acceptance, and the adoption case. |
| 168–305 | Decision advice, worked example, quiz questions and answers, and reflection feedback bind their factual premises. Scenario stipulations, prompts, and facilitation instructions are identified in the line census. |
| 309–366 | Each source-list link identifies a retained capture. The next-module link names the exact committed target. |
