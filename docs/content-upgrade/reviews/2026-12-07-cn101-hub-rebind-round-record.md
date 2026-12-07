# Cloud Native 101 hub source round

The source receipt builder refused the exact hub revision proposed in [PR #4315](https://github.com/kube-dojo/kube-dojo.github.io/pull/4315) under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) and [#4099](https://github.com/kube-dojo/kube-dojo.github.io/issues/4099). The [combined verdicts](2026-12-07-cn101-hub-rebind-source-verdicts.json) cover all 26 claims. An independent Gemini 4 Neon High verifier on AGY returned 25 supported, 0 unsupported, 1 contradicted, and 0 unreadable, with 0 omissions across three batches.

| Input | Exact revision or digest |
| --- | --- |
| Content PR head | `40c69b37fab37a8d2e75987d60cacfa8568e7e7a` |
| Candidate hub SHA-256 | `94a7f09f90f9fbe04f7f27bcd2d3b447673ebb23c19bcbbbcf3d2135481a98a8` |
| Candidate seed SHA-256 | `94d0736abbc2722a0ab17764d0331bc1c6b783cd8ed6b7a92b0802f535222114` |
| Verifier packet SHA-256 | `d3a2aca6b0c70d6bdcbee8909a75f2fef278f78ae36c8966d4a3f1a2eeace8f9` |

## CN024 · Contradicted

The setup paragraph at line 23 sends learners preparing Docker, kind, and kubectl for Module 1.3 to a setup section that requires kubectl `v1.35.x`. Module 1.3 uses a Kubernetes `v1.37.0` cluster and calls for kubectl `v1.37.x`. Its own setup paragraph limits that link to Docker and kind. Kubernetes supports kubectl within one minor version of the API server. [Proposed hub](https://github.com/kube-dojo/kube-dojo.github.io/blob/40c69b37fab37a8d2e75987d60cacfa8568e7e7a/src/content/docs/prerequisites/cloud-native-101/index.md#L23), [linked setup](https://github.com/kube-dojo/kube-dojo.github.io/blob/a6e435ce347436ef3ff337380f3c3c118cf33328/src/content/docs/prerequisites/kubernetes-basics/module-1.1-first-cluster.md#L252), [Module 1.3 tool snapshot](https://github.com/kube-dojo/kube-dojo.github.io/blob/a6e435ce347436ef3ff337380f3c3c118cf33328/src/content/docs/prerequisites/cloud-native-101/module-1.3-what-is-kubernetes.md#L95), [Kubernetes version skew policy](https://kubernetes.io/releases/version-skew-policy/#kubectl).

> Most parts are supported: the route starts from Zero to Terminal and exercises use Bash terminals; Module 1.1 uses a disposable Linux machine with Docker preinstalled; Module 1.2 directs learners to install Docker Engine or Docker Desktop; Module 1.3 creates and deletes its own kind cluster with Docker, kind, and kubectl; and Kubernetes Basics follows Cloud Native 101. However, attaching the link 'Set up the tools for your platform' unqualified to 'have Docker, kind and kubectl ready first' for Module 1.3 contradicts both Module 1.3 and the linked section: Module 1.3 explicitly restricts that link to 'Docker and kind installation' and directs learners to its own tool snapshot ('Use kubectl v1.37.x for this cluster' for its Kubernetes v1.37.0 node image, line 95), whereas the linked section in Kubernetes Basics Module 1.1 prescribes 'kubectl' v1.35.0 and enforces a v1.35.x check (two minors behind v1.37.0, outside Kubernetes's documented +/-1 minor version skew).

`build_source_receipt receipt` exited 1 with `claim_verdict`, `retryable: false`. CN024's wording changed from the earlier round. The November verdict set lacked per-batch provenance, so all 26 claims received fresh verification.

The content PR owner should limit the setup link to Docker and kind, direct learners to Module 1.3's kubectl version, and request a source round for the corrected hub bytes. The two time-summary claims passed. The five individual ranges add to 275–370 minutes.
