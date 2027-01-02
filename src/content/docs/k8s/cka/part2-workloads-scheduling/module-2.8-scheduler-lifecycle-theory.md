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

Hypothetical scenario: your team rolls out a latency-sensitive API during a launch, and the new Pods sit in the `Pending` phase while lower-priority batch Pods keep running. The cluster has enough total unused CPU across all nodes, yet no single node has the right combination of free CPU, matching taints, volume topology, and disruption budget room. From outside Kubernetes, that looks like a simple capacity shortage; inside the control plane, it is a chain of scheduling, preemption, eviction, and termination decisions.

Two components turn resource declarations into runtime behavior. `kube-scheduler` watches for newly created Pods with no node assigned and decides where each Pod should run ([Kubernetes Scheduler](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/#kube-scheduler)). Once a Pod is assigned to a node, the `kubelet` on that node starts containers, enforces node-local resource safety through eviction, and manages container shutdown ([Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/), [Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)).

For the CKA exam, which runs Kubernetes {{exam-version cka}}, this mental model gives you a fast diagnostic path instead of memorized guesses. A `Pending` Pod is easy to classify once you separate Filter rejections from post-scheduling startup work such as image pulls ([Pod phase](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase)). An unexpected Pod exit becomes just as clear when you separate scheduler preemption, kubelet node-pressure eviction, Linux OOM kills, and voluntary drains controlled by a PodDisruptionBudget.

## The Scheduler Pipeline

When you create a Pod without setting `spec.nodeName`, the Pod enters the scheduling queue and waits for `kube-scheduler` to assign it to a node ([Scheduling overview](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/#scheduling)). Setting `spec.nodeName` manually bypasses the scheduler completely and hands the Pod straight to the named node's kubelet, which can cause the Pod to fail if that node lacks resources ([nodeName](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/#nodename)).

`kube-scheduler` processes each Pod through a pluggable [Scheduling Framework](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#framework-workflow) split into two phases. The **scheduling cycle** runs serially to choose one node, and the **binding cycle** may run concurrently to apply that decision to the API server ([Scheduling cycle & binding cycle](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#scheduling-cycle-binding-cycle)). Inside those cycles, three core stages answer every placement question: **Filter** eliminates nodes that cannot run the Pod, **Score** ranks the feasible nodes that survive Filter, and **Bind** writes the chosen node assignment to the API server ([Node selection in kube-scheduler](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/#kube-scheduler-implementation)).

```mermaid
flowchart TD
    A["Unscheduled Pod (spec.nodeName empty)"] --> B["PHASE 1: FILTER<br/>Test hard constraints on nodes -> Feasible set<br/>Checks: allocatable resource requests, taints/tolerations,<br/>nodeSelector/nodeAffinity, hostPorts, volume binding,<br/>topology spread, required inter-pod affinity/anti-affinity"]
    B --> C{"Feasible nodes > 0?"}
    C -- No --> D["PostFilter runs (e.g. DefaultPreemption)<br/>If still infeasible: Pod stays Pending<br/>PodScheduled=False (Unschedulable)"]
    C -- Yes --> E["PHASE 2: SCORE<br/>Score each feasible node, run optional<br/>NormalizeScore, and sum weighted scores<br/>Factors: resource balance, LeastAllocated,<br/>PreferNoSchedule taints, soft affinity, image locality"]
    E --> F["PHASE 3: RESERVE / PERMIT / BIND<br/>Highest-scored node wins (ties broken randomly)<br/>Bind writes node assignment to API server<br/>Kubelet pulls images and starts containers"]
```

<details>
<summary>Legacy ASCII View of Pipeline</summary>

```text
┌──────────────────────────────────────────────────────────────────────┐
│                     SCHEDULER PIPELINE                               │
│                                                                      │
│  Unscheduled Pod (spec.nodeName empty)                               │
│       │                                                              │
│       ▼                                                              │
│  ┌─────────────────────────────────────────────────────────┐        │
│  │  PHASE 1: FILTER                                        │        │
│  │                                                         │        │
│  │  Nodes ──► Apply hard constraints ──► Feasible set      │        │
│  │                                                         │        │
│  │  Checks: resource requests fit, taints/tolerations,     │        │
│  │  nodeSelector/nodeAffinity, hostPorts, volume binding,  │        │
│  │  topology spread, required inter-pod affinity/anti-aff. │        │
│  └────────────────────────┬────────────────────────────────┘        │
│                           │                                          │
│              ┌────────────┴──────────────┐                          │
│              │ Feasible nodes > 0?       │                          │
│              └────────────┬──────────────┘                          │
│               No ▼                Yes ▼                              │
│     PostFilter (Preemption)  ┌──────────────────────────────────┐   │
│     If still infeasible:     │  PHASE 2: SCORE                  │   │
│     PodScheduled=False       │                                  │   │
│     (Unschedulable)          │  Score each feasible node,       │   │
│                              │  run optional NormalizeScore,    │   │
│                              │  and sum weighted scores         │   │
│                              │                                  │   │
│                              │  Factors: resource balance,      │   │
│                              │  LeastAllocated, soft affinity,  │   │
│                              │  PreferNoSchedule, image locality│   │
│                              └──────────────┬───────────────────┘   │
│                                             │                        │
│                                             ▼                        │
│                              ┌──────────────────────────────────┐   │
│                              │  PHASE 3: RESERVE / PERMIT / BIND│   │
│                              │                                  │   │
│                              │  Highest-scored node wins        │   │
│                              │  (ties broken randomly)          │   │
│                              │  Write Binding to API server     │   │
│                              │  Kubelet pulls images & starts   │   │
│                              └──────────────────────────────────┘   │
│                                                                      │
└──────────────────────────────────────────────────────────────────────┘
```
</details>

### Filter: Hard Constraints

Filter plugins reject any node that violates a mandatory requirement ([Filter](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#filter)). For a given node, the scheduler stops calling remaining Filter plugins as soon as one plugin marks that node infeasible. A node that fails Filter is never scored, so no soft preference can rescue an infeasible node.

The default scheduler profile enables the following Filter plugins ([Scheduling plugins](https://v1-37.docs.kubernetes.io/docs/reference/scheduling/config/#scheduling-plugins)):

| Filter Plugin | What It Checks |
|---|---|
| `NodeResourcesFit` | Does the node have enough free allocatable CPU, memory, and other requested resources to satisfy the Pod's requests? |
| `NodeAffinity` | Does the node match `spec.nodeSelector` and `requiredDuringSchedulingIgnoredDuringExecution` node affinity? |
| `TaintToleration` | Does the Pod tolerate every `NoSchedule` and `NoExecute` taint on the node? |
| `NodeUnschedulable` | Is `spec.unschedulable` false on the node, or does the Pod tolerate `node.kubernetes.io/unschedulable:NoSchedule` (as DaemonSet Pods do automatically) ([`node_unschedulable.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/nodeunschedulable/node_unschedulable.go#L141-L161))? |
| `NodePorts` | Are the Pod's requested `hostPort` values available on the node? |
| `VolumeBinding` | Can the node satisfy required PersistentVolume topology and binding rules? |
| `PodTopologySpread` | Does placing the Pod keep `maxSkew` valid for constraints with `whenUnsatisfiable: DoNotSchedule`? |
| `InterPodAffinity` | Does placement satisfy required inter-Pod affinity and anti-affinity rules? |

**Allocatable resources** are the node's total capacity minus reservations for the operating system, Kubernetes daemons, and eviction thresholds. `NodeResourcesFit` compares a Pod's **requests** against remaining unallocated requests on each node, not against live CPU or memory usage ([How Pods with resource requests are scheduled](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-requests-are-scheduled)). An idle node whose allocatable CPU is already reserved by existing Pod requests still rejects a new CPU-heavy Pod.

When zero nodes survive Filter, the scheduler records a [`FailedScheduling`](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#my-pods-are-pending-with-event-message-failedscheduling) event and sets the Pod's `PodScheduled` condition ([Pod conditions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-conditions)) to `False` with reason `Unschedulable` ([PreEnqueue](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#pre-enqueue)):

```text
0/5 nodes are available: 2 Insufficient cpu, 2 node(s) had untolerated taint
{node-role.kubernetes.io/control-plane: }, 1 node(s) didn't match
pod topology spread constraints.
```

Do not assume every `Pending` Pod failed scheduling. The `Pending` phase covers both time spent waiting for a node and time spent downloading container images or running init containers after binding ([Pod phase](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase)). Always check the `PodScheduled` condition and `spec.nodeName` first: if `PodScheduled=True`, the scheduler already succeeded and the kubelet is still setting up the Pod.

**Pause and predict:** A Pod has `PodScheduled=False`, and its event reports insufficient CPU on two nodes and an untolerated taint on another. Would lowering its memory request make placement possible? Name the evidence you would inspect before editing the manifest.

<details>
<summary>Check the filter diagnosis</summary>

No. Lowering the memory request addresses neither insufficient CPU nor the untolerated taint. Inspect the full `kubectl describe pod POD_NAME` output and compare the Pod's CPU requests and tolerations with each candidate node's allocatable resources and taints before changing the manifest.

</details>

### Score: Ranking Feasible Nodes

Score plugins rank nodes that have passed the Filter phase ([Score](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#scoring)). Each plugin scores the feasible nodes, plugins implementing `ScoreExtensions` optionally run `NormalizeScore` to scale their scores into the standard `[0, 100]` integer range, and the scheduler sums the weighted scores to pick the winner ([NormalizeScore](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#normalize-scoring)).

Key default Score plugins include ([Scheduling plugins](https://v1-37.docs.kubernetes.io/docs/reference/scheduling/config/#scheduling-plugins)):

| Score Plugin | What It Favors |
|---|---|
| `NodeResourcesFit` | By default uses `LeastAllocated`, favoring nodes with the highest weighted fraction of unallocated capacity (not raw free totals); also supports `MostAllocated` and `RequestedToCapacityRatio` |
| `NodeResourcesBalancedAllocation` | Nodes where CPU and memory allocation fractions would stay more balanced after placing the Pod |
| `ImageLocality` | Nodes that already hold the container images the Pod runs |
| `NodeAffinity` | Nodes matching `preferredDuringSchedulingIgnoredDuringExecution` node affinity terms |
| `InterPodAffinity` | Nodes matching preferred inter-Pod affinity and anti-affinity terms |
| `TaintToleration` | Nodes with fewer untolerated `PreferNoSchedule` taints ([`taint_toleration.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/tainttoleration/taint_toleration.go)) |
| `PodTopologySpread` | Nodes that reduce skew for topology spread constraints |
| `VolumeBinding` | With `StorageCapacityScoring` (beta and enabled by default in Kubernetes {{exam-version cka}}), scores nodes by available storage capacity for static PVs and CSI volumes supporting storage capacity tracking, configurable via `VolumeBindingArgs.shape` (default shape favors lower utilization / more available storage) ([Capacity scoring](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#scoring-capacity), [`VolumeBindingArgs`](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kube-scheduler-config.v1/#kubescheduler-config-k8s-io-v1-VolumeBindingArgs)) |

You configure `NodeResourcesFit` scoring strategies inside `profiles[].pluginConfig` of `KubeSchedulerConfiguration` (`kubescheduler.config.k8s.io/v1`), using `scoringStrategy.type` set to `LeastAllocated`, `MostAllocated`, or `RequestedToCapacityRatio` ([Scheduler Configuration](https://v1-37.docs.kubernetes.io/docs/reference/scheduling/config/#scheduling-plugins), [`NodeResourcesFitArgs`](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kube-scheduler-config.v1/#kubescheduler-config-k8s-io-v1-NodeResourcesFitArgs), [`ScoringStrategy`](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kube-scheduler-config.v1/#kubescheduler-config-k8s-io-v1-ScoringStrategy), [`KubeSchedulerProfile`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kube-scheduler/config/v1/types.go)).

If two or more feasible nodes tie for the highest total score, `kube-scheduler` picks one of them at random ([Node selection in kube-scheduler](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/#kube-scheduler-implementation)). Do not rely on scoring to force exact placement.

To pin a Pod to a dedicated node or node group, know the difference between **taints/tolerations** and **node selection**:

- A **taint** on a node repels Pods that lack a matching **toleration** ([Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#concepts)).
- A **toleration** alone only *permits* the Pod to land on the tainted node; the scheduler may still place the Pod on any ordinary untainted node.
- To restrict a workload to dedicated tainted nodes, combine the taint and toleration with a `nodeSelector` or required `nodeAffinity` matching a label on those nodes ([Dedicated Nodes](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#example-use-cases)).

### Reserve, Permit, and Bind

After Score picks the winning node, the **Reserve** phase updates stateful plugins (such as `VolumeBinding`) so subsequent serial scheduling cycles do not double-book a resource while an earlier Pod's asynchronous binding cycle is still in flight ([Scheduling cycle & binding cycle](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#scheduling-cycle-binding-cycle), [Reserve](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#reserve)). **Permit** plugins can approve, deny, or delay binding ([Permit](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#permit)). **PreBind** runs any required setup such as provisioning or attaching a volume, and **Bind** (`DefaultBinder`) writes the node binding to the API server ([Bind](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#bind)). Once bound, the kubelet on that node detects the Pod, pulls images, mounts volumes, and starts containers.

## Priority, Preemption, and Disruption Tradeoffs

A **PriorityClass** is a cluster-scoped (non-namespaced) object that maps a name to a 32-bit integer priority value ([PriorityClass](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#priorityclass)). Higher integers mean higher priority. User-defined PriorityClasses accept values from `-2147483648` to `1000000000` inclusive; names cannot start with `system-`.

Kubernetes ships with two built-in PriorityClasses reserved for critical control-plane and node components ([PriorityClass](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#priorityclass), [Guaranteed Scheduling For Critical Add-On Pods](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/guaranteed-scheduling-critical-addon-pods/)):

| Built-In PriorityClass | Value | Purpose |
|---|---|---|
| `system-cluster-critical` | `2000000000` | Cluster-critical add-ons such as CoreDNS and metrics-server |
| `system-node-critical` | `2000001000` | Highest built-in priority; node-essential components such as kubelet static Pods and `kube-proxy` ([kubeadm proxy manifest](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/proxy/manifests.go)) |

Only one PriorityClass in a cluster may set `globalDefault: true` to assign a default priority to new Pods that omit `priorityClassName`. If no `globalDefault` exists, Pods without `priorityClassName` receive priority `0`. Changing or adding a `globalDefault` does not alter existing Pods, and deleting a PriorityClass leaves existing Pods unchanged while rejecting new Pods that reference the deleted name ([Notes about PodPriority and existing clusters](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#notes-about-podpriority-and-existing-clusters)).

**Pause and predict:** A Pod with priority `1000000` is `Pending` because no node has enough free CPU, while lower-priority batch Pods are running. What must the scheduler establish before evicting any running Pod?

<details>
<summary>Check the placement decision</summary>

When preemption is allowed (`preemptionPolicy: PreemptLowerPriority`), the scheduler searches for a node where removing lower-priority Pods would make the incoming high-priority Pod feasible on that single node. If removing every lower-priority Pod on a node still would not satisfy the Pod's hard constraints (for example, a required node affinity or taint), that node is skipped and no Pods on it are preempted.

</details>

```yaml
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: critical-service
value: 1000000
globalDefault: false
preemptionPolicy: PreemptLowerPriority
description: "For services that may displace lower-priority batch workloads"
```

```yaml
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: batch-processing
value: 100
globalDefault: false
preemptionPolicy: PreemptLowerPriority
description: "For batch jobs that can be preempted"
```

```yaml
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: high-priority-nonpreempting
value: 500000
globalDefault: false
preemptionPolicy: Never
description: "Queued ahead of lower-priority Pods without evicting running Pods"
```

The `preemptionPolicy` field controls whether a Pod may evict running workloads ([Non-preempting PriorityClass](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#non-preempting-priority-class)):

- `PreemptLowerPriority` (the default) lets a pending Pod preempt lower-priority running Pods when ordinary scheduling finds no feasible node.
- `Never` still orders the Pod ahead of lower-priority pending Pods in the scheduling queue (`PrioritySort`), but prevents it from preempting already-running Pods. Non-preempting Pods are still subject to scheduler backoff and can themselves be preempted by higher-priority preempting Pods.

Pods select a class with `spec.priorityClassName`. The Priority admission controller resolves that name to the integer `spec.priority` and rejects the Pod if the named PriorityClass does not exist ([Pod priority](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#pod-priority)).

```yaml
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
      requests:
        cpu: "2"
        memory: 4Gi
      limits:
        cpu: "2"
        memory: 4Gi
```

### How Preemption Selects a Node and Victims

Preemption runs in the **PostFilter** extension point (`DefaultPreemption`) only after Filter finds zero feasible nodes ([PostFilter](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#post-filter), [Preemption](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#preemption)). Before deleting chosen victims, the scheduler records the `DisruptionTarget` Pod condition (a condition indicating why Kubernetes is disrupting the Pod, with reason `PreemptionByScheduler`) ([Pod disruption conditions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/#pod-disruption-conditions)).

```mermaid
sequenceDiagram
    participant S as kube-scheduler (DefaultPreemption)
    participant N as Candidate Nodes
    participant A as API Server
    Note over S: High-priority Pod P (priority=1000000) fails Filter
    S->>N: 1. Test: "If all Pods with priority < P left this node, would P fit?"
    S->>N: 2. Minimize victims on each viable node and count PDB violations
    S->>N: 3. Pick node: fewest PDB violations -> lowest max victim priority<br/>-> lowest adjusted priority sum -> fewest victims -> latest start time (top-priority victims)
    S->>A: 4. Set P.status.nominatedNodeName, mark victims DisruptionTarget=PreemptionByScheduler,<br/>emit Preempted events, and delete victims (graceful termination)
    S->>A: 5. Next scheduling cycle after victims exit: schedule P (tries nominated node first)
```

<details>
<summary>Legacy ASCII View of Preemption Sequence</summary>

```text
┌──────────────────────────────────────────────────────────────────────┐
│                  PREEMPTION SEQUENCE (PostFilter)                     │
│                                                                      │
│  High-priority Pod P (priority=1000000) fails Filter                 │
│       │                                                              │
│       ▼                                                              │
│  1. Evaluate each candidate node:                                    │
│     "If every Pod with priority < P left this node, would P fit?"    │
│       │                                                              │
│       ▼                                                              │
│  2. On each viable node, keep only the minimum victim set needed     │
│     and count total PDB violations across the victim Pods            │
│       │                                                              │
│       ▼                                                              │
│  3. Choose one node using the ordered tie-breakers:                  │
│     (a) fewest PDB violations                                        │
│     (b) lowest highest-priority victim                               │
│     (c) lowest adjusted sum of victim priorities (+2147483648 each)  │
│     (d) fewest victim Pods                                           │
│     (e) latest earliest start time among highest-priority victims    │
│       │                                                              │
│       ▼                                                              │
│  4. Set P's status.nominatedNodeName, add DisruptionTarget           │
│     (PreemptionByScheduler) to victims, emit Preempted event,        │
│     and delete victims with their graceful termination period        │
│       │                                                              │
│       ▼                                                              │
│  5. In a later cycle after victims exit, schedule P                  │
│     (scheduler tries nominatedNodeName first, then other nodes)      │
│                                                                      │
└──────────────────────────────────────────────────────────────────────┘
```
</details>

When multiple nodes could host the pending Pod after preemption, `DefaultPreemption` ranks candidate nodes in this exact order ([`pickOneNodeForPreemption`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/preemption/preemption.go#L337-L399), [`GetEarliestPodStartTime`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/util/utils.go#L63-L84)):

1. Fewest PDB violations (total count of victim-to-PDB violations on the node).
2. Lowest highest-priority victim on the node.
3. Lowest **adjusted** sum of victim priorities (`priority + 2147483648` per victim, shifting negative priorities to non-negative values so both victim priorities and victim count contribute to the sum).
4. Fewest victim Pods.
5. Latest earliest start time among the node's **highest-priority** victims (preferring to preempt newer Pods in that top victim tier).

Consider a three-node cluster where every node has 4 allocatable CPUs, and a new `critical-api` Pod (priority `1000000`) requests 2 CPUs with no PDBs present:

| Node | Running Pods | Requested CPU | Free CPU | Minimum Victim to Fit 2 CPU |
|---|---|---|---|---|
| `node-1` | `batch-a` (priority 100, 2 CPU), `batch-b` (priority 100, 1 CPU) | 3 CPU | 1 CPU | `batch-a` (highest victim priority = 100) |
| `node-2` | `web-api` (priority 500, 3 CPU) | 3 CPU | 1 CPU | `web-api` (highest victim priority = 500) |
| `node-3` | `monitoring` (priority 800, 2 CPU), `logger` (priority 50, 1.5 CPU) | 3.5 CPU | 0.5 CPU | `logger` (highest victim priority = 50) |

All three nodes have zero PDB violations, so tie-breaker 2 (lowest highest-priority victim) selects `node-3` and preempts only `logger` (priority 50), freeing 1.5 CPUs to combine with the 0.5 free CPU.

Remember five operational rules about preemption:

- **`nominatedNodeName` is provisional:** The scheduler tries `nominatedNodeName` first in the next cycle, but if another node opens up sooner, the Pod may bind there instead; if an even higher-priority Pod arrives, the scheduler may clear `nominatedNodeName` and reassign the node ([User exposed information](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#user-exposed-information)).
- **Victims terminate gracefully:** Preempted Pods receive their `terminationGracePeriodSeconds` (default 30 seconds), which creates a gap before resources are free ([Graceful termination of preemption victims](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#graceful-termination-of-preemption-victims)).
- **PDBs are best-effort during preemption:** The scheduler prefers victims that do not violate a PDB, but if every workable candidate violates a PDB, preemption still proceeds ([PodDisruptionBudget is supported, but not guaranteed](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#poddisruptionbudget-is-supported-but-not-guaranteed)).
- **Scheduler preemption ignores QoS class:** Preemption checks Pod priority, never QoS class. A Guaranteed Pod with priority `0` can be preempted before a BestEffort Pod with priority `100` ([Interactions between Pod priority and quality of service](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#interactions-of-pod-priority-and-qos)).
- **No cross-node preemption:** The scheduler evaluates victim removal on one node at a time and does not preempt a Pod on a different node to satisfy zone-wide anti-affinity ([Cross node preemption](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#cross-node-preemption)).

## QoS, Requests, Limits, and Eviction Risk

Kubernetes assigns every Pod an immutable **Quality of Service (QoS)** class when the Pod is created ([Pod Quality of Service Classes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#quality-of-service-classes)). You never set `status.qosClass` directly; the API server and kubelet compute it from the Pod's CPU and memory requests and limits. Once created, a Pod's QoS class never changes, and an in-place resource resize that would change its QoS class is rejected by admission ([Class-independent behavior](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#class-independent-behavior)).

| QoS Class | Container-Level Criteria (no admitted CPU/memory in `spec.resources`) | Pod-Level Criteria (admitted CPU or memory in `spec.resources`) |
|---|---|---|
| **Guaranteed** | Every regular and init container sets positive (`> 0`) CPU and memory requests and limits with `request == limit` for both (after limit-to-request defaulting) | `spec.resources` sets positive (`> 0`) CPU and memory requests and limits with `request == limit` for both (after limit-to-request defaulting) |
| **Burstable** | Not Guaranteed, and at least one container sets a positive (`> 0`) CPU or memory request or limit | Not Guaranteed, and `spec.resources` sets at least one positive (`> 0`) CPU or memory request or limit |
| **BestEffort** | No container sets any positive (`> 0`) CPU or memory request or limit (explicit `0` values such as `requests.cpu: "0"` remain `BestEffort`) | `spec.resources` sets no positive (`> 0`) CPU or memory request or limit (explicit `0` values such as `requests.cpu: "0"` remain `BestEffort`; an empty `spec.resources: {}` falls back to the container-level column) |

Two details in Kubernetes {{exam-version cka}} frequently catch CKA candidates off guard:

1. **Pod-level resources (`spec.resources`):** Pod-level resource specification graduated to beta and enabled by default in Kubernetes 1.34 ([Pod-level resource specification](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#pod-level-resource-specification), [Guaranteed criteria](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#guaranteed), [`ComputePodQOS`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/helper/qos/qos.go#L38-L122), [`IsPodLevelResourcesSet`](https://github.com/kubernetes/component-helpers/blob/v0.37.0/resource/helpers.go#L83-L104)). When a Pod has admitted CPU or memory entries in `spec.resources` (after limit-to-request defaulting), Kubernetes computes QoS from `spec.resources` — so equal positive Pod-level CPU and memory requests and limits yield `Guaranteed` even if individual containers omit resource fields, while explicit zero values (for example `requests.cpu: "0"` with no positive CPU or memory request or limit) still yield `BestEffort` at either level. When `spec.resources` is unset or empty (`spec.resources: {}` with no admitted CPU/memory), Kubernetes {{exam-version cka}} falls back to container-level QoS (so a Pod with `spec.resources: {}` and equal positive container CPU/memory requests and limits is still `Guaranteed`, while omitting equality on any container—including init containers—drops it to `Burstable`). <!-- exam-version-literal: historical 1.34 -->
2. **Limit-to-request defaulting and non-QoS resources:** If a container specifies a CPU or memory limit without a request (and no `LimitRange` overrides it), Kubernetes copies the limit value as the default request for that resource ([Requests and limits](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#requests-and-limits)). Requests or limits for `ephemeral-storage` or extended resources do not determine QoS class; a Pod that requests only `ephemeral-storage` is still `BestEffort` ([BestEffort criteria](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#besteffort)).

The three manifest shapes below show container-level `Guaranteed`, `Burstable`, and `BestEffort`, followed by Pod-level `Guaranteed`:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: qos-guaranteed-example
spec:
  containers:
  - name: app
    image: nginx:1.30.8
    resources:
      requests:
        cpu: 500m
        memory: 256Mi
      limits:
        cpu: 500m
        memory: 256Mi
```

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: qos-burstable-example
spec:
  containers:
  - name: app
    image: nginx:1.30.8
    resources:
      requests:
        cpu: 250m
        memory: 128Mi
      limits:
        cpu: 500m
        memory: 512Mi
```

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: qos-besteffort-example
spec:
  containers:
  - name: app
    image: nginx:1.30.8
```

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: qos-pod-level-example
spec:
  resources:
    requests:
      cpu: 500m
      memory: 256Mi
    limits:
      cpu: 500m
      memory: 256Mi
  containers:
  - name: app
    image: nginx:1.30.8
  - name: sidecar
    image: busybox:1.38.0
    command: ["sh", "-c", "sleep 3600"]
```

General syntax to inspect a Pod's computed QoS class without changing the cluster:

```bash
kubectl get pod POD_NAME -o jsonpath='{.status.qosClass}'
```

**Pause and predict:** A Pod has no `spec.resources`, sets memory request `256Mi` and memory limit `256Mi`, and sets CPU request `500m` and CPU limit `1000m`. What QoS class does Kubernetes assign?

<details>
<summary>Check the QoS classification</summary>

`Burstable`. Without Pod-level `spec.resources`, `Guaranteed` requires equal positive requests and limits for **both** CPU and memory on every container. Because CPU request (`500m`) is lower than CPU limit (`1000m`), the Pod is `Burstable`.

</details>

Kubernetes {{exam-version cka}} also enables the cgroup v2 `MemoryQoS` feature gate by default in beta, though throttling (`memoryThrottlingFactor`) and memory reservation (`memoryReservationPolicy`) remain disabled until an administrator opts in through `KubeletConfiguration` ([Memory QoS with cgroup v2](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#memory-qos-with-cgroup-v2)). Memory QoS uses the Pod's QoS class to set cgroup v2 controls (`memory.high`, `memory.min`, `memory.low`), without changing how QoS classes are assigned.

## Kubelet Eviction and Node Pressure

While `kube-scheduler` places pending Pods, the **kubelet** protects a node that is already running workloads ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)). The kubelet monitors node-local **eviction signals** every `--housekeeping-interval` (default `10s`, a kubelet CLI flag) and proactively terminates Pods when available resources fall below configured thresholds ([Eviction monitoring interval](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#eviction-monitoring-interval)).

### Eviction Signals and Default Thresholds

The kubelet evaluates these eviction signals ([Eviction signals](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#eviction-signals), [Hard eviction thresholds](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#hard-eviction-thresholds)):

| Eviction Signal | What It Measures | Default Hard Threshold |
|---|---|---|
| `memory.available` | Node memory capacity minus working set (excluding reclaimable `inactive_file`, and on Kubernetes {{exam-version cka}} subtracting hugepage capacity by default) | `< 100Mi` (Linux), `< 500Mi` (Windows) |
| `nodefs.available` | Free space on the node's main filesystem (e.g. `/var/lib/kubelet`, logs, disk-backed `emptyDir`) | `< 10%` |
| `nodefs.inodesFree` | Free inodes on `nodefs` (Linux only) | `< 5%` |
| `imagefs.available` | Free space on the container runtime image filesystem | `< 15%` |
| `imagefs.inodesFree` | Free inodes on `imagefs` (Linux only) | `< 5%` |
| `containerfs.available` / `containerfs.inodesFree` | Free space / inodes on a separate writable container layer filesystem (Linux only) | Inherits `nodefs` or `imagefs` default depending on layout |
| `pid.available` | Free Linux process IDs (`maxpid - curproc`) | None by default (must be configured explicitly) |

Notice an important configuration trap: by default (when `mergeDefaultEvictionSettings` is unset or `false`), overriding a single threshold in `evictionHard` in `KubeletConfiguration` drops all other hard thresholds to `0` unless you specify them too or set `mergeDefaultEvictionSettings: true` ([Hard eviction thresholds](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#hard-eviction-thresholds), [`KubeletConfiguration`](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/#kubelet-config-k8s-io-v1beta1-KubeletConfiguration)).

### Soft vs. Hard Thresholds and Grace Periods

- **Hard eviction thresholds** (`evictionHard`) have no threshold grace period. Once the kubelet observes a hard threshold crossed on its housekeeping check, it begins evicting chosen Pods without waiting for a threshold duration and bypasses the Pod's normal `terminationGracePeriodSeconds` (the concept docs summarize this as a `0s` grace period, while the `v1.37.0` kubelet pod worker and container runtime still apply small internal floors — `1s` in pod workers and at least `2s` on `StopContainer` — rather than an instantaneous zero-second kill) ([Hard eviction thresholds](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#hard-eviction-thresholds), [`eviction_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/eviction_manager.go), [`pod_workers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/pod_workers.go#L1009-L1039), [`kuberuntime_container.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go#L892-L915)).
- **Soft eviction thresholds** (`evictionSoft`) require an `evictionSoftGracePeriod` specifying how long the kubelet must observe pressure staying below the threshold before eviction begins ([Soft eviction thresholds](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#soft-eviction-thresholds)).
- **No guaranteed shutdown window on soft eviction:** Once a soft threshold's observed duration expires and eviction starts, the kubelet caps Pod termination at the lesser of `evictionMaxPodGracePeriod` and the Pod's `terminationGracePeriodSeconds` ([`eviction_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/eviction_manager.go)). If `evictionMaxPodGracePeriod` is not configured, the kubelet grants no normal Pod shutdown budget (only the runtime's minimal stop floor applies).
- **PDBs are never honored during node-pressure eviction:** Neither soft nor hard kubelet eviction respects a `PodDisruptionBudget` ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)).

### How the Kubelet Ranks Pods for Eviction

Before evicting Pods under `DiskPressure`, the kubelet first tries to reclaim node-level disk space by garbage-collecting dead containers and unused images ([Reclaiming node level resources](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#reclaim-node-resources)). If pressure persists, the kubelet selects Pods to evict.

**The kubelet does not rank Pods directly by QoS class** ([Pod selection for kubelet eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#pod-selection-for-kubelet-eviction), [`helpers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go)):

- **Under memory pressure (`rankMemoryPressure`):** The kubelet sorts candidate Pods by:
  1. Whether memory usage exceeds the Pod's memory request (Pods exceeding requests are evicted first; BestEffort Pods have a `0` request, so any positive memory usage exceeds `0`).
  2. **Pod priority** (lowest priority first).
  3. **Memory usage minus memory request** in bytes (largest byte excess first — a byte difference, not a percentage ratio).
- **Under disk space pressure (`rankDiskPressureFunc`):** The kubelet sorts by (1) `exceedDiskRequests` (whether disk usage on the affected filesystem exceeds the Pod's `ephemeral-storage` request, also handling Pods with missing or unusable disk stats), (2) **Pod priority** (lowest first), and (3) `disk` (disk usage minus `ephemeral-storage` request according to the node's filesystem layout). QoS class does not apply to `ephemeral-storage`.
- **Under inode pressure (`rankDiskPressureFunc`):** The kubelet uses the same disk comparator chain for the affected filesystem (`exceedDiskRequests`, then **Pod priority**, then `disk`), comparing measured inode usage against the Pod's `ephemeral-storage` request (with missing/unusable Pod stats handled in the first comparator) before priority and measured inode usage minus `ephemeral-storage` request ([`helpers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go#L751-L832), [`buildRankFuncs`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go#L1150-L1191)).
- **Under PID pressure (`rankPIDPressure`):** Because PIDs have no Pod requests, the kubelet sorts by **Pod priority** (lowest first), then by highest PID usage count.

That ranking produces a critical exam consequence: **under memory pressure, a low-priority Burstable Pod exceeding its memory request can be evicted before a higher-priority BestEffort Pod**, because both exceed their requests and Pod priority breaks the tie before byte excess is compared. Guaranteed Pods and Burstable Pods staying within their requests are evicted last (ordered by lowest priority first), typically only if system daemons consume more memory than reserved via `systemReserved` or `kubeReserved`.

```mermaid
flowchart TD
    Detect["Kubelet observes signal below threshold"] --> Kind{"Hard or soft threshold?"}
    Kind -- "Hard" --> Zero["No threshold wait; Pod grace bypassed<br/>(minimal runtime stop floor); PDB ignored"]
    Kind -- "Soft" --> Hold{"Observed for evictionSoftGracePeriod?"}
    Hold -- "No" --> Wait["Wait (node condition still reported)"]
    Hold -- "Yes" --> SoftGrace["Grace = min(evictionMaxPodGracePeriod,<br/>pod terminationGracePeriodSeconds)<br/>No Pod grace if unset (minimal runtime floor); PDB ignored"]
    Zero --> Reclaim["For DiskPressure: reclaim dead containers & unused images first"]
    SoftGrace --> Reclaim
    Reclaim --> Rank["Rank Pods for eviction<br/>Memory: 1. Usage > request  2. Lowest Priority  3. Largest (usage - request) bytes<br/>Disk/Inodes (affected fs): 1. exceedDiskRequests  2. Lowest Priority  3. usage - ephemeral-storage request<br/>PID: 1. Lowest Priority  2. Highest PID usage"]
    Rank --> Done["Pod phase -> Failed (reason: Evicted)<br/>DisruptionTarget=TerminationByKubelet<br/>Controller creates replacement Pod; standalone Pod is gone"]
```

<details>
<summary>Legacy ASCII View of Eviction Flow</summary>

```text
┌──────────────────────────────────────────────────────────────────────┐
│                 KUBELET NODE-PRESSURE EVICTION                        │
│                                                                      │
│  Kubelet observes signal below threshold                             │
│       │                                                              │
│       ▼                                                              │
│  Hard or soft threshold?                                             │
│    Hard ──► No threshold wait; Pod grace bypassed (minimal runtime   │
│             stop floor), PDB ignored                                 │
│    Soft ──► Must be observed for evictionSoftGracePeriod; then       │
│             grace = min(evictionMaxPodGracePeriod, pod grace)        │
│             [no Pod grace if unset; minimal runtime floor], PDB ign. │
│       │                                                              │
│       ▼                                                              │
│  (DiskPressure only) Reclaim dead containers and unused images first │
│       │                                                              │
│       ▼                                                              │
│  Rank candidate Pods (NOT directly by QoS class):                    │
│   - Memory:                                                          │
│       1. Usage exceeds request (BestEffort has 0 request)            │
│       2. Lowest Pod Priority                                         │
│       3. Largest (usage - request) in bytes                          │
│   - Disk / Inodes (affected filesystem, rankDiskPressureFunc):       │
│       1. exceedDiskRequests (usage vs ephemeral-storage req & stats) │
│       2. Lowest Pod Priority                                         │
│       3. Largest (measured disk or inode usage - storage request)    │
│   - PID (rankPIDPressure):                                           │
│       1. Lowest Pod Priority                                         │
│       2. Highest PID usage                                           │
│       │                                                              │
│       ▼                                                              │
│  Evicted Pod -> phase Failed, reason Evicted,                        │
│                 DisruptionTarget (TerminationByKubelet)              │
│  Controller creates a replacement Pod; standalone Pods are gone.     │
│                                                                      │
└──────────────────────────────────────────────────────────────────────┘
```
</details>

### Kubelet Eviction vs. Linux OOM Killer (`oom_score_adj`)

If memory runs out faster than the kubelet's polling loop can evict Pods, the Linux kernel **OOM killer** intervenes ([Node out of memory behavior](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-out-of-memory-behavior)). Unlike kubelet eviction, the OOM killer uses each container's `oom_score_adj`, which the kubelet sets directly from the Pod's QoS class (and `system-node-critical` priority) ([`policy.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/qos/policy.go)):

| Pod QoS Class | Container `oom_score_adj` | Notes |
|---|---|---|
| **Guaranteed** (or `system-node-critical`) | `-997` | Least likely to be OOM-killed |
| **Burstable** | Between `3` and `999` (`1000 - (1000 * effectiveMemoryRequestBytes) / machineMemoryCapacityBytes`, clamped to `[3, 999]` in `v1.37.0` kubelet code; docs describe the nominal `2..999` range) | Higher effective memory request yields a lower score |
| **BestEffort** | `1000` | Most likely to be OOM-killed |

When a container is OOM-killed, the kubelet may restart that container in place according to `spec.restartPolicy` (for example `OOMKilled`, exit code 137). When a Pod is **evicted** by the kubelet, the entire Pod moves to phase `Failed` with reason `Evicted` and condition `DisruptionTarget` (`TerminationByKubelet`); a controller such as a Deployment creates a brand-new replacement Pod, whereas a standalone Pod has no controller to recreate it ([Pod disruption conditions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/#pod-disruption-conditions)).

### Node Conditions and Automatic Taints

Whenever a hard or soft threshold is crossed (even during a soft grace period), the kubelet sets a **Node condition**, and the node controller translates that condition into a `NoSchedule` taint so the scheduler protects the node ([Node conditions](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-conditions), [Taint Nodes by Condition](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#taint-nodes-by-condition)):

| Node Condition | Eviction Signals | Automatic `NoSchedule` Taint | Scheduling Effect |
|---|---|---|---|
| `MemoryPressure` | `memory.available` | `node.kubernetes.io/memory-pressure` | Control plane automatically adds this toleration to Guaranteed and Burstable Pods, so new **BestEffort** Pods are blocked |
| `DiskPressure` | `nodefs.*`, `imagefs.*`, `containerfs.*` | `node.kubernetes.io/disk-pressure` | New Pods without an explicit toleration are blocked (DaemonSets automatically tolerate it) |
| `PIDPressure` | `pid.available` | `node.kubernetes.io/pid-pressure` | New Pods without an explicit toleration are blocked (DaemonSets automatically tolerate it) |

To prevent conditions from flapping rapidly on soft thresholds, `evictionPressureTransitionPeriod` (CLI flag `--eviction-pressure-transition-period`) defaults to `5m` ([`KubeletConfiguration`](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/#kubelet-config-k8s-io-v1beta1-KubeletConfiguration), [Node condition oscillation](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-condition-oscillation)).

**Pause and predict:** A Burstable Pod is repeatedly evicted under `MemoryPressure`. Should you raise its memory limit or raise its memory request?

<details>
<summary>Check the eviction fix</summary>

Raise its memory **request**. Raising only the memory limit may avoid per-container OOM kills, but it does not change whether the Pod's working set exceeds its memory request during `rankMemoryPressure` or how much memory the scheduler reserves on the node.

</details>

## Pod Termination, Graceful Shutdown, and PDBs

Pod deletion starts a concurrent workflow across the API server, the kubelet, and the EndpointSlice controller ([Pod Termination Flow](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/#pod-termination-flow)).

```mermaid
sequenceDiagram
    participant A as API Server
    participant E as EndpointSlice Controller & Proxies
    participant K as Kubelet
    participant C as Container (PID 1)

    A->>A: 1. Pod marked Terminating (deletionTimestamp + grace period set; default 30s)
    par Concurrent control-plane traffic update
        A->>E: Update EndpointSlice: terminating=true, ready=false (normal Services; serving tracks Ready)
        Note over E: Proxies drop terminating endpoints unless ALL endpoints are terminating
    and Concurrent node-local shutdown (grace countdown already running)
        A->>K: Kubelet starts local Pod shutdown immediately
        K->>C: 2. Run PreStop hook synchronously (if defined; effective grace floored >= 1s)
        Note over K,C: If PreStop exceeds grace period, kubelet requests one 2s extension
        K->>C: 3. Send TERM (or image STOPSIGNAL) to main containers<br/>(sidecars receive TERM only after main containers exit, in reverse order)
        K->>C: 4. If still running after grace expires: send SIGKILL
    end
    K->>A: 5. Pod enters Failed/Succeeded, kubelet triggers API object removal
```

<details>
<summary>Legacy ASCII View of Termination Sequence</summary>

```text
┌──────────────────────────────────────────────────────────────────────┐
│                   POD TERMINATION FLOW                               │
│                                                                      │
│  1. Deletion requested: API server sets deletionTimestamp and grace  │
│     period (default 30s). Grace countdown starts NOW.                │
│       │                                                              │
│       ├──────────────────────────────────────────┐                   │
│       ▼ (concurrent)                             ▼ (concurrent)      │
│  Control plane / EndpointSlice:           Kubelet on node:           │
│  - Marks endpoint terminating=true,       2. Runs PreStop hook       │
│    ready=false (normal Services;             synchronously (if set;  │
│    serving tracks Ready)                     one 2s extension if     │
│  - Proxies ignore terminating endpoints      PreStop outlives grace) │
│  - ReplicaSet stops counting Pod as       3. Sends TERM (or image    │
│    in-service and starts replacement         STOPSIGNAL) to PID 1    │
│                                              (sidecars last, reverse │
│                                              order)                  │
│                                           4. Sends SIGKILL if still  │
│                                              running when grace ends │
│                                           5. Marks terminal phase &  │
│                                              removes Pod from API    │
└──────────────────────────────────────────────────────────────────────┘
```
</details>

Four mechanics in that sequence directly prevent dropped production traffic:

1. **EndpointSlice updates do not gate container shutdown:** As soon as `deletionTimestamp` is set, the kubelet begins `PreStop` and `TERM` in parallel with EndpointSlice updates ([Pod Termination Flow](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/#pod-termination-flow)). During termination, for normal Services (`publishNotReadyAddresses: false`, the default), the Pod's endpoint remains in the `EndpointSlice` with `terminating: true` and `ready: false`, while `serving` still mirrors Pod readiness ([EndpointSlice conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#terminating), [EndpointSlice `ready`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#ready)); Services with `publishNotReadyAddresses: true` (such as headless StatefulSet discovery Services) keep `ready: true` even while terminating. Service proxies normally stop sending new connections to terminating endpoints, **except** when all available endpoints are terminating, in which case proxies may continue routing to `serving` + `terminating` endpoints. Because proxy updates propagate asynchronously across nodes, an application that closes its listening socket the instant `TERM` arrives can reject in-flight requests.
2. **PreStop shares the grace period:** A `preStop` hook (`exec`, `httpGet`, or `sleep`) runs synchronously before `TERM` is sent, and its execution time comes out of `terminationGracePeriodSeconds` ([Container hooks](https://v1-37.docs.kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/#container-hooks), [Hook handler execution](https://v1-37.docs.kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/#hook-handler-execution)). If `terminationGracePeriodSeconds` is `30` and `preStop` sleeps `25` seconds, the container gets only about `5` seconds after `TERM` before `SIGKILL`. If `preStop` is still running when the grace period expires, the kubelet requests a one-off **2-second** extension before sending `SIGKILL` ([Pod Termination Flow](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/#pod-termination-flow)). Setting `terminationGracePeriodSeconds: 0` removes the Pod's normal shutdown budget, but because the `v1.37.0` kubelet pod worker floors the effective grace period to `1s` before calling the container stop path (which checks that effective value), do not rely on zero either to skip `preStop` or to give `preStop` time to finish ([`pod_workers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/pod_workers.go#L1009-L1039), [`kuberuntime_container.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go#L889-L915)).
3. **Sidecar shutdown order:** Native sidecar containers (`initContainers` with `restartPolicy: Always`) normally receive `TERM` only after all regular containers have exited (provided grace time remains), in the reverse order they appear in the Pod spec ([Pod shutdown and sidecar containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/#termination-with-sidecars)).
4. **Forced deletion risk:** Passing `--force --grace-period=0` to `kubectl delete pod` requests immediate removal of the Pod object from the API server (unless finalizers remain) without waiting for kubelet confirmation that processes on the node have stopped ([Forced Pod termination](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/#pod-termination-forced)).

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: graceful-app-example
spec:
  terminationGracePeriodSeconds: 60
  containers:
  - name: app
    image: nginx:1.30.8
    lifecycle:
      preStop:
        sleep:
          seconds: 5
    ports:
    - containerPort: 80
```

Lesson advice. Size `terminationGracePeriodSeconds` from three measured parts: time for EndpointSlice updates to reach proxies (often covered by a short `preStop` `sleep`), time for the application to drain active requests or flush state after `TERM`, and a small safety margin. The Kubernetes default is `30` seconds; keep it short enough that drains and rollouts finish promptly, yet long enough that your workload does not hit `SIGKILL`.

### PodDisruptionBudgets and Voluntary vs. Involuntary Disruptions

A **PodDisruptionBudget (PDB)** (`policy/v1`) limits how many Pods matching a label selector may be unavailable simultaneously during **voluntary disruptions** requested through the **Eviction API** ([Pod disruption budgets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/#pod-disruption-budgets)).

```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: web-api-pdb
spec:
  minAvailable: 2
  selector:
    matchLabels:
      app: web-api
```

```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: web-api-pdb-max
spec:
  maxUnavailable: 1
  selector:
    matchLabels:
      app: web-api
```

You set either `minAvailable` or `maxUnavailable`, never both. Both accept integers or percentages; percentages round up to the nearest integer of Pods to protect (`minAvailable`) or to allow unavailable (`maxUnavailable`, rounding up to the nearest integer of Pods allowed to be disrupted) ([Rounding logic when specifying percentages](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/configure-pdb/#rounding-logic-when-specifying-percentages)). Never let two PDBs select the same Pod: the Eviction API rejects eviction for any Pod matched by multiple PDBs ([Pod disruption budgets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/#pod-disruption-budgets)).

| Disruption Type | Examples | Honors PDB? | Counts Against PDB Budget? |
|---|---|---|---|
| **Voluntary via Eviction API** | `kubectl drain` (without `--disable-eviction`), cluster upgrades, node autoscaler scale-down | Yes | Yes |
| **Voluntary bypassing Eviction API** | `kubectl delete pod`, `kubectl delete deployment`, `kubectl drain --disable-eviction`, **Deployment / StatefulSet rolling updates** | **No** (Deployment uses its own `strategy.rollingUpdate.maxUnavailable`) | Yes (unavailable Pods reduce `disruptionsAllowed` for concurrent Eviction API calls) |
| **Scheduler preemption** | Higher-priority Pod displaces lower-priority victims | Best-effort (soft) | Yes |
| **Involuntary** | Node crash, kernel OOM kill, **kubelet node-pressure eviction (both soft and hard)**, hardware failure | **No** | Yes |

Notice two high-yield CKA traps in that table:

- **Deployment rollouts ignore PDBs:** A Deployment rolling update obeys `spec.strategy.rollingUpdate.maxUnavailable`, not a PDB ([Pod disruption budgets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/#pod-disruption-budgets), [Rolling Update Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#rolling-update-deployment)). However, Pods made unavailable by an ongoing rollout *do* count against the PDB, which can temporarily block a concurrent `kubectl drain`.
- **Unhealthy Pods during drain:** By default, `spec.unhealthyPodEvictionPolicy` is `IfHealthyBudget`, which refuses to evict Running-but-unready Pods (such as `CrashLoopBackOff`) if the application is already below `desiredHealthy`. Setting `unhealthyPodEvictionPolicy: AlwaysAllow` lets drains evict unhealthy Pods without deadlocking node maintenance ([Unhealthy Pod Eviction Policy](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/configure-pdb/#unhealthy-pod-eviction-policy)).

General syntax for previewing a drain before mutating a node uses `--dry-run=client` ([`kubectl drain` Options](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_drain/#options)):

```bash
# Preview which Pods a drain would evict without cordoning NODE_NAME or deleting emptyDir data.
kubectl drain NODE_NAME --ignore-daemonsets --delete-emptydir-data --timeout=300s --dry-run=client
```

Remember that `kubectl drain` selects Pods on the target node **across all namespaces** (passing `--namespace` does not restrict which Pods `drain` evicts, and `--pod-selector` matches labels across every namespace; [`drain.go`](https://github.com/kubernetes/kubectl/blob/v0.37.0/pkg/drain/drain.go#L185-L205)). `kubectl drain` also refuses to proceed if the target node hosts DaemonSet Pods (unless `--ignore-daemonsets` is passed), Pods using `emptyDir` (unless `--delete-emptydir-data` is passed), or standalone Pods not managed by a controller (unless `--force` is passed or `--pod-selector` excludes them) ([`kubectl drain` Synopsis](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_drain/#synopsis), [`kubectl drain` Options](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_drain/#options)).

**Pause and predict:** A three-replica Deployment has a PDB with `minAvailable: 3`, and one replica runs on a node scheduled for maintenance. What happens during `kubectl drain`, and what changes if that node crashes unexpectedly?

<details>
<summary>Check the disruption boundary</summary>

`kubectl drain` cordons the node and then blocks (until `--timeout`), because evicting any replica would drop healthy Pods below `3` (`disruptionsAllowed: 0`). A node crash is involuntary, so the PDB cannot prevent losing that replica; the lost Pod still counts against the budget until the Deployment creates a replacement on another node with free capacity and that replacement becomes healthy.

</details>

## Worked Diagnostic Walkthrough

Hypothetical scenario: a five-replica Deployment rollout leaves two Pods `Running` and three Pods `Pending`, even though a cluster dashboard shows plenty of total unused CPU. Follow the component chain in order rather than guessing.

1. **Separate scheduling from startup:** Check `kubectl describe pod POD_NAME` and read the `Conditions` block. If `PodScheduled=True`, the scheduler already bound the Pod and you are debugging kubelet startup (for example `ErrImagePull`, missing Secret/ConfigMap, or a failing init container). If `PodScheduled=False` (`Unschedulable`), stay in the scheduler Filter layer.
2. **Check per-node feasibility, not cluster totals:** The scheduler must place a Pod on one node. Three nodes with 500m free CPU each give 1500m total free CPU, yet a Pod requesting 1 CPU cannot fit on any of them. Also compare requests, not live CPU graphs.
3. **Treat each `FailedScheduling` clause independently:** If the event lists `2 Insufficient cpu, 1 node(s) had untolerated taint`, lowering CPU helps only the two capacity-bound nodes, while adding a toleration opens only the tainted node. Decide whether the workload *belongs* on the tainted node before adding a toleration, and add a `nodeSelector` or required `nodeAffinity` if it must stay exclusively on dedicated nodes.
4. **Check whether preemption can help:** Preemption in `PostFilter` helps only if removing lower-priority Pods on *one* node makes every Filter check pass. Preemption cannot bypass an untolerated taint, an unmatched required `nodeAffinity`, or a zone-wide anti-affinity violation on another node. While victims terminate gracefully, inspect `status.nominatedNodeName` as a tentative hint, not proof of binding.
5. **Switch to kubelet diagnostics for `Evicted` Pods:** If a Pod shows phase `Failed` with reason `Evicted` (and `DisruptionTarget` reason `TerminationByKubelet`), the Pod was already running and the kubelet evicted it under node pressure. Inspect `kubectl describe node NODE_NAME` for `MemoryPressure`, `DiskPressure`, or `PIDPressure`, then compare the Pod's resource usage against its requests and check its `priority`. Remember that under memory pressure, a lower-priority Burstable Pod over its request can be evicted before a higher-priority BestEffort Pod. For `DiskPressure`, inspect container logs, temporary files, `emptyDir` usage, and image churn; for `PIDPressure`, check for runaway forking, probe or sidecar process leaks, or low node PID capacity.
6. **Confirm the drain refusal before blaming a zero PDB budget:** When `kubectl drain` hangs, first check the drain output or events for an actual Eviction API PDB refusal for the affected Pod (rather than waiting on a long `preStop` hook, a finalizer, or another workload). Then inspect `kubectl get pdb`, the Pod's phase and readiness, and `spec.unhealthyPodEvictionPolicy`: `ALLOWED DISRUPTIONS: 0` alone does not prove the PDB is blocking a concrete Pod, because `Pending` and terminal Pods bypass the healthy-budget block, `AlwaysAllow` still evicts Running-but-unready Pods, and `IfHealthyBudget` evicts them whenever `currentHealthy >= desiredHealthy` ([Unhealthy Pod Eviction Policy](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/configure-pdb/#unhealthy-pod-eviction-policy), [`eviction.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/pod/storage/eviction.go)). Also confirm the PDB `selector` matches the intended Pods and that no second PDB overlaps the same Pods.
7. **Trace rollout drops through EndpointSlices and `PreStop`:** If requests fail during rollouts or drains even with a valid PDB, check whether the container exits immediately on `TERM` before EndpointSlice updates (`terminating: true`, and `ready: false` on normal Services) reach every proxy, or whether a long `preStop` hook is eating the `terminationGracePeriodSeconds` budget and forcing `SIGKILL`.

## Patterns & Anti-Patterns

Lesson advice. Scheduling and lifecycle settings work best as small, consistent platform tiers rather than one-off per-Pod overrides.

| Pattern | When to Use | Why It Works |
|---|---|---|
| Three-tier PriorityClass policy | Critical services, standard services, and disposable batch share nodes | Keeps preemption predictable and prevents every team from claiming top priority |
| Guaranteed QoS for predictable critical services | Steady workloads whose eviction or OOM cost is high | Equal positive requests and limits (container-level or Pod-level) reserve capacity and set `oom_score_adj: -997` |
| One PDB per replicated workload (with `AlwaysAllow` where appropriate) | Production Deployments or StatefulSets facing drains and upgrades | Protects availability during voluntary drains without deadlocking on crashed Pods |
| Coordinated `preStop` + `terminationGracePeriodSeconds` | HTTP servers, gateways, or stateful workers needing clean drain | Gives EndpointSlice updates time to propagate before the app closes sockets and finishes in-flight work |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|---|---|---|
| Setting top priority on every application | Preemption loses meaning and lower-tier recovery cannot yield room | Reserve high priority for reviewed critical tiers; restrict PriorityClass use with `ResourceQuota` ([Warning](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/)) |
| Using `BestEffort` for production APIs | No scheduler CPU/memory reservation; `oom_score_adj: 1000`; any usage exceeds the `0` request during eviction | Set realistic CPU and memory requests (`Burstable` or `Guaranteed`) |
| Setting `minAvailable == replicas` or `maxUnavailable: 0` on normal workloads | `kubectl drain` and cluster upgrades block until someone overrides the PDB | Run at least one spare replica and allow `maxUnavailable: 1` (or `minAvailable: N-1`) |
| Overlapping two PDBs on the same Pod labels | The Eviction API rejects eviction for any Pod matching multiple PDBs | Keep one non-overlapping PDB selector per workload |
| Long `preStop` with default 30s grace period | `preStop` consumes the shared grace budget and leaves the app seconds before `SIGKILL` | Increase `terminationGracePeriodSeconds` to cover `preStop` plus app drain time |

## Decision Framework

Start from the observable Pod state, identify the owning component, and inspect the field that component actually reads.

| Symptom | First Inspection Command | Responsible Component | Actionable Fix |
|---|---|---|---|
| `Pending` with `PodScheduled=False` | `kubectl describe pod POD_NAME` and `kubectl describe node NODE_NAME` | `kube-scheduler` (Filter) | Adjust requests, tolerations, affinity, volume topology, or add node capacity |
| `Pending` with `PodScheduled=True` | `kubectl describe pod POD_NAME` (container `Waiting` reason & events) | `kubelet` | Fix image name/credentials, missing ConfigMap/Secret, or failing init container |
| High-priority Pod waits behind running batch | `kubectl describe pod POD_NAME` and `kubectl get priorityclass` | `kube-scheduler` (`DefaultPreemption`) | Verify `preemptionPolicy: PreemptLowerPriority`, higher numeric priority, single-node feasibility, and victim PDBs |
| Pod `Failed` with reason `Evicted` | `kubectl describe node NODE_NAME` (`Conditions`), Pod priority & requests | `kubelet` (Eviction Manager) | Raise memory/storage requests, assign appropriate priority, fix leaks, or reduce node overcommit |
| Container restarted with `OOMKilled` (exit 137) | `kubectl describe pod POD_NAME` (`Last State`) | Linux kernel OOM killer | Raise container memory limit (and request if node is memory-constrained) |
| `kubectl drain` hangs or times out | Drain refusal output, `kubectl get pdb`, and `kubectl describe pdb PDB_NAME` | Eviction API & PDB controller | Confirm PDB refusal on the affected Pod, inspect Pod phase/readiness and `unhealthyPodEvictionPolicy`, wait for unhealthy replicas, scale up, or adjust the PDB |
| Dropped requests during rollout or drain | Pod `lifecycle.preStop`, `terminationGracePeriodSeconds`, and `EndpointSlice` | `kubelet` & EndpointSlice controller | Add a short `preStop` delay for proxy propagation and size `terminationGracePeriodSeconds` for full app drain |

## Did You Know?

1. **Scheduler node sampling (`percentageOfNodesToScore`):** On large clusters, `kube-scheduler` does not score every node; by default it calculates a linear threshold yielding `50%` at `100` nodes and `10%` at `5000` nodes, with a `5%` lower bound and a hardcoded minimum of `100` feasible nodes ([Default threshold](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduler-perf-tuning/#default-threshold), [Tuning percentageOfNodesToScore](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduler-perf-tuning/#tuning-percentageofnodestoscore)).
2. **`nominatedNodeName` is not a binding:** A preempting Pod records `status.nominatedNodeName` while victims terminate, yet the scheduler may still bind the Pod to another node that frees up sooner or clear the nomination if a higher-priority Pod arrives ([User exposed information](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#user-exposed-information)).
3. **Kubelet eviction and Linux OOM kills use different criteria:** Kubelet memory eviction ranks Pods by request excess, Pod priority, and byte excess above request ([`rankMemoryPressure`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go)), whereas the Linux OOM killer scores containers using QoS-derived `oom_score_adj` (`-997`, `3..999` in `v1.37.0` kubelet code—nominally `2..999` in docs—and `1000`) plus memory usage percentage ([Node out of memory behavior](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-out-of-memory-behavior), [`policy.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/qos/policy.go)).
4. **Pod `DisruptionTarget` conditions pinpoint who terminated a Pod:** Since Kubernetes 1.31 (stable), Pods terminated by disruption carry a `DisruptionTarget` condition whose `reason` distinguishes `PreemptionByScheduler`, `TerminationByKubelet`, `EvictionByEvictionAPI`, `DeletionByTaintManager`, and `DeletionByPodGC` ([Pod disruption conditions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/#pod-disruption-conditions)). <!-- exam-version-literal: historical 1.31 -->

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---|---|---|
| Treating every `Pending` Pod as a scheduler failure | Both unscheduled Pods and image-pulling Pods report phase `Pending` | Check `PodScheduled` condition first; `True` means scheduling already succeeded |
| Adding only a toleration to target a dedicated node | A toleration sounds like an attraction rule, but it only permits scheduling | Combine taint + toleration with `nodeSelector` or required `nodeAffinity` |
| Assuming QoS class alone sets kubelet eviction order | QoS correlates with memory risk, so people ignore Pod priority | Remember the kubelet order: exceeds request, then Pod priority, then byte excess |
| Expecting a PDB to protect against kubelet eviction or Deployment rollouts | "Disruption budget" sounds universal | Know that PDBs govern Eviction API calls; Deployment rollouts use `strategy.rollingUpdate.maxUnavailable` and kubelet eviction ignores PDBs |
| Relying on `evictionSoftGracePeriod` as a container shutdown window | Both settings contain "grace period" | `evictionSoftGracePeriod` delays eviction start; shutdown uses `min(evictionMaxPodGracePeriod, pod grace)` and grants no normal Pod shutdown budget if `evictionMaxPodGracePeriod` is unset |
| Assuming a Pod without container-level resources on a sidecar is always `Burstable` | Older per-container rules did not include Pod-level `spec.resources` | Check `spec.resources` first; equal positive Pod-level CPU and memory requests and limits yield `Guaranteed` |
| Setting `terminationGracePeriodSeconds: 0` or ignoring `preStop` time | Teams optimize for fast deletes or forget that `preStop` shares the grace clock | Keep a positive grace period that covers both `preStop` execution and graceful `TERM` handling |

## Quiz

Test your understanding with scenario-first questions. Commit to an answer before opening each explanation.

<details>
<summary>1. A Pod is Pending, <code>PodScheduled=False</code>, and events say two nodes have insufficient CPU while one node has an untolerated GPU taint. How do you diagnose the scheduler filter failure?</summary>

Compare the Pod's CPU request against allocatable CPU on the two capacity-limited nodes, and separately check whether the workload is supposed to run on the GPU-tainted node. Lowering memory requests or limits solves neither blocker because Filter rejects nodes on hard constraints. If the Pod belongs on the GPU node, add both a matching toleration and a `nodeSelector` or required `nodeAffinity` (because a toleration alone does not force placement onto the GPU node); otherwise reduce the CPU request or add worker capacity.

</details>

<details>
<summary>2. A critical Pod has priority <code>1000000</code> and <code>preemptionPolicy: Never</code>, while lower-priority batch Pods fill every node. What behavior should you expect?</summary>

The Pod is ordered ahead of lower-priority pending Pods in the scheduling queue, but it will never evict running batch Pods because `preemptionPolicy: Never` disables preemption. It stays `Pending` (and enters scheduler backoff) until running Pods finish or capacity is added. Use `preemptionPolicy: PreemptLowerPriority` when a high-priority workload must displace lower-priority Pods under scarcity.

</details>

<details>
<summary>3. Pod A has no <code>spec.resources</code> and sets CPU request <code>500m</code>, CPU limit <code>1000m</code>, memory request <code>256Mi</code>, memory limit <code>256Mi</code>. Pod B sets <code>spec.resources</code> requests and limits both equal to <code>500m</code> CPU and <code>256Mi</code> memory, with two containers that omit per-container resources. What QoS class does each Pod get?</summary>

Pod A is `Burstable` because container-level `Guaranteed` requires equal positive requests and limits for both CPU and memory across every container, and Pod A's CPU request is below its CPU limit. Pod B is `Guaranteed` because Kubernetes {{exam-version cka}} enables Pod-level resources by default, and equal positive CPU and memory requests and limits in `spec.resources` satisfy the `Guaranteed` criteria even when individual containers omit resource fields.

</details>

<details>
<summary>4. A node hits <code>MemoryPressure</code>. Two Pods on the node both exceed their memory requests: a Burstable Pod with priority <code>100</code> (exceeding by 50Mi) and a BestEffort Pod with priority <code>500</code> (using 200Mi over its 0 request). Which Pod does kubelet rank for eviction first?</summary>

The kubelet ranks the Burstable Pod (priority `100`) for eviction **first**. Under memory pressure, `rankMemoryPressure` checks (1) whether usage exceeds memory request (true for both Pods), (2) Pod priority (lowest first — `100` loses to `500`), and only third (3) byte excess above request. QoS class alone does not override Pod priority in kubelet eviction.

</details>

<details>
<summary>5. A three-replica Deployment has a PDB with <code>minAvailable: 3</code>. What happens when you run <code>kubectl drain</code> on a node hosting one replica, and what happens if you roll out a new image on the Deployment?</summary>

`kubectl drain` cordons the node and blocks on eviction because all three replicas are healthy (`disruptionsAllowed: 0`) and the Eviction API refuses to drop healthy replicas below `3`. To let maintenance proceed safely, scale up before draining or adjust the PDB (for example `minAvailable: 2` or `maxUnavailable: 1`). By contrast, a Deployment rolling update is **not** blocked by the PDB; it follows `spec.strategy.rollingUpdate.maxUnavailable`, although Pods made unavailable by the rollout still count against the PDB for concurrent drains.

</details>

<details>
<summary>6. A Pod has <code>terminationGracePeriodSeconds: 30</code> and a <code>preStop</code> hook that sleeps 25 seconds. What happens after deletion starts, and why might requests still drop even if the app catches <code>SIGTERM</code>?</summary>

The 30-second countdown begins when `deletionTimestamp` is set, so `preStop` uses 25 seconds and leaves the container only about 5 seconds after `TERM` before `SIGKILL`. In addition, EndpointSlice updates (`terminating: true`, and `ready: false` on normal Services) run concurrently with kubelet shutdown rather than blocking it, so if the application stops listening before proxies finish updating (or before `preStop` finishes draining), in-flight requests can be dropped.

</details>

<details>
<summary>7. A node is configured with a soft memory eviction threshold (<code>evictionSoftGracePeriod: {"memory.available": "90s"}</code>) and no <code>evictionMaxPodGracePeriod</code>. A Pod on that node has <code>terminationGracePeriodSeconds: 60</code> and a PDB with <code>minAvailable: 2</code>. What happens once the kubelet observes memory staying below the threshold for more than 90 continuous seconds?</summary>

Once the kubelet observes pressure holding past the 90-second soft threshold grace period, it starts evicting the Pod **without granting the Pod's normal 60-second shutdown budget** (only the kubelet/runtime's minimal stop floor applies) and **ignores the PDB**. The 90-second `evictionSoftGracePeriod` only delays when eviction begins; without `evictionMaxPodGracePeriod` configured, the Pod does not receive its `terminationGracePeriodSeconds`.

</details>

## Hands-On Exercise

The repository's hosted **Lab proofs on kind** job runs every Bash block below, in page order, on a private two-worker Kubernetes `v1.37.0` kind cluster. Run the exercise in one Bash session so helper functions and variables stay available from Setup through Cleanup.

### Setup

You need Docker with a running daemon on a cgroup v2 host (at least 2 vCPUs allocated so Task 3 preemption has headroom for system Pods), [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) or newer, `jq`, and a `kubectl` client from 1.36 to 1.38 (within one minor of the Kubernetes 1.37 node image). Setup checks every tool, `kind` version, `kubectl` minor version, Docker cgroup v2, CPU count, and daemon ID before it creates a directory or sets any run variable. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

Setup creates a private directory under `/tmp` with `mktemp -d` (`/tmp/cka-lclab.XXXXXXXX`), derives a unique cluster name (`cka-lclab-<suffix>`) from that directory's suffix so it never collides with other modules' clusters, writes the Docker daemon ID to `docker-id`, and boots a [two-worker kind cluster](https://kind.sigs.k8s.io/docs/user/configuration/#nodes) (`control-plane`, `worker`, `worker`) using the digest-pinned `kindest/node:v1.37.0` image. Only after `kind create` succeeds and Setup records all three 64-character Docker container IDs in `nodes` does it set `LCLAB_CREATED="$LCLAB_CLUSTER"` (the sole variable Cleanup passes to `kind delete cluster`); it sets `LCLAB_READY=true` (opening `lclab` for tasks) only after every node reports `Ready`, the `scheduler-lab` namespace and its `default` ServiceAccount exist, and `kubectl version` succeeds. If Setup is pasted again while an earlier run is recorded, it immediately clears `LCLAB_READY=false` (blocking task writes against the older cluster) while keeping the earlier run variables so you can run Cleanup.

`lclab` sets `KUBERC=off` on every call (so personal `kuberc` defaults or aliases never alter lab commands), pins every call to this run's private kubeconfig, context, and cache directory, and sets `--namespace scheduler-lab` as the default for namespaced requests, with a 30-second default per-request timeout (overridden with longer `--request-timeout` flags on long `wait`, `rollout status`, `delete`, and `drain` commands). Cluster-scoped resources (`Node`, `PriorityClass`) are cluster-wide within this private kind cluster, and `kubectl drain` always selects Pods on the target node **across all namespaces** (ignoring `--namespace`, even when `--pod-selector` is set; [`drain.go`](https://github.com/kubernetes/kubectl/blob/v0.37.0/pkg/drain/drain.go#L185-L205)). Copying any task block alone into a fresh terminal stops immediately because `lclab` is undefined (or `LCLAB_READY` / `LCLAB_DIR` is unset), touching nothing on your default cluster. `lclab_must_fail` passes only when `lclab` exits non-zero and prints the expected error substring.

```bash
lclab() {
  [[ ${LCLAB_READY:-} == true ]] || { echo 'Complete Setup first.' >&2; return 1; }
  KUBERC=off command kubectl --kubeconfig "${LCLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$LCLAB_DIR/cache" --request-timeout=30s \
    --context "kind-${LCLAB_CLUSTER:?run the Setup block first}" --namespace scheduler-lab "$@"
}
lclab_must_fail() {  # usage: lclab_must_fail '<text the error must contain>' <lclab arguments...>
  local out
  if out=$(lclab "${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
LCLAB_READY=false && if [[ -n ${LCLAB_CREATED:-} || -n ${LCLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${LCLAB_CLUSTER:-unknown}'; run Cleanup first." >&2
  false
elif ! command -v kind >/dev/null 2>&1; then
  echo 'Install kind v0.33.0 or newer before running Setup.' >&2
  false
elif ! lclab_kind_ver=$(kind version 2>/dev/null) ||
     ! [[ $lclab_kind_ver =~ ^kind\ v0\.(3[3-9]|[4-9][0-9])\.|^kind\ v[1-9][0-9]*\. ]]; then
  echo 'Install kind v0.33.0 or newer before running Setup.' >&2
  false
elif ! command -v kubectl >/dev/null 2>&1; then
  echo 'Install kubectl (1.36 to 1.38) before running Setup.' >&2
  false
elif ! command -v docker >/dev/null 2>&1; then
  echo 'Install and start Docker before running Setup.' >&2
  false
elif ! command -v jq >/dev/null 2>&1; then
  echo 'Install jq before running Setup.' >&2
  false
elif ! lclab_client=$(KUBERC=off command kubectl version --client 2>/dev/null) ||
     ! [[ $lclab_client =~ ^Client\ Version:\ v1\.(36|37|38)\.[0-9]+ ]]; then
  echo 'Install a kubectl client from 1.36 to 1.38 before running Setup.' >&2
  false
elif ! lclab_cgroup=$(docker info --format '{{.CgroupVersion}}' 2>/dev/null) || [[ $lclab_cgroup != 2 ]]; then
  echo 'Start Docker on a cgroup v2 host before running Setup.' >&2
  false
elif ! lclab_ncpu=$(docker info --format '{{.NCPU}}' 2>/dev/null) ||
     ! [[ $lclab_ncpu =~ ^[0-9]+$ ]] || (( lclab_ncpu < 2 )); then
  echo 'Allocate at least 2 vCPUs to Docker before running Setup.' >&2
  false
elif ! LCLAB_DOCKER_ID=$(docker info --format '{{.ID}}') || [[ -z $LCLAB_DOCKER_ID ]]; then
  unset LCLAB_DOCKER_ID
  echo 'Docker reported no daemon ID; Cleanup needs it to identify this daemon.' >&2
  false
else
  LCLAB_DIR=$(mktemp -d /tmp/cka-lclab.XXXXXXXX) &&
    LCLAB_CLUSTER=$(printf 'cka-lclab-%s' "${LCLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$LCLAB_DOCKER_ID" > "$LCLAB_DIR/docker-id" &&
    printf 'LCLAB_DIR=%s\nLCLAB_CLUSTER=%s\nLCLAB_DOCKER_ID=%s\n' \
      "$LCLAB_DIR" "$LCLAB_CLUSTER" "$LCLAB_DOCKER_ID" &&
    if lclab_create_output=$(KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster \
      --name "${LCLAB_CLUSTER:?run the Setup block first}" --kubeconfig "${LCLAB_DIR:?run the Setup block first}/kubeconfig" --wait 120s \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 \
      --config - <<< '{kind: Cluster, apiVersion: kind.x-k8s.io/v1alpha4, nodes: [{role: control-plane}, {role: worker}, {role: worker}]}' 2>&1); then
      printf '%s\n' "$lclab_create_output"
      lclab_nodes=$(docker ps -aq --no-trunc --filter "label=io.x-k8s.kind.cluster=$LCLAB_CLUSTER") &&
        [[ $(wc -l <<<"$lclab_nodes") -eq 3 ]] &&
        ! grep -Evq '^[0-9a-f]{64}$' <<<"$lclab_nodes" &&
        printf '%s\n' "$lclab_nodes" > "${LCLAB_DIR:?run the Setup block first}/nodes" &&
        LCLAB_CREATED="$LCLAB_CLUSTER" &&
        LCLAB_NGINX=nginx:1.30.8@sha256:755983e0e0e568e4c86297cc91485d7a6f9fb73e42d8a19cdba3eac9e8b8cfc9 &&
        LCLAB_BUSYBOX=busybox:1.38.0@sha256:a46257e06c82ad85242d0d38077d0a52d9896389ca60a1a59d3463db586e5fa4 &&
        LCLAB_WORKER1="$LCLAB_CLUSTER-worker" &&
        LCLAB_WORKER2="$LCLAB_CLUSTER-worker2" &&
        KUBERC=off command kubectl --kubeconfig "${LCLAB_DIR:?run the Setup block first}/kubeconfig" \
          --cache-dir "$LCLAB_DIR/cache" --request-timeout=130s \
          --context "kind-${LCLAB_CLUSTER:?run the Setup block first}" wait --for=condition=Ready nodes --all --timeout=120s &&
        KUBERC=off command kubectl --kubeconfig "${LCLAB_DIR:?run the Setup block first}/kubeconfig" \
          --cache-dir "$LCLAB_DIR/cache" --request-timeout=30s \
          --context "kind-${LCLAB_CLUSTER:?run the Setup block first}" create namespace scheduler-lab &&
        KUBERC=off command kubectl --kubeconfig "${LCLAB_DIR:?run the Setup block first}/kubeconfig" \
          --cache-dir "$LCLAB_DIR/cache" --request-timeout=65s \
          --context "kind-${LCLAB_CLUSTER:?run the Setup block first}" --namespace scheduler-lab wait --for=create serviceaccount/default --timeout=60s &&
        KUBERC=off command kubectl --kubeconfig "${LCLAB_DIR:?run the Setup block first}/kubeconfig" \
          --cache-dir "$LCLAB_DIR/cache" --request-timeout=30s \
          --context "kind-${LCLAB_CLUSTER:?run the Setup block first}" version &&
        LCLAB_READY=true
    else
      printf '%s\n' "$lclab_create_output" >&2
      if [[ $lclab_create_output == *'node(s) already exist for a cluster with the name'* ]]; then
        echo 'A cluster with this name already existed. Leaving it alone.' >&2
        rm -f -- "${LCLAB_DIR:?run the Setup block first}/docker-id" && rmdir -- "${LCLAB_DIR:?run the Setup block first}" &&
          unset LCLAB_DIR LCLAB_CLUSTER LCLAB_READY LCLAB_DOCKER_ID ||
          { printf '%s\n' "$LCLAB_DOCKER_ID" > "${LCLAB_DIR:?run the Setup block first}/docker-id"; false; }
      elif ! lclab_check_daemon=$(docker info --format '{{.ID}}') || [[ $lclab_check_daemon != "$LCLAB_DOCKER_ID" ]] ||
           ! lclab_live=$(docker ps -aq --no-trunc --filter "label=io.x-k8s.kind.cluster=$LCLAB_CLUSTER") ||
           ! lclab_clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
        echo "Cannot confirm the cluster list on the Setup daemon. Kept $LCLAB_DIR." >&2
      elif [[ -n $lclab_live ]] || grep -qx -- "$LCLAB_CLUSTER" <<<"$lclab_clusters"; then
        echo "The failed create left containers for $LCLAB_CLUSTER without a recorded nodes list. Confirm ownership in Docker before writing $LCLAB_DIR/nodes and running Cleanup." >&2
      else
        rm -rf -- "${LCLAB_DIR:?run the Setup block first}/cache" &&
          rm -f -- "${LCLAB_DIR:?run the Setup block first}/kubeconfig" "${LCLAB_DIR:?run the Setup block first}/kubeconfig.lock" "${LCLAB_DIR:?run the Setup block first}/docker-id" &&
          rmdir -- "${LCLAB_DIR:?run the Setup block first}" && unset LCLAB_DIR LCLAB_CLUSTER LCLAB_READY LCLAB_DOCKER_ID ||
          { printf '%s\n' "$LCLAB_DOCKER_ID" > "${LCLAB_DIR:?run the Setup block first}/docker-id"; false; }
      fi
      false
    fi
fi
```

Continue only when Setup prints `LCLAB_DIR=...`, `namespace/scheduler-lab created`, `serviceaccount/default condition met`, and `Server Version: v1.37.0` (setting `LCLAB_READY=true`). If Setup fails, follow the single matching recovery path and retry Setup:

- **Previous run already recorded in this shell:** Setup cleared `LCLAB_READY=false` to block task writes while preserving the earlier run variables; run **Cleanup** first, then run Setup again.
- **Missing tool, wrong `kind`/`kubectl` version, fewer than 2 Docker vCPUs, or Docker not ready:** Setup created nothing; fix the reported requirement and run Setup again.
- **Name clash (`node(s) already exist for a cluster with the name`):** Setup left the existing cluster alone and removed its empty directory; run Setup again to pick a new suffix.
- **Failed `kind create` with no leftover containers:** Setup removed its temporary directory and unset its variables; fix the reported error and run Setup again.
- **Partial cluster left behind by a failed `kind create`:** Setup kept `$LCLAB_DIR` without writing `nodes` or setting `LCLAB_CREATED`. Never adopt a collision; inspect the containers on the Setup daemon, compare them with the creation log, and only for a confirmed partial run write their verified full 64-character container IDs into `$LCLAB_DIR/nodes` (one per line), set `LCLAB_CREATED="$LCLAB_CLUSTER"`, and run **Cleanup**.
- **Namespace, node-ready, or version check failed after `kind create` succeeded:** `nodes` and `LCLAB_CREATED` are recorded while `LCLAB_READY=false` keeps tasks blocked; run **Cleanup**, then run Setup again.
- **Docker stopped mid-failure so Setup could not confirm the cluster list:** Setup kept `$LCLAB_DIR`; restore Docker and follow the lost-session recovery steps in **Cleanup**.
- **Setup's own directory removal failed:** Move out whatever file `rmdir` reported, finish removal with `[[ ${LCLAB_DIR:?run the Setup block first} =~ ^/tmp/cka-lclab\.[[:alnum:]]{8}$ && -d $LCLAB_DIR && ! -L $LCLAB_DIR ]] && kept_id=$(<"${LCLAB_DIR:?run the Setup block first}/docker-id") && [[ -n $kept_id ]] && { rm -rf -- "${LCLAB_DIR:?run the Setup block first}/cache" && rm -f -- "${LCLAB_DIR:?run the Setup block first}/kubeconfig" "${LCLAB_DIR:?run the Setup block first}/kubeconfig.lock" "${LCLAB_DIR:?run the Setup block first}/docker-id" && rmdir -- "${LCLAB_DIR:?run the Setup block first}" && unset LCLAB_DIR LCLAB_CLUSTER LCLAB_CREATED LCLAB_READY LCLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "${LCLAB_DIR:?run the Setup block first}/docker-id"; false; }; }`, and run Setup again.

### How to Work Each Task

Each task states a **Goal**. Try solving it with `lclab` before opening the **Hint** or **Reference commands**. Then run the **Check** block, which runs one to four read-only commands showing the live cluster state, and compare your output with the expected output right below it.

### Task 1: Diagnose a Scheduler Filter Failure and Pin a Dedicated Node

**Goal (Part A — observe Filter rejection):** Add the label `dedicated=special` and the taint `dedicated=special:NoSchedule` to `$LCLAB_WORKER1`. Create a Pod named `filter-demo` (`$LCLAB_NGINX`) that requires `dedicated=special` (using `nodeSelector` or required `nodeAffinity`) **without** a toleration. Confirm that `PodScheduled` is `False` with reason `Unschedulable` and two nodes reporting untolerated taints (control plane and `$LCLAB_WORKER1`).

<details>
<summary>Hint</summary>

Use `lclab label node` and `lclab taint nodes`, then apply a Pod manifest with `spec.nodeSelector.dedicated: special` and no `tolerations` entry.

</details>

<details>
<summary>Reference commands</summary>

```bash
lclab label node "$LCLAB_WORKER1" dedicated=special --overwrite &&
  lclab taint nodes "$LCLAB_WORKER1" dedicated=special:NoSchedule --overwrite &&
  lclab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: filter-demo
spec:
  nodeSelector:
    dedicated: special
  containers:
  - name: app
    image: $LCLAB_NGINX
EOF
```

</details>

**Check (Part A):**

```bash
lclab wait --for=jsonpath='{.status.conditions[?(@.type=="PodScheduled")].status}'=False pod/filter-demo --timeout=30s --request-timeout=40s &&
  lclab get node "$LCLAB_WORKER1" -o jsonpath='worker1: dedicated={.metadata.labels.dedicated} taints={range .spec.taints[*]}{.key}={.value}:{.effect}{" "}{end}{"\n"}' &&
  lclab get pod filter-demo -o jsonpath='selector={.spec.nodeSelector} affinity={.spec.affinity.nodeAffinity.requiredDuringSchedulingIgnoredDuringExecution.nodeSelectorTerms} tolerations={.spec.tolerations} reason={.status.conditions[?(@.type=="PodScheduled")].reason} msg={.status.conditions[?(@.type=="PodScheduled")].message}{"\n"}'
```

Expected output: `pod/filter-demo condition met`, `worker1: dedicated=special taints=dedicated=special:NoSchedule`, `selector={"dedicated":"special"}` (or `affinity=[...]` where every OR-ed term requires `dedicated=special`), no `dedicated` toleration in `tolerations`, `reason=Unschedulable`, and `msg` reporting `2 node(s) had untolerated taint(s)`. A wrong solution omits the label or taint on `$LCLAB_WORKER1` (dropping the taint count to `1`), sets the wrong taint value (such as `dedicated=general:NoSchedule`), allows another worker through an extra OR-ed `nodeSelectorTerms` entry, or adds a matching toleration too early so the Pod schedules instead of staying `PodScheduled=False`.

**Goal (Part B — add toleration while keeping node selection):** Keep the `dedicated=special` label and `NoSchedule` taint on `$LCLAB_WORKER1`, and update `filter-demo` (by appending a matching `NoSchedule` toleration in place, or by deleting and recreating it) while keeping `dedicated=special` required in `nodeSelector` (or in every term of required `nodeAffinity`) so it binds specifically to `$LCLAB_WORKER1` and reaches `Ready`.

<details>
<summary>Hint</summary>

Kubernetes allows appending new entries to `spec.tolerations` on an existing Pod (only modifying or removing existing tolerations is forbidden; [Pod update and replacement](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement)), so you can patch `filter-demo` in place with `--type=json` (or delete and recreate it). Keep `nodeSelector: {dedicated: special}` alongside the toleration, because a toleration alone would still allow the Pod to land on `$LCLAB_WORKER2`.

</details>

<details>
<summary>Reference commands</summary>

```bash
lclab patch pod filter-demo --type=json \
  -p='[{"op":"add","path":"/spec/tolerations/-","value":{"key":"dedicated","operator":"Equal","value":"special","effect":"NoSchedule"}}]'
```

</details>

**Check (Part B):**

```bash
lclab wait --for=condition=Ready pod/filter-demo --timeout=120s --request-timeout=130s &&
  lclab get node "$LCLAB_WORKER1" -o jsonpath='worker1: dedicated={.metadata.labels.dedicated} taints={range .spec.taints[*]}{.key}={.value}:{.effect}{" "}{end}{"\n"}' &&
  lclab get pod filter-demo -o jsonpath='node={.spec.nodeName} phase={.status.phase} selector={.spec.nodeSelector} affinity={.spec.affinity.nodeAffinity.requiredDuringSchedulingIgnoredDuringExecution.nodeSelectorTerms} tolerations={.spec.tolerations}{"\n"}'
```

Expected output: `pod/filter-demo condition met`, `worker1: dedicated=special taints=dedicated=special:NoSchedule`, `node=<worker1> phase=Running`, `selector={"dedicated":"special"}` (or `affinity` where every term requires `dedicated=special`), and `tolerations` containing a matching toleration (such as `Equal` for `dedicated=special:NoSchedule`, `Exists` for `dedicated`, or a keyless `Exists` toleration). A wrong solution clears the taint on `$LCLAB_WORKER1`, uses the wrong taint value (such as `dedicated=general:NoSchedule`), leaves both `selector` and `affinity` empty (for example by hardcoding `spec.nodeName`), adds a second permissive affinity term, or lands on `$LCLAB_WORKER2`.

Reset `$LCLAB_WORKER1` and remove `filter-demo` before Task 2:

```bash
lclab delete pod filter-demo --wait=true --timeout=60s --request-timeout=65s &&
  lclab taint nodes "$LCLAB_WORKER1" dedicated=special:NoSchedule- &&
  lclab label node "$LCLAB_WORKER1" dedicated-
```

### Task 2: Classify Container-Level and Pod-Level QoS and Inspect `oom_score_adj`

**Goal:** Create four Pods in `scheduler-lab` and wait for all four to be `Ready`:

1. `qos-guaranteed` (`$LCLAB_NGINX`): container CPU and memory requests equal limits (`100m`, `64Mi`).
2. `qos-burstable` (`$LCLAB_NGINX`): container requests (`50m`, `64Mi`) lower than limits (`200m`, `128Mi`).
3. `qos-besteffort` (`$LCLAB_NGINX`): no CPU or memory requests or limits.
4. `qos-pod-level`: two containers (`app` running `$LCLAB_NGINX` and `sidecar` running `$LCLAB_BUSYBOX` `sleep 3600`) with **no** container-level resource fields, and Pod-level `spec.resources` requests equal to limits (`150m`, `96Mi`).

Verify each Pod's `.status.qosClass`, compare `/proc/1/oom_score_adj` across the Pods, and confirm every node reports `False` for `MemoryPressure`, `DiskPressure`, and `PIDPressure`.

<details>
<summary>Hint</summary>

Pod-level resources live directly under `spec.resources` (a sibling of `spec.containers`). Read `/proc/1/oom_score_adj` with `lclab exec POD_NAME -- cat /proc/1/oom_score_adj`.

</details>

<details>
<summary>Reference commands</summary>

```bash
lclab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: qos-guaranteed
spec:
  containers:
  - name: app
    image: $LCLAB_NGINX
    resources:
      requests:
        cpu: 100m
        memory: 64Mi
      limits:
        cpu: 100m
        memory: 64Mi
---
apiVersion: v1
kind: Pod
metadata:
  name: qos-burstable
spec:
  containers:
  - name: app
    image: $LCLAB_NGINX
    resources:
      requests:
        cpu: 50m
        memory: 64Mi
      limits:
        cpu: 200m
        memory: 128Mi
---
apiVersion: v1
kind: Pod
metadata:
  name: qos-besteffort
spec:
  containers:
  - name: app
    image: $LCLAB_NGINX
---
apiVersion: v1
kind: Pod
metadata:
  name: qos-pod-level
spec:
  resources:
    requests:
      cpu: 150m
      memory: 96Mi
    limits:
      cpu: 150m
      memory: 96Mi
  containers:
  - name: app
    image: $LCLAB_NGINX
  - name: sidecar
    image: $LCLAB_BUSYBOX
    command: ["sh", "-c", "sleep 3600"]
EOF
```

</details>

**Check:**

```bash
lclab wait --for=condition=Ready pod/qos-guaranteed pod/qos-burstable pod/qos-besteffort pod/qos-pod-level --timeout=120s --request-timeout=130s &&
  lclab get pod qos-guaranteed qos-burstable qos-besteffort qos-pod-level \
    -o custom-columns='NAME:.metadata.name,QOS:.status.qosClass,POD_REQ:.spec.resources.requests,POD_LIM:.spec.resources.limits,CONT_RES:.spec.containers[*].resources' &&
  printf 'oom_score_adj: guaranteed=%s pod-level/sidecar=%s burstable=%s besteffort=%s\n' \
    "$(lclab exec qos-guaranteed -- cat /proc/1/oom_score_adj)" \
    "$(lclab exec qos-pod-level -c sidecar -- cat /proc/1/oom_score_adj)" \
    "$(lclab exec qos-burstable -- cat /proc/1/oom_score_adj)" \
    "$(lclab exec qos-besteffort -- cat /proc/1/oom_score_adj)" &&
  lclab get nodes -o custom-columns='NODE:.metadata.name,MEM_PRESS:.status.conditions[?(@.type=="MemoryPressure")].status,DISK_PRESS:.status.conditions[?(@.type=="DiskPressure")].status,PID_PRESS:.status.conditions[?(@.type=="PIDPressure")].status'
```

Expected output: `qos-guaranteed` (`Guaranteed`), `qos-burstable` (`Burstable`), `qos-besteffort` (`BestEffort`), and `qos-pod-level` (`Guaranteed` with `POD_REQ` and `POD_LIM` both `map[cpu:150m memory:96Mi]` and empty `CONT_RES` `map[],map[]`), followed by `oom_score_adj: guaranteed=-997 pod-level/sidecar=-997 burstable=<3..999> besteffort=1000` and all node pressure columns `False`. A wrong solution shows `<none>` in `POD_REQ`/`POD_LIM` on `qos-pod-level` (container-level resources used instead of `spec.resources`), drops a Guaranteed Pod to `Burstable`, or reports unexpected `oom_score_adj` values.

Remove the four standalone QoS Pods before Task 3. Because they have default priority `0` (lower than Task 3's priority `100` batch Pods), leaving them on the cluster would make them eligible preemption victims before any batch Pod.

```bash
lclab delete pod qos-guaranteed qos-burstable qos-besteffort qos-pod-level --wait=true --timeout=60s --request-timeout=65s
```

### Task 3: Prove `preemptionPolicy: Never` vs. Live Preemption

To make preemption deterministic on any host with at least 2 vCPUs, this task targets `$LCLAB_WORKER2` (`kubernetes.io/hostname: $LCLAB_WORKER2`) and sizes Pod CPU requests as percentages of that worker's allocatable CPU (`35%` for each of two `low-batch` replicas = `70%`, and `50%` for each high-priority Pod so it cannot fit without evicting one `low-batch` replica).

**Goal (Part A — prove `preemptionPolicy: Never` does not preempt):** Create three PriorityClasses suffixed with `$LCLAB_CLUSTER`:

- `low-batch-$LCLAB_CLUSTER` (`value: 100`, `preemptionPolicy: PreemptLowerPriority`)
- `high-nopreempt-$LCLAB_CLUSTER` (`value: 10000`, `preemptionPolicy: Never`)
- `high-preempt-$LCLAB_CLUSTER` (`value: 10000`, `preemptionPolicy: PreemptLowerPriority`)

Deploy a two-replica Deployment named `low-batch` pinned to `$LCLAB_WORKER2` using `low-batch-$LCLAB_CLUSTER` with `terminationGracePeriodSeconds: 5` and CPU request `35%` of `$LCLAB_WORKER2`'s allocatable CPU. Then create a Pod named `hold-nopreempt` pinned to `$LCLAB_WORKER2` using `high-nopreempt-$LCLAB_CLUSTER` requesting `50%` of `$LCLAB_WORKER2`'s allocatable CPU. Confirm that `hold-nopreempt` stays `Pending` (`Insufficient cpu` and `preemptionPolicy=Never`) while both `low-batch` replicas remain `Ready`.

<details>
<summary>Hint</summary>

Read `$LCLAB_WORKER2`'s `.status.allocatable.cpu` (integer cores multiply by `1000` to get millicores; values ending in `m` are already millicores). Use `nodeSelector: {kubernetes.io/hostname: $LCLAB_WORKER2}` on both `low-batch` and `hold-nopreempt`.

</details>

<details>
<summary>Reference commands</summary>

```bash
raw_cpu=$(lclab get node "$LCLAB_WORKER2" -o jsonpath='{.status.allocatable.cpu}') &&
  if [[ $raw_cpu == *m ]]; then alloc_m=${raw_cpu%m}; else alloc_m=$(( raw_cpu * 1000 )); fi &&
  LCLAB_BATCH_CPU="$(( alloc_m * 35 / 100 ))m" &&
  LCLAB_CRIT_CPU="$(( alloc_m * 50 / 100 ))m" &&
  lclab apply -f - <<EOF &&
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: low-batch-$LCLAB_CLUSTER
value: 100
globalDefault: false
preemptionPolicy: PreemptLowerPriority
description: "Low-priority batch tier for lab"
---
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: high-nopreempt-$LCLAB_CLUSTER
value: 10000
globalDefault: false
preemptionPolicy: Never
description: "High-priority non-preempting tier for lab"
---
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: high-preempt-$LCLAB_CLUSTER
value: 10000
globalDefault: false
preemptionPolicy: PreemptLowerPriority
description: "High-priority preempting tier for lab"
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: low-batch
spec:
  replicas: 2
  selector:
    matchLabels:
      app: low-batch
  template:
    metadata:
      labels:
        app: low-batch
    spec:
      priorityClassName: low-batch-$LCLAB_CLUSTER
      terminationGracePeriodSeconds: 5
      nodeSelector:
        kubernetes.io/hostname: $LCLAB_WORKER2
      containers:
      - name: worker
        image: $LCLAB_BUSYBOX
        command: ["sh", "-c", "sleep 3600"]
        resources:
          requests:
            cpu: $LCLAB_BATCH_CPU
            memory: 32Mi
EOF
  lclab rollout status deployment/low-batch --timeout=120s --request-timeout=130s &&
  lclab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: hold-nopreempt
spec:
  priorityClassName: high-nopreempt-$LCLAB_CLUSTER
  nodeSelector:
    kubernetes.io/hostname: $LCLAB_WORKER2
  containers:
  - name: app
    image: $LCLAB_BUSYBOX
    command: ["sh", "-c", "sleep 3600"]
    resources:
      requests:
        cpu: $LCLAB_CRIT_CPU
        memory: 32Mi
EOF
```

</details>

**Check (Part A):**

```bash
lclab wait --for=jsonpath='{.status.conditions[?(@.type=="PodScheduled")].status}'=False pod/hold-nopreempt --timeout=30s --request-timeout=40s &&
  lclab get node "$LCLAB_WORKER2" -o jsonpath='worker2 allocatable cpu={.status.allocatable.cpu}{"\n"}' &&
  lclab get deployment low-batch -o jsonpath='low-batch: desired={.spec.replicas} ready={.status.readyReplicas}{"\n"}' &&
  lclab get pods -o custom-columns='POD:.metadata.name,PHASE:.status.phase,PRIO:.spec.priority,POLICY:.spec.preemptionPolicy,NODE_SEL:.spec.nodeSelector.kubernetes\.io/hostname,CPU:.spec.containers[0].resources.requests.cpu,SCHED_MSG:.status.conditions[?(@.type=="PodScheduled")].message'
```

Expected output: `worker2 allocatable cpu=<N>`, `low-batch: desired=2 ready=2`, two `low-batch-*` Pods `Running` (`PRIO=100`, `NODE_SEL=<worker2>`, `CPU=<35% of N>`), and `hold-nopreempt` `Pending` (`PRIO=10000`, `POLICY=Never`, `NODE_SEL=<worker2>`, `CPU=<50% of N>`, and `SCHED_MSG` naming `Insufficient cpu` and `preemptionPolicy=Never`). A wrong solution gives `hold-nopreempt` priority `0` or `PreemptLowerPriority`, leaves `low-batch` below `desired=2 ready=2` (for example scaled down or with unready `Running` Pods), or sets `hold-nopreempt`'s `CPU` so high (for example `999`) that it could not fit on `$LCLAB_WORKER2` even after one `low-batch` replica left.

**Goal (Part B — trigger live preemption):** Delete `hold-nopreempt` and create a Pod named `critical-service` pinned to `$LCLAB_WORKER2` using `high-preempt-$LCLAB_CLUSTER` and the same `50%` CPU request of `$LCLAB_WORKER2`'s allocatable CPU. Confirm that `kube-scheduler` records a `Preempted` event, `critical-service` reaches `Ready` on `$LCLAB_WORKER2` with priority `10000`, and `low-batch` (still desiring `2` replicas) drops to `1` ready replica with a `Pending` replacement Pod.

<details>
<summary>Hint</summary>

Wait for `pod/critical-service` to become `Ready`, then inspect `lclab get events --field-selector reason=Preempted` and `lclab get pods` to see `critical-service` running beside one `Running` and one `Pending` `low-batch` replica.

</details>

<details>
<summary>Reference commands</summary>

```bash
raw_cpu=$(lclab get node "$LCLAB_WORKER2" -o jsonpath='{.status.allocatable.cpu}') &&
  if [[ $raw_cpu == *m ]]; then alloc_m=${raw_cpu%m}; else alloc_m=$(( raw_cpu * 1000 )); fi &&
  LCLAB_CRIT_CPU="$(( alloc_m * 50 / 100 ))m" &&
  lclab delete pod hold-nopreempt --wait=true --timeout=60s --request-timeout=65s &&
  lclab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: critical-service
spec:
  priorityClassName: high-preempt-$LCLAB_CLUSTER
  terminationGracePeriodSeconds: 5
  nodeSelector:
    kubernetes.io/hostname: $LCLAB_WORKER2
  containers:
  - name: app
    image: $LCLAB_BUSYBOX
    command: ["sh", "-c", "sleep 3600"]
    resources:
      requests:
        cpu: $LCLAB_CRIT_CPU
        memory: 32Mi
EOF
```

</details>

**Check (Part B):**

```bash
lclab wait --for=condition=Ready pod/critical-service --timeout=120s --request-timeout=130s &&
  lclab get deployment low-batch -o jsonpath='low-batch: desired={.spec.replicas} ready={.status.readyReplicas}{"\n"}' &&
  lclab get pods -o custom-columns='POD:.metadata.name,PHASE:.status.phase,NODE:.spec.nodeName,PRIO:.spec.priority,POLICY:.spec.preemptionPolicy,CPU:.spec.containers[0].resources.requests.cpu' &&
  lclab get events --field-selector reason=Preempted -o custom-columns='OBJECT:.involvedObject.name,REASON:.reason,MESSAGE:.message'
```

Expected output: `low-batch: desired=2 ready=1`, `critical-service` `Running` on `$LCLAB_WORKER2` (`PRIO=10000`, `POLICY=PreemptLowerPriority`, `CPU=<50% of N>`), one `low-batch-*` Pod `Running` on `$LCLAB_WORKER2` and one `low-batch-*` Pod `Pending` (`NODE=<none>`), and a `Preempted` event for `low-batch-...` (`Preempted by pod ...`). A wrong solution shows no `Preempted` event, places `critical-service` on the wrong worker or priority, scales `low-batch` down (`desired=1`), or leaves the surviving `low-batch` Pod unready (`ready=` blank instead of `1`).

Remove the preemption workloads and PriorityClasses so both workers have full capacity for Task 4:

```bash
lclab delete pod critical-service --wait=true --timeout=60s --request-timeout=65s &&
  lclab delete deployment low-batch --cascade=foreground --wait=true --timeout=60s --request-timeout=65s &&
  lclab delete priorityclass "low-batch-$LCLAB_CLUSTER" "high-nopreempt-$LCLAB_CLUSTER" "high-preempt-$LCLAB_CLUSTER"
```

### Task 4: Drain a Worker Protected by a PodDisruptionBudget

**Goal:** Create a three-replica Deployment named `web-pdb` (`$LCLAB_NGINX`, label `app=web-pdb`, requests `cpu: 50m, memory: 32Mi`, no `nodeSelector`) and a PodDisruptionBudget named `web-pdb` with `minAvailable: 2` selecting `app: web-pdb`. Confirm `disruptionsAllowed` is `1`. Pick the worker hosting **at least two** `web-pdb` Pods (store it in `LCLAB_DRAIN_NODE`), preview draining it with `--pod-selector=app=web-pdb --dry-run=client`, perform the real drain without `--disable-eviction` while saving its output to `$LCLAB_DIR/cache/task4-drain.log`, wait for all three replacement Pods to become `Ready` on the other worker **before** uncordoning `$LCLAB_DRAIN_NODE`, and then uncordon it. Verify that zero `web-pdb` Pods remain on `$LCLAB_DRAIN_NODE`, all three replicas are `Running` on the other worker, `pdb/web-pdb` selects `app: web-pdb` with `disruptionsAllowed=1`, both workers are schedulable, and the saved drain output shows at least two `pod/web-pdb-... evicted` lines.

<details>
<summary>Hint</summary>

Wait for `pdb/web-pdb` using `--for=jsonpath='{.status.disruptionsAllowed}'=1`. With 3 replicas across 2 workers, one worker always hosts at least 2 Pods; pick that worker so `drain` triggers PDB serialization rather than a single eviction. Scope `drain` with `--pod-selector=app=web-pdb` (note that `drain` evaluates `--pod-selector` across all namespaces on the target node—safe inside this private lab cluster, whereas on a shared cluster matching labels in other namespaces would also be evicted), pipe through `tee "${LCLAB_DIR:?run the Setup block first}/cache/task4-drain.log"` under `set -o pipefail`, and wait for `lclab rollout status deployment/web-pdb` inside the cordoned subshell before the `EXIT` trap uncordons `$LCLAB_DRAIN_NODE` (otherwise the final replacement Pod can schedule right back onto the just-uncordoned worker).

</details>

<details>
<summary>Reference commands</summary>

```bash
lclab apply -f - <<EOF &&
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-pdb
spec:
  replicas: 3
  selector:
    matchLabels:
      app: web-pdb
  template:
    metadata:
      labels:
        app: web-pdb
    spec:
      containers:
      - name: web
        image: $LCLAB_NGINX
        resources:
          requests:
            cpu: 50m
            memory: 32Mi
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: web-pdb
spec:
  minAvailable: 2
  selector:
    matchLabels:
      app: web-pdb
EOF
  lclab rollout status deployment/web-pdb --timeout=120s --request-timeout=130s &&
  lclab wait --for=jsonpath='{.status.disruptionsAllowed}'=1 pdb/web-pdb --timeout=60s --request-timeout=65s &&
  LCLAB_DRAIN_NODE=$(lclab get pods -l app=web-pdb -o json | jq -r '[.items[].spec.nodeName] | group_by(.) | max_by(length) | if length >= 2 then .[0] else empty end') &&
  [[ $LCLAB_DRAIN_NODE == "$LCLAB_WORKER1" || $LCLAB_DRAIN_NODE == "$LCLAB_WORKER2" ]] &&
  lclab drain "$LCLAB_DRAIN_NODE" --pod-selector=app=web-pdb --dry-run=client &&
  ( set -o pipefail
    trap 'rc=$?; lclab uncordon "$LCLAB_DRAIN_NODE" >/dev/null 2>&1 || true; exit "$rc"' EXIT
    lclab drain "$LCLAB_DRAIN_NODE" --pod-selector=app=web-pdb --timeout=120s --request-timeout=130s | tee "${LCLAB_DIR:?run the Setup block first}/cache/task4-drain.log" &&
      lclab rollout status deployment/web-pdb --timeout=120s --request-timeout=130s &&
      lclab wait --for=jsonpath='{.status.disruptionsAllowed}'=1 pdb/web-pdb --timeout=60s --request-timeout=65s
  )
```

</details>

**Check:**

```bash
lclab get pods -l app=web-pdb -o custom-columns='POD:.metadata.name,PHASE:.status.phase,NODE:.spec.nodeName' &&
  lclab get pdb web-pdb -o jsonpath='pdb: minAvailable={.spec.minAvailable} selector={.spec.selector} healthy={.status.currentHealthy} allowed={.status.disruptionsAllowed}{"\n"}' &&
  lclab get node "$LCLAB_WORKER1" "$LCLAB_WORKER2" -o custom-columns='NODE:.metadata.name,UNSCHEDULABLE:.spec.unschedulable' &&
  grep -E '^pod/web-pdb-[^ ]+ evicted$' "${LCLAB_DIR:?run the Setup block first}/cache/task4-drain.log"
```

Expected output: all three `web-pdb-*` Pods `Running` on the non-drained worker (none on `$LCLAB_DRAIN_NODE`), `pdb: minAvailable=2 ... healthy=3 allowed=1` with a `selector` requiring `app=web-pdb` and excluding unrelated Pods (for example `selector={"matchLabels":{"app":"web-pdb"}}`, or an equivalent `matchExpressions` rule requiring `app` `In` `["web-pdb"]`), both workers showing `<none>` for `UNSCHEDULABLE`, and at least two `pod/web-pdb-... evicted` lines from the drain log. A wrong solution leaves a Pod on `$LCLAB_DRAIN_NODE` (for example from uncordoning before replacements became Ready), uses an overly broad selector such as `selector={}` that matches unrelated Pods, leaves a worker `UNSCHEDULABLE=true`, or fails `grep` because `--disable-eviction` printed `deleted` instead of `evicted`.

Keep `deployment/web-pdb` and `pdb/web-pdb` running; Extra CKA Drill 1 reuses them to test a blocked drain.

### Task 5: Prove Graceful Termination and a PreStop Hook With Persistent Evidence

Writing a `preStop` marker inside the container filesystem or an `emptyDir` volume destroys the evidence as soon as the Pod terminates (`kubectl delete` waits for deletion by default) ([`kubectl delete --wait`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_delete/#options)). Writing the marker to a `PersistentVolumeClaim` preserves the proof after the Pod exits.

**Goal:** Create a `10Mi` `ReadWriteOnce` PersistentVolumeClaim named `prestop-log`. Create a Pod named `graceful-app` (`$LCLAB_BUSYBOX`, `terminationGracePeriodSeconds: 30`) that mounts `prestop-log` at `/var/log/shutdown`, injects `POD_UID` from `metadata.uid`, truncates `/var/log/shutdown/hook.log` at startup so retries never inherit stale evidence, traps `TERM` in PID 1 to append `$POD_UID:term-handled` and exit `0`, and defines a `preStop` `exec` hook appending `$POD_UID:prestop-ran` and sleeping `2` seconds. Wait until `graceful-app` is `Ready`, record its UID in `LCLAB_GRACEFUL_UID`, delete it with `--grace-period=30 --wait=true`, then run a Pod named `log-reader` (`$LCLAB_BUSYBOX`, `restartPolicy: Never`) mounting `prestop-log` to print `/var/log/shutdown/hook.log`.

<details>
<summary>Hint</summary>

In Linux containers, PID 1 ignores unhandled `SIGTERM`, so bare `sleep 3600` would hang for the full 30-second grace period until `SIGKILL` without writing `term-handled`. Expose `POD_UID` through the downward API (`fieldRef.fieldPath: metadata.uid`) so both the `preStop` hook and the PID 1 `TERM` trap tag their lines with this Pod's UID, and start the shell with `: > /var/log/shutdown/hook.log` to clear any earlier attempt. If you retry after a failed attempt, delete any previous `graceful-app` and completed `log-reader` Pods first so `log-reader` runs fresh instead of returning logs from the earlier attempt. Kind's default `standard` StorageClass uses `WaitForFirstConsumer`, so `prestop-log` binds to the node where `graceful-app` runs, and `VolumeBinding` automatically places `log-reader` on that same node after `graceful-app` finishes terminating.

</details>

<details>
<summary>Reference commands</summary>

```bash
lclab delete pod graceful-app log-reader --ignore-not-found --wait=true --timeout=60s --request-timeout=65s &&
  lclab apply -f - <<EOF &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: prestop-log
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: 10Mi
---
apiVersion: v1
kind: Pod
metadata:
  name: graceful-app
spec:
  terminationGracePeriodSeconds: 30
  containers:
  - name: app
    image: $LCLAB_BUSYBOX
    env:
    - name: POD_UID
      valueFrom:
        fieldRef:
          fieldPath: metadata.uid
    command:
    - /bin/sh
    - -c
    - |
      : > /var/log/shutdown/hook.log
      trap 'printf "%s:term-handled\n" "\$POD_UID" >> /var/log/shutdown/hook.log; exit 0' TERM
      sleep 3600 & wait
    lifecycle:
      preStop:
        exec:
          command:
          - /bin/sh
          - -c
          - 'printf "%s:prestop-ran\n" "\$POD_UID" >> /var/log/shutdown/hook.log && sleep 2'
    volumeMounts:
    - name: shutdown-log
      mountPath: /var/log/shutdown
  volumes:
  - name: shutdown-log
    persistentVolumeClaim:
      claimName: prestop-log
EOF
  lclab wait --for=condition=Ready pod/graceful-app --timeout=120s --request-timeout=130s &&
  LCLAB_GRACEFUL_UID=$(lclab get pod graceful-app -o jsonpath='{.metadata.uid}') &&
  [[ -n $LCLAB_GRACEFUL_UID ]] &&
  lclab delete pod graceful-app --grace-period=30 --wait=true --timeout=60s --request-timeout=65s &&
  lclab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: log-reader
spec:
  restartPolicy: Never
  containers:
  - name: reader
    image: $LCLAB_BUSYBOX
    command: ["cat", "/var/log/shutdown/hook.log"]
    volumeMounts:
    - name: shutdown-log
      mountPath: /var/log/shutdown
  volumes:
  - name: shutdown-log
    persistentVolumeClaim:
      claimName: prestop-log
EOF
```

</details>

**Check:**

```bash
lclab wait --for=jsonpath='{.status.phase}'=Succeeded pod/log-reader --timeout=120s --request-timeout=130s &&
  lclab get pod graceful-app --ignore-not-found -o name &&
  lclab get pod log-reader -o jsonpath='expected_uid='"${LCLAB_GRACEFUL_UID:?run Task 5 first}"' pvc={.spec.volumes[*].persistentVolumeClaim.claimName}{"\n"}' &&
  lclab logs log-reader
```

Expected output: no `pod/graceful-app` line (confirming deletion), `expected_uid=<uid> pvc=prestop-log`, and `log-reader` printing `<uid>:prestop-ran` followed by `<uid>:term-handled` for that exact UID. A wrong solution still lists `pod/graceful-app`, leaves `pvc=` empty, omits `:term-handled` (PID 1 ignored `TERM` and hit `SIGKILL`), or prints an older UID left on the PVC from a prior run.

Remove `log-reader` and `pvc/prestop-log`:

```bash
lclab delete pod log-reader --wait=true --timeout=60s --request-timeout=65s &&
  lclab delete pvc prestop-log --wait=true --timeout=60s --request-timeout=65s
```

### Extra CKA Drills

**Drill 1 — Blocked PDB drain (`minAvailable: 3`) vs. `maxUnavailable: 1`. Goal:** Patch `pdb/web-pdb` to `minAvailable: 3`, confirm `disruptionsAllowed` becomes `0`, verify that draining the worker hosting `web-pdb` fails with the Eviction API's PDB violation error (`Cannot evict pod as it would violate the pod's disruption budget.`) while saving that output to `$LCLAB_DIR/cache/drill1-refusal.log`, uncordon that worker (remember that `kubectl drain` cordons the node *before* eviction fails), then switch `pdb/web-pdb` to `maxUnavailable: 1` (clearing `minAvailable`) and confirm `disruptionsAllowed` returns to `1`.

<details>
<summary>Hint</summary>

`minAvailable` and `maxUnavailable` are mutually exclusive, so clear `minAvailable` to `null` in the same merge patch that sets `maxUnavailable: 1`. Use `lclab_must_fail` piped through `tee "${LCLAB_DIR:?run the Setup block first}/cache/drill1-refusal.log"` under `set -o pipefail` to verify and record the exact PDB rejection.

</details>

<details>
<summary>Reference commands</summary>

```bash
target=$(lclab get pods -l app=web-pdb -o jsonpath='{.items[0].spec.nodeName}') &&
  lclab patch pdb web-pdb --type=merge -p '{"spec":{"minAvailable":3}}' &&
  lclab wait --for=jsonpath='{.status.disruptionsAllowed}'=0 pdb/web-pdb --timeout=60s --request-timeout=65s &&
  ( set -o pipefail
    trap 'rc=$?; lclab uncordon "$target" >/dev/null 2>&1 || true; exit "$rc"' EXIT
    lclab_must_fail "Cannot evict pod as it would violate the pod's disruption budget." \
      drain "$target" --pod-selector=app=web-pdb --timeout=15s --request-timeout=30s |
      tee "${LCLAB_DIR:?run the Setup block first}/cache/drill1-refusal.log"
  ) &&
  lclab patch pdb web-pdb --type=merge -p '{"spec":{"minAvailable":null,"maxUnavailable":1}}'
```

</details>

**Check (Drill 1):**

```bash
lclab wait --for=jsonpath='{.status.disruptionsAllowed}'=1 pdb/web-pdb --timeout=60s --request-timeout=65s &&
  lclab get pdb web-pdb -o jsonpath='pdb: minAvailable={.spec.minAvailable} maxUnavailable={.spec.maxUnavailable} allowed={.status.disruptionsAllowed}{"\n"}' &&
  lclab get node "$LCLAB_WORKER1" "$LCLAB_WORKER2" -o custom-columns='NODE:.metadata.name,UNSCHEDULABLE:.spec.unschedulable' &&
  grep -F "Cannot evict pod as it would violate the pod's disruption budget." "${LCLAB_DIR:?run the Setup block first}/cache/drill1-refusal.log"
```

Expected output: `pdb: minAvailable= maxUnavailable=1 allowed=1`, both workers showing `<none>` for `UNSCHEDULABLE`, and the recorded `Failed as expected:` refusal line from the `minAvailable: 3` drain. A wrong solution skips the `minAvailable: 3` refusal experiment (missing `drill1-refusal.log`), still shows `minAvailable=3` or `allowed=0`, or leaves a worker cordoned (`UNSCHEDULABLE=true`).

**Drill 2 — Separate scheduling failure from image pull failure (both `Pending`). Goal:** Create a Pod named `img-pending` using the reserved non-existent domain `registry.invalid/nginx:never-published`. Confirm that its phase is `Pending`, yet `PodScheduled` is `True` and `spec.nodeName` is set while its container `waiting.reason` is `ErrImagePull` or `ImagePullBackOff`.

<details>
<summary>Hint</summary>

Use `lclab run img-pending --image=registry.invalid/nginx:never-published --restart=Never`, wait for `PodScheduled=True`, then inspect `.status.phase`, `.spec.nodeName`, and `.status.containerStatuses[0].state.waiting.reason`.

</details>

<details>
<summary>Reference commands</summary>

```bash
lclab run img-pending --image=registry.invalid/nginx:never-published --restart=Never
```

</details>

**Check (Drill 2):**

```bash
lclab wait --for=condition=PodScheduled pod/img-pending --timeout=30s --request-timeout=40s &&
  for _ in $(seq 1 30); do
    r=$(lclab get pod img-pending -o jsonpath='{.status.containerStatuses[0].state.waiting.reason}') &&
      [[ $r == ErrImagePull || $r == ImagePullBackOff || $(lclab get pod img-pending -o jsonpath='{.status.phase}') != Pending ]] && break
    sleep 2
  done &&
  lclab get pod img-pending -o jsonpath='phase={.status.phase} scheduled={.status.conditions[?(@.type=="PodScheduled")].status} node={.spec.nodeName} waiting={.status.containerStatuses[0].state.waiting.reason}{"\n"}'
```

Expected output: `phase=Pending scheduled=True node=<worker> waiting=ErrImagePull` (or `waiting=ImagePullBackOff`). A wrong solution shows `phase=Running` with blank `waiting=` (valid image pulled) or `scheduled=False` with blank `node=` (scheduler rejected the Pod before image pull).

**Drill 3 — Diagnose an oversized single-node CPU request. Goal:** Create a Pod named `too-big` (`$LCLAB_BUSYBOX`, `sleep 3600`) requesting `cpu: 999` (more than any single worker has allocatable). Confirm `PodScheduled=False` (`Unschedulable`) with `Insufficient cpu` in its condition message and `req_cpu=999` exceeding every worker's `ALLOC_CPU`.

<details>
<summary>Hint</summary>

Set `resources.requests.cpu: "999"` on the container and wait for `PodScheduled=False`.

</details>

<details>
<summary>Reference commands</summary>

```bash
lclab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: too-big
spec:
  containers:
  - name: app
    image: $LCLAB_BUSYBOX
    command: ["sh", "-c", "sleep 3600"]
    resources:
      requests:
        cpu: "999"
EOF
```

</details>

**Check (Drill 3):**

```bash
lclab wait --for=jsonpath='{.status.conditions[?(@.type=="PodScheduled")].status}'=False pod/too-big --timeout=30s --request-timeout=40s &&
  lclab get nodes -o custom-columns='NODE:.metadata.name,ALLOC_CPU:.status.allocatable.cpu' &&
  lclab get pod too-big -o jsonpath='req_cpu={.spec.containers[*].resources.requests.cpu} pod_req_cpu={.spec.resources.requests.cpu} reason={.status.conditions[?(@.type=="PodScheduled")].reason} msg={.status.conditions[?(@.type=="PodScheduled")].message}{"\n"}'
```

Expected output: each node's `ALLOC_CPU` (for example `2` or `4`), `req_cpu=999`, `reason=Unschedulable`, and `msg` containing `Insufficient cpu`. A wrong solution omits `Insufficient cpu` (for example a bad `nodeSelector`) or sets `req_cpu` at or below a worker's `ALLOC_CPU` (which only demonstrates a live shortage from existing DaemonSets rather than a request above single-node capacity).

### Cleanup

Remove this run's kind cluster and private directory. Cleanup checks the run directory, Docker daemon ID, and every live container ID against `nodes`, and passes only `LCLAB_CREATED` (set by Setup only after `kind create` succeeded) to `kind delete cluster`. Copied alone into a fresh terminal or after a refused initial Setup (missing prerequisite, name clash, or failed create before `LCLAB_CREATED` is set), both Cleanup and its delete line refuse immediately and touch nothing. After a refused repeat Setup in the same shell, `LCLAB_CREATED` remains set for the earlier lesson run so Cleanup can remove it.

```bash
lclab_cleanup() {
  local clusters daemon recorded extra expected live id
  [[ -n ${LCLAB_CREATED:-} && ${LCLAB_DIR:-} =~ ^/tmp/cka-lclab\.[[:alnum:]]{8}$ &&
     -d $LCLAB_DIR && ! -L $LCLAB_DIR && -n ${LCLAB_DOCKER_ID:-} ]] || {
    echo 'This session has no confirmed run cluster. Recover the run before retrying Cleanup.' >&2
    return 1
  }
  expected=$(printf 'cka-lclab-%s' "${LCLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return
  [[ $LCLAB_CREATED == "$expected" ]] || { echo 'The cluster name does not match the run directory.' >&2; return 1; }
  if ! recorded=$(<"${LCLAB_DIR:?run the Setup block first}/docker-id") || [[ -z $recorded || $recorded != "$LCLAB_DOCKER_ID" ]]; then echo "Daemon record $LCLAB_DIR/docker-id is missing or mismatches." >&2; return 1; fi
  if ! daemon=$(docker info --format '{{.ID}}') || [[ $daemon != "$recorded" ]]; then echo "Switch Docker back to daemon $recorded and retry Cleanup." >&2; return 1; fi
  live=$(docker ps -aq --no-trunc --filter "label=io.x-k8s.kind.cluster=$LCLAB_CREATED") || { echo "Cannot list Docker containers. Kept $LCLAB_DIR." >&2; return 1; }
  if [[ -n $live ]]; then
    [[ -s ${LCLAB_DIR:?run the Setup block first}/nodes ]] || { echo "Missing container ID record $LCLAB_DIR/nodes. Refusing to delete." >&2; return 1; }
    while IFS= read -r id; do
      [[ $id =~ ^[0-9a-f]{64}$ ]] && grep -Fxq -- "$id" "$LCLAB_DIR/nodes" || { echo "Unexpected container $id (not in $LCLAB_DIR/nodes). Refusing to delete." >&2; return 1; }
    done <<<"$live"
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "${LCLAB_CREATED:?this lesson created no cluster}" --kubeconfig "${LCLAB_DIR:?run the Setup block first}/kubeconfig" || return
  fi
  live=$(docker ps -aq --no-trunc --filter "label=io.x-k8s.kind.cluster=$LCLAB_CREATED") && [[ -z $live ]] || { echo "Containers remain for $LCLAB_CREATED. Retry Cleanup." >&2; return 1; }
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) && ! grep -qx -- "$LCLAB_CREATED" <<<"$clusters" || { echo "kind still lists $LCLAB_CREATED. Retry Cleanup." >&2; return 1; }
  rm -rf -- "${LCLAB_DIR:?run the Setup block first}/cache" && rm -f -- "${LCLAB_DIR:?run the Setup block first}/kubeconfig" "${LCLAB_DIR:?run the Setup block first}/kubeconfig.lock" "${LCLAB_DIR:?run the Setup block first}/nodes" || return
  extra=$(find "$LCLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) && [[ -z $extra ]] || { echo "Move unrelated files out of $LCLAB_DIR and retry Cleanup." >&2; return 1; }
  rm -f -- "${LCLAB_DIR:?run the Setup block first}/docker-id" && rmdir -- "${LCLAB_DIR:?run the Setup block first}" || { printf '%s\n' "$recorded" > "${LCLAB_DIR:?run the Setup block first}/docker-id"; return 1; }
  printf 'Removed kind cluster %s and %s.\n' "$LCLAB_CREATED" "$LCLAB_DIR"
  unset LCLAB_DIR LCLAB_CLUSTER LCLAB_CREATED LCLAB_READY LCLAB_DOCKER_ID \
    LCLAB_NGINX LCLAB_BUSYBOX LCLAB_WORKER1 LCLAB_WORKER2 \
    LCLAB_BATCH_CPU LCLAB_CRIT_CPU LCLAB_DRAIN_NODE LCLAB_GRACEFUL_UID
  unset -f lclab lclab_must_fail lclab_cleanup
}
lclab_cleanup
```

Expect kind to report deleting `cka-lclab-<suffix>`, followed by `Removed kind cluster ...`. If Cleanup stops, fix the reported cause and run Cleanup again. If kind reports `failed to update kubeconfig`, remove only `$LCLAB_DIR/kubeconfig` and `$LCLAB_DIR/kubeconfig.lock` and rerun Cleanup.

If you lose the Bash session, recover `LCLAB_DIR` and `LCLAB_CLUSTER` from the lines Setup printed (or list `/tmp/cka-lclab.*` and derive `cka-lclab-` plus the lowercase suffix). Read the recorded daemon ID with `LCLAB_DOCKER_ID=$(<"$LCLAB_DIR/docker-id")`—never from whatever daemon Docker points to now. Do this only for a directory and cluster you recognize from this run, and leave any name clash or directory without `docker-id` alone. Confirm `docker info --format '{{.ID}}'` matches `$LCLAB_DOCKER_ID` and inspect `docker ps -aq --no-trunc --filter "label=io.x-k8s.kind.cluster=$LCLAB_CLUSTER"`. If `$LCLAB_DIR/nodes` already records those container IDs (or zero containers remain and `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` confirms `$LCLAB_CLUSTER` is absent), set `LCLAB_CREATED="$LCLAB_CLUSTER"` and run the Cleanup block above. If containers remain without `$LCLAB_DIR/nodes`, compare them with the creation log, never adopt a collision, and only for a confirmed partial run write their verified full 64-character container IDs into `$LCLAB_DIR/nodes` (one per line) before setting `LCLAB_CREATED="$LCLAB_CLUSTER"` and running Cleanup.

### Frozen Diagnostic Cards

For each statement, commit to true or false before opening its explanation, then name the responsible component and your first inspection step.

**Card A — True or false?** Lowering a Pod's memory request fixes a `Pending` Pod whose `FailedScheduling` event reports insufficient CPU and an untolerated taint.

<details>
<summary>Check Card A</summary>

**False. Responsible component:** `kube-scheduler` (Filter). Changing memory removes neither the CPU deficit nor the untolerated taint. **First inspection:** Run `kubectl describe pod POD_NAME` and compare CPU requests and tolerations with the candidate nodes' allocatable CPU and taints.

</details>

**Card B — True or false?** A high-priority `Pending` Pod preempts lower-priority Pods on every node in the cluster.

<details>
<summary>Check Card B</summary>

**False. Responsible component:** `kube-scheduler` (`DefaultPreemption` in `PostFilter`). Preemption chooses a single candidate node where removing lower-priority Pods makes the incoming Pod feasible, ranking candidates by fewest PDB violations and lowest victim priority. **First inspection:** Check `status.nominatedNodeName`, `FailedScheduling` events, and `Preempted` events.

</details>

**Card C — True or false?** A PDB with `minAvailable` equal to the replica count stops a node crash or kubelet eviction from removing a Pod.

<details>
<summary>Check Card C</summary>

**False. Responsible component:** Node failure (involuntary) or `kubelet` Eviction Manager (which ignores PDBs for both soft and hard thresholds). The lost Pod still counts against the PDB budget and can block a subsequent voluntary `kubectl drain`. **First inspection:** Inspect node conditions (`kubectl describe node NODE_NAME`), `kubectl get pdb`, and controller replacement Pods.

</details>

**Card D — True or false?** Under `MemoryPressure`, the kubelet always evicts every `BestEffort` Pod before any `Burstable` Pod.

<details>
<summary>Check Card D</summary>

**False. Responsible component:** `kubelet` Eviction Manager (`rankMemoryPressure`). Among Pods exceeding their memory requests, the kubelet sorts by **Pod priority** before byte excess, so a lower-priority `Burstable` Pod over its request can be evicted before a higher-priority `BestEffort` Pod. **First inspection:** Compare each candidate Pod's memory working set against its request and check `.spec.priority`.

</details>

### Success Criteria

- [ ] Diagnose Pending scheduler filter failures by comparing pod requests, taints, affinity, and events (and distinguish `PodScheduled=False` from `PodScheduled=True` image pulls).
- [ ] Design PriorityClass preemption behavior that protects critical workloads while limiting disruption (`preemptionPolicy: Never` vs. `PreemptLowerPriority`).
- [ ] Evaluate QoS eviction risk from container-level and Pod-level (`spec.resources`) requests, limits, `oom_score_adj`, and node pressure.
- [ ] Debug kubelet node-pressure eviction using signals, conditions, taints, priority-aware ranking, and replacement behavior.
- [ ] Implement graceful termination (`preStop` + `terminationGracePeriodSeconds`) and PodDisruptionBudget rules for drains, preemption, and shutdown.

## Sources

- [Kubernetes Scheduler](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/) — overview, Filter/Score/Bind phases, and random tie-breaking.
- [Scheduling Framework](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/) — scheduling cycle, binding cycle, and extension points (`Filter`, `PostFilter`, `Score`, `NormalizeScore`, `Reserve`, `Permit`, `PreBind`, `Bind`).
- [Scheduler Configuration](https://v1-37.docs.kubernetes.io/docs/reference/scheduling/config/), [KubeSchedulerConfiguration API (`v1`)](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kube-scheduler-config.v1/), and [`KubeSchedulerProfile` source (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kube-scheduler/config/v1/types.go) — default plugins, `NodeResourcesFitArgs` (`scoringStrategy.type`), `VolumeBindingArgs.shape`, and `profiles[].pluginConfig`.
- [Scheduler Performance Tuning](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduler-perf-tuning/) — `percentageOfNodesToScore` linear formula, 5% floor, and 100-node minimum.
- [Assigning Pods to Nodes](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/) — `nodeSelector`, `nodeAffinity`, inter-Pod affinity, `spec.nodeName`, and `nominatedNodeName`.
- [Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/), [`TaintToleration` plugin (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/tainttoleration/taint_toleration.go), and [`NodeUnschedulable` plugin (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/nodeunschedulable/node_unschedulable.go#L141-L161) — dedicated nodes pattern, taint-based evictions, condition taints, `unschedulable` toleration exception, and `PreferNoSchedule` scoring.
- [Pod Priority and Preemption](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/), [Guaranteed Scheduling For Critical Add-On Pods](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/guaranteed-scheduling-critical-addon-pods/), [PriorityClass API Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/priority-class-v1/), [kubeadm proxy manifest (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/proxy/manifests.go), [`preemption.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/preemption/preemption.go#L337-L399), [`utils.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/util/utils.go#L63-L84), and [`executor.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/preemption/executor.go) — PriorityClass limits, built-in system classes, `preemptionPolicy`, candidate tie-break order (PDB violations, adjusted priority sum, and top-priority victim start times), `Preempted` events, and PDB/QoS interactions.
- [Pod Quality of Service Classes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/), [Resource Management for Pods and Containers](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/), [`qos.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/helper/qos/qos.go#L38-L122), and [`IsPodLevelResourcesSet` (`v0.37.0`)](https://github.com/kubernetes/component-helpers/blob/v0.37.0/resource/helpers.go#L83-L104) — container-level and Pod-level (`spec.resources`) QoS computation, zero-quantity `BestEffort` handling, empty `spec.resources` fallback, limit-to-request defaulting, and cgroup v2 Memory QoS.
- [Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/), [KubeletConfiguration API (`v1beta1`)](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/), [`helpers.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go), [`eviction_manager.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/eviction_manager.go), [`pod_workers.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/pod_workers.go#L1009-L1039), [`kuberuntime_container.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go#L889-L915), and [`policy.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/qos/policy.go) — signals, default hard thresholds, `mergeDefaultEvictionSettings`, `evictionSoftGracePeriod`, `evictionPressureTransitionPeriod`, soft/hard grace floors, priority-aware eviction ranking (including `rankDiskPressureFunc` for disk and inodes vs. `rankPIDPressure`), and `oom_score_adj`.
- [Pods](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement), [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/), [Termination of Pods](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/), [Container Lifecycle Hooks](https://v1-37.docs.kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/), and [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — in-place `spec.tolerations` additions, `Pending` phase vs. `PodScheduled`, concurrent EndpointSlice `terminating`/`serving`/`ready` updates, `preStop` 2-second extension, and sidecar shutdown order.
- [Disruptions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/), [Specifying a Disruption Budget for your Application](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/configure-pdb/), [Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/), [Nodes](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/nodes/#manual-node-administration), [`kubectl drain`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_drain/), [`drain.go` (`v0.37.0`)](https://github.com/kubernetes/kubectl/blob/v0.37.0/pkg/drain/drain.go#L185-L205), [`kubectl delete`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_delete/), and [`eviction.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/pod/storage/eviction.go) — voluntary vs. involuntary disruptions, cross-namespace `drain` selection, PDB vs. Deployment rollouts, `unhealthyPodEvictionPolicy`, `DisruptionTarget` conditions, and Eviction API refusal text.
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) and [kind configuration — Nodes](https://kind.sigs.k8s.io/docs/user/configuration/#nodes) — pinned `kindest/node:v1.37.0` digest and two-worker cluster configuration.

## Next Module

Continue to [Module 2.9: Autoscaling (HPA, VPA, Cluster)](/k8s/cka/part2-workloads-scheduling/module-2.9-autoscaling/) to learn how Kubernetes automatically adjusts resources based on demand and how autoscaling decisions interact with scheduling pressure.
