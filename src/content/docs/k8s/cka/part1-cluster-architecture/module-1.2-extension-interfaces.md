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
> **Time to Complete**: Plan 30–40 minutes for the module, as listed in the section index. Allow extra time to create the lab cluster and pull images.
>
> **Prerequisites**: Module 1.1 (Control Plane)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. This lesson uses the Kubernetes 1.37 documentation, release notes, and source. The in-page Hands-On Exercise pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

The Daily Dojo pack `cka-module-1.2` is withdrawn, and the hub answers an old [Daily Dojo](/daily/#cka-module-1.2) link with the same notice.

---

## Learning Outcomes

After this module, you will be able to:

- **Evaluate** why Kubernetes delegates container runtime, network, and storage work to CRI, CNI, and CSI interfaces instead of baking every implementation into core components.
- **Identify** the installed CRI runtime, CNI network plugin, and CSI storage drivers on a live Kubernetes {{exam-version cka}} cluster using node fields, cluster resources, plugin files, and system logs.
- **Diagnose** CNI readiness and sandbox failures, CRI runtime problems, and CSI mount or provisioning events by connecting Node, Pod, and PersistentVolumeClaim (PVC) symptoms to the right evidence.
- **Compare** common implementations such as containerd, CRI-O, Calico, Cilium, Flannel, local volumes, and cloud CSI drivers so you can choose a troubleshooting path with the right trade-offs.

---

## Why This Module Matters

When you initialize a cluster with `kubeadm` (the official tool for bootstrapping a Kubernetes cluster), the control plane starts and `kubectl get nodes` lists the node, yet the node reports `NotReady` and CoreDNS (the cluster DNS service) stays `Pending` until you install a Pod network add-on ([Creating a cluster with kubeadm](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/)). The API server is answering, so the control plane is alive. What is missing is an extension plugin that satisfies the contract the kubelet (the node agent) expects.

Kubernetes is not a single program that knows how to run every container engine, wire every network, and provision every disk. Its core exposes an API, stores desired state, schedules Pods (the smallest deployable units of one or more containers), and reconciles desired state through controllers and kubelets. When work touches container execution, packet forwarding, or persistent disks, Kubernetes delegates to external software through three standard contracts:

- **CRI (Container Runtime Interface)** connects the kubelet to the software that pulls images and runs containers ([CRI](https://v1-37.docs.kubernetes.io/docs/concepts/containers/cri/)).
- **CNI (Container Network Interface)** connects the container runtime to plugins that give each Pod an IP address and network connectivity ([Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/), [The Kubernetes network model](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/#the-kubernetes-network-model)).
- **CSI (Container Storage Interface)** connects Kubernetes controllers and the kubelet to storage drivers that create, attach, and mount volumes ([Volumes: CSI](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#csi)).

Think of standard ports on a laptop. The operating system does not ship custom drivers for every future keyboard or disk; it enforces a port specification that devices obey. CRI, CNI, and CSI play that role for Kubernetes. Vendors and open-source projects can improve runtimes, network datapaths, or storage drivers without changing the kubelet binary.

**Lesson advice.** You do not need to memorize every plugin name for the CKA exam; you need to recognize which interface owns the symptom you are seeing and inspect its evidence first.

---

## Part 1: The Plugin Architecture

Running containers depends on Linux kernel features: **namespaces** (which isolate processes, mounts, and network stacks) and **cgroups** (control groups, which limit and account for CPU and memory). Networking depends on IP allocation, host routing, overlays, or kernel packet filters. Persistent storage depends on cloud APIs, block devices, and host mounts. Keeping these implementations outside core Kubernetes keeps releases smaller and lets operators pick the tools that fit their infrastructure.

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

Kubernetes still owns the API objects and the order of operations. External plugins perform the host or provider work across well-defined boundaries:

| Interface | Purpose | Who calls it | Example implementations |
| --- | --- | --- | --- |
| **CRI** (Container Runtime Interface) | Pull images; create Pod sandboxes and containers | kubelet, over gRPC on a local Unix socket | containerd, CRI-O |
| **CNI** (Container Network Interface) | Configure each Pod sandbox's network | Container runtime, by executing plugin binaries | kindnet, Calico, Cilium, Flannel |
| **CSI** (Container Storage Interface) | Provision, attach, and mount persistent volumes | CSI sidecar containers (helper containers alongside the driver) and kubelet, over gRPC to the driver | AWS EBS, GCE PD, Azure Disk, Ceph CSI |

Here, **gRPC** is a remote procedure call protocol used for structured local communication over a **Unix domain socket** (a filesystem path such as `/run/containerd/containerd.sock` that lets two local processes exchange messages without using TCP). A **Pod sandbox** is the isolated network and inter-process communication (IPC) environment that holds the containers of a Pod.

The startup order matters when you troubleshoot:

1. When a Pod requests persistent storage, the scheduler waits for any delayed-binding PVC to provision and bind before completing Pod binding; after scheduling, Kubernetes attaches volumes when required and the kubelet mounts them using the volume plugin for the bound PV (a **CSI** driver for CSI PVs, or the corresponding built-in volume plugin such as `hostPath` or `local` for a non-CSI PV) before starting the Pod sandbox ([Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/), [Volumes: CSI](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#csi), [`volume_binding.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/volume_binding.go), [`pkg/kubelet/kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go)).
2. Once required volumes are ready, the kubelet calls the runtime over **CRI** to create the Pod sandbox, pull images, and start containers ([CRI](https://v1-37.docs.kubernetes.io/docs/concepts/containers/cri/)).
3. During sandbox creation, the container runtime (not the kubelet) executes **CNI** plugin binaries to attach the sandbox to the Pod network ([Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/)).

**Pause and predict:** if the API server and scheduler are healthy, but no CNI configuration exists on a worker node, what happens to that Node object, and where does a new Pod meant for that node stop?

<details>
<summary>Check your prediction</summary>

The container runtime reports its `NetworkReady` condition as `false` ([containerd `status.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/server/status.go)), so the kubelet sets the node's `Ready` condition to `False` with a message beginning `container runtime network not ready: NetworkReady=false reason:NetworkPluginNotReady` ([kubelet `kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go)). The node lifecycle controller adds the `node.kubernetes.io/not-ready` taint (a node marker that repels Pods unless they carry a matching **toleration**) ([Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/)). Ordinary new Pods stay `Pending` because the scheduler will not place them on a tainted node. A Pod that tolerates that taint reaches the node and stops in `ContainerCreating`, where the kubelet records a `NetworkNotReady` event and refuses to start its sandbox. The API server continues answering requests throughout.

</details>

Application manifests stay portable across these choices: a Deployment manifest asks for Pods and PersistentVolumeClaims without naming containerd, Calico, or AWS EBS. **Lesson advice.** Platform engineers still have to version, monitor, and debug the runtime configuration, CNI DaemonSets (controllers that run one Pod per node), and CSI drivers as part of cluster health.

---

## Part 2: CRI — Container Runtime Interface

The Container Runtime Interface (CRI) is the gRPC protocol between the kubelet and a container runtime ([CRI](https://v1-37.docs.kubernetes.io/docs/concepts/containers/cri/)). The kubelet acts as the gRPC client and calls two CRI services: the **runtime service** (create/stop Pod sandboxes and containers) and the **image service** (pull, list, and remove container images).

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

Underneath the CRI runtime sits an **OCI (Open Container Initiative)** low-level runtime such as `runc` or `crun`, which actually creates the Linux namespaces and cgroups for each container process.

| Runtime | What it is | Trade-off to weigh |
| --- | --- | --- |
| **containerd** | General-purpose container runtime with a built-in CRI plugin ([containerd](https://containerd.io/docs/)) | Also usable outside Kubernetes (`ctr`, `nerdctl`); CRI settings live in `/etc/containerd/config.toml` ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)) |
| **CRI-O** | Runtime built solely for Kubernetes CRI ([CRI-O README](https://github.com/cri-o/cri-o/blob/main/README.md)) | Narrow scope whose minor versions track Kubernetes minor versions; defaults to the `systemd` cgroup driver ([`crio.conf.5.md`](https://github.com/cri-o/cri-o/blob/main/docs/crio.conf.5.md)) |
| **Docker Engine** | Not a CRI runtime; requires the external `cri-dockerd` adapter ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)) | Adds an extra component to install and upgrade on every node |

Kubernetes removed **dockershim** (its built-in adapter for Docker Engine) in release 1.24 ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)). Images built with `docker build` still run on containerd and CRI-O because the container image format follows the OCI standard; only the kubelet-to-runtime control path changed ([Dockershim Removal FAQ](https://v1-37.docs.kubernetes.io/blog/2022/02/17/dockershim-faq/)). If `docker ps` is missing or empty on a cluster node, check the active CRI runtime with `crictl` instead. <!-- exam-version-literal: historical 1.24 -->

### Runtime Identity and the CRI API

Since Kubernetes 1.26, the kubelet requires the container runtime to support the **v1** CRI API; a runtime without v1 support fails node registration ([CRI](https://v1-37.docs.kubernetes.io/docs/concepts/containers/cri/)). On Linux, containerd listens by default on `unix:///run/containerd/containerd.sock`, and CRI-O listens on `unix:///var/run/crio/crio.sock` ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)). <!-- exam-version-literal: historical 1.26 -->

On a `kubeadm` 1.37 node, `kubeadm` writes the shared `KubeletConfiguration` to `/var/lib/kubelet/config.yaml` and writes the node's detected CRI socket path into the per-node file `/var/lib/kubelet/instance-config.yaml` as `containerRuntimeEndpoint` ([Configuring each kubelet using kubeadm](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/kubelet-integration/), [`cmd/kubeadm/app/phases/kubelet/config.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/kubelet/config.go#L78-L82)). **Lesson advice.** Read both files before concluding that `containerRuntimeEndpoint` is unset. <!-- exam-version-literal: example 1.37 -->

Before looking at the answer below, what format do you expect in the `CONTAINER-RUNTIME` column of `kubectl get nodes -o wide` on a Kubernetes {{exam-version cka}} cluster?

<details>
<summary>Check your prediction</summary>

Expect `containerd://` or `cri-o://` followed by a version string (for example, `containerd://2.3.4`). The kubelet populates `status.nodeInfo.containerRuntimeVersion` directly from the runtime it is connected to, which is more reliable than guessing from packages installed on the node.

</details>

`crictl` is the official CLI for inspecting CRI-compatible runtimes on a node ([Debugging Kubernetes nodes with crictl](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/crictl/)). Download the `crictl` release that corresponds to your Kubernetes version, and point it at the runtime socket via `/etc/crictl.yaml`, the `CONTAINER_RUNTIME_ENDPOINT` environment variable, or `--runtime-endpoint` ([Debugging Kubernetes nodes with crictl](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/crictl/)). **Lesson advice.** If `crictl` returns a connection error, compare its endpoint with the kubelet's `containerRuntimeEndpoint` before assuming the runtime daemon is down.

The blocks below show general syntax for inspecting CRI from the API and on a node (replace UPPERCASE placeholders before running on your own cluster; you will run live versions in the Hands-On Exercise):

```bash
# General syntax: read the active runtime from the Kubernetes API
kubectl get node NODE_NAME -o wide
kubectl get node NODE_NAME -o jsonpath='{.metadata.name}{"\t"}{.status.nodeInfo.containerRuntimeVersion}{"\n"}'

# General syntax (on NODE_NAME): check runtime service health, CRI API version, and objects
sudo systemctl status containerd
sudo crictl version
sudo crictl info
sudo crictl pods
sudo crictl ps
sudo crictl images
sudo crictl inspect CONTAINER_ID
```

When a node is `NotReady` with a runtime error, inspect the runtime daemon, the socket, the kubelet configuration, and the node's journal logs:

```bash
# General syntax (on NODE_NAME): diagnose a kubelet-to-runtime connection failure
sudo systemctl status containerd
sudo journalctl -u containerd --since "10 minutes ago"
sudo journalctl -u kubelet --since "10 minutes ago" | grep -i "runtime"
ls -la /run/containerd/containerd.sock
sudo grep -h containerRuntimeEndpoint /var/lib/kubelet/config.yaml /var/lib/kubelet/instance-config.yaml
```

**Lesson advice.** Read a failing Pod as a pipeline: scheduled (including delayed PVC binding) → volumes attached and mounted (CSI) → Pod sandbox and network created (CRI + CNI) → image pulled and container started (CRI). Gather evidence at the first stage that stopped advancing.

### cgroup Drivers and cgroup v2

A Linux node manages container resource limits through one of two **cgroup drivers**: `cgroupfs` (the kubelet and runtime write to the cgroup filesystem directly) or `systemd` (systemd manages the cgroup tree) ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)). When `systemd` is the init system, Kubernetes recommends the `systemd` cgroup driver ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)).

Since Kubernetes 1.34, the `KubeletCgroupDriverFromCRI` feature gate is GA and locked on ([`pkg/features/kube_features.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go#L1748-L1752)). The kubelet asks the runtime for its cgroup driver via the `RuntimeConfig` CRI RPC and adopts that value, logging `Using cgroup driver setting received from the CRI runtime` ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/), [`cmd/kubelet/app/server.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubelet/app/server.go#L1502)). Only runtimes that do not implement `RuntimeConfig` (such as containerd 1.7 and older) trigger a fallback to the kubelet's own `cgroupDriver` setting; `kubeadm` 1.37's `ContainerRuntimeVersion` preflight check warns when a runtime lacks `RuntimeConfig` ([Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/v1.37.0/CHANGELOG/CHANGELOG-1.37.md)). Set the driver in the node image or runtime configuration of fresh or replacement nodes (for containerd 2.x with `runc`, set `SystemdCgroup = true` under `[plugins.'io.containerd.cri.v1.runtime'.containerd.runtimes.runc.options]`). Do not switch the cgroup driver in place on a node that has already joined a cluster and run Pods: Kubernetes warns that recreating existing Pod sandboxes can fail after the change, and restarting the kubelet may leave those failures in place ([Container Runtimes: systemd cgroup driver](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/#systemd-cgroup-driver)). <!-- exam-version-literal: historical 1.34 1.37 -->

**Kubernetes 1.38 difference:** the 1.37 changelog planned to remove the `cgroupDriver` fallback in 1.38, but Kubernetes 1.38 keeps the fallback. In 1.38, the `kubelet_cri_losing_support` metric names 1.39.0 as the planned removal release, and `kubeadm`'s warning refers to "a future release" ([Kubernetes v1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L253), [`v1.38.0 cmd/kubelet/app/server.go`](https://github.com/kubernetes/kubernetes/blob/v1.38.0/cmd/kubelet/app/server.go#L1512-L1515), [`v1.38.0 pkg/kubelet/metrics/metrics.go`](https://github.com/kubernetes/kubernetes/blob/v1.38.0/pkg/kubelet/metrics/metrics.go#L1243-L1250)). <!-- exam-version-literal: historical 1.37 1.38 1.39 -->

Kubernetes deprecated **cgroup v1** in release 1.35 and changed `failCgroupV1` to default to `true`, so a default 1.37 kubelet refuses to start on a cgroup v1 host unless an administrator explicitly sets `failCgroupV1: false` ([About cgroup v2](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cgroups/), [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/v1.35.0/CHANGELOG/CHANGELOG-1.35.md)). Running `stat -fc %T /sys/fs/cgroup/` prints `cgroup2fs` on cgroup v2 and `tmpfs` on cgroup v1 ([About cgroup v2](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cgroups/)). Module 5.4 covers diagnosing kubelet startup failures from this setting. <!-- exam-version-literal: historical 1.35 1.37 -->

---

## Part 3: CNI — Container Network Interface

In the Kubernetes network model, each Pod receives its own IP address (unless it explicitly sets `hostNetwork: true` to share the node's network namespace) and can communicate with other Pods without manual NAT (network address translation) ([The Kubernetes network model](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/#the-kubernetes-network-model), [Pod v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/pod-v1/)). Since Kubernetes 1.24, the kubelet no longer manages CNI plugins directly (its `--network-plugin` and `--cni-bin-dir` flags were removed with dockershim). Instead, the container runtime invokes CNI plugins whenever it creates or tears down a Pod sandbox ([Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/)). <!-- exam-version-literal: historical 1.24 -->

```
┌────────────────────────────────────────────────────────────────┐
│                       CNI Flow                                  │
│                                                                 │
│   1. kubelet calls the runtime over CRI: RunPodSandbox         │
│   2. Runtime creates the sandbox and its network namespace     │
│   3. Runtime executes the CNI plugin chain (ADD) from the      │
│      first config file in /etc/cni/net.d/, binaries in         │
│      /opt/cni/bin/:                                            │
│      - Creates the Pod interface (for example, a veth pair)    │
│      - Assigns an IP from the node's Pod CIDR (IPAM)           │
│      - Installs routes                                         │
│   4. Runtime returns the Pod IP to the kubelet                 │
│   5. Pod can now send and receive cluster traffic              │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

In this diagram, a **veth pair** is a virtual Ethernet cable connecting the Pod's isolated network namespace to the host network namespace. **IPAM** (IP Address Management) is the plugin step that allocates an unused address from the node's **Pod CIDR** (the IP subnet assigned to Pods on that node).

Different CNI plugins implement the same interface with different datapaths and features:

| Plugin | Networking model | Trade-off to weigh |
| --- | --- | --- |
| **kindnet** | Minimal routing plugin built into `kind` ([kind `const_cni.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_cni.go)) | Intended for local `kind` test clusters, not production |
| **Flannel** | Simple overlay network (encapsulating Pod packets inside host packets) ([Flannel README](https://github.com/flannel-io/flannel/blob/master/README.md)) | `flanneld` does not enforce `NetworkPolicy` itself; its Helm chart's `netpol.enabled` option deploys `kube-network-policies` beside it |
| **Calico** | Supports **eBPF** (in-kernel programmable packet processing), standard Linux, Windows, and VPP (Vector Packet Processing) dataplanes with BGP or VXLAN routing and Kubernetes network policy ([Calico README](https://github.com/projectcalico/calico/blob/master/README.md)) | More operational concepts (routing modes, dataplane choice, and optional Calico policy resources) |
| **Cilium** | eBPF datapath with L3–L7 (network-layer IP through application-layer HTTP/gRPC) policy and observability ([Cilium README](https://github.com/cilium/cilium/blob/main/README.rst)) | Requires kernel eBPF support and uses its own CLI/debugging model |
| **AWS VPC CNI** | Assigns Pod IPs directly from AWS Elastic Network Interfaces ([AWS VPC CNI README](https://github.com/aws/amazon-vpc-cni-k8s/blob/master/README.md)) | Specific to AWS and constrained by per-instance ENI address limits |

Here, **BGP** (Border Gateway Protocol) advertises Pod routes directly between nodes without encapsulation, while **VXLAN** wraps Pod packets inside UDP packets (an overlay) to traverse networks that do not know Pod routes. Note that **Weave Net** (`weaveworks/weave`) is [archived](https://github.com/weaveworks/weave), so older guides that recommend installing it are out of date. `kind` itself has enforced `NetworkPolicy` out of the box via `kube-network-policies` inside `kindnet` since [kind v0.24.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.24.0).

### CNI Configuration on the Node

CNI state lives in three places on a cluster:

1. **Plugin binaries** in `/opt/cni/bin/` (containerd's default `NetworkPluginBinDirs`, [`config_unix.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/config/config_unix.go#L26-L27)).
2. **Configuration files** in `/etc/cni/net.d/` (default for both containerd and CRI-O, [`config_unix.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/config/config_unix.go#L82-L85), [`crio.conf.5.md`](https://github.com/cri-o/cri-o/blob/main/docs/crio.conf.5.md)).
3. **Plugin agents**, typically deployed as a **DaemonSet** in `kube-system` or in the plugin's own namespace.

With default settings (`max_conf_num = 1` in containerd and empty `cni_default_network` in CRI-O), the runtime picks the **first** `.conf`, `.conflist`, or `.json` file in lexical filename order ([`go-cni/opts.go`](https://github.com/containerd/go-cni/blob/main/opts.go#L213-L225), [`crio.conf.5.md`](https://github.com/cri-o/cri-o/blob/main/docs/crio.conf.5.md)). That is why plugins use numeric prefixes such as `10-kindnet.conflist`. A leftover file from an older CNI that sorts earlier (such as `05-flannel.conflist`) causes the runtime to invoke the wrong plugin chain.

A `.conflist` file is JSON that declares a `cniVersion` and an ordered list of plugins ([CNI Specification](https://www.cni.dev/docs/spec/)). Kubernetes requires a plugin compatible with CNI specification **v0.4.0 or later** and recommends **v1.0.0** (plugins can support multiple spec versions); the current CNI specification is **v1.1.0** ([Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/), [CNI Specification](https://www.cni.dev/docs/spec/)). Every Pod sandbox with its own network namespace also requires a `lo` (loopback) interface, which containerd configures using `/opt/cni/bin/loopback` ([Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/), [Troubleshooting CNI plugin-related errors](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/migrating-from-dockershim/troubleshooting-cni-plugin-related-errors/)).

```bash
# General syntax (on NODE_NAME): inspect CNI binaries and configuration files
ls -la /opt/cni/bin/
ls -la /etc/cni/net.d/
cat /etc/cni/net.d/CNI_CONFIG_FILE
```

**Pause and predict:** right after `kubeadm init` finishes, control-plane static Pods are Running, yet CoreDNS Pods stay `Pending`. Why does CoreDNS reveal a missing CNI plugin before control-plane Pods do?

<details>
<summary>Check your prediction</summary>

`kubeadm` does not install a CNI plugin, and its documentation states that CoreDNS will not start up before a Pod network is installed ([Creating a cluster with kubeadm](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/)). Without CNI configuration, the node stays `NotReady` with the `node.kubernetes.io/not-ready` taint, so CoreDNS (which needs the Pod network) remains `Pending`. Control-plane static Pods run with `hostNetwork: true`, so they share the node's own network stack and start without a Pod network.

</details>

```bash
# General syntax: inspect CNI DaemonSets, agent logs, Pod IPs, and Pod-to-Pod reachability
kubectl get daemonsets -A
kubectl -n CNI_NAMESPACE logs -l APP_LABEL --tail=50
kubectl get pods -o wide
kubectl exec POD_A -- curl -s --max-time 2 http://POD_B_IP   # (from a Pod that includes curl)
```

### When the Network Is Not Ready

**Lesson advice.** Separate CNI problems into three layers so you inspect the right artifact first:

1. **Node readiness:** when containerd has no loaded CNI configuration, it reports `NetworkReady=false` with reason `NetworkPluginNotReady` ([containerd `status.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/server/status.go)). The kubelet polls runtime status every 5 seconds and sets the node's `Ready` condition to `False` ([`pkg/kubelet/kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go#L1975), [L3341–3344](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go#L3341-L3344)).
2. **Sandbox setup:** if a Pod reaches the node while networking is broken, it stays in `ContainerCreating` with `NetworkNotReady` or `FailedCreatePodSandBox` events ([`pkg/kubelet/events/event.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/events/event.go)).
3. **Data path and policy:** if Pods are `Running` with IPs yet cannot talk, suspect routes, overlays, host firewalls, cloud security groups, or a `NetworkPolicy`. Kubernetes defines the `NetworkPolicy` API, but enforcement depends entirely on the network plugin; creating a `NetworkPolicy` without a supporting controller has no effect ([Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/)). Module 5.5 tests `NetworkPolicy` behavior on this same `kind` setup.

```bash
# General syntax: gather CNI evidence for a NotReady node or ContainerCreating Pod
kubectl get node NODE_NAME -o jsonpath='{.status.conditions[?(@.type=="Ready")].message}{"\n"}'
kubectl describe pod POD_NAME
kubectl -n CNI_NAMESPACE get pods -o wide
kubectl -n CNI_NAMESPACE logs CNI_AGENT_POD

# General syntax (on NODE_NAME): check CNI files, host interfaces, and routes
ls -la /etc/cni/net.d/ /opt/cni/bin/
ip addr show
ip route
```

**Lesson advice.** Name the exact path your connectivity test proves. A request to a direct Pod IP tests the CNI layer without involving DNS or `kube-proxy`, whereas a request to a Service name tests DNS and Service translation too. On a multi-node cluster, test cross-node Pod IPs as well as same-node Pod IPs.

---

## Part 4: CSI — Container Storage Interface

The Container Storage Interface (CSI) moves storage provisioning and mounting out of the core Kubernetes binary into external **CSI drivers** ([Volumes: CSI](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#csi)). In Kubernetes storage:

- A **PersistentVolume (PV)** represents a piece of storage in the cluster ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/)).
- A **PersistentVolumeClaim (PVC)** is a user or application request for storage ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/)).
- A **StorageClass** defines a profile of storage, naming a `provisioner`, `reclaimPolicy`, `volumeBindingMode`, and provider-specific parameters ([Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/)).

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
│   Storage backend (for example, a cloud API) creates the disk  │
│            │                                                    │
│            ▼                                                    │
│   PersistentVolume created and bound to the PVC                │
│            │                                                    │
│            ▼                                                    │
│   Pod scheduled to a node                                      │
│            │                                                    │
│            ▼                                                    │
│   Attach/detach controller creates a VolumeAttachment;         │
│   external-attacher calls ControllerPublishVolume              │
│            │                                                    │
│            ▼                                                    │
│   kubelet calls CSI node plugin: NodeStageVolume & NodePublish │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

A CSI driver normally splits into two workloads that pair the vendor driver container with **sidecar containers** (helper containers in the same Pod maintained by the Kubernetes CSI community, [CSI Sidecar Containers](https://kubernetes-csi.github.io/docs/sidecar-containers.html)). The community repositories `external-provisioner` and `external-snapshotter` are commonly deployed as containers named `csi-provisioner` and `csi-snapshotter` inside the controller Pod:

```
┌────────────────────────────────────────────────────────────────┐
│                   CSI Architecture                              │
│                                                                 │
│   ┌─────────────────────────────────────────────────────────┐  │
│   │       CSI Controller (Deployment or StatefulSet)        │  │
│   │  - Runs in the driver's namespace                       │  │
│   │  - Driver container + sidecars (external-provisioner,   │  │
│   │    external-attacher, external-resizer,                 │  │
│   │    external-snapshotter)                                │  │
│   │  - Handles create, delete, attach, detach, resize       │  │
│   └─────────────────────────────────────────────────────────┘  │
│                                                                 │
│   ┌─────────────────────────────────────────────────────────┐  │
│   │              CSI Node Plugin (DaemonSet)                │  │
│   │  - Runs on every node that mounts the driver's volumes  │  │
│   │  - Handles stage/unstage and mount/unmount              │  │
│   │  - node-driver-registrar exposes a registration socket  │  │
│   │    in /var/lib/kubelet/plugins_registry/                │  │
│   │  - kubelet sends CSI calls to the driver's own socket   │  │
│   │    under /var/lib/kubelet/plugins/<driver>/             │  │
│   └─────────────────────────────────────────────────────────┘  │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

Two sockets are involved on each node: the `node-driver-registrar` sidecar places a registration (discovery) socket in `/var/lib/kubelet/plugins_registry/` so the kubelet discovers the driver and learns its endpoint, and the kubelet then sends CSI operations to the driver's separate endpoint socket, generally under `/var/lib/kubelet/plugins/<driver>/` ([Local Files and Paths Used by the Kubelet](https://v1-37.docs.kubernetes.io/docs/reference/node/kubelet-files/), [`node-driver-registrar` usage](https://github.com/kubernetes-csi/node-driver-registrar#usage), [CSINode v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-node-v1/)). **Lesson advice.** Check controller logs when a PVC cannot provision or attach; check node plugin and kubelet logs when a bound PVC fails to mount on a specific node.

| Driver name | Storage backend | Environment |
| --- | --- | --- |
| **ebs.csi.aws.com** | AWS EBS | AWS ([Removed volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#removed-volume-types)) |
| **pd.csi.storage.gke.io** | Google Compute Engine Persistent Disk | Google Cloud ([Removed volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#removed-volume-types)) |
| **disk.csi.azure.com** | Azure Disk | Azure ([Removed volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#removed-volume-types)) |
| **csi.vsphere.vmware.com** | vSphere | VMware ([Removed volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#removed-volume-types)) |
| **rbd.csi.ceph.com** | Ceph RBD through Ceph CSI | On-premises (Rook prefixes with its namespace) |
| **hostpath.csi.k8s.io** | A directory on one node | Demo/CI testing only; its [README](https://github.com/kubernetes-csi/csi-driver-host-path/blob/master/README.md) warns it is not for production |

Storage backends also carry different operational trade-offs when you troubleshoot or plan recovery. **Local volumes** read and write directly on a node's disk for low latency, but they tie the workload to that node: if the node fails, the volume becomes inaccessible and the Pod cannot move with its data ([Volumes: local](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#local)). **Remote cloud CSI volumes** (such as AWS EBS, GCE Persistent Disk, or Azure Disk) depend on cloud APIs and attach/detach operations, yet they can reattach when a Pod is rescheduled within the provider's topology constraints ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/)). **Distributed CSI systems** such as Ceph CSI avoid single-node and single-cloud lock-in at the cost of operating and debugging a dedicated storage cluster.

### CSI Objects You Can Inspect

Kubernetes stores CSI metadata in built-in `storage.k8s.io/v1` API objects (not CRDs):

- **`CSIDriver`** tells Kubernetes how to interact with a driver: whether it requires an attach step (`attachRequired`), whether it needs Pod metadata on mount (`podInfoOnMount`), which `volumeLifecycleModes` it supports, and whether the scheduler should keep Pods off nodes where the driver is missing (`preventPodSchedulingIfMissing`) ([CSIDriver v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-driver-v1/)). The `preventPodSchedulingIfMissing` field is opt-in (default `false`); it is guarded by the `VolumeLimitScaling` feature gate (alpha in 1.35, field added in 1.36, promoted to beta and enabled by default in 1.37) ([`kube_features.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go#L2277-L2280), [1.36 changelog](https://github.com/kubernetes/kubernetes/blob/v1.36.0/CHANGELOG/CHANGELOG-1.36.md), [1.37 changelog](https://github.com/kubernetes/kubernetes/blob/v1.37.0/CHANGELOG/CHANGELOG-1.37.md)). <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- **`CSINode`** (one object per node, named after the node) lists every CSI driver registered on that node along with its `nodeID`, `topologyKeys`, and `allocatable` volume limit ([CSINode v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-node-v1/)). The kubelet initializes a `CSINode` object at startup even when no CSI driver is installed, so `DRIVERS: 0` is normal on a cluster without CSI ([`pkg/volume/csi/csi_plugin.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/csi/csi_plugin.go#L355-L396)).
- **`VolumeAttachment`** records each attachment of a PV to a node for drivers that require attachment.

```bash
# General syntax: inspect CSI objects and StorageClasses
kubectl get csidrivers
kubectl get csinodes
kubectl describe csinode NODE_NAME
kubectl get volumeattachments
kubectl get storageclasses
kubectl describe storageclass STORAGECLASS_NAME
kubectl get pv -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.spec.csi.driver}{"\n"}{end}'
```

**Pause and predict:** what happens if a CSI controller Pod crashes while the CSI node plugin DaemonSet Pods on every worker keep running? Which operations keep working, and which stall?

<details>
<summary>Check your prediction</summary>

Workloads using already-mounted volumes keep reading and writing normally, and node-level mount/unmount operations handled by the CSI node plugin DaemonSet can continue. Cluster-level controller operations—creating new volumes, deleting volumes, attaching or detaching disks, resizing volumes, and creating snapshots—stall until the controller Pod recovers.

</details>

```bash
# General syntax: diagnose a Pending PVC or FailedMount Pod
kubectl describe pvc PVC_NAME
kubectl get pods -A -o wide | grep -i csi
kubectl -n DRIVER_NAMESPACE logs CONTROLLER_POD -c csi-provisioner
kubectl -n DRIVER_NAMESPACE logs CONTROLLER_POD -c DRIVER_CONTAINER
kubectl -n DRIVER_NAMESPACE logs NODE_PLUGIN_POD -c DRIVER_CONTAINER
kubectl describe csinode NODE_NAME
```

### Snapshots, Migration, and Non-CSI Provisioners

**Volume Snapshots** are a CSI-only feature backed by Custom Resource Definitions (**CRDs**, custom API types installed into a cluster): `VolumeSnapshot`, `VolumeSnapshotContent`, and `VolumeSnapshotClass` in `snapshot.storage.k8s.io/v1` ([Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/)). The Kubernetes distribution or cluster operator installs those CRDs and the snapshot controller—whether a separate validating webhook is also required depends on the `external-snapshotter` release (the legacy validating webhook was deprecated in v8.0.0 and removed in [v8.2.0](https://github.com/kubernetes-csi/external-snapshotter/releases/tag/v8.2.0))—while a snapshot-capable CSI driver runs the `csi-snapshotter` helper sidecar ([Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/), [`external-snapshotter` v8.4.0 README](https://github.com/kubernetes-csi/external-snapshotter/blob/v8.4.0/README.md)). **Lesson advice.** If `kubectl get volumesnapshots` says the server has no such resource, check whether the snapshot CRDs are installed before debugging the CSI driver.

Kubernetes has steadily removed legacy in-tree cloud and distributed volume plugins in favor of CSI ([Removed volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#removed-volume-types)):

- In-tree `awsElasticBlockStore` and `azureDisk` were removed in v1.27, `gcePersistentDisk` in v1.28, `vsphereVolume` in v1.30, and `portworxVolume` in v1.36; Kubernetes redirects existing objects of those types to their matching CSI drivers (`ebs.csi.aws.com`, `disk.csi.azure.com`, `pd.csi.storage.gke.io`, `csi.vsphere.vmware.com`, and `pxd.portworx.com`), which must be installed ([Removed volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#removed-volume-types), [1.36 changelog](https://github.com/kubernetes/kubernetes/blob/v1.36.0/CHANGELOG/CHANGELOG-1.36.md)). <!-- exam-version-literal: historical 1.27 1.28 1.30 1.36 -->
- In-tree `scaleIO` (v1.22), `storageos` (v1.25), `glusterfs` (v1.26), and `rbd` (v1.31) were removed without redirection and no longer work ([Removed volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#removed-volume-types)). <!-- exam-version-literal: historical 1.22 1.25 1.26 1.31 -->

Not every dynamic provisioner is a CSI driver. An external provisioner can watch PVCs and create PVs directly without implementing CSI. `kind`'s default `standard` StorageClass uses `provisioner: rancher.io/local-path` (run by `local-path-provisioner` in the `local-path-storage` namespace), which stores node-local directories under `/var/local-path-provisioner` ([kind `const_storage.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_storage.go)). In a default `kind` cluster, `kubectl get csidrivers` returns nothing while PVCs still bind.

StorageClasses also coordinate scheduling topology. When `volumeBindingMode` is set to `WaitForFirstConsumer`, Kubernetes intentionally leaves a new PVC `Pending` until the scheduler selects a candidate node for a Pod that uses it; the scheduler then waits for volume provisioning and binding in that node's topology before completing Pod binding ([Storage Classes: Volume Binding Mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode), [`volume_binding.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/volume_binding.go)). **Lesson advice.** Seeing `WaitForFirstConsumer` in PVC events means the claim is waiting for a Pod, not that the provisioner is broken.

---

## Part 5: Reading Extension Evidence End to End

**Lesson advice.** Trace CRI, CNI, and CSI in Pod lifecycle order rather than guessing at random plugin names.

1. **Unscheduled (`Pending`):** Usually a scheduling or resource problem, except when `FailedScheduling` names `node.kubernetes.io/not-ready` (pointing to CRI or CNI node readiness) or a volume scheduling plugin (`VolumeBinding`, `VolumeZone`, or `NodeVolumeLimits` — pointing to the PVC, topology, volume limits, or a missing CSI driver on the node) ([Scheduler Configuration](https://v1-37.docs.kubernetes.io/docs/reference/scheduling/config/#scheduling-plugins)). A `Pending` PVC with `WaitForFirstConsumer` is expected while no consumer Pod exists; once a consumer Pod exists (or under `Immediate` binding), a PVC that stays `Pending` with provisioning errors keeps the Pod unscheduled — inspect both PVC and Pod events, then the `StorageClass` and the configured provisioner's logs (**CSI** controller or non-CSI external provisioner) ([Storage Classes: Volume Binding Mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode), [`volume_binding.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/volume_binding.go)).
2. **Scheduled, waiting in `ContainerCreating`:** Check Pod events. `FailedMount` reports a kubelet volume mount failure (the kubelet does not start containers until volumes are mounted): read the named volume in the event and check its source in the Pod spec first, because a missing required `ConfigMap` or `Secret` also emits `FailedMount` on a cluster with no CSI drivers ([`pkg/kubelet/kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go), [`pkg/volume/configmap/configmap.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/configmap/configmap.go)). Follow **CSI** evidence when that volume is backed by a CSI PV. `NetworkNotReady` or `FailedCreatePodSandBox` points to **CNI** or the **CRI** runtime.
3. **Running, but traffic or storage fails:** Cross-node packet loss or blocked traffic points to **CNI** routing, firewalls, or `NetworkPolicy`. Storage I/O errors on a mounted volume point to the backing storage or node mount state.

| Interface | Kubernetes Talks To | Plugin Provides | Primary Evidence |
| --- | --- | --- | --- |
| **CRI** | Container runtime over a Unix socket | Sandbox and container lifecycle | `kubectl get nodes -o wide`, `/run/containerd/containerd.sock`, `/etc/containerd/config.toml`, `crictl` |
| **CNI** | Network plugin binaries invoked by the runtime | Pod IPs, routes, `NetworkPolicy` | Node `Ready` message, `/etc/cni/net.d/`, `/opt/cni/bin/`, CNI DaemonSet logs |
| **CSI** | Storage driver over CSI sockets | Provisioning, attach, mount | `StorageClass`, PVC events, `CSIDriver`, `CSINode`, `VolumeAttachment`, `/var/lib/kubelet/plugins_registry/` (registration) and `/var/lib/kubelet/plugins/` (driver endpoint) |

```bash
# General syntax: quick triage commands by interface (replace UPPERCASE names)

# CRI (on NODE_NAME)
sudo systemctl status containerd
sudo journalctl -u containerd --since "10 minutes ago"
sudo crictl info

# CNI
kubectl get daemonsets -A
kubectl -n CNI_NAMESPACE logs CNI_AGENT_POD
# (on NODE_NAME): ls -la /etc/cni/net.d/ /opt/cni/bin/

# CSI
kubectl describe pvc PVC_NAME
kubectl get storageclasses
kubectl get csidrivers
kubectl -n DRIVER_NAMESPACE logs CONTROLLER_POD -c csi-provisioner
```

**Pause and predict:** in an exam, would you start from node services, Pod/PVC events, or plugin Pods?

<details>
<summary>Check your prediction</summary>

**Lesson advice.** Start from Kubernetes object events and node conditions (`kubectl describe` or `get events`). They show which stage stalled and often name the exact runtime, network, or provisioner error. Move to node services (`systemctl`, `journalctl`, `crictl`, `/etc/cni/net.d/`) when events point at a specific node, or to plugin Pods when events name a CNI or CSI component.

</details>

---

## Patterns & Anti-Patterns

**Lesson advice.** Keep extension configuration discoverable and consistent across every node so failures point cleanly to one layer.

| Pattern | When to Use It | Why It Works |
| --- | --- | --- |
| **Lesson advice.** Keep one active CNI config per node | Every `kubeadm` or self-managed cluster | The runtime loads a predictable plugin chain instead of an older file that sorts first |
| **Lesson advice.** Standardize runtime checks on `crictl` | Any node running containerd or CRI-O | `crictl` speaks the same CRI socket as the kubelet |
| **Lesson advice.** Set the cgroup driver in the runtime on fresh or replacement node images | Nodes on containerd 2.x or CRI-O | The kubelet adopts the runtime's answer via `RuntimeConfig`, leaving one source of truth without switching a joined node in place |
| **Lesson advice.** Monitor CSI controllers and node plugins separately | Any cluster using CSI drivers | Provision/attach failures live in the controller; mount failures live in the node DaemonSet |

| Anti-Pattern | What Goes Wrong | Better Alternative |
| --- | --- | --- |
| Leaving old CNI config files in `/etc/cni/net.d/` | With default single-config loading, a stale file sorting earlier hijacks sandbox networking ([`go-cni/opts.go`](https://github.com/containerd/go-cni/blob/main/opts.go#L213-L225)) | **Lesson advice.** Confirm the active CNI plugin, move or remove stale files from `/etc/cni/net.d/`, and verify only the intended config remains |
| Relying on `docker ps` on CRI nodes | Current nodes may not run Docker Engine at all ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)) | **Lesson advice.** Check `kubectl get nodes -o wide` and inspect containers with `crictl` |
| Assuming every CNI enforces `NetworkPolicy` | Plugins without policy support accept the object and silently ignore it ([Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/)) | **Lesson advice.** Confirm plugin capability and verify both allowed and denied paths |
| Restarting `kubelet` before reading logs | A restart can clear or mask the error you needed to diagnose | **Lesson advice.** Capture node conditions, Pod events, and logs before changing state |

---

## Decision Framework

**Lesson advice.** Use this map to match a cluster symptom to the interface and first evidence command.

| Symptom | First Interface to Suspect | Evidence to Gather | Next Move |
| --- | --- | --- | --- |
| Node `NotReady` with runtime message | **CRI** | `journalctl -u kubelet`, `systemctl status containerd`, `crictl info` | **Lesson advice.** Restore the runtime service or fix `containerRuntimeEndpoint` |
| Node `NotReady` with `NetworkReady=false` | **CNI** | Node `Ready` message, `/etc/cni/net.d/`, CNI DaemonSet on that node | **Lesson advice.** Install the CNI plugin or restore its node config |
| Pod stuck in `ContainerCreating` with `FailedCreatePodSandBox` or `NetworkNotReady` | **CNI** | Pod events, `/opt/cni/bin/`, CNI agent logs on that node | **Lesson advice.** Fix CNI binaries, agent Pod, or IPAM exhaustion |
| Pod `Running` but cross-node traffic fails | **CNI** | Pod IPs, host routes, CNI logs, `NetworkPolicy`, firewalls | **Lesson advice.** Trace routing, overlay encapsulation, policy, or firewall rules |
| PVC `Pending` with provisioning event | **CSI** | PVC events, `StorageClass` provisioner, CSI controller logs | **Lesson advice.** Check provisioner name, controller health, or backend credentials |
| Pod fails to mount a volume (`FailedMount`) | Volume source (**CSI** if backed by a CSI PV) | Pod events (named volume), Pod volume spec and PV source; for CSI PVs, `CSINode`, `VolumeAttachment`, and node plugin logs | **Lesson advice.** Identify the failed volume's source first (for example, a missing `ConfigMap` needs no CSI driver); for CSI PVs, check driver registration and mount dependencies on that node |
| Image pulled, container exits immediately | **CRI** and workload | `crictl inspect`, container logs, Pod events | **Lesson advice.** Separate a runtime error from an application command/config bug |

---

## Did You Know?

- Docker-built images still work after Kubernetes 1.24 removed dockershim because OCI image format compatibility is separate from the kubelet's CRI runtime protocol ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/), [Dockershim Removal FAQ](https://v1-37.docs.kubernetes.io/blog/2022/02/17/dockershim-faq/)). <!-- exam-version-literal: historical 1.24 -->
- With default settings, containerd and CRI-O pick the first file in `/etc/cni/net.d/` in lexical filename order, which is why plugins prefix filenames with numbers such as `10-kindnet.conflist` ([`go-cni/opts.go`](https://github.com/containerd/go-cni/blob/main/opts.go#L213-L225), [`crio.conf.5.md`](https://github.com/cri-o/cri-o/blob/main/docs/crio.conf.5.md)).
- The in-tree `portworxVolume` driver was removed in Kubernetes v1.36 with redirection to `pxd.portworx.com`, joining earlier redirected cloud drivers (`awsElasticBlockStore` and `azureDisk` in v1.27, `gcePersistentDisk` in v1.28, `vsphereVolume` in v1.30) and non-redirected removals (`scaleIO` in v1.22, `storageos` in v1.25, `glusterfs` in v1.26, `rbd` in v1.31) ([Removed volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#removed-volume-types)). <!-- exam-version-literal: historical 1.22 1.25 1.26 1.27 1.28 1.30 1.31 1.36 -->
- The kubelet creates a `CSINode` object for its node at startup even when no CSI driver is installed, so `DRIVERS: 0` is normal on a cluster without CSI ([`pkg/volume/csi/csi_plugin.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/csi/csi_plugin.go#L355-L396)).

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
| --- | --- | --- |
| Skipping CNI installation after `kubeadm init` | `kubeadm` leaves Pod networking to the operator ([Creating a cluster with kubeadm](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/)) | **Lesson advice.** Install a supported CNI plugin and confirm node and CoreDNS readiness |
| Leaving multiple CNI config files in `/etc/cni/net.d/` | Old configs survive migrations or tests | **Lesson advice.** Confirm the active CNI DaemonSet, keep only its intended `.conflist`/`.conf` file, and move or remove stale files |
| Using `docker ps` to inspect kubelet containers | Habit from older dockershim clusters | **Lesson advice.** Check `kubectl get nodes -o wide` and use `crictl` |
| Changing kubelet `cgroupDriver` and expecting it to win | Older guides predate `KubeletCgroupDriverFromCRI` ([`kube_features.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go#L1748-L1752)) | **Lesson advice.** Set the driver in the runtime on fresh or replacement nodes (avoid switching a joined node in place) and verify the kubelet log line |
| Debugging a `Pending` PVC from the Pod logs first | The Pod cannot start until its claim binds and mounts | **Lesson advice.** Inspect PVC events, the `StorageClass`, and CSI controller logs first |
| Reading only CSI controller logs for `FailedMount` | `FailedMount` can come from a non-CSI volume (such as a missing `ConfigMap`), and CSI mounts happen on the worker node | **Lesson advice.** Check the volume named in Pod events first; for a CSI-backed PV, check `CSINode` and that node's CSI node plugin logs |

---

## Quiz

<details>
<summary>1. Your team migrated a lab cluster from Flannel to Cilium. A developer asks whether every Deployment manifest must be rewritten because the network plugin changed. What do you answer?</summary>

No application manifest rewrite is required just because the CNI implementation changed. Kubernetes delegates Pod networking through the CNI contract, so Pods still receive IP addresses and Services still route traffic through the same Kubernetes abstractions ([Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/)). Swapping an extension implementation still leaves platform state—routes, IP allocation, volume attachments, and provider state—to migrate and verify, and operational behavior such as `NetworkPolicy` enforcement and kernel requirements can change, so **Lesson advice.** plan migrations with compatibility notes, maintenance windows, rollback steps, and tests that verify existing Pods, new Pods, existing volumes, and new PVCs instead of editing workload specs.

</details>

<details>
<summary>2. A cluster migrated from Flannel to Calico, and the Calico DaemonSet Pod on a worker node is healthy. After a node reboot, new Pods on that node stay in <code>ContainerCreating</code> with <code>FailedCreatePodSandBox</code> events referencing Flannel. The node has both <code>10-calico.conflist</code> and <code>05-flannel.conflist</code> in <code>/etc/cni/net.d/</code>. What is the problem and fix?</summary>

Stale CNI configuration selection. With default settings, the runtime picks the first eligible configuration file in lexical order ([`go-cni/opts.go`](https://github.com/containerd/go-cni/blob/main/opts.go#L213-L225)), so `05-flannel.conflist` sorts before `10-calico.conflist` and invokes a Flannel plugin chain that does not match the running Calico agents. First confirm from the Pod events and active CNI DaemonSet that Calico is the intended plugin, then move the stale `05-flannel.conflist` out of `/etc/cni/net.d/` so only the intended Calico configuration remains, and recreate the stuck Pods. **Lesson advice.** Also check node bootstrap automation so the stale file does not return on reboot or rebuild.

</details>

<details>
<summary>3. A PersistentVolumeClaim stays <code>Pending</code> for several minutes. <code>kubectl get csidrivers</code> lists the expected driver and the controller Pods are Running. Where do you look next?</summary>

**Lesson advice.** Run `kubectl describe pvc PVC_NAME` first, then compare the claim's `storageClassName` against `kubectl get storageclasses` and read the CSI controller's provisioner sidecar and driver logs.

The PVC Events section shows which provisioner was requested and what error occurred, or whether the claim is waiting for a Pod because `volumeBindingMode` is `WaitForFirstConsumer` ([Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/)). A `CSIDriver` object only describes driver capabilities, and `CSINode` only lists node-side driver registration; neither confirms that a volume was created.

</details>

<details>
<summary>4. A colleague upgrades from Kubernetes 1.23 to a current release and panics because <code>docker ps</code> no longer works on nodes, even though Pods are still Running. What do you tell them? <!-- exam-version-literal: historical 1.23 --></summary>

Containers and images did not disappear. Kubernetes removed dockershim in 1.24, so the kubelet talks to a CRI runtime such as containerd or CRI-O instead of Docker Engine ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)). Use `crictl ps` on the node to inspect running containers ([Debugging Kubernetes nodes with crictl](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/crictl/)). Docker-built OCI images continue to run unchanged ([Dockershim Removal FAQ](https://v1-37.docs.kubernetes.io/blog/2022/02/17/dockershim-faq/)). <!-- exam-version-literal: historical 1.24 -->

</details>

<details>
<summary>5. A Pod is Running, and traffic to a Pod on the same node works, but traffic to a Pod on another node times out. Which interface should you investigate first?</summary>

Investigate **CNI** data-path behavior first, not CRI. The containers are already running and local Pod traffic works, which narrows the fault to cross-node routing, overlay encapsulation, `NetworkPolicy`, node firewalls, or cloud security groups. **Lesson advice.** Check Pod IPs, host routes, CNI DaemonSet logs on both nodes, and any active `NetworkPolicy` objects.

</details>

<details>
<summary>6. A Pod using a <code>Bound</code> CSI-backed PVC fails with <code>FailedMount</code> on only one worker node while the PVC and PV look healthy. What do you verify and inspect first?</summary>

**Lesson advice.** First read the `FailedMount` event to confirm the failing volume is the CSI-backed PVC rather than another volume on the same Pod (such as a missing `ConfigMap` or `Secret`). Once confirmed, inspect the **CSI node plugin** Pod on the worker node where the Pod was scheduled, along with that node's `CSINode` object; check `VolumeAttachment` and controller logs if attach state is also in question.

A `Bound` PVC means Kubernetes matched the claim to a PV (whether dynamically provisioned or statically created) ([Persistent Volumes: Binding](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#binding)). Staging and mounting the volume into the container are node-side steps, so a single-node mount failure points to node plugin health, driver registration in `CSINode`, host mount tools, or device attachment on that node.

</details>

<details>
<summary>7. A new worker joins a {{exam-version cka}} cluster. Its kubelet config sets <code>cgroupDriver: cgroupfs</code>, while containerd 2.x is configured with <code>SystemdCgroup = true</code>. Which cgroup driver does the kubelet use, and how do you prove it?</summary>

The kubelet uses `systemd`. With `KubeletCgroupDriverFromCRI` GA and locked on since 1.34 ([`kube_features.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go#L1748-L1752)), the kubelet reads the driver from the runtime through the `RuntimeConfig` CRI RPC and uses its kubelet config value only as a fallback for runtimes that lack that call ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)). Prove it from the kubelet log line `Using cgroup driver setting received from the CRI runtime` with `cgroupDriver="systemd"` ([`cmd/kubelet/app/server.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubelet/app/server.go#L1502)). <!-- exam-version-literal: historical 1.34 -->

</details>

---

## Hands-On Exercise

This exercise inspects CRI, CNI, and CSI in a disposable `kind` cluster from Kubernetes objects down to node-level files, breaks CNI configuration on purpose, and restores it. Every command targets only the private cluster and temporary directory created by Setup.

Each task has a **Goal**, a **Hint**, a hidden **Solution**, and a **Check** block that either verifies your saved answer or prints the live cluster state to compare against the expected output. Try each task yourself before opening the solution.

### Setup

Requirements: Docker with a running daemon, `kind` v0.33.0, a Linux host with cgroup v2 (the 1.37 kubelet refuses to start on cgroup v1 by default), and a `kubectl` client between 1.36 and 1.38 (within one minor version of the 1.37 cluster, [Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)). Run the entire exercise in one Bash session. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The Setup block refuses to run if this shell already holds lab state, if `kubectl` is outside 1.36–1.38, if `kind` is not installed, if Docker does not report a daemon ID, or if Docker cannot list networks. It defines an `extlab` wrapper that sets `KUBERC=off` (ignoring personal `kuberc` defaults and aliases) and targets only the lab kubeconfig, context, and `ext-lab` namespace. It creates a private directory with `mktemp -d`, derives a unique cluster and Docker network name from its suffix, confirms that no Docker network with that name already exists (so `kind` never modifies the shared `kind` network or an inherited `KIND_EXPERIMENTAL_DOCKER_NETWORK`), records the Docker daemon ID in `$EXTLAB_DIR/docker-id` before creating the cluster, creates a single-node Kubernetes 1.37 cluster on that dedicated Docker network using the digest-pinned `kindest/node:v1.37.0` image from `docs/pins/kubernetes.yaml` ([kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)), writes its kubeconfig only to `$EXTLAB_DIR/kubeconfig`, sets `EXTLAB_CREATED=true` for Cleanup, waits until the node is `Ready`, `kindnet` has rolled out, and `coredns` is `Available`, creates the `ext-lab` namespace, checks the server version, and only then sets `EXTLAB_NODE` and `EXTLAB_READY=true` to unlock the `extlab` helper and the tasks below. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

```bash
extlab() {
  [[ ${EXTLAB_READY:-} == true ]] || { echo 'Setup did not finish; run the Setup block first.' >&2; return 1; }
  KUBERC=off command kubectl --kubeconfig "${EXTLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "${EXTLAB_DIR:?run the Setup block first}/cache" \
    --context "kind-${EXTLAB_CLUSTER:?run the Setup block first}" --namespace ext-lab "$@"
}
extlab_minor=$(KUBERC=off command kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${EXTLAB_CREATED:-} || -n ${EXTLAB_READY:-} || -n ${EXTLAB_DIR:-} ]]; then
  echo "This shell already has Setup state for '${EXTLAB_CLUSTER:-unknown}'. Follow the Cleanup block if EXTLAB_CREATED is true or the failed-Setup recovery instructions below otherwise." >&2; false
elif [[ -z $extlab_minor || $extlab_minor -lt 36 || $extlab_minor -gt 38 ]]; then
  echo "kubectl client minor '${extlab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! command -v kind >/dev/null 2>&1; then
  echo "kind is not installed; install kind v0.33.0 first." >&2; false
elif ! EXTLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $EXTLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset EXTLAB_DOCKER_ID; false
elif ! extlab_nets=$(docker network ls --format '{{.Name}}' 2>/dev/null); then
  echo 'Docker could not list networks; fix Docker access before running Setup.' >&2
  unset EXTLAB_DOCKER_ID extlab_nets; false
else
  EXTLAB_DIR=$(mktemp -d /tmp/cka-extlab.XXXXXXXX) &&
    EXTLAB_CLUSTER=cka-extlab-$(printf %s "${EXTLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    if [[ -n ${EXTLAB_CLUSTER:-} ]] && grep -qx -- "$EXTLAB_CLUSTER" <<<"$extlab_nets"; then echo "Docker network $EXTLAB_CLUSTER already exists; run Setup again for a new name." >&2; rmdir -- "${EXTLAB_DIR:?run the Setup block first}" && unset EXTLAB_DIR EXTLAB_CLUSTER EXTLAB_DOCKER_ID extlab_minor extlab_nets; false; fi &&
    [[ ${EXTLAB_DIR:-} =~ ^/tmp/cka-extlab\.[[:alnum:]]{8}$ && -d $EXTLAB_DIR && -n ${EXTLAB_DOCKER_ID:-} ]] && printf '%s\n' "$EXTLAB_DOCKER_ID" > "$EXTLAB_DIR/docker-id" &&
    printf 'EXTLAB_DIR=%s\nEXTLAB_CLUSTER=%s\n%s\n' "$EXTLAB_DIR" "$EXTLAB_CLUSTER" 'EXTLAB_DOCKER_ID=$(<"$EXTLAB_DIR/docker-id")' &&
    KIND_EXPERIMENTAL_PROVIDER=docker KIND_EXPERIMENTAL_DOCKER_NETWORK="${EXTLAB_CLUSTER:?run the Setup block first}" kind create cluster --name "${EXTLAB_CLUSTER:?run the Setup block first}" --kubeconfig "${EXTLAB_DIR:?run the Setup block first}/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    EXTLAB_CREATED=true &&
    mkdir -p "${EXTLAB_DIR:?run the Setup block first}/answers" &&
    extlab_node=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name "${EXTLAB_CLUSTER:?run the Setup block first}") &&
    [[ $extlab_node == "$EXTLAB_CLUSTER-control-plane" ]] &&
    KUBERC=off command kubectl --kubeconfig "${EXTLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${EXTLAB_DIR:?run the Setup block first}/cache" --context "kind-${EXTLAB_CLUSTER:?run the Setup block first}" wait --for=condition=Ready "node/$extlab_node" --timeout=180s &&
    KUBERC=off command kubectl --kubeconfig "${EXTLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${EXTLAB_DIR:?run the Setup block first}/cache" --context "kind-${EXTLAB_CLUSTER:?run the Setup block first}" -n kube-system rollout status daemonset/kindnet --timeout=180s &&
    KUBERC=off command kubectl --kubeconfig "${EXTLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${EXTLAB_DIR:?run the Setup block first}/cache" --context "kind-${EXTLAB_CLUSTER:?run the Setup block first}" -n kube-system wait --for=condition=Available deployment/coredns --timeout=180s &&
    KUBERC=off command kubectl --kubeconfig "${EXTLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${EXTLAB_DIR:?run the Setup block first}/cache" --context "kind-${EXTLAB_CLUSTER:?run the Setup block first}" create namespace ext-lab &&
    KUBERC=off command kubectl --kubeconfig "${EXTLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${EXTLAB_DIR:?run the Setup block first}/cache" --context "kind-${EXTLAB_CLUSTER:?run the Setup block first}" version &&
    EXTLAB_NODE=$extlab_node &&
    EXTLAB_READY=true &&
    unset extlab_minor extlab_node extlab_nets
fi
```

Continue only when Setup prints `EXTLAB_DIR=...`, `EXTLAB_CLUSTER=...`, `EXTLAB_DOCKER_ID=...`, `condition met` for both the node and CoreDNS, `namespace/ext-lab created`, and `Server Version: v1.37.0`.

If Setup fails before creating a directory (for example, missing `kind`, an unsupported `kubectl` client, or Docker not answering), fix the reported prerequisite and run Setup again. If Setup fails after printing `EXTLAB_DIR=...`, recover according to which stage stopped:

- **Failed after `kind create cluster` succeeded** (`EXTLAB_CREATED` is `true`, `EXTLAB_READY` is unset): run the Cleanup block, then run Setup again.
- **Failed because nodes already exist for that name, or both `kind get clusters` and `docker network ls --format '{{.Name}}'` succeed and neither lists `$EXTLAB_CLUSTER`**: do not delete any other cluster or network; clean the unused directory and shell state with `[[ ${EXTLAB_DIR:-} =~ ^/tmp/cka-extlab\.[[:alnum:]]{8}$ && -f $EXTLAB_DIR/docker-id ]] && extlab_kept_id=$(<"$EXTLAB_DIR/docker-id") && rm -f -- "${EXTLAB_DIR:?run the Setup block first}/kubeconfig" "${EXTLAB_DIR:?run the Setup block first}/kubeconfig.lock" && { [[ ${EXTLAB_DIR:-} =~ ^/tmp/cka-extlab\.[[:alnum:]]{8}$ && -d $EXTLAB_DIR && -n ${extlab_kept_id:-} ]] && rm -f -- "$EXTLAB_DIR/docker-id" && rmdir -- "$EXTLAB_DIR" && unset EXTLAB_DIR EXTLAB_CLUSTER EXTLAB_DOCKER_ID EXTLAB_READY extlab_minor extlab_nets extlab_node extlab_kept_id || { [[ -d ${EXTLAB_DIR:-} && -n ${extlab_kept_id:-} ]] && printf '%s\n' "$extlab_kept_id" > "$EXTLAB_DIR/docker-id"; false; }; }`, then run Setup again.
- **Failed during `kind create cluster` while `$EXTLAB_CLUSTER` is listed by `kind get clusters` or `docker network ls --format '{{.Name}}'`**: confirm `docker info --format '{{.ID}}'` still prints `$EXTLAB_DOCKER_ID` and that the listing succeeds (if `kind get clusters` or `docker network ls` fails, keep the directory and variables until Docker answers again). When you know this Setup created it, run `EXTLAB_CREATED=true` and the Cleanup block, then run Setup again.

Every command below uses `extlab` (which requires `EXTLAB_READY=true`) or `docker exec "${EXTLAB_NODE:?run the Setup block first}"` (set only when Setup finishes), so copying a line or block into a fresh shell—or after an incomplete Setup—stops rather than touching another cluster or your host.

### Task 1: Identify the Container Runtime from the API

**Goal:** Inspect the cluster node through the Kubernetes API and save its exact `status.nodeInfo.containerRuntimeVersion` string to `$EXTLAB_DIR/answers/task1-runtime.txt`.

<details>
<summary>Hint</summary>

Use `extlab get nodes -o wide` to view the `CONTAINER-RUNTIME` column, then extract `.status.nodeInfo.containerRuntimeVersion` with `-o jsonpath` and redirect it to `$EXTLAB_DIR/answers/task1-runtime.txt`.

</details>

<details>
<summary>Solution</summary>

```bash
(
  extlab get nodes -o wide &&
  rt=$(extlab get node "${EXTLAB_NODE:?run the Setup block first}" \
    -o jsonpath='{.status.nodeInfo.containerRuntimeVersion}') &&
  [[ -n $rt ]] &&
  printf '%s\n' "$rt" | tee "${EXTLAB_DIR:?run the Setup block first}/answers/task1-runtime.txt"
)
```

Expected: one `Ready` node named `<cluster name>-control-plane` running `v1.37.0` with `containerd://2.3.4` (the containerd version built into the [kind v0.33.0 base image](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/Dockerfile)).

</details>

**Check Task 1:**

```bash
(
  ans="${EXTLAB_DIR:?run the Setup block first}/answers/task1-runtime.txt"
  if actual_rt=$(extlab get node "${EXTLAB_NODE:?run the Setup block first}" -o jsonpath='{.status.nodeInfo.containerRuntimeVersion}') \
    && [[ -n $actual_rt && $actual_rt == containerd://* && -f $ans && $(<"$ans") == "$actual_rt" ]]; then
    echo "Task 1 passed: $(<"$ans")"
  else
    echo "Task 1 failed: expected '${actual_rt:-missing}' in task1-runtime.txt, got '$([[ -f $ans ]] && cat "$ans" || echo empty)'" >&2
    false
  fi
)
```

### Task 2: Inspect CRI and the cgroup Driver Inside the Node

The kind v0.33.0 node image bundles `crictl` v1.36.0 with `/etc/crictl.yaml` pointing at `unix:///run/containerd/containerd.sock` ([kind base Dockerfile](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/Dockerfile#L160), [kind `crictl.yaml`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/files/etc/crictl.yaml)). <!-- exam-version-literal: example 1.36 -->

**Goal:** Inside `$EXTLAB_NODE`, inspect `/etc/crictl.yaml`, `crictl version`, `crictl info` (`RuntimeReady` and `NetworkReady`), `crictl pods`, `crictl ps`, `/sys/fs/cgroup`, `/var/lib/kubelet/config.yaml`, and the kubelet journal line for the cgroup driver. Save one summary line in the format `api=<RuntimeApiVersion> cgroup=<fs-type> driver=<cgroupDriver>` to `$EXTLAB_DIR/answers/task2-cri.txt`.

<details>
<summary>Hint</summary>

Run `docker exec "$EXTLAB_NODE"` with `crictl version`, `crictl info`, `stat -fc %T /sys/fs/cgroup`, `grep -E '^cgroupDriver' /var/lib/kubelet/config.yaml`, and `journalctl -u kubelet --no-pager | grep "cgroup driver setting received"`.

</details>

<details>
<summary>Solution</summary>

```bash
(
  docker exec "${EXTLAB_NODE:?run the Setup block first}" cat /etc/crictl.yaml &&
  ver=$(docker exec "${EXTLAB_NODE:?run the Setup block first}" crictl version) &&
  printf '%s\n' "$ver" &&
  info=$(docker exec "${EXTLAB_NODE:?run the Setup block first}" crictl info) &&
  grep -B1 -E '"type": "(RuntimeReady|NetworkReady)"' <<<"$info" &&
  docker exec "${EXTLAB_NODE:?run the Setup block first}" crictl pods &&
  docker exec "${EXTLAB_NODE:?run the Setup block first}" crictl ps &&
  cg_fs=$(docker exec "${EXTLAB_NODE:?run the Setup block first}" stat -fc %T /sys/fs/cgroup) &&
  printf '%s\n' "$cg_fs" &&
  docker exec "${EXTLAB_NODE:?run the Setup block first}" grep -E '^cgroupDriver' /var/lib/kubelet/config.yaml &&
  jlog=$(docker exec "${EXTLAB_NODE:?run the Setup block first}" journalctl -u kubelet --no-pager) &&
  grep "cgroup driver setting received" <<<"$jlog" &&
  cri_api=$(awk '/^RuntimeApiVersion:/ {print $2}' <<<"$ver") &&
  cg_drv=$(grep -o 'cgroupDriver="[^"]*"' <<<"$jlog" | tail -n 1 | cut -d\" -f2) &&
  [[ -n $cri_api && -n $cg_fs && -n $cg_drv ]] &&
  printf 'api=%s cgroup=%s driver=%s\n' "$cri_api" "$cg_fs" "$cg_drv" \
    | tee "${EXTLAB_DIR:?run the Setup block first}/answers/task2-cri.txt"
)
```

Expected: `runtime-endpoint: unix:///run/containerd/containerd.sock`, `RuntimeName: containerd`, `RuntimeVersion: v2.3.4`, `RuntimeApiVersion: v1`, both `RuntimeReady` and `NetworkReady` with `"status": true`, `cgroup2fs`, `cgroupDriver: systemd`, and `Using cgroup driver setting received from the CRI runtime` with `cgroupDriver="systemd"`, producing `api=v1 cgroup=cgroup2fs driver=systemd`.

</details>

**Check Task 2:**

```bash
(
  ans="${EXTLAB_DIR:?run the Setup block first}/answers/task2-cri.txt"
  if ver=$(docker exec "${EXTLAB_NODE:?run the Setup block first}" crictl version) \
    && exp_api=$(awk '/^RuntimeApiVersion:/ {print $2}' <<<"$ver") \
    && exp_cg=$(docker exec "$EXTLAB_NODE" stat -fc %T /sys/fs/cgroup) \
    && jlog=$(docker exec "$EXTLAB_NODE" journalctl -u kubelet --no-pager) \
    && exp_drv=$(grep -o 'cgroupDriver="[^"]*"' <<<"$jlog" | tail -n 1 | cut -d\" -f2) \
    && [[ -n $exp_api && -n $exp_cg && -n $exp_drv && -f $ans && $(<"$ans") == "api=$exp_api cgroup=$exp_cg driver=$exp_drv" ]]; then
    echo "Task 2 passed: $(<"$ans")"
  else
    echo "Task 2 failed: task2-cri.txt does not match the node's CRI API version, cgroup filesystem, and kubelet cgroup driver" >&2
    false
  fi
)
```

### Task 3: Identify the CNI Plugin and Its Node Files

**Goal:** List the `kube-system` DaemonSets and `kindnet` Pods, inspect `/etc/cni/net.d/` and `/opt/cni/bin/` inside `$EXTLAB_NODE`, read the active CNI config file, and save `<config-filename> <cniVersion>` to `$EXTLAB_DIR/answers/task3-cni.txt`.

<details>
<summary>Hint</summary>

Use `extlab -n kube-system get daemonsets` and `docker exec "$EXTLAB_NODE" ls /etc/cni/net.d/ /opt/cni/bin/`. Inspect `10-kindnet.conflist` for its `"cniVersion"` field.

</details>

<details>
<summary>Solution</summary>

```bash
(
  extlab -n kube-system get daemonsets &&
  extlab -n kube-system get pods -l app=kindnet -o wide &&
  docker exec "${EXTLAB_NODE:?run the Setup block first}" ls /etc/cni/net.d/ /opt/cni/bin/ &&
  docker exec "${EXTLAB_NODE:?run the Setup block first}" cat /etc/cni/net.d/10-kindnet.conflist &&
  cni_list=$(docker exec "${EXTLAB_NODE:?run the Setup block first}" ls /etc/cni/net.d/) &&
  cni_file=$(head -n 1 <<<"$cni_list") &&
  [[ -n $cni_file ]] &&
  cni_ver=$(docker exec "${EXTLAB_NODE:?run the Setup block first}" sed -n 's/.*"cniVersion": *"\([^"]*\)".*/\1/p' "/etc/cni/net.d/$cni_file") &&
  [[ -n $cni_ver ]] &&
  printf '%s %s\n' "$cni_file" "$cni_ver" \
    | tee "${EXTLAB_DIR:?run the Setup block first}/answers/task3-cni.txt"
)
```

Expected: `kindnet` and `kube-proxy` DaemonSets are ready, `/etc/cni/net.d/` contains `10-kindnet.conflist`, `/opt/cni/bin/` contains `host-local`, `loopback`, `portmap`, and `ptp`, and `10-kindnet.conflist` declares `"cniVersion": "0.3.1"` chaining `ptp` (`host-local` IPAM on `10.244.0.0/24`) and `portmap` ([kindnet `cni.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/kindnetd/cmd/kindnetd/cni.go#L83-L90)). Seeing `"0.3.1"` does not contradict Part 3's v0.4.0+ requirement: the `containernetworking/plugins` v1.9.1 binaries bundled in `kind` v0.33.0 support CNI specs v0.4.0+ and v1.0.0 even though `kindnetd`'s config template still writes `"0.3.1"` ([kind base Dockerfile](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/Dockerfile#L173)).

</details>

**Check Task 3:**

```bash
(
  ans="${EXTLAB_DIR:?run the Setup block first}/answers/task3-cni.txt"
  if cni_list=$(docker exec "${EXTLAB_NODE:?run the Setup block first}" ls /etc/cni/net.d/) \
    && exp_file=$(head -n 1 <<<"$cni_list") \
    && [[ -n $exp_file ]] \
    && exp_ver=$(docker exec "$EXTLAB_NODE" sed -n 's/.*"cniVersion": *"\([^"]*\)".*/\1/p' "/etc/cni/net.d/$exp_file") \
    && [[ -n $exp_ver && -f $ans && $(<"$ans") == "$exp_file $exp_ver" ]] \
    && docker exec "$EXTLAB_NODE" test -x /opt/cni/bin/loopback; then
    echo "Task 3 passed: $(<"$ans")"
  else
    echo "Task 3 failed: task3-cni.txt does not match the active CNI config or /opt/cni/bin/loopback is missing" >&2
    false
  fi
)
```

### Task 4: Prove Pod-to-Pod Networking

**Goal:** Create two Pods named `test1` and `test2` using `nginx:1.30` in the `ext-lab` namespace, wait until both are `Ready`, curl `test2`'s Pod IP directly from `test1`, and save the `<title>...</title>` line to `$EXTLAB_DIR/answers/task4-podnet.txt`.

<details>
<summary>Hint</summary>

Create both Pods with `extlab run`, wait with `extlab wait --for=condition=Ready`, read `test2`'s `.status.podIP`, capture `body=$(extlab exec test1 -- curl -fsS --max-time 5 "http://$ip2")` so a failed request cannot pass, and extract `<title>.*</title>` with `grep -o`.

</details>

<details>
<summary>Solution</summary>

```bash
(
  extlab run test1 --image=nginx:1.30 &&
  extlab run test2 --image=nginx:1.30 &&
  extlab wait --for=condition=Ready pod/test1 pod/test2 --timeout=120s &&
  extlab get pods -o wide &&
  ip2=$(extlab get pod test2 -o jsonpath='{.status.podIP}') &&
  [[ -n $ip2 ]] &&
  body=$(extlab exec test1 -- curl -fsS --max-time 5 "http://$ip2") &&
  title=$(grep -o '<title>.*</title>' <<<"$body") &&
  [[ -n $title ]] &&
  printf '%s\n' "$title" | tee "${EXTLAB_DIR:?run the Setup block first}/answers/task4-podnet.txt"
)
```

Expected: both Pods become `Ready` with distinct `10.244.0.x` IP addresses, and `test1` prints `<title>Welcome to nginx!</title>` over a direct Pod-IP path (proving CNI without involving DNS or Services).

</details>

**Check Task 4:**

```bash
extlab get pods test1 test2 -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,HOSTNET:.spec.hostNetwork,IP:.status.podIP'
extlab exec test1 -- curl -fsS --max-time 5 "http://$(extlab get pod test2 -o jsonpath='{.status.podIP}')"
cat "${EXTLAB_DIR:?run the Setup block first}/answers/task4-podnet.txt"
```

Expected output: `test1` and `test2` both show `READY` `True`, `HOSTNET` `<none>`, and distinct `10.244.0.x` IPs; `curl` prints the nginx welcome page containing `<title>Welcome to nginx!</title>`; and `task4-podnet.txt` prints `<title>Welcome to nginx!</title>`.
If either Pod shows `HOSTNET` `true`, lacks a distinct Pod IP, fails the `curl` request, or `task4-podnet.txt` is missing or different, Task 4 is incomplete.

### Task 5: Follow the Storage Path

**Goal:** Inspect `csidrivers`, `csinodes`, and `storageclass`. Create a 1Gi `ReadWriteOnce` PVC named `data` and observe its `Pending` (`WaitForFirstConsumer`) state. Create a Pod named `writer` (container `app`, image `nginx:1.30`) mounting `data` at `/data`, wait for `writer` to become `Ready`, write `extension-interfaces` to `/data/proof`, and save `<provisioned-by> csi=[<spec.csi.driver>]` to `$EXTLAB_DIR/answers/task5-storage.txt`.

<details>
<summary>Hint</summary>

Apply the PVC first, check `extlab get pvc data` and `extlab describe pvc data`, then apply Pod `writer`, wait for it to be `Ready`, write `/data/proof` with `extlab exec`, and read `.metadata.annotations.pv\.kubernetes\.io/provisioned-by` and `.spec.csi.driver` from the bound PV.

</details>

<details>
<summary>Solution</summary>

```bash
(
  extlab get csidrivers &&
  extlab get csinodes &&
  extlab get storageclass &&
  extlab apply -f - <<'EOF' &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: data
spec:
  accessModes: ["ReadWriteOnce"]
  resources:
    requests:
      storage: 1Gi
EOF
  extlab get pvc data &&
  pvc_desc=$(extlab describe pvc data) &&
  sed -n '/^Events:/,$p' <<<"$pvc_desc" &&
  extlab apply -f - <<'EOF' &&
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
  extlab wait --for=condition=Ready pod/writer --timeout=180s &&
  extlab get pvc data &&
  extlab exec writer -- sh -c 'echo extension-interfaces > /data/proof && cat /data/proof' &&
  pv=$(extlab get pvc data -o jsonpath='{.spec.volumeName}') &&
  [[ -n $pv ]] &&
  prov=$(extlab get pv "$pv" -o jsonpath='{.metadata.annotations.pv\.kubernetes\.io/provisioned-by}') &&
  csidrv=$(extlab get pv "$pv" -o jsonpath='{.spec.csi.driver}') &&
  [[ -n $prov ]] &&
  printf '%s csi=[%s]\n' "$prov" "$csidrv" \
    | tee "${EXTLAB_DIR:?run the Setup block first}/answers/task5-storage.txt"
)
```

Expected: `get csidrivers` prints `No resources found`; `get csinodes` shows `DRIVERS` `0`; `standard (default)` uses `rancher.io/local-path` with `Delete` and `WaitForFirstConsumer`; `data` starts `Pending` waiting for a first consumer, and submitting `writer` triggers delayed binding so `data` becomes `Bound` and the volume is mounted before `writer`'s container starts; `/data/proof` contains `extension-interfaces`; and the summary line is `rancher.io/local-path csi=[]` (proving `kind` uses a non-CSI external provisioner, [kind `const_storage.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_storage.go)).

</details>

**Check Task 5:**

```bash
extlab get pvc data -o custom-columns='PVC:.metadata.name,PHASE:.status.phase,PV:.spec.volumeName' && extlab get pv "$(extlab get pvc data -o jsonpath='{.spec.volumeName}')" -o jsonpath='provisioned-by={.metadata.annotations.pv\.kubernetes\.io/provisioned-by} csi=[{.spec.csi.driver}]{"\n"}' && extlab get csidrivers
extlab get pod writer -o jsonpath='{range .spec.containers[*]}container={.name} mount={.volumeMounts[?(@.mountPath=="/data")].name}{"\n"}{end}{range .spec.volumes[*]}volume={.name} claim={.persistentVolumeClaim.claimName}{"\n"}{end}'
extlab exec writer -c app -- cat /data/proof && cat "${EXTLAB_DIR:?run the Setup block first}/answers/task5-storage.txt"
```

Expected output: `data` shows `PHASE` `Bound` with a `pvc-...` volume, the PV prints `provisioned-by=rancher.io/local-path csi=[]`, and `get csidrivers` prints `No resources found`; `writer` shows `container=app` with a `mount=` name whose matching `volume=` line has `claim=data` (in the Solution above, `mount=data` and `volume=data claim=data`); container `app` prints `extension-interfaces` from `/data/proof`; and `task5-storage.txt` matches the PV's `rancher.io/local-path csi=[]`.
If `data` stays `Pending`, the PV lacks `provisioned-by=rancher.io/local-path` or reports a non-empty CSI driver, `container=app` has an empty `mount=` or its volume does not resolve to `claim=data`, `/data/proof` is missing in container `app`, or `task5-storage.txt` differs from the PV values, Task 5 is incomplete.

### Task 6: Break and Restore the CNI Configuration

This task intentionally makes the lab node `NotReady`. **Lesson advice.** Run it only in this disposable lab cluster and complete Step 6b promptly. On a multi-node cluster, the node lifecycle controller adds a `node.kubernetes.io/not-ready:NoExecute` taint (ordinary Pods without an explicit toleration receive a default 300-second toleration from the `DefaultTolerationSeconds` admission controller, while DaemonSet Pods carry their own tolerations, [Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/)). On this single-node 1.37 cluster, all nodes become unhealthy at once, so the controller halts evictions and removes the `NoExecute` taint while keeping `NoSchedule` ([Nodes: rate limits on eviction](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/nodes/#rate-limits-on-eviction), [`node_lifecycle_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/nodelifecycle/node_lifecycle_controller.go)). <!-- exam-version-literal: historical 1.37 -->

#### Step 6a: Break CNI and collect evidence

**Goal:** Move `/etc/cni/net.d/10-kindnet.conflist` to `/root/cni-backup/` inside `$EXTLAB_NODE`. Wait for the node to report `Ready=False` and gain the `node.kubernetes.io/not-ready:NoSchedule` taint. Create two Pods (`nginx:1.30`): `plain` (no toleration) and `tolerant` (tolerating `node.kubernetes.io/not-ready:NoSchedule`). Wait until `plain` logs `FailedScheduling` and `tolerant` logs `NetworkNotReady`, confirm `test1` still reaches `test2`, and save `plain=<phase> tolerant=<waiting-reason>` to `$EXTLAB_DIR/answers/task6-break.txt`.

<details>
<summary>Hint</summary>

Move `10-kindnet.conflist` with `docker exec "${EXTLAB_NODE:?run the Setup block first}"`, wait with `extlab wait --for=condition=Ready=false`, poll `.spec.taints` until `node.kubernetes.io/not-ready:NoSchedule` appears, create `plain` and `tolerant`, then poll `extlab get events` for `FailedScheduling` and `NetworkNotReady` before saving the summary.

</details>

<details>
<summary>Solution</summary>

```bash
extlab_step6a() {
  local tainted=false events_seen=false info taints ev1 ev2 test2_ip live_body plain_phase tol_reason
  docker exec "${EXTLAB_NODE:?run the Setup block first}" sh -c 'mkdir -p /root/cni-backup && mv /etc/cni/net.d/10-kindnet.conflist /root/cni-backup/ && ls -A /etc/cni/net.d/' || return 1
  extlab wait --for=condition=Ready=false "node/${EXTLAB_NODE:?run the Setup block first}" --timeout=120s || return 1
  extlab get node "$EXTLAB_NODE" -o jsonpath='{.status.conditions[?(@.type=="Ready")].message}{"\n"}' || return 1
  info=$(docker exec "${EXTLAB_NODE:?run the Setup block first}" crictl info) || return 1
  grep -B1 -E '"type": "(RuntimeReady|NetworkReady)"' <<<"$info" || return 1

  # Wait for the node lifecycle controller to apply the NoSchedule taint.
  for _ in $(seq 1 30); do
    if taints=$(extlab get node "$EXTLAB_NODE" -o jsonpath='{range .spec.taints[*]}{.key}:{.effect}{"\n"}{end}') \
      && grep -qx 'node.kubernetes.io/not-ready:NoSchedule' <<<"$taints"; then
      tainted=true; break
    fi
    sleep 2
  done
  if [[ $tainted != true ]]; then
    echo "Timed out waiting for node.kubernetes.io/not-ready:NoSchedule taint" >&2; return 1
  fi
  printf '%s\n' "$taints"

  extlab run plain --image=nginx:1.30 || return 1
  extlab apply -f - <<'EOF' || return 1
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

  # Wait for both events rather than using a blind sleep.
  for _ in $(seq 1 45); do
    if ev1=$(extlab get events --field-selector involvedObject.name=plain,reason=FailedScheduling -o name) && [[ -n $ev1 ]] \
      && ev2=$(extlab get events --field-selector involvedObject.name=tolerant,reason=NetworkNotReady -o name) && [[ -n $ev2 ]]; then
      events_seen=true; break
    fi
    sleep 2
  done
  if [[ $events_seen != true ]]; then
    echo "Timed out waiting for FailedScheduling and NetworkNotReady events" >&2; return 1
  fi

  extlab get pods plain tolerant -o wide || return 1
  extlab get events --field-selector involvedObject.name=plain || return 1
  extlab get events --field-selector involvedObject.name=tolerant || return 1
  test2_ip=$(extlab get pod test2 -o jsonpath='{.status.podIP}') && [[ -n $test2_ip ]] || return 1
  live_body=$(extlab exec test1 -- curl -fsS --max-time 5 "http://$test2_ip") || return 1
  grep -o '<title>.*</title>' <<<"$live_body" || return 1

  plain_phase=$(extlab get pod plain -o jsonpath='{.status.phase}') && [[ -n $plain_phase ]] || return 1
  tol_reason=$(extlab get pod tolerant -o jsonpath='{.status.containerStatuses[0].state.waiting.reason}') && [[ -n $tol_reason ]] || return 1
  printf 'plain=%s tolerant=%s\n' "$plain_phase" "$tol_reason" \
    | tee "${EXTLAB_DIR:?run the Setup block first}/answers/task6-break.txt" || return 1
}
extlab_step6a
```

Expected: the node reports `NetworkReady=false` (`cni plugin not initialized`), carries `node.kubernetes.io/not-ready:NoSchedule`, `plain` remains unscheduled (`Pending` with `FailedScheduling`), `tolerant` is scheduled to `$EXTLAB_NODE` and stuck in `ContainerCreating` with `NetworkNotReady`, `test1` still reaches `test2` (existing Pod interfaces remain intact), and `task6-break.txt` holds `plain=Pending tolerant=ContainerCreating`.

</details>

**Check Step 6a:**

```bash
extlab get node "${EXTLAB_NODE:?run the Setup block first}" -o custom-columns='NODE:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,TAINT:.spec.taints[*].key,EFFECT:.spec.taints[*].effect' && docker exec "${EXTLAB_NODE:?run the Setup block first}" sh -c 'test ! -e /etc/cni/net.d/10-kindnet.conflist && test -s /root/cni-backup/10-kindnet.conflist && ls -l /root/cni-backup/10-kindnet.conflist || { echo "Move /etc/cni/net.d/10-kindnet.conflist to /root/cni-backup/10-kindnet.conflist before Step 6b." >&2; exit 1; }'
extlab get pods plain tolerant -o custom-columns='POD:.metadata.name,NODE:.spec.nodeName,PHASE:.status.phase,WAITING:.status.containerStatuses[0].state.waiting.reason' && extlab get events --field-selector 'involvedObject.name=plain,reason=FailedScheduling' -o custom-columns='POD:.involvedObject.name,REASON:.reason' --no-headers && extlab get events --field-selector 'involvedObject.name=tolerant,reason=NetworkNotReady' -o custom-columns='POD:.involvedObject.name,REASON:.reason' --no-headers
extlab exec test1 -- curl -fsS --max-time 5 "http://$(extlab get pod test2 -o jsonpath='{.status.podIP}')" && cat "${EXTLAB_DIR:?run the Setup block first}/answers/task6-break.txt"
```

Expected output: `$EXTLAB_NODE` shows `READY` `False` with taint `node.kubernetes.io/not-ready` (`NoSchedule`) and `ls -l` lists the nonempty backup `/root/cni-backup/10-kindnet.conflist` (confirming `/etc/cni/net.d/10-kindnet.conflist` is absent); `plain` has `<none>` node, `Pending`, and a `FailedScheduling` event; `tolerant` is scheduled to `$EXTLAB_NODE` in `ContainerCreating` with a `NetworkNotReady` event; `curl` prints the nginx page (`<title>Welcome to nginx!</title>`); and `task6-break.txt` prints `plain=Pending tolerant=ContainerCreating`.
If the node is still `Ready`, the active CNI config is still present or the nonempty backup `/root/cni-backup/10-kindnet.conflist` is missing, the taint or either event is missing, `curl` fails, or `task6-break.txt` is missing or shows different states, Step 6a is incomplete.

#### Step 6b: Restore CNI and verify recovery

In containerd v2.3.4, the CNI config watcher reloads on `Write`, `Rename`, or `Remove` events and ignores `Create` events ([`cni_conf_syncer.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/server/cni_conf_syncer.go#L94-L105)). Writing the file's contents back into `/etc/cni/net.d/10-kindnet.conflist` triggers a `Write` event so containerd reloads the network on the next file-watch event (and the kubelet polls runtime status every 5 seconds).

**Goal:** Write `/root/cni-backup/10-kindnet.conflist` back to `/etc/cni/net.d/10-kindnet.conflist`, remove `/root/cni-backup`, and wait for `$EXTLAB_NODE`, `plain`, and `tolerant` to become `Ready`.

<details>
<summary>Hint</summary>

Run `docker exec "${EXTLAB_NODE:?run the Setup block first}" sh -c 'test -s /root/cni-backup/10-kindnet.conflist && cat /root/cni-backup/10-kindnet.conflist > /etc/cni/net.d/10-kindnet.conflist && rm -r /root/cni-backup'` (guarding with `test -s` so re-running it never truncates the active config), then `extlab wait --for=condition=Ready` on the node and both Pods.

</details>

<details>
<summary>Solution</summary>

```bash
(
  docker exec "${EXTLAB_NODE:?run the Setup block first}" sh -c 'test -s /root/cni-backup/10-kindnet.conflist && cat /root/cni-backup/10-kindnet.conflist > /etc/cni/net.d/10-kindnet.conflist && rm -r /root/cni-backup && ls /etc/cni/net.d/' &&
  extlab wait --for=condition=Ready "node/${EXTLAB_NODE:?run the Setup block first}" --timeout=120s &&
  info=$(docker exec "${EXTLAB_NODE:?run the Setup block first}" crictl info) &&
  grep -B1 -E '"type": "(RuntimeReady|NetworkReady)"' <<<"$info" &&
  extlab wait --for=condition=Ready pod/plain pod/tolerant --timeout=180s &&
  extlab get pods -o wide &&
  extlab -n kube-system get pods
)
```

Expected: `10-kindnet.conflist` is restored, the node returns to `Ready` with `NetworkReady` `"status": true`, both `plain` and `tolerant` reach `Ready` with `10.244.0.x` IP addresses, and every `kube-system` Pod is `Running`.

</details>

**Check Step 6b:**

```bash
(
  if node_ready=$(extlab get node "${EXTLAB_NODE:?run the Setup block first}" -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}') \
    && plain_ready=$(extlab get pod plain -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}') \
    && tol_ready=$(extlab get pod tolerant -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}') \
    && [[ $node_ready == True && $plain_ready == True && $tol_ready == True ]] \
    && docker exec "$EXTLAB_NODE" sh -c 'test -s /etc/cni/net.d/10-kindnet.conflist && test ! -e /root/cni-backup'; then
    echo "Step 6b passed: node and pods recovered"
  else
    echo "Step 6b failed: node/pods are not Ready or CNI config and backup cleanup are incomplete" >&2
    false
  fi
)
```

### Practice Drills

**Lesson advice.** Run these drills inside the active lab cluster until the inspection sequence feels automatic. On a real cluster outside this lab, replace `extlab` with `kubectl` and replace `docker exec "$EXTLAB_NODE"` with SSH and `sudo` on the node (connecting to the runtime Unix socket on Linux requires write permission on the socket).

**Drill 1: Interface identification.** Match each component to CRI, CNI, or CSI before opening the answers.

| Tool/Plugin | Interface (CRI/CNI/CSI) |
| --- | --- |
| containerd | ___ |
| Calico | ___ |
| AWS EBS driver | ___ |
| CRI-O | ___ |
| Cilium | ___ |
| Ceph CSI (as deployed by Rook) | ___ |
| kindnet | ___ |

<details>
<summary>Answers</summary>

1. CRI — Container Runtime Interface
2. CNI — Container Network Interface
3. CSI — Container Storage Interface
4. CRI — Container Runtime Interface
5. CNI — Container Network Interface
6. CSI — Container Storage Interface
7. CNI — Container Network Interface

</details>

```bash
# Drill 2: Runtime identity and CRI health in this lab cluster
extlab get nodes -o wide
docker exec "${EXTLAB_NODE:?run the Setup block first}" crictl version
docker exec "$EXTLAB_NODE" sh -c 'crictl info | grep -B1 -E "\"type\": \"(RuntimeReady|NetworkReady)\""'
```

```bash
# Drill 3: crictl inspection inside the lab node
docker exec "${EXTLAB_NODE:?run the Setup block first}" crictl pods
docker exec "$EXTLAB_NODE" crictl ps -a
EXTLAB_CONT_ID=$(docker exec "$EXTLAB_NODE" crictl ps -q | head -n 1)
[[ -n $EXTLAB_CONT_ID ]]
docker exec "$EXTLAB_NODE" crictl logs --tail=20 "$EXTLAB_CONT_ID"
docker exec "$EXTLAB_NODE" crictl inspect "$EXTLAB_CONT_ID" | head -n 50
docker exec "$EXTLAB_NODE" crictl images
```

```bash
# Drill 4: Node network readiness messages and CNI DaemonSets
extlab get nodes -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.status.conditions[?(@.type=="Ready")].message}{"\n"}{end}'
extlab get daemonsets -A
```

```bash
# Drill 5: CSI registration and StorageClass provisioners
extlab get csidrivers
extlab get csinodes
extlab get sc -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.provisioner}{"\n"}{end}'
extlab get volumeattachments
```

```bash
# Drill 6: All three layers in three commands
extlab get nodes -o wide
docker exec "${EXTLAB_NODE:?run the Setup block first}" ls /etc/cni/net.d/ && extlab get ds -A
extlab get csidrivers && extlab get sc
```

### Prediction and transfer cards: extension-layer misconceptions

Decide whether each claim holds before opening the answer.

**Card A.** Nodes going `NotReady` after a plugin change means the control plane is down.

<details>
<summary>Check what a network-not-ready node tells you</summary>

**False.** If the `Ready` message says `NetworkReady=false`, the kubelet is alive and reporting that the runtime has no usable CNI network ([`pkg/kubelet/kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go#L3341-L3344)). **Lesson advice.** Read the node condition, then check `/etc/cni/net.d/` and the CNI agent on that node.

</details>

**Card B.** `docker ps` lists containers, while the node runtime column says `containerd://`. The kubelet's containers are the ones `docker ps` printed.

<details>
<summary>Check which tool lists the kubelet containers</summary>

**False.** A node can have Docker installed while the kubelet talks to containerd. `docker ps` lists Docker Engine containers, not containerd CRI sandboxes. **Lesson advice.** Read `CONTAINER-RUNTIME` first, then inspect kubelet containers with `crictl ps`.

</details>

**Card C.** A PVC stays `Pending` waiting for `ebs.csi.aws.com`, and `kubectl get csidrivers` prints `No resources found`. The next step is to resize the node disk.

<details>
<summary>Check a claim waiting on its provisioner</summary>

**False.** The PVC event shows it is waiting on the named external provisioner, and an empty `CSIDriver` list means no driver configuration objects exist. **Lesson advice.** Check whether the CSI driver is installed and inspect its controller Pods and logs before touching node disks.

</details>

**Card D.** `kubectl get csidrivers` returning nothing means dynamic storage cannot work.

<details>
<summary>Check whether storage needs a CSIDriver</summary>

**False.** Non-CSI external provisioners, such as `kind`'s `rancher.io/local-path`, bind PVCs without creating any `CSIDriver` object ([kind `const_storage.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_storage.go)). **Lesson advice.** Always check the StorageClass `provisioner` field.

</details>

**Success Criteria:** **Lesson advice.** You are done when every check passes and you can explain each layer from command output rather than memory.

- [ ] Identified the container runtime and its CRI API version from node status and `crictl`.
- [ ] Proved which cgroup driver the kubelet adopted from the runtime.
- [ ] Matched the active CNI DaemonSet to `/etc/cni/net.d/` and `/opt/cni/bin/`.
- [ ] Proved Pod-to-Pod connectivity by direct Pod IP.
- [ ] Explained why `kind` binds PVCs without a `CSIDriver` and what `CSINode` reports.
- [ ] Broke CNI configuration, verified `NotReady`, `Pending`, and `ContainerCreating` symptoms, and restored the cluster.

### Cleanup

Remove only what Setup created: this run's `kind` cluster (which also deletes every lab Pod, PVC, PV, and in-container file), this run's dedicated Docker network (`$EXTLAB_CLUSTER`), and `$EXTLAB_DIR`. `extlab_cleanup` refuses to run unless this shell created the cluster, `$EXTLAB_CLUSTER` matches the name derived from `$EXTLAB_DIR`, and Docker still answers from the daemon ID Setup recorded in `$EXTLAB_DIR/docker-id`. Each mutating line also re-checks ownership and nonempty lab state on its own line so copying an individual line into a fresh shell never deletes another cluster, network, or path. It deletes the cluster with `--kubeconfig "$EXTLAB_DIR/kubeconfig"` on the Docker provider, confirms `kind get clusters` no longer lists the name, removes the dedicated Docker network `$EXTLAB_CLUSTER` and confirms it is gone, removes `$EXTLAB_DIR/cache`, `$EXTLAB_DIR/answers`, and `$EXTLAB_DIR/kubeconfig`, verifies no unknown files remain, and only then removes `$EXTLAB_DIR/docker-id` and `$EXTLAB_DIR`.

```bash
extlab_cleanup() {
  local clusters nets daemon recorded extra
  [[ ${EXTLAB_CREATED:-} == true && -n ${EXTLAB_CLUSTER:-} && -d ${EXTLAB_DIR:-} && -n ${EXTLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $EXTLAB_DIR =~ ^/tmp/cka-extlab\.[[:alnum:]]{8}$ ||
    $EXTLAB_CLUSTER != "cka-extlab-$(printf %s "${EXTLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$EXTLAB_DIR and $EXTLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$EXTLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$EXTLAB_DOCKER_ID" ]]; then
    echo "The daemon record $EXTLAB_DIR/docker-id is missing or differs from EXTLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run extlab_cleanup again." >&2; return 1
  fi
  [[ ${EXTLAB_CREATED:-} == true && ${EXTLAB_DIR:-} =~ ^/tmp/cka-extlab\.[[:alnum:]]{8}$ && ${EXTLAB_CLUSTER:-} == "cka-extlab-$(printf %s "${EXTLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" && -n ${EXTLAB_DOCKER_ID:-} && -f $EXTLAB_DIR/docker-id && $(<"$EXTLAB_DIR/docker-id") == "$EXTLAB_DOCKER_ID" && $(docker info --format '{{.ID}}' 2>/dev/null) == "$EXTLAB_DOCKER_ID" ]] && KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "${EXTLAB_CLUSTER:?run the Setup block first}" --kubeconfig "${EXTLAB_DIR:?run the Setup block first}/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $EXTLAB_DIR until deletion of $EXTLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$EXTLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $EXTLAB_CLUSTER; run extlab_cleanup again." >&2; return 1
  fi
  if ! nets=$(docker network ls --format '{{.Name}}'); then
    echo "Cannot list Docker networks; kept $EXTLAB_DIR until removal of network $EXTLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$EXTLAB_CLUSTER" <<<"$nets"; then
    [[ ${EXTLAB_CREATED:-} == true && ${EXTLAB_DIR:-} =~ ^/tmp/cka-extlab\.[[:alnum:]]{8}$ && ${EXTLAB_CLUSTER:-} == "cka-extlab-$(printf %s "${EXTLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" && -n ${EXTLAB_DOCKER_ID:-} && -f $EXTLAB_DIR/docker-id && $(<"$EXTLAB_DIR/docker-id") == "$EXTLAB_DOCKER_ID" && $(docker info --format '{{.ID}}' 2>/dev/null) == "$EXTLAB_DOCKER_ID" ]] && docker network rm -- "${EXTLAB_CLUSTER:?run the Setup block first}" || return
    if ! nets=$(docker network ls --format '{{.Name}}') || grep -qx -- "$EXTLAB_CLUSTER" <<<"$nets"; then
      echo "Docker still lists network $EXTLAB_CLUSTER; run extlab_cleanup again." >&2; return 1
    fi
  fi
  [[ ${EXTLAB_DIR:-} =~ ^/tmp/cka-extlab\.[[:alnum:]]{8}$ && -d $EXTLAB_DIR && -n ${recorded:-} ]] && rm -rf -- "${EXTLAB_DIR:?run the Setup block first}/cache" "${EXTLAB_DIR:?run the Setup block first}/answers" && rm -f -- "${EXTLAB_DIR:?run the Setup block first}/kubeconfig" "${EXTLAB_DIR:?run the Setup block first}/kubeconfig.lock" && if ! extra=$(find "${EXTLAB_DIR:?run the Setup block first}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $EXTLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && { rm -f -- "$EXTLAB_DIR/docker-id" && rmdir -- "$EXTLAB_DIR" || { [[ -d ${EXTLAB_DIR:-} && -n ${recorded:-} ]] && printf '%s\n' "$recorded" > "$EXTLAB_DIR/docker-id"; false; }; } || return
  echo "Removed kind cluster $EXTLAB_CLUSTER, Docker network $EXTLAB_CLUSTER, and $EXTLAB_DIR."
  unset EXTLAB_CREATED EXTLAB_READY EXTLAB_CLUSTER EXTLAB_DIR EXTLAB_DOCKER_ID EXTLAB_NODE EXTLAB_CONT_ID extlab_minor extlab_nets extlab_node extlab_kept_id
  unset -f extlab extlab_step6a extlab_cleanup
}
if ! extlab_cleanup; then
  echo "extlab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
  false
fi
```

Expected: `kind` prints `Deleting cluster "cka-extlab-..."`, then `Removed kind cluster ...`. If you stop mid-Task 6 while the lab node is `NotReady`, running Cleanup deletes the entire disposable cluster and restores a clean state. There is no automatic `EXIT` trap so an interrupted session is never deleted silently. If Cleanup reports extra files in `$EXTLAB_DIR`, move them out while leaving `docker-id` in place and run Cleanup again. If `kind` reports `failed to update kubeconfig`, remove `$EXTLAB_DIR/kubeconfig` and `$EXTLAB_DIR/kubeconfig.lock` and run Cleanup again. If Cleanup reports Docker is not answering from the recorded daemon, switch your Docker context or `DOCKER_HOST` back to that daemon and run Cleanup again. If you lose the Bash session, paste the `EXTLAB_DIR=...`, `EXTLAB_CLUSTER=...`, and `EXTLAB_DOCKER_ID=...` lines Setup printed into a new Bash session in that order (or find `/tmp/cka-extlab.*`, derive `EXTLAB_CLUSTER` as `cka-extlab-` plus the lowercase suffix, and read `EXTLAB_DOCKER_ID=$(<"$EXTLAB_DIR/docker-id")` from the run's own record, never from the current daemon; leave any directory without `docker-id` alone). Confirm `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` or `docker network ls --format '{{.Name}}'` lists the name, then run `EXTLAB_CREATED=true` and the Cleanup block. **Lesson advice.** Do this only for a run directory and cluster you know this exercise created.

---

## Sources

Sources below cover the Kubernetes 1.37 documentation snapshot (`v1-37.docs.kubernetes.io`), the Kubernetes `v1.37.0` source and 1.35–1.37 changelogs, the `kind` `v0.33.0` source and release notes, and the `containerd` `v2.3.4` source. The marked 1.38 difference was verified against the `v1.38.0` tag and changelog. <!-- exam-version-literal: historical 1.35 1.37 1.38 -->

- [Container Runtime Interface (CRI)](https://v1-37.docs.kubernetes.io/docs/concepts/containers/cri/) — gRPC protocol between kubelet and runtime; v1 CRI API required since Kubernetes v1.26. <!-- exam-version-literal: historical 1.26 -->
- [Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/) and [Dockershim Removal FAQ](https://v1-37.docs.kubernetes.io/blog/2022/02/17/dockershim-faq/) — dockershim removal in v1.24, OCI / `docker build` image compatibility across CRI runtimes, `cri-dockerd`, `cgroupfs` vs `systemd`, `RuntimeConfig` CRI RPC detection, `SystemdCgroup = true`, and default sockets for containerd (`/run/containerd/containerd.sock`) and CRI-O (`/var/run/crio/crio.sock`). <!-- exam-version-literal: historical 1.24 -->
- [`pkg/features/kube_features.go` (v1.37.0)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) — `KubeletCgroupDriverFromCRI` (GA and locked on since 1.34) and `VolumeLimitScaling` (alpha in 1.35, beta and default true in 1.37); [`cmd/kubelet/app/server.go` (v1.37.0)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubelet/app/server.go#L1502) for `Using cgroup driver setting received from the CRI runtime`. <!-- exam-version-literal: historical 1.34 1.35 1.37 -->
- [About cgroup v2](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cgroups/) — `stat -fc %T /sys/fs/cgroup/` (`cgroup2fs` vs `tmpfs`), cgroup v1 deprecated since v1.35, and `failCgroupV1` defaulting to `true`. <!-- exam-version-literal: historical 1.35 -->
- [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/v1.35.0/CHANGELOG/CHANGELOG-1.35.md) — `failCgroupV1` set to `true` (#134298). <!-- exam-version-literal: historical 1.35 -->
- [Kubernetes v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/v1.36.0/CHANGELOG/CHANGELOG-1.36.md) — in-tree Portworx removal (#135322) and opt-in CSI scheduling field (#137343). <!-- exam-version-literal: historical 1.36 -->
- [Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/v1.37.0/CHANGELOG/CHANGELOG-1.37.md) — `ContainerRuntimeVersion` preflight check (#139122), `cgroupDriver` fallback deferral (#139121), and `VolumeLimitScaling` / `preventPodSchedulingIfMissing` beta (#140612). <!-- exam-version-literal: historical 1.37 -->
- [Kubernetes v1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L253), [`v1.38.0 cmd/kubelet/app/server.go`](https://github.com/kubernetes/kubernetes/blob/v1.38.0/cmd/kubelet/app/server.go#L1512-L1515), and [`v1.38.0 pkg/kubelet/metrics/metrics.go`](https://github.com/kubernetes/kubernetes/blob/v1.38.0/pkg/kubelet/metrics/metrics.go#L1243-L1250) — `cgroupDriver` fallback kept in 1.38, `kubelet_cri_losing_support` metric updated to 1.39.0 (#144484). <!-- exam-version-literal: historical 1.38 1.39 -->
- [Debugging Kubernetes nodes with crictl](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/crictl/) — `/etc/crictl.yaml`, `--runtime-endpoint`, `CONTAINER_RUNTIME_ENDPOINT`, and matching the `crictl` release to Kubernetes.
- [Configuring each kubelet using kubeadm](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/kubelet-integration/) and [`cmd/kubeadm/app/phases/kubelet/config.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/kubelet/config.go#L78-L82) — `/var/lib/kubelet/config.yaml` and `/var/lib/kubelet/instance-config.yaml` (`containerRuntimeEndpoint`).
- [Services, Load Balancing, and Networking: The Kubernetes network model](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/#the-kubernetes-network-model), [Pod v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/pod-v1/), [Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/), and [Troubleshooting CNI plugin-related errors](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/migrating-from-dockershim/troubleshooting-cni-plugin-related-errors/) — per-Pod IPs without NAT (`hostNetwork` exception), runtime loads CNI plugins, v0.4.0+ required / v1.0.0 recommended, `loopback` plugin requirement, and kubelet CNI flags removed in v1.24. <!-- exam-version-literal: historical 1.24 -->
- [Container Network Interface Specification](https://www.cni.dev/docs/spec/) — CNI spec v1.1.0, `.conflist` format, and `cniVersion`.
- [Creating a cluster with kubeadm](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/) — `kubeadm` requires a Pod network add-on before CoreDNS starts.
- [Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/), [Nodes: rate limits on eviction](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/nodes/#rate-limits-on-eviction), and [`node_lifecycle_controller.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/nodelifecycle/node_lifecycle_controller.go) — `node.kubernetes.io/not-ready` taints, 300s default toleration, and eviction halt when all nodes are unhealthy.
- [containerd `status.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/server/status.go), [`config_unix.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/config/config_unix.go), [`cni_conf_syncer.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/server/cni_conf_syncer.go), and [go-cni `opts.go`](https://github.com/containerd/go-cni/blob/main/opts.go) — `NetworkReady=false`, `NetworkPluginNotReady`, lexical CNI config selection (`NetworkPluginMaxConfNum: 1`), and fsnotify reload events.
- [`pkg/kubelet/kubelet.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go) and [`pkg/kubelet/events/event.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/events/event.go) — 5-second runtime status check (`updateRuntimeUp`), `NetworkNotReady`, and `FailedCreatePodSandBox`.
- [Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/) — enforcement depends on the network plugin.
- [Volumes: CSI](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#csi), [Volumes: local](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#local), [Removed volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#removed-volume-types), [CSIDriver v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-driver-v1/), [CSINode v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-node-v1/), [`csi_plugin.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/csi/csi_plugin.go), [`configmap.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/configmap/configmap.go), [Local Files and Paths Used by the Kubelet](https://v1-37.docs.kubernetes.io/docs/reference/node/kubelet-files/), [`node-driver-registrar` usage](https://github.com/kubernetes-csi/node-driver-registrar#usage), and [CSI Sidecar Containers](https://kubernetes-csi.github.io/docs/sidecar-containers.html).
- [Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/), [`external-snapshotter` v8.2.0 release notes](https://github.com/kubernetes-csi/external-snapshotter/releases/tag/v8.2.0), [`external-snapshotter` v8.4.0 README](https://github.com/kubernetes-csi/external-snapshotter/blob/v8.4.0/README.md), [Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/), [`volume_binding.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/volume_binding.go), [Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/), and [Scheduler Configuration](https://v1-37.docs.kubernetes.io/docs/reference/scheduling/config/#scheduling-plugins).
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), [base Dockerfile](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/Dockerfile), [node files](https://github.com/kubernetes-sigs/kind/tree/v0.33.0/images/base/files/etc), [kindnet `cni.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/kindnetd/cmd/kindnetd/cni.go), [`const_cni.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_cni.go), [`const_storage.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_storage.go), and [kind v0.24.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.24.0).
- [Version Skew Policy: kubectl](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl supported within one minor version of `kube-apiserver` (1.36–1.38 for 1.37). <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- Project documentation: [containerd](https://containerd.io/docs/), [CRI-O README](https://github.com/cri-o/cri-o/blob/main/README.md), [`crio.conf.5.md`](https://github.com/cri-o/cri-o/blob/main/docs/crio.conf.5.md), [Flannel README](https://github.com/flannel-io/flannel/blob/master/README.md), [Calico README](https://github.com/projectcalico/calico/blob/master/README.md), [Cilium README](https://github.com/cilium/cilium/blob/main/README.rst), [AWS VPC CNI README](https://github.com/aws/amazon-vpc-cni-k8s/blob/master/README.md), archived [Weave Net](https://github.com/weaveworks/weave), and [CSI hostpath driver README](https://github.com/kubernetes-csi/csi-driver-host-path/blob/master/README.md).
- [KubeDojo lab: CKA 1.2 Extension Interfaces](https://killercoda.com/kubedojo/scenario/cka-1.2-extension-interfaces) — hosted scenario linked from this module's metadata.

## Next Module

[Module 1.3: Helm](../module-1.3-helm/) - Next you will move from node extension interfaces to packaging repeatable Kubernetes applications with charts, releases, values, and upgrade workflows.
