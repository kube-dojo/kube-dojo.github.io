---
revision_pending: false
title: "Module 3.7: CNI & Cluster Networking"
slug: k8s/cka/part3-services-networking/module-3.7-cni
sidebar:
  order: 8
lab:
  id: cka-3.7-cni
  url: https://killercoda.com/kubedojo/scenario/cka-3.7-cni
  duration: "40-50 min"
  difficulty: advanced
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - CKA competencies "Understand connectivity between Pods" (Services and Networking, 20%) and "Understand extension interfaces (CNI, CSI, CRI, etc.)" (Cluster Architecture, Installation and Configuration, 25%)
>
> **Time to Complete**: 60-75 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation is excluded.
>
> **Prerequisites**: Module 1.2 (Extension Interfaces), Module 3.1 (Services)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-12-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:
- **Diagnose** pod networking failures by separating CNI installation, IPAM, node routing, DNS, kube-proxy, and NetworkPolicy symptoms.
- **Compare** CNI plugins by capability (policy enforcement, routing model, IPAM, kube-proxy replacement, encryption) instead of by product reputation.
- **Trace** same-node, cross-node, and Service traffic through network namespaces, veth pairs, node routes, overlays, kube-proxy rules, and backend pods.
- **Implement** a repeatable CNI inspection workflow using `kubectl`, the node's CNI configuration files, pod network commands, and connectivity tests that check every exit status.
- **Evaluate** when to use host networking, host ports, kube-proxy modes, and CIDR changes without breaking cluster-level assumptions.

---

## Why This Module Matters

Hypothetical scenario: a team initializes a cluster with `kubeadm`, joins two worker nodes, and deploys a web application. Every node reports `NotReady`, the CoreDNS pods and the application pods stay `Pending`, and service names never resolve. Nothing is wrong with the Deployment YAML: the cluster has no network plugin yet, so the container runtime reports that its network is not ready, the kubelet marks each node not ready, and the not-ready taint keeps ordinary pods off every node. The kubeadm documentation says it plainly: you must deploy a CNI-based Pod network add-on, and cluster DNS will not start before one is installed.

CNI is easy to underestimate because Kubernetes exposes pods, Services, and NetworkPolicies as API objects, while the actual packet path is mostly implemented by node agents and Linux networking primitives. A Service can exist without useful endpoints, a NetworkPolicy can be accepted by the API server without being enforced by the installed plugin, and a pod can be `Running` while cross-node traffic silently disappears into a blocked overlay port. The CKA-level skill is not memorizing one plugin's command set; it is learning how to place each symptom on the correct part of the stack before you change configuration.

Think of CNI as the city planning department for pod traffic. Kubernetes says every building should have an address and every neighborhood should be reachable, but the CNI design decides whether the streets are simple local roads, tunnels between districts, routed highways, or routes announced with BGP. kube-proxy is a different city service: it watches Service and EndpointSlice changes and programs the rules that send traffic from a stable virtual address to changing backend pods. This module teaches you how those responsibilities meet, where they deliberately do not overlap, and how to inspect the system without guessing.

The practical payoff is confidence under ambiguity. When a workload owner reports that "the network is down," you should be able to ask for one pod name, one node name, one destination, and one failing command, then turn those details into a focused test plan. That is the difference between changing cluster infrastructure reactively and proving which contract has actually failed.

---

## Kubernetes Network Model and CNI Responsibilities

Kubernetes starts from a deceptively strict network model: every pod gets its own cluster-wide unique IP address, pods can communicate with all other pods without NAT, node agents such as the kubelet can reach the pods on their node, and the IP a pod sees for itself is the same IP other pods use to reach it. This model is the reason application manifests can move between nodes without embedding node addresses or port mappings. It also explains why installing Kubernetes without a working network plugin leaves the cluster half-built: the control plane runs, but the runtime cannot attach ordinary pods to the network the API promises.

The model is intentionally simpler than most physical networks. Kubernetes does not ask application teams to learn node subnets, rack boundaries, security group topology, or tunnel protocols before they deploy a Deployment. Instead, the cluster operator chooses a networking implementation that makes every pod IP reachable inside the cluster. That simplicity has a cost: when the implementation breaks, the API still shows high-level objects while the real failure lives in Linux interfaces, route tables, policy engines, or node-to-node reachability.

```
┌────────────────────────────────────────────────────────────────┐
│                Kubernetes Network Requirements                  │
│                                                                 │
│   1. Pod-to-Pod: All pods can communicate with all pods        │
│      without NAT                                                │
│      ┌─────┐      ┌─────┐                                      │
│      │Pod A│◄────►│Pod B│  (direct IP, no NAT)                │
│      └─────┘      └─────┘                                      │
│                                                                 │
│   2. Node-to-Pod: Node agents can reach the pods on their node │
│      ┌─────┐      ┌─────┐                                      │
│      │Node │◄────►│ Pod │  (direct access)                    │
│      └─────┘      └─────┘                                      │
│                                                                 │
│   3. Pod IP = Seen IP: The IP a pod sees is the same IP        │
│      others see                                                 │
│      Pod thinks: "My IP is 10.244.1.5"                         │
│      Others see: "Pod's IP is 10.244.1.5"                      │
│                                                                 │
│   4. Pod-to-Service: Pods can reach services by ClusterIP      │
│      ┌─────┐      ┌───────────┐      ┌─────┐                  │
│      │ Pod │─────►│  Service  │─────►│ Pod │                  │
│      └─────┘      └───────────┘      └─────┘                  │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

CNI provides the pod side of that promise. When the kubelet asks the container runtime for a pod sandbox, the runtime creates the sandbox's network namespace and calls the configured CNI plugin, which allocates an IP address through its IPAM plugin, creates the pod-facing interface, connects it to the node, and installs the routes or dataplane state that let traffic leave the node. kube-proxy handles the Service virtual IP path, CoreDNS handles name resolution, and the cloud or bare-metal network handles node reachability; confusing those boundaries is the fastest way to debug the wrong layer.

That division of labor is especially important during exams because the symptom often mentions the workload, not the component. "Pod cannot reach service" may mean the pod has no IP, the service has no endpoints, kube-proxy failed to program rules, CoreDNS returned no answer, or a NetworkPolicy blocks the connection. A disciplined responder asks which part of the packet path has been proven healthy. Until direct pod IP traffic works, a service or DNS test is carrying too many assumptions to be useful.

| Responsibility | Component |
|----------------|-----------|
| Pod IP allocation | CNI plugin, through its IPAM plugin |
| Per-node Pod CIDR (`node.spec.podCIDRs`) | kube-controller-manager node IPAM, when started with `--allocate-node-cidrs=true` (some plugins use their own pools instead) |
| Pod-to-pod and cross-node routing | CNI plugin |
| NetworkPolicy enforcement | CNI plugin or a policy controller beside it (if supported) |
| Service ClusterIP allocation | kube-apiserver, from its ServiceCIDRs |
| Service ClusterIP routing | kube-proxy, or a plugin that replaces it |
| Service name resolution | CoreDNS |

Network namespaces are the practical mechanism that lets each pod believe it owns an `eth0` interface, its own routes, and its own resolver configuration. On a common bridge-based setup, the CNI plugin creates a veth pair, one end appears as `eth0` inside the pod, and the other end joins a node-side bridge such as `cni0`. Other designs skip the bridge: kind's default plugin, kindnet, uses the `ptp` plugin, which gives each pod a veth pair and a host route to that one pod IP, with no bridge at all. eBPF dataplanes and cloud-native plugins differ again, but the mental model holds: pod networking is attached when the sandbox is created, before any application container starts.

The namespace boundary also explains why commands must be run from the right viewpoint. `ip addr` on the node shows the host namespace and any host-side veth or dataplane interfaces; `kubectl exec <pod> -- ip addr` shows the pod namespace and only the interfaces visible inside that pod. When those views disagree, they are not contradicting each other. They are showing two sides of the same attachment, much like looking at a patch cable from the server rack and from the machine plugged into it.

```
┌────────────────────────────────────────────────────────────────┐
│          Network Namespaces (a bridge-based plugin)             │
│                                                                 │
│   Node                                                          │
│   ┌────────────────────────────────────────────────────────┐   │
│   │  Host Network Namespace                                 │   │
│   │  eth0: 192.168.1.10                                    │   │
│   │                                                         │   │
│   │     ┌─────────────────┐     ┌─────────────────┐        │   │
│   │     │ Pod A           │     │ Pod B           │        │   │
│   │     │ Network NS      │     │ Network NS      │        │   │
│   │     │                 │     │                 │        │   │
│   │     │ eth0:10.244.1.5 │     │ eth0:10.244.1.6 │        │   │
│   │     │                 │     │                 │        │   │
│   │     └────────┬────────┘     └────────┬────────┘        │   │
│   │              │                       │                  │   │
│   │              └───────────┬───────────┘                  │   │
│   │                          │                              │   │
│   │                    ┌─────┴─────┐                        │   │
│   │                    │   Bridge  │                        │   │
│   │                    │  (cni0)   │                        │   │
│   │                    └─────┬─────┘                        │   │
│   │                          │                              │   │
│   └──────────────────────────┼──────────────────────────────┘   │
│                              │                                   │
│                         To other nodes                           │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

**Pause and predict:** the kubelet starts creating a pod sandbox on a node that was healthy a minute ago, but the CNI `ADD` call fails before an IP address is assigned. What would `kubectl get pod -o wide` show, and which events and logs would you inspect first?

<details>
<summary>Reveal the prediction and first checks</summary>

For this new pod, expect a node name, no pod IP and often `ContainerCreating` in the STATUS column. Read the `FailedCreatePodSandBox` message in `kubectl describe pod`. If it names the failed CNI `ADD`, check the runtime and plugin logs on that node. The application has yet to start.

</details>

### The CNI Contract and the Runtime Handoff

The Container Network Interface specification defines a small contract between a container runtime and network plugins. A plugin is an executable; the runtime runs it with the operation in the `CNI_COMMAND` environment variable and the network configuration as JSON on standard input. The current specification, version 1.1.0, defines `ADD` (attach a container to a network), `DEL` (remove it, always best-effort), `CHECK` (verify that an attachment is still as expected), `STATUS` (report whether the plugin is ready to accept `ADD` requests), `GC` (clean up stale attachments such as leaked IP reservations), and `VERSION` (report the specification versions the plugin supports). `STATUS` and `GC` arrived in 1.1.0; the Kubernetes documentation requires a plugin compatible with CNI specification v0.4.0 or later and recommends one compatible with v1.0.0.

Since Kubernetes 1.24, the kubelet does not run CNI plugins. The kubelet flags that once managed them (`--network-plugin`, `--cni-bin-dir`) were removed with dockershim, and the container runtime now owns the whole handoff. containerd and CRI-O both default to reading network configuration from `/etc/cni/net.d` and plugin executables from `/opt/cni/bin`, and by default both load a single network configuration: the first file in file-name order, which is why plugins name their files `10-...` and why a stale file with a lower name can silently win. Kubernetes also needs a loopback interface `lo` in every sandbox, which runtimes usually provide with the CNI `loopback` plugin, and `hostPort` support comes from a plugin with the `portMappings` capability, such as the reference `portmap` plugin. <!-- exam-version-literal: historical 1.24 -->

A network configuration list (a `.conflist` file) chains plugins. kindnet writes `/etc/cni/net.d/10-kindnet.conflist` with two entries: `ptp`, which creates the veth pair and delegates addressing to the `host-local` IPAM plugin over the node's Pod CIDR, and `portmap`, which implements `hostPort`. The file declares `"cniVersion": "0.3.1"`, the protocol version the runtime uses to talk to those plugins, which is independent of the plugin binaries' own release versions.

The first inspection step is to discover which plugin is installed and whether the runtime has a configuration to load. These are node-level files, so `kubectl` can tell you which DaemonSet should be present, while direct node access tells you what the runtime actually has available.

Treat the node filesystem as evidence, not as an invitation to edit during first response. If the configuration directory is empty, that is a strong clue that the plugin was never installed or its agent has not started on that node. If the file exists but pods still fail, the next evidence should come from pod events and plugin logs. Editing a conflist without understanding how the plugin's agent reconciles it can make your local change disappear or create a node that no longer matches the rest of the cluster.

```bash
# On the node: plugin executables, then the configuration the runtime loads
ls /opt/cni/bin/
ls /etc/cni/net.d/

# Example: read kind's kindnet configuration (other plugins use other file names,
# such as 10-calico.conflist on a Calico node)
cat /etc/cni/net.d/10-kindnet.conflist
```

```bash
# From the API: the plugin's node agent normally runs as a DaemonSet
kubectl -n kube-system get daemonsets
kubectl -n kube-system get pods -o wide | grep -E "calico|flannel|cilium|canal|kindnet|aws-node"
```

List the DaemonSets rather than guessing a name: in a kind cluster the plugin's DaemonSet is `kindnet`, on Amazon EKS the VPC CNI runs as `aws-node`, and other plugins ship their own names, sometimes in their own namespace.

---

## Plugin Choices, IPAM, and Cross-Node Traffic

Every CNI plugin implements the same contract, but plugins differ along a few independent capability axes. Teach yourself the axes, because they outlast any product roster, and they decide which commands you reach for on a bad day:

| Capability axis | The question it answers | Why it matters when you debug |
|-----------------|-------------------------|-------------------------------|
| Routing model | Overlay (VXLAN, Geneve, IP-in-IP or WireGuard tunnels between nodes), native routing (node routes or BGP-announced Pod CIDRs), or cloud-native addressing (pod IPs taken from the cloud network) | Overlays fail when the underlay blocks the tunnel port or the MTU is too small; native routing fails when routes are missing; cloud-native addressing fails on address exhaustion or cloud firewall rules |
| IPAM | Where pod addresses come from: the node's `podCIDRs`, the plugin's own pools, or the cloud network | Tells you whether to compare `node.spec.podCIDRs`, a plugin resource, or cloud address capacity |
| NetworkPolicy enforcement | Whether the plugin, or a controller deployed beside it, enforces the `networking.k8s.io/v1` NetworkPolicy API | The API server stores policies a plugin may ignore |
| kube-proxy replacement | Whether the plugin's dataplane also implements Services, so kube-proxy is not deployed | Service failures then belong to the plugin's tooling, not to `iptables-save` |
| Encryption between nodes | Whether pod traffic between nodes can be encrypted, for example with WireGuard or IPsec | Encryption adds its own interfaces, keys and MTU overhead to the path |
| Observability | What flow and policy-decision data the plugin exposes | Decides whether you can see a dropped flow or must infer it from tests |

Those axes are also the design questions. A training cluster with no policy requirements can live with a plugin that has a small feature surface. A regulated environment that needs namespace isolation and explicit egress controls must not choose a plugin that silently ignores NetworkPolicy. A team that adopts an eBPF dataplane with kube-proxy replacement gains capabilities and accepts a different troubleshooting surface. The easiest mistake is to choose for the installation day instead of the operating year: write down which capabilities are enabled, which are deliberately left off, and which symptoms belong to the platform team.

> **CNI landscape snapshot — as of 2026-12, checked 2026-12-02 against each project's README or documentation and release page. Plugins are listed as peers, not ranked; this changes fast, so verify against the project's current documentation before relying on specifics.** "—" means the sources checked do not list the capability.
>
> | Plugin (latest release checked) | Routing model | NetworkPolicy | kube-proxy replacement | Encryption between nodes |
> |---|---|---|---|---|
> | kindnet (kind v0.33.0's default) | Native routes: each node routes to the other nodes' Pod CIDRs through their InternalIP; `ptp` with `host-local` IPAM | Enforced through the embedded kube-network-policies controller since kind v0.24.0; fails open if the controller cannot start | — (kind runs kube-proxy) | — |
> | Flannel (v0.28.11) | VXLAN (recommended), `host-gw` direct routes, or a WireGuard backend | `flanneld` does not enforce it; the Flannel Helm chart's `netpol.enabled` deploys kube-network-policies beside it | — | WireGuard backend |
> | Calico (v3.33.1) | BGP, VXLAN and other options; standard Linux, eBPF, Windows and VPP data planes | Yes | The eBPF data plane takes over Service handling and the operator disables kube-proxy | WireGuard |
> | Cilium (v1.20.5) <!-- exam-version-literal: example 1.20 --> | eBPF; overlay (VXLAN or Geneve) or native routing | Yes, identity-aware from layer 3 to layer 7 | Can fully replace kube-proxy | IPsec, WireGuard or ztunnel |
> | Canal | Calico's install documentation for "Calico for policy and flannel (aka Canal) for networking" | Calico policy on a Flannel network | — | — |
> | Amazon VPC CNI (v1.23.3) <!-- exam-version-literal: example 1.23 --> | Pod IPs from the VPC through Elastic Network Interfaces | Since VPC CNI v1.14, through an eBPF node agent and a network policy controller; new pods allow all traffic until their policies are resolved <!-- exam-version-literal: example 1.14 --> | — | — |
> | Weave Net | The `weaveworks/weave` repository is archived; guides that recommend it are out of date | — | — | — |

The snapshot is the volatile skin; the axes table above it is the spine. When a new plugin appears, place it on the axes rather than learning it as a special case.

```
┌────────────────────────────────────────────────────────────────┐
│                   CNI Plugin Flow                               │
│                                                                 │
│   1. Pod scheduled to a node                                   │
│      │                                                          │
│      ▼                                                          │
│   2. kubelet asks the runtime (CRI) for a pod sandbox          │
│      │                                                          │
│      ▼                                                          │
│   3. Runtime creates the sandbox network namespace             │
│      │                                                          │
│      ▼                                                          │
│   4. Runtime runs the CNI plugin chain with ADD                │
│      │                                                          │
│      ▼                                                          │
│   5. IPAM plugin assigns the pod IP                            │
│      │                                                          │
│      ▼                                                          │
│   6. Plugin creates the interface and routes                   │
│      │                                                          │
│      ▼                                                          │
│   7. Runtime reports the IP; kubelet starts the containers     │
│                                                                 │
│   Pod deleted:                                                  │
│      Runtime runs the chain with DEL → cleanup                 │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

In a kubeadm cluster created with `--pod-network-cidr=10.244.0.0/16`, kube-controller-manager allocates each node a smaller range, `/24` by default for IPv4, and records it in `node.spec.podCIDRs`. In this lab, kindnet supplies the node's range to `host-local` IPAM. If the worker gets `10.244.1.0/24`, look for that subnet in its conflist and check for free addresses there.

IPAM failures are often misread because the application container does not exist yet. The pod object exists, the scheduler chose a node, and the kubelet tried to prepare the sandbox, but the networking step failed before the container started. That is why `kubectl logs` has nothing useful for the workload. In this state, `kubectl describe pod` events, the plugin's agent logs, and the runtime's logs on the node are more valuable than application-level diagnostics.

```
┌────────────────────────────────────────────────────────────────┐
│                   IP Allocation                                 │
│                                                                 │
│   Cluster Pod CIDR: 10.244.0.0/16                              │
│                                                                 │
│   Node 1: 10.244.0.0/24        Node 2: 10.244.1.0/24          │
│   ┌──────────────────────┐     ┌──────────────────────┐        │
│   │ Pod: 10.244.0.5      │     │ Pod: 10.244.1.3      │        │
│   │ Pod: 10.244.0.6      │     │ Pod: 10.244.1.4      │        │
│   │ Pod: 10.244.0.7      │     │ Pod: 10.244.1.5      │        │
│   └──────────────────────┘     └──────────────────────┘        │
│                                                                 │
│   Node 3: 10.244.2.0/24                                        │
│   ┌──────────────────────┐                                     │
│   │ Pod: 10.244.2.2      │                                     │
│   │ Pod: 10.244.2.3      │                                     │
│   └──────────────────────┘                                     │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

```bash
# Pod IP and node placement
kubectl get pod <pod> -o wide
kubectl get pod <pod> -o jsonpath='{.status.podIP}{"\n"}'

# Every pod's IPs (dual-stack pods list one per family)
kubectl get pods -o custom-columns='NAME:.metadata.name,IPS:.status.podIPs[*].ip,NODE:.spec.nodeName'

# Each node's Pod CIDRs
kubectl get nodes -o custom-columns='NAME:.metadata.name,PODCIDRS:.spec.podCIDRs'

# On the node: find the pod sandbox and read its network namespace and IP
crictl pods --name <pod-name>
crictl inspectp <pod-sandbox-id> | jq '.status.network, .info.runtimeSpec.linux.namespaces'
```

Same-node traffic is the easiest path because the packet does not need the physical network. Pod A sends traffic through its `eth0`, the packet crosses the veth pair into the host namespace, and the bridge or the node's routes send it to Pod B's veth. If this path fails while both pods have IPs on the same node, focus on the node-local dataplane, pod interfaces, route tables, NetworkPolicy, or host firewall behavior before investigating overlays.

This is why test placement matters. If you create two pods without checking which nodes they land on, a passing test might only prove same-node networking, or a failing test might involve cross-node routing earlier than you realize. Use `kubectl get pods -o wide` before interpreting the result. For deliberate testing, pin pods with a `nodeSelector` on `kubernetes.io/hostname`, and include node placement in the evidence you write down.

```
┌────────────────────────────────────────────────────────────────┐
│                   Same-Node Communication                       │
│                                                                 │
│   Node                                                          │
│   ┌────────────────────────────────────────────────────────┐   │
│   │                                                         │   │
│   │   Pod A                     Pod B                      │   │
│   │   10.244.1.5                10.244.1.6                 │   │
│   │   ┌─────────┐               ┌─────────┐                │   │
│   │   │  eth0   │               │  eth0   │                │   │
│   │   └────┬────┘               └────┬────┘                │   │
│   │        │ veth pair               │ veth pair           │   │
│   │        │                         │                      │   │
│   │   ┌────┴────┐               ┌────┴────┐                │   │
│   │   │ veth-a  │               │ veth-b  │                │   │
│   │   └────┬────┘               └────┬────┘                │   │
│   │        │                         │                      │   │
│   │        └───────────┬─────────────┘                      │   │
│   │                    │                                    │   │
│   │   bridge (cni0) or node routing table (ptp)            │   │
│   │                                                         │   │
│   └────────────────────────────────────────────────────────┘   │
│                                                                 │
│   Traffic: Pod A → veth-a → bridge or route → veth-b → Pod B   │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

Cross-node traffic adds the node network and the plugin's routing model. VXLAN and Geneve overlays wrap the pod packet in a node-to-node UDP packet, IP-in-IP does a different encapsulation, BGP designs advertise Pod CIDRs to routers or peer nodes, and cloud-native plugins attach pod addresses directly to cloud networking constructs. kindnet is the simplest native-routing case: on every node it adds a route to each other node's Pod CIDR through that node's InternalIP, which works because kind's node containers share one Docker network. The practical test is to compare same-node and different-node behavior: if same-node works but cross-node fails, the packet reaches the edge of the local node and then loses the path to the remote Pod CIDR.

Each routing model creates a different failure signature. Encapsulation failures often look like healthy pods with no cross-node traffic because the underlay blocks the tunnel protocol, or like small requests that work while large responses hang because the encapsulation overhead pushes packets past the path MTU. Native-routing failures show missing or stale routes for remote Pod CIDRs. Cloud-native failures may appear as address exhaustion or security group rules that allow node health checks but not pod-to-pod traffic. The common thread is that pod IP allocation succeeded, so the next question is whether the other node knows how to return traffic to that address.

```
┌────────────────────────────────────────────────────────────────┐
│                 Cross-Node Communication                        │
│                                                                 │
│   Node 1 (192.168.1.10)          Node 2 (192.168.1.11)        │
│   ┌───────────────────────┐      ┌───────────────────────┐    │
│   │                       │      │                       │    │
│   │  Pod A: 10.244.1.5    │      │  Pod B: 10.244.2.6    │    │
│   │  ┌─────────┐          │      │          ┌─────────┐  │    │
│   │  │  veth   │          │      │          │  veth   │  │    │
│   │  └────┬────┘          │      │          └────┬────┘  │    │
│   │       │               │      │               │       │    │
│   │  ┌────┴─────┐         │      │         ┌─────┴────┐  │    │
│   │  │ routes / │         │      │         │ routes / │  │    │
│   │  │ tunnel   │         │      │         │ tunnel   │  │    │
│   │  └────┬─────┘         │      │         └─────┬────┘  │    │
│   │       │               │      │               │       │    │
│   │  ┌────┴────┐          │      │          ┌────┴────┐  │    │
│   │  │  eth0   │          │      │          │  eth0   │  │    │
│   │  └────┬────┘          │      │          └────┬────┘  │    │
│   │       │               │      │               │       │    │
│   └───────┼───────────────┘      └───────────────┼───────┘    │
│           │                                      │             │
│           └──────────────────────────────────────┘             │
│      Native routes (10.244.2.0/24 via 192.168.1.11)            │
│      or an overlay (VXLAN, Geneve, IP-in-IP, WireGuard)         │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

Would an empty `spec.podCIDRs` explain a pod with no IP? First identify the allocator. In this kindnet lab, investigate a missing node range and compare each ordinary pod IP with its node's range. With Calico IPAM, a node can have no Kubernetes CIDR allocation and still serve pods from blocks in a Calico IP pool. Check that pool and its allocations instead.

---

## kube-proxy, Services, DNS, and Host Networking

CNI gets packets between pod IPs, but Kubernetes Services add a second abstraction: stable virtual IPs and DNS names that point at a moving set of endpoints. kube-proxy watches Services and EndpointSlices, then programs node-local dataplane rules so traffic for a ClusterIP reaches one of the backend pod IPs. This is why a pod can reach `web.default.svc.cluster.local` even though the actual nginx pod may be rescheduled to a different node later.

EndpointSlice is the bridge between the API abstraction and the service dataplane. A Service selector finds pods, the EndpointSlice controller records their addresses and readiness, and kube-proxy consumes that information to update node rules. If a Service has no endpoints, kube-proxy can be perfectly healthy and still have nowhere useful to send traffic. That is why service troubleshooting should always include selectors and endpoints before node-level packet rules, especially when a new Deployment was just rolled out.

| Mode | How it programs the node | Status | Node evidence |
|------|--------------------------|--------|---------------|
| `iptables` | iptables NAT and filter rules per Service and endpoint | Default on Linux when no mode is set | IPv4 `iptables-save`, IPv6 `ip6tables-save`. Look for `KUBE-SERVICES`, `KUBE-SVC-*`, `KUBE-SEP-*` |
| `nftables` | A `kube-proxy` table per IP family in use | Generally available, needs Linux kernel 5.13 or later | `nft list table ip kube-proxy` for IPv4, `nft list table ip6 kube-proxy` for IPv6 |
| `ipvs` | Kernel IPVS virtual servers plus helper iptables rules | Deprecated; planned for removal | `ipvsadm -Ln` |
| `userspace` | A proxy process in user space | Removed | none on a current cluster |

On Linux, `iptables` is still the default when no mode is configured. Since 1.37, kube-proxy logs a warning when it starts without an explicit mode, because the default will move to `nftables`; kubeadm, and therefore kind, writes `mode: iptables` explicitly, so a fresh kubeadm or kind cluster runs iptables without that warning. `nftables` mode has been generally available since 1.33 and requires kernel 5.13 or later. `ipvs` mode has been deprecated since 1.35 and kubeadm warns when you choose it. The old `userspace` mode was removed in 1.26. The dated snapshot below holds the release details that will change. <!-- exam-version-literal: historical 1.26 1.33 1.35 1.37 -->

> **kube-proxy snapshot — as of 2026-12, checked against the Kubernetes v1.37.0 source and the 1.35 to 1.37 changelogs. This changes between releases; verify against the release notes of your cluster's version before relying on specifics.** <!-- exam-version-literal: historical 1.35 1.37 -->
>
> - **Default mode**: `iptables` when unset. Since 1.37 kube-proxy warns and records a `KubeProxyDefaultMode` event on the Node when it starts without an explicit mode; the message names 1.40 as the release that switches the default to `nftables`. kubeadm 1.37 sets `mode: iptables` in the `KubeProxyConfiguration` (`kubeproxy.config.k8s.io/v1alpha1`) it stores in the `kube-proxy` ConfigMap when you give no mode. <!-- exam-version-literal: historical 1.37 1.40 -->
> - **`nftables` mode**: generally available since 1.33; Linux kernel 5.13 or later. <!-- exam-version-literal: historical 1.33 -->
> - **`ipvs` mode**: deprecated since 1.35. In 1.37 it sits behind the `KubeProxyIPVS` feature gate, on by default and itself marked deprecated; the documented plan disables it by default from 1.40 and removes it in 1.43. <!-- exam-version-literal: historical 1.35 1.37 1.40 1.43 -->

Match the proxy mode and the address you actually tested. Suppose a dual-stack Service has `10.96.45.123` and `fd00:10:96::45`. Searching the `ip` table for the second address can miss a working rule. Inspect the `ip6` table for that address. In IPVS mode inspect the virtual servers with `ipvsadm`. If a plugin replaces kube-proxy, use that plugin's Service diagnostics.

```
┌────────────────────────────────────────────────────────────────┐
│                   kube-proxy Flow                               │
│                                                                 │
│   Client Pod                                                   │
│       │                                                         │
│       │ Request to Service IP 10.96.45.123:80                  │
│       ▼                                                         │
│   ┌───────────────────────────────────────────────────────┐    │
│   │             kube-proxy dataplane                       │    │
│   │        (iptables / nftables / IPVS)                    │    │
│   │                                                        │    │
│   │  Virtual-IP rule/map:                                 │    │
│   │  10.96.45.123:80 → backend pod IP selection           │    │
│   │                                                        │    │
│   │  Selected: 10.244.1.5:8080                            │    │
│   └───────────────────────────────────────────────────────┘    │
│       │                                                         │
│       ▼                                                         │
│   Backend Pod (10.244.1.5:8080)                                │
│                                                                 │
│   kube-proxy watches the API server for Service and            │
│   EndpointSlice changes and updates the node's rules           │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

When service traffic fails, separate name resolution from virtual IP routing. A pod that cannot resolve `web` may have a CoreDNS or resolver configuration issue. A pod that resolves `web` to a ClusterIP but cannot connect may have no endpoints, a blocking NetworkPolicy, a kube-proxy failure, or a backend application problem. A pod that can reach the backend pod IP directly but not the ClusterIP points strongly toward kube-proxy or service dataplane rules rather than CNI cross-node routing.

This separation prevents a common false conclusion: "DNS is broken" whenever a URL fails. `wget http://web` includes name lookup, service virtual IP routing, backend selection, network policy, and application response. Replacing that single test with an `nslookup` of the Service's full name, `kubectl get endpointslices`, direct pod IP access, and ClusterIP access gives you a chain of facts. The first failed link in that chain is where the next detailed inspection belongs.

```bash
# kube-proxy pods, one per node
kubectl -n kube-system get pods -l k8s-app=kube-proxy -o wide

# The configured mode and the cluster CIDR kube-proxy uses
kubectl -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep -E '^(mode|clusterCIDR):'

# A hint only: the proxier kube-proxy logged at startup
kubectl -n kube-system logs daemonset/kube-proxy | grep -m1 'Proxier'

# On a node, choose the mode and family of the ClusterIP under test.
# iptables mode (example Service in the default namespace)
iptables-save -t nat | grep -F 'default/web'
ip6tables-save -t nat | grep -F 'default/web'

# nftables mode (substitute the actual addresses)
nft list table ip kube-proxy | grep -F '10.96.45.123'
nft list table ip6 kube-proxy | grep -F 'fd00:10:96::45'

# IPVS mode
ipvsadm -Ln
```

Host networking is the exception path that bypasses a major part of pod isolation. With `hostNetwork: true`, a pod uses the node's network namespace, sees the node interfaces, reports the node's IP as its own pod IP, and competes for the same listening ports as host processes and other host-networked pods on that node. This is appropriate for some node agents, CNI components, and low-level diagnostics, but it should be treated as a privileged design choice rather than a quick fix for broken pod networking.

The operational cost is not only port conflict. Host-networked pods are harder to reason about because their traffic may follow node firewall rules, node resolver configuration, and node identity assumptions instead of ordinary pod behavior. NetworkPolicy behavior for host-networked pods is undefined, so plugins differ. If the workload needs to observe or modify node networking, host networking can be correct; if the workload merely needs to be reachable, a Service, DaemonSet design, or proper CNI repair is usually safer.

```yaml
# Pod using host network
apiVersion: v1
kind: Pod
metadata:
  name: host-network-pod
spec:
  hostNetwork: true         # Uses the node's network namespace
  containers:
  - name: nginx
    image: nginx:1.30
    ports:
    - containerPort: 80     # The API server defaults hostPort to 80 too
```

For `hostNetwork: true`, the API server defaults an omitted `hostPort` to the declared `containerPort`. The scheduler's NodePorts filter compares requested host ports with other pods' reservations on each eligible node. It checks the host IP, protocol and port. It does not inspect the node's listening sockets.

`hostPort` is narrower: the pod keeps its own network namespace, and the plugin's port-mapping support (the `portMappings` capability, for example the `portmap` plugin) forwards one node port to the container. The DNS detail is easy to miss: a host-networked pod with the default `dnsPolicy: ClusterFirst` falls back to the `Default` policy and inherits the node's resolver configuration, so it can resolve public names but not cluster Service names. Set `dnsPolicy: ClusterFirstWithHostNet` when a host-networked pod needs cluster DNS.

```yaml
# Pod with host port mapping
apiVersion: v1
kind: Pod
metadata:
  name: hostport-pod
spec:
  containers:
  - name: nginx
    image: nginx:1.30
    ports:
    - containerPort: 80
      hostPort: 8080         # Node port 8080 → container port 80
```

**Pause and predict:** Two host-networked nginx pods declare TCP port 80 on all interfaces. One is running on the worker. How does the second pod's path change if you replace its worker-only `nodeSelector` with `spec.nodeName` set to that worker? Where would you check for a refusal?

<details>
<summary>Reveal the failure and its owner</summary>

With the selector, the scheduler checks the worker and finds a conflicting reservation. Look for `FailedScheduling` and `didn't have free ports for the requested pod ports` in `kubectl describe pod`. With `nodeName`, the scheduler skips the pod. The worker's kubelet still checks declared ports during admission and can reject the pod before nginx starts. Check the assigned node and pod events.

If neither pod declares a port, those checks have no reservation to compare. If the second nginx tries to bind the same socket, inspect its startup logs and the node's listeners for a possible conflict.

</details>

---

## CIDR Configuration and NetworkPolicy Reality

Pod CIDRs, Service CIDRs, and node addresses are separate address-planning concepts that must not overlap. The Pod CIDR is the address space the network plugin assigns to pods, the Service CIDR is the virtual address space the API server assigns to ClusterIPs, and each node may receive a smaller Pod CIDR for local allocation. If you change one side of that plan after cluster creation, you need to understand which controllers, plugin configuration, and existing objects still assume the old range.

Address planning also affects future scale. A small Pod CIDR might work in a lab with two nodes and a handful of pods, then become a hard ceiling when the cluster grows; with the default `/24` per node, a `/16` Pod CIDR holds at most 256 node ranges. A range that overlaps the nodes' own network or corporate routing creates confusing failures where some traffic leaves the cluster instead of reaching pods or Services; the kubeadm documentation warns that the Pod network must not overlap any host network. The safest time to find these conflicts is before cluster creation, not during a production migration.

| CIDR | Who uses it | kubeadm | kind default |
|------|-------------|---------|--------------|
| **Pod CIDR** | Network plugin; kube-controller-manager `--cluster-cidr` when it allocates node ranges; kube-proxy `clusterCIDR` | `networking.podSubnet` or `--pod-network-cidr`; no default, so set it when your plugin needs node ranges | `10.244.0.0/16` |
| **Service CIDR** | kube-apiserver `--service-cluster-ip-range`, shown as the default ServiceCIDR `kubernetes` | `networking.serviceSubnet` or `--service-cidr`; default `10.96.0.0/12` | `10.96.0.0/16` |
| **Node Pod CIDR** | `node.spec.podCIDRs`, allocated per node | `/24` per IPv4 node and `/64` per IPv6 node by default (`--node-cidr-mask-size`) | one `/24` per node |

kubeadm takes the plan from flags or from a configuration file. Kubernetes {{exam-version cka}} kubeadm reads and writes the `kubeadm.k8s.io/v1beta4` configuration API; 1.37 removed the older `v1beta3`, which kubeadm 1.35 can still migrate with `kubeadm config migrate`. When `podSubnet` is set, kubeadm starts kube-controller-manager with `--allocate-node-cidrs=true` and `--cluster-cidr`, and copies the Pod CIDR into kube-proxy's `clusterCIDR`. <!-- exam-version-literal: historical 1.35 1.37 -->

```yaml
# kubeadm init --config cluster.yaml (the same plan as the flags below)
apiVersion: kubeadm.k8s.io/v1beta4
kind: ClusterConfiguration
networking:
  podSubnet: 10.244.0.0/16
  serviceSubnet: 10.96.0.0/12
```

```bash
# The flag form of the same plan
kubeadm init --pod-network-cidr=10.244.0.0/16 --service-cidr=10.96.0.0/12

# For node-based allocation, verify the plugin uses each node's assigned range.
# For pool-based allocation, check which pools supply addresses to these pods.
```

Check that the plugin's address space fits the cluster's Pod network and that other nodes can route to it. Equal prefixes are unnecessary. For example, Calico IPAM can use two `/17` pools inside `10.244.0.0/16`. An address outside all the expected pools warrants checking which configuration the runtime loaded.

```bash
# The plan kubeadm recorded
kubectl -n kube-system get configmap kubeadm-config -o jsonpath='{.data.ClusterConfiguration}' | grep -E 'podSubnet|serviceSubnet'

# The controller manager's allocation flags (kubeadm static pod)
kubectl -n kube-system get pods -l component=kube-controller-manager -o yaml | grep -E -- '--(allocate-node-cidrs|cluster-cidr|service-cluster-ip-range)'

# What each node received
kubectl get nodes -o custom-columns='NAME:.metadata.name,PODCIDRS:.spec.podCIDRs'

# The Service ranges, as API objects
kubectl get servicecidrs
```

The Service range is also an API object now. The API server creates a cluster-scoped ServiceCIDR named `kubernetes` from its `--service-cluster-ip-range`, and the ServiceCIDR and IPAddress kinds in `networking.k8s.io/v1` have been generally available since 1.33. When a Service range runs out, you can add another ServiceCIDR object instead of rebuilding the cluster, as the Extend Service IP Ranges task describes; Module 3.1 shows the IPAddress objects that record each allocated ClusterIP. Dual-stack (IPv4 and IPv6 together), stable since 1.23, uses a comma-separated pair in each of these settings and needs a plugin that supports both families. <!-- exam-version-literal: historical 1.23 1.33 -->

Use the plugin's documented IPAM settings to find its address source. Check node Pod CIDRs when the allocator uses them, pool resources for pool-based IPAM, or cloud address capacity for a cloud-managed subnet.

NetworkPolicy is another place where API acceptance does not guarantee dataplane enforcement. The API server stores any valid NetworkPolicy object, whether or not the installed plugin enforces policy. On a cluster running Flannel alone, the YAML can look perfect and the isolation can still be nonexistent; kind's kindnet, by contrast, enforces standard NetworkPolicy through its embedded policy controller, as Module 3.6 demonstrates. With an enforcing plugin, the outcome still depends on selectors, namespaces, default-deny posture, and whether the traffic being tested is ingress, egress, or both.

Policy debugging should be framed as a selection problem before it becomes a packet problem. Does the policy select the pods you think it selects? Does it select the namespace you are testing from? Is the policy ingress-only while the failing requirement is egress? Are you testing traffic to a pod IP, a service IP, or an external address? Answering those questions in writing often exposes the bug before you need deeper plugin-specific tools.

Exercise scenario: a namespace owner creates a default-deny ingress policy and then allows only `app=frontend` to reach `app=api`, but tests from an unrelated namespace still succeed. The right first move is not to rewrite the policy blindly; first confirm that the plugin enforces NetworkPolicy with a before-and-after traffic test, then confirm the test pod labels and namespace labels match the policy selectors, and finally test direct pod IP traffic and service traffic separately. That order prevents the common mistake of debugging YAML while the installed plugin is incapable of enforcing it.

---

## Troubleshooting Workflow and Worked Example

A good network investigation moves from the closest observable symptom outward. Start with node readiness, pod phase, events, pod IP, and node placement, then test same-node pod IP connectivity, cross-node pod IP connectivity, Service ClusterIP connectivity, and DNS. Each step is designed to answer one question and eliminate one layer. If you jump directly to changing CNI manifests, you can easily convert a single-node failure into a cluster-wide outage.

The workflow is also a communication tool. When you hand off an incident, "network is broken" is nearly useless, but "pods on node A have IPs, same-node HTTP works, cross-node pod IP traffic from node A to node B times out, and Service tests were not reached" gives the next engineer a precise starting point. This style of reporting reduces repeated work and protects the cluster from speculative changes. It is the same discipline you should use in written exam notes.

```
Pod Network Issue?
    │
    ├── kubectl get nodes; kubectl get pod -o wide (node Ready? pod phase, IP, node)
    │
    ├── No node assigned (.spec.nodeName empty)?
    │   └── Yes → Read PodScheduled and events. Check selectors, taints and capacity.
    │            If nodes report NetworkReady=false, check the network add-on.
    │
    ├── Assigned but still no pod IP?
    │   ├── Read kubectl describe pod. What does the event message say?
    │   │   ├── CNI ADD or allocation error → Check plugin logs and its IPAM source
    │   │   └── Other sandbox error → Follow the reported kubelet or runtime failure
    │   └── Once the pod has an IP and the server is listening, test traffic.
    │
    ├── Can reach other pods on the same node?
    │   ├── No → Local attachment, routes, or NetworkPolicy
    │   │
    │   └── Yes → Continue
    │
    ├── Can reach pods on other nodes?
    │   ├── No → Overlay or routing issue
    │   │        Check: plugin config, node routes, tunnel port, MTU, firewall
    │   │
    │   └── Yes → Continue
    │
    ├── Can reach the numeric ClusterIP on the Service port?
    │   ├── No → Endpoints, kube-proxy (or its replacement), NetworkPolicy
    │   │
    │   └── Yes → Continue
    │
    ├── Does the Service name resolve?
    │   ├── No → CoreDNS, resolver config, dnsPolicy, DNS egress policy
    │   │
    │   └── Yes → Compare the answer with the Service IP and check the application
    │
    └── At any step: kubectl get networkpolicy -A
```

Use commands that reveal state rather than commands that merely retry the failing request. `ip addr` shows whether the pod has the expected interface and address, `ip route` shows how the pod sends traffic out of its namespace, and `/etc/resolv.conf` shows whether the pod is configured to use cluster DNS. On the control plane side, CNI DaemonSet logs, kube-proxy logs, and CoreDNS logs help you decide whether a failure belongs to attachment, service routing, or name resolution.

**Worked example.** Two new pods have no IP. One has no node and a `FailedScheduling` event about an unmatched selector. Check node labels before investigating attachment. The other has a node and `FailedCreatePodSandBox` with a permission error creating the pod log directory. Check directory access on that node. The kubelet creates it before asking the runtime to start the sandbox, so the CNI plugin has yet to run for that attempt.

For HTTP, compare the same client and path at the backend port and the Service port. Read each exit status. A successful `ping` alone tells you nothing about a TCP listener.

```bash
# Pod network view
kubectl exec <pod> -- ip addr
kubectl exec <pod> -- ip route
kubectl exec <pod> -- cat /etc/resolv.conf

# Example from the diagram, using a server that accepts all three Host headers
kubectl exec pod1 -- wget -O /dev/null -T 3 http://10.244.1.5:8080/
kubectl exec pod1 -- wget -O /dev/null -T 3 http://10.96.45.123:80/
kubectl exec pod1 -- nslookup web.default.svc.cluster.local
kubectl exec pod1 -- wget -O /dev/null -T 3 http://web.default.svc.cluster.local:80/

# Network plugin agents
kubectl -n kube-system get daemonsets
kubectl -n kube-system logs <cni-agent-pod>

# kube-proxy
kubectl -n kube-system get pods -l k8s-app=kube-proxy -o wide
kubectl -n kube-system logs -l k8s-app=kube-proxy --tail=50

# CoreDNS
kubectl -n kube-system get pods -l k8s-app=kube-dns
kubectl -n kube-system logs -l k8s-app=kube-dns --tail=50
```

| Symptom | Likely cause | First move |
|---------|--------------|------------|
| Nodes `NotReady`, pods (CoreDNS included) `Pending` after `kubeadm init` | No network plugin installed yet | Install one Pod network add-on whose configuration matches the Pod CIDR |
| Assigned pod stuck in `ContainerCreating`, `FailedCreatePodSandBox` events | Sandbox setup failed | Follow the message. Check the runtime and plugin logs if it names a network setup error |
| Assigned pod has no IP and IPAM reports no addresses available | Exhausted range or stale allocations | Check the allocator's node range or pool usage and use its tooling for cleanup |
| Same-node works, cross-node fails | Missing routes, blocked tunnel port, or MTU | Check node routes and the plugin's node-to-node protocol |
| ClusterIP fails, pod IP works | No endpoints, kube-proxy not running, or rules not programmed | Check EndpointSlices, then kube-proxy pods and node rules |
| Service name fails, ClusterIP works | CoreDNS, resolver config, or DNS egress blocked | Check CoreDNS pods, the pod's `resolv.conf`, and egress policies |
| NetworkPolicy has no effect | Plugin does not enforce policy, or its policy controller did not start | Prove enforcement with a before-and-after traffic test, then read the plugin's logs |

Worked example: suppose `pod1` reaches `pod2` over HTTP when both run on the same node, but the request times out after `pod2` is rescheduled to another node. That result proves IPAM and pod-local interfaces are working, and it makes a pure Service or DNS explanation unlikely because you are testing pod IPs directly. The next checks are the plugin agents on both nodes, node routes for the remote Pod CIDR, overlay interfaces such as `flannel.1` or `vxlan.calico` where the plugin uses them, and any firewall or security group rule that blocks encapsulation or BGP between nodes.

Now suppose `pod1` gets HTTP responses from both `10.244.1.5:8080` and `10.96.45.123:80`, but the lookup times out and the named request fails. Forwarding worked for that request. Inspect the client's resolver, DNS egress and CoreDNS. If the lookup returns the expected IP but only direct backend HTTP works, check the Service port mapping, eligible EndpointSlices, policy and the Service rules on the client node.

Stop and think: one node reports `NotReady` and its new pods fail, while other nodes are healthy. Before changing any CNI configuration, check whether the plugin's DaemonSet pod is running on that node, whether `/etc/cni/net.d/` on that node contains a configuration file, and whether the node's condition message mentions `NetworkReady=false`. Those observations distinguish a node-specific agent failure from a cluster-wide missing install, which determines whether your next action is installation, log inspection, node repair, or capacity cleanup.

---

## Patterns & Anti-Patterns

Record the first step where evidence diverges. An empty IP column calls for the node name and pod events. A connection failure between assigned pod IPs calls for listener, route and policy checks. A failure only at the numeric ClusterIP adds backend selection and Service forwarding to the investigation.

Another useful pattern is to keep a known-good network probe available in every cluster. A small BusyBox or netshoot-style pod can provide `ip`, `nslookup`, `wget`, and `nc` without changing application images. In locked-down production environments, the probe should be controlled and audited, but the principle remains valuable: you need a neutral client whose behavior is not tangled with the application you are diagnosing.

| Pattern | When to Use | Why It Works | Scaling Consideration |
|---------|-------------|--------------|-----------------------|
| Layered connectivity tests | Any pod, service, or DNS incident | Each test isolates CNI, kube-proxy, CoreDNS, or app behavior | Automate the sequence in runbooks so teams gather comparable evidence |
| Enforcement proven by traffic | Clusters with namespace isolation or compliance needs | NetworkPolicy is enforced only when the dataplane implements it, and only a traffic test shows that | Plan default-deny rollout gradually to avoid blocking shared services |
| CIDR planning before cluster creation | New clusters, lab rebuilds, or platform migrations | Pod and service ranges are hard to change cleanly after workloads exist | Reserve enough address space for node growth, dual-stack plans, and test clusters |
| Node-local evidence collection | Failures isolated to one node | CNI config files, routes, and agent state are node-specific | Keep node access audited and prefer read-only commands during triage |

The most common anti-pattern is treating CNI as a black box until something breaks. Teams install a plugin once, forget which mode it uses, and then assume every network symptom is an application problem. A better approach is to record the plugin, its policy support, its routing model, the Pod CIDR, the Service CIDR, and the kube-proxy mode as part of cluster documentation. That record makes incidents faster because the first responder starts with the actual design rather than rediscovering it during a failure.

Be careful with "fixes" that work by bypassing the model. Adding `hostNetwork: true`, exposing more NodePorts, or allowing all traffic in a NetworkPolicy may make one test pass while weakening the cluster's design. Those changes should be treated as temporary experiments unless they match the workload's requirements. The better alternative is to identify which layer failed and restore the intended contract: pods get routable IPs, services route to endpoints, DNS resolves service names, and policies express deliberate access.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Installing a plugin without policy support and assuming policies work | NetworkPolicy objects are accepted but not enforced | Choose a plugin that enforces policy or add its policy controller, then prove enforcement with traffic |
| Changing Pod CIDRs after workloads exist | Existing routes, pools, and node allocations disagree | Rebuild or migrate deliberately with documented address planning |
| Debugging service DNS before pod IP connectivity | Name resolution hides lower-layer CNI failures | Prove pod IP connectivity first, then service IP, then DNS |
| Using host networking as a workaround | Pods lose normal network isolation and contend for node ports | Fix the CNI path unless the workload truly requires host namespace access |
| Reading one healthy CNI pod and declaring success | DaemonSet health can differ per node | Check node placement, affected-node logs, and per-node config files |
| Leaving a second plugin's config file in `/etc/cni/net.d` | The runtime loads the first file by name, which may not be the plugin you think is active | Keep one plugin's configuration per node and remove leftovers through that plugin's uninstall steps |

---

## Decision Framework

When you choose or troubleshoot a CNI path, ask three questions in order: what guarantee do I need, where is the failure observed, and what component owns that layer? For a new cluster, "what guarantee" covers the capability axes: NetworkPolicy enforcement, routing model and its fit with your network, IPAM, kube-proxy replacement, encryption, observability, and team familiarity. For an incident, "where observed" means node readiness, pod creation, pod IP connectivity, service IP connectivity, DNS, or policy behavior. The owner question then points to the CNI, kube-proxy, CoreDNS, the application, or the underlying node network.

This framework keeps design and debugging connected. If your design requires enforced tenant isolation, the owner is not just the YAML author; it is the dataplane that must enforce the policy. If your symptom is service update latency, the owner is probably the kube-proxy mode or a replacement dataplane, not IPAM. If your symptom is node-specific pod creation failure, the owner may be the CNI agent on that node. The same ownership map helps you choose the right documentation and the right logs.

```
Choose or debug a CNI path
    │
    ├── Need Kubernetes NetworkPolicy?
    │   ├── Yes → Choose a plugin that enforces it (or add its policy controller); prove it with traffic
    │   └── No  → A smaller plugin may be acceptable for labs or low-risk clusters
    │
    ├── Nodes NotReady or pod has no IP?
    │   ├── Yes → Check node conditions, pod assignment and event text before choosing a component
    │   └── No  → Continue to connectivity tests
    │
    ├── Pod IP works but Service IP fails?
    │   ├── Yes → Inspect endpoints, kube-proxy mode, service rules, backend readiness
    │   └── No  → Continue to DNS and policy checks
    │
    └── DNS name fails but ClusterIP works?
        ├── Yes → Inspect CoreDNS, resolver config, hostNetwork dnsPolicy
        └── No  → Re-check application listener, policy, and routes
```

| Requirement or Symptom | Prefer This Direction | Avoid This Direction |
|------------------------|-----------------------|----------------------|
| Need a simple training cluster | The default plugin of your lab tool, such as kind's kindnet | Overbuilding with features the team cannot operate |
| Need namespace isolation | A plugin that enforces NetworkPolicy, verified with a traffic test | A plugin that stores policies without enforcing them |
| Underlay blocks encapsulation or the MTU is tight | A native-routing or cloud-native routing model | An overlay you cannot get through the network |
| Need deep flow visibility | A plugin whose dataplane exposes flow and policy-decision data | Guessing from timeouts alone |
| Pod creation stalls before IP assignment | Node assignment, conditions and specific error messages | Assuming an IPAM failure from a blank IP alone |
| ClusterIP fails while pod IP works | kube-proxy, endpoints, service selector, backend readiness | Reinstalling CNI without evidence |
| hostNetwork pod cannot resolve services | `dnsPolicy: ClusterFirstWithHostNet` and resolver inspection | Assuming external DNS success proves cluster DNS works |

Which approach would you choose here and why: a small bare-metal cluster needs NetworkPolicy enforcement, the team is comfortable with Kubernetes but not BGP, and the security team wants namespace-level default deny within the first month? A reasonable answer is a plugin that enforces NetworkPolicy with an overlay or simple routing mode, a written policy rollout, and no BGP-heavy design until the team can operate it. The key is to connect the plugin choice to requirements and operational skill, not to rank plugins by popularity.

For migration decisions, add one more question: can you tolerate rebuilding nodes or clusters? CNI changes can affect pod addresses, policy semantics, node routes, and service dataplane assumptions. Some migrations are possible in place with the plugin's own guidance, while others are safer as blue-green cluster migrations. On the exam you will not perform a complex migration, but in real platform work this risk is why CNI selection deserves early design attention.

---

## Did You Know?

- **The CNI specification gained two operations in version 1.1.0**: `STATUS` lets a runtime ask whether a plugin can accept `ADD` requests instead of inferring readiness from the presence of a configuration file, and `GC` lets the runtime name the attachments that should exist so a plugin can release leaked IP reservations.

- **Kubernetes does not ship a default pod network**: after `kubeadm init`, nodes stay `NotReady` and CoreDNS stays `Pending` until you install a Pod network add-on; kubeadm's troubleshooting guide calls that `Pending` state expected.

- **Flannel alone does not enforce NetworkPolicy, and kind's default plugin does**: NetworkPolicy is a Kubernetes API whose enforcement is delegated to the network implementation. `flanneld` leaves policies unenforced unless its Helm chart deploys kube-network-policies beside it, while kindnet embeds that controller.

- **kube-proxy is changing its default mode**: iptables is still the Linux default when no mode is set, kube-proxy in Kubernetes {{exam-version cka}} warns when it starts without an explicit mode, and kubeadm now writes `mode: iptables` explicitly so its clusters keep their behavior when the default moves to nftables.

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Installing Kubernetes and forgetting CNI | kubeadm creates control-plane components, so the cluster looks partially alive before pod networking works | Install one Pod network add-on and confirm nodes become `Ready`, its DaemonSet pods run, and `/etc/cni/net.d/` holds its configuration |
| Relying on NetworkPolicy with a plugin that does not enforce it | The API server accepts policy objects even when the plugin ignores them | Use a plugin that enforces policy (or add its policy controller) and prove it with a before-and-after traffic test |
| Assuming every allocator uses node Pod CIDRs | Some plugins allocate from independent pools | Identify the IPAM mode and verify its ranges against the cluster address plan |
| Looking for CNI settings in kubelet flags | Older guides used `--network-plugin` and `--cni-bin-dir`, removed in Kubernetes 1.24 <!-- exam-version-literal: historical 1.24 --> | Read the runtime's CNI settings (containerd or CRI-O) and the files in `/etc/cni/net.d` and `/opt/cni/bin` |
| Debugging DNS before checking pod IP connectivity | Service names fail for many reasons, including lower-layer pod networking failures | Test pod IP, then ClusterIP, then DNS, and record which boundary first fails |
| Forgetting `ClusterFirstWithHostNet` on host-networked pods | Host-networked pods with `ClusterFirst` fall back to the node's resolver | Set `dnsPolicy: ClusterFirstWithHostNet` when host-networked pods need service discovery |
| Assuming one healthy CNI pod proves all nodes are healthy | CNI runs as a DaemonSet, and a single failed node agent can break only pods placed there | Check `kubectl -n kube-system get pods -o wide` and compare affected workload nodes |
| Reinstalling CNI during every network incident | Network symptoms can belong to kube-proxy, endpoints, DNS, NetworkPolicy, or the app | Use a layered workflow and change the owning component only after evidence points there |

---

## Quiz

<details>
<summary>Question 1: After <code>kubeadm init</code> and joining two workers, every node is <code>NotReady</code> and the CoreDNS and application pods stay <code>Pending</code>. What is the most likely root cause, and what should you verify before deploying workloads?</summary>

The most likely cause is that no Pod network add-on is installed, so the container runtime reports `NetworkReady=false`, the kubelet marks each node not ready, and the not-ready taint keeps ordinary pods, CoreDNS included, from being scheduled. Kubernetes runs its control plane without providing pod networking, and the kubeadm documentation calls the `Pending` CoreDNS state expected until a network is installed. Install one network add-on whose configuration matches the cluster's Pod CIDR, then verify that its DaemonSet pods run on every node, that `/etc/cni/net.d/` holds its configuration, and that the nodes become `Ready`. Do not debug CoreDNS first, because DNS depends on pod networking being ready.

</details>

<details>
<summary>Question 2: Your team runs Flannel without any policy controller and creates NetworkPolicies to isolate production, but cross-namespace traffic still succeeds. The policy selectors are correct. What failed in the design?</summary>

The design assumes that Kubernetes enforces NetworkPolicy itself, but enforcement belongs to the network implementation. `flanneld` provides pod networking and does not enforce NetworkPolicy, so the API objects exist without changing traffic behavior. The fix is to add enforcement: deploy a policy controller beside Flannel (its Helm chart's `netpol.enabled` option deploys kube-network-policies), use Calico for policy on the Flannel network (Canal), or move to a plugin that enforces policy itself, and then prove enforcement with a traffic test. Rewriting the same selectors will not help because the dataplane lacks the enforcement feature.

</details>

<details>
<summary>Question 3: Pods on the same node can reach each other by pod IP, but pods on different nodes cannot. Both pods have IP addresses and both nodes are Ready. Which layer should you investigate next?</summary>

This points toward cross-node CNI routing or encapsulation rather than basic pod creation. Same-node success proves the local veth and the node's bridge or routes work, while cross-node failure adds the node network, overlay, BGP, or cloud routing layer. Check the plugin agents on both nodes, routes to the remote Pod CIDR, overlay interfaces, MTU, and firewall rules for the plugin's node-to-node protocol. kube-proxy is not the first suspect because the test uses pod IPs rather than Service ClusterIPs.

</details>

<details>
<summary>Question 4: A pod can connect directly to a backend pod IP, but connecting to the Service ClusterIP times out. DNS resolution returns the expected ClusterIP. What should you check before changing CNI?</summary>

A direct connection proves that one backend path works. Check the Service selector, `port` and `targetPort`, EndpointSlice ports and readiness, and applicable policies. On the client's node, match the proxy mode and Service IP family. For IPv6 use `ip6tables-save` or `nft list table ip6 kube-proxy` in the corresponding mode. For IPv4 use `iptables-save` or `nft list table ip kube-proxy`. For IPVS inspect `ipvsadm -Ln`.

</details>

<details>
<summary>Question 5: A host-networked pod can resolve public domains but cannot resolve <code>kubernetes.default.svc.cluster.local</code>. What one-line pod spec change is usually required, and why?</summary>

Set `dnsPolicy: ClusterFirstWithHostNet` on the pod. A host-networked pod uses the node network namespace, and with the default `ClusterFirst` policy it falls back to the `Default` policy, which copies the node's resolver configuration, so it queries infrastructure DNS instead of CoreDNS. Public names still resolve because the node's resolver knows them, which makes the symptom misleading. `ClusterFirstWithHostNet` tells the kubelet to point the pod at cluster DNS even though it uses host networking.

</details>

<details>
<summary>Question 6: Your cluster has thousands of Services, kube-proxy CPU spikes during Service updates, and it still runs in <code>ipvs</code> mode chosen years ago. What direction should you evaluate for a Kubernetes {{exam-version cka}} cluster, and what do you check first?</summary>

Plan a move to `nftables` mode. IPVS mode has been deprecated since 1.35, sits behind a deprecated feature gate in 1.37, and is planned to be disabled by default and later removed, so staying on it only defers the change. nftables mode is generally available and designed for large rule sets, but it needs Linux kernel 5.13 or later on every node, so check node kernels first and test the change on a non-production cluster. A plugin that replaces kube-proxy can also be a valid choice when the team already operates it. The reasoning that matters is that Service update cost belongs to the Service dataplane, not to pod IP allocation. <!-- exam-version-literal: historical 1.35 1.37 -->

</details>

<details>
<summary>Question 7: A node can no longer start new pods, but other nodes continue to run new pods successfully. The failing pods sit in <code>ContainerCreating</code> without a pod IP. What evidence separates a node-local CNI failure from a cluster-wide CIDR design problem?</summary>

Confirm placement and read the event message first. If it names a CNI error, compare the affected node's agent logs and runtime configuration with a healthy peer. For allocation failures, compare free addresses in the ranges the plugin actually uses. One exhausted worker range can explain why only that worker fails. Successful allocation elsewhere alone cannot establish that the address plan is correct.

</details>

<details>
<summary>Question 8: On a node, <code>/etc/cni/net.d/</code> holds <code>10-calico.conflist</code> and a leftover <code>05-old.conflist</code> from a removed plugin. New pods on that node get addresses from an unexpected range. Which component chose the configuration, and what is the fix?</summary>

The container runtime chose it. Since Kubernetes 1.24 the kubelet does not manage CNI; containerd and CRI-O read `/etc/cni/net.d`, and by default they load only one network configuration, the first file in file-name order, so `05-old.conflist` wins over `10-calico.conflist`. Remove the leftover file through the old plugin's uninstall steps (or carefully by hand after confirming it belongs to nothing running), then recreate the affected pods so they are attached by the intended plugin. Adding kubelet flags will not help, because the flags that once selected a plugin were removed. <!-- exam-version-literal: historical 1.24 -->

</details>

---

## Hands-On Exercise

In this exercise you inspect the network plugin of a disposable two-node kind cluster from the API and from inside the node containers, read the Pod and Service ranges from cluster state, and prove pod-to-pod, Service, DNS, kube-proxy mode, and host-network behavior with checks whose exit status decides the result. Two nodes matter: one pod-to-pod test stays on one node and the other crosses nodes, so you can see kindnet's routes do the work.

The commands of this exercise, from Setup through the optional drills to Cleanup, ran on 2026-12-31 on a GitHub-hosted runner: a kind v0.33.0 cluster with one control-plane node and one worker, the pinned Kubernetes v1.37.0 node image and a `kubectl` v1.37.3 client. Every command finished, and every `PASS:` line named below appeared. The run did not need the recovery steps for a failed Setup, a lost Bash session or a Cleanup that stops, nor Task 6's timeout branch, so those were not run. It also did not test an empty or custom `resolvConf`. The challenge starter is only comments, so the run used its solution. Record what your own cluster actually shows, and when it differs from an expected result, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

You need Docker with a running daemon (every `kind` command in this exercise selects kind's Docker provider, and node commands run with `docker exec` inside this run's kind node containers, never on your own machine), kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use a host with cgroup v2: the 1.37 kubelet does not start on cgroup v1 by default (`failCgroupV1`), and kind v0.33.0's kubelet configuration template does not change that. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that Docker answers, and records the ID of the Docker daemon that answered, writes it to a `docker-id` file in the run directory before creating the cluster, and so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. It writes a kind configuration with one control-plane node and one worker into that directory and creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`), writing the cluster's kubeconfig only into the run's directory so your usual kubeconfig is not changed. It then checks that the containers `<cluster name>-control-plane` and `<cluster name>-worker` carry this cluster's kind labels with the right roles before recording their names, waits for both nodes, and creates the `cni-lab` namespace. <!-- exam-version-literal: example 1.36 1.38 -->

The block defines four helpers. `cnilab` runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, the `cni-lab` namespace, and a `kubectl` cache directory inside the run directory on every call, so discovery and HTTP caches for this cluster never land in your home directory; a later `-n kube-system` overrides only the namespace. `cnilab_node cp|worker <command>` runs a command inside this run's verified control-plane or worker container. `cnilab_ok <command>` runs a command and prints `PASS: ...` only when it exits 0, otherwise `FAIL (exit N): ...`, so a failed `kubectl` call can never look like a passed test. `cnilab_retry <command>` repeats a command every 2 seconds for about 30 seconds until it exits 0, for state that a controller applies after your command returns, and then reports the last attempt through `cnilab_ok`.

```bash
cnilab() {
  command kubectl --kubeconfig "${CNILAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$CNILAB_DIR/cache" \
    --context "kind-${CNILAB_CLUSTER:?run the Setup block first}" --namespace cni-lab "$@"
}
cnilab_node() {  # usage: cnilab_node cp|worker <command...>
  local node
  case $1 in
    cp) node=${CNILAB_CP:?run the Setup block first} ;;
    worker) node=${CNILAB_WORKER:?run the Setup block first} ;;
    *) echo 'usage: cnilab_node cp|worker <command...>' >&2; return 2 ;;
  esac
  shift
  docker exec "$node" "$@"
}
cnilab_ok() {  # usage: cnilab_ok <command...>; passes only when the command exits 0
  local rc=0
  "$@" || rc=$?
  if [[ $rc -eq 0 ]]; then echo "PASS: $*"; else echo "FAIL (exit $rc): $*" >&2; return 1; fi
}
cnilab_retry() {  # usage: cnilab_retry <command...>; retries for about 30 seconds
  local attempt
  for attempt in {1..15}; do
    if "$@" >/dev/null 2>&1; then echo "PASS: $*"; return 0; fi
    sleep 2
  done
  cnilab_ok "$@"
}
cnilab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${CNILAB_CREATED:-} || -n ${CNILAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${CNILAB_CLUSTER:-unknown}'; run cnilab_cleanup first." >&2; false
elif [[ -z $cnilab_minor || $cnilab_minor -lt 36 || $cnilab_minor -gt 38 ]]; then
  echo "kubectl client minor '${cnilab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! docker info >/dev/null 2>&1; then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif ! CNILAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $CNILAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset CNILAB_DOCKER_ID; false
else
  CNILAB_DIR=$(mktemp -d /tmp/cka-cnilab.XXXXXXXX) &&
    CNILAB_CLUSTER=cka-cnilab-$(printf %s "${CNILAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$CNILAB_DOCKER_ID" > "$CNILAB_DIR/docker-id" &&
    printf 'CNILAB_DIR=%s\nCNILAB_CLUSTER=%s\nCNILAB_DOCKER_ID=%s\n' "$CNILAB_DIR" "$CNILAB_CLUSTER" "$CNILAB_DOCKER_ID" &&
    printf '%s\n' 'kind: Cluster' 'apiVersion: kind.x-k8s.io/v1alpha4' 'nodes:' \
      '- role: control-plane' '- role: worker' >"$CNILAB_DIR/kind-config.yaml" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$CNILAB_CLUSTER" \
      --config "$CNILAB_DIR/kind-config.yaml" --kubeconfig "$CNILAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    CNILAB_CREATED=true &&
    [[ $(docker inspect --format '{{ index .Config.Labels "io.x-k8s.kind.cluster" }}/{{ index .Config.Labels "io.x-k8s.kind.role" }}' "$CNILAB_CLUSTER-control-plane") == "$CNILAB_CLUSTER/control-plane" ]] &&
    [[ $(docker inspect --format '{{ index .Config.Labels "io.x-k8s.kind.cluster" }}/{{ index .Config.Labels "io.x-k8s.kind.role" }}' "$CNILAB_CLUSTER-worker") == "$CNILAB_CLUSTER/worker" ]] &&
    CNILAB_CP=$CNILAB_CLUSTER-control-plane &&
    CNILAB_WORKER=$CNILAB_CLUSTER-worker &&
    printf 'CNILAB_CP=%s\nCNILAB_WORKER=%s\n' "$CNILAB_CP" "$CNILAB_WORKER" &&
    cnilab wait --for=condition=Ready "node/$CNILAB_CP" "node/$CNILAB_WORKER" --timeout=180s &&
    command kubectl --kubeconfig "$CNILAB_DIR/kubeconfig" --cache-dir "$CNILAB_DIR/cache" \
      --context "kind-$CNILAB_CLUSTER" create namespace cni-lab &&
    cnilab version
fi
```

Continue only when the block printed the `CNILAB_DIR=...`, `CNILAB_CLUSTER=...`, `CNILAB_DOCKER_ID=...`, `CNILAB_CP=...` and `CNILAB_WORKER=...` lines, kind printed `You can now use your cluster with:`, both `node/... condition met` lines and `namespace/cni-lab created` appeared, and `cnilab version` shows a server version of `v1.37.0`. kind names each node after its container, and with a worker present it keeps the `node-role.kubernetes.io/control-plane:NoSchedule` taint on the control-plane node, so Task 3 adds a toleration for the one pod it places there. If no `CNILAB_CP=` line appeared after the cluster was created, a container check failed: do not run node commands, and run the Cleanup block. If the node wait or the namespace step fails, the cluster is still this run's and the Cleanup block removes it.

Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run's files with `rm -f "$CNILAB_DIR/kind-config.yaml"; kept_id=$(<"$CNILAB_DIR/docker-id"); rm -f "$CNILAB_DIR/docker-id" && rmdir "$CNILAB_DIR" && unset CNILAB_DIR CNILAB_CLUSTER CNILAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$CNILAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$CNILAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `CNILAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's files with `rm -f "$CNILAB_DIR/kubeconfig" "$CNILAB_DIR/kind-config.yaml"; kept_id=$(<"$CNILAB_DIR/docker-id"); rm -f "$CNILAB_DIR/docker-id" && rmdir "$CNILAB_DIR" && unset CNILAB_DIR CNILAB_CLUSTER CNILAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$CNILAB_DIR/docker-id"; false; }`.

`cnilab` and `cnilab_node` refuse to run when their variables are unset, so a new terminal cannot silently fall back to another cluster or container: Bash prints `CNILAB_DIR: run the Setup block first` (or the same for `CNILAB_CP` or `CNILAB_WORKER`) and runs nothing.

### Task 1: Identify the Installed CNI From the API and the Node

Start by discovering the plugin from both sides. The API view tells you which node agents should exist; the node view tells you what the container runtime has to load.

```bash
cnilab -n kube-system get daemonsets
cnilab -n kube-system get pods -l app=kindnet -o wide
cnilab_node worker ls /etc/cni/net.d/ /opt/cni/bin/
cnilab_node worker cat /etc/cni/net.d/10-kindnet.conflist
```

Expected results: two DaemonSets, `kindnet` and `kube-proxy`, each with `DESIRED` and `READY` of 2, and one `kindnet-...` pod `Running` on each node. `/etc/cni/net.d/` on the worker holds `10-kindnet.conflist`, and `/opt/cni/bin/` holds the plugin binaries `host-local`, `loopback`, `ptp` and `portmap`. The conflist declares `"cniVersion": "0.3.1"` and `"name": "kindnet"`, and lists two plugins: `ptp` with an `ipam` block of type `host-local` whose `ranges` hold the worker's Pod CIDR, and `portmap` with `"portMappings": true`.

<details>
<summary>Solution notes for Task 1</summary>

The DaemonSet shows that the plugin's node agent should run on every node; the conflist shows what the runtime actually loads when it creates a sandbox on this node. kindnet's agent writes the file after it learns the node's Pod CIDR, which is why the `ranges` entry matches the node object. If the directory were empty on one node only, that node's agent would be the first suspect; if it were empty everywhere, the plugin was never installed.

</details>

### Task 2: Read the Pod and Service Ranges From Cluster State

Read the address plan from the objects that hold it: the kubeadm configuration kind passed in, the controller manager's flags, each node's allocation, and the ServiceCIDR object.

```bash
cnilab get nodes -o custom-columns='NAME:.metadata.name,PODCIDRS:.spec.podCIDRs,INTERNAL-IP:.status.addresses[?(@.type=="InternalIP")].address'
cnilab_kubeadm=$(cnilab -n kube-system get configmap kubeadm-config -o jsonpath='{.data.ClusterConfiguration}') &&
  grep -E '^apiVersion:|podSubnet:|serviceSubnet:' <<<"$cnilab_kubeadm"
cnilab_kcm=$(cnilab -n kube-system get pods -l component=kube-controller-manager \
  -o jsonpath='{.items[0].spec.containers[0].command}') &&
  grep -oE -- '--(allocate-node-cidrs|cluster-cidr|service-cluster-ip-range)=[^"]*' <<<"$cnilab_kcm"
cnilab get servicecidrs
```

Expected results: each node shows one `/24` inside `10.244.0.0/16`, usually `[10.244.0.0/24]` for the control plane and `[10.244.1.0/24]` for the worker, plus its InternalIP on kind's Docker network. The kubeadm configuration prints `apiVersion: kubeadm.k8s.io/v1beta4`, `podSubnet: 10.244.0.0/16` and `serviceSubnet: 10.96.0.0/16`. The controller manager prints `--allocate-node-cidrs=true`, `--cluster-cidr=10.244.0.0/16` and `--service-cluster-ip-range=10.96.0.0/16`. `get servicecidrs` shows the ServiceCIDR `kubernetes` with `CIDRS` `10.96.0.0/16`. If a `grep` prints nothing, check whether the `cnilab` call before it printed an error: the `&&` stops the `grep` when `kubectl` fails, so an empty result means the field is missing, not that the call failed silently.

<details>
<summary>Solution notes for Task 2</summary>

The same Pod CIDR appears in three places: kubeadm's recorded plan, the controller manager that allocates node ranges from it, and the conflist from Task 1, which uses the node's slice. The Service range is separate and appears both as the API server flag (here through the controller manager's copy) and as the `kubernetes` ServiceCIDR object. kind uses a `/16` Service range where plain kubeadm defaults to `10.96.0.0/12`, which is why you read the plan from the cluster instead of assuming the default.

</details>

### Task 3: Prove Pod-to-Pod Traffic on One Node and Across Nodes

Create two web servers, one on each node, and one client on the worker, then compare the same-node path with the cross-node path. The pods use `nginx:1.30` as the web server, because it serves HTTP on port 80, and `busybox:1.36` as the client, because it ships `ip`, `wget`, `nslookup` and `timeout`. Both are pinned by tag; the tags are image releases, not Kubernetes versions.

```bash
cnilab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: web-worker
  labels:
    app: web
spec:
  nodeSelector:
    kubernetes.io/hostname: ${CNILAB_WORKER:?run the Setup block first}
  containers:
  - name: nginx
    image: nginx:1.30
    ports:
    - containerPort: 80
---
apiVersion: v1
kind: Pod
metadata:
  name: web-cp
  labels:
    app: web
spec:
  nodeSelector:
    kubernetes.io/hostname: ${CNILAB_CP:?run the Setup block first}
  tolerations:
  - key: node-role.kubernetes.io/control-plane
    operator: Exists
    effect: NoSchedule
  containers:
  - name: nginx
    image: nginx:1.30
    ports:
    - containerPort: 80
---
apiVersion: v1
kind: Pod
metadata:
  name: client
spec:
  nodeSelector:
    kubernetes.io/hostname: ${CNILAB_WORKER:?run the Setup block first}
  containers:
  - name: busybox
    image: busybox:1.36
    command: ["sleep", "3600"]
EOF
cnilab wait --for=condition=Ready pod/web-worker pod/web-cp pod/client --timeout=180s
cnilab get pods -o wide
cnilab exec client -- ip addr show eth0
cnilab exec client -- ip route
```

Expected results: `pod/web-worker created`, `pod/web-cp created` and `pod/client created`, then three `condition met` lines. `get pods -o wide` shows `web-worker` and `client` on the worker with addresses from the worker's Pod CIDR, and `web-cp` on the control plane with an address from the control plane's range. Inside `client`, `eth0` holds the client's pod IP with a `/24` prefix, and the route table includes `default via <gateway> dev eth0`, where the gateway is the first address of the worker's range, for example `10.244.1.1`. If a wait times out, run `cnilab describe pod <name>`; an image pull failure here is an environment problem, not part of the exercise.

Now test each path and read the worker's routes. Each test passes only when `wget` inside the pod exits 0 within its 10-second limit.

```bash
cnilab_web_worker_ip=$(cnilab get pod web-worker -o jsonpath='{.status.podIP}') &&
  cnilab_web_cp_ip=$(cnilab get pod web-cp -o jsonpath='{.status.podIP}') &&
  printf 'web-worker=%s web-cp=%s\n' "$cnilab_web_worker_ip" "$cnilab_web_cp_ip"
cnilab_ok cnilab exec client -- timeout 10 wget -q -O /dev/null "http://${cnilab_web_worker_ip:?run the line above first}/"
cnilab_ok cnilab exec client -- timeout 10 wget -q -O /dev/null "http://${cnilab_web_cp_ip:?run the line above first}/"
cnilab_node worker ip route
```

Expected results: the `printf` line shows both pod IPs, then two `PASS:` lines, the first for the same-node path and the second for the cross-node path. The worker's route table holds a line `<control-plane Pod CIDR> via <control-plane InternalIP> dev eth0`, which kindnet added, and one `<pod IP> dev veth... scope host` line for each pod on the worker, which the `ptp` plugin added. There is no `cni0` bridge and no tunnel interface: kindnet routes Pod CIDRs natively between nodes.

<details>
<summary>Solution notes for Task 3</summary>

The same-node request crossed two veth pairs and the worker's host routes; the cross-node request also left the worker through the route to the control plane's Pod CIDR and arrived over kind's Docker network, without NAT, which is the Kubernetes network model in action. If only the cross-node test failed, the missing piece would be that node route or the network between the node containers. If both failed while the pods had IPs, look at the client's routes and at NetworkPolicy before suspecting the plugin.

</details>

### Task 4: Prove Service and DNS Reachability

Put a ClusterIP Service in front of both web pods. `kubectl create service clusterip web` writes the selector `app=web`, which both pods carry. Test forwarding by numeric IPv4 address first, then compare the DNS lookup and the short-name request from the same client.

```bash
cnilab create service clusterip web --tcp=80:80
cnilab get service web
cnilab get endpointslices -l kubernetes.io/service-name=web
(
  if cnilab_ip=$(cnilab get service web -o jsonpath='{.spec.clusterIP}') &&
     [[ -n $cnilab_ip && $cnilab_ip != None ]]; then
    cnilab_retry cnilab exec client -- timeout 10 wget -q -O /dev/null "http://$cnilab_ip/"
  else
    echo 'FAIL: could not read a ClusterIP for web' >&2
    exit 1
  fi
)
cnilab_ok cnilab exec client -- nslookup web.cni-lab.svc.cluster.local
cnilab_retry cnilab exec client -- timeout 10 wget -q -O /dev/null http://web/
cnilab exec client -- cat /etc/resolv.conf
```

Expect `service/web created`, a `ClusterIP` Service with a `10.96.x.y` address and `80/TCP`, and an EndpointSlice listing both web pod IPs with port `80`. Look for three `PASS:` lines in order for numeric HTTP, the lookup and short-name HTTP. Check that the lookup returns the same ClusterIP. Expect `resolv.conf` to show `nameserver 10.96.0.10`, a `search` line starting `cni-lab.svc.cluster.local svc.cluster.local cluster.local`, and `options ndots:5`.

<details>
<summary>Solution notes for Task 4</summary>

A successful numeric request shows that this client reached a backend through the Service without resolving `web`. If it fails after both Task 3 tests pass, check ports, EndpointSlice readiness, policy and the worker's proxy rules. If only the lookup and named request fail, investigate DNS. If the full name resolves correctly but the short name fails, check the search list. Module 3.3 explains BusyBox lookup behavior.

</details>

### Task 5: Read the kube-proxy Mode From Its ConfigMap and From Node State

Read the mode where kubeadm stored it, then prove it from the rules kube-proxy wrote on the worker. The log line is only a hint.

```bash
cnilab_proxycfg=$(cnilab -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}') &&
  grep -E '^(apiVersion|clusterCIDR|mode):' <<<"$cnilab_proxycfg"
cnilab -n kube-system logs daemonset/kube-proxy | grep -m1 'Proxier'
if cnilab_rules=$(cnilab_node worker iptables-save -t nat); then
  grep -F -- '"cni-lab/web:80-80 cluster IP"' <<<"$cnilab_rules" ||
    echo 'FAIL: no iptables rule for cni-lab/web on the worker' >&2
else
  echo 'FAIL: could not read the worker nat table' >&2
fi
```

Expected results: the ConfigMap lines read `apiVersion: kubeproxy.config.k8s.io/v1alpha1`, `clusterCIDR: 10.244.0.0/16` and `mode: iptables`. The log line contains `Using iptables Proxier`. The worker's nat table holds a rule like `-A KUBE-SERVICES -d <ClusterIP>/32 -p tcp -m comment --comment "cni-lab/web:80-80 cluster IP" -m tcp --dport 80 -j KUBE-SVC-...`, followed by a `KUBE-SVC-...` rule with the same comment that ends in `-j KUBE-MARK-MASQ`, and no `FAIL:` line appears. The `:80-80` is the Service port's name: `kubectl create service` names each port after its `--tcp` value, and kube-proxy writes `<namespace>/<service>:<port name>` into the comment.

<details>
<summary>Solution notes for Task 5</summary>

The ConfigMap says what kube-proxy was told; the `KUBE-SERVICES` rule with the `<namespace>/<service>:<port name> cluster IP` comment is what the iptables proxier actually programmed for your Service, which is the proof. kind's kubeadm configuration sets `mode: "iptables"`, and kubeadm 1.37 would also have written it when no mode was given, so kube-proxy logs no default-mode warning here. For this IPv4 Service in `nftables` mode you would look for the ClusterIP in `nft list table ip kube-proxy` instead. <!-- exam-version-literal: historical 1.37 -->

</details>

### Task 6: Host Networking, Port Ownership, and DNS Policy

Run nginx with `hostNetwork: true` on the worker, try to start a second copy on the same node, and compare the DNS configuration of two host-networked BusyBox pods. Before you run it, predict the second nginx pod's phase.

```bash
(
for cnilab_name in host-web-1 host-web-2; do
  cnilab apply -f - <<EOF || exit 1
apiVersion: v1
kind: Pod
metadata:
  name: $cnilab_name
spec:
  hostNetwork: true
  nodeSelector:
    kubernetes.io/hostname: ${CNILAB_WORKER:?run the Setup block first}
  containers:
  - name: nginx
    image: nginx:1.30
    ports:
    - containerPort: 80
EOF
  if [[ $cnilab_name == host-web-1 ]]; then
    cnilab wait --for=condition=Ready pod/host-web-1 --timeout=180s || exit 1
  fi
done
cnilab get pod host-web-1 -o jsonpath='{.status.podIP}{" hostPort="}{.spec.containers[0].ports[0].hostPort}{"\n"}'
cnilab get node "${CNILAB_WORKER:?run the Setup block first}" -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}{"\n"}'
cnilab_worker_ip=$(cnilab get node "${CNILAB_WORKER:?run the Setup block first}" -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}') &&
  cnilab_ok cnilab exec client -- timeout 10 wget -q -O /dev/null "http://$cnilab_worker_ip/"
if cnilab wait --for=condition=PodScheduled=False pod/host-web-2 --timeout=60s; then
  cnilab get pod host-web-2 -o jsonpath='{.status.phase}{": "}{.status.conditions[?(@.type=="PodScheduled")].message}{"\n"}'
else
  cnilab get pod host-web-2 -o wide
  cnilab describe pod host-web-2
fi
)
```

Expect `host-web-1` to become Ready before the loop creates `host-web-2`. If the first wait fails, stop and inspect `cnilab describe pod host-web-1` before continuing. The first pod should report the worker's InternalIP and `hostPort=80`. Compare the printed addresses and look for the HTTP `PASS:` line.

For the second pod, expect `PodScheduled=False` and `Pending`. Verify that the message includes `node(s) didn't have free ports for the requested pod ports` for the worker. Other scheduling failures can also set this condition.

A timeout means the wait did not observe the requested condition in time. For example, if the scheduler has yet to process the pod, the condition can be absent and `NODE` still `<none>` after 60 seconds. Check `spec.nodeName`, conditions and events in the fallback output. An empty node name means the pod is still unassigned. If a node is listed, check placement and kubelet events there. A failed API read leaves placement unknown.

Now compare DNS policies for host-networked pods. You'll need `jq` in your Bash session for the last step. The worker's YAML can omit `resolvConf`, so query the running kubelet's [effective configuration](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/kubelet-config-file/#viewing-the-kubelet-configuration) through the lab's API server.

```bash
for cnilab_policy in ClusterFirstWithHostNet ClusterFirst; do
  cnilab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: host-dns-$(printf %s "$cnilab_policy" | tr '[:upper:]' '[:lower:]')
spec:
  hostNetwork: true
  dnsPolicy: $cnilab_policy
  nodeSelector:
    kubernetes.io/hostname: ${CNILAB_WORKER:?run the Setup block first}
  containers:
  - name: busybox
    image: busybox:1.36
    command: ["sleep", "3600"]
EOF
done
cnilab wait --for=condition=Ready pod/host-dns-clusterfirstwithhostnet pod/host-dns-clusterfirst --timeout=180s
cnilab exec host-dns-clusterfirstwithhostnet -- grep nameserver /etc/resolv.conf
cnilab_ok cnilab exec host-dns-clusterfirstwithhostnet -- nslookup kubernetes.default.svc.cluster.local
cnilab exec host-dns-clusterfirst -- grep nameserver /etc/resolv.conf
(
  set -o pipefail
  resolver=$(cnilab get --raw "/api/v1/nodes/$CNILAB_WORKER/proxy/configz" |
    jq -er '.kubeletconfig.resolvConf | strings') || exit 1
  printf 'resolvConf: "%s"\n' "$resolver"
  if [[ -n $resolver ]]; then
    cnilab_node worker grep -E '^[[:space:]]*nameserver[[:space:]]+' "$resolver"
  fi
)
```

Expect two `created` lines and two `condition met` lines. `ClusterFirstWithHostNet` keeps cluster DNS on the host network. Look for `nameserver 10.96.0.10`, the `kubernetes` Service's ClusterIP `10.96.0.1` in the lookup result and a `PASS:` line.

On the host network, `ClusterFirst` falls back to `Default`. Compare that pod's `nameserver` lines just above `resolvConf` with the worker's lines below it. They should match in this lab. If the YAML omits the setting, the kubelet [defaults to `/etc/resolv.conf`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubelet/config/v1beta1/types.go#L515-L520). The command reads whichever path the kubelet reports.

An explicit `resolvConf: ""` [skips the file](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/network/dns/dns.go#L390-L410). In that case, expect loopback (`127.0.0.1` in this IPv4 lab) for the `ClusterFirst` pod and no worker file to compare. If the query fails or the response lacks the field, the command fails and the setting remains unknown.

<details>
<summary>Solution notes for Task 6</summary>

The lab's `nodeSelector` leaves placement to the scheduler. Both nginx pods request TCP port 80 through `hostPort` defaulting. Once the first reserves it, the scheduler excludes the worker for the second. The DNS comparison shows how `ClusterFirstWithHostNet` selects cluster DNS while `ClusterFirst` on the host network inherits the node resolver.

</details>

### Optional Timed Drills

These drills repeat the investigation moves at exam speed against the same lab cluster; Cleanup removes everything they create. Predict what each command should prove before you run it.

```bash
# Drill 1 (1 minute): name the plugin and its configuration file on the control plane
cnilab -n kube-system get daemonsets
cnilab_node cp ls /etc/cni/net.d/
```

```bash
# Drill 2 (1 minute): the Pod CIDR each node received and the Service range
cnilab get nodes -o custom-columns='NAME:.metadata.name,PODCIDRS:.spec.podCIDRs'
cnilab get servicecidrs
```

```bash
# Drill 3 (1 minute): the kube-proxy mode
cnilab_proxycfg=$(cnilab -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}') &&
  grep -E '^mode:' <<<"$cnilab_proxycfg"
```

```bash
# Drill 4 (2 minutes): a pod's network view, then delete it
cnilab run drill-net --image=busybox:1.36 --restart=Never -- sleep 3600
cnilab wait --for=condition=Ready pod/drill-net --timeout=120s
cnilab exec drill-net -- ip route
cnilab exec drill-net -- cat /etc/resolv.conf
cnilab delete pod drill-net --wait=true
```

Expected results: Drill 1 shows `kindnet` and `kube-proxy` and the file `10-kindnet.conflist`; Drill 2 shows two `/24` ranges and the ServiceCIDR `kubernetes` with `10.96.0.0/16`; Drill 3 prints `mode: iptables`; Drill 4 prints a default route through the first address of its node's Pod CIDR and `nameserver 10.96.0.10`, then a `pod "drill-net" deleted from cni-lab namespace` line.

```bash
# Challenge starter: complete without looking at the solution
# 1. Create a server pod on the control plane and a client pod on the worker
# 2. Record both pod IPs and their nodes
# 3. Prove client-to-server HTTP by pod IP, checking the exit status
# 4. Create a Service for the server and prove HTTP by its full DNS name
# 5. Name the installed CNI and its configuration file
# 6. Delete what you created
```

<details>
<summary>Challenge solution</summary>

```bash
cnilab run chal-server --image=nginx:1.30 --restart=Never \
  --overrides='{"apiVersion":"v1","spec":{"nodeSelector":{"kubernetes.io/hostname":"'"${CNILAB_CP:?run the Setup block first}"'"},"tolerations":[{"key":"node-role.kubernetes.io/control-plane","operator":"Exists","effect":"NoSchedule"}]}}'
cnilab run chal-client --image=busybox:1.36 --restart=Never \
  --overrides='{"apiVersion":"v1","spec":{"nodeSelector":{"kubernetes.io/hostname":"'"${CNILAB_WORKER:?run the Setup block first}"'"}}}' -- sleep 3600
cnilab wait --for=condition=Ready pod/chal-server pod/chal-client --timeout=180s
cnilab get pods -o wide

cnilab_chal_ip=$(cnilab get pod chal-server -o jsonpath='{.status.podIP}') &&
  cnilab_ok cnilab exec chal-client -- timeout 10 wget -q -O /dev/null "http://$cnilab_chal_ip/"

cnilab expose pod chal-server --port=80 --name=chal-svc
cnilab_retry cnilab exec chal-client -- timeout 10 wget -q -O /dev/null http://chal-svc.cni-lab.svc.cluster.local/

cnilab -n kube-system get daemonsets
cnilab_node worker ls /etc/cni/net.d/

cnilab delete service chal-svc
cnilab delete pod chal-server chal-client --wait=true
```

`--overrides` merges the JSON into the pod `kubectl run` generates, which here adds the node placement. `kubectl run` labels each pod `run=<name>`, and `kubectl expose pod` copies the server's `run=chal-server` label into the Service selector. Expect two `condition met` lines, a `PASS:` line for the pod IP and another for the Service name, the `kindnet` DaemonSet and `10-kindnet.conflist`, and `deleted` lines for the Service and both pods.

</details>

### Practice diagnosing pod networking

Practise diagnosing pod networking failures and evaluating host networking. For each case, choose the next check and explain what the evidence rules out.

#### Card A — A new pod has no IP and its sandbox event reports a missing runtime handler. Would you inspect IPAM first?

<details>
<summary>Reveal the failure layer and next action</summary>

**No.** Confirm the assigned node and read the complete `FailedCreatePodSandBox` message. Check the requested RuntimeClass and runtime configuration on that node. A missing runtime handler can prevent sandbox creation before network attachment.

</details>

#### Card B — A node process already listens on TCP port 80. No pod reserves it. Does declaring that port guarantee a host-networked nginx pod can listen there?

<details>
<summary>Reveal the failure layer and next action</summary>

**No.** The scheduler and kubelet compare declared pod ports. The independent listener has no pod reservation, so the pod can pass those checks and still encounter a bind conflict. Compare the node's listening addresses with nginx's configuration and read its startup logs before assigning a cause.

</details>

#### Card C — kube-proxy assigns Pod IPs.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** Pod address allocation belongs to the CNI plugin and its IPAM path, often from the node's `podCIDRs`; kube-proxy handles Service traffic. **Next action:** Inspect pod events, the node's CNI configuration, and IPAM evidence for the affected node.

</details>

#### Card D — A NetworkPolicy is enforced even when the installed CNI does not implement it.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** The API server stores the policy while the dataplane provides no enforcement. **Next action:** Identify the installed CNI, check whether it (or a controller beside it) enforces NetworkPolicy, and prove enforcement with a before-and-after traffic test before changing selectors.

</details>

**Success Criteria**:
- [ ] Identified the installed CNI from its DaemonSet and from the conflist the runtime loads on the node.
- [ ] Read the Pod CIDR, Service CIDR, and node Pod CIDRs from kubeadm's configuration, the controller manager's flags, the node objects, and the ServiceCIDR object without mixing their roles.
- [ ] Proved same-node and cross-node pod IP traffic with exit-status checks and found kindnet's route to the other node's Pod CIDR.
- [ ] Tested numeric ClusterIP HTTP, DNS lookup and short-name HTTP separately and read the client's resolver configuration.
- [ ] Read the kube-proxy mode from its ConfigMap and proved it from the iptables rule it programmed.
- [ ] Explained why `hostNetwork: true` changes the pod IP, port ownership, and the DNS policy a pod needs.

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise and drill object) and the run's private directory. The function refuses to run unless this session created the cluster and `CNILAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `CNILAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by its per-run name with the Docker provider (the same provider Setup used, whatever `KIND_EXPERIMENTAL_PROVIDER` your shell sets) and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, the kubeconfig, the kind configuration, and the now empty directory. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
cnilab_cleanup() {
  local clusters daemon recorded extra
  [[ ${CNILAB_CREATED:-} == true && -n ${CNILAB_CLUSTER:-} && -d ${CNILAB_DIR:-} && -n ${CNILAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $CNILAB_DIR =~ ^/tmp/cka-cnilab\.[[:alnum:]]{8}$ ||
    $CNILAB_CLUSTER != "cka-cnilab-$(printf %s "${CNILAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$CNILAB_DIR and $CNILAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$CNILAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$CNILAB_DOCKER_ID" ]]; then
    echo "The daemon record $CNILAB_DIR/docker-id is missing or differs from CNILAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run cnilab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$CNILAB_CLUSTER" --kubeconfig "$CNILAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $CNILAB_DIR until deletion of $CNILAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$CNILAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $CNILAB_CLUSTER; run cnilab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$CNILAB_DIR/cache" &&
    rm -f -- "$CNILAB_DIR/kubeconfig" "$CNILAB_DIR/kind-config.yaml" &&
    if ! extra=$(find "$CNILAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $CNILAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$CNILAB_DIR/docker-id" && rmdir -- "$CNILAB_DIR" || { printf '%s\n' "$recorded" > "$CNILAB_DIR/docker-id"; false; } || {
      echo "Could not empty $CNILAB_DIR; move your own files out of it, then run the Cleanup block again." >&2; return 1;
    }
  echo "Removed kind cluster $CNILAB_CLUSTER and $CNILAB_DIR."
  unset CNILAB_CREATED CNILAB_CLUSTER CNILAB_DIR CNILAB_DOCKER_ID CNILAB_CP CNILAB_WORKER cnilab_minor cnilab_kubeadm cnilab_kcm \
    cnilab_web_worker_ip cnilab_web_cp_ip cnilab_proxycfg cnilab_rules cnilab_worker_ip cnilab_name cnilab_policy cnilab_chal_ip
  unset -f cnilab cnilab_node cnilab_ok cnilab_retry
}
if ! cnilab_cleanup; then
  echo "cnilab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected result: kind prints `Deleting cluster "cka-cnilab-..."`, then the final line reads `Removed kind cluster cka-cnilab-<suffix> and /tmp/cka-cnilab.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If the function reports that it could not empty the directory, you saved other files there: move them out of the directory and run the Cleanup block again. The cluster is already gone by then, and kind reports success when it finds nothing to delete, so the second run only removes the empty directory and clears the run's variables; do not remove the directory by hand, because that leaves the variables set and the next Setup refuses to start. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$CNILAB_DIR/kubeconfig" "$CNILAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `CNILAB_DIR=...`, `CNILAB_CLUSTER=...` and `CNILAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/cka-cnilab.*` shows run directories, and each cluster name is `cka-cnilab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `CNILAB_DOCKER_ID=$(<"$CNILAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `CNILAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster through the run's own kubeconfig, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

---

## Learner check

Before moving on, confirm you can explain these points in your own words:

> CNI provides the pod side of the network model: the container runtime, not the kubelet, reads `/etc/cni/net.d`, runs the plugins in `/opt/cni/bin`, and gives each pod sandbox its interface and IP before any container starts.

> For a pod without an IP, check node assignment and the specific event message. For a running client, compare direct backend HTTP, numeric ClusterIP HTTP and DNS lookup. Explain what each result establishes.

> The API server stores NetworkPolicies whether or not the plugin enforces them, so only a before-and-after traffic test proves enforcement.

> A host-networked pod shares the node's address and ports, and it needs `dnsPolicy: ClusterFirstWithHostNet` to resolve cluster Service names.

---

## Sources

The original checks on 2026-12-02 covered Kubernetes 1.37, kind v0.33.0 and the plugin snapshot. The following diagnostic checks were revisited on 2026-12-31. <!-- exam-version-literal: historical 1.37 -->

- [Pod phases](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase), [sandbox creation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_sandbox.go#L41-L79) and [event recording](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_manager.go#L1729-L1753) explain pending pods and sandbox failures before CNI.
- [Debug Services by IP](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/#does-the-service-work-by-ip) separates the Service IP and port test from name lookup.
- [Calico IPAM 3.33](https://github.com/tigera/docs/blob/326af88c428c6291a20ada2c6c59bf699a87e0c9/calico_versioned_docs/version-3.33/networking/ipam/get-started-ip-addresses.mdx#L24-L48) explains pool allocation independent of Kubernetes node ranges. Compare the [kindnet configuration template](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/kindnetd/cmd/kindnetd/cni.go#L45-L107).
- [Direct node assignment](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/#nodename), [kubelet admission](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/lifecycle/predicate.go#L431-L445) and [the shared check](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/eventhandlers.go#L853-L889) show when [pod port reservations](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/nodeports/node_ports.go#L174-L187) are checked.
- [nftables family selection](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/nftables/supported.go#L33-L55) and [iptables save command selection](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/util/iptables/iptables.go#L355-L360) explain the IPv6 commands.
- [kubectl wait condition matching](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/wait/condition.go#L53-L84) shows why an absent condition cannot satisfy a wait for `False`.

The remaining references cover the network model, component behavior and lab versions.

- [CKA Curriculum v1.37 (CNCF)](https://github.com/cncf/curriculum/blob/b3c8508b9f6cd0bcfa76c2e4b7cc9b6a2f109bec/CKA_Curriculum_v1.37.pdf) — "Understand connectivity between Pods" under Services and Networking (20%) and "Understand extension interfaces (CNI, CSI, CRI, etc.)" under Cluster Architecture, Installation and Configuration (25%). <!-- exam-version-literal: example 1.37 -->
- [Services, Load Balancing, and Networking](https://kubernetes.io/docs/concepts/services-networking/) — the Kubernetes network model: a cluster-wide unique IP per pod, pod-to-pod communication without NAT, and node agents reaching the pods on their node.
- [Cluster Networking](https://kubernetes.io/docs/concepts/cluster-administration/networking/) — non-overlapping Pod, Service and node ranges assigned by the network plugin, the kube-apiserver, and the kubelet or cloud controller manager; the network model implemented by the container runtime through CNI plugins.
- [Network Plugins](https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/) — plugins compatible with CNI v0.4.0 or later and v1.0.0 recommended, the container runtime loading CNI plugins, the `cni-bin-dir` and `network-plugin` kubelet parameters removed in 1.24, the loopback requirement, and `hostPort` through the `portMappings` capability and the `portmap` plugin. <!-- exam-version-literal: historical 1.24 -->
- [CNI Specification](https://github.com/containernetworking/cni/blob/main/SPEC.md) and [libcni v1.2.0 release notes](https://github.com/containernetworking/cni/releases/tag/v1.2.0) — specification version 1.1.0; the `ADD`, `DEL`, `CHECK`, `STATUS`, `GC` and `VERSION` operations passed in `CNI_COMMAND`; best-effort `DEL`; `STATUS` and `GC` introduced with spec v1.1.0; `cniVersion` and `cniVersions` negotiation.
- [containerd CRI defaults](https://github.com/containerd/containerd/blob/main/internal/cri/config/config_unix.go) and [CRI-O configuration](https://github.com/cri-o/cri-o/blob/main/docs/crio.conf.5.md) — `/etc/cni/net.d` and `/opt/cni/bin` defaults, containerd loading one configuration file by default (`max_conf_num`), and CRI-O picking the first one found in `network_dir`.
- [Creating a cluster with kubeadm](https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/) — a Pod network add-on is required, CoreDNS will not start before one is installed, the Pod network must not overlap host networks, `--pod-network-cidr`, and one Pod network per cluster. [Troubleshooting kubeadm](https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/troubleshooting-kubeadm/) — CoreDNS stuck in `Pending` is expected until the network add-on is installed.
- [kubeadm configuration types, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/apis/kubeadm/v1beta4/doc.go), [kubeadm defaults](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/apis/kubeadm/v1beta4/defaults.go), [kubeadm config upload](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/uploadconfig/uploadconfig.go) and [kubeadm control plane manifests](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go) — `kubeadm.k8s.io/v1beta4` as the version kubeadm stores, `serviceSubnet` defaulting to `10.96.0.0/12`, and `--allocate-node-cidrs=true`, `--cluster-cidr` and `--service-cluster-ip-range` from `podSubnet` and `serviceSubnet`. [kubeadm kube-proxy component config, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/componentconfigs/kubeproxy.go) — `kubeproxy.config.k8s.io/v1alpha1`, `clusterCIDR` copied from `podSubnet`, `mode` set to `iptables` when empty, and the ipvs deprecation warning. [Node IPAM flags, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-controller-manager/app/options/nodeipamcontroller.go) — node CIDR mask sizes defaulting to 24 for IPv4 and 64 for IPv6. <!-- exam-version-literal: example 1.37 -->
- [Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/) — the Linux kube-proxy modes, "In Kubernetes 1.37, this is iptables, but a future version of Kubernetes will change the default to nftables", nftables mode requiring Linux kernel 5.13 or later, ipvs deprecated since v1.35 and disabled by default from v1.40 and removed in v1.43, ServiceCIDR objects and the default ServiceCIDR `kubernetes`. <!-- exam-version-literal: historical 1.35 1.37 1.40 1.43 -->
- [kube-proxy Linux startup, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go) — the default-mode warning naming 1.40, the `KubeProxyDefaultMode` Node event and the `Using iptables Proxier` log line. [iptables proxier, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go) — the `<namespace>/<service> cluster IP` rule comment in `KUBE-SERVICES`. [Feature gates, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) — `KubeProxyIPVS` deprecated and on by default, `NFTablesProxyMode` GA since 1.33. <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.33 1.40 -->
- [Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — kube-proxy warns when started without an explicit mode (#139957); kubeadm sets `mode` to iptables when none is given (#139777) and warns that ipvs is deprecated (#139067); the `KubeProxyIPVS` feature gate (#139397); kubeadm removed the `v1beta3` API, migratable with the v1.35 kubeadm. [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md) — ipvs mode deprecated (#134539) and nftables mode GA as of v1.33. [Kubernetes v1.26 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.26.md) — the userspace proxy mode no longer supported (#112133). <!-- exam-version-literal: historical 1.26 1.33 1.35 1.37 -->
- [Extend Service IP Ranges](https://kubernetes.io/docs/tasks/network/extend-service-ip-ranges/), [ServiceCIDR API reference](https://kubernetes.io/docs/reference/kubernetes-api/networking/service-cidr-v1/) and [networking.k8s.io/v1 types, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/networking/v1/types.go) — adding ServiceCIDR objects to extend Service ranges, and ServiceCIDR and IPAddress in `networking.k8s.io/v1` since 1.33. <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.33 -->
- [IPv4/IPv6 dual-stack](https://kubernetes.io/docs/concepts/services-networking/dual-stack/) — stable since v1.23, comma-separated `--cluster-cidr` and `--service-cluster-ip-range`, and the `/24` and `/64` node mask defaults. <!-- exam-version-literal: historical 1.23 -->
- [DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/) — `ClusterFirstWithHostNet`, `ClusterFirst` falling back to `Default` for host-networked pods, `Default` inheriting the node's resolver configuration, and the pod `resolv.conf` search list and `ndots:5`.
- [Pod defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go) — `hostPort` defaulted to `containerPort` for host-networked pods. [Scheduler NodePorts plugin, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/nodeports/node_ports.go) — `node(s) didn't have free ports for the requested pod ports`. [kubelet events, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/events/event.go) and [kubelet network readiness, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go) — the `FailedCreatePodSandBox` and `NetworkNotReady` event reasons, `container runtime network not ready`, and host-network pods starting while the network is not ready. <!-- exam-version-literal: example 1.37 -->
- [Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/) — enforcement requires a network plugin that supports it, and host-network pod and ICMP behaviour left to the implementation.
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest". [kind defaults, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/apis/config/v1alpha4/default.go) — Pod subnet `10.244.0.0/16`, Service subnet `10.96.0.0/16` and kube-proxy mode iptables. [kind kubeadm configuration, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeadm/config.go) — the `v1beta4` template for Kubernetes 1.36 and later with `podSubnet`, `serviceSubnet` and `mode`. [kind node roles, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/constants/constants.go) — the `control-plane` and `worker` role label values. [kind cluster creation, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/create.go) — node deletion after a failed step, ignored delete errors, and the kubeconfig export last. <!-- exam-version-literal: example 1.36 -->
- [kindnetd, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/kindnetd/cmd/kindnetd/main.go), [its CNI configuration](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/kindnetd/cmd/kindnetd/cni.go), [its routes](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/kindnetd/cmd/kindnetd/routes.go) and [its manifest](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_cni.go) — `/etc/cni/net.d/10-kindnet.conflist` with `cniVersion` `0.3.1`, `ptp`, `host-local` and `portmap`; routes to other nodes' Pod CIDRs through their InternalIP; the policy controller with `FailOpen` and `skipping network policies`; the `kindnet` DaemonSet labelled `app: kindnet`. [kind base image, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/Dockerfile) — the `host-local`, `loopback`, `ptp` and `portmap` binaries in `/opt/cni/bin`. [ptp plugin](https://github.com/containernetworking/plugins/blob/main/plugins/main/ptp/ptp.go) — a host route to each pod IP through its veth.
- [kind v0.24.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.24.0) — out-of-the-box network policy support through kube-network-policies.
- Landscape snapshot sources, checked 2026-12-02: [Flannel README](https://github.com/flannel-io/flannel/blob/master/README.md) and [Flannel backends](https://github.com/flannel-io/flannel/blob/master/Documentation/backends.md) (no native policy enforcement, `netpol.enabled`, VXLAN recommended, `host-gw`, WireGuard); [Calico README](https://github.com/projectcalico/calico/blob/master/README.md) (data planes, policy, WireGuard, BGP and VXLAN), [Calico for policy and flannel (Canal)](https://docs.tigera.io/calico/latest/getting-started/kubernetes/flannel/install-for-flannel) and [Calico eBPF data plane](https://docs.tigera.io/calico/latest/operations/ebpf/enabling-ebpf) (the operator disables kube-proxy); [Cilium README](https://github.com/cilium/cilium/blob/main/README.rst) (overlay or native routing, kube-proxy replacement, IPsec, WireGuard or ztunnel, identity-aware policy); [Amazon VPC CNI README](https://github.com/aws/amazon-vpc-cni-k8s/blob/master/README.md) (pod networking through Elastic Network Interfaces, NetworkPolicy since v1.14 through an eBPF node agent, new pods allowed until policies resolve); the archived [Weave Net repository](https://github.com/weaveworks/weave); and each project's GitHub releases page for the release named in the snapshot. <!-- exam-version-literal: example 1.14 -->

## Next Module

Continue to [Module 3.8: Cluster Networking Data Path](../module-3.8-cluster-networking-data-path/) to connect CNI behavior with packet flow, routing, NAT, and node-level forwarding.
