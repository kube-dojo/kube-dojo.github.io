---
citations_verified: true
revision_pending: false
title: "Module 3.3: Network Namespaces & veth"
slug: linux/foundations/networking/module-3.3-network-namespaces
sidebar:
  order: 4
lab:
  id: "linux-3.3-network-namespaces"
  url: "https://killercoda.com/kubedojo/scenario/linux-3.3-network-namespaces"
  duration: "40 min"
  difficulty: "advanced"
  environment: "ubuntu"
---

> **Complexity**: `[MEDIUM]` — Container networking as inspectable Linux objects for Kubernetes node incidents
>
> **Time to Complete**: 140–170 minutes (long-form read + hands-on exercise)
>
> **Prerequisites**: [Module 2.1: Linux Namespaces](/linux/foundations/container-primitives/module-2.1-namespaces/), [Module 3.1: TCP/IP Essentials](../module-3.1-tcp-ip-essentials/), and [Module 3.2: DNS in Linux](../module-3.2-dns-linux/); comfort reading `ip addr`, `ip route`, and `ss` on a host before applying the same tools inside isolated stacks
>
> - **Required**: a Linux host with `sudo` — the Killercoda lab `linux-3.3-network-namespaces` is an Ubuntu host scenario with no cluster provided.
> - **Optional (Kubernetes cluster path)**: `kubectl` access to a running cluster helps with one evidence block and one optional success criterion, both gated behind an explicit fork below.

A running Kubernetes cluster is **not** required for this module. The whole exercise completes on a disposable Ubuntu VM without `kubectl`.

---

## What You'll Be Able to Do

After completing this module, you will be able to:

- **Model** a Linux network namespace as a complete network stack with its own interfaces, routes, neighbor cache, port space, and firewall view.
- **Build** a working veth topology that connects isolated namespaces through direct links and a Linux bridge, then verify bidirectional connectivity with kernel evidence.
- **Trace** packets from a namespace through link state, ARP or neighbor discovery, routing, bridge forwarding, host forwarding, and optional source NAT.
- **Diagnose** Kubernetes pod networking failures by mapping CNI plugin actions to manual `ip netns`, veth, bridge, route, and sysctl checks on a node running Kubernetes 1.35+ (cluster path — optional for host-only learners).
- **Evaluate** cleanup and leak scenarios involving dangling veth halves, stale named namespaces, and host-versus-namespace conntrack views.

## Why This Module Matters

The hands-on sections assume an Ubuntu 24.04 Linux VM with `sudo` access. A plain container is not enough, because the lab creates namespaces and changes a kernel setting. Install the tools first:

```bash
sudo apt-get update && sudo apt-get install -y ethtool iproute2 iptables iputils-ping tcpdump
```

The names tell you where a block belongs. Blocks with `kd-red` build what they need. Blocks with `kd-blue`, `kd-green`, or `kd-br0` use the network of the [exercise](#hands-on-exercise): run its Steps 1 to 4 now and keep that network while you read. Blocks with `cni0` are for a Kubernetes node.

The commands use documentation-backed primitives from `network_namespaces(7)`, `ip-netns(8)`, `veth(4)`, and `ip-link(8)`, so they map directly to what container runtimes automate rather than to a vendor-specific wrapper. If your VM is remote, keep a separate management session open before changing forwarding or firewall state. You do not need a running Kubernetes cluster to complete this module, but you should read Kubernetes 1.35+ networking documentation alongside the labs so you can translate `kd-blue` into `pod sandbox` vocabulary.

Kubernetes networking problems often look like application problems at first contact. A request times out, a readiness probe flips, or a pod can reach its sidecar but cannot reach a database. The YAML may look fine, DNS may resolve, and the Service may have endpoints, yet the packet still has to cross ordinary Linux machinery on the node. For pods using separate network namespaces, it must leave the pod network namespace, traverse a virtual Ethernet peer, enter a bridge or routing path, pass forwarding policy, and return through a path that the kernel can match to the original flow. (By contrast, a pod with `hostNetwork: true` has [no network namespace of its own](https://kubernetes.io/docs/reference/kubernetes-api/core/pod-v1/) and shares the host's interfaces and port space.)

That path is easy to ignore because Kubernetes presents a clean network model. Each pod gets an IP address, containers in the same pod share `localhost`, and pod-to-pod communication is supposed to work without manual port coordination. The model is real, but Linux still implements it with namespaces, devices, routes, and plugin actions. When a container runtime asks a CNI plugin to attach a pod to the network, the plugin manipulates the same primitives you can create with `ip netns`, `ip link`, `ip addr`, and bridge commands. The official Kubernetes networking documentation describes pods as having their own network namespace shared by containers in the pod; the CNI specification defines how runtimes hand namespace paths to plugins during `ADD` and `DEL` operations. ([Kubernetes cluster networking](https://kubernetes.io/docs/concepts/cluster-administration/networking/), [CNI SPEC](https://github.com/containernetworking/cni/blob/main/SPEC.md))

The operational payoff is speed under pressure. If you can describe where a packet is supposed to be at each step, you can decide which namespace to enter, which interface to inspect, which route table matters, and which counters should move. Without that model, node networking becomes a pile of names such as `eth0`, `cni0`, `docker0`, `veth1234`, and `flannel.1`. With the model, those names become evidence that either confirms or rejects a specific packet path.

This module also prepares you for the next lesson on iptables and netfilter. Namespace and veth debugging tells you whether the packet reached the host forwarding path. Netfilter debugging tells you what the host did with the packet after it arrived there. Keeping those questions separate prevents random fixes, such as changing a Service when the pod's interface is down, or flushing firewall rules when the namespace has no default route.

### Incident vignette: the probe passes, the client fails

**Hypothetical scenario:** A platform engineer debugs a payment API on Kubernetes 1.35+. The Pod is Ready, its `exec` readiness probe runs a command in the container that succeeds against `127.0.0.1:8080`, and `kubectl logs` shows the server started. A different microservice in another Pod reports connection timeouts to the payment Pod IP `10.244.18.44`. The engineer checks the node and sees plenty of free ports on the host, because the host namespace is not the pod namespace. Inside the payment Pod network namespace, `ss -lntup` shows the process listening on `0.0.0.0:8080`, which explains why the localhost probe passes. A route check with `ip route get 10.244.18.44` from the client pod shows a plausible path through the cluster CNI, but `ip -br link` on the payment pod reveals `eth0` is `DOWN` for administrative reasons after a partial CNI rollback.

Different observers test different namespaces. The `exec` probe never left the pod network stack through `eth0`. An `httpGet` probe would have failed here, because the kubelet sends it [to the pod IP by default](https://kubernetes.io/docs/concepts/workloads/pods/probes/). Meanwhile, the client failure is about cross-pod L3 connectivity. The fix is not to increase probe timeouts. The fix is to bring up the pod interface, confirm the veth peer on the host is bridge-attached, and verify counters move. This module teaches you to ask which namespace each piece of evidence belongs to before you change higher-level objects.

## Core: A Network Namespace Is a Full Stack

A Linux network namespace is not just a label on an interface. It is an isolated instance of the networking resources that a process sees: network devices, IPv4 and IPv6 protocol stacks, route tables, neighbor tables, socket port numbers, selected `/proc` and `/sys` networking views, and firewall state. The `network_namespaces(7)` manual page describes that isolation as a partition of networking resources, and the practical result is that two processes in different network namespaces can both bind TCP port 8080 without colliding.

The default host namespace is simply the namespace where normal system services start. When you run `ip addr` in an ordinary shell, you are looking at the devices and addresses in that default namespace. When you run `ip netns exec red ip addr`, you are asking the same `ip` tool to inspect a different network stack. The command did not change the meaning of addresses, routes, or links; it changed the network universe that those objects belong to.

That distinction matters most when a failure report says "the node has a route" or "the interface is up." Which namespace owns the route, and which namespace owns the interface? A pod process does not use the host's route table unless it is running in the host network namespace. A host shell does not see the pod's renamed `eth0` directly after the pod end of the veth pair is moved into the pod namespace. Correct troubleshooting starts by locating the relevant process, then inspecting the network namespace that process actually uses.

Named namespaces are convenient for learning because `ip netns` gives them stable names. Production runtimes differ: containerd's Kubernetes sandboxes get generated names such as `cni-4d77544e-...`, while other tools leave the namespace unnamed. The path `/proc/<pid>/ns/net` reaches both kinds. The same rules apply in both cases. A namespace can be entered, inspected, connected, and removed, but no packet can cross the isolation boundary unless a device, route, socket, or kernel facility creates a path.

```mermaid
flowchart TB
    subgraph HostNS["host network namespace"]
        HLO["lo"]
        HETH["eth0 or ens*"]
        HROUTE["host route table"]
        HFW["host forwarding and firewall view"]
        HVETH["veth-red-host"]
    end

    subgraph RedNS["red network namespace"]
        RLO["lo"]
        RETH["eth0 renamed from veth-red"]
        RROUTE["red route table"]
        RPORTS["red socket port space"]
    end

    RETH <--> HVETH
    HVETH --> HFW
    HFW --> HROUTE
    HROUTE --> HETH
```

The diagram shows the key separation. The host owns its ordinary external interface and host-side virtual interface. The namespace owns its loopback, container-facing interface, route table, and port space. A packet from the namespace must first leave through `eth0`, appear on the host-side veth, and then be handled by the host bridge or routing path. If any one of those objects is absent, down, or incorrectly addressed, the next object in the chain never sees the packet.

The namespace is also a security boundary, but it is not a complete security policy by itself. It prevents ordinary processes in one namespace from seeing and binding network resources in another namespace. It does not decide which traffic should be allowed between namespaces once you connect them. That job belongs to link configuration, routing, bridge behavior, firewall rules, network policy implementations, and capability boundaries such as whether a process can create or move network devices.

### Anatomy: what lives inside one namespace

Use this ASCII map when you need to explain "what's in the box" during an incident review. Every label corresponds to a command surface you will use later in the module.

```
+------------------------------------------------------------------+
|  network namespace (e.g. pod sandbox, or `ip netns` lab name)     |
|                                                                   |
|  +-----------+    +-------------------------------------------+  |
|  | lo        |    | eth0 (often a veth peer renamed in-ns)   |  |
|  | 127.0.0.1 |    | pod IP e.g. 10.244.2.17/24               |  |
|  +-----------+    +------------------+------------------------+  |
|                                        | L2 peer cable (veth)   |
|  route table (namespace-local)         v                        |
|  neighbor/ARP cache (namespace-local)     host-side veth peer   |
|  socket port space (namespace-local)          in host namespace |
|  netfilter/conntrack view (namespace-local)                     |
+------------------------------------------------------------------+
```

**Pause and predict:** If a process in namespace A binds port 80, does namespace B see anything on port 80?

<details>
<summary>Check your prediction</summary>

No. A process in namespace B does not see namespace A's listening socket. Port binding is per network namespace. That is why two pods on the same node can both use containerPort 8080, while two containers in the same pod cannot bind the same address and port unless they use different addresses or socket options.
</details>

| Term | Meaning in this module |
|---|---|
| Network namespace | Isolated network stack: devices, routes, ports, neighbors |
| Named netns | Handle under `/var/run/netns` via `ip netns add` |
| veth pair | Two linked virtual interfaces; frame ingress on one egresses on the other |
| Bridge | Host L2 switch; gateway IP usually on bridge, not on every veth |
| Host datapath | Bridge, routes, forwarding, and NAT outside the pod netns |
| CNI `ADD` | Plugin call that creates connectivity for a sandbox path |

## Core: Inspecting and Managing Named Namespaces

The `ip-netns(8)` interface gives administrators a readable workflow for named network namespaces. `ip netns add red` creates a namespace and a named handle backed by a bind mount under `/var/run/netns`. `ip netns list` shows handles known to the `iproute2` namespace directory. `ip netns exec red COMMAND` runs a command with the network namespace changed for that process. These commands are wrappers around kernel namespace concepts, but the wrapper is useful because it keeps lab work repeatable.

Start every namespace inspection with link state, address state, and routes in that order. Link state answers whether the kernel would attempt to transmit on the interface. Address state answers whether the namespace has a usable source address on that link. Route state answers where the namespace will send a destination. If you skip directly to `ping`, you receive one failure message that could represent many causes, and you still have to walk backward through those layers.

Loopback deserves special attention because it is easy to forget. A new namespace has a loopback device, but it is administratively down. Until it is up, a new namespace cannot reach `127.0.0.1`, and not even its own `eth0` address, because the kernel delivers local traffic over loopback. Container runtimes bring loopback up during setup because applications expect it. In a manual lab, you must do that yourself, and seeing that step makes the runtime's work less mysterious.

Namespace lifetime can also surprise people. A named namespace remains available while the bind mount under `/var/run/netns` exists, even if no user shell is currently inside it. A namespace tied only to a process disappears when the final process using it exits. Devices follow their own lifetime rules: a physical NIC can belong to only one network namespace at a time and returns to the initial namespace when freed, while veth devices inside a freed namespace are destroyed with it. That difference is important when cleanup leaves some interfaces visible and others gone.

### Worked example: create, inspect, delete

Run this sequence on Ubuntu 24.04. Read the output as a state report rather than as proof of connectivity. The first listing shows `lo` with `state DOWN`. After the `up`, the state is `UNKNOWN`, which is normal for loopback: look for the flag `UP` between the angle brackets. The route table prints nothing.

```bash
sudo ip netns add kd-red
sudo ip netns exec kd-red ip link show
sudo ip netns exec kd-red ip link set lo up
sudo ip netns exec kd-red ip addr show
sudo ip netns exec kd-red ip route show
sudo ip netns delete kd-red
```

A namespace with only loopback up can reach itself but nothing outside itself. A namespace with an Ethernet interface up but no IP address can exchange Ethernet frames but cannot originate ordinary IPv4 traffic. A namespace with an address but no matching route may answer traffic on the same subnet while failing every off-subnet destination. Each observation narrows the search.

For production pods, the name in `ip netns list` does not tell you which pod it belongs to, and some runtimes register no name at all. You can always identify the network namespace through the workload process. Container runtimes and CRI tools expose the sandbox process in different ways, but the kernel path is always visible once you have the process ID: `/proc/<pid>/ns/net`. Tools such as `nsenter --net=/proc/<pid>/ns/net` can enter that namespace, and CNI runtimes pass namespace paths to plugins so the plugin knows where to place the container-side interface.

| Command | What it proves | What it does not prove |
|---|---|---|
| `ip netns list` | Named handles registered under `/var/run/netns` | That every pod uses a named namespace |
| `ip netns exec NS ip link` | Link inventory inside `NS` | End-to-end connectivity |
| `ip netns exec NS ip route get DST` | Kernel forwarding plan for `DST` | That the remote host replied |
| `ls -l /proc/PID/ns/net` | Which namespace object a process uses | Plugin configuration correctness |

**Pause and predict:** You see `kd-red` in `ip netns list`, but `ip netns exec kd-red ip link` fails with `setting the network namespace "kd-red" failed`. What are two different root causes that fit that symptom?

<details>
<summary>Check your prediction</summary>

The end of the message separates them:

- `Operation not permitted`: you ran the command without `sudo`. Listing names needs no rights, entering a namespace does.
- `Invalid argument`: the name is stale. The file under `/run/netns` still exists, but the namespace is no longer mounted on it, for example because the mount was removed and the file was not. `ip netns list` only lists file names, so it still shows the entry. `sudo ip netns delete kd-red` removes it.

`Cannot open network namespace "kd-red": No such file or directory` is a third case: the name does not exist at all.
</details>

## Core: Veth Pairs as the Namespace Boundary Cable

A veth pair is a pair of virtual Ethernet interfaces created together. The `veth(4)` manual page describes the pair as a mechanism where packets transmitted on one device are immediately received on the other. That behavior makes a veth pair feel like a short cable with two plugs. Put one plug in the namespace and keep the other on the host, and the isolated stack now has a Layer 2 path to something outside itself.

The pair itself does not assign IP addresses, create default routes, provide DNS, or choose firewall policy. It only transports frames between its two ends. This simplicity is useful because it lets you test the boundary in small pieces. If a namespace cannot ping the host-side veth address on the same subnet, the problem is likely link state, addressing, neighbor discovery, or the veth relationship. You do not need to investigate DNS, Services, or external routers yet.

Names can be misleading during veth debugging. You might create `veth-red` and `veth-host`, then move `veth-red` into the namespace and rename it `eth0`. The host no longer shows `veth-red` by that name because that end is now owned by a different namespace. Container runtimes often generate host-side names that look random, such as `vetha1b2c3d4`. During troubleshooting, use peer relationships, interface indexes, MAC addresses, bridge membership, and packet counters rather than trusting that names will be friendly.

Deleting either end of a veth pair deletes the pair. Moving one end does not delete it; it only changes namespace ownership. Bringing one end up does not automatically bring the other end up, and [while either end is down, the link state of the pair is down](https://man7.org/linux/man-pages/man4/veth.4.html). A complete direct-link setup needs both ends up, compatible addresses on the same subnet, and routes that match the intended traffic.

### Worked example: direct host-to-namespace link

This pattern uses a pod-like `10.244.0.0/16` address on a lab subnet. It is the smallest useful namespace network.

```bash
sudo ip netns del kd-red 2>/dev/null || true
sudo ip link del kd-red-host 2>/dev/null || true

sudo ip netns add kd-red
sudo ip link add kd-red-host type veth peer name kd-red-eth
sudo ip link set kd-red-eth netns kd-red
sudo ip netns exec kd-red ip link set kd-red-eth name eth0

sudo ip addr add 10.244.10.1/24 dev kd-red-host
sudo ip link set kd-red-host up
sudo ip netns exec kd-red ip addr add 10.244.10.2/24 dev eth0
sudo ip netns exec kd-red ip link set lo up
sudo ip netns exec kd-red ip link set eth0 up
sudo ip netns exec kd-red ping -c 3 10.244.10.1
ping -c 3 10.244.10.2
```

Both pings end with `3 packets transmitted, 3 received, 0% packet loss`. The namespace can reach the host-side veth address because both ends are on the same subnet and both links are up. Nothing in that setup says the namespace can reach the internet or another namespace. A default route and a forwarding path would still be required for off-subnet destinations.

Troubleshooting a direct veth link should be mechanical. In the namespace, check `ip -br link`, `ip -br addr`, `ip route`, and `ip neigh`. On the host, check the host-side veth link, address, and packet counters with `ip -s link show dev kd-red-host`. If transmitted packets increase on the namespace side but received packets do not increase on the host side, you likely have the wrong interface or a down peer. If counters move but ARP remains incomplete, inspect addresses and subnet masks. When you have finished, remove the example:

```bash
sudo ip netns del kd-red
sudo ip link del kd-red-host 2>/dev/null || true
```

Deleting the namespace destroys the veth end inside it, and with it the host end. The kernel does this a moment later, so the second command only makes sure.

| Symptom | First check | Likely cause |
|---|---|---|
| `ping` says "Network is unreachable" | `ip route get DST` inside namespace | Missing route or wrong source selection |
| `ping` says "Destination Host Unreachable" after about three seconds | `ip neigh` inside namespace, then `ip -br link` on both sides | Nobody answers ARP: missing host, a port outside the bridge, or a peer end that is down (`NO-CARRIER`) |
| `ping` prints nothing until its summary | `ip -s link` on both sides | The neighbor is known, but packets or replies get lost further along |
| Interface exists, zero counters | `ip -br link` both sides | One veth end not up, or peer never moved |

### Comparing direct veth and bridge designs

Operators sometimes ask whether they should assign the gateway on the host-side veth or on a bridge. The answer depends on how many isolated namespaces must share a L2 domain on one node. A direct veth is appropriate for a single sandbox attached to the host for teaching or for special host-port patterns. A bridge is appropriate when many pods on the same node must reach each other at L2 without hairpinning through the host IP stack for every frame.

| Design | Best for | Gateway IP location | Typical Kubernetes analogue |
|---|---|---|---|
| Direct veth host to pod | Single attachment, minimal switching | Often on host-side veth for /30-style links | Less common for multi-pod nodes |
| Bridge + veth ports | Many pods on one node L2 segment | On bridge device (`cni0`, `kd-br0`) | bridge CNI plugins, early docker0 |
| Routed without bridge | Large clusters, L3 pod networks | On node or fabric, not on veth | Calico BGP, cloud routed ENI |

Neither design removes the need for routes. Even on a bridge, each namespace still needs its own address and usually a default route pointing at the bridge IP. Skipping the default route is a frequent copy-paste error when learners recreate only the interface half of a CNI `ADD` result.

## Core: Bridges and Multi-Pod Segments on One Node

A direct veth pair is useful for one namespace, but container hosts usually need many isolated workloads on the same node. A Linux bridge provides that shared Layer 2 segment. The kernel bridge documentation describes a bridge as a device that connects network segments and forwards frames based on destination MAC addresses. In a container topology, the bridge is the local switch, and each host-side veth end is a switch port.

The bridge pattern changes the host-side veth role. Instead of assigning an IP address to every host-side veth, you attach each host-side veth to the bridge. The bridge receives the gateway address for the namespace subnet, and each namespace points its default route at that bridge address. This is the pattern behind names such as `docker0` and `cni0`, although production plugins add IP address management, firewall rules, overlay or routing integration, and cleanup logic.

Layer 2 forwarding and Layer 3 routing are different jobs. A bridge can forward a frame from one namespace port to another namespace port when both namespaces are on the same bridge subnet. The host must route and forward if the destination is outside that subnet. If the destination is beyond the host, source NAT may also be required so return traffic knows how to get back. A working bridge ping does not prove that egress routing and NAT are correct.

```mermaid
flowchart LR
    subgraph PodA["namespace kd-blue"]
        BETH["eth0 10.244.50.2/24"]
    end

    subgraph PodB["namespace kd-green"]
        GETH["eth0 10.244.50.3/24"]
    end

    subgraph Host["host namespace"]
        BVETH["veth-blue-host"]
        GVETH["veth-green-host"]
        BR["kd-br0 10.244.50.1/24"]
        ROUTE["host routing and optional NAT"]
    end

    BETH <--> BVETH
    GETH <--> GVETH
    BVETH --> BR
    GVETH --> BR
    BR --> ROUTE
```

The bridge also creates new debugging evidence. `ip -br link show master kd-br0` shows which interfaces are ports of this bridge. `bridge fdb show br kd-br0` shows its forwarding database: entries marked `permanent` belong to the bridge or its ports, entries marked `static` are manually configured (non-aging) entries, and unmarked dynamic entries were learned from frames when port learning is enabled ([`bridge(8)`](https://man7.org/linux/man-pages/man8/bridge.8.html)). `ip addr show kd-br0` confirms the gateway address. If two namespaces on the same bridge cannot ping each other, inspect bridge membership and FDB learning before investigating the upstream route. Their traffic should not need to leave the bridge subnet.

Bridge timing can cause brief confusion. A Linux bridge may learn MAC addresses only after traffic flows. In most container bridge topologies, spanning tree is disabled and ports forward quickly. Even then, the first ping may trigger ARP or neighbor discovery, so watch both `ip neigh` and counters. The useful question is whether each object learns the next object's address at the moment traffic tries to cross it.

### MTU belongs to every device on the path

An MTU mismatch is a classic silent failure: small packets pass, large ones disappear. A router can answer an oversized packet with "fragmentation needed". A veth pair or a bridge forwards frames, not routed packets, so it [drops a frame that is too long for the next device](https://github.com/torvalds/linux/blob/master/net/core/dev.c) and sends no such answer. Lowering the MTU on the host side only, and leaving the pod's `eth0` at 1500, therefore *creates* the fault. Change both ends of each cable:

```bash
set_mtu() {
  local side
  for side in blue green; do
    sudo ip netns exec "kd-$side" ip link set eth0 mtu "$1"
    sudo ip link set "veth-$side-host" mtu "$1"
  done
}
set_mtu 1450
ip -o link show kd-br0 | grep -o 'mtu [0-9]*'
sudo ip netns exec kd-blue ping -c 1 -M do -s 1422 10.244.50.3
sudo ip netns exec kd-blue ping -c 1 -W 1 -M do -s 1423 10.244.50.3
set_mtu 1500
```

The bridge follows its ports by itself, as long as nobody has set its MTU by hand, and prints `mtu 1450`. The first ping fits: 1422 bytes of data, 8 bytes of ICMP header, and 20 bytes of IPv4 header are 1450. The second one fails with `ping: local error: message too long, mtu=1450` on Ubuntu 24.04 (or `ping: sendmsg: Message too long` on Ubuntu 26.04 with newer `iputils-ping`). That is the good failure: the sender knows the limit, and TCP then uses smaller segments.

In Kubernetes 1.35+ clusters, CNI plugins and node configuration often coordinate pod interface MTU with the node uplink. During incidents, compare `ip link show` MTU values on the pod interface, host veth, bridge, and node egress interface before you blame DNS or application timeouts.

## Core: Routes, Forwarding, and NAT on the Host

IP routing inside a namespace follows the same rules as IP routing on a host. The kernel chooses an output interface and next hop based on the route table visible inside that namespace. A route such as `default via 10.244.50.1 dev eth0` says that off-subnet traffic should leave through the namespace interface and use the bridge address as the next hop. If that route is missing, traffic to external destinations fails before it ever reaches host forwarding.

Neighbor discovery is the Layer 2 lookup that makes the route usable. For IPv4, the namespace must resolve the next-hop IP address to a MAC address with ARP. For IPv6, it uses Neighbor Discovery. If `ip route` looks correct but `ip neigh` shows `FAILED` or `INCOMPLETE`, the packet is stuck before Layer 3 forwarding. In a bridge topology, that usually points to a down link, wrong subnet, missing bridge membership, or filtering that blocks ARP frames.

Host forwarding is separate from namespace routing. A namespace can have a default route to the bridge, and the host can receive the packet, but the host still needs forwarding enabled to route between interfaces. On Linux, IPv4 forwarding is controlled by `net.ipv4.ip_forward`, documented in the kernel IP sysctl guide. Kubernetes node setup normally handles this through distribution packages, kubelet, or plugin configuration, but manual labs make the dependency visible.

NAT is another separate question, and conntrack views are namespace-local in important ways. Each namespace has its own NAT rules, which `iptables -t nat -S` prints, and its own table of tracked connections, which `conntrack -L` prints (package `conntrack`). In the host namespace you see the host's; to see those of a pod, enter its namespace. A pod may have no SNAT rule in its namespace while the host POSTROUTING chain masquerades egress from `10.244.0.0/16`. Symmetrically, a policy you add only inside a lab namespace will not fix host-level return-path drops.

Troubleshooting improves when you avoid mixing these layers. Ask first whether the namespace can reach its gateway. If not, inspect links, addresses, bridge membership, and neighbor state. Ask next whether the host forwards the packet. If not, inspect forwarding sysctls and firewall policy. Ask last whether replies can return. If not, inspect routes on the far side or the NAT policy on the host. This sequence keeps a single timeout from turning into a broad search across every networking component.

Route lookup commands are especially useful because they force the kernel to tell you the decision it would make for a specific destination. Inside a namespace, `ip route get 10.244.50.1` answers the gateway case, while `ip route get 1.1.1.1` answers the off-subnet case. The output includes the chosen device and the selected source address. The word `cache` below it does not mean that the answer came from a cache. If that output contradicts your diagram, fix the route model before collecting packet captures.

Neighbor table output gives you the next lower layer of evidence. A correct route to a directly connected next hop still needs a resolved link-layer destination. In an IPv4 lab, an incomplete neighbor entry for the bridge gateway means the namespace tried to resolve the gateway MAC but did not receive an ARP answer. That points to bridge membership, link state, subnet mismatch, or filtering of ARP frames. It does not point to DNS or a Kubernetes Service, because the packet has not reached those layers.

`ip netns identify` tells you under which name the current namespace is registered. That helps when you have a long-running `ip netns exec` session and need to confirm you are not accidentally back in the host namespace, where the command prints an empty line. Namespace membership is an attribute of a process, not of a terminal window. The number in `net:[...]` identifies the namespace itself, with or without a name:

```bash
sudo ip netns exec kd-blue ip netns identify
sudo ip netns exec kd-blue readlink /proc/self/ns/net
stat -L -c %i /run/netns/kd-blue
readlink /proc/self/ns/net
```

The first command prints `kd-blue`. The next two show the same number, and the last one, your shell on the host, a different one.

## Core: CNI and Kubernetes 1.35+ Map to the Same Objects

Kubernetes defines the network model, but it delegates much of the node-level implementation to the container runtime and network plugin. In practical terms, the runtime creates or identifies the pod sandbox namespace, then calls a plugin with enough information for the plugin to attach that namespace to the node network.

CNI is intentionally about interfaces and connectivity rather than about every possible cluster behavior. The spec defines operations such as `ADD`, `DEL`, and `CHECK`, along with environment variables and JSON configuration. A bridge-style plugin can create a veth pair, move one end into the pod namespace, configure addresses and routes, attach the host side to a bridge, and return the resulting interface information. More advanced plugins may program routes, eBPF maps, encapsulation devices, or policy objects, but the namespace boundary still has to be connected.

This is why pod troubleshooting often begins below Kubernetes objects. A pod can exist in the API while its sandbox network is not configured correctly on the node. The kubelet may report plugin errors when CNI setup fails, but sometimes the symptom appears later as a data-plane issue. If you know the manual pattern, you can inspect whether the pod namespace has an interface, whether the host side exists, whether the route is correct, and whether the plugin-created bridge or datapath knows about the endpoint.

```mermaid
sequenceDiagram
    participant K as kubelet
    participant R as container runtime
    participant N as pod network namespace
    participant C as CNI plugin
    participant H as host datapath

    K->>R: create pod sandbox
    R->>N: create or open network namespace
    R->>C: CNI ADD with namespace path and config
    C->>H: create host-side device, bridge, route, or datapath entry
    C->>N: move peer into namespace, set address, route, and link up
    C-->>R: return interface and IP result
    R-->>K: sandbox network ready
```

The sequence diagram is not a promise that every plugin uses a Linux bridge. Some plugins route directly, some use overlays, some use eBPF forwarding, and some integrate with cloud provider networking. The stable lesson is the boundary. A pod process needs a network namespace, an interface inside that namespace, an address, and a route. The host or datapath needs a corresponding endpoint and forwarding behavior. If those facts are not true, higher-level Kubernetes objects cannot make packets move.

> **Host-only vs cluster fork:** The commands below inspect a live Kubernetes node and need `kubectl` plus `crictl`/`jq` on the node. Pick your path before running anything:
>
> - **Killercoda lab / local Linux host:** The linked lab `linux-3.3-network-namespaces` is an Ubuntu host scenario without a cluster. Complete the exercise below in a VM of your own and read this block as a worked example — nothing here is required for the host path.
> - **Optional cluster path:** If you have a local [`kind`](https://kind.sigs.k8s.io/) cluster or an existing cluster with node access, run the commands below live on it.
> - **Skip-as-read:** Without a cluster, read the commands as illustrative; pod names, sandbox PIDs, and namespace paths will differ on any real cluster.

On a node running Kubernetes 1.35+, useful evidence commands include:

```text
# Pod IP and node placement from the API (requires kubectl — not Ubuntu 24.04 lab baseline)
kubectl get pod -o wide

# Sandbox process and namespace path (requires crictl + jq on the node)
sudo crictl pods --name my-pod -q | head -1 | xargs -I{} sudo crictl inspectp {} | jq '.info.pid'

# Enter the pod network namespace when you know the sandbox PID
sudo nsenter --net=/proc/<sandbox-pid>/ns/net ip -br addr
sudo nsenter --net=/proc/<sandbox-pid>/ns/net ip route
```

Use `inspectp` for a sandbox: `crictl inspect` expects a container ID and answers `NotFound`. Replace `<sandbox-pid>` with the sandbox process ID from your runtime. The exact CRI tooling varies, but the namespace path format is stable. Install `kubectl`, `crictl`, and `jq` on production nodes; they are illustrated here, not required for the Ubuntu 24.04 lab blocks in this module.

### CHECK operations and partial failure

The CNI specification also defines `CHECK`, which asks a plugin to verify that networking for a sandbox still matches configuration. The [interface between kubelet and runtime](https://github.com/kubernetes/cri-api/blob/master/pkg/apis/runtime/v1/api.proto) has no call for it, so it depends on the runtime whether anybody asks. Do not expect a pod to report that its datapath broke after a successful `ADD`. Your manual equivalent is to run the namespace inspection table from this module: links, addresses, routes, neighbors, and host bridge membership.

Partial failures are common during upgrades. A plugin might recreate the host-side veth while the namespace still holds an old `eth0` name from a previous attempt, or vice versa. When that happens, do not assume the API name `eth0` inside the pod is wrong; verify with `ip -br link` inside the netns. If the interface exists under another name, your routing commands may still reference `eth0` and fail even though some device is up.

### Service traffic is still namespace traffic

ClusterIP Services on Kubernetes 1.35+ are implemented above the pod namespace boundary using kube-proxy or equivalent datapath programs in iptables, nftables, or IPVS on the node. That matters for this module because a pod can have perfect pod-interface connectivity yet still fail a Service connection when netfilter rules are wrong. Keep the separation: this module proves whether traffic can enter and leave the pod network namespace correctly. Module 3.4 proves what the host does with the packet afterward, including DNAT toward endpoints and reverse-path filtering.

Kubernetes also changes how you think about port conflicts. Containers within the same pod share one network namespace, so they share one port space. Two containers in the same pod cannot both bind the same IP and TCP port unless they use different addresses or socket options that allow it. For pods using separate network namespaces, containers in different pods can bind the same port because they live in different pod namespaces; a pod with `hostNetwork: true` has [no network namespace of its own](https://kubernetes.io/docs/reference/kubernetes-api/core/pod-v1/) and shares the host's port space. This behavior is a direct consequence of network namespace isolation, not a special Service feature.

## Core: Packet Traces, Captures, and Dangling Veth Halves

When a pod or lab namespace cannot reach a destination, trace the packet as a set of ownership transitions. First, the process sends through the namespace socket table. Second, the namespace route table chooses an output device and next hop. Third, the namespace resolves the neighbor and transmits through its veth end. Fourth, the host-side peer receives the frame. Fifth, the bridge or host route path forwards it. Sixth, firewall and NAT policy may accept, drop, or rewrite it. Finally, the return packet must find a valid reverse path.

Each transition has a command that answers one narrow question. `ss -lntup` inside the namespace answers whether a service is listening in the namespace's port space. `ip route get DEST` inside the namespace answers which interface and source address the kernel would choose. `ip neigh` answers whether the next hop resolved. `ip -s link` on both veth ends answers whether packets and errors are moving. `ip link show master BRIDGE` and `bridge fdb` answer whether a bridge sees the host-side port and learned MAC addresses.

For routed or egress traffic, move to host-level evidence only after the namespace evidence says the packet left. `sysctl net.ipv4.ip_forward` answers whether IPv4 forwarding is enabled. Firewall counters answer whether policy sees and handles the packet. NAT counters answer whether source rewriting is occurring. A packet capture on the bridge, veth, or external interface can prove which step is last visible, but captures are most useful after you have predicted what each interface should see.

### Finding the other end of a dangling veth

CNI plugin failures sometimes leave a host-side `veth*` interface without an obvious pod owner. A veth end cannot outlive its peer, because deleting one deletes both. So the other end still exists, in some namespace that something keeps alive. Find it, with the lab's own port as the example:

```bash
HOST_VETH=veth-blue-host
ip link show dev "$HOST_VETH"
sudo ethtool -S "$HOST_VETH" | grep peer_ifindex
PEER=$(cat "/sys/class/net/$HOST_VETH/iflink")
sudo ip netns exec kd-blue ip -o link | grep "^$PEER:"
```

```text
29: veth-blue-host@if28: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue master kd-br0 state UP mode DEFAULT group default qlen 1000
    link/ether 82:18:45:9e:f4:38 brd ff:ff:ff:ff:ff:ff link-netns kd-blue
     peer_ifindex: 28
28: eth0@if29: <BROADCAST,MULTICAST,UP,LOWER_UP> ...
```

Your numbers differ. `@if28` says that the peer is interface number 28 in another namespace, and `link-netns` names that namespace. `ip link` does not print the word `peer_ifindex`; that is [a statistic of the driver, which `ethtool -S` shows](https://man7.org/linux/man-pages/man4/veth.4.html). Interface numbers are counted per namespace, so the same number can exist in several of them. Trust the namespace first and the number second.

If you see `link-netnsid 3` instead of a name, the namespace has no name. `sudo lsns -t net -o NS,NETNSID,NPROCS,PID,COMMAND` lists the namespaces that have processes, with this number. Enter the right one with `sudo nsenter --net=/proc/<pid>/ns/net ip link`. Delete the host end only when you know who owns the peer: deleting it cuts that namespace off.

This prediction-first habit is the difference between debugging and browsing output. Before running a command, say what result would confirm your model and what result would reject it. If the namespace route says traffic should leave `eth0`, counters on `eth0` should increase. If the host-side veth is attached to `kd-br0`, bridge FDB entries should appear after traffic. If the bridge is the namespace default gateway, ARP for the gateway should resolve to the bridge MAC. If the far network has no route back, NAT or route propagation must explain return traffic.

Packet captures are powerful, but they are easy to misuse. Capturing on every interface at once creates noise and can hide the missing step. A better approach is to predict the next interface that should see the packet, then capture there. For a bridge lab, start inside the namespace with `tcpdump`, then compare the ingress and egress host-side veth ports before moving to the bridge device and (if routing is involved) the external interface. A quiet capture on the bridge device itself does not prove a port-to-port frame was dropped: in [`br_handle_frame_finish`](https://github.com/torvalds/linux/blob/v6.8/net/bridge/br_input.c#L140-L216), unicast frames forwarded between ports go through `br_forward()` and are passed up to the bridge device (`br_pass_frame_up()`) only when `local_rcv` is set (for example, when the bridge is in promiscuous mode or the frame is locally destined—`tcpdump` enables promiscuous mode by default, so this applies to captures taken with [`-p` / `--no-promiscuous-mode`](https://man7.org/linux/man-pages/man1/tcpdump.1.html)). Comparing captures on the ingress and egress ports directly locates where forwarding stopped.

Finally, separate persistent desired state from observed Linux state. Kubernetes objects describe what the control plane wants. The `ip` and `bridge` commands show what the node kernel currently has. During an incident, those states can diverge because a plugin failed, cleanup was incomplete, or a node reboot restored only part of the configuration. You need both views, but do not let a valid Deployment, Pod, or Service manifest convince you that the node datapath is correct.

## Core: Reading Node Evidence Without Guessing

Production nodes rarely give you a tidy `ip netns list` that matches pod names. Your job is to correlate three independent inventories: API objects, runtime sandboxes, and kernel objects. Start from the symptom IP or pod name, then walk downward until one layer contradicts the layer above.

**Orphaned handles under `/run/netns`.** Named namespaces are bind mounts in this directory (`/var/run` is a link to `/run`):

```bash
ls -l /run/netns/
ip netns list
```

If `ip netns list` shows a name that no pod or sandbox seems to own, ask whether a process still uses the namespace before you delete the name. With the lab's namespace:

```bash
sudo ip netns pids kd-blue
stat -L -c %i /run/netns/kd-blue
sudo lsns -t net
```

The first command prints nothing here, because no process runs in `kd-blue`; only the name keeps it alive. The number from `stat` is the one in the column `NS` of `lsns` and in `readlink /proc/<pid>/ns/net`. `readlink` on the file in `/run/netns` prints nothing, because that file is a mount and not a link.

[`ip netns delete` removes the name, and the namespace lives on until its last user is gone](https://man7.org/linux/man-pages/man8/ip-netns.8.html). Running containers therefore keep their network, but a tool that needs the name does not. If a sandbox name disappears before `DEL`, the [CNI bridge plugin's `cmdDel`](https://github.com/containernetworking/plugins/blob/v1.10.0/plugins/main/bridge/bridge.go#L836-L859) returns early on `ns.NSPathNotExistErr` after calling `ipamDel()`, so it can release the IP allocation without reaching `TeardownIPMasqForNetworks` to remove its masquerade rule.

**Bridge state when the CNI plugin mis-attached a port.** When pod-to-pod traffic on the same node fails but routes look fine, inspect the bridge ports. Run these commands on a node where the CNI plugin created `cni0`. Use the actual bridge name if yours differs.

```bash
ip -br link show master cni0
bridge fdb show br cni0 | grep -v permanent
```

Do not use `bridge link show master cni0`: on Ubuntu 24.04 it ignores the name and lists the ports of *all* bridges, so a port on the wrong bridge looks right. Plain `bridge link` is safe, because it prints the bridge of every port after the word `master`. The [manual page of that version](https://github.com/iproute2/iproute2/blob/v6.1.0/man/man8/bridge.8) sends you to `ip link show master` as well. Newer versions of `bridge`, including Ubuntu 26.04 (`iproute2` 6.19), [do filter by the name](https://man7.org/linux/man-pages/man8/bridge.8.html), but `ip link` gives the right list on both. If the host veth is `UP` but missing from the list, frames never enter the L2 domain. Note also that non-permanent FDB entries can be `static` (manually configured) rather than dynamically learned, and the absence of a learned entry does not by itself prove a frame never arrived: check port learning state (`bridge -d link show dev <veth>` shows `learning on` or `learning off`, per [`bridge(8)`](https://man7.org/linux/man-pages/man8/bridge.8.html)) and capture directly on the port (`tcpdump -ni <veth>`) before concluding the veth is enslaved to `docker0` or a secondary bridge from an older plugin generation.

**When API, runtime, and kernel disagree.** A pod can show `Running` while the sandbox namespace has only `lo` up. Treat that as a failed or partial CNI `ADD`, not as an application bug. Your notebook line should read: "API IP present, sandbox eth0 missing, host veth on cni0 without a known owner" rather than "network flapping." That sentence is enough for a teammate to search plugin logs and kubelet sandbox events without re-running your entire inspection chain.

## Core: Failure Patterns You Should Recognize Early

The most common beginner failure is an interface that exists but is down. The namespace has `eth0`, the address looks correct, and the route looks plausible, but the link state prevents transmission. Bring both ends of the veth pair up and confirm state from both namespaces. Do not assume that assigning an IP address brought the link up, because address configuration and administrative link state are separate operations in `ip-link(8)`.

The second common failure is a missing default route. Same-subnet pings work, which creates false confidence, but off-subnet traffic fails. That is expected if the namespace has no route to destinations beyond its local prefix. Add a default route through the bridge or host-side gateway, then confirm with `ip route get`. If `ip route get` still chooses no path or the wrong path, investigate route priority, conflicting static routes, or policy routing rules that only exist on the host.

The third common failure is bridge membership. The host-side veth exists and is up, but it is not enslaved to the expected bridge. The namespace can transmit into its veth peer, yet no other namespace on the bridge sees frames from it. `ip link show master kd-br0` is the direct check for this condition. If the interface is attached to the wrong bridge, packet captures on the intended bridge will be quiet because the frames never arrived there.

The fourth common failure is forwarding or filtering on the host. The namespace reaches its gateway, and maybe same-node peers work, but traffic beyond the host fails. At that point, inspect IP forwarding and firewall rules in the host namespace. The next module covers netfilter in depth, but this module's boundary is simple: a bridge can connect local namespace ports, while a routed path through the host needs forwarding policy that permits the flow.

The fifth common failure is return-path asymmetry. A packet leaves the namespace and reaches a destination, but replies never come back because the destination or upstream router does not know the namespace subnet. NAT can solve that for egress to the public internet, and routed pod networks solve it by advertising pod CIDRs or programming cloud routes. The correct fix depends on the cluster design. The troubleshooting observation is the same: outbound visibility without return traffic points to reverse routing, NAT, or stateful filtering.

The sixth common failure is incomplete CNI cleanup after a crashed plugin. You may see a host `veth*` without a matching pod, or a pod IP that appears in `kubectl get pod -o wide` while the sandbox namespace lacks `eth0`. Treat that as desynchronization between orchestrator desired state and node datapath state. Your job is to identify whether the runtime still owns the namespace, whether the host port is orphaned, and whether deleting objects through Kubernetes will trigger a proper `DEL` or whether manual intervention is required on the node.

### Walkthrough: bridge gateway on the wrong device

**Pause and predict:** Two namespaces hang on one bridge. Somebody gave the gateway address `10.244.50.1/24` to both host-side veth ends, and none to `kd-br0`. Which of these work: blue to green, blue to the gateway?

<details>
<summary>Check your prediction</summary>

Blue reaches green, because the bridge forwards their frames by MAC address and needs no IP address for it. Neither of them gets an answer from the gateway. Once a veth end is a bridge port, frames that arrive on it belong to the bridge, but the host's routes for `10.244.50.0/24` now point to the ports. [`rp_filter`](https://docs.kernel.org/networking/ip-sysctl.html) has three modes (`0` off, `1` strict mode requiring the incoming interface to be the best reverse path, and `2` loose mode requiring the source to be reachable via any interface), using `max(all, interface)`. Here, however, `kd-br0` has no IPv4 address (`no_addr`), so [`__fib_validate_source`](https://github.com/torvalds/linux/blob/v6.8/net/ipv4/fib_frontend.c#L367-L417) falls into its `last_resort` check and rejects blue's ARP request under **both** strict mode (`1`) and loose mode (`2`). Only when effective `rp_filter` is `0` (off) does the host answer blue's ARP question, and even then it looks for blue through the veth port while blue's ARP reply comes back on the bridge.
</details>

Inspection sequence:

```bash
ip -br -4 addr
ip route show 10.244.50.0/24
ip neigh show
sudo ip netns exec kd-blue ip route get 1.1.1.1
```

Pass condition: the `/24` gateway address appears only on `kd-br0`, the host has exactly one route for the subnet, also on `kd-br0`, and `kd-blue` answers `via 10.244.50.1 dev eth0`. With the fault, the address and a route appear on each port, and blue never gets a `ping` answer. On Ubuntu 24.04 with effective `rp_filter` set to strict (`1`) or loose (`2`) mode, `ip neigh` in `kd-blue` shows `10.244.50.1` as `INCOMPLETE` or `FAILED`. With `rp_filter=0` (off), `kd-blue` resolves `10.244.50.1` (`REACHABLE`/`STALE`) while the host shows `10.244.50.2` as `INCOMPLETE` or `FAILED` on a veth port. Move the address to the bridge.

### Walkthrough: gateway answers, neighbor does not

Symptom: a namespace can ping `10.244.50.1` (the bridge) but not `10.244.50.3` on the same segment. `ip neigh show dev eth0` lists the gateway with a MAC address, and `10.244.50.3` as `INCOMPLETE` or `FAILED`.

```bash
sudo ip netns exec kd-blue ping -c 1 -W 1 10.244.50.3
bridge fdb show br kd-br0 | grep -v permanent
ip -br link show master kd-br0
```

A healthy bridge shows two learned addresses, one on each port, and lists both ports. If you see only blue's address and the last command omits `veth-green-host`, the green port never joined the bridge domain, and blue's ARP question never reached it. Without the `grep`, the forwarding database is never empty: the ports' own addresses are always there, so do not take them for learned ones. Re-enslave the host-side veth with `sudo ip link set veth-green-host master kd-br0` and repeat the ping.

### Walkthrough: requests leave, replies disappear

Symptom: from inside a namespace, `ip route get 1.1.1.1` looks correct and the first ping emits, but no reply arrives; on the host, `sudo tcpdump -ni <uplink> icmp` shows echo requests without replies. Namespace counters on `eth0` increase TX without RX growth on return. Record the source address on the uplink. What would each possible address tell you about the return path?

Check host forwarding, the NAT rule, and the host's route for the reply. The reply only passes through the host, so name the device on which it arrives. Without `iif`, the kernel checks whether the host itself may send from this address, and answers `Network is unreachable`:

```bash
sysctl net.ipv4.ip_forward
sudo iptables -t nat -S POSTROUTING | grep 10.244.50.0/24
UPLINK=$(ip -4 route get 1.1.1.1 | grep -oP 'dev \K\S+')
ip route get 10.244.50.2 from 1.1.1.1 iif "$UPLINK"
```

After Step 6 of the exercise, the last answer contains `dev kd-br0`. While forwarding is `0`, it is `No route to host`.

If the uplink capture still shows source `10.244.50.2`, no source NAT occurred: upstream has no route back to `10.244.50.0/24`, so you need cluster routing or scoped `MASQUERADE` on the host egress interface—not a DNS change inside the pod. If the uplink capture shows the host's own IP, forwarding and outbound NAT already ran; investigate upstream filtering or return routing, and check the host's `FORWARD` chain for the reply direction (Docker and `ufw` set its policy to `DROP`, which `sudo iptables -S FORWARD` shows). By contrast, if `net.ipv4.ip_forward` is `0` or an outbound `FORWARD` drop blocks the request, the uplink capture itself stays empty; enable forwarding only after you understand cluster design.

### IPv6 and dual-stack notes

The same sequence works for IPv6, but the details change. IPv6 forwarding, router advertisements, neighbor discovery, and source address selection have their own sysctls and operational expectations. Do not assume an IPv4 bridge lab proves IPv6 behavior. In Kubernetes 1.35+ clusters that run dual-stack networking, each pod can have addresses for more than one family, and the plugin must satisfy the routing and policy model for each configured family. When you debug dual-stack pods, repeat the namespace inspection per family: addresses, routes, neighbors, and `ip -6 route get`.

### Security and isolation boundaries

Network namespaces reduce accidental and intentional interference between workloads. One namespace cannot directly see another namespace's ordinary interfaces, sockets, routes, or port bindings. For pods using separate network namespaces, that is why two pods can both run a web server on TCP port 8080 and why a sidecar can share `localhost` only with containers in its own pod (whereas `hostNetwork: true` pods have [no network namespace of their own](https://kubernetes.io/docs/reference/kubernetes-api/core/pod-v1/) and share the host's port space). Isolation gives each workload a smaller network view and gives runtimes a place to apply per-workload configuration.

Isolation does not automatically create least privilege. A process with enough capabilities in the owning user namespace may create network devices, change addresses, or alter routes inside its network namespace. A connected veth pair also creates a real communication path, so policy still matters. Kubernetes NetworkPolicy, CNI plugin policy engines, host firewalls, and cloud security controls exist because namespace separation by itself says where objects live, not which flows are acceptable.

Operational cleanup is part of security. A stale namespace, leftover veth, or orphaned bridge can preserve unexpected connectivity or confuse future debugging. Manual labs should include cleanup commands, and production runtimes must handle `DEL` or garbage collection paths carefully. The CNI specification includes cleanup-oriented operations because adding connectivity is only half of the lifecycle. Removing stale resources is what keeps the node's real state aligned with the orchestrator's desired state.

### Operator checklist before you escalate to netfilter

Use this table during a live incident to keep namespace work bounded. If any row fails, fix it before opening the iptables module's tools.

| Step | Command (namespace-first) | Pass condition |
|---|---|---|
| 1 | `ip -br link` inside pod netns | `eth0` is `UP`; `lo` is `UNKNOWN` with the flag `UP` |
| 2 | `ip -br addr` inside pod netns | Expected pod IP is present on `eth0` |
| 3 | `ip route get <dst>` inside pod netns | Chooses `eth0` and plausible gateway for off-subnet |
| 4 | `ip neigh` inside pod netns | Gateway neighbor has a MAC address (`REACHABLE`, `STALE`, `DELAY`), not `FAILED` or `INCOMPLETE` |
| 5 | `ip -s link` on pod `eth0` and host veth peer | TX/RX counters increase during test traffic |
| 6 | `ip -br link show master <bridge>` / `bridge fdb` on host | Host veth is enslaved and learns peer MAC after ping |
| 7 | `sysctl net.ipv4.ip_forward` on host | `1` when routed egress is required |
| 8 | Host `iptables -t nat -S POSTROUTING` (read-only) | Expected SNAT/MASQUERADE for pod CIDR if design uses NAT |

**Pause and predict:** A pod can `curl` a ClusterIP but cannot reach a pod IP on another node. Namespace checks inside the source pod are clean. Will fixing `lo` inside the source pod netns help?

<details>
<summary>Check your prediction</summary>

No. Loopback carries only traffic that stays inside the namespace: to `127.0.0.1`, and to the pod's own addresses. Cross-node pod IP traffic leaves through `eth0` and the host datapath. The next investigation belongs to routes, tunnel devices, or policy on the node and intermediate path, not loopback inside a pod whose local stack already forwards correctly to its gateway.
</details>

### Mapping lab objects to Kubernetes node objects

When you finish the hands-on exercise, you should be able to narrate the mapping without looking at your notes. The bridge `kd-br0` plays the role of `cni0` or another node-local L2 domain. The host-side veth ends are the switch ports. The namespace `eth0` interfaces are pod interfaces with addresses from the pod CIDR, here `10.244.50.0/24`. The default route inside each namespace points at the bridge gateway, matching how many CNIs install a default via the node-local gateway. Host forwarding and MASQUERADE mirror how some clusters provide internet egress for private pod ranges, although many production designs route pod CIDRs without NAT inside the cluster.

That mapping is intentionally imperfect. A Calico VXLAN setup may not use a Linux bridge at all. A Cilium cluster may forward with eBPF programs instead of `bridge fdb`. The debugging method still survives: identify the namespace, identify the first hop interface, identify the host datapath object, then identify policy and routing on the host. The names change; the questions do not.

### Practice scenario: annotate a node diagram

Draw a box for the host namespace and two boxes for pod namespaces. Label `lo`, `eth0`, host veth peers, `kd-br0` or `cni0`, the node default route interface, and the direction of a ping from `10.244.50.2` to `10.244.50.3`. Mark where ARP should occur and where routing by the host should not be required for that east-west case. Then mark where forwarding and NAT would engage for a ping from `10.244.50.2` to `1.1.1.1`. If you cannot place those marks confidently, rerun the bridge lab and update the diagram while watching `bridge fdb` and `ip neigh` after each ping.

## Core: End-to-End Troubleshooting Narrative

Walk through this narrative once on paper, then again on a VM. A developer reports that pod `payments-7d4f9` at `10.244.12.19` cannot reach pod `ledger-5c8aa` at `10.244.12.33` on the same node. Both pods show Ready, and the cluster DNS record for the Service is irrelevant because the test uses pod IPs directly.

You start inside the source pod network namespace. `ip -br link` shows `eth0` is `UP`. `ip -br addr` shows `10.244.12.19/24`. `ip route get 10.244.12.33` selects `eth0` with source `10.244.12.19`, which tells you the kernel intends to send on the pod interface rather than loopback. `ip neigh show dev eth0` lists the gateway or peer MAC as `REACHABLE`. If neighbor state is incomplete, you fix L2 before you touch RBAC or image tags.

Next you inspect the host datapath. `ip link show` for the host veth peer reports `master cni0`, and `ip -br link show master cni0` includes the veth port. You ping from the source pod again and run `bridge fdb show br cni0` to check for a dynamic entry toward the expected port (distinguishing `permanent` device entries and manually added `static` entries). If no dynamic entry appears, confirm port learning is enabled (`bridge -d link show dev <veth>` shows `learning on`, per [`bridge(8)`](https://man7.org/linux/man-pages/man8/bridge.8.html)) and capture on the port (`tcpdump -ni <veth>`) before concluding frames never entered the bridge domain—if the port is silent or missing from `ip -br link show master cni0`, the host-side veth is not enslaved or is attached to a different bridge.

Once the namespace link, address, route, neighbor, and host bridge checks look sound and direct pod-IP traffic still fails, check [`NetworkPolicy`](https://kubernetes.io/docs/concepts/services-networking/network-policies/) (both source egress and destination ingress—if either side does not allow the connection, it will not happen) and host firewall rules, because policy can block the direct pod-IP connectivity itself. Only after direct pod-IP traffic works would you investigate Services or DNS. If the symptom were internet egress instead of same-node pod IP, you would add the forwarding and NAT checks from the operator checklist. That ordering is the core professional habit this module reinforces: namespace first, host datapath and policy second, Service and DNS abstractions third.

If the same symptom occurred across nodes, you would still begin with namespace and host evidence on one failing pod pair before you chased control-plane or CNI chart version skew. Cluster-wide outages exist, but the first node you inspect should yield a concrete broken object such as a down `eth0`, a missing default route, or a veth that never joined `cni0`. That object becomes the search term for other nodes: are they missing the same bridge membership, the same sysctl, or the same plugin version?

When you communicate findings to application teams, translate namespace evidence into impact language without hiding the Linux layer. Instead of "network broken," say "pod `eth0` is down in the sandbox namespace, so traffic never leaves the pod stack despite Ready status." That sentence ties Kubernetes health signals to kernel facts and sets up Module 3.4 to explain whether the host dropped packets after they left the pod.

## Did You Know

- [`ip -n NAME`](https://man7.org/linux/man-pages/man8/ip.8.html) is short for `ip netns exec NAME ip`. This page uses the long form, because it works with every command and not only with `ip`.
- Both ends of a veth pair can be created in their final place: `ip link add eth0 netns kd-a type veth peer name a0 netns kd-b`. The host never sees them, so no name on the host can collide. The [next module](../module-3.4-iptables-netfilter/) builds its network this way.
- A named namespace can have its own DNS settings. If `/etc/netns/NAME/resolv.conf` exists, [`ip netns exec` shows it to the command as `/etc/resolv.conf`](https://man7.org/linux/man-pages/man8/ip-netns.8.html). Without it, the command uses the host's file, and a resolver on the host's `127.0.0.53` does not answer inside the namespace.

## Common Mistakes

| Mistake | Symptom | Better practice |
|---|---|---|
| Namespace leak after killing only the container PID | `ip netns list` or `/var/run/netns` entries remain; stray routes or veth names reappear in later labs | Ensure the sandbox process exited, delete named handles with `ip netns delete`, and confirm `/var/run/netns` is clean before reusing names |
| Veth pair created on the host but never moved into the target netns | Host shows both ends or wrong topology; pod namespace has no `eth0` | Create with `ip link add ... type veth peer name ...`, then `ip link set CONTAINER_END netns TARGET` before configuring addresses |
| MTU mismatch across bridge and uplink | Small pings work, large transfers hang or reset, especially through overlays | Align MTU on both veth ends, the bridge, and node egress; compare with CNI/plugin MTU settings on Kubernetes 1.35+ nodes |
| Missing default route inside the netns | Same-subnet pod-to-pod works; off-subnet or internet targets fail with "Network is unreachable" | Add `default via <bridge-gw>` on the namespace `eth0`, verify with `ip route get <remote>` |
| Forgotten `lo` up in a new netns | Probes to `127.0.0.1` fail even though external interfaces look fine | Run `ip link set lo up` during setup, matching what runtimes do for sandboxes |
| Conntrack/NAT view mismatch (host vs netns) | You add SNAT on the host but inspect conntrack inside the pod and see no entry | Run conntrack and NAT listing in the namespace where the rule is installed; map host POSTROUTING to pod egress separately |
| Forgotten `net.ipv4.ip_forward` on the node | Namespace reaches bridge gateway, but routed egress dies silently | Check `sysctl net.ipv4.ip_forward`; enable temporarily for labs and document restoration |
| Treating a NIC like a veth: moving one device into two namespaces | The second `ip link set eth1 netns ...` fails with `Cannot find device "eth1"` | Remember only one netns owns a device; use a veth pair for each namespace |

## Quiz

Before you open an answer, write down the namespace that you would enter first and the command that could prove you wrong.

<details>
<summary>Your CNI plugin failed mid-pod-setup; the host has a dangling <code>vethc1a2b3</code> half. How do you find which namespace holds the peer, if any?</summary>

On the host, run `ip link show vethc1a2b3`. The number after `@if` is the peer's interface number, and `link-netns` names its namespace. If only `link-netnsid` appears, find the namespace through its processes with `sudo lsns -t net`, and look inside with `nsenter --net=/proc/<pid>/ns/net ip link`. A peer always exists, because deleting one end deletes both. So the open question is who keeps the namespace alive; ask the runtime before you delete the host interface.

</details>

<details>
<summary>After a node drain, <code>ip netns list</code> still shows <code>cni-legacy-test</code>, but no pod uses that name. What is your next step before deleting it?</summary>

Run `sudo ip netns pids cni-legacy-test`, inspect the attached veth and routes, and ask the runtime whether a sandbox uses the path. Only then remove the name with `sudo ip netns delete cni-legacy-test`. If a sandbox still uses it, its processes keep their network, but the plugin can no longer open the name for its `DEL`, and host rules—such as the bridge plugin's masquerade rule—may stay behind.

</details>

<details>
<summary>Pod <code>10.244.2.37</code> can ping its default gateway <code>10.244.2.1</code> but not <code>10.244.5.10</code> on the same cluster. DNS and Services are healthy. What two namespace-level checks come before inspecting kube-proxy?</summary>

Inside the pod netns, run `ip route get 10.244.5.10` and verify the chosen device, source address, and gateway. Then check `ip neigh` for the next hop and `ip -s link` on `eth0` to confirm frames leave the pod. If those are wrong, kube-proxy is not the first broken layer.

</details>

<details>
<summary>Both pods on a node reach each other, but neither can ping the gateway <code>10.244.30.1</code> after a bridge rebuild. Which host address and route outputs distinguish a misplaced gateway address from a missing gateway address?</summary>

Run `ip -br -4 addr` and `ip route show 10.244.30.0/24` on the host:

- **Misplaced gateway address** (for example, `10.244.30.1/24` assigned to host-side `veth` bridge ports instead of the bridge): `ip -br -4 addr` shows `10.244.30.1/24` on the `veth` device(s) and no IPv4 address on the bridge, and `ip route show 10.244.30.0/24` prints connected route(s) pointing to those `veth` ports rather than the bridge. Remove the address from the ports and add it to the bridge.
- **Missing gateway address** (the bridge was rebuilt without assigning `10.244.30.1/24` anywhere): `ip -br -4 addr` shows no device with `10.244.30.1/24`, and `ip route show 10.244.30.0/24` prints nothing. Add `10.244.30.1/24` to the bridge device and bring it up.

In both cases the pods still reach each other because the bridge forwards same-subnet frames by MAC address without needing an IP address on the bridge.

</details>

<details>
<summary>A sidecar in the same pod cannot connect to <code>127.0.0.1:8080</code> served by another container, but cluster traffic works. Which namespace fact explains this?</summary>

Containers in one pod share a network namespace and should share `localhost`. If `127.0.0.1` is refused, the server probably bound only to the pod address. If it times out, loopback is probably down. Enter the pod netns, run `ip link show lo`, and inspect `ss -lntup` to see which local address the server selected.

</details>

<details>
<summary>A pod reaches the internet, and inside its namespace <code>conntrack -L</code> and <code>iptables -t nat -S</code> show no translation. Which host-side evidence distinguishes direct routed egress from host source NAT?</summary>

The pod's namespace settles neither case, because each network namespace has its own NAT rules and conntrack table. Check in the **host** network namespace:

1. **Host conntrack (`sudo conntrack -L -s POD_IP`)**: compare the original tuple with the expected reply tuple. Under host source NAT (`MASQUERADE` or `SNAT`), the reply tuple's `dst=` is rewritten to the host's egress IP; under direct routed egress (no host NAT), the reply tuple's `dst=` stays `POD_IP`.
2. **Host NAT rules (`sudo iptables -t nat -L POSTROUTING -nv`)**: source NAT shows a matching `MASQUERADE` or `SNAT` rule for the pod CIDR whose packet counter rises on new flows; direct routed egress has no matching translation rule (or its counter stays `0` while traffic flows).
3. **Uplink capture (`sudo tcpdump -ni <uplink> host <DST_IP>`)**: outgoing packets carry the host's IP as source under source NAT, or `POD_IP` under direct routed egress.

</details>

<details>
<summary>Setup for a second pod fails on the host with <code>Cannot find device "eth1"</code>. How do you distinguish a device that was moved into another network namespace from one that was renamed inside the host namespace?</summary>

A network device belongs to only one network namespace at a time, so moving it removes it from the host's device list, whereas renaming leaves it in the host namespace under a new name with the same MAC address, `ifindex`, and backing device path:

1. **Check the host namespace first:** run `ip -br link` (and `ls -l /sys/class/net/*/device` for a physical NIC) on the host. Finding an interface on the host with the expected MAC address or PCI device path—or checking `udevadm info /sys/class/net/<iface>` / kernel logs (`dmesg`) for a rename event—confirms it was **renamed**, not moved.
2. **Check other network namespaces:** if no interface on the host matches that MAC address or backing device, inspect named namespaces (`ip netns list`, then `sudo ip -n <name> -br link`) and process-owned namespaces (`sudo lsns -t net`, then `sudo nsenter --net=/proc/<pid>/ns/net ip -br link`). Finding `eth1` (or that MAC/device) inside another namespace confirms it was **moved**.

To connect multiple pods without moving one physical NIC exclusively, keep the NIC on the host and give each pod a veth pair.

</details>

<details>
<summary>Inside a pod, small pings succeed while large image pulls stall mid-download. Which two probes and which interface readings distinguish a path-size limit from a registry failure?</summary>

1. **Two Don't-Fragment probes (`-M do`):** run a small probe (for example `ping -c 2 -M do -s 1200 <target>`) and a full-frame probe sized to the pod's own `eth0` MTU minus 28 bytes (for example `ping -c 2 -M do -s 1472 <target>` on a 1500-byte `eth0`: 1472 payload + 8 ICMP + 20 IPv4). A local `message too long` means the sender already knows its own interface MTU (so TCP sizes segments accordingly—re-run at `MTU - 28`); a **silent timeout** when the small probe passes while the pod-MTU `-M do` probe fails (with a sharp `-s` threshold) points to a smaller device further along the path. If both `-M do` probes reach the gateway or registry cleanly while HTTP/TLS pulls still stall or fail, investigate the registry, proxy, or upstream service rather than MTU.
2. **Interface readings along the path:** compare `mtu` across `ip link show` (not `ip -br link`, which omits `mtu`) inside the pod (`eth0`) and on the host (`veth*`, bridge such as `cni0`, any tunnel/overlay device, and the node uplink), and inspect `ip -s link` for drops. A pod `eth0` MTU (e.g., 1500) larger than a downstream veth, bridge, or overlay MTU (e.g., 1400 or 1450) explains why small packets pass while full-sized TCP segments silently drop; align MTU consistently across the path.

</details>

## Hands-On Exercise

You build two pod-like namespaces on one bridge, give them a way out, and then find four faults. Work in one terminal, in a disposable Ubuntu 24.04 VM.

**Warning:** The exercise changes `net.ipv4.ip_forward`, and adds two rules to the `FORWARD` chain and one to the `POSTROUTING` chain. Each rule carries the comment `kd-netns-lab`. The [clean-up](#step-8-clean-up) removes exactly these objects. If a step fails, or if you lose the terminal, run the clean-up and start again.

### Step 1: Reserve the names

The lab remembers the old forwarding setting in a directory. The block stops if another lab or another person already uses one of the names:

```bash
sudo apt-get update && sudo apt-get install -y ethtool iproute2 iptables iputils-ping tcpdump
LAB=/var/tmp/kd-netns-lab
in_use=$(ls -d "$LAB" /run/netns/kd-{blue,green} /sys/class/net/{kd-br0,veth-{blue,green}-{host,eth}} 2>/dev/null || true)
if [ -n "$in_use" ]; then
  echo "STOP, already in use:" $in_use
else
  mkdir "$LAB" && sysctl -n net.ipv4.ip_forward > "$LAB/ip_forward" && echo "Ready: $LAB"
fi
```

If `STOP` names `/var/tmp/kd-netns-lab`, an earlier run of this lab is still there: run the clean-up. If it names only other objects, they are not yours. Use another machine.

### Step 2: Create the bridge gateway

The bridge holds the gateway address of both namespaces, as `cni0` does on many nodes. Docker and `ufw` drop forwarded packets by default, and on some hosts that includes frames that only cross a bridge. The two rules let the lab's packets through:

```bash
sudo ip link add kd-br0 address 02:00:0a:f4:32:01 type bridge
sudo ip addr add 10.244.50.1/24 dev kd-br0
sudo ip link set kd-br0 up
sudo iptables -I FORWARD -i kd-br0 -m comment --comment kd-netns-lab -j ACCEPT
sudo iptables -I FORWARD -o kd-br0 -m comment --comment kd-netns-lab -j ACCEPT
```

The fixed MAC address matters. Without one, a bridge [takes the lowest address of its ports](https://github.com/torvalds/linux/blob/master/net/bridge/br_stp_if.c), so it can change whenever a port joins or leaves. The namespaces would then send frames for the gateway to the old address until their neighbor entry is checked again. The [CNI bridge plugin sets a fixed address](https://github.com/containernetworking/plugins/blob/main/plugins/main/bridge/bridge.go) for the same reason.

### Step 3: Connect the first namespace

Create the namespace and the veth pair, but do not move the end yet. This is the state after a CNI plugin that failed half-way:

```bash
sudo ip netns add kd-blue
sudo ip link add veth-blue-host type veth peer name veth-blue-eth
ip -br link | grep veth-blue
sudo ip netns exec kd-blue ip -br link
sudo ip netns exec kd-blue ping -c 1 10.244.50.1
```

The host shows both ends and looks busy. The namespace has only `lo`, and `ping` says `Network is unreachable`. Now finish the work:

```bash
sudo ip link set veth-blue-eth netns kd-blue
sudo ip link set veth-blue-host master kd-br0
sudo ip link set veth-blue-host up
sudo ip netns exec kd-blue ip link set veth-blue-eth name eth0
sudo ip netns exec kd-blue ip link set lo up
sudo ip netns exec kd-blue ip addr add 10.244.50.2/24 dev eth0
sudo ip netns exec kd-blue ip link set eth0 up
sudo ip netns exec kd-blue ip route add default via 10.244.50.1
```

Check the result:

```bash
sudo ip netns exec kd-blue ip -br link
sudo ip netns exec kd-blue ip route get 10.244.50.1
sudo ip netns exec kd-blue ip route get 1.1.1.1
sudo ip netns exec kd-blue ping -c 2 10.244.50.1
```

```text
lo               UNKNOWN        00:00:00:00:00:00 <LOOPBACK,UP,LOWER_UP>
eth0@if9         UP             16:42:fe:43:b2:7c <BROADCAST,MULTICAST,UP,LOWER_UP>
10.244.50.1 dev eth0 src 10.244.50.2 uid 0
    cache
1.1.1.1 via 10.244.50.1 dev eth0 src 10.244.50.2 uid 0
    cache
...
2 packets transmitted, 2 received, 0% packet loss, time 1017ms
```

The gateway is on the link, so its answer has no `via`. The other address has one.

### Step 4: Connect the second namespace

Do the same for `kd-green` with the address `10.244.50.3/24`. Try it before you open the solution.

<details>
<summary>Solution</summary>

```bash
sudo ip netns add kd-green
sudo ip link add veth-green-host type veth peer name veth-green-eth
sudo ip link set veth-green-eth netns kd-green
sudo ip link set veth-green-host master kd-br0
sudo ip link set veth-green-host up
sudo ip netns exec kd-green ip link set veth-green-eth name eth0
sudo ip netns exec kd-green ip link set lo up
sudo ip netns exec kd-green ip addr add 10.244.50.3/24 dev eth0
sudo ip netns exec kd-green ip link set eth0 up
sudo ip netns exec kd-green ip route add default via 10.244.50.1
```
</details>

Prove the connection in both directions, and look at the evidence below it:

```bash
sudo ip netns exec kd-blue ping -c 3 10.244.50.3
sudo ip netns exec kd-green ping -c 3 10.244.50.2
ip -br link show master kd-br0
bridge fdb show br kd-br0 | grep -v permanent
sudo ip netns exec kd-blue ip neigh show dev eth0
```

```text
...
veth-blue-host@if8 UP             42:35:12:73:97:db <BROADCAST,MULTICAST,UP,LOWER_UP>
veth-green-host@if10 UP             82:a0:8d:88:7e:38 <BROADCAST,MULTICAST,UP,LOWER_UP>
16:42:fe:43:b2:7c dev veth-blue-host master kd-br0
8a:f2:d9:d0:0a:4d dev veth-green-host master kd-br0
10.244.50.3 lladdr 8a:f2:d9:d0:0a:4d REACHABLE
10.244.50.1 lladdr 02:00:0a:f4:32:01 REACHABLE
```

Both pings lose nothing. The bridge has learned one address on each port: they are the addresses of the two `eth0` devices, and blue's neighbor table shows the same one for `10.244.50.3`.

### Step 5: Capture where the traffic flows

The capture runs in the background while you ping, and stops after six packets:

```bash
LAB=/var/tmp/kd-netns-lab
sudo true
sudo ip netns exec kd-blue timeout 15 tcpdump -lni eth0 -c 6 icmp > "$LAB/icmp.txt" 2>&1 &
sleep 2
sudo ip netns exec kd-blue ping -c 3 10.244.50.3
wait
grep 'ICMP echo' "$LAB/icmp.txt"
```

You see three requests from `10.244.50.2` and three replies from `10.244.50.3`. They prove which device carried the packets in both directions; `ping` alone does not tell you that.

### Step 6: Add a way out

The namespace has a default route, but the host does not route yet, and no router outside knows `10.244.50.0/24`. Enable forwarding, and hide the namespace behind the host's own address:

```bash
OUT_IF=$(ip -4 route get 1.1.1.1 | grep -oP 'dev \K\S+')
echo "Uplink: $OUT_IF"
sudo sysctl -w net.ipv4.ip_forward=1
sudo iptables -t nat -C POSTROUTING -s 10.244.50.0/24 -o "$OUT_IF" -m comment --comment kd-netns-lab -j MASQUERADE 2>/dev/null ||
  sudo iptables -t nat -A POSTROUTING -s 10.244.50.0/24 -o "$OUT_IF" -m comment --comment kd-netns-lab -j MASQUERADE
sudo ip netns exec kd-blue ping -c 3 -W 1 1.1.1.1 || echo "No answer from outside"
sudo iptables -t nat -L POSTROUTING -nv | grep kd-netns-lab
```

Many networks block `ping` to the internet, so an answer is good news, but silence proves nothing. The last line is the evidence. Its first column is the rule's [packet counter](https://man7.org/linux/man-pages/man8/iptables.8.html): because the `nat` table is consulted only for packets starting a new flow, a non-zero count usually represents a new tracked flow that matched the `MASQUERADE` rule—though a dropped attempt can stay unconfirmed before [`nf_confirm`](https://github.com/torvalds/linux/blob/v6.8/net/netfilter/nf_conntrack_proto.c#L248-L253) at `NF_INET_POST_ROUTING`, so multiple matching packets alone do not prove separate established connections or successful wire egress. Seeing the counter rise above `0` proves blue's packet crossed the bridge, was routed toward `$OUT_IF`, and matched the host's `POSTROUTING` `MASQUERADE` rule.

### Step 7: Find four faults

First write the check script and record the healthy baseline:

```bash
LAB=/var/tmp/kd-netns-lab
cat > "$LAB/check" <<'EOF'
#!/usr/bin/env bash
host=$(ip -4 route get 1.1.1.1 | grep -oP 'src \K\S+')
probe() {
  local label=$1 from=$2; shift 2
  if ip netns exec "kd-$from" ping -q -c 2 -i 0.3 -W 1 "$@" > /dev/null 2>&1; then echo "$label ok"; else echo "$label FAILED"; fi
}
probe "blue  -> gateway            " blue 10.244.50.1
probe "blue  -> green              " blue 10.244.50.3
probe "blue  -> green, full size   " blue -M do -s 1472 10.244.50.3
probe "blue  -> host's own address " blue "$host"
probe "green -> host's own address " green "$host"
EOF
sudo bash "$LAB/check"
```

All five lines end with `ok`. Next, copy the fault injector without reading it:

<details>
<summary>Fault injector setup (reading this spoils the exercise — copy the block and close it)</summary>

```bash
LAB=/var/tmp/kd-netns-lab
cat > "$LAB/break-next" <<'EOF'
#!/usr/bin/env bash
cd "$(dirname "$0")" || exit 1
[ -e order ] || shuf -e a b c d > order
fault=$(head -n 1 order)
[ -n "$fault" ] || { echo "No fault left."; exit 0; }
sed -i 1d order
case $fault in
  a) ip netns exec kd-green ip link set eth0 down ;;
  b) ip link set veth-green-host nomaster ;;
  c) ip netns exec kd-blue ip route del default ;;
  d) ip link set veth-green-host mtu 1400 ;;
esac
echo "Something broke. $(wc -l < order) more to come."
EOF
```
</details>

Now break something, and check again:

```bash
LAB=/var/tmp/kd-netns-lab
sudo bash "$LAB/break-next"
sudo bash "$LAB/check"
```

For each fault, write down two things before you repair it: which namespace or device holds the broken object, and which command proves it. Then repair it, and run the check until all five lines are `ok`. Repeat the block above until no fault is left. Two of the four faults look the same from `kd-blue`.

<details>
<summary>Hint 1: Narrow the broken boundary</summary>

Which successful probe shares part of the failing path? Mark the last point both paths have in common.
</details>

<details>
<summary>Hint 2: Compare both ends of the link</summary>

Compare the namespace interface with its host peer. If small packets work, compare the limits at both ends.
</details>

<details>
<summary>Hint 3: Exact inspection commands</summary>

Run `ip -br link show master kd-br0` and `ip link show dev veth-<color>-host` on the host, then inspect `ip link show` (which includes `mtu`, unlike `ip -br link`) and `ip route` inside the affected namespace. Which result differs from Step 4?
</details>

<details>
<summary>Solutions, in the order of the script and not of your run</summary>

| Evidence | Fault | Repair |
|---|---|---|
| All probes to or from green fail. `veth-green-host` is still a port of the bridge, but shows `NO-CARRIER`. In `kd-green`, `eth0` is `DOWN`. | The pod's interface is down | `sudo ip netns exec kd-green ip link set eth0 up` **and** `sudo ip netns exec kd-green ip route add default via 10.244.50.1` |
| All probes to or from green fail. `veth-green-host` is `UP`, but `ip -br link show master kd-br0` does not list it. | The port has left the bridge | `sudo ip link set veth-green-host master kd-br0` |
| Only `blue -> host's own address` fails, and that `ping` says `Network is unreachable`. | Blue has no default route | `sudo ip netns exec kd-blue ip route add default via 10.244.50.1` |
| Only the full-size probe fails. `veth-green-host` has `mtu 1400`, and `eth0` in both namespaces has 1500. | One device on the path is too small | `sudo ip link set veth-green-host mtu 1500` |

The first repair needs two commands, because the kernel removes the routes of an interface that goes down. The route to the own subnet comes back with the interface, the default route does not. Without the second command, the last probe still fails.
</details>

### Step 8: Clean up

This block works in a new terminal too, and you can run it twice. Without the lab's directory it removes nothing:

```bash
LAB=/var/tmp/kd-netns-lab
if [ -d "$LAB" ]; then
  for table in filter nat; do
    sudo iptables -t "$table" -S | grep -- '--comment kd-netns-lab ' | sed 's/^-A/-D/' |
      while read -r rule; do sudo iptables -t "$table" $rule < /dev/null; done
  done
  for ns in kd-blue kd-green; do
    if [ -e "/run/netns/$ns" ]; then sudo ip netns delete "$ns"; fi
  done
  for dev in veth-blue-host veth-green-host kd-br0; do
    sudo ip link delete "$dev" 2>/dev/null || true
  done
  if [ -s "$LAB/ip_forward" ]; then sudo sysctl -w net.ipv4.ip_forward="$(cat "$LAB/ip_forward")"; fi
  sudo rm -rf /var/tmp/kd-netns-lab
fi
ip -br link | grep -E 'kd-br0|veth-(blue|green)' || echo "no lab devices"
ip netns list | grep -E 'kd-(blue|green)' || echo "no lab namespaces"
sudo iptables-save | grep kd-netns-lab || echo "no lab rules"
```

The last three lines say `no lab devices`, `no lab namespaces`, and `no lab rules`. The installed packages stay. Never use `iptables -F` for a clean-up: it also deletes the rules of everybody else.

### Success criteria

- [ ] Both namespaces reach each other and the gateway through `kd-br0`.
- [ ] The capture in `kd-blue` shows requests and replies.
- [ ] The packet counter of the `MASQUERADE` rule is not `0`.
- [ ] For each of the four faults, I named the broken object and the command that proves it before I opened the solutions.
- [ ] The clean-up reports that no device, namespace, or rule of the lab is left.
- [ ] *(Optional, needs a cluster)* I matched a pod IP from `kubectl get pod -o wide` with its namespace, veth end, and bridge or other datapath object on the node.

After the clean-up, write four sentences in your own notes: which object owned the gateway IP, why both veth ends had to be up, what `tcpdump` proved that `ping` alone could not, and which host setting and rules you changed.

## Next Module

Continue to [Module 3.4: iptables & netfilter](../module-3.4-iptables-netfilter/), where you will inspect the host packet-filtering and NAT decisions that often sit immediately after the namespace, veth, and bridge path.

## Sources

- [network_namespaces(7), Linux man-pages](https://man7.org/linux/man-pages/man7/network_namespaces.7.html)
- [ip-netns(8), Linux man-pages](https://man7.org/linux/man-pages/man8/ip-netns.8.html)
- [veth(4), Linux man-pages](https://man7.org/linux/man-pages/man4/veth.4.html)
- [ip-link(8), Linux man-pages](https://man7.org/linux/man-pages/man8/ip-link.8.html)
- [IP sysctl, Linux kernel documentation](https://docs.kernel.org/networking/ip-sysctl.html)
- [Ethernet bridging, Linux kernel documentation](https://docs.kernel.org/networking/bridge.html)
- [Namespaces in operation, part 7: Network namespaces, LWN.net](https://lwn.net/Articles/580893/)
- [Container Network Interface (CNI) Specification](https://github.com/containernetworking/cni/blob/main/SPEC.md)
- [Kubernetes cluster networking](https://kubernetes.io/docs/concepts/cluster-administration/networking/)
- [Kubernetes Services, Load Balancing, and Networking](https://kubernetes.io/docs/concepts/services-networking/)
- [bridge(8), iproute2](https://man7.org/linux/man-pages/man8/bridge.8.html)
- [Kubernetes liveness, readiness, and startup probes](https://kubernetes.io/docs/concepts/workloads/pods/probes/)
- [Container Runtime Interface, API definition](https://github.com/kubernetes/cri-api/blob/master/pkg/apis/runtime/v1/api.proto)
- [Frame length check when a device forwards to another one, Linux source](https://github.com/torvalds/linux/blob/master/net/core/dev.c)
- [Kubernetes Pod API (v1, `hostNetwork`)](https://kubernetes.io/docs/reference/kubernetes-api/core/pod-v1/)
- [Kubernetes Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/)
- [CNI bridge plugin `cmdDel` (v1.10.0)](https://github.com/containernetworking/plugins/blob/v1.10.0/plugins/main/bridge/bridge.go#L799-L862)
- [Linux bridge input forwarding path (v6.8)](https://github.com/torvalds/linux/blob/v6.8/net/bridge/br_input.c#L140-L216)
- [Linux IPv4 reverse-path validation `__fib_validate_source` (v6.8)](https://github.com/torvalds/linux/blob/v6.8/net/ipv4/fib_frontend.c#L344-L418)
- [iptables(8), netfilter](https://man7.org/linux/man-pages/man8/iptables.8.html)
- [Linux IPv4 conntrack confirmation hooks (v6.8)](https://github.com/torvalds/linux/blob/v6.8/net/netfilter/nf_conntrack_proto.c#L235-L260)
- [tcpdump(1), Linux man-pages (`-p` / `--no-promiscuous-mode`)](https://man7.org/linux/man-pages/man1/tcpdump.1.html)
