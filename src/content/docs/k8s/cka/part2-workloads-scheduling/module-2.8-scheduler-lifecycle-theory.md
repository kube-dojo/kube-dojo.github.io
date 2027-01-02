---
title: "Module 2.8: Scheduler & Pod Lifecycle Theory"
slug: k8s/cka/part2-workloads-scheduling/module-2.8-scheduler-lifecycle-theory
sidebar:
  order: 9
revision_pending: false
lab:
  id: cka-2.8-scheduler-lifecycle
  url: https://killercoda.com/kubedojo/scenario/cka-2.8-scheduler-lifecycle
  duration: "30 min"
  difficulty: advanced
  environment: kubernetes
---

> **Complexity**: `[COMPLEX]` - Advanced scheduling internals, high exam yield
>
> **Time to Complete**: 35-45 minutes
>
> **Prerequisites**: [Module 2.5: Resource Management](/k8s/cka/part2-workloads-scheduling/module-2.5-resource-management/), [Module 2.6: Scheduling](/k8s/cka/part2-workloads-scheduling/module-2.6-scheduling/)

---

## What You'll Be Able to Do

- **Diagnose** Pending scheduler filter failures by comparing pod requests, taints, affinity, and events.
- **Design** PriorityClass preemption behavior that protects critical workloads while limiting disruption.
- **Evaluate** QoS eviction risk from pod resource requests, limits, and node pressure.
- **Debug** kubelet node-pressure eviction using signals, conditions, taints, and replacement behavior.
- **Implement** graceful termination and PodDisruptionBudget rules for drains, preemption, and shutdown.

## Why This Module Matters

Hypothetical scenario: your team rolls out a latency-sensitive API during a launch, and the new Pods sit `Pending` while lower-priority batch Pods keep running. The cluster has plenty of total unused CPU across all nodes, yet no single node has the right mix of free CPU, matching taints, volume topology, and disruption budget room. From outside Kubernetes, that looks like a capacity shortage; inside the cluster, it is a chain of placement, preemption, eviction, and shutdown decisions.

Two components turn your Pod YAML into runtime behavior. `kube-scheduler` watches for unscheduled Pods and picks a node for each one ([Kubernetes Scheduler](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/#kube-scheduler)). Once a Pod is bound, the `kubelet` on that node pulls images, starts containers, protects the node under resource pressure through eviction, and runs container shutdown ([Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/), [Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)).

For the CKA exam, which runs Kubernetes {{exam-version cka}}, knowing which component owns each step turns troubleshooting from guesswork into a straight line: first separate scheduling failures from post-binding startup problems, then distinguish scheduler preemption, kubelet eviction, Linux OOM kills, and voluntary drains governed by a `PodDisruptionBudget`.

## The Scheduler Pipeline

When you create a Pod without `spec.nodeName`, it enters the scheduling queue and waits for `kube-scheduler` ([Scheduling overview](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/#scheduling)). Setting `spec.nodeName` manually bypasses the scheduler completely and hands the Pod straight to that node's kubelet, which can fail if the node lacks resources ([nodeName](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/#nodename)).

`kube-scheduler` runs a pluggable [Scheduling Framework](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#framework-workflow) split into two phases: a serial **scheduling cycle** that chooses one node, and a **binding cycle** that may run concurrently to write the binding to the API server ([Scheduling cycle & binding cycle](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#scheduling-cycle-binding-cycle)). Every placement decision passes through three core stages: **Filter** drops nodes that cannot host the Pod, **Score** ranks the feasible nodes that remain, and **Bind** assigns the winning node ([Node selection in kube-scheduler](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/#kube-scheduler-implementation)).

```mermaid
flowchart TD
    A["Unscheduled Pod (spec.nodeName empty)"] --> B["1. FILTER<br/>Test hard constraints -> Feasible nodes"]
    B --> C{"Feasible nodes > 0?"}
    C -- No --> D["PostFilter (DefaultPreemption)<br/>If still infeasible: Pending, PodScheduled=False"]
    C -- Yes --> E["2. SCORE<br/>Score feasible nodes, optional NormalizeScore, sum weights"]
    E --> F["3. RESERVE / PERMIT / BIND<br/>Highest score wins (random tie-break)<br/>Bind writes nodeName -> kubelet starts Pod"]
```

### Filter: Hard Constraints

Filter plugins reject any node that violates a mandatory requirement ([Filter](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#filter)). For a given node, the scheduler stops running further Filter plugins as soon as one marks it infeasible. No soft preference can rescue a node that failed Filter.

The default scheduler profile enables these Filter plugins ([Scheduling plugins](https://v1-37.docs.kubernetes.io/docs/reference/scheduling/config/#scheduling-plugins)):

| Filter Plugin | What It Checks |
|---|---|
| `NodeResourcesFit` | Does the node have enough free allocatable CPU, memory, and other requested resources for the Pod's **requests**? |
| `NodeAffinity` | Does the node match `spec.nodeSelector` and `requiredDuringSchedulingIgnoredDuringExecution` node affinity? |
| `TaintToleration` | Does the Pod tolerate every `NoSchedule` and `NoExecute` taint on the node? |
| `NodeUnschedulable` | Is `spec.unschedulable` false, or does the Pod tolerate `node.kubernetes.io/unschedulable:NoSchedule` (as DaemonSet Pods do automatically; [`node_unschedulable.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/nodeunschedulable/node_unschedulable.go#L141-L161))? |
| `NodePorts` | Are the Pod's requested `hostPort` values free on the node? |
| `VolumeBinding` | Can the node satisfy required PersistentVolume topology and binding rules? |
| `PodTopologySpread` | Does placement satisfy `maxSkew` for constraints with `whenUnsatisfiable: DoNotSchedule`? |
| `InterPodAffinity` | Does placement satisfy required inter-Pod affinity and anti-affinity rules? |

**Allocatable resources** equal node capacity minus OS, Kubernetes daemon, and eviction reservations. `NodeResourcesFit` compares Pod **requests** against remaining unallocated requests on each node, never against live CPU or memory usage ([How Pods with resource requests are scheduled](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-requests-are-scheduled)). An idle node whose allocatable CPU is already spoken for by existing requests still rejects a new CPU-heavy Pod.

When zero nodes survive Filter, the scheduler emits a [`FailedScheduling`](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#my-pods-are-pending-with-event-message-failedscheduling) event and sets `PodScheduled` to `False` with reason `Unschedulable` ([Pod conditions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-conditions)):

```text
0/5 nodes are available: 2 Insufficient cpu, 2 node(s) had untolerated taint
{node-role.kubernetes.io/control-plane: }, 1 node(s) didn't match
pod topology spread constraints.
```

Never assume every `Pending` Pod failed scheduling. The `Pending` phase covers both waiting for a node and post-binding work such as pulling images or running init containers ([Pod phase](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase)). Check `PodScheduled` and `spec.nodeName` first: if `PodScheduled=True`, the scheduler already did its job and the kubelet is stuck starting the Pod.

### Score: Ranking Feasible Nodes

Score plugins rank the nodes that passed Filter ([Score](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#scoring)). Each plugin scores the feasible nodes, plugins implementing `ScoreExtensions` optionally run `NormalizeScore` to scale values into `[0, 100]`, and the scheduler sums the weighted scores ([NormalizeScore](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#normalize-scoring)). On large clusters, `kube-scheduler` avoids scoring every node by default: `percentageOfNodesToScore` scales linearly from `50%` at `100` nodes to `10%` at `5000` nodes, with a `5%` floor and a `100`-node minimum ([Scheduler Performance Tuning](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduler-perf-tuning/#default-threshold)).

Key default Score plugins ([Scheduling plugins](https://v1-37.docs.kubernetes.io/docs/reference/scheduling/config/#scheduling-plugins)):

| Score Plugin | What It Favors |
|---|---|
| `NodeResourcesFit` | Defaults to `LeastAllocated`, favoring nodes with the highest weighted fraction of unallocated capacity (not raw free totals); configurable to `MostAllocated` or `RequestedToCapacityRatio` in `KubeSchedulerConfiguration` (`profiles[].pluginConfig`; [`NodeResourcesFitArgs`](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kube-scheduler-config.v1/#kubescheduler-config-k8s-io-v1-NodeResourcesFitArgs)) |
| `NodeResourcesBalancedAllocation` | Nodes where CPU and memory allocation fractions stay balanced after placement |
| `ImageLocality` | Nodes that already hold the container images the Pod needs |
| `NodeAffinity` / `InterPodAffinity` | Nodes matching `preferredDuringSchedulingIgnoredDuringExecution` rules |
| `TaintToleration` | Nodes with fewer untolerated `PreferNoSchedule` taints ([`taint_toleration.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/tainttoleration/taint_toleration.go)) |
| `PodTopologySpread` | Nodes that reduce topology skew |
| `VolumeBinding` | With `StorageCapacityScoring` (beta and enabled by default in Kubernetes {{exam-version cka}}), scores nodes by available storage capacity using `VolumeBindingArgs.shape`, defaulting to lower utilization / more free storage ([Capacity scoring](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#scoring-capacity)) |

If feasible nodes tie for the highest total score, `kube-scheduler` breaks the tie at random ([Node selection in kube-scheduler](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/#kube-scheduler-implementation)). Do not rely on scoring to force exact placement.

To dedicate nodes to a specific workload, pair **taints/tolerations** with **node selection**:

- A **taint** on a node repels Pods without a matching **toleration** ([Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#concepts)).
- A **toleration** alone only *permits* placement on the tainted node; the Pod can still land on any untainted node.
- Combine the taint and toleration with `nodeSelector` or required `nodeAffinity` matching a label on the dedicated nodes so the workload lands *only* there ([Dedicated Nodes](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#example-use-cases)).

### Reserve, Permit, and Bind

After Score picks a node, **Reserve** updates stateful plugins (such as `VolumeBinding`) so later serial scheduling cycles do not double-book resources while an earlier binding cycle runs concurrently ([Reserve](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#reserve)). **Permit** can approve, deny, or delay binding ([Permit](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#permit)), **PreBind** prepares resources such as volumes, and **Bind** (`DefaultBinder`) writes the node assignment to the API server ([Bind](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#bind)).

## Priority, Preemption, and Disruption Tradeoffs

A **PriorityClass** is a cluster-scoped object mapping a name to a 32-bit integer priority ([PriorityClass](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#priorityclass)). Higher integers mean higher priority. User-defined classes allow values from `-2147483648` to `1000000000` and cannot start with `system-`.

Kubernetes includes two built-in PriorityClasses for critical control-plane and node components ([Guaranteed Scheduling For Critical Add-On Pods](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/guaranteed-scheduling-critical-addon-pods/)):

| Built-In PriorityClass | Value | Purpose |
|---|---|---|
| `system-cluster-critical` | `2000000000` | Cluster-critical add-ons such as CoreDNS and metrics-server |
| `system-node-critical` | `2000001000` | Node-essential components such as kubelet static Pods and `kube-proxy` ([kubeadm proxy manifest](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/proxy/manifests.go)) |

At most one PriorityClass may set `globalDefault: true` for Pods that omit `priorityClassName`; otherwise they receive priority `0`. Changing `globalDefault` or deleting a PriorityClass does not alter existing Pods, though new Pods referencing a deleted class are rejected ([Pod priority](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#pod-priority)).

The `preemptionPolicy` field controls whether a pending Pod may displace running workloads ([Non-preempting PriorityClass](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#non-preempting-priority-class)):

- `PreemptLowerPriority` (default): lets a pending Pod preempt lower-priority running Pods when Filter finds no feasible node.
- `Never`: orders the Pod ahead of lower-priority pending Pods in the queue (`PrioritySort`), without evicting running Pods. Non-preempting Pods still experience scheduler backoff and can be preempted by higher-priority preempting Pods.

```yaml
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: critical-service
value: 1000000
globalDefault: false
preemptionPolicy: PreemptLowerPriority
description: "Services that may displace lower-priority batch workloads"
---
apiVersion: v1
kind: Pod
metadata:
  name: critical-api
spec:
  priorityClassName: critical-service
  containers:
  - name: api
    image: nginx:1.30.8
    resources:
      requests: {cpu: "2", memory: 4Gi}
      limits: {cpu: "2", memory: 4Gi}
```

Reserve high-priority classes for reviewed tiers and restrict who can consume them with `ResourceQuota` so teams cannot starve the cluster by claiming top priority everywhere ([PriorityClass warning](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/)).

### How Preemption Picks a Node and Victims

Preemption runs in the **PostFilter** extension point (`DefaultPreemption`) only when Filter finds zero feasible nodes ([PostFilter](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#post-filter), [Preemption](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#preemption)). For each node, the scheduler asks: *if every Pod with lower priority left this node, would the incoming Pod pass Filter?* On every viable node, it shrinks the victim list to the minimum set needed, marks chosen victims with the `DisruptionTarget` condition (`PreemptionByScheduler`, [Pod disruption conditions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/#pod-disruption-conditions)), emits a `Preempted` event, sets `status.nominatedNodeName` on the incoming Pod, and deletes the victims gracefully.

When several nodes are viable, `DefaultPreemption` chooses one node in this exact tie-break order ([`pickOneNodeForPreemption`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/preemption/preemption.go#L337-L399), [`GetEarliestPodStartTime`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/util/utils.go#L63-L84)):

1. Fewest total PDB violations across the victim Pods.
2. Lowest highest-priority victim on the node.
3. Lowest **adjusted** sum of victim priorities (`priority + 2147483648` per victim, shifting negative priorities to non-negative values so both victim priorities and count contribute to the sum).
4. Fewest victim Pods.
5. Latest earliest start time among the node's **highest-priority** victims (preferring newer Pods in that top victim tier).

Worked example: three nodes each have 4 allocatable CPUs, no PDBs exist, and `critical-api` (priority `1000000`) requests 2 CPUs:

| Node | Running Pods | Free CPU | Minimum Victim to Fit 2 CPU |
|---|---|---|---|
| `node-1` | `batch-a` (prio 100, 2 CPU), `batch-b` (prio 100, 1 CPU) | 1 CPU | `batch-a` (max victim priority = 100) |
| `node-2` | `web-api` (prio 500, 3 CPU) | 1 CPU | `web-api` (max victim priority = 500) |
| `node-3` | `monitoring` (prio 800, 2 CPU), `logger` (prio 50, 1.5 CPU) | 0.5 CPU | `logger` (max victim priority = 50) |

All three nodes have zero PDB violations, so tie-breaker 2 picks `node-3` and preempts only `logger` (priority `50`), freeing 1.5 CPUs to combine with the 0.5 free CPU.

Keep five operational rules in mind:

- **`nominatedNodeName` is provisional:** The scheduler tries the nominated node first once victims exit, but may bind the Pod to another node that opens sooner or clear the nomination if an even higher-priority Pod arrives ([User exposed information](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#user-exposed-information)).
- **Victims terminate gracefully:** Preempted Pods still get their `terminationGracePeriodSeconds` (default `30s`), delaying when resources free up ([Graceful termination of preemption victims](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#graceful-termination-of-preemption-victims)).
- **PDBs are best-effort during preemption:** The scheduler avoids violating PDBs when possible, but if every viable candidate violates a PDB, preemption proceeds anyway ([PodDisruptionBudget is supported, but not guaranteed](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#poddisruptionbudget-is-supported-but-not-guaranteed)).
- **Preemption ignores QoS class:** A `Guaranteed` Pod with priority `0` can be preempted before a `BestEffort` Pod with priority `100` ([Interactions of Pod priority and QoS](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#interactions-of-pod-priority-and-qos)).
- **No cross-node preemption:** The scheduler tests one node at a time and never preempts Pods on a different node to satisfy zone-wide anti-affinity ([Cross node preemption](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#cross-node-preemption)).

## QoS, Requests, Limits, and Eviction Risk

Kubernetes assigns every Pod an immutable **Quality of Service (QoS)** class (`status.qosClass`) at creation from its CPU and memory requests and limits ([Pod Quality of Service Classes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#quality-of-service-classes)). You never set `status.qosClass` manually, and an in-place resource resize that would change a Pod's QoS class is rejected by admission ([Class-independent behavior](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#class-independent-behavior)).

| QoS Class | Container-Level Criteria (no admitted CPU/memory in `spec.resources`) | Pod-Level Criteria (admitted CPU or memory in `spec.resources`) |
|---|---|---|
| **Guaranteed** | Every regular and init container sets positive (`> 0`) CPU and memory requests and limits with `request == limit` for both (after limit-to-request defaulting) | `spec.resources` sets positive (`> 0`) CPU and memory requests and limits with `request == limit` for both (after limit-to-request defaulting) |
| **Burstable** | Not Guaranteed, and at least one container sets a positive (`> 0`) CPU or memory request or limit | Not Guaranteed, and `spec.resources` sets at least one positive (`> 0`) CPU or memory request or limit |
| **BestEffort** | No container sets any positive (`> 0`) CPU or memory request or limit (explicit `0` values such as `requests.cpu: "0"` remain `BestEffort`) | `spec.resources` sets no positive (`> 0`) CPU or memory request or limit (explicit `0` values such as `requests.cpu: "0"` remain `BestEffort`; empty `spec.resources: {}` falls back to container-level rules) |

Three Kubernetes {{exam-version cka}} details matter on the exam:

1. **Pod-level resources (`spec.resources`):** Enabled by default in beta since Kubernetes 1.34 ([Pod-level resource specification](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#pod-level-resource-specification), [`ComputePodQOS`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/helper/qos/qos.go#L38-L122), [`IsPodLevelResourcesSet`](https://github.com/kubernetes/component-helpers/blob/v0.37.0/resource/helpers.go#L83-L104)). When `spec.resources` contains admitted CPU or memory entries, QoS is computed from `spec.resources` — so equal positive Pod-level CPU and memory requests and limits yield `Guaranteed` even when containers omit resource fields, whereas explicit zero quantities (such as `requests.cpu: "0"` with no positive CPU or memory field) still yield `BestEffort` at either level. An unset or empty `spec.resources: {}` falls back to container-level rules. <!-- exam-version-literal: historical 1.34 -->
2. **Limit-to-request defaulting and non-QoS resources:** If a container sets a CPU or memory limit without a request (and no `LimitRange` overrides it), Kubernetes defaults the request to equal the limit ([Requests and limits](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#requests-and-limits)). `ephemeral-storage` and extended resources never affect QoS class ([BestEffort criteria](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#besteffort)).
3. **cgroup v2 `MemoryQoS`:** Beta and enabled by default in Kubernetes {{exam-version cka}}, though throttling (`memoryThrottlingFactor`) and memory reservation (`memoryReservationPolicy`) require administrator opt-in in `KubeletConfiguration` ([Memory QoS with cgroup v2](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#memory-qos-with-cgroup-v2)). It maps QoS classes to cgroup v2 protections (`memory.min`, `memory.low`, `memory.high`) without changing how QoS classes are assigned.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: qos-pod-level-example
spec:
  resources:
    requests: {cpu: 500m, memory: 256Mi}
    limits: {cpu: 500m, memory: 256Mi}
  containers:
  - name: app
    image: nginx:1.30.8
  - name: sidecar
    image: busybox:1.38.0
    command: ["sh", "-c", "sleep 3600"]
```

## Kubelet Eviction and Node Pressure

While `kube-scheduler` places pending Pods, the **kubelet** protects a running node from exhausting memory, disk, or process IDs ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)). Every `--housekeeping-interval` (default `10s`), the kubelet checks node-local **eviction signals** against configured thresholds ([Eviction monitoring interval](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#eviction-monitoring-interval)).

### Eviction Signals and Default Thresholds

| Eviction Signal | What It Measures | Default Hard Threshold |
|---|---|---|
| `memory.available` | Node memory capacity minus working set (excluding reclaimable `inactive_file`, and subtracting hugepage capacity by default in Kubernetes {{exam-version cka}}) | `< 100Mi` (Linux), `< 500Mi` (Windows) |
| `nodefs.available` / `nodefs.inodesFree` | Free space / inodes on the node's main filesystem (`/var/lib/kubelet`, logs, disk-backed `emptyDir`) | `< 10%` / `< 5%` (Linux) |
| `imagefs.available` / `imagefs.inodesFree` | Free space / inodes on the container runtime image filesystem | `< 15%` / `< 5%` (Linux) |
| `containerfs.available` / `containerfs.inodesFree` | Free space / inodes on a separate writable container layer filesystem (Linux) | Inherits `nodefs` or `imagefs` default by layout |
| `pid.available` | Free Linux process IDs (`maxpid - curproc`) | None by default (must be configured explicitly) |

([Eviction signals](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#eviction-signals), [Hard eviction thresholds](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#hard-eviction-thresholds))

Configuration trap: when `mergeDefaultEvictionSettings` is unset or `false` (the default), overriding a single key in `evictionHard` inside `KubeletConfiguration` drops every other default hard threshold to `0` unless you specify all of them or set `mergeDefaultEvictionSettings: true` ([`KubeletConfiguration`](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/#kubelet-config-k8s-io-v1beta1-KubeletConfiguration)).

### Soft vs. Hard Thresholds and Grace Periods

- **Hard thresholds (`evictionHard`)** have no threshold wait. As soon as a housekeeping check observes a hard threshold crossed, the kubelet starts evicting Pods immediately and bypasses their normal `terminationGracePeriodSeconds` (concept docs summarize this as `0s`, while `v1.37.0` kubelet pod workers and runtime still apply minimal internal floors of `1s` and `2s`; [`eviction_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/eviction_manager.go), [`pod_workers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/pod_workers.go#L1009-L1039), [`kuberuntime_container.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go#L892-L915)).
- **Soft thresholds (`evictionSoft`)** require an `evictionSoftGracePeriod` specifying how long pressure must persist before eviction starts ([Soft eviction thresholds](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#soft-eviction-thresholds)). Once that duration expires, Pod shutdown is capped at `min(evictionMaxPodGracePeriod, terminationGracePeriodSeconds)` — and if `evictionMaxPodGracePeriod` is unset, the Pod receives **no** normal shutdown budget (only the runtime's minimal stop floor applies).
- **PDBs are never honored:** Neither soft nor hard kubelet eviction respects a `PodDisruptionBudget`.

### How the Kubelet Ranks Pods for Eviction

Under `DiskPressure`, the kubelet first reclaims node-level disk space by garbage-collecting dead containers and unused images ([Reclaiming node level resources](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#reclaim-node-resources)). If pressure remains, it ranks Pods — **not directly by QoS class** ([Pod selection for kubelet eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#pod-selection-for-kubelet-eviction), [`helpers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go#L751-L832), [`buildRankFuncs`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go#L1150-L1191)):

- **Memory pressure (`rankMemoryPressure`):** (1) whether memory usage exceeds the Pod's memory request (`BestEffort` has request `0`, so any usage exceeds `0`), (2) **lowest Pod priority**, (3) largest `usage - request` in **bytes** (not a percentage ratio).
- **Disk space pressure (`rankDiskPressureFunc`):** (1) `exceedDiskRequests` on the affected filesystem (whether disk usage exceeds the Pod's `ephemeral-storage` request, also handling missing/unusable disk stats), (2) **lowest Pod priority**, (3) largest disk usage minus `ephemeral-storage` request.
- **Inode pressure (`rankDiskPressureFunc`):** uses the same disk comparator chain for the affected filesystem: (1) `exceedDiskRequests` (comparing inode usage against the Pod's `ephemeral-storage` request, including missing/unusable Pod stats handling), (2) **lowest Pod priority**, (3) largest measured inode usage minus `ephemeral-storage` request.
- **PID pressure (`rankPIDPressure`):** (1) **lowest Pod priority**, (2) highest PID usage count.

Exam consequence: **under `MemoryPressure`, a low-priority `Burstable` Pod exceeding its memory request is evicted before a higher-priority `BestEffort` Pod**, because both exceed their requests and Pod priority breaks the tie before byte excess is compared. To protect a repeatedly evicted `Burstable` Pod, raise its memory **request** (or priority), not just its limit.

```mermaid
flowchart TD
    Detect["Signal crosses threshold"] --> Kind{"Hard or Soft?"}
    Kind -- "Hard" --> Zero["Immediate; bypasses Pod grace (runtime floor); ignores PDB"]
    Kind -- "Soft" --> Hold["Wait evictionSoftGracePeriod; grace = min(evictionMaxPodGracePeriod, pod grace); ignores PDB"]
    Zero --> Reclaim["DiskPressure: GC dead containers & unused images first"]
    Hold --> Reclaim
    Reclaim --> Rank["Rank Pods<br/>Memory: usage>req -> lowest priority -> (usage-req) bytes<br/>Disk / Inodes (affected fs): exceedDiskRequests -> lowest priority -> usage-storage req<br/>PID: lowest priority -> highest PID count"]
    Rank --> Done["Pod -> Failed (Evicted), DisruptionTarget=TerminationByKubelet<br/>Controller replaces Pod; standalone Pod is gone"]
```

### Kubelet Eviction vs. Linux OOM Killer (`oom_score_adj`)

If memory runs out faster than the kubelet's 10-second polling loop, the Linux kernel **OOM killer** steps in ([Node out of memory behavior](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-out-of-memory-behavior)). Unlike kubelet eviction, the OOM killer scores containers using `oom_score_adj`, which the kubelet computes directly from QoS class (and `system-node-critical` priority; [`policy.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/qos/policy.go)):

| Pod QoS Class | Container `oom_score_adj` | Notes |
|---|---|---|
| **Guaranteed** (or `system-node-critical`) | `-997` | Least likely to be OOM-killed |
| **Burstable** | `3` to `999` in `v1.37.0` kubelet code (nominal `2..999` in docs): `1000 - (1000 * effectiveMemoryRequestBytes) / machineMemoryCapacityBytes` | Higher memory request lowers the score |
| **BestEffort** | `1000` | Most likely to be OOM-killed |

An OOM-killed container restarts in place (`OOMKilled`, exit code `137`) according to `restartPolicy`. A kubelet-evicted Pod moves to phase `Failed` (`Evicted`) with condition `DisruptionTarget` (`TerminationByKubelet`); a controller creates a replacement Pod, whereas a standalone Pod is permanently gone.

### Node Conditions and Automatic Taints

Crossing any hard or soft threshold sets a **Node condition**, which the node controller mirrors as a `NoSchedule` taint ([Node conditions](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-conditions), [Taint Nodes by Condition](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#taint-nodes-by-condition)):

| Node Condition | Automatic `NoSchedule` Taint | Scheduling Effect |
|---|---|---|
| `MemoryPressure` | `node.kubernetes.io/memory-pressure` | Control plane auto-adds this toleration to `Guaranteed` and `Burstable` Pods, blocking only new `BestEffort` Pods |
| `DiskPressure` | `node.kubernetes.io/disk-pressure` | Blocks new Pods without an explicit toleration (DaemonSets auto-tolerate it) |
| `PIDPressure` | `node.kubernetes.io/pid-pressure` | Blocks new Pods without an explicit toleration (DaemonSets auto-tolerate it) |

To prevent condition flapping on soft thresholds, `evictionPressureTransitionPeriod` defaults to `5m` ([Node condition oscillation](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-condition-oscillation)).

## Pod Termination, Graceful Shutdown, and PDBs

Deleting a Pod starts two concurrent paths: EndpointSlice traffic removal in the control plane and container shutdown on the node ([Pod Termination Flow](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/#pod-termination-flow)).

```mermaid
sequenceDiagram
    participant A as API Server
    participant E as EndpointSlice & Proxies
    participant K as Kubelet
    participant C as Container (PID 1)

    A->>A: 1. Set deletionTimestamp + grace period (default 30s; clock starts now)
    par Control-plane traffic update
        A->>E: EndpointSlice: terminating=true, ready=false (normal Services; serving tracks Ready)
        Note over E: Proxies drop terminating endpoints unless all endpoints are terminating
    and Node-local shutdown
        A->>K: Start shutdown immediately
        K->>C: 2. Run preStop synchronously (effective grace floored >= 1s; +2s max extension if exceeded)
        K->>C: 3. Send TERM (or image STOPSIGNAL) to main containers; native sidecars last (reverse order)
        K->>C: 4. Send SIGKILL if still running after grace expires
    end
    K->>A: 5. Pod terminal -> remove API object
```

Four shutdown rules prevent dropped traffic and corrupted state:

1. **EndpointSlice updates run in parallel with shutdown:** The kubelet does **not** wait for proxies to remove the Pod before running `preStop` and sending `TERM`. For normal Services (`publishNotReadyAddresses: false`), the endpoint stays in the `EndpointSlice` with `terminating: true` and `ready: false` while `serving` tracks Pod readiness; Services with `publishNotReadyAddresses: true` keep `ready: true` ([EndpointSlice conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#terminating), [`ready`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#ready)). Proxies stop sending new traffic to terminating endpoints unless *every* endpoint is terminating. A short `preStop` `sleep` gives proxies time to converge before the app closes its socket.
2. **`preStop` shares `terminationGracePeriodSeconds`:** `preStop` (`exec`, `httpGet`, or `sleep`) runs synchronously before `TERM`, and its duration comes out of `terminationGracePeriodSeconds` (default `30s`; [Container hooks](https://v1-37.docs.kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/#container-hooks)). If `preStop` is still running when grace expires, the kubelet requests one `2s` extension before `SIGKILL`. Setting `terminationGracePeriodSeconds: 0` removes the normal shutdown budget, but because the `v1.37.0` kubelet pod worker floors effective grace to `1s` before the container stop path checks it, do not rely on zero either to skip `preStop` or to give `preStop` time to finish ([`pod_workers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/pod_workers.go#L1009-L1039), [`kuberuntime_container.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go#L889-L915)).
3. **Native sidecar order:** Sidecar containers (`initContainers` with `restartPolicy: Always`) normally receive `TERM` only after all regular containers exit, in reverse order of declaration ([Termination with sidecars](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/#termination-with-sidecars)).
4. **Warning — forced deletion can corrupt stateful data:** `kubectl delete pod --force --grace-period=0` deletes the Pod from the API server immediately (unless finalizers remain) without waiting for the kubelet to confirm processes stopped ([Forced Pod termination](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/#pod-termination-forced)). On a partitioned node, a StatefulSet replacement can mount the same volume while the old process is still writing.

### PodDisruptionBudgets and Voluntary vs. Involuntary Disruptions

A **PodDisruptionBudget (PDB)** (`policy/v1`) caps how many matching Pods may be unavailable at once during **voluntary disruptions** sent through the **Eviction API** ([Pod disruption budgets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/#pod-disruption-budgets)). Set either `minAvailable` or `maxUnavailable` (never both; percentages round up to the nearest integer of Pods; [Rounding logic](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/configure-pdb/#rounding-logic-when-specifying-percentages)). Never let two PDBs match the same Pod: the Eviction API refuses eviction for any Pod matched by multiple PDBs.

| Disruption Type | Examples | Honors PDB? | Counts Against PDB Budget? |
|---|---|---|---|
| **Voluntary via Eviction API** | `kubectl drain` (without `--disable-eviction`), cluster upgrades, cluster autoscaler scale-down | Yes | Yes |
| **Voluntary bypassing Eviction API** | `kubectl delete pod`, `kubectl drain --disable-eviction`, **Deployment / StatefulSet rolling updates** | **No** (Deployments follow `strategy.rollingUpdate.maxUnavailable`) | Yes (reduces `disruptionsAllowed` for concurrent drains) |
| **Scheduler preemption** | Higher-priority Pod displaces lower-priority victims | Best-effort (soft) | Yes |
| **Involuntary** | Node crash, kernel OOM kill, **kubelet node-pressure eviction (soft or hard)** | **No** | Yes |

Two operational details prevent deadlocked drains:

- **`unhealthyPodEvictionPolicy`:** Defaults to `IfHealthyBudget`, which refuses to evict Running-but-unready Pods (such as `CrashLoopBackOff`) whenever `currentHealthy < desiredHealthy`. Setting `AlwaysAllow` lets drains evict unhealthy Pods without blocking maintenance ([Unhealthy Pod Eviction Policy](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/configure-pdb/#unhealthy-pod-eviction-policy)).
- **Do not assume `ALLOWED DISRUPTIONS: 0` proves a PDB block:** Confirm an actual Eviction API PDB refusal for the affected Pod and check its phase, readiness, and `unhealthyPodEvictionPolicy` — `Pending` and terminal Pods bypass the healthy-budget check, `AlwaysAllow` evicts Running-but-unready Pods, and `IfHealthyBudget` evicts them when `currentHealthy >= desiredHealthy` ([`eviction.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/pod/storage/eviction.go)).

> **Warning — `kubectl drain` crosses namespaces and can destroy local data:** `kubectl drain` selects Pods on the target node **across all namespaces**, ignoring `--namespace` and your context's default namespace even when `--pod-selector` is set ([`drain.go`](https://github.com/kubernetes/kubectl/blob/v0.37.0/pkg/drain/drain.go#L185-L205)). Passing `--delete-emptydir-data` permanently deletes local `emptyDir` contents, and `--force` deletes standalone Pods that no controller will recreate ([`kubectl drain`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_drain/)). Always preview first with `--dry-run=client`:

```bash
kubectl drain NODE_NAME --ignore-daemonsets --delete-emptydir-data --timeout=300s --dry-run=client
```

## Diagnostic Decision Guide

Start from the Pod's observable state, find the owning component, and inspect the exact field that component reads. Pods terminated by disruption also record a `DisruptionTarget` condition (stable since Kubernetes 1.31) whose reason identifies the actor: `PreemptionByScheduler`, `TerminationByKubelet`, `EvictionByEvictionAPI`, `DeletionByTaintManager`, or `DeletionByPodGC` ([Pod disruption conditions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/#pod-disruption-conditions)). <!-- exam-version-literal: historical 1.31 -->

| Symptom | First Inspection | Owner | Fix |
|---|---|---|---|
| `Pending`, `PodScheduled=False` | `kubectl describe pod` & `kubectl describe node` | `kube-scheduler` (Filter) | Fix requests (per-node allocatable, not cluster totals), tolerations + `nodeSelector`/`nodeAffinity`, volume topology, or add capacity |
| `Pending`, `PodScheduled=True` | `kubectl describe pod` (container `Waiting` reason) | `kubelet` | Fix image name/pull secret, missing ConfigMap/Secret, or failing init container |
| High-priority Pod waits behind running batch | `kubectl describe pod` & `kubectl get priorityclass` | `kube-scheduler` (`DefaultPreemption`) | Verify `preemptionPolicy: PreemptLowerPriority`, higher priority value, single-node feasibility, and `nominatedNodeName` |
| Pod `Failed` (`Evicted`) | `kubectl describe node` (`Conditions`), Pod priority & requests | `kubelet` (Eviction Manager) | Raise memory/storage requests or priority, fix leaks/logs/`emptyDir`/fork storms, or reduce node overcommit |
| Container restarted (`OOMKilled`, exit `137`) | `kubectl describe pod` (`Last State`) | Linux kernel OOM killer | Raise container memory limit (and request if node is memory-constrained) |
| `kubectl drain` hangs | Drain refusal text, `kubectl get pdb`, Pod phase/readiness | Eviction API & PDB controller | Confirm PDB refusal on the affected Pod; check `unhealthyPodEvictionPolicy`, overlapping PDBs, scale up, or relax `minAvailable == replicas` |
| Dropped requests on rollout or drain | `lifecycle.preStop`, `terminationGracePeriodSeconds`, `EndpointSlice` | `kubelet` & EndpointSlice controller | Add a short `preStop` delay for proxy propagation and size `terminationGracePeriodSeconds` to cover `preStop` + app drain |

## Quiz

Commit to an answer before opening each explanation.

<details>
<summary>1. A Pod is Pending with <code>PodScheduled=False</code>, and events report two nodes with insufficient CPU and one node with an untolerated GPU taint. Will lowering its memory request help?</summary>

No. Filter rejects nodes on hard constraints, so lowering memory addresses neither insufficient CPU nor the untolerated taint. Compare the Pod's CPU request against allocatable CPU on the two capacity-bound nodes; if the workload belongs on the GPU node, add both a matching toleration and a `nodeSelector` or required `nodeAffinity` (since a toleration alone does not restrict placement to the GPU node).

</details>

<details>
<summary>2. A critical Pod has priority <code>1000000</code> and <code>preemptionPolicy: Never</code> while lower-priority batch Pods fill every node. What happens?</summary>

The Pod waits ahead of lower-priority pending Pods in the scheduling queue, but it will **not** evict running batch Pods because `preemptionPolicy: Never` disables preemption. It stays `Pending` (entering scheduler backoff) until running Pods finish or capacity is added.

</details>

<details>
<summary>3. Pod A omits <code>spec.resources</code> and sets CPU request <code>500m</code>, CPU limit <code>1000m</code>, memory request <code>256Mi</code>, memory limit <code>256Mi</code>. Pod B sets <code>spec.resources</code> requests and limits both equal to <code>500m</code> CPU and <code>256Mi</code> memory, with two containers that omit per-container resources. What QoS class does each Pod get?</summary>

Pod A is `Burstable` because container-level `Guaranteed` requires equal positive requests and limits for both CPU and memory on every container. Pod B is `Guaranteed` because Kubernetes {{exam-version cka}} enables Pod-level `spec.resources` by default, and equal positive Pod-level CPU and memory requests and limits yield `Guaranteed` even when individual containers omit resource fields.

</details>

<details>
<summary>4. Under <code>MemoryPressure</code>, two Pods both exceed their memory requests: a Burstable Pod (priority <code>100</code>, 50Mi over request) and a BestEffort Pod (priority <code>500</code>, 200Mi over its 0 request). Which Pod does kubelet rank for eviction first?</summary>

The Burstable Pod (priority `100`) is ranked **first**. `rankMemoryPressure` checks (1) whether usage exceeds request (true for both), (2) lowest Pod priority (`100` loses to `500`), and only third (3) byte excess above request.

</details>

<details>
<summary>5. A three-replica Deployment has a PDB with <code>minAvailable: 3</code>. What happens during <code>kubectl drain</code> vs. during a Deployment rolling update?</summary>

`kubectl drain` cordons the node and blocks on eviction because all three replicas are healthy (`disruptionsAllowed: 0`). A Deployment rolling update is **not** blocked by the PDB — it follows `spec.strategy.rollingUpdate.maxUnavailable`, though replicas made unavailable by the rollout still count against the PDB for concurrent drains.

</details>

<details>
<summary>6. A Pod sets <code>terminationGracePeriodSeconds: 30</code> and a <code>preStop</code> hook sleeping 25 seconds. Why can requests still drop even if the app traps <code>SIGTERM</code>?</summary>

The 30-second countdown starts when `deletionTimestamp` is set, so `preStop` leaves only about 5 seconds after `TERM` before `SIGKILL`. In addition, EndpointSlice updates (`terminating: true`, `ready: false` on normal Services) run concurrently with kubelet shutdown, so closing sockets before proxies finish updating can drop in-flight requests.

</details>

<details>
<summary>7. A node sets <code>evictionSoftGracePeriod: {"memory.available": "90s"}</code> and leaves <code>evictionMaxPodGracePeriod</code> unset. A Pod has <code>terminationGracePeriodSeconds: 60</code> and a PDB with <code>minAvailable: 2</code>. What happens after 90 continuous seconds below the threshold?</summary>

The kubelet starts evicting the Pod **without granting its 60-second shutdown budget** (only the runtime's minimal stop floor applies) and **ignores the PDB**. `evictionSoftGracePeriod` only delays when eviction starts; without `evictionMaxPodGracePeriod`, the Pod gets no normal shutdown window.

</details>

## Hands-On Exercise

Practice scheduling filters, QoS, preemption, PDB-protected drains, and graceful shutdown on a two-worker Kubernetes `v1.37.0` [kind](https://kind.sigs.k8s.io/docs/user/configuration/#nodes) cluster using plain `kubectl` commands.

### Setup

Create a dedicated two-worker cluster named `kubedojo-cka28` (requires Docker with at least 2 vCPUs, `kind`, and `kubectl`) and point this terminal's `KUBECONFIG` at `$HOME/kubedojo-cka28.yaml` with `scheduler-lab` as the default namespace for namespaced commands. Cluster-scoped objects (`Node`, `PriorityClass`) remain cluster-wide, and `kubectl drain` always selects Pods across all namespaces on the target node.

```bash
kind get clusters            # kubedojo-cka28 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka28.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka28 --wait 2m --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --config - <<< '{kind: Cluster, apiVersion: kind.x-k8s.io/v1alpha4, nodes: [{role: control-plane}, {role: worker}, {role: worker}]}'
kubectl create namespace scheduler-lab
kubectl config set-context --current --namespace=scheduler-lab
kubectl get nodes
```

In another terminal, run the export line first. Expect three `Ready` nodes: `kubedojo-cka28-control-plane`, `kubedojo-cka28-worker`, and `kubedojo-cka28-worker2`.

### Task 1: Diagnose a Scheduler Filter Failure and Pin a Dedicated Node

**Goal (Part A):** Label `kubedojo-cka28-worker` with `dedicated=special` and taint it `dedicated=special:NoSchedule`. Create Pod `filter-demo` (`nginx:1.30.8`) requiring `dedicated=special` via `nodeSelector` (or required `nodeAffinity`) with no toleration, and confirm `PodScheduled=False` (`Unschedulable`) with two nodes reporting untolerated taints.

<details>
<summary>Hint</summary>

Use `kubectl label node`, `kubectl taint nodes`, and a Pod manifest with `spec.nodeSelector.dedicated: special` and no `tolerations`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl label node kubedojo-cka28-worker dedicated=special --overwrite
kubectl taint nodes kubedojo-cka28-worker dedicated=special:NoSchedule --overwrite
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: {name: filter-demo}
spec:
  nodeSelector: {dedicated: special}
  containers: [{name: app, image: nginx:1.30.8}]
EOF
```

</details>

**Check (Part A):**

```bash
kubectl get node kubedojo-cka28-worker -o jsonpath='worker1: dedicated={.metadata.labels.dedicated} taints={range .spec.taints[*]}{.key}={.value}:{.effect}{" "}{end}{"\n"}'
kubectl get pod filter-demo -o jsonpath='selector={.spec.nodeSelector} affinity={.spec.affinity.nodeAffinity.requiredDuringSchedulingIgnoredDuringExecution.nodeSelectorTerms} status={.status.conditions[?(@.type=="PodScheduled")].status} reason={.status.conditions[?(@.type=="PodScheduled")].reason} msg={.status.conditions[?(@.type=="PodScheduled")].message}{"\n"}'
```

Shows `worker1: dedicated=special taints=dedicated=special:NoSchedule`, `selector={"dedicated":"special"}` (or `affinity` requiring `dedicated=special` in every term), `status=False`, `reason=Unschedulable`, and `2 node(s) had untolerated taint(s)`. A wrong result shows a different taint value (such as `dedicated=general:NoSchedule`), drops the taint count to `1`, or schedules the Pod instead of `status=False`.

**Goal (Part B):** Keep the label and taint on `kubedojo-cka28-worker`, append a matching `NoSchedule` toleration onto `filter-demo` while keeping `dedicated=special` required, and confirm it runs `Ready` on `kubedojo-cka28-worker`.

<details>
<summary>Hint</summary>

Kubernetes lets you append to `spec.tolerations` on an existing Pod with `kubectl patch --type=json` ([Pod update and replacement](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement)), or you can delete and recreate it. Keep `nodeSelector` so the Pod cannot land on `kubedojo-cka28-worker2`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl patch pod filter-demo --type=json -p='[{"op":"add","path":"/spec/tolerations/-","value":{"key":"dedicated","operator":"Equal","value":"special","effect":"NoSchedule"}}]'
kubectl wait --for=condition=Ready pod/filter-demo --timeout=2m
```

</details>

**Check (Part B):**

```bash
kubectl get node kubedojo-cka28-worker -o jsonpath='worker1: dedicated={.metadata.labels.dedicated} taints={range .spec.taints[*]}{.key}={.value}:{.effect}{" "}{end}{"\n"}'
kubectl get pod filter-demo -o jsonpath='node={.spec.nodeName} phase={.status.phase} selector={.spec.nodeSelector} affinity={.spec.affinity.nodeAffinity.requiredDuringSchedulingIgnoredDuringExecution.nodeSelectorTerms} tolerations={.spec.tolerations}{"\n"}'
```

Shows `worker1: dedicated=special taints=dedicated=special:NoSchedule`, `node=kubedojo-cka28-worker phase=Running`, `selector={"dedicated":"special"}` (or `affinity` requiring `dedicated=special` in every term), and a matching toleration (`Equal` for `dedicated=special:NoSchedule`, `Exists` for `dedicated`, or keyless `Exists`). A wrong result clears or alters the taint, drops `selector`/`affinity` (such as hardcoding `nodeName`), or lands on `kubedojo-cka28-worker2`.

Reset `kubedojo-cka28-worker` before Task 2:

```bash
kubectl delete pod filter-demo
kubectl taint nodes kubedojo-cka28-worker dedicated=special:NoSchedule- && kubectl label node kubedojo-cka28-worker dedicated-
```

### Task 2: Compare Container-Level and Pod-Level QoS and `oom_score_adj`

**Goal:** Create four Pods and wait until all are `Ready`: `qos-guaranteed` (`100m`/`64Mi` request and limit), `qos-burstable` (`50m`/`64Mi` request, `200m`/`128Mi` limit), `qos-besteffort` (no CPU/memory requests or limits), and `qos-pod-level` (two containers—`app` running `nginx:1.30.8` and `sidecar` running `busybox:1.38.0`—omitting container resources, with Pod-level `spec.resources` requests and limits both `150m`/`96Mi`). Verify each Pod's QoS class, `/proc/1/oom_score_adj`, and clean node pressure conditions.

<details>
<summary>Hint</summary>

Define Pod-level resources directly under `spec.resources` beside `spec.containers`, and read `/proc/1/oom_score_adj` with `kubectl exec`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl run qos-besteffort --image=nginx:1.30.8 --restart=Never
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: {name: qos-guaranteed}
spec:
  containers: [{name: app, image: nginx:1.30.8, resources: {requests: {cpu: 100m, memory: 64Mi}, limits: {cpu: 100m, memory: 64Mi}}}]
---
apiVersion: v1
kind: Pod
metadata: {name: qos-burstable}
spec:
  containers: [{name: app, image: nginx:1.30.8, resources: {requests: {cpu: 50m, memory: 64Mi}, limits: {cpu: 200m, memory: 128Mi}}}]
---
apiVersion: v1
kind: Pod
metadata: {name: qos-pod-level}
spec:
  resources: {requests: {cpu: 150m, memory: 96Mi}, limits: {cpu: 150m, memory: 96Mi}}
  containers:
  - {name: app, image: nginx:1.30.8}
  - {name: sidecar, image: busybox:1.38.0, command: ["sh", "-c", "sleep 3600"]}
EOF
kubectl wait --for=condition=Ready pod/qos-guaranteed pod/qos-burstable pod/qos-besteffort pod/qos-pod-level --timeout=2m
```

</details>

**Check:**

```bash
kubectl get pod qos-guaranteed qos-burstable qos-besteffort qos-pod-level -o custom-columns='NAME:.metadata.name,QOS:.status.qosClass,POD_REQ:.spec.resources.requests,POD_LIM:.spec.resources.limits,CONT_RES:.spec.containers[*].resources'
printf 'oom_score_adj: guaranteed=%s pod-level/sidecar=%s burstable=%s besteffort=%s\n' "$(kubectl exec qos-guaranteed -- cat /proc/1/oom_score_adj)" "$(kubectl exec qos-pod-level -c sidecar -- cat /proc/1/oom_score_adj)" "$(kubectl exec qos-burstable -- cat /proc/1/oom_score_adj)" "$(kubectl exec qos-besteffort -- cat /proc/1/oom_score_adj)"
kubectl get nodes -o custom-columns='NODE:.metadata.name,MEM:.status.conditions[?(@.type=="MemoryPressure")].status,DISK:.status.conditions[?(@.type=="DiskPressure")].status,PID:.status.conditions[?(@.type=="PIDPressure")].status'
```

Shows `qos-guaranteed` (`Guaranteed`), `qos-burstable` (`Burstable`), `qos-besteffort` (`BestEffort`), and `qos-pod-level` (`Guaranteed` with `POD_REQ` and `POD_LIM` both `map[cpu:150m memory:96Mi]` and empty `CONT_RES` `map[],map[]`), `oom_score_adj: guaranteed=-997 pod-level/sidecar=-997 burstable=<3..999> besteffort=1000`, and all pressure columns `False`. A wrong result shows `<none>` in `POD_REQ`/`POD_LIM` on `qos-pod-level` or misclassifies a Pod's QoS class or `oom_score_adj`.

Delete the four priority-`0` Pods before Task 3 so they cannot be preempted ahead of Task 3's priority-`100` batch Pods:

```bash
kubectl delete pod qos-guaranteed qos-burstable qos-besteffort qos-pod-level
```

### Task 3: Prove `preemptionPolicy: Never` vs. Live Preemption

**Goal (Part A):** Create PriorityClasses `low-batch` (`100`), `high-nopreempt` (`10000`, `preemptionPolicy: Never`), and `high-preempt` (`10000`, `PreemptLowerPriority`). Pin a two-replica Deployment `low-batch` (`terminationGracePeriodSeconds: 5`) to `kubedojo-cka28-worker2` with each replica requesting `35%` of `kubedojo-cka28-worker2`'s allocatable CPU (`70%` total). Then create Pod `hold-nopreempt` pinned to `kubedojo-cka28-worker2` using `high-nopreempt` requesting `50%` of that CPU, and confirm `hold-nopreempt` stays `Pending` while `low-batch` stays `desired=2 ready=2`.

<details>
<summary>Hint</summary>

Read `kubedojo-cka28-worker2`'s `.status.allocatable.cpu` (convert whole cores to millicores by multiplying by `1000`), use `kubectl create priorityclass`, and pin both workloads with `nodeSelector: {kubernetes.io/hostname: kubedojo-cka28-worker2}`.

</details>

<details>
<summary>Solution</summary>

```bash
ALLOC=$(kubectl get node kubedojo-cka28-worker2 -o jsonpath='{.status.allocatable.cpu}')
M=$([[ $ALLOC == *m ]] && echo "${ALLOC%m}" || echo $((ALLOC * 1000)))
BATCH_CPU="$((M * 35 / 100))m"; CRIT_CPU="$((M * 50 / 100))m"
kubectl create priorityclass low-batch --value=100
kubectl create priorityclass high-nopreempt --value=10000 --preemption-policy=Never
kubectl create priorityclass high-preempt --value=10000
kubectl apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata: {name: low-batch}
spec:
  replicas: 2
  selector: {matchLabels: {app: low-batch}}
  template:
    metadata: {labels: {app: low-batch}}
    spec:
      priorityClassName: low-batch
      terminationGracePeriodSeconds: 5
      nodeSelector: {kubernetes.io/hostname: kubedojo-cka28-worker2}
      containers: [{name: worker, image: busybox:1.38.0, command: ["sh", "-c", "sleep 3600"], resources: {requests: {cpu: $BATCH_CPU, memory: 32Mi}}}]
EOF
kubectl rollout status deployment/low-batch --timeout=2m
kubectl apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata: {name: hold-nopreempt}
spec: {priorityClassName: high-nopreempt, nodeSelector: {kubernetes.io/hostname: kubedojo-cka28-worker2}, containers: [{name: app, image: busybox:1.38.0, command: ["sh", "-c", "sleep 3600"], resources: {requests: {cpu: $CRIT_CPU, memory: 32Mi}}}]}
EOF
```

</details>

**Check (Part A):**

```bash
kubectl get deployment low-batch -o jsonpath='low-batch: desired={.spec.replicas} ready={.status.readyReplicas}{"\n"}'
kubectl get pods -o custom-columns='POD:.metadata.name,PHASE:.status.phase,PRIO:.spec.priority,POLICY:.spec.preemptionPolicy,CPU:.spec.containers[0].resources.requests.cpu,MSG:.status.conditions[?(@.type=="PodScheduled")].message'
```

Shows `low-batch: desired=2 ready=2`, two `Running` `low-batch-*` Pods (`PRIO=100`), and `hold-nopreempt` `Pending` (`PRIO=10000`, `POLICY=Never`, `CPU=<50% of worker2>`, `MSG` containing `Insufficient cpu` and `preemptionPolicy=Never`). A wrong result leaves `low-batch` below `desired=2 ready=2`, omits `Never`, or sets `hold-nopreempt`'s CPU above `worker2`'s capacity (such as `999`).

**Goal (Part B):** Delete `hold-nopreempt` and create Pod `critical-service` pinned to `kubedojo-cka28-worker2` with `high-preempt` and the same `50%` CPU request. Confirm `kube-scheduler` records a `Preempted` event, `critical-service` reaches `Running` on `kubedojo-cka28-worker2`, and `low-batch` drops to `desired=2 ready=1` with one `Pending` replacement Pod.

<details>
<summary>Hint</summary>

Reuse `$CRIT_CPU` (or recalculate `50%` of `kubedojo-cka28-worker2`'s allocatable CPU) and wait for `pod/critical-service` to become `Ready`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl delete pod hold-nopreempt
kubectl apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata: {name: critical-service}
spec: {priorityClassName: high-preempt, terminationGracePeriodSeconds: 5, nodeSelector: {kubernetes.io/hostname: kubedojo-cka28-worker2}, containers: [{name: app, image: busybox:1.38.0, command: ["sh", "-c", "sleep 3600"], resources: {requests: {cpu: $CRIT_CPU, memory: 32Mi}}}]}
EOF
kubectl wait --for=condition=Ready pod/critical-service --timeout=2m
```

</details>

**Check (Part B):**

```bash
kubectl get deployment low-batch -o jsonpath='low-batch: desired={.spec.replicas} ready={.status.readyReplicas}{"\n"}'
kubectl get pods -o custom-columns='POD:.metadata.name,PHASE:.status.phase,NODE:.spec.nodeName,PRIO:.spec.priority,POLICY:.spec.preemptionPolicy'
kubectl get events --field-selector reason=Preempted -o custom-columns='OBJECT:.involvedObject.name,REASON:.reason,MESSAGE:.message'
```

Shows `low-batch: desired=2 ready=1`, `critical-service` `Running` on `kubedojo-cka28-worker2` (`PRIO=10000`, `POLICY=PreemptLowerPriority`), one `low-batch-*` Pod `Running` and one `Pending`, and a `Preempted` event (`Preempted by ...`). A wrong result shows no `Preempted` event, scales `low-batch` down (`desired=1`), or leaves the surviving `low-batch` Pod unready (`ready=` blank).

Clean up Task 3 before Task 4 so both workers have full capacity:

```bash
kubectl delete pod critical-service && kubectl delete deployment low-batch --cascade=foreground
kubectl delete priorityclass low-batch high-nopreempt high-preempt
```

### Task 4: Drain a Worker Protected by a PodDisruptionBudget

**Goal:** Create a three-replica Deployment `web-pdb` (`nginx:1.30.8`, label `app=web-pdb`) and a PDB `web-pdb` with `minAvailable: 2` selecting `app=web-pdb`. Pick the worker hosting at least two `web-pdb` Pods, preview draining it with `--pod-selector=app=web-pdb --dry-run=client`, perform the real drain without `--disable-eviction`, wait for all three replacement Pods to be `Ready` on the other worker, and uncordon the drained worker.

> **Warning:** On a shared cluster, `kubectl drain` selects matching Pods across **all namespaces** on the target node (ignoring `--namespace` and your context's default namespace). Always run `--dry-run=client` first.

<details>
<summary>Hint</summary>

Use `kubectl create deployment`, `kubectl create poddisruptionbudget`, and `kubectl rollout status` before `kubectl uncordon` so the final replacement Pod cannot land back on the drained worker.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create deployment web-pdb --image=nginx:1.30.8 --replicas=3
kubectl create poddisruptionbudget web-pdb --selector=app=web-pdb --min-available=2
kubectl rollout status deployment/web-pdb --timeout=2m
DRAIN_NODE=$(kubectl get pods -l app=web-pdb -o jsonpath='{range .items[*]}{.spec.nodeName}{"\n"}{end}' | sort | uniq -c | sort -rn | awk 'NR==1{print $2}')
kubectl drain "$DRAIN_NODE" --pod-selector=app=web-pdb --dry-run=client
kubectl drain "$DRAIN_NODE" --pod-selector=app=web-pdb --timeout=2m
kubectl rollout status deployment/web-pdb --timeout=2m
kubectl uncordon "$DRAIN_NODE"
```

</details>

**Check:**

```bash
kubectl get pods -l app=web-pdb -o wide
kubectl get pdb web-pdb -o jsonpath='minAvailable={.spec.minAvailable} selector={.spec.selector} healthy={.status.currentHealthy} allowed={.status.disruptionsAllowed}{"\n"}'
kubectl get nodes
```

Shows all three `web-pdb-*` Pods `Running` on the non-drained worker (none on `$DRAIN_NODE`), `minAvailable=2`, `healthy=3 allowed=1`, a workload-scoped `selector` requiring `app=web-pdb` and excluding unrelated Pods (for example `{"matchLabels":{"app":"web-pdb"}}`, or an equivalent `matchExpressions` `In` rule), both workers `Ready` (not `SchedulingDisabled`), and the drain output above printing at least two `pod/web-pdb-... evicted` lines. A wrong result leaves a Pod on `$DRAIN_NODE`, uses an overly broad `selector={}`, leaves a worker `SchedulingDisabled`, or prints `deleted` instead of `evicted` (from `--disable-eviction`).

Keep `deployment/web-pdb` and `pdb/web-pdb` running; the Challenge reuses them.

### Task 5: Prove Graceful Termination and a `preStop` Hook With Persistent Evidence

Writing a `preStop` marker inside the container or an `emptyDir` destroys the proof as soon as the Pod terminates (`kubectl delete` waits for deletion by default; [`kubectl delete`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_delete/#options)). Writing to a `PersistentVolumeClaim` preserves the log after exit.

**Goal:** Create a `10Mi` `ReadWriteOnce` PVC `prestop-log`. Create Pod `graceful-app` (`busybox:1.38.0`, `terminationGracePeriodSeconds: 30`) mounting `prestop-log` at `/var/log/shutdown`, exposing `POD_UID` via the downward API (`metadata.uid`), truncating `/var/log/shutdown/hook.log` on startup, trapping `TERM` in PID 1 to append `$POD_UID:term-handled` and exit `0`, and running a `preStop` hook appending `$POD_UID:prestop-ran` and sleeping `2` seconds. Record its UID, delete it with `--grace-period=30`, and run Pod `log-reader` (`restartPolicy: Never`) mounting `prestop-log` to print `/var/log/shutdown/hook.log`.

<details>
<summary>Hint</summary>

PID 1 in a Linux container ignores unhandled `SIGTERM`, so trap `TERM` in `/bin/sh` (`sleep 3600 & wait`). On a retry, delete any previous `graceful-app` and completed `log-reader` Pods first so `log-reader` runs fresh instead of returning old logs. Kind's default `standard` StorageClass uses `WaitForFirstConsumer`, so `log-reader` automatically schedules onto the same worker that bound `prestop-log`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl delete pod graceful-app log-reader --ignore-not-found
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: prestop-log}
spec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 10Mi}}}
---
apiVersion: v1
kind: Pod
metadata: {name: graceful-app}
spec:
  terminationGracePeriodSeconds: 30
  containers:
  - name: app
    image: busybox:1.38.0
    env: [{name: POD_UID, valueFrom: {fieldRef: {fieldPath: metadata.uid}}}]
    command:
    - /bin/sh
    - -c
    - |
      : > /var/log/shutdown/hook.log
      trap 'printf "%s:term-handled\n" "$POD_UID" >> /var/log/shutdown/hook.log; exit 0' TERM
      sleep 3600 & wait
    lifecycle: {preStop: {exec: {command: ["/bin/sh", "-c", 'printf "%s:prestop-ran\n" "$POD_UID" >> /var/log/shutdown/hook.log && sleep 2']}}}
    volumeMounts: [{name: shutdown-log, mountPath: /var/log/shutdown}]
  volumes: [{name: shutdown-log, persistentVolumeClaim: {claimName: prestop-log}}]
EOF
```

Wait until `graceful-app` is `Ready`, record its UID, delete it gracefully, and read the log with `log-reader`:

```bash
kubectl wait --for=condition=Ready pod/graceful-app --timeout=2m
GRACEFUL_UID=$(kubectl get pod graceful-app -o jsonpath='{.metadata.uid}')
kubectl delete pod graceful-app --grace-period=30
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: {name: log-reader}
spec: {restartPolicy: Never, containers: [{name: reader, image: busybox:1.38.0, command: ["cat", "/var/log/shutdown/hook.log"], volumeMounts: [{name: shutdown-log, mountPath: /var/log/shutdown}]}], volumes: [{name: shutdown-log, persistentVolumeClaim: {claimName: prestop-log}}]}
EOF
kubectl wait --for=jsonpath='{.status.phase}'=Succeeded pod/log-reader --timeout=2m
```

</details>

**Check:**

```bash
kubectl get pod graceful-app --ignore-not-found
kubectl get pod log-reader -o jsonpath='expected_uid='"$GRACEFUL_UID"' pvc={.spec.volumes[*].persistentVolumeClaim.claimName}{"\n"}'
kubectl logs log-reader
```

Prints no `graceful-app` line, `expected_uid=<uid> pvc=prestop-log`, and `<uid>:prestop-ran` followed by `<uid>:term-handled` for that exact UID. A wrong result still lists `graceful-app`, leaves `pvc=` blank, omits `:term-handled` (PID 1 hit `SIGKILL`), or prints an older UID from a prior run.

Remove Task 5's reader and PVC:

```bash
kubectl delete pod log-reader && kubectl delete pvc prestop-log
```

### Challenge: Separate a Blocked PDB Drain, an Image-Pull Pending Pod, and an Oversized CPU Request

**Goal:** Using the running `web-pdb` workload from Task 4, prove three distinct failure signatures:

1. Patch `pdb/web-pdb` to `minAvailable: 3` (`disruptionsAllowed=0`), observe `kubectl drain` failing with `Cannot evict pod as it would violate the pod's disruption budget.`, uncordon the worker, then switch `pdb/web-pdb` to `maxUnavailable: 1` (clearing `minAvailable`) so `disruptionsAllowed` returns to `1`.
2. Create Pod `img-pending` with image `registry.invalid/nginx:never-published` and prove `phase=Pending` with `PodScheduled=True` and `ErrImagePull`/`ImagePullBackOff`.
3. Create Pod `too-big` (`busybox:1.38.0`) requesting `cpu: "999"` and prove `PodScheduled=False` (`Unschedulable`, `Insufficient cpu`).

<details>
<summary>Hint</summary>

`minAvailable` and `maxUnavailable` are mutually exclusive, so set `"minAvailable": null` in the merge patch that adds `"maxUnavailable": 1`. Remember that `kubectl drain` cordons the node *before* eviction fails, so uncordon it after observing the refusal.

</details>

<details>
<summary>Solution</summary>

Trigger the PDB refusal (the `drain` line exits non-zero on purpose):

```bash
TARGET=$(kubectl get pods -l app=web-pdb -o jsonpath='{.items[0].spec.nodeName}')
kubectl patch pdb web-pdb --type=merge -p '{"spec":{"minAvailable":3}}'
kubectl wait --for=jsonpath='{.status.disruptionsAllowed}'=0 pdb/web-pdb --timeout=30s
kubectl drain "$TARGET" --pod-selector=app=web-pdb --timeout=15s
```

Uncordon the worker, switch the PDB to `maxUnavailable: 1`, and create `img-pending` and `too-big`:

```bash
kubectl uncordon "$TARGET"
kubectl patch pdb web-pdb --type=merge -p '{"spec":{"minAvailable":null,"maxUnavailable":1}}'
kubectl run img-pending --image=registry.invalid/nginx:never-published --restart=Never
kubectl run too-big --image=busybox:1.38.0 --restart=Never --overrides='{"apiVersion":"v1","spec":{"containers":[{"name":"too-big","image":"busybox:1.38.0","command":["sh","-c","sleep 3600"],"resources":{"requests":{"cpu":"999"}}}]}}'
```

</details>

**Check:**

```bash
kubectl get pdb web-pdb -o jsonpath='minAvailable={.spec.minAvailable} maxUnavailable={.spec.maxUnavailable} allowed={.status.disruptionsAllowed}{"\n"}'
kubectl get pod img-pending -o jsonpath='phase={.status.phase} scheduled={.status.conditions[?(@.type=="PodScheduled")].status} node={.spec.nodeName} waiting={.status.containerStatuses[0].state.waiting.reason}{"\n"}'
kubectl get pod too-big -o jsonpath='req_cpu={.spec.containers[0].resources.requests.cpu} scheduled={.status.conditions[?(@.type=="PodScheduled")].status} reason={.status.conditions[?(@.type=="PodScheduled")].reason} msg={.status.conditions[?(@.type=="PodScheduled")].message}{"\n"}'
```

Shows `minAvailable= maxUnavailable=1 allowed=1` (with the earlier drain printing `Cannot evict pod as it would violate the pod's disruption budget.` and both workers uncordoned), `img-pending` with `phase=Pending scheduled=True node=<worker> waiting=ErrImagePull` (or `ImagePullBackOff`), and `too-big` with `req_cpu=999 scheduled=False reason=Unschedulable` and `Insufficient cpu`. A wrong result leaves a worker cordoned, shows `minAvailable=3` or `allowed=0`, pulls a valid image on `img-pending`, or omits `Insufficient cpu` on `too-big`.

### Cleanup

```bash
kind delete cluster --name kubedojo-cka28
rm -f "$HOME/kubedojo-cka28.yaml"
```

## Sources

- [Kubernetes Scheduler](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/), [Scheduling Framework](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/), [Scheduler Configuration](https://v1-37.docs.kubernetes.io/docs/reference/scheduling/config/), [KubeSchedulerConfiguration (`v1`)](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kube-scheduler-config.v1/), and [Scheduler Performance Tuning](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduler-perf-tuning/) — Filter/Score/Bind stages, `NodeResourcesFitArgs`, `StorageCapacityScoring`, and `percentageOfNodesToScore`.
- [Assigning Pods to Nodes](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/), [Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/), [`taint_toleration.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/tainttoleration/taint_toleration.go), and [`node_unschedulable.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/nodeunschedulable/node_unschedulable.go#L141-L161) — dedicated nodes, condition taints, and cordon toleration.
- [Pod Priority and Preemption](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/), [Guaranteed Scheduling For Critical Add-On Pods](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/guaranteed-scheduling-critical-addon-pods/), [kubeadm proxy manifest (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/proxy/manifests.go), [`preemption.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/preemption/preemption.go#L337-L399), and [`utils.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/util/utils.go#L63-L84) — PriorityClass limits, `preemptionPolicy`, and candidate tie-break order.
- [Pod Quality of Service Classes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/), [Resource Management for Pods and Containers](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/), [`qos.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/helper/qos/qos.go#L38-L122), and [`IsPodLevelResourcesSet` (`v0.37.0`)](https://github.com/kubernetes/component-helpers/blob/v0.37.0/resource/helpers.go#L83-L104) — container-level and Pod-level (`spec.resources`) QoS, explicit zeros, and Memory QoS.
- [Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/), [KubeletConfiguration (`v1beta1`)](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/), [`helpers.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go#L751-L832), [`eviction_manager.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/eviction_manager.go), [`pod_workers.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/pod_workers.go#L1009-L1039), [`kuberuntime_container.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go#L889-L915), and [`policy.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/qos/policy.go) — signals, thresholds, `mergeDefaultEvictionSettings`, eviction ranking, and `oom_score_adj`.
- [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/), [Termination of Pods](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/), [Container Lifecycle Hooks](https://v1-37.docs.kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/), [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/), [Disruptions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/), [Configure a PDB](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/configure-pdb/), [`kubectl drain`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_drain/), [`drain.go` (`v0.37.0`)](https://github.com/kubernetes/kubectl/blob/v0.37.0/pkg/drain/drain.go#L185-L205), [`kubectl delete`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_delete/), and [`eviction.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/pod/storage/eviction.go) — shutdown sequence, PDB rules, cross-namespace `drain`, and `DisruptionTarget`.
- [kind configuration — Nodes](https://kind.sigs.k8s.io/docs/user/configuration/#nodes) and [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — two-worker cluster config and pinned `v1.37.0` node image digest.

## Next Module

Continue to [Module 2.9: Autoscaling (HPA, VPA, Cluster)](/k8s/cka/part2-workloads-scheduling/module-2.9-autoscaling/) to see how autoscaling reacts to scheduling pressure and resource limits.
