# Cloud Native 101 1.3 source preparation (#2278)

## Baseline

The English page at main `84ffb11127c3ce67716cae5b5a25a740bad8faed` has Git blob `4c7168d4e4ad7d15695c7c5873e764095336f9e6` and SHA-256 `1f06c2ec50a31a25a35cafe46d0fa6258205f912a0167d193a9874b731c19bd9`. It has 671 lines. The November whole-page review supplies diagnostic leads. [Standing #2278 repair allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

This module serves readers who can explain container packaging and recognize a basic Docker image or container command. The repair preserves four goals: choosing when orchestration is warranted, tracing control plane and node symptoms, predicting reconciliation, and comparing production responsibilities. The practice path uses a disposable, local cluster. Production setup and cloud account provisioning are outside the exercise.

## Baseline lab inventory

`lab_proof.py inventory` found eight Bash blocks and 16 statements in the exercise section. This pass parsed the blocks without executing them. The current workflow installs kind and kubectl and runs each proof in its own shell. The page starts by assuming a selected cluster and later assumes a separately exported context. Its setup and cleanup are conditional, so their exit status alone cannot prove the intended mutations took place.

| Block | First statement line | Expected observation and repair scope |
| --- | ---: | --- |
| 1 | 490 | Client and server version. Tie the server query to this exercise's cluster. |
| 2 | 500 | Node names and readiness. Interpret the known environment using the setup, not the name. |
| 3 | 514 | System Pods. Tie a named observation to a component's role. |
| 4 | 528 | Namespaces. Distinguish organization from access policy. |
| 5 | 544 | Successful creation of a standalone Pod in the disposable environment. Remove the dependency on an exported preexisting context. |
| 6 | 569 | The Pod's node assignment, container state and events. |
| 7 | 581 | Standalone Pod deletion completes and the Pod stays absent. Compare it to the result for a replicated workload. |
| 8 | 594 | Exercise resources are removed from the same environment. Verify cleanup explicitly. |

## Baseline editorial call

Claude Opus 5.5 ran at high effort on native Claude Code, Anthropic family, and returned `NEEDS_CHANGES` at `8db23520e0796b8995568fcb23fb2a08c1e88523`, which carries the same page byte for byte as the baseline main commit. The call ended at 13:37:57 UTC on 2026-12-06. The reply SHA-256 is `adfa5e2358dbcd35d429d50f625b8e9569e83011dc9b1a20692f7bebba071a47`. D1–D8 were `4, 3, 4, 4, 3, 3, 4, 4` (29/40). L1–L5 were `2, 3, 3, 2, 2` (12/25). The evidence archive retains the verbatim reply. The editorial call examined the page and prerequisite and made no runtime or source judgment.

| Finding | Disposition and learning outcome |
| --- | --- |
| Bloat 1–3. Repeated capabilities, decision advice and managed-node responsibilities. | One opening example explains the need for placement and recovery. One decision section gives a small-service comparison. The environment table and the managed-service quiz retain the operational comparison. |
| Bloat 4–5. Repeated symptom guidance and duplicate cards. | One symptom table introduces the next evidence. The two-Pod diagnosis card retains the distinct scheduling and image-pull decisions. The new lab observes the standalone and managed Pod behaviors. The transfer prompt applies stable access to that result. |
| Under-explanation 1 and 6. Early jargon, answers in prompts and the “frozen” label. | The chapter defines Pods, Deployments and ReplicaSets before predicting their behavior. The remaining prediction has a separate reveal. The card names the diagnostic task. |
| Under-explanation 2. Container restart received one clause and no assessment. | The recovery section traces a failing container and a deleted Pod. A quiz asks learners to predict a restart and an increase in replicas at the same time. |
| Under-explanation 3–4. Undemonstrated assignment fields and unexplained tolerations. | Learners read the Node, State and Events fields in the lab and use them in the comparison card. The node-loss explanation introduces toleration as time a Pod can stay assigned before eviction. The assessment uses a definite capacity constraint. It does not require memorizing eviction timers. |
| Under-explanation 5 and lab setup. Your First Cluster cleans up the cluster this exercise assumes. The initial reads run before verifying the context. | Use the prerequisite for Docker and kind installation. Create a fresh cluster with its own kubeconfig and pass that path to every kubectl invocation. Use the same Docker endpoint to delete the prepared cluster. The snapshot specifies the matching kubectl minor and Setup names the registry prerequisite. |
| Lab progression, feedback and transfer. | Read the cluster first, then compare two deletions and explain what the results show. The hints move from assignment to events and container state. The proof checks initial absence, the original Pod name, the replacement name and readiness, and cleanup. |
| Factual leads. Disk failure, Docker comparison and logo claim. | The node-loss example uses loss of power and missed heartbeats. Keep the concrete single-host restart and Compose-name examples. Remove the feature-grid generalizations and logo history. |

The repair retires airport and restaurant analogies, the dense sequence diagram, operator-level monitoring, security and cost detail, vendor rankings, trivia, and extra manifests. The API-to-runtime table retains the request path. The section on recovery and the lab retain the rollout, replication, restart and stable access concepts. The environment table and decision exercise retain workload fit and operational ownership. The revision also removes the old HPA shorthand, the redundant Pod fact, and the context-name guard called out as optional nits.

The time band moves from 90–120 to 60–80 minutes. The shorter reading path and the dedicated cluster setup are both in that estimate. The Cloud Native 101 hub's 1.3 row and aggregate time sentence (CN016 and CN026) need the coordinating update. Its setup guidance should also point to this lesson's own disposable cluster. `turn-kd-30` owns the hub follow-up.
