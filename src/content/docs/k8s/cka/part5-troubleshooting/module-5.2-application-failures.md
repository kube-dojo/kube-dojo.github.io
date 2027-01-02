---
revision_pending: false
title: "Module 5.2: Application Failures"
slug: k8s/cka/part5-troubleshooting/module-5.2-application-failures
sidebar:
  order: 3
lab:
  id: cka-5.2-application-failures
  url: https://killercoda.com/kubedojo/scenario/cka-5.2-application-failures
  duration: "45-55 min"
  difficulty: intermediate
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` - Most common troubleshooting scenarios
>
> **Time to Complete**: 45-55 minutes — an unmeasured planning estimate for the reading, guided exercises, and drills. Image pulls and retries can extend it.
>
> **Prerequisites**: [Module 5.1 (Troubleshooting Methodology)](../module-5.1-methodology/), [Module 2.1 (Pods)](../../part2-workloads-scheduling/module-2.1-pods/) through [Module 2.7 (ConfigMaps and Secrets)](../../part2-workloads-scheduling/module-2.7-configmaps-secrets/)

> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Every statement on this page was verified against the Kubernetes 1.37 documentation and v1.37.0 source code on 2027-01-02; the [Sources](#sources) section lists every checked reference. <!-- exam-version-literal: historical 1.37 -->

---

## What You'll Be Able to Do

By the end of this module and its hands-on lab, you will be able to:

- **Explain** a crashing container's exit using observed container state, exit code, and available previous logs, then verify a separate corrected Pod.
- **Connect** a missing ConfigMap volume to observed Pod Events and verify the Pod becomes Ready after creating the named ConfigMap in the same namespace.
- **Trace** a failed Deployment rollout through Deployment conditions, the active ReplicaSet, and Pod Events, then restore two ready replicas and verify the rollout.
- **Distinguish** observed `OOMKilled` evidence from other exit code `137` kills, then verify a higher-limit comparison Pod using an allocation marker and matching state samples.

Secrets, probes, init containers, native sidecars, and container restart rules are explained in the theory sections and checked in the quiz and practice drills. The four main scenarios provide end-to-end diagnosis and repair practice for process crashes, missing ConfigMaps, failed rollouts, and memory limits.

---

## Why This Module Matters

Hypothetical scenario: a team deploys a release and reports that the application is down even though `kubectl apply` succeeded. One Pod shows `ImagePullBackOff`. A second Pod stays in `ContainerCreating`. A third Pod briefly reaches `Running` and then loops in `CrashLoopBackOff`. None of those status words names the root cause by itself, but each one tells you which step in the Pod startup path failed.

Every Kubernetes component leaves evidence in its own place. The **scheduler** chooses a node for a Pod. The **kubelet** (the agent running on each node) prepares volumes, pulls images through the **container runtime**, and starts containers. Controllers such as the **Deployment** controller create and scale **ReplicaSets** (objects that keep a desired number of identical Pods running). If you jump straight to editing YAML without checking which component reported the failure, you can fix the wrong layer and leave the root cause intact.

Lesson advice. Treat repair and explanation as two halves of the same skill. A working fix restores the workload, while a clear explanation ("the scheduler placed the Pod, kubelet failed to mount ConfigMap `app-settings`, and creating `app-settings` in the same namespace allowed the container to start") ensures you do not repeat the mistake under exam time pressure.

## Reading the Pod Startup Path

A **Pod** moves through ordered checkpoints before it serves traffic, as described in [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase). First, the scheduler assigns the Pod to a node. Second, the kubelet prepares Pod volumes, creates the Pod sandbox, and configures networking through the **CNI** (Container Network Interface) plugin ([`kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go#L2229-L2268)). Third, **init containers** (containers that run before the main application containers) pull their images and run in order. Fourth, the main application containers pull their images and start. Fifth, if **readiness probes** (optional checks that tell Kubernetes whether a container can accept traffic) or **readiness gates** are configured, they must pass before the Pod is marked Ready.

Reading this sequence in order prevents wasted time. Unavailable application logs (where `kubectl logs` reports a waiting-to-start error) mean nothing about application code if the container never started. A restart count of zero means nothing if the Pod is still waiting for an image pull or a volume mount. Always check which checkpoint the Pod reached before choosing your next command.

```text
┌──────────────────────────────────────────────────────────────┐
│                    POD STARTUP SEQUENCE                       │
│                                                               │
│   1. Scheduling     2. Preparation      3. Startup           │
│   ┌──────────┐     ┌──────────────┐    ┌──────────────┐     │
│   │ Pending  │────▶│ Container    │───▶│ Init         │     │
│   │          │     │ Creating     │    │ Containers   │     │
│   └──────────┘     └──────────────┘    └──────────────┘     │
│        │                  │                   │              │
│        ▼                  ▼                   ▼              │
│   • Node selection   • Mount volumes    • Pull & run in order│
│   • Resource check   • Sandbox & CNI    • Regular: exit 0    │
│   • Taints/affinity                     • Sidecar: started   │
│                                                               │
│   4. Running         5. Ready                                │
│   ┌──────────────┐  ┌──────────────┐                        │
│   │ Main         │─▶│ Readiness    │                        │
│   │ Containers   │  │ (if set)     │                        │
│   └──────────────┘  └──────────────┘                        │
│        │                   │                                 │
│        ▼                   ▼                                 │
│   • Pull & start     • Probes/gates pass                     │
│   • Run probes       • EndpointSlice ready                   │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

Step 3 has two kinds of init container. A regular [init container](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/#understanding-init-containers) must finish and exit with code `0` before the next init container starts. A [native sidecar](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/#pod-sidecar-containers) is an init container with `restartPolicy: Always`: it stays running for the life of the Pod, and the kubelet starts the next init container as soon as the sidecar has started (after its startup probe succeeds, if one is configured). A running sidecar is therefore not blocking the Pod from advancing.

In the syntax examples below, uppercase words such as `CONTEXT`, `NAMESPACE`, `POD`, `CONTAINER`, `DEPLOYMENT`, `CONFIGMAP`, `SECRET`, and `SERVICE` are placeholders — replace them before running any command, and prefer `--dry-run=client -o yaml` to preview changes before applying them. Pass `-c CONTAINER` on multi-container Pods because [`kubectl exec`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/#options) and `kubectl logs` otherwise pick the [`kubectl.kubernetes.io/default-container`](https://v1-37.docs.kubernetes.io/docs/reference/labels-annotations-taints/#kubectl-kubernetes-io-default-container) annotation (or fall back to the first container in the Pod spec; [`logsforobject.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/logsforobject.go)). Container-side commands such as `sh`, `cat`, or `curl` also require those binaries to exist in the container image; a missing binary is not proof of an application fault.

### Scheduling vs. Preparation (`Pending` and `ContainerCreating`)

Pod phase `Pending` does not always mean "unscheduled." According to [Pod phase](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase), a Pod stays in phase `Pending` from creation until all of its containers have been created, including while it waits for image pulls or volume mounts after scheduling. The `STATUS` column of `kubectl get pods` displays a more specific waiting reason such as `ContainerCreating` or `ErrImagePull`. To test whether the scheduler placed the Pod, check `.spec.nodeName` and the `PodScheduled` condition: an empty node name with `PodScheduled` equal to `False` means the scheduler has not placed it.

`kubectl describe pod` is usually the fastest first inspection because it combines Pod status, container state, volumes, and recent Events in one view ([Debug Running Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/#using-kubectl-describe-pod-to-fetch-details-about-pods)). Note an important `kubectl` behavior introduced in 1.36: [`kubectl describe`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/describe/describe.go) prints Events by default for a successful single-object result (including a selector matching one Pod), except when `kubectl` falls back to partial-name prefix expansion; it omits Events when multiple objects match or after a resolution error. Pass `--show-events=true` explicitly whenever you want predictable Event output. An absent Events section in that situation does not mean no Events exist. <!-- exam-version-literal: historical 1.36 -->

```bash
# Syntax: check whether the scheduler placed the Pod (node name and PodScheduled status)
kubectl --context CONTEXT -n NAMESPACE get pod POD -o jsonpath='{.spec.nodeName}{"\t"}{.status.conditions[?(@.type=="PodScheduled")].status}{"\n"}'

# Syntax: read Pod details and Events (add --show-events=true whenever describing by selector or prefix)
kubectl --context CONTEXT -n NAMESPACE describe pod POD --show-events=true | sed -n '/^Events:/,$p'
```

When the Pod has no node, focus on scheduling constraints before looking at container internals. The scheduler checks declared CPU and memory **requests** against each node's allocatable capacity, not live OS free memory ([Resource Management](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-requests-are-scheduled)). A node can have free physical RAM and still fail scheduling with `Insufficient memory` if existing Pods already reserved the allocatable budget through their requests.

| Scheduler Event Message | Likely Cause | Next Action |
|---|---|---|
| `0/3 nodes are available` | No node satisfies all scheduling constraints | Read the rest of the Event line to identify the exact constraint |
| `Insufficient cpu` or `Insufficient memory` | Requests exceed unallocated node capacity | Lower Pod requests, free capacity, or add nodes |
| `node(s) had untolerated taint(s)` | Node taint blocks scheduling | Inspect why the taint exists ([Taints by condition](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#taint-nodes-by-condition)); resolve health conditions (such as disk pressure) or adjust intentional placement policies only when the workload belongs on that node |
| `node(s) didn't match Pod's node affinity/selector` | `nodeSelector` or affinity mismatch | Compare Pod selector with node labels |
| `persistentvolumeclaim "NAME" not found` | Referenced **PVC** (PersistentVolumeClaim) is missing | For a new workload, create the PVC in the Pod's namespace; for an existing stateful workload, identify the original PV or restore from backup before recreating the claim ([Reserving a PV](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reserving-a-persistentvolume)) |
| `pod has unbound immediate PersistentVolumeClaims` | PVC has no bound PersistentVolume | Inspect the PVC and its StorageClass |

```bash
# Syntax: inspect node allocations, live usage (requires metrics-server, not installed in this kind lab), taints, and labels
kubectl --context CONTEXT describe nodes | grep -A 5 "Allocated resources"
kubectl --context CONTEXT top nodes
kubectl --context CONTEXT get nodes -o custom-columns='NAME:.metadata.name,TAINTS:.spec.taints[*].key,LABELS:.metadata.labels'
```

Once the Pod has a node and shows `ContainerCreating`, the kubelet is preparing the Pod. The [`PodReadyToStartContainers`](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-ready-to-start-containers) condition, which reached GA (Stable) in Kubernetes 1.37 ([CHANGELOG-1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)), splits sandbox readiness from container startup. The kubelet sets `PodReadyToStartContainers` to `True` once the Pod sandbox, networking, volumes, and dynamic resources are ready. In Kubernetes 1.37, when `PodReadyToStartContainers` is `False`, the condition includes a diagnostic message explaining why the sandbox is not ready (such as a missing sandbox or missing Pod IP). Read that condition together with init container statuses, container waiting reasons, and Events: `False` points at sandbox, CNI, or volume setup; `True` confirms the sandbox is ready while the Pod may still be waiting on init containers, image pulls, `subPath` or container configuration, or restart backoff. <!-- exam-version-literal: historical 1.37 -->

```bash
# Syntax: check PodReadyToStartContainers status and message
kubectl --context CONTEXT -n NAMESPACE get pod POD -o jsonpath='{range .status.conditions[?(@.type=="PodReadyToStartContainers")]}{.status}{"\t"}{.message}{"\n"}{end}'
```

**Pause and predict:** A Pod stays in `ContainerCreating` for two minutes and `kubectl logs` reports that the container is waiting to start (`ContainerCreating`). Why are application logs unavailable, and what should you read next?

<details>
<summary>Check your prediction</summary>

The container process has not started yet because the kubelet is still preparing the sandbox, networking, volumes, ConfigMaps, Secrets, or image pulls. Read `kubectl describe pod` Events and the `PodReadyToStartContainers` condition instead of trying to read application logs.

</details>

| Preparation Event or Waiting Reason | Cause | Next Action |
|---|---|---|
| `ErrImagePull`, then `ImagePullBackOff` | Image pull failed (bad tag, auth, unreachable registry, rate limit) | Read the `Failed` Event text, then fix the image reference or pull Secret |
| `InvalidImageName` | Image string cannot be parsed | Fix the image field in the Pod or controller template |
| `FailedMount` / `MountVolume.SetUp failed` | Required volume source is missing or cannot mount | Check the named PVC, ConfigMap, or Secret in the same namespace |
| `configmap "NAME" not found` or `secret "NAME" not found` | Required ConfigMap or Secret does not exist in the Pod's namespace | Create the object in the Pod's namespace or fix the misspelled name |
| `CreateContainerConfigError` | Kubelet cannot build container config (missing required env source or key, or `runAsNonRoot` set on a root image) | Read the waiting message and Events to see which setting or object failed |
| `network not ready` | CNI plugin is not ready on the node | Inspect CNI Pods in `kube-system` |

```bash
# Syntax: verify objects named by preparation Events in the Pod's namespace
kubectl --context CONTEXT -n NAMESPACE get events --field-selector involvedObject.name=POD
kubectl --context CONTEXT -n NAMESPACE get configmap,secret,pvc
```

## Diagnosing CrashLoopBackOff and Exit Evidence

`CrashLoopBackOff` means the kubelet started the container, the process exited, and the kubelet is waiting before trying again ([Pod Lifecycle — Container restarts](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#container-restarts)). It is a symptom, not a root cause. A process can enter `CrashLoopBackOff` because of application bugs, missing runtime configuration, wrong container commands, out-of-memory kills, or aggressive liveness probes.

Under a policy that restarts the container, after the first exit the kubelet restarts it right away and creates a **backoff** record (an increasing retry delay that protects the node from tight restart loops) ([`kuberuntime_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_manager.go)). Starting on the second exit, the default wait is `10s`, doubling after each exit (`20s`, `40s`, `80s`, `160s`) up to a default cap of `300s` (five minutes) ([`defaults.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go)). After the container runs smoothly for twice the cap (10 minutes at the default 300-second cap), the kubelet resets the backoff timer ([`backoff.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/client-go/util/flowcontrol/backoff.go)).

```text
┌──────────────────────────────────────────────────────────────┐
│                   CRASHLOOPBACKOFF CYCLE                      │
│                                                               │
│   Container Start ──▶ Container Exit ──▶ Backoff Wait ──┐    │
│         ▲                                               │    │
│         └───────────────────────────────────────────────┘    │
│                                                               │
│   Default delay before each restart:                          │
│   1st exit: restart at once                                   │
│   2nd exit: wait 10s     5th exit: wait 80s                   │
│   3rd exit: wait 20s     6th exit: wait 160s                  │
│   4th exit: wait 40s     7th+ exit: wait 300s (default cap)   │
│                                                               │
│   Resets after running cleanly for 2x the cap (10m default)   │
└──────────────────────────────────────────────────────────────┘
```

Node configuration can change those numbers. With `KubeletCrashLoopBackOffMax` (Beta and enabled by default since Kubernetes 1.35; [Configurable container restart delay](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#configurable-container-restart-delay)), a node's kubelet config can set `crashLoopBackOff.maxContainerRestartPeriod` between `1s` and `300s`. If the cap is lower than `10s`, every delay uses that cap. In Kubernetes 1.37, the kubelet resets a container's crash-loop backoff record after a fixed 10-minute (`600s`) clean run independently of a custom per-node cap ([`kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go)). The `ReduceDefaultCrashLoopBackOffDecay` feature gate (1-second start, 60-second cap) is Alpha and off by default in Kubernetes 1.37 ([`kube_features.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go)), and an explicit per-node `maxContainerRestartPeriod` takes precedence over it. <!-- exam-version-literal: historical 1.35 1.37 -->

### Container Restart Policies and Rules

Restart behavior is no longer controlled only at the Pod level. With `ContainerRestartRules` (Beta and enabled by default since Kubernetes 1.35; [Container restart rules](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#container-restart-rules)), an app container can declare its own `restartPolicy` (`Always`, `OnFailure`, or `Never`), a regular init container can declare `OnFailure` or `Never` (setting `restartPolicy: Always` on an `initContainers` entry defines a [native sidecar](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-level-container-restart-policy), not a regular init container), and any container that sets its own `restartPolicy` can add `restartPolicyRules`. Each rule matches exit codes using operator `In` or `NotIn` against a list of integer values (`NotIn` matches every exit code not listed). The kubelet applies the first matching rule; if no rule matches, the container falls back to its own `restartPolicy`, and a container without one follows the Pod's `.spec.restartPolicy` ([`pkg/api/v1/pod/util.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/api/v1/pod/util.go)). Native sidecars always use `restartPolicy: Always` and ignore the Pod-level policy. <!-- exam-version-literal: historical 1.35 -->

With `RestartAllContainersOnContainerExits` (Beta and enabled by default since Kubernetes 1.36; [Restart all containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#restart-all-containers)), a rule can specify `action: RestartAllContainers`. When any container with that rule (including a regular init container or native sidecar) exits with a matching exit code, the kubelet terminates and restarts all init, sidecar, and app containers (not ephemeral debug containers) in the Pod in place, re-running init containers while keeping the Pod's UID, IP address, and volumes. While the reset runs, the Kubernetes 1.37 API and kubelet set the Pod condition [`AllContainersRestarting`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/types.go#L3768-L3769) to `True` (note that some sections of the v1.37 docs still refer to this condition as `PodRestartInPlace`, whereas the actual API constant is `AllContainersRestarting`); this condition can clear once reset cleanup finishes, before init and app containers finish starting, so verify Pod readiness separately. Check both Pod-level and container-level restart policies whenever a container stays `Terminated` instead of restarting, or when all containers in a Pod restart together. <!-- exam-version-literal: historical 1.36 1.37 -->

```bash
# Syntax: inspect Pod-level restartPolicy and each init/app container's policy and rules
kubectl --context CONTEXT -n NAMESPACE get pod POD -o jsonpath='{.spec.restartPolicy}{"\n"}{range .spec.initContainers[*]}init {.name}{"\t"}{.restartPolicy}{"\t"}{.restartPolicyRules}{"\n"}{end}{range .spec.containers[*]}app {.name}{"\t"}{.restartPolicy}{"\t"}{.restartPolicyRules}{"\n"}{end}'

# Syntax: check whether an in-place RestartAllContainers restart is currently active
kubectl --context CONTEXT -n NAMESPACE get pod POD -o jsonpath='{.status.conditions[?(@.type=="AllContainersRestarting")].status}{"\n"}'
```

### Collecting Exit Evidence in Order

Lesson advice. Inspect a crashing Pod in a fixed order: status and restart counts, Events, current and last terminated state, previous logs, and exit code.

Check **both** `state.terminated` (the current state right after a container exits, before it starts again) and `lastState.terminated` (the previous terminated instance once the container has restarted or entered `CrashLoopBackOff`). On a container's very first exit, the exit code and reason can appear in `state.terminated` while `lastState.terminated` is still empty.

**Pause and predict:** A Pod has restarted five times and currently shows `Running`. Where do you find the message from the crash that caused the last restart?

<details>
<summary>Check your prediction</summary>

Read the previous container instance (syntax: `kubectl --context CONTEXT -n NAMESPACE logs POD -c CONTAINER --previous`) and inspect `lastState.terminated` in `kubectl describe pod`. Current logs belong to the newly started instance, which may not have crashed yet.

</details>

```bash
# Syntax — Step 1: check Pod status and per-container restart counts
kubectl --context CONTEXT -n NAMESPACE get pod POD -o jsonpath='{range .status.containerStatuses[*]}{.name}{"\trestarts="}{.restartCount}{"\n"}{end}'

# Syntax — Step 2: check Events
kubectl --context CONTEXT -n NAMESPACE describe pod POD --show-events=true | sed -n '/^Events:/,$p'

# Syntax — Step 3: read current and previous terminated reason and exit code
kubectl --context CONTEXT -n NAMESPACE get pod POD -o jsonpath='{range .status.containerStatuses[*]}{.name}{"\tstate="}{.state.terminated.reason}{":"}{.state.terminated.exitCode}{"\tlast="}{.lastState.terminated.reason}{":"}{.lastState.terminated.exitCode}{"\n"}{end}'

# Syntax — Step 4: read logs from the previous terminated container instance
kubectl --context CONTEXT -n NAMESPACE logs POD -c CONTAINER --previous --tail=50
```

Two `kubectl` improvements added in 1.36 make multi-container log inspection faster ([CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md)): if you pass a wrong name to `-c`, `kubectl logs` and `kubectl exec` now print the valid container names; and `kubectl logs -f` on a Pod in `ContainerCreating` or `PodInitializing` now waits up to `--pod-running-timeout` (`20s` by default; [`logs.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/logs/logs.go)) instead of failing immediately. <!-- exam-version-literal: historical 1.36 -->

### Interpreting Exit Codes and `OOMKilled`

Exit codes are helpful clues, not standalone proof. Any process can call `exit 137` on its own, so always read the exit code alongside the termination `reason`, Events, and logs. In particular, an entrypoint binary that does not exist in the image often fails at container creation with `RunContainerError` rather than producing shell exit code `127`.

| Exit Code | Signal | Conventional Meaning | Common Kubernetes Cause |
|---|---|---|---|
| `0` | — | Clean exit | Process finished; under `restartPolicy: Always`, repeated exits still trigger `CrashLoopBackOff` |
| `1` | — | Generic application error | Application bug, unhandled exception, or missing config |
| `2` | — | Shell usage or syntax error | Broken shell command or script arguments |
| `126` | — | Command not executable | File permission issue on entrypoint |
| `127` | — | Command not found | Missing binary in container shell `command` |
| `128+N` | Signal `N` | Terminated by OS signal | Fatal signal received by PID 1 |
| `137` | `SIGKILL` (9) | Force killed | `OOMKilled` (confirm `reason`), termination grace period expired, or `kill -9` |
| `139` | `SIGSEGV` (11) | Segmentation fault | Memory corruption or binary bug |
| `143` | `SIGTERM` (15) | Graceful stop signal | Normal shutdown or probe-triggered stop (`SIGTERM` is the default stop signal in containerd and CRI-O unless overridden by image `STOPSIGNAL`; [Pod termination stop signals](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/#pod-termination-stop-signals)) |
| `255` | — | Exit status out of range / custom fatal error | Application-specific failure |

`OOMKilled` (Out Of Memory Killed) means the Linux kernel OOM-killed the container, though the reason word alone does not say which memory boundary triggered the kill ([Assign Memory Resources](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/assign-memory-resource/#exceed-a-container-s-memory-limit)). Check three memory budgets before changing a limit:

1. **Container limit**: `.spec.containers[*].resources.limits.memory`.
2. **Pod-level limit**: `.spec.resources.limits.memory`. With **Pod-level resources** (`PodLevelResources`, Beta and enabled by default since Kubernetes 1.34; [Pod-level resource specification](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#pod-level-resource-specification)), a Pod can declare a shared memory cap across all containers, and a container without its own limit inherits the Pod-level cap. (**Kubernetes 1.38 difference:** [Stable](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L476); an exam cluster on 1.37 still runs the Beta.) Raising a single container's limit does not raise the Pod-level cap. <!-- exam-version-literal: historical 1.34 1.37 1.38 -->
3. **Node memory pressure**: if the whole node runs out of memory before the kubelet can evict Pods, the kernel OOM killer scores processes using both memory usage and `oom_score_adj`, which the kubelet sets based on each Pod's **QoS** (Quality of Service) class (`Guaranteed`, `Burstable`, or `BestEffort`) ([Node out-of-memory behavior](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-out-of-memory-behavior)).

For a Pod owned by a controller such as a Deployment, update the controller's Pod template so future Pods keep the fix. You can also resize a running Pod in place through its `resize` subresource (syntax: `kubectl --context CONTEXT -n NAMESPACE patch pod POD --subresource resize ...`): container resize is Stable since Kubernetes 1.35, init container resize is Stable in Kubernetes 1.37, and Pod-level resource resize (`InPlacePodLevelResourcesVerticalScaling`) is Beta and enabled by default since Kubernetes 1.36 (**Kubernetes 1.38 difference:** [Stable](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L474)). An in-place resize cannot change a Pod's QoS class, so a `Guaranteed` Pod must preserve request-equal-to-limit at whichever level determines its QoS (container-level or Pod-level; [Resize limitations](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/#limitations)); also check `.spec.containers[*].resizePolicy` and preview the patch first because a memory resize can restart the container depending on its `resizePolicy`. <!-- exam-version-literal: historical 1.35 1.36 1.37 1.38 -->

```bash
# Syntax — 1. Confirm OOMKilled termination reason and read Pod-level + container memory limits
kubectl --context CONTEXT -n NAMESPACE get pod POD -o jsonpath='pod-limit={.spec.resources.limits.memory}{"\n"}{range .spec.containers[*]}{.name}{"\tlimit="}{.resources.limits.memory}{"\n"}{end}'
kubectl --context CONTEXT -n NAMESPACE get pod POD -o jsonpath='{range .status.containerStatuses[*]}{.name}{"\tstate="}{.state.terminated.reason}{"\tlast="}{.lastState.terminated.reason}{"\n"}{end}'

# Syntax — 2. Preview raising a container's memory limit on its owning Deployment (no cluster change)
kubectl --context CONTEXT -n NAMESPACE set resources deployment/DEPLOYMENT -c CONTAINER --limits=memory=512Mi --requests=memory=512Mi --dry-run=client -o yaml
```

| CrashLoop Symptom | Likely Cause | Fix |
|---|---|---|
| Exit code `1` + app error in logs | Application or runtime input error | Fix the config, Secret, or code named in `--previous` logs |
| Exit code `127` | Shell command not found | Correct `command` or `args` in the Pod template |
| `RunContainerError` | Container runtime `StartContainer` failed (missing entrypoint binary, mount error, or runtime config fault) | Read the waiting message and Events before editing `command`, `args`, or mounts |
| Exit code `137` + reason `OOMKilled` | Memory limit exceeded | Raise container or Pod-level memory limit, or reduce memory use |
| Exit code `137` or `143` without `OOMKilled` | External kill or liveness/startup probe kill | Inspect probe Events and `terminationGracePeriodSeconds` |
| Exit code `0` in a Deployment Pod | Process exited instead of staying in foreground | Run a foreground process, or use a Job for run-to-completion tasks |
| Logs report "permission denied" | `securityContext` mismatch | Check `runAsUser`, `runAsGroup`, and `fsGroup` |

## Fixing Image and Registry Failures

Image pull failures happen before the application starts, so evidence appears in Pod Events rather than application logs ([Images — ImagePullBackOff](https://v1-37.docs.kubernetes.io/docs/concepts/containers/images/#imagepullbackoff)). When a pull fails, the Pod first shows `ErrImagePull`, then switches to `ImagePullBackOff` while the kubelet waits to retry with exponential backoff up to a compiled-in cap of `300s` ([`kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go#L180)).

```text
┌──────────────────────────────────────────────────────────────┐
│                  IMAGE PULL ERROR FLOW                        │
│                                                               │
│   Attempt Pull ──▶ ErrImagePull ──▶ ImagePullBackOff         │
│        │              │                    │                  │
│   (Success)      (Failed pull)      (Waiting to retry,       │
│                                      capped at 300s)          │
│                                                               │
│   Read the Failed Event text to tell causes apart:            │
│   • manifest unknown / not found  -> wrong image name or tag  │
│   • unauthorized                  -> missing or bad Secret    │
│   • timeout / connection refused  -> registry unreachable     │
│   • toomanyrequests               -> registry rate limit      │
└──────────────────────────────────────────────────────────────┘
```

Deleting a failing Pod owned by a Deployment does not fix a bad image because the controller recreates the Pod from the same template. Read the exact `Failed` Event text, inspect the current image string, and update the owning controller.

```bash
# Syntax: inspect image pull Events and the container's image reference
kubectl --context CONTEXT -n NAMESPACE describe pod POD --show-events=true | grep -A 5 "Failed to pull"
kubectl --context CONTEXT -n NAMESPACE get pod POD -o jsonpath='{range .spec.containers[*]}{.name}{"\t"}{.image}{"\n"}{end}'

# Syntax: preview updating the Deployment's image (no cluster change)
kubectl --context CONTEXT -n NAMESPACE set image deployment/DEPLOYMENT CONTAINER=CORRECT_IMAGE --dry-run=client -o yaml
```

### Private Registries and Cached-Image Credential Checks

One way to authenticate private registry pulls is `imagePullSecrets`, which references a `kubernetes.io/dockerconfigjson` (or legacy `kubernetes.io/dockercfg`) Secret in the **same namespace** as the Pod, either in `.spec.imagePullSecrets` or on the Pod's **ServiceAccount** (an identity object Kubernetes attaches to Pods in a namespace) ([Specifying imagePullSecrets on a Pod](https://v1-37.docs.kubernetes.io/docs/concepts/containers/images/#specifying-imagepullsecrets-on-a-pod), [Add ImagePullSecrets to a ServiceAccount](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/#add-imagepullsecrets-to-a-service-account)). Node-level registry credentials or a kubelet credential provider can also authenticate private pulls without a Pod-level Secret.

A private image already cached on a node does not automatically bypass credential checks when the node has no matching node-level pull record. With `KubeletEnsureSecretPulledImages` (Beta and enabled by default since Kubernetes 1.35; [Ensure image pull credential verification](https://v1-37.docs.kubernetes.io/docs/concepts/containers/images/#ensureimagepullcredentialverification)), if the kubelet pulled an image with credentials, another Pod can reuse the cached copy only when its credential source matches the kubelet's verification record (for example, the same Secret identity, a matching credential-provider ServiceAccount, or a node-accessible pull record). Without a match, `imagePullPolicy: IfNotPresent` forces a fresh registry pull (which succeeds if the Pod supplies valid credentials, or fails with `unauthorized` if not), and `imagePullPolicy: Never` fails with `ErrImageNeverPull`. Under the default kubelet policy `NeverVerifyPreloadedImages`, images preloaded on the node outside the kubelet are exempt. Also, since Kubernetes 1.37, the kubelet emits the `FailedToRetrieveImagePullSecret` Warning Event when a pull in that Pod sync returns `ErrImagePull` and at least one named pull Secret could not be fetched ([`kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go#L2306-L2318)): treat it as evidence of a missing or unreadable Secret, and still read the actual pull error to confirm why the pull failed. <!-- exam-version-literal: historical 1.35 1.37 -->

Watch for two subtle traps when attaching a pull Secret:

- **ServiceAccount patch trap:** On a ServiceAccount, `imagePullSecrets` is an atomic list ([v1.37.0 `core/v1/types.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/types.go)). Do **not** run a strategic merge patch (patching `{"imagePullSecrets":[{"name":"regcred"}]}` without `--type=json`) on a ServiceAccount that already lists other pull Secrets: that replaces the entire list and breaks new Pods that relied on the existing entries. Check the current list first and append with a JSON patch (`--type=json`), or create the initial list if none exists yet. <!-- exam-version-literal: example 1.37 -->
- **Pod vs. ServiceAccount trap:** The [ServiceAccount admission controller](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-admission-controller) copies the ServiceAccount's `imagePullSecrets` onto a new Pod only when the Pod spec names none of its own. If you add `imagePullSecrets` to a Deployment template that previously relied on the ServiceAccount, include every pull Secret its containers still need.

Use dummy placeholder values in `--dry-run=client -o yaml` previews (which print recoverable base64 Secret data); for real credentials, avoid passing passwords on the command line (where they enter shell history and process lists) and use protected input such as a `0600` file with `--from-file` or a secrets manager ([Create a Secret with registry credentials](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/pull-image-private-registry/#create-a-secret-by-providing-credentials-on-the-command-line)).

```bash
# Syntax: preview creating a Docker registry Secret with dummy values only (no cluster change)
kubectl --context CONTEXT -n NAMESPACE create secret docker-registry regcred --dry-run=client -o yaml \
  --docker-server=registry.example.com --docker-username=USERNAME --docker-password=DUMMY_PLACEHOLDER --docker-email=user@example.com

# Syntax: check existing imagePullSecrets on the ServiceAccount and Deployment template
kubectl --context CONTEXT -n NAMESPACE get serviceaccount default -o jsonpath='{.imagePullSecrets[*].name}{"\n"}'
kubectl --context CONTEXT -n NAMESPACE get deployment DEPLOYMENT -o jsonpath='{.spec.template.spec.imagePullSecrets[*].name}{"\n"}'

# Syntax: preview appending to a ServiceAccount that ALREADY has an imagePullSecrets list (preserves existing entries)
kubectl --context CONTEXT -n NAMESPACE patch serviceaccount default --type=json --dry-run=client -o yaml \
  -p '[{"op":"add","path":"/imagePullSecrets/-","value":{"name":"regcred"}}]'

# Syntax: preview creating an initial imagePullSecrets list when the ServiceAccount has none yet
# (interactive alternative: kubectl --context CONTEXT -n NAMESPACE edit serviceaccount default)
kubectl --context CONTEXT -n NAMESPACE patch serviceaccount default --type=json --dry-run=client -o yaml \
  -p '[{"op":"add","path":"/imagePullSecrets","value":[{"name":"regcred"}]}]'

# Syntax: preview adding a pull Secret to a Deployment template (merges by name on PodSpec)
kubectl --context CONTEXT -n NAMESPACE patch deployment DEPLOYMENT --dry-run=client -o yaml \
  -p '{"spec":{"template":{"spec":{"imagePullSecrets":[{"name":"regcred"}]}}}}'
```

## Debugging Configuration, Secrets, and Runtime Inputs

A **ConfigMap** stores non-sensitive key-value configuration, and a **Secret** stores sensitive data such as passwords or tokens. Configuration failures fall into two layers: failures Kubernetes catches before starting the container, and failures the application hits after starting ([Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/)).

- **Missing required volume source** (`configMap` or `secret` volume without `optional: true`): the Pod stays in `ContainerCreating` with a `FailedMount` Event naming the missing object.
- **Missing required environment source or key** (`configMapKeyRef`, `secretKeyRef`, `envFrom` without `optional: true`): the container waits in `CreateContainerConfigError`. Note that `CreateContainerConfigError` is also used for unrelated container config errors such as `runAsNonRoot: true` on an image that runs as root, so always read the waiting message and Events.
- **Optional reference (`optional: true`) or key not named in the Pod spec**: Kubernetes starts the container, and the application itself may exit with code `1` if it requires the missing value.

In Kubernetes 1.37, the kubelet also automatically recovers corrupted `subPath` mount points (for example, stale NFS handles) on container restart instead of leaving the Pod stuck in `CreateContainerConfigError` ([CHANGELOG-1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)). <!-- exam-version-literal: historical 1.37 -->

**Pause and predict:** A Pod references Secret `db-creds` in an environment variable (`secretKeyRef`, not marked `optional: true`), and `db-creds` does not exist in the namespace. What STATUS does `kubectl get pods` show, and how does that differ from a missing Secret mounted as a volume?

<details>
<summary>Check your prediction</summary>

A missing required environment reference shows `CreateContainerConfigError`. A missing required volume mount shows `ContainerCreating` with a `FailedMount` Event. In both cases the Pod phase stays `Pending`, and the Events name the missing Secret in the Pod's namespace.

</details>

```bash
# Syntax: inspect ConfigMap and Secret references in a Pod and check objects in the same namespace
kubectl --context CONTEXT -n NAMESPACE get pod POD -o yaml | grep -A 6 -E 'configMap|secret'
kubectl --context CONTEXT -n NAMESPACE get configmap,secret
kubectl --context CONTEXT -n NAMESPACE describe configmap CONFIGMAP

# Syntax: preview creating a ConfigMap or dummy-value Secret (use protected files/tools, not CLI literals, for real secrets)
kubectl --context CONTEXT -n NAMESPACE create configmap CONFIGMAP --from-literal=key=value --dry-run=client -o yaml
kubectl --context CONTEXT -n NAMESPACE create secret generic SECRET --from-literal=password=DUMMY_PLACEHOLDER --dry-run=client -o yaml
```

### Updating ConfigMaps Without Deleting Keys

When you add a missing key to an existing ConfigMap, use `kubectl patch` or `kubectl edit` so existing keys stay intact. Do **not** recreate an applied ConfigMap by piping a partial `kubectl create configmap ... --dry-run=client -o yaml` manifest into `kubectl apply -f -`: client-side [`kubectl apply`](https://v1-37.docs.kubernetes.io/docs/tasks/manage-kubernetes-objects/declarative-config/#merge-patch-calculation) compares the new manifest against the `kubectl.kubernetes.io/last-applied-configuration` annotation and deletes every previously applied key you omitted.

```bash
# Syntax: preview adding one key while preserving all existing keys
kubectl --context CONTEXT -n NAMESPACE patch configmap CONFIGMAP --dry-run=client -o yaml -p '{"data":{"NEW_KEY":"NEW_VALUE"}}'
```

Updating a ConfigMap does not immediately refresh every running process:

- **Environment variables** are resolved when a container starts. Running containers keep old values until they restart (such as a crashing container's next retry) or a rollout creates new Pods.
- **Mounted volumes** update automatically in place for mutable ConfigMaps, **except** volumes mounted with `subPath`, which never receive updates ([Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#mounted-configmaps-are-updated-automatically)). With the kubelet's default `configMapAndSecretChangeDetectionStrategy` of `Watch` and `syncFrequency` of 1 minute ([v1.37.0 `defaults.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go)), the delay is up to the sync period plus watch latency; only a kubelet configured with the `Cache` strategy adds a TTL cache on top. Applications that read config files only at startup still need a reload or rollout. <!-- exam-version-literal: example 1.37 -->

```bash
# Syntax: list environment variable NAMES only (avoid printing Secret-backed values with bare env), or read one non-secret variable
kubectl --context CONTEXT -n NAMESPACE exec POD -c CONTAINER -- sh -c 'env | cut -d= -f1 | sort'
kubectl --context CONTEXT -n NAMESPACE exec POD -c CONTAINER -- printenv NON_SECRET_VAR
```

## Tracing Deployment Rollout Failures

A **Deployment** manages ReplicaSets to roll out Pod template updates ([Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/)). Under the default `RollingUpdate` strategy, the Deployment controller creates or reuses a ReplicaSet for the new template, scales it up, and scales the old ReplicaSet down within its `maxSurge` and `maxUnavailable` availability budgets (honoring `minReadySeconds` before counting new Pods as available, and removing unhealthy old replicas first; [`rolling.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/rolling.go)). If the new Pods never become available, the rollout stalls and sets the `Progressing` condition to `False` with reason `ProgressDeadlineExceeded` after `.spec.progressDeadlineSeconds` (default 600 seconds) ([Failed Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#failed-deployment)). Under `Recreate`, the controller terminates all old Pods before creating new ones, so a failed rollout leaves zero Pods serving.

```text
┌──────────────────────────────────────────────────────────────┐
│            DEPLOYMENT ROLLOUT STATES (RollingUpdate)          │
│                                                               │
│   Progressing                 Stalled                         │
│   ┌──────────────┐           ┌──────────────┐                │
│   │ Active RS    │           │ Active RS    │                │
│   │ scaling up   │           │ Pods failing │                │
│   └──────────────┘           └──────────────┘                │
│         │                          │                          │
│         ▼                          ▼                          │
│   ┌──────────────┐           ┌──────────────┐                │
│   │ Old RS       │           │ Old RS       │                │
│   │ scaling down │           │ still ready  │                │
│   └──────────────┘           └──────────────┘                │
│                                                               │
│   Rollout waits for new Pods to become Ready.                 │
│   It does NOT roll back automatically on deadline.            │
└──────────────────────────────────────────────────────────────┘
```

### Finding the Active ReplicaSet Reliably

Do **not** find the active ReplicaSet by sorting ReplicaSets by `metadata.creationTimestamp`. When a Deployment reverts to a Pod template that matches an existing older ReplicaSet, the Deployment controller reuses that older ReplicaSet and updates its `deployment.kubernetes.io/revision` annotation without changing its creation timestamp ([v1.37.0 `sync.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L128-L154)). Sorting by creation time can therefore select the wrong ReplicaSet. <!-- exam-version-literal: example 1.37 -->

Instead, read `NewReplicaSet:` in `kubectl describe deployment DEPLOYMENT`, or match the Deployment's controller UID and `deployment.kubernetes.io/revision` annotation against ReplicaSets in the namespace, then select Pods by that ReplicaSet's controller UID:

```bash
# Syntax — 1. Inspect Deployment conditions and NewReplicaSet
kubectl --context CONTEXT -n NAMESPACE describe deployment DEPLOYMENT --show-events=true

# Syntax — 2. Find the active ReplicaSet by controller owner UID and revision (safe after template reuse or with multiple Deployments)
DEP_UID=$(kubectl --context CONTEXT -n NAMESPACE get deployment DEPLOYMENT -o jsonpath='{.metadata.uid}')
REV=$(kubectl --context CONTEXT -n NAMESPACE get deployment DEPLOYMENT -o jsonpath='{.metadata.annotations.deployment\.kubernetes\.io/revision}')
RS_UID=$(kubectl --context CONTEXT -n NAMESPACE get rs -o json | jq -r --arg uid "$DEP_UID" --arg rev "$REV" '.items[] | select(.metadata.annotations["deployment.kubernetes.io/revision"] == $rev and any(.metadata.ownerReferences[]?; .controller == true and .uid == $uid)) | .metadata.uid')

# Syntax — 3. Inspect Pods owned by that active ReplicaSet and describe the failing Pod
kubectl --context CONTEXT -n NAMESPACE get pods -o json | jq -r --arg rs_uid "$RS_UID" '.items[] | select(any(.metadata.ownerReferences[]?; .controller == true and .uid == $rs_uid)) | "\(.metadata.name)\t\(.status.phase)"'
kubectl --context CONTEXT -n NAMESPACE describe pod FAILING_POD --show-events=true
```

### Rollback vs. Fix-Forward

Kubernetes does not automatically roll back a stalled Deployment ([Failed Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#failed-deployment)). Lesson advice. Fix forward when the defect is obvious and safe (such as a typoed image tag); roll back with `kubectl --context CONTEXT -n NAMESPACE rollout undo deployment/DEPLOYMENT` when capacity is at risk or the failure needs deeper investigation — only after verifying the target context, namespace, Deployment, and that the target revision is compatible with any schema or data migrations already run by the newer release ([Rolling Back a Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#rolling-back-a-deployment)).

Capture Pod logs (`--previous`) and termination state **before** running `kubectl rollout undo`. Rolling back makes the failed ReplicaSet eligible for scale-down, which deletes its crashing Pods before you can read their logs unless your cluster ships logs externally ([v1.37.0 `rolling.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/rolling.go#L125-L149)). <!-- exam-version-literal: example 1.37 -->

Since `kubectl` 1.36, [`kubectl rollout undo`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/rollout/rollout_undo.go) prints a warning whenever the Deployment carries the `kubectl.kubernetes.io/last-applied-configuration` annotation written by client-side `kubectl apply`. The rollback still succeeds, but the annotation is not updated; if the broken revision came from `kubectl apply`, update your manifest file and apply it afterward so the next `kubectl apply` does not reintroduce the broken template. Note that `rollout undo --dry-run=client -o yaml` prints the **current** Deployment rather than the target revision; inspect the target template with `rollout history --revision=REVISION` and use plain `--dry-run=client` (without `-o yaml`) for the rollback preview. <!-- exam-version-literal: historical 1.36 -->

```bash
# Syntax: view rollout history, inspect a specific revision's template, and preview a rollback (no cluster change)
kubectl --context CONTEXT -n NAMESPACE rollout history deployment/DEPLOYMENT
kubectl --context CONTEXT -n NAMESPACE rollout history deployment/DEPLOYMENT --revision=REVISION
kubectl --context CONTEXT -n NAMESPACE rollout undo deployment/DEPLOYMENT --dry-run=client
kubectl --context CONTEXT -n NAMESPACE rollout undo deployment/DEPLOYMENT --to-revision=2 --dry-run=client
```

## Readiness, Liveness, and Startup Probes

**Probes** are periodic checks that the kubelet runs against a container ([Probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#types-of-probe)). Each probe type triggers a different Kubernetes action once consecutive failures reach `failureThreshold` (default `3`; [Configure probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#configure-probes)):

- **Startup probe (`startupProbe`)**: checks whether a slow-starting application has finished initializing. While a `startupProbe` is configured, Kubernetes **disables both `livenessProbe` and `readinessProbe`** until the startup probe succeeds once ([Startup probe](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#startup-probe)). If it fails `failureThreshold` times, the kubelet kills the container and applies its restart policy.
- **Liveness probe (`livenessProbe`)**: checks whether a running container is stuck or deadlocked. If it fails `failureThreshold` times, the kubelet stops the container (honoring its termination grace period) and applies its restart policy. An overly aggressive liveness probe causes self-inflicted `CrashLoopBackOff`.
- **Readiness probe (`readinessProbe`)**: checks whether the container can handle traffic. If it fails `failureThreshold` times, the kubelet sets the Pod's `Ready` condition to `False` without restarting the container. The Pod's **EndpointSlice** (the object listing backend Pod IPs for a Service) marks the endpoint `ready: false`, so Services stop routing normal traffic to it — except Services with `publishNotReadyAddresses: true` ([EndpointSlice conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)).

```text
┌──────────────────────────────────────────────────────────────┐
│                     PROBE TYPES                               │
│                                                               │
│   STARTUP                LIVENESS              READINESS      │
│   Has app booted?        Is app deadlocked?    Can app serve? │
│                                                               │
│   Holds off liveness     Failure action:       Failure action:│
│   AND readiness until    STOP container,       Pod Ready=False│
│   it succeeds once.      apply restart policy  (no traffic)   │
│                                                               │
│   Too short              Too aggressive        Wrong path/port│
│   = killed on boot       = CrashLoopBackOff    = endpoint not │
│                                                  ready        │
└──────────────────────────────────────────────────────────────┘
```

Inspect **all three** probe fields (`startupProbe`, `livenessProbe`, and `readinessProbe`). A container with only a `startupProbe` configured will return nothing if your filter searches only for liveness and readiness. Also note that [kubelet sends HTTP probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#http-probes) to the Pod IP by default (unless `httpGet.host` is set); running `curl` against `127.0.0.1` inside the container tests only the local listener and does not prove kubelet-to-Pod reachability.

```bash
# Syntax: check whether the Pod is marked ready in its Service's EndpointSlices
kubectl --context CONTEXT -n NAMESPACE get endpointslices -l kubernetes.io/service-name=SERVICE \
  -o jsonpath='{range .items[*].endpoints[*]}{.targetRef.name}{"\tready="}{.conditions.ready}{"\n"}{end}'

# Syntax: inspect all three probe definitions on a Pod
kubectl --context CONTEXT -n NAMESPACE get pod POD -o yaml | grep -A 10 -E 'startupProbe|livenessProbe|readinessProbe'

# Syntax: check Events for probe failures
kubectl --context CONTEXT -n NAMESPACE describe pod POD --show-events=true | grep -i -E 'unhealthy|probe'
```

| Probe Problem | Symptom | Fix |
|---|---|---|
| Wrong port or path | `Unhealthy` Events (connection refused or HTTP 404) | Match `httpGet.port` and `httpGet.path` to the container listener |
| Slow startup with no `startupProbe` | Liveness kills the container during boot (`CrashLoopBackOff`) | Add a `startupProbe` with enough `failureThreshold * periodSeconds` |
| Readiness checks broken external dependency | Pod stays `Running` with `0/1 Ready` and receives no Service traffic | Fix the dependency or verify whether that check belongs in readiness |
| Timeout too tight | Intermittent `context deadline exceeded` probe failures | Increase `timeoutSeconds` or make the health endpoint lighter |

```yaml
startupProbe:
  httpGet:
    path: /healthz
    port: 8080
  periodSeconds: 10
  failureThreshold: 30      # Allows up to 300s for slow initialization
livenessProbe:
  httpGet:
    path: /healthz
    port: 8080
  periodSeconds: 10
  timeoutSeconds: 5
  failureThreshold: 3       # Stops container after 3 consecutive failures
readinessProbe:
  httpGet:
    path: /readyz
    port: 8080
  periodSeconds: 5
  failureThreshold: 3       # Removes from Service traffic without restart
```

## Patterns & Anti-Patterns

Lesson advice. The patterns below keep troubleshooting evidence-driven under exam or incident pressure.

| Pattern | When to Use It | Why It Works |
|---|---|---|
| Checkpoint-first triage | Any unhealthy Pod | Locating the startup checkpoint (scheduling, preparation, init, running, ready) points straight to the right evidence source |
| Check both terminated states and `--previous` logs | `restartCount > 0` or `CrashLoopBackOff` | Captures first-exit `state.terminated` and prior-instance `lastState.terminated` plus crash output |
| Controller-first repair | Failing Pod owned by a Deployment, DaemonSet, or StatefulSet | Editing the controller template prevents the controller from recreating the broken Pod |
| Probe separation | Services with slow startup or external dependencies | Startup protects boot, readiness gates traffic, and liveness restarts only on unrecoverable hangs |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|---|---|---|
| Reading only current logs during a crash loop | Current logs show the fresh restart and miss the crash message | Use `kubectl logs POD -c CONTAINER --previous` and inspect `lastState.terminated` |
| Sorting ReplicaSets by `creationTimestamp` | A reused older ReplicaSet has an older timestamp than an abandoned rollout | Match `deployment.kubernetes.io/revision` or read `NewReplicaSet` from `describe deployment` |
| Treating every exit code `137` as `OOMKilled` | `SIGKILL` also occurs on expired grace periods or manual kills | Confirm `reason: OOMKilled` in container status before changing memory limits |
| Rolling back before saving crashing Pod logs | Rollback scales down the failed ReplicaSet and deletes its Pods | Capture `--previous` logs and termination state before `rollout undo` |

## Decision Framework

Lesson advice. Walk through this table from top to bottom. After each fix, re-check the Pod because resolving an earlier gate (such as a bad image tag) can reveal a later failure (such as a missing ConfigMap or app crash).

| Visible Symptom | First Evidence to Read | Likely Root Cause Family | Safer First Action |
|---|---|---|---|
| `Pending`, no `nodeName`, `PodScheduled=False` | `kubectl describe pod --show-events=true` | Requests, taints, selectors, affinity, unbound PVC | Fix the scheduling constraint named in Events |
| `ContainerCreating`, `PodReadyToStartContainers=False` | `PodReadyToStartContainers` message + Events | Sandbox, CNI, missing ConfigMap/Secret/PVC volume | Fix the named volume or CNI fault |
| `ErrImagePull` or `ImagePullBackOff` | `Failed` Event text | Bad tag, auth, reachability, rate limit | Fix image or `imagePullSecrets` on owning controller |
| `CreateContainerConfigError` | Waiting message + Events | Missing required env ConfigMap/Secret/key or `runAsNonRoot` mismatch | Fix the exact missing object, key, or security context |
| `CrashLoopBackOff` | `state.terminated` / `lastState.terminated` + `--previous` logs | App error, wrong command, `OOMKilled`, liveness/startup kill | Diagnose from logs and termination reason before editing |
| `Running` but `0/1 Ready` | `startupProbe`/`readinessProbe` Events + EndpointSlices | Failing readiness or startup check | Compare configured probe path/port with `Unhealthy` Events |
| Deployment rollout stalled | `describe deployment` + active RS by revision + Pod Events | New template produces failing Pods | Save Pod logs, then fix forward or roll back |

## Did You Know?

- **CrashLoopBackOff delays can differ across nodes**: the default backoff starts at `10s` after the second exit and caps at `300s`, but a node's kubelet config can lower `crashLoopBackOff.maxContainerRestartPeriod` to as little as `1s` ([Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#configurable-container-restart-delay)).
- **Init containers gate app containers**: if a regular init container fails or hangs, the main container never starts, so plain `kubectl logs POD` cannot return app logs (and normally reports a waiting-to-start error) until you select the init container with `-c` ([Init Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/#detailed-behavior)).
- **Cached private images still check credentials**: in Kubernetes {{exam-version cka}}, `KubeletEnsureSecretPulledImages` stops a Pod without matching pull credentials from reusing a private image that another Pod's Secret pulled onto the same node ([Images](https://v1-37.docs.kubernetes.io/docs/concepts/containers/images/#ensureimagepullcredentialverification)).
- **`OOMKilled` is not always a memory leak**: a healthy application whose normal startup footprint exceeds the configured container or Pod-level memory limit gets `OOMKilled` on each start when it allocates past that limit.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---|---|---|
| Skipping `--previous` logs | Current container logs hide the crash from the terminated instance | Read `kubectl --context CONTEXT -n NAMESPACE logs POD -c CONTAINER --previous` and `lastState.terminated` |
| Omitting `-c` on multi-container Pods | `kubectl logs` reads the first container or an annotated default, which may be a healthy sidecar | List container restart counts first, then pass `-c CONTAINER` explicitly |
| Assuming missing Events in `kubectl describe` mean nothing happened | Since `kubectl` 1.36, `describe` hides Events for multi-object or prefix matches <!-- exam-version-literal: historical 1.36 --> | Describe by exact full name or pass `--show-events=true` |
| Filtering probes without `startupProbe` | `grep 'livenessProbe\|readinessProbe'` misses a Pod blocked by `startupProbe` | Include `startupProbe` in probe searches and remember it holds off both liveness and readiness |
| Replacing a ServiceAccount's `imagePullSecrets` list | A plain merge patch overwrites the entire atomic list | Inspect existing entries and append with `--type=json` (`[{"op":"add","path":"/imagePullSecrets/-",...}]`) |
| Recreating a ConfigMap with partial `apply` | Client-side `kubectl apply` deletes previously applied keys missing from the new manifest | Use `kubectl patch` or `kubectl edit`, or apply the complete manifest |
| Assuming `restartPolicyRules` affect only one container | Confusing Pod-level `restartPolicy` with container rules | A Deployment Pod template must keep Pod-level `restartPolicy: Always` (use a [Job](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/job/) for run-to-completion tasks). A container's own `restartPolicy` controls that container, while a `restartPolicyRules` entry with `action: RestartAllContainers` restarts all init, sidecar, and app containers in the Pod in place |
| Forgetting `-n NAMESPACE` | Unscoped commands use the active context's namespace (falling back to `default` when unset), so they may look in the wrong namespace | Pass `-n NAMESPACE` or verify your active context's namespace |

## Quiz

<details>
<summary>Question 1: A Deployment Pod enters <code>CrashLoopBackOff</code>, previous logs end with <code>Error: REDIS_HOST not set</code>, and the last exit code is <code>1</code>. What failed, and where should you fix it?</summary>

Kubernetes pulled the image and started the container, and then the application exited because a required runtime environment variable was missing. Exit code `1` is generic; the previous log line naming `REDIS_HOST` is the decisive evidence. Add `REDIS_HOST` to the Deployment template or its referenced ConfigMap or Secret, and roll out the Deployment so new containers receive the updated environment.

</details>

<details>
<summary>Question 2: After updating a Deployment image to <code>nginx:1.255</code>, the new Pod shows <code>ErrImagePull</code> and then <code>ImagePullBackOff</code>. What should you inspect first?</summary>

Inspect the Pod's Events with `kubectl --context CONTEXT -n NAMESPACE describe pod POD --show-events=true`. Neither `ErrImagePull` nor `ImagePullBackOff` distinguishes a nonexistent tag (`manifest unknown` / `not found`) from authentication failure (`unauthorized`), network timeouts, or rate limiting. Application logs are unavailable (`kubectl logs` reports a waiting-to-start error) because the image was never pulled and the process never started.

</details>

<details>
<summary>Question 3: A Pod stays <code>Pending</code> and Events say <code>0/3 nodes are available: 3 Insufficient memory</code>, even though the nodes have free physical RAM. What is blocking scheduling?</summary>

The scheduler compares the Pod's declared memory request against each node's unallocated request budget, not live OS free memory. Existing Pods have already reserved enough memory through their requests to leave no room for the new Pod. Lower the Pod's memory request if it is oversized, free capacity on nodes, or add capacity. This is not `OOMKilled` because the container has not started.

</details>

<details>
<summary>Question 4: A Pod has crashed for hours because an environment variable from a ConfigMap (<code>configMapKeyRef</code>) had a bad value. You patch the ConfigMap, and nothing restarts right away. Why, and how can you test the fix sooner?</summary>

The container's restart backoff may have reached its cap (`300s` by default, or lower if the node sets `crashLoopBackOff.maxContainerRestartPeriod`), so the kubelet is waiting until the next scheduled retry. Wait for the next retry after the ConfigMap propagates. Only if you need a faster check, first verify the context, that a controller owns the Pod (deleting a standalone Pod removes it without replacement), that replacement capacity exists, and that no important `emptyDir` data would be lost; save any needed logs before deleting the Pod.

</details>

<details>
<summary>Question 5: A Pod's main container never starts and <code>kubectl logs POD</code> reports a waiting-to-start error. Which component inside the Pod should you inspect next?</summary>

Inspect init containers first. Regular init containers run sequentially before app containers; if an init container fails or hangs, the main container is never started and its logs are unavailable. Run `kubectl --context CONTEXT -n NAMESPACE describe pod POD --show-events=true` to check `Init Containers` status, then read `kubectl --context CONTEXT -n NAMESPACE logs POD -c INIT_CONTAINER`.

</details>

<details>
<summary>Question 6: A rolling update stalls with old Pods still serving traffic and one new Pod in <code>CrashLoopBackOff</code>. You decide to roll back with <code>kubectl rollout undo</code>. What evidence must you capture before running the rollback?</summary>

Capture the crashing Pod's logs (`kubectl logs POD -c CONTAINER --previous`), Events, and termination state **before** running `kubectl rollout undo`. Rolling back makes the failed ReplicaSet eligible for scale-down and deletes its crashing Pods, so their local logs and container status disappear unless your cluster sends logs to external storage. After rollback, only the retained ReplicaSet's Pod template remains for inspection.

</details>

<details>
<summary>Question 7: A service takes 30 seconds to load data before answering <code>/healthz</code>, but a liveness probe starts checking during boot (default <code>initialDelaySeconds: 0</code>) and restarts the container repeatedly. How should you configure probes instead?</summary>

Add a `startupProbe` with enough `periodSeconds * failureThreshold` to cover the 30-second boot window, keep `readinessProbe` to hold off Service traffic until the service is ready, and keep `livenessProbe` for post-startup deadlocks. While `startupProbe` is running, Kubernetes holds off both `livenessProbe` and `readinessProbe` until startup succeeds once.

</details>

<details>
<summary>Question 8: Pod <code>checkout</code> has two containers, <code>app</code> (4 restarts) and <code>log-shipper</code> (0 restarts), and shows <code>CrashLoopBackOff</code>. Plain <code>kubectl logs checkout</code> prints healthy sidecar lines. What command reads the crash output?</summary>

Pass `-c app --previous` (syntax: `kubectl --context CONTEXT -n NAMESPACE logs checkout -c app --previous`). Without `-c app`, `kubectl logs` reads the default container (here `log-shipper`), hiding the failing container's output. If `--previous` is empty because `app` exited before writing anything, inspect `state.terminated` and `lastState.terminated` (syntax: `kubectl --context CONTEXT -n NAMESPACE describe pod checkout --show-events=true`).

</details>

<details>
<summary>Question 9: Deployment <code>api</code> pulled a private image using <code>imagePullSecrets: [{name: regcred}]</code>. A second Deployment <code>worker</code> in the same namespace uses the same image with <code>imagePullPolicy: IfNotPresent</code> and no pull Secret on a node that already caches the image and has no node registry credentials. Why does <code>worker</code> fail with <code>ErrImagePull</code> (<code>unauthorized</code>), and how do you fix it?</summary>

On Kubernetes {{exam-version cka}}, `KubeletEnsureSecretPulledImages` (Beta and on by default since 1.35) checks credentials even for cached images that the kubelet pulled with credentials. Because `worker` provides no credentials that previously pulled the image, `IfNotPresent` makes the kubelet re-pull from the registry, which rejects the anonymous pull. (With `imagePullPolicy: Never`, it would fail with `ErrImageNeverPull` instead.) Fix it by adding `regcred` to the `worker` Deployment's Pod template (which triggers a rollout), or by updating the ServiceAccount's `imagePullSecrets` with `--type=json` (create the list if absent, or append with `/imagePullSecrets/-` if already present), verifying the updated ServiceAccount, and then recreating the failing Pods. <!-- exam-version-literal: historical 1.35 -->

</details>

## Hands-On Exercise: Application Failure Scenarios

Exercise scenario: you will create a disposable Kubernetes 1.37 `kind` cluster for this run, diagnose and fix four deliberately broken application workloads across two fresh namespaces (`app-debug-lab` and `cka52-rollout`), run seven live practice drills, and remove the cluster cleanly at the end. <!-- exam-version-literal: example 1.37 -->

Every Kubernetes API command in this exercise runs through one helper function, `cka52`, which disables [`kuberc`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/) (`KUBERC=off KUBECTL_KUBERC=false`) and targets this run's private kubeconfig, cache directory, and context. If you paste a `cka52` command into another terminal where Setup has not finished, Bash stops and touches nothing on your own clusters or files.

### Setup

**Prerequisites:** Bash 4 or newer, Docker with a running daemon (every `kind` command in this lab selects kind's Docker provider; see [kind Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/#creating-a-cluster)), `kind` v0.33.0 (or newer `v0.33+`), `kubectl` 1.36, 1.37, or 1.38 (within one minor of the Kubernetes 1.37 node image; [version skew policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)), `jq`, and `mktemp`. Use one Bash terminal for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The Setup block checks every required tool, your `kubectl` and `kind` versions, your Docker daemon ID, and existing `kind` cluster names **before** it creates anything. It creates a private directory under `/tmp` (for example `/tmp/cka52-lab.Ab3dE5fG`), stops if that random cluster name already exists, writes the Docker daemon ID to `docker-id`, creates the disposable Kubernetes 1.37 `kind` cluster using the digest pinned in the [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), and only after creation succeeds writes the cluster name and `kube-system` namespace UID to `$CKA52_DIR/created` (the note Cleanup reads). Finally, Setup checks the server version, node readiness, CoreDNS, and both namespaces' `default` ServiceAccounts; only after that last check passes does it set `CKA52_READY=true` to unlock `cka52` for the scenarios. <!-- exam-version-literal: example 1.37 -->

```bash
_cka52_kubectl() {
  [[ -s "${CKA52_DIR:?run Setup first}/kubeconfig" ]] || { echo "Missing lab kubeconfig; run Setup first." >&2; return 1; }
  KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${CKA52_DIR:?run Setup first}/kubeconfig" --cache-dir "${CKA52_DIR:?run Setup first}/cache" --context "kind-${CKA52_CLUSTER:?run Setup first}" "$@"
}
cka52() {
  : "${CKA52_READY:?Setup did not finish; run Cleanup and Setup again}"
  _cka52_kubectl "$@"
}
cka52_must_fail() {  # usage: cka52_must_fail '<expected text>' <command...>
  local out
  if out=$("${@:2}" 2>&1); then
    printf 'UNEXPECTED: command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* || ( $1 == no && $out == *[[:space:]]* ) || ( $1 == no && $out != *no ) ]]; then
    printf 'UNEXPECTED: command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
cka52_setup() {
  local tool minor kind_ver clusters ver
  if [[ -n ${CKA52_DIR:-} || -n ${CKA52_CREATED:-} || -n ${CKA52_READY:-} ]]; then
    echo "An earlier lab run is still recorded in this shell (${CKA52_DIR:-unknown}); run Cleanup first." >&2
    return 1
  fi
  if (( ${BASH_VERSINFO[0]:-0} < 4 )); then
    echo "Bash 4 or newer is required (found ${BASH_VERSION:-unknown})." >&2
    return 1
  fi
  for tool in docker kind kubectl jq mktemp; do
    if ! command -v "$tool" >/dev/null 2>&1; then
      echo "Missing required tool: $tool. Install it and run Setup again." >&2
      return 1
    fi
  done
  minor=$(KUBERC=off KUBECTL_KUBERC=false command kubectl version --client -o json 2>/dev/null | jq -r '.clientVersion.minor // empty' | sed 's/+$//')
  if [[ ! $minor =~ ^[0-9]+$ ]] || (( minor < 36 || minor > 38 )); then
    echo "kubectl client minor '${minor:-unknown}' is outside 1.36-1.38; switch to a supported kubectl and run Setup again." >&2
    return 1
  fi
  if ! kind_ver=$(KIND_EXPERIMENTAL_PROVIDER=docker command kind version 2>/dev/null) ||
     [[ ! $kind_ver =~ ^kind\ v([0-9]+)\.([0-9]+)\. ]] ||
     (( BASH_REMATCH[1] == 0 && BASH_REMATCH[2] < 33 )); then
    echo "kind v0.33.0 or newer is required (found '${kind_ver:-unreadable}'); update kind and run Setup again." >&2
    return 1
  fi
  if [[ $(type -t docker) != file ]]; then
    echo "docker is shadowed by a shell alias or function; use the real docker executable and run Setup again." >&2
    return 1
  fi
  if ! CKA52_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $CKA52_DOCKER_ID ]]; then
    echo "Docker daemon is not answering or returned no ID; start Docker and run Setup again." >&2
    unset CKA52_DOCKER_ID
    return 1
  fi
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker command kind get clusters 2>/dev/null); then
    echo "kind cannot list clusters on Docker; verify Docker access and run Setup again." >&2
    unset CKA52_DOCKER_ID
    return 1
  fi
  CKA52_DIR=$(mktemp -d /tmp/cka52-lab.XXXXXXXX) || { unset CKA52_DOCKER_ID; return 1; }
  CKA52_CLUSTER="cka52-$(printf %s "${CKA52_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')"
  if grep -qx -- "$CKA52_CLUSTER" <<< "$clusters"; then
    rmdir -- "${CKA52_DIR:?run Setup first}" 2>/dev/null || true
    echo "Cluster $CKA52_CLUSTER already exists; nothing changed. Run Setup again for a fresh name." >&2
    unset CKA52_DIR CKA52_CLUSTER CKA52_DOCKER_ID
    return 1
  fi
  if ! { : "${CKA52_DIR:?run Setup first}" "${CKA52_DOCKER_ID:?run Setup first}" && printf '%s\n' "$CKA52_DOCKER_ID" > "$CKA52_DIR/docker-id"; }; then
    rmdir -- "${CKA52_DIR:?run Setup first}" 2>/dev/null || true
    unset CKA52_DIR CKA52_CLUSTER CKA52_DOCKER_ID
    return 1
  fi
  printf 'CKA52_DIR=%s\nCKA52_CLUSTER=%s\nCKA52_DOCKER_ID=%s\n' "$CKA52_DIR" "$CKA52_CLUSTER" "$CKA52_DOCKER_ID"
  KIND_EXPERIMENTAL_PROVIDER=docker command kind create cluster --name "${CKA52_CLUSTER:?run Setup first}" --kubeconfig "${CKA52_DIR:?run Setup first}/kubeconfig" --wait 120s --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  CKA52_CREATED=$CKA52_CLUSTER
  CKA52_UID=$(_cka52_kubectl get namespace kube-system -o jsonpath='{.metadata.uid}') || return 1
  [[ $CKA52_UID =~ ^[0-9a-fA-F-]{36}$ ]] || { echo "Could not read kube-system UID for $CKA52_CLUSTER." >&2; return 1; }
  printf '%s\t%s\n' "$CKA52_CLUSTER" "$CKA52_UID" > "${CKA52_DIR:?run Setup first}/created" || return 1
  ver=$(_cka52_kubectl version -o json) && [[ -n $ver ]] &&
    jq -e '.serverVersion.major == "1" and .serverVersion.minor == "37"' >/dev/null <<< "$ver" &&
    _cka52_kubectl wait --for=condition=Ready node --all --timeout=120s &&
    _cka52_kubectl -n kube-system rollout status deployment/coredns --timeout=120s &&
    _cka52_kubectl create namespace app-debug-lab &&
    _cka52_kubectl create namespace cka52-rollout &&
    _cka52_kubectl -n app-debug-lab wait --for=create serviceaccount/default --timeout=60s &&
    _cka52_kubectl -n cka52-rollout wait --for=create serviceaccount/default --timeout=60s &&
    _cka52_kubectl config set-context "kind-${CKA52_CLUSTER:?run Setup first}" --namespace=app-debug-lab >/dev/null &&
    CKA52_READY=true &&
    printf 'Lab ready: context kind-%s, default namespace app-debug-lab, kube-system UID %s\n' "$CKA52_CLUSTER" "$CKA52_UID"
}
cka52_setup
```

**Recovery if Setup fails:**
- **Missing tool, unsupported `kubectl`/`kind`, stopped Docker, or colliding cluster name:** Setup exits before writing `$CKA52_DIR/docker-id` or keeping any directory or `CKA52_*` variables. Fix the reported prerequisite and run the Setup block again.
- **Earlier run recorded in this shell (including a pre-create interruption before `docker-id` was written):** Run [Cleanup](#cleanup) first (it clears verified empty pre-create directories too without deleting any cluster), then run the Setup block again.
- **Failure during `kind create cluster` (before `$CKA52_DIR/created` is written):** `CKA52_CREATED` and `CKA52_READY` stay unset, so `cka52` blocks scenario commands and Cleanup deletes no cluster. If `kind` reported that nodes already exist for `$CKA52_CLUSTER`, do **not** delete that cluster — run [Cleanup](#cleanup) (which removes only the failed directory) and run Setup again for a fresh name. For any other creation failure (such as Ctrl-C), check `KIND_EXPERIMENTAL_PROVIDER=docker command kind get clusters` on the same Docker daemon (`$CKA52_DOCKER_ID`): if `$CKA52_CLUSTER` is not listed, run [Cleanup](#cleanup) (which also clears any `kubeconfig.lock`) and run Setup again; if that partial cluster is listed, delete it by its exact name with `--kubeconfig` pointing at `$CKA52_DIR/kubeconfig`, then run [Cleanup](#cleanup) and Setup again.
- **Failure after `$CKA52_DIR/created` is written (for example, during CoreDNS wait or namespace setup):** `CKA52_READY` stays unset. Run [Cleanup](#cleanup) (which verifies the `kube-system` UID, deletes the cluster, and removes `$CKA52_DIR`), then run the Setup block again.

### Scenario 1: CrashLoopBackOff

Start the broken workload. This command creates `crash-app` in `app-debug-lab` and waits until the first container instance exits with code `1` and Kubernetes records that exit in `lastState.terminated.exitCode` (the 5-second pause lets the runtime flush `Starting...` and gives you a window to inspect `--previous` logs while the restarted container is running).

```bash
cat <<'EOF' | cka52 apply -f - &&
apiVersion: v1
kind: Pod
metadata:
  name: crash-app
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ['sh', '-c', 'echo "Starting..."; sleep 5; exit 1']
EOF
cka52 wait --for=jsonpath='{.status.containerStatuses[0].lastState.terminated.exitCode}'=1 pod/crash-app --timeout=90s &&
cka52 get pod crash-app
```

Observed output on Kubernetes v1.37.0: `pod/crash-app created`, `pod/crash-app condition met`, and `crash-app` showing `RESTARTS 1` (status `Running` during the 5-second window, or `Error`/`CrashLoopBackOff` once it exits again). <!-- exam-version-literal: example 1.37 -->

**Goal:** Confirm why `crash-app` exits and what exit code it returns. Leave `crash-app` intact for comparison, and create a separate Pod named `crash-app-fixed` (container `app`, image `busybox:1.36`) that prints `Starting...` and stays `Running` and `Ready` with zero restarts.

<details>
<summary>Hint</summary>

Check both `state.terminated` and `lastState.terminated` on `crash-app`, because the first exit can appear in `state.terminated` before `lastState.terminated` is populated. Once `restartCount` is at least `1`, read `cka52 logs crash-app -c app --previous` (or plain `cka52 logs crash-app -c app` if `STATUS` is currently `Error` and `state.terminated` is active). In `crash-app-fixed`, replace `exit 1` with a foreground command that stays alive, such as `sleep 3600`.

</details>

<details>
<summary>Solution</summary>

```bash
# Inspect Events, current/last termination state, and logs from the crashed container
# If state.terminated is active (STATUS=Error), plain logs reads the just-exited container;
# while Running or in CrashLoopBackOff, --previous reads lastState.terminated.
cka52 describe pod crash-app --show-events=true | grep -A 8 -E 'State:|Last State:|Events:' &&
cka52 get pod crash-app -o jsonpath='restarts={.status.containerStatuses[0].restartCount} state={.status.containerStatuses[0].state.terminated.exitCode} last={.status.containerStatuses[0].lastState.terminated.exitCode}{"\n"}' &&
{ if [[ -n $(cka52 get pod crash-app -o jsonpath='{.status.containerStatuses[0].state.terminated.reason}') ]]; then
  cka52 logs crash-app -c app
else
  cka52 logs crash-app -c app --previous
fi; } &&
cat <<'EOF' | cka52 apply -f - &&
apiVersion: v1
kind: Pod
metadata:
  name: crash-app-fixed
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ['sh', '-c', 'echo "Starting..."; sleep 3600']
EOF
cka52 wait --for=condition=Ready pod/crash-app-fixed --timeout=90s &&
cka52 get pod crash-app crash-app-fixed
```

</details>

**Check your work:** Run these three commands to inspect both Pods, check `crash-app-fixed`'s logs, and confirm `crash-app-fixed` stays Ready with `0` restarts past the broken Pod's 5-second crash window.

```bash
cka52 get pod crash-app crash-app-fixed -o custom-columns='NAME:.metadata.name,IMAGE:.spec.containers[0].image,READY:.status.conditions[?(@.type=="Ready")].status,RESTARTS:.status.containerStatuses[0].restartCount,STATE_EXIT:.status.containerStatuses[0].state.terminated.exitCode,LAST_EXIT:.status.containerStatuses[0].lastState.terminated.exitCode'
cka52 logs crash-app-fixed -c app
sleep 8 && cka52 get pod crash-app-fixed -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,RESTARTS:.status.containerStatuses[0].restartCount'
```

Expected output of a right solution on Kubernetes v1.37.0 (column values for `crash-app` show `RESTARTS >= 1` and `1` in `STATE_EXIT` or `LAST_EXIT`; `crash-app-fixed` prints `Starting...` and still shows `True` and `0` after 8 seconds): <!-- exam-version-literal: example 1.37 -->

> `NAME              IMAGE          READY   RESTARTS   STATE_EXIT   LAST_EXIT`
> `crash-app         busybox:1.36   False   2          1            1`
> `crash-app-fixed   busybox:1.36   True    0          <none>       <none>`
> `Starting...`
> `NAME              READY   RESTARTS`
> `crash-app-fixed   True    0`

A wrong solution omits `crash-app-fixed` (or deleted `crash-app`), shows `READY` as `False` or `RESTARTS` above `0` on `crash-app-fixed` (immediately or after 8 seconds), uses another image, or prints logs other than `Starting...`.

### Scenario 2: Missing ConfigMap

Start the broken workload. This command creates `config-app` mounting ConfigMap `app-settings` at `/etc/app` and waits for the kubelet's `FailedMount` Event on this Pod's UID naming `app-settings`.

```bash
cat <<'EOF' | cka52 apply -f - &&
apiVersion: v1
kind: Pod
metadata:
  name: config-app
spec:
  containers:
  - name: app
    image: nginx:1.30
    volumeMounts:
    - name: config
      mountPath: /etc/app
  volumes:
  - name: config
    configMap:
      name: app-settings
EOF
pod_uid=$(cka52 get pod config-app -o jsonpath='{.metadata.uid}') && [[ -n $pod_uid ]] &&
{ deadline=$((SECONDS + 90)); while (( SECONDS < deadline )); do
  cka52 get events --field-selector "involvedObject.uid=$pod_uid,reason=FailedMount" -o jsonpath='{.items[*].message}' 2>/dev/null | grep -q 'app-settings' && break
  sleep 2
done; cka52 get events --field-selector "involvedObject.uid=$pod_uid,reason=FailedMount" -o jsonpath='{.items[*].message}' | grep -q 'app-settings'; } &&
cka52 get pod config-app
```

Observed output on Kubernetes v1.37.0: `config-app` stays `0/1 ContainerCreating`, and `describe pod config-app` shows `Warning FailedMount ... MountVolume.SetUp failed for volume "config" : configmap "app-settings" not found`. <!-- exam-version-literal: example 1.37 -->

**Goal:** Identify the missing dependency from `config-app`'s Events, create the named ConfigMap in `app-debug-lab` with at least one key (`data` or `binaryData`), and wait until `config-app` is Ready with the ConfigMap mounted under `/etc/app`.

<details>
<summary>Hint</summary>

Run `cka52 describe pod config-app --show-events=true` and read the `FailedMount` Event. Create ConfigMap `app-settings` in `app-debug-lab` with `cka52 create configmap app-settings --from-literal=key=value`.

</details>

<details>
<summary>Solution</summary>

```bash
# Diagnose the FailedMount Event, create the missing ConfigMap, and wait for Ready
cka52 describe pod config-app --show-events=true | sed -n '/^Events:/,$p' &&
cka52 create configmap app-settings --from-literal=key=value &&
cka52 wait --for=condition=Ready pod/config-app --timeout=90s &&
cka52 get pod config-app
```

</details>

**Check your work:** Run these three commands to inspect the ConfigMap (`data` or `binaryData`), the Pod, and the mounted directory.

```bash
cka52 get configmap app-settings -o jsonpath='{.metadata.name}: data={.data} binaryData={.binaryData}{"\n"}'
cka52 get pod config-app -o custom-columns='NAME:.metadata.name,STATUS:.status.phase,READY:.status.conditions[?(@.type=="Ready")].status'
cka52 exec config-app -c app -- ls /etc/app
```

Expected output of a right solution on Kubernetes v1.37.0 (a non-empty `data` or `binaryData` entry in `app-settings`, `config-app` `Running` with `READY=True`, and at least one mounted key file under `/etc/app`): <!-- exam-version-literal: example 1.37 -->

> `app-settings: data={"key":"value"} binaryData=`
> `NAME         STATUS    READY`
> `config-app   Running   True`
> `key`

A wrong solution fails to find `app-settings`, prints empty `data` and `binaryData` with an empty `/etc/app` listing, or leaves `config-app` in `Pending` with `READY` as `False`.

### Scenario 3: Failed Deployment Rollout

This scenario runs in its own namespace, `cka52-rollout`. First, deploy a healthy two-replica baseline (`nginx:1.30`) with the default progress deadline so a cold image pull cannot time out early; once the baseline is ready, shorten `progressDeadlineSeconds` to `30`, update the image to a nonexistent tag (`nginx:tag-does-not-exist`), and wait for the Deployment controller to report `ProgressDeadlineExceeded`.

```bash
cat <<'EOF' | cka52 -n cka52-rollout apply -f - &&
apiVersion: apps/v1
kind: Deployment
metadata:
  name: image-rollout
spec:
  replicas: 2
  selector:
    matchLabels:
      app: image-rollout
  template:
    metadata:
      labels:
        app: image-rollout
    spec:
      containers:
      - name: app
        image: nginx:1.30
EOF
cka52 -n cka52-rollout rollout status deployment/image-rollout --timeout=120s &&
cka52 -n cka52-rollout get deployment image-rollout &&
cka52 -n cka52-rollout patch deployment image-rollout -p '{"spec":{"progressDeadlineSeconds":30}}' &&
cka52 -n cka52-rollout set image deployment/image-rollout app=nginx:tag-does-not-exist &&
cka52_must_fail 'exceeded its progress deadline' cka52 -n cka52-rollout rollout status deployment/image-rollout --timeout=90s
```

Observed output on Kubernetes v1.37.0: `Failed as expected: Waiting for deployment "image-rollout" rollout to finish: 1 out of 2 new replicas have been updated...` followed by `error: deployment "image-rollout" exceeded its progress deadline`. During rollback, `kubectl` 1.37 prints `Warning: resource deployments/image-rollout was previously managed with 'kubectl apply'...` followed by `deployment.apps/image-rollout rolled back`. <!-- exam-version-literal: example 1.37 -->

`cka52_must_fail` prints `UNEXPECTED:` in two cases: either the rollout succeeded when it should have stalled, or `kubectl rollout status` exited with a different error (such as the 90-second client timeout firing before the controller marked `ProgressDeadlineExceeded`, or an API error). Stop and inspect `cka52 -n cka52-rollout describe deployment image-rollout` if you see `UNEXPECTED:`.

**Goal:** Find the active ReplicaSet by matching the Deployment's controller owner UID and `deployment.kubernetes.io/revision`, confirm the image-pull failure on its Pod **before** rolling back, then restore `image-rollout` in `cka52-rollout` to two ready, updated replicas serving nginx over HTTP.

<details>
<summary>Hint</summary>

Read `cka52 -n cka52-rollout describe deployment image-rollout --show-events=true` to see `ProgressDeadlineExceeded` and `NewReplicaSet`. Describe the failing Pod first (rollback deletes it), then run `cka52 -n cka52-rollout rollout undo deployment/image-rollout` (or set the image back to `nginx:1.30`) and wait for `rollout status`.

</details>

<details>
<summary>Solution</summary>

```bash
# 1. Inspect Deployment conditions and find the active ReplicaSet by controller owner UID and revision
cka52 -n cka52-rollout describe deployment image-rollout --show-events=true | grep -A 10 -E 'Conditions:|NewReplicaSet:' &&
dep_uid=$(cka52 -n cka52-rollout get deployment image-rollout -o jsonpath='{.metadata.uid}') &&
rev=$(cka52 -n cka52-rollout get deployment image-rollout -o jsonpath='{.metadata.annotations.deployment\.kubernetes\.io/revision}') &&
[[ -n $dep_uid && -n $rev ]] &&
rs_json=$(cka52 -n cka52-rollout get rs -o json) && [[ -n $rs_json ]] &&
IFS=$'\t' read -r active_rs active_rs_uid < <(jq -r --arg uid "$dep_uid" --arg rev "$rev" '.items[] | select(.metadata.annotations["deployment.kubernetes.io/revision"] == $rev and any(.metadata.ownerReferences[]?; .controller == true and .uid == $uid)) | "\(.metadata.name)\t\(.metadata.uid)"' <<< "$rs_json") &&
[[ -n $active_rs && -n $active_rs_uid ]] &&
printf 'Active revision %s -> ReplicaSet %s\n' "$rev" "$active_rs" &&
# 2. Inspect the failing Pod's Events BEFORE rolling back (select Pod by ReplicaSet controller UID)
pods_json=$(cka52 -n cka52-rollout get pods -o json) && [[ -n $pods_json ]] &&
failing_pod=$(jq -r --arg rs_uid "$active_rs_uid" '.items[] | select(any(.metadata.ownerReferences[]?; .controller == true and .uid == $rs_uid)) | .metadata.name' <<< "$pods_json" | head -n 1) &&
[[ -n $failing_pod ]] &&
cka52 -n cka52-rollout describe pod "$failing_pod" --show-events=true | sed -n '/^Events:/,$p' &&
# 3. Roll back to the previous revision and wait for completion
# Note: kubectl 1.36+ prints a warning about last-applied-configuration because the baseline used apply.
cka52 -n cka52-rollout rollout undo deployment/image-rollout &&
cka52 -n cka52-rollout rollout status deployment/image-rollout --timeout=90s &&
cka52 -n cka52-rollout get deployment image-rollout
```

</details>

**Check your work:** Run these three commands to inspect rollout status, Deployment replica/generation fields, and a live HTTP response from nginx.

```bash
cka52 -n cka52-rollout rollout status deployment/image-rollout --timeout=30s
cka52 -n cka52-rollout get deployment image-rollout -o custom-columns='NAME:.metadata.name,IMAGE:.spec.template.spec.containers[0].image,DESIRED:.spec.replicas,TOTAL:.status.replicas,READY:.status.readyReplicas,UPDATED:.status.updatedReplicas,AVAILABLE:.status.availableReplicas,GEN:.metadata.generation,OBS_GEN:.status.observedGeneration,PROG_REASON:.status.conditions[?(@.type=="Progressing")].reason'
cka52 -n cka52-rollout exec deploy/image-rollout -- curl -sf http://127.0.0.1/ | grep -o 'Welcome to nginx!'
```

Expected output of a right solution on Kubernetes v1.37.0 (`successfully rolled out`, a working `nginx:` image, `2` for `DESIRED`/`TOTAL`/`READY`/`UPDATED`/`AVAILABLE`, matching `GEN` and `OBS_GEN`, `NewReplicaSetAvailable`, and `Welcome to nginx!`): <!-- exam-version-literal: example 1.37 -->

> `deployment "image-rollout" successfully rolled out`
> `NAME            IMAGE        DESIRED   TOTAL   READY   UPDATED   AVAILABLE   GEN   OBS_GEN   PROG_REASON`
> `image-rollout   nginx:1.30   2         2       2       2         2           4     4         NewReplicaSetAvailable`
> `Welcome to nginx!`

A wrong solution fails `rollout status` (or shows `PROG_REASON` as `ProgressDeadlineExceeded`), runs a non-nginx or bad image, reports counts other than `2` for `DESIRED`/`TOTAL`/`READY`/`UPDATED`/`AVAILABLE`, leaves `OBS_GEN` behind `GEN`, or fails the nginx HTTP check.

### Scenario 4: Resource Constraint (`OOMKilled`)

Start the memory-constrained Pod `oom-app` in `app-debug-lab`. It runs the official [Python](https://github.com/docker-library/official-images/blob/master/library/python) image `python:3.12.14-alpine3.24` and attempts to allocate a 500 MiB [`bytearray`](https://docs.python.org/3.12/library/functions.html#func-bytearray), write one byte per 4 KiB page so Linux backs the memory in RAM, print `allocated=524288000`, and sleep. Because `oom-app`'s memory limit is `100Mi`, the kernel OOM killer terminates it before the print and sleep (which succeed only in the higher-limit comparison Pod). Because `oom-app` (`100Mi`) and `oom-app-fixed` (`600Mi`) stay in the namespace together, the scheduler accounts for `700Mi` in their combined memory requests plus ~500 MiB of live RAM on top of the other lab Pods — check available node memory if your Docker VM is tight. The command waits until Kubernetes explicitly records termination reason `OOMKilled`.

```bash
cat <<'EOF' | cka52 apply -f - &&
apiVersion: v1
kind: Pod
metadata:
  name: oom-app
spec:
  containers:
  - name: app
    image: python:3.12.14-alpine3.24
    command: ["python", "-c"]
    args:
    - |
      import time
      allocation = bytearray(500 * 1024 * 1024)
      for offset in range(0, len(allocation), 4096):
          allocation[offset] = 1
      print("allocated=524288000", flush=True)
      time.sleep(3600)
    resources:
      requests:
        memory: "100Mi"
      limits:
        memory: "100Mi"
EOF
{ deadline=$((SECONDS + 120)); while (( SECONDS < deadline )); do
  cka52 get pod oom-app -o jsonpath='{.status.containerStatuses[0].state.terminated.reason} {.status.containerStatuses[0].lastState.terminated.reason}' 2>/dev/null | grep -qw OOMKilled && break
  sleep 2
done; cka52 get pod oom-app -o jsonpath='{.status.containerStatuses[0].state.terminated.reason} {.status.containerStatuses[0].lastState.terminated.reason}' | grep -qw OOMKilled; } &&
cka52 get pod oom-app
```

Observed output on Kubernetes v1.37.0: `oom-app` terminates with `OOMKilled:137` (in `lastState.terminated` or `state.terminated`). <!-- exam-version-literal: example 1.37 -->

**Goal:** Confirm that `oom-app` terminated with reason `OOMKilled` and exit code `137` on the same termination record, keep `oom-app` for comparison, and create a separate Pod named `oom-app-fixed` running the same Python workload with a memory request and limit of `600Mi` so it prints `allocated=524288000` and stays Ready with zero restarts.

<details>
<summary>Hint</summary>

Verify `OOMKilled` in `state.terminated.reason` or `lastState.terminated.reason` on `oom-app`. Copy the Pod manifest to `oom-app-fixed` and change both `requests.memory` and `limits.memory` to `"600Mi"`.

</details>

<details>
<summary>Solution</summary>

```bash
# Confirm OOMKilled reason and exit code 137 on oom-app, then create the 600Mi comparison Pod
cka52 get pod oom-app -o jsonpath='state={.status.containerStatuses[0].state.terminated.reason}:{.status.containerStatuses[0].state.terminated.exitCode} last={.status.containerStatuses[0].lastState.terminated.reason}:{.status.containerStatuses[0].lastState.terminated.exitCode}{"\n"}' &&
cat <<'EOF' | cka52 apply -f - &&
apiVersion: v1
kind: Pod
metadata:
  name: oom-app-fixed
spec:
  containers:
  - name: app
    image: python:3.12.14-alpine3.24
    command: ["python", "-c"]
    args:
    - |
      import time
      allocation = bytearray(500 * 1024 * 1024)
      for offset in range(0, len(allocation), 4096):
          allocation[offset] = 1
      print("allocated=524288000", flush=True)
      time.sleep(3600)
    resources:
      requests:
        memory: "600Mi"
      limits:
        memory: "600Mi"
EOF
cka52 wait --for=condition=Ready pod/oom-app-fixed --timeout=90s &&
{ deadline=$((SECONDS + 60)); while (( SECONDS < deadline )); do
  cka52 logs oom-app-fixed -c app 2>/dev/null | grep -Fxq 'allocated=524288000' && break
  sleep 2
done; cka52 logs oom-app-fixed -c app | grep -Fx 'allocated=524288000'; }
```

</details>

**Check your work:** Run these three commands to verify `oom-app` shows `OOMKilled` with exit code `137` on the same termination record, `oom-app-fixed` runs the Python image with `600Mi` request and limit and logs `allocated=524288000`, and its `READY`, `RESTARTS`, and `STARTED` timestamp stay identical after 15 seconds.

```bash
cka52 get pod oom-app oom-app-fixed -o custom-columns='NAME:.metadata.name,IMAGE:.spec.containers[0].image,MEM_REQ:.spec.containers[0].resources.requests.memory,MEM_LIM:.spec.containers[0].resources.limits.memory,READY:.status.conditions[?(@.type=="Ready")].status,RESTARTS:.status.containerStatuses[0].restartCount,STATE:.status.containerStatuses[0].state.terminated.reason,STATE_EXIT:.status.containerStatuses[0].state.terminated.exitCode,LAST:.status.containerStatuses[0].lastState.terminated.reason,LAST_EXIT:.status.containerStatuses[0].lastState.terminated.exitCode,STARTED:.status.containerStatuses[0].state.running.startedAt'
cka52 logs oom-app-fixed -c app
sleep 15 && cka52 get pod oom-app-fixed -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,RESTARTS:.status.containerStatuses[0].restartCount,STARTED:.status.containerStatuses[0].state.running.startedAt'
```

Expected output of a right solution on Kubernetes v1.37.0 (`oom-app` with `OOMKilled` and `137` on the same `STATE` or `LAST` record, `oom-app-fixed` with `python:3.12.14-alpine3.24`, `600Mi` request and limit, `READY=True`, `RESTARTS=0`, `allocated=524288000`, and the same `STARTED` timestamp 15 seconds later): <!-- exam-version-literal: example 1.37 -->

> `NAME            IMAGE                       MEM_REQ   MEM_LIM   READY   RESTARTS   STATE       STATE_EXIT   LAST        LAST_EXIT   STARTED`
> `oom-app         python:3.12.14-alpine3.24   100Mi     100Mi     False   3          OOMKilled   137          OOMKilled   137         <none>`
> `oom-app-fixed   python:3.12.14-alpine3.24   600Mi     600Mi     True    0          <none>      <none>       <none>      <none>      2027-01-02T05:30:55Z`
> `allocated=524288000`
> `NAME            READY   RESTARTS   STARTED`
> `oom-app-fixed   True    0          2027-01-02T05:30:55Z`

A wrong solution deletes `oom-app`, omits either the `600Mi` request or `600Mi` limit or the Python image on `oom-app-fixed`, prints empty or different logs instead of `allocated=524288000`, or shows `RESTARTS` above `0` or a changed `STARTED` timestamp after 15 seconds.

### Practice Drills

Run these short drills on the same lab cluster before [Cleanup](#cleanup). Every drill exercises a command pattern from the lesson against live objects in your practice cluster.

#### Drill 1: List Restarting Containers (Init and App) Across All Namespaces

```bash
cka52 get pods -A -o json | jq -r '.items[] | (.metadata.namespace + "\t" + .metadata.name) as $pod | ((.status.initContainerStatuses // []) + (.status.containerStatuses // []))[] | select(.restartCount > 0) | "\($pod)\t\(.name)\trestarts=\(.restartCount)"'
```

#### Drill 2: Read Previous Logs and Both Terminated States

If `crash-app` is currently `Running` or waiting in `CrashLoopBackOff`, `--previous` reads the last terminated container; if `STATUS` is `Error` (`state.terminated` is active), plain `logs` reads that just-exited container (whereas `--previous` can report `unable to retrieve container logs` once the runtime removes the older container).

```bash
cka52 get pod crash-app -o jsonpath='state={.status.containerStatuses[0].state.terminated.reason}:{.status.containerStatuses[0].state.terminated.exitCode} last={.status.containerStatuses[0].lastState.terminated.reason}:{.status.containerStatuses[0].lastState.terminated.exitCode}{"\n"}'
if [[ -n $(cka52 get pod crash-app -o jsonpath='{.status.containerStatuses[0].state.terminated.reason}') ]]; then cka52 logs crash-app -c app --tail=20; else cka52 logs crash-app -c app --previous --tail=20; fi
```

#### Drill 3: Find the Active ReplicaSet by Controller Owner UID and Revision Annotation

```bash
dep_uid=$(cka52 -n cka52-rollout get deployment image-rollout -o jsonpath='{.metadata.uid}') &&
rev=$(cka52 -n cka52-rollout get deployment image-rollout -o jsonpath='{.metadata.annotations.deployment\.kubernetes\.io/revision}') &&
rs_json=$(cka52 -n cka52-rollout get rs -o json) && [[ -n $dep_uid && -n $rev && -n $rs_json ]] &&
jq -r --arg uid "$dep_uid" --arg rev "$rev" '.items[] | select(.metadata.annotations["deployment.kubernetes.io/revision"] == $rev and any(.metadata.ownerReferences[]?; .controller == true and .uid == $uid)) | "\(.metadata.name)\tready=\(.status.readyReplicas // 0)"' <<< "$rs_json"
```

#### Drill 4: Patch a ConfigMap Without Deleting Existing Keys

```bash
cka52 patch configmap app-settings -p '{"data":{"extra-key":"added"}}' &&
cka52 get configmap app-settings -o jsonpath='{.data}{"\n"}'
```

#### Drill 5: Inspect Mounted ConfigMap Files and Environment Variable Names

```bash
cka52 exec config-app -c app -- sh -c 'ls -1 /etc/app && env | cut -d= -f1 | sort | head -n 5'
```

#### Drill 6: Inspect Startup, Liveness, and Readiness Probes on a Multi-Container Pod

```bash
cat <<'EOF' | cka52 create -f - &&
apiVersion: v1
kind: Pod
metadata:
  name: probe-drill
spec:
  containers:
  - name: app
    image: nginx:1.30
    startupProbe:
      httpGet:
        path: /
        port: 80
      periodSeconds: 5
      failureThreshold: 12
    readinessProbe:
      httpGet:
        path: /
        port: 80
      periodSeconds: 5
    livenessProbe:
      httpGet:
        path: /
        port: 80
      periodSeconds: 10
  - name: sidecar
    image: busybox:1.36
    command: ['sh', '-c', 'echo "sidecar-ready"; sleep 3600']
EOF
cka52 wait --for=condition=Ready pod/probe-drill --timeout=90s &&
cka52 get pod probe-drill -o yaml | grep -A 5 -E 'startupProbe|livenessProbe|readinessProbe' &&
cka52 logs probe-drill -c sidecar &&
cka52 delete pod probe-drill --timeout=60s
```

#### Drill 7: Preview Changes Safely With `--dry-run=client`

Note that `kubectl set image` produces no output when the requested image already matches the Deployment's current image, so this command chooses a different preview tag automatically without modifying the cluster.

```bash
current_img=$(cka52 -n cka52-rollout get deployment image-rollout -o jsonpath='{.spec.template.spec.containers[0].image}') &&
preview_img=$([[ $current_img == nginx:1.30-alpine ]] && echo nginx:1.30 || echo nginx:1.30-alpine) &&
cka52 -n cka52-rollout set image deployment/image-rollout "app=$preview_img" --dry-run=client -o yaml | grep 'image:'
cka52 create secret generic demo-secret --from-literal=token=DUMMY_PLACEHOLDER --dry-run=client -o yaml | grep 'name: demo-secret'
```

### Concept Check Cards

#### Card A: Empty application logs during `ContainerCreating` mean the process crashed after startup.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** During `ContainerCreating`, the process has not started yet because the kubelet is still preparing the sandbox, networking, volumes, ConfigMaps, Secrets, or image pulls. Read `kubectl describe pod --show-events=true` and the `PodReadyToStartContainers` condition next.

</details>

#### Card B: A `Running` Pod with many restarts is healthy, and its current logs show the crash.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** Current logs belong to the newest container instance, not the crashed instance that incremented the restart count. Read `kubectl --context CONTEXT -n NAMESPACE logs POD -c CONTAINER --previous` and inspect `lastState.terminated`.

</details>

#### Card C: A missing Secret always leaves the Pod `Running` with empty environment variables.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** Unless the reference sets `optional: true`, Kubernetes blocks startup: a missing required environment reference shows `CreateContainerConfigError`, and a missing required volume mount shows `ContainerCreating` with a `FailedMount` Event. Confirm the Secret exists in the Pod's namespace.

</details>

#### Card D: A ConfigMap that exists, but lacks a key the application reads (and the Pod spec does not name), leaves the Pod stuck in `ContainerCreating`.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** When the Pod spec mounts the whole ConfigMap without naming a required key, the kubelet mounts it and starts the container; the application itself then fails at runtime. A missing ConfigMap or a missing required `configMapKeyRef` key blocks startup before the process runs.

</details>

**Success Criteria:**

- [ ] Created the disposable Kubernetes 1.37 `kind` cluster through Setup, verified the server version and namespaces, and deleted it through Cleanup. <!-- exam-version-literal: example 1.37 -->
- [ ] Confirmed `crash-app` exit code `1`, inspected previous logs, created `crash-app-fixed`, and verified Scenario 1 output.
- [ ] Connected `config-app`'s `FailedMount` Event to `app-settings`, created the ConfigMap in `app-debug-lab`, and verified Scenario 2 output.
- [ ] Found the active ReplicaSet of `image-rollout` by owner and revision, verified the bad-image pull failure before rollback, restored two ready replicas, and verified Scenario 3 output.
- [ ] Confirmed `OOMKilled` on `oom-app`, created `oom-app-fixed` with `600Mi`, observed `allocated=524288000` with matching Ready state and `STARTED` timestamp 15 seconds apart, and verified Scenario 4 output.
- [ ] Completed Drills 1 through 7 and verified clean cluster removal.

### Cleanup

Run Cleanup from the same Setup terminal after finishing the scenarios and drills (or after a failed Setup that already created `CKA52_DIR`). If you copy this block into a new terminal where Setup did not run, it refuses and touches nothing.

Cleanup verifies that `CKA52_DIR` has Setup's `/tmp/cka52-lab.` eight-character random suffix shape, that `CKA52_CLUSTER` matches the directory's suffix, and that Docker still answers from the exact daemon ID recorded in `$CKA52_DIR/docker-id`. Only when Setup's creation note (`$CKA52_DIR/created`) exists does Cleanup compare the live `kube-system` UID against the recorded UID and delete that named cluster through `--kubeconfig "$CKA52_DIR/kubeconfig"` with the Docker provider, then confirm with `kind get clusters` that it is gone. Without `$CKA52_DIR/created`, Cleanup deletes no cluster, says so, and removes only the run directory's files (`cache`, `kubeconfig`, `kubeconfig.lock`, `docker-id`).

```bash
cka52_cleanup() {
  local recorded daemon created_cluster created_uid actual_uid clusters extra deleted=false
  if [[ -z ${CKA52_DIR:-} || -z ${CKA52_CLUSTER:-} ]]; then
    echo 'No active lab run is recorded in this shell; nothing removed.' >&2
    return 1
  fi
  if [[ ! $CKA52_DIR =~ ^/tmp/cka52-lab\.[[:alnum:]]{8}$ ||
        $CKA52_CLUSTER != "cka52-$(printf %s "${CKA52_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$CKA52_DIR and $CKA52_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2
    return 1
  fi
  if [[ ! -s ${CKA52_DIR:?run Setup first}/docker-id ]]; then
    if [[ ! -e ${CKA52_DIR:?run Setup first}/created && ! -e ${CKA52_DIR:?run Setup first}/kubeconfig ]] &&
       extra=$(find "${CKA52_DIR:?run Setup first}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) && [[ -z $extra ]]; then
      rm -f -- "${CKA52_DIR:?run Setup first}/docker-id" && rmdir -- "${CKA52_DIR:?run Setup first}" || return 1
      echo "Removed incomplete pre-create directory $CKA52_DIR (no cluster was created)."
      unset CKA52_DIR CKA52_CLUSTER CKA52_DOCKER_ID CKA52_CREATED CKA52_UID CKA52_READY CKA52_DELETE_SENT
      unset -f _cka52_kubectl cka52 cka52_must_fail cka52_setup
      return 0
    fi
    echo "The daemon record $CKA52_DIR/docker-id is missing or empty; nothing removed." >&2
    return 1
  fi
  if [[ -z ${CKA52_DOCKER_ID:-} ]] || ! recorded=$(<"${CKA52_DIR:?run Setup first}/docker-id") || [[ -z $recorded || $recorded != "$CKA52_DOCKER_ID" ]]; then
    echo "The daemon record $CKA52_DIR/docker-id differs from CKA52_DOCKER_ID; nothing removed." >&2
    return 1
  fi
  if [[ $(type -t docker) != file ]]; then
    echo "docker is shadowed by a shell alias or function; remove the override and run cka52_cleanup again." >&2
    return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run cka52_cleanup again." >&2
    return 1
  fi
  if [[ -f ${CKA52_DIR:?run Setup first}/created ]]; then
    IFS=$'\t' read -r created_cluster created_uid < "${CKA52_DIR:?run Setup first}/created" || return 1
    if [[ $created_cluster != "$CKA52_CLUSTER" || ! $created_uid =~ ^[0-9a-fA-F-]{36}$ ]]; then
      echo "Invalid creation note in $CKA52_DIR/created; nothing deleted." >&2
      return 1
    fi
    if [[ ${CKA52_DELETE_SENT:-} != "$created_cluster" ]]; then
      actual_uid=$(KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${CKA52_DIR:?run Setup first}/kubeconfig" --cache-dir "${CKA52_DIR:?run Setup first}/cache" --context "kind-${created_cluster:?run Setup first}" get namespace kube-system -o jsonpath='{.metadata.uid}' 2>/dev/null) || actual_uid=""
      if [[ $actual_uid != "$created_uid" ]]; then
        echo "Cluster $created_cluster kube-system UID (${actual_uid:-unavailable}) does not match $CKA52_DIR/created ($created_uid); nothing deleted." >&2
        return 1
      fi
    fi
    CKA52_CREATED=$created_cluster
    CKA52_DELETE_SENT=$created_cluster
    KIND_EXPERIMENTAL_PROVIDER=docker command kind delete cluster --name "${CKA52_CREATED:?this lesson created no cluster}" --kubeconfig "${CKA52_DIR:?run Setup first}/kubeconfig" || return 1
    if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker command kind get clusters); then
      echo "Cannot list kind clusters; kept $CKA52_DIR until deletion of $CKA52_CREATED is confirmed." >&2
      return 1
    fi
    if grep -qx -- "$CKA52_CREATED" <<< "$clusters"; then
      echo "kind still lists $CKA52_CREATED; run cka52_cleanup again." >&2
      return 1
    fi
    deleted=true
  else
    echo "No cluster creation note in $CKA52_DIR; no cluster deleted."
  fi
  rm -rf -- "${CKA52_DIR:?run Setup first}/cache" &&
    rm -f -- "${CKA52_DIR:?run Setup first}/kubeconfig" "${CKA52_DIR:?run Setup first}/kubeconfig.lock" "${CKA52_DIR:?run Setup first}/created" &&
    if ! extra=$(find "${CKA52_DIR:?run Setup first}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
      echo "$CKA52_DIR holds unexpected files (${extra:-unreadable}); move them out and run cka52_cleanup again." >&2
      return 1
    fi &&
    { rm -f -- "${CKA52_DIR:?run Setup first}/docker-id" && rmdir -- "${CKA52_DIR:?run Setup first}" || { : "${CKA52_DIR:?run Setup first}" "${recorded:?run Setup first}" && printf '%s\n' "$recorded" > "$CKA52_DIR/docker-id"; false; }; } || return 1
  if [[ $deleted == true ]]; then
    echo "Removed lab cluster $CKA52_CLUSTER and $CKA52_DIR."
  else
    echo "Removed $CKA52_DIR (no cluster was created)."
  fi
  unset CKA52_DIR CKA52_CLUSTER CKA52_DOCKER_ID CKA52_CREATED CKA52_UID CKA52_READY CKA52_DELETE_SENT
  unset -f _cka52_kubectl cka52 cka52_must_fail cka52_setup
}
cka52_cleanup
```

If `kind delete cluster` fails because of a stale lock file (`failed to lock config file`), first confirm no `kind` process is still running and verify `CKA52_DIR` is this run's `/tmp/cka52-lab.*` directory, then remove only the stale lock with `rm -f -- "${CKA52_DIR:?run Setup first}/kubeconfig.lock"` and run `cka52_cleanup` again. If you lose the Bash session, recover in a new one with the `CKA52_DIR=...`, `CKA52_CLUSTER=...`, and `CKA52_DOCKER_ID=...` lines Setup printed (if you no longer have them, list `/tmp/cka52-lab.*`, derive `CKA52_CLUSTER` as `cka52-` plus the directory suffix in lower case, and read the recorded daemon ID with `: "${CKA52_DIR:?set CKA52_DIR first}" && CKA52_DOCKER_ID=$(<"$CKA52_DIR/docker-id")` — never from whatever daemon Docker selects now; skip any directory without `docker-id`), then run the Cleanup block. Cleanup reads `$CKA52_DIR/created` and verifies the `kube-system` UID before deleting; without that note it deletes no cluster. Do this only for a run directory and cluster you know this exercise created.

## Learner Check

In Scenario 4, `oom-app-fixed` reports `Ready=True` right after creation, but its logs do not contain `allocated=524288000` yet. Can you conclude that the 600Mi limit resolved the OOM failure? Explain what else the check verifies and why `oom-app` stays in the namespace until Cleanup.

---

## Sources

Every Kubernetes documentation link below points to the official Kubernetes 1.37 docs (`v1-37.docs.kubernetes.io`) and v1.37.0 source code checked on 2027-01-02. <!-- exam-version-literal: historical 1.37 -->

- [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) — Pod phases (`#pod-phase`), container restarts and backoff (`#container-restarts`, `#configurable-container-restart-delay`), Pod-level vs. sidecar restart policy (`#pod-level-container-restart-policy`), container restart rules and `RestartAllContainers` (`#container-restart-rules`, `#restart-all-containers`), and `PodReadyToStartContainers` (`#pod-ready-to-start-containers`).
- [Init Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/) and [Sidecar Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/) — Sequential init container execution vs. native sidecars (`restartPolicy: Always`).
- [Probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/) — `startupProbe` holding off both `livenessProbe` and `readinessProbe`, `failureThreshold` default `3`, and kubelet HTTP probe targeting (`#http-probes`).
- [Images](https://v1-37.docs.kubernetes.io/docs/concepts/containers/images/) — `ImagePullBackOff` (`#imagepullbackoff`) and `KubeletEnsureSecretPulledImages` / `NeverVerifyPreloadedImages` (`#ensureimagepullcredentialverification`).
- [Configure Service Accounts for Pods](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/#add-imagepullsecrets-to-a-service-account) and [Managing Service Accounts](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-admission-controller) — Attaching `imagePullSecrets` and ServiceAccount admission controller behavior.
- [Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#mounted-configmaps-are-updated-automatically) and [Declarative Management of Kubernetes Objects](https://v1-37.docs.kubernetes.io/docs/tasks/manage-kubernetes-objects/declarative-config/#merge-patch-calculation) — Mounted ConfigMap updates, `subPath` behavior, and `kubectl apply` merge-patch deletion of omitted keys.
- [Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/) and [Jobs](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/job/) — `RollingUpdate` vs. `Recreate`, `ProgressDeadlineExceeded` and no auto-rollback (`#failed-deployment`), and `restartPolicy: Always` requirement for Deployments.
- [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions) — `ready` condition and `publishNotReadyAddresses`.
- [Pod Termination](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/#pod-termination-stop-signals) — Default `SIGTERM` stop signal and custom `STOPSIGNAL`.
- [Resource Management for Pods and Containers](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#pod-level-resource-specification), [Assign Memory Resources](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/assign-memory-resource/#exceed-a-container-s-memory-limit), [Resize Container Resources](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/#limitations), and [Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-out-of-memory-behavior) — Scheduling requests, `OOMKilled`, Pod-level limits, in-place resize QoS limitation, and kernel `oom_score_adj`.
- [Debug Running Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/), [`kubectl exec`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/#options), [Well-Known Labels, Annotations and Taints](https://v1-37.docs.kubernetes.io/docs/reference/labels-annotations-taints/#kubectl-kubernetes-io-default-container), [`kuberc`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/), and [Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl).
- Kubernetes v1.37.0 source and changelogs: [`pkg/features/kube_features.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go), [`staging/src/k8s.io/api/core/v1/types.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/types.go), [`pkg/api/v1/pod/util.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/api/v1/pod/util.go), [`pkg/kubelet/apis/config/v1beta1/defaults.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go), [`pkg/kubelet/kuberuntime/kuberuntime_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_manager.go), [`staging/src/k8s.io/client-go/util/flowcontrol/backoff.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/client-go/util/flowcontrol/backoff.go), [`pkg/kubelet/kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go#L180), [`pkg/scheduler/framework/plugins/tainttoleration/taint_toleration.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/tainttoleration/taint_toleration.go#L133), [`pkg/controller/deployment/sync.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go), [`pkg/controller/deployment/rolling.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/rolling.go), [`staging/src/k8s.io/kubectl/pkg/cmd/describe/describe.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/describe/describe.go), [`staging/src/k8s.io/kubectl/pkg/cmd/logs/logs.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/logs/logs.go), [`staging/src/k8s.io/kubectl/pkg/polymorphichelpers/logsforobject.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/logsforobject.go), [`staging/src/k8s.io/kubectl/pkg/cmd/rollout/rollout_undo.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/rollout/rollout_undo.go), [CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), [CHANGELOG-1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md), and [CHANGELOG-1.38](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md). <!-- exam-version-literal: example 1.37 -->
- [kind Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/#creating-a-cluster) and [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — Docker provider and pinned `kindest/node:v1.37.0` digest.
- [Python `bytearray` documentation](https://docs.python.org/3.12/library/functions.html#func-bytearray) and [Docker Official Images: `python`](https://github.com/docker-library/official-images/blob/master/library/python) — Scenario 4 allocation workload.

## Next Module

Continue to [Module 5.3: Control Plane Failures](../module-5.3-control-plane/) to troubleshoot API server, scheduler, controller manager, and etcd issues.
