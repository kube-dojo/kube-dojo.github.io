---
title: "Module 5.4: Worker Node Failures"
slug: k8s/cka/part5-troubleshooting/module-5.4-worker-nodes
sidebar:
  order: 5
revision_pending: false
lab:
  id: cka-5.4-worker-nodes
  url: https://killercoda.com/kubedojo/scenario/cka-5.4-worker-nodes
  duration: "45-55 min"
  difficulty: advanced
  environment: kubernetes
---
:::caution[Use caution with commands]
Use only your own practice cluster on a fresh disposable Linux VM with a dedicated local Docker daemon, a new Bash session, and no unrelated work or credentials. Treat repair advice, tables, and quiz choices as planning only. Only lift a cordon you set for this maintenance. Substitute your practice worker's name for `PRACTICE_NODE`, the API host for `API_SERVER`, a registry hostname for `REGISTRY_HOST`, and a container ID for `CONTAINER_ID`. Keep every `--dry-run=client` flag. Only the kind exercise makes live changes.
:::

> **Complexity**: `[MEDIUM]` - Critical for cluster operations
>
> **Time to Complete**: 45-55 minutes, an unmeasured planning estimate; lab cluster creation is excluded.
>
> **Prerequisites**: [Module 5.1 (Methodology)](../module-5.1-methodology/), [Module 1.1 (Control Plane Deep-Dive)](../../part1-cluster-architecture/module-1.1-control-plane/)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Every statement in this lesson was checked against Kubernetes 1.37 documentation, release notes, and v1.37.0 source code on 2027-01-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## What You'll Be Able to Do

- **Diagnose** a worker node that `kubectl get nodes` shows as `NotReady` by reading its `Ready` condition (`False` or `Unknown`), its reason and message, its Lease heartbeat, its taints, and node-local systemd and journal evidence.
- **Evaluate** `MemoryPressure`, `DiskPressure`, and `PIDPressure` conditions, the kubelet's eviction thresholds and ranking, and choose immediate containment steps that reduce cascading workload failures.
- **Debug** kubelet and container runtime integration failures with `journalctl`, `systemctl`, CRI socket checks, and `crictl` inspection.
- **Implement** safe node recovery procedures with cordon, drain, restart, reset, rejoin, and deletion workflows while respecting disruption constraints.
- **Design** a worker-node eviction and maintenance response that accounts for taint-based eviction timing, node-pressure thresholds, and graceful and non-graceful node shutdown.

## Why This Module Matters

Hypothetical scenario: a monitoring DaemonSet (a controller that runs one copy of a Pod on every eligible node) begins leaking memory after a routine rollout. At first only one worker node runs low on memory, but because the agent runs everywhere, the same pattern spreads across the node pool. Each node's **kubelet** (the Kubernetes node agent that runs containers and reports host status) sets `MemoryPressure=True`, the control plane adds a taint that blocks new Pods from landing there, and the kubelet evicts Pods locally to keep the host alive. Those evicted Pods reschedule onto the remaining healthy nodes, increasing their memory use too. The outage starts at the node layer, not inside a single application.

Worker nodes are the machines that actually run your containers. The control plane schedules Pods and stores cluster state, while each worker node supplies finite memory, disk space, filesystem **inodes** (metadata slots, one per file or directory), Linux process IDs, network routes, client certificates, and local daemons. The kubelet receives Pod assignments and asks the **container runtime** (such as `containerd` or `CRI-O`) to start and stop containers. If the kubelet stops reporting, the runtime stops answering, or a host resource runs out, workloads fail until the node is repaired or safely drained.

Lesson advice. Build a steady evidence order: check what the API server believes first, then check the worker host itself before restarting anything. Several symptoms often appear at once during a node incident. A Pod can sit `Pending` because a node is under pressure, because an operator cordoned the node, because the container runtime is down, or because the control plane lost heartbeats. Reading those signals in order narrows the cause quickly and stops you from destroying clues with an early restart.

## Reading Node Status Like an Operator

The control plane does not log into worker nodes to check their health. Instead, the kubelet sends two heartbeats to the API server ([Nodes](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/nodes/), [Leases](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/leases/)). First, it renews a lightweight **Lease** object named after the node in the `kube-node-lease` namespace every 10 seconds by default with a 40-second Lease duration (`nodeLeaseDurationSeconds`), independently of Node `.status` updates ([Node Status](https://v1-37.docs.kubernetes.io/docs/reference/node/node-status/), [KubeletConfiguration v1beta1](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/)). Second, it computes node status every 10 seconds (`nodeStatusUpdateFrequency`) and posts the full `Node` `.status` object whenever something changes or every 5 minutes (`nodeStatusReportFrequency`, which defaults to `nodeStatusUpdateFrequency` if you set that field explicitly) ([kubelet defaults](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go#L136-L150)). The node lifecycle controller inside `kube-controller-manager` watches those heartbeats; if it hears nothing for `--node-monitor-grace-period` (50 seconds by default), it sets the node's conditions to `Unknown` itself ([Node Status](https://v1-37.docs.kubernetes.io/docs/reference/node/node-status/), [kube-controller-manager](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/)).

Because the API server only shows what was reported to it, the control plane's view can lag behind reality on the machine. Containers can keep running on a worker while the API server marks the node `Unknown`. A host can answer SSH while its kubelet is stopped or failing TLS authentication. Lesson advice. Start by asking which observer says the node is unhealthy: `kubectl get nodes` and `kubectl describe node` show the API server's view, while SSH, `systemctl`, `journalctl`, `df`, `free`, and `crictl` show the host's local view.

```mermaid
graph TD
    A[Node conditions] --> B{Ready}
    B -->|True| C[kubelet healthy and posting status]
    B -->|False| D[kubelet reports a problem: read reason and message]
    B -->|Unknown| E[No heartbeat within grace period: kubelet or API path]
    A --> P[Pressure conditions]
    P --> F[MemoryPressure]
    P --> G[DiskPressure]
    P --> H[PIDPressure]
    F -.->|True| T[NoSchedule pressure taint; kubelet may evict locally]
    G -.->|True| T
    H -.->|True| T
    A --> N[NetworkUnavailable, set by some cloud or network providers]
```

A Node's `.status.conditions` list reports structured health checks ([Node Status](https://v1-37.docs.kubernetes.io/docs/reference/node/node-status/)). The `Ready` condition has three values with distinct meanings:

- `True` (`KubeletReady`): the kubelet is healthy and posting ready status.
- `False` (`KubeletNotReady`): the kubelet is alive and reporting a local problem, such as a stopped container runtime, an unready pod network, or an imminent shutdown; read the condition's `message` field to see which one ([kubelet node status setters](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/nodestatus/setters.go)).
- `Unknown` (`NodeStatusUnknown` or `NodeStatusNeverUpdated`): the node lifecycle controller has not received a heartbeat within the 50-second grace period (or the kubelet has never posted status for that Node object) ([node lifecycle controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/nodelifecycle/node_lifecycle_controller.go)).

Pressure conditions operate alongside `Ready` without flipping `Ready` to `False` ([Node Status](https://v1-37.docs.kubernetes.io/docs/reference/node/node-status/), [Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)). `MemoryPressure=True`, `DiskPressure=True`, or `PIDPressure=True` means the kubelet crossed an eviction threshold for memory, disk space or inodes, or process IDs. The node can stay `Ready=True` while under pressure. Meanwhile, the control plane adds a matching **taint** (a node marker that repels Pods unless they declare a matching **toleration**) with the `NoSchedule` effect: `node.kubernetes.io/memory-pressure`, `node.kubernetes.io/disk-pressure`, or `node.kubernetes.io/pid-pressure` ([Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/)).

The scheduler checks taints, not conditions, so it keeps every new Pod without a matching toleration off the pressured node ([Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/)). DaemonSet Pods receive those tolerations automatically from the DaemonSet controller (regardless of QoS class) ([`daemonset_util.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/daemon/util/daemonset_util.go#L69-L86)). The [Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/) guide summarizes the control plane as adding a `node.kubernetes.io/memory-pressure:NoSchedule` toleration to Pods whose **Quality of Service (QoS) class** (`Guaranteed`, `Burstable`, or `BestEffort`, explained in detail under Resource Pressure below; `BestEffort` means no CPU or memory requests or limits) is not `BestEffort`. In Kubernetes {{exam-version cka}} source, that QoS-based toleration is added only by the optional alpha `PodTolerationRestriction` admission plugin ([`podtolerationrestriction/admission.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/podtolerationrestriction/admission.go#L102-L108), [Admission Controllers](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#podtolerationrestriction)), which is off by default ([default admission plugins](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/options/plugins.go#L164-L194)), and kubeadm enables only `NodeRestriction` beyond the API server defaults ([kubeadm manifests](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go)).

At the kubelet's own admission check, **critical Pods** (Pods with `system-node-critical` or `system-cluster-critical` priority or static Pods required for node stability) always pass even under resource pressure ([eviction manager admission](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/eviction_manager.go)). Under memory pressure alone, the kubelet also admits non-`BestEffort` Pods and `BestEffort` Pods that tolerate `node.kubernetes.io/memory-pressure:NoSchedule`. Under disk or PID pressure, it rejects every non-critical Pod. Separately, `NetworkUnavailable=True` indicates that the node's network is not configured; it is set by a cloud route controller or some network plugins, so on many clusters the condition is absent ([Node Status](https://v1-37.docs.kubernetes.io/docs/reference/node/node-status/)).

`kubectl get nodes` compresses all of this into one `STATUS` column, which hides key distinctions ([`printNode`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)). It prints `Ready` only when `Ready=True`, and prints `NotReady` for both `Ready=False` and `Ready=Unknown`. It prints `Unknown` in the `STATUS` column only when the Node object has no `Ready` condition at all. Because a self-registering kubelet sets initial node status (including `Ready`) before calling `Nodes().Create` and the API server accepts that status on create ([`kubelet_node_status.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_node_status.go), [`node/strategy.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/node/strategy.go)), an absent `Ready` condition typically occurs on a manually created Node before any kubelet has reported. If no kubelet ever reports, the node lifecycle controller writes `Ready=Unknown` with reason `NodeStatusNeverUpdated` (`Kubelet never posted node status.`) ([node lifecycle controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/nodelifecycle/node_lifecycle_controller.go)). `SchedulingDisabled` is not a condition either: it means the node is **cordoned** (`spec.unschedulable: true`) ([Node Status](https://v1-37.docs.kubernetes.io/docs/reference/node/node-status/)).

| STATUS column | `Ready` condition | What it tells you | Common causes |
|---------------|-------------------|-------------------|---------------|
| `Ready` | `True` (`KubeletReady`) | The kubelet is posting ready status | Normal operation (check pressure conditions too) |
| `NotReady` | `False` (`KubeletNotReady`) | The kubelet is alive and reporting a problem; read the `message` | Container runtime down, pod network not ready, node shutting down |
| `NotReady` | `Unknown` (`NodeStatusUnknown`) | No heartbeat within the 50-second grace period | kubelet stopped or crashed, host down, network path to API broken |
| `NotReady` | `Unknown` (`NodeStatusNeverUpdated`) | Node object exists, but kubelet has never posted status | Manually created Node or broken initial registration |
| `Unknown` | absent | No `Ready` condition exists on the Node yet | Manually created Node before controller pass |
| `...,SchedulingDisabled` | any | `spec.unschedulable` is `true` | `kubectl cordon` or `kubectl drain` |

Lesson advice. Read events alongside conditions. A condition shows the current state, while the `Events:` section of `kubectl describe node` shows recent transitions such as image garbage-collection failures, eviction thresholds crossed, or kubelet status changes.

```bash
# Quick overview (hides False vs Unknown and hides pressure conditions)
kubectl get nodes

# Detailed conditions, taints, resources, and Events
kubectl describe node PRACTICE_NODE

# Ready status and reason per node: separates False from Unknown
kubectl get nodes -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,REASON:.status.conditions[?(@.type=="Ready")].reason'

# Every condition on one node with its status and reason
kubectl get node PRACTICE_NODE -o jsonpath='{range .status.conditions[*]}{.type}{"="}{.status}{" ("}{.reason}{")"}{"\n"}{end}'

# When did the kubelet last renew its Lease heartbeat?
kubectl get lease PRACTICE_NODE -n kube-node-lease -o jsonpath='{.spec.renewTime}{"\n"}'
```

**Pause and predict:** if a worker node becomes `Unknown`, do the containers already running on that machine stop immediately? Think about which component starts containers, which component reports status, and what happens when only the network path to the API server breaks.

<details>
<summary>Answer</summary>

Usually no. Existing containers keep running when the host and container runtime stay alive, even while the control plane has no fresh heartbeat. The node lifecycle controller marks the node's Pods not ready (so Services stop routing traffic to them), and the scheduler avoids placing new work there. Eviction only starts later, after the Pod's toleration window expires, as a control-plane decision. Always separate container liveness, kubelet reporting, and API server visibility.
</details>

This split explains why symptoms can look contradictory during a partition. A client talking directly to a Pod IP can still get replies while `kubectl get pods` shows the Pod not ready. Meanwhile, `kubectl logs` fails because the API server fetches logs from the kubelet over TCP port 10250 ([Ports and Protocols](https://v1-37.docs.kubernetes.io/docs/reference/networking/ports-and-protocols/)), even though the container's log file is still on the worker's disk.

## Taints, Evictions, and Node Failure Timing

When a node's `Ready` condition stays `False` or `Unknown`, the node lifecycle controller adds taints ([Node Status](https://v1-37.docs.kubernetes.io/docs/reference/node/node-status/), [Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/)). It adds `node.kubernetes.io/not-ready` when `Ready=False` and `node.kubernetes.io/unreachable` when `Ready=Unknown`. Normally it applies both `NoSchedule` (block new untolerating Pods) and `NoExecute` (evict existing untolerating Pods), unless cluster-wide full disruption stops the controller from adding those two `NoExecute` taints and attempts to remove them (explained below).

Unless a Pod or its controller sets its own tolerations, the default-on `DefaultTolerationSeconds` admission plugin adds `NoExecute` tolerations for both `node.kubernetes.io/not-ready` and `node.kubernetes.io/unreachable` with `tolerationSeconds: 300` ([Admission Controllers](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#defaulttolerationseconds), [Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/)). Ordinary Pods therefore stay bound to an unhealthy node for 5 minutes after the `NoExecute` taint appears, on top of the 50-second grace period before `Ready` turns `Unknown`. DaemonSet Pods receive the same tolerations with no time limit, so they are not evicted for those two taints. That delay prevents brief network blips from triggering unnecessary cluster-wide churn.

Since Kubernetes v1.29, a separate `taint-eviction-controller` inside `kube-controller-manager` performs taint-based eviction (the `SeparateTaintEvictionController` feature gate is GA and locked on in 1.37, and retired in 1.38) ([Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/), [v1.37 feature gates](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go), [v1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L230)). To disable it, replace any explicit `taint-eviction-controller` entry in `--controllers` with `-taint-eviction-controller` (or add `-taint-eviction-controller` if it is not listed explicitly) while preserving the rest of the list—including `*` if it is already present—because the controller helper stops at the first explicit match ([controller helper](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/controller-manager/app/helper.go#L59-L79)). With kubeadm's default controller list, the value is `--controllers=*,bootstrapsigner,tokencleaner,-taint-eviction-controller` ([kubeadm manifests](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go)). <!-- exam-version-literal: historical 1.29 1.37 1.38 -->

The node lifecycle controller also throttles `NoExecute` tainting during large outages so evictions do not overwhelm healthy nodes ([kube-controller-manager](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/), [node lifecycle controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/nodelifecycle/node_lifecycle_controller.go)):

- **Normal zone**: applies `NoExecute` taints at `--node-eviction-rate` (`0.1` nodes per second by default).
- **Partial disruption** (some nodes in the zone are still Ready, more than 2 nodes are not Ready, and at least `--unhealthy-zone-threshold` = `0.55` of the zone is not Ready): drops the rate to `--secondary-node-eviction-rate` (`0.01` nodes per second), or to `0` if that zone (or a single-zone cluster) has `--large-cluster-size-threshold` (`50`) nodes or fewer.
- **Full disruption in one zone** (zero Ready nodes in that zone while at least one other zone still has Ready nodes): restores the normal eviction rate so workloads move out of the failed zone.
- **Full disruption in all monitored zones** (zero Ready nodes in every zone counted by the controller; nodes carrying the `node.kubernetes.io/exclude-disruption` label are excluded from the calculation): enters master disruption mode, stops adding the `node.kubernetes.io/not-ready:NoExecute` and `node.kubernetes.io/unreachable:NoExecute` taints, and attempts to remove those two `NoExecute` taints so a control-plane partition does not wipe out the cluster (other `NoExecute` taints and local kubelet evictions are unaffected) ([node lifecycle controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/nodelifecycle/node_lifecycle_controller.go#L1049-L1107)).

| Failure signal | Kubernetes reaction | Why it matters during diagnosis |
|----------------|---------------------|---------------------------------|
| `Ready=False` | `node.kubernetes.io/not-ready` taint (`NoSchedule`, plus `NoExecute` unless master disruption pauses that `NoExecute` taint) | The kubelet is still alive and reporting a fault; read its condition message and events. |
| `Ready=Unknown` | `node.kubernetes.io/unreachable` taint (`NoSchedule`, plus `NoExecute` unless master disruption pauses that `NoExecute` taint); Pods marked not ready | The control plane has no current heartbeat; test host reachability and local services. |
| Default `tolerationSeconds: 300` | Ordinary Pods remain bound for 5 minutes after `NoExecute` appears | Delayed replacement is normal behavior, not a stuck scheduler. |
| Custom tolerations | Pods with longer or unbounded tolerations stay longer | Check each Pod's `.spec.tolerations` before assuming eviction broke. |
| Node-pressure condition | `NoSchedule` pressure taint; kubelet may evict locally | Local emergency host protection, not a voluntary disruption. |

Lesson advice. When Pods are still listed on a `NotReady` node, check five things before deleting anything manually: whether the 300-second toleration has expired, whether custom tolerations extend it, whether partial or full zone disruption throttled eviction, whether `kube-controller-manager` is healthy, and whether a network partition prevents the kubelet from learning that a Pod was deleted (in which case the old container can keep running on the isolated host until the partition heals).

Before running a status check, predict what you will see on a reachable worker under memory pressure: `Ready` stays `True`, `MemoryPressure` is `True`, and the node carries the `node.kubernetes.io/memory-pressure:NoSchedule` taint. Checking only `kubectl get nodes` misses that pressure signal completely.

## Debugging kubelet and Runtime Integration

The kubelet turns API Pod specs into running containers on a worker node ([Nodes](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/nodes/)). It registers the node, renews its Lease heartbeat, watches assigned Pods, calls the container runtime, mounts volumes, runs probes, reports Pod status, and manages **static Pods** (Pods started directly from local manifest files on the node rather than via the API server). When the kubelet stops or loses authentication to the API server, the node detaches from the control plane even though Linux keeps running.

```mermaid
flowchart TD
    K[kubelet] --> R[Registers node with API server]
    K --> L[Renews Lease heartbeat]
    K --> W[Watches assigned Pods]
    K --> M[Calls container runtime over CRI]
    K --> S[Reports node and Pod status]
    K --> H[Runs liveness, readiness, startup probes]
    K --> V[Mounts volumes]
    K --> P[Manages static Pods]
    K -.->|Stops| N[Ready becomes Unknown after 50s grace period]
    N -.->|Result| X[Pods marked not ready; evicted after toleration expires]
```

The kubelet does not create Linux containers by itself. It sends gRPC calls over a local Unix socket using the **Container Runtime Interface (CRI)** to a container runtime such as `containerd` or `CRI-O`. That runtime delegates container creation to a low-level **Open Container Initiative (OCI)** runtime such as `runc` or `crun`, which asks the Linux kernel to set up namespaces and **cgroups** (control groups that isolate and account for CPU, memory, and PIDs) ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)).

```mermaid
flowchart TD
    K[kubelet] -->|CRI gRPC over Unix socket| C[containerd / CRI-O]
    C -->|OCI spec| R[runc / crun]
    R -->|System calls| L[Linux kernel: cgroups, namespaces]
```

Lesson advice. Use this stack to read errors from the bottom up instead of restarting whichever service printed the loudest line. TLS or `x509` errors point to kubelet-to-API authentication. Socket errors point to the CRI runtime. Cgroup or mount errors point to Linux or kernel configuration. Connect to the worker (`ssh PRACTICE_NODE`), inspect the systemd unit and recent journal logs, and identify the first failure before running a restart.

```bash
# On the practice worker: inspect kubelet service state, unit, and recent errors
sudo systemctl status kubelet --no-pager
systemctl cat kubelet
sudo journalctl -u kubelet --no-pager --since "10 minutes ago" | grep -i error

# Optional: follow live kubelet logs (press Ctrl+C to stop)
sudo journalctl -u kubelet -f
```

When SSH is unavailable, the **node log query** API (stable since Kubernetes 1.36) can fetch the kubelet journal through the API server with `kubectl get --raw "/api/v1/nodes/PRACTICE_NODE/proxy/logs/?query=kubelet"` ([System Logs](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/system-logs/#log-query), [v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md)). It works only when **both** `enableSystemLogHandler: true` (default `true`) and `enableSystemLogQuery: true` (default `false`) are set in the kubelet configuration and the caller has `nodes/proxy` permission ([KubeletConfiguration v1beta1](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/)). <!-- exam-version-literal: historical 1.36 -->

| Issue | Symptom | Diagnosis | Fix |
|-------|---------|-----------|-----|
| kubelet stopped | `NotReady`, `Ready=Unknown` | `systemctl status kubelet` | Start kubelet, then find why it stopped |
| kubelet crash loop | Node flapping | `journalctl -u kubelet` | Repair the config or environment error named in logs |
| Invalid configuration | Fails to start | Parse error in logs | Fix `/var/lib/kubelet/config.yaml` or the drop-in that changed it |
| Swap enabled | Fails with `"running with swap on is not supported"` | `swapon --show`, `failSwapOn` in kubelet config | Disable swap, or set `failSwapOn: false` with `memorySwap.swapBehavior` (`NoSwap` or `LimitedSwap`) |
| cgroup v1 host | Fails to start on cgroup v1 | `stat -fc %T /sys/fs/cgroup` prints `tmpfs` | Move host to cgroup v2 (`failCgroupV1` defaults to `true`) |
| Removed flag after upgrade | Fails to start after binary upgrade | Unknown flag error in logs | Remove the retired flag from the unit, drop-in, or flags file |
| API unreachable | `Ready=Unknown` | Connection timeout in logs | Repair network path, firewall, or API endpoint |
| Client certificate problem | TLS or `x509` errors | Cert error in logs | Repair kubelet client certificate rotation |
| Container runtime down | `Ready=False`, `"container runtime is down"` | CRI errors in logs | Repair `containerd`, `CRI-O`, or `cri-dockerd` |

Three startup refusals are deliberate kubelet defaults in Kubernetes {{exam-version cka}}:

1. `failSwapOn` defaults to `true`, so the kubelet exits with `"running with swap on is not supported"` unless swap is off or `failSwapOn: false` is set alongside `memorySwap.swapBehavior` (`NoSwap` by default, or `LimitedSwap`) ([Swap memory management](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/swap-memory-management/), [`container_manager_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/cm/container_manager_linux.go)).
2. `failCgroupV1` defaults to `true` since Kubernetes 1.35 (when cgroup v1 was deprecated), so the kubelet refuses to start on a cgroup v1 host by default ([About cgroup v2](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cgroups/), [v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md)). <!-- exam-version-literal: historical 1.35 -->
3. In Kubernetes 1.37, removed cAdvisor flags such as `--containerd` fail kubelet startup if an old unit file kept them across an upgrade ([v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)). <!-- exam-version-literal: historical 1.37 -->

```bash
# Confirm kubelet is enabled across reboots and active
sudo systemctl is-enabled kubelet
sudo systemctl status kubelet
```

On a kubeadm worker node, kubelet configuration comes from several files ([Configuring each kubelet using kubeadm](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/kubelet-integration/), [`cmd/kubeadm/app/phases/kubelet/config.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/kubelet/config.go)). kubeadm downloads the cluster-wide `kubelet-config` ConfigMap, applies any kubelet config patches plus `/var/lib/kubelet/instance-config.yaml` (where kubeadm writes the node's local `containerRuntimeEndpoint` instead of passing `--container-runtime-endpoint`, since 1.34 / GA in 1.36), and writes the merged configuration to `/var/lib/kubelet/config.yaml` ([v1.34 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.34.md), [v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md)). Thus `/var/lib/kubelet/config.yaml` already contains the local endpoint and can differ from the cluster ConfigMap. `/var/lib/kubelet/kubeadm-flags.env` supplies remaining kubeadm flags, and the systemd drop-in `10-kubeadm.conf` (typically under `/usr/lib/systemd/system/kubelet.service.d/`) builds the command line. Remember to reload systemd manager configuration (the [systemd `daemon-reload`](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html) action) after editing any systemd unit or drop-in before restarting kubelet. <!-- exam-version-literal: historical 1.34 1.36 -->

The kubelet also supports its own `--config-dir` drop-in directory, reading `*.conf` files in lexical order so later files override earlier fields ([Set Kubelet Parameters Via A Configuration File](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/kubelet-config-file/)). Precedence order is strict: command-line `--feature-gates` has the **lowest** precedence (config files and drop-ins override CLI feature gates), while all other command-line flags have the **highest** precedence (overriding every file). Because the active settings can come from multiple files and flags, read the running kubelet's effective configuration directly via `/proxy/configz` instead of guessing ([Set Kubelet Parameters Via A Configuration File](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/kubelet-config-file/)).

```bash
# Inspect kubeadm's merged kubelet config, instance patch, and flags file on the node
sudo cat /var/lib/kubelet/config.yaml
sudo cat /var/lib/kubelet/instance-config.yaml
sudo cat /var/lib/kubelet/kubeadm-flags.env

# Print the systemd unit and every systemd drop-in
systemctl cat kubelet

# Read the running kubelet's effective configuration from a workstation
kubectl get --raw "/api/v1/nodes/PRACTICE_NODE/proxy/configz" | jq '.kubeletconfig'
```

### Kubelet Client Certificates

kubeadm configures automatic kubelet client certificate rotation so `/etc/kubernetes/kubelet.conf` points to the symlink `/var/lib/kubelet/pki/kubelet-client-current.pem`, which the kubelet rotates before expiry ([Troubleshooting kubeadm](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/troubleshooting-kubeadm/#kubelet-client-cert), [Certificate Management with kubeadm](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/)). Because the kubelet manages its own client certificate, `kubeadm certs renew` does not renew `kubelet.conf`. If rotation breaks and you see `x509: certificate has expired or is not yet valid`, follow the documented kubeadm repair instead of resetting the node:

1. Back up and remove `/etc/kubernetes/kubelet.conf` and `/var/lib/kubelet/pki/kubelet-client*` on the failed node.
2. Generate a new `kubelet.conf` for that node on a control plane node (syntax: `kubeadm kubeconfig user --org system:nodes --client-name system:node:PRACTICE_NODE`, adjusting the cluster name and server endpoint or passing `--config`) and copy it to `/etc/kubernetes/kubelet.conf` on the worker.
3. Restart the kubelet service on the affected worker (following the [kubeadm client certificate repair procedure](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/troubleshooting-kubeadm/#kubelet-client-cert)) and **wait** until `/var/lib/kubelet/pki/kubelet-client-current.pem` is recreated.
4. Edit `/etc/kubernetes/kubelet.conf` so both `client-certificate` and `client-key` point to `/var/lib/kubelet/pki/kubelet-client-current.pem`.
5. Restart the kubelet a second time and verify the node becomes `Ready`.

```bash
# Inspect certificate paths in kubelet.conf and config.yaml
sudo grep -i cert /etc/kubernetes/kubelet.conf /var/lib/kubelet/config.yaml

# Check whether kubelet-client-current.pem exists and when it expires
sudo ls -la /var/lib/kubelet/pki/
sudo openssl x509 -noout -enddate -in /var/lib/kubelet/pki/kubelet-client-current.pem
```

### Container Runtime and `crictl`

When the container runtime stops answering, the kubelet stays alive and keeps posting status. After the runtime has failed to answer for 30 seconds (`baseRuntimeSyncThreshold`), the kubelet reports `Ready=False` with reason `KubeletNotReady` and a message containing `container runtime is down` ([`runtime.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/runtime.go), [`kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go)). That `Ready=False` fingerprint distinguishes a runtime failure from a stopped kubelet or network partition (`Ready=Unknown`).

Use `crictl` (the CLI for CRI-compatible runtimes) to inspect containers and logs directly through the local CRI socket when the kubelet or API server cannot serve `kubectl logs` ([Debugging Kubernetes nodes with crictl](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/crictl/)). Download the `cri-tools` release matching your Kubernetes minor version.

| Issue | Symptom | Diagnosis | Fix |
|-------|---------|-----------|-----|
| `containerd` stopped | `Ready=False`, `"container runtime is down"`; new ordinary Pods stay `Pending` once tainted, while already-bound Pods may stay `Pending` or `ContainerCreating` | `systemctl status containerd` | Start `containerd` and inspect its logs |
| Socket missing or wrong path | kubelet logs CRI connection errors naming the socket | Compare socket path with `containerRuntimeEndpoint` | Start runtime or fix `containerRuntimeEndpoint` |
| Disk or inodes full | Container creation fails | `df -h` and `df -i` | Free space or inodes safely |
| Registry failure | `ImagePullBackOff` | Test registry DNS, TLS, and auth | Fix network, DNS, or pull secrets |
| Cgroup or kernel error | Random container exits | Check runtime logs and `dmesg` | Fix cgroup driver or host limits |

```bash
# Inspect containerd service, CRI socket, containers, and images
sudo systemctl status containerd
sudo journalctl -u containerd --since "10 minutes ago"
ls -la /run/containerd/containerd.sock
sudo crictl info
sudo crictl ps
sudo crictl images
```

Compare this example `/etc/crictl.yaml` with your node's actual runtime socket ([Debugging Kubernetes nodes with crictl](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/crictl/)). If `/etc/crictl.yaml` is not configured, pass `--runtime-endpoint unix:///run/containerd/containerd.sock` right after `crictl`.

```bash
# Example /etc/crictl.yaml content for containerd (preview only)
cat <<'EOF'
runtime-endpoint: unix:///run/containerd/containerd.sock
image-endpoint: unix:///run/containerd/containerd.sock
timeout: 10
debug: false
EOF

# Inspect all containers (including exited) and read logs directly from CRI
sudo crictl ps -a
sudo crictl logs CONTAINER_ID
sudo crictl inspect CONTAINER_ID
```

Worked example: `kubectl describe node PRACTICE_NODE` shows `Ready=False` with `"container runtime is down"`, and SSH works. `systemctl status kubelet` is active, while `journalctl -u kubelet` repeats `Container runtime sanity check failed` against `unix:///run/containerd/containerd.sock`. Lesson advice. Do not restart kubelet first; it is only reporting a dead dependency. Inspect `systemctl status containerd`, check the socket and containerd logs, and repair containerd before checking kubelet again.

## Resource Pressure, Local Evictions, and Host Survival

Worker nodes have finite memory, disk space, inodes, and process/thread IDs. When available host resources fall below configured thresholds, the kubelet asserts `MemoryPressure`, `DiskPressure`, or `PIDPressure` and starts **node-pressure eviction** to keep the host operating system alive ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)).

```mermaid
mindmap
  root((Resource Pressure))
    Memory
      memory.available below threshold
      MemoryPressure and local eviction
      Check: free -m and /proc/meminfo
    Disk
      nodefs, imagefs, or containerfs bytes or inodes low
      DiskPressure; reclaim depends on filesystem layout
      Check: df -h and df -i
    PID
      pid.available below threshold
      PIDPressure; unable to fork
      Check: pid_max, threads-max, and /proc/loadavg
```

Node-pressure eviction is different from control-plane eviction after a node goes `NotReady` and from a voluntary `kubectl drain` ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)). Because node-pressure eviction is local emergency host protection, the kubelet ignores **PodDisruptionBudgets (PDBs)** (policies limiting concurrent voluntary Pod disruptions). For a **soft** threshold (which waits for `evictionSoftGracePeriod` before acting), the kubelet uses the smaller of `evictionMaxPodGracePeriod` and the Pod's `terminationGracePeriodSeconds` (when the Pod sets one) ([`eviction_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/eviction_manager.go#L428-L447)). For a **hard** threshold, the kubelet does not use the Pod's `terminationGracePeriodSeconds` and there is no waiting period before eviction begins; the docs summarize hard eviction as immediate (0s grace), while the Kubernetes {{exam-version cka}} kubelet eviction manager passes a 1-second override (`immediateEvictionGracePeriodSeconds = 1`) and the container runtime path enforces a 2-second minimum container stop timeout (`minimumGracePeriodInSeconds = 2`) ([`eviction_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/eviction_manager.go), [`kuberuntime_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_manager.go), [`kuberuntime_container.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go)).

### Default Hard Thresholds and the Partial-Override Trap

On Linux, the kubelet's five default hard eviction thresholds are ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/), [`defaults_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/defaults_linux.go)):

- `memory.available<100Mi`
- `nodefs.available<10%`
- `nodefs.inodesFree<5%`
- `imagefs.available<15%`
- `imagefs.inodesFree<5%`

Those defaults apply **only** when you set no `evictionHard` signal at all ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)). If you specify even one `evictionHard` signal, every unlisted default signal is set to zero (disabled) unless you list all five or set `mergeDefaultEvictionSettings: true` (added in Kubernetes 1.33; default `false`) ([v1.33 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.33.md), [`kubelet/config/v1beta1/types.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubelet/config/v1beta1/types.go)). <!-- exam-version-literal: historical 1.33 -->

```yaml
# Listing all five signals (or setting mergeDefaultEvictionSettings: true) preserves every default protection.
evictionHard:
  memory.available: "100Mi"
  nodefs.available: "10%"
  nodefs.inodesFree: "5%"
  imagefs.available: "15%"
  imagefs.inodesFree: "5%"
```

The kind cluster in this module's exercise demonstrates that trap directly. kind sets `evictionHard` to `0%` for `nodefs.available`, `nodefs.inodesFree`, and `imagefs.available` (because a kind container shares the host disk) and leaves `mergeDefaultEvictionSettings: false` ([kind kubeadm config](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeadm/config.go)). Because `memory.available` and `imagefs.inodesFree` are unlisted, they are disabled too. Lesson advice. Never copy kind's `evictionHard` snippet into a production cluster.

### Reclaim Order and Pod Eviction Ranking

When a threshold is crossed, the kubelet sets the matching pressure condition and the control plane adds the matching `NoSchedule` taint ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)). Before evicting Pods for disk pressure, the kubelet tries node-level garbage collection, and the exact reclaim steps depend on the node's filesystem layout ([`eviction/helpers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go)):

- **Shared filesystem** (no separate `imagefs`): `nodefs` pressure removes dead Pods and unused containers first, then unused images.
- **Separate combined `imagefs`**: `nodefs` pressure has no container or image reclaim functions (it moves to Pod eviction), while `imagefs` pressure removes unused containers first and then unused images.
- **Split `imagefs` and `containerfs`** (`KubeletSeparateDiskGC`, Beta and enabled by default since Kubernetes 1.31): `imagefs` pressure runs image garbage collection alone, and `containerfs` pressure runs container garbage collection alone; `containerfs` thresholds follow `nodefs` or `imagefs` automatically rather than being configured separately ([feature gates](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go)). <!-- exam-version-literal: historical 1.31 -->

If node-level reclaim is not enough, the kubelet ranks Pods for eviction—and it does **not** rank by QoS class ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/), [`eviction/helpers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go)):

- **Memory and disk space (`nodefs.available`, `imagefs.available`)**: Pods whose usage exceeds their request for the pressured resource rank first, ordered by lower **Pod Priority** first, then by larger `usage - request` first.
- **Inodes and PIDs**: because Pods have no inode or PID requests, the documented primary sort is lower **Pod Priority** first (the implementation also breaks ties by reported usage).

**Pause and predict:** if a Pod using an **`emptyDir`** volume (ephemeral node-local storage tied to one Pod's lifetime) is evicted because of memory or disk pressure, what happens to the data in that volume?

<details>
<summary>Answer</summary>

The data in `emptyDir` is lost. `emptyDir` lives only for that Pod instance on that node, so eviction deletes its local contents even if a controller creates a healthy replacement Pod elsewhere.
</details>

### Diagnosing Memory, Disk, and PID Pressure

To classify a Pod's QoS class in Kubernetes {{exam-version cka}} (where Pod-level resources are Beta and enabled by default since 1.34) ([Pod Quality of Service Classes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/)): <!-- exam-version-literal: historical 1.34 -->

- `Guaranteed`: positive CPU and memory requests equal limits (at the Pod level if Pod-level resources are set, otherwise on every container).
- `BestEffort`: no CPU or memory requests or limits on any container or at the Pod level (the Pod may still request or limit other resources).
- `Burstable`: does not meet `Guaranteed`, and at least one container (or the Pod-level spec) sets a CPU or memory request or limit.

Notice how QoS interacts with eviction ranking: any positive memory use puts a `BestEffort` Pod above its zero request, in the same above-request group as a `Burstable` Pod exceeding its memory request. Within that group, a lower-priority `Burstable` Pod is evicted before a higher-priority `BestEffort` Pod ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)).

Two kubelet features improve memory diagnostics in Kubernetes {{exam-version cka}}. **Pressure Stall Information (PSI)** metrics (enabled by default in 1.34 and Stable in 1.36) collect node, Pod, and container contention metrics for CPU, memory, and I/O; they require Linux kernel 4.20 or later and cgroup v2 ([Node Metrics](https://v1-37.docs.kubernetes.io/docs/reference/instrumentation/node-metrics/), [v1.37 feature gates](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go)). In Kubernetes 1.37, `HugepageAwareEviction` (Beta, enabled by default) subtracts hugepage-reserved memory from `memory.available` so nodes with hugepages trigger `MemoryPressure` accurately instead of undercounting used RAM ([v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)). Keep in mind that `free -m` is a host-level snapshot, whereas the kubelet computes `memory.available` from cgroupfs as `capacity - workingSet` (excluding `inactive_file`), so the two numbers can differ during a `MemoryPressure` incident ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#eviction-signals)). <!-- exam-version-literal: historical 1.34 1.36 1.37 -->

```bash
# Check node conditions from the API
kubectl describe node PRACTICE_NODE | grep -A 10 Conditions

# On the node: memory usage and top memory processes
free -m
grep -E "MemTotal|MemFree|MemAvailable" /proc/meminfo
ps aux --sort=-%mem | head -20

# Cluster-wide Pod memory usage (requires metrics-server)
kubectl top pods -A --sort-by=memory
```

For `DiskPressure`, inspect both bytes (`df -h`) and inodes (`df -i`). A disk with free gigabytes still rejects new files when inodes reach zero. Measure journal usage with `journalctl --disk-usage` ([`journalctl(1)`](https://www.freedesktop.org/software/systemd/man/latest/journalctl.html)) and list exited containers for inspection only. Leave container and image cleanup to the kubelet, because manual deletion can remove the last terminated container and its logs or delete containers the kubelet expects to exist ([Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/), [Garbage Collection](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/garbage-collection/)).

```bash
# On the node: disk bytes, inodes, large files on /, journal size, and exited containers
df -h
df -i
sudo du -sh /var/lib/containerd/*
sudo du -sh /var/log/*
sudo find / -xdev -type f -size +100M -exec ls -lh {} \;
sudo journalctl --disk-usage
sudo crictl ps -a --state exited
```

For `PIDPressure`, remember that Linux **threads** consume PIDs just like processes ([PID Limiting](https://v1-37.docs.kubernetes.io/docs/concepts/policy/pid-limiting/), [`pidlimit_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/stats/pidlimit/pidlimit_linux.go)). The kubelet calculates the host's effective PID ceiling as the **minimum** of `/proc/sys/kernel/pid_max` and `/proc/sys/kernel/threads-max`, and reads the active task (process + thread) count from the denominator of field 4 of `/proc/loadavg` (also exposed under `.node.rlimit` in `/stats/summary`). Counting processes with `ps -e | wc -l` misses threads and hides a failed `ps` as zero. On modern 64-bit systemd hosts, `50-pid-max.conf` already sets `kernel.pid_max = 4194304` ([systemd `50-pid-max.conf`](https://github.com/systemd/systemd/blob/main/sysctl.d/50-pid-max.conf)). Never write a smaller fixed value such as `65536` into `pid_max`, and compare both `pid_max` and `threads-max` before raising the lower binding limit ([Linux kernel `pid_max`](https://docs.kernel.org/admin-guide/sysctl/kernel.html)).

```bash
# On the node: read both task limits and the current Linux task (process + thread) count
cat /proc/sys/kernel/pid_max
cat /proc/sys/kernel/threads-max
awk '{split($4,a,"/"); print "active_tasks=" a[2]}' /proc/loadavg

# Inspect task count per user (includes threads via -L)
ps -eLo user= | sort | uniq -c | sort -rn | head
```

Lesson advice. Separate emergency relief from the permanent fix. If a host is seconds from lockup, contain the runaway workload first. If spare cluster capacity exists and the culprit is unclear, cordon the node and gather evidence before draining.

## Network, Shutdown, and Recovery Paths

A worker node with healthy local services and ample resources still fails cluster duties if its network paths break. Separate each path by destination: API server reachability carries heartbeats and Pod updates; registry reachability serves image pulls; host DNS resolves external names (cluster Service DNS applies inside Pods, not on the host's `/etc/resolv.conf`); **CNI** (Container Network Interface) routing carries Pod-to-Pod traffic; SSH proves only management reachability.

```mermaid
flowchart LR
    Node -->|TCP 6443| API[API Server]
    Node -->|CNI-dependent| Nodes[Other Nodes]
    Node -->|port 53| DNS[DNS Servers]
    Node -->|TCP 443| Reg[Container Registry]
    style API stroke:#f66,stroke-width:2px
```

Test API health with `/livez` and `/readyz`; `/healthz` has been deprecated since Kubernetes v1.16 ([Kubernetes API health endpoints](https://v1-37.docs.kubernetes.io/docs/reference/using-api/health-checks/)). Note that `curl -k` skips TLS certificate verification, so it tests network reachability rather than certificate trust. <!-- exam-version-literal: historical 1.16 -->

```bash
# On the node: check network reachability, API health, resolver, firewall, and routes
ping -c 3 API_SERVER
curl -k https://API_SERVER:6443/livez
curl -k https://API_SERVER:6443/readyz
cat /etc/resolv.conf
nslookup REGISTRY_HOST
sudo iptables -L -n
sudo firewall-cmd --list-all  # On firewalld hosts
ip addr
ip route
```

| Issue | Symptom | Diagnosis | Fix |
|-------|---------|-----------|-----|
| Firewall blocking 6443 | API unreachable, `Ready=Unknown` | `nc -vz API_SERVER 6443` or `curl -vk https://API_SERVER:6443/readyz` | Open required firewall path |
| Host DNS failure | Registry or API hostname lookup fails | `nslookup REGISTRY_HOST` | Fix `/etc/resolv.conf` or upstream DNS |
| Node IP changed | `NotReady` or broken routing | Compare Node `InternalIP` with `ip addr` | Reconfigure node IP or rejoin |
| CNI plugin broken | Pod networking fails; `Ready=False` with network-not-ready message | Check CNI Pods and `/etc/cni/net.d` | Repair CNI daemon or config |
| MTU mismatch | Intermittent cross-node drops | Compare interface MTUs across nodes | Align MTU settings |

### Required Ports

**Worker node listening ports** ([Ports and Protocols](https://v1-37.docs.kubernetes.io/docs/reference/networking/ports-and-protocols/)):

| Port | Protocol | Component | Used by |
|------|----------|-----------|---------|
| 10250 | TCP | kubelet API (`logs`, `exec`, `port-forward`, metrics) | Self, control plane |
| 10256 | TCP | `kube-proxy` health check | Self, load balancers |
| 30000-32767 | TCP and UDP | NodePort Services (default range) | All |

Workers connect **outbound** to the control plane on TCP port `6443` (API server); port `6443` does not listen on a worker node. Conversely, `kubectl logs`, `kubectl exec`, and `kubectl port-forward` connect **from** the API server **to** the worker's port `10250`, so blocking `10250` breaks those commands while the node stays `Ready`.

**Control plane ports (for reference)** ([Ports and Protocols](https://v1-37.docs.kubernetes.io/docs/reference/networking/ports-and-protocols/), [kube-scheduler](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-scheduler/), [kube-controller-manager](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/), [kubeadm manifests](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go)):

| Port | Protocol | Component | Bind behavior and reachability |
|------|----------|-----------|-------------------------------|
| 6443 | TCP | `kube-apiserver` | Listens for all nodes and clients (test this from workers) |
| 2379-2380 | TCP | `etcd` | Client and peer API used by `kube-apiserver` and `etcd` |
| 10259 | TCP | `kube-scheduler` | Defaults `--bind-address` to `0.0.0.0`, but `kubeadm` binds it to `127.0.0.1` (loopback only on control plane) |
| 10257 | TCP | `kube-controller-manager` | Defaults `--bind-address` to `0.0.0.0`, but `kubeadm` binds it to `127.0.0.1` (loopback only on control plane) |

### Graceful and Non-Graceful Node Shutdown

**Graceful node shutdown** lets the kubelet detect an OS shutdown and terminate Pods cleanly ([Node Shutdowns](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-shutdown/)). On Linux, `GracefulNodeShutdown` has been Beta and enabled by default since v1.21 (using systemd inhibitor locks); on Windows, `WindowsGracefulNodeShutdown` has been Beta and enabled by default since v1.34; and priority-based shutdown (`GracefulNodeShutdownBasedOnPodPriority`) has been Beta and enabled by default since v1.24 ([feature gates](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go)). Enabled does not mean active: check `shutdownGracePeriodByPodPriority` first. A non-empty `shutdownGracePeriodByPodPriority` list activates graceful shutdown even when `shutdownGracePeriod` and `shutdownGracePeriodCriticalPods` are zero ([`nodeshutdown_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/nodeshutdown/nodeshutdown_manager.go)). With the feature gate enabled, graceful shutdown is inactive when both `shutdownGracePeriodByPodPriority` is empty and `shutdownGracePeriod` is `0s`. When active, the kubelet sets `Ready=False` (`KubeletNotReady`, message `"node is shutting down"`), rejects new Pods, and terminates regular Pods before critical Pods with message `"Pod was terminated in response to imminent node shutdown."` ([`nodeshutdown_manager_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/nodeshutdown/nodeshutdown_manager_linux.go)). <!-- exam-version-literal: historical 1.21 1.24 1.34 -->

**Non-graceful node shutdown** occurs when a host powers off without kubelet detecting it, leaving StatefulSet Pods stuck `Terminating` with volumes still attached ([Node Shutdowns](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-shutdown/)). The `node.kubernetes.io/out-of-service` recovery taint has been Stable since Kubernetes 1.28: <!-- exam-version-literal: historical 1.28 -->

- `NoSchedule` blocks new untolerating Pods, but does **not** start deleting running Pods.
- `NoExecute` makes the taint-eviction controller start deleting running Pods that lack a matching toleration ([`taint_eviction.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/tainteviction/taint_eviction.go)).
- With either effect, once the node is not `Ready`, the Pod garbage collector checks for the `node.kubernetes.io/out-of-service` taint key (without testing Pod tolerations) and force-deletes Pods that are already `Terminating`, allowing the attach/detach controller to detach their volumes ([`gc_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podgc/gc_controller.go), [`attachdetach/reconciler.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/attachdetach/reconciler/reconciler.go)).

Add the taint only after confirming the node is powered off and will stay off during recovery, then remove it once the node returns and Pods have moved.

```bash
# Preview only: apply NoExecute only after confirming the host is powered off
kubectl taint nodes PRACTICE_NODE --dry-run=client node.kubernetes.io/out-of-service=nodeshutdown:NoExecute

# Preview only: remove the taint after Pods have moved and the node has recovered
kubectl taint nodes PRACTICE_NODE --dry-run=client node.kubernetes.io/out-of-service=nodeshutdown:NoExecute-
```

Kubernetes 1.37 adds alpha Node lifecycle conditions (`GracefulNodeShutdownInProgress`, `DrainInProgress`, `MaintenanceInProgress`) behind the off-by-default `NodeLifecycleConditions` feature gate ([v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md), [v1.37 feature gates](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go)). Expect not to see them on default or exam clusters. **Kubernetes 1.38 difference:** `kubectl` 1.38 can write `DrainInProgress` and `Drained` during `kubectl drain` and `kubectl uncordon`, but only when `KUBECTL_DRAIN_NODE_CONDITIONS=true` is set; it is off by default ([v1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L431), [`drain.go` v1.38.0](https://github.com/kubernetes/kubernetes/blob/v1.38.0/staging/src/k8s.io/kubectl/pkg/cmd/drain/drain.go#L294-L297), [`helpers.go` v1.38.0](https://github.com/kubernetes/kubernetes/blob/v1.38.0/staging/src/k8s.io/kubectl/pkg/cmd/util/helpers.go#L435-L446)). <!-- exam-version-literal: historical 1.37 1.38 -->

### Cordon, Drain, Reset, Rejoin, and Delete

```mermaid
flowchart TD
    A{Node NotReady?} -->|Yes| R{Ready condition?}
    R -->|False| B{Can SSH to node?}
    R -->|Unknown| B
    B -->|NO| D[Check VM or cloud console]
    B -->|YES| C{kubelet running?}
    C -->|YES| E[Read Ready message, logs, runtime, certs, API path]
    C -->|NO| F[Read why it stopped, then start kubelet]
    E --> G{Still NotReady?}
    F --> G
    G -->|Yes| H[Drain, reset, and rejoin or replace node]
```

`kubectl cordon` sets `spec.unschedulable: true` on the Node, and the control plane's node lifecycle controller reconciles that field into the `node.kubernetes.io/unschedulable:NoSchedule` taint ([Safely Drain a Node](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/safely-drain-node/), [Node Status](https://v1-37.docs.kubernetes.io/docs/reference/node/node-status/), [Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/)). That blocks ordinary scheduling without evicting existing Pods. Pods that tolerate `node.kubernetes.io/unschedulable` (such as DaemonSet Pods) and Pods bound directly with `spec.nodeName` can still run on a cordoned node. `kubectl drain` cordons the node and evicts eligible Pods via the Eviction API, honoring PodDisruptionBudgets ([`kubectl drain`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_drain/), [API-initiated Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/api-eviction/)).

```bash
# Preview cordon, drain, and uncordon (flags before any -- separator)
kubectl cordon PRACTICE_NODE --dry-run=client
kubectl drain PRACTICE_NODE --dry-run=client --ignore-daemonsets
kubectl uncordon PRACTICE_NODE --dry-run=client
```

Before rebuilding a kubeadm worker, back up needed `emptyDir` and node-local volume data. Add `--delete-emptydir-data` only after confirming those ephemeral contents can be discarded. DaemonSet Pods and mirror Pods for static Pods stay bound during drain, and evicted Pods can stay bound while `Terminating`.

1. **Plan the drain (control plane).** Record labels and taints, preview the drain (note that a `--dry-run=client` [preview](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_drain/) does not prove PodDisruptionBudgets will allow live eviction), and list Pods bound to the node. If you are walking through this list as a `--dry-run=client` preview, skip the polling loop in step 4 (because no Node was deleted, Pods remain bound and the loop will time out after 120 seconds).

   ```bash
   NODE=PRACTICE_NODE
   kubectl get node "$NODE" -o yaml
   kubectl drain "$NODE" --dry-run=client --ignore-daemonsets
   kubectl get pods -A --field-selector "spec.nodeName=$NODE"
   kubectl get pods -A -o wide
   ```

   Confirm needed local data is saved and replacement Pods are healthy elsewhere before proceeding. If a live drain times out because the kubelet is stopped and evicted Pods stay `Terminating`, continue after those same checks for workloads that can move now; Pods that require the old Pod identity to be removed first (such as StatefulSet Pods with the same name) wait until the old Pod is gone—in this rebuild, deleting the old Node object in step 4 triggers orphan Pod garbage collection (alternatively, if the node is not being rebuilt, the old Pod clears once kubelet recovers or, for a confirmed powered-off node, through the `node.kubernetes.io/out-of-service` recovery path above). Resolve any other drain blockers, such as a PodDisruptionBudget, before moving on.

2. **Plan the join command (control plane).** Inspect `kubeadm token create --help` to review `--print-join-command` (endpoint, token, and CA hash) before resetting the worker, without generating credentials prematurely.

   ```bash
   kubeadm token create --help
   ```

3. **Plan the worker reset.** `kubeadm reset` stops kubelet, unmounts kubelet mounts, and removes Kubernetes-managed containers outside the Eviction API ([`kubeadm reset`](https://v1-37.docs.kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-reset/)). Preserve custom static Pod manifests outside `/etc/kubernetes` first, note any custom `--cri-socket`, and confirm old workloads have stopped before deleting the Node object.

   ```bash
   kubeadm reset --help
   ```

4. **Control plane — delete the old Node object and wait for bound Pods to clear.** Deleting the old Node clears any previous cordon and removes any lingering `Ready` status that would make `kubeadm join` reject a same-name rejoin ([`join/kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/cmd/phases/join/kubelet.go#L171-L185)). After waiting briefly (40 seconds by default) to confirm the Node is still missing, the Pod garbage collector deletes orphaned Pods bound to that Node, letting controllers (including StatefulSets) create replacements ([`gc_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podgc/gc_controller.go#L49-L51), [Force Delete StatefulSet Pods](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/)). Wait until no Pods remain bound to `$NODE` before reusing its name.

   ```bash
   # Preview node deletion only
   kubectl delete node "$NODE" --dry-run=client

   # Live rebuild only (skip during a --dry-run=client preview): poll until no Pods remain bound to NODE
   (
     [[ -n ${NODE:-} ]] || exit 1
     SECONDS=0
     while true; do
       pods=$(kubectl get pods -A --field-selector "spec.nodeName=$NODE" --request-timeout=5s -o 'jsonpath={range .items[*]}{.metadata.namespace}/{.metadata.name}{"\n"}{end}') || exit $?
       [[ -z "$pods" ]] && exit 0
       if (( SECONDS >= 120 )); then
         printf 'Timed out waiting for pods bound to %s:\n%s\n' "$NODE" "$pods" >&2
         exit 1
       fi
       sleep 2
     done
   )
   ```

5. **Plan the rejoin (worker).** Review `kubeadm join --help`, matching the endpoint, `--token`, `--discovery-token-ca-cert-hash`, and any custom `--node-name` or `--cri-socket`, then restore saved static Pod manifests after joining.

   ```bash
   kubeadm join --help
   ```

6. **Control plane — verify readiness and restore metadata.** Confirm `Ready=True` without `SchedulingDisabled`, then compare labels and taints with step 1.

   ```bash
   kubectl wait --for=create "node/$NODE" --timeout=120s
   kubectl wait --for=condition=Ready "node/$NODE" --timeout=120s
   kubectl get nodes
   kubectl label node "$NODE" pool=batch --dry-run=client
   kubectl taint node "$NODE" pool=batch:NoSchedule --dry-run=client
   ```

Lesson advice. After any node recovery or rebuild, verify more than `Ready=True`: compare labels, taints, container runtime version, CNI configuration, kubelet `configz`, and allocatable resources against the rest of the worker pool; confirm DaemonSet Pods and storage plugins (such as CSI node daemons) are healthy before scheduling volume-backed workloads; and run a small test Pod that schedules onto the worker and resolves cluster DNS.

## Patterns & Anti-Patterns

Lesson advice. Repeatable diagnostic habits preserve evidence and limit blast radius across both CKA tasks and production clusters.

| Pattern | When to Use | Why It Works | Scaling Considerations |
|---------|-------------|--------------|------------------------|
| Control-plane view first | Any node alert or CKA task | Classifies `Ready` (`False` vs `Unknown`), pressure, taints, and events before changing host state | Capture `kubectl describe node` snapshots during incidents. |
| Node-local evidence second | API reports unhealthy status while host may be up | `systemctl`, `journalctl`, `crictl`, and `/proc` show local causes hidden from the API | Standardize SSH and host diagnostics across node images. |
| Effective `configz` over files | Threshold, endpoint, or shutdown behavior surprises you | Shows the final merged kubelet config across files, drop-ins, and flags | Diff `configz` across nodes in a pool to catch drift. |
| Cordon before uncertain repair | You need time to inspect without taking new ordinary Pods | Limits new placement while preserving local evidence | Alert on long-cordoned nodes so capacity is not forgotten. |
| Drain before planned maintenance | Reboot, patch, reset, or decommission | Uses the Eviction API and honors PodDisruptionBudgets | Check PDBs and spare capacity before draining multiple nodes. |
| Runtime-aware cleanup | Disk pressure from images, containers, or logs | Lets kubelet run container/image GC and journald rotate its own logs | Tune GC thresholds and log rotation to prevent recurrence. |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Restarting kubelet before reading logs | Erases timing clues and hides runtime or cert dependencies | Capture `systemctl status` and recent `journalctl` output first. |
| Reading only `kubectl get nodes` `STATUS` | `NotReady` hides `False` vs `Unknown`, and pressure never appears there | Read the `Ready` status, reason, and message plus pressure conditions. |
| Treating `cordon` as complete isolation or evacuation | Existing Pods keep running, and tolerating or `nodeName`-bound Pods can still land | Use `drain` to evict eligible Pods before maintenance. |
| Deleting a `NotReady` Node immediately | Triggers orphan Pod GC and replacement before you verify host or volume state | Drain when reachable, check power/storage impact, then delete only when replacing. |
| Overriding one `evictionHard` signal alone | Every unlisted default signal drops to zero (unless `mergeDefaultEvictionSettings: true` is set) | List all five signals or set `mergeDefaultEvictionSettings: true`, then verify via `configz`. |
| Running `rm -rf` in `/var/lib/containerd` or bulk `crictl rm` | Corrupts runtime state or deletes previous-container logs | Let kubelet handle container/image GC and use journald for system logs. |
| Assuming pressure eviction honors PDBs | Node-pressure eviction is emergency host protection and ignores PDBs | Separate pressure eviction from voluntary `kubectl drain`. |

## Decision Framework

Lesson advice. Ask four questions in order: can the API server see fresh heartbeats; can you reach the host via SSH or console; are kubelet and the container runtime healthy locally; and should the node be repaired in place or drained and replaced?

```mermaid
flowchart TD
    A[Node alert or failed Pod] --> B[Run kubectl get nodes and describe node]
    B --> C{Ready condition?}
    C -->|True with pressure| D[Inspect memory, disk, inodes, PIDs, and Pod requests]
    C -->|False| E[SSH and inspect named dependency: runtime, CNI, shutdown]
    C -->|Unknown| F[Test host reachability and API path on 6443]
    D --> G{Immediate host risk?}
    E --> H{Clear service or config repair?}
    F --> I{Host reachable outside API?}
    G -->|Yes| J[Cordon, contain culprit, drain if needed]
    G -->|No| K[Collect evidence and fix requests or daemons]
    H -->|Yes| L[Repair service, verify Ready and cleared taints]
    H -->|No| M[Drain, reset, rejoin, or replace]
    I -->|Yes| E
    I -->|No| N[Use cloud/VM console, out-of-service taint if powered off, or delete after impact check]
```

| Situation | First Move | Next Check | Avoid |
|-----------|------------|------------|-------|
| `Ready=Unknown`, SSH fails | Check VM or cloud console | Host power state and path to API port 6443 | Deleting the Node before confirming power and storage state. |
| `Ready=Unknown`, SSH works | Check `systemctl status kubelet` and API path on 6443 | kubelet journal, client cert expiry, firewall, routes | Assuming containers stopped just because the API says `Unknown`. |
| `Ready=False` | Read the `Ready` condition message | Named dependency: `containerd`, CNI, or shutdown state | Restarting kubelet when the message says `container runtime is down`. |
| `MemoryPressure=True` | Compare top memory users with requests | Pod Priority, usage minus request, DaemonSets, host daemons | Raising eviction thresholds during active pressure. |
| `DiskPressure=True` | Check `df -h`, `df -i`, `/var/log`, and runtime storage | Kubelet GC, journald disk usage, filesystem layout | Manual `rm -rf` inside `/var/lib/containerd`. |
| `PIDPressure=True` | Compare `pid_max`, `threads-max`, and `/proc/loadavg` tasks | Top task-creating users (`ps -eLo user=`) | Writing a smaller fixed value like `65536` into `pid_max`. |
| Planned reboot | Cordon, drain, reboot, validate, uncordon | PDBs, DaemonSet pods, graceful shutdown config | Cordoning alone and assuming Pods moved. |

## Did You Know?

- **`NotReady` hides two different failures**: `kubectl get nodes` prints `NotReady` for both `Ready=False` (kubelet is reporting a fault) and `Ready=Unknown` (no heartbeat for 50 seconds), so the `STATUS` column cannot tell a stopped runtime from a stopped kubelet ([`printNode`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)).
- **Default failover delay is built in**: ordinary Pods get `tolerationSeconds: 300` for `node.kubernetes.io/not-ready` and `node.kubernetes.io/unreachable` `NoExecute` taints via `DefaultTolerationSeconds`, on top of the 50-second monitor grace period ([Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/)).
- **Lease heartbeats protect the API server**: kubelet renews a small Lease in `kube-node-lease` every 10 seconds and updates full Node `.status` only on change or every 5 minutes ([Nodes](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/nodes/)).
- **Hard eviction has no waiting window**: node-pressure eviction ignores PodDisruptionBudgets; hard thresholds start immediately (0s wait), with the Kubernetes {{exam-version cka}} kubelet using a 1-second eviction override and a 2-second minimum container stop timeout ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/), [`eviction_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/eviction_manager.go)).
- **Graceful shutdown needs active periods**: the Linux gate is on by default, but graceful shutdown stays inactive unless either `shutdownGracePeriodByPodPriority` is non-empty or `shutdownGracePeriod` is non-zero ([Node Shutdowns](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-shutdown/), [`nodeshutdown_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/nodeshutdown/nodeshutdown_manager.go)).

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Skipping local kubelet checks | `kubectl` is already open, so engineers keep querying the API while the node agent is down. | SSH to the worker and inspect `sudo systemctl status kubelet` and `journalctl -u kubelet` before restarting. |
| Treating `NotReady` as one fault | `kubectl get nodes` prints `NotReady` for both `Ready=False` and `Ready=Unknown`. | Read `Ready` status, reason, and message with `kubectl describe node` or custom columns. |
| Missing pressure conditions | `kubectl get nodes` never prints `MemoryPressure`, `DiskPressure`, or `PIDPressure`. | Inspect all Node conditions, taints, and recent events. |
| Deleting a reachable Node before draining | Deleting the API object feels faster, but triggers orphan Pod GC without orderly eviction. | Drain reachable nodes with `kubectl drain`, reset if rebuilding, and delete only when replacing. |
| Forgetting `--ignore-daemonsets` on drain | DaemonSet Pods are recreated by the DaemonSet controller if deleted and block plain `kubectl drain`. | Pass `--ignore-daemonsets` and add `--delete-emptydir-data` only when local ephemeral data can be lost. |
| Restarting kubelet for a dead runtime | Kubelet logs show CRI errors, making the runtime failure look like a kubelet bug. | Check `systemctl status containerd`, the CRI socket, and `sudo crictl info` first. |
| Checking only disk bytes or only processes | Exhausted inodes block writes with gigabytes free, and Linux threads consume PIDs alongside processes. | Check both `df -h` and `df -i`, and compare `pid_max`, `threads-max`, and `/proc/loadavg` task totals. |
| Skipping systemd unit reload | Edited systemd unit files and drop-ins are not loaded until systemd reloads them. | Reload systemd unit files (see [`systemctl(1)`](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html)) before restarting kubelet. |
| Ignoring network direction and bind addresses | SSH works while port 6443 or 10250 is blocked, or engineers probe loopback-bound 10257/10259 from a worker. | Test outbound `6443` from the worker, verify `10250` from the control plane, and check CNI and routes. |

## Quiz

<details>
<summary>Question 1: A worker node shows <code>NotReady</code>, its <code>Ready</code> condition is <code>Unknown</code> with reason <code>NodeStatusUnknown</code>, and clients can still reach Pods on that node by Pod IP. What should you conclude first?</summary>

1. All containers on the node have definitely stopped.
2. The control plane has lost reliable heartbeat visibility, while local containers may still be running.
3. The scheduler is broken because it has not instantly replaced every Pod.
4. The Node object must be deleted before any other check.

**Answer:** Option 2 is correct. `Ready=Unknown` (`NodeStatusUnknown`) means the node lifecycle controller has not received a heartbeat within the 50-second grace period, not that local processes died. Option 1 confuses API visibility with runtime state. Option 3 ignores the default 300-second `NoExecute` toleration. Option 4 is unsafe because deleting the Node triggers orphan Pod garbage collection before you check host reachability and storage state.
</details>

<details>
<summary>Question 2: During a CKA task, <code>kubectl describe node PRACTICE_NODE</code> shows <code>MemoryPressure=True</code>, and a new <code>BestEffort</code> Pod stays <code>Pending</code>. What should you investigate and why?</summary>

1. Investigate memory usage, Pod requests, the `node.kubernetes.io/memory-pressure` taint, the Pod's `PodScheduled` condition, and kubelet eviction events.
2. Delete the `kube-system` namespace because the scheduler is stuck.
3. Assume the Pod image is invalid because `Pending` always means an image pull error.
4. Restart `kube-apiserver` because node pressure is computed inside etcd.

**Answer:** Option 1 is correct. With `MemoryPressure=True`, the control plane adds `node.kubernetes.io/memory-pressure:NoSchedule`, and the scheduler keeps untolerating Pods off that node (in Kubernetes {{exam-version cka}} source, DaemonSet Pods receive that toleration from the DaemonSet controller regardless of QoS class, while ordinary non-`BestEffort` Pods receive it only if the optional default-off `PodTolerationRestriction` admission plugin is enabled—ordinary `BestEffort` Pods do not receive QoS-based admission defaulting). Because the Kubernetes {{exam-version cka}} scheduler aggregates filter failures into the generic `FailedScheduling` message `node(s) had untolerated taint(s)` without naming the node or taint key—and because `Pending` also covers container image download time after scheduling—check the Pod's `PodScheduled` condition and compare the node's taints against the Pod's tolerations. Option 2 is destructive. Option 3 confuses scheduling failure with image pull errors. Option 4 blames the control plane for a condition reported by the kubelet.
</details>

<details>
<summary>Question 3: A node's <code>Ready</code> condition is <code>False</code> with message <code>container runtime is down</code>, and kubelet logs repeat connection errors for <code>unix:///run/containerd/containerd.sock</code>. Which action gives the strongest next signal?</summary>

1. Restart kubelet immediately and ignore runtime logs.
2. Check `systemctl status containerd`, verify the socket path, and inspect `containerd` logs.
3. Delete all Pods on the node from the API server.
4. Increase `pid_max` because socket errors always indicate PID exhaustion.

**Answer:** Option 2 is correct because `Ready=False` proves kubelet is alive and reporting that its CRI dependency is down. Inspecting `containerd` and its socket tests the failing layer directly. Option 1 restarts the messenger without fixing the dependency. Option 3 disrupts workloads without diagnosing the runtime. Option 4 guesses without OS evidence.
</details>

<details>
<summary>Question 4: You need to patch a healthy worker node and move existing workloads away before rebooting. Which sequence is right?</summary>

1. Run `kubectl cordon`, reboot immediately, and hope controllers replace Pods.
2. Drain with `--ignore-daemonsets` (adding `--delete-emptydir-data` only if ephemeral data may be discarded), wait for drain success, patch, reboot, validate, and uncordon only the cordon you set.
3. Run `kubectl delete node`, patch, and expect the same Node object to return automatically.
4. Restart `containerd` because maintenance is a runtime issue.

**Answer:** Option 2 is correct because `kubectl drain` cordons the node and evicts eligible Pods through the Eviction API while respecting PodDisruptionBudgets. Option 1 leaves existing Pods running on the node during reboot. Option 3 removes cluster Node state instead of performing planned maintenance. Option 4 does not evacuate workloads.
</details>

<details>
<summary>Question 5: The API server answers other requests, but <code>kubectl logs</code> fails for a Pod on a damaged worker with an error naming port 10250. SSH to the worker works. How can you inspect that container's logs?</summary>

1. Run `sudo crictl ps` on the worker to find the container and `sudo crictl logs CONTAINER_ID`.
2. Repeat `kubectl logs` until the timeout clears.
3. Delete the Pod and read the replacement's logs instead.
4. Query etcd directly for the container's stdout file.

**Answer:** Option 1 is correct. The API server fetches logs from the kubelet over TCP port 10250, so a stopped kubelet or blocked port breaks `kubectl logs`, while `crictl` reads directly from the node-local CRI runtime. Option 2 repeats a broken path. Option 3 destroys evidence of the original failure. Option 4 is wrong because etcd stores Kubernetes API objects, not container log files.
</details>

<details>
<summary>Question 6: A node reports <code>DiskPressure=True</code>, image pulls fail, and <code>/var/log</code> is very large. Which initial step is safest?</summary>

1. Delete random directories under `/var/lib/containerd` with `rm -rf`.
2. Measure journal usage with `sudo journalctl --disk-usage`, check `df -h` and `df -i`, and inspect kubelet garbage collection without deleting runtime files by hand.
3. Raise every eviction threshold so the condition clears.
4. Delete the Node object before checking the filesystem.

**Answer:** Option 2 separates journal growth from other files in `/var/log`, checks both bytes and inodes, and preserves evidence. Option 1 risks corrupting runtime state. Options 3 and 4 hide or worsen the problem without finding what filled the disk.
</details>

<details>
<summary>Question 7: From a worker node, <code>curl -k https://API_SERVER:6443/livez</code> times out while kubelet and containerd are both active locally. What should you compare next?</summary>

1. Routes, firewall rules, DNS, interface addresses, and API reachability against a healthy worker node.
2. Only application Pod logs, because local node services are active.
3. `kube-scheduler` logs first, because the scheduler manages node heartbeats.
4. The NodePort range (`30000-32767`), because API server health uses NodePort.

**Answer:** Option 1 is correct because an active kubelet still needs TCP port 6443 connectivity to renew its Lease and report status; comparing networking against a healthy worker exposes host-specific firewall, route, DNS, or IP errors. Option 2 skips the broken control path. Option 3 blames the wrong component (node heartbeats are handled by kubelet and `kube-controller-manager`). Option 4 confuses Service NodePorts with the API server's port 6443.
</details>

<details>
<summary>Question 8: To evict Pods earlier under memory pressure, an operator sets only <code>evictionHard: &#123;memory.available: "500Mi"&#125;</code> and leaves <code>mergeDefaultEvictionSettings</code> unset. Later the disk hits 100% with no <code>DiskPressure</code>. Why?</summary>

1. `DiskPressure` only updates after a node reboot.
2. Setting one `evictionHard` signal without `mergeDefaultEvictionSettings: true` set every unlisted default signal—including the disk and inode thresholds—to zero.
3. The kubelet ignores `evictionHard` in YAML and reads it only from CLI flags.
4. Disk thresholds apply only to `Guaranteed` Pods.

**Answer:** Option 2 is correct. Default `evictionHard` thresholds apply only when none are specified; specifying one signal zeroes the rest unless you list all five or set `mergeDefaultEvictionSettings: true` (and confirm with `/proxy/configz`). Option 1 is false because conditions are evaluated continuously. Option 3 is false because `KubeletConfiguration` is the standard configuration file. Option 4 confuses node thresholds with Pod QoS.
</details>

## Hands-On Exercise: Node Troubleshooting Simulation

### Scenario

Exercise scenario: you are on call for a two-node cluster with one control plane node and one worker. You will record a healthy baseline, break the worker twice in controlled ways (first stop `kubelet`, then stop `containerd`), inspect the effective kubelet configuration and task/disk headroom, and practice cordon, drain, and uncordon. Every fault happens inside a disposable cluster created for this run only.

### Setup

This exercise runs in a disposable two-node [kind](https://kind.sigs.k8s.io/docs/user/configuration/) cluster created for this run only. You need Docker with a running, empty local daemon (node commands run with `docker exec` inside the kind worker container, never on your own machine), kind v0.33.0, `jq`, and a `kubectl` client from 1.36 to 1.38 (within the one-minor [version skew policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) for Kubernetes 1.37). Use a host with cgroup v2 because the 1.37 kubelet sets `failCgroupV1: true` by default and kind v0.33.0 does not override it. Run the entire exercise in one Bash session. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

Setup refuses to run if this shell already records a lab cluster, if `kubectl` is outside 1.36–1.38, if `kind`, `jq`, or Docker is unavailable, or if Docker already holds other containers. Check Setup's exit status before continuing (in a script, run with `set -e` or chain steps with `&&`, because a plain Bash script continues past a non-zero status unless told to stop). Setup creates a private directory under `/tmp` with `mktemp -d`, records the Docker daemon ID in `$LAB_DIR/docker-id` before creating the cluster, creates the two-node cluster with the digest-pinned `kindest/node:v1.37.0` image from [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) (matching `docs/pins/kubernetes.yaml`), stores the kubeconfig only inside `$LAB_DIR`, verifies the worker container's kind labels and identity before setting `LAB_CREATED=true` (for Cleanup ownership), waits until both nodes are `Ready`, CoreDNS is running, and `kubectl version` succeeds, and only then sets `LAB_READY=true` to unlock the task helpers. Setup defines five helpers for the tasks below: `lab` runs `kubectl` against the lab cluster, `lab_node` runs a command inside `$LAB_WORKER` (both require `LAB_READY=true` and verify the original session, Docker daemon, container inventory, and kubeconfig checksum first—so a command copied alone into another shell or run after an incomplete Setup fails immediately and touches nothing), `lab_wait_for_taints <key>` waits until both `NoSchedule` and `NoExecute` effects appear on `$LAB_WORKER`, `lab_wait_web_ready <True|False> [count]` waits until `count` `web` Pods report that `Ready` condition status, and `lab_must_fail '<text>' <command...>` runs an expected-failure command and checks that its error includes `<text>`. <!-- exam-version-literal: example 1.36 1.38 -->

```bash
lab_nodes() { docker ps -a --no-trunc --format '{{.ID}} {{.Names}}'; }
lab_identity() { docker info --format '{{.ID}}' && lab_nodes && sha256sum "${LAB_DIR:?}/kubeconfig"; }
lab_check_created() {
  local current
  [[ ${LAB_CREATED:-} == true && ${LAB_DELETING:-} != "${LAB_DIR:?}" && ${LAB_WORKER:-} == "${LAB_CLUSTER:?}-worker" ]] &&
    current=$(lab_identity) && [[ $current == "${LAB_IDENTITY:-}" ]] && return 0
  echo 'Check the original session, Docker daemon, containers and kubeconfig.' >&2; return 1
}
lab_check() {
  [[ ${LAB_READY:-} == true ]] || { echo 'Setup has not completed; finish Setup (or run Cleanup and retry Setup) first.' >&2; return 1; }
  lab_check_created
}
lab() {
  lab_check || return 1
  command kubectl --kubeconfig "${LAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "${LAB_DIR:?run the Setup block first}/cache" \
    --context "kind-${LAB_CLUSTER:?run the Setup block first}" "$@"
}
lab_node() {
  lab_check || return 1
  docker exec "${LAB_WORKER:?run the Setup block first}" "$@"
}
lab_wait_for_taints() {
  local taints deadline=$((SECONDS + 45))
  while (( SECONDS < deadline )); do
    if taints=$(lab get node "$LAB_WORKER" --request-timeout=5s -o jsonpath='{range .spec.taints[*]}{.key}{":"}{.effect}{"\n"}{end}') &&
      grep -Fxq -- "$1:NoSchedule" <<<"$taints" &&
      grep -Fxq -- "$1:NoExecute" <<<"$taints"; then
      printf '%s\n' "$taints"
      return 0
    fi
    sleep 1
  done
  printf 'Timed out waiting for %s:NoSchedule and NoExecute on %s.\n' "$1" "$LAB_WORKER" >&2
  return 1
}
lab_wait_web_ready() {
  local want=$1 count=${2:-2} out lines deadline=$((SECONDS + 60))
  while (( SECONDS < deadline )); do
    if out=$(lab get pods -l app=web --request-timeout=5s -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.status.conditions[?(@.type=="Ready")].status}{"\n"}{end}') &&
      [[ -n $out ]]; then
      lines=$(wc -l <<<"$out")
      if [[ $lines -eq $count ]] && ! grep -vq " ${want}$" <<<"$out"; then
        printf '%s\n' "$out"
        return 0
      fi
    fi
    sleep 1
  done
  printf 'Timed out waiting for %s web pods to reach Ready=%s.\n' "$count" "$want" >&2
  return 1
}
lab_must_fail() {  # usage: lab_must_fail '<text the error must contain>' <command...>
  local out
  if out=$("${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
lab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${LAB_READY:-} || -n ${LAB_CREATED:-} || -n ${LAB_STARTED:-} || -n ${LAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${LAB_CLUSTER:-unknown}'; run the Cleanup block first." >&2; false
elif [[ -z $lab_minor || $lab_minor -lt 36 || $lab_minor -gt 38 ]]; then
  echo "kubectl client minor '${lab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! command -v kind >/dev/null || ! command -v jq >/dev/null || ! docker info >/dev/null 2>&1; then
  echo 'This lab needs kind, jq, and a running Docker daemon; install or start them first.' >&2; false
elif ! LAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $LAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset LAB_DOCKER_ID; false
elif ! existing=$(docker ps -aq) || [[ -n $existing ]]; then
  echo 'Use an empty, dedicated Docker daemon.' >&2
  unset LAB_DOCKER_ID; false
elif ! LAB_DIR=$(mktemp -d /tmp/cka-nodes.XXXXXXXX); then
  unset LAB_DIR LAB_DOCKER_ID; false
elif ! { [[ -d ${LAB_DIR:-} && -n ${LAB_DOCKER_ID:-} ]] && printf '%s\n' "$LAB_DOCKER_ID" > "$LAB_DIR/docker-id"; }; then
  rmdir -- "${LAB_DIR:?}" 2>/dev/null || true
  unset LAB_DIR LAB_DOCKER_ID; false
else
  LAB_CLUSTER=cka-nodes-$(printf %s "${LAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    LAB_STARTED=true &&
    printf 'LAB_DIR=%s\nLAB_CLUSTER=%s\nLAB_DOCKER_ID=%s\n' "$LAB_DIR" "$LAB_CLUSTER" "$LAB_DOCKER_ID" &&
    printf '%s\n' 'kind: Cluster' 'apiVersion: kind.x-k8s.io/v1alpha4' 'nodes:' \
      '- role: control-plane' '- role: worker' >"${LAB_DIR:?}/kind.yaml" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "${LAB_CLUSTER:?}" \
      --kubeconfig "${LAB_DIR:?}/kubeconfig" --config "${LAB_DIR:?}/kind.yaml" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    [[ $(docker inspect --format '{{ index .Config.Labels "io.x-k8s.kind.cluster" }}/{{ index .Config.Labels "io.x-k8s.kind.role" }}' "${LAB_CLUSTER:?}-worker") == "${LAB_CLUSTER:?}/worker" ]] &&
    LAB_IDENTITY=$(lab_identity) &&
    LAB_WORKER=${LAB_CLUSTER:?}-worker &&
    LAB_CREATED=true &&
    command kubectl --kubeconfig "${LAB_DIR:?}/kubeconfig" --cache-dir "${LAB_DIR:?}/cache" --context "kind-${LAB_CLUSTER:?}" wait --for=condition=Ready node --all --timeout=180s &&
    command kubectl --kubeconfig "${LAB_DIR:?}/kubeconfig" --cache-dir "${LAB_DIR:?}/cache" --context "kind-${LAB_CLUSTER:?}" -n kube-system rollout status deployment/coredns --timeout=180s &&
    command kubectl --kubeconfig "${LAB_DIR:?}/kubeconfig" --cache-dir "${LAB_DIR:?}/cache" --context "kind-${LAB_CLUSTER:?}" version &&
    LAB_READY=true &&
    printf 'LAB_WORKER=%s\n' "$LAB_WORKER"
fi
```

Continue only after Setup exits 0 and `lab version` prints `Server Version: v1.37.0`. Keep this disposable VM solely for the exercise, and keep `$LAB_DIR` free of unrelated files. If Setup fails during preflight checks (before printing `LAB_DIR=...`), fix the reported prerequisite and run the Setup block again. If Setup fails after printing `LAB_DIR=...`, fix the cause, run the [Cleanup](#cleanup) block below to remove any partial run and clear the shell variables, and then run Setup again (if you lose the shell or Cleanup refuses, retire only this disposable VM).

### Task 1: Record a Healthy Baseline

**Goal:** Inspect the healthy worker's conditions, taints, and Lease renewal time, deploy a two-replica `web` Deployment (`busybox:1.37`, a BusyBox tag, not a Kubernetes version) so both Pods schedule on the worker (the control plane carries `node-role.kubernetes.io/control-plane:NoSchedule`), and save the two sorted Pod names to `$LAB_DIR/baseline-pods.txt`.

<details>
<summary>Hint</summary>

Use `lab get node "$LAB_WORKER" -o jsonpath=...` to inspect `.status.conditions` and `.spec.taints`, read `lease "$LAB_WORKER"` in namespace `kube-node-lease`, create `deployment/web` running `sleep 3600`, wait for rollout completion, and write the sorted `web` Pod names into `"$LAB_DIR/baseline-pods.txt"`.
</details>

<details>
<summary>Solution</summary>

```bash
(
  set -euo pipefail
  lab get nodes -o wide
  lab get node "$LAB_WORKER" -o jsonpath='{range .status.conditions[*]}{.type}{"="}{.status}{" ("}{.reason}{")"}{"\n"}{end}'
  lab get node "$LAB_WORKER" -o jsonpath='{.spec.taints}{"\n"}'
  lab get lease "$LAB_WORKER" -n kube-node-lease -o jsonpath='{.spec.renewTime}{"\n"}'
  date -u +%Y-%m-%dT%H:%M:%SZ
  lab create deployment web --image=busybox:1.37 --replicas=2 -- sleep 3600
  lab rollout status deployment/web --timeout=180s
  pods=$(lab get pods -l app=web -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}')
  printf '%s\n' "$pods" | sed '/^$/d' | sort > "${LAB_DIR:?run Setup first}/baseline-pods.txt"
  lab get pods -l app=web -o wide
)
```

</details>

**Check:** Verify `deployment/web` has exactly two `Ready` Pods on `$LAB_WORKER` and `$LAB_DIR/baseline-pods.txt` records both names.

```bash
(
  set -euo pipefail
  [[ -r "$LAB_DIR/baseline-pods.txt" && -s "$LAB_DIR/baseline-pods.txt" ]] || { echo "FAIL: $LAB_DIR/baseline-pods.txt is missing or empty." >&2; exit 1; }
  ready=$(lab get deployment web -o jsonpath='{.status.readyReplicas}') || { echo "FAIL: could not read deployment/web." >&2; exit 1; }
  [[ $ready == 2 ]] || { echo "FAIL: deployment/web has ${ready:-0} ready replicas, expected 2." >&2; exit 1; }
  pods_raw=$(lab get pods -l app=web -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}') || { echo "FAIL: could not list web pods." >&2; exit 1; }
  pods=$(printf '%s\n' "$pods_raw" | sed '/^$/d' | sort)
  [[ -n $pods && $(wc -l <<<"$pods") -eq 2 ]] || { echo "FAIL: expected exactly 2 pods matching app=web." >&2; exit 1; }
  diff -q "$LAB_DIR/baseline-pods.txt" - <<<"$pods" >/dev/null || { echo "FAIL: $LAB_DIR/baseline-pods.txt does not match the sorted running web pod names." >&2; exit 1; }
  statuses=$(lab get pods -l app=web -o jsonpath='{range .items[*]}{.status.conditions[?(@.type=="Ready")].status}{"\n"}{end}') || { echo "FAIL: could not read web pod statuses." >&2; exit 1; }
  [[ $statuses == $'True\nTrue' ]] || { echo "FAIL: expected both web pods to have Ready=True." >&2; exit 1; }
  nodes=$(lab get pods -l app=web -o jsonpath='{range .items[*]}{.spec.nodeName}{"\n"}{end}' | sort -u) || { echo "FAIL: could not read web pod nodes." >&2; exit 1; }
  [[ $nodes == "$LAB_WORKER" ]] || { echo "FAIL: web pods are not all running on $LAB_WORKER." >&2; exit 1; }
  echo "PASS: Task 1 baseline recorded on $LAB_WORKER."
)
```

Expected results: both nodes show `Ready` with version `v1.37.0`, the worker has `MemoryPressure=False`, `DiskPressure=False`, `PIDPressure=False`, and `Ready=True (KubeletReady)`, `.spec.taints` is empty, the Lease `renewTime` is within about 10 seconds of UTC now, and both `web` Pods run on `$LAB_WORKER`.

- [ ] Recorded the four conditions with their reasons and the empty taint list.
- [ ] Compared the Lease renewal time with the current UTC time.
- [ ] Confirmed both `web` Pods run on the worker and passed the Task 1 check.

### Task 2: Stop the kubelet and Watch the Heartbeat Expire

#### Part A: Stop the kubelet and observe `Ready=Unknown`

**Goal:** Stop only the worker's `kubelet`, wait for `Ready=Unknown`, both `node.kubernetes.io/unreachable` taints, and both `web` Pods reporting `Ready=False`, confirm `lab logs` fails naming port `10250`, and prove with `crictl ps` that both busybox containers kept running. Predict what `lab get nodes` will print before running. Finish Part B within five minutes so the default 300-second toleration does not evict the Pods.

<details>
<summary>Hint</summary>

Stop `kubelet` with `lab_node systemctl stop kubelet`, wait on `condition=Ready=Unknown`, wait for both taint effects with `lab_wait_for_taints node.kubernetes.io/unreachable`, wait for Pods to flip with `lab_wait_web_ready False 2`, test `lab logs` and `systemctl is-active` through `lab_must_fail`, and run `lab_node crictl ps --label io.kubernetes.pod.namespace=default`.
</details>

<details>
<summary>Solution</summary>

```bash
(
  set -euo pipefail
  lab_node systemctl stop kubelet
  date -u +%H:%M:%S
  lab wait --for=condition=Ready=Unknown node/"$LAB_WORKER" --timeout=180s
  date -u +%H:%M:%S
  lab get nodes
  lab get node "$LAB_WORKER" -o jsonpath='{range .status.conditions[*]}{.type}{"="}{.status}{" ("}{.reason}{")"}{"\n"}{end}'
  lab_wait_for_taints node.kubernetes.io/unreachable
  lab_wait_web_ready False 2
  lab_must_fail '10250' lab logs deployment/web
  lab_must_fail inactive lab_node systemctl is-active kubelet
  lab_node journalctl -u kubelet --no-pager -n 5
  lab_node crictl ps --label io.kubernetes.pod.namespace=default
)
```

</details>

**Check (Part A):** Confirm the worker is `Ready=Unknown` with both `unreachable` taints, `kubelet` is `inactive`, both baseline `web` Pods report `Ready=False`, and their containers are still running in `containerd`.

```bash
(
  set -euo pipefail
  ready=$(lab get node "$LAB_WORKER" -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}') || { echo "FAIL: could not read node $LAB_WORKER." >&2; exit 1; }
  [[ $ready == Unknown ]] || { echo "FAIL: Ready is '${ready:-empty}', expected Unknown." >&2; exit 1; }
  taints=$(lab get node "$LAB_WORKER" -o jsonpath='{range .spec.taints[*]}{.key}{":"}{.effect}{"\n"}{end}') || { echo "FAIL: could not read taints on $LAB_WORKER." >&2; exit 1; }
  grep -Fxq 'node.kubernetes.io/unreachable:NoSchedule' <<<"$taints" || { echo "FAIL: missing unreachable:NoSchedule taint." >&2; exit 1; }
  grep -Fxq 'node.kubernetes.io/unreachable:NoExecute' <<<"$taints" || { echo "FAIL: missing unreachable:NoExecute taint." >&2; exit 1; }
  kstate=$(lab_node systemctl is-active kubelet) || true
  [[ $kstate == inactive ]] || { echo "FAIL: kubelet is '${kstate:-unknown}', expected inactive." >&2; exit 1; }
  [[ -r "$LAB_DIR/baseline-pods.txt" ]] || { echo "FAIL: $LAB_DIR/baseline-pods.txt is missing or unreadable." >&2; exit 1; }
  base_pods=$(sed '/^$/d' "$LAB_DIR/baseline-pods.txt" | sort -u)
  [[ -n $base_pods && $(wc -l <<<"$base_pods") -eq 2 ]] || { echo "FAIL: $LAB_DIR/baseline-pods.txt must contain 2 distinct baseline pod names." >&2; exit 1; }
  while IFS= read -r pod; do
    pready=$(lab get pod "$pod" -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}') || { echo "FAIL: could not read pod/$pod." >&2; exit 1; }
    [[ $pready == False ]] || { echo "FAIL: pod/$pod Ready condition is '${pready:-empty}', expected False." >&2; exit 1; }
    cid=$(lab_node crictl ps --state running --label io.kubernetes.pod.namespace=default --label "io.kubernetes.pod.name=$pod" -q) || { echo "FAIL: could not query crictl for pod/$pod." >&2; exit 1; }
    [[ -n $cid ]] || { echo "FAIL: no running container in containerd for baseline pod/$pod." >&2; exit 1; }
  done <<<"$base_pods"
  echo "PASS: Task 2a confirmed Ready=Unknown, baseline web pods Ready=False, and their containers still running."
)
```

Expected results: `lab wait` returns roughly 40–60 seconds after stopping kubelet. `lab get nodes` prints `NotReady` (not `Unknown`), while `Ready` and all three pressure conditions show `Unknown (NodeStatusUnknown)` (`NetworkUnavailable`, if present, stays untouched). Both `node.kubernetes.io/unreachable:NoSchedule` and `NoExecute` appear, both `web` Pods report `Ready` condition `False` (note that `kubectl get pods` still shows `READY 1/1`, because that column reflects the last kubelet-reported container readiness), `lab logs` fails naming port `10250`, `systemctl is-active` returns `inactive`, and `crictl ps` still lists both `Running` busybox containers.

#### Part B: Start the kubelet and verify the original Pods recover

**Goal:** Restart `kubelet`, wait for `Ready=True`, wait for the `unreachable` taints to clear, and confirm the exact same two baseline `web` Pod names return to `Ready=True`.

<details>
<summary>Hint</summary>

Start `kubelet` with `lab_node systemctl start kubelet`, wait on `condition=Ready`, poll until `.spec.taints` is empty, call `lab_wait_web_ready True 2`, and diff the current `web` Pod names against `"$LAB_DIR/baseline-pods.txt"`.
</details>

<details>
<summary>Solution</summary>

```bash
(
  set -euo pipefail
  lab_node systemctl start kubelet
  lab wait --for=condition=Ready node/"$LAB_WORKER" --timeout=180s
  cleared=false
  deadline=$((SECONDS + 45))
  while (( SECONDS < deadline )); do
    taints=$(lab get node "$LAB_WORKER" --request-timeout=5s -o jsonpath='{.spec.taints}') || exit 1
    if [[ -z $taints ]]; then cleared=true; break; fi
    sleep 1
  done
  [[ $cleared == true ]] || { echo "Timed out waiting for taints to clear on $LAB_WORKER." >&2; exit 1; }
  lab_wait_web_ready True 2
  pods=$(lab get pods -l app=web -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}') || exit 1
  printf '%s\n' "$pods" | sed '/^$/d' | sort | diff -u "${LAB_DIR:?run Setup first}/baseline-pods.txt" -
)
```

</details>

**Check (Part B):** Verify `Ready=True`, no taints remain, and the exact original two `web` Pods are `Ready=True`.

```bash
(
  set -euo pipefail
  ready=$(lab get node "$LAB_WORKER" -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}') || { echo "FAIL: could not read node $LAB_WORKER." >&2; exit 1; }
  [[ $ready == True ]] || { echo "FAIL: Ready is '${ready:-empty}', expected True." >&2; exit 1; }
  taints=$(lab get node "$LAB_WORKER" -o jsonpath='{.spec.taints}') || { echo "FAIL: could not read taints on $LAB_WORKER." >&2; exit 1; }
  [[ -z $taints ]] || { echo "FAIL: taints still present: $taints" >&2; exit 1; }
  [[ -r "$LAB_DIR/baseline-pods.txt" ]] || { echo "FAIL: $LAB_DIR/baseline-pods.txt is missing or unreadable." >&2; exit 1; }
  base_pods=$(sed '/^$/d' "$LAB_DIR/baseline-pods.txt" | sort -u)
  [[ -n $base_pods && $(wc -l <<<"$base_pods") -eq 2 ]] || { echo "FAIL: $LAB_DIR/baseline-pods.txt must contain 2 distinct baseline pod names." >&2; exit 1; }
  pods_raw=$(lab get pods -l app=web -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}') || { echo "FAIL: could not list web pods." >&2; exit 1; }
  pods=$(printf '%s\n' "$pods_raw" | sed '/^$/d' | sort)
  [[ -n $pods && $(wc -l <<<"$pods") -eq 2 ]] || { echo "FAIL: expected exactly 2 web pods." >&2; exit 1; }
  diff -q "$LAB_DIR/baseline-pods.txt" - <<<"$pods" >/dev/null || { echo "FAIL: web pod names differ from baseline." >&2; exit 1; }
  statuses=$(lab get pods -l app=web -o jsonpath='{range .items[*]}{.status.conditions[?(@.type=="Ready")].status}{"\n"}{end}') || { echo "FAIL: could not read web pod statuses." >&2; exit 1; }
  [[ $statuses == $'True\nTrue' ]] || { echo "FAIL: expected 2 web pods with Ready=True." >&2; exit 1; }
  echo "PASS: Task 2b confirmed kubelet and original web pods recovered."
)
```

- [ ] Observed `Ready=Unknown` (`NodeStatusUnknown`) while `kubectl get nodes` printed `NotReady`.
- [ ] Confirmed both `node.kubernetes.io/unreachable` taints, `web` Pods `Ready=False`, and `crictl ps` showing containers still running.
- [ ] Restored kubelet and passed both Task 2 checks with the original `web` Pod names intact.

### Task 3: Stop the Container Runtime and Read the Fingerprint

#### Part A: Stop `containerd` and observe `Ready=False`

**Goal:** Leave `kubelet` running, stop `containerd`, confirm `crictl info` fails naming `/run/containerd/containerd.sock`, wait for `Ready=False` (`KubeletNotReady`, `container runtime is down`) and both `node.kubernetes.io/not-ready` taints, and confirm `kubelet` is `active` and logging `sanity check failed`. Restore `containerd` in Part B within five minutes.

<details>
<summary>Hint</summary>

Stop `containerd` with `lab_node systemctl stop containerd`, test `crictl info` with `lab_must_fail '/run/containerd/containerd.sock'`, wait on `condition=Ready=False`, read the `Ready` condition message, check `systemctl is-active kubelet` and `journalctl -u kubelet`, and call `lab_wait_for_taints node.kubernetes.io/not-ready`.
</details>

<details>
<summary>Solution</summary>

```bash
(
  set -euo pipefail
  lab_node systemctl stop containerd
  lab_must_fail '/run/containerd/containerd.sock' lab_node crictl info
  lab wait --for=condition=Ready=False node/"$LAB_WORKER" --timeout=180s
  lab get node "$LAB_WORKER" -o jsonpath='{range .status.conditions[?(@.type=="Ready")]}{.status}{" "}{.reason}{": "}{.message}{"\n"}{end}'
  lab_node systemctl is-active kubelet
  jlog=$(lab_node journalctl -u kubelet --no-pager --since "3 min ago")
  grep -m 3 'sanity check failed' <<<"$jlog"
  lab_wait_for_taints node.kubernetes.io/not-ready
)
```

</details>

**Check (Part A):** Verify `Ready=False` with `container runtime is down`, both `not-ready` taints, active `kubelet`, and inactive `containerd`.

```bash
(
  set -euo pipefail
  ready=$(lab get node "$LAB_WORKER" -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}') || { echo "FAIL: could not read node $LAB_WORKER." >&2; exit 1; }
  msg=$(lab get node "$LAB_WORKER" -o jsonpath='{.status.conditions[?(@.type=="Ready")].message}') || { echo "FAIL: could not read Ready message on $LAB_WORKER." >&2; exit 1; }
  [[ $ready == False ]] || { echo "FAIL: Ready is '${ready:-empty}', expected False." >&2; exit 1; }
  [[ $msg == *"container runtime is down"* ]] || { echo "FAIL: Ready message does not say container runtime is down: $msg" >&2; exit 1; }
  taints=$(lab get node "$LAB_WORKER" -o jsonpath='{range .spec.taints[*]}{.key}{":"}{.effect}{"\n"}{end}') || { echo "FAIL: could not read taints on $LAB_WORKER." >&2; exit 1; }
  grep -Fxq 'node.kubernetes.io/not-ready:NoSchedule' <<<"$taints" || { echo "FAIL: missing not-ready:NoSchedule taint." >&2; exit 1; }
  grep -Fxq 'node.kubernetes.io/not-ready:NoExecute' <<<"$taints" || { echo "FAIL: missing not-ready:NoExecute taint." >&2; exit 1; }
  [[ $(lab_node systemctl is-active kubelet) == active ]] || { echo "FAIL: kubelet is not active." >&2; exit 1; }
  cstate=$(lab_node systemctl is-active containerd) || true
  [[ $cstate == inactive ]] || { echo "FAIL: containerd is '${cstate:-unknown}', expected inactive." >&2; exit 1; }
  echo "PASS: Task 3a confirmed Ready=False with active kubelet and stopped containerd."
)
```

Expected results: `crictl info` fails naming `/run/containerd/containerd.sock`. Within about a minute, `Ready` turns `False` (`KubeletNotReady`) with `container runtime is down`, both `node.kubernetes.io/not-ready:NoSchedule` and `NoExecute` appear, `kubelet` stays `active`, and its journal logs `Container runtime sanity check failed`.

#### Part B: Start `containerd` and confirm recovery

**Goal:** Start `containerd`, wait for `Ready=True`, wait for the `not-ready` taints to clear, and confirm both `web` Pods are `Ready=True`.

<details>
<summary>Hint</summary>

Start `containerd` with `lab_node systemctl start containerd`, wait on `condition=Ready`, wait for `.spec.taints` to clear, call `lab_wait_web_ready True 2`, and inspect `crictl ps` and `lab get pods -l app=web -o wide`.
</details>

<details>
<summary>Solution</summary>

```bash
(
  set -euo pipefail
  lab_node systemctl start containerd
  lab wait --for=condition=Ready node/"$LAB_WORKER" --timeout=180s
  cleared=false
  deadline=$((SECONDS + 45))
  while (( SECONDS < deadline )); do
    taints=$(lab get node "$LAB_WORKER" --request-timeout=5s -o jsonpath='{.spec.taints}') || exit 1
    if [[ -z $taints ]]; then cleared=true; break; fi
    sleep 1
  done
  [[ $cleared == true ]] || { echo "Timed out waiting for taints to clear on $LAB_WORKER." >&2; exit 1; }
  lab_wait_web_ready True 2
  lab_node crictl ps --label io.kubernetes.pod.namespace=default
  lab get pods -l app=web -o wide
)
```

</details>

**Check (Part B):** Confirm `Ready=True`, no taints, active `containerd`, and both `web` Pods `Ready=True`.

```bash
(
  set -euo pipefail
  ready=$(lab get node "$LAB_WORKER" -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}') || { echo "FAIL: could not read node $LAB_WORKER." >&2; exit 1; }
  [[ $ready == True ]] || { echo "FAIL: Ready is '${ready:-empty}', expected True." >&2; exit 1; }
  taints=$(lab get node "$LAB_WORKER" -o jsonpath='{.spec.taints}') || { echo "FAIL: could not read taints on $LAB_WORKER." >&2; exit 1; }
  [[ -z $taints ]] || { echo "FAIL: taints still present: $taints" >&2; exit 1; }
  [[ $(lab_node systemctl is-active containerd) == active ]] || { echo "FAIL: containerd is not active." >&2; exit 1; }
  ready_reps=$(lab get deployment web -o jsonpath='{.status.readyReplicas}') || { echo "FAIL: could not read deployment/web." >&2; exit 1; }
  [[ $ready_reps == 2 ]] || { echo "FAIL: deployment/web has ${ready_reps:-0} ready replicas, expected 2." >&2; exit 1; }
  statuses=$(lab get pods -l app=web -o jsonpath='{range .items[*]}{.status.conditions[?(@.type=="Ready")].status}{"\n"}{end}') || { echo "FAIL: could not read web pod statuses." >&2; exit 1; }
  [[ $statuses == $'True\nTrue' ]] || { echo "FAIL: expected 2 web pods with Ready=True." >&2; exit 1; }
  echo "PASS: Task 3b confirmed containerd and node recovered."
)
```

Expected results: the worker returns to `Ready=True` and `crictl ps` shows the two busybox containers still running (kind's [`containerd.service`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/files/etc/systemd/system/containerd.service) sets `KillMode=process`, which leaves container shims alive when `containerd` stops).

- [ ] Recorded `crictl info` failing against `/run/containerd/containerd.sock`.
- [ ] Captured `Ready=False` (`KubeletNotReady`, `container runtime is down`) with both `not-ready` taints while kubelet stayed active.
- [ ] Restored `containerd` and passed both Task 3 checks.

### Task 4: Read the Effective kubelet Configuration and Resource Evidence

**Goal:** Inspect the kubelet systemd unit and drop-ins, save the running kubelet's effective settings from `/proxy/configz` (including `evictionHard`, `mergeDefaultEvictionSettings`, `shutdownGracePeriod`, and `shutdownGracePeriodByPodPriority`) to `$LAB_DIR/configz.json`, check disk bytes, inodes, and Linux task headroom (`pid_max`, `threads-max`, `/proc/loadavg`), and view both per-Pod requests (`Non-terminated Pods`) and totals (`Allocated resources`).

<details>
<summary>Hint</summary>

Query `lab get --raw "/api/v1/nodes/$LAB_WORKER/proxy/configz"` and filter `.kubeletconfig` with `jq` into `"$LAB_DIR/configz.json"`. Inside the node, check `df -h`, `df -i`, `/proc/sys/kernel/pid_max`, `/proc/sys/kernel/threads-max`, and field 4 of `/proc/loadavg`. For per-Pod requests and totals, slice `lab describe node "$LAB_WORKER"` from `^Non-terminated Pods:` to `^Events:`.
</details>

<details>
<summary>Solution</summary>

```bash
(
  set -euo pipefail
  lab_node systemctl cat kubelet
  raw=$(lab get --raw "/api/v1/nodes/$LAB_WORKER/proxy/configz")
  jq '.kubeletconfig | {containerRuntimeEndpoint, failSwapOn, failCgroupV1, evictionHard, mergeDefaultEvictionSettings, shutdownGracePeriod, shutdownGracePeriodCriticalPods, shutdownGracePeriodByPodPriority, nodeLeaseDurationSeconds, nodeStatusUpdateFrequency, nodeStatusReportFrequency}' <<<"$raw" > "${LAB_DIR:?run Setup first}/configz.json"
  cat "$LAB_DIR/configz.json"
  lab_node sh -c 'set -eu; df -h /var/lib/containerd; df -i /var/lib/containerd; printf "pid_max=%s threads-max=%s tasks=%s\n" "$(cat /proc/sys/kernel/pid_max)" "$(cat /proc/sys/kernel/threads-max)" "$(awk '\''{split($4,a,"/"); print a[2]}'\'' /proc/loadavg)"'
  lab describe node "$LAB_WORKER" | sed -n '/^Non-terminated Pods:/,/^Events:/p'
)
```

</details>

**Check:** Verify `$LAB_DIR/configz.json` captures kind's effective settings (including kind's three `0%` `evictionHard` thresholds with no `memory.available` key, and inactive graceful shutdown).

```bash
(
  set -euo pipefail
  [[ -r "$LAB_DIR/configz.json" && -s "$LAB_DIR/configz.json" ]] || { echo "FAIL: $LAB_DIR/configz.json is missing or empty." >&2; exit 1; }
  jq -e '
    .containerRuntimeEndpoint == "unix:///run/containerd/containerd.sock" and
    .failSwapOn == false and
    .failCgroupV1 == true and
    .mergeDefaultEvictionSettings == false and
    .evictionHard == {"imagefs.available":"0%","nodefs.available":"0%","nodefs.inodesFree":"0%"} and
    (.shutdownGracePeriod == "0s" or .shutdownGracePeriod == null) and
    (.shutdownGracePeriodByPodPriority == null or (.shutdownGracePeriodByPodPriority | length) == 0) and
    .nodeLeaseDurationSeconds == 40
  ' "$LAB_DIR/configz.json" >/dev/null || { echo "FAIL: $LAB_DIR/configz.json does not match expected worker configz." >&2; exit 1; }
  echo "PASS: Task 4 verified effective kubelet configz."
)
```

Expected results: `configz.json` shows `containerRuntimeEndpoint` `unix:///run/containerd/containerd.sock`, `failSwapOn: false`, `failCgroupV1: true`, `mergeDefaultEvictionSettings: false`, `evictionHard` containing only `imagefs.available`, `nodefs.available`, and `nodefs.inodesFree` at `0%` (so `memory.available` is disabled), both `shutdownGracePeriod` (`0s`) and `shutdownGracePeriodByPodPriority` (`null`) inactive, and heartbeat settings (`nodeLeaseDurationSeconds: 40`, `nodeStatusUpdateFrequency: "10s"`, `nodeStatusReportFrequency: "5m0s"`). `Non-terminated Pods` lists each Pod's individual requests, while `Allocated resources` below it totals them across all non-terminated Pods on the worker.

- [ ] Inspected the kubelet unit and drop-ins with `systemctl cat`.
- [ ] Saved `configz.json` and explained why `memory.available` eviction and graceful shutdown are both inactive on this kind worker.
- [ ] Read `pid_max`, `threads-max`, `/proc/loadavg` task count, and per-Pod requests, and passed the Task 4 check.

### Task 5: Cordon, Drain, and Uncordon Safely

**Goal:** Cordon the worker, create a bare Pod named `probe` and observe its `FailedScheduling` event while it stays `Pending`, drain the worker (ignoring DaemonSets) so both `web` Pods are evicted, uncordon the worker, wait for `probe` to schedule and for two **new** replacement `web` Pods (different names from `$LAB_DIR/baseline-pods.txt`) to reach `Ready=True` on `$LAB_WORKER`, and finally delete the bare `probe` Pod so Drill 7's drain preview succeeds.

<details>
<summary>Hint</summary>

Cordon `$LAB_WORKER`, create `pod/probe` with `--restart=Never`, poll for its `FailedScheduling` event, run `lab drain "$LAB_WORKER" --ignore-daemonsets --timeout=180s`, uncordon, wait for `pod/probe` to schedule and for two new `web` Pod names not listed in `"$LAB_DIR/baseline-pods.txt"` to reach `Ready=True`, then delete `pod/probe`.
</details>

<details>
<summary>Solution</summary>

```bash
(
  set -euo pipefail
  lab cordon "$LAB_WORKER"
  lab get node "$LAB_WORKER"
  lab run probe --image=busybox:1.37 --restart=Never -- sleep 600
  ev=''
  deadline=$((SECONDS + 30))
  while (( SECONDS < deadline )); do
    ev=$(lab get events --field-selector involvedObject.name=probe,reason=FailedScheduling --request-timeout=5s -o name) || exit 1
    [[ -n $ev ]] && break
    sleep 1
  done
  [[ -n $ev ]] || { echo 'Timed out waiting for FailedScheduling event on pod/probe.' >&2; exit 1; }
  lab get pod probe -o wide
  lab get events --field-selector involvedObject.name=probe,reason=FailedScheduling
  lab drain "$LAB_WORKER" --ignore-daemonsets --timeout=180s
  lab get pods -o wide
  lab uncordon "$LAB_WORKER"
  lab wait --for=condition=PodScheduled pod/probe --timeout=120s
  [[ -r "${LAB_DIR:?run Setup first}/baseline-pods.txt" ]] || { echo "Missing $LAB_DIR/baseline-pods.txt." >&2; exit 1; }
  replaced=false
  deadline=$((SECONDS + 120))
  while (( SECONDS < deadline )); do
    raw_pods=$(lab get pods -l app=web --request-timeout=5s -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}') || exit 1
    new_pods=$(printf '%s\n' "$raw_pods" | sed '/^$/d' | sort)
    if [[ -n $new_pods && $(wc -l <<<"$new_pods") -eq 2 ]]; then
      rc=0
      grep -Fxf "$LAB_DIR/baseline-pods.txt" <<<"$new_pods" >/dev/null || rc=$?
      if [[ $rc -eq 1 ]]; then
        replaced=true
        break
      elif [[ $rc -gt 1 ]]; then
        echo "Failed to read $LAB_DIR/baseline-pods.txt." >&2; exit 1
      fi
    fi
    sleep 2
  done
  [[ $replaced == true ]] || { echo 'Timed out waiting for two replacement web pods.' >&2; exit 1; }
  lab_wait_web_ready True 2
  lab get pods -o wide
  lab delete pod probe --wait=true
)
```

</details>

**Check:** Verify the worker is schedulable again, both `web` Pods are new replacements (none from Task 1's baseline) in `Ready=True`, and the bare `probe` Pod is gone.

```bash
(
  set -euo pipefail
  unsched=$(lab get node "$LAB_WORKER" -o jsonpath='{.spec.unschedulable}') || { echo "FAIL: could not read node $LAB_WORKER." >&2; exit 1; }
  [[ -z $unsched || $unsched == false ]] || { echo "FAIL: $LAB_WORKER is still cordoned." >&2; exit 1; }
  probe_out=$(lab get pod probe --ignore-not-found -o name) || { echo "FAIL: could not check pod/probe." >&2; exit 1; }
  [[ -z $probe_out ]] || { echo "FAIL: bare pod/probe still exists ($probe_out); delete it before Drill 7." >&2; exit 1; }
  [[ -r "$LAB_DIR/baseline-pods.txt" ]] || { echo "FAIL: $LAB_DIR/baseline-pods.txt is missing or unreadable." >&2; exit 1; }
  base_pods=$(sed '/^$/d' "$LAB_DIR/baseline-pods.txt" | sort -u)
  [[ -n $base_pods && $(wc -l <<<"$base_pods") -eq 2 ]] || { echo "FAIL: $LAB_DIR/baseline-pods.txt must contain 2 distinct baseline pod names." >&2; exit 1; }
  cur_raw=$(lab get pods -l app=web -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}') || { echo "FAIL: could not list web pods." >&2; exit 1; }
  cur_pods=$(printf '%s\n' "$cur_raw" | sed '/^$/d' | sort)
  [[ -n $cur_pods && $(wc -l <<<"$cur_pods") -eq 2 ]] || { echo "FAIL: expected 2 running web pods." >&2; exit 1; }
  rc=0
  grep -Fxf "$LAB_DIR/baseline-pods.txt" <<<"$cur_pods" >/dev/null || rc=$?
  if [[ $rc -eq 0 ]]; then
    echo "FAIL: web still runs an original baseline pod; drain did not replace both pods." >&2; exit 1
  elif [[ $rc -ne 1 ]]; then
    echo "FAIL: could not compare current web pods against $LAB_DIR/baseline-pods.txt." >&2; exit 1
  fi
  statuses=$(lab get pods -l app=web -o jsonpath='{range .items[*]}{.status.conditions[?(@.type=="Ready")].status}{"\n"}{end}') || { echo "FAIL: could not read web pod statuses." >&2; exit 1; }
  [[ $statuses == $'True\nTrue' ]] || { echo "FAIL: expected 2 replacement web pods with Ready=True." >&2; exit 1; }
  nodes=$(lab get pods -l app=web -o jsonpath='{range .items[*]}{.spec.nodeName}{"\n"}{end}' | sort -u) || { echo "FAIL: could not read web pod nodes." >&2; exit 1; }
  [[ $nodes == "$LAB_WORKER" ]] || { echo "FAIL: replacement web pods are not all running on $LAB_WORKER." >&2; exit 1; }
  echo "PASS: Task 5 confirmed drain replaced both web pods, worker is uncordoned, and probe is deleted."
)
```

Expected results: after cordon, `$LAB_WORKER` shows `Ready,SchedulingDisabled` and `probe` stays `Pending` with a `FailedScheduling` event reporting one unschedulable node and one node with untolerated taint(s). After drain, the two replacement `web` Pods stay `Pending` until uncordon. After uncordon, `probe` schedules, two new `web` Pods become `Ready`, and `lab delete pod probe` removes the bare Pod so a later `kubectl drain` does not reject it for lacking a controller.

- [ ] Showed `SchedulingDisabled` and `probe`'s `FailedScheduling` event.
- [ ] Drained the worker and explained why the replacement `web` Pods stayed `Pending`.
- [ ] Uncordoned the worker, verified two new `web` Pods became `Ready`, deleted `probe`, and passed the Task 5 check.

**Success Criteria**: You can explain from your own recorded output how a stopped kubelet (`Ready=Unknown`, `unreachable` taints, containers still running) differs from a stopped container runtime (`Ready=False`, `not-ready` taints, kubelet still active), why `evictionHard` in kind disables memory eviction, and how cordon and drain differ.

- [ ] Recorded the healthy baseline and passed Task 1.
- [ ] Reproduced `Ready=Unknown` by stopping kubelet and recovered the original Pods in Task 2.
- [ ] Reproduced `Ready=False` (`container runtime is down`) by stopping containerd and recovered in Task 3.
- [ ] Read effective `configz`, task limits, and per-Pod requests in Task 4.
- [ ] Cordoned, drained, uncordoned, verified replacement Pods, and removed `probe` in Task 5.

### Practice Drills

Run these short drills against the lab cluster before Cleanup. State what each command proves before executing it.

#### Drill 1: Node Status Check

```bash
# Task: List all nodes with their summary STATUS
lab get nodes
```

#### Drill 2: Ready Status and Reason

```bash
# Task: Show each node's Ready status and reason (tells False from Unknown)
lab get nodes -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,REASON:.status.conditions[?(@.type=="Ready")].reason'
```

#### Drill 3: kubelet Status

```bash
# Task: Check whether kubelet is active inside the worker container
lab_node systemctl status kubelet --no-pager
```

#### Drill 4: kubelet Logs

```bash
# Task: Read the last 20 lines of the kubelet journal
lab_node journalctl -u kubelet --no-pager -n 20
```

#### Drill 5: Container Runtime Status

```bash
# Task: Check containerd status and list running containers
lab_node systemctl status containerd --no-pager
lab_node crictl ps
```

#### Drill 6: Node Taints and Per-Pod Requests

```bash
# Task: Show the worker's taints, per-Pod requests, and total allocated resources
lab get node "$LAB_WORKER" -o jsonpath='{.spec.taints}{"\n"}'
lab describe node "$LAB_WORKER" | sed -n '/^Non-terminated Pods:/,/^Events:/p'
```

#### Drill 7: Drain Preview

```bash
# Task: Preview what a drain would evict without changing cluster state
# (Task 5 deleted bare pod/probe so drain does not require --force)
lab drain "$LAB_WORKER" --ignore-daemonsets --delete-emptydir-data --dry-run=client
```

#### Drill 8: Disk and Inode Usage

```bash
# Task: Check free bytes and inodes for container runtime storage on the worker
lab_node df -h /var/lib/containerd
lab_node df -i /var/lib/containerd
```

### Cleanup

Run Cleanup in the original shell (also after a failed Setup that printed `LAB_DIR=...`, before retrying Setup). It verifies the Setup inventory, Docker daemon ID, and kubeconfig (or, after an incomplete Setup, that every container on the recorded daemon carries this run's `io.x-k8s.kind.cluster` label) before removing anything. If kind removes one node and fails, fix the error and retry Cleanup. An unfamiliar container stops Cleanup.

```bash
lab_cleanup() {
  local clusters daemon recorded extra verified=false
  [[ -n ${LAB_CLUSTER:-} && -d ${LAB_DIR:-} && -n ${LAB_DOCKER_ID:-} && ( ${LAB_CREATED:-} == true || ${LAB_STARTED:-} == true ) ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $LAB_DIR =~ ^/tmp/cka-nodes\.[[:alnum:]]{8}$ ||
    $LAB_CLUSTER != "cka-nodes-$(printf %s "${LAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$LAB_DIR and $LAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$LAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$LAB_DOCKER_ID" ]]; then
    echo "The daemon record $LAB_DIR/docker-id is missing or differs from LAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run the Cleanup block again." >&2; return 1
  fi
  if [[ ${LAB_CREATED:-} == true ]]; then
    [[ ${LAB_DELETING:-} == "$LAB_DIR" && -n ${LAB_IDENTITY:-} ]] || lab_check_created || return 1
    local remaining node
    remaining=$(lab_nodes) || { echo 'Cannot read Docker inventory.' >&2; return 1; }
    while IFS= read -r node; do
      [[ -z $node ]] || grep -Fxq -- "$node" <<<"$LAB_IDENTITY" || { echo 'Unexpected Docker container.' >&2; return 1; }
    done <<<"$remaining"
  else
    local cids cid cl
    cids=$(docker ps -aq) || { echo 'Cannot read Docker inventory.' >&2; return 1; }
    while IFS= read -r cid; do
      [[ -z $cid ]] && continue
      cl=$(docker inspect --format '{{ index .Config.Labels "io.x-k8s.kind.cluster" }}' "$cid" 2>/dev/null) || { echo 'Cannot inspect Docker container.' >&2; return 1; }
      [[ $cl == "$LAB_CLUSTER" ]] || { echo 'Unexpected Docker container.' >&2; return 1; }
    done <<<"$cids"
  fi
  LAB_DELETING=$LAB_DIR
  verified=true
  [[ $verified == true && ${LAB_DIR:-} =~ ^/tmp/cka-nodes\.[[:alnum:]]{8}$ && ${LAB_CLUSTER:-} == "cka-nodes-$(printf %s "${LAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" && ${LAB_DELETING:-} == "${LAB_DIR:?run Setup first}" && -n ${recorded:-} && $(docker info --format '{{.ID}}' 2>/dev/null) == "$recorded" ]] && KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "${LAB_CLUSTER:?run Setup first}" --kubeconfig "${LAB_DIR:?run Setup first}/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $LAB_DIR until deletion of $LAB_CLUSTER is confirmed." >&2; return 1
  fi
  if [[ $'\n'$clusters$'\n' == *$'\n'"$LAB_CLUSTER"$'\n'* ]]; then
    echo "kind still lists $LAB_CLUSTER; run the Cleanup block again." >&2; return 1
  fi
  [[ $verified == true && ${LAB_DIR:-} =~ ^/tmp/cka-nodes\.[[:alnum:]]{8}$ && ${LAB_DELETING:-} == "${LAB_DIR:?run Setup first}" ]] && rm -rf -- "${LAB_DIR:?run Setup first}/cache" && rm -f -- "${LAB_DIR:?run Setup first}/kubeconfig" "${LAB_DIR:?run Setup first}/kind.yaml" "${LAB_DIR:?run Setup first}/baseline-pods.txt" "${LAB_DIR:?run Setup first}/configz.json" || return
  if ! extra=$(find "${LAB_DIR:?run Setup first}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
    echo "Cluster is gone, but $LAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1
  fi
  [[ $verified == true && ${LAB_DIR:-} =~ ^/tmp/cka-nodes\.[[:alnum:]]{8}$ && ${LAB_DELETING:-} == "${LAB_DIR:?run Setup first}" && -n ${recorded:-} ]] && { rm -f -- "$LAB_DIR/docker-id" && rmdir -- "$LAB_DIR" || { printf '%s\n' "$recorded" > "$LAB_DIR/docker-id"; false; }; } || return
  echo "Removed kind cluster $LAB_CLUSTER and $LAB_DIR."
  unset LAB_STARTED LAB_DELETING LAB_IDENTITY; unset -f lab_nodes lab_identity lab_check_created lab_check
  unset LAB_READY LAB_CREATED LAB_CLUSTER LAB_DIR LAB_DOCKER_ID LAB_WORKER lab_minor
  unset -f lab lab_node lab_wait_for_taints lab_wait_web_ready lab_must_fail
}
if ! lab_cleanup; then
  echo "lab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
  false
fi
```

Expect confirmation that the cluster and private directory are gone. If you saved notes inside `$LAB_DIR`, move them out and retry Cleanup. If you lose the Bash session, use the printed `LAB_DIR` only to identify the run. Compare `( LAB_DOCKER_ID=$(<"$LAB_DIR/docker-id") && printf '%s\n' "$LAB_DOCKER_ID" )` with the original output. Never reconstruct cleanup variables. If ownership is uncertain or cleanup cannot finish, retire only the dedicated VM.

### Card A: An Unknown node means every container on it has already stopped.

<details>
<summary>Reveal</summary>

False. A missing heartbeat leaves the control plane without fresh status; existing containers keep running while the host and runtime remain alive, as `crictl ps` showed in Task 2.
</details>

### Card B: Evicting a Pod deletes emptyDir data only when the replacement Pod starts on the same node.

<details>
<summary>Reveal</summary>

False. An `emptyDir` volume belongs to the evicted Pod on its original node, so eviction discards its local contents even when a replacement starts on another node.
</details>

### Card C: BestEffort Pods are protected from eviction because they have no requests.

<details>
<summary>Reveal</summary>

False. The kubelet does not rank by QoS class. For memory pressure, Pods exceeding their memory requests rank first, ordered by lower Priority first and larger `usage - request` next. Any positive memory use places a `BestEffort` Pod in the above-request group alongside exceeding `Burstable` Pods.
</details>

### Card D: Kubernetes evicts Pods on the first missed heartbeat so node blips stay short.

<details>
<summary>Reveal</summary>

False. The node becomes `Unknown` only after the 50-second monitor grace period, and the default 300-second `NoExecute` toleration delays eviction further so brief interruptions do not cause unnecessary churn.
</details>

## Learner check

> Workers connect **outbound** to the control plane on TCP port `6443` (API server); port `6443` does not listen on a worker node.

You are SSH'd onto a worker and need to verify outbound API reachability before blaming kubelet. Which port and command pair tests the path kubelet uses, and why is probing port `10259` from a worker misleading on a kubeadm cluster? Then explain which `kubectl` operations fail if the reverse path—from the API server to the worker's port `10250`—is blocked while port `6443` stays open.

## Sources

Every Kubernetes claim in this lesson was checked against the Kubernetes 1.37 documentation snapshot (`v1-37.docs.kubernetes.io`), the `v1.37.0` source tag, and the 1.33–1.37 changelogs on 2027-01-02; the marked 1.38 differences were checked against `v1.38.0` and the 1.38 changelog. <!-- exam-version-literal: example 1.33 1.37 1.38 -->

- [Node Status](https://v1-37.docs.kubernetes.io/docs/reference/node/node-status/) — `Ready` `True`/`False`/`Unknown`, pressure conditions, `SchedulingDisabled` as `spec.unschedulable`, 50-second grace period, condition-to-taint mapping.
- [Nodes](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/nodes/) and [Leases](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/leases/) — kubelet heartbeats via `kube-node-lease` and Node status reporting.
- [kube-controller-manager](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/) — `--node-monitor-grace-period` (50s), `--node-eviction-rate` (0.1), `--secondary-node-eviction-rate` (0.01), `--unhealthy-zone-threshold` (0.55), `--large-cluster-size-threshold` (50), `--bind-address` (`0.0.0.0`), and `--controllers`.
- [kube-scheduler](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-scheduler/) — default `--bind-address` (`0.0.0.0`) on port 10259.
- [Admission Controllers](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#defaulttolerationseconds), [PodTolerationRestriction](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#podtolerationrestriction), and [`podtolerationrestriction/admission.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/podtolerationrestriction/admission.go#L102-L108) — default `DefaultTolerationSeconds` plugin vs optional alpha `PodTolerationRestriction` (including its non-`BestEffort` `node.kubernetes.io/memory-pressure` toleration injection). <!-- exam-version-literal: example 1.37 -->
- [Default kube-apiserver admission plugins, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/options/plugins.go), [kubeadm control-plane manifests, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go), and [controller-manager helper, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/controller-manager/app/helper.go) — default admission plugins, kubeadm `--controllers=*,bootstrapsigner,tokencleaner`, and kubeadm `127.0.0.1` bind addresses for scheduler and controller-manager. <!-- exam-version-literal: example 1.37 -->
- [kubelet eviction manager, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/eviction_manager.go), [eviction helpers, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go), [kuberuntime manager, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_manager.go), and [kuberuntime container, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go) — critical Pods always admitted under pressure, memory-pressure QoS admission check, filesystem-dependent disk reclaim, Pod eviction ranking, 1-second eviction override, and 2-second minimum container stop timeout. <!-- exam-version-literal: example 1.37 -->
- [Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/) and [`daemonset_util.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/daemon/util/daemonset_util.go#L69-L86) — built-in node taints, 300-second default tolerations, DaemonSet QoS-independent pressure tolerations, and `taint-eviction-controller`. <!-- exam-version-literal: example 1.37 -->
- [Scheduler TaintToleration plugin, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/tainttoleration/taint_toleration.go) and [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) — generic aggregated `node(s) had untolerated taint(s)` message and `Pending` phase including image pull time. <!-- exam-version-literal: example 1.37 -->
- [Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/) and [default hard eviction thresholds, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/defaults_linux.go) — eviction signals, default hard thresholds, zeroing of unlisted signals, `mergeDefaultEvictionSettings`, Pod ranking, and PDB behavior. <!-- exam-version-literal: example 1.37 -->
- [Pod Quality of Service Classes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/) — `Guaranteed`, `Burstable`, and `BestEffort` definitions including Pod-level resources.
- [Node Metrics](https://v1-37.docs.kubernetes.io/docs/reference/instrumentation/node-metrics/) — Pressure Stall Information (PSI) metrics requiring Linux 4.20+ and cgroup v2.
- [PID Limiting](https://v1-37.docs.kubernetes.io/docs/concepts/policy/pid-limiting/), [kubelet PID limit stats, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/stats/pidlimit/pidlimit_linux.go), [systemd `50-pid-max.conf`](https://github.com/systemd/systemd/blob/main/sysctl.d/50-pid-max.conf), and [Linux kernel `pid_max`](https://docs.kernel.org/admin-guide/sysctl/kernel.html) — `min(pid_max, threads-max)`, tasks counting both processes and threads via `/proc/loadavg`, and systemd's `4194304` default. <!-- exam-version-literal: example 1.37 -->
- [Node Shutdowns](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-shutdown/), [shutdown manager, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/nodeshutdown/nodeshutdown_manager.go), [Linux shutdown manager, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/nodeshutdown/nodeshutdown_manager_linux.go), [taint eviction controller, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/tainteviction/taint_eviction.go), [Pod GC controller, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podgc/gc_controller.go#L49-L51), and [volume attach/detach reconciler, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/attachdetach/reconciler/reconciler.go) — `shutdownGracePeriodByPodPriority` activation, `node.kubernetes.io/out-of-service` `NoExecute` vs `NoSchedule` and Pod GC behavior, and orphaned-Pod garbage collection on Node deletion. <!-- exam-version-literal: example 1.37 -->
- [Set Kubelet Parameters Via A Configuration File](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/kubelet-config-file/) and [KubeletConfiguration v1beta1](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/) — `--config-dir` merge order, CLI feature-gate lowest precedence, `configz`, and `enableSystemLogHandler` + `enableSystemLogQuery`.
- [Configuring each kubelet using kubeadm](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/kubelet-integration/) and [kubeadm kubelet config writer, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/kubelet/config.go) — kubeadm merging `instance-config.yaml` into `/var/lib/kubelet/config.yaml`. <!-- exam-version-literal: example 1.37 -->
- [Troubleshooting kubeadm](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/troubleshooting-kubeadm/#kubelet-client-cert) and [Certificate Management with kubeadm](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/) — kubelet client certificate rotation repair steps and `kubelet-client-current.pem`.
- [Swap memory management](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/swap-memory-management/), [About cgroup v2](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cgroups/), and [kubelet swap check, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/cm/container_manager_linux.go) — `failSwapOn`, `failCgroupV1`, and cgroup v2 requirements. <!-- exam-version-literal: example 1.37 -->
- [Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/), [Debugging Kubernetes nodes with crictl](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/crictl/), [Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/), [Garbage Collection](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/garbage-collection/), [`journalctl(1)`](https://www.freedesktop.org/software/systemd/man/latest/journalctl.html), and [`systemctl(1)`](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html) — CRI/OCI layers, `crictl`, log retention, unit reload, and garbage collection.
- [System Logs: Log query](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/system-logs/#log-query), [Kubernetes API health endpoints](https://v1-37.docs.kubernetes.io/docs/reference/using-api/health-checks/), and [Ports and Protocols](https://v1-37.docs.kubernetes.io/docs/reference/networking/ports-and-protocols/) — node log query, `/livez`/`/readyz`, and control-plane/worker ports.
- [Safely Drain a Node](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/safely-drain-node/), [kubectl drain](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_drain/), [API-initiated Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/api-eviction/), [`kubeadm reset`](https://v1-37.docs.kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-reset/), [`join/kubelet.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/cmd/phases/join/kubelet.go#L171-L185), and [Force Delete StatefulSet Pods](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/) — cordon/drain behavior, reset effects, same-name join rejection while `Ready`, and orphan Pod cleanup. <!-- exam-version-literal: example 1.37 -->
- [Version Skew Policy: kubectl](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) — supported `kubectl` minor versions (`1.36`–`1.38` for `1.37`).
- [kubectl node printer, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go), [kubelet node registration, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_node_status.go), [node create strategy, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/node/strategy.go), and [node lifecycle controller, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/nodelifecycle/node_lifecycle_controller.go) — `printNode`, initial `Ready` status on self-registration, `NodeStatusNeverUpdated`, partial vs full vs cluster-wide zone disruption modes. <!-- exam-version-literal: example 1.37 -->
- [kubelet runtime state, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/runtime.go), [kubelet, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go), [node status setters, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/nodestatus/setters.go), [kubelet defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go), [kubelet config types, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubelet/config/v1beta1/types.go), and [feature gates, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) — runtime 30-second threshold, condition reasons, defaults, and feature-gate states. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes changelogs: 1.33](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.33.md), [1.34](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.34.md), [1.35](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md), [1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), [1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md), and [1.38 (L230 & L431)](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L431), plus [`drain.go` v1.38.0](https://github.com/kubernetes/kubernetes/blob/v1.38.0/staging/src/k8s.io/kubectl/pkg/cmd/drain/drain.go#L294-L297) and [`helpers.go` v1.38.0](https://github.com/kubernetes/kubernetes/blob/v1.38.0/staging/src/k8s.io/kubectl/pkg/cmd/util/helpers.go#L435-L446). <!-- exam-version-literal: example 1.33 1.34 1.35 1.36 1.37 1.38 -->
- [kind v0.33.0 release](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), [kind cluster configuration](https://kind.sigs.k8s.io/docs/user/configuration/), [kind kubeadm config, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeadm/config.go), and [kind `containerd.service`, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/files/etc/systemd/system/containerd.service) — pinned `kindest/node:v1.37.0` digest, multi-node config, kind's `evictionHard`, and `KillMode=process`.

## Next Module

Continue to [Module 5.5: Network Troubleshooting](../module-5.5-networking/) to learn how to diagnose and fix pod-to-pod, pod-to-service, and external connectivity issues that plague distributed systems.
