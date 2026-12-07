# Philosophy & Design 1.3 source preparation

## Baseline

On 2026-12-07, `main` at `40b52993fb4451b91036c454f9f9cbf3bc4da08e` contained the 458-line English lesson, Git blob `bd1dcbdc6167a0be4660599892bd1ee48b026a0c`, SHA-256 `62334493bbe4066920b30441ce3917900ef589212119ab2be795a01b5bc3fefa`. GPT-6.2 Sol (OpenAI, Codex) owns this preparation. [Prerequisites card](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) · [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

`lab_proof.py inventory` found zero executable blocks in `## Hands-On Exercise: Audit Your Study Materials`. The baseline also contains a `bash` fence outside the exercise and prose that suggests separate drills. The editorial diagnosis checks whether learners are expected to execute those commands as part of this page.

## Independent baseline diagnosis

Gemini 4 Neon High (Google, native AGY, high effort) reviewed the unchanged page on checkpoint `60e9af8a2f0591d30da474613fbb39af77122bc2`. Read-only task `turn-kd-35-pd13prep-ed1`, nonce `2103108c3d37447aa05a58420216c0a4`, completed at 23:55:06 UTC on 2026-12-07. The sealed reply SHA-256 is `913ce265466163e01ca5704d4cebb0c5e7d9c70f804a9dd803f6620f5ef09640`. The handoff archive contains the verbatim reply.

Verdict `NEEDS_CHANGES`. D1–D8 were 3, 3, 3, 4, 3, 3, 2, 3 (24/40). L1–L5 were 3, 3, 3, 3, 3 (15/25). The editor confirmed that the baseline exercise asks learners to plan on paper or in a document and identified the unattached commands and YAML drill recommendation as editorial defects.

## Scope and outcomes

The learner arrives from Kubernetes Basics and Philosophy & Design 1.1–1.2. The lesson teaches how to read an objective, compare it with a resource's task and intended evidence, and keep that evidence in a realistic calendar. The lesson uses current CNCF and Linux Foundation outlines as examples. Detailed exam administration, tool setup, production design and readiness claims belong to the separate resources or operating plans that need them.

| Outcome | Teaching, practice and assessment |
| --- | --- |
| Evaluate study material | Three categories and the provider-guide prediction. Exercise tasks 1–2 and the first success criterion check classification and uncertainty. |
| Compare task and depth | Dated CKA, CKAD and CKS examples and the Helm classification table. The first quiz question and exercise tasks 1–2 require a named objective and evidence. |
| Design a time-boxed plan | A three-block weekly example with bounded context and a fallback. Exercise task 3 asks learners to build their own calendar with checkable outputs and open gaps. |
| Diagnose scope creep | The runbook example and policy-drill quiz ask learners to identify displaced practice and its evidence. Exercise task 4 adds a work interruption to the learner's own plan. |
| Set a personal boundary | Learners apply their written boundary to the calendar in task 4 and compare with the worked response. This narrows the old promise of long-term implementation to a change the learner can show in one session, while retaining the reason, protected practice, separate goal and revisit trigger. |

## Findings and cuts

| Baseline finding and defect class | Members and disposition |
| --- | --- |
| M01. Outcome promises and calendar scaffolding | L22/L24, L151/L213 and tasks 4/6 lacked a model calendar or observable application. A worked weekly plan demonstrates the time cap, intended result and reschedule rule. The fifth outcome now asks for an observable change to the learner's plan. |
| M02. Starter-material assumption | L389, L397 and L424 required 12 pre-existing resources. Four inspected activities suffice to demonstrate the classification and tradeoff. Fictional resource cards and the worked example give learners an entry without a collection of bookmarks. |
| M03. Repeated decision rules and route lists | L38–234, L251–278 and L305–313 repeated the classification and cross-links. One flowchart and decision table carry the rule. One related-lessons list keeps selected training routes. The removed driving-test analogy, three overlapping diagrams, duplicate tables and role-by-role catalog carried no unique outcome. |
| M04. Moving exam facts and stale references | The dispersed environment and objective details (baseline L51/L55, L106–165, L173, L253–265, L321–335, L376/L382, L435–444) move into one dated snapshot. Removed the 1.35 links, the vendor identity roster, the etcd keyword aside and unneeded Release Radar and site-pin claims. The current FAQ and the three outlines carry the exam examples. |
| M05. Unintroduced specialist vocabulary | Removed the broad eBPF, BGP, backup, cost, vendor IAM and tool stacks at L32, L82–129, L193 and L201–211. The retained examples use full exam names and briefly define the tools and policy concepts they need. The stated outcome covers comparing task depth rather than learning the internals of each removed topic. |
| M06. Category inconsistency | L42–49, L239, L275, L382, L393, L398 and L424 disagreed on whether work urgency was a category. Three labels now run through the diagram, examples and exercise. A separate goal can have a near-term work deadline or a later revisit condition. |
| M07. Scope errors and incidental CLI drills | The obsolete third-party/native framing at L332–333, L399 and L426 gave way to comparing the task with the published objective. The YAML generation drill, role hierarchy list and backup exclusions at L165/L332–333 were outside the planning outcome. The named-tool contrasts preserve practice decisions with the correct depth. |
| M08. Commands without a teaching role | L55–61 becomes a labelled reference comparison of client version, listing and authorization. The current command references support the three names, flags and purposes. The page asks learners to classify the activities and plan checks, with zero observed-output assertions. |
| M09. Feedback and duplicate conditions | The vague reveals at L63–70, L138–145 and L184–191 and feedback at L362–371 give way to a provider-guide example and a calendar interruption with specific responses. The non-essential HPA and console quiz premises were cut. The retained quiz covers task matching, availability evidence and recovering displaced practice. |
| M10. Exercise progression and transfer | Tasks 1–4 now progress from one classification to a calendar revised under pressure. The hints cover verbs, checkable outputs and recovery. The sample and final transfer prompt test adapting the plan to a different goal. |
| M11. Review-process and defensive prose | Removed the packet narration, repetitive disclaimers, old “Did You Know?” recap and unneeded source list entries. The content retains the boundaries that change a study decision. |
| N01–N05. Optional editorial issues | The next link is an exact title and route. The prerequisite links and banner now name the activities. The analogy was cut with M03. Kept the standard Learning Outcomes heading. |

The hub's lesson title and description still fit. Its 80–110 minute row and aggregate will need a separate refresh after the lesson estimate changes to 45–60 minutes. The estimate describes the revised reading and planning workload.

## Lab applicability

`lab_execution: not_applicable` for lead disposition. Exact check on blob `3f59519a050c1f97082472bbc12b697b07b4cf6a` (197 lines), page SHA-256 `0305ff741cfdd26ee2a0b6dc3b9226d1996595e0ff5b499e181a94bfa24fb0af`: `hands_on_exercise_lines=135..189`, `fences_in_exercise=[]`, `shell_or_console_fences_anywhere=[]`. The only fence is Mermaid at lines 34–41, showing the classification decision. The three inline `kubectl` examples at lines 86–88 illustrate a distinction in resource tasks. Both the exercise and illustrative-command teaching section return zero blocks from `lab_proof.py inventory`. The baseline teaching inventory found the former shell block and its three commands.
