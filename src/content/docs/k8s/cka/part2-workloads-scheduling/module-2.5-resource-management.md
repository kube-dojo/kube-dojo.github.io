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

Resource management turns that kind of surprise into explicit promises. A **request** tells the scheduler how much CPU or memory a pod needs before placement ([Requests and limits](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#requests-and-limits)). A **limit** tells the kubelet and container runtime where to enforce a ceiling after the pod starts ([How Kubernetes applies resource requests and limits](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-limits-are-run)). A **LimitRange** injects default requests and limits for containers and validates per-container, per-pod, or per-PersistentVolumeClaim (PVC) resource bounds inside one namespace ([Limit Ranges](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/), [LimitRanger (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/limitranger/admission.go)). A **ResourceQuota** caps aggregate consumption across a namespace ([Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/)).

**Lesson advice.** The CKA exam tests this because the same mechanics show up in daily troubleshooting. A `Pending` pod may be waiting for capacity rather than crashing. A restarting pod may be crossing a memory limit rather than hitting a code bug. A slow pod may be throttled by a tight CPU limit even though its probes pass. Connecting each symptom to the Kubernetes component that produced it saves time under exam pressure.

Think of a node like a hotel, requests like reservations, and limits like room-occupancy rules. The scheduler assigns rooms based on reservations, not on guesses about how many guests are in the lobby right now. Once guests arrive, a memory limit works like a hard fire-code cap that ends the process if crossed, while a CPU limit works like a time-share rule that slows a busy guest without killing it.

## Resource Contracts: Requests, Limits, and Units

Kubernetes splits resource management into scheduling intent and runtime enforcement ([Requests and limits](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#requests-and-limits)). A **request** is the amount of CPU or memory the scheduler reserves when choosing a node for a pod. A **limit** is the maximum amount a container may consume while running. Both fields sit together under `resources`, but they answer different questions.

The manifest below shows a standard container contract. It reserves `100m` of CPU and `128Mi` of memory for scheduling, while permitting the container to burst up to `500m` of CPU and `256Mi` of memory at runtime. For its CPU and memory fit check, the default scheduler reads only the pod's effective requests, not its limits or live usage — though placement still depends on other scheduling constraints such as taints, node affinity, ports, and volumes ([How Pods with resource requests are scheduled](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-requests-are-scheduled), [default scheduler plugins (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/apis/config/v1/default_plugins.go)). Setting a tiny request makes placement easier, but it also leaves the pod exposed during node memory pressure because any memory used above the request counts as borrowed capacity.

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

A request can appear even when you did not write a `requests` block. When a container sets a limit for a resource without a matching request, the API server's pod defaulting (`SetDefaults_Pod`) copies that limit into the request as it decodes the pod, before any **admission plugin** (an API-server module that mutates or validates objects before storing them) runs ([pod defaulting (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go)). Because defaulting runs before admission, a LimitRange `defaultRequest` does not replace a request already copied from a limit for that resource. A container with `limits: {cpu: 500m, memory: 256Mi}` and no `requests` block is therefore stored with requests of `500m` and `256Mi`. Core pod defaulting does not do the reverse — it never copies a request into a limit — though a namespace `LimitRange` can still inject a missing container limit at admission, and a pod-level limit can still constrain the container at runtime ([Unspecified and zero limits](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#unspecified-and-zero-limits), [LimitRanger (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/limitranger/admission.go)).

**Pause and predict:** Suppose a pod requests `100m` CPU and `128Mi` memory alongside a `256Mi` memory limit without setting any CPU limit. Which value governs node scheduling, which threshold can terminate the process, and which resource can burst above its reservation?

<details>
<summary>Check your prediction</summary>

Requests (`100m` CPU and `128Mi` memory) are what the default scheduler checks against each node's allocatable capacity during placement. The `256Mi` memory limit is the runtime ceiling that can trigger an `OOMKilled` termination if the container tries to exceed it. CPU has no limit set, so the container can burst above `100m` whenever spare CPU time is available on the node.

| Aspect | Requests | Limits |
|--------|----------|--------|
| Purpose | Reservation used for placement | Ceiling enforced while running |
| Read by | Default scheduler, quota, eviction ranking | Kubelet and container runtime (Linux control groups, or cgroups) |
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

CPU is measured in **CPU units**, where `1` equals one physical or virtual core on the node and `1000m` (one thousand millicpu, often called millicores) also equals one core ([CPU resource units](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#meaning-of-cpu)). Dropping or adding the `m` suffix changes the quantity by a factor of 1,000. Effective CPU precision is `1m` (one millicpu): write `5m` instead of `0.005`, and avoid finer fractions such as `0.0005`, which pod defaulting rounds up to `1m` ([pod defaulting (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go#L40-L49)).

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

- **Container-level aggregate:** Regular **init containers** run one at a time before application containers start, so their effective contribution is the largest single init container request, not their sum. Native **sidecar containers** (init containers with `restartPolicy: Always`) stay running alongside application containers, so their requests add to the application containers' sum and to every subsequent init container. The effective pod request is the higher of the running-containers sum and the peak init-container phase, plus any **Pod overhead** (extra CPU and memory declared by a `RuntimeClass` for pod infrastructure).
- **Pod-level resources (`spec.resources`):** Enabled by default in Kubernetes 1.37 (Beta since 1.34 via `PodLevelResources`), you can set CPU, memory, and hugepages requests and limits directly on the Pod (`spec.resources`) so containers inside the Pod share a single budget ([Pod-level resource specification](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#pod-level-resource-specification)). For scheduling and quota accounting, each resource named in `spec.resources` replaces the container aggregate for that resource ([Assign Pod-level CPU and memory resources](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/assign-pod-level-resources/), [resource helpers (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/resource/helpers.go)). For QoS classification, however, whenever `spec.resources` sets any supported pod-level resource (CPU, memory, or hugepages), Kubernetes 1.37 evaluates `status.qosClass` solely from `spec.resources` without falling back to container-level CPU or memory fields — so setting only pod-level hugepages with no pod-level CPU or memory classifies the pod `BestEffort` even if its containers specify CPU and memory ([QoS computation (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/helper/qos/qos.go)). <!-- exam-version-literal: historical 1.34 1.37 -->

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
│   → Fits memory budget (500Mi ≤ 1Gi)                           │
│   → Eligible for this node (subject to other constraints)      │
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

**Node-pressure eviction** is separate from scheduling failure because it acts on active pods already bound to a node (including bound `Pending` pods as well as running pods, [kubelet active pods (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go)). The kubelet watches eviction signals and sets node conditions (`MemoryPressure`, `DiskPressure`, `PIDPressure`) when thresholds are crossed ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)). On Linux nodes, the kubelet's default **hard eviction thresholds** — which have no threshold grace period and begin eviction without waiting, using a 1-second termination grace override (`immediateEvictionGracePeriodSeconds = 1` in [eviction_manager.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/eviction_manager.go)) — are ([Hard eviction thresholds](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#hard-eviction-thresholds), [defaults_linux.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/defaults_linux.go)):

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

- **CPU limit (`cpu.max`):** The kubelet converts the CPU limit into a **CFS (Completely Fair Scheduler) quota** in microseconds per configured period — `100000` µs (100 ms) by default ([kubelet cgroup helpers (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/cm/helpers_linux.go), [kubelet defaults (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go)). A `500m` limit becomes `50000 100000` (50 ms of CPU time per 100 ms period across all cores). With the default 100 ms period and neither a container-level nor a pod-level CPU limit (or when the kubelet disables CPU quota for containers granted exclusive CPUs), `cpu.max` shows `max 100000` ([kubelet container cgroup settings (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container_linux.go)).
- **Memory limit (`memory.max`):** The kubelet writes the memory limit in bytes, so `256Mi` becomes `268435456` and an unset limit shows `max`.

**CPU throttling** is subtle because time-averaged metrics hide it. `kubectl top pod` may report modest average CPU while a bursty service suffers tail-latency spikes because it burns through its 100 ms quota early and waits for the next period. A throttled container stays alive with zero restarts and often passes readiness probes between bursts. **Lesson advice.** Raising only the CPU request does not lift a throttling ceiling (only changing or removing the CPU limit does), while raising only the CPU limit does not reserve more CPU during scheduling.

**Memory limits** fail loudly. When charged memory in a container cannot be brought under `memory.max` by kernel page reclaim, the kernel's **OOM (Out Of Memory) killer** can send **SIGKILL** (signal 9) — or an allocation path can return an error — and when killed, Kubernetes records the container's termination with `reason: OOMKilled` and usually exit code `137` (`128 + 9`) ([cgroup v2 memory interface](https://www.kernel.org/doc/html/latest/admin-guide/cgroup-v2.html#memory-interface-files)). On cgroup v2 nodes, kubelet defaults `singleProcessOOMKill` to `false`, marking the container cgroup as one OOM unit so every process in the container is killed together ([kubelet configuration (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubelet/config/v1beta1/types.go), [kubelet container cgroup settings (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container_linux.go)).

Because any forced `SIGKILL` produces exit code `137`, check `reason` (`OOMKilled`), not exit code `137` alone:

```bash
# Syntax — replace POD_NAME and NAMESPACE with your target pod
# Read the previous termination reason and exit code of the first container
kubectl get pod POD_NAME -n NAMESPACE \
  -o jsonpath='{.status.containerStatuses[0].lastState.terminated.reason} {.status.containerStatuses[0].lastState.terminated.exitCode}{"\n"}'

kubectl describe pod POD_NAME -n NAMESPACE | grep -A5 'Last State'
```

An `OOMKilled` reason does not always mean the container crossed its own `memory.max`. When the entire node runs out of memory faster than the kubelet can evict pods, the kernel OOM killer picks a victim by its OOM score (`oom_score_adj`), so even a container with no memory limit can be killed ([Node out of memory behavior](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-out-of-memory-behavior)). Moreover, because the kubelet polls **cAdvisor** (the container resource-usage collector built into the kubelet) periodically, a rapid memory spike can trigger a node-wide kernel OOM before the node condition flips to `MemoryPressure=True` ([kubelet may not observe memory pressure right away](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#kubelet-may-not-observe-memory-pressure-right-away)). Seeing `MemoryPressure=False` therefore does **not** rule out a fast node-wide OOM; compare the container's memory usage against its limit, check node events, and inspect node kernel logs when investigating.

The probe manifest below uses BusyBox `dd` with a 64 MiB block size (`count=1`) inside a `20Mi` memory limit — the same allocation probe technique used in the [Kubernetes node OOM killer tests (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/test/e2e_node/oomkiller_linux_test.go). Because the cgroup limit caps host memory at `20Mi`, the probe cannot starve the node. **Lesson advice.** Never run an OOM probe in a shared production namespace; run it only in your isolated lab in [Task 4](#task-4-reproduce-and-prove-an-oom-kill-from-laststate).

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
    command: ['sh', '-c', 'sleep 5 && dd if=/dev/zero of=/dev/null bs=64M count=1']
    resources:
      limits:
        memory: "20Mi"     # dd allocates a ~64Mi buffer and crosses memory.max
```

Hypothetical scenario: a web container restarts every few minutes with abrupt log endings and `Last State: Terminated, Reason: OOMKilled`. Restarting the Deployment again will not fix it. Decide whether legitimate traffic needs a higher memory limit (and matching realistic request) or whether the application has a memory leak that will eventually cross any limit.

## Quality of Service Classes and Eviction Behavior

Kubernetes assigns every pod a **Quality of Service (QoS) class** (`status.qosClass`) at creation, and that class never changes for the life of the pod ([Pod Quality of Service Classes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/), [QoS computation (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/helper/qos/qos.go)). Only CPU and memory affect QoS; `ephemeral-storage` does not.

How Kubernetes computes `status.qosClass` depends on whether the pod uses **pod-level resources** (`spec.resources`, Beta and on by default in Kubernetes 1.37) or **container-level resources** ([Guaranteed criteria](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#guaranteed), [Burstable criteria](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#burstable), [BestEffort criteria](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#besteffort)): <!-- exam-version-literal: historical 1.37 -->

| QoS Class | Container-level rule (when `spec.resources` sets no supported pod-level resource; all app and init containers) | Pod-level rule (when `spec.resources` sets any supported pod-level resource) | Kubelet `oom_score_adj` (`v1.37.0`) |
|-----------|-----------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|-------------------------------------|
| **Guaranteed** | Every container has non-zero CPU and memory limits, and each request equals its limit | `spec.resources` has non-zero CPU and memory limits, and each request equals its limit | `-997` (least likely to be killed in a node-wide OOM) |
| **Burstable** | Does not meet Guaranteed, and at least one container sets a CPU or memory request or limit | Does not meet Guaranteed, and `spec.resources` sets at least one CPU or memory request or limit | `3` to `999` (larger memory request gives a lower score) |
| **BestEffort** | No container sets any CPU or memory request or limit | `spec.resources` sets no CPU or memory request or limit (for example, only pod-level hugepages) | `1000` (most likely to be killed in a node-wide OOM) |

For an ordinary Burstable container without pod-level memory requests, kubelet `v1.37.0` computes `1000 - (1000 × memoryRequestBytes) / machineMemoryCapacityBytes` clamped to `3..999` (the v1.37 docs still print `2`; sidecars, pod-level memory requests, and node-critical pods have adjustments; [kubelet QoS policy (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/qos/policy.go), [Node out of memory behavior](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-out-of-memory-behavior)). <!-- exam-version-literal: historical 1.37 -->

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

Under **disk pressure** (`nodefs` or `imagefs` space or inodes), QoS classes do not apply because QoS ignores `ephemeral-storage`. For filesystem space (`nodefs.available`, `imagefs.available`), the kubelet ranks pods by whether usage exceeds their `ephemeral-storage` request, then by priority, then by excess over that request. For inode signals (`nodefs.inodesFree`, `imagefs.inodesFree`), pods cannot request inodes, so any positive inode usage counts as exceeding first, followed by priority (with a `v1.37.0` tie-break against `ephemeral-storage` request; [Pod selection for kubelet eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#pod-selection-for-kubelet-eviction), [helpers.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go)).

**Pause and predict:** Consider a pod with container requests of `100m` CPU and `128Mi` memory, a memory limit of `256Mi`, no CPU limit, and no `spec.resources`. What QoS class does Kubernetes assign, and what happens if the container allocates and touches `300Mi` of memory?

<details>
<summary>Check your prediction</summary>

The pod is `Burstable` because it has no CPU limit and its memory request (`128Mi`) does not equal its memory limit (`256Mi`). If the container touches enough memory that cgroup memory charges cannot be brought under its `256Mi` `memory.max` by page reclaim, the kernel can OOM-kill it (or fail the allocation) regardless of QoS class — even a `Guaranteed` pod can be OOM-killed when it crosses its own memory limit ([cgroup v2 memory interface](https://www.kernel.org/doc/html/latest/admin-guide/cgroup-v2.html#memory-interface-files)).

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
| `Container` | Each app container and init container individually: `default`, `defaultRequest`, `min`, `max`, `maxLimitRequestRatio` (maximum allowed limit-to-request ratio) |
| `Pod` | The pod's **effective** spec-based requests and limits (not a blind sum of every container): `min`, `max`, `maxLimitRequestRatio` |
| `PersistentVolumeClaim` | Storage requests on each PVC: `min`, `max` |

Why the `type: Pod` distinction matters: in `PodValidateLimitFunc`, `LimitRanger` uses a spec-based effective calculation — taking the higher of the running-containers sum and any sequential non-sidecar init container, and substituting pod-level CPU and memory from `spec.resources` when set ([LimitRanger (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/limitranger/admission.go)). Unlike the scheduler's full pod calculation ([resource helpers (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/resource/helpers.go)), `v1.37.0` `LimitRanger` omits Pod overhead and does not substitute pod-level hugepages. A pod with two sequential `128Mi` init containers and one `64Mi` app container therefore has an effective memory limit of `128Mi` (not `320Mi`) and passes a `type: Pod` maximum of `200Mi`.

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

- **Compute keys** (`requests.cpu`, `requests.memory`, `limits.cpu`, `limits.memory`, `hugepages-<size>`, and shorthands `cpu` and `memory` for requests) sum across **non-terminal** pods whose deletion grace period has not expired ([Quota for infrastructure resources](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/#compute-resource-quota), [pod quota evaluator (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/quota/v1/evaluator/core/pods.go)).
- **Pod count keys (`pods` vs `count/pods`):** The `pods` key tracks only **non-terminal** pods (phase not `Succeeded` or `Failed`) that have not passed an expired deletion grace period — a pod marked for deletion whose `deletionGracePeriodSeconds` has elapsed stops counting toward `pods` and compute quota even while its phase is still non-terminal. To cap **every** Pod object stored in etcd regardless of phase or deletion state — including completed, failed, or stuck-terminating pods — use the generic object-count key `count/pods` ([Quota on object count](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/#quota-on-object-count), [pod quota evaluator (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/quota/v1/evaluator/core/pods.go)).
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

Quota checks fail at **admission time** (`Forbidden`, with an error naming `exceeded quota:` or `failed quota:`), before the scheduler sees the pod. When a quota tracks a compute resource such as `requests.cpu`, every new pod must specify that resource on every container unless a LimitRange supplies defaults or `spec.resources` sets any supported pod-level resource. In `v1.37.0`, when any supported pod-level resource is set, `podEvaluator` skips the entire legacy per-container CPU and memory presence check (not per quota key) — so setting only pod-level memory satisfies the presence check even when the quota tracks `requests.cpu`, while effective CPU requests still count toward quota usage if present ([pod quota evaluator (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/quota/v1/evaluator/core/pods.go)). Otherwise the API server rejects the pod with `failed quota: ... must specify requests.cpu`.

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

Then preview or apply a patch against the `resize` subresource and verify the applied resources in **`status`**, not only in `spec` (which holds desired values even before the kubelet acts). The syntax below includes `--dry-run=server -o yaml` so it only previews the result; removing `--dry-run=server` mutates the live pod in your active context (and restarts the container if its `resizePolicy` is `RestartContainer`):

```bash
# Syntax — server-side dry-run preview; replace POD_NAME, NAMESPACE, and CONTAINER_NAME
# (Task 3 runs a live resize inside the isolated lab cluster)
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

| Capability | Field or subresource | Stage in 1.37 <!-- exam-version-literal: example 1.37 --> | Feature gate |
|------------|----------------------|---------------|--------------|
| In-place resize of container CPU and memory | Pod `--subresource resize` | Stable since 1.35, locked on <!-- exam-version-literal: historical 1.35 --> | `InPlacePodVerticalScaling` |
| In-place resize of running non-sidecar init containers | Pod `--subresource resize` | Stable in 1.37, locked on <!-- exam-version-literal: historical 1.37 --> | `InPlacePodVerticalScalingInitContainers` |
| Admission refusal when resized requests exceed node allocatable | `PodResizeValidator` admission plugin | Enabled since 1.36 <!-- exam-version-literal: historical 1.36 --> | none (admission plugin) |
| Pod-level resources (`spec.resources` for scheduling, quota, QoS) | `spec.resources` | Beta since 1.34, on by default <!-- exam-version-literal: historical 1.34 --> | `PodLevelResources` |
| In-place resize of pod-level resources | Pod `--subresource resize` | Beta since 1.36, on by default <!-- exam-version-literal: historical 1.36 --> | `InPlacePodLevelResourcesVerticalScaling` |
| Scheduler preemption for a `Deferred` resize | Scheduler preemption | Alpha in 1.37, off by default <!-- exam-version-literal: historical 1.37 --> | `InPlacePodVerticalScalingSchedulerPreemption` |
| In-place resize of memory-backed `emptyDir` volumes | `spec.volumes[].emptyDir.sizeLimit` | Alpha in 1.37, off by default <!-- exam-version-literal: historical 1.37 --> | `InPlacePodVerticalScalingMemoryBackedVolumes` |
| Memory QoS on cgroup v2 (`memory.high` throttling, `memory.min`/`memory.low`) | kubelet `memoryThrottlingFactor` and `memoryReservationPolicy` | Beta in 1.37, on by default; both kubelet settings default to off (`None`/unset) until configured <!-- exam-version-literal: historical 1.37 --> | `MemoryQoS` |

:::caution[Kubernetes 1.38 difference]
The CKA exam environment runs Kubernetes {{exam-version cka}}, so the table above matches an exam cluster. In Kubernetes 1.38, [pod-level resources](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L476) and [in-place resize of pod-level resources](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L474) are Stable and locked on. [Scheduler preemption for a `Deferred` resize](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L344) is Beta and on by default: the scheduler can evict lower-priority pods on the node to make room for a higher-priority pod's resize and sets a [`SchedulerEvaluationCompleted`](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L348) condition once the resize fits. On 1.37 that gate is off, so a `Deferred` resize waits until room appears. <!-- exam-version-literal: historical 1.37 1.38 -->

On cgroup v2 nodes whose kubelet sets `swapBehavior: LimitedSwap`, 1.38 also changes swap: a pod whose pod-level memory request equals its pod-level memory limit gets no swap, even if one of its containers requests less memory than its limit ([1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L432), [1.38 release blog](https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/#pod-level-resources-swap)). On 1.37 the kubelet [decides swap per container](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container_linux.go#L303-L328), so that container can still receive swap. <!-- exam-version-literal: historical 1.37 1.38 -->
:::

**Lesson advice.** Choose the right scope when changing resources: use `--subresource resize` for immediate mitigation on a single running pod, update a Deployment's pod template to replace all replicas consistently — targeting the intended context, namespace, Deployment, and container (`-c`) and previewing with `--dry-run=client` before rolling out, because omitting `-c` rewrites resources on all app and init containers including sidecars ([`set_resources.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/set/set_resources.go), [Updating a Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#updating-a-deployment); Task 6 practices `kubectl set resources`) — and commit the change to your version-controlled manifest so future deployments do not revert it.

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
- **CPU and memory limits fail differently:** Crossing a CPU limit throttles execution via the cgroup's CFS quota (`cpu.max`), whereas charged memory that cannot be brought under `memory.max` by kernel reclaim can trigger the OOM killer (`OOMKilled`, usually exit code `137`) ([How Kubernetes applies resource requests and limits](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-limits-are-run), [cgroup v2 memory interface](https://www.kernel.org/doc/html/latest/admin-guide/cgroup-v2.html#memory-interface-files)).
- **Guaranteed QoS has two paths in 1.37:** Without pod-level resources, every app and init container must set matching non-zero CPU and memory requests and limits; with pod-level `spec.resources` set (Beta, on by default in 1.37), matching non-zero pod-level CPU and memory requests and limits make the pod `Guaranteed` even if individual containers omit resource fields ([Guaranteed criteria](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#guaranteed)). <!-- exam-version-literal: historical 1.37 -->
- **Kubelet eviction ranking does not sort by QoS label:** Under memory pressure, the kubelet sorts by usage-above-requests, then pod priority, then excess over request; QoS class sets `oom_score_adj` for kernel node-wide OOM kills and predicts eviction order because of how requests are configured ([Pod selection for kubelet eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#pod-selection-for-kubelet-eviction)).

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Assuming every `Pending` pod failed scheduling | `Pending` also covers pods bound to a node that are still pulling images | Check `PodScheduled` first; debug capacity only when `PodScheduled=False` |
| No requests set | The manifest works in a quiet test namespace, hiding the missing reservation | Set measured CPU and memory requests, or configure LimitRange defaults |
| Using `M` or `m` instead of `Mi` | Decimal, milli, and binary suffixes look similar in a fast review | Standardize on `Mi` and `Gi` for memory; `400m` of memory is 0.4 bytes |
| Confusing `pods` with `count/pods` in ResourceQuota | Expecting `pods` to cap completed Job pods | Use `pods` for active non-terminal pods (excluding terminal or expired-deletion pods) and `count/pods` for all stored Pod objects |
| Treating `type: Pod` LimitRange as a sum of all containers | Adding sequential init containers to app containers by hand | Compute `LimitRanger`'s spec-based effective pod resources (peak sequential init vs running containers sum, with pod-level CPU/memory overrides) |
| Quota without LimitRange defaults | A compute ResourceQuota requires every container to declare that resource unless defaults or pod-level `spec.resources` apply | Pair compute quotas with LimitRange defaults so ordinary manifests are admitted |
| Reading `MemoryPressure=False` as proof against node-wide OOM | Kubelet polls cAdvisor periodically, so fast spikes can OOM before the condition flips | Correlate container memory usage vs limit, node events, and kernel OOM logs |
| Proving an in-place resize from `spec` | `spec` stores desired values even while the resize is `Deferred` or `InProgress` | Read `status.containerStatuses[].resources`, `allocatedResources`, and resize conditions |
| Resizing one pod owned by a Deployment | Direct pod resize feels fast during an incident, leaving the Deployment template stale | Update the Deployment template (previewing first and naming the target container with `-c`) and version-controlled manifest for durable changes |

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

Add a `LimitRange` with `defaultRequest` (and usually `default`) values for CPU and memory. A quota tracking `requests.cpu` requires every container to declare a CPU request unless defaults or pod-level `spec.resources` apply. Because the `LimitRanger` admission plugin runs before `ResourceQuota`, it fills missing requests first so ordinary pods are admitted and still counted against the namespace budget.

</details>

<details>
<summary>Question 5: During node memory pressure, a node runs a Guaranteed pod, a Burstable pod using more memory than its request, and a BestEffort pod using 50Mi, all at the same PriorityClass. Which pods are evicted first, and why?</summary>

Both the BestEffort pod (whose request is 0, so 50Mi exceeds its request) and the Burstable pod exceeding its memory request belong to the first eviction group. Within that group, at equal priority, the kubelet evicts whichever pod has the larger excess (`usage - request`) first ([Pod selection for kubelet eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#pod-selection-for-kubelet-eviction)). The Guaranteed pod is within its requests and sits in the last group.

</details>

<details>
<summary>Question 6: You resize a running pod owned by a Deployment using <code>--subresource resize</code>, and the resize succeeds. Why is that not enough as a permanent fix?</summary>

Patching `--subresource resize` modifies only the live Pod object, not the Deployment's pod template. The next rollout, scale-up, or pod replacement creates new pods from the unchanged template with the old resource contract. Update the Deployment template (previewing first and specifying `-c` when targeting a specific container) and commit the change to your version-controlled manifest.

</details>

<details>
<summary>Question 7: A Burstable pod needs more CPU. You send an in-place resize that makes both CPU and memory requests equal their limits, and the API server rejects it. Why, and what change succeeds?</summary>

Making both CPU and memory requests equal their limits would change the pod's QoS class from `Burstable` to `Guaranteed`, which in-place resize forbids (`Pod QOS Class may not change as a result of resizing`). Raise the CPU request and limit while keeping at least one existing resource's request different from its limit (a previously set limit cannot be removed by resize — omitting it in a strategic merge patch preserves the existing limit, and deleting its key is rejected; only a limit that was already absent remains unset) so the pod stays `Burstable` ([validation.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L6919-L6948)). If the workload should become `Guaranteed`, update the owning controller template and replace the pod.

</details>

## Hands-On Exercise

In this exercise you practice eight core resource-management tasks on a disposable Kubernetes 1.37 `kind` cluster: QoS classes, cgroup v2 limits, in-place CPU resize, `OOMKilled` diagnosis, `Pending` scheduling diagnosis, Deployment resource updates, `LimitRange` + `ResourceQuota` admission policy, and pod-level `spec.resources` with `pods` vs `count/pods` quota accounting. Each task gives a **Goal**, a **Hint**, a hidden **Solution**, and a short **Check**; try solving each goal with `kubectl` before opening the solution. <!-- exam-version-literal: example 1.37 -->

### Setup

This step creates a one-node Kubernetes 1.37 `kind` cluster named `kubedojo-cka25` and sets `qos-lab` as your default namespace; allow 1–2 minutes for cluster creation and image pulls. You need Docker (on a cgroup v2 Linux host), `kind` v0.33.0, and `kubectl` `v1.36`–`v1.38` ([version skew policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)). Continue when `kubectl get nodes` shows `kubedojo-cka25-control-plane` as `Ready`. <!-- exam-version-literal: example 1.37 -->

```bash
export KUBECONFIG="$HOME/kubedojo-cka25.yaml"   # this terminal now talks only to the practice cluster
export KUBERC=off
kind create cluster --name kubedojo-cka25 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl create namespace qos-lab
kubectl config set-context --current --namespace=qos-lab
kubectl wait --for=create serviceaccount/default --timeout=60s
kubectl get nodes
```

In every other terminal, run the `export` line first. If creating fails because the cluster exists, run [Cleanup](#cleanup) and begin again.

### Task 1: Create One Pod in Each QoS Class

**Goal:** In `qos-lab`, create three running Ready pods using `busybox:1.38.0` (each with container name `app`):

1. `guaranteed`: set **only** `limits: {cpu: 100m, memory: 64Mi}` (omit `requests` so you observe API server limit-to-request defaulting).
2. `burstable`: set `requests: {cpu: 50m, memory: 32Mi}` and `limits: {cpu: 100m, memory: 64Mi}`.
3. `besteffort`: omit all CPU and memory requests and limits.

<details>
<summary>Hint</summary>

Create all three pods from one multi-document manifest with `kubectl create -f -`, trap `TERM` in BusyBox (`trap "exit 0" TERM; sleep 86400 & wait`) so deletion is fast, and wait with `kubectl wait pod/guaranteed pod/burstable pod/besteffort --for=condition=Ready --timeout=180s`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: guaranteed
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: busybox:1.38.0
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
    image: busybox:1.38.0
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
    image: busybox:1.38.0
    command: ['sh', '-c', 'trap "exit 0" TERM; sleep 86400 & wait']
EOF
kubectl wait pod/guaranteed pod/burstable pod/besteffort --for=condition=Ready --timeout=180s
```

</details>

**Check:**

```bash
kubectl get pod guaranteed burstable besteffort \
  -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,QOS:.status.qosClass,CONTAINER:.spec.containers[0].name,REQ_CPU:.spec.containers[0].resources.requests.cpu,REQ_MEM:.spec.containers[0].resources.requests.memory,LIM_CPU:.spec.containers[0].resources.limits.cpu,LIM_MEM:.spec.containers[0].resources.limits.memory'
```

Expected output: `guaranteed` (`True`, `Guaranteed`, `app`, `100m`, `64Mi`, `100m`, `64Mi` — requests copied from `limits`), `burstable` (`True`, `Burstable`, `app`, `50m`, `32Mi`, `100m`, `64Mi`), and `besteffort` (`True`, `BestEffort`, `app`, `<none>` across all four columns).
If any pod is missing, `READY` is not `True`, `CONTAINER` is not `app`, or `QOS`/resource columns differ, Task 1 is incomplete.

### Task 2: Read the Cgroup v2 Limits Written by the Kubelet

**Goal:** Read the cgroup v2 `cpu.max` and `memory.max` files inside `guaranteed` and `besteffort`. Predict both before running (`100m` CPU -> `10000 100000`; `64Mi` memory -> `67108864` bytes).

<details>
<summary>Hint</summary>

Inside a container on cgroup v2, `/proc/self/cgroup` holds `0::<path>`. Read `/sys/fs/cgroup<path>/cpu.max` and `/sys/fs/cgroup<path>/memory.max` with `kubectl exec`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl exec guaranteed -- sh -c 'p=$(sed -n "s/^0:://p" /proc/self/cgroup) && cat "/sys/fs/cgroup${p%/}/cpu.max" "/sys/fs/cgroup${p%/}/memory.max"'
kubectl exec besteffort -- sh -c 'p=$(sed -n "s/^0:://p" /proc/self/cgroup) && cat "/sys/fs/cgroup${p%/}/cpu.max" "/sys/fs/cgroup${p%/}/memory.max"'
```

</details>

**Check:**

Expected output from the two commands above: `guaranteed` prints `10000 100000` and `67108864`; `besteffort` prints `max 100000` and `max`.
If `guaranteed` prints `max 100000` or a different byte count, check its limits in Task 1.

### Task 3: Resize a Running Pod In Place, Then Prove QoS-Change Refusal

**Goal:**

1. Patch running pod `burstable` through `--subresource resize` so container `app` requests `100m` CPU and has a `200m` CPU limit (keeping memory at `32Mi`/`64Mi`), and wait for `status.containerStatuses[0].resources.limits.cpu` to become `200m` with no restart.
2. Attempt a second `--subresource resize` setting `requests.cpu=200m` and `requests.memory=64Mi` (matching both limits) and observe the API server refusing the QoS-class change.

<details>
<summary>Hint</summary>

Patch with `kubectl patch pod burstable --subresource resize --patch '...'`, wait with `kubectl wait pod/burstable --for=jsonpath='{.status.containerStatuses[0].resources.limits.cpu}'=200m --timeout=120s`, then send the second patch with `requests.cpu=200m` and `requests.memory=64Mi`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl patch pod burstable --subresource resize \
  --patch '{"spec":{"containers":[{"name":"app","resources":{"requests":{"cpu":"100m"},"limits":{"cpu":"200m"}}}]}}'
kubectl wait pod/burstable --for=jsonpath='{.status.containerStatuses[0].resources.limits.cpu}'=200m --timeout=120s
kubectl patch pod burstable --subresource resize \
  --patch '{"spec":{"containers":[{"name":"app","resources":{"requests":{"cpu":"200m","memory":"64Mi"}}}]}}'
```

The third command fails as expected with `Forbidden: Pod QOS Class may not change as a result of resizing`.

</details>

**Check:**

```bash
kubectl get pod burstable -o jsonpath='restarts={.status.containerStatuses[0].restartCount} qos={.status.qosClass} req={.spec.containers[0].resources.requests.cpu}/{.spec.containers[0].resources.requests.memory} alloc={.status.containerStatuses[0].allocatedResources.cpu} applied={.status.containerStatuses[0].resources.requests.cpu}/{.status.containerStatuses[0].resources.limits.cpu} cond={.status.conditions[?(@.type=="PodResizePending")].type}{.status.conditions[?(@.type=="PodResizeInProgress")].type}{"\n"}'
kubectl exec burstable -- sh -c 'p=$(sed -n "s/^0:://p" /proc/self/cgroup) && cat "/sys/fs/cgroup${p%/}/cpu.max" "/sys/fs/cgroup${p%/}/memory.max"'
```

Expected output: `restarts=0 qos=Burstable req=100m/32Mi alloc=100m applied=100m/200m cond=`, followed by `20000 100000` and `67108864` (if `cond=` still shows `PodResizeInProgress`, wait a few seconds and re-run the check).
If `applied=` is still `50m/100m`, `restarts` increased, or `cpu.max` is still `10000 100000`, the in-place resize did not apply cleanly.

### Task 4: Reproduce and Prove an OOM Kill From `lastState`

**Goal:** Create pod `memory-hog` with `limits.memory: 20Mi` whose container sleeps 5 seconds and reads one 64 MiB block (`bs=64M count=1`) from `/dev/zero` to `/dev/null`, then wait until `lastState.terminated.reason` is `OOMKilled`.

<details>
<summary>Hint</summary>

Create `memory-hog` with `kubectl create -f -` using `busybox:1.38.0` and `command: ['sh', '-c', 'sleep 5 && dd if=/dev/zero of=/dev/null bs=64M count=1']`, then wait with `kubectl wait pod/memory-hog --for=jsonpath='{.status.containerStatuses[0].lastState.terminated.reason}'=OOMKilled --timeout=180s`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: memory-hog
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: busybox:1.38.0
    command: ['sh', '-c', 'sleep 5 && dd if=/dev/zero of=/dev/null bs=64M count=1']
    resources:
      limits:
        memory: 20Mi
EOF
kubectl wait pod/memory-hog --for=jsonpath='{.status.containerStatuses[0].lastState.terminated.reason}'=OOMKilled --timeout=180s
```

</details>

**Check:**

```bash
kubectl get pod memory-hog -o jsonpath='limit={.spec.containers[0].resources.limits.memory} reason={.status.containerStatuses[0].lastState.terminated.reason} exit={.status.containerStatuses[0].lastState.terminated.exitCode} restarts={.status.containerStatuses[0].restartCount}{"\n"}'
```

Expected output: `limit=20Mi reason=OOMKilled exit=137 restarts=1` (or higher `restarts`; if `restarts=0`, wait a few seconds and re-run).
If `limit` is not `20Mi`, `reason` is `Error` or empty instead of `OOMKilled`, or `exit` is not `137`, the container was not OOM-killed under a `20Mi` limit. Remove `memory-hog` so it does not keep crash-looping:

```bash
kubectl delete pod memory-hog --ignore-not-found --wait=true
```

### Task 5: Diagnose a Pending Pod With an Oversized Memory Request

**Goal:** Create pod `too-big` requesting `10m` CPU and `64Ti` memory, and wait until its `PodScheduled` condition reports `False`.

<details>
<summary>Hint</summary>

Create `too-big` with `requests: {cpu: 10m, memory: 64Ti}`, then wait with `kubectl wait pod/too-big --for=condition=PodScheduled=false --timeout=120s`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: too-big
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: busybox:1.38.0
    command: ['sh', '-c', 'trap "exit 0" TERM; sleep 86400 & wait']
    resources:
      requests:
        cpu: 10m
        memory: 64Ti
EOF
kubectl wait pod/too-big --for=condition=PodScheduled=false --timeout=120s
```

</details>

**Check:**

```bash
kubectl get pod too-big -o jsonpath='req={.spec.containers[0].resources.requests.cpu}/{.spec.containers[0].resources.requests.memory} phase={.status.phase} scheduled={.status.conditions[?(@.type=="PodScheduled")].status} reason={.status.conditions[?(@.type=="PodScheduled")].reason} msg={.status.conditions[?(@.type=="PodScheduled")].message}{"\n"}'
```

Expected output: `req=10m/64Ti phase=Pending scheduled=False reason=Unschedulable msg=0/1 nodes are available: 1 Insufficient memory. ...`.
If `req` is not `10m/64Ti`, `scheduled` is not `False`, or `msg` does not mention `Insufficient memory`, the pod is missing a required request or failed for another reason. Remove `too-big` before Task 6:

```bash
kubectl delete pod too-big --ignore-not-found --wait=true
```

### Task 6: Update a Deployment's Resources and Prove Pod Replacement

**Goal:**

1. Create a 2-replica Deployment `web` (`app: web`, container `app`) with no resource requests or limits, and wait for its rollout.
2. Update `deployment/web` with `kubectl set resources -c app` to `requests: cpu=50m,memory=32Mi` and `limits: cpu=100m,memory=64Mi`, and wait for the new rollout to complete.

<details>
<summary>Hint</summary>

Wait for the initial rollout with `kubectl rollout status deployment/web --timeout=180s`, run `kubectl set resources deployment/web -c app --requests=cpu=50m,memory=32Mi --limits=cpu=100m,memory=64Mi`, and wait for the second rollout to complete.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create -f - <<'EOF'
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
        image: busybox:1.38.0
        command: ['sh', '-c', 'trap "exit 0" TERM; sleep 86400 & wait']
EOF
kubectl rollout status deployment/web --timeout=180s
kubectl set resources deployment/web -c app --requests=cpu=50m,memory=32Mi --limits=cpu=100m,memory=64Mi
kubectl rollout status deployment/web --timeout=180s
```

</details>

**Check:**

```bash
kubectl get deployment web -o jsonpath='gen={.metadata.generation} replicas={.spec.replicas}/{.status.readyReplicas}{"\n"}'
kubectl get rs -l app=web -o custom-columns='NAME:.metadata.name,DESIRED:.spec.replicas,READY:.status.readyReplicas,RESOURCES:.spec.template.spec.containers[0].resources'
kubectl get pods -l app=web -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,QOS:.status.qosClass,REQ_CPU:.spec.containers[0].resources.requests.cpu,REQ_MEM:.spec.containers[0].resources.requests.memory,LIM_CPU:.spec.containers[0].resources.limits.cpu,LIM_MEM:.spec.containers[0].resources.limits.memory'
```

Expected output: `gen=2 replicas=2/2`, two ReplicaSets (the old one scaled to `DESIRED=0` with empty `RESOURCES`, and the new one at `DESIRED=2`, `READY=2` with `50m`/`32Mi` requests and `100m`/`64Mi` limits), and two `True` `Burstable` pods carrying the new resources.
If `gen=1`, only one ReplicaSet exists, or the pods do not show `50m`/`32Mi` and `100m`/`64Mi`, the Deployment did not roll out replacement pods. Remove `deployment/web` before Task 7:

```bash
kubectl delete deployment web --ignore-not-found --wait=true
```

### Task 7: Enforce Namespace Policy With LimitRange and ResourceQuota

**Goal:**

1. Delete the Task 1 pods (`guaranteed`, `burstable`, `besteffort`) so `qos-lab` is empty.
2. Create LimitRange `container-defaults` (`type: Container`, `default: {cpu: 200m, memory: 64Mi}`, `defaultRequest: {cpu: 100m, memory: 32Mi}`, `max: {memory: 128Mi}`) and ResourceQuota `compute-quota` (`requests.memory: 48Mi`, `pods: "5"`), and wait for `status.hard.pods` to equal `5`.
3. Create pod `defaulted` with **no** resources block and wait for it to become Ready.
4. Confirm `LimitRanger` rejects pod `too-large` (`limits.memory: 256Mi`) and `ResourceQuota` rejects a second resource-free pod `defaulted-2` (defaulted to `32Mi`, pushing requests to `64Mi > 48Mi`).

<details>
<summary>Hint</summary>

After creating the LimitRange and ResourceQuota, wait with `kubectl wait resourcequota/compute-quota --for=jsonpath='{.status.hard.pods}'=5 --timeout=60s` before creating `defaulted` (until the quota controller initializes `status`, admission rejects pods). Then create `too-large` and run `defaulted-2` to observe both `Forbidden` errors.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl delete pod guaranteed burstable besteffort --ignore-not-found --wait=true
kubectl create -f - <<'EOF'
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
kubectl wait resourcequota/compute-quota --for=jsonpath='{.status.hard.pods}'=5 --timeout=60s
kubectl run defaulted --restart=Never --image=busybox:1.38.0 -- sh -c 'trap "exit 0" TERM; sleep 86400 & wait'
kubectl wait pod/defaulted --for=condition=Ready --timeout=120s
kubectl create -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: too-large
spec:
  containers:
  - name: app
    image: busybox:1.38.0
    command: ['sleep', '86400']
    resources:
      limits:
        memory: 256Mi
EOF
kubectl run defaulted-2 --restart=Never --image=busybox:1.38.0 -- sleep 86400
```

The last two commands fail as expected: `too-large` with `maximum memory usage per Container is 128Mi, but limit is 256Mi`, and `defaulted-2` with `exceeded quota: compute-quota, requested: requests.memory=32Mi, used: requests.memory=32Mi, limited: requests.memory=48Mi`.

</details>

**Check:**

```bash
kubectl get limitrange container-defaults -o jsonpath='lr={.spec.limits[0].type} def={.spec.limits[0].default.cpu}/{.spec.limits[0].default.memory} defReq={.spec.limits[0].defaultRequest.cpu}/{.spec.limits[0].defaultRequest.memory} maxMem={.spec.limits[0].max.memory}{"\n"}' && kubectl get resourcequota compute-quota -o jsonpath='hard={.status.hard.pods}/{.status.hard.requests\.memory} used={.status.used.pods}/{.status.used.requests\.memory}{"\n"}'
kubectl get pods -o jsonpath='{range .items[*]}{.metadata.name} ready={.status.conditions[?(@.type=="Ready")].status} req={.spec.containers[0].resources.requests.cpu}/{.spec.containers[0].resources.requests.memory} lim={.spec.containers[0].resources.limits.cpu}/{.spec.containers[0].resources.limits.memory} qos={.status.qosClass} note={.metadata.annotations.kubernetes\.io/limit-ranger}{"\n"}{end}'
```

Expected output: `lr=Container def=200m/64Mi defReq=100m/32Mi maxMem=128Mi`, `hard=5/48Mi used=1/32Mi`, and one pod line `defaulted ready=True req=100m/32Mi lim=200m/64Mi qos=Burstable note=LimitRanger plugin set: cpu, memory request for container defaulted; cpu, memory limit for container defaulted`.
If `maxMem` is not `128Mi`, `hard` is not `5/48Mi`, `used` is not `1/32Mi`, extra pods appear, or `note=` is empty, Task 7 is incomplete.

### Task 8: Verify Pod-Level Resources QoS and Terminal Pods Under Quota

**Goal:** In a fresh namespace `podlevel-lab`:

1. Create ResourceQuota `pod-count-quota` tracking `pods: "2"` (active non-terminal pods) and `count/pods: "2"` (all stored Pod objects).
2. Create pod `pod-level-guaranteed` with **no** container-level `resources` block, setting pod-level `spec.resources` with matching `requests` and `limits` (`cpu: 100m, memory: 64Mi`).
3. Run a one-shot pod `done-once` (`restartPolicy: Never`, `command: ['true']`) and wait until its phase becomes `Succeeded`.
4. Confirm `pod-level-guaranteed` has `Guaranteed` QoS with empty container resources, and `pod-count-quota` shows `hard=2/2` with `used=1/2` (`pods=1` vs `count/pods=2`).

<details>
<summary>Hint</summary>

Create `podlevel-lab` and wait for `serviceaccount/default`, pass `-n podlevel-lab` to each command, and wait for `done-once` to reach `Succeeded` and `pod-count-quota` to report `used.pods=1` and `used.count/pods=2`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create namespace podlevel-lab
kubectl -n podlevel-lab wait --for=create serviceaccount/default --timeout=60s
kubectl -n podlevel-lab create -f - <<'EOF'
apiVersion: v1
kind: ResourceQuota
metadata:
  name: pod-count-quota
spec:
  hard:
    pods: "2"
    count/pods: "2"
EOF
kubectl -n podlevel-lab wait resourcequota/pod-count-quota --for=jsonpath='{.status.hard.pods}'=2 --timeout=60s
kubectl -n podlevel-lab create -f - <<'EOF'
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
    image: busybox:1.38.0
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
    image: busybox:1.38.0
    command: ['true']
EOF
kubectl -n podlevel-lab wait pod/pod-level-guaranteed --for=condition=Ready --timeout=120s
kubectl -n podlevel-lab wait pod/done-once --for=jsonpath='{.status.phase}'=Succeeded --timeout=120s
kubectl -n podlevel-lab wait resourcequota/pod-count-quota --for=jsonpath='{.status.used.pods}'=1 --timeout=60s
kubectl -n podlevel-lab wait resourcequota/pod-count-quota --for=jsonpath='{.status.used.count/pods}'=2 --timeout=60s
```

</details>

**Check:**

```bash
kubectl -n podlevel-lab get pod pod-level-guaranteed done-once -o jsonpath='{range .items[*]}{.metadata.name} phase={.status.phase} ready={.status.conditions[?(@.type=="Ready")].status} qos={.status.qosClass} podRes={.spec.resources} ctrRes={.spec.containers[0].resources}{"\n"}{end}'
kubectl -n podlevel-lab get resourcequota pod-count-quota -o jsonpath='hard={.status.hard.pods}/{.status.hard.count/pods} used={.status.used.pods}/{.status.used.count/pods}{"\n"}'
```

Expected output: `pod-level-guaranteed phase=Running ready=True qos=Guaranteed podRes={"limits":{"cpu":"100m","memory":"64Mi"},"requests":{"cpu":"100m","memory":"64Mi"}} ctrRes={}`, `done-once phase=Succeeded ready=False qos=BestEffort podRes= ctrRes={}`, and `hard=2/2 used=1/2`.
If `pod-level-guaranteed` has non-empty `ctrRes` or empty `podRes`, `done-once` is not `Succeeded`, or `pod-count-quota` does not show `hard=2/2 used=1/2`, Task 8 is incomplete.

### Prediction Cards

Each card states a common misconception. Decide why it is wrong before opening the answer.

**Card A: The scheduler places a pod by watching live CPU and memory usage, so a quiet node in `kubectl top` can always take another pod.** An administrator observes low instantaneous utilization on a worker node and expects the scheduler to bind incoming workloads there regardless of existing pod resource reservations.

<details>
<summary>Check your prediction</summary>

Failure layer: confusing live node utilization with request accounting. Next action: run `kubectl describe node NODE_NAME` and compare `Allocatable` with `Allocated resources`; for its CPU and memory fit check, the default scheduler compares effective requests against allocatable capacity, so a node with low live usage still refuses a pod once existing requests fill the budget.

</details>

**Card B: A memory request prevents `OOMKilled`. Only a missing memory limit can kill the container.** A developer configures memory requests for an application and assumes the container cannot be terminated as long as the host has free memory.

<details>
<summary>Check your prediction</summary>

Failure layer: mistaking a scheduling reservation for a runtime ceiling. Next action: check the container's `limits.memory` and `lastState.terminated`; when charged memory cannot be brought under the cgroup's `memory.max` by kernel page reclaim, the kernel can OOM-kill the container regardless of request size, and a container with no limit can still be killed in a node-wide OOM.

</details>

**Card C: With no CPU limit, the container is killed when it uses more CPU than its request.** A platform engineer worries that an unconstrained process bursting above its CPU request during traffic spikes will be terminated by the runtime.

<details>
<summary>Check your prediction</summary>

Failure layer: treating compressible CPU like incompressible memory. Next action: inspect the container's `cpu.max`; with the default 100 ms period and no container-level or pod-level CPU limit, it reads `max 100000`, so the container may use spare CPU on the node and its request sets relative weight only under contention. CPU use above a request never kills a container, and a CPU limit only throttles it.

</details>

**Card D: A pod with a memory limit and no CPU limit (and no pod-level `spec.resources`) is Guaranteed because a limit is set.** An operator defines a memory limit on a container and assumes Kubernetes grants the strongest eviction protection because an explicit upper bound exists.

<details>
<summary>Check your prediction</summary>

Failure layer: misreading the QoS criteria. Next action: read `status.qosClass`; without pod-level `spec.resources`, `Guaranteed` requires non-zero CPU and memory limits with matching requests on every app and init container (or matching non-zero CPU and memory requests and limits in `spec.resources`). A pod omitting a CPU limit is `Burstable`.

</details>

### Success Criteria

- [ ] Read each QoS class from `status.qosClass` and explained the requests the API server copied from limits
- [ ] Read the CPU quota and memory limit from each container's cgroup v2 files
- [ ] Resized a running pod in place, proved it from `status` and the container's cgroup without restarting, and observed the QoS-change refusal
- [ ] Proved an OOM kill and restart from `lastState.terminated.reason`, exit code `137`, and `restartCount`
- [ ] Diagnosed a `Pending` pod from `PodScheduled=False` (`Unschedulable`, `Insufficient memory`)
- [ ] Updated a Deployment with `kubectl set resources` and proved its pods were replaced across ReplicaSets
- [ ] Matched LimitRange defaulting and both LimitRanger / ResourceQuota refusals to the admission plugin that produced them
- [ ] Verified pod-level `spec.resources` Guaranteed QoS and `pods` vs `count/pods` quota accounting on a terminal pod
- [ ] Deleted the practice cluster and its kubeconfig file

### Cleanup

```bash
kind delete cluster --name kubedojo-cka25
rm -f "$HOME/kubedojo-cka25.yaml"
```

Close this terminal.

## Sources

Every technical statement above was verified on 2027-01-02 against the Kubernetes 1.37 documentation (`v1-37.docs.kubernetes.io`) and the `v1.37.0` source tree; where prose and source differ, this lesson follows the source. <!-- exam-version-literal: historical 1.37 -->

- [Resource Management for Pods and Containers (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/), [pod defaulting (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go), [resource helpers (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/resource/helpers.go), and [default scheduler plugins (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/apis/config/v1/default_plugins.go) — requests, limits, CPU/memory units (`SetDefaults_ResourceList` milli-scale rounding), effective pod resources, pod-level `spec.resources`, `SetDefaults_Pod`, and scheduling fit checks. <!-- exam-version-literal: example 1.37 -->
- [Pod Lifecycle — Pod phase (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase) — `Pending` covers both waiting to be scheduled and downloading container images. <!-- exam-version-literal: example 1.37 -->
- [Pod Quality of Service Classes (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/), [QoS computation (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/helper/qos/qos.go), and [kubelet QoS policy (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/qos/policy.go) — Guaranteed, Burstable, and BestEffort rules for container-level and whole-block pod-level resources, plus `oom_score_adj` bounds (`-997`, `3..999`, `1000`), sidecar and pod-level memory adjustments, and node-critical pods. <!-- exam-version-literal: example 1.37 -->
- [Node-pressure Eviction (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/), [defaults_linux.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/defaults_linux.go), [eviction_manager.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/eviction_manager.go), [kubelet_pods.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go), and [helpers.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go) — default hard eviction thresholds, `immediateEvictionGracePeriodSeconds = 1`, `mergeDefaultEvictionSettings`, active pods, memory/disk/inode eviction ranking, DaemonSets, and periodic cAdvisor polling delay before `MemoryPressure`. <!-- exam-version-literal: example 1.37 -->
- [Reserve Compute Resources for System Daemons (v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/reserve-compute-resources/#node-allocatable) — node `Capacity` vs `Allocatable`. <!-- exam-version-literal: example 1.37 -->
- [About cgroup v2 (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cgroups/#cgroup-v2), [Linux kernel cgroup v2 memory interface](https://www.kernel.org/doc/html/latest/admin-guide/cgroup-v2.html#memory-interface-files), [kubelet cgroup helpers (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/cm/helpers_linux.go), [kubelet defaults (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go), and [kubelet container cgroup settings (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container_linux.go) — cgroup v2 requirement (`failCgroupV1`), CFS quota (`cpu.max`), `memory.max` reclaim and OOM kill, and container-level OOM kill (`singleProcessOOMKill`). <!-- exam-version-literal: example 1.37 -->
- [Kubernetes node OOM killer tests (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/test/e2e_node/oomkiller_linux_test.go) — BusyBox `dd` block-buffer OOM probe.
- [Limit Ranges (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/), [Configure Default CPU Requests and Limits (v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/manage-resources/cpu-default-namespace/#create-a-namespace), and [LimitRanger (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/limitranger/admission.go) — container defaulting, `kubernetes.io/limit-ranger` annotation, spec-based effective pod resource checks for `type: Pod`, and resize validation. <!-- exam-version-literal: example 1.37 -->
- [Resource Quotas (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/) and [pod quota evaluator (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/quota/v1/evaluator/core/pods.go) — compute quotas, `pods` (non-terminal and non-expired deletion) vs `count/pods` (all stored), scopes, and pod-level resources presence-check exemption. <!-- exam-version-literal: example 1.37 -->
- [Admission Controllers (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/) and [admission plugin order (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/options/plugins.go) — `LimitRanger` before `ResourceQuota`, and `PodResizeValidator`. <!-- exam-version-literal: example 1.37 -->
- [Resize CPU and Memory Resources assigned to Containers (v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/), [Resize Pod-level Resources (v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-pod-resources/), [Assign Pod-level Resources (v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/assign-pod-level-resources/), [validation.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go), [PodResizeValidator (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/podresize/admission.go), [kuberuntime_manager.go (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_manager.go), and [allocation handlers (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/allocation/handlers.go) — resize validation, `PodResizeValidator` requests-vs-allocatable check, `Deferred`/`Infeasible` conditions, and `NotRequired` vs `RestartContainer` memory-decrease behavior. <!-- exam-version-literal: example 1.37 -->
- [Feature Gates (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go), [Feature Gates Reference (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/), and [kubelet configuration (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubelet/config/v1beta1/types.go) — feature stages and default kubelet flags. <!-- exam-version-literal: example 1.37 -->
- [kubectl set resources (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_resources/), [`set_resources.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/set/set_resources.go), [Updating a Deployment (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#updating-a-deployment), [kubectl top (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_top/), [kubectl create (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/), [kuberc (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/#disable-kuberc), and [Metrics Server](https://github.com/kubernetes-sigs/metrics-server). <!-- exam-version-literal: example 1.37 -->
- [Pod API Reference (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/), [LimitRange API Reference (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/policy-resources/limit-range-v1/), [ResourceQuota API Reference (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/policy-resources/resource-quota-v1/), [Pod Priority and Preemption (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#interactions-of-pod-priority-and-qos), and [Vertical Pod Autoscaling (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/). <!-- exam-version-literal: example 1.37 -->
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), [kind v0.33.0 create.go](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/create.go), and [kubectl Version Skew Policy (v1.37)](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl). <!-- exam-version-literal: example 1.37 -->
- Container images: `busybox:1.38.0` in the lab; `nginx:1.30.8` in theory examples.

## Next Module

[Module 2.6: Scheduling](../module-2.6-scheduling/) - Node selection, affinity, taints, and tolerations.
