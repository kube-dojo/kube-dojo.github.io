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
> **Time to Complete**: 35-45 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation and image pulls are excluded.
>
> **Prerequisites**: Module 1.1 (Control Plane)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-11-30; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

The Daily Dojo pack `cka-module-1.2` is withdrawn, and the hub answers an old [Daily Dojo](/daily/#cka-module-1.2) link with the same notice.

---

## Learning Outcomes

After this module, you will be able to:

- **Evaluate** why Kubernetes delegates container runtime, network, and storage work to CRI, CNI, and CSI interfaces instead of baking every implementation into core components.
- **Identify** the installed CRI runtime, CNI network plugin, and CSI storage drivers on a live Kubernetes {{exam-version cka}} cluster using node fields, cluster resources, plugin files, and system logs.
- **Diagnose** CNI readiness and sandbox failures, CRI runtime problems, and CSI mount or provisioning events by connecting Node, Pod, and PVC symptoms to the right evidence.
- **Compare** common implementations such as containerd, CRI-O, Calico, Cilium, Flannel, local volumes, and cloud CSI drivers so you can choose a troubleshooting path with the right trade-offs.

---

## Why This Module Matters

Hypothetical scenario: your team has just created a small kubeadm cluster for a release rehearsal. The API server answers and `kubectl get nodes` lists every node, but they all report `NotReady`, CoreDNS sits in `Pending`, and every application Pod waits beside it. Nothing in the Deployment manifests looks unusual, so the failure feels like a Kubernetes problem even though the control plane is mostly doing its job. The missing piece is the extension layer: the kubelet can only report a node ready, and a Pod sandbox can only be useful, once a runtime and a network plugin satisfy their contracts.

Kubernetes is not a single monolithic program that knows how to run every container engine, wire every network, and provision every disk. Its core is deliberately narrower: expose an API, store desired state, schedule work, and reconcile that desired state through controllers and kubelets. The moment the work touches host-level execution, packet forwarding, or durable storage, Kubernetes switches from owning the implementation to enforcing an interface. That design is why a cluster can run containerd on one distribution, CRI-O on another, Calico in a data center, Cilium where an eBPF datapath is wanted, and different CSI drivers for AWS, Azure, vSphere, Ceph, or local development.

This module teaches the extension interfaces as operational contracts rather than vocabulary terms. You will learn what kubelet expects from the Container Runtime Interface, what the Container Network Interface must provide before a Pod can communicate, and how the Container Storage Interface separates volume lifecycle from application scheduling. More importantly, you will practice reading the evidence trail: node runtime columns, node conditions, CNI configuration directories, DaemonSet logs, `CSIDriver` and `CSINode` resources, PVC events, kubelet logs, and node socket paths. **Lesson advice.** The goal is not to memorize every plugin name; it is to know which layer owns the symptom you are seeing.

The easiest analogy is a laptop full of standard ports. The operating system does not need custom code for every keyboard, storage device, or network adapter ever made; it needs those devices to obey the port and protocol contract. Kubernetes extension interfaces play the same role. CRI, CNI, and CSI define where the core stops and where specialized software begins. That boundary lets vendors and open source projects innovate without forcing Kubernetes itself to release a new version every time a storage array, eBPF datapath, or runtime shim changes.

---

## Part 1: The Plugin Architecture

Kubernetes grew around a separation of concerns that is easy to miss when you first learn the platform. The API server, scheduler, controller manager, and kubelet make decisions about objects and desired state, but they are not the best place to embed every low-level implementation detail. Container execution depends on Linux namespaces, cgroups, image snapshotters, OCI runtimes, and host services. Pod networking depends on IP allocation, routes, bridges, overlays, BGP, eBPF programs, and policy enforcement. Persistent storage depends on cloud APIs, block devices, mount propagation, node attachment, and filesystem behavior. Putting all of that inside core Kubernetes would make releases slower, upgrades riskier, and platform choice much narrower.

```
┌────────────────────────────────────────────────────────────────┐
│                   The Kubernetes Philosophy                     │
│                                                                 │
│   "Do one thing well, let others do the rest"                  │
│                                                                 │
│   Kubernetes Core:                                             │
│   ✓ API and resource management                                │
│   ✓ Scheduling and orchestration                               │
│   ✓ Controller patterns                                        │
│   ✓ Desired state reconciliation                               │
│                                                                 │
│   NOT Kubernetes Core (delegated to plugins):                  │
│   ✗ Container runtime details                                   │
│   ✗ Network implementation                                      │
│   ✗ Storage provisioning                                        │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

That delegation is not a lack of responsibility; it is a contract model. Kubernetes still owns the user-facing API and the sequence of operations, but it asks specialized components to perform work through well-known interfaces. The benefit is choice, because a cluster operator can select the runtime, networking model, and storage driver that fit the environment. The benefit is also innovation, because a network plugin can advance its datapath or a CSI vendor can add snapshot support without putting that code into the kubelet binary. The trade-off is that troubleshooting requires you to follow the request across boundaries instead of staying inside one log file.

| Interface | Purpose | Who calls it | Example implementations |
|-----------|---------|--------------|-------------------------|
| **CRI** (Container Runtime Interface) | Run Pod sandboxes and containers | kubelet, over gRPC on a local socket | containerd, CRI-O |
| **CNI** (Container Network Interface) | Give each Pod sandbox its network | the container runtime, by executing plugin binaries | kindnet, Calico, Cilium, Flannel |
| **CSI** (Container Storage Interface) | Provision, attach, and mount volumes | CSI sidecars and kubelet, over gRPC to the driver | AWS EBS, GCE PD, Azure Disk, Ceph CSI |

The table looks simple, but the sequencing matters. Kubelet uses CRI to create a Pod sandbox and run containers. During sandbox creation the runtime, not the kubelet, invokes CNI plugins to place the sandbox in the cluster network. Separately, when a Pod needs a persistent volume, Kubernetes controllers, CSI sidecar containers, and kubelet coordinate with the CSI driver so that a volume exists, is attached to the right node, and is mounted into the container. When one layer fails, higher layers often show only a generic waiting state, so the CKA skill is to connect the waiting state to the interface that should have advanced next.

**Pause and predict:** if the API server and scheduler are healthy, but no CNI configuration exists on a worker node, what happens to that Node object, and where will a new Pod meant for that node get stuck?

<details>
<summary>Check your prediction</summary>

The Node does not stay healthy. The container runtime reports its `NetworkReady` condition as false, so the kubelet sets the node's `Ready` condition to `False` with a message beginning `container runtime network not ready: NetworkReady=false reason:NetworkPluginNotReady`. The node lifecycle controller then adds the `node.kubernetes.io/not-ready` taint, so the scheduler stops placing ordinary Pods there and a new Pod stays `Pending`. Only a Pod that reaches the node anyway, by tolerating that taint, gets as far as `ContainerCreating`, where the kubelet refuses to create its sandbox with a `NetworkNotReady` event. Deployments, Services, and other API objects still look normal.

</details>

**Lesson advice.** Separating control plane object acceptance from node-level network readiness prevents unnecessary control plane debugging: a `NotReady` node with a network message points at the node's CNI setup, not at the API server.

The extension architecture also protects workload portability. A Deployment that runs NGINX normally does not mention containerd, Calico, or an EBS CSI driver; it asks Kubernetes for a Pod, networking, and perhaps a volume claim. That means application manifests survive many infrastructure differences. The operational manifests do not disappear, however. Cluster add-ons, node configuration, StorageClasses, and plugin DaemonSets become part of the platform contract, and **Lesson advice.** platform engineers must version, monitor, and debug them with the same care they give the control plane.

This distinction is especially important when you read exam tasks. A prompt may say that a Pod is not starting, but the correct answer could live in a node service, a missing CNI file, or a StorageClass mismatch. Kubernetes gives you a shared object model, not a guarantee that every failure is solved with another workload manifest. **Lesson advice.** When you learn to ask "which contract should have completed next," the same small set of commands becomes much more powerful. You stop wandering through resources and start proving where the lifecycle crossed from core Kubernetes into an extension implementation.

Another practical consequence is that interface health is cluster health. A control plane can be reachable while the cluster is unusable for real workloads because no Pod network exists. A node can be registered while kubelet cannot create new containers because the runtime endpoint is broken. A storage driver can be installed while claims still fail because the external provider credentials are wrong. These are not edge cases; they are normal outcomes of a pluggable system. **Lesson advice.** The price of choice is that operators must understand the chosen plugins well enough to verify them after installs, upgrades, and node replacements.

---

## Part 2: CRI - Container Runtime Interface

The Container Runtime Interface defines how kubelet asks a runtime to pull images, create Pod sandboxes, start containers, stop containers, collect status, and stream logs. Historically, many learners associated Kubernetes with Docker because Docker was common on developer laptops, but Kubernetes never needed the full Docker developer experience on every node. Kubelet needs a runtime service that speaks CRI over gRPC, and current clusters commonly satisfy that contract with containerd or CRI-O. Docker images still run because the image format is standardized; the node-side control path changed.

```
┌────────────────────────────────────────────────────────────────┐
│                         CRI Flow                                │
│                                                                 │
│   kubelet                                                       │
│      │                                                          │
│      │  CRI v1 (gRPC over a unix socket)                       │
│      │  "Run Pod sandbox", "Pull image X"                      │
│      │  "Create container Y", "Stop container Z"               │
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

The indirection is valuable because kubelet can remain stable while runtimes improve independently. Containerd focuses on image management, snapshotters, container lifecycle, and integration with OCI runtimes such as `runc`; Kubernetes support comes from its built-in CRI plugin. CRI-O intentionally narrows itself to Kubernetes use cases, and its minor versions follow Kubernetes minor versions. Both can satisfy kubelet without Kubernetes carrying runtime-specific branches for every operation. If a runtime socket disappears or the runtime service hangs, kubelet cannot create new containers even though the API server may continue accepting Pod objects.

| Runtime | What it is | Trade-off to weigh |
|---------|------------|--------------------|
| **containerd** | General-purpose runtime with a built-in CRI plugin; also used outside Kubernetes | Broad tooling (`ctr`, `nerdctl`) beyond CRI; CRI settings live in `/etc/containerd/config.toml` |
| **CRI-O** | Runtime built only for the Kubernetes CRI; minor versions follow Kubernetes | Narrow scope, upgraded in step with Kubernetes; defaults to the systemd cgroup driver |
| **Docker Engine** | Not a CRI runtime; usable only through the external `cri-dockerd` adapter | One more component to run and upgrade on every node |

The important exam distinction is that image build tools and node runtimes are separate concerns. Docker can still build an OCI-compatible image, push it to a registry, and produce an artifact containerd can run. What Kubernetes removed in 1.24 was dockershim, the in-tree adapter that let kubelet talk to the Docker Engine as if it were a CRI runtime; a node that still wants Docker Engine needs the separately maintained `cri-dockerd`. If you SSH to a current node and `docker ps` is unavailable, that is not proof that workloads are gone. **Lesson advice.** It usually means you should inspect the CRI runtime with `crictl`, kubelet status, and the runtime service manager. <!-- exam-version-literal: historical 1.24 -->

### Runtime Identity and the CRI API

Kubelet speaks only version `v1` of the CRI API: from Kubernetes 1.26 onward, a runtime that does not support `v1` cannot register its node. The kubelet finds the runtime through its `containerRuntimeEndpoint` setting; containerd's default socket on Linux is `unix:///run/containerd/containerd.sock`, and CRI-O's is `unix:///var/run/crio/crio.sock`. On a kubeadm 1.37 node, kubeadm writes that endpoint into `/var/lib/kubelet/instance-config.yaml` (the per-node file next to the shared `/var/lib/kubelet/config.yaml`), **Lesson advice.** so read both files, or the running kubelet's configuration, before concluding the endpoint is missing. <!-- exam-version-literal: historical 1.26 --> <!-- exam-version-literal: example 1.37 -->

Before running this, what output do you expect from the `CONTAINER-RUNTIME` column on a kubeadm-style Kubernetes {{exam-version cka}} cluster?

```bash
# What runtime does each node's kubelet report?
kubectl get nodes -o wide
# Look at the CONTAINER-RUNTIME column

# The same field without the rest of the table
kubectl get nodes -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.status.nodeInfo.containerRuntimeVersion}{"\n"}{end}'

# On a node: is the runtime up, and which CRI API version does it speak?
sudo systemctl status containerd
sudo crictl version          # RuntimeName, RuntimeVersion, RuntimeApiVersion: v1
sudo crictl info             # runtime status conditions and runtime configuration

# List Pod sandboxes, containers, and images known to the runtime
sudo crictl pods
sudo crictl ps
sudo crictl images

# Inspect a container
sudo crictl inspect <container-id>
```

<details>
<summary>Check your prediction</summary>

If your answer is `containerd://` or `cri-o://` followed by a version, you are thinking at the right layer. That field comes from kubelet node status and tells you which runtime, and which version of it, the kubelet is actually talking to. **Lesson advice.** It is often faster and safer than guessing from installed packages, because a node may contain old binaries that are no longer on the active path.

</details>

`crictl` reads its endpoint from `/etc/crictl.yaml` or the `--runtime-endpoint` flag. **Lesson advice.** The Kubernetes `crictl` guide recommends the `crictl` release that corresponds to your Kubernetes version. **Lesson advice.** Treat a `crictl` connection error as a question about the endpoint before treating it as a dead runtime: compare the `crictl` endpoint with the kubelet's `containerRuntimeEndpoint` first.

```bash
# Container runtime not responding
sudo systemctl status containerd
sudo journalctl -u containerd --since "10 minutes ago"

# kubelet can't talk to runtime
sudo journalctl -u kubelet --since "10 minutes ago" | grep -i "runtime"

# Check the CRI socket
ls -la /run/containerd/containerd.sock

# Which endpoint does kubelet use? (kubeadm 1.37 writes it to instance-config.yaml)
sudo grep -h containerRuntimeEndpoint /var/lib/kubelet/config.yaml /var/lib/kubelet/instance-config.yaml
```

CRI troubleshooting starts with the symptom. **Lesson advice.** If the node is `NotReady` and its `Ready` condition message mentions the container runtime, inspect the runtime service first. **Lesson advice.** If Pods are stuck waiting for images, check image pull events, registry reachability, and runtime logs. If kubelet cannot connect to a socket, the service may be stopped, the endpoint path may be wrong, or a distribution-specific configuration may have changed. **Lesson advice.** You do not need to debug kernel namespaces first; you need to prove kubelet can reach a healthy CRI service and that the service can perform the requested image and container lifecycle operations.

A useful habit is to read the node as a pipeline. The API object can exist while the scheduler has not placed it. The Pod can be scheduled while kubelet has not created a sandbox. The sandbox can exist while CNI has not configured networking. The container can be created while image pulling or startup fails. CRI evidence lives in the stages where kubelet and the runtime exchange container lifecycle information, so commands such as `crictl ps`, `crictl pods`, `crictl inspect`, `journalctl -u kubelet`, and `journalctl -u containerd` are the practical bridge between Kubernetes objects and node reality.

### cgroup Drivers and cgroup v2

The kubelet and the runtime must agree on how cgroups are managed. There are two cgroup drivers: `cgroupfs`, where kubelet and runtime write the cgroup filesystem directly, and `systemd`, where systemd owns the cgroup tree. **Lesson advice.** The documentation recommends the `systemd` driver when systemd is the init system and when the node uses cgroup v2. You no longer have to keep two settings in sync by hand: since Kubernetes 1.34 (the `KubeletCgroupDriverFromCRI` feature, now GA and locked on) the kubelet asks the runtime through the `RuntimeConfig` CRI call and uses the driver the runtime reports, logging `Using cgroup driver setting received from the CRI runtime`. Runtimes without that call, specifically containerd 1.7 and older, make the kubelet fall back to its own `cgroupDriver` setting; the 1.37 changelog defers the removal of that fallback to 1.38, aligned with the end of containerd 1.7 support, and kubeadm's `ContainerRuntimeVersion` preflight check warns when the runtime lacks `RuntimeConfig`. So the runtime's own setting, for example `SystemdCgroup = true` for containerd's runc runtime, is the one that decides on a current node. <!-- exam-version-literal: historical 1.34 1.37 1.38 -->

cgroup v1 has been deprecated since Kubernetes 1.35, and the kubelet setting `failCgroupV1` now defaults to `true`, so a default 1.37 kubelet refuses to start on a cgroup v1 host. `stat -fc %T /sys/fs/cgroup` prints `cgroup2fs` on cgroup v2 and `tmpfs` on cgroup v1. Module 5.4 covers that start failure from the troubleshooting side. <!-- exam-version-literal: historical 1.35 1.37 -->

There is one subtle runtime trap that shows up in mixed environments. Package presence does not always equal active runtime. A node image might contain Docker tooling for image-building convenience, containerd because it is the active CRI runtime, and distribution-specific helper scripts from an older bootstrap path. If you choose commands based only on what happens to be installed, you can inspect a dead service while kubelet is using a different socket. **Lesson advice.** The node status runtime column and kubelet configuration are better anchors because they reveal the path kubelet is actually following.

Runtime choice also affects failure blast radius. If containerd is unhealthy on one worker, Pods already running on other workers may continue without issue, and the scheduler can place replacement Pods elsewhere if capacity exists. If every node in a pool shares a broken runtime configuration, the cluster may accept new workloads but fail to start them across the pool. **Lesson advice.** This is why node-pool rollouts should include runtime smoke tests, not just a successful boot. A simple `crictl info` and a small test Pod can catch a bad endpoint before real workloads depend on it.

---

## Part 3: CNI - Container Network Interface

The Container Network Interface handles the network setup that makes a Pod more than a process on a node. Kubernetes requires that every Pod receive its own IP address and that Pods can communicate with each other without the application needing to perform manual NAT. The kubelet does not implement that network fabric, and since Kubernetes 1.24 it does not manage CNI at all: the old kubelet `--network-plugin` and `--cni-bin-dir` flags were removed with dockershim. During Pod sandbox creation, the container runtime invokes CNI plugins using configuration from the node, and those plugins create interfaces, assign IP addresses, install routes, and often participate in policy enforcement or overlay routing. <!-- exam-version-literal: historical 1.24 -->

```
┌────────────────────────────────────────────────────────────────┐
│                       CNI Flow                                  │
│                                                                 │
│   1. kubelet asks the runtime over CRI: RunPodSandbox          │
│   2. Runtime creates the sandbox and its network namespace     │
│   3. Runtime executes the CNI plugin chain (ADD) from the      │
│      first config file in /etc/cni/net.d/, binaries in         │
│      /opt/cni/bin/:                                            │
│      - Creates the Pod interface (for example a veth pair)     │
│      - Assigns an IP from the node's Pod range (IPAM)          │
│      - Sets up routes                                          │
│   4. Runtime reports the Pod IP back to kubelet                │
│   5. Pod can now communicate with other Pods                   │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

The exact implementation differs sharply across plugins. Flannel emphasizes a simple overlay network, and its `flanneld` daemon does not enforce NetworkPolicy by itself. Calico offers several datapaths and routing modes, including BGP, together with its own policy features. Cilium builds networking, security, and observability on an eBPF datapath, which makes kernel support part of the decision. Cloud-provider plugins such as the AWS VPC CNI give Pods addresses from the cloud network, which simplifies some traffic paths but ties behavior to that provider's address management limits. kind, which this module's lab uses, installs its own small plugin, kindnet.

| Plugin | Durable idea it represents | Trade-off to weigh |
|--------|----------------------------|--------------------|
| **kindnet** | Minimal plugin for local test clusters (kind's default) | Built for kind, not for production clusters |
| **Flannel** | Simple overlay network | Policy needs an added controller or another project |
| **Calico** | Routed or overlay networking with policy | More concepts to operate (routing modes, its own policy resources) |
| **Cilium** | eBPF datapath with policy and observability | Depends on kernel features; a different debugging toolset |
| **AWS VPC CNI** | Pods use cloud-network addresses | Tied to one provider and its per-node address limits |

> **Landscape snapshot — as of 2026-11.** **Lesson advice.** This changes fast; verify against each project's documentation before relying on specifics. The Flannel README says `flanneld` does not enforce NetworkPolicy and that its Helm chart's `netpol.enabled` option deploys the Kubernetes SIGs `kube-network-policies` controller beside it. Calico's README lists eBPF, standard Linux, Windows and VPP data planes, BGP and VXLAN networking, and Kubernetes network policy support. Cilium's README describes an eBPF-based datapath that enforces network policies from L3 to L7. The AWS VPC CNI README describes Pod networking on Elastic Network Interfaces. The Weave Net repository (`weaveworks/weave`) is archived, so older guides that recommend it are out of date. kind has enforced NetworkPolicy through `kube-network-policies` inside kindnet since kind v0.24.0.

### CNI Configuration on the Node

The operational contract is usually visible in three places on each node. CNI plugin binaries live under `/opt/cni/bin/`, configuration files live under `/etc/cni/net.d/`, and plugin agents usually run as DaemonSet Pods, in `kube-system` or in the plugin's own namespace. With their default settings, containerd and CRI-O both use the first configuration file in lexical file-name order, which is why plugins name their files with numeric prefixes such as `10-kindnet.conflist`, and why stale files from old installations cause surprising behavior after a migration. A cluster may have healthy Calico Pods, but if a node still selects an old Flannel configuration, the runtime invokes the wrong plugin chain.

The configuration is JSON, normally a `.conflist` naming a list of plugins that run in order, with a `cniVersion` field that says which CNI specification version the file is written for. The Kubernetes documentation requires a plugin compatible with v0.4.0 or later of the CNI specification and recommends one compatible with v1.0.0 (plugins can be compatible with multiple spec versions); the specification itself is at v1.1.0. The runtime also needs the `loopback` plugin, because every sandbox gets a `lo` interface; containerd configures it through the CNI `loopback` binary, so a missing `/opt/cni/bin/loopback` breaks sandboxes even when the main plugin is present.

```bash
# List CNI binaries
ls /opt/cni/bin/

# List CNI configurations (the runtime uses the first file in lexical order)
ls /etc/cni/net.d/

# Read the active CNI config
cat /etc/cni/net.d/10-kindnet.conflist  # Example for kind's kindnet
```

**Pause and predict:** you just ran `kubeadm init`, the control plane started, and CoreDNS Pods remain stuck in Pending. What is missing from the cluster, and why does CoreDNS reveal this absence before any user applications are deployed?

<details>
<summary>Check your prediction</summary>

kubeadm intentionally does not install a CNI network plugin; its documentation states that CoreDNS will not start up before a network is installed. With no CNI configuration the runtime reports the network as not ready, so the node is `NotReady` and carries the `node.kubernetes.io/not-ready` taint, and CoreDNS, the first Pod-network workload kubeadm deploys, stays `Pending`. Control-plane static Pods use the host network, which is why they run without a Pod network.

</details>

**Lesson advice.** Recognizing that basic bootstrapping stops short of network provisioning directs your immediate focus toward cluster add-on installation rather than control plane daemon troubleshooting.

```bash
# What CNI is running? Agents are usually DaemonSets, in kube-system or their own namespace
kubectl get daemonsets -A

# Check CNI agent logs (use the namespace and label from the DaemonSet above)
kubectl -n kube-system logs -l app=kindnet --tail=50   # Example for kind's kindnet

# Verify Pod IP allocation
kubectl get pods -o wide  # Check the IP column

# Test Pod-to-Pod connectivity from a Pod that has wget
kubectl exec pod-a -- wget -qO- --timeout=2 http://<pod-b-ip>
```

### When the Network Is Not Ready

When diagnosing CNI, separate readiness symptoms, sandbox symptoms, and data-path symptoms. If a node has no usable CNI configuration at all, the runtime's `NetworkReady` condition is false and the node goes `NotReady`, so new Pods stay `Pending`. If the configuration exists but the plugin fails, for example a missing binary, an unhealthy agent, or exhausted IP addresses, Pods are scheduled but stay in `ContainerCreating` with `FailedCreatePodSandBox` events naming the plugin. If Pods are Running but cannot reach each other, the plugin may be assigning addresses but failing at routes, encapsulation, policy, or host firewall integration. **Lesson advice.** If only cross-node traffic fails, suspect overlay, routing, BGP, cloud security groups, or eBPF program state before blaming application containers.

```bash
# Node NotReady: read the Ready condition message
kubectl describe node <node-name> | grep -A8 Conditions
# Look for: "container runtime network not ready: NetworkReady=false"

# Pods stuck in ContainerCreating
kubectl describe pod <pod-name>
# Look for: FailedCreatePodSandBox ... "failed to setup network for sandbox"

# On the node: does CNI configuration exist, and are the binaries there?
ls -la /etc/cni/net.d/
ls -la /opt/cni/bin/

# Check the CNI agent on that node (namespace and label from kubectl get daemonsets -A)
kubectl -n <cni-namespace> get pods -o wide
kubectl -n <cni-namespace> logs <agent-pod-on-that-node>

# Node network issues
ip addr show  # Check interfaces
ip route      # Check routes
```

Exercise scenario: a learner builds a kubeadm cluster, skips CNI installation, and sees every node report `NotReady` while CoreDNS and every application Pod stay `Pending`. The fix might be a single `kubectl apply -f ...` command for the chosen plugin, but the lesson is larger than that command. Kubeadm prepares Kubernetes control-plane components; it does not decide your Pod network implementation. In production, the equivalent failure may come from a bad DaemonSet rollout, stale CNI configuration, or a node image that omitted required binaries, so the same diagnostic sequence still applies.

NetworkPolicy adds another layer of responsibility. Kubernetes defines the `NetworkPolicy` API, but enforcement is provided by the network plugin. A cluster whose plugin does not implement policy accepts policy objects and stores them, but nothing enforces them. **Lesson advice.** For CKA purposes, remember that a connectivity failure after a policy change can be perfectly healthy CNI behavior rather than a broken network. Read the selected plugin, the namespace labels, the Pod labels, and the policy rules before assuming the datapath is damaged. Module 5.5 walks through policy direction on the same kind setup this module's lab uses.

CNI also has a timing relationship with cluster bootstrap that explains many first-cluster surprises. Control-plane static Pods can run on the host network, so the API server may be healthy before general Pod networking exists. CoreDNS and ordinary application Pods need the Pod network, so they expose the missing add-on quickly. That is why a kubeadm cluster can look half alive: `kubectl` works and nodes register, but they stay `NotReady` and workloads wait. **Lesson advice.** The fix is not to rewrite Deployments; it is to install and verify the network plugin chosen for the Pod CIDR and environment.

**Lesson advice.** In production-like clusters, CNI evidence should be collected per node, not only at the cluster level. A DaemonSet can show most replicas ready while one worker has a stale configuration file, missing binary, or host firewall drift. A policy change can affect only Pods with a certain label or namespace selector. A cloud-provider CNI can exhaust assignable Pod addresses on a subset of nodes even while the cluster still has CPU and memory. These partial failures are why `kubectl get pods -o wide`, node names, and per-node plugin logs matter during network diagnosis.

**Lesson advice.** Finally, be careful with connectivity tests. A successful Service request proves a different path than a direct Pod-IP request, because kube-proxy or an alternative service implementation may be involved. A same-node Pod request proves less than a cross-node request, because cross-node traffic needs routing, encapsulation, cloud rules, or eBPF programs to work beyond the local host. **Lesson advice.** Good tests name the path they are validating. In the hands-on exercise, you will create two Pods and read their IPs explicitly so you can reason about the CNI layer rather than accidentally testing only DNS or Services.

---

## Part 4: CSI - Container Storage Interface

The Container Storage Interface moves persistent-volume implementation out of Kubernetes core and into storage drivers. A PersistentVolumeClaim is an application request, not a disk by itself. A StorageClass points that request at a provisioner, parameters, reclaim policy, binding behavior, and expansion rules. CSI controller components create or delete the backing volume, while CSI node components publish the volume on the node where the Pod runs. That split lets storage systems integrate with Kubernetes without requiring their provisioning code to live inside the Kubernetes tree.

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
│   external-provisioner sidecar (CSI controller Pod)            │
│   calls CreateVolume: "Provision a 10Gi volume"                │
│            │                                                    │
│            ▼                                                    │
│   Storage backend (for example a cloud API) creates the disk   │
│            │                                                    │
│            ▼                                                    │
│   PersistentVolume created and bound                           │
│            │                                                    │
│            ▼                                                    │
│   Pod scheduled to a node                                      │
│            │                                                    │
│            ▼                                                    │
│   Attach/detach controller creates a VolumeAttachment;         │
│   external-attacher calls ControllerPublishVolume              │
│            │                                                    │
│            ▼                                                    │
│   kubelet calls the CSI node plugin: stage and publish (mount) │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

CSI has two operational personalities. The controller side is cluster-scoped and handles work such as provisioning, deleting, attaching, detaching, snapshotting, and resizing, depending on driver capability. It usually runs as a Deployment or StatefulSet in the driver's namespace, with sidecar containers maintained by the Kubernetes storage community (`external-provisioner`, `external-attacher`, `external-resizer`, and `csi-snapshotter`) that watch Kubernetes objects and translate them into CSI calls. The node side runs on each worker as a DaemonSet and handles stage, publish, unpublish, mount, and unmount; its `node-driver-registrar` sidecar registers the driver with the kubelet through the socket directory `/var/lib/kubelet/plugins_registry/`. Existing Pods with already mounted volumes may continue reading and writing for a while if the controller is down, but new PVC provisioning, attach operations, and some lifecycle changes will fail. That distinction prevents you from chasing the wrong logs during a storage incident.

```
┌────────────────────────────────────────────────────────────────┐
│                   CSI Architecture                              │
│                                                                 │
│   ┌─────────────────────────────────────────────────────────┐  │
│   │       CSI Controller (Deployment or StatefulSet)         │  │
│   │  - Runs in the driver's namespace                       │  │
│   │  - Driver container plus sidecars: external-provisioner,│  │
│   │    external-attacher, external-resizer, csi-snapshotter │  │
│   │  - Handles provisioning, attach/detach, resize, snapshot│  │
│   └─────────────────────────────────────────────────────────┘  │
│                                                                 │
│   ┌─────────────────────────────────────────────────────────┐  │
│   │              CSI Node Plugin (DaemonSet)                 │  │
│   │  - Runs on every node that mounts the driver's volumes  │  │
│   │  - Handles stage/publish (mount) and unmount            │  │
│   │  - node-driver-registrar registers it with the kubelet, │  │
│   │    which records it in the node's CSINode object        │  │
│   └─────────────────────────────────────────────────────────┘  │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

| Driver name | Storage | Environment |
|-------------|---------|-------------|
| **ebs.csi.aws.com** | AWS EBS | AWS |
| **pd.csi.storage.gke.io** | Google Compute Engine Persistent Disk | Google Cloud |
| **disk.csi.azure.com** | Azure Disk | Azure |
| **csi.vsphere.vmware.com** | vSphere | VMware |
| **rbd.csi.ceph.com** | Ceph RBD through Ceph CSI | On-premises (Rook prefixes the name with its namespace) |
| **hostpath.csi.k8s.io** | A directory on one node | CI and demos only; its README says not to use it as an example of a real driver |

Local storage and remote storage trade different failure modes. A local volume can be fast because data sits on the node's own disk, but it ties the workload to that node and complicates recovery when the node fails. A remote CSI-backed block volume may add attach latency or cloud API dependency, but it can often move with a rescheduled Pod inside the driver's constraints. Distributed storage systems such as Ceph add another set of trade-offs: more moving pieces and operational complexity in exchange for storage independence from a single cloud provider or node.

### CSI Objects You Can Inspect

Kubernetes records CSI state in built-in `storage.k8s.io/v1` objects, not in CRDs. A `CSIDriver` object, usually created by the driver's installer, tells Kubernetes how to treat the driver: whether it needs an attach step (`attachRequired`), whether it wants Pod information on mount, which volume lifecycle modes it supports, and whether the scheduler should keep Pods off nodes where the driver is missing (`preventPodSchedulingIfMissing`). That last field is opt-in and defaults to `false`; it was added as alpha in Kubernetes 1.36 and is beta in 1.37, where its `VolumeLimitScaling` feature gate is on by default, so a driver must still set it to `true` before scheduling changes. A `CSINode` object, named after its node, lists the drivers registered on that node with their node IDs, topology keys, and volume limits; the kubelet creates it at startup even when no driver is installed, so an empty driver list is normal on a cluster without CSI. A `VolumeAttachment` object records each attach of a volume to a node for drivers that need one. <!-- exam-version-literal: historical 1.36 1.37 -->

```bash
# List CSI drivers in the cluster
kubectl get csidrivers

# Which drivers are registered on each node?
kubectl get csinodes
kubectl describe csinode <node-name>

# Attach records for drivers that need an attach step
kubectl get volumeattachments

# View StorageClasses and the provisioner each one names
kubectl get storageclasses
kubectl describe storageclass <name>

# Check which CSI driver backs each PV (empty for PVs not provisioned by CSI)
kubectl get pv -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.spec.csi.driver}{"\n"}{end}'
```

**Pause and predict:** what would happen if the CSI controller pod crashed while the CSI node plugins on each worker were still running? Which storage operations continue functioning, and which stall until the controller recovers?

<details>
<summary>Check your prediction</summary>

Existing mounted volumes keep functioning because the filesystem mounts already exist on the worker nodes. However, provisioning new PersistentVolumeClaims, attaching volumes to new nodes, resizing, snapshotting, and deleting unneeded volumes will fail until the controller recovers.

</details>

**Lesson advice.** Distinguishing centralized controller duties from distributed node-level mount operations guides engineers to target the appropriate component logs during storage outages.

```bash
# PVC stuck in Pending
kubectl describe pvc <pvc-name>
# Look for: Events showing provisioning errors, or WaitForFirstConsumer

# Find the driver's controller and node Pods (namespace and names vary by driver)
kubectl get pods -A -o wide | grep -i csi

# Check CSI controller logs: the provisioner sidecar and the driver container
# (container names vary by driver; csi-provisioner is a common sidecar name)
kubectl -n <driver-namespace> logs <controller-pod> -c csi-provisioner
kubectl -n <driver-namespace> logs <controller-pod> -c <driver-container>

# Check the node plugin on the node where the Pod runs
kubectl -n <driver-namespace> logs <node-plugin-pod> -c <driver-container>

# Verify CSI driver registration on that node
kubectl describe csinode <node-name>
```

PVC troubleshooting is event-driven. A Pending PVC with a missing StorageClass is a different problem from a StorageClass that names an uninstalled provisioner, and both differ from a driver that lacks cloud permissions. `kubectl describe pvc` tells you which provisioner was asked to provision and what error it reported. `kubectl get storageclasses` tells you which provisioners are available to claims. `kubectl get csidrivers` and `kubectl get csinodes` tell you whether Kubernetes sees the driver registration. The driver logs then show provider-specific details that Kubernetes events may summarize too broadly.

### Snapshots, Migration, and Non-CSI Provisioners

Volume snapshots are a CSI feature delivered in pieces. `VolumeSnapshot`, `VolumeSnapshotContent`, and `VolumeSnapshotClass` are CRDs in `snapshot.storage.k8s.io/v1`, not part of the core API. The documentation makes the CRDs, the snapshot controller, and its validating webhook the responsibility of the Kubernetes distribution, while each CSI driver that supports snapshots ships the `csi-snapshotter` sidecar. So `kubectl get volumesnapshots` returning "the server doesn't have a resource type" means the distribution did not install snapshot support, not that the driver is broken.

The migration from in-tree storage plugins to CSI is also a maintenance story, and it is now complete. In-tree plugins forced Kubernetes releases to carry provider-specific storage code, which made storage evolution depend on core release timing. Every cloud and vendor in-tree plugin has since been removed; the last one, Portworx, went in Kubernetes 1.36. Old PersistentVolumes that still use an in-tree type such as `awsElasticBlockStore` or `gcePersistentDisk` keep working only because Kubernetes redirects their operations to the matching CSI driver (`ebs.csi.aws.com`, `pd.csi.storage.gke.io`), which must be installed. CSI lets storage projects ship independently, fix bugs on their own cadence, and expose driver-specific capabilities through sidecars and CRDs. The trade-off is that cluster operators must now own those add-ons explicitly. **Lesson advice.** A storage driver is not a passive library; it is a set of workloads, RBAC, sockets, node registrations, and external API permissions that should be monitored and upgraded. <!-- exam-version-literal: historical 1.36 -->

Not every dynamic provisioner is a CSI driver. An external provisioner can watch PVCs and create PersistentVolumes itself without implementing CSI. kind's default `standard` StorageClass is one such case: it names the provisioner `rancher.io/local-path`, run by local-path-provisioner in the `local-path-storage` namespace, which creates node-local volumes under `/var/local-path-provisioner`. On a kind cluster, then, `kubectl get csidrivers` lists nothing while PVCs still bind. **Lesson advice.** Read the StorageClass `provisioner` field before deciding which logs to open.

Storage failures are often slower to recognize than runtime or network failures because the object model has more intermediate states. A PVC may be Pending for a while before anyone notices, especially if the application Deployment was applied at the same time and is waiting for the claim. A PV can be Bound while the Pod still fails to mount it on a specific node. A volume can attach successfully but fail at filesystem mount because of node dependencies or permissions. **Lesson advice.** Reading PVC events, Pod events, and driver logs together helps you locate which storage transition failed instead of treating all storage errors as identical.

Topology is another reason CSI diagnosis requires more than checking whether a driver exists. Some volumes are restricted to a zone, region, node, or storage pool, and the scheduler must respect those constraints when placing Pods. A StorageClass with `volumeBindingMode: WaitForFirstConsumer` intentionally waits for Pod scheduling before provisioning so that the volume appears in the right topology. That behavior is healthy, but it can look confusing if you expect every PVC to bind immediately. **Lesson advice.** When you see `WaitForFirstConsumer` or topology terms, read them as scheduling coordination rather than automatic evidence of a broken driver.

---

## Part 5: Reading Extension Evidence End to End

The fastest way to debug extension interfaces is to avoid treating CRI, CNI, and CSI as disconnected acronyms. **Lesson advice.** Start with the observed object and ask which contract must have succeeded immediately before the object could advance. A Pod that is unscheduled has not reached kubelet, so **Lesson advice.** extension debugging is premature unless the `FailedScheduling` reason names a node taint such as `node.kubernetes.io/not-ready`, which points back at the node's runtime or network readiness, or a volume the scheduler cannot place: it cannot bind the requested volumes, a zone requirement fails, a CSI volume limit fails, or the node has no CSI driver. Those volume reasons point at the claim and its driver. A Pod assigned to a node but waiting on sandbox creation points toward runtime or network setup. A Pod held in `ContainerCreating` with `FailedMount` events points toward volume attach or publication, because the kubelet starts no container until every volume the Pod needs is attached and mounted. A Pending PVC that has never bound points toward StorageClass, provisioner, permissions, or controller behavior rather than application code.

| Interface | Kubernetes Talks To | Plugin Provides | Where to Look |
|-----------|--------------------|--------------------|-----------------|
| CRI | Container runtime, over a CRI socket | Sandbox and container lifecycle | `/run/containerd/containerd.sock`, `/etc/containerd/config.toml`, `crictl` |
| CNI | Network plugin, executed by the runtime | Pod IPs, routing, policies | `/etc/cni/net.d/`, `/opt/cni/bin/`, CNI DaemonSet |
| CSI | Storage driver, over CSI sockets | Volume provisioning, attach, mount | `CSIDriver`, `CSINode`, `VolumeAttachment`, `/var/lib/kubelet/plugins_registry/` |

The interface summary is intentionally compact, but every cell points to evidence. For CRI, use node status, runtime service state, CRI socket paths, `crictl`, and kubelet runtime errors. For CNI, use the node's `Ready` condition, the node's CNI directories, plugin DaemonSet logs, Pod events, IP allocation, and packet tests between Pods. For CSI, use StorageClasses, PVC events, `CSIDriver` and `CSINode` resources, controller logs, node plugin logs, and mount evidence from the target Pod. This is not a random checklist; it is a map from Kubernetes abstraction to the component that must fulfill it.

**Lesson advice.** When you are under time pressure, write down the current lifecycle stage in plain language. "The Pod was scheduled but the sandbox network failed" is more useful than "the Pod is broken." "The claim has not been provisioned" is more useful than "storage is broken." "The runtime service is stopped" is more useful than "the node is bad." These short diagnoses force you to name the interface and the missing transition. They also produce cleaner fixes, because you can verify that the exact transition now succeeds after your change.

```bash
# ===== CRI Issues =====
# Symptom: node NotReady with a runtime message, or "container runtime is down"
sudo systemctl status containerd
sudo journalctl -u containerd
sudo crictl info

# ===== CNI Issues =====
# Symptom: node NotReady with "NetworkReady=false", or Pods in ContainerCreating
# with FailedCreatePodSandBox events
ls /etc/cni/net.d/ /opt/cni/bin/
kubectl get daemonsets -A
kubectl -n <cni-namespace> logs <cni-agent-pod>

# ===== CSI Issues =====
# Symptom: PVC stuck in Pending, "provisioning failed", or FailedMount events
kubectl describe pvc <name>
kubectl get storageclasses
kubectl get csidrivers
kubectl -n <driver-namespace> logs <csi-controller-pod> -c csi-provisioner
```

Which approach would you choose here and why: starting from node services, starting from Pod events, or starting from plugin Pods?

<details>
<summary>Check your prediction</summary>

**Lesson advice.** In an exam, start from Kubernetes events and conditions when you have an object symptom, because they tell you what the control plane and kubelet already tried. Move to node services when the event or node condition mentions runtime, sandbox, network readiness, or mount failures. Move to plugin Pods when the event names a plugin or provisioner. This order keeps you from spending precious time in low-level commands before you know which interface owns the failure.

</details>

---

## Patterns & Anti-Patterns

**Lesson advice.** Good platform teams treat extension interfaces as first-class cluster components. They do not merely apply a CNI YAML once, install a runtime package once, and forget the system exists. **Lesson advice.** They version node images, plugin manifests, RBAC, StorageClasses, and upgrade procedures together, because those pieces form the invisible floor beneath every workload. The patterns below are useful because they reduce ambiguity during failures: each one makes the active implementation discoverable, testable, and replaceable without relying on memory.

| Pattern | When to Use It | Why It Works | Scaling Considerations |
|---------|----------------|--------------|------------------------|
| **Lesson advice.** Declare one active CNI configuration per node | Any kubeadm or self-managed cluster | The runtime invokes a predictable plugin chain | Enforce with image build checks or node bootstrap validation |
| **Lesson advice.** Standardize runtime inspection with `crictl` | Every node that runs a CRI runtime | The tool speaks the same interface kubelet uses | Configure the endpoint in `/etc/crictl.yaml` consistently across node pools |
| **Lesson advice.** Let the runtime own the cgroup driver | Nodes on containerd 2.x or current CRI-O | The kubelet reads the driver from the runtime, so there is one setting to get right | Set the runtime's driver in the node image; plan containerd 1.7 nodes out before the kubelet fallback goes |
| **Lesson advice.** Treat StorageClasses as platform APIs | Multi-team clusters with dynamic provisioning | App teams request capabilities without embedding provider details | Document defaults, reclaim policy, expansion, and topology behavior |
| **Lesson advice.** Monitor controller and node plugin Pods separately | CSI and advanced CNI deployments | Controller failures and node failures produce different symptoms | Alert on DaemonSet coverage, controller availability, and registration resources |

Anti-patterns usually come from assuming that Kubernetes core owns more than it actually owns. A team sees nodes go `NotReady` and restarts the API server, even though the node condition says the network plugin is not ready. Another team changes application YAML to work around a Pending PVC, even though the StorageClass points at a missing driver. These responses waste time because they fight the wrong layer. **Lesson advice.** The better alternative is to follow the contract boundary and ask which external component failed to deliver its part of the lifecycle.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Installing multiple CNIs and leaving old config files | Nodes may select stale configuration before the intended plugin | **Lesson advice.** Remove stale files and validate `/etc/cni/net.d/` during bootstrap |
| Using `docker` commands as the only runtime diagnostic | Current nodes may not run Docker Engine at all | **Lesson advice.** Use `kubectl get nodes -o wide` and `crictl` against the CRI endpoint |
| Creating PVCs before installing a matching CSI driver | Claims stay Pending with provisioner errors | **Lesson advice.** Install and verify the driver, then define StorageClasses and claims |
| Treating NetworkPolicy as always enforced | Some plugins do not implement policy enforcement | **Lesson advice.** Confirm plugin capability and test allowed and denied paths |
| Ignoring plugin namespace health | Add-on Pods can fail while core components appear healthy | **Lesson advice.** Include CNI and CSI DaemonSets, Deployments, and logs in triage |

**Lesson advice.** The pattern you should internalize is evidence before action. Restarting kubelet, deleting Pods, or reinstalling a plugin may appear to fix a symptom temporarily, but it can also erase the evidence that would have identified the real contract breach. On a practice cluster you can experiment freely, but in a production-style mindset **Lesson advice.** you first capture events, logs, selected configuration, and resource state. Then you change the smallest layer that explains the symptom. That discipline is exactly what the CKA exam rewards when a task gives you a broken node or storage claim.

**Lesson advice.** For teams running many clusters, these patterns become automation requirements. Node conformance checks can verify the runtime socket, CNI binaries, CNI configuration, and plugin DaemonSet readiness before a node joins the schedulable pool. Storage smoke tests can create a small claim, mount it, write a file, and delete it after upgrades. Network smoke tests can run same-node and cross-node Pod connectivity checks. None of these tests replace monitoring, but they catch the most damaging interface regressions at the moment they are introduced, when rollback is still simple.

---

## Decision Framework

**Lesson advice.** Use the interface decision framework when a workload does not reach the state you expect. The first branch is whether the object has been scheduled, because unscheduled Pods are usually scheduler or resource-placement problems rather than CRI, CNI, or CSI problems; the exceptions are a `not-ready` taint, which sends you to the node's runtime and network readiness, and a volume the scheduler cannot place, which sends you to the claim and its driver. The second branch is whether the Pod's volumes are attached and kubelet can mount them and then create the sandbox and containers; a volume that cannot attach or mount keeps the Pod in `ContainerCreating` with `FailedMount` events, since no container starts before its volumes are mounted. The third branch is whether the running Pod has network dependencies, or storage I/O on an already mounted volume, that fail after container start. This keeps your troubleshooting path aligned with the lifecycle instead of with whichever plugin name you remember first.

| Symptom | First Interface to Suspect | Evidence to Gather | Likely Next Move |
|---------|----------------------------|--------------------|------------------|
| Node `NotReady` with runtime messages | CRI | `journalctl -u kubelet`, `systemctl status containerd`, `crictl info` | **Lesson advice.** Restore runtime service or fix kubelet runtime endpoint |
| Node `NotReady` with `NetworkReady=false` | CNI | Node `Ready` message, `/etc/cni/net.d/`, CNI DaemonSet on that node | **Lesson advice.** Install the plugin or restore its configuration |
| Pod stuck in `ContainerCreating` with `FailedCreatePodSandBox` | CNI | Pod events, `/opt/cni/bin/`, CNI agent logs on that node | **Lesson advice.** Repair CNI binaries, agent, or IP allocation |
| Pod Running but cross-node traffic fails | CNI | Pod IPs, routes, plugin logs, policy objects, node firewalls | **Lesson advice.** Diagnose routing, overlay, policy, or cloud security rules |
| PVC Pending with provisioning event | CSI | PVC events, StorageClass provisioner, CSI controller logs | **Lesson advice.** Fix StorageClass, driver installation, or external permissions |
| Pod fails to mount a bound PVC | CSI | Pod events, `CSINode`, `VolumeAttachment`, node plugin logs | **Lesson advice.** Inspect node plugin and volume publish operations |
| Container image pulled but process will not start | CRI and workload config | `crictl inspect`, container logs, Pod events | **Lesson advice.** Separate runtime failure from application command failure |

**Lesson advice.** When choosing between implementations, begin with environment constraints rather than popularity. containerd suits teams that also want its general-purpose tooling and broad distribution packaging; CRI-O suits teams that want a runtime scoped to Kubernetes and versioned with it. Calico fits when routing choices such as BGP and rich policy matter. Cilium fits when an eBPF datapath, policy and observability justify its kernel requirements and learning curve. Flannel can still be useful in simple labs where policy and advanced visibility are not the goal, or with its optional policy controller. CSI choice is usually dictated by where your data lives and what recovery behavior the workload requires.

There is also a migration decision hiding in this framework. Swapping a CNI or CSI driver is not like changing an application label, because existing node state, IP allocation, routes, volume attachments, and plugin-specific CRDs may exist. The interface gives Kubernetes a standard way to call the implementation, but it does not magically translate one provider's operational state into another provider's state. **Lesson advice.** Plan migrations with compatibility notes, maintenance windows, rollback steps, and tests that prove new Pods, existing Pods, new PVCs, and existing volumes behave as expected.

**Lesson advice.** Use defaults deliberately. A default StorageClass is convenient because developers can create PVCs without naming a class, but it is also a platform promise about cost, performance, topology, reclaim behavior, and expansion. A default CNI choice is convenient because every workload gets networking without thinking about the implementation, but it also defines your NetworkPolicy behavior and observability options. A default runtime reduces node variance, but it should still be documented in node build standards. Defaults are useful when they are explicit; they are dangerous when nobody remembers who chose them or how to verify them.

The same framework helps you communicate during incidents. **Lesson advice.** Instead of saying "Kubernetes networking is down," say "new Pod sandboxes on node pool A fail CNI setup, while existing Pods continue passing traffic." Instead of saying "storage is down," say "new PVC provisioning through the EBS CSI controller fails with an authorization error, while already mounted volumes remain healthy." That level of precision changes the repair path and the people you involve. It also keeps application teams from changing code when the platform contract is the real failing component.

---

## Did You Know?

- Docker images continued to work after Kubernetes 1.24 removed dockershim because the image format and the kubelet runtime adapter are different concerns; OCI-compatible images can be pulled and run by containerd or CRI-O. <!-- exam-version-literal: historical 1.24 -->
- CNI configuration file order matters because, with default settings, containerd and CRI-O use the first file in `/etc/cni/net.d/` in lexical order; numeric prefixes such as `10-kindnet.conflist` make the selection predictable.
- The in-tree portworxVolume driver was removed in Kubernetes v1.36, Kubernetes redirects all operations for this type to the pxd.portworx.com CSI driver, glusterfs volumes no longer work, scaleIO volumes no longer work, storageos volumes no longer work, and rbd volumes no longer work, while the in-tree awsElasticBlockStore driver was removed in Kubernetes v1.27, the in-tree azureDisk driver was removed in Kubernetes v1.27, and the in-tree gcePersistentDisk driver was removed in Kubernetes v1.28. <!-- exam-version-literal: historical 1.36 1.27 1.28 -->
- The kubelet creates a `CSINode` object for its node even when no CSI driver is installed, so an empty `DRIVERS` count of `0` is a normal answer on a lab cluster, not a broken registration.

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Forgetting to install CNI after kubeadm initialization | kubeadm creates the control plane but intentionally leaves the Pod network choice to the operator | **Lesson advice.** Install one supported CNI plugin, then confirm node readiness, CoreDNS readiness, and Pod IP allocation |
| Leaving multiple CNI configuration files on a node | Old plugin files remain after migration or lab experimentation | **Lesson advice.** Keep one intended configuration chain in `/etc/cni/net.d/` and remove stale files during node bootstrap |
| Using `docker ps` as the runtime source of truth | Learners remember older Docker-based nodes and miss the CRI change | **Lesson advice.** Check the node runtime column and use `crictl` against the active CRI endpoint |
| Setting the kubelet `cgroupDriver` and expecting it to win | Older guides predate the kubelet reading the driver from the runtime | **Lesson advice.** Set the driver in the runtime (`SystemdCgroup = true` for containerd's runc) and check the kubelet log line that reports it |
| Debugging PVC Pending from the application Pod first | The claim has not been provisioned, so no Pod-level mount exists yet | **Lesson advice.** Read PVC events, StorageClass provisioner names, and CSI controller logs before changing the workload |
| Checking only CSI controller logs for mount failures | Volume publishing happens on the node where the Pod runs | **Lesson advice.** Inspect `CSINode`, node plugin logs, and Pod events for attach and mount evidence |
| Assuming every CNI enforces NetworkPolicy | The API object is standard, but enforcement depends on plugin capability | **Lesson advice.** Verify plugin support and test both allowed and denied traffic paths |
| Restarting kubelet before collecting evidence | Restarting can clear timing, socket, or event clues needed for diagnosis | **Lesson advice.** Capture Pod events, node conditions, kubelet logs, plugin logs, and selected config before applying a fix |

---

## Quiz

<details>
<summary>1. Your team migrated a lab cluster from Flannel to Cilium. A developer asks whether every Deployment manifest must be rewritten because the network plugin changed. What do you answer?</summary>

No application manifest rewrite is normally required just because the CNI implementation changed. Kubernetes asks the selected plugin to provide Pod networking through the CNI contract, so Pods still receive IP addresses, Services still target Pods, and DNS still resolves names through the same Kubernetes abstractions. The operational behavior can change, especially around NetworkPolicy, observability, routing, and kernel requirements, so you validate connectivity and policy behavior after the migration. **Lesson advice.** The correct action is to test the platform layer, not to edit every workload spec.

</details>

<details>
<summary>2. After a node reboot, new Pods on that node stay in <code>ContainerCreating</code> with <code>FailedCreatePodSandBox</code> events. The node contains both <code>10-calico.conflist</code> and <code>05-flannel.conflist</code> under <code>/etc/cni/net.d/</code>. What is the likely problem and fix?</summary>

The likely problem is stale CNI configuration selection. The runtime uses the first file in lexical order, and `05-flannel.conflist` sorts before `10-calico.conflist`, so sandbox network setup runs a Flannel plugin chain that does not match the installed Calico agents. The fix is to remove the stale configuration, confirm only the intended CNI config remains, and recreate the affected Pods once the runtime invokes the correct plugin. **Lesson advice.** You should also check node bootstrap or image-building steps so the same stale file does not return on replacement nodes.

</details>

<details>
<summary>3. A PersistentVolumeClaim has been Pending for several minutes. <code>kubectl get csidrivers</code> lists the expected driver and the controller Pods are Running. Where do you look next?</summary>

Start with `kubectl describe pvc <name>` because the Events section tells you which provisioner was asked and what error it reported, or that the claim is waiting for a first consumer. Then compare the PVC's requested StorageClass with `kubectl get storageclasses` and inspect the CSI controller's `csi-provisioner` sidecar and driver logs for provider-specific errors. Common causes include a StorageClass that names a different provisioner, missing external cloud permissions, unsupported parameters, or `WaitForFirstConsumer` waiting for a Pod. The fact that `CSIDriver` exists proves registration, not successful volume creation.

</details>

<details>
<summary>4. A colleague upgrades from Kubernetes 1.23 to a newer release and panics because <code>docker ps</code> no longer works on nodes, even though Pods are still Running. What do you tell them? <!-- exam-version-literal: historical 1.23 --></summary>

Tell them that losing the Docker CLI path does not mean containers or images disappeared. Kubernetes removed dockershim in 1.24, so kubelet no longer talks to Docker Engine as its runtime. Current nodes commonly use containerd or CRI-O through CRI, and `crictl ps` is the right node-side inspection tool. Docker-built images still work when they are OCI-compatible, because the image artifact and the kubelet runtime interface are separate concerns. <!-- exam-version-literal: historical 1.24 -->

</details>

<details>
<summary>5. A Pod is Running, but traffic to a Pod on another node times out while traffic to a same-node Pod succeeds. Which interface owns the first investigation path?</summary>

This points first toward CNI data-path behavior, not CRI, because the containers are already running and same-node communication narrows the failure to network routing or policy between nodes. Check Pod IPs, routes, the CNI DaemonSet logs, NetworkPolicy objects, node firewalls, cloud security groups, and plugin-specific status. The exact next command depends on the plugin, but the reasoning is stable: cross-node communication requires the network implementation to route, encapsulate, or program the datapath correctly. CRI would be more likely if containers failed to start at all.

</details>

<details>
<summary>6. A Pod using a bound PVC fails with a mount error on only one worker node. The PVC and PV look healthy. Which CSI component should you inspect first?</summary>

Inspect the CSI node plugin on the worker where the Pod was scheduled, along with the Pod events and that node's `CSINode` object. A bound PVC and PV show that provisioning succeeded, so the controller side has likely done its job. Mounting and publishing the volume into the Pod are node-side responsibilities, and a single-node failure usually points to node plugin health, host mount dependencies, device attachment, permissions, or a driver missing from that node's `CSINode` registration. **Lesson advice.** Controller logs and the `VolumeAttachment` can still help later, but they are not the first place for a node-local mount failure.

</details>

<details>
<summary>7. A new worker joins a {{exam-version cka}} cluster. Its kubelet configuration says <code>cgroupDriver: cgroupfs</code>, but the runtime is containerd 2.x configured with <code>SystemdCgroup = true</code>. Which driver does the kubelet use, and how do you prove it?</summary>

The kubelet uses `systemd`. On current runtimes the kubelet asks the runtime through the `RuntimeConfig` CRI call and adopts the driver the runtime reports, so the kubelet's own `cgroupDriver` setting is only a fallback for runtimes such as containerd 1.7 that lack that call. Prove it from the kubelet log, which records `Using cgroup driver setting received from the CRI runtime` with `cgroupDriver="systemd"`. The fix for a wrong driver is therefore in the runtime configuration, not in the kubelet file.

</details>

---

## Hands-On Exercise

This exercise inspects all three extension interfaces in a disposable kind cluster, from Kubernetes objects down to node-level evidence, then breaks the CNI configuration on purpose and restores it. Run it on a machine where you can create kind clusters; it never touches another cluster or your usual kubeconfig. Your goal is to build a repeatable diagnostic notebook: identify the runtime and its CRI API version, see which cgroup driver the kubelet adopted, identify the network plugin and its node files, prove Pod-to-Pod connectivity, explain the storage path, and watch a missing CNI configuration turn into a `NotReady` node.

Each task states the expected result for the pinned Kubernetes 1.37 and kind v0.33.0 behaviour cited in Sources. Record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

You need Docker with a running daemon (every `kind` command in this exercise selects kind's Docker provider, and node-level tasks run commands inside the kind node container with `docker exec`, never on your own machine), kind v0.33.0, a host with cgroup v2 (the 1.37 kubelet does not start on cgroup v1 by default), and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, and records the ID of the Docker daemon that answered, writes it to a `docker-id` file in the run directory before creating the cluster, and so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. It then records the cluster's single node name, creates the `ext-lab` namespace, and defines `extlab`, which runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, and the `ext-lab` namespace on every call, with a `kubectl` cache directory inside the run directory, so discovery and HTTP caches for this cluster never land in your home directory. <!-- exam-version-literal: example 1.36 1.38 -->

```bash
extlab() {
  command kubectl --kubeconfig "${EXTLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$EXTLAB_DIR/cache" \
    --context "kind-${EXTLAB_CLUSTER:?run the Setup block first}" --namespace ext-lab "$@"
}
extlab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${EXTLAB_CREATED:-} || -n ${EXTLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${EXTLAB_CLUSTER:-unknown}'; run extlab_cleanup first." >&2; false
elif [[ -z $extlab_minor || $extlab_minor -lt 36 || $extlab_minor -gt 38 ]]; then
  echo "kubectl client minor '${extlab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! EXTLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $EXTLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset EXTLAB_DOCKER_ID; false
else
  EXTLAB_DIR=$(mktemp -d /tmp/cka-extlab.XXXXXXXX) &&
    EXTLAB_CLUSTER=cka-extlab-$(printf %s "${EXTLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$EXTLAB_DOCKER_ID" > "$EXTLAB_DIR/docker-id" &&
    printf 'EXTLAB_DIR=%s\nEXTLAB_CLUSTER=%s\nEXTLAB_DOCKER_ID=%s\n' "$EXTLAB_DIR" "$EXTLAB_CLUSTER" "$EXTLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$EXTLAB_CLUSTER" --kubeconfig "$EXTLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    EXTLAB_CREATED=true &&
    EXTLAB_NODE=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name "$EXTLAB_CLUSTER") &&
    [[ $EXTLAB_NODE == "$EXTLAB_CLUSTER-control-plane" ]] &&
    kubectl --kubeconfig "$EXTLAB_DIR/kubeconfig" --cache-dir "$EXTLAB_DIR/cache" \
      --context "kind-$EXTLAB_CLUSTER" create namespace ext-lab &&
    extlab version
fi
```

Continue only when the block printed the `EXTLAB_DIR=...`, `EXTLAB_CLUSTER=...` and `EXTLAB_DOCKER_ID=...` lines, kind reported the cluster ready, `namespace/ext-lab created` appeared, and `extlab version` shows a server version of `v1.37.0`. The node check expects exactly one node named `<cluster name>-control-plane`, which is what kind creates without a config file; if it fails, the cluster is still this run's and the Cleanup block below removes it. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the empty directory with `kept_id=$(<"$EXTLAB_DIR/docker-id"); rm -f "$EXTLAB_DIR/docker-id" && rmdir "$EXTLAB_DIR" && unset EXTLAB_DIR EXTLAB_CLUSTER EXTLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$EXTLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$EXTLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `EXTLAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$EXTLAB_DIR/kubeconfig"; kept_id=$(<"$EXTLAB_DIR/docker-id"); rm -f "$EXTLAB_DIR/docker-id" && rmdir "$EXTLAB_DIR" && unset EXTLAB_DIR EXTLAB_CLUSTER EXTLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$EXTLAB_DIR/docker-id"; false; }`.

`extlab` refuses to run when `EXTLAB_DIR` or `EXTLAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `EXTLAB_DIR: run the Setup block first` and runs nothing. A later `-n kube-system` on an `extlab` command overrides its default namespace but never its kubeconfig or context, so those commands still read this run's cluster. Every `docker exec` below names `$EXTLAB_NODE`, this run's node container.

**Task**: Explore the cluster's CRI, CNI, and CSI configuration from Kubernetes objects down to node-level evidence, then explain which interface each observation proves.

### Task 1: Identify the Container Runtime from the API

```bash
extlab get nodes -o wide
extlab get node "${EXTLAB_NODE:?run the Setup block first}" \
  -o jsonpath='{.status.nodeInfo.containerRuntimeVersion}{"\n"}'
```

Expected: one node named `<cluster name>-control-plane`, `VERSION` `v1.37.0`, and a `CONTAINER-RUNTIME` value of `containerd://2.3.4`; the jsonpath prints the same `containerd://2.3.4`. The kind v0.33.0 base image builds containerd v2.3.4, so if your value differs, check that you used the pinned digest. The node can still be `NotReady` for a few seconds after creation, until its CNI configuration is loaded; that does not hide `nodeInfo.containerRuntimeVersion`, and Part 3 and Task 6 explain the NotReady state.

<details>
<summary>Solution notes for Task 1</summary>

The value is reported by the kubelet in node status, from the runtime's answer to the CRI `Version` call, so it names the runtime the kubelet is actually talking to. **Lesson advice.** That is a better first answer than guessing from packages installed on the host. If the node were `NotReady`, you would read its `Ready` condition message next, before moving to CNI or CSI.

</details>

### Task 2: Inspect CRI and the cgroup Driver Inside the Node

The kind node image ships `crictl` (v1.36.0 at kind v0.33.0) with `/etc/crictl.yaml` pointing at containerd's socket. The Kubernetes `crictl` guide recommends the release matching your Kubernetes version on real nodes; **Lesson advice.** the bundled client is enough for these read-only commands. <!-- exam-version-literal: example 1.36 -->

`kind create cluster` returns when the API server answers. The node can stay `NotReady` until kindnet writes `/etc/cni/net.d/10-kindnet.conflist`, so the first command below waits until the node is `Ready` before the status and file reads. Task 1 already read the runtime version without this wait.

```bash
extlab wait --for=condition=Ready "node/${EXTLAB_NODE:?run the Setup block first}" --timeout=180s
# Which endpoint crictl uses, and what the runtime reports over CRI.
docker exec "${EXTLAB_NODE:?run the Setup block first}" cat /etc/crictl.yaml
docker exec "$EXTLAB_NODE" crictl version
docker exec "$EXTLAB_NODE" sh -c 'crictl info | grep -B1 -E "\"type\": \"(RuntimeReady|NetworkReady)\""'

# Pod sandboxes and containers known to the runtime.
docker exec "$EXTLAB_NODE" crictl pods
docker exec "$EXTLAB_NODE" crictl ps

# The cgroup version, the kubelet's own setting, and the driver it adopted from the runtime.
docker exec "$EXTLAB_NODE" stat -fc %T /sys/fs/cgroup
docker exec "$EXTLAB_NODE" grep -E '^cgroupDriver' /var/lib/kubelet/config.yaml
docker exec "$EXTLAB_NODE" sh -c 'journalctl -u kubelet --no-pager | grep "cgroup driver setting received"'
```

Expected results:

- The wait prints `condition met` for this node.
- `/etc/crictl.yaml` holds `runtime-endpoint: unix:///run/containerd/containerd.sock`.
- `crictl version` prints `RuntimeName: containerd`, `RuntimeVersion: v2.3.4`, and `RuntimeApiVersion: v1`, the only CRI API version the 1.37 kubelet accepts. <!-- exam-version-literal: example 1.37 -->
- The `crictl info` lines include `"type": "RuntimeReady"` and `"type": "NetworkReady"`, each preceded by `"status": true`.
- `crictl pods` lists `Ready` sandboxes for the control-plane static Pods, `kube-proxy`, `kindnet`, CoreDNS, and the local-path provisioner; `crictl ps` lists their `Running` containers.
- `stat` prints `cgroup2fs`. The kubelet file says `cgroupDriver: systemd`, which kind writes for Kubernetes 1.24 and later, and the journal line reads `Using cgroup driver setting received from the CRI runtime` with `cgroupDriver="systemd"`. <!-- exam-version-literal: historical 1.24 -->

<details>
<summary>Solution notes for Task 2</summary>

`crictl` talks to the runtime over the same CRI socket the kubelet uses, so a working `crictl version` proves the endpoint and the API version, independent of the API server. The journal line is the proof that the kubelet asked the runtime for its cgroup driver: kind configures containerd's runc runtime with `SystemdCgroup = true`, and the kubelet adopted that answer. Here the kubelet file agrees, so nothing conflicts; on a node where they disagree, the runtime's answer wins on containerd 2.x.

</details>

### Task 3: Identify the CNI Plugin and Its Node Files

```bash
# The network agent through the API.
extlab -n kube-system get daemonsets
extlab -n kube-system get pods -l app=kindnet -o wide

# Inside the node: the configuration directory, the plugin binaries, and the active chain.
docker exec "${EXTLAB_NODE:?run the Setup block first}" ls /etc/cni/net.d/ /opt/cni/bin/
docker exec "$EXTLAB_NODE" cat /etc/cni/net.d/10-kindnet.conflist
```

Expected results: the DaemonSets are `kindnet` and `kube-proxy`, each with one Pod ready, and the `kindnet-...` Pod is `Running` on the node with the node's own IP (it uses the host network). `/etc/cni/net.d/` holds only `10-kindnet.conflist`, which kindnetd writes. `/opt/cni/bin/` holds `host-local`, `loopback`, `portmap`, and `ptp`. The configuration declares `"cniVersion": "0.3.1"` and `"name": "kindnet"` and chains two plugins: `ptp` with `host-local` IPAM over a `10.244.0.0/24` subnet (the node's slice of kind's `10.244.0.0/16` Pod range), then `portmap`.

<details>
<summary>Solution notes for Task 3</summary>

The runtime, not the kubelet, reads this file and executes those binaries for every new sandbox. `ptp` creates the Pod's interface pair, `host-local` assigns its address from the node's Pod range, and `portmap` serves `hostPort` mappings; `loopback` gives each sandbox its `lo` interface. On a kubeadm cluster you would read the same directories over SSH. A Calico or Cilium node would show that plugin's file and binaries, and its agent may run in its own namespace instead of `kube-system`.

</details>

### Task 4: Prove Pod-to-Pod Networking

```bash
extlab run test1 --image=nginx:1.30
extlab run test2 --image=nginx:1.30
extlab wait --for=condition=Ready pod/test1 pod/test2 --timeout=120s
extlab get pods -o wide

TEST2_IP=$(extlab get pod test2 -o jsonpath='{.status.podIP}')
extlab exec test1 -- curl -s --max-time 5 "http://$TEST2_IP" | grep -o '<title>.*</title>'
```

Expected: `pod/test1 created`, `pod/test2 created`, then `condition met` for both. `get pods -o wide` shows both `Running` on the one node with different `10.244.0.x` addresses, and the request prints `<title>Welcome to nginx!</title>`. If a wait times out on an image pull, that is an environment problem, not part of the exercise; run `extlab describe pod test1` and fix the pull first.

<details>
<summary>Solution notes for Task 4</summary>

The direct Pod-IP request proves that the CNI chain gave each sandbox an address and a route, without involving DNS, Services, or kube-proxy. On this single-node cluster it proves only the same-node path; on a multi-node cluster you would repeat it with Pods on different nodes to test cross-node routing. If the Pods never became Ready, you would go back to events and the node's CNI setup; if they were Running but the request failed, to routes, policies, and plugin logs.

</details>

### Task 5: Follow the Storage Path

```bash
# What the cluster offers for storage.
extlab get csidrivers
extlab get csinodes
extlab get storageclass

# A claim and a consumer.
extlab apply -f - <<'EOF'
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
extlab get pvc data
extlab describe pvc data | sed -n '/^Events:/,$p'

extlab apply -f - <<'EOF'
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
extlab wait --for=condition=Ready pod/writer --timeout=180s
extlab get pvc data
extlab exec writer -- sh -c 'echo extension-interfaces > /data/proof && cat /data/proof'

# Who provisioned the PV, and is it a CSI volume?
PV=$(extlab get pvc data -o jsonpath='{.spec.volumeName}')
extlab get pv "$PV" -o jsonpath='{.metadata.annotations.pv\.kubernetes\.io/provisioned-by}{"\n"}'
extlab get pv "$PV" -o jsonpath='csi driver: [{.spec.csi.driver}]{"\n"}'
```

Expected results:

- `get csidrivers` prints `No resources found`. `get csinodes` shows one `CSINode` named after the node with `DRIVERS` `0`.
- `get storageclass` shows `standard (default)` with `PROVISIONER` `rancher.io/local-path`, `RECLAIMPOLICY` `Delete`, and `VOLUMEBINDINGMODE` `WaitForFirstConsumer`.
- Before the Pod exists, `get pvc data` shows `STATUS` `Pending`, and its events say it is waiting for the first consumer to be created before binding.
- After `writer` is Ready, `get pvc data` shows `Bound` to a `pvc-...` volume, and the `exec` prints `extension-interfaces`.
- The PV annotation prints `rancher.io/local-path`, and the last command prints `csi driver: []`.

<details>
<summary>Solution notes for Task 5</summary>

kind's default storage is a dynamic provisioner that is not a CSI driver: local-path-provisioner watches the claim, creates the PV itself under `/var/local-path-provisioner` on the node, and names itself in the `provisioned-by` annotation. That is why no `CSIDriver` exists, why the kubelet's `CSINode` lists no drivers, and why the PV has no `spec.csi`. `WaitForFirstConsumer` held the claim `Pending` until a Pod needed it, which is healthy behavior, not a fault. On a cluster with a CSI driver, the same commands would show the driver in `csidrivers` and in each node's `CSINode`, and the PV would carry `spec.csi.driver`.

</details>

### Task 6: Break and Restore the CNI Configuration

This task makes the node `NotReady` on purpose. **Lesson advice.** Run it only in this lab cluster, and restore within about four minutes. On a multi-node cluster the node lifecycle controller adds a `not-ready` `NoExecute` taint, and Pods that do not tolerate it are evicted after the default 300-second toleration. A bare Pod, such as the ones this lab creates, is deleted and nothing recreates it. This lab has one node. In Kubernetes 1.37, when every node is NotReady, that controller stops evictions and removes the `not-ready` `NoExecute` taint, so those Pods stay. Restore promptly anyway: a cluster that still has a Ready node uses the eviction path. <!-- exam-version-literal: historical 1.37 -->

Before running it, predict what the Node, a plain new Pod, and a Pod that tolerates the `not-ready` taint will each show while no CNI configuration exists.

```bash
# Break: move the CNI configuration out of the directory, inside this run's node.
docker exec "${EXTLAB_NODE:?run the Setup block first}" sh -c \
  'mkdir -p /root/cni-backup && mv /etc/cni/net.d/10-kindnet.conflist /root/cni-backup/ && ls -A /etc/cni/net.d/'
```

Collect evidence for why the Node, a plain Pod, and a Pod that tolerates the `not-ready` taint each end in the state they do.

<details>
<summary>Hint: where the lesson names these symptoms</summary>

Part 3, "When the Network Is Not Ready", describes what a missing CNI configuration does to the node and to a new Pod.

</details>

<details>
<summary>Commands for the evidence</summary>

```bash
extlab wait --for=condition=Ready=false node/"$EXTLAB_NODE" --timeout=120s
extlab get node "$EXTLAB_NODE" -o jsonpath='{.status.conditions[?(@.type=="Ready")].message}{"\n"}'
docker exec "$EXTLAB_NODE" sh -c 'crictl info | grep -B1 -E "\"type\": \"(RuntimeReady|NetworkReady)\""'
extlab get node "$EXTLAB_NODE" -o jsonpath='{range .spec.taints[*]}{.key}:{.effect}{"\n"}{end}'

# A plain Pod, and one that tolerates the not-ready NoSchedule taint.
extlab run plain --image=nginx:1.30
extlab apply -f - <<'EOF'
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
sleep 20
extlab get pods plain tolerant -o wide
extlab get events --field-selector involvedObject.name=plain
extlab get events --field-selector involvedObject.name=tolerant

# Existing sandboxes keep their network: the Task 4 Pods still talk.
extlab exec test1 -- curl -s --max-time 5 "http://$TEST2_IP" | grep -o '<title>.*</title>'
```

</details>

Expected results:

- The `ls -A` after the move prints nothing. Within about half a minute the wait prints `node/<cluster name>-control-plane condition met`.
- The `Ready` message contains `container runtime network not ready: NetworkReady=false reason:NetworkPluginNotReady message:Network plugin returns error: cni plugin not initialized`, and `crictl info` now shows `NetworkReady` preceded by `"status": false`, while `RuntimeReady` stays preceded by `"status": true`.
- The taints include `node.kubernetes.io/not-ready:NoSchedule`, which the node lifecycle controller adds from the `Ready=False` condition and which is what keeps `plain` off the node. On this one-node cluster the `not-ready` `NoExecute` taint may be absent, or appear and then go away, because the controller stops evictions when every node is NotReady. Continue once `NoSchedule` is listed. Do not wait for `NoExecute`.
- `plain` is `Pending` with no node, and its `FailedScheduling` event names the untolerated `node.kubernetes.io/not-ready` taint.
- `tolerant` is assigned to the node but shows `ContainerCreating`, and its `NetworkNotReady` warning reads `network is not ready: container runtime network not ready: NetworkReady=false ...`: the kubelet refuses to create a sandbox that needs the Pod network.
- The `curl` between `test1` and `test2` still prints `<title>Welcome to nginx!</title>`.

Now restore the configuration and verify the recovery. **Lesson advice.** Restore by writing the file's contents back into the directory: containerd reloads its CNI configuration when a file in the directory is written, renamed, or removed, but ignores the bare create event that a `mv` back into the directory produces.

```bash
# Restore: write the configuration back, then remove the backup copy.
docker exec "${EXTLAB_NODE:?run the Setup block first}" sh -c \
  'cat /root/cni-backup/10-kindnet.conflist > /etc/cni/net.d/10-kindnet.conflist && rm -r /root/cni-backup && ls /etc/cni/net.d/'
extlab wait --for=condition=Ready node/"$EXTLAB_NODE" --timeout=120s
docker exec "$EXTLAB_NODE" sh -c 'crictl info | grep -B1 -E "\"type\": \"(RuntimeReady|NetworkReady)\""'
extlab wait --for=condition=Ready pod/plain pod/tolerant --timeout=180s
extlab get pods -o wide
extlab -n kube-system get pods
```

Expected results: `ls` prints `10-kindnet.conflist`, the node wait prints `condition met`, `crictl info` shows `NetworkReady` preceded by `"status": true` again, both new Pods become Ready with `10.244.0.x` addresses, and every `kube-system` Pod is `Running`. If the node is still `NotReady` after two minutes, the runtime did not reload: delete the kindnet Pod with `extlab -n kube-system delete pod -l app=kindnet`. The DaemonSet replaces it, and the new kindnetd writes its configuration with a temporary file and an atomic rename, which containerd does reload. Then run the waits again.

<details>
<summary>Solution notes for Task 6</summary>

The runtime watches `/etc/cni/net.d/`. With the file gone it cannot load any network, so it reports `NetworkReady=false`, the kubelet turns that into the node's `Ready=False` message, and the node lifecycle controller adds the `not-ready` taint. That one fact explains all three symptoms: the scheduler keeps the plain Pod `Pending`, the kubelet refuses a sandbox for the tolerant Pod, and Pods whose sandboxes already existed keep their network because nothing removed their interfaces. Production plugins behave the same way when their agent fails to write its configuration, which is why a `NotReady` node with a network message sends you to the CNI agent on that node.

</details>

### Practice Drills

**Lesson advice.** Use these short drills until the sequence feels automatic. The command drills are general `kubectl` and node forms for any cluster, outside the lab's `extlab` helper; node-level ones need SSH or root on that node.

**Drill 1: Interface identification.** Match each tool or plugin to its interface before opening the answer. This looks simple, but it builds the reflex you need under exam timing: **Lesson advice.** name the contract first, then select the evidence.

| Tool/Plugin | Interface (CRI/CNI/CSI) |
|-------------|-------------------------|
| containerd | ___ |
| Calico | ___ |
| AWS EBS driver | ___ |
| CRI-O | ___ |
| Cilium | ___ |
| Ceph CSI (as deployed by Rook) | ___ |
| kindnet | ___ |

<details>
<summary>Answers</summary>

1. CRI - Container Runtime Interface
2. CNI - Container Network Interface
3. CSI - Container Storage Interface
4. CRI - Container Runtime Interface
5. CNI - Container Network Interface
6. CSI - Container Storage Interface
7. CNI - Container Network Interface

</details>

```bash
# Drill 2: Runtime identity and CRI health (node-level commands on the node).
kubectl get nodes -o wide
sudo crictl version
sudo crictl info | grep -B1 -E '"type": "(RuntimeReady|NetworkReady)"'
```

```bash
# Drill 3: crictl inspection on a node.
sudo crictl pods
sudo crictl ps -a
CONT_ID=$(sudo crictl ps -q | head -n 1)
sudo crictl logs --tail=20 "$CONT_ID"
sudo crictl inspect "$CONT_ID" | head -50
sudo crictl images
```

```bash
# Drill 4: Network readiness of every node, then the CNI agent.
kubectl get nodes -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.status.conditions[?(@.type=="Ready")].message}{"\n"}{end}'
kubectl get daemonsets -A
```

```bash
# Drill 5: CSI registration and the provisioner behind each StorageClass.
kubectl get csidrivers
kubectl get csinodes
kubectl get sc -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.provisioner}{"\n"}{end}'
kubectl get volumeattachments
```

```bash
# Drill 6: Challenge - name all three layers and the evidence for each.
kubectl get nodes -o wide                     # CRI: CONTAINER-RUNTIME
ls /etc/cni/net.d/ && kubectl get ds -A       # CNI: config file and agent (on a node)
kubectl get csidrivers && kubectl get sc      # CSI: drivers and provisioners
```

### Prediction and transfer cards: extension-layer misconceptions

Decide whether each claim holds. This practices the Diagnose outcome: connect a Node, Pod, or PVC symptom to the interface that owns it before you change anything.

**Card A.** Nodes going NotReady after a plugin change means the control plane is down.

<details>
<summary>Check what a network-not-ready node tells you</summary>

**False.** If the `Ready` message says `NetworkReady=false`, the kubelet is alive and reporting that the runtime has no usable CNI network. **Lesson advice.** Read the node condition, then check `/etc/cni/net.d/` and the CNI agent on that node; restarting control-plane components changes nothing.

</details>

**Card B.** `docker ps` lists containers, but the node runtime column says `containerd://`. The kubelet's containers are the ones `docker ps` just printed.

<details>
<summary>Check which tool lists the kubelet containers</summary>

**False.** A node can have Docker tooling installed while kubelet talks to containerd. `docker ps` lists the Docker Engine's containers, not the CRI sandboxes. **Lesson advice.** Read the runtime column, then list the kubelet's containers with `crictl ps` against the CRI endpoint.

</details>

**Card C.** A PVC stays Pending. Its events say it is waiting for the external provisioner `ebs.csi.aws.com`, and `kubectl get csidrivers` prints `No resources found`. The next step is to resize the node disk.

<details>
<summary>Check a claim whose driver is not registered</summary>

**False.** An empty `CSIDriver` list means Kubernetes has not registered that driver. The claim is waiting for a provisioner that is not installed, which is a different case from a registered driver that returns an error. **Lesson advice.** Install and verify the driver named in the event before you change the claim or the node disk.

</details>

**Card D.** `kubectl get csidrivers` returning nothing means storage cannot work.

<details>
<summary>Check whether storage needs a CSIDriver</summary>

**False.** A non-CSI dynamic provisioner, such as kind's `rancher.io/local-path`, can bind claims without any `CSIDriver`. **Lesson advice.** Read the StorageClass `provisioner` field to find out which component owns provisioning.

</details>

**Success Criteria**: **Lesson advice.** You are done when you can support each claim with command output rather than memory or plugin-name guessing.

- [ ] Identified the container runtime and its CRI API version from node status and `crictl`.
- [ ] Showed which cgroup driver the kubelet adopted from the runtime, and why the runtime's setting decides.
- [ ] Identified the CNI plugin and matched its agent Pod to the node's configuration file and binaries.
- [ ] Proved Pod-to-Pod connectivity by Pod IP and explained which path that proves.
- [ ] Explained why kind binds PVCs with no CSI driver, and what `CSINode` shows without drivers.
- [ ] Broke the CNI configuration, explained the `NotReady` node, the `Pending` Pod and the `ContainerCreating` Pod, and verified the restore.

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise object, including the PV's data inside the node container) and the run's private directory. The function refuses to run unless this session created the cluster and `EXTLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `EXTLAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by its per-run name with the Docker provider (the same provider Setup used, whatever `KIND_EXPERIMENTAL_PROVIDER` your shell sets) and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, the kubeconfig file and the empty directory. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
extlab_cleanup() {
  local clusters daemon recorded extra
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
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$EXTLAB_CLUSTER" --kubeconfig "$EXTLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $EXTLAB_DIR until deletion of $EXTLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$EXTLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $EXTLAB_CLUSTER; run extlab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$EXTLAB_DIR/cache" && rm -f -- "$EXTLAB_DIR/kubeconfig" && if ! extra=$(find "$EXTLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $EXTLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$EXTLAB_DIR/docker-id" && rmdir -- "$EXTLAB_DIR" || { printf '%s\n' "$recorded" > "$EXTLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $EXTLAB_CLUSTER and $EXTLAB_DIR."
  unset EXTLAB_CREATED EXTLAB_CLUSTER EXTLAB_DIR EXTLAB_DOCKER_ID EXTLAB_NODE TEST2_IP PV extlab_minor
  unset -f extlab
}
if ! extlab_cleanup; then
  echo "extlab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected: kind prints `Deleting cluster "cka-extlab-..."`, then the `Removed kind cluster ...` line. There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If you stopped in the middle of Task 6, deleting the cluster is the restore, because the broken configuration exists only inside this run's node container. If `rmdir` reports that the directory is not empty, you saved other files there; move them out, leave the `docker-id` file in place, and run the Cleanup block again. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$EXTLAB_DIR/kubeconfig" "$EXTLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `EXTLAB_DIR=...`, `EXTLAB_CLUSTER=...` and `EXTLAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/cka-extlab.*` shows run directories, and each cluster name is `cka-extlab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `EXTLAB_DOCKER_ID=$(<"$EXTLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `EXTLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster through the run's own kubeconfig, so kind never touches your usual kubeconfig. **Lesson advice.** Do this only for a run directory and cluster you know this exercise created.

---

## Sources

Kubernetes behaviour was checked on 2026-11-30 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag and the 1.35 to 1.37 changelogs; kind behaviour against the kind v0.33.0 tag and release notes; containerd behaviour against the v2.3.4 tag. Each entry names what it backs. <!-- exam-version-literal: historical 1.35 1.37 -->

- [Container Runtime Interface (CRI)](https://kubernetes.io/docs/concepts/containers/cri/) — the CRI as the gRPC protocol between kubelet and runtime; "For Kubernetes v1.26 and later, the kubelet requires that the container runtime supports the v1 CRI API". <!-- exam-version-literal: historical 1.26 -->
- [Container Runtimes](https://kubernetes.io/docs/setup/production-environment/container-runtimes/) — the `cgroupfs` and `systemd` drivers, `systemd` recommended with cgroup v2, the kubelet detecting the driver through the `RuntimeConfig` CRI call with a fallback for containerd 1.y and older, `SystemdCgroup = true` for containerd 1.x and 2.x, containerd's default socket `/run/containerd/containerd.sock`, CRI-O's default socket `/var/run/crio/crio.sock`, and CRI-O's systemd default.
- [`KubeletCgroupDriverFromCRI` in `pkg/features/kube_features.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) — GA and locked on since 1.34; `VolumeLimitScaling` beta and on by default in 1.37. The log line `Using cgroup driver setting received from the CRI runtime` is in [`cmd/kubelet/app/server.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubelet/app/server.go). <!-- exam-version-literal: historical 1.34 1.37 -->
- [About cgroup v2](https://kubernetes.io/docs/concepts/architecture/cgroups/) — `cgroup2fs` and `tmpfs` from `stat -fc %T /sys/fs/cgroup`; cgroup v1 deprecated since 1.35 and `failCgroupV1`. <!-- exam-version-literal: historical 1.35 -->
- [Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/v1.37.0/CHANGELOG/CHANGELOG-1.37.md) — the removal of the kubelet configuration-flag fallback deferred from 1.37 to 1.38 to align with containerd v1.7 support (#139121); kubeadm's `ContainerRuntimeVersion` preflight warning for runtimes without `RuntimeConfig` (#139122); `VolumeLimitScaling` and the CSIDriver `preventPodSchedulingIfMissing` field promoted to beta (#140612). <!-- exam-version-literal: historical 1.37 1.38 -->
- [Kubernetes v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/v1.36.0/CHANGELOG/CHANGELOG-1.36.md) — the in-tree Portworx volume plugin removed, "completing the migration to CSI" (#135322); "Added opt-in scheduling behavior for CSI volumes" (#137343), the alpha `preventPodSchedulingIfMissing` field. The field's API comment in [`staging/src/k8s.io/api/storage/v1/types.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/storage/v1/types.go) calls it beta, behind `VolumeLimitScaling`, with `Default is "false"`; the field is absent at v1.35.0. <!-- exam-version-literal: historical 1.36 --> <!-- exam-version-literal: example 1.35 1.37 -->
- [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/v1.35.0/CHANGELOG/CHANGELOG-1.35.md) — `failCgroupV1` set to true, putting cgroup v1 into a deprecated state (#134298). <!-- exam-version-literal: historical 1.35 -->
- [Debugging Kubernetes nodes with crictl](https://kubernetes.io/docs/tasks/debug/debug-cluster/crictl/) — `/etc/crictl.yaml` and `--runtime-endpoint`, and downloading the `crictl` release that corresponds to your Kubernetes version.
- [Configuring each kubelet in your cluster using kubeadm](https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/kubelet-integration/) — `/var/lib/kubelet/config.yaml` and the per-node `instance-config.yaml` where kubeadm 1.37 writes `containerRuntimeEndpoint`, as Module 5.4 also teaches. <!-- exam-version-literal: example 1.37 -->
- [Network Plugins](https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/) — the runtime loads CNI plugins; a plugin compatible with v0.4.0 or later of the CNI specification is required and v1.0.0 recommended; the loopback requirement; the kubelet `cni-bin-dir` and `network-plugin` parameters removed in 1.24. <!-- exam-version-literal: historical 1.24 -->
- [Troubleshooting CNI plugin-related errors](https://kubernetes.io/docs/tasks/administer-cluster/migrating-from-dockershim/troubleshooting-cni-plugin-related-errors/) — containerd configures each Pod's `lo` interface through the CNI `loopback` plugin.
- [Container Network Interface Specification](https://www.cni.dev/docs/spec/) — "This is CNI spec version 1.1.0", network configuration lists, and `cniVersion`.
- [Creating a cluster with kubeadm](https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/) — kubeadm leaves the Pod network add-on to you and "Cluster DNS (CoreDNS) will not start up before a network is installed".
- [Taints and Tolerations](https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/) — the `node.kubernetes.io/not-ready` taint and the default `tolerationSeconds=300` for `not-ready` and `unreachable`.
- [Nodes: rate limits on eviction](https://kubernetes.io/docs/concepts/architecture/nodes/#rate-limits-on-eviction) — evictions stop when every zone is unhealthy, and a cluster at or under `--large-cluster-size-threshold` (default 50) also stops evictions once the unhealthy fraction reaches `--unhealthy-zone-threshold`.
- [`node_lifecycle_controller.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/nodelifecycle/node_lifecycle_controller.go) — `doNoScheduleTaintingPass` adds `node.kubernetes.io/not-ready:NoSchedule` while `Ready` is false; `NotReadyTaintTemplate` is the `NoExecute` taint; `handleDisruption` removes that `NoExecute` taint and sets the eviction limiter to zero when every node is not ready. <!-- exam-version-literal: example 1.37 -->
- [containerd CRI status, v2.3.4](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/server/status.go) — `NetworkReady` false with reason `NetworkPluginNotReady` and message `Network plugin returns error: ...`; [`cni_conf_syncer.go`](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/server/cni_conf_syncer.go) reloads the CNI configuration on write, rename and remove events and ignores create and chmod events. The `cni plugin not initialized` error is `ErrCNINotInitialized` in [go-cni](https://github.com/containerd/go-cni/blob/main/errors.go).
- [kubelet, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go) — `container runtime network not ready: ...` from the runtime status check every 5 seconds, and the `NetworkNotReady` event with `network is not ready` for a non-host-network Pod; [`pkg/kubelet/events/event.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/events/event.go) for `NetworkNotReady` and `FailedCreatePodSandBox`. <!-- exam-version-literal: example 1.37 -->
- [Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/) — policies are implemented by the network plugin; creating one without a controller that implements it has no effect.
- [Volumes: CSI](https://kubernetes.io/docs/concepts/storage/volumes/#csi) and [Volume types: removed volume types](https://kubernetes.io/docs/reference/storage/volume-types/#removed-volume-types) — in-tree plugins and their removal releases, including `portworxVolume` in v1.36, and the redirection of `awsElasticBlockStore`, `gcePersistentDisk`, `azureDisk` and `vsphereVolume` to `ebs.csi.aws.com`, `pd.csi.storage.gke.io`, `disk.csi.azure.com` and `csi.vsphere.vmware.com`. <!-- exam-version-literal: historical 1.36 -->
- [CSIDriver v1 API](https://kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-driver-v1/) — `attachRequired`, `podInfoOnMount`, `preventPodSchedulingIfMissing` and the other fields.
- [CSINode v1 API](https://kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-node-v1/) — the kubelet populates `CSINode` through `node-driver-registrar` registration; drivers, node IDs, topology keys and allocatable counts. The kubelet's [`initializeCSINode`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/csi/csi_plugin.go) creates the object with an empty driver list at startup.
- [Volume Snapshots](https://kubernetes.io/docs/concepts/storage/volume-snapshots/) — `VolumeSnapshot`, `VolumeSnapshotContent` and `VolumeSnapshotClass` are CRDs; snapshots are only for CSI drivers; the snapshot controller, `csi-snapshotter` sidecar and validating webhook; "The CRDs and snapshot controller installations are the responsibility of the Kubernetes distribution".
- [Storage Classes](https://kubernetes.io/docs/concepts/storage/storage-classes/) and [Persistent Volumes](https://kubernetes.io/docs/concepts/storage/persistent-volumes/) — provisioners, reclaim policy, the default StorageClass annotation and `WaitForFirstConsumer`.
- [Scheduler configuration](https://kubernetes.io/docs/reference/scheduling/config/#scheduling-plugins) — VolumeBinding checks whether the node has the requested volumes or can bind them; VolumeZone checks that requested volumes satisfy their zone requirements; NodeVolumeLimits checks CSI volume limits and, when `VolumeLimitScaling` is enabled, can keep a Pod off a node that has no CSI driver.
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest". The node image's base, `kindest/base:v20260820-69b56db7` ([`pkg/build/nodeimage/defaults.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/defaults.go)), is built by [`images/base/Dockerfile`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/Dockerfile) with containerd v2.3.4, runc v1.4.3, crictl v1.36.0 and CNI plugins v1.9.1 (`host-local`, `loopback`, `ptp`, `portmap` in `/opt/cni/bin/`). <!-- exam-version-literal: example 1.36 -->
- [kind node files, v0.33.0](https://github.com/kubernetes-sigs/kind/tree/v0.33.0/images/base/files/etc) — `crictl.yaml` with `runtime-endpoint: unix:///run/containerd/containerd.sock`, and containerd's `config.toml` with `SystemdCgroup = true`; the kubeadm template in [`pkg/cluster/internal/kubeadm/config.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeadm/config.go) sets `cgroupDriver: systemd` for Kubernetes 1.24 and later. <!-- exam-version-literal: historical 1.24 -->
- [kindnetd CNI writer, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/kindnetd/cmd/kindnetd/cni.go) — `/etc/cni/net.d/10-kindnet.conflist`, `"cniVersion": "0.3.1"`, the `ptp`, `host-local` and `portmap` chain, writes only when its inputs change, and writes through a temporary file renamed into place. The kindnet DaemonSet (labels `app: kindnet`, `hostNetwork: true`) is in [`pkg/build/nodeimage/const_cni.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_cni.go). NetworkPolicy support since [kind v0.24.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.24.0), as Module 5.5 also teaches.
- [kind default storage, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_storage.go) — the `standard` default StorageClass with `provisioner: rancher.io/local-path`, `volumeBindingMode: WaitForFirstConsumer`, `reclaimPolicy: Delete`, the `local-path-storage` namespace and the `/var/local-path-provisioner` path.
- [kind configuration](https://kind.sigs.k8s.io/docs/user/configuration/) — the default Pod subnet `10.244.0.0/16`.
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- Landscape snapshot sources, checked 2026-11-30: [Flannel README](https://github.com/flannel-io/flannel/blob/master/README.md) (no native policy enforcement; `netpol.enabled` deploys kube-network-policies), [Calico README](https://github.com/projectcalico/calico/blob/master/README.md) (data planes, BGP and VXLAN, network policy), [Cilium README](https://github.com/cilium/cilium/blob/main/README.rst) (eBPF datapath, L3-L7 policy), [AWS VPC CNI README](https://github.com/aws/amazon-vpc-cni-k8s/blob/master/README.md) (Elastic Network Interfaces), [CRI-O README](https://github.com/cri-o/cri-o/blob/main/README.md) (minor versions follow Kubernetes), the archived [Weave Net repository](https://github.com/weaveworks/weave), and the [CSI hostpath driver README](https://github.com/kubernetes-csi/csi-driver-host-path/blob/master/README.md) (a demo driver for CI testing).
- [containerd documentation](https://containerd.io/docs/), [CRI-O project](https://cri-o.io/) and the [CSI specification](https://github.com/container-storage-interface/spec) — the runtime and storage projects behind the interfaces.
- [KubeDojo lab: CKA 1.2 Extension Interfaces](https://killercoda.com/kubedojo/scenario/cka-1.2-extension-interfaces) — the hosted scenario linked from this module's metadata.

## Next Module

[Module 1.3: Helm](../module-1.3-helm/) - Next you will move from node extension interfaces to packaging repeatable Kubernetes applications with charts, releases, values, and upgrade workflows.
