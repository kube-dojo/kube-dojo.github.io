# Which lessons need repair? Five English lessons checked in December 2026

**Repair CKS networking and CKAD image handling first, then check other lessons that rely on policy selectors, image defaults or timing-sensitive commands.** These two pages had 32 findings in 380 indexed claims (8.42 per 100), compared with 11 in 746 on the other three (1.47 per 100). All three unexpected kubectl failures came from using containers before they started, so fix those steps and retest them before considering a rewrite.

Across [the sample for #4964](https://github.com/kube-dojo/kube-dojo.github.io/issues/4964), 43 of 1,126 indexed statements needed correction (3.82 per 100). This sample cannot establish a site-wide error rate. The two new runs reached cleanup, and the earlier proofs covered their required paths. Some CKA drills remain untested.

## Selection and method

All line numbers refer to English [revision 372b8d1](https://github.com/kube-dojo/kube-dojo.github.io/tree/372b8d178f365c5220dbc79f9ea5fb6efa2c49eb). The [visitor extract](uk-reader-numbers.json) covers Fundamentals, 25 September through 24 December 2026. Namespaces and Labels tied Services for the most visitors to a Kubernetes Basics lesson (29 each). Four other tracks lack comparable counts here. Their first 1.1 lessons are entry-point proxies selected before checking. Only one selection has measured readership.

The OpenAI reader grouped 1,295 candidate claims by line range. An independent Google reader saw the frozen pages without the first pass and returned line-numbered statements. The denominator counts each non-empty claim ID from that second review once, including unresolved claims. It excludes summaries and the first reader’s inventory. They split sentences, examples and quiz answers differently. The counts below come from the returned rows because some summary totals disagree with those rows.

Of 40 independent flags, 30 survived a check against the references below and ten were rejected. A further 13 discrepancies on the same index bring the count to 43. The later lab runs test predictions separately and do not change this frozen denominator. The second reader also marked 48 claims uncheckable. Missing evidence alone earns no fault. Full statement coverage remains unproven. A check of their line IDs and ranges left 79 CKA, 379 CKS and 44 Linux lines without explicit IDs. These include parts of code examples, so they are not counts of missing facts. CKAD and Basics have explicit IDs or ranges covering every line. The index sometimes groups several assertions or treats learner checks as instructions. Additional findings outside the index appear separately. These rates measure confirmed occurrences in the index, including repeated statements, and cannot establish the fraction of all factual statements that are wrong.

| Lesson | Indexed | Wrong | Too broad | Reference | Lab prediction | Total | Per 100 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| CKA 1.1 Control Plane | 269 | 0 | 4 | 1 | 0 | 5 | 1.86 |
| CKAD 1.1 Container Images | 209 | 7 | 9 | 0 | 0 | 16 | 7.66 |
| CKS 1.1 Network Policies | 171 | 2 | 10 | 1 | 3 | 16 | 9.36 |
| Linux System Essentials 1.1 Kernel Architecture | 237 | 1 | 4 | 1 | 0 | 6 | 2.53 |
| Kubernetes Basics 1.7 Namespaces and Labels | 240 | 0 | 0 | 0 | 0 | 0 | 0.00 |
| **Total** | **1,126** | **10** | **27** | **3** | **3** | **43** | **3.82** |
| **Per 100** | | **0.89** | **2.40** | **0.27** | **0.27** | | |

Wrong means a direct contradiction. Too broad means the text omits a condition. Reference means the cited page fails to establish the claim. A lab prediction describes an outcome the printed setup cannot reliably produce. Each statement receives one kind. The overall rate uses the raw counts before rounding.

## Findings confirmed by source checks

Each ID gives the source line and the statement number on that line. The lesson headings link to the frozen text. [Basics 1.7](https://github.com/kube-dojo/kube-dojo.github.io/blob/372b8d178f365c5220dbc79f9ea5fb6efa2c49eb/src/content/docs/prerequisites/kubernetes-basics/module-1.7-namespaces-labels.md) had no confirmed finding in its index.

### [CKA 1.1](https://github.com/kube-dojo/kube-dojo.github.io/blob/372b8d178f365c5220dbc79f9ea5fb6efa2c49eb/src/content/docs/k8s/cka/part1-cluster-architecture/module-1.1-control-plane.md)

- **Reference, L21.2.** Several [unversioned links](https://kubernetes.io/docs/reference/using-api/api-concepts/) now cover 1.38. The introduction promises the 1.37 reference. Use the [1.37 archive](https://v1-37.docs.kubernetes.io/docs/reference/using-api/api-concepts/).
- **Too broad, L94.2, L1489.1 and L1570.1.** L94 describes the API server, which centralizes [Kubernetes API communication](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/control-plane-node-communication/). Pod traffic takes other paths. Two claims also extend consistent list caching to all most-recent reads. In [1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/storage/cacher/delegator.go#L110-L115), a single GET without a resource version goes to underlying storage. A fast read still cannot test write latency.
- **Too broad, L394.1.** A Service selector is only the first test. The Kubernetes 1.37.0 [EndpointSlice reconciler](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/reconciler.go#L191) uses a [filter](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/util/controller_utils.go#L180-L196) that excludes terminal Pods and Pods without an IP. A label match alone does not guarantee an endpoint.

### [CKAD 1.1](https://github.com/kube-dojo/kube-dojo.github.io/blob/372b8d178f365c5220dbc79f9ea5fb6efa2c49eb/src/content/docs/k8s/ckad/part1-design-build/module-1.1-container-images.md)

The lesson says 1.35+. Check its lower bound. Read the [image guide](https://v1-35.docs.kubernetes.io/docs/concepts/containers/images/) alongside the tagged implementation because its no-tag and digest cases overlap.

- **Wrong, L53.3, L60.1, L99.1, L244.1 and L248.1.** Five statements miss the same counterexample. An image identified by digest alone gets no implicit tag. The [parser](https://github.com/kubernetes/kubernetes/blob/v1.35.0/pkg/util/parsers/parsers.go#L41-L54) supplies `latest` only if both tag and digest are absent. An ordinary new Pod with a digest-only reference defaults to [`IfNotPresent`](https://github.com/kubernetes/kubernetes/blob/v1.35.0/pkg/apis/core/v1/defaults.go#L83-L93).
- **Wrong, L152.2.** A listener bound to all interfaces can receive traffic at a routable Pod IP, subject to policy. Neither a Service nor a declared container port is required for that path. See the [Pod API](https://github.com/kubernetes/kubernetes/blob/v1.35.0/staging/src/k8s.io/api/core/v1/types.go#L2940-L2943).
- **Wrong, L274.1.** `docker-registry` is the kubectl subcommand. It creates a [Secret of type `kubernetes.io/dockerconfigjson`](https://v1-35.docs.kubernetes.io/docs/tasks/configure-pod-container/pull-image-private-registry/).
- **Too broad, L240.1, L244.2, L255.1 and L263.2.** `Always` can reuse cached content after resolving the digest. A reference with both `:latest` and a digest [defaults to Always](https://github.com/kubernetes/kubernetes/blob/v1.35.0/pkg/apis/core/v1/defaults.go#L83-L93) even though the digest controls the pull. A replacement node may have preloaded images. Kubelet credential providers can also supply registry credentials. The [image guide](https://v1-35.docs.kubernetes.io/docs/concepts/containers/images/) covers caching, pre-pulling and private registries.

- **Too broad, L58.1, L345.1 and L484.1.** [Docker's reference parser](https://github.com/distribution/reference/blob/main/normalize.go#L182-L188) adds `library` for Docker Hub. Other registries can have different layouts. [Wolfi Base](https://github.com/wolfi-dev/os/blob/main/wolfi-base.yaml) includes apk and BusyBox. The [anonymous pull limit](https://docs.docker.com/docker-hub/usage/pulls/) is per IPv4 address or IPv6 /64, which matters on a shared network.
- **Too broad, L331.1 and L337.1.** The sizes lack platform, digest and measurement method. Docker Hub reported 405,083,510 and 19,662,117 bytes on Linux amd64 for [Python 3.9](https://hub.docker.com/v2/repositories/library/python/tags/3.9) and [3.9-alpine](https://hub.docker.com/v2/repositories/library/python/tags/3.9-alpine), respectively. The examples give 133 MB and 17 MB. The Linux amd64 manifest digests began `sha256:d6ca7d9522a1` and `sha256:a381ce006821` respectively on 27 December 2026. [3.9-slim](https://hub.docker.com/v2/repositories/library/python/tags/3.9-slim) at 44,955,944 bytes agrees with 45 MB.

### [CKS 1.1](https://github.com/kube-dojo/kube-dojo.github.io/blob/372b8d178f365c5220dbc79f9ea5fb6efa2c49eb/src/content/docs/k8s/cks/part1-cluster-setup/module-1.1-network-policies.md)

- **Reference, L37.1.** The linked [metadata lesson](https://github.com/kube-dojo/kube-dojo.github.io/blob/372b8d178f365c5220dbc79f9ea5fb6efa2c49eb/src/content/docs/k8s/cks/part1-cluster-setup/module-1.4-node-metadata.md) discusses the mechanism, but does not document the named incident.
- **Wrong, L334.2.** A separate `podSelector` peer matches [Pods in the policy's own namespace](https://v1-35.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#behavior-of-to-and-from-selectors). The paragraph after the example gets this right.
- **Too broad, L248.1, L420.2 and L429.1.** A custom `name` label can differ from the [namespace name](https://v1-35.docs.kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/#automatic-labelling). An empty egress list still has the own-node exception. A [namespace selector](https://v1-35.docs.kubernetes.io/docs/reference/kubernetes-api/policy-resources/network-policy-v1/) alone admits any Pod in matching namespaces on the specified port, including workloads other than an ingress controller.
- **Too broad, L540.1, L543.1 and L544.1.** Searching only `kube-system` misses [Calico in calico-system](https://docs.tigera.io/calico/latest/operations/troubleshoot/component-logs). Both test commands assume that `api-pod` resolves. Ordinary Pod names alone do not provide [Service DNS records](https://v1-35.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/).
- **Wrong, L628.1.** The [Cilium example](https://docs.cilium.io/en/stable/security/network/encryption-wireguard/) uses Helm values. Its [template](https://github.com/cilium/cilium/blob/main/install/kubernetes/cilium/templates/cilium-configmap.yaml) renders flat ConfigMap keys such as `enable-wireguard`. The two inputs cannot be interchanged. The lesson pins no Cilium version.
- **Too broad, L77.2, L212.1 and L305.1.** The [1.35 NetworkPolicy guide](https://v1-35.docs.kubernetes.io/docs/concepts/services-networking/network-policies/) allows time for the plugin to handle a new policy. Own-node traffic and replies to allowed connections have exceptions. Other failures can occur even with a correct allow rule. An egress rule for DNS is needed when workloads depend on that DNS path.
- **Too broad, L737.1.** The L740 shell fallback labels any failed request as blocked. A failed request alone cannot establish policy denial. For example, [curl errors](https://curl.se/libcurl/c/libcurl-errors.html) distinguish failure to resolve a name from failure to connect. Establish the working path before isolation and check name resolution, listeners, endpoints and policy convergence before assigning a cause.
- **Lab prediction, L713.1, L808.1 and L908.1.** Three expectations share one cause at L706–707. In [kubectl 1.35](https://github.com/kubernetes/kubernetes/blob/v1.35.0/staging/src/k8s.io/kubectl/pkg/cmd/run/run.go#L565-L569), `run --expose` uses the supplied labels for the [Service selector](https://v1-35.docs.kubernetes.io/docs/concepts/services-networking/service/). DNS names the Service. Both nginx and a sleeping curl client have `tier=api`. A request can reach the client, which has no HTTP listener. Add a server-only label to the exposed Pod at creation and retain the tier for policy. The [1.37.3 client](https://github.com/kubernetes/kubectl/blob/v0.37.3/pkg/cmd/run/run.go#L655-L668) still copies those labels into the selector. A single request cannot determine the failure frequency.

### [Linux 1.1](https://github.com/kube-dojo/kube-dojo.github.io/blob/372b8d178f365c5220dbc79f9ea5fb6efa2c49eb/src/content/docs/linux/foundations/system-essentials/module-1.1-kernel-architecture.md)

- **Wrong, L339.1.** [kmod v31](https://github.com/kmod-project/kmod/blob/v31/tools/rmmod.c#L161) accepts multiple module names. The distinction from `modprobe -r` is dependency handling.
- **Too broad, L26.1, L251.1 and L572.1.** A container's [capabilities](https://man7.org/linux/man-pages/man7/capabilities.7.html) and [kernel log restrictions](https://docs.kernel.org/admin-guide/sysctl/kernel.html#dmesg-restrict) determine access. L26 rules out every container. L251 and L572 make `sudo` unconditional even when log access is unrestricted. Keep the practical Ubuntu commands and the disposable VM requirement.
- **Too broad, L512.2.** The [1.35 kube-proxy version test](https://github.com/kubernetes/kubernetes/blob/v1.35.0/pkg/proxy/nftables/proxier.go#L313-L323) runs by default. Qualify the startup claim accordingly and retain the supported kernel recommendation.
- **Reference, L122.2.** The [FRED reference](https://docs.kernel.org/arch/x86/x86_64/fred.html) discusses event delivery and ring transitions. Use the [kernel entry documentation](https://docs.kernel.org/arch/x86/entry_64.html) to explain syscall entry.

### Seven more observations outside the index

The CKS prose at L158, L813 and L893 overstates what a failed connection establishes. L891 repeats the API routing assumption. Linux L318 and L613 infer loadability from a file path even though [module signature enforcement](https://docs.kernel.org/6.8/admin-guide/module-signing.html) can reject a file that exists. At L563 the [Linux 6.8 exit path](https://github.com/torvalds/linux/blob/v6.8/kernel/exit.c#L833-L841) panics on exit of global init's last thread. Other userspace processes may still exist.

### Ten flags rejected after checking the evidence

- CKA L1572 still has support in the [migration section](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#migrating-from-iptables-mode-to-nftables) for the iptables default, as does the [1.37 Linux implementation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go#L49-L52).
- CKAD L123 describes representative versions at the [17 May edit](https://github.com/kube-dojo/kube-dojo.github.io/commit/d16b4207b8). [BuildKit](https://github.com/moby/buildkit/releases/tag/v0.30.0), [Buildx](https://github.com/docker/buildx/releases/tag/v0.34.0) and [Buildah](https://github.com/containers/buildah/releases/tag/v1.43.1) already had successors. [Podman](https://github.com/containers/podman/releases/tag/v5.8.2) and [Cosign](https://github.com/sigstore/cosign/releases/tag/v3.0.6) were current. The sentence makes no latest-version guarantee. Date the five examples. [Alpine 3.24](https://www.alpinelinux.org/releases/) arrived in June, so L341's 3.23 reference fits May.
- CKS L713 correctly introduces the metrics client created later at L822. That timing question is distinct from the Service claim on the same line. Linux L634 specifies the supported lab environment, a narrower claim than L26. Basics L28 is a heading immediately qualified by L30’s distinction between namespaced and cluster-scoped objects.

## What the other three exercises proved

[Run 51911045479](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/51911045479) predates the comparison. The pages and proof files at `803d06e2bad8` match the sample. The three job logs show 113 of 113 required shell statements passed. A statement may contain several commands, so these counts stay separate from the kubectl calls below.

| Lesson and evidence | Environment | Required statements | Coverage and limits |
| --- | --- | ---: | --- |
| [CKA](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/51911045479/job/160496953734) | fresh kind, Kubernetes 1.37.0 | 44/44 | 12 of 22 blocks. Conditional recovery blocks 2–3 and kubeadm drills in 14–21 remain untested. |
| [Linux](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/51911045479/job/160496953661) | Ubuntu 24.04 runner | 52/52 | 21 of 24 blocks. Two output examples and hypothetical machine profiles are excluded. Ubuntu 26.04 was not exercised. |
| [Basics](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/51911045479/job/160496953824) | fresh kind, Kubernetes 1.37.0 | 17/17 | All 11 blocks, including the intended quota rejection for `alpha-budget`. |

## Two fresh-cluster runs

[Held draft #5040](https://github.com/kube-dojo/kube-dojo.github.io/pull/5040) ran [shard 1, step “Observe the frozen CKAD and CKS exercises”](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/52032672149/job/160882680946) on [`f2b1715d1507`](https://github.com/kube-dojo/kube-dojo.github.io/commit/f2b1715d15079227a52e7c09fa37844bcc09c567). The [observer](https://github.com/kube-dojo/kube-dojo.github.io/blob/f2b1715d15079227a52e7c09fa37844bcc09c567/scripts/labs/lesson-comparison-4964.sh) checked both page hashes. Each exercise got its own [kind v0.33.0 cluster](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) with Kubernetes v1.37.0 and kubectl v1.37.3. That tests one version in the lessons’ 1.35+ range.

Each row identifies the exact command by source line and gives the underlying kubectl exit code, before any pipe or fallback. A zero means the call succeeded. Check the output against the learning goal separately. The runner added no learner waits or retries. It continued after discrepancies to collect the rest of the evidence. It applied the four standalone CKS solutions in reading order. Neither a prompt to devise a test nor a Dockerfile design question supplied another shell command.

### [CKAD commands](https://github.com/kube-dojo/kube-dojo.github.io/blob/f2b1715d15079227a52e7c09fa37844bcc09c567/src/content/docs/k8s/ckad/part1-design-build/module-1.1-container-images.md#L555-L780) · 38/38 in 50 seconds

Two calls failed. Both log requests came before container startup. Three successful Events queries showed only scheduling. The first patch and the standalone Pod replacement also lacked evidence of readiness before deletion. The final rollout illustrates the difference a wait makes. See [Pod startup](https://v1-35.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/), [image pull backoff](https://v1-35.docs.kubernetes.io/docs/concepts/containers/images/#imagepullbackoff) and [rollout status](https://v1-35.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/).

| Line | kubectl action | Exit | Observed result |
| --- | --- | ---: | --- |
| L564 | `create deploy broken-app` | 0 | Created with nginx:nonexistent |
| L573 | `get pods` | 0 | 0/1 ContainerCreating, no ImagePullBackOff yet |
| L577 | `describe broken-app, Events` | 0 | Scheduled only, no registry error yet |
| L581 | `set image broken-app` | 0 | Updated to nginx:1.21.0 |
| L584 | `get pods` | 0 | Both 0/1 ContainerCreating, neither Running |
| L588 | `delete deploy broken-app` | 0 | Deleted |
| L621 | `run broken` | 0 | Created with nginx:1.999.0 |
| L624 | `describe broken, Events` | 0 | Scheduled only |
| L627 | `delete pod broken` | 0 | Deleted |
| L628 | `run broken` | 0 | Recreated with nginx:1.21.0 |
| L631 | `get pod broken` | 0 | 0/1 ContainerCreating |
| L634 | `delete pod broken` | 0 | Deleted |
| L643 | `create secret docker-registry` | 0 | Created myregistry with the example values |
| L649 | `apply private-pod` | 0 | Created |
| L663 | `get imagePullSecrets` | 0 | Listed myregistry, no authenticated pull demonstrated |
| L666 | `delete pod private-pod` | 0 | Deleted |
| L667 | `delete secret myregistry` | 0 | Deleted |
| L677 | `apply args-only-cmd` | 0 | Created |
| L689 | `logs args-only-cmd` | 1 | BadRequest, ContainerCreating |
| L690 | `get command` | 0 | Empty as expected |
| L691 | `get args` | 0 | echo and the args-only message |
| L694 | `apply command-and-args` | 0 | Created |
| L707 | `logs command-and-args` | 1 | BadRequest, ContainerCreating |
| L708 | `get command` | 0 | sh and -c |
| L709 | `get args` | 0 | One shell argument containing echo and sleep 5 |
| L712 | `delete both command Pods` | 0 | Both deleted |
| L721 | `apply both pull-policy Pods` | 0 | Both created |
| L744 | `get pull-always policy` | 0 | Always |
| L745 | `get pull-ifnotpresent policy` | 0 | IfNotPresent |
| L748 | `delete both pull-policy Pods` | 0 | Both deleted |
| L757 | `create deploy webapp` | 0 | Created with nginx:alpine-wrong-tag |
| L762 | `get deploy webapp` | 0 | 0/1 ready, 0 available |
| L763 | `get webapp Pods` | 0 | 0/1 ContainerCreating |
| L766 | `describe webapp Pods, Events` | 0 | Scheduled only |
| L773 | `set image webapp` | 0 | Updated to nginx:alpine |
| L776 | `rollout status webapp` | 0 | Waited for the old replica, rollout succeeded |
| L777 | `get webapp Pods` | 0 | New Pod 1/1 Running, old Pod Terminating |
| L780 | `delete deploy webapp` | 0 | Deleted |

### [CKS commands](https://github.com/kube-dojo/kube-dojo.github.io/blob/f2b1715d15079227a52e7c09fa37844bcc09c567/src/content/docs/k8s/cks/part1-cluster-setup/module-1.1-network-policies.md#L697-L901) · 20/20 in 52 seconds

Of 16 printed calls and four solution applies, two calls timed out as expected and one failed unexpectedly. The two successful requests returned nginx. The lesson asks for an initial connectivity check in prose but supplies no command, so the run has no pre-policy control. Exit 28 [means timeout](https://curl.se/libcurl/c/libcurl-errors.html). It cannot identify the cause. L808 succeeded once despite the selector ambiguity. No backend inventory was printed. L883 failed before any request could test the corrected rule. Both clusters were deleted after cleanup.

| Line | kubectl action | Exit | Observed result |
| --- | --- | ---: | --- |
| L702 | `create namespace exercise` | 0 | Created |
| L703 | `label namespace exercise` | 0 | Labeled |
| L705 | `run web` | 0 | Client created |
| L706 | `run api --expose` | 0 | Pod and Service created |
| L707 | `run api-client` | 0 | Client created with the same tier as api |
| L708 | `run db --expose` | 0 | Pod and Service created |
| L710 | `wait for Ready` | 0 | All four initial Pods ready |
| L724 | `apply default-deny` | 0 | Created |
| L740 | `exec api-client → db` | 28 | Timed out, fallback printed “Blocked (expected)” |
| L752 | `apply allow-web-to-api` | 0 | Created |
| L783 | `apply allow-api-to-db` | 0 | Created |
| L808 | `exec web → api` | 0 | nginx welcome page |
| L809 | `exec api-client → db` | 0 | nginx welcome page |
| L810 | `exec web → db` | 28 | Timed out as expected |
| L822 | `run metrics` | 0 | Pod created |
| L824 | `apply reversed allow-metrics-to-db` | 0 | Created, no request made with this policy |
| L854 | `delete allow-metrics-to-db` | 0 | Deleted |
| L859 | `apply corrected allow-metrics-to-db` | 0 | Created |
| L883 | `exec metrics → db` | 1 | Container not found, curl never ran |
| L901 | `delete namespace exercise` | 0 | Deleted |

## What the allowance tells us

The recorded allowance change for the earlier five-page comparison and related work was about two weekly percentage points in total. That interval included the separate [1.38 seccomp update](https://github.com/kube-dojo/kube-dojo.github.io/pull/5038) and preparation of the two remaining exercises. The reader reported about 9 minutes for CKA, 9 for CKAD, 7.73 for CKS, 12.3 for Linux and 10.1 for Basics. Those durations measure checking only.

| Work on one lesson | Measured weekly allowance |
| --- | --- |
| Repair | Unknown. None of the five lessons was repaired during the comparison. The separate seccomp change has no isolated reading. |
| Write anew | Unknown. No comparable fresh writing was measured. |

Dividing the shared reading by five would mix different tasks. The recommendation rests on which claims failed and what learners saw. To compare costs later, record isolated before and after readings for equivalent lesson scope through verification and review.

## Proposed repair order

Keep one lesson per PR and carry its findings through verification. The [page completion plan](page-completion-plan.md) applies to each. Neither lesson was changed here.

1. **CKS 1.1 first.** Correct selector scope, exceptions, DNS and CNI checks, the Cilium example and the incident reference. Give the nginx `api` Pod a separate backend label while keeping the policy tier. Show a working baseline, check the selected endpoints, wait for the metrics client and verify both allowed and denied paths after convergence. Recheck the four additional CKS observations.
2. **CKAD 1.1 next.** Correct image references, pull defaults, credentials, networking and size examples. Wait for diagnostic evidence before changing the bad tag, then verify the rollout or Pod and both log outputs. Check the example registry reference without claiming a successful private pull.

Track the five CKA and six Linux findings plus the three additional Linux observations separately. No indexed correction was established for Basics. The [seccomp update](https://github.com/kube-dojo/kube-dojo.github.io/pull/5038) was outside the five lessons.
