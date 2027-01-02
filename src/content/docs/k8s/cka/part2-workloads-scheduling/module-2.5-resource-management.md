---
revision_pending: false
title: "Module 2.5: Resource Management"
slug: k8s/cka/part2-workloads-scheduling/module-2.5-resource-management
sidebar:
  order: 6
lab:
  id: cka-2.5-resource-management
  url: https://killercoda.com/kubedojo/scenario/cka-2.5-resource-management
  duration: "40 min"
  difficulty: intermediate
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` - Critical for production workloads
>
> **Time to Complete**: 35-45 minutes for the reading; allow about 35 minutes more for the hands-on exercise.
>
> **Prerequisites**: [Module 2.1 (Pods)](../module-2.1-pods/), [Module 2.2 (Deployments)](../module-2.2-deployments/)
>
> **Exam environment**: The CKA exam runs Kubernetes {{exam-version cka}}; this lesson and its practice cluster target Kubernetes 1.37. <!-- exam-version-literal: example 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Configure** CPU and memory resource requests and limits, then explain how those values affect scheduling and runtime enforcement.
- **Diagnose** OOMKilled containers, CPU throttling, node-pressure evictions, and Pending pods caused by insufficient allocatable resources.
- **Implement** namespace resource governance with LimitRange defaults, ResourceQuota caps, and checks that prove the controls are working.
- **Design** a resource strategy that balances application reliability, cluster utilization, burst tolerance, and in-place resize of running pods.

---

## Why This Module Matters

Hypothetical scenario: a team deploys a new API into a shared cluster with no resource requests and no namespace quota. The pods start quickly in a quiet namespace, so the manifests look harmless. During the first busy morning, the containers grow until the node runs low on memory. Workloads that reserved memory now compete with pods that reserved nothing, the kubelet starts evicting pods whose usage exceeds their requests, and the outage feels random because the failing service is not the only one missing resource fields.

Resource management turns those surprises into explicit contracts:

- A **request** tells the scheduler how much CPU or memory a pod needs before placement ([Requests and limits](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#requests-and-limits)).
- A **limit** tells the kubelet and container runtime where to enforce a ceiling once the pod starts ([How Pods with resource limits are run](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-limits-are-run)).
- A **LimitRange** supplies default requests and limits and enforces per-container, per-pod, or per-PersistentVolumeClaim (PVC) bounds inside one namespace ([Limit Ranges](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/)).
- A **ResourceQuota** caps total resource use and object counts across a namespace ([Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/)).

Think of a node like a hotel, requests like room reservations, and limits like occupancy rules. The scheduler assigns rooms by reservations, not by counting who happens to be in the lobby right now. Once guests arrive, a memory limit acts like a hard fire-code cap that ends the process if crossed, while a CPU limit acts like a time-share rule that slows a busy guest without killing it.

Connecting each symptom to the component that produced it — admission, scheduler, or kubelet — is what makes both daily operations and the CKA exam straightforward.

## Resource Contracts: Requests, Limits, and Units

Requests and limits sit side by side under `resources`, but they answer different questions ([Requests and limits](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#requests-and-limits)).

The manifest below reserves `100m` of CPU and `128Mi` of memory for scheduling while letting the container burst up to `500m` of CPU and `256Mi` of memory while running. For its CPU and memory fit check, the default scheduler reads only the pod's effective requests, never its limits or live usage — alongside other constraints such as taints, affinity, ports, and volumes ([How Pods with resource requests are scheduled](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-requests-are-scheduled), [default scheduler plugins (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/apis/config/v1/default_plugins.go)). Setting a tiny request makes placement easier, but leaves the pod exposed under node memory pressure because anything used above the request counts as borrowed memory.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: resource-demo
spec:
  containers:
  - name: app
    image: nginx:1.30.8
    resources:
      requests:          # Reserved for scheduling
        memory: "128Mi"
        cpu: "100m"
      limits:            # Enforced while running
        memory: "256Mi"
        cpu: "500m"
```

A request can exist even when you omit the `requests` block. When a container sets a limit for a resource without a matching request, the API server copies that limit into the request as it decodes the pod, **before** any admission plugin runs ([pod defaulting (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go)). A container with `limits: {cpu: 500m, memory: 256Mi}` and no `requests` block is therefore stored with requests of `500m` and `256Mi`, and a LimitRange `defaultRequest` will not override it. Core pod defaulting never does the reverse — it does not copy a request into a limit — though a namespace `LimitRange` can still inject a missing limit at admission ([Unspecified and zero limits](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#unspecified-and-zero-limits)).

**Pause and predict:** Suppose a pod requests `100m` CPU and `128Mi` memory with a `256Mi` memory limit and no CPU limit. Which values govern scheduling, which ceiling can kill the container, and which resource can burst freely when the node is idle?

<details>
<summary>Check your prediction</summary>

The requests (`100m` CPU and `128Mi` memory) govern placement against each node's allocatable capacity. The `256Mi` memory limit is the runtime ceiling that can trigger an `OOMKilled` termination if crossed. CPU has no limit, so the container can burst above `100m` whenever spare CPU time is available on the node.

| Aspect | Requests | Limits |
|--------|----------|--------|
| Purpose | Reservation used for placement | Ceiling enforced while running |
| Read by | Scheduler, quota, eviction ranking | Kubelet and container runtime (Linux cgroups) |
| Unused share | Other pods may use idle capacity | Not applicable |
| Exceeded | Allowed when spare node capacity exists | Memory: kernel OOM kill; CPU: throttling |

Memory is **incompressible**: the kernel cannot pause a process and take back memory it already allocated without killing a process. CPU is **compressible**: the kernel can slice time and delay execution without ending the container.

```text
┌────────────────────────────────────────────────────────────────┐
│                    Requests vs Limits                          │
│                                                                │
│   Memory: 128Mi request, 256Mi limit                           │
│                                                                │
│   0        128Mi      256Mi                  Node Memory       │
│   ├─────────┼──────────┼───────────────────────────────────►   │
│   │Reserved │ Can grow │ OOM kill if exceeded                  │
│                                                                │
│   CPU: 100m request, 500m limit                                │
│                                                                │
│   0       100m       500m                    Node CPU          │
│   ├─────────┼──────────┼───────────────────────────────────►   │
│   │Reserved │Can burst │ Throttled (not killed)                │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

</details>

### CPU and Memory Units

CPU is measured in **CPU units**, where `1` equals one physical or virtual core on the node and `1000m` (millicpu, often called millicores) also equals one core ([CPU resource units](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#meaning-of-cpu)). Dropping or adding `m` changes the quantity by a factor of 1,000. Effective CPU precision is `1m` (write `5m`, not `0.005`).

| Value | Meaning |
|-------|---------|
| `1` | 1 CPU core |
| `1000m` | 1 CPU core, written in millicores |
| `100m` | 0.1 CPU core (100 millicores) |
| `500m` | 0.5 CPU core (500 millicores) |

Memory is measured in **bytes** and accepts binary suffixes (`Ki`, `Mi`, `Gi`, powers of 1,024) and decimal suffixes (`k`, `M`, `G`, powers of 1,000) ([Memory resource units](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#meaning-of-memory)). Case matters: uppercase `M` means megabytes, whereas lowercase `m` means milli (1/1000 of a byte), so `400m` of memory means 0.4 bytes rather than 400 mebibytes. Standardize on `Mi` and `Gi` in your manifests so `M`, `Mi`, and `m` never get mixed up.

| Value | Meaning |
|-------|---------|
| `128Mi` | 128 mebibytes (`128 × 1024²` bytes) |
| `1Gi` | 1 gibibyte (`1024³` bytes) |
| `256M` | 256 megabytes (`256 × 1000²` bytes) |
| `400m` | 0.4 bytes — almost certainly a typo for `400Mi` |

### Multi-Container Pods and Pod-Level Resources

Kubernetes schedules a pod as one unit using its **effective** requests and limits ([Resource requests and limits of Pod and container](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#resource-requests-and-limits-of-pod-and-container)):

- **Container-level aggregate:** Regular **init containers** run one at a time before application containers start, so they contribute only the largest single init container request, not their sum. Native **sidecar containers** (init containers with `restartPolicy: Always`) stay running alongside application containers, so their requests add to the application containers' sum and to every later init container. The effective pod request is the larger of the running-containers sum and the peak init-container phase, plus any **Pod overhead** declared by a `RuntimeClass`.
- **Pod-level resources (`spec.resources`):** Beta and enabled by default in Kubernetes 1.37 (`PodLevelResources`, Beta since 1.34), `spec.resources` lets you set CPU, memory, and hugepages requests and limits directly on the Pod so all containers share one envelope ([Pod-level resource specification](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#pod-level-resource-specification), [Assign Pod-level resources](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/assign-pod-level-resources/)). Each resource set in `spec.resources` replaces the container-level aggregate for scheduling and quota accounting ([resource helpers (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/resource/helpers.go)). <!-- exam-version-literal: historical 1.34 1.37 -->

When reviewing a manifest, check `spec.resources` as well as every entry under `spec.containers` and `spec.initContainers` — checking only the main app container misses sidecars and pod-level budgets.

## Scheduling, Pending Pods, and Node Pressure

The default scheduler does not read live CPU or memory usage ([How Pods with resource requests are scheduled](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-requests-are-scheduled)). It sums the effective requests of pods already assigned to a node and compares that total plus the new pod's request against the node's **Allocatable** resources.

**Allocatable** is the portion of raw **Capacity** available to pods after subtracting reservations for the operating system (`system-reserved`), Kubernetes daemons (`kube-reserved`), and the hard eviction threshold ([Node Allocatable](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/reserve-compute-resources/#node-allocatable)). A 4-CPU node therefore exposes fewer than 4 allocatable cores.

```bash
# Replace NODE_NAME with a node name from: kubectl get nodes
kubectl describe node NODE_NAME | grep -A7 -E '^(Capacity|Allocatable):'
kubectl describe node NODE_NAME | grep -A10 'Allocated resources'
```

If no node has enough remaining allocatable capacity for the pod's requests, the pod stays `Pending`.

```text
┌────────────────────────────────────────────────────────────────┐
│                   Scheduling Decision                          │
│                                                                │
│   Node allocatable memory: 4Gi                                 │
│   Already requested: 3Gi                                       │
│   Still requestable: 1Gi                                       │
│                                                                │
│   Pod A requests 2Gi memory                                    │
│   → Does not fit (2Gi > 1Gi)                                   │
│   → Pod stays Pending (PodScheduled=False)                     │
│                                                                │
│   Pod B requests 500Mi memory                                  │
│   → Fits memory budget (500Mi ≤ 1Gi)                           │
│   → Eligible for this node (subject to other constraints)      │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

Do not assume every `Pending` pod failed scheduling. By definition, [`Pending`](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase) covers **both** waiting to be scheduled (`PodScheduled=False`) **and** waiting on a bound node while pulling images, mounting volumes, or running init containers (`PodScheduled=True`). Check `PodScheduled` first:

```bash
# Replace POD_NAME and NAMESPACE with your target pod
kubectl get pod POD_NAME -n NAMESPACE \
  -o jsonpath='{.status.phase} {.status.conditions[?(@.type=="PodScheduled")].status} {.status.conditions[?(@.type=="PodScheduled")].reason}: {.status.conditions[?(@.type=="PodScheduled")].message}{"\n"}'
```

- **`PodScheduled=False`** (for example `Unschedulable: 0/1 nodes are available: 1 Insufficient memory`): the pod never reached a node, so there are no container logs. Fix inflated requests, free reservations, or add nodes.
- **`PodScheduled=True` while still `Pending`**: the pod is already bound. Inspect pod events and `state.waiting.reason` for image pull, volume mount, or init container issues.

### Node-Pressure Eviction

While scheduling prevents over-booking before placement, **node-pressure eviction** protects a node from pods already bound to it ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)). The kubelet monitors memory, disk, and PID signals and sets node conditions (`MemoryPressure`, `DiskPressure`, `PIDPressure`) when thresholds are crossed.

On Linux nodes, the default **hard eviction thresholds** — which begin eviction immediately with no threshold grace period and a 1-second termination grace override ([eviction_manager.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/eviction_manager.go)) — are ([Hard eviction thresholds](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#hard-eviction-thresholds), [defaults_linux.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/defaults_linux.go)):

- `memory.available<100Mi` (on Windows nodes, `500Mi`)
- `nodefs.available<10%`
- `imagefs.available<15%`
- `nodefs.inodesFree<5%`
- `imagefs.inodesFree<5%`

Watch out when customizing `evictionHard`: by default (`mergeDefaultEvictionSettings: false`), overriding any single threshold sets all unspecified thresholds to `0` unless you either list every threshold you want or set `mergeDefaultEvictionSettings: true` ([Hard eviction thresholds](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#hard-eviction-thresholds), [kubelet defaults (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go)).

When a hard threshold is crossed, the kubelet first reclaims node-level resources such as unused images or dead containers, and then evicts pods to protect the node. Inspect node pressure conditions with:

```bash
# Replace NODE_NAME with a node name from: kubectl get nodes
kubectl get node NODE_NAME \
  -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'
```

## Runtime Enforcement: CPU Throttling and OOMKilled

Once a pod starts on a Linux node, the kubelet passes its resource contract to the container runtime, which programs Linux **control groups (cgroups)** ([About cgroup v2](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cgroups/#cgroup-v2), [How Pods with resource limits are run](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-limits-are-run)). In Kubernetes 1.37, the kubelet sets `failCgroupV1: true` by default and refuses to start on cgroup v1 hosts unless explicitly overridden ([Deprecation of cgroup v1](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cgroups/#deprecation-of-cgroup-v1), [kubelet defaults (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go)). <!-- exam-version-literal: historical 1.37 -->

On cgroup v2 nodes, two files show the exact limits the kernel enforces:

- **CPU limit (`cpu.max`):** The kubelet converts the CPU limit into a **CFS (Completely Fair Scheduler) quota** in microseconds per 100 ms (`100000` µs) period ([kubelet cgroup helpers (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/cm/helpers_linux.go), [kubelet defaults (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go)). A `500m` limit becomes `50000 100000` (50 ms of CPU time per 100 ms across all cores). With no CPU limit, `cpu.max` reads `max 100000`.
- **Memory limit (`memory.max`):** Written in bytes, so `256Mi` becomes `268435456` and an unset limit reads `max`.

**CPU throttling** is easy to miss because average metrics smooth it out. `kubectl top pod` may show low average CPU while a bursty service suffers tail-latency spikes because it burns through its 100 ms quota in the first 20 ms and waits for the next period. A throttled container stays alive with zero restarts. Raising only the CPU request will not stop throttling (only raising or removing the CPU limit does); raising only the CPU limit will not reserve more CPU during scheduling.

**Memory limits** fail loudly. When charged memory in a container cannot be brought under `memory.max` by kernel page reclaim, the kernel's **OOM (Out Of Memory) killer** sends **SIGKILL** (signal 9), and Kubernetes records `reason: OOMKilled` with exit code `137` (`128 + 9`) ([cgroup v2 memory interface](https://www.kernel.org/doc/html/latest/admin-guide/cgroup-v2.html#memory-interface-files)).

Because any `SIGKILL` produces exit code `137`, always confirm `reason: OOMKilled` rather than reading `137` alone:

```bash
# Replace POD_NAME and NAMESPACE with your target pod
kubectl get pod POD_NAME -n NAMESPACE \
  -o jsonpath='{.status.containerStatuses[0].lastState.terminated.reason} {.status.containerStatuses[0].lastState.terminated.exitCode}{"\n"}'
kubectl describe pod POD_NAME -n NAMESPACE | grep -A5 'Last State'
```

An `OOMKilled` container did not always cross its own `memory.max`. When an entire node runs out of memory faster than the kubelet can evict pods, the kernel OOM killer picks a victim by `oom_score_adj`, so even a container with no memory limit can be killed ([Node out of memory behavior](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-out-of-memory-behavior)). Because the kubelet polls cAdvisor periodically, a fast memory spike can trigger a node-wide OOM before `MemoryPressure` flips to `True` ([kubelet may not observe memory pressure right away](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#kubelet-may-not-observe-memory-pressure-right-away)). Seeing `MemoryPressure=False` does not rule out a node-wide OOM; compare container memory usage against its limit and check node events and kernel logs.

Hypothetical scenario: a web container restarts every few minutes with abrupt log endings and `Last State: Terminated, Reason: OOMKilled`. Restarting the Deployment will not fix it — check whether normal traffic needs a higher memory limit (and realistic request) or whether the process has a memory leak that will outgrow any limit.

## Quality of Service Classes and Eviction Behavior

Kubernetes assigns every pod a **Quality of Service (QoS) class** (`status.qosClass`) at creation, and that class never changes for the life of the pod ([Pod Quality of Service Classes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/), [QoS computation (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/helper/qos/qos.go)). Only CPU and memory determine QoS; `ephemeral-storage` does not.

How Kubernetes computes `status.qosClass` depends on whether the pod uses **container-level resources** or **pod-level `spec.resources`** (Beta and on by default in Kubernetes 1.37) ([Guaranteed criteria](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#guaranteed), [Burstable criteria](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#burstable), [BestEffort criteria](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#besteffort), [kubelet QoS policy (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/qos/policy.go)): <!-- exam-version-literal: historical 1.37 -->

| QoS Class | Container-level rule (when `spec.resources` is unset; all app and init containers) | Pod-level rule (when `spec.resources` is set) | Kubelet `oom_score_adj` (`v1.37.0`) |
|-----------|------------------------------------------------------------------------------------|-----------------------------------------------|-------------------------------------|
| **Guaranteed** | Every container has non-zero CPU and memory limits, and each request equals its limit | `spec.resources` has non-zero CPU and memory limits, and each request equals its limit | `-997` (least likely to be OOM-killed) |
| **Burstable** | Does not meet Guaranteed, and at least one container sets a CPU or memory request or limit | Does not meet Guaranteed, and `spec.resources` sets at least one CPU or memory request or limit | `3` to `999` (larger memory request gives a lower score) |
| **BestEffort** | No container sets any CPU or memory request or limit | `spec.resources` sets no CPU or memory request or limit | `1000` (most likely to be OOM-killed) |

Notice two practical rules in that table:

- Without `spec.resources`, **Guaranteed is strict**: every app container and every init container must have matching non-zero CPU and memory requests and limits (omitting `requests` still works when both `limits` are set, because pod defaulting copies limits into requests). Omitting CPU or memory on even one sidecar drops the whole pod to `Burstable`.
- With `spec.resources`, matching non-zero pod-level CPU and memory requests and limits make the pod **Guaranteed** even when individual containers omit resource fields ([QoS computation (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/helper/qos/qos.go)). You will prove this live in the [Challenge](#challenge-pod-level-resources-guaranteed-qos-and-terminal-pods-under-quota).

**How the kubelet ranks pods for node-pressure eviction:** The kubelet does **not** sort eviction candidates by QoS class name ([Pod selection for kubelet eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#pod-selection-for-kubelet-eviction), [kubelet eviction ranking (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go)). Under **memory pressure**, it ranks pods by three keys in order:

1. **Whether usage exceeds requests** — pods using more memory than requested (every BestEffort pod using any memory, plus Burstable pods above their memory request) come first.
2. **Pod Priority** (`PriorityClass`) — lower-priority pods are evicted before higher-priority pods within the same group ([Interactions of Pod priority and QoS](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#interactions-of-pod-priority-and-qos)). DaemonSet pods are not exempt; protect critical DaemonSets with a high `priorityClassName` ([DaemonSets and eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#daemonset)).
3. **Excess over request** — among equal-priority pods in the exceeding group, the pod farthest above its memory request is evicted first.

```text
Node memory pressure: kubelet eviction order (first to last)
1. Pods whose memory usage exceeds their requests
   (BestEffort pods using any memory, and Burstable pods above request)
   → lower Priority first, then largest (usage - request)
2. Pods whose memory usage is at or below their requests
   (Guaranteed pods, and Burstable pods within request)
   → lower Priority first (evicted only if group 1 cannot reclaim enough)
```

Under **disk pressure** (`nodefs` or `imagefs`), QoS classes do not apply because QoS ignores `ephemeral-storage`; the kubelet instead compares usage against `ephemeral-storage` requests, then priority, then excess usage ([Pod selection for kubelet eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#pod-selection-for-kubelet-eviction)).

**Pause and predict:** A pod sets container requests of `100m` CPU and `128Mi` memory, a `256Mi` memory limit, no CPU limit, and no `spec.resources`. What QoS class does Kubernetes assign, and what happens if the container allocates and touches `300Mi` of memory?

<details>
<summary>Check your prediction</summary>

The pod is `Burstable` because it has no CPU limit and its memory request (`128Mi`) does not equal its limit (`256Mi`). If it tries to hold `300Mi` in memory, it crosses its `256Mi` `memory.max` ceiling and the kernel OOM-kills it regardless of QoS class — even a `Guaranteed` pod is OOM-killed when it exceeds its own memory limit.

</details>

## Namespace Governance with LimitRanges and ResourceQuotas

Per-pod manifests alone cannot govern a shared cluster where multiple teams deploy independently. Namespace policy pairs **LimitRange** (per-object defaults and bounds) with **ResourceQuota** (aggregate namespace budgets).

### LimitRange: Admission-Time Defaults and Guardrails

A **LimitRange** is enforced by the `LimitRanger` admission plugin inside the API server before objects are stored ([Limit Ranges](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/), [Admission Controllers](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#limitranger)).

- **Defaulting:** `default` fills missing limits and `defaultRequest` fills missing requests. Remember that pod defaulting copies a container's limit into its missing request *before* admission runs, so `defaultRequest` applies only when neither a request nor a limit was set for that resource ([pod defaulting (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go)). `LimitRanger` records what it injected in the pod annotation `kubernetes.io/limit-ranger` ([LimitRanger (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/limitranger/admission.go)).
- **Ordering:** `LimitRanger` runs **before** `ResourceQuota` in the admission chain ([admission plugin order (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/options/plugins.go)), so defaults are already filled in when quota admission checks a new pod.
- **Validation & lifecycle:** `LimitRanger` validates new pods and in-place `resize` requests, never already-running pods retroactively. If a developer writes `requests.memory: 512Mi` with no limit and the LimitRange injects `default.memory: 256Mi`, the resulting pod fails validation because `request > limit` ([LimitRange and admission checks](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/#limitrange-and-admission-checks-for-pods)).

| LimitRange `type` | What it checks |
|-------------------|----------------|
| `Container` | Each app and init container individually: `default`, `defaultRequest`, `min`, `max`, `maxLimitRequestRatio` |
| `Pod` | The pod's **effective** spec-based requests and limits (peak sequential init vs. running-containers sum, or `spec.resources` CPU/memory): `min`, `max`, `maxLimitRequestRatio` |
| `PersistentVolumeClaim` | Storage requests on each PVC: `min`, `max` |

Notice why `type: Pod` is not a blind sum of all containers: a pod with two sequential `128Mi` init containers and one `64Mi` app container has an effective memory limit of `128Mi` (not `320Mi`) and passes a `type: Pod` maximum of `200Mi` ([LimitRanger (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/limitranger/admission.go)).

```yaml
apiVersion: v1
kind: LimitRange
metadata:
  name: cpu-memory-limits
  namespace: development
spec:
  limits:
  - type: Container
    default:           # Limits for containers that set none
      cpu: "500m"
      memory: "256Mi"
    defaultRequest:    # Requests for containers that set none
      cpu: "100m"
      memory: "128Mi"
    min:               # Smallest allowed per container
      cpu: "50m"
      memory: "64Mi"
    max:               # Largest allowed per container
      cpu: "1"
      memory: "1Gi"
```

When setting up a fresh namespace, create the namespace and wait for its `default` ServiceAccount (and quota status) before creating pods ([Create a namespace](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/manage-resources/cpu-default-namespace/#create-a-namespace)).

### ResourceQuota: Aggregate Namespace Budgets

A **ResourceQuota** limits total compute consumption and object counts across an entire namespace ([Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/)).

- **Compute keys** (`requests.cpu`, `requests.memory`, `limits.cpu`, `limits.memory`, `hugepages-<size>`, and shorthands `cpu`/`memory` for requests) sum across **non-terminal** pods whose deletion grace period has not expired ([Compute Resource Quota](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/#compute-resource-quota), [pod quota evaluator (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/quota/v1/evaluator/core/pods.go)).
- **`pods` vs `count/pods`:** The `pods` key counts only **non-terminal** pods (phase not `Succeeded` or `Failed`, and not past an expired deletion grace period). To cap **every** Pod object stored in etcd regardless of phase — including completed or failed Job pods — use `count/pods` ([Quota on object count](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/#quota-on-object-count), [pod quota evaluator (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/quota/v1/evaluator/core/pods.go)).
- **Scopes:** `scopes` or `scopeSelector` narrows a quota to matching pods such as `BestEffort`, `NotBestEffort`, `Terminating`, `NotTerminating`, or a specific `PriorityClass` ([Quota scopes](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/#quota-scopes)).

```yaml
apiVersion: v1
kind: ResourceQuota
metadata:
  name: compute-quota
  namespace: development
spec:
  hard:
    requests.cpu: "4"           # Total CPU requests (non-terminal pods)
    requests.memory: "8Gi"      # Total memory requests (non-terminal pods)
    limits.cpu: "8"             # Total CPU limits (non-terminal pods)
    limits.memory: "16Gi"       # Total memory limits (non-terminal pods)
    pods: "10"                  # Maximum non-terminal pods
    count/pods: "20"            # Maximum stored Pod objects in any phase
    persistentvolumeclaims: "5" # Maximum PVCs
```

Quota checks fail at **admission time** (`Forbidden`, printing `exceeded quota:` or `failed quota:`), before the scheduler ever sees the pod. When a quota tracks a compute resource such as `requests.cpu`, every new pod must declare that resource on every container unless a `LimitRange` supplies defaults or pod-level `spec.resources` is set — otherwise admission rejects it with `failed quota: ... must specify requests.cpu`. Always pair a compute `ResourceQuota` with a `LimitRange` in shared namespaces so ordinary manifests get sensible defaults while heavy workloads declare explicit budgets.

## Right-Sizing, Monitoring, and In-Place Resize

Choosing requests and limits starts with measurement, not guesswork. Requests set far below steady usage cause overcommitment and early evictions; requests set far above steady usage leave nodes looking full while mostly idle. Follow a four-step loop:

```text
1. Profile the workload under representative load in a non-production environment.
2. Set requests near steady-state usage plus modest headroom for honest placement.
3. Set limits where runtime failure behavior is acceptable (headroom for bursts, containment for leaks).
4. Re-measure after each change and commit the final values to version control.
```

Use rough starting profiles only as a first measurement baseline, never as fixed production rules:

| Application Type | Starting Request | Starting Limit |
|------------------|------------------|----------------|
| Web server | 100m CPU, 128Mi | 500m CPU, 512Mi |
| Background worker | 200m CPU, 256Mi | 1 CPU, 1Gi |
| Database | 500m CPU, 1Gi | 2 CPU, 4Gi |
| In-memory cache | 100m CPU, 512Mi | 200m CPU, 1Gi |

### Updating Deployments and Reading Metrics

For controller-managed workloads such as a Deployment, [`kubectl set resources`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_resources/) edits the pod template and triggers a rolling update of replacement pods ([Updating a Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#updating-a-deployment)).

:::caution[Always name the target container with `-c`]
If you omit `-c CONTAINER_NAME` on `kubectl set resources`, kubectl rewrites requests and limits on **every** app and init container in the pod template, including sidecars ([`set_resources.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/set/set_resources.go)). Preview with `--dry-run=client` before applying against a live cluster, and commit the change to version control so future deploys do not revert it.
:::

```bash
# Safe local preview (touches no cluster)
kubectl create deployment nginx --image=nginx:1.30.8 --dry-run=client -o yaml |
kubectl set resources --local -f - -o yaml \
  -c nginx \
  --requests=cpu=100m,memory=128Mi \
  --limits=cpu=500m,memory=256Mi
```

For live usage, [`kubectl top`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_top/) queries the Metrics API served by [Metrics Server](https://github.com/kubernetes-sigs/metrics-server) (clusters without Metrics Server, such as a default `kind` cluster, return an error that the Metrics API is unavailable). Pair `kubectl top` (recent usage) with `kubectl describe node` (reservations) and `kubectl describe resourcequota` (namespace budget) instead of trusting any one view alone:

```bash
# Requires Metrics Server; replace NAMESPACE, POD_NAME, and NODE_NAME
kubectl top nodes
kubectl top pods -n NAMESPACE
kubectl top pod POD_NAME -n NAMESPACE --containers
```

### In-Place Pod Resize

**In-place Pod resize** updates CPU and memory requests and limits on a running pod without recreating it by patching the pod's `resize` subresource ([Resize CPU and Memory Resources](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/)). An ordinary edit to `spec.containers[].resources` is still rejected.

Each container's `resizePolicy` controls how the kubelet applies a change ([Container resize policies](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/#container-resize-policies)):

- `NotRequired` (default): update the running container's cgroups without restarting it.
- `RestartContainer`: restart that container to apply the new values (useful for runtimes such as JVMs that size heaps or thread pools only at startup).
- If the pod's `spec.restartPolicy` is `Never`, every container `resizePolicy` must be `NotRequired`; non-sidecar init containers also cannot use `RestartContainer` ([validation.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go)).

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: resize-demo
spec:
  containers:
  - name: app
    image: nginx:1.30.8
    resources:
      requests:
        cpu: 100m
        memory: 128Mi
      limits:
        cpu: 200m
        memory: 256Mi
    resizePolicy:
    - resourceName: cpu
      restartPolicy: NotRequired      # CPU changes apply live
    - resourceName: memory
      restartPolicy: RestartContainer # Memory changes restart this container
```

Send patches through `--subresource resize` and verify the applied result in **`status`**, not `spec` (which records desired values even while a resize is pending or in progress). Use `--dry-run=server` to preview before mutating a live pod:

```bash
# Server-side dry-run preview; replace POD_NAME, NAMESPACE, and CONTAINER_NAME
kubectl patch pod POD_NAME -n NAMESPACE --dry-run=server -o yaml --subresource resize --patch '{
  "spec": {
    "containers": [{
      "name": "CONTAINER_NAME",
      "resources": {
        "requests": {"cpu": "200m", "memory": "256Mi"},
        "limits": {"cpu": "500m", "memory": "512Mi"}
      }
    }]
  }
}'

# Compare desired (spec) vs allocated and applied (status)
kubectl get pod POD_NAME -n NAMESPACE \
  -o jsonpath='{.spec.containers[0].resources}{"\n"}{.status.containerStatuses[0].allocatedResources}{"\n"}{.status.containerStatuses[0].resources}{"\n"}'
```

A resize request goes through two layers of checks ([Limitations](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/#limitations), [Pod resize status](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/#pod-resize-status)):

1. **API server validation and admission:**
   - Only CPU and memory can be resized; requests and limits cannot be removed once set, ephemeral containers cannot be resized, and Windows pods are not supported.
   - The pod's **QoS class cannot change** (`Pod QOS Class may not change as a result of resizing`, [validation.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go)).
   - `LimitRanger` and `ResourceQuota` validate resize requests too.
   - `PodResizeValidator` rejects a resize at admission if the resulting CPU or memory **requests** exceed the node's allocatable capacity, or if the node is not Linux ([PodResizeValidator (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/podresize/admission.go)). Raising only a *limit* above node allocatable is not blocked by that request-vs-allocatable check.
2. **Kubelet actuation:**
   - If the kubelet cannot immediately grant an accepted resize, it sets `PodResizePending` with reason `Deferred` (fits on the node in principle, not right now while other pods hold the capacity; kubelet retries) or `Infeasible` (impossible on this node, such as under a static CPU Manager policy; kubelet will not retry) ([allocation handlers (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/allocation/handlers.go)).
   - While applying an accepted resize, the pod carries `PodResizeInProgress`.
   - When lowering a container's memory limit with `resizePolicy: NotRequired` (or omitted), the kubelet checks current memory usage and leaves the resize `InProgress` rather than forcing an immediate OOM kill ([kuberuntime_manager.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_manager.go)). With `RestartContainer`, the container restarts with the lower limit instead.

For a single running pod during an incident, `--subresource resize` gives immediate relief; for a Deployment, follow up by updating the Deployment's pod template and committing the manifest so future rollouts keep the change.

> **Kubernetes 1.37 feature snapshot** ([feature gates (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go), [Feature Gates Reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/)). <!-- exam-version-literal: example 1.37 -->

| Capability | Field or subresource | Stage in 1.37 <!-- exam-version-literal: example 1.37 --> | Feature gate |
|------------|----------------------|---------------|--------------|
| In-place resize of container CPU and memory | Pod `--subresource resize` | Stable since 1.35, locked on <!-- exam-version-literal: historical 1.35 --> | `InPlacePodVerticalScaling` |
| In-place resize of running non-sidecar init containers | Pod `--subresource resize` | Stable in 1.37, locked on <!-- exam-version-literal: historical 1.37 --> | `InPlacePodVerticalScalingInitContainers` |
| Admission refusal when resized requests exceed node allocatable | `PodResizeValidator` admission plugin | Enabled since 1.36 <!-- exam-version-literal: historical 1.36 --> | none (admission plugin) |
| Pod-level resources (`spec.resources`) and pod-level resize | `spec.resources` / `--subresource resize` | Beta (1.34 / 1.36), on by default <!-- exam-version-literal: historical 1.34 1.36 --> | `PodLevelResources`, `InPlacePodLevelResourcesVerticalScaling` |
| Memory QoS on cgroup v2 (`memory.min`/`low`/`high`) | kubelet `memoryReservationPolicy`, `memoryThrottlingFactor` | Beta in 1.37, on by default (kubelet settings opt-in) <!-- exam-version-literal: historical 1.37 --> | `MemoryQoS` |

:::caution[Kubernetes 1.38 difference]
The CKA exam runs Kubernetes {{exam-version cka}}. In Kubernetes 1.38, [pod-level resources](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L476) and [pod-level in-place resize](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L474) graduate to Stable, and [scheduler preemption for a `Deferred` resize](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L344) moves to Beta on by default (on 1.37 it is Alpha and off, so a `Deferred` resize waits until capacity frees up). <!-- exam-version-literal: historical 1.37 1.38 -->
:::

## Troubleshooting Quick Reference

Read resource failures in the order Kubernetes processes a pod:

1. **Admission (API server rejects creation or resize):** Read the `Forbidden` or `Invalid` error directly — check `LimitRange`, `ResourceQuota`, `PodResizeValidator`, or QoS-immutability validation.
2. **Scheduling (`Pending` pod):** Check `PodScheduled` first. If `False`, compare the pod's effective requests against `kubectl describe node` (`Allocatable` vs `Allocated resources`). If `True`, inspect events and `state.waiting.reason` (image pull, volumes, init containers).
3. **Runtime (container running or restarting):**
   - `Last State: Terminated, Reason: OOMKilled`: compare memory usage against `limits.memory`, check for leaks, and check node events / kernel logs (remember `MemoryPressure=False` does not rule out a fast node-wide OOM).
   - High latency with zero restarts and low `kubectl top` averages: check `limits.cpu` for CFS throttling.
   - Resize not applied: inspect `status.containerStatuses[].resources`, `allocatedResources`, and `PodResizePending` / `PodResizeInProgress` conditions rather than `spec`.

## Did You Know?

- **Sub-millicpu requests round up to `1m`:** Effective CPU precision is one millicore; if a manifest sets a smaller positive fraction such as `0.0005`, Kubernetes `v1.37.0` pod defaulting rounds it up to `1m` ([pod defaulting (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go)).
- **Vertical Pod Autoscaler (VPA) automates right-sizing:** Once you understand requests and limits by hand, [Vertical Pod Autoscaler](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/) can observe workload history and recommend or apply updated requests automatically.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Assuming every `Pending` pod failed scheduling | `Pending` also covers bound pods pulling images or waiting on init containers | Check `PodScheduled` first; debug capacity only when `PodScheduled=False` |
| Writing `m` or `M` instead of `Mi` for memory | Decimal, milli, and binary suffixes look similar in a quick edit | Standardize on `Mi` and `Gi`; `400m` of memory is 0.4 bytes |
| Setting only limits and expecting `Burstable` | Pod defaulting copies every limit into its missing request before admission | Declare explicit `requests` lower than `limits` when you want `Burstable` |
| Expecting `pods` quota to cap completed Job pods | `pods` counts only non-terminal pods | Add `count/pods` when you want to cap all stored Pod objects in any phase |
| Adding a compute `ResourceQuota` without a `LimitRange` | Quotas on `requests.cpu` or `requests.memory` reject pods that omit those fields | Pair compute quotas with a `LimitRange` so ordinary pods receive defaults |
| Reading `spec` to confirm an in-place resize | `spec` stores desired values even while a resize is `Deferred` or `InProgress` | Read `status.containerStatuses[].resources`, `allocatedResources`, and resize conditions |

## Quiz

<details>
<summary>Question 1: A pod is Pending after a deploy. Its <code>PodScheduled</code> condition is <code>False</code> with <code>0/3 nodes are available: 3 Insufficient memory.</code> What should you check and change first?</summary>

Check the pod's effective memory request (container requests and any pod-level `spec.resources.requests.memory`) against each node's `Allocatable` and `Allocated resources` in `kubectl describe node NODE_NAME`. The default scheduler checks requests, not live `kubectl top` usage. Lower an inflated request to a measured value, or free reservations / add node capacity if the request is genuine. Changing only the memory limit will not fix scheduling unless the request also changes.

</details>

<details>
<summary>Question 2: A container restarts with exit code 137 and <code>Last State: Terminated, Reason: OOMKilled</code>, while the node reports <code>MemoryPressure=False</code>. How do you diagnose the cause?</summary>

Check the container's `limits.memory` and observed memory usage, and do not treat `MemoryPressure=False` as proof against a node-wide OOM — periodic cAdvisor polling means a fast spike can trigger a kernel node-wide OOM before `MemoryPressure` flips to `True` ([kubelet may not observe memory pressure right away](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#kubelet-may-not-observe-memory-pressure-right-away)). Inspect node events and kernel logs alongside container usage. If memory climbs steadily without plateauing, fix the leak; if legitimate traffic needs more room, raise both the limit and request.

</details>

<details>
<summary>Question 3: Your API has a CPU request of <code>100m</code>, a CPU limit of <code>200m</code>, and latency spikes under load even though <code>kubectl top</code> shows low average CPU. What explains this?</summary>

**CPU throttling** during short bursts. A `200m` limit becomes a CFS quota of `20000 100000` (20 ms of CPU time per 100 ms period). A burst can exhaust its 20 ms slice early and stall until the next period while longer averages still look modest. Test raising or removing the CPU limit while keeping a realistic CPU request for scheduling.

</details>

<details>
<summary>Question 4: A namespace has a ResourceQuota for <code>requests.cpu</code> and <code>pods</code>. Developers create pods with no resource fields and get <code>failed quota: ... must specify requests.cpu</code>. What should you add and why does it work?</summary>

Add a `LimitRange` with `defaultRequest` (and usually `default`) values for CPU and memory. Because the `LimitRanger` admission plugin runs before `ResourceQuota`, it fills missing container requests first so ordinary pods are admitted and still counted against the namespace budget.

</details>

<details>
<summary>Question 5: Under node memory pressure, a node runs a Guaranteed pod, a Burstable pod exceeding its memory request, and a BestEffort pod using 50Mi, all at the same PriorityClass. Which pods are evicted first?</summary>

Both the BestEffort pod (whose request is 0, so 50Mi exceeds its request) and the Burstable pod above its memory request are in the first eviction group. At equal priority, the kubelet evicts whichever pod has the larger excess (`usage - request`) first ([Pod selection for kubelet eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#pod-selection-for-kubelet-eviction)). The Guaranteed pod is within its requests and sits in the last group.

</details>

<details>
<summary>Question 6: You resize a running pod owned by a Deployment with <code>--subresource resize</code>, and the resize succeeds. Why is that not a permanent fix?</summary>

Patching `--subresource resize` changes only that live Pod, not the Deployment's pod template. The next rollout, scale-up, or pod replacement creates pods from the unchanged template with the old resource contract. Update the Deployment template (using `-c` to name the target container) and commit the change to version control.

</details>

<details>
<summary>Question 7: A Burstable pod needs more CPU. You send an in-place resize making both CPU and memory requests equal their limits, and the API server rejects it. Why, and what succeeds instead?</summary>

Making both CPU and memory requests equal their limits would change the pod's QoS class from `Burstable` to `Guaranteed`, which in-place resize forbids (`Pod QOS Class may not change as a result of resizing`, [validation.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go)). Raise the CPU request and limit while keeping at least one resource's request lower than its limit so the pod stays `Burstable`. To switch a workload to `Guaranteed`, update its controller template and replace the pod.

</details>

## Hands-On Exercise

In this exercise you create a disposable Kubernetes 1.37 `kind` cluster (`kubedojo-cka25`) and practice QoS classification, cgroup v2 limits, in-place resize, OOMKilled and Pending diagnosis, Deployment resource updates, LimitRange + ResourceQuota enforcement, and Kubernetes 1.37 pod-level resources. Try solving each task yourself before opening the hidden solution. <!-- exam-version-literal: example 1.37 -->

### Setup

Allow 1–2 minutes for `kind` to create the practice cluster and pull images. In another terminal, run the export line first.

```bash
kind get clusters            # kubedojo-cka25 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka25.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka25 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

Expect `kubedojo-cka25-control-plane` in `Ready` state running `v1.37.0`.

### Task 1: Create One Pod in Each QoS Class and Read Its Cgroup v2 Limits

**Goal:** Create three pods using `busybox:1.38.0` running `sleep 3600`:

1. `guaranteed`: set **only** `limits: {cpu: 100m, memory: 64Mi}` (omit `requests` to observe limit-to-request defaulting).
2. `burstable`: set `requests: {cpu: 50m, memory: 32Mi}` and `limits: {cpu: 100m, memory: 64Mi}`.
3. `besteffort`: omit all CPU and memory requests and limits.

Then verify each pod's QoS class and read `cpu.max` and `memory.max` inside `guaranteed` and `besteffort` (predict `100m` → `10000 100000` and `64Mi` → `67108864` bytes before running Check).

<details>
<summary>Hint</summary>

Apply `guaranteed` and `burstable` with `kubectl apply -f -` and create `besteffort` with `kubectl run besteffort --image=busybox:1.38.0 -- sleep 3600`. Wait a few seconds for all three pods to reach `Running`, then inspect `/sys/fs/cgroup/cpu.max` and `/sys/fs/cgroup/memory.max` with `kubectl exec`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: guaranteed
spec:
  containers:
  - name: app
    image: busybox:1.38.0
    command: ["sleep", "3600"]
    resources:
      limits: {cpu: 100m, memory: 64Mi}
---
apiVersion: v1
kind: Pod
metadata:
  name: burstable
spec:
  containers:
  - name: app
    image: busybox:1.38.0
    command: ["sleep", "3600"]
    resources:
      requests: {cpu: 50m, memory: 32Mi}
      limits: {cpu: 100m, memory: 64Mi}
EOF
kubectl run besteffort --image=busybox:1.38.0 -- sleep 3600
```

</details>

**Check:**

```bash
kubectl get pod guaranteed burstable besteffort \
  -o custom-columns='NAME:.metadata.name,QOS:.status.qosClass,REQ_CPU:.spec.containers[0].resources.requests.cpu,REQ_MEM:.spec.containers[0].resources.requests.memory,LIM_CPU:.spec.containers[0].resources.limits.cpu,LIM_MEM:.spec.containers[0].resources.limits.memory'
kubectl exec guaranteed -- cat /sys/fs/cgroup/cpu.max /sys/fs/cgroup/memory.max
kubectl exec besteffort -- cat /sys/fs/cgroup/cpu.max /sys/fs/cgroup/memory.max
```

Expected output: `guaranteed` (`Guaranteed`, `100m`, `64Mi`, `100m`, `64Mi`), `burstable` (`Burstable`, `50m`, `32Mi`, `100m`, `64Mi`), and `besteffort` (`BestEffort`, `<none>` across all four columns); then `10000 100000` and `67108864` from `guaranteed`, and `max 100000` and `max` from `besteffort`.
If `guaranteed` shows `Burstable` (missing CPU limit) or prints `max 100000` instead of `10000 100000`, fix its limits and recreate it.

### Task 2: Resize a Running Pod In Place and Test QoS Immutability

**Goal:**

1. Patch running pod `burstable` via `--subresource resize` so container `app` requests `100m` CPU with a `200m` CPU limit (keeping memory at `32Mi`/`64Mi`) with zero restarts.
2. Send a second resize patch setting `requests.cpu=200m` and `requests.memory=64Mi` (matching both limits) and confirm the API server refuses the QoS-class change.

<details>
<summary>Hint</summary>

Use `kubectl patch pod burstable --subresource resize --patch '...'` for both patches. Wait a moment for the kubelet to update `status.containerStatuses[0].resources` and `/sys/fs/cgroup/cpu.max`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl patch pod burstable --subresource resize \
  --patch '{"spec":{"containers":[{"name":"app","resources":{"requests":{"cpu":"100m"},"limits":{"cpu":"200m"}}}]}}'
kubectl patch pod burstable --subresource resize \
  --patch '{"spec":{"containers":[{"name":"app","resources":{"requests":{"cpu":"200m","memory":"64Mi"}}}]}}'
```

</details>

**Check:**

```bash
kubectl get pod burstable \
  -o jsonpath='qos={.status.qosClass} restarts={.status.containerStatuses[0].restartCount} applied={.status.containerStatuses[0].resources.requests.cpu}/{.status.containerStatuses[0].resources.limits.cpu}{"\n"}'
kubectl exec burstable -- cat /sys/fs/cgroup/cpu.max /sys/fs/cgroup/memory.max
```

Expected output: the second patch above fails with `The Pod "burstable" is invalid: spec: Invalid value: "Burstable": Pod QOS Class may not change as a result of resizing`; Check prints `qos=Burstable restarts=0 applied=100m/200m`, followed by `20000 100000` and `67108864`.
If `applied=` is still `50m/100m`, `cpu.max` is still `10000 100000`, or `restarts` is non-zero, the in-place resize did not complete cleanly.

### Task 3: Reproduce an OOM Kill and a Pending Unschedulable Pod

**Goal:** Run two diagnostic pods side by side (only in this isolated practice cluster, never in a shared production cluster):

1. `memory-hog`: `busybox:1.38.0` with `limits.memory: 20Mi`, sleeping 5 seconds and allocating a 64 MiB buffer (`dd if=/dev/zero of=/dev/null bs=64M count=1`) so the kernel OOM-kills and restarts it.
2. `too-big`: `busybox:1.38.0` requesting `10m` CPU and `64Ti` memory so the scheduler leaves it `Pending`.

<details>
<summary>Hint</summary>

Apply both pods in one `kubectl apply -f -` manifest. After ~10 seconds, read `lastState.terminated` on `memory-hog` and the `PodScheduled` condition on `too-big`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: memory-hog
spec:
  containers:
  - name: app
    image: busybox:1.38.0
    command: ["sh", "-c", "sleep 5 && dd if=/dev/zero of=/dev/null bs=64M count=1"]
    resources:
      limits: {memory: 20Mi}
---
apiVersion: v1
kind: Pod
metadata:
  name: too-big
spec:
  containers:
  - name: app
    image: busybox:1.38.0
    command: ["sleep", "3600"]
    resources:
      requests: {cpu: 10m, memory: 64Ti}
EOF
```

</details>

**Check:**

```bash
kubectl get pod memory-hog \
  -o jsonpath='reason={.status.containerStatuses[0].lastState.terminated.reason} exit={.status.containerStatuses[0].lastState.terminated.exitCode} restarts={.status.containerStatuses[0].restartCount}{"\n"}'
kubectl get pod too-big \
  -o jsonpath='phase={.status.phase} scheduled={.status.conditions[?(@.type=="PodScheduled")].status} reason={.status.conditions[?(@.type=="PodScheduled")].reason} msg={.status.conditions[?(@.type=="PodScheduled")].message}{"\n"}'
```

Expected output: `reason=OOMKilled exit=137 restarts=1` (or higher), and `phase=Pending scheduled=False reason=Unschedulable msg=0/1 nodes are available: 1 Insufficient memory. ...`.
If `memory-hog` shows `reason=Error` or `restarts=0`, or `too-big` lacks `Insufficient memory` in `msg`, recheck the memory limit and memory request. Remove both pods after checking so `memory-hog` stops looping:

```bash
kubectl delete pod memory-hog too-big --grace-period=1
```

### Task 4: Update a Deployment's Resources With `kubectl set resources`

**Goal:** Create a 2-replica Deployment `web` (`busybox:1.38.0` running `sleep 3600`) with no resource fields, then update container `busybox` with `kubectl set resources` to `requests: cpu=50m,memory=32Mi` and `limits: cpu=100m,memory=64Mi` so the controller rolls out replacement pods.

<details>
<summary>Hint</summary>

Use `kubectl create deployment web --image=busybox:1.38.0 --replicas=2 -- sleep 3600`, wait for rollout, run `kubectl set resources deployment/web -c busybox --requests=... --limits=...`, and wait for the second rollout.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create deployment web --image=busybox:1.38.0 --replicas=2 -- sleep 3600
kubectl rollout status deployment/web --timeout=120s
kubectl set resources deployment/web -c busybox \
  --requests=cpu=50m,memory=32Mi --limits=cpu=100m,memory=64Mi
kubectl rollout status deployment/web --timeout=120s
```

</details>

**Check:**

```bash
kubectl get rs -l app=web \
  -o custom-columns='NAME:.metadata.name,DESIRED:.spec.replicas,READY:.status.readyReplicas,REQ_CPU:.spec.template.spec.containers[0].resources.requests.cpu,LIM_MEM:.spec.template.spec.containers[0].resources.limits.memory'
kubectl get pods -l app=web \
  -o custom-columns='NAME:.metadata.name,QOS:.status.qosClass,REQ_CPU:.spec.containers[0].resources.requests.cpu,REQ_MEM:.spec.containers[0].resources.requests.memory,LIM_CPU:.spec.containers[0].resources.limits.cpu,LIM_MEM:.spec.containers[0].resources.limits.memory'
```

Expected output: two ReplicaSets — the initial one at `DESIRED=0` with `<none>` resources, and the new one at `DESIRED=2, READY=2` with `50m` and `64Mi` — plus two `Burstable` pods carrying `50m`, `32Mi`, `100m`, and `64Mi`.
If only one ReplicaSet appears or the pods still show `<none>`, the update did not trigger a new rollout.

### Task 5: Enforce Namespace Policy With LimitRange and ResourceQuota

**Goal:** In a fresh namespace `team-quota`:

1. Create LimitRange `container-defaults` (`type: Container`, `default: {cpu: 200m, memory: 64Mi}`, `defaultRequest: {cpu: 100m, memory: 32Mi}`, `max: {memory: 128Mi}`) and ResourceQuota `compute-quota` (`requests.memory: 48Mi`, `pods: "5"`).
2. Create pod `defaulted` with no resource fields and confirm `LimitRanger` injects `100m/32Mi` requests and `200m/64Mi` limits.
3. Try creating pod `too-large` (`limits.memory: 256Mi`) — expect `LimitRanger` to reject it — and a second resource-free pod `defaulted-2` — expect `ResourceQuota` to reject it (`32Mi + 32Mi > 48Mi`).

<details>
<summary>Hint</summary>

After creating `team-quota` and applying both policy objects, wait for `serviceaccount/default` and `resourcequota/compute-quota` `status.hard.pods=5` before running `defaulted`, `too-large`, and `defaulted-2`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create namespace team-quota
kubectl -n team-quota apply -f - <<'EOF'
apiVersion: v1
kind: LimitRange
metadata:
  name: container-defaults
spec:
  limits:
  - type: Container
    default: {cpu: 200m, memory: 64Mi}
    defaultRequest: {cpu: 100m, memory: 32Mi}
    max: {memory: 128Mi}
---
apiVersion: v1
kind: ResourceQuota
metadata:
  name: compute-quota
spec:
  hard:
    requests.memory: 48Mi
    pods: "5"
EOF
kubectl -n team-quota wait --for=create serviceaccount/default --timeout=30s
kubectl -n team-quota wait resourcequota/compute-quota --for=jsonpath='{.status.hard.pods}'=5 --timeout=60s
kubectl -n team-quota run defaulted --image=busybox:1.38.0 -- sleep 3600
kubectl -n team-quota run too-large --image=busybox:1.38.0 --overrides='{"spec":{"containers":[{"name":"too-large","image":"busybox:1.38.0","command":["sleep","3600"],"resources":{"limits":{"memory":"256Mi"}}}]}}'
kubectl -n team-quota run defaulted-2 --image=busybox:1.38.0 -- sleep 3600
```

</details>

**Check:**

```bash
kubectl -n team-quota get resourcequota compute-quota
kubectl -n team-quota get pod defaulted \
  -o jsonpath='req={.spec.containers[0].resources.requests.cpu}/{.spec.containers[0].resources.requests.memory} lim={.spec.containers[0].resources.limits.cpu}/{.spec.containers[0].resources.limits.memory} qos={.status.qosClass} note={.metadata.annotations.kubernetes\.io/limit-ranger}{"\n"}'
```

Expected output: during Solution, `too-large` fails with `maximum memory usage per Container is 128Mi, but limit is 256Mi` and `defaulted-2` fails with `exceeded quota: compute-quota, requested: requests.memory=32Mi, used: requests.memory=32Mi, limited: requests.memory=48Mi`; Check shows `pods: 1/5, requests.memory: 32Mi/48Mi` and `req=100m/32Mi lim=200m/64Mi qos=Burstable note=LimitRanger plugin set: ...`.
If `note=` is empty (resources were hardcoded instead of defaulted) or `requests.memory` is not `32Mi/48Mi`, recheck the LimitRange and ResourceQuota manifests.

### Challenge: Pod-Level Resources Guaranteed QoS and Terminal Pods Under Quota

**Goal:** In a fresh namespace `podlevel-lab`:

1. Create ResourceQuota `pod-count-quota` capping both `pods: "2"` (active non-terminal pods) and `count/pods: "2"` (all stored Pod objects).
2. Create pod `pod-level-guaranteed` (`busybox:1.38.0`, `sleep 3600`) with **no** container-level `resources` block, setting pod-level `spec.resources` with matching `requests` and `limits` (`cpu: 100m, memory: 64Mi`).
3. Run a one-shot pod `done-once` (`restartPolicy: Never`, `command: ["true"]`) and let it finish (`Succeeded`).
4. Confirm `pod-level-guaranteed` has `Guaranteed` QoS with empty container resources (`{}`), and `pod-count-quota` reports `pods: 1/2` alongside `count/pods: 2/2`.

<details>
<summary>Hint</summary>

Put `resources:` directly under `spec:` (sibling of `containers:`), not inside `containers[0]`. Wait for `serviceaccount/default` and `resourcequota/pod-count-quota` before creating the pods, and use `kubectl run done-once --restart=Never --image=busybox:1.38.0 -- true`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create namespace podlevel-lab
kubectl -n podlevel-lab apply -f - <<'EOF'
apiVersion: v1
kind: ResourceQuota
metadata:
  name: pod-count-quota
spec:
  hard:
    pods: "2"
    count/pods: "2"
EOF
kubectl -n podlevel-lab wait --for=create serviceaccount/default --timeout=30s
kubectl -n podlevel-lab wait resourcequota/pod-count-quota --for=jsonpath='{.status.hard.pods}'=2 --timeout=60s
kubectl -n podlevel-lab apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: pod-level-guaranteed
spec:
  resources:
    requests: {cpu: 100m, memory: 64Mi}
    limits: {cpu: 100m, memory: 64Mi}
  containers:
  - name: app
    image: busybox:1.38.0
    command: ["sleep", "3600"]
EOF
kubectl -n podlevel-lab run done-once --restart=Never --image=busybox:1.38.0 -- true
```

</details>

**Check:**

```bash
kubectl -n podlevel-lab get pod pod-level-guaranteed done-once \
  -o jsonpath='{range .items[*]}{.metadata.name} phase={.status.phase} qos={.status.qosClass} ctrRes={.spec.containers[0].resources}{"\n"}{end}'
kubectl -n podlevel-lab get resourcequota pod-count-quota
```

Expected output: `pod-level-guaranteed phase=Running qos=Guaranteed ctrRes={}`, `done-once phase=Succeeded qos=BestEffort ctrRes={}`, and `count/pods: 2/2, pods: 1/2`.
If `ctrRes=` is non-empty on `pod-level-guaranteed` (resources were placed on the container instead of `spec.resources`) or `pods` still reads `2/2`, verify the manifest and wait a moment for `done-once` to finish.

### Cleanup

Remove the practice cluster and its kubeconfig file:

```bash
kind delete cluster --name kubedojo-cka25
rm -f "$HOME/kubedojo-cka25.yaml"
```

## Sources

- [Resource Management for Pods and Containers (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/), [Assign Pod-level Resources (v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/assign-pod-level-resources/), [pod defaulting (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go), [resource helpers (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/resource/helpers.go), and [default scheduler plugins (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/apis/config/v1/default_plugins.go) — requests, limits, CPU/memory units, multi-container and pod-level `spec.resources`, and scheduling fit checks. <!-- exam-version-literal: example 1.37 -->
- [Pod Lifecycle — Pod phase (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase) and [Reserve Compute Resources for System Daemons (v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/reserve-compute-resources/#node-allocatable) — `Pending` phase semantics and `Capacity` vs `Allocatable`. <!-- exam-version-literal: example 1.37 -->
- [Pod Quality of Service Classes (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/), [QoS computation (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/helper/qos/qos.go), and [kubelet QoS policy (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/qos/policy.go) — container-level and pod-level QoS rules and `oom_score_adj`. <!-- exam-version-literal: example 1.37 -->
- [Node-pressure Eviction (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/), [Pod Priority and Preemption (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#interactions-of-pod-priority-and-qos), [defaults_linux.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/defaults_linux.go), [eviction_manager.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/eviction_manager.go), and [helpers.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go) — hard eviction thresholds, `mergeDefaultEvictionSettings`, eviction ranking, DaemonSets, and cAdvisor polling delay. <!-- exam-version-literal: example 1.37 -->
- [About cgroup v2 (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cgroups/#cgroup-v2), [Linux kernel cgroup v2 memory interface](https://www.kernel.org/doc/html/latest/admin-guide/cgroup-v2.html#memory-interface-files), [kubelet cgroup helpers (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/cm/helpers_linux.go), and [kubelet defaults (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go) — `failCgroupV1`, `cpu.max` CFS quota, and `memory.max` OOM enforcement. <!-- exam-version-literal: example 1.37 -->
- [Limit Ranges (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/), [Configure Default CPU Requests and Limits (v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/manage-resources/cpu-default-namespace/#create-a-namespace), [LimitRanger (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/limitranger/admission.go), [Resource Quotas (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/), [pod quota evaluator (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/quota/v1/evaluator/core/pods.go), and [admission plugin order (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/options/plugins.go) — defaulting, `type: Pod` effective limits, `pods` vs `count/pods`, and admission order. <!-- exam-version-literal: example 1.37 -->
- [Resize CPU and Memory Resources (v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/), [validation.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go), [PodResizeValidator (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/podresize/admission.go), [allocation handlers (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/allocation/handlers.go), [kuberuntime_manager.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_manager.go), [Feature Gates (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go), and [Feature Gates Reference (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/). <!-- exam-version-literal: example 1.37 -->
- [kubectl set resources (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_resources/), [`set_resources.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/set/set_resources.go), [Updating a Deployment (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#updating-a-deployment), [kubectl top (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_top/), and [Metrics Server](https://github.com/kubernetes-sigs/metrics-server). <!-- exam-version-literal: example 1.37 -->

## Next Module

[Module 2.6: Scheduling](../module-2.6-scheduling/) - Node selection, affinity, taints, and tolerations.
