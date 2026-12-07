# Kubernetes Basics 1.7 source preparation (#2278)

## Baseline and scope

The 875-line English lesson at main `5acfbbcb7ef37aaaf3f4f077c158a448f8da75fc` has SHA-256 `f20028b00be3b0d91100bc47831196f8145529908dc2d870c0ae7edfe6a15439`. The checkpoint `7f0fba019267d0b49e2695adbce6918c3849dc27` adds a diagnostic proof with the same page bytes. GPT-6.2 Sol (OpenAI, Codex) prepared the repair. [Shared prerequisites card](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) · [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

Learners arrive after Deployments and Services. The essential topics are API name scope, namespace placement and DNS, labels and selector membership, annotations, and the difference between per-container defaults and namespace budgets. Practice retains the stable-and-canary Service example and checks an admission refusal. The module introduces the RBAC and network policy boundaries at the point where learners need them. Implementing multi-tenant security, measuring request distribution, and designing custom controllers are outside the exercise.

The lesson follows the 1.37 practice version used by Modules 1.1–1.6. The kind node image comes from `docs/pins/kubernetes.yaml`. The Kubernetes documentation identifies the live site as v1.37. A TLS hostname mismatch prevents use of the separate v1.37 archive hostname. The implementation and API candidates use the pinned upstream tags. The page keeps the version-sensitive tool and image facts in the dated Setup note.

The title, slug, sidebar order 8 and `revision_pending: false` come from the lesson frontmatter. The `[MEDIUM]` tier reflects the selector and admission decisions in the lab. The 65–95 minute planning estimate allows 25–35 minutes for theory and quiz and 40–60 minutes for setup, practice and cleanup. The accepted hub still lists 50–80 minutes. The prerequisites lead owns reconciliation.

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
