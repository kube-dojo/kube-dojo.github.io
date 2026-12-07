# Kubernetes Basics 1.7 source preparation (#2278)

## Baseline and scope

The 875-line English lesson at main `5acfbbcb7ef37aaaf3f4f077c158a448f8da75fc` has SHA-256 `f20028b00be3b0d91100bc47831196f8145529908dc2d870c0ae7edfe6a15439`. The checkpoint `7f0fba019267d0b49e2695adbce6918c3849dc27` adds a diagnostic proof with the same page bytes. GPT-6.2 Sol (OpenAI, Codex) prepared the repair. [Shared prerequisites card](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) · [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

Learners arrive after Deployments and Services. The essential topics are API name scope, namespace placement and DNS, labels and selector membership, annotations, and the difference between per-container defaults and namespace budgets. Practice retains the stable-and-canary Service example and checks an admission refusal. The module introduces the RBAC and network policy boundaries at the point where learners need them. Implementing multi-tenant security, measuring request distribution, and designing custom controllers are outside the exercise.

The lesson follows the 1.37 practice version used by Modules 1.1–1.6. The kind node image comes from `docs/pins/kubernetes.yaml`. The Kubernetes documentation identifies the live site as v1.37. A TLS hostname mismatch prevents use of the separate v1.37 archive hostname. The implementation and API candidates use the pinned upstream tags. The page keeps the version-sensitive tool and image facts in the dated Setup note.

The title, slug, sidebar order 8 and `revision_pending: false` come from the lesson frontmatter. The `[MEDIUM]` tier reflects the selector and admission decisions in the lab. The 65–95 minute planning estimate allows 25–35 minutes for theory and quiz and 40–60 minutes for setup, practice and cleanup. The accepted hub still lists 50–80 minutes. The prerequisites lead owns reconciliation.

## Baseline diagnosis

Gemini 4 Neon High (Google, native AGY, high effort) reviewed the original page under `turn-kd-33-kb17-ed1`, nonce `c75f90e053eb456296a5b7f74107f21e`, and the dispatcher attested the resolved model. The review settled on 2026-12-07 at 14:53:20 UTC with `NEEDS_CHANGES`. D1–D8 were 4, 3, 3, 4, 3, 3, 3, 3 (26/40), and L1–L5 were 3, 3, 3, 3, 3 (15/25). The sealed response has SHA-256 `2443f5d0fc0f4e289bcaf47d8de6cb9db22a4865c1c9a2088fdf3bbaecb7fbb0`. The handoff export redacts local file locators.

The hosted baseline completed five of 27 statements across nine required blocks. Setup printed a failure and returned zero, leaving `NS_READY=no`. The first verification exited 1. No workload block ran. The baseline proof SHA-256 was `adfbff0c4640dad97926f16e15a980f907e176a06d61cde7edd63d50eb8e05be`. [Hosted baseline job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47844006545/job/146714817176)

| Finding | Disposition |
| --- | --- |
| B-01, B-02. Older Kubernetes minor and mutable lab image tags. | Use the 1.37 node pin and digest-pinned nginx for the stable and canary Pods. Labels represent release identity without coupling the experiment to differences in nginx images. |
| B-03, B-12. Off-level setup references, undefined terms, label syntax, and missing prerequisites. | Link Your First Cluster and Setup alongside Deployments and Services. Explain RBAC, finalizers, admission, DNS search scope, label character limits and selector operators. Drop in-cluster kubectl defaults and the dated FreeBSD caveats. Retain the namespace DNS naming precaution. |
| B-04, B-05, B-06. Masked shell exits, preselected context and manually copied manifests. | Adopt a new kind cluster with the private kubeconfig and checked Docker identity. Supply inline manifests with commands that stop on a failed dependency. Cleanup deletes the identified cluster including the exercise namespace and removes the private workspace. Namespace finalization is taught as an API lifecycle concept. It is not a dependency of deleting this disposable cluster. |
| B-07. One-shot stretch lock before a successful identity read. | Read the UID before making the first patch. Stop the sequence on failure and explain when a failed read can be retried. Confirm the same UID after selector restoration. |
| B-08. EndpointSlice lookup introduced without context. | Bridge from Services, explain the Service-name label and readiness check, then show both the slice table and the ready Pod names. |
| B-09. Blurred request, limit, eviction and quota mechanisms. | Distinguish container limits from node pressure, defaulting from quota accounting, and controller reconciliation from Pod admission. Work through a conflicting default and the single-container quota calculation. |
| B-10, B-11. Scope, label and annotation commands, incident checks and unpracticed outcomes. | Query cluster-scoped kinds and the namespace label. Add a set query, a release label, and an annotation read with an empty label selector result. Point quota diagnosis to ReplicaSet Events in theory and prove a direct Pod refusal and absence in the lab. |
| B-13, B-14. Duplicate cards, early reveals and repeating summaries. | Use closed feedback for distinct DNS, selector, and reporting-workload problems. Retire the duplicate cards and decision tree. Keep the two distinct namespace facts in the repository's expected section and a single compact mistake lookup. |
| N-01 through N-05. Time descriptor, example images, port declarations, vague label history and link style. | Use a planning estimate, omit image details from the illustrative metadata, declare port 80 in the lab, and state the namespace label behavior directly. Retain the existing root-relative link style. |

## Author omission census

| Page surface | Evidence to check for every statement |
| --- | --- |
| Frontmatter, banner and navigation | Bind title, slug, sidebar order, prerequisite and next routes to Git. Record the reason for the complexity and planning estimate. |
| Teaching prose, diagrams, tables and labelled advice | Locate each technical statement and synthetic result. Bind each factual premise of advice to upstream documentation or tagged source. Record the location of each advice label. |
| Prompts, hints, quiz and transfer feedback | Separate the assumptions learners are given from the mechanisms or outcomes the answer asserts. Include advice premises and synthetic arithmetic. |
| Lab setup, code, observations and cleanup | Bind the exercise identity and pinned tools. Propose claims for commands, API fields, status observations, selector behavior, the rejection and cleanup. Use upstream references as candidates and the hosted diagnostic and final run as practice evidence. |
| Sources list and inline links | Check every destination against its captured source or committed page. |

## Outcome and repair map

| Original outcome | Teaching and assessment retained |
| --- | --- |
| Segment environments and recognize cluster scope | Explicit API scope and placement, namespace-aware DNS and RBAC, an exercise namespace and the RBAC quiz. |
| Design labels for consumers and controllers | Stable and variable identity, Deployment and Service selector shapes, endpoint membership experiment and a production API transfer decision. |
| Compare selector styles and choose a query | Matching table and worked filters, including the missing-key case and a non-destructive membership check before cleanup. |
| Implement quota and defaulting guardrails | Separate requests from limits, show per-container defaults and namespace arithmetic, and exercise an admission refusal. |
| Diagnose labels versus annotations | Worked metadata and synthetic selection failure, with a choice about contact information in the quiz. |

## Material cuts and changes

| Baseline passage | Change and effect on an outcome |
| --- | --- |
| 26–142. Outage setup, two scope diagrams, repeated namespace explanations, ambient context changes, and namespace planning advice. | Keep one synthetic motivating case, one API scope diagram, an explicit read-only namespace command, RBAC and DNS reasoning, and the distinction between API and network scope. Drop the office analogy, shared-cluster sizing and namespace lifecycle advice. The scope outcome still covers placement and the limits of namespace isolation. |
| 82–106. Full cluster-scoped type list, ServiceAccount namespace defaults, reserved names and public DNS overlap. | Retain representative resource kinds and the kubeconfig case used by this lesson. Retain the immutable namespace label. Cut the secondary client discovery and namespace admission-policy topics. The familiar API-scope decision remains. |
| 145–289. Label conventions, query examples, canary diagram and cleanup warning. | Keep the metadata, Service and Deployment examples and consolidate the query explanations. Add the absent-key case and a closed prediction before the result. The lab now checks the same three stable Pods and one canary introduced by the theory. The cleanup preview stays in the scope advice and quiz. |
| 291–347. Repeated annotation rules, two example manifests, provider-specific annotation conventions and placeholder images. | Keep one metadata example with a team key and a billing label, and assess annotation choice and selection failure directly. Cut implementation-specific scrape and backup directives. This preserves metadata design for controllers, billing and human context. |
| 348–490. Repeated policy explanations, decision diagrams and sizing claims. | Retain CPU request and limit mechanisms, the worked quota arithmetic, admission timing and diagnosis. Put the executable manifests and observed values in the lab. Keep one short diagnostic table and namespace finalizer context. Remove the analogy, the duplicated decision tables and advice extrapolating a quota to a universal resource sizing rule. |
| 491–580. Repeated questions and success criteria before the tasks. | Retain distinct quiz checks for RBAC, selector operators, annotation use and admission timing. Move quota arithmetic to the worked example and direct practice. Move the debug-Pod choice to the lab transfer check. Keep success criteria after the practice. |
| 581–846. Lab context dependency, learner-written files, manual EndpointSlice retries and namespace-only cleanup. | Use the pinned disposable kind pattern from Modules 1.5 and 1.6. Inline the manifests so the hosted harness runs the same commands as the learner. Observe ready EndpointSlice membership by distinct Pod name and address. Keep the optional selector change and UID check. Retire the duplicate shell guards and manual file removal. The lab adds a fifth-Pod admission refusal with an absence check. |

The lab's synthetic fixture uses one namespace, three stable Pods and one canary with labels for app and release version. A defaulted single-container Pod requests 100m and has a 200m limit. The budget permits 400m of requests and 800m of limits. The fifth defaulted Pod would exceed both totals. The Service uses port 80 and an app-only selector before the optional version filter. The exercise models membership using a shared image and does not infer a traffic percentage.
