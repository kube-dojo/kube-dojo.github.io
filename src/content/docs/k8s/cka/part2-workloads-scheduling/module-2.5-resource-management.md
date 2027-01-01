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
:::caution[Use caution with commands]
Some commands on this page may delete resources or files you already have. We are fixing them. Until then, run the commands only in an environment you can afford to lose.
:::

> **Complexity**: `[MEDIUM]` - Critical for production workloads
>
> **Time to Complete**: 40-50 minutes for the reading; allow about 45 minutes more for the hands-on exercise. Both are planning estimates; lab cluster creation and image pulls are excluded.
>
> **Prerequisites**: [Module 2.1 (Pods)](../module-2.1-pods/), [Module 2.2 (Deployments)](../module-2.2-deployments/)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-12-03; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Configure** CPU and memory resource requests and limits, then explain how those values affect scheduling and runtime enforcement.
- **Diagnose** OOMKilled containers, CPU throttling, node-pressure evictions, and Pending pods caused by insufficient allocatable resources.
- **Implement** namespace resource governance with LimitRange defaults, ResourceQuota caps, and checks that prove the controls are working.
- **Design** a resource strategy that balances application reliability, cluster utilization, burst tolerance, and in-place resize of running pods.

---

## Why This Module Matters

Hypothetical scenario: a team launches a new API into a shared Kubernetes cluster with no resource requests and no namespace quota. The pods start quickly in a quiet test namespace, so the manifests look harmless, but during the first busy morning the containers grow until the node enters memory pressure. Other workloads that did reserve memory are now competing with pods that reserved nothing, the kubelet starts evicting the pods that use the most memory above their requests, and the incident feels random because the failing application is not the only application that made the original mistake.

Resource management turns that kind of surprise into a set of explicit promises. A request tells the scheduler what capacity a pod needs before it is placed. A limit tells the kubelet and the container runtime where to enforce a boundary after the pod is running. A LimitRange gives a namespace reasonable defaults and guardrails, while a ResourceQuota limits the total amount a team can consume. The point is not to memorize YAML fields; the point is to design resource contracts that make scheduling, failures, and ownership predictable.

The CKA exam tests this because the same mechanics show up in production triage. A Pending pod may not be broken at all; it may simply ask for more CPU or memory than any node can provide after existing requests are counted. A restarting pod may not have an application exception; it may be crossing a cgroup memory limit and receiving a SIGKILL from the kernel. A slow pod may not be unhealthy; it may be hitting CPU throttling because a low limit prevents short bursts. In this module you will connect those symptoms to the Kubernetes objects that created them, then practice the commands that prove the diagnosis.

The hotel-room analogy is still useful if you keep its limits in mind. A node is like a hotel, requests are reservations, and limits are occupancy rules. The scheduler assigns rooms based on reservations, not on guesses about who might show up later. Once the guests arrive, memory limits are strict fire-code boundaries, while CPU limits behave more like a time-share rule that slows a noisy guest instead of evicting them.

## Resource Contracts: Requests, Limits, and Units

Kubernetes resource management begins with a split between scheduling intent and runtime enforcement. A request is the amount of CPU or memory Kubernetes uses when deciding whether a node has enough allocatable capacity for a pod. A limit is the maximum amount a container may consume after it starts. Those fields sit next to each other in a manifest, but they answer different questions, and confusing them is the source of many exam mistakes and production outages.

The simplest manifest shows the shape of the contract. This pod asks the scheduler to reserve `100m` of CPU and `128Mi` of memory, but it allows the container to burst up to `500m` CPU and `256Mi` memory while it is running. The scheduler uses only the request for placement, so a small request can make placement easier, but an unrealistically small request also makes the pod more vulnerable during node pressure because the pod is using capacity it did not reserve.

Think of the request as the amount of capacity you are willing to make unavailable to other pods even when your container is quiet. That may sound wasteful, but it is the foundation for predictable placement. If ten pods each request `100m`, the scheduler can reason about one CPU core of committed work before any process starts. If those same pods omit requests, the scheduler has no declared baseline and may pack them onto a node that looks acceptable only because the busiest moment has not arrived yet.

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

A request can also appear without you writing it. If a container sets a limit for a resource but no request, the API server's defaulting copies that limit into the request when it decodes the pod, before any admission plugin runs, so a LimitRange `defaultRequest` never replaces it. A container with `limits: {cpu: 500m, memory: 256Mi}` and no `requests` block is therefore stored with requests of `500m` and `256Mi`. The reverse is not true: a request without a limit leaves the limit unset.

**Pause and predict:** Suppose a pod requests `100m` CPU and `128Mi` memory alongside a `256Mi` memory limit without setting any CPU limit. Which value governs node scheduling, which threshold triggers process termination, and which compute resource can burst above its initial reservation?

<details>
<summary>Check your prediction</summary>

Requests are what the scheduler uses for placement decisions, calculating whether the candidate node has sufficient allocatable capacity. The memory limit is what can OOMKill the container when its memory use crosses that ceiling. CPU with no limit can burst above its request whenever the node has spare CPU time, while the memory limit cannot be crossed without the kernel killing a process in the container.

| Aspect | Requests | Limits |
|--------|----------|--------|
| Purpose | Reservation used for placement | Hard cap while running |
| Read by | Scheduler, quota, eviction ranking | Kubelet and container runtime (cgroups) |
| Unused share | Other pods may use the slack | Not applicable |
| Exceeded | Allowed when the node has spare capacity | Memory: OOM kill; CPU: throttling |

The diagram below captures the most important operational distinction. Memory and CPU both have requests and limits, but they do not fail in the same way when a container crosses the limit. Memory cannot be taken back from a process without killing it, so a container that crosses its memory limit is killed and reported as `OOMKilled`. CPU can be sliced over time, so a container that reaches its CPU limit is throttled and continues running more slowly.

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

CPU units are easy to misread under exam pressure. Kubernetes lets you write CPU in whole cores or millicores, where `1000m` means one core and `100m` means one tenth of a core. Dropping or keeping the `m` suffix changes the number by a factor of one thousand. Kubernetes does not accept CPU quantities finer than `1m`, which is why the documentation recommends the millicore form below one CPU: `5m` is easy to read, while the invalid `0.0005` is easy to miss.

| Value | Meaning |
|-------|---------|
| `1` | 1 CPU core |
| `1000m` | 1 CPU core, written in millicores |
| `100m` | 0.1 CPU core, or 100 millicores |
| `500m` | 0.5 CPU core |

Memory units have a separate trap because Kubernetes accepts both decimal and binary suffixes. `Mi` means mebibytes, based on powers of two, while `M` means megabytes, based on powers of ten. The difference is small enough to miss in a casual review and large enough to matter when you set tight limits across many pods. The case of the suffix matters too: a lowercase `m` means milli, so a memory request of `400m` asks for 0.4 bytes, not 400 mebibytes. In manifests, use `Mi` and `Gi` consistently unless you have a deliberate reason to use decimal units.

| Value | Meaning |
|-------|---------|
| `128Mi` | 128 mebibytes, or 128 × 1024² bytes |
| `1Gi` | 1 gibibyte |
| `256M` | 256 megabytes, or 256 × 1000² bytes |
| `400m` | 0.4 bytes: almost certainly a typo for `400Mi` |

Requests and limits also interact with multi-container pods. Kubernetes schedules the pod as a unit: the pod's effective request is the sum of its app containers' requests or the largest request of any ordinary init container, whichever is higher, because ordinary init containers run one at a time before the app containers start. Sidecar containers (init containers with `restartPolicy: Always`) keep running, so their requests are added to the app containers' sum and to every init container that starts after them. A sidecar with missing or mismatched resources can change both scheduling pressure and the QoS class. In real reviews, do not stop after checking the first container named `app`; inspect every container in the pod template because the scheduler and kubelet evaluate the combined pod.

## Scheduling, Pending Pods, and Node Pressure

The scheduler does not place pods by watching live CPU and memory usage. It sums the requests of pods already assigned to a node, compares that total against the node's allocatable resources, and checks whether the new pod's requests fit. Allocatable is not the same as raw capacity because the node can reserve resources for the operating system, the kubelet, and the hard eviction threshold. This is why a node with four CPU cores may expose less than four cores as allocatable to pods.

```bash
# NODE holds the name of a node, for example from: kubectl get nodes
# Compare a node's capacity, allocatable resources and the requests already placed on it
kubectl describe node "$NODE" | grep -A7 -E '^(Capacity|Allocatable):'
kubectl describe node "$NODE" | grep -A10 'Allocated resources'
```

The placement decision is conservative by design. Kubernetes would rather leave a pod Pending than place it on a node where the requested resources cannot be promised. That does not mean the cluster has no idle CPU at that instant; it means the requested reservations no longer fit according to the scheduler's accounting. On a busy cluster, this distinction is useful because it separates capacity planning problems from application startup problems.

This is why a Pending pod is often a capacity signal instead of an application bug. The container has not pulled an image, started a process, or emitted application logs because the scheduler has not bound it to a node. When you see `Pending`, read the pod's `PodScheduled` condition and events before changing the image or restarting controllers. A `FailedScheduling` message that names insufficient memory tells you to inspect requests, node allocatable capacity, and placement constraints; it does not tell you to debug the application binary.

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
│   → Pod stays Pending                                          │
│                                                                │
│   Pod B requests 500Mi memory                                  │
│   → Fits (500Mi ≤ 1Gi)                                         │
│   → Pod is bound to the node                                   │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

You can create the failure mode directly by asking for a large amount of memory. The pod is valid, and the container image is ordinary, but the scheduler cannot bind it if no node has enough remaining allocatable memory after requests are considered. In an exam, the fastest path is the pod's `PodScheduled` condition or the Events section of `kubectl describe pod`, because the scheduler's message tells you whether the issue is insufficient CPU, insufficient memory, taints, affinity, or another placement constraint.

```bash
# Create a pod whose memory request no node can satisfy
kubectl create -f - <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: big-pod
spec:
  containers:
  - name: nginx
    image: nginx:1.30.8
    resources:
      requests:
        memory: "64Ti"
EOF

kubectl get pod big-pod
# NAME      READY   STATUS    RESTARTS   AGE
# big-pod   0/1     Pending   0          10s

# Read the scheduler's reason from the pod's condition
kubectl get pod big-pod -o jsonpath='{.status.conditions[?(@.type=="PodScheduled")].message}{"\n"}'
# 0/3 nodes are available: 3 Insufficient memory. preemption: ...
```

Node pressure is different from scheduling failure because it happens after pods are already running. A node reports `MemoryPressure`, `DiskPressure`, or `PIDPressure` when the kubelet sees an eviction signal cross its threshold. On Linux the kubelet's default hard eviction thresholds are `memory.available<100Mi`, `nodefs.available<10%`, `imagefs.available<15%`, `nodefs.inodesFree<5%`, and `imagefs.inodesFree<5%`, and they apply only when none of them is overridden. When a threshold is crossed, the kubelet first reclaims node-level resources, then evicts pods. Scheduling protected the initial placement; eviction protects the node when runtime conditions have changed.

The difference matters because the fix happens at a different layer. If a pod cannot be scheduled, you either lower its request, add capacity, change placement constraints, or free requested capacity by moving other workloads. If a node is under pressure, you inspect which running pods are using more than they reserved, whether requests reflect reality, and whether eviction thresholds are being crossed. Treating both symptoms as "the cluster is out of memory" hides the useful evidence that Kubernetes already gives you.

```bash
# Read the node's pressure conditions, NODE as above
kubectl get node "$NODE" \
  -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'
# MemoryPressure=False KubeletHasSufficientMemory
# DiskPressure=False KubeletHasNoDiskPressure
# PIDPressure=False KubeletHasSufficientPID
# Ready=True KubeletReady
```

Before running this in a real cluster, what output do you expect from a Pending pod that requested too much memory: a container status reason, a scheduler message, or an application log line? The correct answer shapes your command order. If the pod never reached a node, container logs do not exist yet; the scheduler's message is the evidence that the pod was never bound.

## Runtime Enforcement: CPU Throttling and OOMKilled

Once a pod is running, the kubelet translates its limits into Linux control group (cgroup) settings, and the kernel enforces them. CPU and memory are both written under `resources.limits`, but they do not behave symmetrically. CPU is compressible because the kernel can delay execution and hand out fewer CPU time slices. Memory is not: a process that cannot get memory it has already been promised by the kernel must be killed to free it.

On a cgroup v2 node, a CPU limit becomes a CFS quota in the container's `cpu.max` file: the kubelet converts the limit into microseconds of CPU time per 100 ms period. A `500m` limit is written as `50000 100000`, meaning the container may run for 50 ms in every 100 ms window, spread over any number of cores. A container with no CPU limit shows `max 100000`. A memory limit becomes the cgroup's `memory.max` in bytes, so `256Mi` is `268435456`. The Kubernetes 1.37 kubelet refuses to start on a cgroup v1 host unless an administrator sets `failCgroupV1: false`, so the nodes you meet on a current cluster use cgroup v2. <!-- exam-version-literal: historical 1.37 -->

CPU throttling is subtle because averages can hide it. `kubectl top pod` might show modest average CPU usage while an application still experiences latency spikes, especially if the process is bursty and uses up its quota early in each 100 ms period. This is why some production teams set CPU requests carefully but avoid CPU limits for latency-sensitive services, while others keep limits for stronger multi-tenant isolation. The right answer depends on workload behavior and cluster policy, not on a universal ratio.

The exam does not require you to tune kernel counters, but it does expect you to know the symptom pattern. A throttled service may look healthy from a restart-count perspective because the container stays alive. Readiness probes might pass between bursts, yet users see slow responses during peak traffic. If the resource contract has a low CPU limit, raising only the request will not remove the runtime cap, while raising only the limit will not change scheduling reservations. The useful fix depends on whether placement honesty or runtime headroom is the real problem.

Memory limits produce a more visible symptom. When the processes in a container use more memory than the cgroup's `memory.max` allows and the kernel cannot reclaim enough, the kernel's OOM killer kills them, and Kubernetes reports the container as terminated with reason `OOMKilled`. On cgroup v2 nodes the kubelet by default makes the whole container the OOM unit, so every process in the container is killed together. Exit code `137` (128 + SIGKILL) usually accompanies the reason, but any forced kill produces `137`, so read the `reason`. The application may have no stack trace because the kill happened outside its normal error path.

```bash
# POD holds the name of the pod; read the previous termination of its first container
kubectl get pod "$POD" \
  -o jsonpath='{.status.containerStatuses[0].lastState.terminated.reason} {.status.containerStatuses[0].lastState.terminated.exitCode}{"\n"}'
# OOMKilled 137

kubectl describe pod "$POD" | grep -A5 'Last State'
#    Last State:     Terminated
#      Reason:       OOMKilled
#      Exit Code:    137
```

The following pod deliberately allocates more memory than its limit, so you can watch the failure mode in a disposable namespace. BusyBox `dd` with a 64 MiB block size allocates a buffer the size of one block and fills it from `/dev/zero`, so the process needs about 64 MiB while its limit is `20Mi`; the Kubernetes node end-to-end tests use the same technique. The cgroup limit caps how much host memory the probe can take, so it cannot pressure the node. Do not run this kind of workload in a shared production namespace; it is a teaching probe that is supposed to cross the boundary and get killed.

Memory troubleshooting is also where requests and limits are most often confused. A memory request does not protect a container from being killed when it crosses its own memory limit. A memory limit does not guarantee that the pod will be scheduled onto a node with enough reserved capacity for normal operation. You need both sides of the contract: the request should represent what the workload needs to run reliably, and the limit should represent the maximum you are willing to allow before containment is safer than continued growth.

```yaml
# Pod that will be OOMKilled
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
        memory: "20Mi"     # dd needs about 64Mi for its block buffer
```

An `OOMKilled` reason does not always mean the container hit its own limit. When the whole node runs out of memory before the kubelet can evict anything, the kernel picks a victim by OOM score, and the kubelet biases that score by QoS class (covered next), so a container without any limit can be killed too. Correlate the reason with the container's memory use against its limit and with the node's `MemoryPressure` condition and eviction events before you change a limit.

Hypothetical scenario: a web container restarts every few minutes, the application logs end abruptly, and the deployment controller keeps the pod running with a growing restart count. If the container's last state shows `Reason: OOMKilled`, the first fix is not to restart the deployment again. You need to decide whether the limit is too low for legitimate traffic, the request is too low for honest scheduling, or the application has a leak that will eventually exceed any reasonable limit.

## Quality of Service Classes and Eviction Behavior

Kubernetes assigns every pod a QoS class from its resource configuration and records it in `status.qosClass` when the pod is created; the class never changes for the life of the pod. The class does not replace priority classes, preemption, or eviction thresholds. The kubelet uses it to set each container's out-of-memory score and to place the pod in a QoS cgroup on the node. Guaranteed pods made the strongest promise because every container has CPU and memory limits with requests equal to them. BestEffort pods made no CPU or memory promise at all. Burstable pods sit between those cases.

| QoS Class | Condition (every container, init containers included) | `oom_score_adj` set by the kubelet |
|-----------|-----------|-----------|
| **Guaranteed** | CPU and memory limits set, and each request equals its limit | `-997`, the least likely to be killed in a node-wide OOM |
| **Burstable** | Not Guaranteed, and at least one container has a CPU or memory request or limit | Between `2` and `999`; a larger memory request gives a lower score |
| **BestEffort** | No CPU or memory requests or limits in any container | `1000`, the most likely to be killed in a node-wide OOM |

Guaranteed is more restrictive than many learners expect. Every container in the pod, including init containers, must have both CPU and memory limits, and the request must equal the limit for each resource; a request left out is copied from the limit, so limits alone are enough. If one side is missing or one value differs, the pod is not Guaranteed. This strictness matters because a sidecar without matching resources makes the whole pod Burstable. Only CPU and memory count: an `ephemeral-storage` request does not change the class.

Guaranteed should therefore be a deliberate choice rather than a formatting habit. It gives the pod the strongest resource promise, but it can reduce cluster utilization because every replica reserves its full limit. That tradeoff may be appropriate for a component that must survive pressure, but it is wasteful for a workload that normally uses a small baseline and only occasionally bursts. The design question is whether the cost of eviction or throttled burst behavior is higher than the cost of reserving more capacity.

```yaml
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
        memory: "128Mi"    # Same as request
        cpu: "100m"        # Same as request
```

```bash
# Read the QoS class the API server recorded
kubectl get pod guaranteed-pod -o jsonpath='{.status.qosClass}{"\n"}'
# Guaranteed
```

Burstable is the normal class for many services because teams often want a realistic request and some headroom above it. That tradeoff improves utilization, but it also means the pod is using unreserved capacity when it runs above its request. During node memory pressure, a pod using more memory than it requested is a stronger eviction candidate than one still below its request, because the first pod is consuming more than it reserved.

```yaml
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
        memory: "256Mi"    # Different from request
```

BestEffort pods are easy to create accidentally because a pod with no resources section gets that class unless a LimitRange adds defaults. They are useful for quick experiments in a disposable namespace, but they are poor citizens in shared production clusters. The scheduler can place them without reserving CPU or memory, and because their request is zero, any memory they use is above their request.

Burstable is where most nuanced decisions live. A Burstable pod can be well designed when the request is honest and the limit gives safe headroom. It can also be badly designed when the request is tiny, the limit is huge, and the workload normally consumes far more than it reserved. The label alone is not enough to judge quality. Compare actual usage with the request, then decide whether the pod is borrowing a little capacity responsibly or depending on unreserved capacity as its normal operating model.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: besteffort-pod
spec:
  containers:
  - name: app
    image: nginx:1.30.8
    # No resources section
```

The kubelet does not rank pods for node-pressure eviction by QoS class. Under memory pressure it orders candidates by whether the pod's usage exceeds its requests, then by pod priority, then by how far usage exceeds requests. The QoS class is still a good predictor of the result, because the rules that define the classes decide who can be above their requests:

```text
Node memory pressure: kubelet eviction order (first to last)
1. Pods whose memory usage exceeds their requests
   (every BestEffort pod that uses any memory, and Burstable pods above their requests),
   lower priority first, then the largest excess first
2. Pods whose usage is within their requests
   (Guaranteed pods, and Burstable pods below their requests), lower priority first
```

A Guaranteed pod, or a Burstable pod within its requests, is evicted for memory only when system daemons use more than the node reserved for them and nothing else is left to evict. Disk pressure is different because QoS classes do not cover `ephemeral-storage`: for disk space and inode signals alike, the kubelet ranks pods first by whether their usage exceeds their request for that resource (a pod cannot request inodes, so any inode use counts as exceeding), then by priority, then by their usage minus their `ephemeral-storage` request.

**Pause and predict:** Consider a pod configured with requests of `100m` CPU and `128Mi` memory, alongside a memory limit of `256Mi` and no CPU limit. Which QoS class does Kubernetes assign to this pod, and what happens if the container attempts to allocate `300Mi` of memory during operation?

<details>
<summary>Check your prediction</summary>

The pod is Burstable because it has requests but no CPU limit, and its memory request does not equal its memory limit, so it fails both parts of the Guaranteed rule. If the process tries to use `300Mi` of memory, the `256Mi` memory limit makes the kernel kill it, whatever the QoS class: a Guaranteed pod is killed at its limit too. The class does not set the kubelet's eviction order or whether a container may cross its own limit; it sets each container's OOM score, which orders kills when the whole node runs out of memory.

</details>

The next section moves from individual pods to the namespace, where administrators set defaults and budgets that every pod must pass before it is stored.

## Namespace Governance with LimitRanges and ResourceQuotas

Individual pod settings are necessary, but they are not enough in a cluster where several teams create workloads independently. Namespace policy gives platform operators a place to set defaults and ceilings without editing every application manifest. LimitRange applies constraints to individual objects at admission time, while ResourceQuota caps aggregate consumption across the namespace. Used together, they prevent both accidental BestEffort pods and namespace-level resource hoarding.

A LimitRange can set default requests and limits when a container omits them. It can also define minimum and maximum values and a maximum limit-to-request ratio, so a pod cannot request absurdly tiny or huge amounts. The LimitRanger admission plugin runs before the ResourceQuota admission plugin, so the defaults are already in the pod when quota is checked; this is what lets a quota that requires requests admit pods whose manifests name none. The object is namespace-scoped, so each team can have a policy that matches its workload profile.

Defaulting fills only what is missing. A container that already sets a value for a resource keeps it, and because the API server copies a missing request from the limit before admission runs, a container that sets only a limit gets that limit as its request, not the LimitRange's `defaultRequest`. The plugin records what it added in the pod's `kubernetes.io/limit-ranger` annotation, which starts `LimitRanger plugin set:`.

Defaults should be conservative enough to protect the namespace without pretending to know every workload. A default request that is too high wastes quota and makes small pods appear expensive. A default request that is too low recreates the overcommit problem under a more official-looking policy. Many teams start with small defaults for ordinary web services, require explicit resources for heavier workloads, and review exceptions through normal platform processes. The key is that the namespace now has a predictable baseline instead of relying on every manifest author to remember the same fields.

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
    min:               # Smallest allowed
      cpu: "50m"
      memory: "64Mi"
    max:               # Largest allowed
      cpu: "1"
      memory: "1Gi"
```

```bash
# Apply the LimitRange
kubectl create namespace development &&
kubectl wait -n development --for=create serviceaccount/default --timeout=30s &&
kubectl create -n development -f limitrange.yaml &&

# Create a pod without resources
kubectl run test --image=nginx:1.30.8 -n development

# The stored pod carries the defaults and the annotation that records them
kubectl get pod test -n development -o jsonpath='{.spec.containers[0].resources}{"\n"}{.metadata.annotations.kubernetes\.io/limit-ranger}{"\n"}'
# {"limits":{"cpu":"500m","memory":"256Mi"},"requests":{"cpu":"100m","memory":"128Mi"}}
# LimitRanger plugin set: cpu, memory request for container test; cpu, memory limit for container test
```

A container that breaks a minimum or maximum is refused before it is stored, with a message such as `maximum memory usage per Container is 1Gi, but limit is 2Gi`. LimitRange can apply to more than individual containers. A `Container` policy is the most common for CPU and memory defaults, a `Pod` policy caps the sum across containers, and a `PersistentVolumeClaim` policy governs storage requests. A LimitRange is admission-time policy: it changes or rejects new pods and later in-place resize requests, but creating or editing one never rewrites pods that already exist.

| Type | Applies To |
|------|------------|
| `Container` | Each container: defaults, min, max, ratio |
| `Pod` | Sum across the pod's containers: min, max, ratio |
| `PersistentVolumeClaim` | Storage requests: min, max |

ResourceQuota is the aggregate side of the same governance story. Instead of saying one container may not exceed a maximum, a quota says the namespace as a whole may not exceed a total. It can cap requested CPU, requested memory, limits, pod count, PVC count, and other object counts. A quota's `scopes` or `scopeSelector` can narrow it to a subset of pods, for example `BestEffort` or `NotBestEffort` pods, or pods of a given PriorityClass. This gives each team a budget and keeps a noisy namespace from consuming the entire cluster by accident.

Quota design should mirror how you want teams to make tradeoffs. A `requests.cpu` quota controls reserved CPU and therefore scheduling footprint. A `limits.memory` quota controls the maximum memory blast radius if every container grows to its limit. A pod-count quota prevents a namespace from creating thousands of tiny objects even when each object has small resources. These dimensions answer different questions, so a useful namespace policy often combines compute quotas with object-count quotas instead of relying on only one hard value.

```yaml
apiVersion: v1
kind: ResourceQuota
metadata:
  name: compute-quota
  namespace: development
spec:
  hard:
    requests.cpu: "4"           # Total CPU requests
    requests.memory: "8Gi"      # Total memory requests
    limits.cpu: "8"             # Total CPU limits
    limits.memory: "16Gi"       # Total memory limits
    pods: "10"                  # Total number of pods
    persistentvolumeclaims: "5" # Total PVCs
```

```bash
# View quota usage
kubectl get resourcequota -n development

# Detailed view
kubectl describe resourcequota compute-quota -n development
# Name:                   compute-quota
# Namespace:              development
# Resource                Used  Hard
# --------                ----  ----
# limits.cpu              2     8
# limits.memory           4Gi   16Gi
# persistentvolumeclaims  0     5
# pods                    5     10
# requests.cpu            1     4
# requests.memory         2Gi   8Gi
```

Quota failures are admission failures, not runtime failures. If a namespace has already used all allowed pod slots, the next pod creation is rejected before the scheduler ever sees it. The API server answers `Forbidden`, and the message names the quota and what was requested, used, and allowed. This behavior is helpful because it gives a clear error at the point of change, but it also means developers need to read which quota dimension they exceeded.

```bash
# When the quota is exhausted
kubectl run new-pod --image=nginx:1.30.8 -n development --dry-run=server
# Error from server (Forbidden): pods "new-pod" is forbidden: exceeded quota: compute-quota, requested: pods=1, used: pods=10, limited: pods=10
```

Stop and think: you create a ResourceQuota in a namespace with `pods: 10` and `requests.cpu: 4`. A developer tries to create a pod without specifying any CPU request. Because the quota tracks `requests.cpu`, every container must state a CPU request, so the pod is refused with a message such as `failed quota: compute-quota: must specify requests.cpu for: app`, unless a LimitRange supplies a default during admission. The exception is a pod that sets pod-level resources, listed in the snapshot below: the quota then no longer requires a request on every container. The better design is to pair the quota with a LimitRange so ordinary workloads get sane defaults and unusual workloads must declare their needs explicitly.

## Right-Sizing, Monitoring, and In-Place Resize

Choosing resource values is a measurement problem before it is a YAML problem. If you set requests below normal usage, the scheduler overcommits the node and the pod becomes an early eviction candidate during pressure. If you set requests far above normal usage, the scheduler packs fewer pods per node and the cluster looks full while real usage is low. The practical goal is to reserve enough for steady operation, allow appropriate bursts, and keep limits from hiding design problems.

A good first pass is to observe the workload under a representative test, then separate baseline from burst. Baseline is the level you would be uncomfortable losing during normal operation, so it belongs near the request. Burst is temporary headroom that may be useful but should not define scheduling capacity unless it is constant. Memory deserves extra caution because it is often sticky: a process that allocates memory may not return it quickly, and a too-low limit can create restart loops that look like application instability.

```text
1. Profile the application under representative load in a test environment.
2. Set requests near steady-state usage plus modest headroom, so placement is honest.
3. Set limits where the failure behavior is acceptable: headroom for bursts, protection for the node.
4. Re-measure after each change; promote the values into the version-controlled manifest.
```

The ratios below are not universal rules; they are starting points for conversation. A web server with short spikes might use a small CPU request and a higher CPU limit. A database usually needs more conservative memory because eviction or OOMKilled behavior is expensive and stateful recovery can be slow. A cache may care more about memory sizing than CPU burst. Always combine these patterns with measurements from a test or staging environment.

| Application Type | Request | Limit | Ratio (CPU, memory) |
|-----------------|---------|-------|-------|
| Web server | 100m CPU, 128Mi | 500m CPU, 512Mi | 1:5, 1:4 |
| Background worker | 200m CPU, 256Mi | 1 CPU, 1Gi | 1:5, 1:4 |
| Database | 500m CPU, 1Gi | 2 CPU, 4Gi | 1:4, 1:4 |
| Cache | 100m CPU, 512Mi | 200m CPU, 1Gi | 1:2, 1:2 |

You can set resources directly in a manifest or use `kubectl set resources` against an existing workload. For long-lived systems, prefer declarative manifests in version control because the resource contract is part of the workload design. For an exam or a quick repair, `kubectl set resources` is useful because it changes a controller's pod template, and the controller then replaces its pods with ones that carry the new values.

```bash
kubectl create deployment nginx --image=nginx:1.30.8 --dry-run=client -o yaml |
kubectl set resources --local -f - -o yaml \
  -c nginx \
  --requests=cpu=100m,memory=128Mi \
  --limits=cpu=500m,memory=256Mi

# This preview is local. Task 6 applies a change to a live Deployment.
# The Deployment rolls out new pods; the old ones are replaced, not changed
```

Monitoring commands help you compare declared intent with observed behavior. `kubectl describe node` shows capacity, allocatable resources, and allocated requests and limits. `kubectl top` shows recent usage when metrics-server is installed and healthy; a cluster without it, such as a default kind cluster, answers with an error that the metrics API is not available. Neither command is enough alone. The declared values tell you what the scheduler and quota system believe, while usage metrics tell you whether the workload actually uses the contract you gave it.

When numbers disagree, trust each tool for the thing it is designed to report. `kubectl top` can tell you that a pod currently uses much less memory than its request, which may indicate over-reservation. `kubectl describe node` can tell you that requested memory is already high enough to block new placements, even if live usage is lower right now. ResourceQuota output can tell you the namespace budget is exhausted before any node-level issue appears. Good diagnosis is the habit of lining up these views instead of treating one command as authoritative.

```bash
# Recent usage (requires metrics-server)
kubectl top nodes
kubectl top pods -n kube-system
kubectl top pod "$POD" --containers

# Declared requests and limits on a node
kubectl describe node "$NODE" | grep -A10 'Allocated resources'
```

In-place resize lets you change the CPU and memory requests and limits of a running pod's containers without replacing the pod. You send the new values to the pod's `resize` subresource; an ordinary update of `spec.containers[].resources` is still refused. The container's `resizePolicy` decides how each resource is applied: `NotRequired`, the default, changes the running container's cgroup limits, and `RestartContainer` restarts that container with the new values, which suits applications that size heaps or thread pools only at startup. A pod whose `restartPolicy` is `Never` may only use `NotRequired`.

In-place resize is especially useful for closing the gap between observation and correction. Before this capability, vertical changes meant replacing pods, which mixed the resource fix with rollout behavior. With resize, an operator can adjust a running pod, observe whether pressure clears, and then promote the new values into the owning workload template. That workflow is still disciplined: the direct change is evidence and mitigation, while the template or manifest update is the durable configuration.

```bash
# Desired values live in spec; what the kubelet applied lives in status
kubectl get pod web -o jsonpath='{.spec.containers[0].resources}{"\n"}{.status.containerStatuses[0].resources}{"\n"}'

# Preview the resize on a practice pod with container app. Task 3 applies a real resize.
kubectl patch pod web --dry-run=server -o yaml --subresource resize --patch '
{
  "spec": {
    "containers": [{
      "name": "app",
      "resources": {
        "requests": {"cpu": "200m", "memory": "256Mi"},
        "limits": {"cpu": "500m", "memory": "512Mi"}
      }
    }]
  }
}'

# Read current status. The preview leaves it unchanged.
kubectl get pod web -o jsonpath='{.status.containerStatuses[0].resources.limits.cpu} restarts={.status.containerStatuses[0].restartCount}{"\n"}'
kubectl get pod web -o jsonpath='{range .status.conditions[?(@.type=="PodResizePending")]}{.type} {.reason}: {.message}{"\n"}{end}{range .status.conditions[?(@.type=="PodResizeInProgress")]}{.type} {.reason}{"\n"}{end}'
# No output from the last command means no resize is pending or in progress.
```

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

A resize is checked twice. The API server validates it like any change: only CPU and memory can be resized, requests and limits cannot be removed once set, and the change may not alter the pod's QoS class, so making a Burstable pod's requests equal its limits is refused with `Pod QOS Class may not change as a result of resizing`. The LimitRanger and ResourceQuota admission plugins check resize requests too, and a resize larger than the node's allocatable capacity is refused at admission. The kubelet then decides whether and when it can apply an accepted resize. While it cannot, the pod carries a `PodResizePending` condition: reason `Deferred` means the resize fits on this node but not right now, for example because other pods hold the CPU or memory, and the kubelet retries it; reason `Infeasible` means the kubelet rejected it and will not re-evaluate it, for example a Guaranteed pod on a node whose static CPU Manager policy forbids resize. While the kubelet applies the change, the pod carries `PodResizeInProgress`. Lowering a memory limit below what the container is using is not forced: the kubelet checks usage on a best-effort basis and leaves the resize in progress instead of OOM-killing the container. Read `status.containerStatuses[].resources` to prove what is applied, because `spec` holds the desired values even before the kubelet acts.

> **Feature snapshot — as of 2026-12, for Kubernetes 1.37.** Feature stages change between minors; check the feature-gate reference for your cluster's version before relying on a row. <!-- exam-version-literal: example 1.37 -->

| Capability | Field or command | Stage in this release | Feature gate |
|------------|------------------|-------|--------------|
| In-place resize of container CPU and memory | `kubectl patch pod ... --subresource resize` | Stable since 1.35, locked on <!-- exam-version-literal: historical 1.35 --> | `InPlacePodVerticalScaling` |
| In-place resize of running non-sidecar init containers | same subresource | Stable in 1.37, locked on <!-- exam-version-literal: historical 1.37 --> | `InPlacePodVerticalScalingInitContainers` |
| Resize refused at admission when it exceeds the node's allocatable | `PodResizeValidator` admission plugin | Since 1.36 <!-- exam-version-literal: historical 1.36 --> | none (admission plugin) |
| Pod-level resources (QoS and quota then read the pod-level values) | `spec.resources` | Beta since 1.34, on by default <!-- exam-version-literal: historical 1.34 --> | `PodLevelResources` |
| In-place resize of pod-level resources | same subresource | Beta since 1.36, on by default <!-- exam-version-literal: historical 1.36 --> | `InPlacePodLevelResourcesVerticalScaling` |
| Scheduler preemption to make room for a `Deferred` resize | none | Alpha in 1.37, off <!-- exam-version-literal: historical 1.37 --> | `InPlacePodVerticalScalingSchedulerPreemption` |
| Memory QoS on cgroup v2 (`memory.high` throttling, `memory.min`/`memory.low` protection) | kubelet `memoryThrottlingFactor` and `memoryReservationPolicy` | Beta in 1.37, on by default; both kubelet settings default to off, so neither cgroup value is set unless an administrator configures them <!-- exam-version-literal: historical 1.37 --> | `MemoryQoS` |

:::caution[Kubernetes 1.38 difference]
The CKA exam environment runs Kubernetes {{exam-version cka}}, so the table above is what an exam cluster shows. In Kubernetes 1.38, [pod-level resources](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L476) and [in-place resize of pod-level resources](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L474) are Stable and always on. [Scheduler preemption for a `Deferred` resize](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L344) is Beta and on by default: the scheduler can evict lower-priority pods from the node to make room for a higher-priority pod's resize. It sets a [`SchedulerEvaluationCompleted`](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L348) condition on the pod once the resize fits. On 1.37 that gate is off, so a `Deferred` resize only waits until room appears. <!-- exam-version-literal: historical 1.37 1.38 -->

On cgroup v2 nodes whose kubelet sets `swapBehavior: LimitedSwap`, 1.38 also changes swap: a pod whose pod-level memory request equals its pod-level memory limit gets no swap, even if one of its containers requests less memory than its limit ([1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L432), [1.38 release blog](https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/#pod-level-resources-swap)). On 1.37 the kubelet [decides swap per container](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container_linux.go#L303-L328), so that container can still get some. <!-- exam-version-literal: historical 1.37 1.38 -->
:::

Which approach would you choose here and why: resize one running pod through its `resize` subresource, change the owning Deployment with `kubectl set resources`, or update the manifest in version control and let your delivery system roll it out? For an unmanaged debug pod, direct resize can be appropriate. For a Deployment, the durable fix belongs on the pod template, because the next rollout or replacement pod is created from the template and drifts back to the old contract.

## Patterns & Anti-Patterns

Use the request-first pattern for most stateless services. Start by measuring steady-state CPU and memory, set requests close to normal usage plus modest headroom, and then decide whether limits are needed for isolation. This works because the scheduler only has requests to reason about. If those values are realistic, the cluster can pack workloads efficiently without pretending every burst is permanent.

The request-first pattern also makes incident communication clearer. When a service cannot schedule, you can point to a declared reservation and compare it with available allocatable resources. When a namespace hits quota, you can show which workloads are consuming the budget through their requests. Without requests, every conversation becomes a live-usage argument, and live usage changes from minute to minute. Stable resource contracts give teams a shared language for capacity, ownership, and fairness.

Use namespace guardrails for shared clusters. A LimitRange should provide defaults and reasonable min or max values, while a ResourceQuota should cap the namespace budget. This pattern scales better than relying on every developer to remember resource fields by hand, and it produces clearer admission errors when a namespace exceeds its budget. The scaling consideration is policy ownership: platform teams should publish defaults and teach application teams how to request exceptions.

Use QoS intentionally for critical workloads. Some components deserve Guaranteed QoS because eviction or a node-wide OOM kill would be more expensive than lower utilization. Other workloads are better as Burstable because a little extra headroom improves cost efficiency. Pair the class with a PriorityClass when eviction order matters, because the kubelet ranks by priority within each eviction group. The pattern is to choose these as a reliability decision, not as an accidental result of whatever fields happened to be omitted from the manifest.

Avoid limits-only configuration when you meant Burstable. It looks like a cap with no reservation, but the API server copies each limit into the missing request, so the pod reserves its full limit and may become Guaranteed. The better alternative is to set explicit requests and then choose limits only where the failure behavior is acceptable.

Avoid copying ratios across workload types without measurement. A CPU-heavy batch worker, a latency-sensitive API, a JVM service, and an in-memory cache do not have the same burst pattern or memory risk. Teams fall into this because a single example manifest is easy to standardize. The better alternative is to publish starting profiles, then require teams to confirm them with metrics from their workload.

Avoid treating `kubectl top` as a capacity planner by itself. It shows recent usage, not scheduler reservations, quota usage, or throttling counters. A pod with low average CPU can still be throttled during short bursts, and a node with low current memory can still be unable to schedule a pod because requests already fill allocatable capacity. The better alternative is to compare `kubectl top`, `kubectl describe node`, pod conditions and events, and quota output before deciding what to change.

Another anti-pattern is using resource policy as punishment instead of as a contract. If platform teams set tiny defaults to force developers to ask for more, workloads fail in confusing ways and developers learn to bypass the policy. If application teams set inflated requests to avoid future conversations, the cluster becomes artificially full. Better resource management is a negotiation with evidence: defaults handle the ordinary case, metrics justify exceptions, and quotas make the shared boundary explicit.

## Decision Framework

Start with the symptom, then choose the resource-management lever that matches the failure point. If the pod is Pending and never starts, inspect its `PodScheduled` condition and node allocatable resources first. If the pod starts and restarts with reason `OOMKilled`, inspect memory limits, observed memory usage, and whether the application has a leak. If the pod runs but latency spikes under load, inspect CPU limits and throttling risk before assuming the application is unhealthy.

For namespace design, decide whether the problem is missing defaults, excessive individual pod size, or excessive aggregate consumption. Missing defaults point to a LimitRange with `defaultRequest` and `default`. Oversized individual pods point to LimitRange `max` values or review policy. Aggregate overuse points to ResourceQuota. When both defaults and aggregate caps are required, create the LimitRange first, or together with the quota, so ordinary pods receive resource fields before quota admission evaluates them.

For troubleshooting, read failures in the order Kubernetes encounters them. Admission errors happen before scheduling, so ResourceQuota and LimitRange messages appear when the API server rejects the object. Scheduling errors happen after admission, so they show up in the pod's `PodScheduled` condition and events while the pod remains Pending. Runtime enforcement happens after the pod is bound and containers start, so OOMKilled, restarts, and throttling symptoms appear in container status, events, and metrics. This timeline keeps you from debugging the wrong layer.

For right-sizing, separate emergency repair from durable configuration. The `resize` subresource can be useful when one running pod needs an immediate CPU or memory adjustment and its QoS class can stay the same. A Deployment-level change is better when every replica should share the new contract. A version-controlled manifest update is the durable answer when the change must survive rollouts, reviews, and future reconciliations.

For reliability, compare the cost of eviction against the cost of lower utilization. Guaranteed QoS may be appropriate for critical control-plane-adjacent services or stateful workloads where eviction has high impact. Burstable is often appropriate for stateless services that benefit from efficient packing and can tolerate occasional pressure behavior. BestEffort should usually be limited to experiments, throwaway jobs, or namespaces where eviction is acceptable.

For exam execution, convert that framework into a quick command sequence. If creation fails, read the error and check namespace policy. If the pod exists but is Pending, read its scheduling condition and events. If the pod runs and restarts, read the container's last state, its reason and exit code, and the limits. If the pod runs but is slow, compare CPU limits, requests, and observed usage. This sequence is faster than guessing because each step follows the Kubernetes lifecycle.

## Did You Know?

- **In-place resize is stable and always on**: Since Kubernetes 1.35 the `InPlacePodVerticalScaling` gate is locked on, so every current cluster accepts CPU and memory changes through a pod's `resize` subresource, subject to validation, admission, and the kubelet's own checks. <!-- exam-version-literal: historical 1.35 -->
- **CPU and memory limits fail differently**: CPU overuse is throttled through the cgroup's CFS quota, while memory overuse makes the kernel kill the container, reported as `OOMKilled` and commonly exit code 137.
- **Guaranteed QoS is all-or-nothing**: Every container in the pod, init containers included, needs CPU and memory limits with requests equal to them; one incomplete sidecar makes the whole pod Burstable.
- **The kubelet does not rank evictions by QoS class**: Under memory pressure it ranks by usage above requests, then priority, then the size of the excess; the class is a predictor, and it directly sets each container's OOM score for node-wide OOM kills.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| No requests set | The manifest works in a quiet test namespace, so the team forgets the scheduler has no reservation to use | Set realistic CPU and memory requests, or use a LimitRange to apply defaults |
| Limits too low | A copied example value becomes a production boundary without workload profiling | Measure real usage, raise the memory limit when legitimate, and fix leaks when usage grows without bound |
| Requests equal limits everywhere | Teams chase Guaranteed QoS without considering burst tolerance or utilization | Reserve Guaranteed QoS for workloads that need it, and use Burstable contracts for services that can safely burst |
| Using `M` or `m` instead of `Mi` | Decimal, milli, and binary suffixes look similar in a fast review | Standardize on `Mi` and `Gi` for memory manifests; `400m` of memory is 0.4 bytes |
| Quota without LimitRange defaults | ResourceQuota requires fields that ordinary pod manifests omit | Create LimitRange defaults before or with compute quotas so admission can populate missing requests |
| Looking only at `kubectl top` | Recent usage is easier to read than scheduler reservations and events | Compare usage with `describe node`, pod conditions and events, ResourceQuota output, and resource specs |
| Proving a resize from `spec` | `spec` holds the desired values even when the kubelet has not applied them | Read `status.containerStatuses[].resources` and the pod's resize conditions |
| Resizing one pod owned by a Deployment | Direct pod changes feel fast during an incident, but the controller template still has old resources | Change the controller or version-controlled manifest for durable changes, and use pod resize only when direct repair is intended |

## Quiz

<details>
<summary>Question 1: A pod is Pending after a deploy. The image exists, the namespace is correct, and the pod's <code>PodScheduled</code> condition says <code>0/3 nodes are available: 3 Insufficient memory.</code> What should you check and change first?</summary>

Check the pod's memory request and compare it with node allocatable resources and the memory already requested on each node. The scheduler uses requests, not current live usage, so the pod can remain Pending even when a node looks quiet in `kubectl top`. If the request is accidentally too large, reduce it to a measured value; if the request is legitimate, add capacity or move lower-priority workloads. Changing the memory limit alone will not solve placement if the request still cannot fit.

</details>

<details>
<summary>Question 2: A container restarts with exit code 137, no application error, and <code>Last State: Terminated, Reason: OOMKilled</code>. How do you diagnose whether to raise the limit or fix the application?</summary>

Start by confirming the container's memory limit and checking observed memory growth with available metrics, and check the node's `MemoryPressure` condition to rule out a node-wide OOM. If usage rises steadily without returning to a stable level, suspect a leak and treat a higher limit as temporary containment rather than the final fix. If usage spikes only during valid traffic and then stabilizes, the limit may be too low for normal operation. Also check the request, because a request below real usage makes the pod an early eviction candidate under node pressure.

</details>

<details>
<summary>Question 3: Your API has a CPU request of <code>100m</code>, a CPU limit of <code>200m</code>, and latency spikes under peak traffic even though average CPU in <code>kubectl top</code> looks low. What resource issue could explain the symptom?</summary>

The container may be CPU throttled during short bursts even though the average over the metrics window is low. A `200m` limit becomes a CFS quota of 20 ms of CPU time per 100 ms period, so a request-handling burst can use up the quota early in a period and wait for the next one while the longer average still appears modest. You can test this by raising or removing the CPU limit in a controlled environment and comparing latency. The request should still be sized realistically so scheduling remains honest.

</details>

<details>
<summary>Question 4: A namespace has a ResourceQuota for <code>requests.cpu</code> and <code>pods</code>, but developers frequently create pods without resource fields and get errors that contain <code>must specify requests.cpu</code>. What object should you add and why?</summary>

Add a LimitRange that supplies `defaultRequest` values for CPU and memory, and usually default limits as well. A quota that tracks `requests.cpu` requires every container to state a CPU request so the namespace usage can be counted at admission time. The LimitRanger admission plugin runs before the quota check and fills in missing values, which lets ordinary pods be admitted while still counting against the namespace budget. You should also set reasonable min and max values if individual pod size needs guardrails.

</details>

<details>
<summary>Question 5: During node memory pressure, you see a Guaranteed pod, a Burstable pod using much more memory than its request, and a BestEffort pod using 50Mi. All three have the same priority. Which pods are candidates first, and what resource design lesson follows?</summary>

The BestEffort pod and the Burstable pod above its request are both in the first group, because both use more memory than they requested (the BestEffort pod requested nothing). Within that group, at equal priority, the kubelet evicts the pod with the larger excess over its request first. The Guaranteed pod is within its requests, so it is in the last group. The design lesson is that requests are not paperwork: they decide both scheduling and who the kubelet treats as using borrowed capacity under pressure. Critical workloads should not run as BestEffort because a resources section was omitted.

</details>

<details>
<summary>Question 6: You resize a running pod with the <code>resize</code> subresource, and the change works. Why might that still be the wrong long-term fix for a Deployment?</summary>

A direct pod resize changes the running Pod object, but a Deployment creates pods from its template. If the template still contains the old resources, future replacement pods return to the old request and limit values. For durable controller-managed workloads, change the Deployment's template, for example with `kubectl set resources`, or update the version-controlled manifest that owns it. In-place resize is useful for immediate repair and right-sizing, but ownership and reconciliation still matter.

</details>

<details>
<summary>Question 7: A Burstable pod needs more CPU now. You send a resize that makes its CPU and memory requests equal their limits, and the API server refuses it. Why, and what resize would succeed?</summary>

Requests equal to limits for both CPU and memory would turn the pod Guaranteed, and a resize may not change the QoS class, so validation refuses it with `Pod QOS Class may not change as a result of resizing`. Raise the CPU request and limit while keeping at least one request different from its limit, so the pod stays Burstable. If the pod really should be Guaranteed, change the owning template and let the controller replace the pod.

</details>

## Hands-On Exercise

Exercise scenario: in a one-node kind cluster that this exercise creates and deletes, you create a pod in each QoS class and read the class and the requests the API server stored, read the CPU quota and memory limit that the kubelet wrote into each container's cgroup, resize a running pod in place and prove the change from its status and from inside the container, watch the API server refuse a resize that would change the QoS class, drive a container into an OOM kill and prove it from its last state, leave an oversized pod Pending and read the scheduler's message, change a Deployment's resources and prove its pods were replaced, and let a LimitRange and a ResourceQuota decide which pods the API server admits.

This exercise was NOT EXECUTED for this revision of the lesson. Each task states the expected result, derived from the Kubernetes 1.37 and kind v0.33.0 behaviour cited in Sources, not from a recorded run: record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

Read each task as a miniature troubleshooting lab, not just a typing exercise. Predict the output before you run each block, and after each command ask which component (API server, admission plugin, scheduler, kubelet, or kernel) produced the answer.

### Setup

Use a local Docker daemon that sees your `/tmp` paths unchanged. Keep the daemon and cluster exclusively for this run through Cleanup. Save the three `QOSLAB_...` assignments outside the terminal as soon as Setup prints them, before waiting for the node. They let you recover after an interruption.
You need Docker with a running daemon on a cgroup v2 host, kind v0.33.0, a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image, and network access to Docker Hub for the BusyBox image. The Kubernetes 1.37 kubelet refuses to start on cgroup v1 by default, so the block checks the cgroup version Docker reports. The cluster runs one node container. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks that `kubectl` answers with a client minor from 1.36 to 1.38, checks that Docker answers and reports cgroup version 2, and records the ID of the Docker daemon that answered, so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each failed check prints why and ends the block with a non-zero status. It makes a private, empty directory with `mktemp -d`, derives a per-run cluster name from that directory's random suffix, so two runs never share a name, and writes the daemon ID into a `docker-id` file in that directory before it creates anything, so the record survives a lost shell. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`), waits up to 180 seconds for the node to be ready, and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. It then creates the `qos-lab` namespace and compares the server version with `v1.37.0`. <!-- exam-version-literal: example 1.36 1.38 -->

The block defines three functions. `qoslab` runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, the `qos-lab` namespace, a `kubectl` cache directory inside the run directory, and a 30-second limit on each API request, so discovery and HTTP caches for this cluster never land in your home directory and no request can hang a block; `wait`, `rollout status` and `delete` keep their own `--timeout` deadlines. For cluster-scoped objects such as nodes and the namespace itself, `kubectl` ignores the namespace. `qoslab_must_fail` runs a `qoslab` command that the task expects to fail, inside an `if`: it passes only when the command fails and its error contains the text the task names, and otherwise prints an `UNEXPECTED:` line and returns a non-zero status. `qoslab_limits` runs a shell in a pod's `app` container and prints the container's own cgroup `cpu.max` and `memory.max` files; it finds them through `/proc/self/cgroup`, so it works whether or not the container has its own cgroup namespace.

The lab runs one image, `busybox:1.38.0`, pinned by tag and by its Docker Hub index digest as checked on 2026-12-03; the tag is the BusyBox release, not a Kubernetes version. It is small, its shell can trap the stop signal so pods stop quickly, and it carries `dd`, `sed`, `cat` and `timeout`. Every command run inside a container goes through `timeout 20`, so a stuck command ends with a non-zero status instead of hanging the session.

```bash
qoslab() {
  [[ ${QOSLAB_CREATED:-} == true && ( ${qoslab_ready:-} == "$QOSLAB_DIR" ||
     "$1 ${2:-}" == "create namespace" || $1 == wait || $1 == version || $1 == get ) ]] || return 1
  command kubectl --kubeconfig "${QOSLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$QOSLAB_DIR/cache" --request-timeout=30s \
    --context "kind-${QOSLAB_CLUSTER:?run the Setup block first}" --namespace qos-lab "$@"
}
qoslab_must_fail() {  # usage: qoslab_must_fail '<text the error must contain>' <qoslab arguments...>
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
qoslab_limits() {  # usage: qoslab_limits <pod>; prints the app container's cgroup cpu.max and memory.max
  qoslab exec "$1" -c app -- timeout 20 sh -c \
    'p=$(sed -n "s/^0:://p" /proc/self/cgroup) && cat "/sys/fs/cgroup${p%/}/cpu.max" "/sys/fs/cgroup${p%/}/memory.max"'
}
QOSLAB_BUSYBOX=busybox:1.38.0@sha256:a46257e06c82ad85242d0d38077d0a52d9896389ca60a1a59d3463db586e5fa4
if [[ -n ${QOSLAB_CREATED:-} || -n ${QOSLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${QOSLAB_CLUSTER:-unknown}'; run the Cleanup block first." >&2
  false
elif ! qoslab_client=$(command kubectl version --client 2>/dev/null) ||
     [[ ! $qoslab_client =~ (^|[[:space:]])Client[[:space:]]Version:[[:space:]]v1\.(36|37|38)\.[0-9]+ ]]; then
  echo 'Install a kubectl client from 1.36 to 1.38 before running Setup.' >&2
  false
elif ! qoslab_cgroup=$(docker info --format '{{.CgroupVersion}}' 2>/dev/null); then
  echo 'This lab needs a running Docker daemon; start it first.' >&2
  false
elif [[ $qoslab_cgroup != 2 ]]; then
  echo "Docker reports cgroup version '${qoslab_cgroup}'; the Kubernetes 1.37 kubelet needs a cgroup v2 host." >&2
  false
elif ! QOSLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $QOSLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset QOSLAB_DOCKER_ID
  false
else
  unset qoslab_ready qoslab_pods_dir qoslab_policy_dir
  QOSLAB_DIR=$(mktemp -d /tmp/cka-qoslab.XXXXXXXX) &&
    QOSLAB_CLUSTER=cka-qoslab-$(printf %s "${QOSLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$QOSLAB_DOCKER_ID" > "$QOSLAB_DIR/docker-id" &&
    printf 'QOSLAB_DIR=%s\nQOSLAB_CLUSTER=%s\nQOSLAB_DOCKER_ID=%s\n' "$QOSLAB_DIR" "$QOSLAB_CLUSTER" "$QOSLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$QOSLAB_CLUSTER" \
      --config <(printf 'kind: Cluster\napiVersion: kind.x-k8s.io/v1alpha4\nnodes:\n- role: control-plane\n  extraMounts: [{hostPath: %s/docker-id, containerPath: /qoslab-id, readOnly: true}]\n' "$QOSLAB_DIR") \
      --kubeconfig "$QOSLAB_DIR/kubeconfig" --wait 180s \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    QOSLAB_CREATED=true &&
    qoslab create namespace qos-lab &&
    qoslab wait --for=create serviceaccount/default --timeout=30s --request-timeout=5s &&
    qoslab_server=$(qoslab version) &&
    if [[ $qoslab_server =~ (^|[[:space:]])Server[[:space:]]Version:[[:space:]]v1\.37\.0($|[[:space:]]) ]]; then
      qoslab_ready=$QOSLAB_DIR
      echo 'PASS: the lab cluster runs Kubernetes v1.37.0.'
    else
      printf 'FAIL: expected server version v1.37.0, got:\n%s\n' "$qoslab_server" >&2
      false
    fi
fi
```

Continue only when the block printed the `QOSLAB_DIR=...`, `QOSLAB_CLUSTER=...` and `QOSLAB_DOCKER_ID=...` lines, kind reported the cluster ready, `namespace/qos-lab created` and then `serviceaccount/default condition met` appeared, and the last line is `PASS: the lab cluster runs Kubernetes v1.37.0.` Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run directory with `kept_id=$(<"$QOSLAB_DIR/docker-id"); rm -f "$QOSLAB_DIR/docker-id" && rmdir "$QOSLAB_DIR" && unset QOSLAB_DIR QOSLAB_CLUSTER QOSLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$QOSLAB_DIR/docker-id"; false; }`, and run Setup again for a new name.
If cluster creation fails for any other reason, wait until kind has stopped. Even a failed [kubeconfig export](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/create.go#L137-L149) can leave a node running. If the shell is gone, restore the three values as described under [Cleanup](#cleanup). Continue only with the original assignments and an unchanged private directory. Check that `docker info --format '{{.ID}}'` succeeds and matches both `$QOSLAB_DOCKER_ID` and the run’s `docker-id` file. Run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` on that daemon. If the name appears, run `docker ps -a --no-trunc --filter "label=io.x-k8s.kind.cluster=$QOSLAB_CLUSTER" --format '{{.Names}},{{.Mounts}},'`. Look for exactly one row, named `$QOSLAB_CLUSTER-control-plane`, with the exact path `$QOSLAB_DIR/docker-id` among its comma-separated mounts. Setup gives just this node that [read-only mount](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/providers/docker/provision.go#L328-L341). Only with that evidence, set `QOSLAB_CREATED=true` and run Cleanup immediately, even if Setup never printed `PASS`. If a check fails or ownership is uncertain, stop and keep the directory. Restore access to the original daemon before repeating these checks. Do not repeat Setup over a partial run. The directory-only step below applies solely when `kind get clusters` succeeded on the verified daemon and omitted this cluster. An empty `docker ps` result for a listed cluster is a mismatch.
If the listing succeeds and does not show the name, remove the run's directory with `rm -rf "$QOSLAB_DIR/cache"; rm -f "$QOSLAB_DIR/kubeconfig" "$QOSLAB_DIR/kubeconfig.lock"; kept_id=$(<"$QOSLAB_DIR/docker-id"); rm -f "$QOSLAB_DIR/docker-id" && rmdir "$QOSLAB_DIR" && unset QOSLAB_DIR QOSLAB_CLUSTER QOSLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$QOSLAB_DIR/docker-id"; false; }`.

Setup waits up to 30 seconds for the namespace's `default` ServiceAccount. A [controller](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-controller) creates that account shortly after the namespace, and [Pod admission](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-admission-controller) rejects a Pod while the account is missing. If a wait fails, do not start Task 1. Run `qoslab get serviceaccount default --request-timeout=5s` to see whether the account is still missing or the API reports an access or connection problem. Then run [Cleanup](#cleanup) in this shell, resolve any access or connection problem, and run Setup again.

Use one Bash session and keep the cluster exclusively for this exercise. Setup must pass before you can create workloads. The tasks use [create](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/) so a name collision cannot update an existing object. If a create or readiness wait fails, some objects may already exist. Run [Cleanup](#cleanup) for this private cluster and restart from Setup instead of repeating the failed task.

Every command this exercise expects to be refused runs through `qoslab_must_fail`, which keeps the command inside an `if`, so the refusal is the normal path and does not end a shell that has `errexit` set. Each task block chains its steps with `&&`, so a failed step stops the block with a non-zero status before any later check can run, and each block compares the values its proof depends on and prints a `PASS:` line, or a `FAIL:` line with a non-zero status. A value is read into a variable first and compared only when the command that produced it succeeded, so a failed command can never pass a comparison. Tasks that create a throwaway object delete it in a separate step that runs even when an observation failed, and report both results. An `UNEXPECTED:` or `FAIL:` line, or a block that stops early, means something was accepted, refused for another reason, or did not answer: stop and explain the difference before going on. Status columns and log lines are hints; every claim the tasks make is proved from object state or from a command run in a container.

### Task 1: Create One Pod in Each QoS Class

Create three long-running pods: `guaranteed` sets only CPU and memory limits, `burstable` sets requests below its limits, and `besteffort` sets nothing. Predict each class, and predict the requests the API server stores for `guaranteed`, whose manifest has no `requests` block.

```bash
unset qoslab_pods_dir && qoslab create -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: guaranteed
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: $QOSLAB_BUSYBOX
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
    image: $QOSLAB_BUSYBOX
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
    image: $QOSLAB_BUSYBOX
    command: ['sh', '-c', 'trap "exit 0" TERM; sleep 86400 & wait']
EOF
  qoslab_pods_dir=$QOSLAB_DIR &&
  qoslab wait pod/guaranteed pod/burstable pod/besteffort --for=condition=Ready --timeout=180s &&
  qoslab_g=$(qoslab get pod guaranteed -o jsonpath='{.status.qosClass} {.spec.containers[0].resources.requests.cpu} {.spec.containers[0].resources.requests.memory}') &&
  qoslab_b=$(qoslab get pod burstable -o jsonpath='{.status.qosClass}') &&
  qoslab_e=$(qoslab get pod besteffort -o jsonpath='{.status.qosClass}') &&
  if [[ $qoslab_g != 'Guaranteed 100m 64Mi' ]]; then
    echo "FAIL: guaranteed reads '$qoslab_g', not 'Guaranteed 100m 64Mi'." >&2
    false
  elif [[ $qoslab_b != Burstable || $qoslab_e != BestEffort ]]; then
    echo "FAIL: burstable is '$qoslab_b' and besteffort is '$qoslab_e', not Burstable and BestEffort." >&2
    false
  else
    echo 'PASS: guaranteed is Guaranteed with copied requests 100m and 64Mi; burstable is Burstable; besteffort is BestEffort.'
  fi
```

Expected results: `pod/guaranteed created`, `pod/burstable created`, `pod/besteffort created`, three `condition met` lines, and the `PASS:` line. `guaranteed` has requests you never wrote: the API server copied each limit into the missing request, which made every request equal its limit. If the `wait` times out, `qoslab describe pod <name>` shows whether an image pull or scheduling problem is the cause.

- [ ] Predicted all three classes before reading them.
- [ ] Explained why `guaranteed` is Guaranteed without a `requests` block in its manifest.

### Task 2: Read the Limits the Kubelet Wrote Into the Cgroups

Read the cgroup files of `guaranteed` and `besteffort` from inside each container. Predict both lines for each pod: the CPU quota and period, and the memory limit in bytes.

```bash
qoslab_g=$(qoslab_limits guaranteed) &&
  qoslab_e=$(qoslab_limits besteffort) &&
  if [[ $qoslab_g != $'10000 100000\n67108864' ]]; then
    printf 'FAIL: guaranteed reads\n%s\nnot 10000 100000 and 67108864.\n' "$qoslab_g" >&2
    false
  elif [[ $qoslab_e != $'max 100000\nmax' ]]; then
    printf 'FAIL: besteffort reads\n%s\nnot max 100000 and max.\n' "$qoslab_e" >&2
    false
  else
    echo 'PASS: guaranteed may run 10000 of every 100000 microseconds and use 67108864 bytes; besteffort has no CPU quota and no memory limit.'
  fi
```

Expected result: the `PASS:` line. The `100m` CPU limit became a CFS quota of 10 ms of CPU time in every 100 ms period, and the `64Mi` memory limit became `memory.max` of 67108864 bytes. `besteffort` shows the kernel's defaults, `max 100000` and `max`: without limits, nothing but node pressure stops it. If `qoslab_limits` fails with `No such file or directory`, the node is not on cgroup v2.

- [ ] Converted `100m` into the quota value before reading it.
- [ ] Explained why a CPU limit throttles while a memory limit kills.

### Task 3: Resize a Running Pod In Place, Then Watch a Resize Be Refused

Raise the CPU request of `burstable` to `100m` and its CPU limit to `200m` through the pod's `resize` subresource. Prove the change from the pod's status, from the absence of resize conditions, and from inside the container. Predict the restart count. Then try a resize that would make every request equal its limit.

```bash
[[ -n ${qoslab_pods_dir:-} && $qoslab_pods_dir == "$QOSLAB_DIR" ]] &&
qoslab patch pod burstable --subresource resize \
    --patch '{"spec":{"containers":[{"name":"app","resources":{"requests":{"cpu":"100m"},"limits":{"cpu":"200m"}}}]}}' &&
  qoslab wait pod/burstable --timeout=120s \
    --for=jsonpath='{.status.containerStatuses[0].resources.limits.cpu}'=200m &&
  qoslab_resize=unread &&
  for qoslab_i in 1 2 3 4 5 6 7 8 9 10 11 12; do
    if ! qoslab_resize=$(qoslab get pod burstable -o jsonpath='{.status.conditions[?(@.type=="PodResizePending")].type}{.status.conditions[?(@.type=="PodResizeInProgress")].type}'); then
      qoslab_resize=unread
      break
    elif [[ -z $qoslab_resize ]]; then
      break
    fi
    sleep 5
  done &&
  qoslab_state=$(qoslab get pod burstable -o jsonpath='{.spec.containers[0].resources.requests.cpu} {.status.containerStatuses[0].allocatedResources.cpu} {.status.containerStatuses[0].resources.limits.cpu} {.status.containerStatuses[0].restartCount} {.status.qosClass}') &&
  qoslab_b=$(qoslab_limits burstable) &&
  if [[ -n $qoslab_resize ]]; then
    echo "FAIL: after a minute the pod still reports '$qoslab_resize' (unread means the read failed)." >&2
    false
  elif [[ $qoslab_state != '100m 100m 200m 0 Burstable' ]]; then
    echo "FAIL: spec request, allocated request, applied limit, restarts and class read '$qoslab_state'." >&2
    false
  elif [[ $qoslab_b != $'20000 100000\n67108864' ]]; then
    printf 'FAIL: the container cgroup reads\n%s\nnot 20000 100000 and 67108864.\n' "$qoslab_b" >&2
    false
  else
    echo 'PASS: the kubelet applied 100m and 200m to the running container without a restart, and its cgroup now allows 20000 of every 100000 microseconds.'
  fi
```

Expected results: `pod/burstable patched`, `pod/burstable condition met` once the kubelet reports the new CPU limit in the container's status, and the `PASS:` line. `allocatedResources` is the request the kubelet accepted for the container, and `resources` is what it applied to the running container. The container kept running, with a restart count of 0, because the default `resizePolicy` for CPU is `NotRequired`. The loop reads the two resize conditions up to twelve times, five seconds apart, and checks each read's exit status before it looks at the value, so a failed read can never look like "no condition". If the check fails with a condition name, `qoslab get pod burstable -o jsonpath='{.status.conditions}'` shows its reason and message.

```bash
[[ -n ${qoslab_pods_dir:-} && $qoslab_pods_dir == "$QOSLAB_DIR" ]] &&
qoslab_must_fail 'Pod QOS Class may not change as a result of resizing' \
    patch pod burstable --subresource resize \
    --patch '{"spec":{"containers":[{"name":"app","resources":{"requests":{"cpu":"200m","memory":"64Mi"}}}]}}' &&
  qoslab_after=$(qoslab get pod burstable -o jsonpath='{.spec.containers[0].resources.requests.cpu} {.spec.containers[0].resources.requests.memory} {.status.qosClass}') &&
  if [[ $qoslab_after != '100m 32Mi Burstable' ]]; then
    echo "FAIL: after the refused resize the pod reads '$qoslab_after', not '100m 32Mi Burstable'." >&2
    false
  else
    echo 'PASS: the refused resize stored nothing; burstable still requests 100m and 32Mi.'
  fi
```

Expected results: `Failed as expected:` followed by an error that names the pod `burstable` as invalid and contains `Pod QOS Class may not change as a result of resizing`, then the `PASS:` line. Requests of `200m` and `64Mi` would equal the limits of `200m` and `64Mi`, which would make the pod Guaranteed, and a resize may not change the class.

- [ ] Proved the resize from `status` and from the container's cgroup, not only from `spec`.
- [ ] Named the validation rule that refused the second resize, and a resize that would pass.

### Task 4: Prove an OOM Kill From the Container's Last State

Create a pod whose container waits five seconds and then runs `dd` with a 64 MiB block size under a `20Mi` memory limit. Predict the termination reason, the exit code, and what the pod's restart policy does next. The block deletes the pod afterwards even when an observation fails, so a failed step never leaves it crashing.

```bash
qoslab_observed=true
qoslab create -f - <<EOF && {
apiVersion: v1
kind: Pod
metadata:
  name: memory-hog
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: $QOSLAB_BUSYBOX
    command: ['sh', '-c', 'sleep 5 && dd if=/dev/zero of=/dev/null bs=64M']
    resources:
      limits:
        memory: 20Mi
EOF
  qoslab wait pod/memory-hog --timeout=180s \
    --for=jsonpath='{.status.containerStatuses[0].lastState.terminated.reason}'=OOMKilled &&
  qoslab_last=$(qoslab get pod memory-hog -o jsonpath='{.status.containerStatuses[0].lastState.terminated.reason} {.status.containerStatuses[0].lastState.terminated.exitCode}') &&
  if [[ $qoslab_last != 'OOMKilled 137' ]]; then
    echo "FAIL: the last termination reads '$qoslab_last', not 'OOMKilled 137'." >&2
    false
  else
    echo 'PASS: the previous run of memory-hog ended with reason OOMKilled and exit code 137.'
  fi ||
  qoslab_observed=false
qoslab_restored=true
qoslab delete pod memory-hog --ignore-not-found --timeout=60s ||
  qoslab_restored=false
if [[ $qoslab_restored != true ]]; then
  echo 'FAIL: memory-hog may still exist; run: qoslab delete pod memory-hog --ignore-not-found --timeout=60s' >&2
  false
elif [[ $qoslab_observed != true ]]; then
  echo 'FAIL: an observation step failed (see above); memory-hog was deleted anyway.' >&2
  false
else
  echo 'PASS: the drill passed, and memory-hog is deleted.'
fi
}
```

Expected results: `pod/memory-hog created`, then `pod/memory-hog condition met` once the container has been killed and restarted at least once (usually within a minute), then `PASS: the previous run of memory-hog ended with reason OOMKilled and exit code 137.`, then `pod "memory-hog" deleted from qos-lab namespace` and the final `PASS:` line. The wait reads the container's previous termination from the pod's status, so the comparison runs only when the reason really is `OOMKilled`. While the pod runs, `qoslab get pod memory-hog` shows a status such as `OOMKilled` or `CrashLoopBackOff` and a growing restart count: the default `restartPolicy` of a pod is `Always`, so the kubelet restarts the container with a growing back-off. Treat that column as a hint and the `reason` field as the proof.

- [ ] Recorded the reason and exit code from the container's last state.
- [ ] Explained why exit code `137` alone would not prove an OOM kill.

### Task 5: Read the Scheduler's Message for an Oversized Request

Create a pod that requests 64 TiB of memory and read why it stays Pending. Predict the first words of the scheduler's message. The block deletes the pod afterwards even when an observation fails.

```bash
qoslab_observed=true
qoslab create -f - <<EOF && {
apiVersion: v1
kind: Pod
metadata:
  name: too-big
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: $QOSLAB_BUSYBOX
    command: ['sh', '-c', 'trap "exit 0" TERM; sleep 86400 & wait']
    resources:
      requests:
        cpu: 10m
        memory: 64Ti
EOF
  qoslab wait pod/too-big --for=condition=PodScheduled=false --timeout=120s &&
  qoslab_sched=$(qoslab get pod too-big -o jsonpath='{.status.phase}|{.status.conditions[?(@.type=="PodScheduled")].reason}|{.status.conditions[?(@.type=="PodScheduled")].message}') &&
  if [[ $qoslab_sched != 'Pending|Unschedulable|0/1 nodes are available: 1 Insufficient memory.'* ]]; then
    echo "FAIL: phase, reason and message read '$qoslab_sched'." >&2
    false
  else
    echo "PASS: too-big is Pending and Unschedulable: ${qoslab_sched##*|}"
  fi ||
  qoslab_observed=false
qoslab_restored=true
qoslab delete pod too-big --ignore-not-found --timeout=60s ||
  qoslab_restored=false
if [[ $qoslab_restored != true ]]; then
  echo 'FAIL: too-big may still exist; run: qoslab delete pod too-big --ignore-not-found --timeout=60s' >&2
  false
elif [[ $qoslab_observed != true ]]; then
  echo 'FAIL: an observation step failed (see above); too-big was deleted anyway.' >&2
  false
else
  echo 'PASS: the drill passed, and too-big is deleted.'
fi
}
```

Expected results: `pod/too-big created`, `pod/too-big condition met`, and a `PASS:` line whose message starts `0/1 nodes are available: 1 Insufficient memory.` and continues with what preemption found; the `FailedScheduling` event in `qoslab describe pod too-big` carries the same message. Then `pod "too-big" deleted from qos-lab namespace` and the final `PASS:` line. No container ever started, so the pod has no logs. To see the numbers the scheduler compared, run `qoslab describe node "$QOSLAB_CLUSTER-control-plane"` and read `Allocatable` and `Allocated resources`: a request larger than allocatable can never fit, however idle the node is.

- [ ] Recorded the `Unschedulable` reason and the first sentence of the message.
- [ ] Explained why raising a limit could not make this pod schedule.

### Task 6: Change a Deployment's Resources and Prove Its Pods Were Replaced

Create a two-replica Deployment without resources, then give its pod template requests and limits with `kubectl set resources`. Predict whether the existing pods are resized in place or replaced, and the class of the new pods. The block deletes the Deployment afterwards even when an observation fails, so the next task starts with an empty namespace budget.

```bash
qoslab_observed=true
qoslab create -f - <<EOF && {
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
        image: $QOSLAB_BUSYBOX
        command: ['sh', '-c', 'trap "exit 0" TERM; sleep 86400 & wait']
EOF
  qoslab rollout status deployment/web --timeout=180s &&
  qoslab_hash=$(qoslab get pods -l app=web -o jsonpath='{.items[0].metadata.labels.pod-template-hash}') &&
  qoslab set resources deployment/web --requests=cpu=50m,memory=32Mi --limits=cpu=100m,memory=64Mi &&
  qoslab rollout status deployment/web --timeout=180s &&
  qoslab wait --for=delete pod -l "app=web,pod-template-hash=$qoslab_hash" --timeout=120s &&
  qoslab_pods=$(qoslab get pods -l app=web -o jsonpath='{range .items[*]}{.metadata.labels.pod-template-hash} {.status.qosClass} {.spec.containers[0].resources.requests.memory}{"\n"}{end}') &&
  qoslab_new=$(awk 'NF' <<<"$qoslab_pods" | cut -d' ' -f1 | LC_ALL=C sort -u) &&
  if [[ -z $qoslab_hash || -z $qoslab_new || $qoslab_new == *$'\n'* || $qoslab_new == "$qoslab_hash" ]]; then
    printf 'FAIL: the old template hash is %s and the pods now read\n%s\n' "${qoslab_hash:-unread}" "$qoslab_pods" >&2
    false
  elif [[ $qoslab_pods != "$qoslab_new Burstable 32Mi"$'\n'"$qoslab_new Burstable 32Mi" ]]; then
    printf 'FAIL: the pods read\n%s\nnot two Burstable pods requesting 32Mi.\n' "$qoslab_pods" >&2
    false
  else
    echo "PASS: both pods were replaced by template $qoslab_new, are Burstable, and request 32Mi."
  fi ||
  qoslab_observed=false
qoslab_restored=true
qoslab delete deployment web --ignore-not-found --timeout=60s &&
  qoslab wait --for=delete pod -l app=web --timeout=120s ||
  qoslab_restored=false
if [[ $qoslab_restored != true ]]; then
  echo 'FAIL: web may still have pods; run: qoslab delete deployment web --ignore-not-found --timeout=60s && qoslab wait --for=delete pod -l app=web --timeout=120s' >&2
  false
elif [[ $qoslab_observed != true ]]; then
  echo 'FAIL: an observation step failed (see above); web was deleted anyway.' >&2
  false
else
  echo 'PASS: the drill passed, and web and its pods are gone.'
fi
}
```

Expected results: `deployment.apps/web created`, a `successfully rolled out` line, `deployment.apps/web resource requirements updated`, a second rollout that ends `successfully rolled out`, a `condition met` line for each old pod (or none, if they were already gone), and `PASS: both pods were replaced by template <hash>, are Burstable, and request 32Mi.` Changing the template created a new ReplicaSet with a new `pod-template-hash`, and the Deployment replaced the old BestEffort pods with new ones instead of resizing them. Deleting the Deployment prints `deployment.apps "web" deleted from qos-lab namespace`, the wait confirms its pods are gone, and the last line is the final `PASS:`.

- [ ] Explained why `kubectl set resources` replaced pods while Task 3's resize kept the same pod.
- [ ] Named the change you would make so the new values survive the next rollout.

### Task 7: Let a LimitRange and a ResourceQuota Decide

Delete the Task 1 pods so the namespace starts empty. Create a LimitRange that sets container defaults and a `128Mi` memory maximum, and a ResourceQuota that allows `48Mi` of memory requests in total. Then create a pod without resources and read what the API server stored. Predict the stored requests and limits, and the class.

```bash
unset qoslab_policy_dir && [[ -n ${qoslab_pods_dir:-} && $qoslab_pods_dir == "$QOSLAB_DIR" ]] &&
qoslab delete pod guaranteed burstable besteffort --ignore-not-found --timeout=60s &&
  qoslab wait --for=delete pod --all --timeout=120s &&
  unset qoslab_pods_dir && qoslab create -f - <<'EOF' &&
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
  qoslab run defaulted --restart=Never --image="$QOSLAB_BUSYBOX" -- sleep 86400 &&
  qoslab_defaults=$(qoslab get pod defaulted -o jsonpath='{.spec.containers[0].resources.requests.cpu} {.spec.containers[0].resources.requests.memory} {.spec.containers[0].resources.limits.cpu} {.spec.containers[0].resources.limits.memory} {.status.qosClass}') &&
  qoslab_note=$(qoslab get pod defaulted -o jsonpath='{.metadata.annotations.kubernetes\.io/limit-ranger}') &&
  if [[ $qoslab_defaults != '100m 32Mi 200m 64Mi Burstable' ]]; then
    echo "FAIL: defaulted stores '$qoslab_defaults', not '100m 32Mi 200m 64Mi Burstable'." >&2
    false
  elif [[ $qoslab_note != 'LimitRanger plugin set: cpu, memory request for container defaulted; cpu, memory limit for container defaulted' ]]; then
    echo "FAIL: the limit-ranger annotation reads '$qoslab_note'." >&2
    false
  else
    qoslab_policy_dir=$QOSLAB_DIR
    echo 'PASS: the LimitRange gave defaulted requests 100m and 32Mi and limits 200m and 64Mi, and recorded it.'
  fi
```

Expected results: three `deleted from qos-lab namespace` lines (the pods were created in Task 1), the wait for deletion succeeds, `limitrange/container-defaults created`, `resourcequota/compute-quota created`, and `resourcequota/compute-quota condition met` once the quota controller has recorded the quota's limits (until then, quota admission refuses pods because the quota's status is unknown). Then `pod/defaulted created` and the `PASS:` line: the LimitRanger admission plugin filled in every missing value before the pod was stored, and the pod is Burstable because its requests are below its limits.

Now try two pods the API server should refuse: one whose memory limit is above the LimitRange maximum, and a second pod without resources, which would receive the same `32Mi` default request as `defaulted`. Predict which admission plugin refuses each one.

```bash
[[ -n ${qoslab_policy_dir:-} && $qoslab_policy_dir == "$QOSLAB_DIR" ]] && qoslab_must_fail 'maximum memory usage per Container is 128Mi, but limit is 256Mi' create -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: too-large
spec:
  containers:
  - name: app
    image: $QOSLAB_BUSYBOX
    command: ['sleep', '86400']
    resources:
      limits:
        memory: 256Mi
EOF
  qoslab_must_fail 'exceeded quota: compute-quota, requested: requests.memory=32Mi, used: requests.memory=32Mi, limited: requests.memory=48Mi' \
    run defaulted-2 --restart=Never --image="$QOSLAB_BUSYBOX" -- sleep 86400 &&
  qoslab_used=$(qoslab get resourcequota compute-quota -o jsonpath='{.status.used.pods} {.status.used.requests\.memory}') &&
  qoslab_names=$(qoslab get pods -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}') &&
  if [[ $qoslab_used != '1 32Mi' ]]; then
    echo "FAIL: the quota counts pods and requests.memory as '$qoslab_used', not '1 32Mi'." >&2
    false
  elif [[ $qoslab_names != defaulted ]]; then
    echo "FAIL: the namespace holds [$qoslab_names], not only defaulted." >&2
    false
  else
    echo 'PASS: both refused pods were never stored; the quota still counts one pod and 32Mi.'
  fi
```

Expected results: `Failed as expected:` with an error containing `pods "too-large" is forbidden: maximum memory usage per Container is 128Mi, but limit is 256Mi`, from the LimitRanger plugin. Then `Failed as expected:` with an error containing `pods "defaulted-2" is forbidden: exceeded quota: compute-quota, requested: requests.memory=32Mi, used: requests.memory=32Mi, limited: requests.memory=48Mi`, from the ResourceQuota plugin: the LimitRange gave the pod the same `32Mi` request as `defaulted`, and two of them would need `64Mi`. The last line is the `PASS:`. Neither refused pod reached the scheduler.

- [ ] Matched each refusal to the admission plugin that produced it.
- [ ] Explained why the quota could count `defaulted` even though its command named no resources.

### Success Criteria

- [ ] Read each QoS class from `status.qosClass` and explained the requests the API server copied from limits
- [ ] Read the CPU quota and memory limit from the container's own cgroup files
- [ ] Resized a running pod in place, proved it from status and the cgroup, and explained the refused resize
- [ ] Proved an OOM kill from the container's last state, not from the status column or exit code alone
- [ ] Read the scheduler's `Unschedulable` message for a request no node can satisfy
- [ ] Changed a Deployment's resources and proved its pods were replaced
- [ ] Matched LimitRange defaults and both admission refusals to the plugin that produced them
- [ ] Removed the lab cluster and its run directory with the ownership-checked cleanup

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise object) and the run's private directory. The function refuses to run unless this session created the cluster and `QOSLAB_DIR` names an existing `/tmp/cka-qoslab.<8 characters>` run directory of the shape Setup creates. It derives the cluster name from that directory's suffix, exactly as Setup did, and refuses when `QOSLAB_CLUSTER` names a different cluster, so a directory from one run can never be paired with another run's cluster. It refuses unless the run directory still holds the `docker-id` record Setup wrote, with the same ID as `QOSLAB_DOCKER_ID`, and then refuses, keeping everything, unless Docker still answers from that daemon, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by the derived name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory and kubeconfig. It removes the daemon record and the directory last, only when nothing else is left in the directory, and writes the record back if the directory cannot be removed, so a rerun still finds it. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
qoslab_cleanup() {
  local clusters cluster daemon recorded extra
  [[ ${QOSLAB_CREATED:-} == true && ${QOSLAB_DIR:-} =~ ^/tmp/cka-qoslab\.[A-Za-z0-9]{8}$ && -d $QOSLAB_DIR && -n ${QOSLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  cluster=cka-qoslab-$(printf %s "${QOSLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if [[ -n ${QOSLAB_CLUSTER:-} && $QOSLAB_CLUSTER != "$cluster" ]]; then
    echo "QOSLAB_CLUSTER '$QOSLAB_CLUSTER' does not belong to $QOSLAB_DIR (expected '$cluster'); nothing removed." >&2; return 1
  fi
  [[ -O $QOSLAB_DIR && ! -L $QOSLAB_DIR && -f $QOSLAB_DIR/docker-id && -O $QOSLAB_DIR/docker-id && ! -L $QOSLAB_DIR/docker-id ]] || return 1
  if ! recorded=$(<"$QOSLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$QOSLAB_DOCKER_ID" ]]; then
    echo "The daemon record $QOSLAB_DIR/docker-id is missing or differs from QOSLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run the Cleanup block again." >&2; return 1
  fi
  clusters=$(docker ps -a --no-trunc --filter "label=io.x-k8s.kind.cluster=$cluster" --format '{{.Names}},{{.Mounts}},') || return
  [[ -z $clusters || ( $clusters != *$'\n'* && $clusters == "$cluster-control-plane,"* && $clusters == *",$QOSLAB_DIR/docker-id,"* ) ]] ||
    { echo 'Cannot verify a single node with this run’s mount. Nothing removed.' >&2; return 1; }
  [[ -z $clusters ]] ||
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$QOSLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $QOSLAB_DIR until deletion of $cluster is confirmed." >&2; return 1
  fi
  if grep -qx -- "$cluster" <<<"$clusters"; then
    echo "kind still lists $cluster; run the Cleanup block again." >&2; return 1
  fi
  rm -rf -- "$QOSLAB_DIR/cache" &&
    rm -f -- "$QOSLAB_DIR/kubeconfig" "$QOSLAB_DIR/kubeconfig.lock" || return
  if ! extra=$(find "$QOSLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
    echo "Cluster $cluster is gone, but $QOSLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1
  fi
  rm -f -- "$QOSLAB_DIR/docker-id" && rmdir -- "$QOSLAB_DIR" || { printf '%s\n' "$recorded" > "$QOSLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $cluster and $QOSLAB_DIR."
  unset QOSLAB_CREATED QOSLAB_CLUSTER QOSLAB_DIR QOSLAB_DOCKER_ID QOSLAB_BUSYBOX \
    qoslab_client qoslab_cgroup qoslab_server qoslab_g qoslab_b qoslab_e qoslab_resize qoslab_i qoslab_state \
    qoslab_after qoslab_observed qoslab_restored qoslab_last qoslab_sched qoslab_hash qoslab_pods qoslab_new \
    qoslab_defaults qoslab_note qoslab_used qoslab_names
  unset qoslab_ready qoslab_pods_dir qoslab_policy_dir
  unset -f qoslab qoslab_must_fail qoslab_limits
}
if ! qoslab_cleanup; then
  echo "qoslab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
  false
fi
```

Expected result: kind prints `Deleting cluster "cka-qoslab-..."`, then the final line reads `Removed kind cluster cka-qoslab-<suffix> and /tmp/cka-qoslab.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If Cleanup reports that the run directory holds files this lab did not create, you saved other files there: move them out of the run directory, keep this shell and its variables, and run the Cleanup block again; the daemon record is still in place, the cluster is already gone, the block skips deletion when no nodes remain and re-checks the listing before it removes the record and the empty directory and clears the variables. Do not remove the run directory by hand, because the run's variables would stay set, the next Setup would refuse to start, and the Cleanup block could no longer find its state. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$QOSLAB_DIR/kubeconfig" "$QOSLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If any other step fails, fix the cause it reports and run the Cleanup block again. If you lose the Bash session, even before `PASS`, copy the saved `QOSLAB_DIR` and `QOSLAB_CLUSTER` assignments into a fresh Bash shell. Use only your own original private directory. Read `QOSLAB_DOCKER_ID=$(<"$QOSLAB_DIR/docker-id")` and compare it with the printed ID. Stop if the assignments are missing, the read fails or the IDs differ. Follow the [Setup recovery checks](#setup) before setting `QOSLAB_CREATED`, even after a successful run. Cleanup checks the mount again on every retry and refuses unexpected nodes.

### Prediction Cards

Each card states a common misconception. Decide why it is wrong before you open the answer.

**Card A: The scheduler places a pod by watching live CPU and memory usage, so a quiet node in `kubectl top` can always take another pod.** An administrator observes low instantaneous utilization on a worker node and expects the scheduler to bind incoming workloads there regardless of existing pod resource reservations.

<details>
<summary>Check your prediction</summary>

Failure layer: confusing live node utilization with request accounting. Next action: run `kubectl describe node` and read `Allocatable` and `Allocated resources`; the scheduler compares requests with allocatable capacity, so a node with low live usage still refuses a pod once the requests already placed there leave too little room.

</details>

**Card B: A memory request prevents OOMKilled. Only a missing memory limit can kill the container.** A developer configures memory requests for an application and assumes the container cannot be terminated as long as the cluster has free memory available on the host.

<details>
<summary>Check your prediction</summary>

Failure layer: mistaking a scheduling reservation for a runtime boundary. Next action: read the container's memory limit and its last termination; the kernel kills the container whenever its memory use crosses the cgroup's `memory.max`, however large the request, and a container without a limit can still be killed in a node-wide OOM.

</details>

**Card C: With no CPU limit, the container is killed when it uses more CPU than its request.** A platform engineer worries that an unconstrained process consuming spare CPU beyond its configured request during traffic spikes will be terminated by the runtime.

<details>
<summary>Check your prediction</summary>

Failure layer: treating CPU like memory. Next action: read the container's `cpu.max`; without a CPU limit it is `max 100000`, so the container may use any spare CPU on the node, and its request only sets its share when CPU is contended. CPU use above the request never kills a container; a CPU limit only throttles it.

</details>

**Card D: A pod with a memory limit and no CPU limit is Guaranteed because a limit is set.** An operator defines a memory limit on a container and assumes Kubernetes grants the strongest eviction protection because an explicit upper bound exists.

<details>
<summary>Check your prediction</summary>

Failure layer: misreading the QoS rules. Next action: read `status.qosClass`; Guaranteed requires CPU and memory limits, with requests equal to them, on every container in the pod, so a pod without a CPU limit is Burstable, and the kubelet treats it as using borrowed capacity whenever its memory use exceeds its request.

</details>

## Sources

Each entry names what it backs. Kubernetes behaviour was checked on 2026-12-03 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag, and the 1.35 to 1.37 changelogs; where the documentation and the v1.37.0 source disagree, the lesson follows the source. kind behaviour was checked against the kind v0.33.0 release notes and source, and the image tags and digests against Docker Hub, on the same date. <!-- exam-version-literal: historical 1.35 1.37 -->

- [Resource Management for Pods and Containers](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/) — requests and limits, CPU and memory units including the `1m` precision limit and the `400m` memory trap, the limit copied into a missing request, and how the kubelet enforces limits; [pod defaulting, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go) — `SetDefaults_Pod` copying each missing request from its limit when the pod is decoded, before admission. <!-- exam-version-literal: example 1.37 -->
- [Pod Quality of Service Classes](https://kubernetes.io/docs/concepts/workloads/pods/pod-qos/) — the Guaranteed, Burstable and BestEffort rules and how the class is used.
- [QoS computation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/helper/qos/qos.go) — init and app containers both count, only CPU and memory count, and pod-level resources decide the class when set. <!-- exam-version-literal: example 1.37 -->
- [Node-pressure Eviction](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/) and [kubelet eviction ranking, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go) — the default hard thresholds (also in [defaults_linux.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/defaults_linux.go)), the memory ranking by usage above requests, priority, and excess, the disk ranking (`rankDiskPressureFunc`, for space and inode signals), the note that the kubelet does not rank by QoS class, and the `oom_score_adj` values per class. <!-- exam-version-literal: example 1.37 -->
- [Reserve Compute Resources for System Daemons](https://kubernetes.io/docs/tasks/administer-cluster/reserve-compute-resources/) — node capacity versus allocatable.
- [About cgroup v2](https://kubernetes.io/docs/concepts/architecture/cgroups/) and [kubelet cgroup helpers, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/cm/helpers_linux.go) — cgroup v2 on current nodes and the conversion of a CPU limit into a CFS quota over a 100 ms period. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes node OOM killer tests, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/test/e2e_node/oomkiller_linux_test.go) — BusyBox `dd` with a large block size as the OOM probe. <!-- exam-version-literal: example 1.37 -->
- [Limit Ranges](https://kubernetes.io/docs/concepts/policy/limit-range/) and [LimitRanger admission plugin, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/limitranger/admission.go) — defaults filling only missing values, the `kubernetes.io/limit-ranger` annotation, the minimum and maximum messages, and the plugin also handling the `resize` subresource. <!-- exam-version-literal: example 1.37 -->
- [Resource Quotas](https://kubernetes.io/docs/concepts/policy/resource-quotas/), the [ResourceQuota admission controller, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/admission/plugin/resourcequota/controller.go) and the [pod quota evaluator, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/quota/v1/evaluator/core/pods.go) — quota scopes, the `exceeded quota` and `failed quota: ... must specify` messages, and the pod-level resources exception. <!-- exam-version-literal: example 1.37 -->
- [Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/) and [admission plugin order, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/options/plugins.go) — LimitRanger running before ResourceQuota, and the `PodResizeValidator` plugin. <!-- exam-version-literal: example 1.37 -->
- [Resize CPU and Memory Resources assigned to Containers](https://kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/), [Resize CPU and Memory Resources assigned to Pods](https://kubernetes.io/docs/tasks/configure-pod-container/resize-pod-resources/) and [Assign Pod-level CPU and memory resources](https://kubernetes.io/docs/tasks/configure-pod-container/assign-pod-level-resources/) — the `resize` subresource, `resizePolicy`, the resize conditions and their reasons, desired versus applied resources, and pod-level resources.
- [Pod validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go), the [kubelet resize manager, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_manager.go), the [kubelet container status, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go) and the [PodResizeValidator plugin, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/podresize/admission.go) — `Pod QOS Class may not change as a result of resizing`, requests and limits that cannot be removed, `NotRequired` as the only policy for `restartPolicy: Never`, the best-effort check before lowering a memory limit, and the node-allocatable check at admission. The [Pod API types, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/types.go), the [kubelet status manager, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/status/status_manager.go) and the [kubelet resize admit handlers, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/allocation/handlers.go) define `Deferred` (fits on the node, not possible now; every pending reason other than `Infeasible` is stored as `Deferred`) and `Infeasible` (rejected, not re-evaluated, for example under a static CPU or Memory Manager policy). <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 feature gates](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go), the [feature gate reference](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) and the [kubelet configuration, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubelet/config/v1beta1/types.go) — every stage in the feature snapshot, `memoryThrottlingFactor` and `memoryReservationPolicy` defaulting to off, `failCgroupV1` defaulting to `true`, and `singleProcessOOMKill` defaulting to `false` on cgroup v2, which makes the container one OOM unit ([kubelet container cgroup settings, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container_linux.go)). <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md), [v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) and [v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — `InPlacePodVerticalScaling` to stable (#134949, 1.35) and resize limited to CPU and memory (#135084, 1.35); resize refused at admission above node allocatable (#136043, 1.36), pod-level resize to beta (#137684, 1.36) and non-sidecar init container resize (#137352, 1.36); `MemoryQoS` to beta with `memoryThrottlingFactor` defaulting to unset (#140007, 1.37) and resize preemption alpha (#140000, 1.37). <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- [kubectl set resources](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_resources/) and [kubectl top](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_top/) — the command forms used here; [Kubernetes Metrics Server](https://github.com/kubernetes-sigs/metrics-server) — the source of `kubectl top` data.
- [Pod API reference](https://kubernetes.io/docs/reference/kubernetes-api/core/pod-v1/), [LimitRange API reference](https://kubernetes.io/docs/reference/kubernetes-api/core/limit-range-v1/) and [ResourceQuota API reference](https://kubernetes.io/docs/reference/kubernetes-api/core/resource-quota-v1/) — the spec and status fields the lesson and the lab read.
- [Pod Priority and Preemption](https://kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/) and [Vertical Pod Autoscaling](https://kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/) — priority in eviction ranking, and automated right-sizing beyond this module.
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`); the [kind v0.33.0 create implementation](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/create.go) — the name-clash check and the best-effort node deletion after a failed create.
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- Image snapshot, checked 2026-12-03: [busybox on Docker Hub](https://hub.docker.com/_/busybox) — `busybox:1.38.0`, pinned in the lab by its index digest; [nginx on Docker Hub](https://hub.docker.com/_/nginx) — `nginx:1.30.8`, the current stable-branch release, used in the prose examples.
- Consistent with the renewed [CKAD Module 4.3](../../../ckad/part4-environment/module-4.3-resources/) (QoS, OOM kill, resize and admission facts) and [CKA Module 5.4](../../part5-troubleshooting/module-5.4-worker-nodes/) (eviction thresholds and node pressure).

## Next Module

[Module 2.6: Scheduling](../module-2.6-scheduling/) - Node selection, affinity, taints, and tolerations.
