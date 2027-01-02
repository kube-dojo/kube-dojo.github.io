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

> **Complexity**: `[MEDIUM]` - Critical for cluster operations
>
> **Time to Complete**: 45-55 minutes (reading and hands-on lab, excluding cluster creation).
>
> **Prerequisites**: [Module 5.1 (Methodology)](../module-5.1-methodology/), [Module 1.1 (Control Plane Deep-Dive)](../../part1-cluster-architecture/module-1.1-control-plane/)
>
> **Exam environment**: The CKA exam runs Kubernetes {{exam-version cka}}. Every Kubernetes statement below matches the Kubernetes 1.37 documentation and `v1.37.0` source code. <!-- exam-version-literal: example 1.37 -->

---

## What You'll Be Able to Do

- **Diagnose** a worker node that `kubectl get nodes` shows as `NotReady` by reading its `Ready` condition (`False` or `Unknown`), its reason and message, its Lease heartbeat, its taints, and node-local systemd and journal evidence.
- **Evaluate** `MemoryPressure`, `DiskPressure`, and `PIDPressure` conditions, the kubelet's eviction thresholds and ranking, and choose immediate containment steps that reduce cascading workload failures.
- **Debug** kubelet and container runtime integration failures with `journalctl`, `systemctl`, CRI socket checks, and `crictl` inspection.
- **Implement** safe node recovery procedures with cordon, drain, restart, reset, rejoin, and deletion workflows while respecting disruption constraints.
- **Design** a worker-node eviction and maintenance response that accounts for taint-based eviction timing, node-pressure thresholds, and graceful and non-graceful node shutdown.

## Why This Module Matters

Picture a monitoring DaemonSet (a controller that runs one copy of a Pod on every eligible node) that starts leaking memory after a routine rollout. At first only one worker runs low on RAM, but because the agent runs everywhere, the same pattern spreads across the pool. Each worker's **kubelet** (the node agent that runs containers and reports host status) raises `MemoryPressure=True`, the control plane taints the node so new Pods stay away, and the kubelet evicts local Pods to keep Linux alive. Those evicted Pods reschedule onto the remaining healthy workers, pushing their memory up too. The outage starts at the node layer, not inside a single application.

Worker nodes are the machines that actually run your containers. The control plane schedules Pods and stores cluster state, while each worker supplies finite memory, disk space, filesystem **inodes** (metadata slots, one per file or directory), Linux process IDs, network routes, client certificates, and local daemons. The kubelet receives Pod assignments and asks the **container runtime** (such as `containerd` or `CRI-O`) to start and stop containers. When the kubelet stops reporting, the runtime stops answering, or a host resource runs out, workloads suffer until the node is repaired or drained.

Build one steady habit: check what the API server believes first, then check the worker host itself before restarting anything. Reading the signals in order separates a dead runtime from a dead kubelet and keeps an impulsive restart from erasing the evidence.

## How Kubernetes Sees a Worker Node

The control plane does not log into workers to check their health. Instead, the kubelet pushes two heartbeats to the API server ([Nodes](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/nodes/), [Leases](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/leases/)):

1. **Lease heartbeat**: every 10 seconds by default, the kubelet renews a lightweight `Lease` object named after the node in the `kube-node-lease` namespace with a 40-second duration (`nodeLeaseDurationSeconds`), independently of full Node status updates ([Node Status](https://v1-37.docs.kubernetes.io/docs/reference/node/node-status/), [KubeletConfiguration v1beta1](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/)).
2. **Full Node status**: the kubelet computes `.status` every 10 seconds (`nodeStatusUpdateFrequency`) and posts it to the API server whenever something changes or every 5 minutes (`nodeStatusReportFrequency`, which defaults to `nodeStatusUpdateFrequency` if you set that field explicitly) ([kubelet defaults](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go#L136-L150)).

Inside `kube-controller-manager`, the **node lifecycle controller** watches those heartbeats. If it hears nothing for `--node-monitor-grace-period` (50 seconds by default), it sets the node's conditions to `Unknown` itself ([Node Status](https://v1-37.docs.kubernetes.io/docs/reference/node/node-status/), [kube-controller-manager](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/)).

Because the API server only shows what was reported to it, the control plane's view can lag behind host reality. Containers can keep running on a worker while the API server marks the node `Unknown`, and a host can answer SSH while its kubelet is stopped or failing TLS authentication. Always separate the API server's view (`kubectl get nodes`, `kubectl describe node`) from the host's local view (`systemctl`, `journalctl`, `df`, `free`, `crictl`).

```mermaid
graph TD
    A[Node conditions] --> B{Ready}
    B -->|True| C[kubelet healthy and posting status]
    B -->|False| D[kubelet reports a problem: read reason and message]
    B -->|Unknown| E[No heartbeat within 50s grace: kubelet or API path]
    A --> P[Pressure conditions]
    P --> F[MemoryPressure]
    P --> G[DiskPressure]
    P --> H[PIDPressure]
    F -.->|True| T[NoSchedule pressure taint; kubelet may evict locally]
    G -.->|True| T
    H -.->|True| T
    A --> N[NetworkUnavailable, set by some cloud or network providers]
```

A Node's `.status.conditions` list reports structured health checks ([Node Status](https://v1-37.docs.kubernetes.io/docs/reference/node/node-status/)). `Ready` has three distinct states:

- `True` (`KubeletReady`): the kubelet is healthy and posting ready status.
- `False` (`KubeletNotReady`): the kubelet is alive and reporting a local problem, such as a stopped container runtime, an unready pod network, or an imminent shutdown; read the condition's `message` field to see which one ([kubelet node status setters](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/nodestatus/setters.go)).
- `Unknown` (`NodeStatusUnknown` or `NodeStatusNeverUpdated`): the node lifecycle controller has not received a heartbeat within 50 seconds, or the kubelet has never posted status for that Node object ([node lifecycle controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/nodelifecycle/node_lifecycle_controller.go)).

Pressure conditions (`MemoryPressure`, `DiskPressure`, `PIDPressure`) run alongside `Ready` without flipping `Ready` to `False` ([Node Status](https://v1-37.docs.kubernetes.io/docs/reference/node/node-status/)). Separately, `NetworkUnavailable=True` is set by some cloud route controllers or network plugins and is absent on many clusters.

`kubectl get nodes` compresses all of this into a single `STATUS` column, which hides critical distinctions ([`printNode`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)): it prints `NotReady` for both `Ready=False` and `Ready=Unknown`, prints `Unknown` in the `STATUS` column only when no `Ready` condition exists at all (typically a manually created Node before any kubelet has registered), and never displays pressure conditions. `SchedulingDisabled` is not a condition either—it means the node is **cordoned** (`spec.unschedulable: true`).

| `STATUS` column | `Ready` condition | What it tells you | Common causes |
|---|---|---|---|
| `Ready` | `True` (`KubeletReady`) | The kubelet is posting ready status | Normal operation (still check pressure conditions) |
| `NotReady` | `False` (`KubeletNotReady`) | The kubelet is alive and reporting a fault; read `message` | Container runtime down, pod network not ready, node shutting down |
| `NotReady` | `Unknown` (`NodeStatusUnknown`) | No heartbeat within the 50-second grace period | kubelet stopped or crashed, host down, network path to API broken |
| `NotReady` | `Unknown` (`NodeStatusNeverUpdated`) | Node object exists, kubelet never posted status | Manually created Node or broken initial registration |
| `Unknown` | absent | No `Ready` condition exists yet | Manually created Node before controller pass |
| `...,SchedulingDisabled` | any | `spec.unschedulable` is `true` | `kubectl cordon` or `kubectl drain` |

Start every node investigation by reading conditions, taints, events, and Lease freshness:

```bash
# Quick overview (hides False vs Unknown and hides pressure conditions)
kubectl get nodes

# Detailed conditions, taints, allocated resources, and Events
kubectl describe node PRACTICE_NODE

# Separate Ready=False from Ready=Unknown across the cluster
kubectl get nodes -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,REASON:.status.conditions[?(@.type=="Ready")].reason'

# When did the kubelet last renew its Lease heartbeat?
kubectl get lease PRACTICE_NODE -n kube-node-lease -o jsonpath='{.spec.renewTime}{"\n"}'
```

**Pause and predict:** if a worker turns `Ready=Unknown`, do the containers already running on that machine stop immediately?

<details>
<summary>Answer</summary>

Usually no. Existing containers keep running while the host and container runtime remain alive, even after the control plane loses heartbeats. The node lifecycle controller marks the node's Pods not ready (so Services stop routing traffic to them) and adds taints so no new Pods land there, while eviction waits for each Pod's toleration window to expire. Meanwhile, `kubectl logs` fails because the API server fetches logs from the kubelet over TCP port `10250` ([Ports and Protocols](https://v1-37.docs.kubernetes.io/docs/reference/networking/ports-and-protocols/)), even though the container log files are still on disk.

</details>

## Taints, Eviction Timing, and Outage Throttling

When a node's `Ready` condition becomes `False` or `Unknown`, the node lifecycle controller adds **taints** (node markers that repel Pods without matching **tolerations**) ([Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/)):

- `Ready=False` → `node.kubernetes.io/not-ready` (`NoSchedule` and `NoExecute`)
- `Ready=Unknown` → `node.kubernetes.io/unreachable` (`NoSchedule` and `NoExecute`)

`NoSchedule` blocks new untolerating Pods; `NoExecute` evicts existing untolerating Pods. By default, the `DefaultTolerationSeconds` admission plugin adds `NoExecute` tolerations for both `not-ready` and `unreachable` with `tolerationSeconds: 300` to ordinary Pods that do not define their own ([Admission Controllers](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#defaulttolerationseconds)). Ordinary Pods therefore stay bound for **5 minutes** after `NoExecute` appears, on top of the 50-second grace period—delayed replacement is intentional protection against brief network blips, not a stuck scheduler. DaemonSet Pods receive both tolerations with no time limit, so they are not evicted for node-health taints.

Since Kubernetes v1.29, a separate `taint-eviction-controller` inside `kube-controller-manager` performs taint-based eviction (its `SeparateTaintEvictionController` feature gate is GA and locked on in 1.37, and retired in 1.38) ([Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/), [v1.37 feature gates](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go), [v1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L230)). To disable it, replace any explicit `taint-eviction-controller` entry in `--controllers` with `-taint-eviction-controller` (or add `-taint-eviction-controller` if not listed) while preserving the rest of the list—including `*` if already present—because the controller helper returns at the first explicit match ([controller helper](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/controller-manager/app/helper.go#L59-L79)). With kubeadm's default list, that yields `--controllers=*,bootstrapsigner,tokencleaner,-taint-eviction-controller` ([kubeadm manifests](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go)). <!-- exam-version-literal: historical 1.29 1.37 1.38 -->

During large outages, the node lifecycle controller throttles `NoExecute` tainting so evictions do not crush healthy workers ([kube-controller-manager](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/), [node lifecycle controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/nodelifecycle/node_lifecycle_controller.go#L1049-L1107)):

- **Normal zone**: adds `NoExecute` taints at `--node-eviction-rate` (`0.1` nodes/second by default).
- **Partial disruption** (some Ready nodes remain, more than 2 nodes are not Ready, and at least `--unhealthy-zone-threshold` = `0.55` of the zone is not Ready): drops to `--secondary-node-eviction-rate` (`0.01` nodes/second), or `0` when that zone (or a single-zone cluster) has `--large-cluster-size-threshold` (`50`) nodes or fewer.
- **Full disruption in one zone** (zero Ready nodes in that zone while another zone still has Ready nodes): restores `0.1` nodes/second so workloads evacuate the dead zone.
- **Full disruption in all monitored zones** (zero Ready nodes in every monitored zone; nodes labeled `node.kubernetes.io/exclude-disruption` are excluded from the calculation): enters master disruption mode, stops adding `node.kubernetes.io/not-ready:NoExecute` and `node.kubernetes.io/unreachable:NoExecute`, and attempts to remove those two `NoExecute` taints so a control-plane partition does not empty the cluster. Other `NoExecute` taints and local kubelet evictions are unaffected.

## Debugging kubelet and the Container Runtime

The kubelet translates API Pod specs into running containers, renews Lease heartbeats, runs probes, mounts volumes, and manages **static Pods** (Pods started from local manifest files on the node). It does not create Linux containers directly: it calls a **Container Runtime Interface (CRI)** daemon (`containerd` or `CRI-O`) over a local Unix socket, which invokes an **OCI** runtime (`runc` or `crun`) to configure Linux namespaces and **cgroups** (control groups for CPU, memory, and PIDs) ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)).

```mermaid
flowchart LR
    API[API Server :6443] <-->|HTTPS + client cert| K[kubelet]
    K -->|CRI gRPC over Unix socket| C[containerd / CRI-O]
    C -->|OCI spec| R[runc / crun]
    R -->|Syscalls| L[Linux kernel: cgroups, namespaces]
```

Use that chain to read errors from the bottom up. TLS or `x509` errors point to kubelet-to-API authentication; Unix socket errors point to the CRI runtime; swap, cgroup, or mount errors point to the Linux host.

```bash
# On the worker: inspect kubelet state, unit files, and recent errors
sudo systemctl status kubelet --no-pager
systemctl cat kubelet
sudo journalctl -u kubelet --no-pager --since "10 minutes ago" | grep -i error
```

When SSH is unavailable, the **node log query** API (stable since Kubernetes 1.36) can read systemd journals through the API server with `kubectl get --raw "/api/v1/nodes/PRACTICE_NODE/proxy/logs/?query=kubelet"`, provided **both** `enableSystemLogHandler: true` (default `true`) and `enableSystemLogQuery: true` (default `false`) are set in kubelet config and the caller has `nodes/proxy` permission ([System Logs](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/system-logs/#log-query), [KubeletConfiguration v1beta1](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/)). <!-- exam-version-literal: historical 1.36 -->

| Failure | Symptom | Diagnosis | Fix |
|---|---|---|---|
| kubelet stopped | `NotReady`, `Ready=Unknown` | `systemctl status kubelet` | Read why it stopped, then start kubelet |
| Invalid config or retired flag | kubelet crash loop | Parse or unknown-flag error in `journalctl -u kubelet` | Repair `/var/lib/kubelet/config.yaml`, drop-in, or removed CLI flag (e.g., `--containerd` removed in 1.37) <!-- exam-version-literal: historical 1.37 --> |
| Swap enabled | Exits with `"running with swap on is not supported"` | `swapon --show`, `failSwapOn` | Disable swap, or set `failSwapOn: false` with `memorySwap.swapBehavior` (`NoSwap` or `LimitedSwap`) |
| cgroup v1 host | Exits on startup | `stat -fc %T /sys/fs/cgroup` prints `tmpfs` | Move host to cgroup v2 (`failCgroupV1` defaults to `true` since 1.35) <!-- exam-version-literal: historical 1.35 --> |
| API unreachable | `Ready=Unknown` | Connection timeout in kubelet journal | Repair network path, firewall on TCP 6443, or API endpoint |
| Expired client cert | TLS or `x509` errors | Cert expiry in `/var/lib/kubelet/pki/` | Repair kubelet client cert rotation |
| Container runtime down | `Ready=False`, `"container runtime is down"` | CRI errors in kubelet journal; `systemctl status containerd` | Repair `containerd` or `CRI-O` before touching kubelet |

Three startup refusals are deliberate defaults in Kubernetes {{exam-version cka}}: `failSwapOn: true` ([Swap memory management](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/swap-memory-management/), [`container_manager_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/cm/container_manager_linux.go)), `failCgroupV1: true` since 1.35 ([About cgroup v2](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cgroups/)), and retired cAdvisor flags such as `--containerd` removed in 1.37 ([v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)). <!-- exam-version-literal: historical 1.35 1.37 -->

### Where kubelet Configuration Lives

On a kubeadm worker, kubelet configuration merges several inputs ([Configuring each kubelet using kubeadm](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/kubelet-integration/), [`cmd/kubeadm/app/phases/kubelet/config.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/kubelet/config.go)): kubeadm downloads the cluster `kubelet-config` ConfigMap, applies local patches including `/var/lib/kubelet/instance-config.yaml` (which carries the node's `containerRuntimeEndpoint`, beta in 1.34 / GA in 1.36), and writes the merged file to `/var/lib/kubelet/config.yaml`. `/var/lib/kubelet/kubeadm-flags.env` supplies remaining kubeadm flags, and the systemd drop-in `10-kubeadm.conf` assembles the command line. Remember to reload systemd unit files (see [`systemctl(1)`](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html)) after editing any systemd unit or drop-in before restarting kubelet. <!-- exam-version-literal: historical 1.34 1.36 -->

The kubelet also reads `*.conf` files in lexical order from `--config-dir`. Precedence is strict: CLI `--feature-gates` has the **lowest** precedence (files and drop-ins override it), while all other CLI flags have the **highest** precedence ([Set Kubelet Parameters Via A Configuration File](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/kubelet-config-file/)). Rather than guessing which file won, read the running kubelet's effective configuration from `/proxy/configz`:

```bash
# Inspect kubeadm's merged config and flags on the worker
sudo cat /var/lib/kubelet/config.yaml
sudo cat /var/lib/kubelet/kubeadm-flags.env

# Read the running kubelet's effective merged configuration from your workstation
kubectl get --raw "/api/v1/nodes/PRACTICE_NODE/proxy/configz" | jq '.kubeletconfig'
```

### Kubelet Client Certificates

kubeadm enables automatic kubelet client certificate rotation so `/etc/kubernetes/kubelet.conf` points to the symlink `/var/lib/kubelet/pki/kubelet-client-current.pem` ([Troubleshooting kubeadm](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/troubleshooting-kubeadm/#kubelet-client-cert), [Certificate Management with kubeadm](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/)). Because the kubelet rotates its own client certificate, `kubeadm certs renew` does not renew `kubelet.conf`. When rotation breaks and logs show `x509: certificate has expired or is not yet valid`, inspect `/var/lib/kubelet/pki/kubelet-client-current.pem` with `openssl x509 -noout -enddate -in ...` and follow the official [kubeadm kubelet client certificate repair procedure](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/troubleshooting-kubeadm/#kubelet-client-cert):

1. Back up and remove `/etc/kubernetes/kubelet.conf` and `/var/lib/kubelet/pki/kubelet-client*` on the worker.
2. On a control-plane node, generate a fresh `kubelet.conf` with `kubeadm kubeconfig user --org system:nodes --client-name system:node:PRACTICE_NODE` (passing `--config` or cluster flags to match your cluster) and copy it to `/etc/kubernetes/kubelet.conf` on the worker.
3. Restart the kubelet service on the worker and wait for `/var/lib/kubelet/pki/kubelet-client-current.pem` to be recreated.
4. Edit `/etc/kubernetes/kubelet.conf` so `client-certificate` and `client-key` both point to `/var/lib/kubelet/pki/kubelet-client-current.pem`, then restart kubelet a second time and verify `Ready=True`.

### Container Runtime and `crictl`

When the container runtime stops answering for 30 seconds (`baseRuntimeSyncThreshold`), the kubelet stays alive and reports `Ready=False` (`KubeletNotReady`) with `container runtime is down` ([`runtime.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/runtime.go), [`kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go)). That `Ready=False` fingerprint tells you immediately to inspect `containerd` instead of restarting kubelet.

Use `crictl` (the CRI CLI matching your Kubernetes minor version) to inspect containers and read logs directly over `/run/containerd/containerd.sock` when `kubectl logs` cannot reach the kubelet ([Debugging Kubernetes nodes with crictl](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/crictl/)). If `/etc/crictl.yaml` is not configured, pass `--runtime-endpoint unix:///run/containerd/containerd.sock` right after `crictl`.

```bash
# On the worker: inspect containerd, its socket, containers, and logs directly via CRI
sudo systemctl status containerd --no-pager
ls -la /run/containerd/containerd.sock
sudo crictl info
sudo crictl ps -a
sudo crictl logs CONTAINER_ID
```

Worked example: `kubectl describe node PRACTICE_NODE` shows `Ready=False` with `"container runtime is down"`, `systemctl status kubelet` is active, and `journalctl -u kubelet` repeats `Container runtime sanity check failed` against `unix:///run/containerd/containerd.sock`. Do not restart kubelet—it is only reporting a dead dependency. Inspect `systemctl status containerd`, its journal, and the socket, then repair `containerd`.

## Resource Pressure and Local Eviction

When available memory, disk space, inodes, or PIDs drop below kubelet thresholds, the kubelet raises `MemoryPressure`, `DiskPressure`, or `PIDPressure` and performs **node-pressure eviction** to keep the host operating system alive ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)).

```mermaid
mindmap
  root((Resource Pressure))
    Memory
      memory.available below threshold
      MemoryPressure and local eviction
      Check: free -m and cgroup workingSet
    Disk
      nodefs, imagefs, or containerfs bytes or inodes low
      DiskPressure; kubelet GC before Pod eviction
      Check: df -h and df -i
    PID
      pid.available below threshold
      PIDPressure; unable to fork
      Check: pid_max, threads-max, /proc/loadavg
```

Because node-pressure eviction is emergency host protection—not a voluntary `kubectl drain`—the kubelet **ignores PodDisruptionBudgets (PDBs)** ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)). Grace periods depend on threshold type:

- **Soft threshold**: waits for `evictionSoftGracePeriod`, then terminates Pods using the smaller of `evictionMaxPodGracePeriod` and the Pod's `terminationGracePeriodSeconds` (when set) ([`eviction_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/eviction_manager.go#L428-L447)).
- **Hard threshold**: starts immediately with no waiting period and ignores the Pod's `terminationGracePeriodSeconds`. The docs summarize hard eviction as immediate (0s grace); in Kubernetes {{exam-version cka}} source, the eviction manager passes a 1-second override (`immediateEvictionGracePeriodSeconds = 1`) and the runtime enforces a 2-second minimum container stop timeout ([`kuberuntime_container.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go)).

### Default Hard Thresholds and the Partial-Override Trap

On Linux, the kubelet's five default hard eviction thresholds are ([`defaults_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/defaults_linux.go)):

- `memory.available<100Mi`
- `nodefs.available<10%`
- `nodefs.inodesFree<5%`
- `imagefs.available<15%`
- `imagefs.inodesFree<5%`

Those defaults apply **only** when you specify no `evictionHard` signal at all ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)). If you specify even one `evictionHard` signal, every unlisted default drops to zero (disabled) unless you list all five or set `mergeDefaultEvictionSettings: true` (added in Kubernetes 1.33, default `false`) ([v1.33 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.33.md), [`kubelet/config/v1beta1/types.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubelet/config/v1beta1/types.go)). <!-- exam-version-literal: historical 1.33 -->

You will see that trap live in Task 4: `kind` sets `evictionHard` to `0%` for `nodefs.available`, `nodefs.inodesFree`, and `imagefs.available` while leaving `mergeDefaultEvictionSettings: false` ([kind kubeadm config](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeadm/config.go)). Because `memory.available` and `imagefs.inodesFree` are omitted, both are disabled too. Never copy a `kind` `evictionHard` snippet into production.

### Pressure Taints, Admission, Reclaim Order, and Pod Ranking

When a pressure condition turns `True`, the control plane adds a matching `NoSchedule` taint (`node.kubernetes.io/memory-pressure`, `disk-pressure`, or `pid-pressure`) ([Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/)). DaemonSet Pods receive those tolerations automatically regardless of QoS class ([`daemonset_util.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/daemon/util/daemonset_util.go#L69-L86)). For ordinary non-`BestEffort` Pods, a `memory-pressure:NoSchedule` toleration is injected only if the optional alpha `PodTolerationRestriction` admission plugin is enabled—it is off by default in Kubernetes {{exam-version cka}} and kubeadm ([`podtolerationrestriction/admission.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/podtolerationrestriction/admission.go#L102-L108), [default plugins](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/options/plugins.go#L164-L194)). At the kubelet's own admission check, **critical Pods** (`system-node-critical`, `system-cluster-critical`, or static Pods) always pass; under memory pressure alone, non-`BestEffort` Pods and `BestEffort` Pods tolerating `memory-pressure:NoSchedule` also pass; under disk or PID pressure, every non-critical Pod is rejected ([`eviction_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/eviction_manager.go)).

Before evicting Pods for disk pressure, the kubelet runs node-level garbage collection according to the host's filesystem layout ([`eviction/helpers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go)):

- **Shared filesystem** (no separate `imagefs`): `nodefs` pressure removes dead Pods and unused containers first, then unused images.
- **Separate combined `imagefs`**: `nodefs` pressure moves straight to Pod eviction; `imagefs` pressure removes unused containers first, then unused images.
- **Split `imagefs` and `containerfs`** (`KubeletSeparateDiskGC`, Beta and enabled by default since 1.31): `imagefs` runs image GC alone and `containerfs` runs container GC alone; `containerfs` inherits thresholds automatically rather than being configured separately ([feature gates](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go)). <!-- exam-version-literal: historical 1.31 -->

If reclaim is not enough, the kubelet ranks Pods for eviction—and it does **not** rank by QoS class ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/), [`eviction/helpers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go)):

- **Memory and disk space (`nodefs.available`, `imagefs.available`)**: Pods exceeding their request for the pressured resource rank first, ordered by lower **Pod Priority** first, then larger `usage - request`.
- **Inodes and PIDs**: lower **Pod Priority** first (implementation breaks ties by usage).

For reference, Pod **Quality of Service (QoS)** classes (including Pod-level resources, Beta and on by default since 1.34) are ([Pod QoS Classes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-qos/)): `Guaranteed` (positive CPU and memory requests equal limits at Pod level or on every container), `BestEffort` (no CPU or memory requests or limits), and `Burstable` (everything else with at least one CPU or memory request or limit). Because any positive memory use puts a `BestEffort` Pod above its zero request, it shares the above-request group with exceeding `Burstable` Pods—so a lower-priority `Burstable` Pod is evicted before a higher-priority `BestEffort` Pod. <!-- exam-version-literal: historical 1.34 -->

**Pause and predict:** if a Pod with an `emptyDir` volume is evicted under memory or disk pressure, what happens to the data in that volume?

<details>
<summary>Answer</summary>

The data in `emptyDir` is lost. `emptyDir` lives only for that Pod instance on that node, so eviction discards its local contents even when a controller creates a healthy replacement elsewhere.

</details>

### Diagnosing Memory, Disk, and PID Pressure

- **Memory**: `free -m` shows host RAM, whereas the kubelet computes `memory.available` from cgroupfs as `capacity - workingSet` (excluding `inactive_file`), so the two numbers can diverge during `MemoryPressure` ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#eviction-signals)). Two features aid memory diagnostics in Kubernetes {{exam-version cka}}: **Pressure Stall Information (PSI)** metrics (stable in 1.36; requires Linux 4.20+ and cgroup v2) expose CPU, memory, and I/O contention ([Node Metrics](https://v1-37.docs.kubernetes.io/docs/reference/instrumentation/node-metrics/)), and `HugepageAwareEviction` (Beta, on by default in 1.37) subtracts hugepage-reserved memory from `memory.available` ([v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)). <!-- exam-version-literal: historical 1.36 1.37 -->
- **Disk**: check both bytes (`df -h`) and inodes (`df -i`); exhausted inodes block writes with gigabytes free. Measure systemd journal size with `sudo journalctl --disk-usage` ([`journalctl(1)`](https://www.freedesktop.org/software/systemd/man/latest/journalctl.html)). Leave container and image cleanup to kubelet garbage collection instead of deleting files inside `/var/lib/containerd` by hand ([Garbage Collection](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/garbage-collection/)).
- **PID**: Linux threads consume PIDs alongside processes ([PID Limiting](https://v1-37.docs.kubernetes.io/docs/concepts/policy/pid-limiting/), [`pidlimit_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/stats/pidlimit/pidlimit_linux.go)). The kubelet's effective PID ceiling is `min(/proc/sys/kernel/pid_max, /proc/sys/kernel/threads-max)`, and it reads active tasks from the denominator of field 4 of `/proc/loadavg` (counting processes with `ps -e | wc -l` misses threads). Modern 64-bit systemd hosts set `kernel.pid_max = 4194304` ([`50-pid-max.conf`](https://github.com/systemd/systemd/blob/main/sysctl.d/50-pid-max.conf)), so never write a smaller number like `65536` into `pid_max`.

```bash
# On the worker: memory, disk bytes/inodes, journal size, and Linux task headroom
free -m
df -h && df -i
sudo journalctl --disk-usage
cat /proc/sys/kernel/pid_max /proc/sys/kernel/threads-max
awk '{split($4,a,"/"); print "active_tasks=" a[2]}' /proc/loadavg
ps -eLo user= | sort | uniq -c | sort -rn | head
```

## Network Paths, Shutdown, and Safe Node Recovery

A worker with healthy daemons and ample resources still fails if its network paths break. Separate each path by direction: workers connect **outbound** to the API server on TCP `6443`, while `kubectl logs`, `exec`, and `port-forward` connect **inbound** from the API server to the worker's TCP `10250` ([Ports and Protocols](https://v1-37.docs.kubernetes.io/docs/reference/networking/ports-and-protocols/)). Test API server health with `/livez` and `/readyz` (`/healthz` has been deprecated since v1.16) ([Health Checks](https://v1-37.docs.kubernetes.io/docs/reference/using-api/health-checks/)). <!-- exam-version-literal: historical 1.16 -->

```mermaid
flowchart LR
    Node -->|Outbound TCP 6443| API[API Server]
    API -->|Inbound TCP 10250: logs/exec| Node
    Node -->|CNI pod network| Nodes[Other Nodes]
    Node -->|Port 53 / TCP 443| Ext[Host DNS and Registry]
```

| Role | Port | Protocol | Component and reachability |
|---|---|---|---|
| Worker | `10250` | TCP | kubelet API (`logs`, `exec`, `port-forward`, metrics) — control plane to worker |
| Worker | `10256` | TCP | `kube-proxy` health check |
| Worker | `30000-32767` | TCP/UDP | Default NodePort range |
| Control plane | `6443` | TCP | `kube-apiserver` — workers connect outbound here |
| Control plane | `2379-2380` | TCP | `etcd` client and peer API |
| Control plane | `10257`, `10259` | TCP | `kube-controller-manager` and `kube-scheduler` — default `--bind-address` is `0.0.0.0`, but `kubeadm` binds both to `127.0.0.1` (loopback only on control plane) ([kubeadm manifests](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go)) |

```bash
# On the worker: verify outbound API reachability, host DNS, and routes
curl -k https://API_SERVER:6443/readyz
nslookup REGISTRY_HOST
ip addr && ip route
```

### Graceful and Non-Graceful Node Shutdown

**Graceful node shutdown** lets the kubelet detect an OS shutdown via systemd inhibitor locks and terminate Pods cleanly ([Node Shutdowns](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-shutdown/)). Although `GracefulNodeShutdown` (since v1.21) and priority-based shutdown `GracefulNodeShutdownBasedOnPodPriority` (since v1.24) are Beta and enabled by default on Linux (`WindowsGracefulNodeShutdown` on Windows since v1.34), **enabled does not mean active**: graceful shutdown stays inactive when both `shutdownGracePeriodByPodPriority` is empty and `shutdownGracePeriod` is `0s` ([`nodeshutdown_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/nodeshutdown/nodeshutdown_manager.go)). When active, kubelet sets `Ready=False` (`"node is shutting down"`) and terminates regular Pods before critical Pods. <!-- exam-version-literal: historical 1.21 1.24 1.34 -->

**Non-graceful node shutdown** happens when a host powers off without kubelet detecting it, leaving StatefulSet Pods stuck `Terminating` with volumes still attached ([Node Shutdowns](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-shutdown/#non-graceful-node-shutdown)). The `node.kubernetes.io/out-of-service` taint (Stable since v1.28) resolves this: `NoExecute` triggers taint eviction on running untolerating Pods, and with either `NoExecute` or `NoSchedule`, once the node is not `Ready`, Pod garbage collection force-deletes `Terminating` Pods (without testing tolerations) so the attach/detach controller can detach their volumes ([`gc_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podgc/gc_controller.go#L148-L184)). Remove the taint once Pods have moved and the node returns. <!-- exam-version-literal: historical 1.28 -->

Kubernetes 1.37 adds alpha `NodeLifecycleConditions` (`GracefulNodeShutdownInProgress`, `DrainInProgress`, `MaintenanceInProgress`), off by default ([v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)). **Kubernetes 1.38 difference:** `kubectl` 1.38 can write `DrainInProgress` and `Drained` during `drain` and `uncordon` only when `KUBECTL_DRAIN_NODE_CONDITIONS=true` is set; it is off by default ([v1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L431), [`drain.go` v1.38.0](https://github.com/kubernetes/kubernetes/blob/v1.38.0/staging/src/k8s.io/kubectl/pkg/cmd/drain/drain.go#L294-L297)). <!-- exam-version-literal: historical 1.37 1.38 -->

### Cordon, Drain, Reset, Rejoin, and Delete

:::caution[Operations that can lose real data]
Before running destructive node recovery, confirm where data lives:
- `kubectl drain --delete-emptydir-data` permanently discards data in `emptyDir` volumes on that node.
- `kubeadm reset` stops kubelet and removes Kubernetes-managed containers outside the Eviction API, bypassing PodDisruptionBudgets.
- Applying `node.kubernetes.io/out-of-service` (or running `kubectl delete node`) while a host is still powered on risks dual-mounting a ReadWriteOnce persistent volume and corrupting data—confirm the node is powered off and fenced first.
- Never run `rm -rf` inside `/var/lib/containerd`; let kubelet garbage collection manage container and image storage.
:::

```mermaid
flowchart TD
    A{Node NotReady?} -->|Yes| B{Ready condition?}
    B -->|False| C[Read Ready message: runtime, CNI, or shutdown]
    B -->|Unknown| D{Can SSH to worker?}
    D -->|No| E[Check VM/cloud console and power state]
    D -->|Yes| F{kubelet active?}
    F -->|No| G[Read journalctl -u kubelet, fix root cause, start kubelet]
    F -->|Yes| H[Check certs and outbound TCP 6443]
    C --> I{Repaired in place?}
    G --> I
    H --> I
    I -->|No| J[Drain, reset, delete Node, rejoin, verify]
```

`kubectl cordon` sets `spec.unschedulable: true`, which the node lifecycle controller reconciles into the `node.kubernetes.io/unschedulable:NoSchedule` taint ([Safely Drain a Node](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/safely-drain-node/)). Running Pods stay put, and DaemonSet Pods or Pods pinned via `spec.nodeName` can still land there. `kubectl drain` cordons the node and evicts eligible Pods through the Eviction API, honoring PodDisruptionBudgets ([`kubectl drain`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_drain/)). Note that `--dry-run=client` checks `emptyDir`, DaemonSets, and bare Pods locally, but does **not** prove PodDisruptionBudgets will allow live eviction.

When a kubeadm worker cannot be repaired in place, rebuild it in six steps:

1. **Record metadata and drain (control plane).** Save the node's labels and taints (`kubectl get node PRACTICE_NODE -o yaml`), then drain with `--ignore-daemonsets` (add `--delete-emptydir-data` only after backing up needed ephemeral data). If a stopped kubelet leaves evicted Pods `Terminating`, StatefulSet Pods wait until the old Pod object is cleared—deleting the Node in step 4 clears them through orphan Pod garbage collection (if you are not rebuilding the node, they clear once kubelet recovers or, for a confirmed powered-off node, through `node.kubernetes.io/out-of-service` above).
2. **Generate a join command (control plane).** Run `kubeadm token create --print-join-command` when ready to rejoin.
3. **Reset the worker.** Preserve any custom static Pod manifests outside `/etc/kubernetes`, then run `kubeadm reset` (passing `--cri-socket` if your host has multiple CRI sockets) ([`kubeadm reset`](https://v1-37.docs.kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-reset/)).
4. **Delete the old Node and wait for bound Pods to clear (control plane).** `kubeadm join` rejects a same-name join while the existing Node is still `Ready` ([`join/kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/cmd/phases/join/kubelet.go#L171-L185)). Deleting the Node clears any prior cordon and triggers orphan Pod garbage collection (after 40 seconds by default) ([`gc_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podgc/gc_controller.go#L49-L51)). Wait until `kubectl get pods -A --field-selector spec.nodeName=PRACTICE_NODE` returns empty before reusing the name.
5. **Rejoin the worker.** Run the `kubeadm join` command from step 2 and restore any saved static Pod manifests.
6. **Verify more than `Ready=True`.** Restore labels and taints, then compare container runtime version, CNI configuration, kubelet `/proxy/configz`, and allocatable resources against the rest of the worker pool; confirm DaemonSet Pods and storage plugins (such as CSI node daemons) are healthy before scheduling volume-backed workloads; and run a small test Pod that schedules onto the worker and resolves cluster DNS.

## Quick Decision Table

| Situation | First check | Next step | Avoid |
|---|---|---|---|
| `Ready=Unknown`, SSH fails | VM or cloud console power state | Check host power and network path to TCP `6443` | Deleting the Node before confirming power and volume state |
| `Ready=Unknown`, SSH works | `systemctl status kubelet` and `journalctl -u kubelet` | Check cert expiry, `failSwapOn`/`failCgroupV1`, outbound `6443` | Assuming running containers died |
| `Ready=False` | Read `Ready` condition `message` | Inspect named dependency (`containerd`, CNI, shutdown) | Restarting kubelet when `container runtime is down` |
| `MemoryPressure=True` | Top memory consumers vs Pod requests | Check Priority, `usage - request`, DaemonSets, cgroup workingSet | Raising thresholds during active pressure |
| `DiskPressure=True` | `df -h`, `df -i`, `journalctl --disk-usage` | Check kubelet GC and filesystem layout | `rm -rf` inside `/var/lib/containerd` |
| `PIDPressure=True` | `pid_max`, `threads-max`, `/proc/loadavg` | Find top task-creating user (`ps -eLo user=`) | Lowering `pid_max` to `65536` |
| Planned maintenance | Check PDBs and `emptyDir` usage | `kubectl drain --ignore-daemonsets`, patch, validate, uncordon | Cordoning alone and assuming Pods moved |

## Quiz

<details>
<summary>1. A worker shows <code>NotReady</code>, its <code>Ready</code> condition is <code>Unknown</code> (<code>NodeStatusUnknown</code>), and clients can still reach Pods on it by Pod IP. What should you conclude first?</summary>

1. Every container on the node has stopped.
2. The control plane lost heartbeat visibility, while local containers may still be running.
3. The scheduler is broken because it has not instantly replaced every Pod.
4. You must delete the Node object immediately.

**Answer:** Option 2. `Ready=Unknown` means no heartbeat arrived within the 50-second grace period, not that containers died. Ordinary Pods wait for the 300-second default `NoExecute` toleration before eviction, and deleting the Node first risks orphan GC before checking host and storage state.

</details>

<details>
<summary>2. A worker reports <code>MemoryPressure=True</code>, and a new <code>BestEffort</code> Pod stays <code>Pending</code>. What should you check and why?</summary>

1. Check node memory usage, Pod requests, the `node.kubernetes.io/memory-pressure` taint, the Pod's `PodScheduled` condition, and eviction events.
2. Delete the `kube-system` namespace to reset scheduling.
3. Assume the image tag is wrong because `Pending` always means an image pull error.
4. Restart `kube-apiserver` because etcd computes node pressure.

**Answer:** Option 1. `MemoryPressure=True` adds `node.kubernetes.io/memory-pressure:NoSchedule`. DaemonSet Pods receive that toleration from the DaemonSet controller regardless of QoS class, whereas ordinary non-`BestEffort` Pods receive it only if the optional default-off `PodTolerationRestriction` admission plugin is enabled—ordinary `BestEffort` Pods never receive QoS-based admission defaulting. Because the scheduler aggregates filter failures as `node(s) had untolerated taint(s)` without naming the taint—and `Pending` also covers image pull time—inspect `PodScheduled` and compare taints with tolerations.

</details>

<details>
<summary>3. A node's <code>Ready</code> condition is <code>False</code> with message <code>container runtime is down</code>, and kubelet logs repeat errors for <code>unix:///run/containerd/containerd.sock</code>. What is your next move?</summary>

1. Restart kubelet immediately.
2. Check `systemctl status containerd`, verify the socket path, and read `containerd` logs.
3. Delete every Pod on the node from the API server.
4. Raise `pid_max`.

**Answer:** Option 2. `Ready=False` proves kubelet is alive and reporting a dead CRI runtime. Inspect and repair `containerd` rather than restarting the messenger.

</details>

<details>
<summary>4. You need to patch and reboot a healthy worker node without violating application availability. Which sequence is right?</summary>

1. Run `kubectl cordon` and reboot immediately.
2. Drain with `--ignore-daemonsets` (adding `--delete-emptydir-data` only if ephemeral data can be discarded), wait for drain success, patch, reboot, validate, and uncordon.
3. Run `kubectl delete node` and expect the node to return automatically after reboot.
4. Restart `containerd` before rebooting.

**Answer:** Option 2. `kubectl drain` cordons the node and evicts eligible Pods via the Eviction API while honoring PodDisruptionBudgets. `cordon` alone leaves existing Pods running.

</details>

<details>
<summary>5. The API server answers other requests, but <code>kubectl logs</code> fails for a Pod on a damaged worker with an error naming port 10250. SSH to the worker works. How do you read that container's logs?</summary>

1. Run `sudo crictl ps` on the worker to find the container and `sudo crictl logs CONTAINER_ID`.
2. Retry `kubectl logs` until it succeeds.
3. Delete the Pod and read the replacement's logs.
4. Read the log file from etcd.

**Answer:** Option 1. The API server fetches logs from the kubelet over TCP `10250`, so a stopped kubelet or blocked `10250` breaks `kubectl logs`, while `crictl` reads directly from the local CRI runtime.

</details>

<details>
<summary>6. A node reports <code>DiskPressure=True</code>, image pulls fail, and <code>/var/log</code> is huge. Which initial step is safest?</summary>

1. Run `rm -rf` on subdirectories under `/var/lib/containerd`.
2. Check `df -h`, `df -i`, and `sudo journalctl --disk-usage`, and let kubelet handle container and image GC.
3. Raise all eviction thresholds so the condition clears.
4. Delete the Node object first.

**Answer:** Option 2 checks both bytes and inodes and separates journal growth from runtime data without risking corruption inside `/var/lib/containerd`.

</details>

<details>
<summary>7. From a worker node, <code>curl -k https://API_SERVER:6443/readyz</code> times out while kubelet and containerd are both active locally. What should you compare next?</summary>

1. Routes, firewall rules, host DNS, interface addresses, and outbound TCP `6443` reachability against a healthy worker.
2. Application Pod logs only.
3. Probing port `10259` on the control plane from the worker.
4. The NodePort range (`30000-32767`).

**Answer:** Option 1. Active kubelet still needs outbound TCP `6443` to renew its Lease and post status. Probing `10259` (`kube-scheduler`) from a worker is misleading on kubeadm clusters because kubeadm binds `10259` and `10257` to `127.0.0.1` on the control plane.

</details>

<details>
<summary>8. To evict Pods earlier under memory pressure, an operator sets only <code>evictionHard: &#123;memory.available: "500Mi"&#125;</code> and leaves <code>mergeDefaultEvictionSettings</code> unset. Later the disk hits 100% with no <code>DiskPressure</code>. Why?</summary>

1. `DiskPressure` updates only after a reboot.
2. Setting one `evictionHard` signal without `mergeDefaultEvictionSettings: true` zeroed every unlisted default signal, including disk and inode thresholds.
3. The kubelet ignores `evictionHard` in YAML.
4. Disk thresholds apply only to `Guaranteed` Pods.

**Answer:** Option 2. Default hard thresholds apply only when none are specified; specifying one zeroes the rest unless you list all five or set `mergeDefaultEvictionSettings: true`.

</details>

## Hands-On Exercise

Practice every worker-node diagnostic pattern from this module on a local two-node [kind](https://kind.sigs.k8s.io/) cluster (one control plane and one worker) running Kubernetes {{exam-version cka}}. You need Docker, `kind`, `kubectl` (1.36–1.38 per the [version skew policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)), and `jq` on a cgroup v2 Linux host. <!-- exam-version-literal: example 1.36 1.38 -->

### Setup

```bash
kind get clusters            # kubedojo-cka54 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka54.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka54 \
  --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 \
  --wait 2m --config - <<'EOF'
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
- role: control-plane
- role: worker
EOF
kubectl get nodes
```

In another terminal, run the export line first. Wait until both `kubedojo-cka54-control-plane` and `kubedojo-cka54-worker` print `Ready` with version `v1.37.0`.

### Task 1: Deploy a Baseline Workload and Read Node Health

**Goal:** Read the worker's healthy conditions and Lease heartbeat, then deploy a two-replica `web` Deployment (`busybox:1.37`, sleeping for an hour) so both Pods schedule on `kubedojo-cka54-worker`. Note the two Pod names so you can tell later whether they survived a failure or were replaced.

<details>
<summary>Hint</summary>

Query `.status.conditions` on `kubedojo-cka54-worker` and `.spec.renewTime` on `lease/kubedojo-cka54-worker` in `kube-node-lease`, then create `deployment/web` with `kubectl create deployment` and wait with `kubectl rollout status`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl get node kubedojo-cka54-worker -o jsonpath='{range .status.conditions[*]}{.type}{"="}{.status}{" ("}{.reason}{")"}{"\n"}{end}'
kubectl get lease kubedojo-cka54-worker -n kube-node-lease -o jsonpath='{.spec.renewTime}{"\n"}'
kubectl create deployment web --image=busybox:1.37 --replicas=2 -- sleep 3600
kubectl rollout status deployment/web --timeout=2m
```

</details>

**Check:**

```bash
kubectl get node kubedojo-cka54-worker -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,TAINTS:.spec.taints'
kubectl get pods -l app=web -o wide
```

Expect `kubedojo-cka54-worker` with `READY` `True` and `TAINTS` `<none>`, and two `web-*` Pods `1/1 Running` on `kubedojo-cka54-worker`. If either Pod is `Pending` or `0/1`, or if `TAINTS` is non-empty, inspect `kubectl describe pod` before moving on.

### Task 2: Stop the kubelet and Watch Heartbeats Expire

#### Part A: Stop `kubelet` and observe `Ready=Unknown`

**Goal:** Stop `kubelet` inside `kubedojo-cka54-worker`, wait roughly 50 seconds for `Ready=Unknown`, observe that `kubectl get nodes` hides `Unknown` behind `NotReady`, confirm `kubectl logs` fails naming port `10250`, and prove with `crictl ps` that both containers kept running while the API marked their Pods `Ready=False`. Finish Part B within five minutes so the 300-second default toleration does not evict them.

<details>
<summary>Hint</summary>

Run `systemctl stop kubelet` inside `kubedojo-cka54-worker` via `docker exec`, wait with `kubectl wait --for=condition=Ready=Unknown`, inspect `kubectl get nodes`, and try `kubectl logs deployment/web`.

</details>

<details>
<summary>Solution</summary>

```bash
docker exec kubedojo-cka54-worker systemctl stop kubelet
kubectl wait --for=condition=Ready=Unknown node/kubedojo-cka54-worker --timeout=3m
kubectl get nodes
kubectl logs deployment/web
```

</details>

Wait a few seconds for the node lifecycle controller to finish adding both `unreachable` taints and marking the Pods `Ready=False`, then run the Check.

**Check (Part A):**

```bash
kubectl get node kubedojo-cka54-worker -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}{" "}{range .spec.taints[*]}{.key}{":"}{.effect}{" "}{end}{"\n"}'
kubectl get pods -l app=web -o jsonpath='{range .items[*]}{.metadata.name}{" Ready="}{.status.conditions[?(@.type=="Ready")].status}{"\n"}{end}'
docker exec kubedojo-cka54-worker crictl ps --label io.kubernetes.pod.namespace=default
```

Expect `Unknown` followed by both `node.kubernetes.io/unreachable:NoSchedule` and `NoExecute`, both `web-*` Pods showing `Ready=False`, and `crictl ps` still listing both `Running` `busybox` containers. If `Ready` still prints `True` or `crictl ps` is empty, `kubelet` did not stop cleanly or `containerd` stopped instead.

#### Part B: Start `kubelet` and confirm the original Pods recover

**Goal:** Start `kubelet` again, wait for `Ready=True`, and confirm that the taints clear and the exact same two `web-*` Pods from Task 1 return to `Ready=True`.

<details>
<summary>Hint</summary>

Use `docker exec kubedojo-cka54-worker systemctl start kubelet` and `kubectl wait --for=condition=Ready`.

</details>

<details>
<summary>Solution</summary>

```bash
docker exec kubedojo-cka54-worker systemctl start kubelet
kubectl wait --for=condition=Ready node/kubedojo-cka54-worker --timeout=3m
```

</details>

Wait a few seconds for the node lifecycle controller to clear the `unreachable` taints and mark both Pods `Ready=True`, then run the Check.

**Check (Part B):**

```bash
kubectl get node kubedojo-cka54-worker -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,TAINTS:.spec.taints'
kubectl get pods -l app=web -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,NODE:.spec.nodeName'
```

Expect `READY` `True`, `TAINTS` `<none>`, and the same two Task 1 `web-*` Pod names with `READY` `True` on `kubedojo-cka54-worker`. If either Pod has a new suffix or `TAINTS` still lists `unreachable`, wait a few seconds or check whether the 300-second toleration elapsed.

### Task 3: Stop the Container Runtime and Contrast the Fingerprint

#### Part A: Stop `containerd` and observe `Ready=False`

**Goal:** Leave `kubelet` running, stop `containerd` inside `kubedojo-cka54-worker`, confirm `crictl info` fails naming `/run/containerd/containerd.sock`, and observe `Ready=False` (`container runtime is down`) with `not-ready` taints while `kubelet` stays `active`.

<details>
<summary>Hint</summary>

Stop `containerd` via `docker exec`, run `crictl info` to see the socket error, and wait with `kubectl wait --for=condition=Ready=False`.

</details>

<details>
<summary>Solution</summary>

```bash
docker exec kubedojo-cka54-worker systemctl stop containerd
docker exec kubedojo-cka54-worker crictl info
kubectl wait --for=condition=Ready=False node/kubedojo-cka54-worker --timeout=3m
```

</details>

Wait a few seconds for both `not-ready` taints to appear, then run the Check.

**Check (Part A):**

```bash
kubectl get node kubedojo-cka54-worker -o jsonpath='{range .status.conditions[?(@.type=="Ready")]}{.status}{" "}{.reason}{": "}{.message}{"\n"}{end}'
kubectl get node kubedojo-cka54-worker -o jsonpath='{range .spec.taints[*]}{.key}{":"}{.effect}{"\n"}{end}'
docker exec kubedojo-cka54-worker systemctl is-active kubelet
```

Expect `False KubeletNotReady: ... container runtime is down`, both `node.kubernetes.io/not-ready:NoSchedule` and `NoExecute`, and `active` for `kubelet`. If `Ready` prints `Unknown` or `kubelet` is `inactive`, kubelet stopped instead of `containerd`.

#### Part B: Start `containerd` and confirm recovery

**Goal:** Restart `containerd` and verify the worker returns to `Ready=True` with no taints and both `busybox` containers still running (kind's `containerd.service` uses `KillMode=process`, keeping container shims alive).

<details>
<summary>Hint</summary>

Start `containerd` with `docker exec` and wait with `kubectl wait --for=condition=Ready`.

</details>

<details>
<summary>Solution</summary>

```bash
docker exec kubedojo-cka54-worker systemctl start containerd
kubectl wait --for=condition=Ready node/kubedojo-cka54-worker --timeout=3m
```

</details>

Wait a few seconds for the `not-ready` taints to clear, then run the Check.

**Check (Part B):**

```bash
kubectl get node kubedojo-cka54-worker -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,TAINTS:.spec.taints'
docker exec kubedojo-cka54-worker crictl ps --label io.kubernetes.pod.namespace=default
```

Expect `READY` `True`, `TAINTS` `<none>`, and both `busybox` containers `Running` in `crictl ps`. If `TAINTS` still lists `not-ready` or `crictl ps` fails, check `docker exec kubedojo-cka54-worker systemctl status containerd`.

### Task 4: Inspect Effective kubelet Config and Host Headroom

**Goal:** Query `/proxy/configz` on `kubedojo-cka54-worker` to spot kind's partial `evictionHard` override and inactive graceful shutdown, then check disk bytes, inodes, and Linux task headroom (`pid_max`, `threads-max`, `/proc/loadavg`) inside the worker.

<details>
<summary>Hint</summary>

Use `kubectl get --raw /api/v1/nodes/kubedojo-cka54-worker/proxy/configz` piped to `jq`, and run `df -h`, `df -i`, and `/proc` checks via `docker exec`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl get --raw /api/v1/nodes/kubedojo-cka54-worker/proxy/configz \
  | jq '.kubeletconfig | {containerRuntimeEndpoint, failSwapOn, failCgroupV1, evictionHard, mergeDefaultEvictionSettings, shutdownGracePeriod, shutdownGracePeriodByPodPriority, nodeLeaseDurationSeconds}'
docker exec kubedojo-cka54-worker df -h /var/lib/containerd
docker exec kubedojo-cka54-worker df -i /var/lib/containerd
docker exec kubedojo-cka54-worker sh -c 'printf "pid_max=%s threads-max=%s tasks=%s\n" "$(cat /proc/sys/kernel/pid_max)" "$(cat /proc/sys/kernel/threads-max)" "$(awk '\''{split($4,a,"/"); print a[2]}'\'' /proc/loadavg)"'
```

</details>

**Check:**

```bash
kubectl get --raw /api/v1/nodes/kubedojo-cka54-worker/proxy/configz \
  | jq '.kubeletconfig | {evictionHard, mergeDefaultEvictionSettings, shutdownGracePeriod}'
kubectl describe node kubedojo-cka54-worker | sed -n '/^Non-terminated Pods:/,/^Events:/p'
```

Expect `evictionHard` with only `imagefs.available`, `nodefs.available`, and `nodefs.inodesFree` at `"0%"`, `mergeDefaultEvictionSettings: false` (so `memory.available` is disabled), and `shutdownGracePeriod: "0s"`, followed by per-Pod requests and total `Allocated resources`. If `jq` prints `null` or `describe` omits `Non-terminated Pods:`, check that `KUBECONFIG` still points to `$HOME/kubedojo-cka54.yaml`.

### Task 5: Cordon, Drain, and Uncordon Safely

**Goal:** Cordon `kubedojo-cka54-worker`, create a bare Pod `probe` and verify it stays `Pending` with `PodScheduled=False` (`unschedulable`), drain the worker so both `web` Pods are evicted, uncordon so `probe` schedules and two **new** `web` Pods start, and delete the bare `probe` Pod.

<details>
<summary>Hint</summary>

Use `kubectl cordon`, `kubectl run probe --restart=Never`, `kubectl wait --for=condition=PodScheduled=False pod/probe`, `kubectl drain --ignore-daemonsets`, `kubectl uncordon`, and `kubectl delete pod probe`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl cordon kubedojo-cka54-worker
kubectl run probe --image=busybox:1.37 --restart=Never -- sleep 600
kubectl wait --for=condition=PodScheduled=False pod/probe --timeout=30s
kubectl get pod probe -o jsonpath='{.status.conditions[?(@.type=="PodScheduled")].message}{"\n"}'
kubectl drain kubedojo-cka54-worker --ignore-daemonsets --timeout=2m
kubectl uncordon kubedojo-cka54-worker
kubectl wait --for=condition=PodScheduled pod/probe --timeout=2m
kubectl rollout status deployment/web --timeout=2m
kubectl delete pod probe
```

</details>

**Check:**

```bash
kubectl get node kubedojo-cka54-worker
kubectl get pods -l app=web -o wide
```

Expect `kubedojo-cka54-worker` in `Ready` state (without `SchedulingDisabled`) and two **new** `web-*` Pods (different suffixes from Task 1) `1/1 Running` on `kubedojo-cka54-worker`. If `SchedulingDisabled` still appears or an original Task 1 Pod name remains, drain or uncordon did not finish.

### Challenge: Clear a Drain Blocked by `emptyDir` and a PodDisruptionBudget

First, create a single-replica `cache` Deployment with an `emptyDir` volume and a `PodDisruptionBudget` requiring `minAvailable: 1`:

```bash
kubectl apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: cache
spec:
  replicas: 1
  selector:
    matchLabels:
      app: cache
  template:
    metadata:
      labels:
        app: cache
    spec:
      containers:
      - name: cache
        image: busybox:1.37
        command: ["sleep", "3600"]
        volumeMounts: [{name: scratch, mountPath: /cache}]
      volumes: [{name: scratch, emptyDir: {}}]
EOF
kubectl create poddisruptionbudget cache-pdb --selector=app=cache --min-available=1
kubectl rollout status deployment/cache --timeout=2m
```

**Goal:** Observe both real-world `kubectl drain` blockers on `kubedojo-cka54-worker`—first why `--dry-run=client` rejects `cache` for local `emptyDir` storage, then why a live drain with `--delete-emptydir-data` still fails because `cache-pdb` allows `0` disruptions—then relax `cache-pdb` (`minAvailable: 0`), complete the drain cleanly without `--force`, and uncordon `kubedojo-cka54-worker` so `cache` and `web` come back `Ready`.

<details>
<summary>Hint</summary>

Inspect `kubectl get pdb cache-pdb`, test `--dry-run=client` then `--delete-emptydir-data --timeout=15s`, patch `cache-pdb` with `kubectl patch pdb cache-pdb --type=merge -p '{"spec":{"minAvailable":0}}'`, re-run `kubectl drain`, and `kubectl uncordon`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl get pdb cache-pdb
kubectl drain kubedojo-cka54-worker --ignore-daemonsets --dry-run=client
kubectl drain kubedojo-cka54-worker --ignore-daemonsets --delete-emptydir-data --timeout=15s
kubectl patch pdb cache-pdb --type=merge -p '{"spec":{"minAvailable":0}}'
kubectl drain kubedojo-cka54-worker --ignore-daemonsets --delete-emptydir-data --timeout=2m
kubectl uncordon kubedojo-cka54-worker
kubectl rollout status deployment/cache --timeout=2m
```

</details>

**Check:**

```bash
kubectl get node kubedojo-cka54-worker
kubectl get pods -l 'app in (web,cache)' -o wide
```

Expect `kubedojo-cka54-worker` in `Ready` state (uncordoned) with two `web-*` Pods and one new `cache-*` Pod `1/1 Running` on `kubedojo-cka54-worker`. If `SchedulingDisabled` remains or `cache` failed to reschedule, check `kubectl get pdb cache-pdb` and `kubectl uncordon kubedojo-cka54-worker`.

### Cleanup

```bash
kind delete cluster --name kubedojo-cka54
rm -f "$HOME/kubedojo-cka54.yaml"
```

## Next Module

Continue to [Module 5.5: Network Troubleshooting](../module-5.5-networking/) to diagnose pod-to-pod, pod-to-service, and external connectivity failures.
