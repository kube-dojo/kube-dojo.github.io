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
> **Time to Complete**: 40-50 minutes for the reading; allow about 45 minutes more for the hands-on exercise. Both are planning estimates; lab cluster creation and image pulls are excluded.
>
> **Prerequisites**: [Module 2.1 (Pods)](../module-2.1-pods/), [Module 2.2 (Deployments)](../module-2.2-deployments/)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Every statement on this page was checked against the Kubernetes 1.37 documentation and `v1.37.0` source on 2027-01-02; the hands-on lab runs on a pinned Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Configure** CPU and memory resource requests and limits, then explain how those values affect scheduling and runtime enforcement.
- **Diagnose** OOMKilled containers, CPU throttling, node-pressure evictions, and Pending pods caused by insufficient allocatable resources.
- **Implement** namespace resource governance with LimitRange defaults, ResourceQuota caps, and checks that prove the controls are working.
- **Design** a resource strategy that balances application reliability, cluster utilization, burst tolerance, and in-place resize of running pods.

---

## Why This Module Matters

Hypothetical scenario: a team launches a new API into a shared Kubernetes cluster with no resource requests and no namespace quota. The pods start quickly in a quiet test namespace, so the manifests look harmless. During the first busy morning, the containers grow until the node enters memory pressure. Other workloads that did reserve memory are now competing with pods that reserved nothing, the kubelet starts evicting pods whose memory use exceeds their requests, and the incident feels random because the failing application is not the only one that omitted its resource fields.

Resource management turns that kind of surprise into explicit promises. A **request** tells the scheduler how much CPU or memory a pod needs before placement ([Requests and limits](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#requests-and-limits)). A **limit** tells the kubelet and container runtime where to enforce a ceiling after the pod starts ([How Kubernetes applies resource requests and limits](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-limits-are-run)). A **LimitRange** sets per-container, per-pod, or per-PVC defaults and guardrails inside one namespace ([Limit Ranges](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/)). A **ResourceQuota** caps aggregate consumption across a namespace ([Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/)).

**Lesson advice.** The CKA exam tests this because the same mechanics show up in daily troubleshooting. A `Pending` pod may be waiting for capacity rather than crashing. A restarting pod may be crossing a memory limit rather than hitting a code bug. A slow pod may be throttled by a tight CPU limit even though its probes pass. Connecting each symptom to the Kubernetes component that produced it saves time under exam pressure.

Think of a node like a hotel, requests like reservations, and limits like room-occupancy rules. The scheduler assigns rooms based on reservations, not on guesses about how many guests are in the lobby right now. Once guests arrive, a memory limit works like a hard fire-code cap that ends the process if crossed, while a CPU limit works like a time-share rule that slows a busy guest without killing it.

## Resource Contracts: Requests, Limits, and Units

Kubernetes splits resource management into scheduling intent and runtime enforcement ([Requests and limits](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#requests-and-limits)). A **request** is the amount of CPU or memory the scheduler reserves when choosing a node for a pod. A **limit** is the maximum amount a container may consume while running. Both fields sit together under `resources`, but they answer different questions.

The manifest below shows a standard container contract. It reserves `100m` of CPU and `128Mi` of memory for scheduling, while permitting the container to burst up to `500m` of CPU and `256Mi` of memory at runtime. The default scheduler reads only the request when placing the pod ([How Pods with resource requests are scheduled](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-requests-are-scheduled)). Setting a tiny request makes placement easier, but it also leaves the pod exposed during node memory pressure because any memory used above the request counts as borrowed capacity.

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

A request can appear even when you did not write a `requests` block. When a container sets a limit for a resource without a matching request, the API server's pod defaulting (`SetDefaults_Pod`) copies that limit into the request as it decodes the pod, before any admission plugin runs ([pod defaulting (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go)). Because defaulting runs before admission, a LimitRange `defaultRequest` does not replace a request already copied from a limit for that resource. A container with `limits: {cpu: 500m, memory: 256Mi}` and no `requests` block is therefore stored with requests of `500m` and `256Mi`. The reverse does not happen: setting only a request leaves the limit unset ([Unspecified and zero limits](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#unspecified-and-zero-limits)).

**Pause and predict:** Suppose a pod requests `100m` CPU and `128Mi` memory alongside a `256Mi` memory limit without setting any CPU limit. Which value governs node scheduling, which threshold can terminate the process, and which resource can burst above its reservation?

<details>
<summary>Check your prediction</summary>

Requests (`100m` CPU and `128Mi` memory) are what the default scheduler checks against each node's allocatable capacity during placement. The `256Mi` memory limit is the runtime ceiling that can trigger an `OOMKilled` termination if the container tries to exceed it. CPU has no limit set, so the container can burst above `100m` whenever spare CPU time is available on the node.

| Aspect | Requests | Limits |
|--------|----------|--------|
| Purpose | Reservation used for placement | Ceiling enforced while running |
| Read by | Default scheduler, quota, eviction ranking | Kubelet and container runtime (cgroups) |
| Unused share | Other pods may use idle capacity | Not applicable |
| Exceeded | Allowed when spare node capacity exists | Memory: kernel OOM kill; CPU: throttling |

The diagram below shows why CPU and memory behave differently at their limits. Memory is **incompressible**: the kernel cannot pause a process and take back memory it already allocated without killing a process. CPU is **compressible**: the kernel can slice time and delay execution without ending the container.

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

CPU is measured in **CPU units**, where `1` equals one physical or virtual core on the node and `1000m` (one thousand millicpu, often called millicores) also equals one core ([CPU resource units](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#meaning-of-cpu)). Dropping or adding the `m` suffix changes the quantity by a factor of 1,000. Kubernetes does not allow CPU quantities finer than `1m`, so write `5m` instead of `0.005`, and never write invalid fractions such as `0.0005`.

| Value | Meaning |
|-------|---------|
| `1` | 1 CPU core |
| `1000m` | 1 CPU core, written in millicores |
| `100m` | 0.1 CPU core (100 millicores) |
| `500m` | 0.5 CPU core (500 millicores) |

Memory is measured in **bytes** and accepts both binary suffixes (`Ki`, `Mi`, `Gi`, powers of 1,024) and decimal suffixes (`k`, `M`, `G`, powers of 1,000) ([Memory resource units](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#meaning-of-memory)). Case matters: uppercase `M` means megabytes, whereas lowercase `m` means milli (1/1000 of a byte), so `400m` of memory means 0.4 bytes rather than 400 mebibytes. **Lesson advice.** Standardize on binary units (`Mi`, `Gi`) in your manifests so reviewers do not confuse `M`, `Mi`, and `m`.

| Value | Meaning |
|-------|---------|
| `128Mi` | 128 mebibytes (`128 × 1024²` bytes) |
| `1Gi` | 1 gibibyte (`1024³` bytes) |
| `256M` | 256 megabytes (`256 × 1000²` bytes) |
| `400m` | 0.4 bytes — almost certainly a typo for `400Mi` |

### Multi-Container Pods and Pod-Level Resources

Kubernetes schedules a pod as one unit using its **effective** requests and limits ([Resource requests and limits of Pod and container](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#resource-requests-and-limits-of-pod-and-container)).

- **Container-level aggregate:** Regular **init containers** run one at a time before application containers start, so their effective contribution is the largest single init container request, not their sum. Native **sidecar containers** (init containers with `restartPolicy: Always`) stay running alongside application containers, so their requests add to the application containers' sum and to every subsequent init container. The effective pod request is the higher of the running-containers sum and the peak init-container phase, plus any Pod overhead.
- **Pod-level resources (`spec.resources`):** Enabled by default in Kubernetes 1.37 (Beta since 1.34 via `PodLevelResources`), you can set CPU, memory, and hugepages requests and limits directly on the Pod (`spec.resources`) so containers inside the Pod share a single budget ([Pod-level resource specification](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#pod-level-resource-specification)). When `spec.resources` names a resource, that pod-level value replaces the container aggregate for scheduling, quota accounting, and QoS classification ([Assign Pod-level CPU and memory resources](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/assign-pod-level-resources/)). <!-- exam-version-literal: historical 1.34 1.37 -->

**Lesson advice.** During a manifest review, inspect `spec.resources` as well as every container under `spec.containers` and `spec.initContainers` — checking only the first container named `app` misses sidecars and pod-level budgets.

## Scheduling, Pending Pods, and Node Pressure

The default Kubernetes scheduler does not place pods by reading live CPU or memory utilization ([How Pods with resource requests are scheduled](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-requests-are-scheduled)). Instead, it sums the effective requests of pods already assigned to a candidate node and compares that total plus the new pod's request against the node's **Allocatable** resources.

**Allocatable** is the share of a node's raw **Capacity** available for normal pods after subtracting reservations for the operating system (`system-reserved`), Kubernetes daemons (`kube-reserved`), and the hard eviction threshold ([Node Allocatable](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/reserve-compute-resources/#node-allocatable)). A 4-CPU node can therefore expose fewer than 4 cores as allocatable.

```bash
# Syntax — replace NODE_NAME with a node name from: kubectl get nodes
# Compare capacity, allocatable resources, and already-allocated requests on one node
kubectl describe node NODE_NAME | grep -A7 -E '^(Capacity|Allocatable):'
kubectl describe node NODE_NAME | grep -A10 'Allocated resources'
```

The scheduler is conservative: if no node has enough remaining allocatable capacity for the pod's requests, the pod stays in phase `Pending` instead of being over-placed.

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
│   → Fits (500Mi ≤ 1Gi)                                         │
│   → Pod is bound to the node                                   │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

Be careful not to assume every `Pending` pod is unscheduled. Per the [Pod phase](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase) definition, `Pending` means the cluster accepted the pod, but one or more containers have not been set up and made ready to run — which covers **both** time spent waiting to be scheduled (`PodScheduled=False`) **and** time spent pulling container images after binding (`PodScheduled=True`).

- If `PodScheduled` is `False` (for example `Unschedulable: 0/1 nodes are available: 1 Insufficient memory`), no container ever reached a node and container logs do not exist yet. Inspect requests, node allocatable capacity, taints, and affinity.
- If `PodScheduled` is `True` while the pod is still `Pending`, the scheduler already bound the pod to a node. Read the container's `state.waiting.reason` and pod events to diagnose image pulls, volume mounts, or init containers.

```bash
# Syntax — replace POD_NAME and NAMESPACE with your target pod
# Read the PodScheduled condition first to distinguish scheduling failure from image pull
kubectl get pod POD_NAME -n NAMESPACE \
  -o jsonpath='{.status.phase} {.status.conditions[?(@.type=="PodScheduled")].status} {.status.conditions[?(@.type=="PodScheduled")].reason}: {.status.conditions[?(@.type=="PodScheduled")].message}{"\n"}'
```

You will create an oversized pod and inspect its live `PodScheduled` condition in [Task 5](#task-5-diagnose-a-pending-pod-with-an-oversized-memory-request).

**Node-pressure eviction** is separate from scheduling failure because it happens after pods are already running. The kubelet watches eviction signals and sets node conditions (`MemoryPressure`, `DiskPressure`, `PIDPressure`) when thresholds are crossed ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)). On Linux nodes, the kubelet's default **hard eviction thresholds** — which terminate pods with no grace period — are ([Hard eviction thresholds](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#hard-eviction-thresholds), [defaults_linux.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/defaults_linux.go)):

- `memory.available<100Mi` (on Windows nodes, `500Mi`)
- `nodefs.available<10%`
- `imagefs.available<15%`
- `nodefs.inodesFree<5%`
- `imagefs.inodesFree<5%`

By default (`mergeDefaultEvictionSettings: false` in the kubelet configuration), overriding any single hard eviction threshold sets all unspecified thresholds to `0`, so you must specify every threshold you want to keep. If an administrator sets `mergeDefaultEvictionSettings: true`, any threshold left out inherits its default value instead of `0` ([Hard eviction thresholds](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#hard-eviction-thresholds), [kubelet configuration (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubelet/config/v1beta1/types.go)).

When a hard threshold is crossed, the kubelet first attempts to reclaim node-level resources (such as unused container images or dead containers) and then evicts pods to protect the node.

```bash
# Syntax — replace NODE_NAME with a node name from: kubectl get nodes
# Inspect node pressure conditions
kubectl get node NODE_NAME \
  -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'
```

**Lesson advice.** Keep scheduling failures and node-pressure evictions mentally distinct: scheduling failures are fixed by lowering inflated requests, freeing reservations, or adding nodes; node-pressure evictions are fixed by aligning requests with real usage, tuning workloads, or configuring node reservations and eviction thresholds.

## Runtime Enforcement: CPU Throttling and OOMKilled

Once a pod starts on a Linux node, the kubelet passes container requests and limits to the container runtime, which programs Linux **control groups (cgroups)** — kernel accounting groups that isolate and cap process resource consumption ([About cgroup v2](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cgroups/#cgroup-v2), [How Kubernetes applies resource requests and limits](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-limits-are-run)).

In Kubernetes 1.37, the kubelet sets `failCgroupV1: true` by default and refuses to start on a cgroup v1 host unless an administrator explicitly disables that check ([Deprecation of cgroup v1](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cgroups/#deprecation-of-cgroup-v1), [kubelet configuration (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubelet/config/v1beta1/types.go)). On cgroup v2 nodes: <!-- exam-version-literal: historical 1.37 -->

- **CPU limit (`cpu.max`):** The kubelet converts the CPU limit into a **CFS (Completely Fair Scheduler) quota** in microseconds per 100 ms (`100000` µs) period ([kubelet cgroup helpers (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/cm/helpers_linux.go)). A `500m` limit becomes `50000 100000` (50 ms of CPU time per 100 ms period across all cores). A container with no CPU limit shows `max 100000`.
- **Memory limit (`memory.max`):** The kubelet writes the memory limit in bytes, so `256Mi` becomes `268435456` and an unset limit shows `max`.

**CPU throttling** is subtle because time-averaged metrics hide it. `kubectl top pod` may report modest average CPU while a bursty service suffers tail-latency spikes because it burns through its 100 ms quota early and waits for the next period. A throttled container stays alive with zero restarts and often passes readiness probes between bursts. **Lesson advice.** Raising only the CPU request does not lift a throttling ceiling (only changing or removing the CPU limit does), while raising only the CPU limit does not reserve more CPU during scheduling.

**Memory limits** fail loudly. When processes in a container exceed `memory.max` and the kernel cannot reclaim enough pages, the kernel's **OOM (Out Of Memory) killer** sends **SIGKILL** (signal 9) and Kubernetes records the container's termination with `reason: OOMKilled` and usually exit code `137` (`128 + 9`). On cgroup v2 nodes, kubelet defaults `singleProcessOOMKill` to `false`, marking the container cgroup as one OOM unit so every process in the container is killed together ([kubelet configuration (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubelet/config/v1beta1/types.go), [kubelet container cgroup settings (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container_linux.go)).

Because any forced `SIGKILL` produces exit code `137`, check `reason` (`OOMKilled`), not exit code `137` alone:

```bash
# Syntax — replace POD_NAME and NAMESPACE with your target pod
# Read the previous termination reason and exit code of the first container
kubectl get pod POD_NAME -n NAMESPACE \
  -o jsonpath='{.status.containerStatuses[0].lastState.terminated.reason} {.status.containerStatuses[0].lastState.terminated.exitCode}{"\n"}'

kubectl describe pod POD_NAME -n NAMESPACE | grep -A5 'Last State'
```

An `OOMKilled` reason does not always mean the container crossed its own `memory.max`. When the entire node runs out of memory faster than the kubelet can evict pods, the kernel OOM killer picks a victim by its OOM score (`oom_score_adj`), so even a container with no memory limit can be killed ([Node out of memory behavior](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-out-of-memory-behavior)). Moreover, because the kubelet polls cAdvisor periodically, a rapid memory spike can trigger a node-wide kernel OOM before the node condition flips to `MemoryPressure=True` ([kubelet may not observe memory pressure right away](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#kubelet-may-not-observe-memory-pressure-right-away)). Seeing `MemoryPressure=False` therefore does **not** rule out a fast node-wide OOM; compare the container's memory usage against its limit, check node events, and inspect node kernel logs when investigating.

The probe manifest below uses BusyBox `dd` with a 64 MiB block size inside a `20Mi` memory limit — the same allocation probe used in the [Kubernetes node OOM killer tests (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/test/e2e_node/oomkiller_linux_test.go). Because the cgroup limit caps host memory at `20Mi`, the probe cannot starve the node. **Lesson advice.** Never run an OOM probe in a shared production namespace; run it only in your isolated lab in [Task 4](#task-4-reproduce-and-prove-an-oom-kill-from-laststate).

```yaml
# Teaching probe manifest (executed in Task 4 inside the isolated lab cluster)
apiVersion: v1
kind: Pod
metadata:
  name: memory-hog
spec:
  containers:
  - name: app
    image: busybox:1.38.0
    command: ['sh', '-c', 'sleep 5 && dd if=/dev/zero of=/dev/null bs=64M']
    resources:
      limits:
        memory: "20Mi"     # dd allocates a ~64Mi buffer and crosses memory.max
```

Hypothetical scenario: a web container restarts every few minutes with abrupt log endings and `Last State: Terminated, Reason: OOMKilled`. Restarting the Deployment again will not fix it. Decide whether legitimate traffic needs a higher memory limit (and matching realistic request) or whether the application has a memory leak that will eventually cross any limit.

## Quality of Service Classes and Eviction Behavior

Kubernetes assigns every pod a **Quality of Service (QoS) class** (`status.qosClass`) at creation, and that class never changes for the life of the pod ([Pod Quality of Service Classes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/), [QoS computation (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/helper/qos/qos.go)). Only CPU and memory affect QoS; `ephemeral-storage` does not.

How Kubernetes computes `status.qosClass` depends on whether the pod uses **pod-level resources** (`spec.resources`, Beta and on by default in Kubernetes 1.37) or **container-level resources** ([Guaranteed criteria](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#guaranteed), [Burstable criteria](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#burstable), [BestEffort criteria](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#besteffort)): <!-- exam-version-literal: historical 1.37 -->

| QoS Class | Container-level rule (when `spec.resources` is unset; all app and init containers) | Pod-level rule (when `spec.resources` sets CPU or memory) | Kubelet `oom_score_adj` |
|-----------|------------------------------------------------------------------------------------|------------------------------------------------------------|-------------------------|
| **Guaranteed** | Every container has non-zero CPU and memory limits, and each request equals its limit | `spec.resources` has non-zero CPU and memory limits, and each request equals its limit | `-997` (least likely to be killed in a node-wide OOM) |
| **Burstable** | Does not meet Guaranteed, and at least one container sets a CPU or memory request or limit | Does not meet Guaranteed, and `spec.resources` sets at least one CPU or memory request or limit | `2` to `999` (larger memory request gives a lower score) |
| **BestEffort** | No container sets any CPU or memory request or limit | Neither `spec.resources` nor any container sets CPU or memory requests or limits | `1000` (most likely to be killed in a node-wide OOM) |

The `oom_score_adj` formula for Burstable containers is `min(max(2, 1000 - (1000 × memoryRequestBytes) / machineMemoryCapacityBytes), 999)` ([Node out of memory behavior](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-out-of-memory-behavior)).

When `spec.resources` is unset, Guaranteed is strict: every app container and every init container must have matching non-zero CPU and memory requests and limits (omitting `requests` still works when both `limits` are set because pod defaulting copies each limit into its missing request). Leaving CPU or memory off a single sidecar drops the whole pod to Burstable. When `spec.resources` **is** set with matching non-zero CPU and memory requests and limits, Kubernetes 1.37 classifies the pod as `Guaranteed` even if individual containers leave their resource blocks empty ([QoS computation (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/helper/qos/qos.go)) — you will verify this live in [Task 8](#task-8-verify-pod-level-resources-qos-and-terminal-pods-under-quota). <!-- exam-version-literal: historical 1.37 -->

```yaml
# Guaranteed (container-level)
apiVersion: v1
kind: Pod
metadata:
  name: guaranteed-pod
spec:
  containers:
  - name: app
    image: nginx:1.30.8
    resources:
      requests:
        memory: "128Mi"
        cpu: "100m"
      limits:
        memory: "128Mi"    # Equals request
        cpu: "100m"        # Equals request
```

```yaml
# Burstable (request < limit, or only one resource set)
apiVersion: v1
kind: Pod
metadata:
  name: burstable-pod
spec:
  containers:
  - name: app
    image: nginx:1.30.8
    resources:
      requests:
        memory: "128Mi"
      limits:
        memory: "256Mi"    # Higher than request
```

```yaml
# BestEffort (no CPU or memory requests or limits at pod or container level)
apiVersion: v1
kind: Pod
metadata:
  name: besteffort-pod
spec:
  containers:
  - name: app
    image: nginx:1.30.8
```

```bash
# Syntax — replace POD_NAME and NAMESPACE with your target pod
kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.status.qosClass}{"\n"}'
```

**How the kubelet actually ranks pods for node-pressure eviction:** The kubelet does **not** sort eviction candidates by QoS class name ([Pod selection for kubelet eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#pod-selection-for-kubelet-eviction), [kubelet eviction ranking (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go)). Under **memory pressure**, it ranks pods by three keys in order:

1. **Whether usage exceeds requests** — pods using more memory than requested (every BestEffort pod using any memory, plus Burstable pods above their memory request) come first.
2. **Pod Priority** (`PriorityClass`) — lower-priority pods are evicted before higher-priority pods in the same group ([Interactions between Pod priority and QoS](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#interactions-of-pod-priority-and-qos)). Note that DaemonSet pods are not immune to eviction; protect critical DaemonSets with a high `priorityClassName` ([DaemonSets and node-pressure eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#daemonset)).
3. **Excess over request** — among pods of equal priority in the exceeding group, the pod farthest above its memory request is evicted first.

```text
Node memory pressure: kubelet eviction order (first to last)
1. Pods whose memory usage exceeds their requests
   (BestEffort pods using any memory, and Burstable pods above request)
   → lower Priority first, then largest usage minus request
2. Pods whose memory usage is at or below their requests
   (Guaranteed pods, and Burstable pods within request)
   → lower Priority first (evicted last, when group 1 cannot reclaim enough)
```

Under **disk pressure** (`nodefs` or `imagefs` space or inodes), QoS classes do not apply because QoS ignores `ephemeral-storage`. The kubelet ranks pods by whether usage exceeds the request for that disk resource (pods cannot request inodes, so any inode use counts as exceeding), then by priority, then by usage minus request ([Pod selection for kubelet eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#pod-selection-for-kubelet-eviction), `rankDiskPressureFunc` in [helpers.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go)).

**Pause and predict:** Consider a pod with container requests of `100m` CPU and `128Mi` memory, a memory limit of `256Mi`, no CPU limit, and no `spec.resources`. What QoS class does Kubernetes assign, and what happens if the container tries to allocate `300Mi` of memory?

<details>
<summary>Check your prediction</summary>

The pod is `Burstable` because it has no CPU limit and its memory request (`128Mi`) does not equal its memory limit (`256Mi`). If the container tries to allocate `300Mi`, crossing its `256Mi` cgroup `memory.max` makes the kernel OOM-kill it regardless of QoS class — even a `Guaranteed` pod is OOM-killed when it crosses its own memory limit.

</details>

## Namespace Governance with LimitRanges and ResourceQuotas

Per-pod manifests alone cannot govern a shared cluster where multiple teams deploy independently. Namespace policy pairs **LimitRange** (per-object defaults and bounds) with **ResourceQuota** (aggregate namespace budgets).

### LimitRange: Admission-Time Defaults and Guardrails

A **LimitRange** is a namespace-scoped object enforced by the `LimitRanger` **admission plugin** — a module inside the API server that mutates or validates requests before storing them in etcd ([Limit Ranges](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/), [Admission Controllers](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#limitranger)).

- **Defaulting:** `default` sets limits and `defaultRequest` sets requests only for fields a container omits. Because API server pod defaulting copies a limit into a missing request before admission runs, a container specifying only `limits.memory: 256Mi` receives `requests.memory: 256Mi`, not the LimitRange's `defaultRequest` ([pod defaulting (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go)). `LimitRanger` records every field it injected in the pod annotation `kubernetes.io/limit-ranger` (`LimitRanger plugin set: ...`) ([LimitRanger (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/limitranger/admission.go)).
- **Ordering:** `LimitRanger` runs before `ResourceQuota` in the API server admission chain ([admission plugin order (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/options/plugins.go)). Defaults are therefore already populated when quota admission evaluates a new pod.
- **Consistency caveat:** `LimitRanger` does not cross-check whether an injected default limit is lower than an explicit request a developer wrote; if a developer writes `requests.memory: 512Mi` and omits limits while the LimitRange `default.memory` is `256Mi`, the resulting pod fails validation ([LimitRange and admission checks for Pods](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/#limitrange-and-admission-checks-for-pods)).
- **Scope and lifecycle:** A LimitRange validates new pods and later in-place `resize` requests, and never rewrites already-running pods retroactively ([LimitRanger (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/limitranger/admission.go)).

| LimitRange `type` | What it checks |
|-------------------|----------------|
| `Container` | Each app container and init container individually: `default`, `defaultRequest`, `min`, `max`, `maxLimitRequestRatio` |
| `Pod` | The pod's **effective** requests and limits (not a blind sum of every container): `min`, `max`, `maxLimitRequestRatio` |
| `PersistentVolumeClaim` | Storage requests on each PVC: `min`, `max` |

Why the `type: Pod` distinction matters: in `PodValidateLimitFunc`, `LimitRanger` calculates effective pod requests and limits the same way the scheduler does — taking the higher of the running-containers sum and any sequential non-sidecar init container, or using `spec.resources` when pod-level resources are set ([LimitRanger (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/limitranger/admission.go)). A pod with two sequential `128Mi` init containers and one `64Mi` app container therefore has an effective memory limit of `128Mi` (not `320Mi`) and passes a `type: Pod` maximum of `200Mi`.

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

When setting up a LimitRange in a new namespace, create the namespace first (and wait for its `default` ServiceAccount) before creating the LimitRange and pods ([Create a namespace](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/manage-resources/cpu-default-namespace/#create-a-namespace)). You will run this complete workflow live in [Task 7](#task-7-enforce-namespace-policy-with-limitrange-and-resourcequota).

### ResourceQuota: Aggregate Namespace Budgets

A **ResourceQuota** limits total compute consumption and object counts across an entire namespace ([Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/)).

- **Compute keys** (`requests.cpu`, `requests.memory`, `limits.cpu`, `limits.memory`, `hugepages-<size>`, and shorthands `cpu` and `memory` for requests) sum across all **non-terminal** pods in the namespace ([Quota for infrastructure resources](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/#compute-resource-quota)).
- **Pod count keys (`pods` vs `count/pods`):** The `pods` key tracks only **non-terminal** pods (pods whose phase is not `Succeeded` or `Failed`). To cap **every** Pod object stored in etcd regardless of phase — including completed or failed Job pods — use the generic object-count key `count/pods` ([Quota on object count](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/#quota-on-object-count), [pod quota evaluator (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/quota/v1/evaluator/core/pods.go)).
- **Scopes:** `scopes` or `scopeSelector` narrows a quota to a subset of pods, such as `BestEffort`, `NotBestEffort`, `Terminating`, `NotTerminating`, or a specific `PriorityClass` ([Quota scopes](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/#quota-scopes)).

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

```bash
# Syntax — replace NAMESPACE and QUOTA_NAME with your target namespace and quota
kubectl get resourcequota -n NAMESPACE
kubectl describe resourcequota QUOTA_NAME -n NAMESPACE
```

Quota checks fail at **admission time** (`Forbidden`), before the scheduler sees the pod. When a quota tracks a compute resource such as `requests.cpu`, every new pod must specify that resource on every container (unless a LimitRange supplies defaults, or the pod sets pod-level `spec.resources` covering that resource), otherwise the API server rejects it with `failed quota: ... must specify requests.cpu` ([pod quota evaluator (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/quota/v1/evaluator/core/pods.go)).

**Lesson advice.** Whenever you add a compute ResourceQuota to a shared namespace, pair it with a LimitRange so ordinary manifests receive sensible defaults while heavy workloads declare explicit budgets.

## Right-Sizing, Monitoring, and In-Place Resize

**Lesson advice.** Choosing resource values is a measurement exercise before it is a YAML edit. Requests below steady usage cause overcommitment and early evictions; requests far above steady usage waste cluster capacity and leave nodes looking full while mostly idle. Follow a four-step loop:

```text
1. Profile the workload under representative load in a non-production environment.
2. Set requests near steady-state usage plus modest headroom for honest placement.
3. Set limits where runtime failure behavior is acceptable (headroom for bursts, containment for leaks).
4. Re-measure after each change and commit the final values to version control.
```

**Lesson advice.** The table below gives starting-point discussion profiles, not universal rules — always replace them with measured numbers from your own workload.

| Application Type | Starting Request | Starting Limit | Ratio (CPU, Memory) |
|------------------|------------------|----------------|---------------------|
| Web server | 100m CPU, 128Mi | 500m CPU, 512Mi | 1:5, 1:4 |
| Background worker | 200m CPU, 256Mi | 1 CPU, 1Gi | 1:5, 1:4 |
| Database | 500m CPU, 1Gi | 2 CPU, 4Gi | 1:4, 1:4 |
| In-memory cache | 100m CPU, 512Mi | 200m CPU, 1Gi | 1:2, 1:2 |

### Updating Workload Resources and Reading Metrics

For controller-managed workloads such as a Deployment, [`kubectl set resources`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_resources/) edits the pod template, causing the controller to roll out replacement pods with the new contract. The local preview below uses `--dry-run=client` and `--local`, so it touches no cluster:

```bash
# Safe local preview (touches no cluster)
kubectl create deployment nginx --image=nginx:1.30.8 --dry-run=client -o yaml |
kubectl set resources --local -f - -o yaml \
  -c nginx \
  --requests=cpu=100m,memory=128Mi \
  --limits=cpu=500m,memory=256Mi
```

For live usage, [`kubectl top`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_top/) queries the Metrics API served by [Metrics Server](https://github.com/kubernetes-sigs/metrics-server). On a cluster without Metrics Server (such as a default kind cluster), `kubectl top` returns an error stating that the Metrics API is not available. Compare `kubectl top` (recent usage) with `kubectl describe node` (declared reservations) and `kubectl describe resourcequota` (namespace budget) instead of trusting any one view alone.

```bash
# Syntax — requires Metrics Server; replace NAMESPACE, POD_NAME, and NODE_NAME
kubectl top nodes
kubectl top pods -n NAMESPACE
kubectl top pod POD_NAME -n NAMESPACE --containers
kubectl describe node NODE_NAME | grep -A10 'Allocated resources'
```

### In-Place Pod Resize

**In-place Pod resize** lets you update CPU and memory requests and limits on a running pod without recreating it, by patching the pod's `resize` subresource ([Resize CPU and Memory Resources assigned to Containers](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/)). An ordinary update to `spec.containers[].resources` is still rejected.

Each container's `resizePolicy` controls how the kubelet applies changes per resource ([Container resize policies](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/#container-resize-policies)):

- `NotRequired` (default): update the running container's cgroups without restarting it.
- `RestartContainer`: restart that container to apply the new resource values (useful for runtimes that size heaps or thread pools only at startup).
- If the pod's overall `spec.restartPolicy` is `Never`, every container `resizePolicy` must be `NotRequired`. Non-sidecar init containers also cannot use `RestartContainer` ([validation.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go)).

Start with a pod manifest that defines its `resizePolicy`:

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
      restartPolicy: NotRequired      # CPU changes apply to the running container
    - resourceName: memory
      restartPolicy: RestartContainer # Memory changes restart this container
```

Then patch the `resize` subresource and verify the applied resources in **`status`**, not only in `spec` (which holds desired values even before the kubelet acts):

```bash
# Syntax — replace POD_NAME, NAMESPACE, and CONTAINER_NAME (Task 3 runs a live resize)
kubectl patch pod POD_NAME -n NAMESPACE --subresource resize --patch '{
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

# Compare desired (spec) vs allocated and applied (status) and inspect resize conditions
kubectl get pod POD_NAME -n NAMESPACE \
  -o jsonpath='{.spec.containers[0].resources}{"\n"}{.status.containerStatuses[0].allocatedResources}{"\n"}{.status.containerStatuses[0].resources}{"\n"}'
kubectl get pod POD_NAME -n NAMESPACE \
  -o jsonpath='{range .status.conditions[?(@.type=="PodResizePending")]}{.type} {.reason}: {.message}{"\n"}{end}{range .status.conditions[?(@.type=="PodResizeInProgress")]}{.type} {.reason}{"\n"}{end}'
```

A resize request passes through two layers of checks ([Limitations](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/#limitations), [Pod resize status](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/#pod-resize-status)):

1. **API server validation and admission:**
   - By default in Kubernetes 1.37, only CPU and memory can be resized; requests and limits cannot be removed once set, ephemeral containers cannot be resized, and Windows pods are not supported. <!-- exam-version-literal: historical 1.37 -->
   - The resize cannot alter the pod's QoS class. Making a Burstable pod's requests equal its limits for both CPU and memory is refused with `Pod QOS Class may not change as a result of resizing` ([validation.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go)).
   - `LimitRanger` and `ResourceQuota` validate resize requests too.
   - `PodResizeValidator` rejects a resize at admission if the pod's resulting CPU or memory **requests** exceed the node's allocatable capacity, or if the node is not Linux ([PodResizeValidator (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/podresize/admission.go)). Raising only a *limit* above node allocatable is not rejected by that request-vs-allocatable check.
2. **Kubelet actuation:**
   - If the kubelet cannot immediately grant an accepted resize, it sets `PodResizePending` with reason `Deferred` (fits on the node in principle, not right now because other pods hold the capacity; kubelet retries) or `Infeasible` (impossible on this node, e.g. under a static CPU or Memory Manager policy; kubelet will not re-evaluate) ([allocation handlers (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/allocation/handlers.go)).
   - While applying an accepted resize, the pod carries `PodResizeInProgress`.
   - When lowering a container's memory limit with memory `resizePolicy: NotRequired` (or omitted), the kubelet performs a best-effort check against current memory usage and leaves the resize `InProgress` rather than forcing an immediate OOM kill ([Limitations](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/#limitations), [kuberuntime_manager.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_manager.go)). When memory `resizePolicy` is `RestartContainer`, that usage wait does not apply — the container restarts with the lower limit.

> **Feature snapshot — verified for Kubernetes 1.37** ([feature gates (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go), [Feature Gates reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/)). Stages change across minor releases; verify your cluster's version before relying on a row. <!-- exam-version-literal: example 1.37 -->

| Capability | Field or command | Stage in 1.37 <!-- exam-version-literal: example 1.37 --> | Feature gate |
|------------|------------------|---------------|--------------|
| In-place resize of container CPU and memory | `kubectl patch pod POD_NAME --subresource resize` | Stable since 1.35, locked on <!-- exam-version-literal: historical 1.35 --> | `InPlacePodVerticalScaling` |
| In-place resize of running non-sidecar init containers | `kubectl patch pod POD_NAME --subresource resize` | Stable in 1.37, locked on <!-- exam-version-literal: historical 1.37 --> | `InPlacePodVerticalScalingInitContainers` |
| Admission refusal when resized requests exceed node allocatable | `PodResizeValidator` admission plugin | Enabled since 1.36 <!-- exam-version-literal: historical 1.36 --> | none (admission plugin) |
| Pod-level resources (`spec.resources` for scheduling, quota, QoS) | `spec.resources` | Beta since 1.34, on by default <!-- exam-version-literal: historical 1.34 --> | `PodLevelResources` |
| In-place resize of pod-level resources | `kubectl patch pod POD_NAME --subresource resize` | Beta since 1.36, on by default <!-- exam-version-literal: historical 1.36 --> | `InPlacePodLevelResourcesVerticalScaling` |
| Scheduler preemption for a `Deferred` resize | Scheduler preemption | Alpha in 1.37, off by default <!-- exam-version-literal: historical 1.37 --> | `InPlacePodVerticalScalingSchedulerPreemption` |
| In-place resize of memory-backed `emptyDir` volumes | `spec.volumes[].emptyDir.sizeLimit` | Alpha in 1.37, off by default <!-- exam-version-literal: historical 1.37 --> | `InPlacePodVerticalScalingMemoryBackedVolumes` |
| Memory QoS on cgroup v2 (`memory.high` throttling, `memory.min`/`memory.low`) | kubelet `memoryThrottlingFactor` and `memoryReservationPolicy` | Beta in 1.37, on by default; both kubelet settings default to off (`None`/unset) until configured <!-- exam-version-literal: historical 1.37 --> | `MemoryQoS` |

:::caution[Kubernetes 1.38 difference]
The CKA exam environment runs Kubernetes {{exam-version cka}}, so the table above matches an exam cluster. In Kubernetes 1.38, [pod-level resources](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L476) and [in-place resize of pod-level resources](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L474) are Stable and locked on. [Scheduler preemption for a `Deferred` resize](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L344) is Beta and on by default: the scheduler can evict lower-priority pods on the node to make room for a higher-priority pod's resize and sets a [`SchedulerEvaluationCompleted`](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L348) condition once the resize fits. On 1.37 that gate is off, so a `Deferred` resize waits until room appears. <!-- exam-version-literal: historical 1.37 1.38 -->

On cgroup v2 nodes whose kubelet sets `swapBehavior: LimitedSwap`, 1.38 also changes swap: a pod whose pod-level memory request equals its pod-level memory limit gets no swap, even if one of its containers requests less memory than its limit ([1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L432), [1.38 release blog](https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/#pod-level-resources-swap)). On 1.37 the kubelet [decides swap per container](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container_linux.go#L303-L328), so that container can still receive swap. <!-- exam-version-literal: historical 1.37 1.38 -->
:::

**Lesson advice.** Choose the right scope when changing resources: patch `--subresource resize` for immediate mitigation on a running pod, run `kubectl set resources` on a Deployment to replace all replicas consistently during an exam or incident, and update the version-controlled manifest so future deployments do not revert your change.

## Patterns & Anti-Patterns

**Lesson advice.** The operational patterns below apply the Kubernetes mechanics above to shared clusters.

- **Use request-first sizing for stateless services:** Measure steady CPU and memory, set requests near normal usage plus modest headroom, and choose limits based on acceptable failure modes. Honest requests make both scheduling capacity and namespace quota conversations objective.
- **Pair LimitRange with ResourceQuota in every shared namespace:** Give ordinary workloads sensible defaults and per-container ceilings with LimitRange, while capping total namespace consumption with ResourceQuota.
- **Choose QoS and PriorityClass deliberately:** Reserve `Guaranteed` (paired with a high `PriorityClass` when eviction order matters) for workloads where eviction is expensive, and use `Burstable` for services that benefit from higher cluster utilization.
- **Avoid limits-only manifests when you meant Burstable:** Pod defaulting copies each limit into its missing request, reserving the full limit and potentially turning the pod `Guaranteed`.
- **Avoid copying ratios blindly across workload types:** Web APIs, batch workers, JVM services, and in-memory caches have very different burst and memory profiles.
- **Avoid using `kubectl top` as a standalone capacity planner:** Low average usage does not rule out short-burst CPU throttling or an allocatable-capacity scheduling block.
- **Avoid punitive defaults:** Artificially tiny LimitRange defaults break ordinary deploys, while inflated requests from frustrated developers make the cluster appear artificially full.

## Decision Framework

**Lesson advice.** Read resource failures in the order Kubernetes processes a pod so you inspect the right layer first:

1. **Admission layer (API server rejects creation or resize):** Read the `Forbidden` or `Invalid` error directly — check `LimitRange`, `ResourceQuota`, `PodResizeValidator`, or QoS-immutability validation.
2. **Scheduling layer (Pod exists in `Pending` with `PodScheduled=False`):** Read `PodScheduled` message and `kubectl describe node` (`Allocatable` vs `Allocated resources`). If `PodScheduled=True` while `Pending`, inspect container waiting reasons and events (image pull, volume mount, init containers).
3. **Runtime layer (Pod bound and containers started):**
   - Container restarting with `Last State: Terminated, Reason: OOMKilled`: compare memory usage against `limits.memory`, check for memory leaks, and check node events / kernel logs (remembering `MemoryPressure=False` does not rule out a rapid node-wide OOM).
   - Container running with latency spikes under load: inspect `limits.cpu` for CFS throttling even if `kubectl top` averages look low.
   - In-place resize not taking effect: read `status.containerStatuses[].resources`, `allocatedResources`, and `PodResizePending` / `PodResizeInProgress` conditions rather than `spec`.

## Did You Know?

- **In-place resize is stable and locked on:** Since Kubernetes 1.35, `InPlacePodVerticalScaling` is GA and locked on, so every Kubernetes 1.37 cluster accepts CPU and memory resize requests through the `resize` subresource, subject to validation, admission, and kubelet checks ([feature gates (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go)). <!-- exam-version-literal: historical 1.35 1.37 -->
- **CPU and memory limits fail differently:** Crossing a CPU limit throttles execution via the cgroup's CFS quota (`cpu.max`), whereas crossing a memory limit (`memory.max`) triggers the kernel OOM killer (`OOMKilled`, usually exit code `137`) ([How Kubernetes applies resource requests and limits](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-limits-are-run)).
- **Guaranteed QoS has two paths in 1.37:** Without pod-level resources, every app and init container must set matching non-zero CPU and memory requests and limits; with pod-level `spec.resources` set (Beta, on by default in 1.37), matching non-zero pod-level CPU and memory requests and limits make the pod `Guaranteed` even if individual containers omit resource fields ([Guaranteed criteria](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#guaranteed)). <!-- exam-version-literal: historical 1.37 -->
- **Kubelet eviction ranking does not sort by QoS label:** Under memory pressure, the kubelet sorts by usage-above-requests, then pod priority, then excess over request; QoS class sets `oom_score_adj` for kernel node-wide OOM kills and predicts eviction order because of how requests are configured ([Pod selection for kubelet eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#pod-selection-for-kubelet-eviction)).

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Assuming every `Pending` pod failed scheduling | `Pending` also covers pods bound to a node that are still pulling images | Check `PodScheduled` first; debug capacity only when `PodScheduled=False` |
| No requests set | The manifest works in a quiet test namespace, hiding the missing reservation | Set measured CPU and memory requests, or configure LimitRange defaults |
| Using `M` or `m` instead of `Mi` | Decimal, milli, and binary suffixes look similar in a fast review | Standardize on `Mi` and `Gi` for memory; `400m` of memory is 0.4 bytes |
| Confusing `pods` with `count/pods` in ResourceQuota | Expecting `pods` to cap completed Job pods | Use `pods` for non-terminal pods and `count/pods` for all stored Pod objects |
| Treating `type: Pod` LimitRange as a sum of all containers | Adding sequential init containers to app containers by hand | Compute effective pod resources (peak sequential init vs running containers sum, or `spec.resources`) |
| Quota without LimitRange defaults | A compute ResourceQuota requires every container (or `spec.resources`) to declare that resource | Pair compute quotas with LimitRange defaults so ordinary manifests are admitted |
| Reading `MemoryPressure=False` as proof against node-wide OOM | Kubelet polls cAdvisor periodically, so fast spikes can OOM before the condition flips | Correlate container memory usage vs limit, node events, and kernel OOM logs |
| Proving an in-place resize from `spec` | `spec` stores desired values even while the resize is `Deferred` or `InProgress` | Read `status.containerStatuses[].resources`, `allocatedResources`, and resize conditions |
| Resizing one pod owned by a Deployment | Direct pod resize feels fast during an incident, leaving the Deployment template stale | Update the Deployment (`kubectl set resources`) and version-controlled manifest for durable changes |

## Quiz

<details>
<summary>Question 1: A pod is Pending after a deploy. Its <code>PodScheduled</code> condition says <code>False</code> with <code>0/3 nodes are available: 3 Insufficient memory.</code> What should you check and change first?</summary>

Check the pod's effective memory request (both container-level requests and any pod-level `spec.resources.requests.memory`) and compare it with each node's `Allocatable` and `Allocated resources` in `kubectl describe node NODE_NAME`. The default scheduler checks requests rather than live `kubectl top` usage. Lower an inflated request to a measured value, or free reservations / add capacity if the request is legitimate. Raising or lowering only the memory limit will not fix scheduling unless the request also changes.

</details>

<details>
<summary>Question 2: A container restarts with exit code 137, no application stack trace, and <code>Last State: Terminated, Reason: OOMKilled</code>. The node currently reports <code>MemoryPressure=False</code>. How do you diagnose the cause?</summary>

Confirm the container's `limits.memory`, inspect observed memory usage over time, and do **not** assume `MemoryPressure=False` rules out a node-wide OOM — because the kubelet polls cAdvisor periodically, a fast spike can trigger a kernel node-wide OOM before `MemoryPressure` flips to `True` ([kubelet may not observe memory pressure right away](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#kubelet-may-not-observe-memory-pressure-right-away)). Check node events and kernel logs alongside container usage against its limit. If container usage climbs steadily without stabilizing, investigate a memory leak rather than only raising the limit; if usage stabilizes during legitimate load, raise both the limit and request appropriately.

</details>

<details>
<summary>Question 3: Your API has a CPU request of <code>100m</code>, a CPU limit of <code>200m</code>, and latency spikes under peak traffic even though average CPU in <code>kubectl top</code> looks low. What resource issue could explain the symptom?</summary>

The container may be hitting **CPU throttling** during short bursts. A `200m` limit becomes a CFS quota of `20000 100000` (20 ms of CPU time per 100 ms period). A burst can exhaust its 20 ms slice early and wait for the next period while the longer metrics average still looks modest. Test raising or removing the CPU limit in a controlled environment while keeping a realistic CPU request for scheduling.

</details>

<details>
<summary>Question 4: A namespace has a ResourceQuota for <code>requests.cpu</code> and <code>pods</code>. Developers create pods without resource fields and receive <code>failed quota: ... must specify requests.cpu</code>. What object should you add, and why does it work?</summary>

Add a `LimitRange` with `defaultRequest` (and usually `default`) values for CPU and memory. A quota tracking `requests.cpu` requires every container (or pod-level `spec.resources`) to declare a CPU request. Because the `LimitRanger` admission plugin runs before `ResourceQuota`, it fills missing requests first so ordinary pods are admitted and still counted against the namespace budget.

</details>

<details>
<summary>Question 5: During node memory pressure, a node runs a Guaranteed pod, a Burstable pod using more memory than its request, and a BestEffort pod using 50Mi, all at the same PriorityClass. Which pods are evicted first, and why?</summary>

Both the BestEffort pod (whose request is 0, so 50Mi exceeds its request) and the Burstable pod exceeding its memory request belong to the first eviction group. Within that group, at equal priority, the kubelet evicts whichever pod has the larger excess (`usage - request`) first ([Pod selection for kubelet eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#pod-selection-for-kubelet-eviction)). The Guaranteed pod is within its requests and sits in the last group.

</details>

<details>
<summary>Question 6: You resize a running pod owned by a Deployment using <code>--subresource resize</code>, and the resize succeeds. Why is that not enough as a permanent fix?</summary>

Patching `--subresource resize` modifies only the live Pod object, not the Deployment's pod template. The next rollout, scale-up, or pod replacement creates new pods from the unchanged template with the old resource contract. Update the Deployment template (for example via `kubectl set resources` during triage) and commit the change to your version-controlled manifest.

</details>

<details>
<summary>Question 7: A Burstable pod needs more CPU. You send an in-place resize that makes both CPU and memory requests equal their limits, and the API server rejects it. Why, and what change succeeds?</summary>

Making both CPU and memory requests equal their limits would change the pod's QoS class from `Burstable` to `Guaranteed`, which in-place resize forbids (`Pod QOS Class may not change as a result of resizing`). Raise the CPU request and limit while keeping at least one resource's request different from its limit (or omitting one limit) so the pod stays `Burstable`. If the workload should become `Guaranteed`, update the owning controller template and replace the pod.

</details>

## Hands-On Exercise

In this exercise you create an isolated one-node Kubernetes 1.37 `kind` cluster, keep all practice files inside a private `/tmp` directory, and prove eight resource-management behaviors end to end: QoS classification and limit-to-request defaulting, cgroup v2 `cpu.max` and `memory.max` enforcement, in-place CPU resize and QoS-change refusal, `OOMKilled` diagnosis from `lastState`, `Pending` `Unschedulable` scheduling diagnosis, Deployment pod replacement via `set resources`, LimitRange + ResourceQuota admission enforcement, and Kubernetes 1.37 pod-level resources QoS plus `pods` vs `count/pods` quota accounting. <!-- exam-version-literal: example 1.37 -->

### How to work each task

Each task gives a **Goal**, a collapsible **Hint**, a collapsible **Solution**, and a read-only **Check** block. Try solving each goal yourself with `qoslab` before opening the solution, then run the **Check** block. Every check fails closed when an object is missing, a command errors, or a value does not match the goal.

### Setup

**Requirements:** a running Docker daemon on a cgroup v2 Linux host, `kind` v0.33.0, `kubectl` client `v1.36` to `v1.38` (within the one-minor [kubectl version skew policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) for Kubernetes 1.37), standard POSIX shell tools (`mktemp`, `awk`, `cut`, `grep`, `sed`, `sort`, `tr`), and network access to pull `kindest/node:v1.37.0` and `busybox:1.38.0`. Use one Bash session from Setup through Cleanup. Save the three `QOSLAB_...` lines Setup prints in case your terminal closes unexpectedly. <!-- exam-version-literal: example 1.37 -->

Setup checks every required tool (including `kind`, `kubectl`, and Docker cgroup v2) **before** creating a directory or setting variables. It writes the Docker daemon ID to `$QOSLAB_DIR/docker-id` before creating the cluster, pins `kindest/node:v1.37.0` by its [kind v0.33.0 release digest](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), waits for the node, creates namespace `qos-lab`, waits for the `default` ServiceAccount ([ServiceAccount controller](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-controller), [ServiceAccount admission controller](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-admission-controller)), and confirms server version `v1.37.0`. Only after that final check passes does Setup set `QOSLAB_READY=true` to unlock the `qoslab` helper (`QOSLAB_CREATED=true` is set earlier so Cleanup works even if a later Setup step fails).

```bash
qoslab() {
  [[ ${QOSLAB_CREATED:-} == true && ${QOSLAB_READY:-} == true && -n ${QOSLAB_DIR:-} && -f $QOSLAB_DIR/kubeconfig ]] || {
    echo 'Lab cluster is not ready; run Setup until PASS before running tasks.' >&2
    return 1
  }
  command kubectl --kubeconfig "${QOSLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "${QOSLAB_DIR:?run the Setup block first}/cache" --request-timeout=30s \
    --context "kind-${QOSLAB_CLUSTER:?run the Setup block first}" --namespace "${QOSLAB_NS:-qos-lab}" "$@"
}
qoslab_must_fail() {  # usage: qoslab_must_fail '<expected text>' <qoslab args...>
  local out
  if out=$(qoslab "${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
qoslab_limits() {  # usage: qoslab_limits <pod>; prints container 0 cgroup cpu.max and memory.max
  qoslab exec "$1" -- timeout 20 sh -c \
    'p=$(sed -n "s/^0:://p" /proc/self/cgroup) && cat "/sys/fs/cgroup${p%/}/cpu.max" "/sys/fs/cgroup${p%/}/memory.max"'
}
qoslab_setup() {
  local tool client cgroup existing server
  if [[ -n ${QOSLAB_CREATED:-} || -n ${QOSLAB_DIR:-} ]]; then
    echo "This shell already records lab cluster '${QOSLAB_CLUSTER:-unknown}'; run the Cleanup block first." >&2
    return 1
  fi
  for tool in kind docker kubectl mktemp awk cut grep sed sort tr; do
    if ! command -v "$tool" >/dev/null 2>&1; then
      echo "Missing required tool '$tool'; install it and run Setup again." >&2
      return 1
    fi
  done
  if ! client=$(command kubectl version --client 2>/dev/null) ||
     [[ ! $client =~ (^|[[:space:]])Client[[:space:]]Version:[[:space:]]v1\.(36|37|38)\.[0-9]+ ]]; then
    echo 'Install a kubectl client from v1.36 to v1.38 before running Setup.' >&2
    return 1
  fi
  if ! cgroup=$(docker info --format '{{.CgroupVersion}}' 2>/dev/null); then
    echo 'This lab needs a running Docker daemon; start Docker and run Setup again.' >&2
    return 1
  fi
  if [[ $cgroup != 2 ]]; then
    echo "Docker reports cgroup version '${cgroup}'; Kubernetes 1.37 kubelet requires a cgroup v2 host." >&2
    return 1
  fi
  if ! QOSLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $QOSLAB_DOCKER_ID ]]; then
    echo 'Docker reported no daemon ID; start a healthy Docker daemon and run Setup again.' >&2
    unset QOSLAB_DOCKER_ID
    return 1
  fi
  if ! existing=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null); then
    echo 'Could not list kind clusters on this Docker daemon; verify kind and Docker, then run Setup again.' >&2
    unset QOSLAB_DOCKER_ID
    return 1
  fi
  QOSLAB_READY=false
  QOSLAB_BUSYBOX=busybox:1.38.0@sha256:a46257e06c82ad85242d0d38077d0a52d9896389ca60a1a59d3463db586e5fa4
  QOSLAB_DIR=$(mktemp -d /tmp/cka-qoslab.XXXXXXXX) || { unset QOSLAB_DOCKER_ID QOSLAB_READY QOSLAB_BUSYBOX; return 1; }
  QOSLAB_CLUSTER=cka-qoslab-$(printf %s "${QOSLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if grep -qx -- "$QOSLAB_CLUSTER" <<<"$existing"; then
    echo "Cluster '$QOSLAB_CLUSTER' already exists on this daemon; removing empty run directory — run Setup again for a new name." >&2
    rmdir -- "$QOSLAB_DIR"
    unset QOSLAB_DIR QOSLAB_CLUSTER QOSLAB_DOCKER_ID QOSLAB_READY QOSLAB_BUSYBOX
    return 1
  fi
  mkdir -p "$QOSLAB_DIR/outputs" &&
    printf '%s\n' "$QOSLAB_DOCKER_ID" > "$QOSLAB_DIR/docker-id" &&
    printf 'QOSLAB_DIR=%s\nQOSLAB_CLUSTER=%s\nQOSLAB_DOCKER_ID=%s\n' "$QOSLAB_DIR" "$QOSLAB_CLUSTER" "$QOSLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$QOSLAB_CLUSTER" \
      --config <(printf 'kind: Cluster\napiVersion: kind.x-k8s.io/v1alpha4\nnodes:\n- role: control-plane\n  extraMounts: [{hostPath: %s/docker-id, containerPath: /qoslab-%s, readOnly: true}]\n' "$QOSLAB_DIR" "${QOSLAB_DIR##*.}") \
      --kubeconfig "$QOSLAB_DIR/kubeconfig" --wait 180s \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  QOSLAB_CREATED=true
  command kubectl --kubeconfig "$QOSLAB_DIR/kubeconfig" --cache-dir "$QOSLAB_DIR/cache" \
    --request-timeout=30s --context "kind-$QOSLAB_CLUSTER" create namespace qos-lab &&
    command kubectl --kubeconfig "$QOSLAB_DIR/kubeconfig" --cache-dir "$QOSLAB_DIR/cache" \
      --request-timeout=30s --context "kind-$QOSLAB_CLUSTER" --namespace qos-lab \
      wait --for=create serviceaccount/default --timeout=60s --request-timeout=5s &&
    command kubectl --kubeconfig "$QOSLAB_DIR/kubeconfig" --cache-dir "$QOSLAB_DIR/cache" \
      --request-timeout=30s --context "kind-$QOSLAB_CLUSTER" \
      wait "node/${QOSLAB_CLUSTER}-control-plane" --for=condition=Ready --timeout=60s &&
    server=$(command kubectl --kubeconfig "$QOSLAB_DIR/kubeconfig" --cache-dir "$QOSLAB_DIR/cache" \
      --request-timeout=30s --context "kind-$QOSLAB_CLUSTER" version) || return 1
  if [[ $server =~ (^|[[:space:]])Server[[:space:]]Version:[[:space:]]v1\.37\.0($|[[:space:]]) ]]; then
    QOSLAB_READY=true
    echo 'PASS: the lab cluster runs Kubernetes v1.37.0 and qos-lab is ready.'
  else
    printf 'FAIL: expected server version v1.37.0, got:\n%s\n' "$server" >&2
    return 1
  fi
}
qoslab_setup
```

**If Setup fails (recovery paths):**

- **Missing tool, wrong `kubectl` minor, or cgroup v1:** Setup created no directory and left no variables set. Fix the tool or host prerequisite and run Setup again.
- **Shell already records an active run:** Run [Cleanup](#cleanup), then run Setup again.
- **Failed after `kind create cluster` (namespace, ServiceAccount, node readiness, or version check):** `QOSLAB_READY` stayed `false` and `QOSLAB_CREATED` is `true`, so tasks stay locked while Cleanup works immediately. Run [Cleanup](#cleanup) in this shell, fix the error reported, and run Setup again.
- **Interrupted during `kind create cluster`:** Wait for `kind` to exit. An interruption or [failed kubeconfig export](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/create.go#L133-L161) can leave a node container running before `QOSLAB_CREATED=true` is set. Verify `docker info --format '{{.ID}}'` matches both `$QOSLAB_DOCKER_ID` and `cat "${QOSLAB_DIR:?run Setup first}/docker-id"`, and check `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` for `$QOSLAB_CLUSTER`.
  - If listed, verify `docker ps -a --filter "label=io.x-k8s.kind.cluster=$QOSLAB_CLUSTER" --format '{{.Names}}'` shows only `${QOSLAB_CLUSTER}-control-plane` and `docker container inspect -f '{{range .Mounts}}{{println .Type .RW .Destination}}{{end}}' "${QOSLAB_CLUSTER}-control-plane"` includes the exact [read-only mount](https://docs.docker.com/engine/storage/bind-mounts/#use-a-read-only-bind-mount) `bind false /qoslab-${QOSLAB_DIR##*.}`. Only then set `QOSLAB_CREATED=true` and run [Cleanup](#cleanup).
  - If `kind get clusters` succeeded on that verified daemon and omitted `$QOSLAB_CLUSTER`, remove the run directory with `[[ ${QOSLAB_DIR:-} =~ ^/tmp/cka-qoslab\.[A-Za-z0-9]{8}$ && ! -L $QOSLAB_DIR ]] && kept_id=$(<"$QOSLAB_DIR/docker-id") && [[ -n $kept_id ]] && { rm -rf -- "$QOSLAB_DIR/cache" "$QOSLAB_DIR/outputs" && rm -f -- "$QOSLAB_DIR/kubeconfig" "$QOSLAB_DIR/kubeconfig.lock" "$QOSLAB_DIR/docker-id" && rmdir -- "$QOSLAB_DIR" && unset QOSLAB_DIR QOSLAB_CLUSTER QOSLAB_DOCKER_ID QOSLAB_READY QOSLAB_BUSYBOX || { printf '%s\n' "$kept_id" > "$QOSLAB_DIR/docker-id"; false; }; }`, then run Setup again.

### Task 1: Create One Pod in Each QoS Class

**Goal:** In `qos-lab`, create three running Ready pods using `$QOSLAB_BUSYBOX` (or any long-running image):

1. `guaranteed`: set **only** `limits: {cpu: 100m, memory: 64Mi}` (omit `requests` so you observe API server limit-to-request defaulting).
2. `burstable`: set `requests: {cpu: 50m, memory: 32Mi}` and `limits: {cpu: 100m, memory: 64Mi}`.
3. `besteffort`: omit all CPU and memory requests and limits.

<details>
<summary>Hint</summary>

Use `qoslab create -f -` (so a name clash cannot silently modify an existing object) with a multi-document YAML manifest, trap `TERM` in BusyBox (`trap "exit 0" TERM; sleep 86400 & wait`) so pods stop promptly when deleted, and wait with `qoslab wait pod/guaranteed pod/burstable pod/besteffort --for=condition=Ready --timeout=180s`.

</details>

<details>
<summary>Solution</summary>

```bash
qoslab create -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: guaranteed
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: ${QOSLAB_BUSYBOX:?run the Setup block first}
    command: ['sh', '-c', 'trap "exit 0" TERM; sleep 86400 & wait']
    resources:
      limits:
        cpu: 100m
        memory: 64Mi
---
apiVersion: v1
kind: Pod
metadata:
  name: burstable
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: ${QOSLAB_BUSYBOX:?run the Setup block first}
    command: ['sh', '-c', 'trap "exit 0" TERM; sleep 86400 & wait']
    resources:
      requests:
        cpu: 50m
        memory: 32Mi
      limits:
        cpu: 100m
        memory: 64Mi
---
apiVersion: v1
kind: Pod
metadata:
  name: besteffort
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: ${QOSLAB_BUSYBOX:?run the Setup block first}
    command: ['sh', '-c', 'trap "exit 0" TERM; sleep 86400 & wait']
EOF
  qoslab wait pod/guaranteed pod/burstable pod/besteffort --for=condition=Ready --timeout=180s
```

</details>

**Check:**

```bash
qoslab_check_t1() {
  local g b e
  g=$(qoslab get pod guaranteed -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}|{.status.qosClass}|{.spec.containers[0].resources.requests.cpu}|{.spec.containers[0].resources.requests.memory}|{.spec.containers[0].resources.limits.cpu}|{.spec.containers[0].resources.limits.memory}') || return 1
  b=$(qoslab get pod burstable -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}|{.status.qosClass}|{.spec.containers[0].resources.requests.cpu}|{.spec.containers[0].resources.requests.memory}|{.spec.containers[0].resources.limits.cpu}|{.spec.containers[0].resources.limits.memory}') || return 1
  e=$(qoslab get pod besteffort -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}|{.status.qosClass}|{.spec.containers[0].resources.requests.cpu}|{.spec.containers[0].resources.requests.memory}|{.spec.containers[0].resources.limits.cpu}|{.spec.containers[0].resources.limits.memory}') || return 1
  if [[ $g != 'True|Guaranteed|100m|64Mi|100m|64Mi' ]]; then
    echo "FAIL: guaranteed reads '$g', expected 'True|Guaranteed|100m|64Mi|100m|64Mi'." >&2
    return 1
  elif [[ $b != 'True|Burstable|50m|32Mi|100m|64Mi' ]]; then
    echo "FAIL: burstable reads '$b', expected 'True|Burstable|50m|32Mi|100m|64Mi'." >&2
    return 1
  elif [[ $e != 'True|BestEffort||||' ]]; then
    echo "FAIL: besteffort reads '$e', expected 'True|BestEffort||||'." >&2
    return 1
  fi
  echo 'PASS: guaranteed is Guaranteed with copied requests 100m and 64Mi; burstable is Burstable; besteffort is BestEffort.'
}
qoslab_check_t1
```

Expect `PASS: guaranteed is Guaranteed with copied requests 100m and 64Mi; burstable is Burstable; besteffort is BestEffort.` Notice that `guaranteed` stores requests of `100m` and `64Mi` even though you wrote only `limits`.

### Task 2: Read the Cgroup v2 Limits Written by the Kubelet

**Goal:** Read the cgroup v2 `cpu.max` and `memory.max` files from inside `guaranteed` and `besteffort`, and save each two-line output to `$QOSLAB_DIR/outputs/task2-guaranteed.txt` and `$QOSLAB_DIR/outputs/task2-besteffort.txt`. Predict both values before running the commands (`100m` CPU -> `10000 100000`; `64Mi` memory -> `67108864` bytes).

<details>
<summary>Hint</summary>

Use the `qoslab_limits` helper defined by Setup (`qoslab_limits guaranteed` and `qoslab_limits besteffort`) or inspect `/proc/self/cgroup` inside each container with `qoslab exec` and redirect stdout into `"${QOSLAB_DIR:?run the Setup block first}/outputs/task2-guaranteed.txt"` and `task2-besteffort.txt`.

</details>

<details>
<summary>Solution</summary>

```bash
: "${QOSLAB_DIR:?run the Setup block first}" &&
  qoslab_limits guaranteed > "$QOSLAB_DIR/outputs/task2-guaranteed.txt" &&
  qoslab_limits besteffort > "$QOSLAB_DIR/outputs/task2-besteffort.txt" &&
  cat "$QOSLAB_DIR/outputs/task2-guaranteed.txt" "$QOSLAB_DIR/outputs/task2-besteffort.txt"
```

</details>

**Check:**

```bash
qoslab_check_t2() {
  local gf bf g_file b_file g_live b_live
  gf="${QOSLAB_DIR:?run the Setup block first}/outputs/task2-guaranteed.txt"
  bf="${QOSLAB_DIR:?run the Setup block first}/outputs/task2-besteffort.txt"
  [[ -f $gf && -f $bf ]] || { echo 'FAIL: save both cgroup outputs under $QOSLAB_DIR/outputs/ first.' >&2; return 1; }
  g_file=$(<"$gf") && b_file=$(<"$bf") || return 1
  g_live=$(qoslab_limits guaranteed) && b_live=$(qoslab_limits besteffort) || return 1
  if [[ $g_live != $'10000 100000\n67108864' || $g_file != "$g_live" ]]; then
    printf 'FAIL: guaranteed cgroup file/live mismatch.\nfile:\n%s\nlive:\n%s\n' "$g_file" "$g_live" >&2
    return 1
  elif [[ $b_live != $'max 100000\nmax' || $b_file != "$b_live" ]]; then
    printf 'FAIL: besteffort cgroup file/live mismatch.\nfile:\n%s\nlive:\n%s\n' "$b_file" "$b_live" >&2
    return 1
  fi
  echo 'PASS: guaranteed has cpu.max=10000 100000 and memory.max=67108864; besteffort has max 100000 and max.'
}
qoslab_check_t2
```

Expect `PASS: guaranteed has cpu.max=10000 100000 and memory.max=67108864; besteffort has max 100000 and max.`

### Task 3: Resize a Running Pod In Place, Then Prove QoS-Change Refusal

**Goal:**

1. Patch running pod `burstable` through `--subresource resize` so container `app` requests `100m` CPU and has a `200m` CPU limit (keeping memory at `32Mi`/`64Mi`), and wait until the kubelet applies `200m` in `status.containerStatuses[0].resources.limits.cpu` and clears any `PodResizePending` / `PodResizeInProgress` condition.
2. Attempt a second `--subresource resize` on `burstable` that sets `requests.cpu=200m` and `requests.memory=64Mi` (matching both limits), verify the API server refuses it, and save the refusal message to `$QOSLAB_DIR/outputs/task3-refusal.txt`.

<details>
<summary>Hint</summary>

Use `qoslab patch pod burstable --subresource resize --patch '...'`, wait with `qoslab wait pod/burstable --for=jsonpath='{.status.containerStatuses[0].resources.limits.cpu}'=200m --timeout=120s`, then poll until both resize conditions are empty. For the refused resize, run `qoslab_must_fail 'Pod QOS Class may not change as a result of resizing' patch pod burstable --subresource resize --patch '...'` and save its output to `$QOSLAB_DIR/outputs/task3-refusal.txt`.

</details>

<details>
<summary>Solution</summary>

```bash
qoslab_t3_solve() {
  local i cond
  : "${QOSLAB_DIR:?run the Setup block first}" || return 1
  qoslab patch pod burstable --subresource resize \
    --patch '{"spec":{"containers":[{"name":"app","resources":{"requests":{"cpu":"100m"},"limits":{"cpu":"200m"}}}]}}' &&
    qoslab wait pod/burstable --timeout=120s \
      --for=jsonpath='{.status.containerStatuses[0].resources.limits.cpu}'=200m || return 1
  cond=unread
  for i in 1 2 3 4 5 6 7 8 9 10 11 12; do
    if ! cond=$(qoslab get pod burstable -o jsonpath='{.status.conditions[?(@.type=="PodResizePending")].type}{.status.conditions[?(@.type=="PodResizeInProgress")].type}'); then
      return 1
    elif [[ -z $cond ]]; then
      break
    fi
    sleep 5
  done
  [[ -z $cond ]] || { echo "FAIL: resize condition still present: $cond" >&2; return 1; }
  qoslab_must_fail 'Pod QOS Class may not change as a result of resizing' \
    patch pod burstable --subresource resize \
    --patch '{"spec":{"containers":[{"name":"app","resources":{"requests":{"cpu":"200m","memory":"64Mi"}}}]}}' \
    > "$QOSLAB_DIR/outputs/task3-refusal.txt" &&
    cat "$QOSLAB_DIR/outputs/task3-refusal.txt"
}
qoslab_t3_solve
```

</details>

**Check:**

```bash
qoslab_check_t3() {
  local state cond cgroup rf refusal
  rf="${QOSLAB_DIR:?run the Setup block first}/outputs/task3-refusal.txt"
  [[ -f $rf ]] || { echo 'FAIL: save the refused resize output to $QOSLAB_DIR/outputs/task3-refusal.txt.' >&2; return 1; }
  refusal=$(<"$rf") || return 1
  state=$(qoslab get pod burstable -o jsonpath='{.spec.containers[0].resources.requests.cpu}|{.spec.containers[0].resources.requests.memory}|{.status.containerStatuses[0].allocatedResources.cpu}|{.status.containerStatuses[0].resources.limits.cpu}|{.status.containerStatuses[0].restartCount}|{.status.qosClass}') || return 1
  cond=$(qoslab get pod burstable -o jsonpath='{.status.conditions[?(@.type=="PodResizePending")].type}{.status.conditions[?(@.type=="PodResizeInProgress")].type}') || return 1
  cgroup=$(qoslab_limits burstable) || return 1
  if [[ -n $cond ]]; then
    echo "FAIL: pod still has resize condition '$cond'." >&2
    return 1
  elif [[ $state != '100m|32Mi|100m|200m|0|Burstable' ]]; then
    echo "FAIL: burstable state reads '$state', expected '100m|32Mi|100m|200m|0|Burstable'." >&2
    return 1
  elif [[ $cgroup != $'20000 100000\n67108864' ]]; then
    printf 'FAIL: burstable cgroup reads:\n%s\nexpected 20000 100000 and 67108864.\n' "$cgroup" >&2
    return 1
  elif [[ $refusal != *'Pod QOS Class may not change as a result of resizing'* ]]; then
    echo "FAIL: $rf does not contain the QoS-change refusal message." >&2
    return 1
  fi
  echo 'PASS: burstable resized in place to 100m/200m with 0 restarts, cgroup updated to 20000 100000, and QoS-change resize was refused.'
}
qoslab_check_t3
```

Expect `PASS: burstable resized in place to 100m/200m with 0 restarts, cgroup updated to 20000 100000, and QoS-change resize was refused.`

### Task 4: Reproduce and Prove an OOM Kill From `lastState`

**Goal:** Create pod `memory-hog` in `qos-lab` with `limits.memory: 20Mi` that waits 5 seconds and runs `dd if=/dev/zero of=/dev/null bs=64M`, then wait until the container has been OOM-killed and restarted so `status.containerStatuses[0].lastState.terminated.reason` equals `OOMKilled`.

<details>
<summary>Hint</summary>

Create `memory-hog` with `qoslab create -f -` using `$QOSLAB_BUSYBOX` and `command: ['sh', '-c', 'sleep 5 && dd if=/dev/zero of=/dev/null bs=64M']`, then wait with `qoslab wait pod/memory-hog --timeout=180s --for=jsonpath='{.status.containerStatuses[0].lastState.terminated.reason}'=OOMKilled`.

</details>

<details>
<summary>Solution</summary>

```bash
qoslab create -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: memory-hog
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: ${QOSLAB_BUSYBOX:?run the Setup block first}
    command: ['sh', '-c', 'sleep 5 && dd if=/dev/zero of=/dev/null bs=64M']
    resources:
      limits:
        memory: 20Mi
EOF
  qoslab wait pod/memory-hog --timeout=180s \
    --for=jsonpath='{.status.containerStatuses[0].lastState.terminated.reason}'=OOMKilled
```

</details>

**Check:**

```bash
qoslab_check_t4() {
  local info
  info=$(qoslab get pod memory-hog -o jsonpath='{.spec.containers[0].resources.limits.memory}|{.status.containerStatuses[0].lastState.terminated.reason}|{.status.containerStatuses[0].lastState.terminated.exitCode}') || return 1
  if [[ $info != '20Mi|OOMKilled|137' ]]; then
    echo "FAIL: memory-hog reads '$info', expected '20Mi|OOMKilled|137'." >&2
    return 1
  fi
  echo 'PASS: memory-hog has limit 20Mi and lastState terminated with reason OOMKilled and exit code 137.'
}
qoslab_check_t4
```

Expect `PASS: memory-hog has limit 20Mi and lastState terminated with reason OOMKilled and exit code 137.` Remove `memory-hog` after verifying so it does not keep crash-looping during later tasks:

```bash
qoslab delete pod memory-hog --ignore-not-found --timeout=60s &&
  qoslab wait --for=delete pod/memory-hog --timeout=60s
```

### Task 5: Diagnose a Pending Pod With an Oversized Memory Request

**Goal:** Create pod `too-big` in `qos-lab` requesting `10m` CPU and `64Ti` memory, and wait until its `PodScheduled` condition reports `False`.

<details>
<summary>Hint</summary>

Create `too-big` with `requests: {cpu: 10m, memory: 64Ti}`, then wait with `qoslab wait pod/too-big --for=condition=PodScheduled=false --timeout=120s`.

</details>

<details>
<summary>Solution</summary>

```bash
qoslab create -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: too-big
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: ${QOSLAB_BUSYBOX:?run the Setup block first}
    command: ['sh', '-c', 'trap "exit 0" TERM; sleep 86400 & wait']
    resources:
      requests:
        cpu: 10m
        memory: 64Ti
EOF
  qoslab wait pod/too-big --for=condition=PodScheduled=false --timeout=120s
```

</details>

**Check:**

```bash
qoslab_check_t5() {
  local sched
  sched=$(qoslab get pod too-big -o jsonpath='{.spec.containers[0].resources.requests.memory}|{.status.phase}|{.status.conditions[?(@.type=="PodScheduled")].status}|{.status.conditions[?(@.type=="PodScheduled")].reason}|{.status.conditions[?(@.type=="PodScheduled")].message}') || return 1
  if [[ $sched != '64Ti|Pending|False|Unschedulable|0/1 nodes are available: 1 Insufficient memory.'* ]]; then
    echo "FAIL: too-big reads '$sched'." >&2
    return 1
  fi
  echo "PASS: too-big is Pending and Unschedulable: ${sched##*|}"
}
qoslab_check_t5
```

Expect `PASS: too-big is Pending and Unschedulable: 0/1 nodes are available: 1 Insufficient memory...`. Clean up `too-big` before Task 6:

```bash
qoslab delete pod too-big --ignore-not-found --timeout=60s &&
  qoslab wait --for=delete pod/too-big --timeout=60s
```

### Task 6: Update a Deployment's Resources and Prove Pod Replacement

**Goal:**

1. Create a 2-replica Deployment `web` (`app: web`) in `qos-lab` with no resource requests or limits, wait for its rollout, and save its initial `pod-template-hash` to `$QOSLAB_DIR/outputs/task6-old-hash.txt`.
2. Update `deployment/web` with `qoslab set resources` to `requests: cpu=50m,memory=32Mi` and `limits: cpu=100m,memory=64Mi`, wait for the new rollout to complete, and wait for the old template's pods to terminate.

<details>
<summary>Hint</summary>

Read the initial template hash with `qoslab get pods -l app=web -o jsonpath='{.items[0].metadata.labels.pod-template-hash}'` before running `qoslab set resources deployment/web --requests=cpu=50m,memory=32Mi --limits=cpu=100m,memory=64Mi`, then wait for `qoslab rollout status deployment/web --timeout=180s` and `qoslab wait --for=delete pod -l "app=web,pod-template-hash=$old_hash" --timeout=120s`.

</details>

<details>
<summary>Solution</summary>

```bash
qoslab_t6_solve() {
  local old_hash
  : "${QOSLAB_DIR:?run the Setup block first}" || return 1
  qoslab create -f - <<EOF &&
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 2
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      terminationGracePeriodSeconds: 5
      containers:
      - name: app
        image: ${QOSLAB_BUSYBOX:?run the Setup block first}
        command: ['sh', '-c', 'trap "exit 0" TERM; sleep 86400 & wait']
EOF
    qoslab rollout status deployment/web --timeout=180s &&
    old_hash=$(qoslab get pods -l app=web -o jsonpath='{.items[0].metadata.labels.pod-template-hash}') &&
    [[ -n $old_hash ]] &&
    printf '%s\n' "$old_hash" > "$QOSLAB_DIR/outputs/task6-old-hash.txt" &&
    qoslab set resources deployment/web --requests=cpu=50m,memory=32Mi --limits=cpu=100m,memory=64Mi &&
    qoslab rollout status deployment/web --timeout=180s &&
    qoslab wait --for=delete pod -l "app=web,pod-template-hash=$old_hash" --timeout=120s
}
qoslab_t6_solve
```

</details>

**Check:**

```bash
qoslab_check_t6() {
  local hf old_hash ready pods new_hash expected
  hf="${QOSLAB_DIR:?run the Setup block first}/outputs/task6-old-hash.txt"
  [[ -f $hf ]] || { echo 'FAIL: save the pre-update pod-template-hash to $QOSLAB_DIR/outputs/task6-old-hash.txt.' >&2; return 1; }
  old_hash=$(<"$hf") || return 1
  [[ -n $old_hash && $old_hash != *$'\n'* ]] || { echo "FAIL: invalid old hash '$old_hash'." >&2; return 1; }
  ready=$(qoslab get deployment web -o jsonpath='{.spec.replicas}|{.status.readyReplicas}') || return 1
  pods=$(qoslab get pods -l app=web -o jsonpath='{range .items[*]}{.metadata.labels.pod-template-hash}|{.status.conditions[?(@.type=="Ready")].status}|{.status.qosClass}|{.spec.containers[0].resources.requests.cpu}|{.spec.containers[0].resources.requests.memory}|{.spec.containers[0].resources.limits.cpu}|{.spec.containers[0].resources.limits.memory}{"\n"}{end}') || return 1
  new_hash=$(awk -F'|' 'NF {print $1}' <<<"$pods" | LC_ALL=C sort -u)
  expected="${new_hash}|True|Burstable|50m|32Mi|100m|64Mi"$'\n'"${new_hash}|True|Burstable|50m|32Mi|100m|64Mi"
  if [[ $ready != '2|2' ]]; then
    echo "FAIL: deployment/web replicas/ready reads '$ready', expected '2|2'." >&2
    return 1
  elif [[ -z $new_hash || $new_hash == *$'\n'* || $new_hash == "$old_hash" ]]; then
    printf 'FAIL: pods were not replaced from hash %s; got:\n%s\n' "$old_hash" "$pods" >&2
    return 1
  elif [[ $pods != "$expected" ]]; then
    printf 'FAIL: web pods read:\n%s\nexpected two Ready Burstable pods with 50m/32Mi requests and 100m/64Mi limits.\n' "$pods" >&2
    return 1
  fi
  echo "PASS: deployment/web replaced both pods (hash $old_hash -> $new_hash) as Ready Burstable pods with 50m/32Mi requests and 100m/64Mi limits."
}
qoslab_check_t6
```

Expect `PASS: deployment/web replaced both pods (hash <old> -> <new>) as Ready Burstable pods with 50m/32Mi requests and 100m/64Mi limits.` Remove `deployment/web` before Task 7 so `qos-lab` has room for the quota check:

```bash
qoslab delete deployment web --ignore-not-found --timeout=60s &&
  qoslab wait --for=delete pod -l app=web --timeout=120s
```

### Task 7: Enforce Namespace Policy With LimitRange and ResourceQuota

**Goal:**

1. Delete the Task 1 pods (`guaranteed`, `burstable`, `besteffort`) and wait until no pods remain in `qos-lab`.
2. Create LimitRange `container-defaults` (`type: Container`, `default: {cpu: 200m, memory: 64Mi}`, `defaultRequest: {cpu: 100m, memory: 32Mi}`, `max: {memory: 128Mi}`) and ResourceQuota `compute-quota` (`requests.memory: 48Mi`, `pods: "5"`), and wait until `status.hard.pods` reports `5`.
3. Create pod `defaulted` with **no** resources block and wait for it to become Ready.
4. Confirm `LimitRanger` rejects pod `too-large` (`limits.memory: 256Mi`) and save the refusal to `$QOSLAB_DIR/outputs/task7-limitrange-refusal.txt`.
5. Confirm `ResourceQuota` rejects a second resource-free pod `defaulted-2` (defaulted to `32Mi`, pushing requests to `64Mi > 48Mi`) and save the refusal to `$QOSLAB_DIR/outputs/task7-quota-refusal.txt`.

<details>
<summary>Hint</summary>

After creating the LimitRange and ResourceQuota, wait with `qoslab wait resourcequota/compute-quota --for=jsonpath='{.status.hard.pods}'=5 --timeout=60s` before creating `defaulted` (until the quota controller initializes `status`, admission rejects pods). Use `qoslab_must_fail` to verify and capture both refusal messages.

</details>

<details>
<summary>Solution</summary>

```bash
: "${QOSLAB_DIR:?run the Setup block first}" &&
  qoslab delete pod guaranteed burstable besteffort --ignore-not-found --timeout=60s &&
  qoslab wait --for=delete pod --all --timeout=120s &&
  qoslab create -f - <<'EOF' &&
apiVersion: v1
kind: LimitRange
metadata:
  name: container-defaults
spec:
  limits:
  - type: Container
    default:
      cpu: 200m
      memory: 64Mi
    defaultRequest:
      cpu: 100m
      memory: 32Mi
    max:
      memory: 128Mi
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
  qoslab wait resourcequota/compute-quota --for=jsonpath='{.status.hard.pods}'=5 --timeout=60s &&
  qoslab run defaulted --restart=Never --image="${QOSLAB_BUSYBOX:?run the Setup block first}" -- sh -c 'trap "exit 0" TERM; sleep 86400 & wait' &&
  qoslab wait pod/defaulted --for=condition=Ready --timeout=120s &&
  qoslab_must_fail 'maximum memory usage per Container is 128Mi, but limit is 256Mi' create -f - <<EOF > "$QOSLAB_DIR/outputs/task7-limitrange-refusal.txt" &&
apiVersion: v1
kind: Pod
metadata:
  name: too-large
spec:
  containers:
  - name: app
    image: ${QOSLAB_BUSYBOX:?run the Setup block first}
    command: ['sleep', '86400']
    resources:
      limits:
        memory: 256Mi
EOF
  qoslab_must_fail 'exceeded quota: compute-quota, requested: requests.memory=32Mi, used: requests.memory=32Mi, limited: requests.memory=48Mi' \
    run defaulted-2 --restart=Never --image="${QOSLAB_BUSYBOX:?run the Setup block first}" -- sleep 86400 \
    > "$QOSLAB_DIR/outputs/task7-quota-refusal.txt" &&
  cat "$QOSLAB_DIR/outputs/task7-limitrange-refusal.txt" "$QOSLAB_DIR/outputs/task7-quota-refusal.txt"
```

</details>

**Check:**

```bash
qoslab_check_t7() {
  local def note used names lr_file q_file lr_out q_out
  lr_file="${QOSLAB_DIR:?run the Setup block first}/outputs/task7-limitrange-refusal.txt"
  q_file="${QOSLAB_DIR:?run the Setup block first}/outputs/task7-quota-refusal.txt"
  [[ -f $lr_file && -f $q_file ]] || { echo 'FAIL: save both admission refusal outputs under $QOSLAB_DIR/outputs/.' >&2; return 1; }
  lr_out=$(<"$lr_file") && q_out=$(<"$q_file") || return 1
  def=$(qoslab get pod defaulted -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}|{.spec.containers[0].resources.requests.cpu}|{.spec.containers[0].resources.requests.memory}|{.spec.containers[0].resources.limits.cpu}|{.spec.containers[0].resources.limits.memory}|{.status.qosClass}') || return 1
  note=$(qoslab get pod defaulted -o jsonpath='{.metadata.annotations.kubernetes\.io/limit-ranger}') || return 1
  used=$(qoslab get resourcequota compute-quota -o "jsonpath={.status.used.pods}|{.status.used['requests.memory']}") || return 1
  names=$(qoslab get pods -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}') || return 1
  if [[ $def != 'True|100m|32Mi|200m|64Mi|Burstable' ]]; then
    echo "FAIL: defaulted reads '$def', expected 'True|100m|32Mi|200m|64Mi|Burstable'." >&2
    return 1
  elif [[ $note != 'LimitRanger plugin set:'* ]]; then
    echo "FAIL: missing LimitRanger annotation on defaulted (got '$note')." >&2
    return 1
  elif [[ $used != '1|32Mi' ]]; then
    echo "FAIL: compute-quota used reads '$used', expected '1|32Mi'." >&2
    return 1
  elif [[ $names != defaulted ]]; then
    echo "FAIL: qos-lab holds [$names], expected only defaulted." >&2
    return 1
  elif [[ $lr_out != *'maximum memory usage per Container is 128Mi, but limit is 256Mi'* ]]; then
    echo "FAIL: $lr_file does not contain the LimitRanger max-memory refusal." >&2
    return 1
  elif [[ $q_out != *'exceeded quota: compute-quota'* ]]; then
    echo "FAIL: $q_file does not contain the ResourceQuota refusal." >&2
    return 1
  fi
  echo 'PASS: LimitRanger defaulted pod defaulted, recorded the annotation, and LimitRanger and ResourceQuota each refused their oversized pod.'
}
qoslab_check_t7
```

Expect `PASS: LimitRanger defaulted pod defaulted, recorded the annotation, and LimitRanger and ResourceQuota each refused their oversized pod.`

### Task 8: Verify Pod-Level Resources QoS and Terminal Pods Under Quota

**Goal:** In a fresh practice namespace `podlevel-lab` inside this same lab cluster:

1. Create ResourceQuota `pod-count-quota` tracking both `pods: "2"` (non-terminal pods) and `count/pods: "2"` (all stored Pod objects), and wait for its `status.hard.pods` to equal `2`.
2. Create pod `pod-level-guaranteed` with **no** container-level `resources` block, setting pod-level `spec.resources` with matching `requests` and `limits` (`cpu: 100m, memory: 64Mi`), and wait for it to be Ready.
3. Run a one-shot pod `done-once` (`restartPolicy: Never`, `command: ['true']`) and wait until its phase becomes `Succeeded`.
4. Confirm that `pod-level-guaranteed` has `status.qosClass == Guaranteed`, and that `pod-count-quota` reports `used.pods == 1` (non-terminal only) while `used['count/pods'] == 2` (all stored pods).

<details>
<summary>Hint</summary>

Set `QOSLAB_NS=podlevel-lab` per command so `qoslab` targets `podlevel-lab` without touching `qos-lab`. Create the namespace and wait for `serviceaccount/default` first, then create the quota and pods. Wait for `done-once` to reach `Succeeded` with `QOSLAB_NS=podlevel-lab qoslab wait pod/done-once --for=jsonpath='{.status.phase}'=Succeeded --timeout=120s`, and wait for `pod-count-quota` to reflect `used.pods=1` and `used['count/pods']=2`.

</details>

<details>
<summary>Solution</summary>

```bash
qoslab create namespace podlevel-lab &&
  QOSLAB_NS=podlevel-lab qoslab wait --for=create serviceaccount/default --timeout=60s &&
  QOSLAB_NS=podlevel-lab qoslab create -f - <<'EOF' &&
apiVersion: v1
kind: ResourceQuota
metadata:
  name: pod-count-quota
spec:
  hard:
    pods: "2"
    count/pods: "2"
EOF
  QOSLAB_NS=podlevel-lab qoslab wait resourcequota/pod-count-quota --for=jsonpath='{.status.hard.pods}'=2 --timeout=60s &&
  QOSLAB_NS=podlevel-lab qoslab create -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: pod-level-guaranteed
spec:
  terminationGracePeriodSeconds: 5
  resources:
    requests:
      cpu: 100m
      memory: 64Mi
    limits:
      cpu: 100m
      memory: 64Mi
  containers:
  - name: app
    image: ${QOSLAB_BUSYBOX:?run the Setup block first}
    command: ['sh', '-c', 'trap "exit 0" TERM; sleep 86400 & wait']
---
apiVersion: v1
kind: Pod
metadata:
  name: done-once
spec:
  restartPolicy: Never
  containers:
  - name: job
    image: ${QOSLAB_BUSYBOX:?run the Setup block first}
    command: ['true']
EOF
  QOSLAB_NS=podlevel-lab qoslab wait pod/pod-level-guaranteed --for=condition=Ready --timeout=120s &&
  QOSLAB_NS=podlevel-lab qoslab wait pod/done-once --for=jsonpath='{.status.phase}'=Succeeded --timeout=120s &&
  QOSLAB_NS=podlevel-lab qoslab wait resourcequota/pod-count-quota --for=jsonpath='{.status.used.pods}'=1 --timeout=60s &&
  QOSLAB_NS=podlevel-lab qoslab wait resourcequota/pod-count-quota --for="jsonpath={.status.used['count/pods']}"=2 --timeout=60s
```

</details>

**Check:**

```bash
qoslab_check_t8() {
  local ns pl done_phase q_used
  ns="${QOSLAB_NS:-podlevel-lab}"
  pl=$(QOSLAB_NS=$ns qoslab get pod pod-level-guaranteed -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}|{.status.qosClass}|{.spec.resources.requests.cpu}|{.spec.resources.requests.memory}|{.spec.resources.limits.cpu}|{.spec.resources.limits.memory}|{.spec.containers[0].resources.requests.cpu}|{.spec.containers[0].resources.limits.memory}') || return 1
  done_phase=$(QOSLAB_NS=$ns qoslab get pod done-once -o jsonpath='{.status.phase}') || return 1
  q_used=$(QOSLAB_NS=$ns qoslab get resourcequota pod-count-quota -o "jsonpath={.status.used.pods}|{.status.used['count/pods']}") || return 1
  if [[ $pl != 'True|Guaranteed|100m|64Mi|100m|64Mi||' ]]; then
    echo "FAIL: pod-level-guaranteed reads '$pl', expected 'True|Guaranteed|100m|64Mi|100m|64Mi||'." >&2
    return 1
  elif [[ $done_phase != Succeeded ]]; then
    echo "FAIL: done-once phase is '$done_phase', expected 'Succeeded'." >&2
    return 1
  elif [[ $q_used != '1|2' ]]; then
    echo "FAIL: pod-count-quota used pods|count/pods reads '$q_used', expected '1|2'." >&2
    return 1
  fi
  echo 'PASS: pod-level spec.resources gave Guaranteed QoS with empty container resources, and quota counts pods=1 (non-terminal) vs count/pods=2 (all stored).'
}
qoslab_check_t8
```

Expect `PASS: pod-level spec.resources gave Guaranteed QoS with empty container resources, and quota counts pods=1 (non-terminal) vs count/pods=2 (all stored).`

### Prediction Cards

Each card states a common misconception. Decide why it is wrong before opening the answer.

**Card A: The scheduler places a pod by watching live CPU and memory usage, so a quiet node in `kubectl top` can always take another pod.** An administrator observes low instantaneous utilization on a worker node and expects the scheduler to bind incoming workloads there regardless of existing pod resource reservations.

<details>
<summary>Check your prediction</summary>

Failure layer: confusing live node utilization with request accounting. Next action: run `kubectl describe node NODE_NAME` and compare `Allocatable` with `Allocated resources`; the default scheduler compares effective requests against allocatable capacity, so a node with low live usage still refuses a pod once existing requests fill the budget.

</details>

**Card B: A memory request prevents `OOMKilled`. Only a missing memory limit can kill the container.** A developer configures memory requests for an application and assumes the container cannot be terminated as long as the host has free memory.

<details>
<summary>Check your prediction</summary>

Failure layer: mistaking a scheduling reservation for a runtime ceiling. Next action: check the container's `limits.memory` and `lastState.terminated`; the kernel kills the container whenever its memory crosses the cgroup's `memory.max`, regardless of request size, and a container with no limit can still be killed in a node-wide OOM.

</details>

**Card C: With no CPU limit, the container is killed when it uses more CPU than its request.** A platform engineer worries that an unconstrained process bursting above its CPU request during traffic spikes will be terminated by the runtime.

<details>
<summary>Check your prediction</summary>

Failure layer: treating compressible CPU like incompressible memory. Next action: inspect the container's `cpu.max`; without a CPU limit it reads `max 100000`, so the container may use spare CPU on the node and its request sets relative weight only under contention. CPU use above a request never kills a container, and a CPU limit only throttles it.

</details>

**Card D: A pod with a memory limit and no CPU limit (and no pod-level `spec.resources`) is Guaranteed because a limit is set.** An operator defines a memory limit on a container and assumes Kubernetes grants the strongest eviction protection because an explicit upper bound exists.

<details>
<summary>Check your prediction</summary>

Failure layer: misreading the QoS criteria. Next action: read `status.qosClass`; without pod-level `spec.resources`, `Guaranteed` requires non-zero CPU and memory limits with matching requests on every app and init container (or matching non-zero CPU and memory requests and limits in `spec.resources`). A pod omitting a CPU limit is `Burstable`.

</details>

### Success Criteria

- [ ] Read each QoS class from `status.qosClass` and explained the requests the API server copied from limits
- [ ] Read the CPU quota and memory limit from each container's cgroup v2 files
- [ ] Resized a running pod in place, proved it from `status` and the container's cgroup, and verified the QoS-change refusal
- [ ] Proved an OOM kill from `lastState.terminated.reason` and exit code `137`
- [ ] Diagnosed a `Pending` pod from `PodScheduled=False` (`Unschedulable`, `Insufficient memory`)
- [ ] Updated a Deployment with `kubectl set resources` and proved its pods were replaced by a new `pod-template-hash`
- [ ] Matched LimitRange defaulting and both LimitRanger / ResourceQuota refusals to the admission plugin that produced them
- [ ] Verified pod-level `spec.resources` Guaranteed QoS and `pods` vs `count/pods` quota accounting on a terminal pod
- [ ] Removed the lab cluster and run directory with the ownership-checked Cleanup block

### Cleanup

Remove only what Setup created: this run's `kind` cluster and its private `/tmp/cka-qoslab.*` directory. Copied alone into a new terminal where Setup never ran, Cleanup touches nothing and exits cleanly. When a session is active, Cleanup derives the cluster name from `QOSLAB_DIR`, verifies `QOSLAB_CLUSTER`, compares the live Docker daemon ID against both `QOSLAB_DOCKER_ID` and `$QOSLAB_DIR/docker-id`, checks the single node container and its read-only mount, deletes the cluster through `--kubeconfig "$QOSLAB_DIR/kubeconfig"`, confirms `kind get clusters` omits it, removes lab-owned files (`cache`, `outputs`, `kubeconfig`), restores `docker-id` if `rmdir` fails, and unsets all run variables and helpers.

```bash
qoslab_cleanup() {
  local clusters cluster daemon recorded extra
  if [[ -z ${QOSLAB_CREATED:-} && -z ${QOSLAB_DIR:-} ]]; then
    echo 'No active qoslab session in this shell; nothing removed.'
    return 0
  fi
  [[ ${QOSLAB_CREATED:-} == true && ${QOSLAB_DIR:-} =~ ^/tmp/cka-qoslab\.[A-Za-z0-9]{8}$ && -d $QOSLAB_DIR && -n ${QOSLAB_DOCKER_ID:-} ]] || {
    echo 'This session has incomplete lab state; nothing removed. Check Setup recovery before retrying.' >&2
    return 1
  }
  cluster=cka-qoslab-$(printf %s "${QOSLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if [[ -n ${QOSLAB_CLUSTER:-} && $QOSLAB_CLUSTER != "$cluster" ]]; then
    echo "QOSLAB_CLUSTER '$QOSLAB_CLUSTER' does not belong to $QOSLAB_DIR (expected '$cluster'); nothing removed." >&2
    return 1
  fi
  [[ -O $QOSLAB_DIR && ! -L $QOSLAB_DIR && -f $QOSLAB_DIR/docker-id && -O $QOSLAB_DIR/docker-id && ! -L $QOSLAB_DIR/docker-id ]] || return 1
  if ! recorded=$(<"$QOSLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$QOSLAB_DOCKER_ID" ]]; then
    echo "The daemon record $QOSLAB_DIR/docker-id is missing or differs from QOSLAB_DOCKER_ID; nothing removed." >&2
    return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run Cleanup again." >&2
    return 1
  fi
  clusters=$(docker ps -a --filter "label=io.x-k8s.kind.cluster=$cluster" --format '{{.Names}}') || return 1
  [[ -z $clusters ]] || {
    [[ $clusters == "$cluster-control-plane" ]] &&
      extra=$(docker container inspect -f '{{range .Mounts}}{{println .Type .RW .Destination}}{{end}}' "$clusters") &&
      grep -Fxq "bind false /qoslab-${QOSLAB_DIR##*.}" <<<"$extra"
  } || {
    echo "Cannot verify this run's single node and read-only mount. Nothing removed." >&2
    return 1
  }
  [[ -z $clusters ]] ||
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$QOSLAB_DIR/kubeconfig" || return 1
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $QOSLAB_DIR until deletion of $cluster is confirmed." >&2
    return 1
  fi
  if grep -qx -- "$cluster" <<<"$clusters"; then
    echo "kind still lists $cluster; run the Cleanup block again." >&2
    return 1
  fi
  rm -rf -- "$QOSLAB_DIR/cache" "$QOSLAB_DIR/outputs" &&
    rm -f -- "$QOSLAB_DIR/kubeconfig" "$QOSLAB_DIR/kubeconfig.lock" || return 1
  if ! extra=$(find "$QOSLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
    echo "Cluster $cluster is gone, but $QOSLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run Cleanup again." >&2
    return 1
  fi
  rm -f -- "$QOSLAB_DIR/docker-id" && rmdir -- "$QOSLAB_DIR" || { printf '%s\n' "$recorded" > "$QOSLAB_DIR/docker-id"; false; } || return 1
  echo "Removed kind cluster $cluster and $QOSLAB_DIR."
  unset QOSLAB_CREATED QOSLAB_READY QOSLAB_CLUSTER QOSLAB_DIR QOSLAB_DOCKER_ID QOSLAB_BUSYBOX QOSLAB_NS
  unset -f qoslab qoslab_must_fail qoslab_limits qoslab_setup qoslab_t3_solve qoslab_t6_solve \
    qoslab_check_t1 qoslab_check_t2 qoslab_check_t3 qoslab_check_t4 qoslab_check_t5 \
    qoslab_check_t6 qoslab_check_t7 qoslab_check_t8
}
if ! qoslab_cleanup; then
  echo 'qoslab_cleanup stopped before it finished; run variables were kept so you can fix the error above and run Cleanup again.' >&2
  false
fi
```

Expect `Deleting cluster "cka-qoslab-..."` followed by `Removed kind cluster cka-qoslab-<suffix> and /tmp/cka-qoslab.<suffix>.`

**Cleanup recovery notes:**

- **Unexpected files in `$QOSLAB_DIR`:** Move your own files out of `$QOSLAB_DIR` and run Cleanup again; `docker-id` and your variables remain intact.
- **`failed to update kubeconfig`:** Remove only the lab kubeconfig and its lock (`rm -f -- "${QOSLAB_DIR:?run Setup first}/kubeconfig" "${QOSLAB_DIR:?run Setup first}/kubeconfig.lock"`) and run Cleanup again.
- **Wrong Docker daemon:** Switch your Docker context or `DOCKER_HOST` back to the daemon Setup used and run Cleanup again.
- **If you lose the Bash session**, copy the saved `QOSLAB_DIR` and `QOSLAB_CLUSTER` assignments into a fresh Bash shell using only your own original private directory. Read `QOSLAB_DOCKER_ID=$(<"$QOSLAB_DIR/docker-id")` and compare it with your saved ID. Stop if the assignments are missing, the read fails, or the IDs differ. Follow the [Setup recovery checks](#setup) before setting `QOSLAB_CREATED=true`, then run Cleanup again.

## Sources

Every technical statement above was verified on 2027-01-02 against the Kubernetes 1.37 documentation (`v1-37.docs.kubernetes.io`) and the `v1.37.0` source tree; where prose and source differ, this lesson follows the source. <!-- exam-version-literal: historical 1.37 -->

- [Resource Management for Pods and Containers (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/) and [pod defaulting (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go) — requests, limits, CPU/memory units, effective pod resources, pod-level `spec.resources`, and `SetDefaults_Pod`. <!-- exam-version-literal: example 1.37 -->
- [Pod Lifecycle — Pod phase (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase) — `Pending` covers both waiting to be scheduled and downloading container images. <!-- exam-version-literal: example 1.37 -->
- [Pod Quality of Service Classes (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/) and [QoS computation (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/helper/qos/qos.go) — Guaranteed, Burstable, and BestEffort rules for both container-level and pod-level resources. <!-- exam-version-literal: example 1.37 -->
- [Node-pressure Eviction (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/), [defaults_linux.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/defaults_linux.go), and [helpers.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go) — default hard eviction thresholds, `mergeDefaultEvictionSettings`, memory/disk eviction ranking, `oom_score_adj`, DaemonSets, and periodic polling delay before `MemoryPressure`. <!-- exam-version-literal: example 1.37 -->
- [Reserve Compute Resources for System Daemons (v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/reserve-compute-resources/#node-allocatable) — node `Capacity` vs `Allocatable`. <!-- exam-version-literal: example 1.37 -->
- [About cgroup v2 (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cgroups/#cgroup-v2), [kubelet cgroup helpers (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/cm/helpers_linux.go), and [kubelet container cgroup settings (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container_linux.go) — cgroup v2 requirement (`failCgroupV1`), CFS quota (`cpu.max`), `memory.max`, and container-level OOM kill (`singleProcessOOMKill`). <!-- exam-version-literal: example 1.37 -->
- [Kubernetes node OOM killer tests (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/test/e2e_node/oomkiller_linux_test.go) — BusyBox `dd` block-buffer OOM probe.
- [Limit Ranges (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/), [Configure Default CPU Requests and Limits (v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/manage-resources/cpu-default-namespace/#create-a-namespace), and [LimitRanger (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/limitranger/admission.go) — defaulting, `kubernetes.io/limit-ranger` annotation, effective pod resource checks for `type: Pod`, and resize validation. <!-- exam-version-literal: example 1.37 -->
- [Resource Quotas (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/) and [pod quota evaluator (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/quota/v1/evaluator/core/pods.go) — compute quotas, `pods` (non-terminal) vs `count/pods` (all stored), scopes, and pod-level resources exception. <!-- exam-version-literal: example 1.37 -->
- [Admission Controllers (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/) and [admission plugin order (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/options/plugins.go) — `LimitRanger` before `ResourceQuota`, and `PodResizeValidator`. <!-- exam-version-literal: example 1.37 -->
- [Resize CPU and Memory Resources assigned to Containers (v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/), [Resize Pod-level Resources (v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-pod-resources/), [Assign Pod-level Resources (v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/assign-pod-level-resources/), [validation.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go), [PodResizeValidator (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/podresize/admission.go), [kuberuntime_manager.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_manager.go), and [allocation handlers (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/allocation/handlers.go) — resize validation, `PodResizeValidator` requests-vs-allocatable check, `Deferred`/`Infeasible` conditions, and `NotRequired` vs `RestartContainer` memory-decrease behavior. <!-- exam-version-literal: example 1.37 -->
- [Feature Gates (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go), [Feature Gates Reference (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/), and [kubelet configuration (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubelet/config/v1beta1/types.go) — feature stages and default kubelet flags. <!-- exam-version-literal: example 1.37 -->
- [kubectl set resources (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_resources/), [kubectl top (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_top/), [kubectl create (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/), and [Metrics Server](https://github.com/kubernetes-sigs/metrics-server). <!-- exam-version-literal: example 1.37 -->
- [Pod API Reference (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/), [LimitRange API Reference (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/policy-resources/limit-range-v1/), [ResourceQuota API Reference (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/policy-resources/resource-quota-v1/), [Pod Priority and Preemption (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#interactions-of-pod-priority-and-qos), and [Vertical Pod Autoscaling (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/). <!-- exam-version-literal: example 1.37 -->
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), [kind v0.33.0 create.go](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/create.go), and [kubectl Version Skew Policy (v1.37)](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl). <!-- exam-version-literal: example 1.37 -->
- Container images: `busybox:1.38.0` pinned by index digest (`sha256:a46257e06c82ad85242d0d38077d0a52d9896389ca60a1a59d3463db586e5fa4`) in the lab; `nginx:1.30.8` in theory examples.

## Next Module

[Module 2.6: Scheduling](../module-2.6-scheduling/) - Node selection, affinity, taints, and tolerations.
