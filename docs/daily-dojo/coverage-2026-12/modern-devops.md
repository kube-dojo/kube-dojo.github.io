# Coverage tables: Modern DevOps

Part of the [coverage review](../coverage-review-2026-12.md), which explains the ratings. "Practised in" lists every place that asks the learner for the idea: a unit question, the lesson quiz, a prediction in the text, or the lab. The last column names the unit that is missing, or the present unit that needs one more question. An outcome row lists every unit whose question practises part of it.

## Module 1.1: Infrastructure as Code

Pack `modern-devops-module-1.1`: 4 units, 7 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Compare declarative and imperative work by predicting what follows an interrupted run** | unit 1 | **partly practised** | |
| After an interrupted run, retry from the target state and complete the existing object instead of repeating the create step. | unit 1; quiz 1 | practised |  |
| An object’s identity belongs to its target environment, so staging’s worker cannot satisfy production’s desired state. | unit 1; quiz 1; prediction | practised |  |
| Idempotent means repeating has the same intended effect; it belongs to the operation, so a step sequence with an existence check can qualify. | lab | **unit missing** | `repeat-has-the-same-effect` |
| **O2. Design a repository that separates environments and reuses shared modules** | unit 3 | **partly practised** | |
| Keep one shared module and pass each environment’s difference as a named input, not a copied definition or hand edit. | unit 3; quiz 2; lab | practised |  |
| Give each environment its own root, state and credentials so that every run has one explicit target. | nothing | **unit missing** | `separate-environment-roots` |
| Changing the shared module affects every calling environment, while changing an input affects one; review each environment’s plan. | quiz 2 | **unit missing** | `shared-change-reach` |
| **O3. Apply a Kubernetes change and check repeat application and reconciliation** | unit 4 | **partly practised** | |
| Reapplying an unchanged file keeps the same object and UID; deleting and recreating the same name gives a new UID. | lab | **unit missing** | `repeat-has-the-same-effect` |
| The controller reconciles the Deployment stored in the API, not your file, so a changed file does nothing until applied. | lab | **unit missing** | `controller-reads-the-api` |
| A plan or diff only previews; the live value stays unchanged until apply, and a live read shows what took effect. | lab | better in the lab |  |
| `kubectl diff` exits 1 for differences and above 1 for a failed comparison. | lab | better in the lab |  |
| A policy check judges the requested configuration; a rollout check watches for available replicas. | nothing | leave in the lesson |  |
| Deployment spec gives the desired count, status the ready count; API acceptance proves neither readiness nor completion. | unit 4; quiz 3; prediction; lab | practised |  |
| Ready replicas do not prove a service change works; test the service behaviour too. | quiz 3 | leave in the lesson |  |
| **O4. Diagnose drift by comparing code, recorded deployments and live state** | unit 2, 3 | **partly practised** | |
| Configuration, tool state, live query and deployment record answer different questions: intent, object identity, current value, requested revision. | lab | **unit missing** | `which-record-answers` |
| A plan or live query shows that values differ; only a change record shows whether an edit or interrupted apply caused it. | quiz 4; lab | **unit missing** | `which-record-answers` |
| A difference between two environment files does not show intent; a reviewed change with its reason does. | prediction | **unit missing** | `which-record-answers` |
| When evidence confirms the live value, put it into the declaration before the next apply. | unit 2; quiz 4; lab | practised |  |
| When the declaration is still the target, preview and apply it, then read the live value again. | quiz 4; lab | **question missing** | unit 2 |
| Applying a file again can overwrite a hand edit to a field that the file declares. | unit 2, 3; lab | practised |  |
| **O5. Evaluate IaC tools against the resources the team manages** | no unit | **no unit question** | |
| A planned replacement deletes the existing object, so find the triggering argument and the data’s recovery path before approving. | quiz 5 | **unit missing** | `replacement-in-a-plan` |
| Match the tool to the lifecycle: provisioning external infrastructure, configuring existing machines, or offering a service API through a control plane. | quiz 5; prediction | **unit missing** | `match-tool-to-lifecycle` |
| Evaluate a tool by its hard case: retry on a configured host, update against replacement, who runs the controller. | quiz 5; prediction | **unit missing** | `match-tool-to-lifecycle` |
| **Serves no stated outcome** | | | |
| State files and saved plans can hold sensitive values, even those hidden in terminal output. | nothing | leave in the lesson |  |
| A lock coordinates writes only when the backend supports it; confirm a resource’s identity before importing it. | nothing | leave in the lesson |  |
| Shared changes go write, preview against the target, check policy, review, apply, verify live. | nothing | leave in the lesson |  |
| Give a pipeline’s write job only its target’s permissions, behind approval. | nothing | leave in the lesson |  |
| Named tools differ in scope, language and licence. | nothing | leave in the lesson |  |
| A Deployment’s selector must match its template labels and is immutable. | lab | leave in the lesson |  |
| Do not commit a copied live object; keep intended fields and leave status to the controller. | nothing | leave in the lesson |  |

## Module 1.2: GitOps

Pack `modern-devops-module-1.2`: 4 units, 8 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Design a manifest repository separate from source and promote an environment by a reviewed commit** | unit 1 | **partly practised** | |
| Promote production with a reviewed commit that changes only the production file; staging’s file stays as it is. | lab | **unit missing** | `promote-by-commit` |
| After promoting, read the live image in both environments; staging’s reading shows that the change stayed out. | lab | **unit missing** | `promote-by-commit` |
| Base64 is not encryption: a committed Secret manifest reveals its value to every reader, so keep it in an access-controlled store. | quiz 5 | **unit missing** | `secrets-stay-out-of-git` |
| A remote base on a branch, or a movable image tag, can change what you deploy without a commit; pin a tag, commit or digest. | lab | **unit missing** | `pin-what-git-points-at` |
| **O2. Diagnose drift by comparing the Git file, a preview and the live object** | unit 4 | **partly practised** | |
| A live edit with no new stored declaration is drift; it becomes desired state only when someone commits it. | quiz 1; prediction; lab | **unit missing** | `drift-or-new-declaration` |
| If evidence confirms the live count, commit it and apply; otherwise apply the file and read the live value again. | quiz 1; lab | leave in the lesson |  |
| The Deployment controller reconciles the API object, not your Git file, and ready replicas are a separate reading from the desired count. | quiz 1; lab | leave in the lesson |  |
| `kubectl diff` exit 1 means a difference was found, 0 a match, above 1 a failed comparison; nothing is applied. | unit 4; lab | practised |  |
| When an autoscaler owns the replica count, omit `replicas` from Git, or each apply resets the autoscaler’s value. | prediction | **unit missing** | `another-controller-owns-the-field` |
| An application can show OutOfSync right after a successful sync because a controller or webhook changed the submitted object. | nothing | **unit missing** | `another-controller-owns-the-field` |
| **O3. Evaluate the pipeline access that pull-based sync removes and that a push keeps** | unit 2 | **partly practised** | |
| With pull delivery the pipeline only commits the manifest; the agent picks it up, so direct deployment API access can go. | unit 2; quiz 3 | practised |  |
| A job that runs `kubectl apply` still calls the cluster API and must keep that access, even when its files come from Git. | quiz 3 | **question missing** | unit 2 |
| The snapshot’s access claim covers the Argo CD API server, not every credential the controller holds. | quiz 3 | leave in the lesson |  |
| **O4. Rehearse reconciliation with Git and kubectl; identify automated sync, prune and self-heal** | unit 2, 3 | **partly practised** | |
| GitOps needs declarative, versioned state that agents pull and continuously reconcile; files in Git applied once by a job lack the last two. | nothing | **unit missing** | `is-it-gitops` |
| `git revert` adds a new commit that reverses an earlier one; the history keeps both. | lab | **unit missing** | `rollback-is-a-new-commit` |
| A commit or revert changes only Git; the live object changes when someone applies it or an agent syncs it. | lab | **unit missing** | `rollback-is-a-new-commit` |
| Automated sync leaves a live object whose manifest was removed; prune makes deletion part of the sync. | unit 3; quiz 4 | practised |  |
| Self-heal, not prune, makes automated sync undo a live edit; by default a live change alone starts no sync. | nothing | **question missing** | unit 3 |
| Automated prune refuses to empty an application unless `allowEmpty` is true. | quiz 4 | leave in the lesson |  |
| **O5. Compare keeping manifests in the application repository with a separate repository** | unit 1 | **partly practised** | |
| When repository grants differ by group, give production manifests their own repository; a separate folder or job keeps the old grant. | unit 1; quiz 2 | practised |  |
| A separate repository controls who may commit; it does not review the production change. | quiz 2 | **question missing** | unit 1 |
| With manifests in the source repository, a config commit can start an application build, and a pipeline’s own manifest commit can loop. | quiz 2 | **unit missing** | `config-commits-trigger-builds` |
| A manifest repository has cleaner history and can describe one unit built from several sources. | nothing | leave in the lesson |  |
| **Serves no stated outcome** | | | |
| Continuous reconciliation keeps happening but is not instantaneous. | nothing | leave in the lesson |  |
| Desired state generally excludes database contents but may include credentials and recovery configuration. | nothing | leave in the lesson |  |
| `ignoreDifferences` tells Argo CD to ignore a named field such as `/spec/replicas`. | nothing | leave in the lesson |  |
| `git revert` needs a clean tree and does not discard uncommitted edits; a merge commit needs `-m`. | lab | leave in the lesson |  |
| Argo CD refuses rollback while automated sync is enabled. | nothing | leave in the lesson |  |
| Flux intervals, prune annotation and CNCF maturity dates. | nothing | leave in the lesson |  |
| Set up the private cluster and Docker context, and clean up with the recorded identifiers. | lab | better in the lab |  |

## Module 1.4: Observability Fundamentals

Pack `modern-devops-module-1.4`: 5 units, 8 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Compare a check chosen in advance with a record you can query for an uncharted question** | unit 1 | **partly practised** | |
| When a charted series has no label for one event, query a log record that names that event. | unit 1; quiz 1; lab | practised |  |
| Every distinct label value creates another series, so keep unbounded identifiers such as user or checkout IDs out of metric labels. | lab | **unit missing** | `unbounded-labels` |
| Keep failure measurements on a path that does not depend on the component that may fail. | nothing | **unit missing** | `telemetry-outlives-the-failure` |
| `kubectl logs` reads the current container; after a restart the crash output is in `--previous`. | prediction; lab | leave in the lesson |  |
| Eviction removes the pod’s containers with their node-local logs; only an Event, for a limited time, may explain it. | nothing | **unit missing** | `telemetry-outlives-the-failure` |
| With `for`, a true condition is pending until the time passes; `keep_firing_for` holds the alert after it clears. | quiz 6 | **unit missing** | `pending-or-firing` |
| A pod can be Running with Ready=False; the Unhealthy event and the 404 in the access log show the failing probe. | lab | better in the lab |  |
| **O2. Evaluate counter, gauge and histogram queries: rate before aggregation, keep le** | unit 3 | **partly practised** | |
| Use a counter for accumulating events, a gauge for a level that falls, a histogram for a distribution. | unit 3 | practised |  |
| Take `rate()` on each counter series before `sum`, so that each restart’s reset stays visible. | unit 3; quiz 2 | practised |  |
| Keep `le` in the `by` clause, because `histogram_quantile()` ignores classic bucket samples without it. | unit 3; quiz 2; lab | practised |  |
| `rate()` reads every decrease as a counter reset, so on a gauge it returns a believable but wrong number. | lab | **unit missing** | `rate-is-for-counters` |
| A flat gauge can hide a restart, while a counter’s reset to zero shows it. | prediction | **unit missing** | `rate-is-for-counters` |
| `sum by` needs an instant vector, so summing a `[10m]` range fails type checking. | quiz 2 | leave in the lesson |  |
| **O3. Diagnose a request across processes from parent spans and a shared TraceId** | unit 2 | **partly practised** | |
| A trace shows which operation called which; a metric shows rates and distributions; a log shows what one process recorded. | nothing | **unit missing** | `pick-the-signal` |
| The parent is the span whose SpanId the child records as ParentSpanId; an empty ParentSpanId marks the root. | unit 2; quiz 3 | practised |  |
| A log belongs to a request when it carries the TraceId that the request’s spans share. | unit 2; quiz 3 | practised |  |
| SpanContext must be passed to child spans and across process boundaries, or the next process’s work cannot join the trace. | nothing | **unit missing** | `propagate-the-context` |
| **O4. Implement one structured log record with SeverityText, Body and TraceId** | unit 4 | **practised** | |
| Container output has no agreed format; name SeverityText, Body and TraceId, and never store SpanId without TraceId. | unit 4; quiz 4; lab | practised |  |
| Write the structured record to a file, store it and read each field back. | lab | better in the lab |  |
| **O5. Design an SLI, an SLO and an error budget for a user-visible result** | unit 5 | **partly practised** | |
| The SLI measures the user-visible success, not CPU, memory or the error budget. | unit 5; quiz 5 | practised |  |
| The error budget is what the SLO leaves: 99% of 10,000 checkouts allows 100 failures, and 40 failures use 40 of them. | quiz 5 | **question missing** | unit 5 |
| An SLO needs a target and a window for a chosen SLI. | quiz 5 | **question missing** | unit 5 |
| RED describes request behaviour and USE describes resources; high CPU alone does not show failing users. | prediction | **unit missing** | `request-or-resource-checklist` |
| Page on the user-visible SLI and leave a resource gauge as a chart. | quiz 5 | **unit missing** | `page-on-the-sli` |
| **Serves no stated outcome** | | | |
| Baggage, the sampling bit and collector roles. | nothing | leave in the lesson |  |
| Use a collector to scrub personal information before storing records. | nothing | leave in the lesson |  |
| Native histograms, `_count` equal to the `+Inf` bucket, and exposition formats. | nothing | leave in the lesson |  |
| Prometheus scrapes over HTTP and pushed series pass through a gateway; logging agents push or expose logs. | nothing | leave in the lesson |  |
| The Metrics API gives current CPU and memory to `kubectl top` and the autoscalers. | nothing | leave in the lesson |  |
| Colons mark recording rules, and example thresholds are not universal targets. | quiz 6 | leave in the lesson |  |
| Prometheus data is not complete enough for per-request billing; project dates and version pins. | nothing | leave in the lesson |  |

## Module 1.5: Platform Engineering Concepts

Pack `modern-devops-module-1.5`: 5 units, 10 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Design a platform boundary between interfaces, provider implementations and what a product team runs itself** | unit 2 | **partly practised** | |
| The platform team owns the interface and its user experience; the capability provider runs the service behind it. | prediction; lab | **unit missing** | `interface-or-implementation` |
| The platform team builds a capability itself only when no managed provider or internal team already offers it. | lab | **unit missing** | `stay-thin-over-providers` |
| Name an offering by its capability, such as a database, not by the product that implements it. | nothing | leave in the lesson |  |
| A team may keep the useful parts of the platform, bring a missing capability itself, and then operates it. | unit 2; quiz 3; lab | practised |  |
| **O2. Compare platform engineering, SRE and DevOps by the problem each addresses** | unit 3 | **partly practised** | |
| Users seeing errors or delays in production is the reliability question. | unit 3; quiz 1; lab | practised |  |
| A queue between groups is the DevOps question; not finding or understanding the supported way is the platform question. | quiz 1; lab | **question missing** | unit 3 |
| One report can hold two questions, such as latency and time lost finding the owner; split it before routing. | lab | better in the lab |  |
| DevOps practices do not require a platform; a platform is one way to scale them. | nothing | leave in the lesson |  |
| **O3. Evaluate whether further platform investment is worth its cost, using requests, manual work and maturity levels** | unit 5 | **partly practised** | |
| Prefer a thin layer over existing services and open source frameworks to writing a portal from scratch. | lab | **unit missing** | `stay-thin-over-providers` |
| Several teams bringing the same capability is a roadmap signal; a request from one team is not yet one. | quiz 3 | **unit missing** | `common-needs-first` |
| Maturity interface levels differ by help needed: custom process, template with maintainer support, then self-service with little support. | quiz 2 | **unit missing** | `read-the-interface-level` |
| Each maturity aspect is judged separately, so one organization can sit at different levels. | nothing | leave in the lesson |  |
| When teams repeat separate deployment scripts, fund a template with a shared workflow; a portal alone leaves the scripts. | unit 5; quiz 4 | practised |  |
| Fund a platform group only on a signal: repeated work, a one-person dependency or manual fulfilment; otherwise wait. | nothing | **unit missing** | `fund-only-a-shown-need` |
| A higher maturity level costs more money and time, so use an assessment to list improvements, not as the goal. | lab | **unit missing** | `fund-only-a-shown-need` |
| Most of a capability’s work comes after its first release: upgrades, support and user education. | lab | **unit missing** | `cost-after-launch` |
| Start small with frequent, undifferentiated capabilities and a few engaged teams. | nothing | leave in the lesson |  |
| **O4. Formulate a golden path: template, documentation, request path and support boundary** | unit 1, 5 | **partly practised** | |
| Self-service means the request itself delivers the capability; a button that files a ticket for a person is a request form. | unit 1; prediction | practised |  |
| Hide the implementation, but return what users need to use and observe it: connection, credential location and dashboard. | lab | **unit missing** | `what-a-response-returns` |
| Decide which generated files teams may edit and how later fixes reach projects already created from the template. | lab | **unit missing** | `template-fixes-after-day-one` |
| Write one golden path: template, documentation, request and response, support boundary and escape hatch. | lab | better in the lab |  |
| Write a catalog descriptor with an owning team, a dashboard link and dependencies. | quiz 6; lab | better in the lab |  |
| **O5. Measure a platform with measures that can change a roadmap decision** | unit 4 | **partly practised** | |
| Returning use shows whether teams keep choosing a path; page visits show only interest. | unit 4; quiz 5; lab | practised |  |
| Match the measure to the decision: request latency for slow fulfilment, delivery metrics for slow delivery, retention for continued use. | unit 4; quiz 5; lab | practised |  |
| Low retention, a low score or long latency flags a problem without its cause; look at steps or interview before acting. | quiz 5; lab | **unit missing** | `find-the-cause-before-acting` |
| When adoption is low, learn why teams avoid the path before mandating it. | quiz 7 | **unit missing** | `find-the-cause-before-acting` |
| A measure that becomes a target can rise without the outcome, so pair it with one from another group. | quiz 5; lab | **unit missing** | `measure-became-a-target` |
| Keep survey questions the same between runs. | lab | leave in the lesson |  |
| **Serves no stated outcome** | | | |
| Renaming a team does not make a platform a product; it needs user research, a product role and a roadmap. | lab | leave in the lesson |  |
| Germane, intrinsic and extraneous load are the three types of cognitive load. | nothing | leave in the lesson |  |
| A catalog’s owner field names the responsible team; it does not grant access. | lab | leave in the lesson |  |
| Example projects per capability and the history of the CNCF papers. | nothing | leave in the lesson |  |

## Module 1.6: Security Practices (DevSecOps)

Pack `modern-devops-module-1.6`: 6 units, 12 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Design a delivery sequence that places security controls in develop, distribute, deploy and runtime** | unit 1, 2 | **partly practised** | |
| Map each control to its phase: threat model in develop, scan and pin in distribute, admission in deploy, access and detection in runtime. | quiz 7; prediction | **unit missing** | `check-in-the-right-phase` |
| Put a check in the earliest phase that can see the problem and keep the later checks too. | quiz 7 | **unit missing** | `check-in-the-right-phase` |
| A tag can move to another image; when the name also stores a digest, only that fixed digest is pulled. | unit 1; quiz 1; prediction | practised |  |
| With no policy set, `:latest` or no tag means `Always`; another tag means `IfNotPresent`, so nodes can run different images after a move. | quiz 1; prediction | **unit missing** | `what-a-launch-pulls` |
| A digest fixes which bits run but does not say who built them or from what; provenance answers that. | nothing | **unit missing** | `digest-or-provenance` |
| Signed provenance from a hosted platform is L2, aimed at tampering after the build; a hardened platform is L3, during it. | unit 2; quiz 6 | practised |  |
| In-toto attestations carry verifiable claims, and signatures can be verified at deploy. | nothing | leave in the lesson |  |
| **O2. Evaluate privileged containers, hostPath, unencrypted or committed Secrets, cluster-admin bindings and non-isolated pods** | unit 3, 4, 5, 6 | **partly practised** | |
| Baseline checks privileged and hostPath separately, so `privileged: false` does not make a hostPath volume acceptable. | unit 3; prediction | practised |  |
| Base64 is not encryption; Secret data in etcd is unencrypted until encryption at rest is configured. | unit 5; quiz 3 | practised |  |
| Encryption at rest covers etcd only; a committed manifest stays readable by everyone who can read the repository. | quiz 3; prediction | **question missing** | unit 5 |
| Never commit a base64 Secret manifest; use an external store or a SealedSecret. | quiz 7; prediction | leave in the lesson |  |
| List access to Secrets returns their contents, and a user who can create a Pod using a Secret can read it. | nothing | **unit missing** | `api-access-reveals-secrets` |
| `cluster-admin` in a RoleBinding controls one namespace, including the namespace itself; in a ClusterRoleBinding, the whole cluster. | unit 6; quiz 4; lab | practised |  |
| Pods accept all traffic until a policy selects them; an Ingress policy isolates only ingress and leaves egress open. | lab | **unit missing** | `isolation-by-direction` |
| **O3. Implement Pod Security Admission labels, a NetworkPolicy, and a Role with a RoleBinding** | unit 4, 6 | **partly practised** | |
| Only enforce rejects a violating Pod; audit and warn record or show the violation and let it run. | nothing | **unit missing** | `admission-modes` |
| Give a pipeline its own ServiceAccount and a Role that names only the verbs and resources it needs. | lab | **unit missing** | `write-a-narrow-role` |
| RBAC permissions add up, so a narrow Role does not remove what another binding gives the same account. | nothing | **unit missing** | `write-a-narrow-role` |
| Write and read back a Role, a RoleBinding with `roleRef` and `subjects`, and a NetworkPolicy. | lab | better in the lab |  |
| When `policyTypes` is omitted, Ingress is set, and Egress only if the policy has egress rules. | lab | **unit missing** | `isolation-by-direction` |
| Network policies only add allowed traffic; a pod-to-pod connection needs both the source’s egress and the destination’s ingress to allow it. | nothing | **unit missing** | `policies-add-up` |
| A NetworkPolicy has no effect unless the network plugin implements it; a stored object does not show filtered traffic. | prediction | **unit missing** | `stored-policy-is-not-filtering` |
| Whether a policy change affects an existing connection is implementation defined, so an open one is no evidence of a missing policy. | quiz 5 | **unit missing** | `stored-policy-is-not-filtering` |
| Default-deny egress also blocks DNS. | lab | leave in the lesson |  |
| **O4. Compare security tools by the job each one does** | no unit | **no unit question** | |
| Choose a tool by the question: artifact contents, what the cluster accepts, what a process does, or a Secret kept in Git. | lab | **unit missing** | `tool-by-question` |
| Scanning and admission cannot see what a process starts later; only a runtime detector can. | lab | **unit missing** | `tool-by-question` |
| **O5. Debug privileged workloads under baseline enforcement and run a restricted Deployment** | unit 4 | **partly practised** | |
| Restricted requires explicit fields: unset `allowPrivilegeEscalation` counts as true, and a missing seccomp profile also violates it. | quiz 2; lab | **unit missing** | `restricted-needs-explicit-fields` |
| `runAsNonRoot` and seccomp may sit on the pod; `allowPrivilegeEscalation` and capabilities belong on the container. | lab | better in the lab |  |
| Enforce does not check a Deployment, only the Pods made from it, so a stored Deployment proves nothing about them. | unit 4; quiz 2; prediction; lab | practised |  |
| When a Deployment applies but no Pod exists, read its ReplicaSet and the events before naming the cause. | lab | **unit missing** | `no-pod-after-the-apply` |
| Compare a server-side dry run before the label with the rejected apply after it. | lab | better in the lab |  |
| **Serves no stated outcome** | | | |
| A blocking check should tell the developer what to change. | nothing | leave in the lesson |  |
| `readOnlyRootFilesystem` is useful but is not required by restricted. | nothing | leave in the lesson |  |
| Exempt requests skip all three modes, and a version label pins the policy. | nothing | leave in the lesson |  |
| With permission to change roles, the `escalate` and `bind` verbs let a subject grant rights that it lacks. | nothing | leave in the lesson |  |
| Tool versions, scan targets and CNCF status. | nothing | leave in the lesson |  |
