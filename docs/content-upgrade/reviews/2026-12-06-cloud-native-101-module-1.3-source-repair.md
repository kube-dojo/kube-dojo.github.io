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

## Second editorial call

Claude Opus 5.5 returned `NEEDS_CHANGES` on `09ca79a889fbfacb24dd52e4e96f6feea63ad4c1`. The reviewer was outside the author family and ran on native Claude Code. The call ended at 14:03:55 UTC on 2026-12-06. The reply SHA-256 is `8b1f26145486d47d4d6a49fd8f71bc60f4286973d916b2f7f053255fb2dcc711`. D1–D8 were `5, 4, 4, 4, 4, 4, 4, 4` (33/40). L1–L5 were `4, 5, 4, 4, 4` (21/25). Both rubric floors passed, with two material findings.

- F1. Define kubeconfig in the first explanation of kubectl so the API quiz can use the term. The setup refers back to the definition.
- F2. Explain the `app=web` label and selector before the Deployment exercise. Put both cards under a heading that names their tasks, and give the stable-access card its own feedback.

The repair also defines namespace before the first namespace-scoped read and clarifies what the Deployment does with its ReplicaSets during updates. These are prose changes. All eight Bash block digests match the previous revision, and the proof is rebound to the new page. Storage is beyond this stateless example. Kubernetes Basics 1.4 teaches rollout and rollback, and Kubernetes Basics 1.6 covers ConfigMaps and Secrets.

The remaining optional notes concern the toleration term, template headings, failed or interrupted setup, a learner-side owner check, and a definition of managed application services. The bounded exercise keeps same-terminal cleanup, and the explanation keeps toleration to account for the delay before eviction. The setup link explicitly directs readers to Docker and kind installation and gives this lab's kubectl version in its snapshot. The verifier's required headings and the existing owner check in the proof remain in use.

## Review finding and setup guard

The first review of record approved `866a8286029ebfbd36b279e8c5492dce2794178d` with one P3, F1. It found that a failed `mktemp` in interactive Bash could abort the kubeconfig assignment while leaving the following kind invocation reachable. kind accepts the resulting cluster name and selects the default kubeconfig when the explicit path is empty. The repair clears the kubeconfig value when no run directory was created and conditions cluster creation on the directory's existence. An interactive Bash probe with command stubs reproduced the old call with an empty kubeconfig, then verified that the repaired block refuses that case and uses the private file when creation of the directory succeeds. [Review of record](https://github.com/kube-dojo/kube-dojo.github.io/pull/4273#issuecomment-7459021633), [pinned kind name validation](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/internal/apis/config/validate.go#L29), [pinned kind kubeconfig path selection](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeconfig/internal/kubeconfig/paths.go#L44)

| Exercise blocks | Temporary paths or kubeconfig dependencies |
| --- | --- |
| Setup | The only block that allocates a temporary directory or assigns a kubeconfig. The repaired condition prevents kind from running if the directory is absent. The `labctl` wrapper requires a nonempty explicit file argument. |
| Cluster reads, standalone Pod and Deployment tasks | The five blocks use the shared wrapper. None assigns a path or changes the kubeconfig. The Pod-name lookup in Task 3 has its own check before deletion. |
| Cleanup | Checks that Setup completed, validates the run directory and Docker daemon, derives the cluster name and passes the explicit kubeconfig. |
| Final cluster listing | Reads the Docker-backed cluster list and uses no kubeconfig. |

The third editorial call approved the prior prose at 33/40 and 21/25. The two-line guard changes only Setup's commands. The renewed proof differs in its page binding and Setup block digest.

## Repaired bindings

The 308-line page at `6c4de060e2c714e5831d694557826093b53cac0b` has Git blob `d37ebaf316d8ef6f5011fd156b8270f3ce0d9633` and SHA-256 `9e05fcf09c5838915acc8678d23010d72dabd5918fb75b4a4ffa879e31d336eb`. The proof SHA-256 is `1b96b56f43494b36161184617eecd0c0ad862eb6fb521023bd3a911198f23c87`. The static proof check binds eight required blocks and 28 statements. The proof checks a fresh kind cluster, the client/server connection, the original and replacement Pods, and removal from the same Docker daemon. The first site health check caught missing daemon and derived-name checks before deletion. Cleanup now checks the daemon recorded by Setup and derives the cluster name from the validated run directory. The renewed site health check returned zero errors and four unrelated warnings. The module verifier returned T0 with nine reachable Sources links. GitHub CI supplies execution evidence for the pinned cluster.

The canonical seed SHA-256 is `f1f7ff62f9a326cd6d7cfd9bd1b672f3bec8e4443dc4a38819a09f16e01a6fa9`. Main's source builder generated the seed and then the scratch packet with exit 0. It records 80 claim proposals and 60 source snapshots (53 external and 7 Git). The scratch packet SHA-256 is `1dea23e648644dcf28e69dfb87ca3fa0bce5fe3c8122bfd34ffe5bc608215643`. The source round plans seven batches with 12 claims in each of the first six and eight in the last. Independent claim judgments and the batch 1 omission review belong to the separate source round.

### Candidate literals

| Literal | Checked occurrences | Stating candidates |
| --- | ---: | --- |
| `--format` | 2 | Docker info reference |
| `--image`, `--kubeconfig`, `--name`, `--wait` | 3, 2, 2, 1 | kind quick start and pinned create/delete command sources, kubectl reference where applicable |
| `--for`, `--replicas`, `--restart`, `--timeout` | 2, 1, 1, 5 | kubectl wait, create deployment, run, delete and rollout status references |
| `kind create`, `kind delete`, `kind get` | 1 each | kind quick start |
| `kubectl create`, `kubectl delete`, `kubectl describe`, `kubectl get` | 2, 2, 1, 6 | Generated kubectl references |
| `kubectl rollout status`, `kubectl run`, `kubectl version`, `kubectl wait` | 1, 1, 1, 2 | Generated kubectl references |

The packet has zero literal gaps, zero link gaps and zero waivers. The evidence archive retains the exact per-claim literal matches and link candidates.

### Candidate links

| Page lines | Links | Captured or committed candidates |
| --- | ---: | --- |
| 12 | 2 | Container and Docker prerequisite page blobs |
| 92–95 | 8 | kind, minikube, EKS, AKS, GKE, kubeadm, kind release notes and kubectl install documentation |
| 146 | 1 | First Cluster setup section in its page blob |
| 299–304 | 9 | Kubernetes overview, components, workloads, networking and production documentation |
| 308 | 1 | Cloud Native Ecosystem page blob |

### Omission census

The author census compared exact claim substrings with all 308 page lines, including table prose, quiz premises, hints, feedback and success criteria. It classified all 74 nonempty unclaimed lines. No uncovered material statements remain in this census.

| Remaining text | Disposition |
| --- | --- |
| Delimiters, headers, table labels, markup and date label | Page structure and snapshot label. Linked items in the snapshot each have a claim row. |
| Outcomes, hypothetical setup, predictions and quiz premises | Learner tasks or explicitly stated case conditions. Claims cover the behaviors needed to interpret their answers. |
| Instructions to observe output, compare names, retry cleanup and transfer the experiment | Exercise actions. Claims cover the commands, expected observations and Kubernetes behavior that explain them. |
