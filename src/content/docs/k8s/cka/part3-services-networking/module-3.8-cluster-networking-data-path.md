---
citations_verified: true
title: "Module 3.8: Cluster Networking Data Path"
slug: k8s/cka/part3-services-networking/module-3.8-cluster-networking-data-path
sidebar:
  order: 9
revision_pending: false
lab:
  id: cka-3.8-cluster-networking
  url: https://killercoda.com/kubedojo/scenario/cka-3.8-cluster-networking
  duration: "40 min"
  difficulty: advanced
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` - Core troubleshooting topic
>
> **Time to Complete**: 75-90 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation is excluded.
>
> **Prerequisites**: [Module 3.1 (Services)](../module-3.1-services/), [Module 3.6 (Network Policies)](../module-3.6-network-policies/), [Module 3.7 (CNI)](../module-3.7-cni/)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-12-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## Learning Outcomes

- **Trace** a request from a client pod through DNS, Service translation, conntrack, routing, and CNI delivery until it reaches a backend pod.
- **Differentiate** kube-proxy responsibilities from CNI responsibilities, then use that boundary to choose the correct diagnostic command instead of debugging the wrong layer.
- **Debug** cross-node and Service connectivity failures by comparing DNS results, EndpointSlices, the kube-proxy rules for the mode the node runs (iptables, nftables, or the deprecated IPVS), routes, tunnel interfaces, and packet captures.
- **Evaluate** overlay and native routing designs by explaining how encapsulation, MTU, routing complexity, source NAT, and policy enforcement change the data path.
- **Apply** the troubleshooting sequence to a failed Service request, using DNS, ClusterIP and direct endpoint tests to choose what to inspect next.

---

## Why This Module Matters

Hypothetical scenario: at 03:00, a platform engineer gets paged because checkout requests are timing out between two Kubernetes workloads that were healthy one hour earlier. The Deployments are running, the Service object still exists, CoreDNS is not crash-looping, and the application logs only show generic connection timeouts. Nothing in the first screen of `kubectl get pods` says whether the failure is DNS, kube-proxy, NetworkPolicy, conntrack, node routing, or a CNI tunnel problem.

That situation is exactly where Kubernetes networking changes from a set of definitions into an operational skill. A learner who only remembers that Services have ClusterIPs will keep trying random commands, while a learner who can follow the packet can divide the problem into smaller tests. The question becomes: did the name resolve, did the Service select endpoints, did the node rewrite the destination, did conntrack preserve the return path, and did the CNI deliver the packet across nodes?

This module teaches the data path as a sequence of decisions made by Linux and Kubernetes components. You will see the simple path first, then add Service load balancing, DNS, NodePort source NAT, hairpin flows, overlay encapsulation, and troubleshooting state. The goal is not to memorize every implementation detail of every CNI; the goal is to build a mental model strong enough to predict where evidence should appear when something breaks.

Hypothetical scenario: during a cluster migration, a team moves from native routed pod networking to an overlay CNI mode. Small health checks keep passing, readiness stays green, and short API calls work, but larger responses from one service to another stall until the client times out. The broken requests are not random; they are the ones large enough to exceed the real path MTU after encapsulation overhead is added, so the evidence sits below the application and below the Service abstraction.

In that scenario, the fix would not begin in DNS or in the Deployment manifest. The platform team would compare pod MTU, tunnel MTU, and underlay MTU, then verify the data path with packet captures and direct pod-to-pod tests before changing CNI settings. Kubernetes {{exam-version cka}} still depends on the same fundamental Linux packet path, so the practical skill is learning where each abstraction stops and where the next layer starts.

---

## Part 1: Build the Packet-Walk Mental Model

A Kubernetes Service hides backend pod churn behind one stable virtual IP, but the packet still travels through ordinary kernel machinery. The important first insight is that most packets are not handled by a long-running userspace proxy process. kube-proxy watches the Kubernetes API and programs rules, while the Linux networking stack applies those rules to packets as they move through the node.

Start with a client pod calling a ClusterIP Service. The client thinks it is connecting to the Service IP, but the backend pod receives a packet addressed to its own pod IP. That rewrite is destination NAT, usually called DNAT, and the connection-tracking table remembers enough state to make the reply look correct from the client side.

```ascii
+----------------------------------------------------------------------------+
|                  ClusterIP Packet Walk: client pod to backend pod           |
|                                                                            |
|  Node A                                      Node B                         |
|  +-------------------+                      +-------------------+           |
|  | Pod A             |                      | Pod B             |           |
|  | 10.244.1.5        |                      | 10.244.2.8        |           |
|  | curl 10.96.0.50   |                      | nginx :80         |           |
|  +---------+---------+                      +---------^---------+           |
|            |                                          |                     |
|            v                                          |                     |
|  +-------------------+                                |                     |
|  | veth pair         |                                |                     |
|  | pod netns to host |                                |                     |
|  +---------+---------+                                |                     |
|            |                                          |                     |
|            v                                          |                     |
|  +-------------------+    PREROUTING / Service rules  |                     |
|  | kube-proxy rules  |    10.96.0.50:80               |                     |
|  | in kernel tables  | -> 10.244.2.8:80               |                     |
|  +---------+---------+                                |                     |
|            |                                          |                     |
|            v                                          |                     |
|  +-------------------+    NAT mapping saved so the    |                     |
|  | conntrack         |    reply can be translated     |                     |
|  | flow state        |    back for the client         |                     |
|  +---------+---------+                                |                     |
|            |                                          |                     |
|            v                                          |                     |
|  +-------------------+    same node: local veth       |                     |
|  | route lookup      |    other node: CNI path        |                     |
|  +---------+---------+                                |                     |
|            | remote node                              |                     |
|            v                                          |                     |
|  +-------------------+        overlay or routed       |  +----------------+ |
|  | CNI delivery      +------------------------------->+  | CNI receive    | |
|  | tunnel or route   |                                |  | and decap      | |
|  +-------------------+                                |  +-------+--------+ |
|                                                       |          |          |
|                                                       +----------v----------+
|                                                                  v          |
|                                                        Backend pod receives |
|                                                        traffic on port 80   |
+----------------------------------------------------------------------------+
```

The packet leaves Pod A through a virtual Ethernet pair, usually called a veth pair, that connects the pod network namespace to the node network namespace. From there, the packet hits kernel hooks where kube-proxy-managed rules can match the destination Service IP. In iptables mode, this involves [chains such as `KUBE-SERVICES`, `KUBE-SVC-*`, and `KUBE-SEP-*`](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/); in nftables mode the same work happens in chains inside one nftables table named `kube-proxy`.

After the destination is rewritten to a backend pod IP, the node performs a normal route lookup. If the backend pod is local, the packet can be delivered through another veth pair on the same node. If the backend pod is remote, the CNI-provided data path decides whether to encapsulate the packet into a tunnel, forward it with native routing, or hand it to an eBPF program that performs equivalent forwarding work.

Conntrack is the piece that prevents the reply from surprising the client. Pod B replies to Pod A because Pod B saw Pod A as the source, not the Service IP. When the reply returns, conntrack recognizes it as part of the existing NATed flow and reverses the translation, so Pod A's socket still sees a response associated with the Service connection it opened.

**Pause and predict:** If Pod A connects to `10.96.0.50:80`, but Pod B sees the packet as destined for `10.244.2.8:80`, what would break if conntrack forgot the mapping before the reply returned? Write down whether the client would see a clean refusal, a timeout, or an unexpected source address before you read further.

<details>
<summary>Check your prediction</summary>

The most useful answer is that the symptom depends on exactly which state disappeared and how the stack handles the returning packet. In practice, stale or missing conntrack state often appears as a hang, a reset, or asymmetric traffic that makes one side believe the connection exists while the other cannot complete the flow. That is why conntrack belongs in the troubleshooting model rather than in a footnote.

</details>

Record the client symptom you expect, then compare that note with the backend view the next section describes. Keep the program that writes node rules separate from the kernel path that forwards each individual packet.

### 1.1 What kube-proxy Actually Does

Despite the name, kube-proxy does not sit in the middle of every Service packet as a userspace proxy on Linux. Its job is to [watch Services and EndpointSlices, then program the node so the kernel can translate virtual Service traffic to real backend pod traffic](https://kubernetes.io/docs/reference/networking/virtual-ips/). The packet path is fast because the data packet stays in kernel space, but the correctness of that path depends on kube-proxy keeping rules synchronized with the API.

When a Service has two ready backend pods, kube-proxy creates rules that can choose either backend. In iptables mode, the `KUBE-SVC-*` chain for the Service jumps to one `KUBE-SEP-*` chain per endpoint with `statistic` random-probability matches, and each `KUBE-SEP-*` chain DNATs to its endpoint. In nftables mode, the representation changes (a `numgen random` map instead of a list of probability rules), but the conceptual job remains the same: match the virtual Service destination, select an endpoint, rewrite the destination, and rely on conntrack for the return path.

> **kube-proxy snapshot — Kubernetes {{exam-version cka}}, checked 2026-12-02. Proxy modes move between releases; verify against [Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/) before relying on specifics.**
>
> - **`iptables` mode**: the default on Linux when no mode is set. Since 1.37, kube-proxy logs a warning and records a `KubeProxyDefaultMode` event on the Node when it starts without an explicit mode; the message names 1.40 as the release that switches the default to `nftables`. kubeadm 1.37 writes `mode: iptables` into its kube-proxy configuration when you do not choose one, and kind v0.33.0 defaults to `iptables` too. <!-- exam-version-literal: historical 1.37 1.40 -->
> - **`nftables` mode**: generally available since 1.33. kube-proxy keeps every rule in one table named `kube-proxy` (family `ip` for IPv4, `ip6` for IPv6) and names a Service's chains `service-<hash>-<namespace>/<service>/<protocol>/<port name>`. <!-- exam-version-literal: historical 1.33 -->
> - **`ipvs` mode**: deprecated since 1.35. In 1.37 it sits behind the `KubeProxyIPVS` feature gate, on by default and itself marked deprecated; the documented plan disables it by default from 1.40 and removes it in 1.43. <!-- exam-version-literal: historical 1.35 1.37 1.40 1.43 -->
> - **Endpoint source**: kube-proxy reads EndpointSlices. The v1 Endpoints API has been deprecated since 1.33; it is still served, and `kubectl get endpoints` prints `Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice` before its table. <!-- exam-version-literal: historical 1.33 -->
> - **UDP conntrack cleanup**: since 1.37, kube-proxy also removes stale conntrack entries when a UDP Service has no serving endpoints left, so a one-way UDP flow is not kept pointing at a deleted Pod IP. <!-- exam-version-literal: historical 1.37 -->

Find the mode from object state before you read rules, because each mode leaves its evidence in a different tool. On kubeadm and kind clusters the configuration lives in the `kube-proxy` ConfigMap; the kube-proxy log line `Using iptables Proxier` (or its nftables or ipvs equivalent) is only a hint, since a log can be rotated away or come from an earlier configuration.

```bash
# Which mode does this cluster configure? kubeadm and kind keep it in a ConfigMap.
kubectl -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep -E '^mode:'

# Is kube-proxy running on every node? A replacement data plane may remove it entirely.
kubectl -n kube-system get daemonset kube-proxy
kubectl -n kube-system get pods -l k8s-app=kube-proxy -o wide
```

The command output is most useful when you connect it back to the symptom. If pod-to-pod traffic works by direct pod IP but Service traffic fails, kube-proxy state becomes a prime suspect. If both direct pod IP and Service traffic fail, kube-proxy might still be healthy, and the failure may sit lower in the CNI, policy, node firewall, or routing path.

### 1.2 NodePort Adds Source-NAT Decisions

NodePort begins outside the cluster, so the first packet arrives at a node IP and a high port rather than at a pod or ClusterIP directly. kube-proxy rules match the NodePort, translate it toward a backend endpoint, and may also source-NAT the packet depending on the Service traffic policy. That source-NAT decision changes what the backend pod can see and how the reply returns.

```ascii
+----------------------------------------------------------------------------+
|                         NodePort Packet Walk                                |
|                                                                            |
|  External client                                                           |
|  +-------------------+                                                     |
|  | curl node:30080   |                                                     |
|  +---------+---------+                                                     |
|            |                                                               |
|            v                                                               |
|  +-------------------+       Node receives packet on node IP and NodePort   |
|  | node interface    |       before Kubernetes Service translation occurs   |
|  +---------+---------+                                                     |
|            |                                                               |
|            v                                                               |
|  +-------------------+       NodePort rule maps port to Service backend     |
|  | kube-proxy rules  |       and chooses one ready endpoint                 |
|  +---------+---------+                                                     |
|            |                                                               |
|            v                                                               |
|  +-------------------+       externalTrafficPolicy: Cluster SNATs           |
|  | source NAT choice |       externalTrafficPolicy: Local preserves source  |
|  +---------+---------+                                                     |
|            |                                                               |
|            v                                                               |
|  +-------------------+       packet now follows the ClusterIP-style path    |
|  | CNI or local veth |       toward the chosen backend pod                  |
|  +-------------------+                                                     |
+----------------------------------------------------------------------------+
```

With `externalTrafficPolicy: Cluster`, the default, Kubernetes can send the request to any ready endpoint in the cluster. kube-proxy [source-NATs that traffic](https://kubernetes.io/docs/tutorials/services/source-ip/), so the backend sees a node address as the source and the reply returns through the node that received the request. This is simple and highly available, but it hides the original client IP unless another layer preserves it through headers or proxy protocol.

With `externalTrafficPolicy: Local`, Kubernetes [preserves the original client IP by only sending traffic to endpoints on the node that received the packet](https://kubernetes.io/docs/reference/networking/virtual-ips/#external-traffic-policy). A node with no node-local endpoint for that Service drops the traffic rather than forwarding it elsewhere. For a LoadBalancer Service, kube-proxy also serves a health check on the Service's `healthCheckNodePort` that answers successfully only on nodes with a local endpoint, so a load balancer that uses it stops sending traffic to empty nodes.

`internalTrafficPolicy` applies to requests from Pods to the ClusterIP. The default, `Cluster`, considers endpoints across the cluster. `Local` restricts the choice to the client's node. In either scope, kube-proxy can fall back to serving, terminating endpoints when no ready endpoints remain. With `Local` and no usable local endpoint, the request fails even if remote Pods are healthy. `spec.trafficDistribution` expresses a softer preference. `PreferSameZone` and `PreferSameNode` have been GA since 1.35, the older `PreferClose` is deprecated in favour of `PreferSameZone`, and a `Local` traffic policy takes precedence. <!-- exam-version-literal: historical 1.35 -->

| NodePort choice | What the backend sees | Operational trade-off | When it is usually chosen |
|---|---|---|---|
| `externalTrafficPolicy: Cluster` (default) | A node address, because kube-proxy source-NATs the traffic | Any node can forward to any endpoint, but the client IP is hidden | General services that do not need client IP at the pod |
| `externalTrafficPolicy: Local` | The real external client IP | Nodes without a local endpoint drop the traffic, so load balancers must use the health check | Ingress controllers, audit-sensitive apps, and source-aware workloads |
| LoadBalancer using NodePort | Depends on traffic policy and provider behavior | Adds cloud health checks and provider routing rules | Managed clusters where external traffic enters through cloud infrastructure |
| HostNetwork listener | The pod uses the node network namespace | Bypasses normal pod isolation assumptions | Specialized agents and low-level networking components |

### 1.3 Hairpin Traffic Is a Loop Back Through the Node

Hairpin traffic happens when a pod sends traffic to a Service and kube-proxy selects that same pod as the backend. From the application's perspective, this looks like a pod calling its own stable Service name. From the network perspective, the packet must leave the pod namespace, be DNATed back to the pod's own IP, and then return through the same veth path into the same pod.

```ascii
+----------------------------------------------------------------------------+
|                              Hairpin Flow                                  |
|                                                                            |
|  +----------------------+                                                  |
|  | Pod A                |                                                  |
|  | app curls web-svc    |                                                  |
|  +----------+-----------+                                                  |
|             |                                                              |
|             v                                                              |
|  +----------------------+                                                  |
|  | node Service rules   |  Service chooses Pod A itself as the endpoint     |
|  +----------+-----------+  and masquerades the source                       |
|             |                                                              |
|             v                                                              |
|  +----------------------+                                                  |
|  | bridge or veth path  |  a bridge port must allow the frame to return     |
|  +----------+-----------+                                                  |
|             |                                                              |
|             v                                                              |
|  +----------------------+                                                  |
|  | Pod A receives the   |  successful loopback through the Service path      |
|  | request on app port  |                                                  |
|  +----------------------+                                                  |
+----------------------------------------------------------------------------+
```

Two things must go right. First, kube-proxy source-NATs the looped packet: in iptables mode every `KUBE-SEP-*` chain starts with a rule that matches `-s <endpoint IP>/32` and jumps to `KUBE-MARK-MASQ`, so the pod sees the request come from a node address instead of from itself, and its reply goes back through the node where conntrack can reverse both translations. Second, on CNIs that attach pods to a Linux bridge, the bridge must be allowed to send a frame back out of the port it arrived on. The [CNI bridge plugin](https://www.cni.dev/plugins/current/main/bridge/) exposes this as its `hairpinMode` option (default `false`), and the kubelet has its own `hairpinMode` setting (default `promiscuous-bridge`) that the [Debug Services guide](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/) walks through. CNIs that route each pod through its own veth, such as kind's kindnet with the `ptp` plugin, have no bridge port to configure.

Hairpin failures are confusing because the Service can work from other pods, and the application can work when called directly by pod IP. The broken case is specifically the loop where the selected endpoint is the caller. If your application calls itself through its Service name, a failing hairpin path can look like a Service outage even though most other clients are fine.

```bash
# Inspect the pod's network devices and routes from inside the pod.
kubectl exec <pod-name> -- ip link show
kubectl exec <pod-name> -- ip route

# On a node with a bridge-based CNI, read the hairpin flag of the pod's bridge port.
# The interface name depends on the CNI and runtime, so find it before reading.
cat /sys/class/net/<veth-name>/brport/hairpin_mode
```

You should not start a troubleshooting session by assuming hairpin is the problem. Use it as a targeted branch when the symptom is narrow: a pod cannot reach its own Service, but other pods can reach the same Service, and direct access to the pod's application port works. That pattern gives you enough evidence to inspect the masquerade rule, the bridge or veth setup, and the CNI and kubelet hairpin settings.

---

## Part 2: Separate CNI, kube-proxy, DNS, and Policy Responsibilities

The fastest way to lose time in Kubernetes networking is to blame the wrong layer. kube-proxy does not create pod interfaces, CoreDNS does not choose Service endpoints, and [the network plugin implements pod networking while kube-proxy, or a replacement the plugin may ship, implements Service virtual IPs](https://kubernetes.io/docs/concepts/services-networking/). Your first diagnostic move should be to identify which responsibility is implicated by the symptom.

```ascii
+----------------------------------------------------------------------------+
|                    Responsibility Boundaries in the Data Path               |
|                                                                            |
|  +----------------------------+      +----------------------------+         |
|  | CNI plugin                 |      | kube-proxy or replacement   |         |
|  |                            |      |                            |         |
|  | Creates pod network path   |      | Implements Service VIPs    |         |
|  | Assigns and routes pod IPs |      | Chooses Service endpoints  |         |
|  | Builds veth and tunnels    |      | Programs DNAT and NodePort |         |
|  | May enforce NetworkPolicy  |      | Handles session affinity   |         |
|  | May use BGP, VXLAN, eBPF   |      | May use iptables/nft/eBPF  |         |
|  +----------------------------+      +----------------------------+         |
|                                                                            |
|  +----------------------------+      +----------------------------+         |
|  | CoreDNS                    |      | NetworkPolicy controller    |         |
|  |                            |      | and CNI enforcement         |         |
|  | Answers Service names      |      | Allows or denies pod flows  |         |
|  | Uses Service for its own IP|      | Often enforced by the CNI   |         |
|  | Forwards external queries  |      | Does not create endpoints   |         |
|  +----------------------------+      +----------------------------+         |
+----------------------------------------------------------------------------+
```

A good diagnostic question is not "is networking broken?" but "which promise is broken?" Kubernetes promises that pods can communicate with pods without NAT, Services can route to ready endpoints, pods can resolve Service DNS records, and policies can restrict selected traffic. Those are related promises, but they are not the same promise, and each one points to different evidence.

| Symptom observed from a client pod | Direct next test | Layer most implicated if the test fails | Why that layer becomes suspicious |
|---|---|---|---|
| Service name does not resolve | `kubectl exec client -- nslookup service` | DNS or CoreDNS reachability | The client cannot even obtain the virtual Service IP |
| Service name resolves but the request fails | Test the numeric ClusterIP and Service port from the same client | Service or backend path | This probe bypasses the lookup |
| ClusterIP fails but one endpoint works | Compare all eligible addresses and ports in the EndpointSlice YAML | Other backends, traffic policy or Service translation | One success proves only that path |
| Endpoint fails across nodes | Test its IP and EndpointSlice port from both nodes | Listener, CNI, policy, route, MTU or firewall | Direct calls bypass Service translation |
| Same-node pod IP works but cross-node fails | Compare node placement and routes | CNI tunnel, BGP, firewall, or MTU | Local veth delivery works while inter-node delivery fails |
| DNS works but external names are slow | Inspect `/etc/resolv.conf` and query timing | resolver search behavior or CoreDNS upstreams | The network may work while name expansion causes latency |

### 2.1 Pod-to-Pod Traffic Is the CNI's Promise

The Kubernetes networking model [requires every pod to be able to reach every other pod without NAT](https://kubernetes.io/docs/concepts/services-networking/). Kubernetes itself does not configure that entire network. [The container runtime invokes the CNI plugin when a pod is created](https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/), and the plugin attaches interfaces, assigns addresses, installs routes, and prepares whatever node-level forwarding mechanism the implementation uses.

A direct pod-IP test is the cleanest way to ask whether the pod network itself works. If Pod A can reach Pod B by pod IP and port, the CNI has carried the flow far enough for the application to respond. If Pod A cannot reach Pod B by pod IP, debugging Service objects first usually wastes time because the failure is underneath the Service layer.

```bash
# Get backend pod IPs and node placement so you know whether the test crosses nodes.
kubectl get pods -o wide

# Use the endpoint's own port for direct HTTP.
kubectl exec <client-pod> -- wget -O- --timeout=5 http://<backend-pod-ip>:<endpoint-port>

# Use the Service port and bypass DNS for the comparison.
kubectl exec <client-pod> -- wget -O- --timeout=5 http://<cluster-ip>:<service-port>
```

You should also check whether NetworkPolicy is intentionally changing the answer. [A policy-capable CNI may drop the direct pod-IP test because policy denies the flow](https://kubernetes.io/docs/concepts/services-networking/network-policies/), not because routing is broken. The symptom still lives in the CNI and policy layer, but the fix is different from changing tunnels or node routes.

### 2.2 Service Traffic Is the kube-proxy Promise

For a Service with a virtual IP, first establish which destinations kube-proxy can use for the requested port. Then check whether the client's node has programmed them. A headless Service (`clusterIP: None`) has no virtual IP to test.

Read [EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/) first: they are what kube-proxy and cluster DNS read, and each endpoint carries `ready`, `serving` and `terminating` conditions. The legacy Endpoints view still answers, after a deprecation warning, but it hides terminating state and is not what the data path uses.

```bash
# In the Service namespace, read the selector, ports and traffic policy.
kubectl get svc <service-name> -o yaml

# Read every linked slice, including its ports and each address's conditions.
kubectl get endpointslice -l kubernetes.io/service-name=<service-name> -o yaml

# The deprecated v1 Endpoints view: still served, prints a warning first.
kubectl get endpoints <service-name>
```

The default EndpointSlice table lists addresses and can abbreviate the list. It omits conditions. If the expected addresses are missing, check who supplies them.

- **With a selector**, compare `spec.selector` with Pod labels in the Service namespace. Check the selected Pods' Ready conditions and whether any named `targetPort` resolves on each Pod.
- **Without a selector**, Kubernetes does not automatically create those slices. Check the operator or controller that maintains them, their namespace, the `kubernetes.io/service-name` label, addresses and ports. The backend may be outside the cluster.

Match the Service port by name and protocol to `ports[]` in each slice. Its numeric `port` applies to the addresses in that slice. A named `targetPort` can resolve to different numbers on different Pods, so keep each address paired with its own slice's port.

Now read `endpoints[].conditions`. For Pod endpoints the Kubernetes controller sets `serving` from Pod readiness and `terminating` when deletion starts. Normally `ready` means serving and not terminating. With `spec.publishNotReadyAddresses: true` the controller sets `ready: true` even for unready Pods. Check `serving`, Pod status and the listener before concluding that the application works.

kube-proxy prefers ready endpoints. If none are ready in the applicable set (cluster-wide for `Cluster`, on this node for `Local`), it can still use endpoints with **both** `serving: true` and `terminating: true`. For omitted conditions kube-proxy treats `ready` and `serving` as true and `terminating` as false. Only after checking all matching slices and that fallback can you conclude there is no eligible destination.

If endpoints are correct, move to node-level Service translation. On a kind cluster, each node is a container, so you can read its rules with `docker exec` after you look up this cluster's node names; on a real node, you need node shell access with privileges appropriate to the cluster. The command changes with kube-proxy mode, but the question stays the same: did this node receive and program Service state? kube-proxy writes the `<namespace>/<service>` name into its rule comments (iptables) and chain names (nftables), so search for that rather than for the bare Service name.

```bash
# kind: list this cluster's node containers, then read the NAT rules on one of them.
KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name <cluster-name>
docker exec <node-name> iptables-save -t nat | grep -F '<namespace>/<service-name>'

# On a node in iptables mode.
iptables-save -t nat | grep -F '<namespace>/<service-name>'

# On a node in nftables mode: every kube-proxy rule lives in one table.
nft list table ip kube-proxy | grep -F '<namespace>/<service-name>'

# On a legacy node still in the deprecated ipvs mode.
ipvsadm -Ln -t <cluster-ip>:<port>
```

### 2.3 Overlay and Native Routing Change the Failure Modes

Overlay networking wraps the original pod packet inside another packet so the existing underlay network only needs to route between node IPs. This is convenient because it avoids teaching the physical network about pod CIDRs, but encapsulation adds overhead and creates tunnel-specific firewall and MTU concerns. VXLAN, Geneve, and IP-in-IP differ in details, yet they share the same operational theme: a packet can be healthy before encapsulation and too large or blocked after encapsulation.

The overhead is fixed by the protocol, which makes the MTU arithmetic durable. [IP-in-IP adds a 20-byte outer IPv4 header and IPv4 VXLAN adds 50 bytes](https://docs.tigera.io/calico/latest/networking/configuring/mtu), so on a 1500-byte underlay the pod interface needs an MTU of at most 1480 for IP-in-IP or 1450 for VXLAN. If the pod MTU stays at 1500, full-size packets no longer fit once they are wrapped.

Native routing avoids the overlay wrapper by making the network route pod CIDRs directly. That can improve performance and simplify MTU behavior, but it requires the node network, cloud routes, host gateways, or BGP peers to know how to reach pod CIDRs. Native routing failures therefore often look like ordinary routing failures rather than tunnel failures.

| Routing design | What the node sends across the network | Strength | Common failure mode |
|---|---|---|---|
| VXLAN overlay | UDP-encapsulated packet between node IPs | Works over many existing networks | MTU mismatch or blocked tunnel traffic |
| Geneve overlay | UDP-encapsulated packet with extensible metadata | Flexible for advanced data planes | Same encapsulation and firewall concerns as other overlays |
| IP-in-IP overlay | Pod IP packet wrapped in an outer IP packet | Simple routing over node IP reachability | Protocol filtering or MTU overhead |
| Native routing with BGP | Plain pod IP packet routed by the network | Strong performance and no tunnel overhead | Missing routes or broken BGP peering |
| Host-gateway routing | Plain pod IP packet through node gateways | Simple in flat L2 environments | Fails when nodes are not on a compatible network |
| eBPF data path | Program-dependent forwarding and translation | Can replace multiple kernel rule systems | Requires implementation-specific tools and observability |

Do not treat CNI names as complete explanations: most plugins support several of the designs above, and the configured mode, not the product name, decides which failure modes are plausible. Product defaults move between releases, so they live in a dated snapshot rather than in the reasoning.

> **CNI data-path snapshot — as of 2026-12. This changes fast; verify against each project's documentation before relying on specifics.**
>
> | Plugin | Encapsulation options | Default and notes | Source |
> |---|---|---|---|
> | kindnet (kind's default) | None | The `ptp` CNI plugin gives each pod its own veth, and kindnet installs a route per node's pod subnet; enforces NetworkPolicy through kube-network-policies (see Module 3.6) | kind v0.33.0 source |
> | Calico | VXLAN, IP-in-IP, or none with BGP | Each mode can be `Always` or `CrossSubnet` (encapsulate only between subnets) | [Calico overlay docs](https://docs.tigera.io/calico/latest/networking/configuring/vxlan-ipip) |
> | Cilium | VXLAN (UDP 8472) or Geneve (UDP 6081), or native routing | Tunnel mode with VXLAN by default; can replace kube-proxy with eBPF | [Cilium routing docs](https://docs.cilium.io/en/stable/network/concepts/routing/), [kube-proxy replacement](https://docs.cilium.io/en/stable/network/kubernetes/kubeproxy-free/) |
> | Flannel | VXLAN, host-gw, WireGuard | VXLAN is the project's recommended backend; host-gw needs nodes on one layer-2 network | [Flannel backends](https://github.com/flannel-io/flannel/blob/master/Documentation/backends.md) |

Always inspect the actual configured mode before deciding which failure mode is plausible. List DaemonSets rather than guessing a plugin name, then look at the node's interfaces and routes.

```bash
# Which network plugin and proxy agents run on the nodes?
kubectl get daemonsets -n kube-system -o wide

# Inspect common tunnel interfaces on a node when your CNI uses overlays.
ip -d link show | grep -E "vxlan|geneve|ipip|flannel|cilium|tunl"

# Inspect pod and node routes when native routing or host-gateway behavior is expected.
ip route
```

> **Stop and decide**: A backend Service fails only when the client pod and backend pod are on different nodes. The same Service works when both pods land on the same node. Which layer should you investigate first, and what evidence would distinguish an MTU problem from a blocked tunnel or missing route?

The key is that same-node success proves the application, readiness, and local veth delivery can work. Cross-node failure moves suspicion to the inter-node path: encapsulation, native routes, cloud security rules, node firewall rules, or policy that differs by node placement. MTU problems often affect larger packets more than tiny probes, while blocked tunnel traffic or missing routes usually break even small cross-node requests.

---

## Part 3: DNS Is a Service Client Too

DNS in Kubernetes feels separate because users type names, but the DNS path is itself a Service path. A pod sends a DNS packet to the cluster DNS Service IP (the `kube-dns` Service in `kube-system`, whose pods carry the label `k8s-app=kube-dns`), kube-proxy or its replacement translates that packet to a CoreDNS endpoint, and CoreDNS returns a record. If the cluster Service data path is broken, DNS can fail even when CoreDNS pods are running.

```ascii
+----------------------------------------------------------------------------+
|                         DNS Resolution Path                                |
|                                                                            |
|  +----------------------+                                                  |
|  | Client pod           |                                                  |
|  | curl http://web-svc  |                                                  |
|  +----------+-----------+                                                  |
|             |                                                              |
|             v                                                              |
|  +----------------------+                                                  |
|  | /etc/resolv.conf     |  nameserver points at the kube-dns ClusterIP      |
|  | search domains       |  search list expands short names                  |
|  | options ndots:5      |  resolver decides query order                     |
|  +----------+-----------+                                                  |
|             |                                                              |
|             v                                                              |
|  +----------------------+                                                  |
|  | DNS packet to        |  UDP or TCP port 53 toward the Service IP         |
|  | kube-dns ClusterIP   |                                                  |
|  +----------+-----------+                                                  |
|             |                                                              |
|             v                                                              |
|  +----------------------+                                                  |
|  | Service translation  |  kube-proxy chooses a CoreDNS backend pod         |
|  +----------+-----------+                                                  |
|             |                                                              |
|             v                                                              |
|  +----------------------+                                                  |
|  | CoreDNS pod          |  kubernetes plugin answers Service records        |
|  | returns A or AAAA    |  forward plugin handles external names            |
|  +----------+-----------+                                                  |
|             |                                                              |
|             v                                                              |
|  Client connects to the returned Service IP, then Part 1 begins again       |
+----------------------------------------------------------------------------+
```

The most important DNS troubleshooting split is between "the name did not resolve" and "the name resolved but the connection failed." If `nslookup trace-svc` returns the correct ClusterIP, DNS has done its job for that name. A later `curl` failure must be tested through Service endpoints, kube-proxy translation, policy, CNI routing, or the application.

```bash
# Inspect the resolver configuration as the pod actually sees it.
kubectl exec <client-pod> -- cat /etc/resolv.conf

# Resolve a short Service name from inside the pod.
kubectl exec <client-pod> -- nslookup <service-name>

# Resolve the fully qualified Service name to remove namespace ambiguity.
kubectl exec <client-pod> -- nslookup <service-name>.<namespace>.svc.cluster.local

# Check the DNS Service, its endpoints, and the CoreDNS pods if resolution itself fails.
kubectl get svc -n kube-system kube-dns
kubectl get endpointslice -n kube-system -l kubernetes.io/service-name=kube-dns -o yaml
kubectl get pods -n kube-system -l k8s-app=kube-dns -o wide
kubectl logs -n kube-system -l k8s-app=kube-dns --tail=60
```

### 3.1 Search Domains and ndots Can Create Latency

Kubernetes pods using the default `ClusterFirst` DNS policy [receive a search list and `ndots:5`](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/): the search line starts with `<namespace>.svc.cluster.local svc.cluster.local cluster.local`, and a name with fewer than five dots is tried through those search domains before the absolute name is queried. This is helpful for short in-cluster names such as `web`, but it can hurt workloads that mostly call external domains. A name like `api.example.com` may generate several failed cluster-local queries before the real absolute query succeeds.

```bash
# Observe resolver configuration inside a pod.
kubectl exec <client-pod> -- cat /etc/resolv.conf

# Compare an external name without and with a trailing dot.
kubectl exec <client-pod> -- nslookup api.example.com
kubectl exec <client-pod> -- nslookup api.example.com.
```

[A trailing dot tells the resolver that the name is absolute](https://www.rfc-editor.org/rfc/rfc1034), so it should not be expanded through the search list. For application configuration that repeatedly calls external services, a trailing dot or a lower `ndots` value can remove avoidable DNS work. The right choice depends on whether the workload primarily calls cluster-local Services, external names, or both.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: dns-optimized-client
spec:
  dnsConfig:
    options:
    - name: ndots
      value: "2"
  containers:
  - name: client
    image: busybox:1.36
    command:
    - sleep
    - "3600"
```

| DNS symptom | Evidence to collect | Likely cause | Next action |
|---|---|---|---|
| All Service names fail | `nslookup kubernetes.default` fails | CoreDNS unavailable or DNS Service path broken | Check CoreDNS pods, the kube-dns Service and its EndpointSlice, and kube-proxy rules |
| External names fail but Service names work | Cluster-local lookup succeeds, external lookup fails | CoreDNS upstream forwarding or node DNS issue | Inspect the CoreDNS ConfigMap and upstream reachability |
| Short external names are slow | Multiple search-domain attempts appear before success | `ndots` and search expansion overhead | Use trailing dots or tune `dnsConfig` for that workload |
| Cross-namespace Service name fails | FQDN works but short name does not | Namespace search list mismatch | Use `service.namespace.svc.cluster.local` |
| DNS succeeds but curl fails | `nslookup` returns expected ClusterIP | Service, policy, CNI, or app issue | Move to endpoint and data-path checks |
| Intermittent DNS timeouts | CoreDNS logs show delays or timeouts | overload, policy, or upstream instability | Check CoreDNS resources, policies, and upstream DNS |

### 3.2 DNS Depends on NetworkPolicy Too

CoreDNS is just another set of pods behind a Service, so policies can block DNS traffic if they select clients too broadly. A default-deny egress policy that forgets to allow UDP and TCP port 53 to the CoreDNS pods can make applications appear broken even though their Service and pod network paths are otherwise healthy. Write that allow rule against the CoreDNS pods (a `namespaceSelector` on `kubernetes.io/metadata.name: kube-system` plus a `podSelector` on `k8s-app: kube-dns`) rather than against the kube-dns ClusterIP: the NetworkPolicy API does not define whether policy sees a packet before or after Service translation, and kind's kindnet, for one, checks it after kube-proxy has rewritten the destination to a pod IP. This is why DNS checks belong at the top of the troubleshooting model.

When DNS is blocked by policy, direct pod-IP tests may still work if the policy allows those flows or if the test bypasses the denied DNS step. That can mislead teams into saying "networking works" while applications still fail because they use names. Always separate name resolution from transport connectivity when policy is involved.

```bash
# Look for policies in both the client namespace and kube-system.
kubectl get networkpolicy -A

# Test DNS and direct connectivity separately.
kubectl exec <client-pod> -- nslookup kubernetes.default
kubectl exec <client-pod> -- wget -O- --timeout=5 http://<backend-pod-ip>:<endpoint-port>
```

---

## Part 4: A Troubleshooting Mental Model You Can Apply

A useful troubleshooting model must reduce guessing, not add ceremony. The model in this module starts at the name, moves to the Service, then moves to direct endpoint reachability, and finally inspects node-level state when the simple tests isolate the failing layer. You should be able to stop early when evidence identifies the problem, and you should be able to go deeper when the symptom remains ambiguous.

```ascii
+----------------------------------------------------------------------------+
|                  Three-Layer Diagnosis for Service Failures                |
|                                                                            |
|  Symptom: client pod cannot reach a Service by name                         |
|            |                                                               |
|            v                                                               |
|  +-------------------------------+                                         |
|  | Layer 1: DNS                  |                                         |
|  | Does the name resolve?        |                                         |
|  | nslookup service.namespace    |                                         |
|  +-----------+-------------------+                                         |
|      no      | yes                                                         |
|      v       v                                                             |
|  Check CoreDNS, resolver,        +-------------------------------------+   |
|  DNS policy, and kube-dns        | Layer 2: Service selection          |   |
|  Service translation             | Eligible endpoints for this port?   |   |
|                                  | EndpointSlices                      |   |
|                                  +-----------+-------------------------+   |
|                                      no      | yes                         |
|                                      v       v                             |
|                         Check selector or   +--------------------------+   |
|                         slice producer,     | Layer 3: Endpoint reach  |   |
|                         ports, conditions   | Can client reach each IP?|   |
|                                             | curl endpoint IP and port|   |
|                                             +-----------+--------------+   |
|                                                 no      | yes              |
|                                                 v       v                  |
|                                      Listener, policy,   If VIP fails,     |
|                                      CNI, route, MTU,    check translation,|
|                                      node firewall       policy, conntrack |
+----------------------------------------------------------------------------+
```

Even when the lookup fails, you can get the ClusterIP from the API and test it separately. If the numeric request works, investigate the resolver and DNS path. If it also fails, check endpoint eligibility as in Part 2.2 before inspecting node state.

This approach also protects you from exam-time command thrashing. On the CKA, you rarely have unlimited time to inspect every layer. A short sequence of discriminating tests is better than a long list of commands, because each result tells you what to do next and what to ignore.

### 4.1 The Minimum Useful Command Sequence

Run `kubectl` from your shell with the client's namespace selected. Substitute the Service namespace where shown. Use the same client Pod throughout, with `nslookup` and `wget` installed. The last three commands run on its node.

```bash
# Layer 1: Does the client resolve the intended Service name?
kubectl exec <client-pod> -- nslookup <service-name>.<namespace>.svc.cluster.local

# Layer 2: Compare the answer with spec.clusterIP and test the Service port.
kubectl get svc <service-name> -n <namespace> -o yaml
kubectl exec <client-pod> -- wget -O- --timeout=5 http://<cluster-ip>:<service-port>
kubectl get endpointslice -n <namespace> -l kubernetes.io/service-name=<service-name> -o yaml

# Layer 3: Repeat for each eligible address and its matching slice port.
kubectl exec <client-pod> -- wget -O- --timeout=5 http://<endpoint-ip>:<endpoint-port>

# Node state: only after the layer tests justify it, in the tool for the node's proxy mode.
iptables-save -t nat | grep -F '<namespace>/<service-name>'   # iptables mode
nft list table ip kube-proxy | grep -F '<namespace>/<service-name>'   # nftables mode
conntrack -L -p tcp -d <service-cluster-ip>
```

These HTTP examples assume IPv4 and a server that accepts either Host header. If all eligible endpoints work but the numeric Service request fails, check traffic policy, translation and connection state. For a failed direct test, check the listener and NetworkPolicy first. If only remote endpoints fail, compare CNI health, routes, tunnels and node firewalls.

### 4.2 Worked Example: Checkout Cannot Reach Inventory

A worked example makes the mental model concrete before you solve a similar problem yourself. Hypothetical scenario: a production namespace called `shop` has a `checkout` client and an `inventory` backend. Developers report that `checkout` times out when calling `http://inventory:8080`, but only after a rollout that changed readiness probes and added a NetworkPolicy.

Use the same `checkout` Pod for every request. In this example it has `nslookup` and `curl`, and the HTTP server accepts requests by IP.

```bash
# Step 1: Test name resolution from the failing client context.
kubectl exec -n shop checkout -- nslookup inventory
kubectl get svc -n shop inventory -o yaml
```

Suppose the answer matches `spec.clusterIP`, `10.96.88.20`. The Service exposes TCP port `8080` named `http`, targets the named port `web` and selects `app=inventory`. It uses the default cluster-wide internal policy and does not publish unready addresses.

```bash
# Step 2: Bypass DNS and inspect the destinations even if curl times out.
kubectl exec -n shop checkout -- curl -sS -i --max-time 5 http://10.96.88.20:8080
kubectl get endpointslice -n shop -l kubernetes.io/service-name=inventory -o yaml
kubectl get pods -n shop -l app=inventory -o wide
```

Suppose the numeric request fails and both Pods show `Running` with `0/1 READY`. Both addresses appear, but every endpoint has `ready: false`, `serving: false` and `terminating: false`. Neither qualifies for fallback. Investigate why the Pods are unready before changing node rules.

```bash
# Step 3: Confirm why the pods are not ready endpoints.
kubectl describe pod -n shop -l app=inventory --show-events=true
kubectl logs -n shop -l app=inventory --tail=80
```

Now suppose the numeric request times out while both endpoints are ready. During the rollout, `web` resolves to `80` on one Pod and `8000` on the other. The two slices list `http/TCP` with those respective port numbers. Test both pairs.

```bash
# Step 4: Bypass Service translation.
kubectl exec -n shop checkout -- curl -sS -i --max-time 5 http://10.244.3.22:80
kubectl exec -n shop checkout -- curl -sS -i --max-time 5 http://10.244.3.23:8000
```

If direct pod-IP access fails, inspect NetworkPolicy before assuming routing is broken, because the rollout added policy. A default-deny ingress policy selecting `inventory` may allow traffic from an old label such as `role=frontend`, while the `checkout` pods now use `app=checkout` and no longer match the allow rule. That is a data-path failure, but the fix is policy alignment rather than CNI repair.

```bash
# Step 5: Inspect policies that select either side of the flow.
kubectl get networkpolicy -n shop
kubectl describe networkpolicy -n shop
kubectl get pods -n shop --show-labels
```

If only `10.244.3.23:8000` fails, check that Pod's listener and the policy for port `8000`. A Service request can reach either backend. If both direct calls return HTTP 200 while `10.96.88.20:8080` keeps timing out, compare the node's programmed destinations with both slice entries.

```bash
# Step 6: Inspect translation and connection state on the client node (iptables mode).
iptables-save -t nat | grep -F 'shop/inventory'
conntrack -L -p tcp -d 10.96.88.20
```

This example demonstrates the habit you should copy in the exercise. Each command answers one question and narrows the branch. The method works because it respects the packet path: name resolution, Service selection, Service translation, endpoint reachability, policy, and node state are related but separable.

> **What would happen if** the `inventory` Service selected the right pods, but its `targetPort` pointed to `9090` while the application listened on `8080`? Decide whether DNS, EndpointSlices, direct pod-IP access to `8080`, and Service access to `8080` would each succeed or fail.

DNS can succeed and readiness can pass on a different port. A direct request to `8080` reaches the listener, but the slice advertises `9090`. Test the Pod at `9090` too. If nothing listens there, that failure explains why the Service request fails even when translation works exactly as configured.

### 4.3 Conntrack Is Hidden State, Not Magic

Conntrack records flow state so NAT can be reversed correctly and packets can be recognized as part of an existing connection. That state is essential, but it can create confusing failures during backend churn, policy changes, or node pressure. New connections may work while old connections hang because they are attached to different conntrack entries.

A conntrack entry shows both halves of a NATed flow. The original direction keeps the address the client used (`dst=<ClusterIP>`), and the reply direction names the endpoint that really answers (`src=<pod IP>`), which is the clearest single proof that DNAT happened. kube-proxy cleans up some stale state itself, notably UDP entries for endpoints that disappeared, but TCP flows that are already established keep their mapping until they close or time out.

```bash
# Count current conntrack entries on a node.
conntrack -C

# Inspect entries for a specific Service IP when debugging NAT behavior.
conntrack -L -p tcp -d <service-cluster-ip>

# Delete only targeted stale entries when you understand the impact.
conntrack -D -p tcp -d <service-cluster-ip> --dport <service-port>
```

Be careful with broad conntrack deletion in production. Clearing too much state can break active connections for unrelated workloads and create a new incident while you are trying to solve the old one. In a learning environment, targeted deletion is useful because it shows how Service NAT depends on state, but in production it should be paired with incident context and change control.

### 4.4 Packet Captures Confirm the Story

Packet captures are not the first command you run, but they are excellent when layer tests disagree or when you need proof. A capture can show whether the SYN leaves the client pod, whether the node rewrites the destination, whether a packet crosses a tunnel, and whether a reply returns. The trick is to capture at a point that matches your question.

If you capture only inside the client pod, you see what the application sees before Service DNAT. If you capture in the node's network namespace with `-i any`, you can see the same connection twice: on the client's veth, addressed to the ClusterIP, and on the backend's veth, addressed to the pod IP after DNAT. If you capture on a tunnel interface, you can test whether traffic enters the overlay path. None of these views is universally best; each answers a different question.

`tcpdump` needs the `NET_RAW` capability to open its capture socket, and a minimal application image rarely ships it. On the exam or in an incident, [`kubectl debug`](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/) with `--profile=netadmin` adds `NET_ADMIN` and `NET_RAW` to a debug container: as an ephemeral container next to a pod (`--target`) it shares that pod's network namespace, and against `node/<node-name>` it runs in the node's host namespaces, which is where the before-and-after-DNAT view lives.

For a two-port example, suppose only the `10.244.3.22:80` backend remains, on the same node as `checkout`, with no source NAT. Substitute the client node and Pod IP from `kubectl get pod -n shop checkout -o wide`. Include every possible backend port in the filter if more remain.

```bash
# Terminal 1: start on the client node (example node worker-1, client 10.244.1.5).
kubectl debug node/worker-1 -it --profile=netadmin --image=nicolaka/netshoot:v0.17 \
  -- tcpdump -i any -nn 'host 10.244.1.5 and tcp and (port 8080 or port 80)'
```

Wait for `listening on`, then make a fresh request in **terminal 2**.

```bash
kubectl exec -n shop checkout -- curl -sS -i --max-time 5 http://10.96.88.20:8080
```

Look for the same client source port on SYNs to `10.96.88.20:8080` and `10.244.3.22:80`. Filtering only on `8080` hides the translated SYN. Stop with Ctrl+C. For a separate DNS test, start a new capture with `'host 10.244.1.5 and port 53'`, wait for the same signal, then repeat the `nslookup` from Step 1.

A capture is strongest when paired with a prediction. Before starting tcpdump, write down what you expect to see if DNS is broken, if Service DNAT is broken, if policy drops the endpoint flow, or if the backend application is not listening. Then compare the capture to your prediction. That habit turns tcpdump from a wall of packets into evidence. `kubectl debug node/` leaves its pod behind when you exit, so delete the `node-debugger-...` pod afterwards.

---

## Part 5: Cross-Node Failures, MTU, and Source Identity

Cross-node failures deserve their own section because they often pass basic same-node tests. Kubernetes scheduling can hide these failures until a rollout moves pods onto different nodes. A Service may appear flaky only because some client-backend pairs are local and others cross the node network.

The first cross-node question is whether the failure is size-dependent. If tiny requests work and larger responses hang, suspect MTU before suspecting random application behavior. Encapsulation consumes bytes for outer headers, so the pod interface MTU must account for the smaller effective path. If the packet cannot be fragmented or fragmentation is blocked, large packets can disappear in ways that look like timeouts.

```bash
# Check pod interface MTU from inside a pod.
kubectl exec <pod-name> -- ip link show eth0

# Check node interfaces and tunnel devices, with their MTU.
ip -d link show | grep -E "mtu|vxlan|geneve|ipip|tunl|flannel|cilium"
```

The second question is whether the underlay network permits the CNI traffic. Overlay modes need node-to-node traffic for the encapsulation protocol (for example UDP 8472 for VXLAN on Linux in several plugins, or IP protocol 4 for IP-in-IP), while native routing needs the network to know pod CIDR routes. Cloud security groups, node firewalls, host firewalls, and physical network ACLs can all break an otherwise correct Kubernetes configuration.

The third question is which address the policy sees. An ingress `ipBlock` of `203.0.113.0/24` matches a client at `203.0.113.7` if the policy sees that source. If source NAT happens first and policy sees a node or load balancer address outside the CIDR, that rule no longer matches. Kubernetes leaves the order of address rewriting and policy enforcement unspecified. Check your plugin's documentation and flow logs at the enforcement point. A backend log alone cannot tell you which address the policy evaluated.

| Cross-node clue | Most useful next check | Why it matters | Common repair direction |
|---|---|---|---|
| Same-node works, cross-node fails | Compare pod node placement with `kubectl get pods -o wide` | Confirms the node boundary is the variable | Inspect CNI health, routes, firewalls, and tunnels |
| Small responses work, large responses fail | Compare MTU on pod and tunnel interfaces | Encapsulation can reduce usable packet size | Tune CNI MTU and restart networking agents safely |
| NodePort backend sees node IP | Inspect `externalTrafficPolicy` | SNAT is expected behavior under `Cluster` | Use `Local` only when endpoint placement supports it |
| Only one node fails Service traffic | Inspect kube-proxy and CNI agent on that node | Node-local rule programming may be stale | Restart or repair the affected node agent after diagnosis |
| Direct pod IP fails only one way | Capture both directions and inspect policy | Asymmetric policy or routes can break replies | Fix return path, policy selection, or route advertisement |
| DNS times out only on some nodes | Check CoreDNS endpoint placement and node path | DNS is also a Service flow | Compare kube-dns Service translation and pod reachability |

You should now have a complete enough model to troubleshoot without memorizing every plugin implementation. Start by proving where the packet path stops matching expectation. Then choose the tool that sees that part of the path, whether it is `nslookup`, EndpointSlices, kube-proxy rules, `conntrack`, routes, interface MTU, CNI-specific status commands, or packet captures.

---

## Patterns & Anti-Patterns

Record what each test establishes. DNS gives you an address. EndpointSlices describe possible destinations. kube-proxy or its replacement programs Service translation, and the CNI provides Pod connectivity. A successful lookup and a populated slice still leave the packet path untested.

The second useful pattern is to compare two paths that differ by exactly one layer. A Service call and a direct endpoint-pod call differ mainly by Service translation; a same-node direct pod call and a cross-node direct pod call differ mainly by the inter-node CNI path; a short external DNS query and the same name with a trailing dot differ by resolver search expansion. This kind of paired comparison is how experienced engineers turn a vague timeout into a specific next command.

| Pattern | When to use it | Why it works | Scaling consideration |
|---|---|---|---|
| Layered packet walk | Any Service or pod connectivity incident | It separates DNS, Service selection, translation, policy, CNI, and application behavior | Standardize the sequence in runbooks so teams collect comparable evidence |
| Paired path comparison | Symptoms differ by node placement, name form, or Service versus pod IP | It isolates the one layer that changed between tests | Record pod IPs, node names, and endpoint readiness so comparisons are reproducible |
| Endpoint-first Service debugging | A Service exists but traffic fails | It proves whether kube-proxy has real backends to translate toward | Read EndpointSlices, the API kube-proxy itself reads, rather than the deprecated Endpoints view |
| Targeted node-state inspection | Evidence points to one node or one Service VIP | It avoids broad packet captures and broad conntrack deletion | Scope inspection to one node, one Service IP, and one port before changing state |

Anti-patterns usually come from treating "networking" as one large component. Restarting every networking pod may briefly hide the symptom, but it destroys evidence and can create a wider outage. A better response is to use the smallest test that can disprove a hypothesis, then move one layer deeper only when the previous layer behaves as expected.

| Anti-pattern | What goes wrong | Better alternative |
|---|---|---|
| Restarting CoreDNS whenever a Service name fails | DNS may be healthy while kube-dns Service translation, egress policy, or the backend Service path is broken | Test `nslookup`, the kube-dns EndpointSlice, and DNS egress policy separately before restarting anything |
| Treating direct pod-IP failure as a kube-proxy bug | kube-proxy is not responsible for creating pod interfaces or inter-node pod routing | Debug CNI health, NetworkPolicy, routes, MTU, and node firewalls when direct endpoint reachability fails |
| Clearing all conntrack entries to "unstick" a Service | Active unrelated flows can be interrupted, and the original cause remains unknown | Inspect targeted entries for the Service IP and delete only scoped entries in controlled situations |
| Assuming overlay and native routed clusters fail the same way | Encapsulation, MTU, firewall rules, route distribution, and observability tools differ | Evaluate the configured CNI mode before choosing MTU, route, or tunnel checks |
| Reading iptables rules on a node that runs nftables mode | `iptables-save` shows nothing for the Service, which looks like missing programming | Read the mode from the kube-proxy ConfigMap first, then use the matching tool |

## Decision Framework

Use this framework when a client pod cannot reach a backend by Service name. Read it from top to bottom and stop as soon as the evidence identifies a layer. If a later command seems tempting, ask whether the earlier layer has already been proven healthy; that habit keeps the workflow fast during an exam and defensible during an incident.

```ascii
+----------------------------------------------------------------------------+
|                    Service Connectivity Decision Framework                  |
|                                                                            |
|  1. Resolve name from client pod                                            |
|     fails -> inspect resolver config, DNS policy, kube-dns Service, CoreDNS |
|     works -> record the returned ClusterIP and continue                     |
|                                                                            |
|  2. Inspect Service and EndpointSlices                                      |
|     none eligible -> check selector or slice producer, ports, conditions    |
|     eligible -> test ClusterIP:Service port and each IP:slice port          |
|                                                                            |
|  3. Compare numeric Service and endpoint requests                           |
|     endpoint fails -> check its listener, policy, routes and node path      |
|     only VIP fails -> inspect traffic policy and translation on client node |
|                                                                            |
|  4. Add node context only after the layer tests justify it                  |
|     one node bad -> inspect that node's agent, rules, routes, conntrack     |
|     cross-node bad -> inspect tunnel, BGP, firewall, or MTU evidence        |
+----------------------------------------------------------------------------+
```

| Decision point | Evidence that moves you forward | Most likely next tool | What not to do yet |
|---|---|---|---|
| DNS resolution fails | The client cannot obtain the expected ClusterIP | `kubectl exec client -- nslookup kubernetes.default`, CoreDNS logs, DNS policy review | Do not inspect application logs as the primary path evidence |
| No eligible endpoints | All slices checked for matching ports, conditions and locality | Service YAML, then selected Pod labels and readiness or the external slice manager | Do not infer readiness from the address table |
| Direct endpoint access fails | Failure persists without Service translation | Check the listener, NetworkPolicy, CNI, routes and MTU | Do not assume kube-proxy is broken |
| Every eligible endpoint works but ClusterIP fails | The numeric Service path fails independently of DNS | Service port, traffic policy, proxy rules and conntrack | Do not generalize from a single working endpoint |
| Only larger cross-node payloads fail | Tiny probes succeed while larger flows time out | MTU comparison and controlled packet-size tests | Do not treat the application timeout as random without size evidence |

## Did You Know?

- **kube-proxy programs the data path rather than carrying data packets itself.** In its Linux modes, kube-proxy watches Services and EndpointSlices, writes kernel rules, and lets the kernel forward matching packets; the 1.37 release even warns at startup when no mode is set, because the default is planned to move from `iptables` to `nftables`. <!-- exam-version-literal: historical 1.37 -->

- **DNS lookups for Kubernetes Services are themselves Service traffic.** A pod sends DNS queries to the kube-dns ClusterIP, which means broken Service translation can appear as a DNS outage even when CoreDNS pods are healthy.

- **Overlay encapsulation changes the usable packet size.** IPv4 VXLAN adds 50 bytes to every packet, so a 1500-byte underlay leaves at most 1450 bytes for the pod; a path that worked with native routing can start dropping larger payloads after overlay mode is enabled if pod MTU and tunnel overhead are not planned together.

- **Pod readiness and published readiness can differ.** With `publishNotReadyAddresses: true`, a controller-generated endpoint can show `ready: true` while its Pod fails a readiness probe.

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---|---|---|
| Starting with tcpdump before checking DNS and endpoints | Packet captures become noisy when the failing layer has not been narrowed | First test name resolution, Service endpoints, and direct pod-IP reachability |
| Treating kube-proxy as the component that creates pod networking | The wrong owner gets investigated when direct pod IP traffic fails | Use direct pod-IP tests to separate CNI reachability from Service translation |
| Assuming a Running Pod can serve requests | Its readiness probe may be failing | Compare Pod readiness, slice conditions and `publishNotReadyAddresses` |
| Trusting the deprecated Endpoints view | Older runbooks query `kubectl get endpoints`, which hides terminating state and is not what kube-proxy reads | Read EndpointSlices with `-l kubernetes.io/service-name=<service>` |
| Ignoring NetworkPolicy during direct pod-IP tests | A denied flow can look like a broken route or tunnel | Inspect policies selecting the client namespace and backend pods before changing CNI settings |
| Forgetting that DNS uses the Service path | CoreDNS pods may be healthy while the kube-dns ClusterIP cannot be reached | Test CoreDNS pod health and kube-dns Service translation separately |
| Missing MTU after enabling overlay networking | Small probes pass while larger responses stall or time out | Compare pod MTU, tunnel MTU, and underlay MTU whenever encapsulation changes |
| Clearing all conntrack state during an incident | Broad deletion disrupts unrelated active connections | Inspect and delete only targeted entries when stale NAT state is strongly indicated |
| Using `externalTrafficPolicy: Local` without endpoint-aware load balancing | Nodes with no local ready or serving-and-terminating endpoint do not forward the traffic, the price of preserving source IP | Pair `Local` with health checks and scheduling that keep endpoints on receiving nodes |

---

## Quiz

**1. Your team reports that `checkout` cannot call `http://inventory`, but `kubectl exec checkout -- nslookup inventory` returns the expected ClusterIP. The Service's EndpointSlice lists two ready endpoints, and direct `wget` to one endpoint pod IP succeeds from the checkout pod. What layer is now most suspicious, and what would you inspect next?**

<details>
<summary>Answer</summary>

The DNS query worked, and only one backend has answered. Test the numeric ClusterIP at the Service port, then both addresses at their respective slice ports from `checkout`. One failing backend could explain intermittent errors. If both work but the ClusterIP fails, check `targetPort`, traffic policy, the client node's proxy rules and conntrack.

</details>

**2. A cluster moves from native routed pod networking to an overlay mode. Same-node requests still work, cross-node requests with small payloads work, but cross-node requests with larger JSON responses time out. What is the likely mechanism, and how should the platform team validate it before changing configuration?**

<details>
<summary>Answer</summary>

The likely mechanism is an MTU mismatch caused by encapsulation overhead. Same-node traffic does not use the inter-node tunnel, and small packets may fit even when the effective path MTU is too high for larger responses. The team should compare pod interface MTU, tunnel interface MTU, and underlay MTU, then use controlled packet-size tests or packet captures to confirm large packets disappear on the cross-node path. After confirmation, tune the CNI MTU according to the chosen overlay mode (for example 1450 for IPv4 VXLAN on a 1500-byte underlay) and roll the networking agents in a controlled way.

</details>

**3. DNS returns a ClusterIP for `reports`. The default EndpointSlice table lists two addresses and both selected Pods are Running. Can you tell whether kube-proxy has an eligible destination? What if neither endpoint is ready?**

<details>
<summary>Answer</summary>

No. In the Service namespace run `kubectl get endpointslice -l kubernetes.io/service-name=reports -o yaml`. Check ports and conditions across all slices. If neither endpoint is ready in the traffic policy's scope, an endpoint that is both serving and terminating can still receive traffic. Conversely, `publishNotReadyAddresses: true` can make an unready Pod appear ready in a controller-generated slice. Compare Pod status and probe events before blaming node rules.

</details>

**4. An ingress controller Service uses `externalTrafficPolicy: Local` to preserve client IPs. After a rollout, some nodes still receive load balancer traffic but have no local ingress pods, and clients see intermittent failures. Why does this happen, and what design change would you recommend?**

<details>
<summary>Answer</summary>

With `externalTrafficPolicy: Local`, a node forwards external traffic only to its own endpoints, and a node with none drops it rather than forwarding it to another node, which is how the source IP is preserved. The design should pair `Local` with a load balancer that uses the Service's `healthCheckNodePort`, which kube-proxy answers successfully only on nodes with a local endpoint, or schedule ingress pods so every receiving node has a ready local endpoint. If client IP preservation is not required, `Cluster` may be simpler.

</details>

**5. A namespace has a default-deny egress NetworkPolicy. Applications can connect to backend pod IPs allowed by policy, but all calls using Service names fail before the TCP connection starts. What specific dependency did the policy probably forget, and how would you prove it?**

<details>
<summary>Answer</summary>

The policy probably forgot to allow DNS egress to CoreDNS: UDP and TCP port 53 toward the pods labelled `k8s-app: kube-dns` in `kube-system`. Write the rule against those pods, not the kube-dns ClusterIP, because a plugin may evaluate policy after Service translation. Prove it by running `nslookup kubernetes.default` or a Service FQDN from an affected pod, checking `/etc/resolv.conf` for the nameserver, and reviewing policies that select the client pod. If direct pod-IP connectivity works but name resolution fails, the failure is in DNS reachability rather than the backend Service itself.

</details>

**6. A Service works from pods on Node A but fails from pods on Node B. The EndpointSlices are correct, and direct pod-IP tests from Node B clients to remote backends fail, while direct tests to same-node backends succeed. What evidence would you collect next, and why?**

<details>
<summary>Answer</summary>

Collect node placement, CNI agent health on Node B, routes, tunnel interfaces, node firewall rules, and packet captures at the node boundary. Same-node success proves local pod networking and the application can work, while remote direct pod-IP failure points below kube-proxy toward the inter-node CNI path or policy. The useful evidence is whether packets leave Node B, whether they enter the expected tunnel or route, whether return traffic arrives, and whether any policy or firewall denies the cross-node flow.

</details>

**7. After a backend rollout, new connections through a Service succeed, but a subset of long-lived client connections hang until they reconnect. The pods are ready, DNS is fine, and the Service has endpoints. What hidden state might explain the difference between new and old connections?**

<details>
<summary>Answer</summary>

Conntrack state may explain the difference. Existing flows can remain attached to old NAT mappings while new flows receive fresh endpoint selection and fresh connection-tracking entries. The right investigation is to inspect targeted conntrack entries for the Service ClusterIP and port, correlate the affected clients with rollout timing, and use graceful termination or connection draining to reduce stale-flow impact. Targeted conntrack deletion can help in a lab or controlled incident, but broad deletion can disrupt unrelated connections.

</details>

**8. You run `iptables-save -t nat | grep -F 'shop/inventory'` on a node and get no output, although the EndpointSlice is correct and Service traffic from pods on that node works. What do you check before calling the rules missing?**

<details>
<summary>Answer</summary>

Check the kube-proxy mode first. If the `kube-proxy` ConfigMap says `mode: nftables`, the rules are not in iptables at all: run `nft list table ip kube-proxy` and search for `shop/inventory` in the chain names. If the cluster replaces kube-proxy with an eBPF data plane, neither tool shows the Service, and you need that plugin's own tooling. Working traffic plus an empty iptables view is a sign you are looking in the wrong place, not that the node lost its programming.

</details>

---

## Hands-On Exercise: Packet Trace Challenge

**Objective**: Trace a request from a client pod through DNS, Service selection, Service translation, a packet capture, conntrack, and a NetworkPolicy break and its restore. You will use the troubleshooting model from Part 4 before using lower-level tools, so the exercise practices the same sequence the module teaches.

Setup, all eight tasks and Cleanup ran once, on 31 December 2026, on one fresh single-node kind cluster with Kubernetes v1.37.0, with no failed expectation. The runner used the Ubuntu 24.04 image 20261129.29.1, kernel 7.0.0-1020-azure, Bash 5.2.21, Docker 28.0.4, kind v0.33.0 and kubectl v1.37.3. That run did not exercise the 30-second account timeout in Setup, or Cleanup's refusals for a different Docker daemon or a mismatched name. One run does not show what every cluster will print: record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

The exercise uses two container images, both pinned by tag. `nginx:1.30` is the backend: it serves an HTTP page on port 80, so a successful request returns status `200`. `nicolaka/netshoot:v0.17` is the client and the capture tool: it bundles `curl`, `dig` and `tcpdump`, so no step installs packages. The kind node image already ships `iptables`, `nft` and `conntrack` (they are in kind v0.33.0's base image), but not `tcpdump`, which is why Task 5 runs the capture from a pod.

### Setup

You need Docker with a running daemon (every `kind` command in this exercise selects kind's Docker provider, and Tasks 4 and 6 run commands inside the kind node container with `docker exec`), kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that Docker answers, and records the ID of the Docker daemon that answered, writes it to a `docker-id` file in the run directory before creating the cluster, and so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. It then records the cluster's single node name and creates the `trace-lab` namespace. <!-- exam-version-literal: example 1.36 1.38 -->

The block defines four helpers. `tracelab` runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, the `trace-lab` namespace, and a `kubectl` cache directory inside the run directory on every call, so discovery and HTTP caches for this cluster never land in your home directory. `tracelab_http ok|timeout <url>` runs `curl` with a 5-second limit inside the client pod and passes only when both the exit status and the output match: `ok` needs exit 0 and HTTP status `200`, `timeout` needs `curl`'s timeout exit status 28 and the status `000` it prints when no response arrived. `kubectl exec` returns the remote command's exit status, and a failure of `kubectl` itself (a missing pod, an unreachable API server) exits 1, so it can never pass as a timeout. `tracelab_wait` repeats that check every 2 seconds, up to ten times, for changes a controller applies after your command returns. `tracelab_dns <name> <address>` runs `dig` inside the client pod and passes only when `dig` exits 0 and prints exactly the expected address.

```bash
tracelab() {
  command kubectl --kubeconfig "${TRACELAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$TRACELAB_DIR/cache" \
    --context "kind-${TRACELAB_CLUSTER:?run the Setup block first}" --namespace trace-lab "$@"
}
tracelab_http() {  # usage: tracelab_http ok|timeout <url>
  local want=$1 url=$2 out rc
  rc=0
  out=$(tracelab exec client -- curl -sS -o /dev/null -w '%{http_code}' --max-time 5 "$url") || rc=$?
  if [[ $want == ok && $rc -eq 0 && $out == 200 ]] || [[ $want == timeout && $rc -eq 28 && $out == 000 ]]; then
    echo "PASS $want: $url"
  else
    echo "FAIL: expected $want, got exit $rc and HTTP status '$out': $url" >&2
    return 1
  fi
}
tracelab_wait() {  # usage: tracelab_wait ok|timeout <url>
  local attempt
  for attempt in {1..10}; do
    tracelab_http "$@" 2>/dev/null && return 0
    sleep 2
  done
  tracelab_http "$@"
}
tracelab_dns() {  # usage: tracelab_dns <name> <expected address>
  local out rc
  rc=0
  out=$(tracelab exec client -- dig +short +search +time=2 +tries=1 "$1") || rc=$?
  if [[ $rc -eq 0 && -n $2 && $out == "$2" ]]; then
    echo "PASS dns: $1 -> $out"
  else
    echo "FAIL: expected $1 -> '$2', got exit $rc and output '$out'" >&2
    return 1
  fi
}
tracelab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${TRACELAB_CREATED:-} || -n ${TRACELAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${TRACELAB_CLUSTER:-unknown}'; run the Cleanup block first." >&2; false
elif [[ -z $tracelab_minor || $tracelab_minor -lt 36 || $tracelab_minor -gt 38 ]]; then
  echo "kubectl client minor '${tracelab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! docker info >/dev/null 2>&1; then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif ! TRACELAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $TRACELAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset TRACELAB_DOCKER_ID; false
else
  TRACELAB_DIR=$(mktemp -d /tmp/cka-tracelab.XXXXXXXX) &&
    TRACELAB_CLUSTER=cka-tracelab-$(printf %s "${TRACELAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$TRACELAB_DOCKER_ID" > "$TRACELAB_DIR/docker-id" &&
    printf 'TRACELAB_DIR=%s\nTRACELAB_CLUSTER=%s\nTRACELAB_DOCKER_ID=%s\n' "$TRACELAB_DIR" "$TRACELAB_CLUSTER" "$TRACELAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$TRACELAB_CLUSTER" \
      --kubeconfig "$TRACELAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    TRACELAB_CREATED=true &&
    TRACELAB_NODE=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name "$TRACELAB_CLUSTER") &&
    [[ $TRACELAB_NODE == "$TRACELAB_CLUSTER-control-plane" ]] &&
    command kubectl --kubeconfig "$TRACELAB_DIR/kubeconfig" --cache-dir "$TRACELAB_DIR/cache" \
      --context "kind-$TRACELAB_CLUSTER" create namespace trace-lab &&
    tracelab version
fi
```

Continue only when the block printed the `TRACELAB_DIR=...`, `TRACELAB_CLUSTER=...` and `TRACELAB_DOCKER_ID=...` lines, kind reported the cluster ready, `namespace/trace-lab created` appeared, and `tracelab version` shows a server version of `v1.37.0`. The node check expects exactly one node named `<cluster name>-control-plane`, which is what kind creates without a config file; if it fails, the cluster is still this run's and the Cleanup block below removes it. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the empty directory with `kept_id=$(<"$TRACELAB_DIR/docker-id"); rm -f "$TRACELAB_DIR/docker-id" && rmdir "$TRACELAB_DIR" && unset TRACELAB_DIR TRACELAB_CLUSTER TRACELAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$TRACELAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$TRACELAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `TRACELAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$TRACELAB_DIR/kubeconfig"; kept_id=$(<"$TRACELAB_DIR/docker-id"); rm -f "$TRACELAB_DIR/docker-id" && rmdir "$TRACELAB_DIR" && unset TRACELAB_DIR TRACELAB_CLUSTER TRACELAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$TRACELAB_DIR/docker-id"; false; }`.

`tracelab` refuses to run when `TRACELAB_DIR` or `TRACELAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `TRACELAB_DIR: run the Setup block first` and runs nothing. A later `-n kube-system` on a `tracelab` command overrides its default namespace but never its kubeconfig or context, so those commands still read this run's cluster. Each helper prints a `PASS ...` line or a `FAIL: ...` line; any `FAIL:` means the cluster disagrees with the expected result, so stop and explain it before you continue.

The [ServiceAccount controller](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-controller) creates the `default` account in each active namespace. A new namespace can exist before its account does. [Pod admission](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-admission-controller) checks for that account when these Pods are created and rejects them if it is missing.

Run this block as a unit. It [waits for the account](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/) in `trace-lab` before creating the two-replica nginx Deployment, its Service and an hour-long netshoot client Pod. Each `&&` runs the next command only if the previous one succeeded.

```bash
tracelab wait --for=create serviceaccount/default --timeout=30s --request-timeout=5s &&
  tracelab create deployment trace-backend --image=nginx:1.30 --replicas=2 &&
  tracelab expose deployment trace-backend --port=80 --name=trace-svc &&
  tracelab run client --image=nicolaka/netshoot:v0.17 --restart=Never -- sleep 3600 &&
  tracelab wait --for=condition=Available deployment/trace-backend --timeout=120s &&
  tracelab wait --for=condition=Ready pod/client --timeout=120s &&
  tracelab get pods,svc -o wide
```

If the 30-second account wait times out or an API read fails during that wait, stop before Task 1. The block skips all three creates. Run `tracelab get serviceaccount default --request-timeout=5s` to check whether the account is still missing or the API reports an access or connection problem. Run [Cleanup](#cleanup) in this shell, resolve any access or connection problem, then restart Setup.

Expect `serviceaccount/default condition met` first, followed by `deployment.apps/trace-backend created`, `service/trace-svc exposed`, `pod/client created`, then `deployment.apps/trace-backend condition met` and `pod/client condition met`. The table shows two `trace-backend-...` Pods and the `client` Pod `Running` on `<cluster name>-control-plane`, each with a `10.244.0.x` Pod IP (kind's default Pod subnet is `10.244.0.0/16`), and Service `trace-svc` of type `ClusterIP` with a `10.96.x.y` address (kind's default Service subnet is `10.96.0.0/16`). `kubectl create deployment` labels the Pods `app=trace-backend`, and `kubectl expose` copies that selector into the Service. If the Deployment or client readiness wait times out, run `tracelab get pods` and `tracelab describe pod <name>` before continuing; an image pull failure here is an environment problem, not part of the exercise.

### Task 1: Test DNS Before Transport

Start at the name because real applications usually start there. Record the Service ClusterIP, look at the resolver file the kubelet wrote into the client Pod, then resolve the short name through the search list and the fully qualified name with a trailing dot, which bypasses the search list.

```bash
tracelab_svc_ip=$(tracelab get svc trace-svc -o jsonpath='{.spec.clusterIP}') && echo "trace-svc ClusterIP: $tracelab_svc_ip"
tracelab exec client -- cat /etc/resolv.conf
tracelab -n kube-system get svc kube-dns
tracelab_dns trace-svc "$tracelab_svc_ip"
tracelab_dns trace-svc.trace-lab.svc.cluster.local. "$tracelab_svc_ip"
```

Expected results: `trace-svc ClusterIP: 10.96.x.y`. `resolv.conf` shows `nameserver 10.96.0.10`, a `search` line starting `trace-lab.svc.cluster.local svc.cluster.local cluster.local` (your host's own search domains may follow), and `options ndots:5`. The `kube-dns` Service has `CLUSTER-IP` `10.96.0.10`, the same address as the nameserver, with ports `53/UDP,53/TCP,9153/TCP`. Both DNS checks print `PASS dns: ... -> 10.96.x.y`: the short name worked because `dig +search` appended the first search domain, and the trailing-dot name worked without any search domain.

A successful lookup proves only that the client reached cluster DNS and that CoreDNS knows the Service. It says nothing yet about whether the Service has backends or whether a connection to it works.

### Task 2: Verify Service Selection Through EndpointSlices

Now check whether the Service has ready endpoints, from the API kube-proxy reads. The number of ready endpoints should match the number of ready backend pods, not merely the number of created replicas.

```bash
tracelab get endpointslice -l kubernetes.io/service-name=trace-svc
tracelab get endpointslice -l kubernetes.io/service-name=trace-svc \
  -o jsonpath='{range .items[*].endpoints[*]}{.addresses[0]}{" ready="}{.conditions.ready}{" "}{.targetRef.name}{"\n"}{end}'
tracelab get pods -l app=trace-backend -o wide
tracelab_ep_ip=$(tracelab get endpointslice -l kubernetes.io/service-name=trace-svc -o jsonpath='{.items[0].endpoints[0].addresses[0]}') &&
  echo "endpoint for direct tests: $tracelab_ep_ip"

# The deprecated compatibility view, for comparison.
tracelab get endpoints trace-svc
```

Expected results: one EndpointSlice named `trace-svc-<suffix>` with `ADDRESSTYPE` `IPv4`, `PORTS` `80` and `ENDPOINTS` listing two Pod IPs. The jsonpath prints two lines of the form `10.244.0.x ready=true trace-backend-<hash>-<suffix>`, matching the two Pods and their IPs, and the last line names one of those IPs. `get endpoints` first prints `Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice`, then one row `trace-svc` with the same two addresses as `<ip>:80`.

### Task 3: Compare Service Access With Direct Endpoint Access

Compare three requests from the same client. This lab uses HTTP port 80 for both the Service and the endpoint, so each URL can omit the port.

```bash
tracelab_http ok http://trace-svc
tracelab_http ok "http://${tracelab_svc_ip:?run Task 1 first}"
tracelab_http ok "http://${tracelab_ep_ip:?run Task 2 first}"
```

Expect `PASS ok: http://trace-svc`, `PASS ok: http://10.96.x.y` and `PASS ok: http://10.244.0.x`. If only the name fails, repeat Task 1. If the ClusterIP fails, also test the other address from Task 2 before blaming translation. A failed direct call warrants checking the listener, policy and Pod network.

### Task 4: Read the Node's Service Translation

Use node-level inspection only after you have proven the Service and endpoints exist. Read the proxy mode from object state first, because the mode decides which tool holds the evidence; then read the NAT rules inside this run's kind node container and compare their DNAT targets with the EndpointSlice.

```bash
if tracelab_kp=$(tracelab -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}'); then
  grep -E '^mode:' <<<"$tracelab_kp"
else
  echo 'FAIL: could not read the kube-proxy ConfigMap' >&2
fi
if tracelab_nat=$(docker exec "${TRACELAB_NODE:?run the Setup block first}" iptables-save -t nat); then
  grep -F 'trace-lab/trace-svc' <<<"$tracelab_nat"
  if tracelab_dnat=$(set -o pipefail; grep -F 'trace-lab/trace-svc' <<<"$tracelab_nat" | grep -o -- '--to-destination [0-9.:]*' | cut -d' ' -f2 | sort | tr '\n' ' '); then
    echo "DNAT targets: $tracelab_dnat"
  else
    echo 'FAIL: could not extract DNAT targets from the NAT table' >&2
  fi
  if tracelab_eps=$(set -o pipefail; tracelab get endpointslice -l kubernetes.io/service-name=trace-svc \
    -o jsonpath='{range .items[*].endpoints[*]}{.addresses[0]}{":80\n"}{end}' | sort | tr '\n' ' '); then
    echo "EndpointSlice: $tracelab_eps"
  else
    echo 'FAIL: could not read the EndpointSlice for trace-svc' >&2
  fi
else
  echo 'FAIL: could not read the NAT table in the node container' >&2
fi
```

Expected results: `mode: iptables`, the value kind writes into its kube-proxy configuration by default, so this kube-proxy starts with an explicit mode and without the 1.37 default-mode warning. <!-- exam-version-literal: historical 1.37 --> The `grep` prints the rules kube-proxy programmed for this Service; their order can differ, but you should find:

- a `-A KUBE-SERVICES` rule for `-d 10.96.x.y/32` and `--dport 80` with the comment `"trace-lab/trace-svc cluster IP"` that jumps to a `KUBE-SVC-<hash>` chain;
- in that `KUBE-SVC-<hash>` chain, a rule with the same comment that sends traffic not from the Pod subnet (`! -s 10.244.0.0/16`) to `KUBE-MARK-MASQ`, and two rules commented `"trace-lab/trace-svc -> 10.244.0.x:80"`, the first with `-m statistic --mode random --probability 0.50000000000`, each jumping to a `KUBE-SEP-<hash>` chain;
- in each `KUBE-SEP-<hash>` chain, a `-s 10.244.0.x/32 ... -j KUBE-MARK-MASQ` rule (the hairpin masquerade from Part 1) and a `-j DNAT --to-destination 10.244.0.x:80` rule.

The two summary lines list the same two `10.244.0.x:80` addresses: kube-proxy turned the EndpointSlice into exactly one DNAT rule per ready endpoint. If the block prints `FAIL: could not extract DNAT targets from the NAT table`, check the mode line first. In `nftables` mode, look for the targets with `nft list table ip kube-proxy`.

### Task 5: Observe a Packet Capture

Capture the client's HTTP traffic in the node's network namespace, where the connection is visible before and after DNAT. The capture Pod uses `hostNetwork: true` and is placed on this run's node by name; it asks for the `NET_ADMIN` and `NET_RAW` capabilities explicitly, the same pair `kubectl debug --profile=netadmin` adds, instead of relying on the container runtime's default capability set. Its `tcpdump` writes to the Pod log, which the loop reads until `tcpdump` reports that it is listening; the loop treats a failed `kubectl logs` as "not yet", never as success.

```bash
tracelab_client_ip=$(tracelab get pod client -o jsonpath='{.status.podIP}') &&
  [[ -n $tracelab_client_ip ]] &&
  tracelab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: node-capture
spec:
  nodeName: ${TRACELAB_NODE:?run the Setup block first}
  hostNetwork: true
  restartPolicy: Never
  containers:
  - name: tcpdump
    image: nicolaka/netshoot:v0.17
    command: ["tcpdump", "-i", "any", "-nn", "-l", "tcp port 80 and host ${tracelab_client_ip}"]
    securityContext:
      capabilities:
        add: ["NET_ADMIN", "NET_RAW"]
EOF
tracelab_listening=no
for tracelab_try in {1..30}; do
  if tracelab_log=$(tracelab logs node-capture 2>/dev/null) && grep -q 'listening on' <<<"$tracelab_log"; then
    tracelab_listening=yes; break
  fi
  sleep 2
done
echo "capture listening: $tracelab_listening"
if [[ $tracelab_listening == yes ]]; then
  tracelab_http ok http://trace-svc
  sleep 2
  if tracelab_log=$(tracelab logs node-capture); then
    grep -F 'Flags [S]' <<<"$tracelab_log"
  else
    echo 'FAIL: could not read the capture log' >&2
  fi
  tracelab delete pod node-capture
else
  echo 'FAIL: the capture never started; node-capture is kept for inspection.' >&2
fi
```

Expected results: `pod/node-capture created`, then `capture listening: yes` and `PASS ok: http://trace-svc`. The SYN lines (each starts with a timestamp, an interface name and `In` or `Out`) show the same client port twice: once as `<client IP>.<port> > 10.96.x.y.80: Flags [S]` on the client's veth, addressed to the ClusterIP, and once as `<client IP>.<port> > 10.244.0.x.80: Flags [S]` on a backend's veth, addressed to a Pod IP after DNAT. The last line is `pod "node-capture" deleted from trace-lab namespace`. If the block prints `capture listening: no`, the capture never started, so the block skips the traffic test (an empty result would prove nothing) and keeps the Pod: read `tracelab describe pod node-capture` and `tracelab logs node-capture` for the cause, then run `tracelab delete pod node-capture` and the Task 5 block again.

### Task 6: Inspect Conntrack for the Service Flow

Conntrack inspection is easiest immediately after generating traffic, while the closed connection's entry is still in `TIME_WAIT`. The node container's `conntrack` tool reads the node's table directly.

```bash
tracelab_http ok http://trace-svc &&
  if tracelab_ct=$(docker exec "$TRACELAB_NODE" conntrack -L -p tcp -d "${tracelab_svc_ip:?run Task 1 first}"); then
    printf '%s\n' "$tracelab_ct"
  else
    echo 'FAIL: conntrack could not read the table in the node container' >&2
  fi
```

Expected results: `PASS ok: http://trace-svc`, then at least one line of the form `tcp 6 <seconds> TIME_WAIT src=<client IP> dst=10.96.x.y sport=<port> dport=80 src=10.244.0.x dst=<client IP> sport=80 dport=<port> [ASSURED] mark=0 use=1`, and on standard error a summary such as `... N flow entries have been shown.` The first half is the connection as the client opened it, to the ClusterIP; the second half is the reply direction, from the backend Pod IP that really answered. That pair is the NAT mapping conntrack keeps so the reply reaches the client as if it came from the ClusterIP.

### Task 7: Introduce a NetworkPolicy Failure

Now create a controlled failure that blocks ingress to the backend pods, and prove it with traffic. kind's default network plugin, kindnet, enforces NetworkPolicy through the kube-network-policies project, and its policy controller fails open: if it cannot start, kindnet logs a line ending `skipping network policies` and nothing is filtered. The log check below is a hint, not proof; the traffic tests are the proof.

```bash
if tracelab_kn=$(tracelab -n kube-system logs daemonset/kindnet); then
  grep -i 'skipping network policies' <<<"$tracelab_kn" || echo 'No "skipping network policies" line in the kindnet log.'
else
  echo 'Could not read the kindnet log; rely on the traffic tests below.' >&2
fi
tracelab apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: deny-trace-backend
spec:
  podSelector:
    matchLabels:
      app: trace-backend
  policyTypes:
  - Ingress
EOF
tracelab_dns trace-svc "$tracelab_svc_ip"
tracelab_wait timeout http://trace-svc
tracelab_http timeout "http://$tracelab_ep_ip"
tracelab get endpointslice -l kubernetes.io/service-name=trace-svc
```

Expected results: `No "skipping network policies" line in the kindnet log.`, `networkpolicy.networking.k8s.io/deny-trace-backend created`, then `PASS dns: trace-svc -> 10.96.x.y` and `PASS timeout: http://trace-svc`. Policies take effect asynchronously, which is why that first traffic check retries; the retry helper hides the error output of its attempts, so it prints only the `PASS` line. The direct check prints `curl`'s timeout message and `kubectl`'s `command terminated with exit code 28`, then `PASS timeout: http://10.244.0.x`. The EndpointSlice still lists both Pod IPs: a NetworkPolicy changes which packets are delivered, not which endpoints the Service has.

Use the three-layer model to explain the failure. DNS still works, the Service still has endpoints, and the direct endpoint test fails the same way as the Service test, so the evidence points to policy or CNI enforcement rather than kube-proxy. The symptom is a timeout, not a refusal, because the policy drops the packets silently.

### Task 8: Restore Connectivity and Verify the Restore

Remove the policy and prove, with traffic, that both paths work again.

```bash
tracelab delete networkpolicy deny-trace-backend
tracelab_wait ok http://trace-svc
tracelab_http ok "http://$tracelab_ep_ip"
```

Expected: `networkpolicy.networking.k8s.io "deny-trace-backend" deleted from trace-lab namespace`, then `PASS ok: http://trace-svc` and `PASS ok: http://10.244.0.x`. The restore is verified only by these two passing checks; the deletion message alone proves nothing about the data path.

### Check Your Mental Model

**Card A: kube-proxy userspace-proxies every Service packet.** A learner sees the process name on the node and assumes every Service packet is copied into that process before a backend Pod can receive it. They restart the process and skip the programmed rules that actually select an endpoint.

<details>
<summary>Check your prediction</summary>

Failure layer: treating the control program as a userspace relay for every Service packet. Next action: inspect the configured mode and the node rules, because the Linux path keeps the data packet in the kernel while that process watches Services and EndpointSlices.

</details>

**Card B: If conntrack drops the mapping, the client always receives a clean refusal.** A learner removes the return mapping in a lab and expects the client socket to fail immediately with connection refused. They treat any other client symptom as proof that a different layer must be responsible.

<details>
<summary>Check your prediction</summary>

Failure layer: expecting one clean refusal whenever the return mapping disappears. Next action: compare the client symptom with the backend view of the same flow, because the visible result depends on which state disappeared and can look like a stall, a reset, or traffic that only one side can complete.

</details>

**Card C: The Pod CIDR and the Service CIDR are the same address pool.** A learner sees a Pod address and a ClusterIP in the same packet walk and treats both numbers as members of one allocatable pool. They then search for the virtual Service address on a Pod interface, where that address is not assigned.

<details>
<summary>Check your prediction</summary>

Failure layer: collapsing the Pod address range and the virtual Service range into one pool. Next action: compare the ClusterIP from the Service with the Pod IP on the chosen endpoint, and keep those ranges distinct when you read routes and translation rules.

</details>

**Card D: A DNS failure means the CNI plugin is down.** A learner sees a name lookup time out and restarts the CNI agent before testing the DNS Service path. They skip the resolver file, CoreDNS, and DNS policy because they treat every name failure as a plugin outage.

<details>
<summary>Check your prediction</summary>

Failure layer: collapsing a name lookup failure into a CNI plugin outage. Next action: test a known Service name from the client, then a direct Pod IP, so you can separate a resolver or DNS Service problem from a path that never needed a name.

</details>

**Success Criteria**:
- [ ] You can identify the Service ClusterIP returned by DNS and explain why DNS success does not prove HTTP success.
- [ ] You verified that the Service has ready endpoints by reading its EndpointSlice, and you can say why the Endpoints view is only a compatibility glance.
- [ ] You compared a Service request with a direct endpoint pod-IP request and can identify which layer the comparison isolates.
- [ ] You read the proxy mode from the kube-proxy ConfigMap and matched the node's DNAT targets to the EndpointSlice addresses.
- [ ] You saw the same connection before and after DNAT in a packet capture and connected it to the packet walk from Part 1.
- [ ] You read a conntrack entry and can explain its original and reply halves.
- [ ] You proved with traffic that the NetworkPolicy blocked backend traffic while DNS resolution and the EndpointSlice stayed unchanged, and proved the restore the same way.
- [ ] You can articulate the troubleshooting order: DNS, Service selection, direct endpoint reachability, policy or CNI, then node-level state.

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise object) and the run's private directory. The function refuses to run unless this session created the cluster and `TRACELAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `TRACELAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by its per-run name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, the kubeconfig, and the now empty directory. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
tracelab_cleanup() {
  local clusters daemon recorded extra
  [[ ${TRACELAB_CREATED:-} == true && -n ${TRACELAB_CLUSTER:-} && -d ${TRACELAB_DIR:-} && -n ${TRACELAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $TRACELAB_DIR =~ ^/tmp/cka-tracelab\.[[:alnum:]]{8}$ ||
    $TRACELAB_CLUSTER != "cka-tracelab-$(printf %s "${TRACELAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$TRACELAB_DIR and $TRACELAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$TRACELAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$TRACELAB_DOCKER_ID" ]]; then
    echo "The daemon record $TRACELAB_DIR/docker-id is missing or differs from TRACELAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run tracelab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$TRACELAB_CLUSTER" --kubeconfig "$TRACELAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $TRACELAB_DIR until deletion of $TRACELAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$TRACELAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $TRACELAB_CLUSTER; run the Cleanup block again." >&2; return 1
  fi
  rm -rf -- "$TRACELAB_DIR/cache" &&
    rm -f -- "$TRACELAB_DIR/kubeconfig" &&
    if ! extra=$(find "$TRACELAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $TRACELAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$TRACELAB_DIR/docker-id" && rmdir -- "$TRACELAB_DIR" || { printf '%s\n' "$recorded" > "$TRACELAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $TRACELAB_CLUSTER and $TRACELAB_DIR."
  unset TRACELAB_CREATED TRACELAB_CLUSTER TRACELAB_DIR TRACELAB_DOCKER_ID TRACELAB_NODE tracelab_minor tracelab_svc_ip tracelab_ep_ip \
    tracelab_kp tracelab_nat tracelab_client_ip tracelab_listening tracelab_try tracelab_log tracelab_ct tracelab_kn
  unset -f tracelab tracelab_http tracelab_wait tracelab_dns
}
if ! tracelab_cleanup; then
  echo "tracelab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected result: kind prints `Deleting cluster "cka-tracelab-..."`, then the final line reads `Removed kind cluster cka-tracelab-<suffix> and /tmp/cka-tracelab.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. Deleting the cluster also ends every object the tasks created, because they exist only inside this run's cluster. If the block stops with an error, fix the cause it names and run the whole Cleanup block again; do not remove the run directory by hand, because the shell variables would still record the run, so the next Setup would refuse to start and Cleanup could no longer find its state. For example, if `rmdir` reports that the directory is not empty, you saved other files there: move them out, then run the Cleanup block again, which finds the cluster already gone and finishes. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$TRACELAB_DIR/kubeconfig" "$TRACELAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `TRACELAB_DIR=...`, `TRACELAB_CLUSTER=...` and `TRACELAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/cka-tracelab.*` shows run directories, and each cluster name is `cka-tracelab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `TRACELAB_DOCKER_ID=$(<"$TRACELAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `TRACELAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster with `KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$TRACELAB_CLUSTER" --kubeconfig "$TRACELAB_DIR/kubeconfig"`, through the run's own kubeconfig, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

---

## Sources

Each entry names what it backs. Kubernetes behaviour was checked on 2026-12-02 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag and the 1.35 to 1.37 changelogs; kind behaviour against the kind v0.33.0 release notes and source; plugin behaviour against each project's documentation on the same date. Shared facts agree with the renewed [Module 3.1](../module-3.1-services/), [Module 3.2](../module-3.2-endpoints/), [Module 3.3](../module-3.3-dns/), [Module 3.6](../module-3.6-network-policies/) and [Module 5.5](../../part5-troubleshooting/module-5.5-networking/). <!-- exam-version-literal: historical 1.35 1.37 -->

- [Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/) — kube-proxy watching Services and EndpointSlices and programming the node; the Linux modes, "In Kubernetes 1.37, this is `iptables`, but a future version of Kubernetes will change the default to `nftables`", `nftables` mode, ipvs deprecated since v1.35 and disabled by default from v1.40 and removed in v1.43 via the `KubeProxyIPVS` gate; external and internal traffic policy (`Local` drops traffic without node-local endpoints), the load-balancer health check, traffic to terminating endpoints, and `trafficDistribution` with `Local` policies taking precedence. <!-- exam-version-literal: historical 1.35 1.37 1.40 1.43 -->
- [Services, Load Balancing, and Networking](https://kubernetes.io/docs/concepts/services-networking/) — the networking model (pods reach pods without NAT), and the split between the network plugin that implements pod networking and kube-proxy or a replacement that implements Service virtual IPs.
- [Network Plugins](https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/) and [CNI Specification](https://www.cni.dev/docs/spec/) — the container runtime invoking the CNI plugin, and the plugin contract for attaching interfaces and assigning addresses.
- [CNI bridge plugin](https://www.cni.dev/plugins/current/main/bridge/) — the `hairpinMode` option, default `false`.
- [Using Source IP](https://kubernetes.io/docs/tutorials/services/source-ip/) — NodePort traffic source-NATed under `externalTrafficPolicy: Cluster` and the client address preserved under `Local`.
- [EndpointSlice conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions), [Pod-to-endpoint conversion](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go#L36-L50) and [table formatter](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go#L1681-L1687) cover readiness, publication overrides and what the default table displays.
- [Services without selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#services-without-selectors), [Service port mapping](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#defining-a-service) and [kube-proxy's slice cache](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/endpointslicecache.go#L168-L213) explain slice linkage, port matching and missing condition defaults.
- [Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/) covers numeric Service and per-endpoint tests, example iptables-mode `KUBE-SERVICES`, `KUBE-SVC-*` and `KUBE-SEP-*` rules, and the kubelet `hairpin-mode` values `hairpin-veth` and `promiscuous-bridge`.
- [DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/) — Service records, the `ClusterFirst` resolver configuration with its search list and `ndots:5`, and `dnsConfig`.
- [Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#behavior-of-to-and-from-selectors) covers `ipBlock`, source addresses and the unspecified order of address rewriting and policy enforcement.
- [kubectl debug](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/) — ephemeral and node debugging and the `--profile` flag. The v1.37.0 [profiles source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/debug/profiles.go) shows `netadmin` adding `NET_ADMIN` and `NET_RAW` and, for a node, the host namespaces. <!-- exam-version-literal: example 1.37 -->
- [kube-proxy iptables proxier, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go) — the `"<namespace>/<service> cluster IP"` and `"<namespace>/<service> -> <endpoint>"` comments, `statistic` random probabilities, the per-endpoint `-s <endpoint> ... KUBE-MARK-MASQ` rule for traffic that loops back to the originator, and `DNAT --to-destination`. [nftables proxier, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/nftables/proxier.go) — the `kube-proxy` table, `service-`, `endpoint-` and `external-` chain prefixes built from `<namespace>/<service>/<protocol>/<port>`, and `numgen random`. [Endpoint selection, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/topology.go) — the fallback to serving-and-terminating endpoints when no ready ones remain, cluster-wide or node-local. <!-- exam-version-literal: example 1.37 -->
- [kube-proxy Linux startup, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go) — `No kube-proxy mode specified: defaulting to 'iptables'` naming 1.40, the `KubeProxyDefaultMode` Node event, and the `Using iptables Proxier` log line. [Kubelet configuration defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go) — `hairpinMode` defaulting to `promiscuous-bridge`. <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.40 -->
- [Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — kube-proxy warns when started without an explicit mode (#139957); kubeadm sets `mode: iptables` when none is given (#139777); the `KubeProxyIPVS` gate (#139397); stale conntrack entries removed when a UDP Service has no serving endpoints (#139629). [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md) — ipvs mode deprecated (#134539); `PreferSameZone` and `PreferSameNode` GA and `PreferClose` deprecated. [Kubernetes v1.33 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.33.md) — "The v1 Endpoints API is now officially deprecated (though still fully supported)" (#130098) and `nftables` mode GA. <!-- exam-version-literal: historical 1.33 1.35 1.37 -->
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest". [kind configuration: kube-proxy mode](https://kind.sigs.k8s.io/docs/user/configuration/#kube-proxy-mode) — iptables, nftables and ipvs, "By default iptables is used"; the v0.33.0 [defaults](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/apis/config/v1alpha4/default.go) set kube-proxy mode iptables, and the [kubeadm config template](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeadm/config.go) writes it into the `KubeProxyConfiguration`. [kind base image, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/Dockerfile) — `conntrack`, `iptables`, `nftables` and `iproute2` installed in every node, `tcpdump` not. [kindnetd CNI configuration, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/kindnetd/cmd/kindnetd/cni.go) — the `ptp`, `host-local` and `portmap` plugins. [kind cluster creation, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/create.go) — node deletion after a failed step, ignored delete errors, and the kubeconfig export last.
- [kind v0.24.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.24.0) — "Out-of-the-box support for network policy via sigs.k8s.io/kube-network-policies"; at v0.33.0 kindnetd still runs the policy controller failing open and logs `skipping network policies` when it cannot start ([`images/kindnetd/cmd/kindnetd/main.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/kindnetd/cmd/kindnetd/main.go)).
- [Calico: configure overlay networking](https://docs.tigera.io/calico/latest/networking/configuring/vxlan-ipip) and [Calico: configure MTU](https://docs.tigera.io/calico/latest/networking/configuring/mtu) — VXLAN, IP-in-IP and unencapsulated BGP modes with `Always` and `CrossSubnet`; the 20-byte IP-in-IP and 50-byte IPv4 VXLAN overheads and the resulting 1480 and 1450 MTUs on a 1500-byte network.
- [Cilium routing](https://docs.cilium.io/en/stable/network/concepts/routing/) and [Cilium kube-proxy replacement](https://docs.cilium.io/en/stable/network/kubernetes/kubeproxy-free/) — encapsulation by default with VXLAN on UDP 8472 or Geneve on UDP 6081, native routing, and the eBPF Service data path that replaces kube-proxy.
- [Flannel backends](https://github.com/flannel-io/flannel/blob/master/Documentation/backends.md) — VXLAN as the recommended backend with the kernel default port 8472 on Linux, host-gw for nodes with direct layer-2 connectivity, and WireGuard.
- [netshoot v0.17 Dockerfile](https://github.com/nicolaka/netshoot/blob/v0.17/Dockerfile) — `curl`, `bind-tools` (`dig`) and `tcpdump` in the client and capture image.
- [RFC 1034](https://www.rfc-editor.org/rfc/rfc1034) — absolute names ending in a dot.

## Next Module

Continue to the [Part 3 Cumulative Quiz](../part3-cumulative-quiz/) to test the full Services and Networking stack, including Services, DNS, Ingress, Gateway API, NetworkPolicy, CNI, and the cluster networking data path.
