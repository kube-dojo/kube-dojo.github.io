# Cloud Native 101 Module 1.3 first fix-round repair (#2278)

## Baseline and findings

Main `c025ad7428129de2510c1b70e3eb8f29571fed49` holds the page judged in round 1: blob `d37ebaf316d8ef6f5011fd156b8270f3ce0d9633`, SHA-256 `9e05fcf09c5838915acc8678d23010d72dabd5918fb75b4a4ffa879e31d336eb`, 308 lines, seed SHA-256 `f1f7ff62f9a326cd6d7cfd9bd1b672f3bec8e4443dc4a38819a09f16e01a6fa9`. Round 1 left 11 `UNSUPPORTED` claims and no omissions. [Round 1 record](2026-12-06-cloud-native-101-module-1.3-round1-source-round.md) · [Round 1 verdicts](2026-12-06-cloud-native-101-module-1.3-round1-source-verdicts.json) · [Standing #2278 repair exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

Six negatives are fixed in the seed alone: each keeps its page text and gains a capture that states it. Five are reworded to what their captures state. Every quote below occurs in the retained text of the named capture in the new seed.

| Claim | Class | Lines | Repair | Stating text |
| --- | --- | --- | --- | --- |
| CN13-008 | A | 35–39 | Adds the Controlling Access to the Kubernetes API page. | "After the request is authenticated as coming from a specific user, the request must be authorized." "Once a request passes all admission controllers, it is validated using the validation routines for the corresponding API object, and then written to the object store" |
| CN13-015 | A | 59 | Adds the Pods page. | "For example, if a Node fails, a controller notices that Pods on that Node have stopped working and creates a replacement Pod. The scheduler places the replacement Pod onto a healthy Node." |
| CN13-064 | A | 234 | Adds the kubectl reference overview. | "To specify multiple resource types individually: TYPE1/name1 TYPE1/name2 TYPE2/name3 TYPE<#>/name<#>." |
| CN13-049 | B | 178 | Adds Troubleshooting Clusters, kubeadm implementation details and Create static Pods. The kind quick start, which states that kind runs kubeadm, stays a candidate. | "verify that all of the nodes you expect to see are present and that they are all in the Ready state." "All static Pods are deployed on kube-system namespace" and "Names of static Pod manifests are: etcd.yaml kube-apiserver.yaml kube-controller-manager.yaml kube-scheduler.yaml". "You can see the mirror Pod on the API server:" with the example name `static-web-my-node1`. |
| CN13-054 | B | 195 | Adds Debug Running Pods and kubectl's `describe.go` at v1.37.0. | Example output line "Node: kube-worker-1/192.168.0.113". `describe.go` writes `"Node:\t%s\n"` with the Pod's node name. |
| CN13-073 | B | 292–295 | Rewords the first two criteria to the server version and the `Node:` field, and asks the learner to compare the names. Adds the kubectl version reference, `version.go`, Debug Running Pods and `describe.go`. | "Print the client and server version information for the current context." plus the `Node:` sources above. The name comparison is now a learner task, not an assertion. |
| CN13-005 | C | 27 | Replaces "system for orchestrating" and the "reconciliation" term with the overview and controller wording. | "Kubernetes is a portable, extensible, open source platform for managing containerized workloads and services" and "In Kubernetes, controllers are control loops that watch the state of your cluster, then make or request changes where needed. Each controller tries to move the current cluster state closer to the desired state." |
| CN13-013 | C | 51 | Adds Configure Multiple Schedulers and Assigning Pods to Nodes. | "remains in "Pending" state forever while the other two pods get scheduled. Once we submit the scheduler deployment config and our new scheduler starts running, the annotation-second-scheduler pod gets scheduled as well." "If the nodeName field is not empty, the scheduler ignores the Pod and the kubelet on the named node tries to place the Pod on that node." |
| CN13-018 | C | 67 | Rewrites the Did You Know note around three stated facts. Candidates are now the production environment, kubeadm cluster creation and Pods pages. | "If you want to be able to schedule Pods on the control plane nodes, for example for a single machine Kubernetes cluster, run:" "A single-machine Kubernetes learning environment has a single point of failure." plus the Pods quote under CN13-015. |
| CN13-019 | C | 73 | Replaces "says nothing about whether the workload is still serving" with the troubleshooting guide's failure mode. Adds Troubleshooting Clusters. | "existing pods and services should continue to work normally unless they depend on the Kubernetes API" |
| CN13-024 | C | 84 | Replaces "belong in a separate design" with production planning. Adds the production environment page. | "A production-quality Kubernetes cluster requires planning and preparation." "A production environment may require secure access by many users, consistent availability, and the resources to adapt to changing demands." |

The lab proof file is not a candidate of any claim.

## Class census

Each class is a mechanical predicate over every non-internal claim text of the round-1 seed (76 of 80 claims). Members outside the 11 negatives were judged `SUPPORTED` in round 1 on the same text and sources, so none needed a change.

| Class | Predicate (case-sensitive word match) | Members | Round 1 negatives among members | Other members |
| --- | --- | ---: | --- | --- |
| A | names a component or workload controller (`API server`, `controller(s)`, `scheduler`, `kubelet`, `ReplicaSet`, `Deployment`, `evict…`, `etcd`) or a `labctl` verb | 38 | 005, 008, 013, 015, 018, 019, 064, 073 | 30 supported, all carried |
| B | an output or observation word (`Find`, `Look for`, `Look in`, `Expect`, `show(s)`, `field`, `column`, `output`, `listing`, `Record`, `Identify`) | 12 | 049, 054, 064, 073 | 8 supported: 6 carried, CN13-020 and 026 reopened by context |
| C | an inference or advice word (`can`, `enough`, `alone`, `says`, `should`, `belong(s)`, `need(s)`, `Ask`, `Compare`, `Decide`, `Start with`, `so`, `called`, `orchestrat…`) | 28 | 005, 013, 015, 018, 019, 024, 049 | 21 supported: 17 carried, CN13-004, 022, 025 and 026 reopened by context |

The omission census covers the edited lines. Lines 27, 67, 73, 84, 292 and 293 are the only changed lines, and each lies inside the span of its reworded claim (CN13-005, 018, 019, 024, 073). The packet's census scope is `changed`, so the next verifier re-censuses lines 21–28, 65–96 and 290–296.

## Scope

The page keeps 308 lines. The diff replaces six lines with six and deletes none, so no cut needs a reason. No heading, Bash block, link or time band changed, so the Cloud Native 101 hub needs no update. Module 1.4 and 1.5 seeds bind this page's previous blob for title and link claims. The title and slug are unchanged.

## Author

Claude Opus 5.5 (Anthropic, native Claude Code) wrote this repair. The page's earlier author family is OpenAI, and every round-1 verifier batch ran on Gemini 4 Neon High (Google). The lesson commits `8b43508d854c59cccaf6e0a4b1eea349118647f1` and `b0692685d921b0e41f73d974aa18a02bae04b47d` carry the `X-Agent: claude/turn-kd-31-cn13fix1` trailer, and the seed's author `evidence_ref` points to this record. No prior judgment shares the Anthropic family, so no claim reopens as `prior_not_independent`.

## Seed, packet and batch plan

Main's `build_source_receipt seed` ran with parent `f1f7ff62…`, the retained round-1 captures and seven new kubernetes.io captures, with TruffleHog 3.99.0 at the pinned checksum. It exited 0 with 80 claims and 67 sources (60 external, 7 Git). The new seed SHA-256 is `16795edbfced7548258cdca42f08bb3bfbd3538b1b55a311a3029f56152e3246`. Before the edit, the same builder rebuilt the parent from the retained proposals with identical external sources. The only differences were the page commit and the current Module 1.1 and 1.4 blobs.

`packet` used the parent seed and the round-1 verdicts (SHA-256 `3133dbde39b97033a0945fcdfde71c7750489cb36031f8e94706857aab8c5078`). It exited 0 with zero literal gaps, zero link gaps and no waivers. The scratch packet SHA-256 is `7c60615628b93fc4ec82c6db3c612057646afe2c34fee207e4f0fb538dc3622c`. It carries 54 judgments and re-verifies 26 claims.

| Reason | Count | Claims |
| --- | ---: | --- |
| `touched` | 1 | CN13-005 |
| `source_changed` | 14 | CN13-001 and 002 (the page itself), 003 (Module 1.1 blob moved on main), 080 (Module 1.4 blob moved on main), 008, 013, 015, 049, 054, 064 (added candidates), 018, 019, 024, 073 (new wording and candidates) |
| `affected` | 11 | CN13-004 (same section as 005), 020–022 (same table as 019), 023 and 025–030 (same section as 024) |
| carried | 54 | every other claim |

The builder plans 3 batches of 12, 12 and 2 claims. Batch 1 holds CN13-001 to 005, 008, 013, 015, 018, 019, 020 and 021.

## Lab proof

The proof now binds page SHA-256 `5b52fb155328647e42c83cb04acbb28eb22592af94f2fa9736da2838755454e1`. All eight Bash block digests and line numbers are unchanged. `lab_proof.py check` (scratch HOME) exits 0. The PR's hosted lab run is the execution evidence.

## Editorial call

Gemini 4 Neon High (Google family, AGY, high effort) reviewed head `7ae513929995aac22b4e80dd459ca948aeea24ac` read-only and returned `NEEDS_CHANGES`. D1–D8 were `5, 4, 4, 4, 4, 4, 3, 4` (32/40) and L1–L5 `4, 5, 4, 4, 4` (21/25). Its one material finding, F1, was that the Did You Know note on line 67 read as a list of two unlinked setup guides and named kubeadm before line 94 explains it. Line 67 now states the facts directly, with the same captures: "A Kubernetes cluster can run on a single machine with Pods allowed on the control plane node, though a single-machine learning environment has a single point of failure." Its two non-blocking notes stay open: "orchestration" has no gloss in the outcome on line 16 and the heading on line 97, and line 293 states an action rather than an outcome. Changing lines 16, 97 or 99 would reopen supported claims outside this round's findings. One confirming editorial call binds the final bytes after the review of record.
