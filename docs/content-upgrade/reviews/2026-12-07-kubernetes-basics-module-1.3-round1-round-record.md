# Kubernetes Basics 1.3 source verification round 1

The source receipt builder refused a receipt with `claim_verdict`. Gemini 4 Neon High independently reviewed 162 claims in 14 batches. It supported 141, found insufficient evidence for 21, contradicted 0, and could not read 0. The whole-page census reported 0 omissions. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.3-round1-source-verdicts.json)

## Frozen inputs

The English lesson has Git blob `900aa561aaa922778e3dc748ad3d25c0b10b9d55` and SHA-256 `f5bd1cf3c43074474cd4e6f6b54507e2dafcb46e541895447205704bc06fd0c0` at preparation merge `e56e4435b3361287d205af767b67b7fe5eed75ba`. [Preparation PR #4344](https://github.com/kube-dojo/kube-dojo.github.io/pull/4344)

The canonical seed SHA-256 is `a0ef216631e70fe26ef07e9d1ab613aa8c33c54b655e435703c69f449b979a83`. It has 162 claims, including 37 labelled as author guidance, and 95 snapshots. The capture replay matched all 87 retained upstream snapshots and reproduced the redactions in 3 of them. The seed retains one link waiver for the Killercoda scenario. [Canonical seed](../../citation-seeds/prerequisites-kubernetes-basics-module-1.3-pods.json) · [Preparation record](2026-12-07-kubernetes-basics-module-1.3-source-repair.md)

Main's builder reproduced packet SHA-256 `9a4be92f254cce91b3a05f9d8ec32a3b59dfc65b470768b23b5c237f63a0acbb` byte for byte. All 14 reduced packets shared unpublished Git pin `614d55e8b89ffd267ca2a08d735a457b8c44ac32`. Batch 1 included all 704 page lines and the omission census. [Source receipt procedure](../source-receipt-procedure.md)

## Validated batches

All counted replies were attested as `gemini-4-neon-high` by AGY. Concurrency was one. The first round had no carried verdicts and zero flips.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `e2153bb9a2034c32abc6614682990e4d` | 9 | 3 | 0 | 0 | 0 |
| 2 | `3fe4c47d767d4657b7676a2fa6273deb` | 12 | 0 | 0 | 0 | 0 |
| 3 | `5b30e45cc4454613ba415e3ece92d2d5` | 11 | 1 | 0 | 0 | 0 |
| 4 | `ff5e770b690943ba9658966cc6f4a91e` | 11 | 1 | 0 | 0 | 0 |
| 5 | `4437ac8b02e84e9aab8ed1224a305910` | 12 | 0 | 0 | 0 | 0 |
| 6 | `4afbedc20166479d9d53712a3738f971` | 9 | 3 | 0 | 0 | 0 |
| 7 | `ba0ab2034a174a8092a7cc4109d024b9` | 12 | 0 | 0 | 0 | 0 |
| 8 | `39f03312e6f14862a8ef57edce7dd8fe` | 11 | 1 | 0 | 0 | 0 |
| 9 | `040801845c674fb4877963a40c69e1fd` | 8 | 4 | 0 | 0 | 0 |
| 10 | `a807ef98fb2b441781e619428e8345c2` | 12 | 0 | 0 | 0 | 0 |
| 11 | `1750f04f16be4bbfa264d140b0747ebd` | 8 | 4 | 0 | 0 | 0 |
| 12 | `dbb9adbfae2a444592e6875ee0287f31` | 10 | 2 | 0 | 0 | 0 |
| 13 | `f83e926cea1c4b9ba1488aba0e9d9d6e` | 10 | 2 | 0 | 0 | 0 |
| 14 | `b5f05be764b841368e74eff7de7c48e0` | 6 | 0 | 0 | 0 | 0 |

The combined verdicts have SHA-256 `f1fd2225bdd98caf71a68c615067b575996491e4aee8dc53979a54876ebd3a93`.

## Finding classes

| Class | Meaning | Claims, premises, and omissions |
| --- | --- | --- |
| Page metadata | The candidate evidence omits a frontmatter field or difficulty label asserted by the lesson. | KB13-001, KB13-003 |
| Container diagnosis | The selected snapshots omit a named container status reason, condition, or diagnostic observation. | KB13-005, KB13-063, KB13-063.P2, KB13-063.P3, KB13-064, KB13-064.P2, KB13-094, KB13-094.P2, KB13-139 |
| Pod terminology | The evidence describes the Pod or controller behavior but omits the term the lesson uses for it. | KB13-026 |
| Resource rules | The selected evidence omits the resource criterion, scope, or mechanism named by the claim. | KB13-040 |
| Command output | The captured source describes a command or call path but omits the claimed diagnostic text or exit status. | KB13-068, KB13-142, KB13-142.P4 |
| Lab identity and ownership | The assigned kind and Docker snapshots omit an asserted name, context, inspect field, or identifier contract used by the exercise. | KB13-105, KB13-106, KB13-107, KB13-108, KB13-108.P3, KB13-145 |
| Port-forward output and shutdown | The selected snapshots omit the actual forwarding or bind output, the exercise response, or the signal-to-exit-status mapping. | KB13-126, KB13-127, KB13-128, KB13-129, KB13-129.P3 |
| Lab cleanup observations | The claim describes exact normal-run cleanup results without a candidate from the eligible hosted execution. | KB13-149 |

## Verifier findings

### KB13-001, UNSUPPORTED

Page metadata. Page line 2–6.

> The assigned hub page (index.md) and Pods doc support the title, atomic-unit framing, and module-1.3-pods slug, but neither assigned candidate substantiates revision_pending: false or sidebar.order: 4 (index.md only sets order: 0 and lists 1.3 as the third module without establishing order 4 or revision status).

### KB13-003, UNSUPPORTED

Page metadata. Page line 14–16.

> The sole assigned candidate (2026-12-07-kubernetes-basics-module-1.3-source-repair.md) documents the 65-90 minute breakdown (30-40 min theory/quiz + 35-50 min local practice, while noting the accepted hub still shows 80-110 minutes), but never mentions or substantiates Complexity: [MEDIUM].

### KB13-005, UNSUPPORTED

Container diagnosis. Page line 23.

> The assigned candidates substantiate Pending, CrashLoopBackOff, kubectl describe pod events, kubectl logs (--previous), and ContainerStateTerminated exit codes, but none of the five assigned candidates attests ImagePullBackOff, CreateContainerConfigError, or OOMKilled (nor OOM kill termination diagnosis).

### KB13-026, UNSUPPORTED

Pod terminology. Page line 94.

> The assigned Pods and Pod Lifecycle snapshots support the first three sentences: a Pod bound to a failed node is never rescheduled to another node, can survive container restarts within the Pod, and requires a replacement Pod created by a workload controller such as a Deployment or Job. However, none of the four assigned candidate snapshots (pods, pod-lifecycle, deployment, job) attest the term "naked Pod" for a directly created Pod without a workload controller (they refer only to creating individual or singleton Pods directly).

### KB13-040, UNSUPPORTED

Resource rules. Page line 135–141.

> pod-qos supports container-level Guaranteed, Burstable, and BestEffort rules and core/v1/types.go defines PodQOSClass, but neither assigned source states that init containers are included in Guaranteed QoS criteria (pod-qos never mentions init containers; types.go only covers init-container resources for scheduling and limits, not QoS).

### KB13-063, UNSUPPORTED

Container diagnosis. Page line 204.

> Labeled by table header (L201). P1 is supported for ImagePullBackOff, but neither candidate mentions ErrImagePull (P3) or states that pull error text identifies repository, tag, or auth problems (P2).

### KB13-063.P2, UNSUPPORTED

Container diagnosis. Page line 204.

> images/ lists invalid image name and missing imagePullSecret as causes, and debug-running-pod notes Event messages generally, but neither states that pull errors report repository, tag, or auth problems.

### KB13-063.P3, UNSUPPORTED

Container diagnosis. Page line 204.

> Neither assigned candidate (concepts/containers/images nor debug-running-pod) mentions ErrImagePull.

### KB13-064, UNSUPPORTED

Container diagnosis. Page line 205.

> Labeled by table header (L201). P1 is supported by kuberuntime_container.go, but P2 (missing required ConfigMap key preventing startup) is absent from all three assigned candidates.

### KB13-064.P2, UNSUPPORTED

Container diagnosis. Page line 205.

> None of the assigned candidates states that a missing required ConfigMap key blocks startup or triggers CreateContainerConfigError; configmap/ only notes invalid env-var keys are skipped while allowing Pod start, and kuberuntime_container.go omits ConfigMap resolution.

### KB13-068, UNSUPPORTED

Command output. Page line 213–224.

> The kubectl describe excerpt (State: Waiting/CrashLoopBackOff, Last State: Terminated/Error/Exit Code: 1, Restart Count: 2) is supported by describe.go and debug-running-pod, but the BusyBox cat log excerpt ('cat: can't open '/config/queue': No such file or directory') is unsupported: coreutils/cat.c delegates plain cat to external bb_cat(argv) (L216) and catv to external open_or_warn_stdin (L133), so neither the error message format nor bb_cat's exit code is in the captured evidence.

### KB13-094, UNSUPPORTED

Container diagnosis. Page line 304.

> Premise P2 is unsupported: image-pull and generic generateContainerConfig (CreateContainerConfigError) failures before start are attested, but no assigned candidate proves a missing required configuration reference (e.g., required ConfigMap key) fails startup. A negative premise makes this guidance claim UNSUPPORTED.

### KB13-094.P2, UNSUPPORTED

Container diagnosis. Page line 304.

> images (L131-133) and kuberuntime_container.go (L215-220, L254-262) show image pulls and generateContainerConfig (ErrCreateContainerConfig) can fail before CreateContainer/StartContainer, but no assigned source proves a missing required configuration reference (such as a required ConfigMap key) blocks startup: kuberuntime_container.go delegates to uncaptured m.runtimeHelper.GenerateRunContainerOptions (L344), and configmap never states a missing required ConfigMap/key prevents startup (L283-284 only says invalid env key characters are skipped while the Pod starts).

### KB13-105, UNSUPPORTED

Lab identity and ownership. Page line 359–361.

> Assigned candidates (docker/inspect and bash.1) support --type container, --format templates, and Bash =~ matching, but do not substantiate three material external facts: (1) neither mentions kind or that a cluster named $PODS_CLUSTER creates a container named "$PODS_CLUSTER-control-plane" (no kind source is assigned); (2) docker/inspect never documents the .Id output field name (ID appears only as an input argument NAME|ID or $INSTANCE_ID); and (3) docker/inspect does not document that .Id always matches ^[0-9a-f]{64}$.

### KB13-106, UNSUPPORTED

Lab identity and ownership. Page line 362–369.

> Assigned candidates (bash.1, organize-cluster-access-kubeconfig, kubectl, kubectl_version) support Bash functions, [[ -n ... && -s ... ]], command, kubectl --kubeconfig, kubectl --context, and kubectl version. However, in page context podctl passes --context "kind-$PODS_CLUSTER" for the kind cluster created by pods_setup, and none of KB13-106's four assigned candidates documents kind's kind-<cluster-name> context naming convention (kind quick-start is not in KB13-106's candidate_source_refs).

### KB13-107, UNSUPPORTED

Lab identity and ownership. Page line 374.

> kubectl_version supports client/server version output, docker/system/info supports the daemon ID field, and the internal repair record confirms the cleanup-guard design. However, no assigned external candidate documents either kind creating a control-plane container (no kind source is assigned) or docker inspect exposing a container .Id output field (docker/inspect mentions ID only as an input selector NAME|ID); internal Git notes cannot establish external Docker/kind behavior.

### KB13-108, UNSUPPORTED

Lab identity and ownership. Page line 379.

> Line 379 carries the lesson-advice label and premises P1, P2, and implied premise P4 are supported, but declared premise P3 is UNSUPPORTED because the assigned docker/inspect snapshot never documents an .Id output field and kind quick-start only illustrates kind-control-plane for the default cluster rather than a general naming contract.

### KB13-108.P3, UNSUPPORTED

Lab identity and ownership. Page line 379.

> The assigned docker/inspect snapshot mentions NAME|ID only as an input selector and never documents an .Id output field or that docker inspect outputs a container-identifying ID. kind quick-start also cites kind-control-plane only as an example for the default cluster, not a general <cluster>-control-plane naming contract.

### KB13-126, UNSUPPORTED

Port-forward output and shutdown. Page line 504–514.

> Although bash.1.html, grep.1.html, and curl's man page support the loop, -m1, =~ matching, and curl flags, neither kubectl_port-forward nor kubectl/v0.37.0/pkg/cmd/portforward/portforward.go documents or emits the literal 'Forwarding from 127.0.0.1:<port>' log line that grep and the regex parse; that output is produced by uncaptured k8s.io/client-go/tools/portforward (and kill -0 / sleep 0.1 are also undocumented in the assigned candidates).

### KB13-127, UNSUPPORTED

Port-forward output and shutdown. Page line 515–527.

> Although bash.1.html documents BASH_REMATCH, default SIGTERM from kill, wait, 128+N signal exit status, and trap - EXIT, no assigned candidate establishes that SIGTERM is signal 15 (yielding status 143) or documents kubectl port-forward's exit status on SIGTERM (portforward.go only traps os.Interrupt); calling pods_tunnel also depends on BASH_REMATCH[1] extracted from the uncaptured 'Forwarding from 127.0.0.1:<port>' output format.

### KB13-128, UNSUPPORTED

Port-forward output and shutdown. Page line 532.

> kubectl_port-forward and portforward.go support random local port selection (:5000) and forwarding directly to pod/web-logger via the pods portforward subresource without a Service, but neither captured source documents the expected literal 'Forwarding from 127.0.0.1:' output (emitted by uncaptured client-go/tools/portforward), and the assigned candidates lack evidence that the forwarded response equals $PODS_CLUSTER or exits 0/143 to print 'Port-forward stopped.'.

### KB13-129, UNSUPPORTED

Port-forward output and shutdown. Page line 537.

> Premises P1, P2, P4, and implied premise P5 are supported by the assigned candidates, but declared premise P3 is unsupported because neither kubectl_port-forward nor kubectl/pkg/cmd/portforward/portforward.go documents or implements bind-status output or connection-status/error reporting (delegated to uncaptured client-go/tools/portforward); an unsupported premise makes the guidance claim unsupported.

### KB13-129.P3, UNSUPPORTED

Port-forward output and shutdown. Page line 537.

> kubectl_port-forward and portforward.go state that --address localhost fails if neither 127.0.0.1 nor ::1 can be bound and pass f.Out/f.ErrOut to portforward.NewOnAddressesForStreaming, but neither captured source documents or implements actual bind-status output or connection-status/error reporting, which live in uncaptured k8s.io/client-go/tools/portforward.

### KB13-139, UNSUPPORTED

Container diagnosis. Page line 601–602.

> Assigned kubectl wait docs, wait.go/json.go, and core/v1 types.go support the CLI flags, AllowMissingKeys(true) JSONPath matching, and the .status.containerStatuses[0].lastState.terminated.reason path, but none of KB13-139's five assigned sources establish that a failing container exit sets ContainerStateTerminated.Reason to "Error" (PodReasonError = "Error" in types.go is only for the PodResizeInProgress pod condition).

### KB13-142, UNSUPPORTED

Command output. Page line 622.

> Declared premises P1-P3 are supported, but the claim opens with an explicit factual assertion (P4) predicting queue-worker's exact exit code 1, reason Error, and previous log naming /config/worker-queue as missing; assigned sources do not substantiate that runtime behavior, making this guidance claim UNSUPPORTED.

### KB13-142.P4, UNSUPPORTED

Command output. Page line 622.

> In BusyBox cat.c L216, optionless cat /config/worker-queue delegates to bb_cat(argv), whose implementation is absent from cat.c and all assigned sources. No assigned source proves bb_cat exits with code 1, prints /config/worker-queue as missing, or that /config/worker-queue is absent from the busybox image.

### KB13-145, UNSUPPORTED

Lab identity and ownership. Page line 638–644.

> Assigned candidates support KIND_EXPERIMENTAL_PROVIDER=docker, kind get clusters, grep -Fxq, Bash syntax, and docker inspect --type container --format, but two material parts lack evidence in the assigned snapshots: (1) docker/inspect/ never documents the case-sensitive Go-template field {{.Id}} or container inspect JSON schema; (2) kind quick-start/ gives only a default-cluster example (e.g. kind-control-plane) without establishing a general <cluster-name>-control-plane Docker container naming rule for $PODS_CLUSTER-control-plane.

### KB13-149, UNSUPPORTED

Lab cleanup observations. Page line 670.

> Line 670 has no lesson-advice label and asserts expected normal-run cleanup output (namespace, cluster, and workspace confirmations) plus closing the terminal. No eligible lab_run observation is assigned to confirm pods_cleanup prints all three messages on a normal run (the git-object is only the repair preparation note whose PR lab proof is ineligible and which omits those confirmation strings). The assigned external docs also do not prove cleanup leaves $PODS_DIR empty for rmdir: namespaces/ omits deletion, kind quick-start/ omits delete cluster --kubeconfig and kubeconfig-directory lock/file residue, and no source covers closing the terminal.

## Editorial, lab, and deployment evidence

The editorial review of the final page bytes used Gemini 4 Neon High at `2765dffe941cbf01720c255b0fcd36e112447ac0`. It scored the lesson 37/40 and the lab 23/25 and approved all 37 guidance IDs. The retained original editorial reply SHA-256 is `73cab40307ce61bb22fa65cfac064959ed6ecb078f8d44eb50a39a3735aa1752`. The receipt attempt supplied the guidance record with SHA-256 `642fcccf6cfa9ddd19ad397ee912bafd9efc3ec4538d41ba1e5ad0cd996aba5b`. [Editorial summary](https://github.com/kube-dojo/kube-dojo.github.io/pull/4344)

The main-push lab at `e56e4435b3361287d205af767b67b7fe5eed75ba` passed all 8 required blocks. All 35 statement records matched their index digests and recorded zero exit status. The index binds the exact page and proof SHA-256 `1471b2fd5997c0df7e23f14a4a13d97faecefcf3a3840ac9087370ce0812407a`. The canonical seed uses captured documentation and Git objects for the claim judgments. [Main lab workflow job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47800568646/job/146565260362)

The smoke recorder checked the active Pages deployment at `86063558eb39b2460a0905354787985296bf1c2f`. The deployed page returned HTTP 200 and matched all 5 expected strings at `2026-12-07T10:55:50.935494+00:00`. The smoke record SHA-256 is `95f290165050828ac6f3fcb4caa422f4c654589e66b2d393125249d150089d3d`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47802885564) · [Smoke record](2026-12-07-kubernetes-basics-module-1.3-round1-deployed-smoke.json)

## Excluded replies

Batch 1's first reply cited a source outside KB13-001's assigned candidates. Batch 11's first reply used a snapshot digest that did not match the packet for KB13-129.P2. Both original replies are retained in the evidence archive. A distinct attested reply replaced each excluded attempt before the combined verdict was built.
