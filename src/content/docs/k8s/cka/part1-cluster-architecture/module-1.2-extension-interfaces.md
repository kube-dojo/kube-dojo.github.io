---
revision_pending: false
title: "Module 1.2: Extension Interfaces - CNI, CSI, CRI"
slug: k8s/cka/part1-cluster-architecture/module-1.2-extension-interfaces
sidebar:
  order: 3
lab:
  id: cka-1.2-extension-interfaces
  url: https://killercoda.com/kubedojo/scenario/cka-1.2-extension-interfaces
  duration: "35 min"
  difficulty: intermediate
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` - Conceptual with practical diagnostics
>
> **Time to Complete**: 30–40 minutes (allow extra time to create the lab cluster and pull images)
>
> **Prerequisites**: [Module 1.1: Control Plane](../module-1.1-control-plane/)
>
> **Exam environment**: The CKA exam runs Kubernetes {{exam-version cka}}. Facts and links on this page match Kubernetes 1.37 documentation and source, and the Hands-On Exercise pins a Kubernetes 1.37 `kind` node image. <!-- exam-version-literal: example 1.37 -->

---

## Learning Outcomes

After this module, you will be able to:

- **Evaluate** why Kubernetes delegates container runtime, network, and storage work to CRI, CNI, and CSI interfaces instead of baking every implementation into core components.
- **Identify** the installed CRI runtime, CNI network plugin, and CSI storage drivers on a live Kubernetes {{exam-version cka}} cluster using node fields, cluster resources, plugin files, and system logs.
- **Diagnose** CNI readiness and sandbox failures, CRI runtime problems, and CSI mount or provisioning events by connecting Node, Pod, and PersistentVolumeClaim (PVC) symptoms to the right evidence.
- **Compare** common implementations such as containerd, CRI-O, Calico, Cilium, Flannel, local volumes, and cloud CSI drivers so you can choose a troubleshooting path with the right trade-offs.

---

## Why This Module Matters

When you bootstrap a cluster with `kubeadm`, the control plane comes up and `kubectl get nodes` answers—yet the node stays `NotReady` and CoreDNS stays `Pending` until you install a Pod network add-on ([Creating a cluster with kubeadm](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/)). The API server is healthy. What is missing is an external plugin that fulfills a contract the kubelet expects.

Kubernetes does not try to ship every container engine, network datapath, and storage backend inside its own binaries. Its core exposes an API, stores desired state, schedules Pods, and runs reconciliation loops. Whenever work touches container execution, packet forwarding, or persistent disks, Kubernetes delegates to external software through three standard interfaces:

- **CRI (Container Runtime Interface)** connects the kubelet to the runtime that pulls images and runs containers ([CRI](https://v1-37.docs.kubernetes.io/docs/concepts/containers/cri/)).
- **CNI (Container Network Interface)** connects the container runtime to plugins that give Pods IP addresses and network connectivity ([Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/)).
- **CSI (Container Storage Interface)** connects Kubernetes controllers and the kubelet to storage drivers that create, attach, and mount volumes ([Volumes: CSI](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#csi)).

Think of USB-C ports on a laptop. The operating system does not hardcode drivers for every future keyboard or disk; it defines a port contract that devices obey. CRI, CNI, and CSI play that role for Kubernetes, letting vendors and open-source projects innovate without recompiling the kubelet.

For the CKA exam, you do not need to memorize every plugin name. You need to recognize which interface owns the symptom you see and inspect its evidence first.

---

## Part 1: How the Three Interfaces Fit Together

Container execution relies on Linux kernel **namespaces** (which isolate processes, mounts, and network stacks) and **cgroups** (control groups, which limit and account for CPU and memory). Networking relies on IP allocation, routing, overlays, or kernel packet filters. Persistent storage relies on cloud APIs, block devices, and host mounts. Keeping those implementations behind extension interfaces lets operators pick tools that fit their environment while application manifests stay portable: a Deployment asks for Pods and PersistentVolumeClaims without naming containerd, Calico, or AWS EBS.

```
┌────────────────────────────────────────────────────────────────┐
│                   The Kubernetes Philosophy                     │
│                                                                 │
│   Kubernetes Core:                                             │
│   ✓ API and resource management                                │
│   ✓ Scheduling and orchestration                               │
│   ✓ Controllers and desired-state reconciliation               │
│                                                                 │
│   Delegated through Extension Interfaces:                      │
│   → CRI: Container execution and image management              │
│   → CNI: Pod IP allocation, routing, and network policy        │
│   → CSI: Volume provisioning, attachment, and node mounts      │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

| Interface | What it does | Who calls it | Common implementations |
| --- | --- | --- | --- |
| **CRI** (Container Runtime Interface) | Pulls images; creates Pod sandboxes and containers | kubelet, over gRPC on a local Unix socket | containerd, CRI-O |
| **CNI** (Container Network Interface) | Configures the network for a Pod sandbox | Container runtime, by executing plugin binaries | kindnet, Calico, Cilium, Flannel |
| **CSI** (Container Storage Interface) | Provisions, attaches, and mounts persistent volumes | CSI controller sidecars and kubelet, over gRPC to the driver | AWS EBS, GCE PD, Azure Disk, Ceph CSI |

Two terms appear throughout these contracts:
- **gRPC over a Unix domain socket**: a structured remote procedure call protocol exchanging messages between two local processes through a filesystem path such as `/run/containerd/containerd.sock`, without TCP.
- **Pod sandbox**: the isolated network and IPC environment that holds a Pod's containers.

When a Pod starts, the three interfaces run in a fixed order—and that order tells you where to look when a Pod stalls:

1. **Scheduling and storage (CSI or built-in volume plugin):** If a Pod uses a PersistentVolumeClaim (PVC) configured to wait until a Pod is scheduled, the scheduler waits for provisioning and binding before finishing Pod binding. After scheduling, Kubernetes attaches the volume when the driver requires attachment, and the kubelet mounts it (via the CSI node plugin for a CSI PV, or via a built-in plugin such as `hostPath` or `local`) before starting the sandbox ([Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/), [`volume_binding.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/volume_binding.go), [`kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go)).
2. **Sandbox and containers (CRI):** Once required volumes are mounted, the kubelet calls the runtime over CRI to create the Pod sandbox, pull images, and start containers ([CRI](https://v1-37.docs.kubernetes.io/docs/concepts/containers/cri/)).
3. **Pod network (CNI):** During sandbox creation, for any Pod that needs its own network namespace (that is, not `hostNetwork: true`), the container runtime executes the CNI plugin binaries to attach the sandbox to the Pod network ([Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/), [containerd `sandbox_run.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/server/sandbox_run.go)).

**Pause and predict:** Suppose the API server and scheduler are healthy, but no CNI configuration exists on a worker node. What happens to the Node object, and where does a new Pod meant for that node stop?

<details>
<summary>Check your prediction</summary>

The container runtime reports `NetworkReady=false` ([containerd `status.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/server/status.go)), so the kubelet sets the node's `Ready` condition to `False` with a message starting `container runtime network not ready: NetworkReady=false reason:NetworkPluginNotReady` ([`kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go)). The node lifecycle controller adds the `node.kubernetes.io/not-ready` taint ([Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/)). An ordinary new Pod stays `Pending` because the scheduler will not place it on a tainted node. A Pod that tolerates that taint lands on the node and stops in `ContainerCreating`, where the kubelet records a `NetworkNotReady` event and refuses to start its sandbox. The API server keeps answering throughout.

</details>

---

## Part 2: CRI — Container Runtime Interface

CRI is the gRPC protocol between the kubelet (client) and the container runtime (server) ([CRI](https://v1-37.docs.kubernetes.io/docs/concepts/containers/cri/)). It exposes two services: the **runtime service** (create, start, stop, and remove Pod sandboxes and containers) and the **image service** (pull, list, and remove images).

```
┌────────────────────────────────────────────────────────────────┐
│                         CRI Flow                                │
│                                                                 │
│   kubelet                                                       │
│      │                                                          │
│      │  CRI v1 (gRPC over a Unix socket)                       │
│      │  RunPodSandbox, PullImage, CreateContainer, StopContainer│
│      ▼                                                          │
│   ┌─────────────────┐    or    ┌─────────────────┐             │
│   │   containerd    │          │     CRI-O       │             │
│   └────────┬────────┘          └────────┬────────┘             │
│            │  OCI runtime spec          │                       │
│            ▼                            ▼                       │
│       ┌─────────┐                  ┌──────────────┐            │
│       │  runc   │                  │ runc or crun │            │
│       └─────────┘                  └──────────────┘            │
│            │                            │                       │
│            ▼                            ▼                       │
│       Linux namespaces and cgroups (the kernel)                 │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

Underneath the CRI runtime sits an **OCI (Open Container Initiative)** low-level runtime such as `runc` or `crun`, which creates the actual Linux namespaces and cgroups for each container process.

| Runtime | What it is | Trade-off to weigh |
| --- | --- | --- |
| **containerd** | General-purpose runtime with a built-in CRI plugin ([containerd](https://containerd.io/docs/)) | Also usable outside Kubernetes (`ctr`, `nerdctl`); CRI settings live in `/etc/containerd/config.toml` ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)) |
| **CRI-O** | Runtime built solely for Kubernetes CRI ([CRI-O README](https://github.com/cri-o/cri-o/blob/main/README.md)) | Narrow scope tracking Kubernetes minor versions; defaults to the `systemd` cgroup driver ([`crio.conf.5.md`](https://github.com/cri-o/cri-o/blob/main/docs/crio.conf.5.md)) |
| **Docker Engine** | Not a CRI runtime; requires the external `cri-dockerd` adapter ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)) | Adds an extra component to install and upgrade on every node |

Kubernetes removed **dockershim** (its built-in Docker adapter) in release 1.24 ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)). Images built with `docker build` still run unchanged on containerd and CRI-O because the container image format follows the OCI standard; only the kubelet-to-runtime protocol changed ([Dockershim Removal FAQ](https://v1-37.docs.kubernetes.io/blog/2022/02/17/dockershim-faq/)). On a modern node, `docker ps` may be missing or show unrelated containers—always check the active runtime via the API and inspect kubelet containers with `crictl`. <!-- exam-version-literal: historical 1.24 -->

### Checking Runtime Identity and Socket Configuration

Since Kubernetes 1.26, the kubelet requires the **v1** CRI API; a runtime without v1 support fails node registration ([CRI](https://v1-37.docs.kubernetes.io/docs/concepts/containers/cri/)). On Linux, containerd defaults to `unix:///run/containerd/containerd.sock` and CRI-O defaults to `unix:///var/run/crio/crio.sock` ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)). <!-- exam-version-literal: historical 1.26 -->

On a `kubeadm` 1.37 node, `kubeadm` writes the shared `KubeletConfiguration` to `/var/lib/kubelet/config.yaml` and writes the node's detected CRI socket path into `/var/lib/kubelet/instance-config.yaml` as `containerRuntimeEndpoint` ([Configuring each kubelet using kubeadm](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/kubelet-integration/), [`cmd/kubeadm/app/phases/kubelet/config.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/kubelet/config.go#L78-L82)). Check both files before concluding that `containerRuntimeEndpoint` is unset. <!-- exam-version-literal: example 1.37 -->

**Pause and predict:** What format do you expect in the `CONTAINER-RUNTIME` column of `kubectl get nodes -o wide` on a Kubernetes {{exam-version cka}} cluster?

<details>
<summary>Check your prediction</summary>

Expect `containerd://` or `cri-o://` followed by a version string (for example, `containerd://2.3.4`). The kubelet fills `status.nodeInfo.containerRuntimeVersion` directly from the runtime it talks to, which is far more reliable than guessing from installed packages.

</details>

`crictl` is the standard CLI for inspecting CRI runtimes on a node ([Debugging Kubernetes nodes with crictl](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/crictl/)). It finds the runtime socket via `/etc/crictl.yaml`, `CONTAINER_RUNTIME_ENDPOINT`, or `--runtime-endpoint`. If `crictl` fails to connect, compare its configured endpoint with the kubelet's `containerRuntimeEndpoint` before assuming the runtime daemon is down.

```bash
# From a workstation: read the active runtime from the API
kubectl get node NODE_NAME -o wide

# On NODE_NAME: inspect runtime health, CRI objects, and socket wiring
sudo systemctl status containerd
sudo crictl version
sudo crictl info
sudo crictl pods
sudo crictl ps
sudo journalctl -u kubelet --since "10 minutes ago" | grep -i "runtime"
sudo grep -h containerRuntimeEndpoint /var/lib/kubelet/config.yaml /var/lib/kubelet/instance-config.yaml
```

### cgroup Drivers and cgroup v2

A Linux node manages container resource limits through one of two **cgroup drivers**: `cgroupfs` (direct writes to the cgroup filesystem) or `systemd` (delegating cgroup management to systemd) ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)). When `systemd` is the init system, Kubernetes recommends the `systemd` driver.

Since Kubernetes 1.34, `KubeletCgroupDriverFromCRI` is GA and locked on ([`kube_features.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go#L1748-L1752)). The kubelet asks the runtime for its cgroup driver through the `RuntimeConfig` CRI RPC and adopts that value, logging `Using cgroup driver setting received from the CRI runtime` ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/), [`cmd/kubelet/app/server.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubelet/app/server.go#L1502)). The kubelet falls back to its own `cgroupDriver` config field only when a runtime does not implement `RuntimeConfig` (such as containerd 1.7 and older), and `kubeadm` 1.37's `ContainerRuntimeVersion` preflight check warns when that happens ([Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/v1.37.0/CHANGELOG/CHANGELOG-1.37.md)). For containerd 2.x with `runc`, set `SystemdCgroup = true` under `[plugins.'io.containerd.cri.v1.runtime'.containerd.runtimes.runc.options]` on fresh or replacement nodes. <!-- exam-version-literal: historical 1.34 1.37 -->

> **Warning:** Do not switch the cgroup driver in place on a node that has already joined a cluster and run Pods. Kubernetes warns that recreating existing Pod sandboxes can fail after the change and restarting the kubelet may leave those failures behind; drain and replace the node instead ([Container Runtimes: systemd cgroup driver](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/#systemd-cgroup-driver)).

Kubernetes deprecated **cgroup v1** in release 1.35 and changed `failCgroupV1` to default to `true`, so a default 1.37 kubelet refuses to start on a cgroup v1 host unless an administrator sets `failCgroupV1: false` ([About cgroup v2](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cgroups/), [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/v1.35.0/CHANGELOG/CHANGELOG-1.35.md)). Run `stat -fc %T /sys/fs/cgroup/` on a node: `cgroup2fs` means cgroup v2; `tmpfs` means cgroup v1. <!-- exam-version-literal: historical 1.35 1.37 -->

---

## Part 3: CNI — Container Network Interface

In the Kubernetes network model, every Pod gets its own IP address (unless it sets `hostNetwork: true` to share the node's network stack) and communicates with other Pods without manual NAT ([The Kubernetes network model](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/#the-kubernetes-network-model), [Pod v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/pod-v1/)). Since Kubernetes 1.24, the kubelet no longer invokes CNI directly; instead, the container runtime invokes CNI plugins whenever it creates or tears down a Pod sandbox **that needs its own Pod network namespace**—host-networked sandboxes (`hostNetwork: true`) bypass CNI setup ([Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/), [containerd `sandbox_run.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/server/sandbox_run.go)). <!-- exam-version-literal: historical 1.24 -->

```
┌────────────────────────────────────────────────────────────────┐
│                       CNI Flow                                  │
│                                                                 │
│   1. kubelet calls the runtime over CRI: RunPodSandbox         │
│   2. For non-hostNetwork Pods, runtime creates a new network   │
│      namespace for the sandbox                                 │
│   3. Runtime executes the CNI plugin chain (ADD) from the      │
│      config in /etc/cni/net.d/, binaries in /opt/cni/bin/:     │
│      - Creates the Pod interface (for example, a veth pair)    │
│      - Assigns an IP from the configured IPAM pool             │
│        (in kindnet, the node's Pod CIDR)                       │
│      - Installs routes                                         │
│   4. Runtime returns the Pod IP to the kubelet                 │
│   5. Pod can now send and receive cluster traffic              │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

A **veth pair** acts like a virtual Ethernet cable linking the Pod's network namespace to the host network namespace. **IPAM** (IP Address Management) allocates an unused IP from a configured address pool: in `kindnet` (using the `host-local` plugin), that pool is the node's Pod CIDR, whereas plugins such as Calico manage cluster IP pools and can borrow addresses outside a node's own affine block ([Calico IPAM](https://docs.tigera.io/calico/latest/networking/ipam/get-started-ip-addresses)).

| Plugin | Networking model | Trade-off to weigh |
| --- | --- | --- |
| **kindnet** | Minimal routing plugin built into `kind` ([kind `const_cni.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_cni.go)) | Designed for local `kind` clusters, not production |
| **Flannel** | Simple overlay network (encapsulating Pod packets inside host packets) ([Flannel README](https://github.com/flannel-io/flannel/blob/master/README.md)) | `flanneld` does not enforce `NetworkPolicy` itself; its Helm chart's `netpol.enabled` option pairs it with `kube-network-policies` |
| **Calico** | eBPF (in-kernel packet processing), standard Linux, Windows, or VPP dataplanes with BGP or VXLAN routing and network policy ([Calico README](https://github.com/projectcalico/calico/blob/master/README.md)) | More moving parts (routing modes, dataplane choice, and optional Calico CRDs) |
| **Cilium** | eBPF datapath with L3–L7 (IP through HTTP/gRPC) policy and observability ([Cilium README](https://github.com/cilium/cilium/blob/main/README.rst)) | Requires kernel eBPF support and its own CLI/debugging tools |
| **AWS VPC CNI** | Assigns Pod IPs directly from AWS Elastic Network Interfaces ([AWS VPC CNI README](https://github.com/aws/amazon-vpc-cni-k8s/blob/master/README.md)) | AWS-specific and bounded by per-instance ENI IP limits |

**BGP** advertises Pod routes directly between nodes without encapsulation; **VXLAN** wraps Pod packets inside UDP packets to cross networks that do not know Pod routes. **Weave Net** (`weaveworks/weave`) is [archived](https://github.com/weaveworks/weave), so skip older guides that recommend it. `kind` enforces `NetworkPolicy` out of the box via `kube-network-policies` inside `kindnet` since [kind v0.24.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.24.0).

### CNI Configuration on the Node

CNI state lives in three places:

1. **Plugin binaries** in `/opt/cni/bin/` ([containerd `config_unix.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/config/config_unix.go#L26-L27)).
2. **Configuration files** in `/etc/cni/net.d/` ([containerd `config_unix.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/config/config_unix.go#L82-L85), [`crio.conf.5.md`](https://github.com/cri-o/cri-o/blob/main/docs/crio.conf.5.md)).
3. **Plugin agents**, usually a DaemonSet in `kube-system` or the plugin's own namespace.

With default settings (`max_conf_num = 1` in containerd and empty `cni_default_network` in CRI-O), the runtime loads the **first** `.conf`, `.conflist`, or `.json` file in lexical filename order ([`go-cni/opts.go`](https://github.com/containerd/go-cni/blob/main/opts.go#L213-L225), [`crio.conf.5.md`](https://github.com/cri-o/cri-o/blob/main/docs/crio.conf.5.md)). That is why plugins prefix filenames with numbers such as `10-kindnet.conflist`: a leftover file from an older CNI that sorts earlier (such as `05-flannel.conflist`) hijacks Pod networking.

> **Warning:** Do not blindly delete every extra file in `/etc/cni/net.d/`. Meta-plugins such as **Multus** place a first config (for example `00-multus.conf`) that delegates to a primary network config file in the same directory ([Multus `manager.go`](https://github.com/k8snetworkplumbingwg/multus-cni/blob/master/pkg/server/config/manager.go)). Removing the referenced primary config can break networking for every new Pod on that node. Always inspect the active plugin chain and its dependencies first, and move aside only files confirmed obsolete.

A `.conflist` file declares a `cniVersion` and an ordered list of plugins ([CNI Specification](https://www.cni.dev/docs/spec/)). Kubernetes requires plugins compatible with CNI specification **v0.4.0 or later** and recommends **v1.0.0**; the current spec is **v1.1.0** ([Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/), [CNI Specification](https://www.cni.dev/docs/spec/)). Every Pod with its own network namespace also needs a `lo` (loopback) interface, which containerd configures using `/opt/cni/bin/loopback` ([Troubleshooting CNI plugin-related errors](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/migrating-from-dockershim/troubleshooting-cni-plugin-related-errors/)).

**Pause and predict:** Right after `kubeadm init` finishes, control-plane static Pods are `Running`, yet CoreDNS stays `Pending`. Why does CoreDNS reveal a missing CNI plugin before the control plane does?

<details>
<summary>Check your prediction</summary>

`kubeadm` does not install a CNI plugin, so the node remains `NotReady` with the `node.kubernetes.io/not-ready` taint and CoreDNS (which requires the Pod network) stays `Pending` ([Creating a cluster with kubeadm](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/)). Control-plane static Pods use `hostNetwork: true`, so they share the node's own network stack and bypass CNI setup.

</details>

### Separating CNI Failure Layers

When networking misbehaves, narrow it to one of three layers:

1. **Node readiness:** With no valid CNI config, containerd reports `NetworkReady=false` (`NetworkPluginNotReady`) ([containerd `status.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/server/status.go)), and the kubelet polls runtime status every 5 seconds and marks the node `Ready=False` ([`kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go#L1975), [L3341–3344](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go#L3341-L3344)).
2. **Sandbox setup:** A Pod that reaches a node while networking is broken stalls in `ContainerCreating` with `NetworkNotReady` or `FailedCreatePodSandBox` events ([`event.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/events/event.go)).
3. **Data path and policy:** Pods are `Running` with IPs yet cannot communicate—suspect routes, overlays, host firewalls, cloud security groups, or a `NetworkPolicy`. Remember that Kubernetes defines the `NetworkPolicy` API, but a plugin without policy enforcement accepts the resource and ignores it ([Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/)).

```bash
# Cluster side: node message, CNI DaemonSets, agent logs, and direct Pod-IP test
kubectl get node NODE_NAME -o jsonpath='{.status.conditions[?(@.type=="Ready")].message}{"\n"}'
kubectl get daemonsets -A
kubectl -n CNI_NAMESPACE logs CNI_AGENT_POD --tail=50
kubectl exec POD_A -- curl -fsS --max-time 2 http://POD_B_IP   # tests CNI directly, without DNS or kube-proxy

# On NODE_NAME: inspect CNI files, host interfaces, and routes
ls -la /etc/cni/net.d/ /opt/cni/bin/
ip addr show
ip route
```

A direct Pod-IP request isolates CNI without involving DNS or `kube-proxy`; a Service-name request tests DNS and Service translation too. On multi-node clusters, test both same-node and cross-node Pod IPs.

---

## Part 4: CSI — Container Storage Interface

CSI moves storage provisioning, attachment, and mounting out of core Kubernetes into external **CSI drivers** ([Volumes: CSI](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#csi)). Three core API objects tie workloads to storage:

- **PersistentVolume (PV):** a piece of storage in the cluster ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/)).
- **PersistentVolumeClaim (PVC):** a workload's request for storage.
- **StorageClass:** a storage profile naming a `provisioner`, `reclaimPolicy`, `volumeBindingMode`, and provider parameters ([Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/)).

```
┌────────────────────────────────────────────────────────────────┐
│                        CSI Flow                                 │
│                                                                 │
│   PersistentVolumeClaim created                                │
│            │                                                    │
│            ▼                                                    │
│   StorageClass names the CSI driver as its provisioner         │
│            │                                                    │
│            ▼                                                    │
│   external-provisioner sidecar (in CSI controller Pod)         │
│   calls CreateVolume over gRPC                                 │
│            │                                                    │
│            ▼                                                    │
│   Storage backend creates the volume; PV binds to the PVC      │
│            │                                                    │
│            ▼                                                    │
│   Pod scheduled to a node                                      │
│            │                                                    │
│            ▼                                                    │
│   (If attachRequired) Attach/detach controller creates a       │
│   VolumeAttachment; external-attacher calls                    │
│   ControllerPublishVolume                                      │
│            │                                                    │
│            ▼                                                    │
│   kubelet calls CSI node plugin:                               │
│   NodeStageVolume (optional, if STAGE_UNSTAGE_VOLUME)          │
│   → NodePublishVolume                                          │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

Not every driver uses every step: volume attachment (`VolumeAttachment` and `ControllerPublishVolume`) runs only when the driver requires attachment (`attachRequired`), and `NodeStageVolume` runs only when the node plugin advertises the `STAGE_UNSTAGE_VOLUME` capability; `NodePublishVolume` mounts the volume into the Pod's target path ([CSI Specification](https://github.com/container-storage-interface/spec/blob/master/spec.md)).

A CSI driver typically splits into two workloads that pair vendor driver containers with Kubernetes CSI **sidecar containers** ([CSI Sidecar Containers](https://kubernetes-csi.github.io/docs/sidecar-containers.html)). The community sidecars `external-provisioner` and `external-snapshotter` are commonly named `csi-provisioner` and `csi-snapshotter` inside the controller Pod:

```
┌────────────────────────────────────────────────────────────────┐
│                   CSI Architecture                              │
│                                                                 │
│   ┌─────────────────────────────────────────────────────────┐  │
│   │       CSI Controller (Deployment or StatefulSet)        │  │
│   │  - Driver container + sidecars (external-provisioner,   │  │
│   │    external-attacher, external-resizer,                 │  │
│   │    external-snapshotter)                                │  │
│   │  - Handles create, delete, attach, detach, resize       │  │
│   └─────────────────────────────────────────────────────────┘  │
│                                                                 │
│   ┌─────────────────────────────────────────────────────────┐  │
│   │              CSI Node Plugin (DaemonSet)                │  │
│   │  - Runs on every node that mounts the driver's volumes  │  │
│   │  - Handles stage/unstage (if supported) & mount/unmount │  │
│   │  - node-driver-registrar registers a socket in          │  │
│   │    /var/lib/kubelet/plugins_registry/                   │  │
│   │  - kubelet sends CSI RPCs to the driver's socket under  │  │
│   │    /var/lib/kubelet/plugins/<driver>/                   │  │
│   └─────────────────────────────────────────────────────────┘  │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

On each node, two Unix sockets are involved: `node-driver-registrar` places a discovery socket in `/var/lib/kubelet/plugins_registry/` so the kubelet discovers the driver, and the kubelet then sends CSI calls to the driver's endpoint socket under `/var/lib/kubelet/plugins/<driver>/` ([Local Files and Paths Used by the Kubelet](https://v1-37.docs.kubernetes.io/docs/reference/node/kubelet-files/), [`node-driver-registrar`](https://github.com/kubernetes-csi/node-driver-registrar#usage)). That split gives you a direct diagnostic rule: check **controller** logs when a PVC cannot provision or attach; check **node plugin** and kubelet logs when a bound PVC fails to mount on a specific node.

| Driver name | Storage backend | Trade-off to weigh |
| --- | --- | --- |
| **ebs.csi.aws.com** / **pd.csi.storage.gke.io** / **disk.csi.azure.com** / **csi.vsphere.vmware.com** | Cloud or virtualization block volumes ([Removed volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#removed-volume-types)) | Can reattach when a Pod reschedules within provider topology, but depends on provider APIs and attach/detach latency |
| **rbd.csi.ceph.com** | Distributed Ceph RBD (Rook prefixes with its namespace) | Avoids single-node and single-cloud lock-in, at the cost of operating a storage cluster |
| **Local volumes** (non-CSI `local` or `rancher.io/local-path`) | Node-local disk ([Volumes: local](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#local)) | Low latency and simple, but ties the workload's data to that single node |
| **hostpath.csi.k8s.io** | Single-node directory ([README](https://github.com/kubernetes-csi/csi-driver-host-path/blob/master/README.md)) | Demo and CI testing only—not for production |

### CSI API Objects and Snapshots

Kubernetes stores CSI metadata in built-in `storage.k8s.io/v1` objects:

- **`CSIDriver`** declares how Kubernetes talks to a driver: `attachRequired`, `podInfoOnMount`, `volumeLifecycleModes`, and the opt-in `preventPodSchedulingIfMissing` field (default `false`; guarded by `VolumeLimitScaling`, which is beta and enabled by default in 1.37) to keep Pods off nodes where the driver has not registered ([CSIDriver v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-driver-v1/), [`kube_features.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go#L2277-L2280), [1.37 changelog](https://github.com/kubernetes/kubernetes/blob/v1.37.0/CHANGELOG/CHANGELOG-1.37.md)). <!-- exam-version-literal: historical 1.37 -->
- **`CSINode`** (one per node) lists every CSI driver registered on that node, its `nodeID`, `topologyKeys`, and `allocatable` volume limit ([CSINode v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-node-v1/)). The kubelet creates a `CSINode` at startup even when no CSI driver is installed, so `DRIVERS: 0` is normal on a cluster without CSI ([`csi_plugin.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/csi/csi_plugin.go#L355-L396)).
- **`VolumeAttachment`** records each attachment of a PV to a node for drivers that require attachment.

**Pause and predict:** What happens if **all CSI controller replicas** become unavailable while the CSI node plugin DaemonSet Pods on every worker keep running? Which operations keep working, and which stall?

<details>
<summary>Check your prediction</summary>

Workloads using already-mounted volumes keep reading and writing normally, and node-side mount/unmount operations handled by the CSI node plugin DaemonSet continue. Cluster-level controller work—creating or deleting volumes, attaching or detaching disks, resizing volumes, and taking snapshots—stalls until a controller replica becomes healthy and acquires leadership. (In a multi-replica controller deployment using `--leader-election`, losing a single replica lets another replica take over without waiting for the crashed Pod to recover, [`external-provisioner` README](https://github.com/kubernetes-csi/external-provisioner/blob/master/README.md).)

</details>

```bash
# Inspect CSI objects, StorageClasses, and controller/node plugin logs
kubectl get csidrivers
kubectl get csinodes
kubectl get volumeattachments
kubectl get storageclasses
kubectl describe pvc PVC_NAME
kubectl -n DRIVER_NAMESPACE logs CONTROLLER_POD -c csi-provisioner
kubectl -n DRIVER_NAMESPACE logs NODE_PLUGIN_POD -c DRIVER_CONTAINER
```

**Volume Snapshots** are a CSI-only feature backed by CRDs (`VolumeSnapshot`, `VolumeSnapshotContent`, and `VolumeSnapshotClass` in `snapshot.storage.k8s.io/v1`) ([Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/)). They require the snapshot CRDs, the snapshot controller, and a snapshot-capable CSI driver running the `csi-snapshotter` sidecar. If `kubectl get volumesnapshots` says the server has no such resource, check whether the snapshot CRDs are installed before debugging the CSI driver.

### Legacy In-Tree Removals, Non-CSI Provisioners, and Delayed Binding

Kubernetes has removed legacy in-tree cloud and distributed volume plugins in favor of CSI ([Removed volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#removed-volume-types)):

- **Removed with CSI redirection:** `awsElasticBlockStore` and `azureDisk` (v1.27), `gcePersistentDisk` (v1.28), `vsphereVolume` (v1.30), and `portworxVolume` (v1.36) redirect existing objects to their matching CSI drivers (`ebs.csi.aws.com`, `disk.csi.azure.com`, `pd.csi.storage.gke.io`, `csi.vsphere.vmware.com`, `pxd.portworx.com`), which must be installed ([1.36 changelog](https://github.com/kubernetes/kubernetes/blob/v1.36.0/CHANGELOG/CHANGELOG-1.36.md)). <!-- exam-version-literal: historical 1.27 1.28 1.30 1.36 -->
- **Removed without redirection:** `scaleIO` (v1.22), `storageos` (v1.25), `glusterfs` (v1.26), and `rbd` (v1.31) no longer work. <!-- exam-version-literal: historical 1.22 1.25 1.26 1.31 -->

Not every dynamic provisioner is a CSI driver. `kind`'s default `standard` StorageClass uses `provisioner: rancher.io/local-path` (run by `local-path-provisioner` in `local-path-storage`), which creates host directories under `/var/local-path-provisioner` without implementing CSI ([kind `const_storage.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_storage.go)). That is why `kubectl get csidrivers` returns nothing on a default `kind` cluster while PVCs still bind.

Finally, when a StorageClass sets `volumeBindingMode: WaitForFirstConsumer`, Kubernetes intentionally keeps a new PVC `Pending` until a consumer Pod is scheduled, so the volume is created in the chosen node's topology ([Storage Classes: Volume Binding Mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)). A `WaitForFirstConsumer` event means the PVC is waiting for a Pod, not that the provisioner is broken.

---

## Part 5: Diagnosing Extension Failures End to End

Start from Kubernetes object events and node conditions (`kubectl describe` or `kubectl get events`), not by restarting `kubelet` (which can erase the failure you need to read). Follow the Pod lifecycle to the first stage that stopped advancing:

1. **Unscheduled (`Pending`):** Look at `FailedScheduling` events. A `node.kubernetes.io/not-ready` taint points to **CRI** or **CNI** node readiness; `VolumeBinding`, `VolumeZone`, or `NodeVolumeLimits` points to a PVC, topology, volume limit, or missing CSI driver ([Scheduler Configuration](https://v1-37.docs.kubernetes.io/docs/reference/scheduling/config/#scheduling-plugins)).
2. **Scheduled, stuck in `ContainerCreating`:** Read the Pod event message. `FailedMount` means a volume failed to mount—check which volume is named first, because a missing required `ConfigMap` or `Secret` also emits `FailedMount` with no CSI involved ([`configmap.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/configmap/configmap.go)); if the volume is a CSI PV, check `CSINode`, `VolumeAttachment`, and the node plugin. `NetworkNotReady` points to **CNI**; `FailedCreatePodSandBox` can come from either the **CRI** runtime or **CNI**, so read the exact message before picking a side ([`kuberuntime_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_manager.go)).
3. **Running, but traffic or storage fails:** Blocked or dropped traffic points to **CNI** routing, firewalls, or `NetworkPolicy`; I/O errors inside a mounted path point to the backing storage or node mount.

| Symptom | Where to look first | Evidence to gather | Next move |
| --- | --- | --- | --- |
| Node `NotReady` with runtime message | **CRI** | `journalctl -u kubelet`, `systemctl status containerd`, `crictl info` | Restore the runtime service or fix `containerRuntimeEndpoint` |
| Node `NotReady` with `NetworkReady=false` | **CNI** | Node `Ready` message, `/etc/cni/net.d/`, CNI DaemonSet on that node | Install the CNI plugin or restore its node config |
| Pod in `ContainerCreating` (`FailedCreatePodSandBox` or `NetworkNotReady`) | **CRI** or **CNI** (read the event text first) | `kubectl describe pod`, `crictl info`, `/etc/cni/net.d/`, `/opt/cni/bin/`, CNI agent logs | Follow the exact error reported—runtime sandbox failure (CRI) or CNI plugin/config/IPAM failure (CNI) |
| Pod `Running`, cross-node traffic fails | **CNI** | Pod IPs, host routes, CNI logs, `NetworkPolicy`, firewalls | Trace routing, overlay encapsulation, policy, or firewall rules |
| PVC stays `Pending` | **PVC events** and `StorageClass` provisioner | `kubectl describe pvc`, `kubectl get storageclasses` | If `WaitForFirstConsumer`, schedule a consumer Pod; otherwise inspect the named provisioner's logs (CSI controller for a CSI driver, or the external provisioner for a non-CSI driver) |
| Pod fails with `FailedMount` | **Volume source** (**CSI** if backed by a CSI PV) | `kubectl describe pod` (named volume), PV spec; for CSI PVs, `CSINode`, `VolumeAttachment`, node plugin logs | Fix missing `ConfigMap`/`Secret` first if non-CSI; for CSI PVs, check node driver registration and mount dependencies on that node |
| Image pulled, container exits immediately | **CRI** and workload | `kubectl logs`, `crictl inspect`, Pod events | Separate a runtime error from an application command/config bug |

---

## Quiz

<details>
<summary>1. Your team migrated a cluster from Flannel to Cilium. A developer asks whether every Deployment manifest must be rewritten because the network plugin changed. What do you answer?</summary>

No application manifest rewrite is required just because the CNI plugin changed. Kubernetes delegates Pod networking through the CNI contract, so Pods still receive IP addresses and Services still route traffic through the same Kubernetes abstractions ([Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/)). Swapping the CNI still involves migrating platform state (routes, IP allocation, `NetworkPolicy` enforcement, and kernel requirements), so operators plan maintenance windows, rollback steps, and end-to-end traffic checks rather than editing workload specs.

</details>

<details>
<summary>2. A cluster migrated from Flannel to Calico, and the Calico DaemonSet Pod on a worker node is healthy. After a reboot, new Pods on that node stay in <code>ContainerCreating</code> with <code>FailedCreatePodSandBox</code> events referencing Flannel. The node has both <code>10-calico.conflist</code> and <code>05-flannel.conflist</code> in <code>/etc/cni/net.d/</code>. What is the problem and fix?</summary>

Stale CNI configuration selection. With default settings, containerd picks the first config file in lexical order ([`go-cni/opts.go`](https://github.com/containerd/go-cni/blob/main/opts.go#L213-L225)), so `05-flannel.conflist` sorts ahead of `10-calico.conflist` and invokes a Flannel plugin chain that does not match the running Calico agents. Confirm from the Pod events, active CNI DaemonSet, and config contents that `05-flannel.conflist` is genuinely obsolete (and not referenced by a meta-plugin such as Multus), move `05-flannel.conflist` out of `/etc/cni/net.d/`, recreate the stuck Pods, and check node bootstrap automation so the stale file does not return on reboot.

</details>

<details>
<summary>3. A PersistentVolumeClaim stays <code>Pending</code> for several minutes. <code>kubectl get csidrivers</code> lists the expected driver and the controller Pods are Running. Where do you look next?</summary>

Run `kubectl describe pvc PVC_NAME`, compare the claim's `storageClassName` against `kubectl get storageclasses`, and read the CSI controller's provisioner sidecar and driver logs. The PVC events show whether provisioning failed—or whether the claim is simply waiting for a Pod because `volumeBindingMode` is `WaitForFirstConsumer` ([Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/)). `CSIDriver` only describes driver capabilities; it does not confirm that a volume was created.

</details>

<details>
<summary>4. A colleague upgrades from Kubernetes 1.23 to a current release and panics because <code>docker ps</code> no longer works on nodes, even though Pods are Running. What do you tell them? <!-- exam-version-literal: historical 1.23 --></summary>

Containers and images are fine. Kubernetes removed dockershim in 1.24, so the kubelet talks to a CRI runtime such as containerd or CRI-O instead of Docker Engine ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)). Use `crictl ps` on the node to inspect running containers ([Debugging Kubernetes nodes with crictl](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/crictl/)). OCI images built with `docker build` continue to run unchanged ([Dockershim Removal FAQ](https://v1-37.docs.kubernetes.io/blog/2022/02/17/dockershim-faq/)). <!-- exam-version-literal: historical 1.24 -->

</details>

<details>
<summary>5. A Pod is Running, and traffic to a Pod on the same node works, but traffic to a Pod on another node times out. Which interface should you investigate first?</summary>

Investigate **CNI** data-path behavior first, not CRI. The containers are running and local traffic works, which points to cross-node routing, overlay encapsulation, `NetworkPolicy`, host firewalls, or cloud security groups. Check Pod IPs, host routes, CNI DaemonSet logs on both nodes, and active `NetworkPolicy` objects.

</details>

<details>
<summary>6. A Pod using a <code>Bound</code> CSI-backed PVC fails with <code>FailedMount</code> on only one worker node while the PVC and PV look healthy. What do you inspect first?</summary>

First read the `FailedMount` event in `kubectl describe pod` to confirm the failing volume is the CSI-backed PVC rather than another volume on the same Pod (such as a missing `ConfigMap` or `Secret`). Once confirmed, inspect the **CSI node plugin** Pod on that worker node and that node's `CSINode` object; also check `VolumeAttachment` and controller logs if disk attachment is in question. Binding matches a PVC to a PV ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#binding)), whereas staging and mounting happen on the target worker node.

</details>

<details>
<summary>7. A new worker joins a {{exam-version cka}} cluster. Its kubelet config sets <code>cgroupDriver: cgroupfs</code>, while containerd 2.x is configured with <code>SystemdCgroup = true</code>. Which cgroup driver does the kubelet use, and how do you prove it?</summary>

The kubelet uses `systemd`. With `KubeletCgroupDriverFromCRI` GA and locked on since 1.34 ([`kube_features.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go#L1748-L1752)), the kubelet queries the runtime through `RuntimeConfig` and uses its kubelet config only as a fallback for runtimes without that RPC ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)). Prove it from the kubelet log line `Using cgroup driver setting received from the CRI runtime` with `cgroupDriver="systemd"` ([`cmd/kubelet/app/server.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubelet/app/server.go#L1502)). <!-- exam-version-literal: historical 1.34 -->

</details>

---

## Hands-On Exercise

In this exercise, you inspect CRI, CNI, and CSI on a throwaway Kubernetes 1.37 `kind` cluster, prove direct Pod-to-Pod networking, trace delayed storage binding on a non-CSI provisioner, and then deliberately break and restore CNI configuration. <!-- exam-version-literal: example 1.37 -->

You need Docker, `kind` v0.33.0, a Linux host with cgroup v2, and `kubectl` 1.36–1.38 ([Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)). Try each task yourself before opening the hidden solution. <!-- exam-version-literal: example 1.36 1.38 -->

### Setup

In another terminal, run the export line first.

```bash
kind get clusters            # kubedojo-cka12 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka12.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka12 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

Setup prints `kubedojo-cka12-control-plane` in `Ready` state running `v1.37.0` ([kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)). If `kubedojo-cka12` already appears in `kind get clusters`, run Cleanup first.

### Task 1: Identify the Container Runtime from the API

**Goal:** Read the active container runtime and Kubernetes version of `kubedojo-cka12-control-plane` through the Kubernetes API.

<details>
<summary>Hint</summary>

Use `kubectl get nodes -o wide`, then extract `.status.nodeInfo.containerRuntimeVersion` with `-o jsonpath`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl get nodes -o wide
kubectl get node kubedojo-cka12-control-plane -o jsonpath='{.status.nodeInfo.containerRuntimeVersion}{"\n"}'
```

</details>

**Check:**

```bash
kubectl get nodes -o custom-columns='NODE:.metadata.name,STATUS:.status.conditions[?(@.type=="Ready")].status,VERSION:.status.nodeInfo.kubeletVersion,RUNTIME:.status.nodeInfo.containerRuntimeVersion'
```

Shows `kubedojo-cka12-control-plane`, `True`, `v1.37.0`, and `containerd://2.3.4` (built into the [kind v0.33.0 base image](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/Dockerfile)). A wrong result shows `STATUS` `False`, a different Kubernetes version, or an empty or non-`containerd://` runtime string.

### Task 2: Inspect CRI and the cgroup Driver Inside the Node

The `kind` v0.33.0 node image bundles `crictl` v1.36.0 with `/etc/crictl.yaml` pointing at `unix:///run/containerd/containerd.sock` ([kind base Dockerfile](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/Dockerfile#L160), [kind `crictl.yaml`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/files/etc/crictl.yaml)). <!-- exam-version-literal: example 1.36 -->

**Goal:** Inside `kubedojo-cka12-control-plane`, inspect `/etc/crictl.yaml`, `crictl version`, `crictl info` (`RuntimeReady` and `NetworkReady`), `crictl pods`, `crictl ps`, `/sys/fs/cgroup`, `/var/lib/kubelet/config.yaml`, and the kubelet log line confirming the adopted cgroup driver.

<details>
<summary>Hint</summary>

Run `docker exec kubedojo-cka12-control-plane` with `crictl version`, `crictl info`, `stat -fc %T /sys/fs/cgroup`, `grep '^cgroupDriver' /var/lib/kubelet/config.yaml`, and `journalctl -u kubelet --no-pager | grep "cgroup driver setting received"`.

</details>

<details>
<summary>Solution</summary>

```bash
docker exec kubedojo-cka12-control-plane cat /etc/crictl.yaml
docker exec kubedojo-cka12-control-plane crictl version
docker exec kubedojo-cka12-control-plane crictl info | grep -B1 -E '"type": "(RuntimeReady|NetworkReady)"'
docker exec kubedojo-cka12-control-plane crictl pods
docker exec kubedojo-cka12-control-plane crictl ps
docker exec kubedojo-cka12-control-plane stat -fc %T /sys/fs/cgroup
docker exec kubedojo-cka12-control-plane grep '^cgroupDriver' /var/lib/kubelet/config.yaml
docker exec kubedojo-cka12-control-plane journalctl -u kubelet --no-pager | grep "cgroup driver setting received"
```

</details>

**Check:**

```bash
docker exec kubedojo-cka12-control-plane crictl version
docker exec kubedojo-cka12-control-plane stat -fc %T /sys/fs/cgroup
docker exec kubedojo-cka12-control-plane journalctl -u kubelet --no-pager | grep "cgroup driver setting received" | tail -n 1
```

Shows `RuntimeName: containerd`, `RuntimeVersion: v2.3.4`, `RuntimeApiVersion: v1`; `cgroup2fs`; and `Using cgroup driver setting received from the CRI runtime` with `cgroupDriver="systemd"`. A wrong result fails to reach the containerd socket, prints `tmpfs` (cgroup v1), or omits the `cgroupDriver="systemd"` log line.

### Task 3: Identify the CNI Plugin and Its Node Files

**Goal:** List the `kube-system` DaemonSets and `kindnet` Pods, then inspect `/etc/cni/net.d/`, `/opt/cni/bin/`, and the active CNI config file inside the node.

<details>
<summary>Hint</summary>

Check `kubectl -n kube-system get daemonsets` and list `/etc/cni/net.d/` and `/opt/cni/bin/` inside `kubedojo-cka12-control-plane`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n kube-system get daemonsets
kubectl -n kube-system get pods -l app=kindnet -o wide
docker exec kubedojo-cka12-control-plane ls /etc/cni/net.d/ /opt/cni/bin/
docker exec kubedojo-cka12-control-plane cat /etc/cni/net.d/10-kindnet.conflist
```

</details>

**Check:**

```bash
kubectl -n kube-system get daemonset kindnet
docker exec kubedojo-cka12-control-plane sh -c 'ls /etc/cni/net.d/ && grep -E "cniVersion|\"name\"" /etc/cni/net.d/10-kindnet.conflist && ls /opt/cni/bin/loopback'
```

Shows `kindnet` `1/1` ready, `10-kindnet.conflist` declaring `"cniVersion": "0.3.1"` and `"name": "kindnet"` (chaining `ptp` with `host-local` IPAM on `10.244.0.0/24` and `portmap`, [kindnet `cni.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/kindnetd/cmd/kindnetd/cni.go#L83-L90)), and `/opt/cni/bin/loopback`. Seeing `"0.3.1"` does not contradict Part 3's v0.4.0+ requirement: the `containernetworking/plugins` binaries in `kind` v0.33.0 support CNI v0.4.0+ and v1.0.0 even though `kindnetd`'s config template still writes `"0.3.1"` ([kind base Dockerfile](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/Dockerfile#L173)). A wrong result shows `0` ready `kindnet` Pods, an empty `/etc/cni/net.d/`, or a missing `/opt/cni/bin/loopback`.

### Task 4: Prove Pod-to-Pod Networking

**Goal:** Create two Pods named `test1` and `test2` running `nginx:1.30`, wait until both are `Ready`, and curl `test2`'s Pod IP directly from `test1` to verify CNI without DNS or Services.

If an image pull exceeds the wait timeout and the Pods already exist, resume at `kubectl wait` rather than re-running `kubectl run`.

<details>
<summary>Hint</summary>

Create both Pods with `kubectl run`, wait with `kubectl wait --for=condition=Ready`, and pass `test2`'s `.status.podIP` to `kubectl exec test1 -- curl -fsS --max-time 5`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl run test1 --image=nginx:1.30
kubectl run test2 --image=nginx:1.30
kubectl wait --for=condition=Ready pod/test1 pod/test2 --timeout=120s
kubectl get pods test1 test2 -o wide
kubectl exec test1 -- curl -fsS --max-time 5 "http://$(kubectl get pod test2 -o jsonpath='{.status.podIP}')" | grep -o '<title>.*</title>'
```

</details>

**Check:**

```bash
kubectl get pods test1 test2 -o custom-columns='NAME:.metadata.name,IMAGE:.spec.containers[0].image,READY:.status.conditions[?(@.type=="Ready")].status,HOSTNET:.spec.hostNetwork,IP:.status.podIP'
kubectl exec test1 -- curl -fsS --max-time 5 "http://$(kubectl get pod test2 -o jsonpath='{.status.podIP}')" | grep -o '<title>.*</title>'
```

Shows `test1` and `test2` both using `nginx:1.30`, `READY` `True`, `HOSTNET` `<none>`, distinct `10.244.0.x` IPs, and `<title>Welcome to nginx!</title>`. A wrong result shows another image tag, `HOSTNET` `true`, missing or identical Pod IPs, or a failed `curl` request.

### Task 5: Follow the Storage Path

**Goal:** Inspect `csidrivers`, `csinodes`, and `storageclass`. Create a `1Gi` `ReadWriteOnce` PVC named `data` and observe its `Pending` (`WaitForFirstConsumer`) state. Then create Pod `writer` (container `app`, image `nginx:1.30`) mounting `data` at `/data`, write `extension-interfaces` to `/data/proof`, and inspect the bound PV's provisioner and CSI driver field.

<details>
<summary>Hint</summary>

Apply the PVC first and inspect `kubectl describe pvc data`, then apply Pod `writer`, wait for `Ready`, write `/data/proof` with `kubectl exec`, and inspect the bound PV's `pv.kubernetes.io/provisioned-by` annotation and `.spec.csi.driver`.

</details>

<details>
<summary>Solution</summary>

First inspect CSI objects and create the PVC so you can see `WaitForFirstConsumer` in action:

```bash
kubectl get csidrivers
kubectl get csinodes
kubectl get storageclass
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: data
spec:
  accessModes: [ReadWriteOnce]
  resources:
    requests:
      storage: 1Gi
EOF
kubectl get pvc data
kubectl describe pvc data | sed -n '/^Events:/,$p'
```

Now create Pod `writer` to trigger binding, write `/data/proof`, and inspect the bound PV:

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: writer
spec:
  containers:
  - name: app
    image: nginx:1.30
    volumeMounts:
    - name: data
      mountPath: /data
  volumes:
  - name: data
    persistentVolumeClaim:
      claimName: data
EOF
kubectl wait --for=condition=Ready pod/writer --timeout=180s
kubectl exec writer -c app -- sh -c 'echo extension-interfaces > /data/proof && cat /data/proof'
PV=$(kubectl get pvc data -o jsonpath='{.spec.volumeName}')
kubectl get pv "$PV" -o jsonpath='provisioned-by={.metadata.annotations.pv\.kubernetes\.io/provisioned-by} csi=[{.spec.csi.driver}]{"\n"}'
```

</details>

**Check:**

```bash
kubectl get pvc data -o custom-columns='PVC:.metadata.name,PHASE:.status.phase,REQUEST:.spec.resources.requests.storage,ACCESS:.spec.accessModes[0],PV:.spec.volumeName'
kubectl get pv "$(kubectl get pvc data -o jsonpath='{.spec.volumeName}')" -o jsonpath='provisioned-by={.metadata.annotations.pv\.kubernetes\.io/provisioned-by} csi=[{.spec.csi.driver}]{"\n"}'
kubectl get pod writer -o custom-columns='POD:.metadata.name,CONTAINER:.spec.containers[0].name,IMAGE:.spec.containers[0].image,MOUNT:.spec.containers[0].volumeMounts[?(@.mountPath=="/data")].mountPath,CLAIM:.spec.volumes[*].persistentVolumeClaim.claimName' && kubectl exec writer -c app -- cat /data/proof
```

Shows `data` `Bound` with `REQUEST` `1Gi`, `ACCESS` `ReadWriteOnce`, and a `pvc-...` PV; `provisioned-by=rancher.io/local-path csi=[]` (proving `kind` uses a non-CSI external provisioner while `get csidrivers` returns nothing and `get csinodes` shows `DRIVERS: 0`, [kind `const_storage.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_storage.go)); `writer` running `app` with `nginx:1.30` mounting claim `data` at `/data`; and `extension-interfaces` from `/data/proof`. A wrong result leaves `data` `Pending`, shows a different size, access mode, or image, or fails to print `extension-interfaces`.

### Challenge: Break and Restore the CNI Configuration

> **Warning:** This challenge removes the node's CNI configuration and turns the node `NotReady`. Run it only in this throwaway `kubedojo-cka12` cluster, never on a shared or production node.

On a multi-node cluster, the node lifecycle controller adds a `node.kubernetes.io/not-ready:NoExecute` taint (ordinary Pods get a 300-second default toleration, [Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/)). On this single-node cluster, all nodes become unhealthy at once, so the controller halts evictions and removes `NoExecute` while keeping `NoSchedule` ([Nodes: rate limits on eviction](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/nodes/#rate-limits-on-eviction)).

#### Part A: Break CNI and collect evidence

**Goal:** Move `/etc/cni/net.d/10-kindnet.conflist` to `/root/cni-backup/` inside the node and wait for `Ready=False` and the `node.kubernetes.io/not-ready:NoSchedule` taint. Then create two `nginx:1.30` Pods—`plain` (no toleration) and `tolerant` (tolerating `node.kubernetes.io/not-ready:NoSchedule`)—observe `FailedScheduling` on `plain` and `NetworkNotReady` (`ContainerCreating`) on `tolerant`, and confirm `test1` still reaches `test2`.

If you interrupt Part A after creating `plain` or `tolerant`, complete Part B to restore CNI and delete those Pods before repeating Part A.

<details>
<summary>Hint</summary>

Move `10-kindnet.conflist` with `docker exec`, wait with `kubectl wait --for=condition=Ready=false`, confirm the `NoSchedule` taint on the node, create `plain` and `tolerant`, then inspect `kubectl get events` and curl `test2` from `test1`.

</details>

<details>
<summary>Solution</summary>

First break CNI and verify the node reports `NetworkReady=false`:

```bash
docker exec kubedojo-cka12-control-plane sh -c 'mkdir -p /root/cni-backup && mv /etc/cni/net.d/10-kindnet.conflist /root/cni-backup/'
kubectl wait --for=condition=Ready=false node/kubedojo-cka12-control-plane --timeout=120s
kubectl get node kubedojo-cka12-control-plane -o jsonpath='{.status.conditions[?(@.type=="Ready")].message}{"\n"}'
docker exec kubedojo-cka12-control-plane crictl info | grep -B1 -E '"type": "(RuntimeReady|NetworkReady)"'
```

Once the node carries the `node.kubernetes.io/not-ready:NoSchedule` taint, create `plain` and `tolerant` and verify that existing Pod traffic (`test1` to `test2`) still works:

```bash
kubectl run plain --image=nginx:1.30
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: tolerant
spec:
  tolerations:
  - key: node.kubernetes.io/not-ready
    operator: Exists
    effect: NoSchedule
  containers:
  - name: app
    image: nginx:1.30
EOF
kubectl get pods plain tolerant -o wide
kubectl exec test1 -- curl -fsS --max-time 5 "http://$(kubectl get pod test2 -o jsonpath='{.status.podIP}')" | grep -o '<title>.*</title>'
```

</details>

**Check Part A:**

```bash
kubectl get node kubedojo-cka12-control-plane -o custom-columns='NODE:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,TAINT:.spec.taints[*].key,EFFECT:.spec.taints[*].effect'
kubectl get pods plain tolerant -o custom-columns='POD:.metadata.name,IMAGE:.spec.containers[0].image,NODE:.spec.nodeName,PHASE:.status.phase,WAITING:.status.containerStatuses[0].state.waiting.reason'
kubectl get events --field-selector involvedObject.name=plain && kubectl get events --field-selector involvedObject.name=tolerant
```

Shows `kubedojo-cka12-control-plane` `False` with `node.kubernetes.io/not-ready` (`NoSchedule`); `plain` (`nginx:1.30`) with `<none>` node, `Pending`, and a `FailedScheduling` event; and `tolerant` (`nginx:1.30`) assigned to `kubedojo-cka12-control-plane` in `ContainerCreating` with a `NetworkNotReady` event (while `test1` still curled `test2` because existing veth interfaces stay intact). A wrong result leaves the node `Ready`, schedules `plain` onto the node, or misses the `NetworkNotReady` event on `tolerant`.

#### Part B: Restore CNI and verify recovery

In containerd v2.3.4, the CNI config watcher reloads on `Write`, `Rename`, or `Remove` events and ignores `Create` ([`cni_conf_syncer.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/server/cni_conf_syncer.go#L94-L105)). Writing the backed-up contents back into `/etc/cni/net.d/10-kindnet.conflist` triggers a `Write` event so containerd reloads networking on the next watch event.

**Goal:** Write `/root/cni-backup/10-kindnet.conflist` back to `/etc/cni/net.d/10-kindnet.conflist`, remove `/root/cni-backup`, and wait for the node, `plain`, and `tolerant` to become `Ready`.

<details>
<summary>Hint</summary>

Check `test -s /root/cni-backup/10-kindnet.conflist` before redirecting into `/etc/cni/net.d/10-kindnet.conflist` (so a repeat run never truncates the restored file), remove `/root/cni-backup`, and run `kubectl wait --for=condition=Ready` on the node and both Pods.

</details>

<details>
<summary>Solution</summary>

```bash
docker exec kubedojo-cka12-control-plane sh -c 'test -s /root/cni-backup/10-kindnet.conflist && cat /root/cni-backup/10-kindnet.conflist > /etc/cni/net.d/10-kindnet.conflist && rm -r /root/cni-backup'
kubectl wait --for=condition=Ready node/kubedojo-cka12-control-plane --timeout=120s
kubectl wait --for=condition=Ready pod/plain pod/tolerant --timeout=180s
kubectl get pods plain tolerant -o wide
docker exec kubedojo-cka12-control-plane crictl info | grep -B1 -E '"type": "(RuntimeReady|NetworkReady)"'
```

</details>

**Check Part B:**

```bash
kubectl get node kubedojo-cka12-control-plane -o custom-columns='NODE:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status'
kubectl get pods plain tolerant -o custom-columns='POD:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,IP:.status.podIP'
```

Shows `kubedojo-cka12-control-plane` `True`, and both `plain` and `tolerant` `True` with `10.244.0.x` IP addresses. A wrong result leaves the node `False` or either Pod stuck in `Pending` or `ContainerCreating`.

### Cleanup

```bash
kind delete cluster --name kubedojo-cka12
rm -f "$HOME/kubedojo-cka12.yaml"
```

Run Cleanup even if you stopped mid-challenge while the node was `NotReady`; deleting the cluster removes everything this exercise created.

---

## Sources

All Kubernetes claims were checked against the Kubernetes 1.37 documentation snapshot (`v1-37.docs.kubernetes.io`), Kubernetes `v1.37.0` source, `kind` `v0.33.0`, and `containerd` `v2.3.4`. <!-- exam-version-literal: historical 1.37 -->

- [Container Runtime Interface (CRI)](https://v1-37.docs.kubernetes.io/docs/concepts/containers/cri/), [Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/), [Dockershim Removal FAQ](https://v1-37.docs.kubernetes.io/blog/2022/02/17/dockershim-faq/), [Debugging Kubernetes nodes with crictl](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/crictl/), [Configuring each kubelet using kubeadm](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/kubelet-integration/), and [About cgroup v2](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cgroups/).
- [The Kubernetes network model](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/#the-kubernetes-network-model), [Pod v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/pod-v1/), [Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/), [Troubleshooting CNI plugin-related errors](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/migrating-from-dockershim/troubleshooting-cni-plugin-related-errors/), [Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/), [Creating a cluster with kubeadm](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/), [CNI Specification](https://www.cni.dev/docs/spec/), [Multus `config/manager.go`](https://github.com/k8snetworkplumbingwg/multus-cni/blob/master/pkg/server/config/manager.go), and [Calico IPAM](https://docs.tigera.io/calico/latest/networking/ipam/get-started-ip-addresses).
- [Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/), [Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/), [Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/), [Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/), [Removed volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#removed-volume-types), [CSIDriver v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-driver-v1/), [CSINode v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-node-v1/), [Local Files and Paths Used by the Kubelet](https://v1-37.docs.kubernetes.io/docs/reference/node/kubelet-files/), [CSI Specification](https://github.com/container-storage-interface/spec/blob/master/spec.md), [CSI Sidecar Containers](https://kubernetes-csi.github.io/docs/sidecar-containers.html), [`external-provisioner` README](https://github.com/kubernetes-csi/external-provisioner/blob/master/README.md), and [`node-driver-registrar`](https://github.com/kubernetes-csi/node-driver-registrar#usage).
- [Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/), [Nodes: rate limits on eviction](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/nodes/#rate-limits-on-eviction), [Scheduler Configuration](https://v1-37.docs.kubernetes.io/docs/reference/scheduling/config/#scheduling-plugins), and [Version Skew Policy: kubectl](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl).
- Kubernetes source (`v1.37.0`) and changelogs: [`kube_features.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go), [`cmd/kubelet/app/server.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubelet/app/server.go#L1502), [`kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go), [`kuberuntime_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_manager.go), [`event.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/events/event.go), [`csi_plugin.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/csi/csi_plugin.go), [`configmap.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/configmap/configmap.go), [`volume_binding.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/volume_binding.go), [`cmd/kubeadm/app/phases/kubelet/config.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/kubelet/config.go#L78-L82), [1.35 changelog](https://github.com/kubernetes/kubernetes/blob/v1.35.0/CHANGELOG/CHANGELOG-1.35.md), [1.36 changelog](https://github.com/kubernetes/kubernetes/blob/v1.36.0/CHANGELOG/CHANGELOG-1.36.md), and [1.37 changelog](https://github.com/kubernetes/kubernetes/blob/v1.37.0/CHANGELOG/CHANGELOG-1.37.md). <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- Runtime and lab project sources: [containerd `status.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/server/status.go), [`sandbox_run.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/server/sandbox_run.go), [`config_unix.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/config/config_unix.go), [`cni_conf_syncer.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/server/cni_conf_syncer.go), [go-cni `opts.go`](https://github.com/containerd/go-cni/blob/main/opts.go), [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), [kind base Dockerfile](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/Dockerfile), [`kindnet/cni.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/kindnetd/cmd/kindnetd/cni.go), [`const_cni.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_cni.go), [`const_storage.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_storage.go), and [kind v0.24.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.24.0).
- Project READMEs: [containerd](https://containerd.io/docs/), [CRI-O](https://github.com/cri-o/cri-o/blob/main/README.md), [`crio.conf.5.md`](https://github.com/cri-o/cri-o/blob/main/docs/crio.conf.5.md), [Flannel](https://github.com/flannel-io/flannel/blob/master/README.md), [Calico](https://github.com/projectcalico/calico/blob/master/README.md), [Cilium](https://github.com/cilium/cilium/blob/main/README.rst), [AWS VPC CNI](https://github.com/aws/amazon-vpc-cni-k8s/blob/master/README.md), archived [Weave Net](https://github.com/weaveworks/weave), and [CSI hostpath driver](https://github.com/kubernetes-csi/csi-driver-host-path/blob/master/README.md).

## Next Module

[Module 1.3: Helm](../module-1.3-helm/) - Next you will move from node extension interfaces to packaging repeatable Kubernetes applications with charts, releases, values, and upgrade workflows.
