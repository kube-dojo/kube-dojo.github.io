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
    C -- Yes --> E["PHASE 2: SCORE<br/>Score each feasible node, normalize,<br/>and sum weighted plugin scores<br/>Factors: resource balance, LeastAllocated,<br/>PreferNoSchedule taints, soft affinity, image locality"]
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
│                              │  normalize, sum weighted scores  │   │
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
| `NodeUnschedulable` | Is `spec.unschedulable` false on the node (not cordoned)? |
| `NodePorts` | Are the Pod's requested `hostPort` values available on the node? |
| `VolumeBinding` | Can the node satisfy required PersistentVolume topology and binding rules? |
| `PodTopologySpread` | Does placing the Pod keep `maxSkew` valid for constraints with `whenUnsatisfiable: DoNotSchedule`? |
| `InterPodAffinity` | Does placement satisfy required inter-Pod affinity and anti-affinity rules? |

**Allocatable resources** are the node's total capacity minus reservations for the operating system, Kubernetes daemons, and eviction thresholds. `NodeResourcesFit` compares a Pod's **requests** against remaining unallocated requests on each node, not against live CPU or memory usage ([How Pods with resource requests are scheduled](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-requests-are-scheduled)). An idle node whose allocatable CPU is already reserved by existing Pod requests still rejects a new CPU-heavy Pod.

When zero nodes survive Filter, the scheduler records a `FailedScheduling` event and sets the Pod's `PodScheduled` condition to `False` with reason `Unschedulable` ([Pod conditions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-conditions)):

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

Score plugins run only when at least one node passes Filter ([Score](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#scoring)). Each plugin scores the feasible nodes, `NormalizeScore` scales each plugin's scores into the standard integer range, and the scheduler sums the weighted scores to pick the winner ([NormalizeScore](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#normalize-scoring)).

Key default Score plugins include ([Scheduling plugins](https://v1-37.docs.kubernetes.io/docs/reference/scheduling/config/#scheduling-plugins)):

| Score Plugin | What It Favors |
|---|---|
| `NodeResourcesFit` | By default uses `LeastAllocated`, favoring nodes with the most unallocated capacity; also supports `MostAllocated` and `RequestedToCapacityRatio` |
| `NodeResourcesBalancedAllocation` | Nodes where CPU and memory allocation fractions would stay more balanced after placing the Pod |
| `ImageLocality` | Nodes that already hold the container images the Pod runs |
| `NodeAffinity` | Nodes matching `preferredDuringSchedulingIgnoredDuringExecution` node affinity terms |
| `InterPodAffinity` | Nodes matching preferred inter-Pod affinity and anti-affinity terms |
| `TaintToleration` | Nodes with fewer untolerated `PreferNoSchedule` taints ([`taint_toleration.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/tainttoleration/taint_toleration.go)) |
| `PodTopologySpread` | Nodes that reduce skew for topology spread constraints |
| `VolumeBinding` | With `StorageCapacityScoring` (beta and enabled by default in Kubernetes {{exam-version cka}}), prioritizes the smallest PersistentVolumes that fit ([Capacity scoring](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#scoring-capacity)) |

You configure `NodeResourcesFit` scoring strategies inside `profiles[].pluginConfig` of `KubeSchedulerConfiguration` (`kubescheduler.config.k8s.io/v1`), using `scoringStrategy.type` set to `LeastAllocated`, `MostAllocated`, or `RequestedToCapacityRatio` ([Scheduler Configuration](https://v1-37.docs.kubernetes.io/docs/reference/scheduling/config/#scheduling-plugins), [`KubeSchedulerProfile`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kube-scheduler/config/v1/types.go)).

If two or more feasible nodes tie for the highest total score, `kube-scheduler` picks one of them at random ([Node selection in kube-scheduler](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/#kube-scheduler-implementation)). Do not rely on scoring to force exact placement.

To pin a Pod to a dedicated node or node group, know the difference between **taints/tolerations** and **node selection**:

- A **taint** on a node repels Pods that lack a matching **toleration** ([Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#concepts)).
- A **toleration** alone only *permits* the Pod to land on the tainted node; the scheduler may still place the Pod on any ordinary untainted node.
- To restrict a workload to dedicated tainted nodes, combine the taint and toleration with a `nodeSelector` or required `nodeAffinity` matching a label on those nodes ([Dedicated Nodes](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#example-use-cases)).

### Reserve, Permit, and Bind

After Score picks the winning node, the **Reserve** phase updates stateful plugins (such as `VolumeBinding`) so concurrent scheduling cycles do not double-book the same resource ([Reserve](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#reserve)). **Permit** plugins can approve, deny, or delay binding ([Permit](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#permit)). **PreBind** runs any required setup such as provisioning or attaching a volume, and **Bind** (`DefaultBinder`) writes the node binding to the API server ([Bind](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#bind)). Once bound, the kubelet on that node detects the Pod, pulls images, mounts volumes, and starts containers.

## Priority, Preemption, and Disruption Tradeoffs

A **PriorityClass** is a cluster-scoped (non-namespaced) object that maps a name to a 32-bit integer priority value ([PriorityClass](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#priorityclass)). Higher integers mean higher priority. User-defined PriorityClasses accept values from `-2147483648` to `1000000000` inclusive; names cannot start with `system-`.

Kubernetes ships with two built-in PriorityClasses reserved for critical control-plane and node components ([PriorityClass](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#priorityclass)):

| Built-In PriorityClass | Value | Purpose |
|---|---|---|
| `system-cluster-critical` | `2000000000` | Cluster-essential components such as CoreDNS and kube-proxy |
| `system-node-critical` | `2000001000` | Node-essential components such as kubelet static Pods |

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

Preemption runs in the **PostFilter** extension point (`DefaultPreemption`) only after Filter finds zero feasible nodes ([PostFilter](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#post-filter), [Preemption](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#preemption)).

```mermaid
sequenceDiagram
    participant S as kube-scheduler (DefaultPreemption)
    participant N as Candidate Nodes
    participant A as API Server
    Note over S: High-priority Pod P (priority=1000000) fails Filter
    S->>N: 1. Test: "If all Pods with priority < P left this node, would P fit?"
    S->>N: 2. Minimize victims on each viable node and count PDB violations
    S->>N: 3. Pick node: fewest PDB violations -> lowest max victim priority<br/>-> lowest priority sum -> fewest victims -> latest start time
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
│     and count how many PodDisruptionBudgets would be violated        │
│       │                                                              │
│       ▼                                                              │
│  3. Choose one node using the ordered tie-breakers:                  │
│     (a) fewest PDB violations                                        │
│     (b) lowest highest-priority victim                               │
│     (c) lowest sum of victim priorities                              │
│     (d) fewest victim Pods                                           │
│     (e) most recently started victims                                │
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

When multiple nodes could host the pending Pod after preemption, `DefaultPreemption` ranks candidate nodes in this exact order ([`pickOneNodeForPreemption`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/preemption/preemption.go)):

1. Fewest violated PodDisruptionBudgets.
2. Lowest highest-priority victim on the node.
3. Lowest sum of victim priorities.
4. Fewest victim Pods.
5. Most recently started victims (latest earliest start time).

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

| QoS Class | Container-Level Criteria (when `spec.resources` is unset) | Pod-Level Criteria (when `spec.resources` is set) |
|---|---|---|
| **Guaranteed** | Every container (including `initContainers`) sets positive CPU and memory requests and limits with `request == limit` for both | `spec.resources` sets positive CPU and memory requests and limits with `request == limit` for both |
| **Burstable** | Not Guaranteed, and at least one container sets a CPU or memory request or limit | Not Guaranteed, and `spec.resources` sets a CPU or memory request or limit |
| **BestEffort** | No container sets any CPU or memory request or limit | `spec.resources` sets no CPU or memory request or limit |

Two details in Kubernetes {{exam-version cka}} frequently catch CKA candidates off guard:

1. **Pod-level resources (`spec.resources`):** Pod-level resource specification graduated to beta and enabled by default in Kubernetes 1.34 ([Pod-level resource specification](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#pod-level-resource-specification), [Guaranteed criteria](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/#guaranteed), [`ComputePodQOS`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/helper/qos/qos.go)). When a Pod sets equal positive CPU and memory requests and limits in `spec.resources`, Kubernetes assigns `Guaranteed` even if an individual sidecar or app container omits resource fields. When `spec.resources` is omitted, every container—including every init container—must meet the equality rule, or the Pod drops to `Burstable`. <!-- exam-version-literal: historical 1.34 -->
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

You can inspect any Pod's computed QoS class without changing the cluster:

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

While `kube-scheduler` places pending Pods, the **kubelet** protects a node that is already running workloads ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)). The kubelet monitors node-local **eviction signals** every `housekeeping-interval` (default `10s`) and proactively terminates Pods when available resources fall below configured thresholds ([Eviction monitoring interval](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#eviction-monitoring-interval)).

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

Notice an important configuration trap: the default hard thresholds apply only when you leave `evictionHard` unset. If you override a single threshold in `KubeletConfiguration` without setting `MergeDefaultEvictionSettings: true`, all other hard thresholds drop to `0` unless you specify them too ([Hard eviction thresholds](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#hard-eviction-thresholds)).

### Soft vs. Hard Thresholds and Grace Periods

- **Hard eviction thresholds** (`evictionHard`) have no grace period. As soon as the threshold is crossed, the kubelet terminates evicted Pods immediately with a `0s` grace period ([Hard eviction thresholds](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#hard-eviction-thresholds)).
- **Soft eviction thresholds** (`evictionSoft`) require an `evictionSoftGracePeriod` specifying how long pressure must stay below the threshold before eviction begins ([Soft eviction thresholds](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#soft-eviction-thresholds)).
- **No guaranteed shutdown window on soft eviction:** Once a soft threshold's duration expires and eviction starts, the kubelet caps Pod termination at the lesser of `evictionMaxPodGracePeriod` and the Pod's `terminationGracePeriodSeconds` ([`eviction_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/eviction_manager.go)). If `evictionMaxPodGracePeriod` is not configured, the kubelet kills the Pod immediately (`0s`).
- **PDBs are never honored during node-pressure eviction:** Neither soft nor hard kubelet eviction respects a `PodDisruptionBudget` ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)).

### How the Kubelet Ranks Pods for Eviction

Before evicting Pods under `DiskPressure`, the kubelet first tries to reclaim node-level disk space by garbage-collecting dead containers and unused images ([Reclaiming node level resources](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#reclaim-node-resources)). If pressure persists, the kubelet selects Pods to evict.

**The kubelet does not rank Pods directly by QoS class** ([Pod selection for kubelet eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#pod-selection-for-kubelet-eviction), [`helpers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go)):

- **Under memory pressure (`rankMemoryPressure`):** The kubelet sorts candidate Pods by:
  1. Whether memory usage exceeds the Pod's memory request (Pods exceeding requests are evicted first; BestEffort Pods have a `0` request, so any positive memory usage exceeds `0`).
  2. **Pod priority** (lowest priority first).
  3. **Memory usage minus memory request** in bytes (largest byte excess first — a byte difference, not a percentage ratio).
- **Under disk pressure (`rankDiskPressureFunc`):** The kubelet sorts by whether ephemeral-storage usage exceeds request, then **Pod priority**, then disk usage minus request according to the node's filesystem layout. QoS class does not apply to `ephemeral-storage`.
- **Under inode or PID pressure (`rankPIDPressure`):** Because inodes and PIDs have no Pod requests, the kubelet sorts by **Pod priority** first, then by usage count.

That ranking produces a critical exam consequence: **under memory pressure, a low-priority Burstable Pod exceeding its memory request can be evicted before a higher-priority BestEffort Pod**, because both exceed their requests and Pod priority breaks the tie before byte excess is compared. Guaranteed Pods and Burstable Pods staying within their requests are evicted last (ordered by lowest priority first), typically only if system daemons consume more memory than reserved via `systemReserved` or `kubeReserved`.

```mermaid
flowchart TD
    Detect["Kubelet observes signal below threshold"] --> Kind{"Hard or soft threshold?"}
    Kind -- "Hard" --> Zero["0s grace period (immediate kill)<br/>PDB ignored"]
    Kind -- "Soft" --> Hold{"Held for evictionSoftGracePeriod?"}
    Hold -- "No" --> Wait["Wait (node condition still reported)"]
    Hold -- "Yes" --> SoftGrace["Grace = min(evictionMaxPodGracePeriod,<br/>pod terminationGracePeriodSeconds)<br/>0s if evictionMaxPodGracePeriod unset; PDB ignored"]
    Zero --> Reclaim["For DiskPressure: reclaim dead containers & unused images first"]
    SoftGrace --> Reclaim
    Reclaim --> Rank["Rank Pods for eviction<br/>Memory/Disk: 1. Usage > request  2. Lowest Priority  3. Largest (usage - request) bytes<br/>PID/Inodes: 1. Lowest Priority  2. Highest usage"]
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
│    Hard ──► 0s grace period (immediate), PDB ignored                 │
│    Soft ──► Must hold for evictionSoftGracePeriod; then grace =      │
│             min(evictionMaxPodGracePeriod, pod grace) [0s if unset], │
│             PDB ignored                                              │
│       │                                                              │
│       ▼                                                              │
│  (DiskPressure only) Reclaim dead containers and unused images first │
│       │                                                              │
│       ▼                                                              │
│  Rank candidate Pods (NOT directly by QoS class):                    │
│   - Memory / Disk:                                                   │
│       1. Usage exceeds request (BestEffort has 0 request)            │
│       2. Lowest Pod Priority                                         │
│       3. Largest (usage - request) in bytes                          │
│   - PID / Inodes (no requests):                                      │
│       1. Lowest Pod Priority                                         │
│       2. Highest usage                                               │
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
| **Burstable** | Between `2` and `999` (`1000 - (1000 * memoryRequestBytes) / machineMemoryCapacityBytes`, clamped to `[3, 999]` in `v1.37.0` kubelet code) | Higher memory request yields a lower score |
| **BestEffort** | `1000` | Most likely to be OOM-killed |

When a container is OOM-killed, the kubelet may restart that container in place according to `spec.restartPolicy` (for example `OOMKilled`, exit code 137). When a Pod is **evicted** by the kubelet, the entire Pod moves to phase `Failed` with reason `Evicted` and condition `DisruptionTarget` (`TerminationByKubelet`); a controller such as a Deployment creates a brand-new replacement Pod, whereas a standalone Pod is never recreated ([Pod disruption conditions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/#pod-disruption-conditions)).

### Node Conditions and Automatic Taints

Whenever a hard or soft threshold is crossed (even during a soft grace period), the kubelet sets a **Node condition**, and the node controller translates that condition into a `NoSchedule` taint so the scheduler protects the node ([Node conditions](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-conditions), [Taint Nodes by Condition](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#taint-nodes-by-condition)):

| Node Condition | Eviction Signals | Automatic `NoSchedule` Taint | Scheduling Effect |
|---|---|---|---|
| `MemoryPressure` | `memory.available` | `node.kubernetes.io/memory-pressure` | Control plane automatically adds this toleration to Guaranteed and Burstable Pods, so new **BestEffort** Pods are blocked |
| `DiskPressure` | `nodefs.*`, `imagefs.*`, `containerfs.*` | `node.kubernetes.io/disk-pressure` | New Pods without an explicit toleration are blocked (DaemonSets automatically tolerate it) |
| `PIDPressure` | `pid.available` | `node.kubernetes.io/pid-pressure` | New Pods without an explicit toleration are blocked (DaemonSets automatically tolerate it) |

To prevent conditions from flapping rapidly on soft thresholds, `eviction-pressure-transition-period` defaults to `5m` ([Node condition oscillation](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-condition-oscillation)).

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
        A->>E: Update EndpointSlice: terminating=true, ready=false (serving tracks Ready)
        Note over E: Proxies drop terminating endpoints unless ALL endpoints are terminating
    and Concurrent node-local shutdown (grace countdown already running)
        A->>K: Kubelet starts local Pod shutdown immediately
        K->>C: 2. Run PreStop hook synchronously (if defined and grace > 0)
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
│    ready=false (serving tracks Ready)        synchronously (if set   │
│  - Endpoint is NOT removed immediately       and grace > 0; one 2s   │
│  - Proxies ignore terminating endpoints      extension if PreStop    │
│    unless ALL endpoints are terminating      outlives grace)         │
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

1. **EndpointSlice updates do not gate container shutdown:** As soon as `deletionTimestamp` is set, the kubelet begins `PreStop` and `TERM` in parallel with EndpointSlice updates ([Pod Termination Flow](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/#pod-termination-flow)). During termination, the Pod's endpoint remains in the `EndpointSlice` with `terminating: true` and `ready: false`, while `serving` still mirrors Pod readiness ([EndpointSlice conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#terminating)). Service proxies normally stop sending new connections to terminating endpoints, **except** when all available endpoints are terminating, in which case proxies may continue routing to `serving` + `terminating` endpoints. Because proxy updates propagate asynchronously across nodes, an application that closes its listening socket the instant `TERM` arrives can reject in-flight requests.
2. **PreStop shares the grace period:** A `preStop` hook (`exec`, `httpGet`, or `sleep`) runs synchronously before `TERM` is sent, and its execution time comes out of `terminationGracePeriodSeconds` ([Container hooks](https://v1-37.docs.kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/#container-hooks), [Hook handler execution](https://v1-37.docs.kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/#hook-handler-execution)). If `terminationGracePeriodSeconds` is `30` and `preStop` sleeps `25` seconds, the container gets only about `5` seconds after `TERM` before `SIGKILL`. If `preStop` is still running when the grace period expires, the kubelet requests a one-off **2-second** extension before sending `SIGKILL` ([Pod Termination Flow](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/#pod-termination-flow)). Setting `terminationGracePeriodSeconds: 0` skips `preStop`.
3. **Sidecar shutdown order:** Native sidecar containers (`initContainers` with `restartPolicy: Always`) receive `TERM` only after all regular containers have exited, in the reverse order they appear in the Pod spec ([Pod shutdown and sidecar containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/#termination-with-sidecars)).
4. **Forced deletion risk:** Passing `--force --grace-period=0` to `kubectl delete pod` removes the Pod object from the API server immediately without waiting for kubelet confirmation that processes on the node have stopped ([Forced Pod termination](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/#pod-termination-forced)).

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

Previewing a drain before mutating a node uses `--dry-run=client` ([`kubectl drain`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_drain/#options)):

```bash
# Preview which Pods a drain would evict without cordoning NODE_NAME or deleting emptyDir data.
kubectl drain NODE_NAME --ignore-daemonsets --delete-emptydir-data --timeout=300s --dry-run=client
```

Remember that `kubectl drain` refuses to proceed if the target node hosts DaemonSet Pods (unless `--ignore-daemonsets` is passed), Pods using `emptyDir` (unless `--delete-emptydir-data` is passed), or standalone Pods not managed by a controller (unless `--force` is passed or `--pod-selector` excludes them) ([`kubectl drain` Synopsis](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_drain/#synopsis)).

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
5. **Switch to kubelet diagnostics for `Evicted` Pods:** If a Pod shows phase `Failed` with reason `Evicted` (and `DisruptionTarget` reason `TerminationByKubelet`), the Pod was already running and the kubelet evicted it under node pressure. Inspect `kubectl describe node NODE_NAME` for `MemoryPressure`, `DiskPressure`, or `PIDPressure`, then compare the Pod's resource usage against its requests and check its `priority`. Remember that under memory pressure, a lower-priority Burstable Pod over its request can be evicted before a higher-priority BestEffort Pod.
6. **Check PDB status when a drain hangs:** Run `kubectl get pdb` and check `ALLOWED DISRUPTIONS`. Zero allowed disruptions means the PDB is blocking eviction—either because `minAvailable` equals the replica count, because another replica is already unavailable (from a crash or rolling update), or because `IfHealthyBudget` is holding an unhealthy Pod. Confirm the PDB `selector` matches the intended Pods and that no second PDB overlaps the same Pods.
7. **Trace rollout drops through EndpointSlices and `PreStop`:** If requests fail during rollouts or drains even with a valid PDB, check whether the container exits immediately on `TERM` before EndpointSlice updates (`terminating: true`, `ready: false`) reach every proxy, or whether a long `preStop` hook is eating the `terminationGracePeriodSeconds` budget and forcing `SIGKILL`.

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
| `kubectl drain` hangs or times out | `kubectl get pdb` and `kubectl describe pdb PDB_NAME` | Eviction API & PDB controller | Check `ALLOWED DISRUPTIONS`, wait for unhealthy replicas, scale up, adjust PDB, or inspect `unhealthyPodEvictionPolicy` |
| Dropped requests during rollout or drain | Pod `lifecycle.preStop`, `terminationGracePeriodSeconds`, and `EndpointSlice` | `kubelet` & EndpointSlice controller | Add a short `preStop` delay for proxy propagation and size `terminationGracePeriodSeconds` for full app drain |

## Did You Know?

1. **Scheduler node sampling (`percentageOfNodesToScore`):** On large clusters, `kube-scheduler` does not score every node; by default it calculates a linear threshold yielding `50%` at `100` nodes and `10%` at `5000` nodes, with a `5%` lower bound and a hardcoded minimum of `100` feasible nodes ([Default threshold](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduler-perf-tuning/#default-threshold), [Tuning percentageOfNodesToScore](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduler-perf-tuning/#tuning-percentageofnodestoscore)).
2. **`nominatedNodeName` is not a binding:** A preempting Pod records `status.nominatedNodeName` while victims terminate, yet the scheduler may still bind the Pod to another node that frees up sooner or clear the nomination if a higher-priority Pod arrives ([User exposed information](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#user-exposed-information)).
3. **Kubelet eviction and Linux OOM kills use different criteria:** Kubelet memory eviction ranks Pods by request excess, Pod priority, and byte excess above request ([`rankMemoryPressure`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go)), whereas the Linux OOM killer scores containers using QoS-derived `oom_score_adj` (`-997`, `2..999`, `1000`) plus memory usage percentage ([Node out of memory behavior](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-out-of-memory-behavior)).
4. **Pod `DisruptionTarget` conditions pinpoint who terminated a Pod:** Since Kubernetes 1.31 (stable), Pods terminated by disruption carry a `DisruptionTarget` condition whose `reason` distinguishes `PreemptionByScheduler`, `TerminationByKubelet`, `EvictionByEvictionAPI`, `DeletionByTaintManager`, and `DeletionByPodGC` ([Pod disruption conditions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/#pod-disruption-conditions)). <!-- exam-version-literal: historical 1.31 -->

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---|---|---|
| Treating every `Pending` Pod as a scheduler failure | Both unscheduled Pods and image-pulling Pods report phase `Pending` | Check `PodScheduled` condition first; `True` means scheduling already succeeded |
| Adding only a toleration to target a dedicated node | A toleration sounds like an attraction rule, but it only permits scheduling | Combine taint + toleration with `nodeSelector` or required `nodeAffinity` |
| Assuming QoS class alone sets kubelet eviction order | QoS correlates with memory risk, so people ignore Pod priority | Remember the kubelet order: exceeds request, then Pod priority, then byte excess |
| Expecting a PDB to protect against kubelet eviction or Deployment rollouts | "Disruption budget" sounds universal | Know that PDBs govern Eviction API calls; Deployment rollouts use `strategy.rollingUpdate.maxUnavailable` and kubelet eviction ignores PDBs |
| Relying on `evictionSoftGracePeriod` as a container shutdown window | Both settings contain "grace period" | `evictionSoftGracePeriod` delays eviction start; shutdown uses `min(evictionMaxPodGracePeriod, pod grace)` and is `0s` if `evictionMaxPodGracePeriod` is unset |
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

`kubectl drain` cordons the node and blocks on eviction because the PDB reports `disruptionsAllowed: 0` and the Eviction API refuses to drop healthy replicas below `3`. To let maintenance proceed safely, scale up before draining or adjust the PDB (for example `minAvailable: 2` or `maxUnavailable: 1`). By contrast, a Deployment rolling update is **not** blocked by the PDB; it follows `spec.strategy.rollingUpdate.maxUnavailable`, although Pods made unavailable by the rollout still count against the PDB for concurrent drains.

</details>

<details>
<summary>6. A Pod has <code>terminationGracePeriodSeconds: 30</code> and a <code>preStop</code> hook that sleeps 25 seconds. What happens after deletion starts, and why might requests still drop even if the app catches <code>SIGTERM</code>?</summary>

The 30-second countdown begins when `deletionTimestamp` is set, so `preStop` uses 25 seconds and leaves the container only about 5 seconds after `TERM` before `SIGKILL`. In addition, EndpointSlice updates (`terminating: true`, `ready: false`) run concurrently with kubelet shutdown rather than blocking it, so if the application stops listening before proxies finish updating (or before `preStop` finishes draining), in-flight requests can be dropped.

</details>

<details>
<summary>7. A node is configured with a soft memory eviction threshold (<code>evictionSoftGracePeriod: 90s</code>) and no <code>evictionMaxPodGracePeriod</code>. A Pod on that node has <code>terminationGracePeriodSeconds: 60</code> and a PDB with <code>minAvailable: 2</code>. What happens if memory stays below the threshold for 95 seconds?</summary>

Once pressure holds past the 90-second soft threshold grace period, the kubelet evicts the Pod **immediately (`0s`)** and **ignores the PDB**. The 90-second setting only delays the start of eviction; without `evictionMaxPodGracePeriod` configured, the kubelet gives the evicted Pod zero shutdown grace.

</details>

## Hands-On Exercise

The repository's hosted **Lab proofs on kind** job runs every Bash block below, in page order, on a private two-worker Kubernetes `v1.37.0` kind cluster. Run the exercise in one Bash session so helper functions and variables stay available from Setup through Cleanup.

### Setup

You need Docker with a running daemon on a cgroup v2 host, [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), `jq`, and a `kubectl` client from 1.36 to 1.38 (within one minor of the Kubernetes 1.37 node image). Setup checks every tool before it creates a directory or sets any run variable. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

Setup creates a private directory under `/tmp` with `mktemp -d`, derives a unique cluster name from that directory's suffix, writes the Docker daemon ID to `docker-id`, and boots a [two-worker kind cluster](https://kind.sigs.k8s.io/docs/user/configuration/#nodes) (`control-plane`, `worker`, `worker`) using the digest-pinned `kindest/node:v1.37.0` image. It waits until every node reports `Ready` and the `scheduler-lab` namespace has its `default` ServiceAccount before printing `schedlab version`.

`schedlab` targets only this run's kubeconfig, context, namespace (`scheduler-lab`), and cache directory, with a 30-second per-request timeout. Copying any task block alone into a fresh terminal stops immediately because `schedlab` is undefined (or `SCHEDLAB_DIR` is unset), touching nothing on your default cluster. `schedlab_must_fail` passes only when `schedlab` exits non-zero and prints the expected error substring.

```bash
schedlab() {
  command kubectl --kubeconfig "${SCHEDLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$SCHEDLAB_DIR/cache" --request-timeout=30s \
    --context "kind-${SCHEDLAB_CLUSTER:?run the Setup block first}" --namespace scheduler-lab "$@"
}
schedlab_must_fail() {  # usage: schedlab_must_fail '<text the error must contain>' <schedlab arguments...>
  local out
  if out=$(schedlab "${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
if [[ -n ${SCHEDLAB_CREATED:-} || -n ${SCHEDLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${SCHEDLAB_CLUSTER:-unknown}'; run Cleanup first." >&2
  false
elif ! command -v kind >/dev/null 2>&1; then
  echo 'Install kind v0.33.0 before running Setup.' >&2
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
elif ! schedlab_client=$(command kubectl version --client 2>/dev/null) ||
     ! [[ $schedlab_client =~ ^Client\ Version:\ v1\.(36|37|38)\.[0-9]+ ]]; then
  echo 'Install a kubectl client from 1.36 to 1.38 before running Setup.' >&2
  false
elif ! schedlab_cgroup=$(docker info --format '{{.CgroupVersion}}' 2>/dev/null) || [[ $schedlab_cgroup != 2 ]]; then
  echo 'Start Docker on a cgroup v2 host before running Setup.' >&2
  false
elif ! SCHEDLAB_DOCKER_ID=$(docker info --format '{{.ID}}') || [[ -z $SCHEDLAB_DOCKER_ID ]]; then
  unset SCHEDLAB_DOCKER_ID
  echo 'Docker reported no daemon ID; Cleanup needs it to identify this daemon.' >&2
  false
else
  SCHEDLAB_DIR=$(mktemp -d /tmp/cka-schedlab.XXXXXXXX) &&
    SCHEDLAB_CLUSTER=$(printf 'cka-schedlab-%s' "${SCHEDLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$SCHEDLAB_DOCKER_ID" > "$SCHEDLAB_DIR/docker-id" &&
    printf 'SCHEDLAB_DIR=%s\nSCHEDLAB_CLUSTER=%s\nSCHEDLAB_DOCKER_ID=%s\n' \
      "$SCHEDLAB_DIR" "$SCHEDLAB_CLUSTER" "$SCHEDLAB_DOCKER_ID" &&
    if schedlab_create_output=$(KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster \
      --name "$SCHEDLAB_CLUSTER" --kubeconfig "$SCHEDLAB_DIR/kubeconfig" --wait 120s \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 \
      --config - <<< '{kind: Cluster, apiVersion: kind.x-k8s.io/v1alpha4, nodes: [{role: control-plane}, {role: worker}, {role: worker}]}' 2>&1); then
      printf '%s\n' "$schedlab_create_output"
      SCHEDLAB_CREATED=true
      SCHEDLAB_NGINX=nginx:1.30.8@sha256:755983e0e0e568e4c86297cc91485d7a6f9fb73e42d8a19cdba3eac9e8b8cfc9
      SCHEDLAB_BUSYBOX=busybox:1.38.0@sha256:a46257e06c82ad85242d0d38077d0a52d9896389ca60a1a59d3463db586e5fa4
      SCHEDLAB_WORKER1="$SCHEDLAB_CLUSTER-worker"
      SCHEDLAB_WORKER2="$SCHEDLAB_CLUSTER-worker2"
      schedlab wait --for=condition=Ready nodes --all --timeout=120s &&
        schedlab create namespace scheduler-lab &&
        schedlab wait --for=create serviceaccount/default --timeout=60s &&
        schedlab version
    else
      printf '%s\n' "$schedlab_create_output" >&2
      if [[ $schedlab_create_output == *'node(s) already exist for a cluster with the name'* ]]; then
        echo 'A cluster with this name already existed. Leaving it alone.' >&2
        rm -f -- "$SCHEDLAB_DIR/docker-id" && rmdir -- "$SCHEDLAB_DIR" &&
          unset SCHEDLAB_DIR SCHEDLAB_CLUSTER SCHEDLAB_DOCKER_ID ||
          { printf '%s\n' "$SCHEDLAB_DOCKER_ID" > "$SCHEDLAB_DIR/docker-id"; false; }
      elif ! schedlab_check_daemon=$(docker info --format '{{.ID}}') || [[ $schedlab_check_daemon != "$SCHEDLAB_DOCKER_ID" ]] ||
           ! schedlab_clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
        echo "Cannot confirm the cluster list on the Setup daemon. Kept $SCHEDLAB_DIR." >&2
      elif grep -qx -- "$SCHEDLAB_CLUSTER" <<<"$schedlab_clusters"; then
        SCHEDLAB_CREATED=true
        echo 'The failed create left a cluster. Run Cleanup.' >&2
      else
        rm -rf -- "$SCHEDLAB_DIR/cache" &&
          rm -f -- "$SCHEDLAB_DIR/kubeconfig" "$SCHEDLAB_DIR/kubeconfig.lock" "$SCHEDLAB_DIR/docker-id" &&
          rmdir -- "$SCHEDLAB_DIR" && unset SCHEDLAB_DIR SCHEDLAB_CLUSTER SCHEDLAB_DOCKER_ID ||
          { printf '%s\n' "$SCHEDLAB_DOCKER_ID" > "$SCHEDLAB_DIR/docker-id"; false; }
      fi
      false
    fi
fi
```

Continue only when Setup prints `SCHEDLAB_DIR=...`, `namespace/scheduler-lab created`, `serviceaccount/default condition met`, and `Server Version: v1.37.0`. If Setup fails, follow the single matching recovery path and retry Setup:

- **Missing tool, wrong kubectl version, or Docker not ready:** Setup created nothing; fix the reported requirement and run Setup again.
- **Name clash (`node(s) already exist for a cluster with the name`):** Setup left the existing cluster alone and removed its empty directory; run Setup again to pick a new suffix.
- **Failed `kind create` with no leftover cluster:** Setup removed its temporary directory and unset its variables; fix the reported error and run Setup again.
- **Partial cluster left behind, or namespace/node-ready wait failed:** `SCHEDLAB_CREATED=true` is set; run the **Cleanup** block below, then run Setup again.
- **Docker stopped mid-failure so Setup could not confirm the cluster list:** Setup kept `$SCHEDLAB_DIR`; restore Docker and follow the lost-session recovery steps in **Cleanup**.
- **Setup's own directory removal failed:** Move out whatever file `rmdir` reported, finish removal with `kept_id=$(<"$SCHEDLAB_DIR/docker-id"); rm -f -- "$SCHEDLAB_DIR/kubeconfig" "$SCHEDLAB_DIR/kubeconfig.lock" "$SCHEDLAB_DIR/docker-id" && rmdir -- "$SCHEDLAB_DIR" && unset SCHEDLAB_DIR SCHEDLAB_CLUSTER SCHEDLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$SCHEDLAB_DIR/docker-id"; false; }`, and run Setup again.

### How to Work Each Task

Each task states a **Goal**. Try solving it with `schedlab` before opening the **Hint** or **Reference commands**. Then run the **Check** block, which tests the live cluster state and fails if the goal is not met. All check blocks are read-only, so you can fix mistakes and re-run a check as many times as needed.

### Task 1: Diagnose a Scheduler Filter Failure and Pin a Dedicated Node

**Goal (Part A — observe Filter rejection):** Add the label `dedicated=special` and the taint `dedicated=special:NoSchedule` to `$SCHEDLAB_WORKER1`. Create a Pod named `filter-demo` (`$SCHEDLAB_NGINX`) that requires `dedicated=special` (using `nodeSelector` or required `nodeAffinity`) **without** a toleration. Confirm that `PodScheduled` is `False` with reason `Unschedulable` and a taint message.

<details>
<summary>Hint</summary>

Use `schedlab label node` and `schedlab taint nodes`, then apply a Pod manifest with `spec.nodeSelector.dedicated: special` and no `tolerations` entry.

</details>

<details>
<summary>Reference commands</summary>

```bash
schedlab label node "$SCHEDLAB_WORKER1" dedicated=special --overwrite &&
  schedlab taint nodes "$SCHEDLAB_WORKER1" dedicated=special:NoSchedule --overwrite &&
  schedlab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: filter-demo
spec:
  nodeSelector:
    dedicated: special
  containers:
  - name: app
    image: $SCHEDLAB_NGINX
EOF
```

</details>

**Check (Part A):**

```bash
schedlab wait --for=jsonpath='{.status.conditions[?(@.type=="PodScheduled")].status}'=False pod/filter-demo --timeout=30s &&
  reason=$(schedlab get pod filter-demo -o jsonpath='{.status.conditions[?(@.type=="PodScheduled")].reason}') &&
  msg=$(schedlab get pod filter-demo -o jsonpath='{.status.conditions[?(@.type=="PodScheduled")].message}') &&
  [[ $reason == Unschedulable && $msg == *taint* ]] &&
  printf 'PodScheduled=False (%s): %s\n' "$reason" "$msg"
```

**Goal (Part B — add toleration while keeping node selection):** Recreate `filter-demo` keeping the `dedicated=special` node selector (or required affinity) and adding a matching `NoSchedule` toleration so it binds specifically to `$SCHEDLAB_WORKER1` and reaches `Ready`.

<details>
<summary>Hint</summary>

Delete the old Pod first (tolerations cannot be patched on an existing Pod). Keep `nodeSelector: {dedicated: special}` alongside the toleration, because a toleration alone would still allow the Pod to land on `$SCHEDLAB_WORKER2`.

</details>

<details>
<summary>Reference commands</summary>

```bash
schedlab delete pod filter-demo --wait=true --timeout=60s &&
  schedlab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: filter-demo
spec:
  nodeSelector:
    dedicated: special
  tolerations:
  - key: dedicated
    operator: Equal
    value: special
    effect: NoSchedule
  containers:
  - name: app
    image: $SCHEDLAB_NGINX
EOF
```

</details>

**Check (Part B):**

```bash
schedlab wait --for=condition=Ready pod/filter-demo --timeout=120s &&
  placement=$(schedlab get pod filter-demo -o jsonpath='{.spec.nodeName}{"|"}{.status.phase}') &&
  [[ $placement == "$SCHEDLAB_WORKER1|Running" ]] &&
  printf 'filter-demo is Running and Ready on dedicated worker %s.\n' "$SCHEDLAB_WORKER1"
```

Reset `$SCHEDLAB_WORKER1` and remove `filter-demo` before Task 2:

```bash
schedlab delete pod filter-demo --wait=true --timeout=60s &&
  schedlab taint nodes "$SCHEDLAB_WORKER1" dedicated=special:NoSchedule- &&
  schedlab label node "$SCHEDLAB_WORKER1" dedicated-
```

### Task 2: Classify Container-Level and Pod-Level QoS and Inspect `oom_score_adj`

**Goal:** Create four Pods in `scheduler-lab` and wait for all four to be `Ready`:

1. `qos-guaranteed` (`$SCHEDLAB_NGINX`): container CPU and memory requests equal limits (`100m`, `64Mi`).
2. `qos-burstable` (`$SCHEDLAB_NGINX`): container requests (`50m`, `64Mi`) lower than limits (`200m`, `128Mi`).
3. `qos-besteffort` (`$SCHEDLAB_NGINX`): no CPU or memory requests or limits.
4. `qos-pod-level`: two containers (`app` running `$SCHEDLAB_NGINX` and `sidecar` running `$SCHEDLAB_BUSYBOX` `sleep 3600`) with **no** container-level resource fields, and Pod-level `spec.resources` requests equal to limits (`150m`, `96Mi`).

Verify each Pod's `.status.qosClass`, compare `/proc/1/oom_score_adj` across the Pods, and confirm every node reports `False` for `MemoryPressure`, `DiskPressure`, and `PIDPressure`.

<details>
<summary>Hint</summary>

Pod-level resources live directly under `spec.resources` (a sibling of `spec.containers`). Read `/proc/1/oom_score_adj` with `schedlab exec POD_NAME -- cat /proc/1/oom_score_adj`.

</details>

<details>
<summary>Reference commands</summary>

```bash
schedlab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: qos-guaranteed
spec:
  containers:
  - name: app
    image: $SCHEDLAB_NGINX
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
    image: $SCHEDLAB_NGINX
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
    image: $SCHEDLAB_NGINX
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
    image: $SCHEDLAB_NGINX
  - name: sidecar
    image: $SCHEDLAB_BUSYBOX
    command: ["sh", "-c", "sleep 3600"]
EOF
```

</details>

**Check:**

```bash
schedlab wait --for=condition=Ready pod/qos-guaranteed pod/qos-burstable pod/qos-besteffort pod/qos-pod-level --timeout=120s &&
  g=$(schedlab get pod qos-guaranteed -o jsonpath='{.status.qosClass}') &&
  b=$(schedlab get pod qos-burstable -o jsonpath='{.status.qosClass}') &&
  be=$(schedlab get pod qos-besteffort -o jsonpath='{.status.qosClass}') &&
  pl=$(schedlab get pod qos-pod-level -o jsonpath='{.status.qosClass}') &&
  [[ $g == Guaranteed && $b == Burstable && $be == BestEffort && $pl == Guaranteed ]] &&
  oom_g=$(schedlab exec qos-guaranteed -- cat /proc/1/oom_score_adj) &&
  oom_b=$(schedlab exec qos-burstable -- cat /proc/1/oom_score_adj) &&
  oom_be=$(schedlab exec qos-besteffort -- cat /proc/1/oom_score_adj) &&
  oom_pl=$(schedlab exec qos-pod-level -c sidecar -- cat /proc/1/oom_score_adj) &&
  [[ $oom_g == -997 && $oom_pl == -997 && $oom_be == 1000 && $oom_b =~ ^[0-9]+$ && oom_b -ge 2 && oom_b -le 999 ]] &&
  pressures=$(schedlab get nodes -o json | jq -r '.items[].status.conditions[] | select(.type=="MemoryPressure" or .type=="DiskPressure" or .type=="PIDPressure") | .status' | sort -u) &&
  [[ $pressures == False ]] &&
  printf 'QoS verified: guaranteed=%s (oom=%s), pod-level=%s (sidecar oom=%s), burstable=%s (oom=%s), besteffort=%s (oom=%s); node pressures=%s.\n' \
    "$g" "$oom_g" "$pl" "$oom_pl" "$b" "$oom_b" "$be" "$oom_be" "$pressures"
```

Remove the four standalone QoS Pods before Task 3. Because they have default priority `0` (lower than Task 3's priority `100` batch Pods), leaving them on the cluster would make them eligible preemption victims before any batch Pod.

```bash
schedlab delete pod qos-guaranteed qos-burstable qos-besteffort qos-pod-level --wait=true --timeout=60s
```

### Task 3: Prove `preemptionPolicy: Never` vs. Live Preemption

To make preemption deterministic on any host CPU count, this task targets `$SCHEDLAB_WORKER2` (`kubernetes.io/hostname: $SCHEDLAB_WORKER2`) and sizes Pod CPU requests as percentages of that worker's allocatable CPU (`35%` for each of two `low-batch` replicas = `70%`, and `50%` for each high-priority Pod so it cannot fit without evicting one `low-batch` replica).

**Goal (Part A — prove `preemptionPolicy: Never` does not preempt):** Create three PriorityClasses suffixed with `$SCHEDLAB_CLUSTER`:

- `low-batch-$SCHEDLAB_CLUSTER` (`value: 100`, `preemptionPolicy: PreemptLowerPriority`)
- `high-nopreempt-$SCHEDLAB_CLUSTER` (`value: 10000`, `preemptionPolicy: Never`)
- `high-preempt-$SCHEDLAB_CLUSTER` (`value: 10000`, `preemptionPolicy: PreemptLowerPriority`)

Deploy a two-replica Deployment named `low-batch` pinned to `$SCHEDLAB_WORKER2` using `low-batch-$SCHEDLAB_CLUSTER` with `terminationGracePeriodSeconds: 5` and CPU request `35%` of `$SCHEDLAB_WORKER2`'s allocatable CPU. Then create a Pod named `hold-nopreempt` pinned to `$SCHEDLAB_WORKER2` using `high-nopreempt-$SCHEDLAB_CLUSTER` requesting `50%` of `$SCHEDLAB_WORKER2`'s allocatable CPU. Confirm that `hold-nopreempt` stays `Pending` (`Insufficient cpu`) while both `low-batch` replicas remain `Ready`.

<details>
<summary>Hint</summary>

Read `$SCHEDLAB_WORKER2`'s `.status.allocatable.cpu` (integer cores multiply by `1000` to get millicores; values ending in `m` are already millicores). Use `nodeSelector: {kubernetes.io/hostname: $SCHEDLAB_WORKER2}` on both `low-batch` and `hold-nopreempt`.

</details>

<details>
<summary>Reference commands</summary>

```bash
raw_cpu=$(schedlab get node "$SCHEDLAB_WORKER2" -o jsonpath='{.status.allocatable.cpu}') &&
  if [[ $raw_cpu == *m ]]; then alloc_m=${raw_cpu%m}; else alloc_m=$(( raw_cpu * 1000 )); fi &&
  SCHEDLAB_BATCH_CPU="$(( alloc_m * 35 / 100 ))m" &&
  SCHEDLAB_CRIT_CPU="$(( alloc_m * 50 / 100 ))m" &&
  schedlab apply -f - <<EOF &&
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: low-batch-$SCHEDLAB_CLUSTER
value: 100
globalDefault: false
preemptionPolicy: PreemptLowerPriority
description: "Low-priority batch tier for lab"
---
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: high-nopreempt-$SCHEDLAB_CLUSTER
value: 10000
globalDefault: false
preemptionPolicy: Never
description: "High-priority non-preempting tier for lab"
---
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: high-preempt-$SCHEDLAB_CLUSTER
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
      priorityClassName: low-batch-$SCHEDLAB_CLUSTER
      terminationGracePeriodSeconds: 5
      nodeSelector:
        kubernetes.io/hostname: $SCHEDLAB_WORKER2
      containers:
      - name: worker
        image: $SCHEDLAB_BUSYBOX
        command: ["sh", "-c", "sleep 3600"]
        resources:
          requests:
            cpu: $SCHEDLAB_BATCH_CPU
            memory: 32Mi
EOF
  schedlab rollout status deployment/low-batch --timeout=120s --request-timeout=130s &&
  schedlab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: hold-nopreempt
spec:
  priorityClassName: high-nopreempt-$SCHEDLAB_CLUSTER
  nodeSelector:
    kubernetes.io/hostname: $SCHEDLAB_WORKER2
  containers:
  - name: app
    image: $SCHEDLAB_BUSYBOX
    command: ["sh", "-c", "sleep 3600"]
    resources:
      requests:
        cpu: $SCHEDLAB_CRIT_CPU
        memory: 32Mi
EOF
```

</details>

**Check (Part A):**

```bash
schedlab wait --for=jsonpath='{.status.conditions[?(@.type=="PodScheduled")].status}'=False pod/hold-nopreempt --timeout=30s &&
  msg=$(schedlab get pod hold-nopreempt -o jsonpath='{.status.conditions[?(@.type=="PodScheduled")].message}') &&
  ready=$(schedlab get deployment low-batch -o jsonpath='{.status.readyReplicas}') &&
  [[ $msg == *'Insufficient cpu'* && $ready == 2 ]] &&
  printf 'hold-nopreempt stayed Pending (%s) while low-batch kept %s Ready replicas.\n' "$msg" "$ready"
```

**Goal (Part B — trigger live preemption):** Delete `hold-nopreempt` and create a Pod named `critical-service` pinned to `$SCHEDLAB_WORKER2` using `high-preempt-$SCHEDLAB_CLUSTER` and the same `$SCHEDLAB_CRIT_CPU` request. Confirm that `kube-scheduler` records a `Preempted` event, `critical-service` reaches `Ready` on `$SCHEDLAB_WORKER2` with priority `10000`, and `low-batch` drops to `1` ready replica (with its replacement `Pending`).

<details>
<summary>Hint</summary>

Wait for `pod/critical-service` to become `Ready`, then inspect `schedlab get events --field-selector reason=Preempted` and `deployment/low-batch`'s `.status.readyReplicas`.

</details>

<details>
<summary>Reference commands</summary>

```bash
schedlab delete pod hold-nopreempt --wait=true --timeout=60s &&
  schedlab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: critical-service
spec:
  priorityClassName: high-preempt-$SCHEDLAB_CLUSTER
  nodeSelector:
    kubernetes.io/hostname: $SCHEDLAB_WORKER2
  containers:
  - name: app
    image: $SCHEDLAB_BUSYBOX
    command: ["sh", "-c", "sleep 3600"]
    resources:
      requests:
        cpu: $SCHEDLAB_CRIT_CPU
        memory: 32Mi
EOF
```

</details>

**Check (Part B):**

```bash
schedlab wait --for=condition=Ready pod/critical-service --timeout=120s &&
  crit_node=$(schedlab get pod critical-service -o jsonpath='{.spec.nodeName}') &&
  crit_prio=$(schedlab get pod critical-service -o jsonpath='{.spec.priority}') &&
  preempt_ev=$(schedlab get events --field-selector reason=Preempted -o jsonpath='{.items[0].message}') &&
  batch_ready=$(schedlab get deployment low-batch -o jsonpath='{.status.readyReplicas}') &&
  [[ $crit_node == "$SCHEDLAB_WORKER2" && $crit_prio == 10000 && -n $preempt_ev && $batch_ready == 1 ]] &&
  printf 'Preemption confirmed (%s): critical-service (priority %s) is Ready on %s; low-batch ready=%s.\n' \
    "$preempt_ev" "$crit_prio" "$crit_node" "$batch_ready"
```

Remove the preemption workloads and PriorityClasses so both workers have full capacity for Task 4:

```bash
schedlab delete pod critical-service --wait=true --timeout=60s &&
  schedlab delete deployment low-batch --wait=true --timeout=60s &&
  schedlab delete priorityclass "low-batch-$SCHEDLAB_CLUSTER" "high-nopreempt-$SCHEDLAB_CLUSTER" "high-preempt-$SCHEDLAB_CLUSTER"
```

### Task 4: Drain a Worker Protected by a PodDisruptionBudget

**Goal:** Create a three-replica Deployment named `web-pdb` (`$SCHEDLAB_NGINX`, label `app=web-pdb`, requests `cpu: 50m, memory: 32Mi`) and a PodDisruptionBudget named `web-pdb` with `minAvailable: 2` selecting `app: web-pdb`. Confirm `disruptionsAllowed` is `1`. Pick a worker hosting at least one `web-pdb` Pod (store it in `SCHEDLAB_DRAIN_NODE`), preview draining it with `--pod-selector=app=web-pdb --dry-run=client`, perform the real drain, and uncordon the worker afterward. Verify that zero `web-pdb` Pods remain on `$SCHEDLAB_DRAIN_NODE`, all three replicas are `Ready` on the other worker, and both workers are schedulable.

<details>
<summary>Hint</summary>

Wait for `pdb/web-pdb` using `--for=jsonpath='{.status.disruptionsAllowed}'=1`. Scope `drain` with `--pod-selector=app=web-pdb` so you evict only this exercise's Pods, and use an `EXIT` trap inside a subshell (or uncordon right after `drain`) so the worker is never left cordoned on error.

</details>

<details>
<summary>Reference commands</summary>

```bash
schedlab apply -f - <<EOF &&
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
        image: $SCHEDLAB_NGINX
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
  schedlab rollout status deployment/web-pdb --timeout=120s --request-timeout=130s &&
  schedlab wait --for=jsonpath='{.status.disruptionsAllowed}'=1 pdb/web-pdb --timeout=60s &&
  SCHEDLAB_DRAIN_NODE=$(schedlab get pods -l app=web-pdb -o jsonpath='{.items[0].spec.nodeName}') &&
  [[ $SCHEDLAB_DRAIN_NODE == "$SCHEDLAB_WORKER1" || $SCHEDLAB_DRAIN_NODE == "$SCHEDLAB_WORKER2" ]] &&
  schedlab drain "$SCHEDLAB_DRAIN_NODE" --pod-selector=app=web-pdb --dry-run=client &&
  ( trap 'rc=$?; schedlab uncordon "$SCHEDLAB_DRAIN_NODE" >/dev/null 2>&1 || true; exit "$rc"' EXIT
    schedlab drain "$SCHEDLAB_DRAIN_NODE" --pod-selector=app=web-pdb --timeout=120s --request-timeout=130s
  )
```

</details>

**Check:**

```bash
schedlab rollout status deployment/web-pdb --timeout=120s --request-timeout=130s &&
  schedlab wait --for=jsonpath='{.status.disruptionsAllowed}'=1 pdb/web-pdb --timeout=60s &&
  if [[ $SCHEDLAB_DRAIN_NODE == "$SCHEDLAB_WORKER1" ]]; then other_worker=$SCHEDLAB_WORKER2; else other_worker=$SCHEDLAB_WORKER1; fi &&
  on_drained=$(schedlab get pods -l app=web-pdb --field-selector "spec.nodeName=$SCHEDLAB_DRAIN_NODE" -o name) &&
  on_other=$(schedlab get pods -l app=web-pdb --field-selector "spec.nodeName=$other_worker,status.phase=Running" -o name | wc -l) &&
  unsched=$(schedlab get node "$SCHEDLAB_WORKER1" "$SCHEDLAB_WORKER2" -o jsonpath='{.items[*].spec.unschedulable}') &&
  pdb_state=$(schedlab get pdb web-pdb -o jsonpath='{.spec.minAvailable}|{.status.currentHealthy}|{.status.disruptionsAllowed}') &&
  [[ -z $on_drained && $on_other -eq 3 && -z $unsched && $pdb_state == '2|3|1' ]] &&
  printf 'Drain succeeded: 0 web-pdb Pods on %s, 3 Running on %s, PDB=%s, both workers schedulable.\n' \
    "$SCHEDLAB_DRAIN_NODE" "$other_worker" "$pdb_state"
```

Keep `deployment/web-pdb` and `pdb/web-pdb` running; Extra CKA Drill 1 reuses them to test a blocked drain.

### Task 5: Prove Graceful Termination and a PreStop Hook With Persistent Evidence

Writing a `preStop` marker inside the container filesystem or an `emptyDir` volume destroys the evidence as soon as the Pod terminates (`kubectl delete` waits for deletion by default) ([`kubectl delete --wait`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_delete/#options)). Writing the marker to a `PersistentVolumeClaim` preserves the proof after the Pod exits.

**Goal:** Create a `10Mi` `ReadWriteOnce` PersistentVolumeClaim named `prestop-log`. Create a Pod named `graceful-app` (`$SCHEDLAB_BUSYBOX`, `sleep 3600`, `terminationGracePeriodSeconds: 30`) that mounts `prestop-log` at `/var/log/shutdown` and defines a `preStop` `exec` hook writing `prestop-ran` to `/var/log/shutdown/hook.log` and sleeping `2` seconds. Wait until `graceful-app` is `Ready`, delete it with `--grace-period=30 --wait=true`, then run a Pod named `log-reader` (`$SCHEDLAB_BUSYBOX`, `restartPolicy: Never`) mounting `prestop-log` to print `/var/log/shutdown/hook.log`.

<details>
<summary>Hint</summary>

Kind's default `standard` StorageClass uses `WaitForFirstConsumer`, so `prestop-log` binds to the node where `graceful-app` runs, and `VolumeBinding` automatically places `log-reader` on that same node after `graceful-app` finishes terminating.

</details>

<details>
<summary>Reference commands</summary>

```bash
schedlab apply -f - <<EOF &&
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
    image: $SCHEDLAB_BUSYBOX
    command: ["sh", "-c", "sleep 3600"]
    lifecycle:
      preStop:
        exec:
          command: ["/bin/sh", "-c", "printf 'prestop-ran\n' >> /var/log/shutdown/hook.log && sleep 2"]
    volumeMounts:
    - name: shutdown-log
      mountPath: /var/log/shutdown
  volumes:
  - name: shutdown-log
    persistentVolumeClaim:
      claimName: prestop-log
EOF
  schedlab wait --for=condition=Ready pod/graceful-app --timeout=120s &&
  schedlab delete pod graceful-app --grace-period=30 --wait=true --timeout=60s &&
  schedlab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: log-reader
spec:
  restartPolicy: Never
  containers:
  - name: reader
    image: $SCHEDLAB_BUSYBOX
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
schedlab wait --for=jsonpath='{.status.phase}'=Succeeded pod/log-reader --timeout=120s &&
  out=$(schedlab logs log-reader) &&
  [[ $out == *prestop-ran* ]] &&
  printf 'PreStop evidence survived Pod deletion: %s\n' "$out"
```

Remove `log-reader` and `pvc/prestop-log`:

```bash
schedlab delete pod log-reader --wait=true --timeout=60s &&
  schedlab delete pvc prestop-log --wait=true --timeout=60s
```

### Extra CKA Drills

**Drill 1 — Blocked PDB drain (`minAvailable: 3`) vs. `maxUnavailable: 1`. Goal:** Patch `pdb/web-pdb` to `minAvailable: 3`, confirm `disruptionsAllowed` becomes `0`, verify that draining the worker hosting `web-pdb` fails with the Eviction API's PDB violation error (`Cannot evict pod as it would violate the pod's disruption budget.`), uncordon that worker (remember that `kubectl drain` cordons the node *before* eviction fails), then switch `pdb/web-pdb` to `maxUnavailable: 1` (clearing `minAvailable`) and confirm `disruptionsAllowed` returns to `1`.

<details>
<summary>Hint</summary>

`minAvailable` and `maxUnavailable` are mutually exclusive, so clear `minAvailable` to `null` in the same merge patch that sets `maxUnavailable: 1`. Use `schedlab_must_fail` to verify the exact PDB rejection.

</details>

<details>
<summary>Reference commands</summary>

```bash
target=$(schedlab get pods -l app=web-pdb -o jsonpath='{.items[0].spec.nodeName}') &&
  schedlab patch pdb web-pdb --type=merge -p '{"spec":{"minAvailable":3}}' &&
  schedlab wait --for=jsonpath='{.status.disruptionsAllowed}'=0 pdb/web-pdb --timeout=60s &&
  ( trap 'schedlab uncordon "$target" >/dev/null 2>&1 || true' EXIT
    schedlab_must_fail "Cannot evict pod as it would violate the pod's disruption budget." \
      drain "$target" --pod-selector=app=web-pdb --timeout=15s --request-timeout=30s
  ) &&
  schedlab patch pdb web-pdb --type=merge -p '{"spec":{"minAvailable":null,"maxUnavailable":1}}'
```

</details>

**Check (Drill 1):**

```bash
schedlab wait --for=jsonpath='{.status.disruptionsAllowed}'=1 pdb/web-pdb --timeout=60s &&
  state=$(schedlab get pdb web-pdb -o jsonpath='{.spec.maxUnavailable}|{.status.disruptionsAllowed}') &&
  unsched=$(schedlab get node "$SCHEDLAB_WORKER1" "$SCHEDLAB_WORKER2" -o jsonpath='{.items[*].spec.unschedulable}') &&
  [[ $state == '1|1' && -z $unsched ]] &&
  printf 'Drill 1 verified: maxUnavailable|disruptionsAllowed=%s and both workers schedulable.\n' "$state"
```

**Drill 2 — Separate scheduling failure from image pull failure (both `Pending`). Goal:** Create a Pod named `img-pending` using the reserved non-existent domain `registry.invalid/nginx:never-published`. Confirm that its phase is `Pending`, yet `PodScheduled` is `True` and `spec.nodeName` is set while its container `waiting.reason` is `ErrImagePull` or `ImagePullBackOff`.

<details>
<summary>Hint</summary>

Use `schedlab run img-pending --image=registry.invalid/nginx:never-published --restart=Never`, wait for `PodScheduled=True`, then inspect `.status.phase`, `.spec.nodeName`, and `.status.containerStatuses[0].state.waiting.reason`.

</details>

<details>
<summary>Reference commands</summary>

```bash
schedlab run img-pending --image=registry.invalid/nginx:never-published --restart=Never
```

</details>

**Check (Drill 2):**

```bash
schedlab wait --for=condition=PodScheduled pod/img-pending --timeout=30s &&
  timeout 60s bash -c '
    until r=$(kubectl --kubeconfig "'"$SCHEDLAB_DIR"'/kubeconfig" --cache-dir "'"$SCHEDLAB_DIR"'/cache" \
      --context "kind-'"$SCHEDLAB_CLUSTER"'" --namespace scheduler-lab \
      get pod img-pending -o jsonpath="{.status.containerStatuses[0].state.waiting.reason}" 2>/dev/null) &&
      [[ $r == ErrImagePull || $r == ImagePullBackOff ]]; do sleep 2; done' &&
  phase=$(schedlab get pod img-pending -o jsonpath='{.status.phase}') &&
  node=$(schedlab get pod img-pending -o jsonpath='{.spec.nodeName}') &&
  wait_reason=$(schedlab get pod img-pending -o jsonpath='{.status.containerStatuses[0].state.waiting.reason}') &&
  [[ $phase == Pending && -n $node && ( $wait_reason == ErrImagePull || $wait_reason == ImagePullBackOff ) ]] &&
  printf 'Drill 2 verified: phase=%s, PodScheduled=True on %s, waiting=%s.\n' "$phase" "$node" "$wait_reason"
```

**Drill 3 — Diagnose an oversized single-node CPU request. Goal:** Create a Pod named `too-big` (`$SCHEDLAB_BUSYBOX`, `sleep 3600`) requesting `cpu: 999` (more than any single worker has allocatable). Confirm `PodScheduled=False` (`Unschedulable`) with `Insufficient cpu` in its condition message.

<details>
<summary>Hint</summary>

Set `resources.requests.cpu: "999"` on the container and wait for `PodScheduled=False`.

</details>

<details>
<summary>Reference commands</summary>

```bash
schedlab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: too-big
spec:
  containers:
  - name: app
    image: $SCHEDLAB_BUSYBOX
    command: ["sh", "-c", "sleep 3600"]
    resources:
      requests:
        cpu: "999"
EOF
```

</details>

**Check (Drill 3):**

```bash
schedlab wait --for=jsonpath='{.status.conditions[?(@.type=="PodScheduled")].status}'=False pod/too-big --timeout=30s &&
  reason=$(schedlab get pod too-big -o jsonpath='{.status.conditions[?(@.type=="PodScheduled")].reason}') &&
  msg=$(schedlab get pod too-big -o jsonpath='{.status.conditions[?(@.type=="PodScheduled")].message}') &&
  [[ $reason == Unschedulable && $msg == *'Insufficient cpu'* ]] &&
  printf 'Drill 3 verified: PodScheduled=False (%s): %s\n' "$reason" "$msg"
```

### Cleanup

Remove this run's kind cluster and private directory. Cleanup verifies the directory path shape, derives the expected cluster name from the directory suffix, confirms Docker still points at the daemon recorded in `docker-id`, deletes the cluster through the run's kubeconfig, and confirms the cluster is absent before removing run files. Copied alone into a fresh terminal, Cleanup refuses immediately and touches nothing.

```bash
schedlab_cleanup() {
  local clusters daemon recorded extra expected_cluster
  [[ ${SCHEDLAB_CREATED:-} == true && ${SCHEDLAB_DIR:-} =~ ^/tmp/cka-schedlab\.[[:alnum:]]{8}$ &&
     -d $SCHEDLAB_DIR && ! -L $SCHEDLAB_DIR && -n ${SCHEDLAB_DOCKER_ID:-} ]] || {
    echo 'This session has no confirmed run cluster. Recover the run before retrying Cleanup.' >&2
    return 1
  }
  expected_cluster=$(printf 'cka-schedlab-%s' "${SCHEDLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return
  if [[ ${SCHEDLAB_CLUSTER:-} != "$expected_cluster" ]]; then
    echo 'The cluster name does not match the run directory. Check both before retrying Cleanup.' >&2
    return 1
  fi
  if ! recorded=$(<"$SCHEDLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$SCHEDLAB_DOCKER_ID" ]]; then
    echo "The daemon record $SCHEDLAB_DIR/docker-id is missing or differs from SCHEDLAB_DOCKER_ID." >&2
    return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}') || [[ $daemon != "$recorded" ]]; then
    echo "Switch Docker back to the Setup daemon ($recorded) and run Cleanup again." >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$SCHEDLAB_CLUSTER" --kubeconfig "$SCHEDLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters. Kept $SCHEDLAB_DIR until deletion of $SCHEDLAB_CLUSTER is confirmed." >&2
    return 1
  fi
  if grep -qx -- "$SCHEDLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $SCHEDLAB_CLUSTER. Run Cleanup again." >&2
    return 1
  fi
  rm -rf -- "$SCHEDLAB_DIR/cache" && rm -f -- "$SCHEDLAB_DIR/kubeconfig" "$SCHEDLAB_DIR/kubeconfig.lock" || return
  if ! extra=$(find "$SCHEDLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
    echo "The cluster is gone. Move any unrelated files out of $SCHEDLAB_DIR and run Cleanup again." >&2
    return 1
  fi
  rm -f -- "$SCHEDLAB_DIR/docker-id" && rmdir -- "$SCHEDLAB_DIR" || { printf '%s\n' "$recorded" > "$SCHEDLAB_DIR/docker-id"; return 1; }
  printf 'Removed kind cluster %s and %s.\n' "$SCHEDLAB_CLUSTER" "$SCHEDLAB_DIR"
  unset SCHEDLAB_DIR SCHEDLAB_CLUSTER SCHEDLAB_CREATED SCHEDLAB_DOCKER_ID \
    SCHEDLAB_NGINX SCHEDLAB_BUSYBOX SCHEDLAB_WORKER1 SCHEDLAB_WORKER2 \
    SCHEDLAB_BATCH_CPU SCHEDLAB_CRIT_CPU SCHEDLAB_DRAIN_NODE
  unset -f schedlab schedlab_must_fail schedlab_cleanup
}
schedlab_cleanup
```

Expect kind to report deleting `cka-schedlab-<suffix>`, followed by `Removed kind cluster ...`. If Cleanup stops, fix the reported cause and run Cleanup again. If kind reports `failed to update kubeconfig`, remove only `$SCHEDLAB_DIR/kubeconfig` and `$SCHEDLAB_DIR/kubeconfig.lock` and rerun Cleanup.

If you lose the Bash session, recover `SCHEDLAB_DIR` and `SCHEDLAB_CLUSTER` from the lines Setup printed (or list `/tmp/cka-schedlab.*` and derive `cka-schedlab-` plus the lowercase suffix). Read the recorded daemon ID with `SCHEDLAB_DOCKER_ID=$(<"$SCHEDLAB_DIR/docker-id")`—never from whatever daemon Docker points to now. Do this only for a directory and cluster you recognize from this run, and leave any name clash or directory without `docker-id` alone. Confirm `docker info --format '{{.ID}}'` matches `$SCHEDLAB_DOCKER_ID`, run `schedlab_clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters)`, and if the listing succeeds (whether the cluster is still present or already absent after a failed create), set `SCHEDLAB_CREATED=true` and run the Cleanup block above.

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
- [Scheduler Configuration](https://v1-37.docs.kubernetes.io/docs/reference/scheduling/config/) and [`KubeSchedulerProfile` source (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kube-scheduler/config/v1/types.go) — default plugins and `profiles[].pluginConfig` for `NodeResourcesFit`.
- [Scheduler Performance Tuning](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduler-perf-tuning/) — `percentageOfNodesToScore` linear formula, 5% floor, and 100-node minimum.
- [Assigning Pods to Nodes](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/) — `nodeSelector`, `nodeAffinity`, inter-Pod affinity, `spec.nodeName`, and `nominatedNodeName`.
- [Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/) and [`TaintToleration` plugin (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/tainttoleration/taint_toleration.go) — dedicated nodes pattern, taint-based evictions, condition taints, and `PreferNoSchedule` scoring.
- [Pod Priority and Preemption](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/), [PriorityClass API Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/priority-class-v1/), [`preemption.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/preemption/preemption.go), and [`executor.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/preemption/executor.go) — PriorityClass limits, built-in system classes, `preemptionPolicy`, candidate tie-break order, `Preempted` events, and PDB/QoS interactions.
- [Pod Quality of Service Classes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/), [Resource Management for Pods and Containers](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/), and [`qos.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/helper/qos/qos.go) — container-level and Pod-level (`spec.resources`) QoS computation, limit-to-request defaulting, and cgroup v2 Memory QoS.
- [Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/), [`helpers.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go), [`eviction_manager.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/eviction_manager.go), and [`policy.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/qos/policy.go) — signals, default hard thresholds, soft grace behavior (`evictionMaxPodGracePeriod`), priority-aware eviction ranking, and `oom_score_adj`.
- [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/), [Termination of Pods](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/), [Container Lifecycle Hooks](https://v1-37.docs.kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/), and [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — `Pending` phase vs. `PodScheduled`, concurrent EndpointSlice `terminating`/`serving`/`ready` updates, `preStop` 2-second extension, and sidecar shutdown order.
- [Disruptions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/), [Specifying a Disruption Budget for your Application](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/configure-pdb/), [Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/), [Nodes](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/nodes/#manual-node-administration), [`kubectl drain`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_drain/), [`kubectl delete`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_delete/), and [`eviction.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/pod/storage/eviction.go) — voluntary vs. involuntary disruptions, PDB vs. Deployment rollouts, `unhealthyPodEvictionPolicy`, `DisruptionTarget` conditions, and Eviction API refusal text.
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) and [kind configuration — Nodes](https://kind.sigs.k8s.io/docs/user/configuration/#nodes) — pinned `kindest/node:v1.37.0` digest and two-worker cluster configuration.

## Next Module

Continue to [Module 2.9: Autoscaling (HPA, VPA, Cluster)](/k8s/cka/part2-workloads-scheduling/module-2.9-autoscaling/) to learn how Kubernetes automatically adjusts resources based on demand and how autoscaling decisions interact with scheduling pressure.
