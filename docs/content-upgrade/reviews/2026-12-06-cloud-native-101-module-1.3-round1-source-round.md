# Cloud Native 101 Module 1.3 source round

The builder refused a source acceptance receipt with `claim_verdict`. The verifier judged all 80 seeded claims. The set contains 69 supported, 11 unsupported, 0 contradicted, and 0 unreadable. The whole-page census found 0 material omissions. [Combined verdicts](2026-12-06-cloud-native-101-module-1.3-round1-source-verdicts.json)

## Frozen page and evidence

- Repair PR #4273 merged at `c33b08ebf40f65c5d96981e8cc441ce0956f19fc`. The lesson has blob `d37ebaf316d8ef6f5011fd156b8270f3ce0d9633` and SHA-256 `9e05fcf09c5838915acc8678d23010d72dabd5918fb75b4a4ffa879e31d336eb`. [Repair PR #4273](https://github.com/kube-dojo/kube-dojo.github.io/pull/4273) · [Lesson](../../../src/content/docs/prerequisites/cloud-native-101/module-1.3-what-is-kubernetes.md)
- The seed has SHA-256 `f1f7ff62f9a326cd6d7cfd9bd1b672f3bec8e4443dc4a38819a09f16e01a6fa9` and no parent verdict set. Main's packet builder rebuilt the repairer's packet byte for byte, with SHA-256 `1dea23e648644dcf28e69dfb87ca3fa0bce5fe3c8122bfd34ffe5bc608215643`. It binds 80 claims, 7 Git snapshots and 53 external snapshots. All 53 external snapshots reproduced from the retained raw captures with the pinned TruffleHog 3.99.0, including the redactions on one snapshot. [Seed](../../citation-seeds/prerequisites-cloud-native-101-module-1.3-what-is-kubernetes.json) · [Repair record](2026-12-06-cloud-native-101-module-1.3-source-repair.md)
- The fourth independent editorial call approved the same page bytes at `4cc7946c7f9ce60c1bbb2a2a9c0d0bf70f7454c8`, 33/40 for the lesson and 21/25 for the lab. [Final editorial record](https://github.com/kube-dojo/kube-dojo.github.io/pull/4273#issuecomment-7459180606)
- The hosted kind exercise at the same head passed 8/8 required blocks and 28/28 statements. The proof SHA-256 is `1b96b56f43494b36161184617eecd0c0ad862eb6fb521023bd3a911198f23c87`. [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47661419933/job/146119578883)
- The live lesson returned HTTP 200 and matched all five expected strings. The recorder matched the deployment's lesson bytes to the round input. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47680324636) · [Deployed smoke](2026-12-06-cloud-native-101-module-1.3-round1-source-deployed-smoke.json)

## Sibling page bindings

Three claims bind sibling pages by title or link. CN13-003 binds Module 1.1 at blob `bd098168b51178467476e407ccf6c569334d4c27` and Module 1.2. CN13-037 binds the Kubernetes Basics 1.1 setup section, and CN13-080 binds Module 1.4 at blob `d55dfee27c3c78e1a8815243201874e20075be56`. The stream driver ruled that these title and link claims proceed. Module 1.1 has since moved on main through fix repairs that touch no title. Module 1.4's repair #4279 changed its section headings but not its title or slug. On main `c5744261598b82334b6150a5b46cff92d6ef841a`, the 1.1 and 1.4 titles and slugs match the seeded blobs, and the Kubernetes Basics 1.1 blob is unchanged.

## Independent source verification

All seven batches used the same attested Gemini 4 Neon High identity (Google family) on AGY at high effort. The dispatcher resolved the model from the AGY stream. Page author and repairer are GPT-6.2 Sol (OpenAI family). Each batch was pinned to the unpushed packet commit `fe7aaca11ca8b9d58ddac136c48ce751cdae8e62` and read its matching mounted packet. At most two batches were in flight. Batch 1 also checked the complete lesson for omissions. Every reply was checked for packet binding, claim coverage, candidate sources, snapshot digests and literal quotes before merging.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `cfee1776a40a4421830a56527d2f22e9` | 10 | 2 | 0 | 0 | 0 |
| 2 | `69d8e4490c6c411ab8b6a3fe0d1b1ffe` | 7 | 5 | 0 | 0 | 0 |
| 3 | `66ec0226775d4ea48ff5943a3045e647` | 12 | 0 | 0 | 0 | 0 |
| 4 | `a4d4ff1d709842abb4599581e6243ecb` | 12 | 0 | 0 | 0 | 0 |
| 5 | `d87fd132bb6340f3ad144aa866642553` | 10 | 2 | 0 | 0 | 0 |
| 6 | `ae6c592e026a481fa85aa50d0694cb0e` | 11 | 1 | 0 | 0 | 0 |
| 7 | `6cd5bd74531d453eb6720ab8ac039fe5` | 7 | 1 | 0 | 0 | 0 |

The combined verdict SHA-256 is `3133dbde39b97033a0945fcdfde71c7750489cb36031f8e94706857aab8c5078`.

## Findings for repair

Each finding gives its class, lesson lines and the verifier's rationale verbatim.

| Class | Meaning | Claims |
| --- | --- | --- |
| A | Missing source for documented behavior. The page statement is plausible Kubernetes behavior, but no candidate source states it. Repair adds a candidate source that states it or narrows the wording. | CN13-008, CN13-015, CN13-064 |
| B | Command output without output evidence. The statement describes what a command prints or which output field shows a fact, and no candidate documents that output. Repair binds captured command output or a source that documents the field, or rewords the task. | CN13-049, CN13-054, CN13-073 |
| C | Inference or advice that no source states. The statement draws a conclusion, a term or a design recommendation that the candidates do not state. Repair rewords to what the sources state or adds a source that states it. | CN13-005, CN13-013, CN13-018, CN13-019, CN13-024 |

### CN13-005 · Reconciliation term and orchestration wording

Lesson line 27. Verdict `UNSUPPORTED`. Class C.

> Desired state, controllers watching cluster state and making changes, and inspecting state via the API/kubectl are supported, but none of the four candidate sources calls this process "reconciliation" (the controller doc calls them control loops). In addition, the overview source defines Kubernetes as a platform for "managing" containerized workloads and states under "What Kubernetes is not" that it "is not a mere orchestration system" and "eliminates the need for orchestration."

### CN13-008 · API server authorization step

Lesson lines 35–39. Verdict `UNSUPPORTED`. Class A.

> The cited sources support that kube-apiserver exposes the HTTP API, validates object fields, and uses etcd as the backing store for API server data, and that a Deployment can request three Pods; however, none of the three candidate sources supports the claim that the API server checks whether the request is permitted (authorization/access control) before recording the Deployment in etcd.

### CN13-013 · Stopped-scheduler failure isolation

Lesson line 51. Verdict `UNSUPPORTED`. Class C.

> The candidate sources only describe normal-operation roles of kube-apiserver, kube-scheduler, kubelet, and kubectl. None of them state failure-isolation behavior when the scheduler has stopped—specifically that API Pod reads continue, new Pods wait because the scheduler stopped (rather than lacking feasible nodes), or kubelet continues acting on existing assignments while new ones wait.

### CN13-015 · Workload controllers replace evicted Pods

Lesson line 59. Verdict `UNSUPPORTED`. Class A.

> Nodes, Taints and Tolerations, and Kubernetes Scheduler support heartbeat-based unreachable detection/tainting, tolerationSeconds delaying eviction on unreachable nodes, and the scheduler requiring another feasible node with capacity. However, none of these three candidate sources state that workload controllers create replacement Pods once affected Pods are evicted.

### CN13-018 · Single-node practice cluster limits

Lesson line 67. Verdict `UNSUPPORTED`. Class C.

> None of the five candidate sources state that a single-node practice cluster runs control plane components and application Pods on the same node, nor that a single-node cluster is sufficient to observe Pod replacement while observing recovery after node loss requires another eligible node (none even document that a lost node becomes ineligible for scheduling).

### CN13-019 · Client connection failure and workload serving

Lesson line 73. Verdict `UNSUPPORTED`. Class C.

> Kubeconfig and kubectl docs confirm kubectl uses kubeconfig context/server settings to select a cluster and reach its API server, and Components separates control plane and node components. However, none of the three candidate sources state that a client's inability to connect to the API says nothing about whether the workload is still serving.

### CN13-024 · Production capacity and recovery as a separate design

Lesson line 84. Verdict `UNSUPPORTED`. Class C.

> Learning environment and kind Quick Start support creating and deleting a local cluster on your machine to learn/experiment with kubectl without affecting production systems, and Learning environment notes production-like clusters are significantly more complex. However, neither candidate source mentions production capacity or production recovery belonging in a separate design.

### CN13-049 · Node Ready status and kube-apiserver Pod name in lab output

Lesson line 178. Verdict `UNSUPPORTED`. Class B.

> The namespaces doc confirms default and kube-system appear in the namespace list and the nodes doc mentions a Ready condition in Node .status, but no candidate source states that kubectl get pods -n kube-system lists a system Pod whose name includes kube-apiserver (components only describes kube-apiserver as a control plane component and kind quick-start does not mention kube-apiserver Pods) or that kubectl get nodes outputs a Ready status column.

### CN13-054 · Node field in describe output

Lesson line 195. Verdict `UNSUPPORTED`. Class B.

> Pod Lifecycle and Debug Pods confirm that kubectl describe pod shows container state (e.g., Running or Waiting), but none of this claim's candidate sources (kubectl_describe, debug-pods, pod-lifecycle) document a 'Node' field in kubectl describe pod output showing placement.

### CN13-064 · kubectl delete with a TYPE/NAME argument

Lesson line 234. Verdict `UNSUPPORTED`. Class A.

> kubectl_delete supports --kubeconfig and --timeout=120s, but in page context $FIRST_POD comes from `get pods -o name` (`resource/name`, e.g. `pod/<name>`). The sole candidate source documents only separate `TYPE [(NAME | -l label | --all)]` arguments and never documents accepting a single `TYPE/NAME` argument.

### CN13-073 · Lab success criteria: API access, Node field, replacement name

Lesson lines 292–295. Verdict `UNSUPPORTED`. Class B.

> Only partially supported. The cited sources support why a bare Pod stays absent while a Deployment/ReplicaSet replaces a deleted Pod (replicaset), using a Service and DNS for a stable name (service, dns-pod-service), and deleting/checking a kind cluster (kind quick-start). However, none of the candidate sources identifies which kubectl output proves API access (components only states kube-apiserver exposes the HTTP API), documents the Node: field in kubectl describe pod output for Pod placement (kubectl_describe lists only command syntax and flags, and pod-lifecycle notes container states/events and PodScheduled), or establishes that a Deployment replacement Pod has a different name from the deleted Pod (replicaset shows generateName in an example without stating replacements get new names, while pod-lifecycle states a replacement Pod can even have the same .metadata.name with a different UID).

The 11 findings require a separate repair under #2278 before the lesson can receive source acceptance.
