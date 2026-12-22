---
title: "Module 1.1: CNI Configuration, IPAM, Multus & Packet-Level Triage"
slug: k8s/ckne/part1-core-service-operations/module-1.1-cni-ipam-multus-and-packet-triage
sidebar:
  order: 21
---
> **Complexity**: `[COMPLEX]` - Node-level networking under an exam clock
>
> **Time to Complete**: 60-75 minutes for the reading; allow about 45 minutes more for the hands-on exercise. Both are unmeasured planning estimates; cluster creation and image pulls are excluded.
>
> **Prerequisites**: [CKA 3.7: CNI & Cluster Networking](/k8s/cka/part3-services-networking/module-3.7-cni/), [CKA 3.8: Cluster Networking Data Path](/k8s/cka/part3-services-networking/module-3.8-cluster-networking-data-path/), [Network Namespaces & veth Pairs](/linux/foundations/networking/module-3.3-network-namespaces/), and Helm basics from [CKA 1.3](/k8s/cka/part1-cluster-architecture/module-1.3-helm/)
>
> **Exam environment**: The CKNE exam environment runs Kubernetes {{exam-version ckne}}. The hands-on lab pins the Kubernetes 1.37 kind node image that matches that version on 2026-12-20. <!-- exam-version-literal: example 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Install** Cilium with Helm on a cluster that has no network plugin, and **configure** the values that decide its IPAM mode, its per-node Pod CIDR size and whether it owns the CNI configuration directory.
- **Repair** a broken CNI configuration on a node, by reading the sandbox error the kubelet reports and letting the plugin's agent rewrite the file it owns.
- **Diagnose** Pod CIDR exhaustion from the sandbox error, the agent's IPAM counters and the `CiliumNode` object, and **evaluate** which fixes the IPAM mode allows.
- **Configure** a secondary Pod interface with Multus, a `NetworkAttachmentDefinition` and Whereabouts IPAM, and **troubleshoot** an attachment that fails.
- **Trace** a packet at node level, from a Pod's network namespace through its host-side veth and route to the overlay tunnel, using `crictl`, `nsenter`, `ip`, `iptables`, `conntrack` and a bounded `tcpdump`.

---

## Why This Module Matters

Domain 1 of the CKNE curriculum, Core Infrastructure and CNI, is 15% of the exam, and its five competencies sit underneath everything else the exam tests. A Gateway, an egress policy or a trace in Domains 2 to 5 only works once Pods have addresses and a datapath. When that layer fails, the symptom almost never names it. A Pod sits in `ContainerCreating`, a Deployment never becomes available, or traffic between two Pods silently stops.

The CKA already teaches the CNI contract and the Kubernetes data path, and this module does not repeat it; the prerequisites above cover it. The CKNE asks for the next step: install and reconfigure a real plugin, read its IPAM state when a node runs out of addresses, add a second network to a Pod, and prove what a packet does on the node instead of guessing. Each of those is a task you do on a node over SSH, with the plugin's own tools, and the exam's allowed documentation includes the Cilium docs for exactly that reason.

Hypothetical scenario: a batch job scales from 20 to 60 replicas and a third of them stay in `ContainerCreating`. The scheduler placed them, the node is `Ready`, and the image is cached. Restarting the kubelet, deleting Pods and draining the node all waste the clock. One `kubectl describe pod` shows a sandbox error that names the IPAM allocator, and the agent's status line shows the node's Pod CIDR fully allocated. This module teaches you to get from the first symptom to that evidence in a few commands, and then to choose a fix the IPAM mode actually supports.

---

## Exam Knowledge and Lab Scaffolding

The lab in this module runs on kind, so some of its steps exist only to imitate the exam environment on your machine. Keep the two apart as you read:

| You will see | What it is | On the exam |
|---|---|---|
| `docker exec <node> ...` | kind's way to run a command on a node, because a kind node is a container | `ssh <host>`, then `sudo -i` where the task needs root, following [Part 0](/k8s/ckne/part0-exam-readiness/) and the LF Important Instructions |
| The `netlab` and `netlab_helm` helpers | Wrappers that pin this run's kubeconfig, context and namespace | Plain `kubectl` (or `k`) and `helm` on the task host, against the context the task names |
| Downloading CNI plugin binaries and Multus manifests | Lab setup, because kind's node image ships only four CNI plugins | The task tells you what is installed; you may still need to put a plugin binary in place |
| `nicolaka/netshoot` Pods and a host-network capture Pod | Illustrative tooling that brings `ip`, `ping`, `curl` and `tcpdump` into the lab | Use the tools on the host; the LF instructions also allow packages that are part of the distribution |
| Cilium Helm values, `cilium-dbg`, `CiliumNode`, `NetworkAttachmentDefinition`, `ip`, `nsenter`, `iptables`, `conntrack`, `tcpdump` | Exam knowledge | The same commands and objects |

The CKNE's allowed documentation is `kubernetes.io/docs`, `kubernetes.io/blog`, `docs.cilium.io`, `istio.io/latest/docs` and the task's Quick Reference box. The Multus and Whereabouts project pages are not on that list, so learn the `NetworkAttachmentDefinition` shape and its annotation well enough to write them without a browser, and read the Quick Reference box when a task provides it.

---

## Installing and Configuring a CNI Plugin

### Who reads the CNI configuration

Start from the contract the CKA module taught. The container runtime, not the kubelet, loads CNI plugins: the kubelet flags that once managed them were removed in Kubernetes 1.24. When a Pod sandbox needs a network, the runtime reads the network configuration in `/etc/cni/net.d/` and runs the plugin binaries it names from `/opt/cni/bin/`. Both directories are the defaults the Kubernetes network plugin documentation names. <!-- exam-version-literal: historical 1.24 -->

A network plugin such as Cilium has two halves on every node, and a repair depends on knowing which half you are looking at:

```text
   Node
  +--------------------------------------------------------------------+
  |  kubelet --CRI--> containerd                                       |
  |                      |  reads /etc/cni/net.d/05-cilium.conflist    |
  |                      |  runs  /opt/cni/bin/cilium-cni (ADD / DEL)  |
  |                      v                                             |
  |              cilium-cni binary --- asks for an IP ----+            |
  |                                                       v            |
  |  cilium agent Pod (DaemonSet)                                      |
  |   - writes 05-cilium.conflist when it is ready                     |
  |   - allocates Pod IPs from the node's Pod CIDR                     |
  |   - programs routes, the VXLAN tunnel and eBPF                     |
  +--------------------------------------------------------------------+
```

The binary and its configuration file are what the runtime executes for each sandbox. The agent Pod is the long-running half that owns the node's state: it writes the configuration file, answers the binary's address requests and programs the datapath. A node with a healthy agent but a broken file fails differently from a node with a correct file but no agent, and the lab shows both shapes.

### Installing Cilium with Helm

The CKNE allows the Cilium documentation, and its installation pages use Helm. The kind guide installs from the `cilium/cilium` chart into `kube-system` and creates the kind cluster with `disableDefaultCNI: true`, so kind's own kindnet plugin is never installed. Until a plugin is installed the nodes stay `NotReady`, which the Cilium kind guide calls expected.

These values matter for this module. The defaults come from the Cilium Helm reference:

| Helm value | Default | What it decides |
|---|---|---|
| `ipam.mode` | `cluster-pool` | Who allocates each node's Pod CIDR: the Cilium operator (`cluster-pool`), or Kubernetes through `node.spec.podCIDRs` (`kubernetes`) |
| `ipam.operator.clusterPoolIPv4PodCIDRList` | `["10.0.0.0/8"]` | The cluster-wide range the operator carves node CIDRs from |
| `ipam.operator.clusterPoolIPv4MaskSize` | `24` | The size of each node's slice of that range |
| `cni.exclusive` | `true` | Whether Cilium takes ownership of `/etc/cni/net.d`, renaming every non-Cilium configuration to `*.cilium_bak` |
| `routingMode` / `tunnelProtocol` | `tunnel` / `vxlan` | Encapsulate Pod traffic between nodes; VXLAN uses UDP port 8472 |

The lab overrides three of them, each for a reason you could meet on the exam. It sets the pool to `10.200.0.0/16` with a `/27` per node so that you can exhaust a node in the IPAM section, and it sets `cni.exclusive=false` so that Multus can add its own configuration file in the Multus section. With the default `true`, Cilium renames any other plugin's file, which is exactly what you want on a single-plugin cluster and exactly what breaks a Multus install.

```bash
helm install cilium cilium --repo https://helm.cilium.io/ --version 1.20.6 \
  --namespace kube-system \
  --set ipam.mode=cluster-pool \
  --set 'ipam.operator.clusterPoolIPv4PodCIDRList={10.200.0.0/16}' \
  --set ipam.operator.clusterPoolIPv4MaskSize=27 \
  --set cni.exclusive=false
kubectl -n kube-system rollout status daemonset/cilium --timeout=300s
kubectl wait --for=condition=Ready node --all --timeout=300s
```

Verify the result from three angles, because each one can be healthy while another is not. `kubectl get nodes` proves the runtime found a network. The agent's `cilium-dbg status` proves the agent is healthy and shows its IPAM range and routing mode. The node's `/etc/cni/net.d/` shows which file the runtime will read. In the hosted lab run the worker's status line read `IPAM: IPv4: 2/30 allocated from 10.200.0.32/27` and `Routing: Network: Tunnel [vxlan]`.

> **Pause and predict:** the lab's worker node has `node.spec.podCIDRs` of `10.244.1.0/24`, set by kube-controller-manager because kind starts it with a Pod subnet. Cilium runs in `cluster-pool` mode with the `10.200.0.0/16` pool. Which range will the worker's Pods get addresses from, and where would you read it?

<details>
<summary>Reveal the answer</summary>

From `10.200.0.32/27` (or whichever `/27` the operator assigned), read from the `CiliumNode` object's `spec.ipam.podCIDRs`. In `cluster-pool` mode the Cilium operator manages the per-node CIDRs through the `CiliumNode` resource instead of Kubernetes assigning them through the `Node` object, so `node.spec.podCIDRs` is set but unused. The lab prints both, side by side, so you can see the two disagree without anything being broken.

</details>

### Repairing a broken CNI configuration

A configuration file can be wrong in ways that leave the node `Ready`. In the lab, changing the plugin `type` in `05-cilium.conflist` from `cilium-cni` to a name with no binary keeps the worker `Ready` (the runtime parsed a valid configuration) while every new Pod on it stays in `ContainerCreating`. The kubelet's event names the exact failure:

```text
FailedCreatePodSandBox: Failed to create pod sandbox: rpc error: code = Unknown desc = failed to setup network for sandbox "...": plugin type="cilium-cnx" failed (add): failed to find plugin "cilium-cnx" in path [/opt/cni/bin]
```

Contrast that with the missing-file case from CKA 1.2, where the node itself turns `NotReady` with `NetworkPluginNotReady`. A node condition tells you the runtime has no usable network at all. A sandbox event tells you the runtime has a network but the plugin run for this Pod failed, and its text tells you which plugin and why.

The repair follows from ownership. The agent writes its configuration file when it becomes ready, and it records that in its status (`CNI Config file: successfully wrote CNI configuration file to /host/etc/cni/net.d/05-cilium.conflist`). In the lab, the running agent left the broken file alone for the 20 seconds the lab waited; deleting the agent Pod on that node made the DaemonSet start a new one, which rewrote the file, and the waiting Pod got an address within seconds. You can also restore the file by hand, but a file you edit can be overwritten the next time the agent starts, so fix the source of the configuration (the Helm values or the agent) whenever the agent owns it.

**Lesson advice.** Before you edit anything in `/etc/cni/net.d/`, list the directory and note every file and its owner. The runtime loads the first file in name order, so an extra file can win without any error, and a plugin with exclusive ownership renames files it does not own.

---

## IPAM and Pod CIDR Allocation

### Two layers of allocation

Pod addresses come from two allocators, and IPAM troubleshooting starts by naming both:

```text
  Cluster range  10.200.0.0/16        (Helm: clusterPoolIPv4PodCIDRList)
        |
        |  Cilium operator carves one /27 per node    (cluster-pool mode)
        v
  CiliumNode worker   spec.ipam.podCIDRs = [10.200.0.32/27]
        |
        |  Cilium agent on that node hands out single addresses
        v
  32 addresses - 2 (network, broadcast) = 30 allocatable
               - router (cilium_host)   - health endpoint
               = room for 28 Pod addresses, shared by every Pod on the node
```

The first layer gives each node a CIDR. The second hands individual addresses to Pods on that node. In `kubernetes` mode the first layer is kube-controller-manager instead: it allocates node CIDRs only when started with `--allocate-node-cidrs` and a `--cluster-cidr`, and its `--node-cidr-mask-size` sets the node slice (24 for IPv4 by default), which Cilium then reads from `node.spec.podCIDRs`. Either way, a node can run out of addresses while the cluster range still has plenty, because Pods on one node can only use that node's slice.

The arithmetic for the lab's `/27`: 32 addresses, minus the network and broadcast addresses the allocator reserves, gives 30. The agent then holds one for the node's `cilium_host` router address and one for its health endpoint, which is the `2/30 allocated` you see on a node that runs no Pods yet. That leaves 28 addresses for every Pod on that node, including system Pods such as CoreDNS if they land there.

### Recognizing exhaustion

The lab pins a 40-replica Deployment to the worker. With 28 Pod addresses free at most, the agent's status line reaches `30/30` and the remaining Pods stay in `ContainerCreating`. The sandbox event is specific:

```text
FailedCreatePodSandBox: ... plugin type="cilium-cni" failed (add): unable to allocate IP via local cilium agent: [POST /ipam][502] postIpamFailure "range is full"
```

Read it from left to right: the runtime ran the `cilium-cni` binary, the binary asked the local agent for an address, and the agent's allocator refused because the node's range is full. Three commands confirm it:

```bash
# The node's CIDR, as the operator assigned it.
kubectl get ciliumnode <node> -o jsonpath='{.spec.ipam.podCIDRs}{"\n"}'
# The agent's counter for that node.
kubectl -n kube-system exec <cilium-pod-on-node> -c cilium-agent -- cilium-dbg status | grep IPAM
# Which Pods hold the addresses (verbose status lists each allocation and its owner).
kubectl -n kube-system exec <cilium-pod-on-node> -c cilium-agent -- cilium-dbg status --verbose
```

Do not read the cluster-wide range and conclude there is room. The `10.200.0.0/16` pool still had thousands of unassigned addresses during the lab's exhaustion; the worker's `/27` did not.

### Choosing a fix the IPAM mode allows

The immediate relief is capacity on that node: reduce the Pods there, or let them schedule elsewhere. In the lab, scaling the Deployment from 40 to 20 released the addresses within seconds. The counter fell to `22/30` in one hosted run (20 Pods, the router and the health endpoint) and to `24/30` in another, where a CoreDNS replica and the local-path-provisioner Pod also ran on that node.

The lasting fix depends on the mode, and the Cilium documentation is direct about what you must not do in `cluster-pool` mode:

| Option | Allowed? | Source and effect |
|---|---|---|
| Change an existing entry of `clusterPoolIPv4PodCIDRList` | No | "Don't change any existing elements of the `clusterPoolIPv4PodCIDRList` list, as changes cause unexpected behavior." |
| Add a new entry to the list | Yes, when the pool is exhausted | "If the pool is exhausted, add a new element to the list instead." This gives the operator more node CIDRs to hand out. |
| Change `clusterPoolIPv4MaskSize` on a running cluster | No | "Changing `clusterPoolIPv4MaskSize` is also not possible." |
| Change the IPAM mode | Only by a documented migration | The IPAM overview: do not change the mode of an existing cluster except by a documented migration procedure. |
| Add nodes, or spread the workload | Yes | Each node brings its own CIDR, so per-node capacity grows with the node count. |

Note the difference between two exhaustion shapes. A **node's** CIDR full (this lab) blocks new Pods on that node only, and more nodes help. The **pool** exhausted means the operator cannot give a CIDR to a new node, and adding a list element helps. The minimum mask length is `/30`, and the documentation recommends at least `/29`.

> **Pause and predict:** a node in `kubernetes` IPAM mode shows Pods stuck with an allocation error, and `kubectl get node <node> -o jsonpath='{.spec.podCIDRs}'` prints nothing. Is the fix in the Cilium Helm values?

<details>
<summary>Reveal the answer</summary>

No. In `kubernetes` mode the agent waits for the CIDR on the `Node` object, which kube-controller-manager sets only when it runs with `--allocate-node-cidrs` and a `--cluster-cidr`. An empty `podCIDRs` points at kube-controller-manager's flags or at a cluster CIDR with no free node slices, not at Cilium's pool settings.

</details>

---

## Multi-Interface Pods with Multus

### Why a second interface

Every Pod has one interface on the cluster network, `eth0`, from the default plugin. Some workloads also need a direct attachment to another network: a storage or management VLAN, a telecom data plane, or a high-throughput fabric. Multus is a CNI plugin that attaches multiple network interfaces to Pods. It does not replace the default plugin. It wraps it.

```text
  kubelet -> containerd -> 00-multus.conflist (Multus, first in name order)
                               |
             +-----------------+--------------------------+
             | always: the default network                | only when the Pod asks:
             v                                            v
     05-cilium.conflist                     NetworkAttachmentDefinition "macvlan-net"
     eth0 = 10.200.0.42/32                  net1 = 192.168.250.10/24
     (Cilium datapath, VXLAN)               (macvlan on the node's eth0,
                                             Whereabouts IPAM)
```

When the Multus daemon starts on a node, it reads the alphabetically first configuration in `/etc/cni/net.d`, treats it as the default network, and writes its own configuration ahead of it. The Multus quickstart names that file `00-multus.conf`; the v4.3.2 thin plugin in the lab wrote `00-multus.conflist`. Name order is the whole mechanism: Multus must sort first so the runtime runs it, and the default plugin's file must be the first of the rest. That is why the lab installs Cilium with `cni.exclusive=false`.

Multus ships two deployment styles. The thin plugin is a single binary the runtime executes; the thick plugin, introduced in Multus 4.0, adds a per-node daemon and a shim, supports features such as metrics, and uses more resources. The Multus README recommends the thick plugin in most environments. The lab uses the thin manifest because it has fewer moving parts to inspect.

### Requesting an attachment

A `NetworkAttachmentDefinition` (NAD) holds a CNI configuration as a string, and a Pod requests it by name with the `k8s.v1.cni.cncf.io/networks` annotation, a comma-separated list. The NAD and the Pod must be in the same namespace unless the annotation names another namespace.

```yaml
apiVersion: k8s.cni.cncf.io/v1
kind: NetworkAttachmentDefinition
metadata:
  name: macvlan-net
spec:
  config: |
    {
      "cniVersion": "0.3.1",
      "type": "macvlan",
      "master": "eth0",
      "mode": "bridge",
      "ipam": {
        "type": "whereabouts",
        "range": "192.168.250.0/24",
        "range_start": "192.168.250.10",
        "range_end": "192.168.250.20"
      }
    }
---
apiVersion: v1
kind: Pod
metadata:
  name: mnet-b
  annotations:
    k8s.v1.cni.cncf.io/networks: macvlan-net
spec:
  containers:
  - name: shell
    image: nicolaka/netshoot:v0.17
    command: ["sleep", "3600"]
```

Three choices in that configuration each have a failure mode:

| Field | Meaning | What breaks if it is wrong |
|---|---|---|
| `"type": "macvlan"` | The plugin binary the runtime runs for the attachment. macvlan gives the Pod its own MAC address on a host interface. | The binary must exist in `/opt/cni/bin/` on every node that runs such Pods; otherwise the sandbox fails with the same `failed to find plugin` shape as a broken default configuration. kind ships only `host-local`, `loopback`, `portmap` and `ptp`, so the lab installs `macvlan` from the CNI plugins release. |
| `"master": "eth0"` | The host interface macvlan attaches to. It defaults to the default-route interface. | The name must exist on the node. A NAD written for one node's interface name fails on a node that names it differently. |
| `"ipam": {"type": "whereabouts", ...}` | Who assigns `net1`'s address | `host-local` assigns per node only, so two nodes can hand out the same address. Whereabouts assigns cluster-wide and records each allocation in an `IPPool` object. |

### Verifying and troubleshooting an attachment

The attachment appears as `net1` inside the Pod, and Multus records every interface in the `k8s.v1.cni.cncf.io/network-status` annotation. Check both, and then check that traffic actually uses it:

```bash
kubectl exec mnet-b -- ip -br addr                     # eth0 from Cilium, net1 from macvlan
kubectl get pod mnet-b -o jsonpath='{.metadata.annotations.k8s\.v1\.cni\.cncf\.io/network-status}'
kubectl -n kube-system get ippools.whereabouts.cni.cncf.io -o yaml   # who holds which address
```

A misspelled NAD name fails before the default network is even set up, so the Pod gets neither interface. In the lab the Pod stays in `ContainerCreating` with a `NoNetworkFound` event (`cannot find a network-attachment-definition (macvlan-nett) in namespace (net-lab)`) and a `FailedCreatePodSandBox` event whose plugin is `multus`. The fix is the annotation or the NAD, not the default plugin.

**Lesson advice.** Treat the secondary network as its own network. Cilium did not create `net1`, so do not assume Cilium's policies, routing or observability cover it; the packet-triage section shows its traffic leaving the node outside Cilium's tunnel.

---

## Node-Level Packet Triage

### A path to follow, not a list of tools

The packet-level competency names `iptables`, `ip` and `tcpdump`, but the skill is following one packet through the node until the evidence stops matching what you expect. On the exam you reach a node with `ssh` and `sudo -i`; in the lab, `docker exec` into the kind node does the same job. Walk the path in this order:

```text
  Pod netns          host netns on the node                       wire
  +---------+    +-----------------------------------------+    +-----------+
  | eth0    |----| lxcXXXX (host end of the veth pair)     |    |           |
  | 10.200. |    |   ip route get <dst> -> dev cilium_host |    | node eth0 |
  | 0.42/32 |    |   cilium_vxlan: encapsulate             |--->| UDP 8472  |
  +---------+    |   iptables/nft: NAT, kube-proxy rules   |    |           |
  | net1    |----| macvlan on node eth0 (no tunnel) ---------->| plain frame|
  +---------+    +-----------------------------------------+    +-----------+
     1. enter          2. find the veth   3. route   4. rules      5. capture
```

| Step | Question | Command on the node | Lab evidence |
|---|---|---|---|
| 1. Enter the Pod's namespace | What does the Pod see? | `crictl pods --name <pod> -q`, then `crictl inspectp -o go-template --template '{{.info.pid}}' <id>`, then `nsenter -t <pid> -n ip -br addr` and `ip route` | `eth0` `/32` with a default route via the node's `cilium_host` address, and `net1` with its own `/24` |
| 2. Find the host side | Which interface carries this Pod's traffic on the node? | Read `/sys/class/net/eth0/iflink` inside the Pod, then find that index in `ip -o link` on the node | `lxc...@ifN`, the host end of the veth pair |
| 3. Ask the routing table | Where does the kernel send a destination? | `ip route get <ip>` | Remote and local Pod IPs both resolve `dev cilium_host`; the eBPF programs on that interface decide the rest |
| 4. Read the rules | Is NAT or filtering in the way? | `iptables-save -t nat`, `nft list tables`, `conntrack -L -d <ip>` | `KUBE-*` chains from kube-proxy beside `CILIUM_*` chains |
| 5. Capture | Did the packet leave, and in what form? | `tcpdump -nn -i <iface> -c <n> <filter>` under `timeout` | ICMP inside VXLAN on node `eth0` port 8472; macvlan traffic as plain frames |

`ip netns list` on the node shows the runtime's named namespaces (`cni-...`), and `ip netns identify <pid>` maps a process to one of them, which is the bridge between a Pod you found with `crictl` and the namespace names you see on the node.

### Bounded captures

A capture on a busy node can flood your terminal and use the exam clock. Bound every capture twice: `-c <count>` stops `tcpdump` after that many packets, and `timeout <seconds>` stops it if the packets never arrive. Filter as narrowly as you can, and add `-n` so `tcpdump` does not stall on name lookups. Start the capture first, generate exactly the traffic you want to see, then read the result:

```bash
timeout 30 tcpdump -nn -i eth0 -c 4 udp port 8472 > /tmp/vxlan.txt 2>&1 &
ping -c 4 <remote-pod-ip>          # from the Pod, in another terminal or via kubectl exec
wait; cat /tmp/vxlan.txt
```

What each capture point proves:

- On the Pod's `lxc` interface: the Pod sent the packet, before any encapsulation.
- On the node's `eth0` with `udp port 8472`: the packet left the node inside Cilium's VXLAN tunnel, addressed node to node.
- On the node's `eth0` filtered by the `net1` address with `-e`: the secondary-network packet left as a plain Ethernet frame with the Pod's macvlan MAC address, outside the tunnel.

A capture that shows the packet at one point and not the next has located the fault between those two points.

### Pod connectivity: narrowing it down

When "Pod A cannot reach Pod B" is all you have, test the layers in order and stop at the first one that fails. [CKA 5.5](/k8s/cka/part5-troubleshooting/module-5.5-networking/) teaches the full DNS-and-Service sequence; at CKNE level add the node checks:

1. Both Pods have addresses, and the right ones: `kubectl get pod -o wide`, then the network-status annotation if Multus is involved.
2. Pod IP to Pod IP works (no DNS, no Service): `kubectl exec a -- ping -c 3 <b-ip>`.
3. Same node versus different node: if only cross-node fails, capture on node `eth0` for the tunnel port, and check that nothing between the nodes blocks UDP 8472.
4. Service name and DNS: only after step 2 passes. A DNS failure with working Pod-to-Pod traffic is a DNS problem, not a CNI problem.

---

## Version Snapshot

> **Landscape snapshot — as of 2026-12, checked 2026-12-20. These projects release often; verify against each project's release page and compatibility list before relying on specifics.**
>
> | Component | Version in the lab | Note |
> |---|---|---|
> | Cilium | 1.20.6 <!-- exam-version-literal: example 1.20 --> | Its compatibility list names Kubernetes 1.33 to 1.36 as e2e tested; the development branch adds 1.37. The lab runs it on a 1.37 node image, which shows this lab working, not upstream support. <!-- exam-version-literal: example 1.33 1.36 1.37 --> |
> | Multus CNI | 4.3.2 (thin plugin manifest) | The manifest's image tag is `snapshot`; the lab pins `v4.3.2` by digest. |
> | Whereabouts | 0.9.4 | The install manifest's image tag is `latest`; the lab pins `v0.9.4` by digest. |
> | CNI plugins (`macvlan`) | 1.10.0 <!-- exam-version-literal: example 1.10 --> | kind's node image ships only `host-local`, `loopback`, `portmap` and `ptp`. |
> | kind / node image | 0.33.0 / Kubernetes 1.37.0 <!-- exam-version-literal: example 1.37 --> | From `docs/pins/kubernetes.yaml`. |
> | Helm | 3.22.1 on the lab runner | The lab accepts Helm 3.22 or later, or Helm 4. |

---

## Did You Know?

- **The two allocators can disagree without anything being wrong.** In `cluster-pool` mode the Cilium operator writes node CIDRs to `CiliumNode` objects instead of the `Node` object. On the lab's kind cluster, `node.spec.podCIDRs` shows kind's `10.244.x.0/24` slices while every Pod gets a `10.200.0.x` address.
- **The CNI version in a configuration file is a protocol version, not a plugin release.** In the lab, Cilium 1.20 writes `"cniVersion": "1.0.0"` while the lab's NAD declares `0.3.1` for macvlan, and both work side by side. The runtime speaks the version each configuration declares. <!-- exam-version-literal: example 1.20 -->
- **On a Multus node, the runtime runs a copy of the default plugin's configuration.** The `00-multus.conflist` in the lab holds Cilium's whole configuration inside its `delegates` list. When you troubleshoot the default network on such a node, read both files, because the runtime executes Multus's.
- **A /27 does not give you 32 Pods.** Two addresses go to network and broadcast, and the Cilium agent holds two more for its router and health endpoint, so the lab's node fits 28 Pod addresses, shared with system Pods.

---

## Common Mistakes

| Mistake | Why it happens | Fix |
|---|---|---|
| Installing Multus beside Cilium with the default `cni.exclusive=true` | The default suits a single-plugin cluster, and the Multus manifests do not mention it | Set `cni.exclusive=false` so Cilium does not rename Multus's file to `*.cilium_bak` |
| Hand-editing a configuration file the agent owns and walking away | The edit works until the agent restarts | Fix the Helm values or agent configuration; restart the agent and confirm it rewrote the file |
| Reading `node.spec.podCIDRs` to diagnose Cilium `cluster-pool` exhaustion | The field is populated and looks authoritative | Read `CiliumNode` `spec.ipam.podCIDRs` and the agent's `cilium-dbg status` IPAM line |
| Changing `clusterPoolIPv4MaskSize` or an existing pool entry to "make room" | It looks like the obvious knob | Not supported on a running cluster: add a pool entry, add nodes, or move Pods |
| Concluding the cluster has addresses because the pool is large | The pool and the node slice are different layers | Exhaustion is per node: compare the node's counter, not the pool |
| A NAD whose plugin binary is missing on some nodes | The NAD is a Kubernetes API object, not a file on each node, so it looks ready on every node | Install the binary on every node that can run such Pods, then retest on each |
| Using `host-local` IPAM for a secondary network spanning nodes | It works on one node in testing | Use cluster-wide IPAM such as Whereabouts, or give each node a non-overlapping range |
| Running `tcpdump` with no count, no timeout and no filter | It works on a quiet laptop | Bound with `-c` and `timeout`, filter by host or port, and add `-n` |
| Debugging DNS before Pod-to-Pod reachability | The application's error names a host name | Prove Pod IP to Pod IP first, then move up to Services and DNS |

---

## Quiz

<details>
<summary>1. A task gives you a two-node cluster where both nodes are NotReady and no Pod has an IP. The task asks for Cilium installed with Helm and Multus added afterwards. Which Cilium value must you change from its default, and what happens if you forget it?</summary>

Set `cni.exclusive=false`. The default `true` makes Cilium take ownership of `/etc/cni/net.d`, renaming every non-Cilium configuration to `*.cilium_bak`. Multus works by writing its own configuration file so that it sorts before Cilium's. With exclusive ownership on, that file can be renamed away, and Pods then get only Cilium's `eth0` while their attachment annotations are never acted on. The NotReady nodes themselves are expected: they turn Ready once the plugin is installed.

</details>

<details>
<summary>2. After someone edited a node's CNI file, new Pods on that node stay in ContainerCreating with <code>failed to find plugin "cilium-cnx" in path [/opt/cni/bin]</code>, but the node is Ready. Why is the node Ready, and what is the quickest durable fix?</summary>

The node is Ready because the runtime loaded a syntactically valid network configuration, so it reports its network as ready. The failure only appears when the runtime runs the named plugin for a new sandbox, and no binary called `cilium-cnx` exists. That shape differs from a missing configuration file, which turns the node NotReady. The durable fix is to let the owner rewrite the file: delete the Cilium agent Pod on that node so the DaemonSet starts a new one, then confirm that `05-cilium.conflist` names `cilium-cni` again and the waiting Pod gets an address. A hand edit also works, but the agent rewrites its file when it starts, so the agent's version is the one that lasts.

</details>

<details>
<summary>3. A Deployment pinned to one node has 12 of 40 replicas stuck. Their events end in <code>postIpamFailure "range is full"</code>. The Cilium pool is 10.200.0.0/16 and a colleague proposes raising <code>clusterPoolIPv4MaskSize</code> from 27 to 24. Evaluate the proposal.</summary>

Reject it. The error says the node's own CIDR is full, not the pool: the agent on that node allocated every address in its `/27` (30 allocatable, two held by the router and health endpoints). The Cilium documentation states that changing `clusterPoolIPv4MaskSize` is not possible, so the change would not give existing nodes bigger slices. The supported responses are to spread the Pods across nodes, reduce the replicas on that node, or add nodes, each of which gets its own CIDR. Adding a new pool entry helps only when the pool itself cannot give a node a CIDR.

</details>

<details>
<summary>4. In a cluster-pool Cilium cluster, <code>kubectl get node worker -o jsonpath='{.spec.podCIDRs}'</code> prints 10.244.1.0/24, but every Pod on that node has a 10.200.0.x address. Is something misconfigured?</summary>

No. In `cluster-pool` mode the Cilium operator assigns each node's CIDR through the `CiliumNode` object, and the agent allocates from that range. `node.spec.podCIDRs` is filled by kube-controller-manager when it runs with `--allocate-node-cidrs`, as kind starts it, and Cilium does not use it in this mode. Read `kubectl get ciliumnode worker -o jsonpath='{.spec.ipam.podCIDRs}'` instead. The two ranges only need to agree in `kubernetes` IPAM mode, where Cilium reads the Node object.

</details>

<details>
<summary>5. Two Pods request the same macvlan NetworkAttachmentDefinition. The one on the worker has net1; the one on the control-plane node has only eth0 and no error events. Both were created a few seconds after the Multus DaemonSet reported rolled out. What is the most likely cause, and how do you prove it?</summary>

The Multus configuration was not yet on the control-plane node when that Pod's sandbox was created. A DaemonSet reports ready when its Pods are ready, and in the lab the Multus daemon wrote `00-multus.conflist` shortly after, so the runtime set the Pod up with Cilium's configuration alone and never read the annotation. Prove it by listing `/etc/cni/net.d/` on that node with full timestamps, comparing the Multus file's time with the Pod's creation time, and checking which network containerd loaded with `crictl info`. Recreate the Pod once the file exists on every node, and in a script wait for the file, not for the DaemonSet.

</details>

<details>
<summary>6. A Pod stays in ContainerCreating with a <code>NoNetworkFound</code> event naming <code>macvlan-nett</code>, and a FailedCreatePodSandBox event whose plugin is multus. Is Cilium involved?</summary>

No. Multus failed while loading the Pod's requested networks, before it called any plugin, because no NetworkAttachmentDefinition named `macvlan-nett` exists in the Pod's namespace. Fix the annotation or create the NAD in that namespace; the annotation also accepts `<namespace>/<name>` for a definition in another namespace. Nothing in Cilium's configuration changes the result.

</details>

<details>
<summary>7. Pod A on node 1 cannot ping Pod B on node 2, but Pods on the same node reach each other. A capture on node 1's Pod-side lxc interface shows the echo requests; a capture of <code>udp port 8472</code> on node 1's eth0 shows encapsulated packets leaving; the same capture on node 2's eth0 shows nothing. Where is the fault, and what is the next check?</summary>

Between the two nodes' `eth0` interfaces: node 1 encapsulated the packets and sent them, and node 2 never received them. That rules out Pod A, its veth and node 1's Cilium datapath. The next check is the underlay path for VXLAN's UDP port 8472: node firewall rules, which the Cilium troubleshooting guide names, any cloud security groups between the nodes, and node-to-node reachability on the addresses the tunnel uses. Capturing at each hop is what turned "the network is broken" into one segment.

</details>

<details>
<summary>8. You need the host-side interface of a Pod's eth0 on its node, and the node has dozens of lxc interfaces. Which two reads identify it, and why do they work?</summary>

Inside the Pod, read `/sys/class/net/eth0/iflink`, which gives the interface index that `eth0` is linked to. On the node, find the interface with that index in `ip -o link`. A veth pair links its two ends, so the Pod's `eth0` reports its peer's index, and that index identifies one `lxc...` interface on the node. `crictl inspectp` and `nsenter -t <pid> -n` get you into the Pod's namespace when the container has no shell or tools.

</details>

---

## Hands-On Exercise

This exercise builds the module's whole path on a disposable two-node kind cluster: install Cilium with Helm, break and repair its configuration, exhaust a node's Pod CIDR, attach a second network with Multus, and trace packets on a node. Each task states the result that the repository's lab harness checks when it runs every block of this exercise on a hosted Linux runner, with kind v0.33.0, the pinned Kubernetes 1.37.0 node image and the runner's Helm (3.22.1 when this page was written). Record what your cluster shows; when it differs, the difference is the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

You need Docker with a running daemon (every `kind` command selects kind's Docker provider, and node-level steps run inside the kind node containers with `docker exec`), kind v0.33.0, a `kubectl` client from 1.36 to 1.38 (inside the one-minor skew of the 1.37 node image), Helm 3.22 or later or Helm 4, `curl` and `sha256sum`, and network access to GitHub and the container registries. Use one Bash session for the whole exercise. The cluster runs a few dozen Pods; give Docker at least 4 CPUs and 8 GB of memory. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block refuses to run if this shell already records a lab cluster, if the `kubectl` client or Helm is outside the supported range, if `sha256sum` is missing, or if Docker reports no daemon ID. Each refusal prints its reason and leaves the block with a non-zero status. It then makes a private directory with `mktemp -d`, derives the cluster name from that directory's random suffix, writes the Docker daemon ID to a `docker-id` file before creating anything (so Cleanup can refuse to run against a different daemon), and creates a two-node cluster from the `kindest/node:v1.37.0` image pinned by the digest recorded in `docs/pins/kubernetes.yaml`. The kind configuration sets `disableDefaultCNI: true`, so kind installs no network plugin. The cluster's kubeconfig is written only into the run directory.

Two helpers keep every call on this run's cluster. `netlab` runs `kubectl` with the run's kubeconfig, its `kind-<cluster name>` context, the `net-lab` namespace and a cache directory inside the run directory. `netlab_helm` runs `helm` with the same kubeconfig and context, and keeps Helm's cache, configuration and data directories inside the run directory too.

```bash
netlab() {
  command kubectl --kubeconfig "${NETLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$NETLAB_DIR/cache" \
    --context "kind-${NETLAB_CLUSTER:?run the Setup block first}" --namespace net-lab "$@"
}
netlab_helm() {
  HELM_CACHE_HOME="${NETLAB_DIR:?run the Setup block first}/helm/cache" \
    HELM_CONFIG_HOME="$NETLAB_DIR/helm/config" HELM_DATA_HOME="$NETLAB_DIR/helm/data" \
    command helm --kubeconfig "$NETLAB_DIR/kubeconfig" \
    --kube-context "kind-${NETLAB_CLUSTER:?run the Setup block first}" "$@"
}
netlab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
netlab_helm_version=$(helm version --template '{{.Version}}' 2>/dev/null)
if [[ -n ${NETLAB_CREATED:-} || -n ${NETLAB_DIR:-} ]]; then
  echo "This shell already has Setup state for '${NETLAB_CLUSTER:-unknown}'. Follow the Cleanup block if NETLAB_CREATED is true or the failed-Setup recovery instructions below otherwise." >&2; false
elif [[ -z $netlab_minor || $netlab_minor -lt 36 || $netlab_minor -gt 38 ]]; then
  echo "kubectl client minor '${netlab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif [[ ! $netlab_helm_version =~ ^v(3\.(2[2-9]|[3-9][0-9])|4\.[0-9]+)\. ]]; then
  echo "Helm '${netlab_helm_version:-not found}' is not 3.22 or later or 4.x; install a supported Helm first." >&2; false
elif ! command -v sha256sum >/dev/null; then
  echo 'This lab checks every download with sha256sum; install it first (on macOS it is in coreutils).' >&2; false
elif ! NETLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $NETLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset NETLAB_DOCKER_ID; false
else
  NETLAB_DIR=$(mktemp -d /tmp/ckne-netlab.XXXXXXXX) &&
    NETLAB_CLUSTER=ckne-netlab-$(printf %s "${NETLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$NETLAB_DOCKER_ID" > "$NETLAB_DIR/docker-id" &&
    printf 'NETLAB_DIR=%s\nNETLAB_CLUSTER=%s\n%s\n' "$NETLAB_DIR" "$NETLAB_CLUSTER" 'NETLAB_DOCKER_ID=$(<"$NETLAB_DIR/docker-id")' &&
    mkdir "$NETLAB_DIR/files" &&
    cat > "$NETLAB_DIR/files/kind.yaml" <<'EOF' &&
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
networking:
  disableDefaultCNI: true
nodes:
- role: control-plane
- role: worker
EOF
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$NETLAB_CLUSTER" --kubeconfig "$NETLAB_DIR/kubeconfig" \
      --config "$NETLAB_DIR/files/kind.yaml" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    NETLAB_CREATED=true &&
    NETLAB_CP=$NETLAB_CLUSTER-control-plane && NETLAB_WORKER=$NETLAB_CLUSTER-worker &&
    [[ $(KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name "$NETLAB_CLUSTER" | LC_ALL=C sort | tr '\n' ' ') == "$NETLAB_CP $NETLAB_WORKER " ]] &&
    command kubectl --kubeconfig "$NETLAB_DIR/kubeconfig" --cache-dir "$NETLAB_DIR/cache" \
      --context "kind-$NETLAB_CLUSTER" create namespace net-lab &&
    netlab version && echo "helm $netlab_helm_version" &&
    netlab get nodes -o wide
fi
```

Continue only when the block printed the `NETLAB_DIR=...`, `NETLAB_CLUSTER=...` and `NETLAB_DOCKER_ID=...` lines, `namespace/net-lab created`, a server version of `v1.37.0`, and two nodes, `<cluster name>-control-plane` and `<cluster name>-worker`, both `NotReady`. NotReady is expected: there is no network plugin yet. The node check expects exactly those two node names; if it fails, the cluster is still this run's and the Cleanup block below removes it. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run directory with `rm -f "$NETLAB_DIR/files/kind.yaml"; rmdir "$NETLAB_DIR/files"; kept_id=$(<"$NETLAB_DIR/docker-id"); rm -f "$NETLAB_DIR/docker-id" && rmdir "$NETLAB_DIR" && unset NETLAB_DIR NETLAB_CLUSTER NETLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$NETLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$NETLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. **Lesson advice.** Do not assume that a failed `kind create cluster` removed what it started; check for the cluster before you clean up. If `kind get clusters` itself fails, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed and you know that this Setup run created the cluster, run `NETLAB_CREATED=true` and then the Cleanup block below. If you cannot establish that this run created the cluster, leave it alone. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$NETLAB_DIR/kubeconfig" "$NETLAB_DIR/files/kind.yaml"; rmdir "$NETLAB_DIR/files"; kept_id=$(<"$NETLAB_DIR/docker-id"); rm -f "$NETLAB_DIR/docker-id" && rmdir "$NETLAB_DIR" && unset NETLAB_DIR NETLAB_CLUSTER NETLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$NETLAB_DIR/docker-id"; false; }`.

`netlab` and `netlab_helm` refuse to run when `NETLAB_DIR` or `NETLAB_CLUSTER` is unset, so a new terminal cannot fall back to another cluster: Bash names the missing variable, prints `run the Setup block first`, and runs nothing. A `-n kube-system` on a `netlab` command overrides its default namespace but never its kubeconfig or context.

### Task 1: Install Cilium with Helm and Read Its State

Install Cilium from its Helm chart with the values explained in Installing and Configuring a CNI Plugin, then check the result from the node, the agent and the two Pod CIDR records.

```bash
docker exec "${NETLAB_WORKER:?run the Setup block first}" ls -A /etc/cni/net.d/ /opt/cni/bin/
netlab_helm install cilium cilium --repo https://helm.cilium.io/ --version 1.20.6 \
  --namespace kube-system \
  --set ipam.mode=cluster-pool \
  --set 'ipam.operator.clusterPoolIPv4PodCIDRList={10.200.0.0/16}' \
  --set ipam.operator.clusterPoolIPv4MaskSize=27 \
  --set cni.exclusive=false
netlab -n kube-system rollout status daemonset/cilium --timeout=300s
netlab wait --for=condition=Ready node --all --timeout=300s
netlab get ciliumnodes -o custom-columns=NAME:.metadata.name,CILIUM_PODCIDRS:.spec.ipam.podCIDRs
netlab get nodes -o custom-columns=NAME:.metadata.name,NODE_PODCIDRS:.spec.podCIDRs
docker exec "$NETLAB_WORKER" ls /etc/cni/net.d/
docker exec "$NETLAB_WORKER" cat /etc/cni/net.d/05-cilium.conflist
NETLAB_AGENT=$(netlab -n kube-system get pods -l k8s-app=cilium --field-selector spec.nodeName="$NETLAB_WORKER" -o jsonpath='{.items[0].metadata.name}') &&
  echo "worker agent: $NETLAB_AGENT"
netlab -n kube-system exec "$NETLAB_AGENT" -c cilium-agent -- cilium-dbg status | grep -E 'KubeProxyReplacement|CNI Config file|IPAM|Routing'
netlab -n kube-system get configmap cilium-config -o jsonpath='cni-exclusive={.data.cni-exclusive}{"\n"}write-cni-conf-when-ready={.data.write-cni-conf-when-ready}{"\n"}'
```

Expected results:

- Before the install, the worker's `/etc/cni/net.d/` is empty and `/opt/cni/bin/` holds only `host-local`, `loopback`, `portmap` and `ptp`.
- Helm prints `STATUS: deployed` and `Your release version is 1.20.6`. The rollout ends with `daemon set "cilium" successfully rolled out`, and both nodes report `condition met`.
- Each node has a `/27` from `10.200.0.0/16` in `CILIUM_PODCIDRS`, while `NODE_PODCIDRS` shows kind's `10.244.0.0/24` and `10.244.1.0/24`. They differ, and nothing is broken.
- The worker's directory now holds `05-cilium.conflist`, naming `"type": "cilium-cni"` with `"cniVersion": "1.0.0"`.
- The agent reports `KubeProxyReplacement: False`, `CNI Config file: successfully wrote CNI configuration file to /host/etc/cni/net.d/05-cilium.conflist`, `IPAM: IPv4: N/30 allocated from 10.200.0.x/27` and `Routing: Network: Tunnel [vxlan]`, and the configuration map shows `cni-exclusive=false`. `N` is 2, the agent's router and health addresses, plus one for each Pod already placed on the worker, such as a CoreDNS replica.

<details>
<summary>Solution notes for Task 1</summary>

The agent wrote the configuration file only when it was ready, which is why the nodes turned Ready only once the agent Pods were running, not when Helm returned. The 2 in the IPAM count is the agent's own router and health addresses. On the exam, the same checks run on the task host with plain `kubectl` and `helm`; `ssh` to a node replaces `docker exec`.

</details>

### Task 2: Break and Repair the CNI Configuration

Break the worker's configuration so that it names a plugin binary that does not exist, then create a Pod pinned to that node.

```bash
docker exec "${NETLAB_WORKER:?run the Setup block first}" sh -c \
  'sed -i "s/\"cilium-cni\"/\"cilium-cnx\"/" /etc/cni/net.d/05-cilium.conflist && grep "\"type\"" /etc/cni/net.d/05-cilium.conflist'
netlab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: cni-probe
spec:
  nodeName: $NETLAB_WORKER
  containers:
  - name: pause
    image: registry.k8s.io/pause:3.10.1
EOF
```

Before reading on, predict two things: will the worker turn NotReady, and will the Cilium agent, which is still running, repair the file on its own?

<details>
<summary>Commands for the evidence</summary>

```bash
netlab_seen=no
for netlab_try in {1..30}; do
  netlab_ev=$(netlab get events --field-selector involvedObject.name=cni-probe,reason=FailedCreatePodSandBox -o jsonpath='{.items[*].message}') || netlab_ev=
  if [[ -n $netlab_ev ]]; then netlab_seen=yes; break; fi
  sleep 2
done
echo "sandbox failure seen: $netlab_seen"; printf '%s\n' "$netlab_ev"
netlab get pod cni-probe -o wide
netlab get node "$NETLAB_WORKER" -o jsonpath='Ready={.status.conditions[?(@.type=="Ready")].status}{"\n"}'
sleep 20
docker exec "$NETLAB_WORKER" grep '"type"' /etc/cni/net.d/05-cilium.conflist
```

</details>

Expected results: the `grep` after the edit shows `"type": "cilium-cnx"`. Within a few seconds the loop prints `sandbox failure seen: yes` and the event `... plugin type="cilium-cnx" failed (add): failed to find plugin "cilium-cnx" in path [/opt/cni/bin]`. The Pod is `ContainerCreating` with no IP on the worker, and the node still reports `Ready=True`. Twenty seconds later the file still names `cilium-cnx`: the running agent did not repair it.

Now repair it through the owner. Delete the worker's Cilium agent Pod, let the DaemonSet start a new one, and check the file and the waiting Pod.

```bash
netlab -n kube-system delete pod "${NETLAB_AGENT:?run Task 1 first}"
netlab -n kube-system rollout status daemonset/cilium --timeout=300s
docker exec "$NETLAB_WORKER" grep '"type"' /etc/cni/net.d/05-cilium.conflist
netlab wait --for=condition=Ready pod/cni-probe --timeout=180s
netlab get pod cni-probe -o wide
netlab delete pod cni-probe
```

Expected results: `pod "cilium-..." deleted`, the rollout completes, the file names `"type": "cilium-cni"` again, `pod/cni-probe condition met`, and the Pod is `Running` on the worker with a `10.200.0.x` address. In the hosted run the Pod became Ready within a second of the rollout finishing.

<details>
<summary>Solution notes for Task 2</summary>

The runtime loaded a valid configuration, so it reported its network as ready and the node stayed Ready; the failure only appeared when it ran the named plugin for a new sandbox. The agent writes its configuration when it starts and becomes ready, so a restart restored the file without anyone typing JSON. On a node where you cannot restart the agent, writing the correct file by hand also works, but the agent's version is what survives its next restart.

</details>

### Task 3: Exhaust and Diagnose the Node's Pod CIDR

Pin a 40-replica Deployment to the worker. With a `/27` per node, the node cannot give every replica an address.

```bash
NETLAB_AGENT=$(netlab -n kube-system get pods -l k8s-app=cilium --field-selector spec.nodeName="${NETLAB_WORKER:?run the Setup block first}" -o jsonpath='{.items[0].metadata.name}') &&
  echo "worker agent: $NETLAB_AGENT"
netlab apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: fill
spec:
  replicas: 40
  selector:
    matchLabels:
      app: fill
  template:
    metadata:
      labels:
        app: fill
    spec:
      nodeSelector:
        kubernetes.io/hostname: $NETLAB_WORKER
      terminationGracePeriodSeconds: 0
      containers:
      - name: pause
        image: registry.k8s.io/pause:3.10.1
EOF
for netlab_try in {1..60}; do
  netlab_ipam=$(netlab -n kube-system exec "$NETLAB_AGENT" -c cilium-agent -- cilium-dbg status | grep IPAM) || netlab_ipam=
  [[ $netlab_ipam == *" 30/30 "* ]] && break
  sleep 2
done
echo "$netlab_ipam"
```

Expected results: `deployment.apps/fill created`, then the agent's line `IPAM: IPv4: 30/30 allocated from 10.200.0.x/27`. Diagnose it before reading the answer: which Pods are stuck, what their events say, and which objects show the node's range and its owners.

<details>
<summary>Commands for the evidence</summary>

```bash
for netlab_try in {1..60}; do
  netlab_running=$(netlab get pods -l app=fill --field-selector status.phase=Running --no-headers | wc -l)
  netlab_alloc=$(netlab -n kube-system exec "$NETLAB_AGENT" -c cilium-agent -- cilium-dbg status --verbose |
    sed -n '/^Allocated addresses/,/^[A-Z]/p' | grep -c '(net-lab/fill-') || netlab_alloc=0
  (( netlab_running > 0 && netlab_running == netlab_alloc )) && break
  sleep 2
done
echo "fill Pods Running: $netlab_running; addresses the agent allocated to fill Pods: $netlab_alloc"
netlab get pods -l app=fill --no-headers | awk '{print $3}' | sort | uniq -c
NETLAB_STUCK=$(netlab get pods -l app=fill --field-selector status.phase=Pending -o jsonpath='{.items[0].metadata.name}') &&
  echo "stuck pod: $NETLAB_STUCK"
for netlab_try in {1..30}; do
  netlab_ev=$(netlab get events --field-selector involvedObject.name="$NETLAB_STUCK",reason=FailedCreatePodSandBox -o jsonpath='{.items[0].message}') || netlab_ev=
  [[ -n $netlab_ev ]] && break
  sleep 2
done
printf '%s\n' "$netlab_ev"
netlab get ciliumnode "$NETLAB_WORKER" -o jsonpath='{.spec.ipam.podCIDRs}{"\n"}'
netlab -n kube-system exec "$NETLAB_AGENT" -c cilium-agent -- cilium-dbg status --verbose | sed -n '/^Allocated addresses/,/^[A-Z]/p' | grep -v 'net-lab/fill'
```

</details>

Expected results: the counts show `fill` Pods `Running` and the rest `ContainerCreating`. A Pod that already has an address can still be starting when the IPAM counter reaches 30/30, so the first loop waits until the number of Running `fill` Pods equals the number of addresses the agent's verbose status lists for `fill` Pods, and prints both numbers. Hosted runs that counted straight after the 30/30 line caught as few as 0 Running. The Running count ends at 28 minus one for each system Pod on the worker that takes a Pod-network address, such as a CoreDNS replica or the local-path-provisioner; host-network Pods such as the Cilium agent and kube-proxy take none. A run with no such system Pods there showed 28 Running and 12 stuck. The stuck Pod's event reads `... plugin type="cilium-cni" failed (add): unable to allocate IP via local cilium agent: [POST /ipam][502] postIpamFailure "range is full"`. The `CiliumNode` shows the same `/27` as the status line. The verbose allocation list, with the `fill` Pods filtered out, shows `(router)` and `(health)` and any system Pods on that node.

Relieve the node and watch the addresses come back:

```bash
netlab scale deployment fill --replicas=20
netlab rollout status deployment/fill --timeout=180s
for netlab_try in {1..30}; do
  netlab_ipam=$(netlab -n kube-system exec "$NETLAB_AGENT" -c cilium-agent -- cilium-dbg status | grep IPAM) || netlab_ipam=
  [[ -n $netlab_ipam && $netlab_ipam != *" 30/30 "* ]] && break
  sleep 2
done
echo "$netlab_ipam"
netlab delete deployment fill
```

Expected results: `deployment.apps/fill scaled`, `deployment "fill" successfully rolled out`, and an IPAM line below 30: `22/30` for the 20 `fill` Pods, the router and the health endpoint, plus one for each system Pod on the worker (`24/30` in a hosted run where a CoreDNS replica and the local-path-provisioner Pod ran there). The addresses came back within seconds of the scale-down.

<details>
<summary>Solution notes for Task 3</summary>

The cluster pool still had most of its `/16` free; the worker's `/27` did not. That is why the stuck Pods' error names the local agent and the `range is full` refusal. The relief here was capacity: fewer Pods on that node. The lasting fixes are the ones the IPAM section lists: spread the workload, add nodes, or, if the pool itself runs out, add an entry to `clusterPoolIPv4PodCIDRList`. Changing the mask size on a running cluster is not one of them.

</details>

### Task 4: Attach a Secondary Interface with Multus and Whereabouts

First put the `macvlan` plugin on both nodes, because kind ships without it. The block downloads the CNI plugins release for the node's architecture, checks it against the release's published SHA-256, and streams only `macvlan` into each node's `/opt/cni/bin/`. Then it downloads the Multus thin-plugin manifest and the Whereabouts manifests at fixed release tags, checks each file's SHA-256, pins the images (the manifests reference the `snapshot` and `latest` tags) to their release tags by digest, and applies them.

The block also raises the Multus container's memory limit from the manifest's 50Mi to 200Mi. On every start that container copies its `multus` binary (67 MiB on amd64) to the node; the kernel charges the copy's cached pages to the limit and cannot free them until they reach the disk, so at 50Mi the container was sometimes killed (`OOMKilled`, exit code 137) before it printed a line.

```bash
netlab_arch=$(docker exec "${NETLAB_WORKER:?run the Setup block first}" uname -m) && echo "node architecture: $netlab_arch"
case $netlab_arch in
  x86_64) netlab_arch=amd64 netlab_sum=ce8603d6a1bd448efba5bd6dc44f38dce349f821aa57e1bb354b52628ebf1853 ;;
  aarch64) netlab_arch=arm64 netlab_sum=4f25d7f136be368746185fba6557d799cf3e1890f7556d450744ea20d300d68c ;;
  *) echo "unsupported node architecture $netlab_arch" >&2; netlab_sum= ;;
esac
curl -fsSLo "$NETLAB_DIR/files/cni-plugins.tgz" "https://github.com/containernetworking/plugins/releases/download/v1.10.0/cni-plugins-linux-$netlab_arch-v1.10.0.tgz" &&
  echo "${netlab_sum:?no checksum for this architecture}  $NETLAB_DIR/files/cni-plugins.tgz" | sha256sum -c - &&
  docker exec -i "$NETLAB_CP" tar -xzf - -C /opt/cni/bin ./macvlan < "$NETLAB_DIR/files/cni-plugins.tgz" &&
  docker exec -i "$NETLAB_WORKER" tar -xzf - -C /opt/cni/bin ./macvlan < "$NETLAB_DIR/files/cni-plugins.tgz" &&
  docker exec "$NETLAB_WORKER" ls /opt/cni/bin/
netlab_get() {  # usage: netlab_get <url> <file name> <sha256>
  curl -fsSLo "$NETLAB_DIR/files/$2" "$1" && echo "$3  $NETLAB_DIR/files/$2" | sha256sum -c -
}
netlab_get https://raw.githubusercontent.com/k8snetworkplumbingwg/multus-cni/v4.3.2/deployments/multus-daemonset.yml \
  multus.yml 801f63ecb8891a24a48116570b843dfdae6472478cf943f57bb620c2f8399a43 &&
  netlab_get https://raw.githubusercontent.com/k8snetworkplumbingwg/whereabouts/v0.9.4/doc/crds/daemonset-install.yaml \
    whereabouts.yaml 5c4e4d528cb29f5b1ce0cda304485c6fc51e8187f2cced7c24df97e332803ab2 &&
  netlab_get https://raw.githubusercontent.com/k8snetworkplumbingwg/whereabouts/v0.9.4/doc/crds/whereabouts.cni.cncf.io_ippools.yaml \
    whereabouts-ippools.yaml 8957e53f260e5ee0ad6560743d02c609ff21e15f6c3b23851971522b3bf6027a &&
  netlab_get https://raw.githubusercontent.com/k8snetworkplumbingwg/whereabouts/v0.9.4/doc/crds/whereabouts.cni.cncf.io_overlappingrangeipreservations.yaml \
    whereabouts-reservations.yaml 59ff31b1cbe8ff7732160f3f533a71884c4bb03b18d2aa48c97b0a2aadcc4cb0 &&
  sed -i.orig -e 's#ghcr.io/k8snetworkplumbingwg/multus-cni:snapshot#ghcr.io/k8snetworkplumbingwg/multus-cni:v4.3.2@sha256:82310e48db2eddf8c2329c1199d5693dc54532c773081a319bf19290a4ce6f73#' \
    -e '/limits:/,/memory:/s/"50Mi"/"200Mi"/' "$NETLAB_DIR/files/multus.yml" &&
  sed -i.orig 's#ghcr.io/k8snetworkplumbingwg/whereabouts:latest#ghcr.io/k8snetworkplumbingwg/whereabouts:v0.9.4@sha256:f279fd7dc1124d7819330fb2e07357990b2b4c5d8733aef1b028573c29f05e14#' "$NETLAB_DIR/files/whereabouts.yaml" &&
  grep -h 'image: ghcr.io' "$NETLAB_DIR/files/multus.yml" "$NETLAB_DIR/files/whereabouts.yaml" &&
  { sed -n '/limits:/,/memory:/p' "$NETLAB_DIR/files/multus.yml" | grep 'memory: "200Mi"' ||
    { echo "The Multus memory limit in multus.yml is not 200Mi; no manifest was applied." >&2; false; }; } &&
  netlab -n kube-system apply -f "$NETLAB_DIR/files/multus.yml" &&
  netlab apply -f "$NETLAB_DIR/files/whereabouts-ippools.yaml" -f "$NETLAB_DIR/files/whereabouts-reservations.yaml" &&
  netlab -n kube-system apply -f "$NETLAB_DIR/files/whereabouts.yaml" &&
  netlab -n kube-system rollout status daemonset/kube-multus-ds --timeout=300s &&
  netlab -n kube-system rollout status daemonset/whereabouts --timeout=300s
```

Expected results: the node architecture (`x86_64` on the hosted run), five `OK` lines from `sha256sum`, one for the plugins archive and four for the manifests, `macvlan` in the worker's `/opt/cni/bin/` beside `cilium-cni`, every `image: ghcr.io/...` line pinned to `v4.3.2@sha256:...` or `v0.9.4@sha256:...`, the line `memory: "200Mi"`, which is the new Multus limit, the created objects, and both DaemonSets `successfully rolled out`. If a manifest fails its checksum or the new limit is missing, the block stops before it applies any manifest.

A rolled-out DaemonSet does not prove that each node's runtime now runs Multus. The Multus daemon writes its configuration after its container starts, and a Pod whose sandbox is created before that gets Cilium's `eth0` only, with no error. In earlier runs of this lab the file was missing on one node right after the rollout reported success, and in one hosted run the worker still had no file two minutes later. Wait, for about five minutes, until the file exists on both nodes and has not changed for ten seconds, because a file that is still being written or replaced is no better than none; then ask containerd which network it loaded. If a node still has no file, or the file never settles, the block says so, prints the last checksum reading and, for a node without the file, that node's Multus Pod (two while an old one is still terminating), its events and its log; the last command, which checks both nodes and the wait, then fails. If a Multus container has restarted, the block also prints why the last one ended: its exit code, the reason Kubernetes recorded and that container's own log. The block reads that log with `kubectl logs --previous`, which you need once a replacement container is running. While a Pod waits in `CrashLoopBackOff`, no replacement is running, and plain `kubectl logs` shows the same log:

```bash
netlab_stable=0; netlab_prev=
for netlab_try in {1..150}; do
  netlab_now=$(for netlab_node in "${NETLAB_CP:?run the Setup block first}" "$NETLAB_WORKER"; do
    docker exec "$netlab_node" sha256sum /etc/cni/net.d/00-multus.conflist 2>/dev/null || echo "missing on $netlab_node"; done)
  [[ -n $netlab_now && -n ${NETLAB_WORKER:-} ]] || break
  if [[ -n $netlab_now && $netlab_now != *missing* && $netlab_now == "$netlab_prev" ]]; then netlab_stable=$((netlab_stable + 1)); else netlab_stable=0; fi
  netlab_prev=$netlab_now
  (( netlab_stable >= 5 )) && break
  sleep 2
done
if (( netlab_stable >= 5 )); then
  echo "Multus configuration present and unchanged on both nodes for 10 seconds"
else
  echo "Multus configuration not present and stable on both nodes after about five minutes; last reading:" >&2
  printf '%s\n' "$netlab_now" >&2
fi
for netlab_node in "$NETLAB_CP" "$NETLAB_WORKER"; do
  echo "$netlab_node: $(docker exec "$netlab_node" ls /etc/cni/net.d/ | tr '\n' ' ')"
  docker exec "$netlab_node" sh -c 'crictl info | grep -o "\"Name\": *\"[^\"]*\"" | sort -u'
  netlab_pods=$(netlab -n kube-system get pods -l app=multus --field-selector spec.nodeName="$netlab_node" -o name)
  for netlab_pod in $netlab_pods; do  # two names while an old Pod is terminating
    netlab_last=$(netlab -n kube-system get "$netlab_pod" -o jsonpath='{range .status.containerStatuses[?(@.lastState.terminated)]}{.name}{" restarted "}{.restartCount}{" time(s); last exit code "}{.lastState.terminated.exitCode}{", reason "}{.lastState.terminated.reason}{"\n"}{end}')
    if [[ -n $netlab_last ]]; then
      echo "$netlab_node, $netlab_pod: $netlab_last. Log of the container that ended (empty if it printed nothing):" >&2
      netlab -n kube-system logs "$netlab_pod" -c kube-multus --previous --tail=30 >&2
    fi
  done
  if ! docker exec "$netlab_node" test -s /etc/cni/net.d/00-multus.conflist; then
    echo "No Multus configuration on $netlab_node after about five minutes. Its Multus Pod, events and log:" >&2
    [[ -n $netlab_pods ]] || echo "No Multus Pod is scheduled on $netlab_node." >&2
    for netlab_pod in $netlab_pods; do
      netlab -n kube-system get "$netlab_pod" -o wide >&2
      netlab -n kube-system describe "$netlab_pod" | sed -n '/^Events:/,$p' >&2
      netlab -n kube-system logs "$netlab_pod" --all-containers --tail=30 >&2
    done
  fi
done
(( netlab_stable >= 5 )) && docker exec "$NETLAB_CP" test -s /etc/cni/net.d/00-multus.conflist && docker exec "$NETLAB_WORKER" cat /etc/cni/net.d/00-multus.conflist
```

Expected results: `Multus configuration present and unchanged on both nodes for 10 seconds`, then each node lists `00-multus.conflist 05-cilium.conflist multus.d whereabouts.d`, and `crictl info` names `"cni-loopback"` and `"multus-cni-network"`: containerd loaded Multus's file, the first in name order. The file has `"type": "multus"` and a `delegates` list holding Cilium's configuration, copied from `05-cilium.conflist`.

Now create the attachment definition and one Pod on each node that requests it. The control-plane Pod tolerates that node's `NoSchedule` taint.

```bash
netlab apply -f - <<'EOF'
apiVersion: k8s.cni.cncf.io/v1
kind: NetworkAttachmentDefinition
metadata:
  name: macvlan-net
spec:
  config: |
    {
      "cniVersion": "0.3.1",
      "type": "macvlan",
      "master": "eth0",
      "mode": "bridge",
      "ipam": {
        "type": "whereabouts",
        "range": "192.168.250.0/24",
        "range_start": "192.168.250.10",
        "range_end": "192.168.250.20"
      }
    }
EOF
netlab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: mnet-a
  annotations:
    k8s.v1.cni.cncf.io/networks: macvlan-net
spec:
  nodeName: ${NETLAB_CP:?run the Setup block first}
  tolerations:
  - key: node-role.kubernetes.io/control-plane
    operator: Exists
    effect: NoSchedule
  containers:
  - name: shell
    image: nicolaka/netshoot:v0.17
    command: ["sleep", "3600"]
---
apiVersion: v1
kind: Pod
metadata:
  name: mnet-b
  annotations:
    k8s.v1.cni.cncf.io/networks: macvlan-net
spec:
  nodeName: $NETLAB_WORKER
  containers:
  - name: shell
    image: nicolaka/netshoot:v0.17
    command: ["sleep", "3600"]
EOF
netlab wait --for=condition=Ready pod/mnet-a pod/mnet-b --timeout=300s
netlab exec mnet-a -- ip -br addr
netlab exec mnet-b -- ip -br addr
netlab get pod mnet-b -o jsonpath='{.metadata.annotations.k8s\.v1\.cni\.cncf\.io/network-status}{"\n"}'
NETLAB_NET1_A=$(netlab exec mnet-a -- ip -4 -o addr show dev net1 | awk '{print $4}' | cut -d/ -f1) &&
  echo "mnet-a net1: $NETLAB_NET1_A"
netlab exec mnet-b -- ping -c 3 -W 2 -I net1 "$NETLAB_NET1_A"
netlab -n kube-system get ippools.whereabouts.cni.cncf.io -o yaml | sed -n '/allocations:/,/range:/p'
```

Expected results: both Pods `condition met`. Each Pod lists `lo`, `net1@if2` with a `192.168.250.x/24` address and `eth0@ifN` with a `10.200.0.x/32` address. The network-status annotation has two entries: `"name": "cilium"`, `"interface": "eth0"`, `"default": true`, and `"name": "net-lab/macvlan-net"`, `"interface": "net1"`. The cross-node ping over `net1` reports `3 packets transmitted, 3 received, 0% packet loss`. The Whereabouts `IPPool` for `192.168.250.0/24` lists two allocations, `ifname: net1`, with `podref: net-lab/mnet-a` and `podref: net-lab/mnet-b`.

Finally, see what a broken request looks like. The annotation below misspells the definition's name.

```bash
netlab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: mnet-bad
  annotations:
    k8s.v1.cni.cncf.io/networks: macvlan-nett
spec:
  nodeName: ${NETLAB_WORKER:?run the Setup block first}
  containers:
  - name: pause
    image: registry.k8s.io/pause:3.10.1
EOF
for netlab_try in {1..30}; do
  netlab_ev=$(netlab get events --field-selector involvedObject.name=mnet-bad -o jsonpath='{range .items[*]}{.reason}{": "}{.message}{"\n"}{end}') || netlab_ev=
  [[ $netlab_ev == *FailedCreatePodSandBox* ]] && break
  sleep 2
done
printf '%s\n' "$netlab_ev" | sort -u
netlab get pod mnet-bad
netlab delete pod mnet-bad
```

Expected results: a `NoNetworkFound` event, `cannot find a network-attachment-definition (macvlan-nett) in namespace (net-lab)`, and a `FailedCreatePodSandBox` event whose message names `plugin type="multus" failed (add)` and the same missing definition. The Pod stays `ContainerCreating` with no interfaces at all.

<details>
<summary>Solution notes for Task 4</summary>

Multus is the plugin the runtime runs, because its file sorts first; it calls Cilium for `eth0` from the copy in its `delegates` list and then the plugins each requested definition names. That is why a misspelled name fails the whole sandbox: Multus cannot build the Pod's list of networks, so it never calls any plugin. Whereabouts gave the two Pods different addresses although they run on different nodes, because it records allocations in one cluster-wide `IPPool`; `host-local` keeps per-node state and could have given both the same address.

</details>

### Task 5: Trace Packets on the Node

Work on the worker as you would on an exam node. Find `mnet-b`'s network namespace from the runtime, look at it from inside and outside, find its host-side interface, and ask the routing table where traffic goes.

```bash
NETLAB_IP_A=$(netlab get pod mnet-a -o jsonpath='{.status.podIP}') && NETLAB_IP_B=$(netlab get pod mnet-b -o jsonpath='{.status.podIP}') &&
  echo "mnet-a eth0: $NETLAB_IP_A  mnet-b eth0: $NETLAB_IP_B"
docker exec "${NETLAB_WORKER:?run the Setup block first}" ip netns list
NETLAB_SANDBOX=$(docker exec "$NETLAB_WORKER" crictl pods --name mnet-b --namespace net-lab -q) && echo "sandbox: $NETLAB_SANDBOX"
NETLAB_PID=$(docker exec "$NETLAB_WORKER" crictl inspectp -o go-template --template '{{.info.pid}}' "$NETLAB_SANDBOX") && echo "sandbox pid: $NETLAB_PID"
docker exec "$NETLAB_WORKER" ip netns identify "$NETLAB_PID"
docker exec "$NETLAB_WORKER" nsenter -t "$NETLAB_PID" -n ip -br addr
docker exec "$NETLAB_WORKER" nsenter -t "$NETLAB_PID" -n ip route
NETLAB_IFLINK=$(netlab exec mnet-b -- cat /sys/class/net/eth0/iflink) &&
  NETLAB_VETH=$(docker exec "$NETLAB_WORKER" ip -o link show | awk -F': ' -v i="$NETLAB_IFLINK" '$1 == i {print $2}' | cut -d@ -f1) &&
  echo "eth0 is linked to ifindex $NETLAB_IFLINK on the node: $NETLAB_VETH"
docker exec "$NETLAB_WORKER" ip route get "$NETLAB_IP_A"
docker exec "$NETLAB_WORKER" ip -br link show type vxlan
```

Expected results:

- `ip netns list` shows a `cni-...` namespace for each non-host-network Pod on the node, and `ip netns identify` maps the sandbox's process to one of them.
- Inside the namespace, `ip -br addr` matches what `kubectl exec` showed in Task 4, and `ip route` shows `default via 10.200.0.x dev eth0 mtu 1450`, a route to that gateway address, and `192.168.250.0/24 dev net1`. The gateway is the worker's `cilium_host` address, and the 1450-byte MTU leaves room for the VXLAN header.
- The `iflink` value names one `lxc...` interface on the node, the host end of `mnet-b`'s veth pair.
- `ip route get` for `mnet-a`'s address answers `dev cilium_host`: the kernel hands the packet to Cilium, and the next capture shows what Cilium does with it. `cilium_vxlan` is the node's tunnel device.

Next, read the rules. kube-proxy still runs in this cluster, so its NAT rules exist. Create a Service, call it from `mnet-b`, and check whether the node's netfilter connection tracking saw the flow.

```bash
docker exec "${NETLAB_WORKER:?run the Setup block first}" sh -c 'iptables -V; iptables-save -t nat | grep -c "^:CILIUM"; iptables-save -t nat | grep -c "^:KUBE"'
netlab create deployment web --image=nginx:1.30
netlab expose deployment web --port=80
netlab rollout status deployment/web --timeout=180s
NETLAB_SVC=$(netlab get svc web -o jsonpath='{.spec.clusterIP}') && echo "web ClusterIP: $NETLAB_SVC"
for netlab_try in {1..15}; do
  netlab_code=$(netlab exec mnet-b -- curl -s -o /dev/null -w '%{http_code}' --max-time 5 "http://$NETLAB_SVC") && [[ $netlab_code == 200 ]] && break
  sleep 2
done
echo "HTTP status: ${netlab_code:-none}"
docker exec "$NETLAB_WORKER" sh -c 'iptables-save -t nat | grep -F "net-lab/web"'
docker exec "$NETLAB_WORKER" conntrack -L -p tcp -d "$NETLAB_SVC"
```

Expected results: `iptables v1.8.11 (nf_tables)` and non-zero counts of `CILIUM_*` and `KUBE-*` NAT chains. The Service request ends with `HTTP status: 200` (the first attempt can fail while the new Service is still being programmed; the loop makes up to 15 attempts, two seconds apart, each with a five-second limit). kube-proxy's rules for `net-lab/web` are present, including a `KUBE-SERVICES` rule for the ClusterIP and a `DNAT --to-destination 10.200.0.x:80`. Yet `conntrack` reports `0 flow entries have been shown`: netfilter's connection tracking never saw this Pod's connection to the ClusterIP, so kube-proxy's NAT rules did not translate it. Something before netfilter did, and Module 1.2 takes that question further.

Finally, capture. A host-network Pod on the worker brings `tcpdump`; every capture is bounded by a packet count and a timeout, runs in the background, and is read after the traffic it waits for.

The first filter needs one more idea. Cilium's own health checks also cross the tunnel, so `udp port 8472` alone can catch packets that are not your ping. `udp[39] = 1` reads one byte of the UDP packet: 8 bytes of UDP header and 8 of VXLAN header bring you to the inner Ethernet frame, 14 more to the inner IP header, and byte 9 of that header is its protocol field, where 1 means ICMP. The filter is quoted so that Bash does not treat the brackets as a file pattern.

```bash
netlab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: capture
spec:
  nodeName: ${NETLAB_WORKER:?run the Setup block first}
  hostNetwork: true
  containers:
  - name: tcpdump
    image: nicolaka/netshoot:v0.17
    command: ["sleep", "3600"]
    securityContext:
      capabilities:
        add: ["NET_ADMIN", "NET_RAW"]
EOF
netlab wait --for=condition=Ready pod/capture --timeout=180s
netlab_capture() {  # usage: netlab_capture <output file> <tcpdump arguments>; then generate traffic; then netlab_capture_read
  local out=$1; shift
  netlab exec capture -- timeout 30 tcpdump -nn "$@" > "$NETLAB_DIR/files/$out" 2>&1 &
  netlab_cap_pid=$! netlab_cap_out=$out
  sleep 4
}
netlab_capture_read() {
  local rc=0
  wait "$netlab_cap_pid" || rc=$?
  cat "$NETLAB_DIR/files/$netlab_cap_out"
  [[ $rc -eq 0 ]] || { echo "the capture ended with status $rc before it saw its packets" >&2; return 1; }
}
netlab_capture vxlan.txt -i eth0 -c 2 'udp port 8472 and udp[39] = 1'
netlab exec mnet-b -- ping -c 4 -W 2 "$NETLAB_IP_A"
netlab_capture_read
netlab_capture veth.txt -i "$NETLAB_VETH" -c 2 icmp
netlab exec mnet-b -- ping -c 3 -W 2 "$NETLAB_IP_A"
netlab_capture_read
netlab_capture net1.txt -e -i eth0 -c 2 icmp and host "$NETLAB_NET1_A"
netlab exec mnet-b -- ping -c 3 -W 2 -I net1 "$NETLAB_NET1_A"
netlab_capture_read
```

Expected results, one capture at a time:

1. On the worker's `eth0`, filtered to UDP 8472 and an inner protocol of ICMP: two lines of the form `IP 172.18.0.x.<port> > 172.18.0.y.8472: VXLAN, flags [I] (0x08), vni <n>`, each followed by the inner packet, `IP 10.200.0.x > 10.200.0.y: ICMP echo request` and then the `echo reply`. The Pod-to-Pod ping crossed the nodes inside the tunnel, node address to node address.
2. On `mnet-b`'s `lxc...` interface: `ICMP echo request` from `mnet-b`'s address to `mnet-a`'s and the `echo reply`, with no tunnel header. This is the packet before encapsulation.
3. On the worker's `eth0` with `-e`, filtered to `mnet-a`'s `net1` address: the request and reply as plain Ethernet frames, each line starting with the two Pods' macvlan MAC addresses and `ethertype IPv4`, from `192.168.250.x` to `192.168.250.y`. The secondary network's traffic left the node outside Cilium's tunnel.

Each capture prints `2 packets captured`. If `netlab_capture_read` reports that a capture ended before it saw its packets, the traffic did not pass where you captured, and that is the finding to explain.

<details>
<summary>Solution notes for Task 5</summary>

The order is the method: namespace, host interface, route, rules, capture. Each step narrows where a packet can be lost. `crictl inspectp` and `nsenter` work even when a Pod's container has no shell or tools, because they enter the network namespace from the node. The empty conntrack result is evidence, not a failure: it shows that this Pod's Service traffic was translated before netfilter, so reading kube-proxy's iptables rules would not have explained a fault in it. The two `eth0` captures show the difference between the default network, which Cilium encapsulates, and the macvlan network, which it never touches.

</details>

### Prediction and Transfer Cards

Use these cards to practise the troubleshooting outcome on cases the tasks did not run. Decide what you would expect, and the next command, before you open each answer.

**Card A.** The `macvlan-net` definition from Task 4 is applied to a cluster whose nodes name their uplink `ens5`, not `eth0`. A Pod that requests it is scheduled.

<details>
<summary>Check what happens to the Pod</summary>

The Pod stays in `ContainerCreating`: Multus calls `macvlan`, which cannot attach to a `master` interface that does not exist on that node, so the sandbox fails with a `FailedCreatePodSandBox` event from the `multus` plugin that carries the macvlan error. Read the node's interface names with `ip -br link` on the node, then either change `master` to the right name or omit it so that macvlan uses the default-route interface.

</details>

**Card B.** A team copies Task 4's definition but replaces Whereabouts with `"type": "host-local"` and the same range, and runs one Pod on each of two nodes.

<details>
<summary>Check what the two Pods get</summary>

Both Pods can get the same `net1` address, because `host-local` keeps its allocation state on each node and neither node knows about the other's choice. Pings between them then fail or reach the wrong Pod. Use cluster-wide IPAM such as Whereabouts, or give each node its own non-overlapping range.

</details>

### Success Criteria

- [ ] Installed Cilium with Helm and showed, from the node, the agent and both CIDR records, that the cluster uses the Cilium-managed `/27`s.
- [ ] Explained why a configuration file naming a missing plugin leaves the node Ready, and repaired it through the agent.
- [ ] Exhausted the worker's Pod CIDR, quoted the IPAM error, and named which fixes the IPAM mode allows.
- [ ] Waited for Multus on every node, attached `net1` to Pods on both nodes, proved a cross-node ping over it, and diagnosed the misspelled definition.
- [ ] Traced `mnet-b` from its namespace to its host interface, read the route and the rules, and explained the three captures and the empty conntrack result.

### Cleanup

Remove only what Setup created: this run's kind cluster, which also removes every object the exercise created inside it, and the run's private directory. The function refuses to run unless this session created the cluster and `NETLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `NETLAB_DIR`. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's cache, Helm state, downloads, kubeconfig and directory. It never touches another kind cluster, your usual kubeconfig, or your own Helm or `kubectl` caches.

```bash
netlab_cleanup() {
  local clusters daemon recorded extra
  [[ ${NETLAB_CREATED:-} == true && -n ${NETLAB_CLUSTER:-} && -d ${NETLAB_DIR:-} && -n ${NETLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $NETLAB_DIR =~ ^/tmp/ckne-netlab\.[[:alnum:]]{8}$ ||
    $NETLAB_CLUSTER != "ckne-netlab-$(printf %s "${NETLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$NETLAB_DIR and $NETLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$NETLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$NETLAB_DOCKER_ID" ]]; then
    echo "The daemon record $NETLAB_DIR/docker-id is missing or differs from NETLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run netlab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$NETLAB_CLUSTER" --kubeconfig "$NETLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $NETLAB_DIR until deletion of $NETLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$NETLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $NETLAB_CLUSTER; run netlab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$NETLAB_DIR/cache" "$NETLAB_DIR/helm" "$NETLAB_DIR/files" && rm -f -- "$NETLAB_DIR/kubeconfig" && if ! extra=$(find "$NETLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $NETLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$NETLAB_DIR/docker-id" && rmdir -- "$NETLAB_DIR" || { printf '%s\n' "$recorded" > "$NETLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $NETLAB_CLUSTER and $NETLAB_DIR."
  unset NETLAB_CREATED NETLAB_CLUSTER NETLAB_DIR NETLAB_DOCKER_ID NETLAB_CP NETLAB_WORKER NETLAB_AGENT NETLAB_STUCK \
    NETLAB_NET1_A NETLAB_IP_A NETLAB_IP_B NETLAB_SANDBOX NETLAB_PID NETLAB_IFLINK NETLAB_VETH NETLAB_SVC \
    netlab_minor netlab_helm_version netlab_seen netlab_ev netlab_try netlab_ipam netlab_arch netlab_sum netlab_node \
    netlab_code netlab_cap_pid netlab_cap_out netlab_alloc netlab_running netlab_pod netlab_pods netlab_last netlab_stable netlab_prev netlab_now
  unset -f netlab netlab_helm netlab_get netlab_capture netlab_capture_read
}
if ! netlab_cleanup; then
  echo "netlab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected: kind prints `Deleting cluster "ckne-netlab-..."`, then the `Removed kind cluster ...` line. There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If you stopped in the middle of Task 2, deleting the cluster is the restore, because the broken configuration exists only inside this run's node container. If Cleanup reports files left in the directory, move those files out, leave `docker-id` in place, and run the Cleanup block again. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports `failed to update kubeconfig`, remove that file and its lock with `rm -f "$NETLAB_DIR/kubeconfig" "$NETLAB_DIR/kubeconfig.lock"` and run the Cleanup block again; The block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, paste the `NETLAB_DIR=...`, `NETLAB_CLUSTER=...` and `NETLAB_DOCKER_ID=...` lines Setup printed into a new Bash session, in that order (if you no longer have them, `ls -d /tmp/ckne-netlab.*` shows run directories, and each cluster name is `ckne-netlab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `NETLAB_DOCKER_ID=$(<"$NETLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; leave any directory without that record alone). If you reconstructed the values, set `NETLAB_DIR` and `NETLAB_CLUSTER` before reading the daemon ID. Confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `NETLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and passes the run's own kubeconfig to `kind delete cluster`, so kind updates that file. **Lesson advice.** Do this only for a run directory and cluster you know this exercise created.

---

## Sources

All sources were checked on 2026-12-20. Lab observations come from hosted runs of this module's lab through the repository's lab harness; the proof, `scripts/labs/proofs/ckne-1.1-cni-ipam-multus.json`, checks the stated results on every run.

- [CNCF CKNE curriculum](https://github.com/cncf/curriculum/blob/main/ckne/README.md) and the [LF CKNE product page](https://training.linuxfoundation.org/certification/certified-kubernetes-network-engineer-ckne/) — the five domains and weights (Core Infrastructure and CNI 15%), the Domain 1 competencies this module covers, and the assumption of CKA-level skills.
- [LF Certification Resources Allowed, CKNE section](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed#certified-kubernetes-network-engineer-ckne) — the allowed sites (`kubernetes.io/docs`, `kubernetes.io/blog`, `docs.cilium.io`, `istio.io/latest/docs`, Quick Reference), documents under `/usr/share`, and distribution packages.
- [LF Important Instructions: CKNE](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ckne) — the Kubernetes version of the exam environment (recorded in `docs/pins/kubernetes.yaml`) and the SSH host workflow.
- [Kubernetes: Network Plugins](https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/) — the container runtime loads CNI plugins; the kubelet's `cni-bin-dir` and `network-plugin` parameters were removed in 1.24; the default `/etc/cni/net.d` and `/opt/cni/bin`; the loopback requirement. <!-- exam-version-literal: historical 1.24 -->
- [Kubernetes: Services, Load Balancing, and Networking](https://kubernetes.io/docs/concepts/services-networking/) — each Pod gets its own cluster-wide IP, and Pods communicate without NAT.
- [kube-controller-manager reference](https://kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/) — `--allocate-node-cidrs`, `--cluster-cidr` (used only with `--allocate-node-cidrs=true`) and `--node-cidr-mask-size` (24 for IPv4 by default).
- [kind configuration](https://kind.sigs.k8s.io/docs/user/configuration/) — `disableDefaultCNI` ("a power user feature with limited support"), the default `10.244.0.0/16` Pod subnet, and the default `iptables` kube-proxy mode.
- [Cilium: Getting Started Using Kind](https://docs.cilium.io/en/stable/installation/kind/) — `disableDefaultCNI: true`, nodes `NotReady` until Cilium is deployed, the Helm install into `kube-system`, Helm 3.13.0 or later.
- [Cilium Helm reference](https://docs.cilium.io/en/stable/helm-reference/) — `ipam.mode` (default `cluster-pool`), `ipam.operator.clusterPoolIPv4PodCIDRList` (default `["10.0.0.0/8"]`), `ipam.operator.clusterPoolIPv4MaskSize` (default `24`), `cni.exclusive` (default `true`, renames non-Cilium configurations to `*.cilium_bak`), `cni.uninstall`, `routingMode` (default `tunnel`), `tunnelProtocol` (default `vxlan`), `tunnelPort` (8472 for VXLAN).
- [Cilium: Cluster Scope (Default) IPAM](https://docs.cilium.io/en/stable/network/concepts/ipam/cluster-pool/) — the operator manages per-node PodCIDRs through `CiliumNode`; do not change existing `clusterPoolIPv4PodCIDRList` elements; add an element when the pool is exhausted; two reserved addresses per CIDR block; `clusterPoolIPv4MaskSize` cannot be changed; minimum `/30`, recommended at least `/29`.
- [Cilium: Kubernetes Host Scope IPAM](https://docs.cilium.io/en/stable/network/concepts/ipam/kubernetes/) — the agent waits for the Node object's PodCIDR, and kube-controller-manager must run with `--allocate-node-cidrs`.
- [Cilium: IP Address Management](https://docs.cilium.io/en/stable/network/concepts/ipam/) — do not change the IPAM mode of an existing cluster except by a documented migration.
- [Cilium: Routing](https://docs.cilium.io/en/stable/network/concepts/routing/) — encapsulation is the default, and VXLAN uses UDP 8472.
- [Cilium: Troubleshooting](https://docs.cilium.io/en/stable/operations/troubleshooting/) — `cilium-dbg status --verbose` shows IPAM state including allocated addresses, and the firewall must allow UDP 8472 between nodes.
- [Cilium Kubernetes compatibility, v1.20 docs](https://docs.cilium.io/en/v1.20/network/kubernetes/compatibility/) and [latest docs](https://docs.cilium.io/en/latest/network/kubernetes/compatibility/) — the e2e-tested Kubernetes versions for the snapshot. <!-- exam-version-literal: example 1.20 -->
- [Multus CNI README, v4.3.2](https://github.com/k8snetworkplumbingwg/multus-cni/blob/v4.3.2/README.md) — "Multus CNI enables attaching multiple network interfaces to pods", the thin and thick plugins, and the thick plugin recommended in most environments.
- [Multus quickstart, v4.3.2](https://github.com/k8snetworkplumbingwg/multus-cni/blob/v4.3.2/docs/quickstart.md) — the alphabetically first configuration becomes the default network, the generated `00-multus.conf`, the `NetworkAttachmentDefinition` example, the `k8s.v1.cni.cncf.io/networks` annotation, `net1` and the `network-status` annotation. The lab observed `00-multus.conflist` from the v4.3.2 thin manifest.
- [Multus thin entrypoint, v4.3.2](https://github.com/k8snetworkplumbingwg/multus-cni/blob/v4.3.2/cmd/thin_entrypoint/main.go) and [thin manifest, v4.3.2](https://github.com/k8snetworkplumbingwg/multus-cni/blob/v4.3.2/deployments/multus-daemonset.yml) — the container copies the `multus` binary before its first log line, under a 50Mi memory limit. [Linux: Control Group v2](https://docs.kernel.org/admin-guide/cgroup-v2.html) — cached filesystem data counts as a cgroup's memory, and the OOM killer runs when usage reaches `memory.max` and cannot be reduced. [Kubernetes: Assign Memory Resources](https://kubernetes.io/docs/tasks/configure-pod-container/assign-memory-resource/) — `OOMKilled` with exit code 137. [Kubelet log selection, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go) — `validateContainerLogStatus`: `--previous` reads the last terminated container, and so does a plain request while the container is waiting. All four checked on 2026-12-22.
- [Multus how-to-use, v4.3.2](https://github.com/k8snetworkplumbingwg/multus-cni/blob/v4.3.2/docs/how-to-use.md) — a `NetworkAttachmentDefinition` in another namespace with the `<namespace>/` prefix.
- [Whereabouts README, v0.9.4](https://github.com/k8snetworkplumbingwg/whereabouts/blob/v0.9.4/README.md) — cluster-wide IPAM, `range`, `range_start` and `range_end`, and the DaemonSet install. [CNI host-local IPAM plugin](https://www.cni.dev/plugins/current/ipam/host-local/) — allocation state kept on each node.
- [CNI macvlan plugin](https://www.cni.dev/plugins/current/main/macvlan/) — virtual interfaces with distinct MAC addresses on a host interface, `master` defaulting to the default-route interface, `mode` defaulting to `bridge`. [CNI bridge plugin](https://www.cni.dev/plugins/current/main/bridge/). The [CNI plugins v1.10.0 release](https://github.com/containernetworking/plugins/releases/tag/v1.10.0) publishes a `.sha256` file beside each archive; the lab pins the amd64 and arm64 values from them. <!-- exam-version-literal: example 1.10 -->
- [`ip-netns(8)`](https://man7.org/linux/man-pages/man8/ip-netns.8.html) — `ip netns list` reads `/var/run/netns`; `ip netns identify [PID]`.
- [`nsenter(1)`](https://man7.org/linux/man-pages/man1/nsenter.1.html) — `-t` names the target process and `-n` enters its network namespace.
- [`ip-route(8)`](https://man7.org/linux/man-pages/man8/ip-route.8.html) — `ip route get` gets a single route to a destination as the kernel sees it.
- [`tcpdump(1)`](https://www.tcpdump.org/manpages/tcpdump.1.html) — `-c` exits after a count of packets, `-n` skips name conversion, `-i` selects the interface, `-e` prints the link-level header.
- [`conntrack(8)`, Debian trixie](https://manpages.debian.org/trixie/conntrack/conntrack.8.en.html) — `-L` lists the connection tracking table; `-d` matches the destination address in the original direction.
- [sysfs-class-net ABI](https://www.kernel.org/doc/Documentation/ABI/testing/sysfs-class-net) — `/sys/class/net/<iface>/iflink` is the index of the interface it is linked to.
- [Debugging Kubernetes nodes with crictl](https://kubernetes.io/docs/tasks/debug/debug-cluster/crictl/) — `crictl` inspects and debugs container runtimes and applications on a node; the lab shows `crictl inspectp` returning the sandbox's process ID.
- [RFC 7348, VXLAN](https://www.rfc-editor.org/rfc/rfc7348) — the 8-byte VXLAN header after the outer UDP header, and the encapsulated inner Ethernet frame. [RFC 791, Internet Protocol](https://www.rfc-editor.org/rfc/rfc791) — the protocol field at byte 9 of the IP header. [RFC 792, ICMP](https://www.rfc-editor.org/rfc/rfc792) — `Protocol` `ICMP = 1`.
- [`docs/pins/kubernetes.yaml`](https://github.com/kube-dojo/kube-dojo.github.io/blob/main/docs/pins/kubernetes.yaml) — the `kindest/node:v1.37.0` digest the lab pins, recorded there from the kind v0.33.0 release notes.

## Next Module

[Module 1.2: kube-proxy Replacement, CoreDNS, Endpoint Availability & Gateway API](/k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api/) covers kube-proxy and its eBPF replacement, CoreDNS customization, endpoint availability and the Gateway API, starting from the question this module's lab left open: where the Service translation happened.
