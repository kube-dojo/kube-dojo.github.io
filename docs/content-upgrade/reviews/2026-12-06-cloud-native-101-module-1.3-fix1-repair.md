# Cloud Native 101 Module 1.3 first fix-round repair (#2278)

## Baseline and findings

Main `c025ad7428129de2510c1b70e3eb8f29571fed49` holds the page judged in round 1: blob `d37ebaf316d8ef6f5011fd156b8270f3ce0d9633`, SHA-256 `9e05fcf09c5838915acc8678d23010d72dabd5918fb75b4a4ffa879e31d336eb`, 308 lines, seed SHA-256 `f1f7ff62f9a326cd6d7cfd9bd1b672f3bec8e4443dc4a38819a09f16e01a6fa9`. Round 1 left 11 `UNSUPPORTED` claims and no omissions. [Round 1 record](2026-12-06-cloud-native-101-module-1.3-round1-source-round.md) · [Round 1 verdicts](2026-12-06-cloud-native-101-module-1.3-round1-source-verdicts.json) · [Standing #2278 repair exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

Four negatives are fixed in the seed alone: each keeps its page text and gains a capture that states it. Seven are reworded to what their captures state, most with added captures. Every quote below occurs in the retained text of the named capture in the new seed.

| Claim | Class | Lines | Repair | Stating text |
| --- | --- | --- | --- | --- |
| CN13-008 | A | 35–39 | Adds the Controlling Access to the Kubernetes API page. | "After the request is authenticated as coming from a specific user, the request must be authorized." "Once a request passes all admission controllers, it is validated using the validation routines for the corresponding API object, and then written to the object store" |
| CN13-015 | A | 59 | Names the ReplicaSet as the controller that replaces the evicted Pods it manages. Adds the ReplicaSet and Pods pages. | "a ReplicaSet replaces Pods that are deleted or terminated for any reason, such as in the case of node failure or disruptive node maintenance" and "For example, if a Node fails, a controller notices that Pods on that Node have stopped working and creates a replacement Pod. The scheduler places the replacement Pod onto a healthy Node." |
| CN13-064 | A | 234 | Adds the kubectl reference overview. | "To specify multiple resource types individually: TYPE1/name1 TYPE1/name2 TYPE2/name3 TYPE<#>/name<#>." |
| CN13-049 | B | 178 | Adds Troubleshooting Clusters, the feature gate task page, the Pod Security Admission beta post on a kind cluster, kubeadm implementation details and Create static Pods. The kind quick start, which states that kind runs kubeadm, stays a candidate. | "verify that all of the nodes you expect to see are present and that they are all in the Ready state." "The following methods apply to kubeadm clusters where control plane components run as static pods." with `kubectl -n kube-system get pod kube-apiserver-<node-name> -o yaml`. On a kind cluster, the post lists "kind-control-plane Ready" and runs `kubectl -n kube-system exec kube-apiserver-kind-control-plane`. "All static Pods are deployed on kube-system namespace". |
| CN13-054 | B | 195 | Adds Debug Running Pods and kubectl's `describe.go` at v1.37.0. | Example output line "Node: kube-worker-1/192.168.0.113". `describe.go` writes `"Node:\t%s\n"` with the Pod's node name. |
| CN13-073 | B | 292–295 | Rewords the first two criteria to the server version and the `Node:` field, and asks the learner to compare the names. Adds the kubectl version reference, `version.go`, Debug Running Pods and `describe.go`. | "Print the client and server version information for the current context." plus the `Node:` sources above. The name comparison is now a learner task, not an assertion. |
| CN13-005 | C | 27 | Replaces "system for orchestrating" and the "reconciliation" term with the overview and controller wording. | "Kubernetes is a portable, extensible, open source platform for managing containerized workloads and services" and "In Kubernetes, controllers are control loops that watch the state of your cluster, then make or request changes where needed. Each controller tries to move the current cluster state closer to the desired state." |
| CN13-013 | C | 51 | States the read as an API server request, the Pending wait until a scheduler runs, and the `nodeName` condition. Adds Configure Multiple Schedulers and Assigning Pods to Nodes. | "remains in "Pending" state forever while the other two pods get scheduled. Once we submit the scheduler deployment config and our new scheduler starts running, the annotation-second-scheduler pod gets scheduled as well." "If the nodeName field is not empty, the scheduler ignores the Pod and the kubelet on the named node tries to place the Pod on that node." |
| CN13-018 | C | 67 | Rewrites the Did You Know note: one machine can run both the control plane and Pods, losing it stops both, and node-loss recovery needs a running control plane and a healthy node. Candidates are the production environment, kubeadm cluster creation, Pods and Troubleshooting Clusters pages. | "If you want to be able to schedule Pods on the control plane nodes, for example for a single machine Kubernetes cluster, run:" "A single-machine Kubernetes learning environment has a single point of failure." For an API server shutdown: "unable to stop, update, or start new pods". The Pods quote under CN13-015 covers the replacement. |
| CN13-019 | C | 73 | Replaces "says nothing about whether the workload is still serving" with the troubleshooting guide's failure mode. Adds Troubleshooting Clusters. | "existing pods and services should continue to work normally unless they depend on the Kubernetes API" |
| CN13-024 | C | 84 | Replaces "belong in a separate design" with production planning. Adds the production environment page. | "A production-quality Kubernetes cluster requires planning and preparation." "A production environment may require secure access by many users, consistent availability, and the resources to adapt to changing demands." |

The lab proof file is not a candidate of any claim.

## Class census

Each class is a mechanical predicate over every non-internal claim text of the round-1 seed (76 of 80 claims). Members outside the 11 negatives were judged `SUPPORTED` in round 1 on the same text and sources, so none needed a change.

| Class | Predicate (case-sensitive word match) | Members | Round 1 negatives among members | Other members |
| --- | --- | ---: | --- | --- |
| A | names a component or workload controller (`API server`, `controller(s)`, `scheduler`, `kubelet`, `ReplicaSet`, `Deployment`, `evict…`, `etcd`) or a `labctl` verb | 38 | 005, 008, 013, 015, 018, 019, 064, 073 | 30 supported: 24 carried, 6 reopened by context |
| B | an output or observation word (`Find`, `Look for`, `Look in`, `Expect`, `show(s)`, `field`, `column`, `output`, `listing`, `Record`, `Identify`) | 12 | 049, 054, 064, 073 | 8 supported: 6 carried, CN13-020 and 026 reopened by context |
| C | an inference or advice word (`can`, `enough`, `alone`, `says`, `should`, `belong(s)`, `need(s)`, `Ask`, `Compare`, `Decide`, `Start with`, `so`, `called`, `orchestrat…`) | 28 | 005, 013, 015, 018, 019, 024, 049 | 21 supported: 10 carried, 11 reopened by context |

The omission census covers the edited lines. Lines 27, 51, 59, 67, 73, 84, 292 and 293 are the only changed lines. Each lies inside the span of its reworded claim (CN13-005, 013, 015, 018, 019, 024, 073). The packet's census scope is `changed`, so the next verifier re-censuses lines 21–96 and 290–296.

## Scope

The page keeps 308 lines. The diff replaces eight lines with eight and deletes none, so no cut needs a reason. No heading, Bash block, link or time band changed, so the Cloud Native 101 hub needs no update. Module 1.4 and 1.5 seeds bind this page's previous blob for title and link claims. The title and slug are unchanged.

## Author

Claude Opus 5.5 (Anthropic, native Claude Code) wrote this repair. The page's earlier author family is OpenAI, and every round-1 verifier batch ran on Gemini 4 Neon High (Google). The lesson commits `8b43508d854c59cccaf6e0a4b1eea349118647f1`, `b0692685d921b0e41f73d974aa18a02bae04b47d` and `826ba3f7a461a3fcf2b96e695eccb0ab43a202e6` carry the `X-Agent: claude/turn-kd-31-cn13fix1` trailer. The seed's author `evidence_ref` points to this record. No prior judgment shares the Anthropic family, so no claim reopens as `prior_not_independent`.

## Seed, packet and batch plan

Main's `build_source_receipt seed` ran with parent `f1f7ff62…`, the retained round-1 captures and nine new kubernetes.io captures, with TruffleHog 3.99.0 at the pinned checksum. It exited 0 with 80 claims and 69 sources (62 external, 7 Git). The new seed SHA-256 is `8fb9512321ffe1384b119aed4a2a291d6453937795d3c420cee7973c44313a0c`. Before the edit, the same builder rebuilt the parent from the retained proposals with identical external sources. The only differences were the page commit and the current Module 1.1 and 1.4 blobs.

`packet` used the parent seed and the round-1 verdicts (SHA-256 `3133dbde39b97033a0945fcdfde71c7750489cb36031f8e94706857aab8c5078`). It exited 0 with zero literal gaps, zero link gaps and no waivers. The scratch packet SHA-256 is `d2c05308a9408814fa6b928a6d03e241fb24794607bf23184f8983a770ed4a30`. It carries 45 judgments and re-verifies 35 claims.

| Reason | Count | Claims |
| --- | ---: | --- |
| `touched` | 1 | CN13-005 |
| `source_changed` | 14 | CN13-001 and 002 (the page itself), 003 (Module 1.1 blob moved on main), 080 (Module 1.4 blob moved on main), 008, 049, 054, 064 (added candidates), 013, 015, 018, 019, 024, 073 (new wording and candidates) |
| `affected` | 20 | CN13-004 (same section as 005), 006, 007 and 009–012 (same section as 013), 014, 016 and 017 (same section as 015), 020–022 (same table as 019), 023 and 025–030 (same section as 024) |
| carried | 45 | every other claim |

The builder plans 3 batches of 12, 12 and 11 claims. Batch 1 holds CN13-001 to CN13-012.

## Lab proof

The proof now binds page SHA-256 `ec2b27759e5ceb42f9a62e400fee5e4bcb689876f6239cefac3b8f49c031fa19`. All eight Bash block digests and line numbers are unchanged. `lab_proof.py check` (scratch HOME) exits 0. The PR's hosted lab run is the execution evidence.

## Editorial call

Gemini 4 Neon High (Google family, AGY, high effort) reviewed head `7ae513929995aac22b4e80dd459ca948aeea24ac` read-only and returned `NEEDS_CHANGES`. D1–D8 were `5, 4, 4, 4, 4, 4, 3, 4` (32/40) and L1–L5 `4, 5, 4, 4, 4` (21/25). Its one material finding, F1, was that the Did You Know note on line 67 read as a list of two unlinked setup guides and named kubeadm before line 94 explains it. Line 67 now states the facts directly and names no guide. Its two non-blocking notes stay open: "orchestration" has no gloss in the outcome on line 16 and the heading on line 97, and line 293 states an action rather than an outcome. Changing lines 16, 97 or 99 would reopen supported claims outside this round's findings. One confirming editorial call binds the final bytes after the review of record.

## Review round 1

GPT-6.2 Sol (OpenAI family) reviewed head `c5da45b7a3fe764986b72f4d42fa40d4bc696108` and requested changes with four P2 findings. Commit `826ba3f7` and this reseed address all four.

| Finding | Claim | Disposition |
| --- | --- | --- |
| F1, the stopped-scheduler answer needs direct support | CN13-013 | Line 51 now states three things its captures say: the read is an API server request, a new Pod stays Pending until a scheduler runs and assigns it, and the scheduler ignores a Pod whose `nodeName` is set while that node's kubelet runs it. |
| F2, eviction is not linked to replacement | CN13-015 | Line 59 names the ReplicaSet and its own Pods. The ReplicaSet capture links replacement to deletion or termination on node failure. |
| F3, a single machine cannot replace its own Pods | CN13-018 | Line 67 says losing the one machine stops the control plane with the workload, and that node-loss replacement needs a control plane that keeps running. |
| F4, no source shows the API server Pod name | CN13-049 | Adds the feature gate task page (`kube-apiserver-<node-name>` in `kube-system` on kubeadm clusters) and the Pod Security Admission beta post (`kube-apiserver-kind-control-plane` on a kind cluster). |
