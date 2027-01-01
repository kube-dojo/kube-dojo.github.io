---
citations_verified: true
revision_pending: false
title: "Module 3.1: TCP/IP Essentials"
slug: linux/foundations/networking/module-3.1-tcp-ip-essentials
sidebar:
  order: 2
lab:
  id: "linux-3.1-tcp-ip"
  url: "https://killercoda.com/kubedojo/scenario/linux-3.1-tcp-ip"
  duration: "35 min"
  difficulty: "intermediate"
  environment: "ubuntu"
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 80–110 minutes (long-form read + hands-on exercise)
>
> **Prerequisites**: See [Prerequisites](#prerequisites) below

## Prerequisites

You should be able to work in a Linux shell and read the output of a command that is new to you. [Everyday Use](../../everyday-use/) covers that. No Kubernetes cluster is needed. The module points out where the same mechanism appears in Kubernetes, and explains the Kubernetes words that it uses.

Use an Ubuntu machine that you may break and rebuild, such as a virtual machine, with `sudo` rights. The commands were run on Ubuntu 24.04 LTS. A plain container is not enough, because the module creates network namespaces.

## What You'll Be Able to Do

After this module, you will be able to:

- **Calculate** the boundaries of an IPv4 or IPv6 prefix, and decide whether a destination is local, routed, or virtual.
- **Trace** a TCP connection through its states with `ss`, and tell apart a refused connection, an unreachable host, a silent timeout, a full accept queue, and an application that does not close its sockets.
- **Follow** one Service connection through destination NAT, and find both address pairs in the connection tracking table.
- **Diagnose** a failing connection by separating name, route, neighbor, firewall, listener, return path, and packet size evidence.
- **Design** a short triage sequence that names the failed layer, and state what it cannot prove.

## Why This Module Matters

**Hypothetical scenario:** Checkout requests time out. The Pods are ready, the Service exists, and the application logs show no error. One engineer restarts the ingress controller, another edits the Service. The useful evidence is one level lower: the client's SYN packets reach the node, and nothing comes back. That sentence rules out DNS, the client, and the first half of the path. It also names the next question: who should have answered, and by which route?

Kubernetes creates objects, but the Linux kernel makes the packet decisions. A Pod IP is an ordinary address behind an ordinary route. A Service IP is a [virtual address that a rule on the node redirects to a backend](https://kubernetes.io/docs/reference/networking/virtual-ips/). If you can read these decisions, "the network is broken" becomes a statement that another person can check.

This module teaches one habit: treat every command as evidence about one decision. `ping` proves that ICMP packets travel both ways, not that a TCP port is open. `dig` proves that a DNS server answers, not that you can reach the address in the answer. Before each command, ask which decision it will prove.

## 1. A Practice Network Inside Your Machine

Reading network state is easy. Understanding it needs a network where you know the right answer and may break things. You build one now, from four small "machines" that live inside your own.

Run the block in [Set Up the Practice Network](#set-up-the-practice-network) at the start of the exercise, then come back here. It takes about a minute. Keep the network running while you read, because every example below uses it.

```mermaid
flowchart LR
    C["client<br/>eth0 10.244.1.10"]
    subgraph N1["node1"]
        P1["pod0 10.244.1.1"] --- V1["vxlan0 172.16.42.1"]
        V1 --- E1["eth0 192.168.10.1"]
    end
    subgraph N2["node2"]
        E2["eth0 192.168.10.2"] --- V2["vxlan0 172.16.42.2"]
        V2 --- P2["pod0 10.244.2.1"]
    end
    S["server<br/>eth0 10.244.2.37"]
    C --- P1
    E1 ---|"cable, MTU 1500"| E2
    P2 --- S
```

The layout copies a small Kubernetes cluster. `client` and `server` stand for Pods on two different nodes. `node1` and `node2` forward packets for them, and a VXLAN tunnel carries that traffic across the cable between the nodes: it packs each packet into a UDP packet from node to node. So the network between the nodes forwards by node addresses and needs no route for Pods. The tunnel packs, but it [does not encrypt](https://www.rfc-editor.org/rfc/rfc7348#section-7): a capture on the cable can still read the packet inside. Each machine is a *network namespace*: a separate copy of the kernel's network state, with its own devices, routes, and sockets. [Module 3.3](../module-3.3-network-namespaces/) explains how that works. For now, `tcp_client`, `tcp_node1`, `tcp_node2`, and `tcp_server` are commands that run something on each machine:

```bash
tcp_client ip -br address
tcp_client ip route get 10.244.2.37
```

```text
lo               UNKNOWN        127.0.0.1/8 ::1/128
eth0@if2         UP             10.244.1.10/24 fd00:10:244:1::10/64 fe80::149a:49ff:fed3:b262/64
10.244.2.37 via 10.244.1.1 dev eth0 src 10.244.1.10 uid 0
    cache
```

The first command lists the devices of `client` with their state and addresses. In `eth0@if2`, the part after `@` only points to the other end of the cable; the name of the device is `eth0`. The second one asks the kernel: "If I sent a packet to this address now, what would you do?" The answer contains three decisions:

- `via 10.244.1.1`: hand the packet to this next hop.
- `dev eth0`: use this device.
- `src 10.244.1.10`: use this source address, which is where the answer will go.

You can ask your own machine the same question. This only reads:

```bash
ip -br address
ip route get 1.1.1.1
```

`ip route get` sends nothing. It shows the decision, not whether anybody answers.

## 2. Layers as Kernel Decisions

The seven OSI layers are useful vocabulary. In daily work, the four layers of the Internet model are more useful, because each one matches a decision that you can inspect. [RFC 1122](https://www.rfc-editor.org/info/rfc1122) defines the link, internet, transport, and application layers for hosts.

```mermaid
flowchart LR
    App[App bytes<br/>HTTP, DNS, TLS, QUIC] --> L4[Transport<br/>TCP or UDP ports]
    L4 --> L3[Internet<br/>IPv4 or IPv6 source/destination]
    L3 --> L2[Link<br/>interface, MTU, neighbor MAC]
    L2 --> Wire[Wire, tunnel, or virtual peer]
    Wire --> L2b[Next hop link]
    L2b --> L3b[Route or local delivery]
    L3b --> L4b[Socket or conntrack/NAT]
    L4b --> Appb[Receiving process]
```

| Layer | OSI layers | The kernel decides | You read it with | In Kubernetes |
|---|---|---|---|---|
| Link | 1, 2 | Which device and which next-hop MAC address carry the frame? | `ip link`, `ip neigh` | veth pair, bridge, tunnel device, node NIC |
| Internet | 3 | Which route, next hop, and source address apply? | `ip route get`, `ip rule` | Pod CIDR, node network, Service CIDR |
| Transport | 4 | Which socket owns the port, and in which state is it? | `ss` | `containerPort`, Service port, NodePort |
| Application | 5 to 7 | Not the kernel: the program and its libraries decide | `dig`, `curl`, logs | cluster DNS, Ingress, Gateway |

The order of the decisions is the order of a good diagnosis. The kernel cannot look for a MAC address before a route has named the next hop. It cannot complete a TCP handshake before packets travel in both directions. If the route is wrong, everything above it is a consequence.

Remember the way back as well. The server answers with its own route, its own neighbor lookup, and its own firewall rules. Many people stop when they have proved that a request arrived. The reply needs the same proof.

## 3. Addresses: Local, Routed, or Virtual?

An IPv4 address has 32 bits, an [IPv6 address](https://www.rfc-editor.org/info/rfc8200) has 128. The number after the slash says [how many leading bits name the network](https://www.rfc-editor.org/info/rfc4632). The rest names the host. A host compares these leading bits with its own to decide whether a destination is on its link.

**Worked example.** Which network does `10.244.9.200/26` belong to? A `/26` leaves 32 − 26 = 6 host bits, so each network holds 2⁶ = 64 addresses. The networks therefore start at multiples of 64 in the last number: 0, 64, 128, 192. The largest start that is not above 200 is 192.

```text
10.244.9.200/26
host bits:     32 - 26 = 6, block size 64
network:       10.244.9.192
broadcast:     10.244.9.255
usable range:  10.244.9.193 - 10.244.9.254
```

In IPv4, the first address names the network and the last one is the broadcast address, so hosts use the addresses between them. The two longest prefixes are exceptions: a [`/31`](https://www.rfc-editor.org/info/rfc3021) joins exactly two machines, which use both addresses, and a `/32` is one single address. IPv6 has no broadcast address.

IPv6 is easier than it looks, because each hexadecimal digit is exactly 4 bits. In `fd00:10:244:2::37/64`, the prefix is the first 64 bits, which is the first four groups: `fd00:10:244:2::/64`. Addresses that start with `fd` are [private, like the well-known IPv4 ranges](https://www.rfc-editor.org/info/rfc4193) in [RFC 1918](https://www.rfc-editor.org/info/rfc1918).

> **Pause and predict:** Two addresses, `10.244.9.130` and `10.244.9.200`. Are they in the same `/24`? In the same `/26`? Work it out before you run the check.

<details>
<summary>Check your prediction</summary>

They share the `/24` (`10.244.9.0`), but not the `/26`: 130 lies in the block from 128 to 191, and 200 in the block from 192 to 255. Two hosts with these addresses and a `/26` mask need a router between them. Python can check your arithmetic:

```bash
python3 - <<'EOF'
import ipaddress
for text in ("10.244.9.130/26", "10.244.9.200/26", "fd00:10:244:2::37/64"):
    network = ipaddress.ip_interface(text).network
    print(text, "is in", network, "which ends at", network[-1])
EOF
```
</details>

A Kubernetes cluster usually has three separate address ranges. For each destination, ask to which range it belongs, because that tells you what to expect:

| Range | Here | What it is | What to expect from the kernel |
|---|---|---|---|
| Node network | `192.168.10.0/24` | Real addresses on real cables | On the link, or behind a gateway |
| Pod CIDR | `10.244.0.0/16`, one `/24` per node | Workload addresses | A route for every remote node's part |
| Service CIDR | `10.96.0.0/12` | Virtual addresses, normally on no device | A rule rewrites the destination before the route is chosen |

A Service address is the unusual one. If you search all devices for it with `ip address` and find nothing, that is normal. Some proxies do put these addresses on a dummy device, but the principle stays: the address stands for a rule, not for a machine. Section 7 follows such a connection.

## 4. Routes: The Most Specific Match Wins

A route table maps prefixes to next hops. When several prefixes match, the kernel takes [the longest one](https://www.rfc-editor.org/rfc/rfc4632#section-5.1): a `/32` beats a `/24`, a `/24` beats a `/16`, and `default` (`0.0.0.0/0`) matches everything and wins only when nothing else does. A metric decides only between routes with the same prefix. It never makes a broad route beat a specific one.

```bash
tcp_node1 ip route show
tcp_node1 ip route get 10.244.2.37
tcp_client ip route get 10.244.1.77
```

```text
$ tcp_node1 ip route show
10.244.1.0/24 dev pod0 proto kernel scope link src 10.244.1.1
10.244.2.0/24 via 172.16.42.2 dev vxlan0
172.16.42.0/30 dev vxlan0 proto kernel scope link src 172.16.42.1
192.168.10.0/24 dev eth0 proto kernel scope link src 192.168.10.1
$ tcp_node1 ip route get 10.244.2.37
10.244.2.37 via 172.16.42.2 dev vxlan0 src 172.16.42.1 uid 0
    cache
$ tcp_client ip route get 10.244.1.77
10.244.1.77 dev eth0 src 10.244.1.10 uid 0
    cache
```

Compare the last two answers. For `10.244.2.37`, `node1` uses the route for the Pod range of `node2`, which points into the tunnel. For `10.244.1.77`, `client` prints no `via`. The address is in the client's own `/24`, so the client will look for it directly on its link, whether or not such a host exists.

Overlapping ranges fail silently for the same reason. Imagine that an office network uses `10.244.0.0/16` and a new cluster uses the same range for Pods. On a node, the more specific Pod routes win. Traffic for an office machine with an address in such a `/24` goes into the cluster and never leaves it. No command reports an error. You find it only when you ask for the exact address.

### Policy Rules: Which Table Is Asked First

The kernel has more than one route table. [`ip rule`](https://man7.org/linux/man-pages/man8/ip-rule.8.html) lists the order in which it consults them, and a rule can depend on the *source* address:

```bash
tcp_server ip rule show
```

```text
0:      from all lookup local
32766:  from all lookup main
32767:  from all lookup default
```

These are the three default rules. Machines with two networks often have more, so that a reply leaves through the interface where the request arrived. That is why a look at `ip route show` can mislead you: it prints only the `main` table. To see the decision for a reply, ask with the source address that the reply will have:

```bash
tcp_server ip route get 10.244.1.10 from 10.244.2.37
```

The address after `from` must belong to the machine that you ask. For a packet that is only passing through, add `iif` and the device on which it arrives.

> **Pause and predict:** A server has the addresses `192.0.2.5` on `eth0` and `198.51.100.5` on `eth1`. Its default route uses `eth0`. A client on the internet connects to `198.51.100.5`. The SYN arrives, but the client times out. Where does the answer go?

<details>
<summary>Check your prediction</summary>

The reply has the source `198.51.100.5`, but without a policy rule the kernel looks only at the destination. It uses the default route and sends the packet out through `eth0`. The router there may drop a packet with a foreign source address, and a stateful firewall on that side has never seen the SYN. `ip route get CLIENT from 198.51.100.5` shows the wrong device. The repair is a rule and a table for that source address.
</details>

## 5. Neighbors: From Next Hop to MAC Address

A route names a next hop as an IP address. The link needs a MAC address. IPv4 finds it with [ARP](https://www.rfc-editor.org/info/rfc826), IPv6 with [Neighbor Discovery](https://www.rfc-editor.org/info/rfc4861). Linux keeps both results in the neighbor table.

`10.244.2.99` lies in the server's network, but no machine has this address. Try to connect and then read the neighbor tables:

```bash
tcp_client nc -vz -w 6 10.244.2.99 8080
tcp_client ip neigh show
tcp_node2 ip neigh show
```

```text
nc: connect to 10.244.2.99 port 8080 (tcp) failed: No route to host
$ tcp_client ip neigh show
10.244.1.1 dev eth0 lladdr 7a:95:e6:8c:44:4b REACHABLE
$ tcp_node2 ip neigh show
10.244.2.99 dev pod0 FAILED
192.168.10.1 dev eth0 lladdr fe:8d:d6:c4:7f:14 REACHABLE
10.244.2.10 dev pod0 lladdr 4e:dd:42:ae:dc:35 REACHABLE
10.244.2.37 dev pod0 lladdr 4e:dd:42:ae:dc:35 REACHABLE
172.16.42.1 dev vxlan0 lladdr ae:ad:26:f8:2f:97 REACHABLE
...
```

`client` has an entry only for its gateway `10.244.1.1`. It never looks for `10.244.2.99`, because that address is not on its link. The question arises on `node2`, the last router. It asked for the address, nobody answered, and the entry became `FAILED`. If you see `INCOMPLETE` instead, a repeated SYN from the client has just started the next attempt. The router told the client with an ICMP message, and `nc` reports `No route to host`. The words sound like a missing route, but here every route is right.

| State | Meaning |
|---|---|
| `REACHABLE` | The address was confirmed a short time ago. |
| `STALE` | The entry is still used. The kernel checks it again at the next use. This is normal. |
| `DELAY`, `PROBE` | The kernel is checking the entry right now. |
| `INCOMPLETE` | A question was sent, and no answer has come yet. |
| `FAILED` | Nobody answered. |

A wrong entry is worse than a missing one. Suppose that a virtual IP moves from one load balancer to another. The new owner sends an unrequested announcement, called gratuitous ARP. A client that misses it keeps the old MAC address and sends its packets to the wrong machine. The route is right, the address is right, and only the MAC address is old. If the kernel learned the entry itself and still uses it, this normally heals within a minute: the kernel [asks the old MAC address directly](https://man7.org/linux/man-pages/man7/arp.7.html), gets no answer, and then asks the whole link again. If a wrong entry *stays*, two causes are likely. The old machine still answers for the address, or the entry is a static one, which `ip neigh show` marks as [`PERMANENT`](https://man7.org/linux/man-pages/man8/ip-neighbour.8.html) and the kernel never checks. Both can be true at the same time.

Do not block ICMPv6 as a whole to "disable ping". Neighbor Discovery and the size messages of section 8 are ICMPv6, and [RFC 4890](https://www.rfc-editor.org/info/rfc4890) lists which types a firewall must let through.

## 6. TCP: States and the Ways to Fail

TCP gives two programs a reliable stream of bytes. [RFC 9293](https://www.rfc-editor.org/info/rfc9293) defines the states of a connection. Each side has its own state, and `ss` shows it.

```mermaid
stateDiagram-v2
    [*] --> CLOSED
    CLOSED --> SYN_SENT: active open / SYN
    CLOSED --> LISTEN: passive open
    LISTEN --> SYN_RECEIVED: receive SYN / send SYN-ACK
    SYN_SENT --> ESTABLISHED: receive SYN-ACK / send ACK
    SYN_RECEIVED --> ESTABLISHED: receive ACK
    ESTABLISHED --> FIN_WAIT_1: local close / FIN
    ESTABLISHED --> CLOSE_WAIT: remote FIN / ACK
    FIN_WAIT_1 --> FIN_WAIT_2: receive ACK
    FIN_WAIT_2 --> TIME_WAIT: receive FIN / ACK
    CLOSE_WAIT --> LAST_ACK: app closes / FIN
    LAST_ACK --> CLOSED: receive ACK
    TIME_WAIT --> CLOSED: 2MSL timeout
```

`ss` shortens some names: `ESTAB`, and `SYN-RECV` for `SYN_RECEIVED`.

### Four Answers to a SYN

A client sends a SYN. What comes back tells you where to look. Try four cases. `nc -vz` opens a connection and closes it at once, and `-w` limits the wait:

```bash
tcp_client nc -vz -w 3 10.244.2.37 8080
tcp_client nc -vz -w 3 10.244.2.37 8081
tcp_client nc -vz -w 6 10.244.2.99 8080
tcp_client nc -vz -w 3 10.244.2.37 9999
```

```text
Connection to 10.244.2.37 8080 port [tcp/http-alt] succeeded!
nc: connect to 10.244.2.37 port 8081 (tcp) failed: Connection refused
nc: connect to 10.244.2.99 port 8080 (tcp) failed: No route to host
nc: connect to 10.244.2.37 port 9999 (tcp) timed out: Operation now in progress
```

| What `nc` reports | What came back | What it proves | Where to look next |
|---|---|---|---|
| `succeeded` | SYN-ACK | Both directions work, and something accepts connections on this port | The application |
| `Connection refused` | RST, or an ICMP "port unreachable" | The target or a firewall on the way answered. Up to there, both directions work | Listener, port number, rules that reject |
| `No route to host` | ICMP "host unreachable" | The last router could not find the target on its link, or a firewall rejects with this message | Neighbor table of the last router, stopped host |
| `Network is unreachable` | ICMP "network unreachable", or an error of your own kernel | A machine has no route for this address, or a firewall rejects with this message | `ip route get` on each machine of the path |
| `timed out` | Nothing | Something was lost, in either direction | Firewalls that drop, return route |

A refusal is good news: something answered, and usually it is the target itself. But a firewall in the middle can send the same refusal, and the client cannot tell the difference. A capture on the target can: if the SYN never arrives there, somebody else refused. If it does arrive, the target itself refused, and there you check two things: `ss` shows whether a program listens, and the firewall rules of the target show whether one of them rejects. One does not exclude the other. A timeout is the least informative result, because silence has many causes. In this network, `node2` has a firewall rule that drops packets to port 9999.

During the wait, the client's socket is in the state `SYN-SENT`. You can see it only while the attempt is running, so run the attempt in the background:

```bash
tcp_client nc -vz -w 4 10.244.2.37 9999 &
sleep 1
tcp_client ss -tan state syn-sent
wait
```

```text
Recv-Q Send-Q Local Address:Port  Peer Address:PortProcess
0      1        10.244.1.10:47418  10.244.2.37:9999
```

Without `-w`, the kernel of Ubuntu 24.04 repeats the SYN ten times and [gives up after about 131 seconds](https://docs.kernel.org/networking/ip-sysctl.html). The first five repeats come one second apart, and then the pauses double. Do not read the number of repeats from `tcp_syn_retries`, which is 6: since Linux 6.5, the four extra repeats of `tcp_syn_linear_timeouts` come on top. Applications usually have their own, shorter limit.

> **Pause and predict:** A program opens a connection with a limit of 10 seconds, and fails after 0.002 seconds. Can the cause be a firewall that silently drops packets?

<details>
<summary>Check your prediction</summary>

No. Nobody can notice silence in two milliseconds. Something answered: a RST or an ICMP message. Or the kernel refused the attempt locally, for example because there is no route at all. The *time* until the failure is evidence too, and you often find it in logs that contain nothing else useful.
</details>

### Listeners and the Accept Queue

```bash
tcp_server ss -tln
```

```text
State  Recv-Q Send-Q Local Address:Port Peer Address:Port
LISTEN 0      32       10.244.2.10:53        0.0.0.0:*
LISTEN 0      5        10.244.2.37:8080      0.0.0.0:*
```

The local address decides who can connect. A listener on `127.0.0.1:8080` accepts connections only from its own machine or, in Kubernetes, only from its own Pod. For everybody else, the port is closed, and the result is a refusal.

In a `LISTEN` row, the two queue columns have a special meaning. `Recv-Q` counts finished connections that the application has not accepted yet, and `Send-Q` is [the limit of this queue](https://github.com/torvalds/linux/blob/master/net/ipv4/tcp_diag.c). The kernel completes the handshake without the application, so a client can be connected to a program that hangs. When the queue is full, Linux [ignores further SYNs](https://man7.org/linux/man-pages/man2/listen.2.html) by default, and new clients see a timeout although the port is open.

### Closing: Who Waits, and Why

The side that closes first ends in `TIME-WAIT`. It stays there so that [late packets of the old connection cannot disturb a new one](https://www.rfc-editor.org/rfc/rfc9293#section-3.3.2). Linux waits [60 seconds](https://github.com/torvalds/linux/blob/master/include/net/tcp.h). The other side passes through `CLOSE-WAIT`: the peer has finished, and the kernel waits until the local program closes its socket too.

> **Pause and predict:** `nc -vz` opens a connection and closes it at once, before the server says anything. You use it from `client` against TCP port 53 of the DNS server `10.244.2.10`. On which machine will you find the `TIME-WAIT` entry?

<details>
<summary>Check your prediction</summary>

On `client`, because it closed first:

```bash
tcp_client nc -vz -w 3 10.244.2.10 53
tcp_client ss -tan state time-wait '( sport = :53 or dport = :53 )'
tcp_server ss -tan state time-wait '( sport = :53 or dport = :53 )'
```

The second command shows the connection. The third one prints only its header line. If both sides close at almost the same moment, you can find an entry on each of them. That happens with many web requests.
</details>

So the two states mean very different things. Many `TIME-WAIT` entries are the normal trace of many short connections. No process owns them, and they disappear by themselves. A growing number of `CLOSE-WAIT` entries is almost always an application fault: the program was told that the peer is gone, and does not close. No kernel setting repairs that.

### Idle Connections

A TCP connection without traffic sends nothing. Both sides can believe in it for days, although a NAT device or load balancer between them has long forgotten it. The next write then fails or hangs. TCP keepalive can prevent that, but an application has to switch it on for its socket, and then Linux waits [two hours before the first probe](https://docs.kernel.org/networking/ip-sysctl.html):

```bash
tcp_server sysctl net.ipv4.tcp_keepalive_time net.ipv4.tcp_keepalive_intvl net.ipv4.tcp_keepalive_probes
```

If something on the path forgets idle connections after a few minutes, the default never fires in time. Choose the idle limits as one design: the application's pool closes first, and every device on the path waits longer than that.

### UDP and QUIC

UDP has no handshake and no states. [`udp(7)`](https://man7.org/linux/man-pages/man7/udp.7.html) calls it connectionless. A closed UDP port may answer with an ICMP message, but a lost question and a lost answer look the same: silence.

```bash
tcp_server ss -uan
```

```text
State  Recv-Q Send-Q Local Address:Port Peer Address:Port
UNCONN 0      0        10.244.2.10:53        0.0.0.0:*
```

`UNCONN` is the normal state of a UDP server. A client that has called `connect()` on its UDP socket appears as `ESTAB`. That records only a default destination. It does not prove that anybody answered.

[QUIC](https://www.rfc-editor.org/info/rfc9000), the transport below HTTP/3, builds streams, retransmission, and encryption on top of UDP. The kernel sees only datagrams. If users reach your site over HTTP/3, `ss -tan` does not show them. You need `ss -uan`, a packet capture for UDP port 443, and the metrics of the server.

### DNS: One Name, Many Questions

DNS normally travels over UDP, and it is the first step of most connections. The resolver library reads [`/etc/resolv.conf`](https://man7.org/linux/man-pages/man5/resolv.conf.5.html). In the practice network, `client` has the same settings that [Kubernetes gives to a Pod](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/):

```bash
tcp_client cat /etc/resolv.conf
tcp_client getent ahostsv4 web
```

```text
nameserver 10.96.0.10
search shop.svc.cluster.local svc.cluster.local cluster.local
options ndots:5
10.96.12.34     STREAM web.shop.svc.cluster.local
10.96.12.34     DGRAM
10.96.12.34     RAW
```

The name `web` has no dot. The option `ndots:5` says: if a name has fewer than five dots, try the search domains *first*. So the library asks for `web.shop.svc.cluster.local`, and that name exists. For an external name such as `api.example.com`, the same rule causes several useless questions before the right one. A dot at the end (`api.example.com.`) marks a name as complete and skips the search list. In the exercise, you count the questions. [Module 3.2](../module-3.2-dns-linux/) covers DNS in depth.

`dig` is not the resolver library. By default it asks for exactly the name that you type, without the search list. So `dig web` can fail while `curl http://web/` works. `getent` uses the same path as most programs.

## 7. Conntrack and NAT: Following a Service Connection

`web` has the address `10.96.12.34`, and no machine in the network has it. Still, this works:

```bash
tcp_client curl -s -w '\n' http://web/small
tcp_node1 nft list table ip services
```

```text
aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
table ip services {
        chain prerouting {
                type nat hook prerouting priority dstnat; policy accept;
                ip daddr 10.96.0.10 udp dport 53 dnat to 10.244.2.10:53
                ip daddr 10.96.12.34 tcp dport 80 dnat to 10.244.2.37:8080
        }
}
```

`node1` holds a rule that says: if a packet goes to `10.96.12.34` port 80, change the destination to `10.244.2.37` port 8080. This is *destination NAT* (DNAT). kube-proxy [does the same for a Kubernetes Service](https://kubernetes.io/docs/reference/networking/virtual-ips/) in its iptables and nftables modes, and chooses one of several backends. Notice that the Service port (80) and the backend port (8080) are different.

The rule must also work backward. The server answers from `10.244.2.37:8080`, but the client is waiting for `10.96.12.34:80` and would reject anything else. So the kernel remembers each connection in the *connection tracking* table, conntrack for short:

```bash
tcp_client curl -s -o /dev/null http://web/small
tcp_node1 conntrack -L -d 10.96.12.34
```

```text
tcp      6 114 TIME_WAIT src=10.244.1.10 dst=10.96.12.34 sport=45782 dport=80 src=10.244.2.37 dst=10.244.1.10 sport=8080 dport=45782 [ASSURED] mark=0 use=1
```

Read an entry as two halves:

- The first `src` and `dst` are the **original** direction, as the client sees the connection: from `10.244.1.10` to the Service.
- The second `src` and `dst` describe the **reply that the kernel expects**: from the backend `10.244.2.37:8080` to the client.

Where the two halves do not mirror each other, NAT is at work. Here the destination of the first half is not the source of the second. So one line tells you which backend this connection uses.

The DNAT rule is consulted only for the first packet of a connection. Later packets follow the entry. This has a consequence that surprises people: if you change the rule, existing connections keep their old backend.

> **Pause and predict:** You change the rule on `node1` so that `web` points to a new backend. A client holds an open connection from before the change. Which backend gets its next request? And a new client's?

<details>
<summary>Check your prediction</summary>

The open connection stays with the old backend, because its conntrack entry decides. The new client gets the new backend. If the old backend is gone, the old connection fails, while every new test succeeds. That contradiction ("it works when I try it") is typical for connection state. The good repair is on the application side: let the old backend finish its connections before it stops, and let clients reconnect.
</details>

The path of a packet through the hooks of the kernel explains where such rules can act:

```mermaid
flowchart TD
    NIC[Packet enters node NIC] --> PRE[PREROUTING<br/>raw, conntrack, mangle, DNAT]
    PRE --> R{Route decision}
    R -->|local socket| IN[INPUT<br/>filter to local process]
    R -->|forwarded packet| FWD[FORWARD<br/>filter routed traffic]
    FWD --> POST[POSTROUTING<br/>SNAT/MASQUERADE]
    IN --> PROC[Local process or proxy]
    PROC --> OUT[OUTPUT<br/>local packet, possible DNAT]
    OUT --> R2{Route decision}
    R2 --> POST
    POST --> DEV[Transmit on egress device]
```

DNAT happens in `PREROUTING`, *before* the route decision. That is why `node1` needs no route to `10.96.12.34`, and also why a firewall rule in `FORWARD` sees the backend's address and not the Service's. A process on the node itself starts in `OUTPUT`, so a rule that exists only in `PREROUTING` does not apply to it. [Module 3.4](../module-3.4-iptables-netfilter/) works with these hooks.

The table has a maximum size, `nf_conntrack_max`. When it is full, the kernel drops packets that would need a new entry, while known connections continue. Compare the two numbers when only new connections fail:

```bash
tcp_node1 sysctl net.netfilter.nf_conntrack_count net.netfilter.nf_conntrack_max
```

## 8. MTU: When Only Large Packets Fail

The MTU of a device is the largest packet that it can send. Ethernet usually has 1500 bytes. A tunnel needs room for its own headers, so it can carry less. For [VXLAN](https://www.rfc-editor.org/rfc/rfc7348#section-5) over IPv4:

```text
1500  MTU of the cable between the nodes
 -20  outer IPv4 header
  -8  outer UDP header
  -8  VXLAN header
 -14  inner Ethernet header
----
1450  largest packet inside the tunnel
```

```bash
tcp_node1 ip link show eth0
tcp_node1 ip link show vxlan0
```

```text
3: eth0@if2: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP mode DEFAULT group default qlen 1000
...
4: vxlan0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1450 qdisc noqueue state UNKNOWN mode DEFAULT group default qlen 1000
...
```

`client` and `server` do not know about the tunnel. Their devices have an MTU of 1500, so they will send packets that do not fit. *Path MTU Discovery* solves this. The sender marks its packets "do not fragment". A router that cannot forward such a packet [drops it and returns an ICMP message with the size that would fit](https://www.rfc-editor.org/info/rfc1191). The sender then uses smaller packets. IPv6 [works in the same way](https://www.rfc-editor.org/info/rfc8201), and its routers never fragment at all.

You can watch it. `ping -M do` sets the "do not fragment" mark, and `-s` gives the size of the data. The IP header (20 bytes) and the ICMP header (8 bytes) come on top:

```bash
tcp_client ping -c 1 -W 2 -M do -s 1422 10.244.2.37
tcp_client ping -c 1 -W 2 -M do -s 1423 10.244.2.37
tcp_client ip route get 10.244.2.37
```

```text
PING 10.244.2.37 (10.244.2.37) 1422(1450) bytes of data.
1430 bytes from 10.244.2.37: icmp_seq=1 ttl=62 time=0.055 ms
...
PING 10.244.2.37 (10.244.2.37) 1423(1451) bytes of data.
From 10.244.1.1 icmp_seq=1 Frag needed and DF set (mtu = 1450)
...
10.244.2.37 via 10.244.1.1 dev eth0 src 10.244.1.10 uid 0
    cache expires 598sec mtu 1450
```

1422 + 28 = 1450 fits exactly. One byte more does not. `node1` sent the ICMP message, and `client` learned the limit: its route answer now shows `mtu 1450` for this destination. It [forgets this after a while](https://docs.kernel.org/networking/ip-sysctl.html), here after 600 seconds. If you repeat the second ping before that, your own kernel already refuses it with `message too long`. Now imagine a firewall that drops all ICMP "for security". The sender never hears that its packets are too big. It repeats them in vain until it gives up, by default [after 15 minutes or more](https://docs.kernel.org/networking/ip-sysctl.html). [RFC 2923](https://www.rfc-editor.org/info/rfc2923) calls this a *black hole*. The symptom is specific, and you can recognize it:

- The connection opens, because the handshake packets are small.
- Small requests and answers work.
- A large answer starts, or not even that, and then hangs.

> **Pause and predict:** After a change to an encrypted tunnel, an internal API still returns short answers, but a report of two megabytes hangs. From a machine in the server's own network, the same report loads at once. The developers look for a slow database query. What do you measure instead, and what does the second observation prove?

<details>
<summary>Check your prediction</summary>

The path MTU. Short answers fit into small packets, and the report fills large ones. The fast download from the server's own network proves that the application and its database can deliver the report, so the fault lies on the path through the tunnel. Send pings of growing size with `-M do` in both directions, and compare the result with the MTU of the tunnel device. If large pings vanish without an error message, some device drops the ICMP messages. Good repairs are to let these messages through, or to set the correct MTU on the devices at both ends.
</details>

## 9. Capture at the Point Where the Theories Differ

A packet capture shows what passes one device at one moment. Its value depends on the place. Ask first: "Which two explanations do I have, and where would they look different?"

```bash
(tcp_lab && tcp_node2 timeout 4 tcpdump -ni any host 10.244.2.37 and tcp > "${TCP_DIR:?}/capture.txt" 2> /dev/null) &
sleep 1
tcp_client nc -vz -w 2 10.244.2.37 9999
wait
tcp_lab grep 9999 "${TCP_DIR:?}/capture.txt"
```

```text
03:04:06.209758 vxlan0 In  IP 10.244.1.10.53278 > 10.244.2.37.9999: Flags [S], seq 115975075, win 64240, ...
03:04:07.235489 vxlan0 In  IP 10.244.1.10.53278 > 10.244.2.37.9999: Flags [S], seq 115975075, win 64240, ...
```

With `-i any`, `tcpdump` prints the device and the direction of each packet. The end of each line is cut here. The SYN comes `In` through `vxlan0`, and one second later the client repeats it. For a packet that is forwarded, you expect another line: `Out` through `pod0`. It is missing. So the SYN reached `node2` and was dropped there. One capture excluded the client, `node1`, the tunnel, and the server.

A capture that shows nothing is evidence only if you say where, when, and with which filter you looked. "No SYN-ACK on `vxlan0` of node2 in 4 seconds, while the SYN is visible" is a finding. "I see no packets" is not.

Two traps: with NAT, the address changes on the way, so a filter for the Service address finds nothing behind `node1`. And inside a tunnel, the cable carries only UDP packets between the nodes. Capture on `vxlan0` to see the inner packets, or on `eth0` with `udp port 4789` to see the outer ones.

## Patterns & Anti-Patterns

### Pattern: Divide the Path, Then Zoom In

Do not walk through all layers on all machines. Pick the point in the middle where one capture splits the path into "before" and "after". A path with four machines needs two captures, not eight. The cost is that you must know the path first, so draw it.

### Pattern: Compare With a Neighbor That Works

Find the most similar connection that works, and list the differences: same client and another Service, same Service and another client, same path and a small packet. Each comparison removes a whole group of causes. It costs seconds and changes nothing.

### Pattern: Write Down What Each Result Proves

"Refused after 1 ms. The capture on the target shows our SYN and its RST, and `ss` shows no listener on port 8080" helps the next person. "Connection problem" does not. In a handover to a cloud or network team, name the addresses, the port, the device, the time, and the missing packet.

### Anti-Pattern: Flushing Tables as a First Reflex

Flushing conntrack or the neighbor table sometimes makes the symptom disappear. It can also break healthy connections that depend on NAT, and it destroys the evidence. Read the entry first. If it really is wrong, delete that one entry.

### Anti-Pattern: Blocking All ICMP

It looks like hardening. In fact it removes the error messages that would tell you, and the kernel, what is wrong. Large transfers hang, and unreachable targets turn into slow timeouts.

### Anti-Pattern: Raising Limits Without a Cause

A larger conntrack table, a longer accept queue, or a longer timeout can be the right change when you have measured the need. Without a measurement it only moves the failure to a later and busier hour.

## Decision Framework

Work from the symptom to the first question. Each answer should cut the number of possible causes in half.

| Symptom at the client | First question | Command | If yes | If no |
|---|---|---|---|---|
| Name does not resolve | Does the DNS server know the full name? | `dig FULL_NAME` | Compare search list and `ndots` | Record, or path to the DNS server |
| Refused, at once | Does a process listen on the address and port that the packet really reaches? | `ss -tlnp` on the target | A rule rejects, or the Service points elsewhere | Start it, or bind it to the right address. Then test again: a rule can reject as well |
| Unreachable, after some seconds | Does the last router know the target's MAC address? | `ip neigh show` | Look for a route or rule that rejects | Target is down, or the address is wrong |
| Timeout | Does the SYN reach the target? | `tcpdump` on the target | Follow the reply: `ip route get CLIENT from TARGET` | Capture halfway, find the machine that drops it |
| Connects, then no answer | Does the listener's `Recv-Q` grow? | `ss -tln` on the target | The program does not accept | The program accepted and is stuck: application logs |
| Small works, large hangs | Does a large ping with `-M do` return an error message? | `ping -c 1 -W 2 -M do -s SIZE TARGET` | The path reports its limit; check the sender | Something drops ICMP, or two devices disagree on the MTU |
| Only new connections fail | Is the conntrack table full? | `sysctl net.netfilter.nf_conntrack_count` | Find what fills it, then size it | Look at the accept queue |

Then choose the repair at the place that owns the fault. A temporary route on one node disappears with the next reboot. If a CNI plugin, a cloud route table, or a configuration tool wrote the wrong value, correct it there.

## Did You Know?

- **There is no IPv4 route cache any more.** The word `cache` in the output of `ip route get` is history: Linux [removed the cache in version 3.6](https://github.com/torvalds/linux/commit/89aef8921bfbac22f00e04f8450f6e447db13e42). What the kernel still remembers per destination are exceptions, such as a learned path MTU.
- **Conntrack is patient.** An idle but established TCP connection stays in the table for [five days](https://docs.kernel.org/networking/nf_conntrack-sysctl.html) by default. An unanswered UDP question stays for 30 seconds.
- **kube-proxy cleans up only UDP.** When endpoints change, it [removes stale conntrack entries of UDP Services](https://github.com/kubernetes/kubernetes/blob/release-1.37/pkg/proxy/conntrack/cleanup.go). TCP connections keep theirs, because both ends can notice a failure themselves.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---|---|---|
| Declaring the network healthy after a `ping` | It is the first command that everybody learns. | Test the real protocol and port, and once with a large answer. |
| Looking for `SYN-SENT` after the attempt has failed | The commands are typed one after the other. | Run the attempt in the background, and read `ss` while it waits. |
| Reading `No route to host` as a missing route | The text says so. | Check the neighbor table of the last router as well. |
| Reading only the `main` route table | `ip route show` prints nothing else. | Ask `ip route get TARGET from SOURCE`. |
| Testing with `dig` and concluding that the program resolves the name too | Both "do DNS". | `dig` skips the search list and `/etc/hosts`. Use `getent`. |
| Filtering a capture for the Service address behind the NAT | The Service address is the one in the ticket. | Read the backend from conntrack, and filter for that. |
| Treating `TIME-WAIT` as a leak | The list is long, and the word sounds like a problem. | Look for growing `CLOSE-WAIT` instead. |

## Quiz

<details>
<summary>A node has <code>192.168.10.20/24</code>. A colleague configures a second node in another VLAN as <code>192.168.11.30/16</code>. A router connects the VLANs. Ping from the first node to the second fails. What does each node do, and what do the two neighbor tables show?</summary>

The first node compares 24 bits, sees that `192.168.11.30` is in another network, and sends the packet to its gateway. That is correct, and the packet can arrive. The second node compares only 16 bits. For it, `192.168.10.20` is on its own link, so it sends an ARP question into its VLAN. Nobody there has the address, and the entry becomes `FAILED`. The neighbor table of the first node shows a healthy entry for its gateway. The fault is on the machine that answers, not on the one where you see the symptom. The repair is the mask `/24` and a gateway on the second node.
</details>

<details>
<summary>A virtual IP moves from load balancer A to load balancer B. Most clients in the same network continue to work. Three clients time out, but only when they connect to this address, and after ten minutes they still do. Their routes are identical to the others. Which evidence decides, and what do you repair?</summary>

Compare the neighbor entry for the virtual IP on a broken and on a healthy client with `ip neigh show`. If the broken client has the MAC address of A, that explains the timeouts, but not why the entry is still wrong. An entry that the kernel learned, and that these clients keep using, would have recovered long before ten minutes are over. Two checks find what keeps it, and you need both, because both causes can exist together. First, does A still have the address? `ip address` on A shows it. If it does, remove the address there. Second, which state does the entry have on the client? `PERMANENT` is a static entry: remove the configuration that creates it, and delete this one entry (`ip neigh del ADDRESS dev DEVICE`). Keep this order. As long as A and B both answer, a deleted entry can come back with the MAC address of A. A flush of the whole table would only hide how many entries were wrong.
</details>

<details>
<summary>Clients get <code>connection refused</code> from a ClusterIP at once. A colleague says: "Then the network is fine, and the application is down." Name two different causes that fit, and the evidence that separates them.</summary>

The colleague is right about one thing: something answered, so this is not a lost packet. That single symptom still does not prove the network path is clear, because a reject rule on a node or firewall can send the same refusal. Two causes fit the symptom. First cause: the Service has no usable backend — either no backend address is published for it (for example, no Pod matches its selector or the workload is scaled to zero), or none of its endpoints is eligible to receive traffic. kube-proxy then rejects the connection on the node, and no packet reaches a Pod. Second cause: the Service has an eligible endpoint address, but nothing listens on the Service's mapped target port at that Pod's IP — the Service's `targetPort` may not match the application's port, or the program may listen only on `127.0.0.1` or not at all. To separate them, inspect the named Service and its [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/#does-the-service-have-any-endpointslices) in its namespace instead of running an unfiltered list: `kubectl -n NAMESPACE get service SERVICE -o yaml` (for `port` to `targetPort` mapping, `selector`, and `spec.publishNotReadyAddresses`) and `kubectl -n NAMESPACE get endpointslices -l kubernetes.io/service-name=SERVICE -o yaml`. Do not just count EndpointSlice objects: an unfiltered command lists every Service in the namespace, and even for one Service the controller can retain a slice with no `endpoints` entries (shown as `<unset>` in table output) after its Pods disappear. Check every slice for that Service for `endpoints[].addresses`, resolved `ports`, and [`conditions`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions) (`ready`, `serving`, `terminating`). Normally, proxies route to endpoints with `ready: true` (`serving: true` and not `terminating`), with two exceptions: `ready` is always `true` when `spec.publishNotReadyAddresses: true`, and proxies may route to endpoints that are both `serving: true` and `terminating: true` when all available endpoints are terminating. If no slice holds an eligible endpoint address, that points to the first cause — inspect the Service selector, Pods, and readiness. If an eligible address and resolved target port exist, connect directly to that Pod IP and target port and read `ss -tln` inside the Pod: if the direct connection works while the ClusterIP refuses, check that the client uses a Service port mapped to it in `spec.ports[]` and check kube-proxy or firewall rules on the node; if the direct connection is also refused and `ss -tln` shows no listener on that Pod IP and target port (for example, the program listens on another port or only on `127.0.0.1`), that confirms the second cause — whereas a listener bound there points to a reject rule on the path or the Pod's node.
</details>

<details>
<summary>An ingress offers HTTP/3. Some users report that the site is slow to open, and then works. <code>ss -tan</code> on the ingress shows healthy connections from them. A firewall team confirms that TCP port 443 is open. What do you suspect, and why does the TCP evidence not help?</summary>

HTTP/3 uses QUIC, and QUIC uses UDP port 443. A firewall that allows only TCP 443 drops the QUIC packets silently. The browser tries, waits, and then falls back to TCP. That explains both the delay and the healthy TCP connections: they are the fallback. `ss -tan` cannot show the failed attempts. Capture UDP port 443 at the ingress while an affected user connects. If nothing arrives, the packets are lost before it. Then check every device on the path for a UDP rule.
</details>

<details>
<summary>In a Pod with <code>ndots:5</code>, an application calls <code>payments.partner.example</code> hundreds of times per second. The cluster DNS is overloaded, and most of its answers say that the name does not exist. What happens, and which repairs would you compare?</summary>

The name has two dots, fewer than five. The resolver library therefore tries the search domains first: three names that do not exist, each asked for IPv4 and usually also for IPv6. Only then comes the real name. So a small number of useful questions causes many useless ones. A dot at the end of the name in the application's configuration removes them, but some programs and TLS setups do not accept it. A lower `ndots` in the Pod's `dnsConfig` works for the whole Pod. Here `2` is enough, because the name has two dots, and `db.other-namespace` with its one dot still goes through the search list first. The price is paid by shortened internal names that have two or more dots and still need a search domain, such as `db.other-namespace.svc`. With glibc, such a name now fails once as it is before it works. With musl, the C library of Alpine images, it [stops working](https://wiki.musl-libc.org/functional-differences-from-glibc.html), because musl does not go back to the search list. The full name `db.other-namespace.svc.cluster.local` works at the first attempt with both. So check which names the Pod uses before you lower the number. A cache or reused connections reduce the number of lookups at all. The last one is often the best, because it also removes handshakes.
</details>

<details>
<summary>After a rolling update, new requests to a Service work. A batch client that keeps one TCP connection open for hours hangs and then fails. Someone wants to flush conntrack on all nodes. What do you look at first, and what do you answer?</summary>

Look at the conntrack entry of this connection on the client's node. Its second half names the backend. If that Pod no longer exists, the entry explains everything: the DNAT decision was made when the connection started, and the update did not change it. New connections get a new decision, so they work. Flushing would also break healthy connections on the node that depend on NAT, and it would not help this client, which has to reconnect anyway. The lasting repair is to let old Pods finish their connections before they stop, and to make the client reconnect after an error or after a maximum age.
</details>

<details>
<summary>A service connects to its database through a pool of open connections. Every morning the first query hangs for minutes, and then all is well. The path contains a NAT device. The team proposes to raise the query timeout. Explain the symptom and evaluate the proposal.</summary>

During the night, the connections are idle. The NAT device forgets them, but neither end is told. The first query in the morning is a packet that the device cannot assign, and it disappears. TCP repeats it, and minutes pass before the pool opens a new connection. A longer query timeout makes the wait longer and repairs nothing. Better: the pool closes connections that are idle for longer than the device remembers, or it checks a connection before it uses it. TCP keepalive also helps if the application switches it on and the interval is shorter than the memory of the device. The Linux default of two hours is probably too long.
</details>

<details>
<summary>On a busy node, new connections fail at random, while existing ones work without a fault. CPU and memory are normal. The kernel log contains <code>nf_conntrack: table full, dropping packet</code>. A colleague doubles the limit, and the errors stop. Is the work finished?</summary>

The diagnosis is confirmed, but the cause is not found. Something created more entries than before. Group the output of `conntrack -L` by protocol, state, and source. Many UDP entries with one source point to DNS traffic. Many short TCP connections point to a client that does not reuse them. Entries need kernel memory, so the limit is not free. Keep the higher limit if normal load needs it, repair the source if one client is responsible, and add an alert on the ratio of `nf_conntrack_count` to `nf_conntrack_max`, so that the next increase is visible before connections fail.
</details>

## Hands-On Exercise

You work in the practice network from section 1. First you predict what a healthy network does. Then you find out why two programs hang and why four Services fail. At the end you write a small triage tool and find its limits.

Try each task before you open the hint. For every conclusion, note the command that proves it and what it does *not* prove.

**Environment:** a disposable Ubuntu 24.04 virtual machine with `sudo`. Take a snapshot before you start: going back to it (or a fresh practice machine) is the complete reset. The practice network has no connection to your real network, and your machine's own addresses, routes, and firewall rules stay as they are. Open a new terminal for this exercise and close it after Clean Up. Some blocks run a command in the background with `&`. If `sudo` asks for a password on your machine, run `sudo -v` before such a block, because a background command cannot ask you.

### Set Up the Practice Network

You do not need to understand the script. It creates the four machines, connects them, and starts a web server and a DNS server on `server`. Run the whole block in Bash; only a setup that succeeds defines `tcp_lab`, `tcp_client`, `tcp_node1`, `tcp_node2`, and `tcp_server` in this terminal. If a command prints `command not found` before Setup has run, run this setup block in the same terminal; if Setup was interrupted, you lost the terminal, or you rebooted, go back to your snapshot (or a fresh practice machine).

```bash frame="code"
tcp_down() (
  set -uo pipefail; tcp_lab && [[ ${TCP_ID:-} == tcpip-lab.???????? ]] || exit 1
  for m in client node1 node2 server; do [[ -e $TCP_DIR/ns-$m ]] || continue
    if tcp_lab sudo test -e "/run/netns/$TCP_ID-$m" -o -L "/run/netns/$TCP_ID-$m"; then
      tcp_lab sudo ip netns pids "$TCP_ID-$m" | tcp_lab xargs -r sudo kill 2>/dev/null || true; tcp_lab sudo ip netns delete "$TCP_ID-$m" || exit 1
    fi
    tcp_lab sudo test ! -e "/run/netns/$TCP_ID-$m" -a ! -L "/run/netns/$TCP_ID-$m" && tcp_lab rm -- "$TCP_DIR/ns-$m" || exit 1
  done
  for m in client server; do [[ -e $TCP_DIR/etc-$m ]] || continue
    tcp_lab sudo rm -rf -- "/etc/netns/$TCP_ID-$m" && tcp_lab sudo test ! -e "/etc/netns/$TCP_ID-$m" -a ! -L "/etc/netns/$TCP_ID-$m" && tcp_lab rm -- "$TCP_DIR/etc-$m" || exit 1
  done
  left=$(tcp_lab sudo sh -c 'for m in client node1 node2 server; do for p in "/run/netns/$1-$m" "/etc/netns/$1-$m"; do if [ -e "$p" ] || [ -L "$p" ]; then printf "%s\n" "$p"; fi; done; done' _ "$TCP_ID") || { echo "STOP: could not check remaining lab names; go back to your snapshot or a fresh practice machine." >&2; exit 1; }
  if [[ -n $left ]]; then echo "STOP: unmarked lab names remain; go back to your snapshot or a fresh practice machine:" >&2; printf '%s\n' "$left" >&2; exit 1; fi
  if [[ -e $TCP_DIR/made-etc-netns ]]; then tcp_lab sudo rmdir /etc/netns 2>/dev/null || true; tcp_lab rm -f -- "$TCP_DIR/made-etc-netns" || exit 1; fi
)

tcp_serve() {
  tcp_lab || return 1; (tcp_lab && tcp_on server setsid python3 -m http.server --bind "$1" --directory "$TCP_DIR/www" "$2" >> "$TCP_DIR/web.log" 2>&1 < /dev/null) &
  for _ in $(seq 100); do if tcp_on server ss -Htln "src $1 and sport = :$2" | grep -q .; then return; fi; sleep 0.1; done
  echo "no listener on $1:$2 after 10 seconds; the end of $TCP_DIR/web.log:" >&2; tail -n 5 "$TCP_DIR/web.log" >&2; return 1
}

tcp_up() (
  set -euo pipefail; on() { tcp_on "$@"; }
  cable() { tcp_lab sudo ip link add name "$2" netns "$TCP_ID-$1" type veth peer name "$4" netns "$TCP_ID-$3"; }
  address() { local m=$1 d=$2 a; shift 2; on "$m" ip link set "$d" up; for a; do if [[ $a == *:* ]]; then on "$m" ip address add "$a" dev "$d" nodad; else on "$m" ip address add "$a" dev "$d"; fi; done; }
  tcp_down
  for m in client node1 node2 server; do for p in "/run/netns/$TCP_ID-$m" "/etc/netns/$TCP_ID-$m"; do if [[ -e $p || -L $p ]]; then echo "STOP: unmarked $p exists; restore from your snapshot." >&2; exit 1; fi; done; done
  for m in client node1 node2 server; do
    tcp_lab sudo ip netns add "$TCP_ID-$m"
    tcp_lab touch "$TCP_DIR/ns-$m"
    on "$m" ip link set lo up
  done
  cable client eth0 node1 pod0
  cable node1 eth0 node2 eth0
  cable node2 pod0 server eth0
  address client eth0 10.244.1.10/24 fd00:10:244:1::10/64
  address node1 pod0 10.244.1.1/24 fd00:10:244:1::1/64
  address node1 eth0 192.168.10.1/24
  address node2 eth0 192.168.10.2/24
  address node2 pod0 10.244.2.1/24 fd00:10:244:2::1/64
  address server eth0 10.244.2.37/24 10.244.2.10/24 fd00:10:244:2::37/64

  on node1 ip link add vxlan0 type vxlan id 42 local 192.168.10.1 remote 192.168.10.2 dstport 4789 dev eth0
  on node2 ip link add vxlan0 type vxlan id 42 local 192.168.10.2 remote 192.168.10.1 dstport 4789 dev eth0
  address node1 vxlan0 172.16.42.1/30 fd00:42::1/126
  address node2 vxlan0 172.16.42.2/30 fd00:42::2/126

  on client ip route add default via 10.244.1.1
  on client ip -6 route add default via fd00:10:244:1::1
  on server ip route add default via 10.244.2.1
  on server ip -6 route add default via fd00:10:244:2::1
  on node1 ip route add 10.244.2.0/24 via 172.16.42.2
  on node1 ip -6 route add fd00:10:244:2::/64 via fd00:42::2
  on node2 ip route add 10.244.1.0/24 via 172.16.42.1
  on node2 ip -6 route add fd00:10:244:1::/64 via fd00:42::1
  for m in node1 node2; do
    on "$m" sysctl -qw net.ipv4.ip_forward=1 net.ipv6.conf.all.forwarding=1
  done

  on node1 nft -f - <<'RULES'
table ip services {
  chain prerouting {
    type nat hook prerouting priority dstnat; policy accept;
    ip daddr 10.96.0.10 udp dport 53 dnat to 10.244.2.10:53
    ip daddr 10.96.12.34 tcp dport 80 dnat to 10.244.2.37:8080
  }
}
RULES
  on node2 nft -f - <<'RULES'
table ip filter {
  chain forward {
    type filter hook forward priority filter; policy accept;
    ip daddr 10.244.2.37 tcp dport 9999 drop
  }
}
RULES

  if [[ ! -d /etc/netns ]]; then tcp_lab touch "$TCP_DIR/made-etc-netns"; fi
  tcp_lab sudo mkdir -p /etc/netns
  for m in client server; do
    tcp_lab sudo mkdir "/etc/netns/${TCP_ID:?}-$m"
    tcp_lab touch "${TCP_DIR:?}/etc-$m"
  done
  tcp_lab mkdir -p "${TCP_DIR:?}/www"
  printf '%s\n' 'nameserver 10.96.0.10' 'search shop.svc.cluster.local svc.cluster.local cluster.local' \
    'options ndots:5' | tcp_lab sudo tee "/etc/netns/${TCP_ID:?}-client/resolv.conf" >/dev/null
  echo 'hosts: files dns' | tcp_lab sudo tee "/etc/netns/${TCP_ID:?}-client/nsswitch.conf" >/dev/null
  # The web server looks up its own address before it listens. Without this it would ask an unreachable DNS server.
  echo 'hosts: files' | tcp_lab sudo tee "/etc/netns/${TCP_ID:?}-server/nsswitch.conf" >/dev/null
  head -c 64 /dev/zero | tr '\0' a | tcp_lab tee "${TCP_DIR:?}/www/small" >/dev/null
  head -c 200000 /dev/zero | tr '\0' b | tcp_lab tee "${TCP_DIR:?}/www/large" >/dev/null
  on server dnsmasq --conf-file=/dev/null --user=root --pid-file="${TCP_DIR:?}/dns.pid" --no-hosts --no-resolv \
    --bind-interfaces --listen-address=10.244.2.10 --local=/cluster.local/ --local=/example.com/ \
    --host-record=web.shop.svc.cluster.local,10.96.12.34 --host-record=api.example.com,203.0.113.10 \
    --host-record=svc-a.shop.svc.cluster.local,10.96.20.1 --host-record=svc-b.shop.svc.cluster.local,10.96.20.2 \
    --host-record=svc-c.shop.svc.cluster.local,10.96.20.3 --host-record=svc-d.shop.svc.cluster.local,10.96.20.4
  tcp_serve 10.244.2.37 8080
  echo "The practice network is up."
)

tcp_setup() {
  local dir id m path existing _tcp_ok=0
  if [[ -v TCP_DIR || -v TCP_ID ]]; then echo "Use a new terminal" >&2; return 1; fi
  unset -f tcp_lab tcp_on tcp_client tcp_node1 tcp_node2 tcp_server 2>/dev/null || true
  sudo -v || return 1
  _tcp_chk() { existing=$(sudo sh -c 'for p in /run/netns/tcpip-lab.* /etc/netns/tcpip-lab.*; do if [ -e "$p" ] || [ -L "$p" ]; then printf "%s\n" "$p"; fi; done') || return 1
    [[ -z $existing ]] || { echo "STOP: existing lab names found; restore from your snapshot:" >&2; printf '%s\n' "$existing" >&2; return 1; }; }
  _tcp_def() { tcp_lab() { [[ ${TCP_DIR:-} == /tmp/tcpip-lab.???????? && -d $TCP_DIR && ! -L $TCP_DIR ]] || { echo "Lab directory missing" >&2; return 1; }; if (( $# )); then "$@"; fi; }
    tcp_on() { local m=${1:?}; shift; tcp_lab || return 1; [[ -f $TCP_DIR/ns-$m ]] || { echo "Run tcp_up first" >&2; return 1; }; tcp_lab sudo ip netns exec "$TCP_ID-$m" "$@"; }; }
  _tcp_chk || return 1; _tcp_ok=1
  [[ ${_tcp_ok:-} == 1 ]] && sudo apt-get update && sudo apt-get install -y bind9-dnsutils conntrack curl dnsmasq-base iproute2 iputils-ping netcat-openbsd nftables python3 tcpdump || return 1
  _tcp_chk || return 1; dir=$(mktemp -d /tmp/tcpip-lab.XXXXXXXX) || return 1
  [[ $dir == /tmp/tcpip-lab.???????? && -d $dir && ! -L $dir ]] || { echo "Invalid lab directory" >&2; return 1; }; id=${dir##*/}
  for m in client node1 node2 server; do for path in "/run/netns/$id-$m" "/etc/netns/$id-$m"; do
    if [[ -e $path || -L $path ]]; then [[ $dir == /tmp/tcpip-lab.???????? ]] && rmdir -- "$dir" 2>/dev/null || true; echo "Name taken: $path" >&2; return 1; fi
  done; done
  ( set -euo pipefail; TCP_DIR=$dir TCP_ID=$id ok=0; _tcp_def
    trap 'if [ "$ok" -ne 1 ]; then if tcp_down; then if [[ ${dir:-} == /tmp/tcpip-lab.???????? ]]; then rm -rf -- "$dir"; fi; else echo "STOP: setup failed or was interrupted; go back to your snapshot or use a fresh practice machine." >&2; fi; fi' EXIT; trap 'exit 130' INT; trap 'exit 143' TERM
    echo "Lab directory: $TCP_DIR"; tcp_up; ok=1 )
  if [ $? -ne 0 ]; then return 1; fi
  readonly TCP_DIR="$dir" TCP_ID="$id"; _tcp_def
  tcp_client() { tcp_on client "$@"; }; tcp_node1() { tcp_on node1 "$@"; }; tcp_node2() { tcp_on node2 "$@"; }; tcp_server() { tcp_on server "$@"; }
}
tcp_setup
```

**Check:** both answers must arrive.

```bash
tcp_client curl -sS -m 5 -o /dev/null -w 'direct: %{http_code}\n' http://10.244.2.37:8080/small
tcp_client curl -sS -m 5 -o /dev/null -w 'by name: %{http_code}\n' http://web/small
```

You should see `direct: 200` and `by name: 200`. If not, look at the output of the block above for the first error. To build a fresh network in the same terminal, run `tcp_up`: it removes this run's marked network first and builds it anew. Rebuilding the network clears the setup of a single task, so restart the current task from its first block. The network does not survive a reboot, and its files under `/etc/netns` stay on disk; after a reboot or a lost terminal, go back to your snapshot (or a fresh practice machine) before starting again. The setups of Task 3 and Task 5 build a fresh network themselves, so you can repeat them at any time. If you came from section 1, go back there now.

### Task 1: Predict the Path

**Goal:** For each destination, predict from the point of view of `client`: is it on the link, routed, or virtual? For which IP address will `client` need a MAC address? Write your answers down before you run anything.

1. `10.244.1.200`
2. `10.244.2.200`
3. `10.96.12.34`
4. `fd00:10:244:2::37`

Then a calculation: `node2` divides its range `10.244.2.0/24` into four equal parts. Which prefix length do they have, and which part contains `10.244.2.200`?

<details>
<summary>Hint</summary>

Compare the first 24 bits (IPv4) or 64 bits (IPv6) with the client's own addresses. If they differ, the client needs the MAC address of its gateway, whatever the destination is. For the calculation: four parts need two more prefix bits.
</details>

<details>
<summary>Solution</summary>

```bash
for destination in 10.244.1.200 10.244.2.200 10.96.12.34 fd00:10:244:2::37; do
  tcp_client ip route get "$destination" | head -n 1
done
```

```text
10.244.1.200 dev eth0 src 10.244.1.10 uid 0
10.244.2.200 via 10.244.1.1 dev eth0 src 10.244.1.10 uid 0
10.96.12.34 via 10.244.1.1 dev eth0 src 10.244.1.10 uid 0
fd00:10:244:2::37 from :: via fd00:10:244:1::1 dev eth0 src fd00:10:244:1::10 metric 1024 pref medium
```

1. On the link: there is no `via`. The client needs the MAC address of `10.244.1.200` itself.
2. Routed, through `10.244.1.1`. The client does not know or care whether the host exists.
3. Virtual, but the client cannot see that. It treats the address like any remote one and sends the packet to its gateway. Only `node1` knows the rule.
4. Routed, through the IPv6 address of the same gateway, `fd00:10:244:1::1`.

Four parts need 24 + 2 = 26 bits. The parts start at 0, 64, 128, and 192, so `10.244.2.200` lies in `10.244.2.192/26`.
</details>

**Check:** `node1` has no route to the Service address, and the Service still works. Explain to yourself why both lines can be true:

```bash
tcp_node1 ip route get 10.96.12.34 || echo "node1 has no route to it"
tcp_client nc -vz -w 3 10.96.12.34 80
```

If you cannot explain it, look at the position of DNAT and the route decision in the diagram of section 7.

### Task 2: Count the Questions

**Goal:** A program in `client` looks up `web`, then `api.example.com`, then `api.example.com.` with a dot at the end. Predict how many DNS questions each lookup sends. Then capture them, and explain the difference.

<details>
<summary>Hint</summary>

Capture on `eth0` of `client`, filter for UDP port 53, and let `getent ahosts NAME` do the lookups while the capture runs. The library asks for an IPv4 address (`A`) and an IPv6 address (`AAAA`) each time.
</details>

<details>
<summary>Solution</summary>

```bash
(tcp_lab && tcp_client timeout 5 tcpdump -ni eth0 -l udp dst port 53 > "${TCP_DIR:?}/dns.txt" 2> /dev/null) &
sleep 1
for name in web api.example.com api.example.com.; do
  tcp_client getent ahosts "$name" > /dev/null
  sleep 0.5
done
wait
tcp_lab grep -oE '(A|AAAA)\? [^ ]+' "${TCP_DIR:?}/dns.txt"
```

```text
A? web.shop.svc.cluster.local.
AAAA? web.shop.svc.cluster.local.
A? api.example.com.shop.svc.cluster.local.
AAAA? api.example.com.shop.svc.cluster.local.
A? api.example.com.svc.cluster.local.
AAAA? api.example.com.svc.cluster.local.
A? api.example.com.cluster.local.
AAAA? api.example.com.cluster.local.
A? api.example.com.
AAAA? api.example.com.
A? api.example.com.
AAAA? api.example.com.
```

`web` needs one name, asked twice: once as `A` and once as `AAAA`. `api.example.com` has two dots, fewer than five. So three names with search domains are tried first, and the real name comes last: four names, eight questions. With the dot at the end, only the real name is asked: two questions.
</details>

<details>
<summary>Check: compare it with your capture after you have an answer</summary>

The capture must contain twelve questions:

```bash
tcp_lab grep -cE '(A|AAAA)\? ' "${TCP_DIR:?}/dns.txt"
```

A larger number usually means that you ran a lookup twice, or that an answer was lost and the question repeated. With 0, the capture was not running yet: repeat the solution block.
</details>

### Task 3: Two Programs That Do Not Answer

Two programs run on `server`, on the ports 9001 and 9002. Users report the same thing about both: the request hangs. The setup decides at random which program has which fault.

<details>
<summary>Setup: copy it without studying it, because it contains the faults</summary>

```bash
( set -euo pipefail
tcp_lab
tcp_lab tee "${TCP_DIR:?}/app.py" >/dev/null <<'EOF'
import socket
import sys
import time

mode, port = sys.argv[1], int(sys.argv[2])
listener = socket.create_server(("10.244.2.37", port), backlog=2)
clients = []
while True:
    if mode == "1":
        time.sleep(60)
        continue
    connection, _ = listener.accept()
    connection.recv(4096)
    clients.append(connection)
EOF
tcp_up
set -- $(shuf -e 1 2)
(tcp_lab && tcp_server setsid python3 "${TCP_DIR:?}/app.py" "$1" 9001 > "${TCP_DIR:?}/app-1.log" 2>&1 < /dev/null &)
(tcp_lab && tcp_server setsid python3 "${TCP_DIR:?}/app.py" "$2" 9002 > "${TCP_DIR:?}/app-2.log" 2>&1 < /dev/null &)
sleep 1
)
```
</details>

Create some load, and see the symptom. Eight clients try each port and give up after two seconds:

```bash
for port in 9001 9002; do
  for _ in 1 2 3 4 5 6 7 8; do
    tcp_client curl -s -o /dev/null -m 2 "http://10.244.2.37:$port/" &
  done
done
wait
tcp_client curl -sS -m 2 http://10.244.2.37:9001/ || true
tcp_client curl -sS -m 2 http://10.244.2.37:9002/ || true
```

**Goal:** The kernel and the program share the work on a connection. Say for each port which step the program does not do, and prove it with `ss` on `server`. Do not open `app.py`; on a real host you would have a compiled program.

<details>
<summary>Hint 1: where to look</summary>

Compare the two `LISTEN` rows first. Then list all other sockets of the two ports, with the `-p` option for the owner.
</details>

<details>
<summary>Hint 2: how to read it</summary>

Section 6 explains what `Recv-Q` and `Send-Q` mean in a `LISTEN` row. A connection that the program has not accepted yet has no owner.
</details>

<details>
<summary>Solution</summary>

```bash
tcp_server ss -tlnp '( sport = :9001 or sport = :9002 )'
tcp_server ss -tanp state close-wait '( sport = :9001 or sport = :9002 )'
```

```text
State  Recv-Q Send-Q Local Address:Port Peer Address:PortProcess
LISTEN 3      2        10.244.2.37:9001      0.0.0.0:*    users:(("python3",pid=20135,fd=3))
LISTEN 0      2        10.244.2.37:9002      0.0.0.0:*    users:(("python3",pid=20136,fd=3))
Recv-Q Send-Q Local Address:Port Peer Address:Port Process
80     0        10.244.2.37:9001  10.244.1.10:42114
1      0        10.244.2.37:9002  10.244.1.10:40404 users:(("python3",pid=20136,fd=7))
...
```

The order differs on your machine, but you find these two patterns:

| Evidence | What the program does | Repair |
|---|---|---|
| `Recv-Q` of the listener is 3, above its limit of 2. Its `CLOSE-WAIT` sockets have no owner. | It never accepts. The kernel finished the handshakes and put them into the queue. When the queue is full, further SYNs are ignored. | Find out why the program does not reach `accept()`: blocked, overloaded, too few workers. A longer queue only delays the timeout. |
| `Recv-Q` of the listener is 0. The `CLOSE-WAIT` sockets belong to `python3`. | It accepts and reads, but it does not answer, and does not close when the client leaves. | Repair the program. Each abandoned client costs it one file descriptor, until it reaches its limit. |

Why three connections with a limit of 2? Linux [checks whether the length is *greater* than the limit](https://github.com/torvalds/linux/blob/master/include/net/sock.h), so one more fits. The clients see a difference too, if you look closely: at the full queue, the last attempts never connect.
</details>

<details>
<summary>Check: compare it with your notes after you have an answer</summary>

Exactly one of the two listeners has connections that wait for `accept()`. The command prints its port:

```bash
tcp_server ss -Htln '( sport = :9001 or sport = :9002 )' | awk '$2 > 0 { print $4 }'
```

If nothing is printed, the load was not there: repeat the block that creates it.
</details>

### Task 4: Follow One Service Connection

**Goal:** Open one connection from `client` to `http://web/small`, and fill in this table with evidence. In the last row, show that the packets on the cable between the nodes do not carry the client's address in their outer header.

| Question | Your evidence |
|---|---|
| Which destination does `client` see? | |
| Which backend and port did `node1` choose? | |
| Which source address does `server` see? | |
| What travels on the cable between `node1` and `node2`? | |

<details>
<summary>Hint</summary>

The first three answers are in one line of `tcp_node1 conntrack -L`. For the last one, capture on `eth0` of `node2`, and make the request while the capture runs.
</details>

<details>
<summary>Solution</summary>

```bash
(tcp_lab && tcp_node2 timeout 3 tcpdump -ni eth0 udp port 4789 > "${TCP_DIR:?}/cable.txt" 2> /dev/null) &
sleep 1
tcp_client curl -s -o /dev/null http://web/small
wait
tcp_node1 conntrack -L -d 10.96.12.34 2> /dev/null | tail -n 1
tcp_lab grep -B 1 -m 1 '10.244.2.37.8080' "${TCP_DIR:?}/cable.txt"
```

```text
tcp      6 92 TIME_WAIT src=10.244.1.10 dst=10.96.12.34 sport=46592 dport=80 src=10.244.2.37 dst=10.244.1.10 sport=8080 dport=46592 [ASSURED] mark=0 use=1
03:04:29.704363 IP 192.168.10.1.47593 > 192.168.10.2.4789: VXLAN, flags [I] (0x08), vni 42
IP 10.244.1.10.49308 > 10.244.2.37.8080: Flags [S], seq 642708945, win 64240, ...
```

- `client` sees `dst=10.96.12.34 dport=80`, the first half of the entry.
- `node1` chose `src=10.244.2.37 sport=8080`, the source of the second half.
- `server` sees the real client. The second half says `dst=10.244.1.10`, so the reply goes to the client's own address: only the destination was rewritten. If `node1` also replaced the source (SNAT, or *masquerade*), you would see the address of `node1` there, and the server's logs would show the node instead of the client.
- On the cable, `192.168.10.1` talks to `192.168.10.2` over UDP port 4789. The Pod addresses are inside. A firewall between the nodes that filters by address and port judges only this outer packet. If it blocks the port, all traffic between the nodes' Pods stops, while the nodes still reach each other.
</details>

**Check:** the entry must name the backend, and the capture must show the tunnel:

```bash
tcp_node1 conntrack -L -d 10.96.12.34 2> /dev/null | grep -c 'src=10.244.2.37 dst=10.244.1.10 sport=8080'
tcp_lab grep -c '192.168.10.1.* > 192.168.10.2.4789: VXLAN' "${TCP_DIR:?}/cable.txt"
```

Both numbers must be 1 or higher. Entries of closed connections disappear after about two minutes, so repeat the request if the first number is 0.

### Task 5: Four Broken Services

Four new Services, `svc-a` to `svc-d`, should each serve the same files as `web`. All four fail. The setup gives each one a different fault, in random order.

<details>
<summary>Setup: copy it without studying it, because it contains the faults</summary>

```bash
break_services() (
set -euo pipefail
on() { tcp_on "$@"; }
tcp_up
n=0
for role in $(shuf -e 1 2 3 4); do
  n=$((n + 1))
  a=10.244.2.4$n
  gateway=10.244.2.1
  listen=$a
  on server ip address replace "$a/24" dev eth0
  on node1 nft add rule ip services prerouting ip daddr "10.96.20.$n" tcp dport 80 dnat to "$a:8080"
  case $role in
    1) listen=127.0.0.1 ;;
    2) on node2 nft add rule ip filter forward ip daddr "$a" tcp dport 8080 drop ;;
    3) gateway=10.244.2.254 ;;
    4) on server nft -f - <<RULES
table ip filter {
  chain input {
    type filter hook input priority filter; policy accept;
    ip daddr $a ip protocol icmp drop
  }
}
RULES
    ;;
  esac
  on server ip route replace default via "$gateway" dev eth0 src "$a" table "$((140 + n))"
  on server ip rule add from "$a" lookup "$((140 + n))" priority "$((140 + n))"
  tcp_serve "$listen" 8080
done
)
break_services
```

If the script stops with `no listener on ...`, a web server did not start in time. Run `break_services` again: it begins with a fresh network.
</details>

See the symptoms. Each Service must be able to deliver a small file and a large one:

```bash
check_services() {
  local s size
  for s in svc-a svc-b svc-c svc-d; do
    for size in small large; do
      if tcp_client curl -s -m 3 -o /dev/null "http://$s/$size"; then echo "$s $size: ok"; else echo "$s $size: FAILED"; fi
    done
  done
}
check_services
```

**Goal:** For each Service, name the machine and the decision that stops the connection, with evidence. Then repair all four. Change only what your evidence names. The names, addresses, and Service rules are correct, so do not change them. Do not read `break_services`.

Keep notes in this form, because two of the faults look identical from the client:

| Service | Backend | What the client sees | Last place where the SYN was seen | Cause |
|---|---|---|---|---|

<details>
<summary>Hint 1: a plan</summary>

Get the backend addresses from `tcp_node1 nft list table ip services`. Then sort the Services by symptom, with `tcp_client nc -vz -w 3 SERVICE 80` and with the small and the large file. Work on one Service at a time, and use its backend address in every filter.
</details>

<details>
<summary>Hint 2: when the client sees only silence</summary>

One capture on `node2`, with the filter `host BACKEND` and the device `any`, shows which way the packets go. Does the SYN leave through `pod0`? If it does, the question moves to `server`: did it get the SYN, and where does it send its answer? Section 4 shows how to ask that for one source address.
</details>

<details>
<summary>Hint 3: when small works and large does not</summary>

Section 8 says which message the sender must receive. Who is the sender of the large packets here? What could stop the message on that machine?
</details>

<details>
<summary>Solution: finding the causes</summary>

```bash
for n in 1 2 3 4; do
  (tcp_lab && tcp_node2 timeout 5 tcpdump -ni any host "10.244.2.4$n" > "${TCP_DIR:?}/path-$n.txt" 2> /dev/null) &
done
sleep 1
for s in svc-a svc-b svc-c svc-d; do tcp_client curl -s -m 2 -o /dev/null "http://$s/large" & done
sleep 1.5
tcp_server ss -tan 'sport = :8080' | grep SYN-RECV
wait
for n in 1 2 3 4; do
  echo "== backend 10.244.2.4$n"
  tcp_client nc -vz -w 2 "10.244.2.4$n" 8080
  tcp_lab grep -oE '(In|Out|B) +(IP|ARP).*' "${TCP_DIR:?}/path-$n.txt" | cut -c 1-100 | head -n 4
  tcp_lab grep -oE -m 1 'Out +IP .* ICMP .*' "${TCP_DIR:?}/path-$n.txt"
  tcp_server ip route get 10.244.1.10 from "10.244.2.4$n" | head -n 1
done
tcp_server ss -tlnp 'sport = :8080'
tcp_node2 nft list table ip filter
tcp_server nft list table ip filter
```

Your order differs, but you find these four:

| What you see | Cause | Repair |
|---|---|---|
| `Connection refused`. The capture shows a SYN and an answer with the flag `[R.]`. In the `ss` list, this backend address is missing, but there is a listener on `127.0.0.1:8080`. | The program listens only on its own loopback address. | Start it on the backend address |
| Timeout. The SYN comes `In` through `vxlan0` and never goes `Out`. | A firewall rule on `node2` drops it. | Delete this rule |
| Timeout. The SYN goes `Out` through `pod0`, and no answer comes back. `server` has a socket in `SYN-RECV`, and the capture shows `ARP, Request who-has 10.244.2.254`. | `server` got the SYN and tried to answer, but it sends replies from this address to the gateway `10.244.2.254`. No machine has that address. | Correct the gateway in the table for this source address |
| The connection opens and the small file works. The large one hangs, and the capture shows `need to frag (mtu 1450)` again and again. | A firewall rule on `server` drops the ICMP message, so the sender never learns the size. | Delete this rule |

The second and the third fault look the same to the client. Only a look at the middle of the path separates them.

In the capture of the fourth fault, some packets of `server` are longer than its MTU, for example `length 7240`. That is normal: a virtual device hands large blocks to the next one, and the kernel cuts them only where it must. The limit still applies to the pieces.
</details>

<details>
<summary>Solution: repairing them</summary>

The commands find the affected address by themselves, because the order is random. By hand, you would copy it from the output:

```bash
( set -eu
# 1. The backend address without a listener. Stop the wrong program, start it on the right address.
missing=
for n in 1 2 3 4; do
  if ! tcp_server ss -Htln "src 10.244.2.4$n and sport = :8080" | grep -q .; then missing=10.244.2.4$n; fi
done
pid=$(tcp_server ss -Htlnp 'src 127.0.0.1 and sport = :8080' | sed -E 's/.*pid=([0-9]+).*/\1/')
if [[ $pid =~ ^[0-9]+$ ]] && tcp_lab sudo grep -aqF "${TCP_DIR:?}/www" "/proc/$pid/cmdline"; then tcp_lab sudo kill "$pid"; fi
tcp_serve "${missing:?Check the listeners first}" 8080

# 2. The rule on node2 for port 8080. The rule for port 9999 stays.
handle=$(tcp_node2 nft -a list chain ip filter forward | awk '/dport 8080 drop/ { print $NF }')
tcp_lab tcp_node2 nft delete rule ip filter forward handle "${handle:?}"

# 3. The table with the wrong gateway.
table=$(tcp_server ip route show table all | awk '/via 10.244.2.254/ { for (i = 1; i < NF; i++) if ($i == "table") print $(i + 1) }')
source=$(tcp_server ip rule show | awk -v t="$table" '$NF == t { print $3 }')
tcp_lab tcp_server ip route replace default via 10.244.2.1 dev eth0 src "${source:?}" table "${table:?}"

# 4. The rule on server that drops ICMP.
handle=$(tcp_server nft -a list chain ip filter input | awk '/icmp drop/ { print $NF }')
tcp_lab tcp_server nft delete rule ip filter input handle "${handle:?}"
)
```

For the fourth fault, a smaller MTU on `server` would also make the transfer work. It would treat one symptom and leave the machine deaf to every other ICMP error. Remove the cause first.
</details>

**Check:** all eight lines must say `ok`.

```bash
check_services
```

If one line still says `FAILED`, treat it as a new case: is the symptom the same as before your repair? If it changed, you removed one fault and see the next decision.

### Task 6: Design Your Own Triage

**Goal:** Write a shell function `triage NAME_OR_ADDRESS PORT` that runs on `client` and prints one word for the first thing that fails: `name`, `refused`, `unreachable`, `timeout`, `large`, or `healthy`. Decide the order of the tests first, and give a reason for it. Then answer: which faults from Task 5 can your function not tell apart?

<details>
<summary>Hint</summary>

Each test must make sense only if the one before it passed: name, connection, small answer, large answer. `nc` prints the reason of a failed connection to its error output, so you need `2>&1`. Give every test a time limit.
</details>

<details>
<summary>Solution</summary>

```bash
triage() {
  local target=$1 port=$2 address reason
  address=$(tcp_client getent ahostsv4 "$target" | awk 'NR == 1 { print $1 }')
  if [ -z "$address" ]; then echo "$target:$port name"; return; fi
  reason=$(tcp_client nc -vz -w 5 "$address" "$port" 2>&1)
  case $reason in
    *succeeded*) ;;
    *refused*) echo "$target:$port refused"; return ;;
    *"No route to host"* | *unreachable*) echo "$target:$port unreachable"; return ;;
    *) echo "$target:$port timeout"; return ;;
  esac
  if ! tcp_client curl -s -m 3 -o /dev/null "http://$address:$port/small"; then
    echo "$target:$port no answer"
  elif ! tcp_client curl -s -m 3 -o /dev/null "http://$address:$port/large"; then
    echo "$target:$port large"
  else
    echo "$target:$port healthy"
  fi
}
```

The order follows the packet: without an address there is no connection, and without a connection there is no answer. The function stops at the first failure, because all later results would be consequences.

It cannot separate the two timeouts of Task 5. The dropped SYN and the lost reply look the same from the client. For this, it would need a second place to observe from. It also says nothing about causes: `refused` can be a missing listener or a rule that rejects. And one successful run does not exclude a fault that occurs only sometimes, or only for IPv6. A triage tool chooses the next question. It does not replace the answer.
</details>

**Check:** test it against five targets with a known result:

```bash
triage nosuch 80
triage web 80
triage 10.244.2.37 8081
triage 10.244.2.99 8080
triage 10.244.2.37 9999
```

The results must be `name`, `healthy`, `refused`, `unreachable`, and `timeout`. If `unreachable` appears as `timeout`, your time limit is shorter than the search for the MAC address, which takes about three seconds: increase it.

**Transfer:** Run the fault function of Task 5 again. It builds a fresh network and brings the faults back in a new random order. Predict what your function will print for the four Services, and then run it:

```bash
break_services
for s in svc-a svc-b svc-c svc-d; do triage "$s" 80; done
```

You should see `refused` once, `large` once, and `timeout` twice, in any order. For the two timeouts, decide which single command you would run next, and where.

### Clean Up

This stops the programs of this run, and removes its four machines and its directory. It touches nothing else, prints `clean-up complete` only when everything is gone, and you can run it again if it was interrupted:

```bash
cd ~
( set -euo pipefail; tcp_down; tcp_lab rm -rf -- "${TCP_DIR:?}" && [ ! -e "$TCP_DIR" ] && echo "clean-up complete" )
```

If you closed the terminal, interrupted setup, or rebooted, go back to your snapshot (or a fresh practice machine). Close the terminal when you finish.

The installed packages stay on the machine, and so do the kernel modules that the commands loaded, until the next reboot. For a complete reset, go back to a snapshot or delete the virtual machine.

### Success Criteria

- [ ] Predicted for four destinations whether they are local, routed, or virtual, and calculated the `/26` without a tool
- [ ] Explained why one external name causes eight DNS questions, and one with a final dot only two
- [ ] Named the fault of both hanging programs from the queue, the state, and the owner of their sockets
- [ ] Found both address pairs of a Service connection, and the packet that really travels between the nodes
- [ ] Named machine, decision, and evidence for all four broken Services, and repaired only what the evidence named
- [ ] Wrote a triage function, justified its order, and named two faults that it cannot tell apart

## Sources

- [RFC 1122: Requirements for Internet Hosts, Communication Layers](https://www.rfc-editor.org/info/rfc1122)
- [RFC 9293: Transmission Control Protocol](https://www.rfc-editor.org/info/rfc9293)
- [RFC 1918: Address Allocation for Private Internets](https://www.rfc-editor.org/info/rfc1918), [RFC 4632: Classless Inter-domain Routing](https://www.rfc-editor.org/info/rfc4632), [RFC 3021: 31-Bit Prefixes on Point-to-Point Links](https://www.rfc-editor.org/info/rfc3021), [RFC 4193: Unique Local IPv6 Unicast Addresses](https://www.rfc-editor.org/info/rfc4193), and [RFC 8200: IPv6](https://www.rfc-editor.org/info/rfc8200)
- [RFC 826: Address Resolution Protocol](https://www.rfc-editor.org/info/rfc826) and [RFC 4861: Neighbor Discovery for IPv6](https://www.rfc-editor.org/info/rfc4861)
- [RFC 4890: Filtering ICMPv6 Messages in Firewalls](https://www.rfc-editor.org/info/rfc4890)
- [RFC 1191: Path MTU Discovery](https://www.rfc-editor.org/info/rfc1191), [RFC 8201: Path MTU Discovery for IPv6](https://www.rfc-editor.org/info/rfc8201), and [RFC 2923: TCP Problems with Path MTU Discovery](https://www.rfc-editor.org/info/rfc2923)
- [RFC 7348: VXLAN](https://www.rfc-editor.org/info/rfc7348)
- [RFC 9000: QUIC](https://www.rfc-editor.org/info/rfc9000)
- [`ip-route(8)`](https://man7.org/linux/man-pages/man8/ip-route.8.html), [`ip-rule(8)`](https://man7.org/linux/man-pages/man8/ip-rule.8.html), [`ip-neighbour(8)`](https://man7.org/linux/man-pages/man8/ip-neighbour.8.html), and [`ip-netns(8)`](https://man7.org/linux/man-pages/man8/ip-netns.8.html)
- [`arp(7)`](https://man7.org/linux/man-pages/man7/arp.7.html), [`ss(8)`](https://man7.org/linux/man-pages/man8/ss.8.html), [`tcp(7)`](https://man7.org/linux/man-pages/man7/tcp.7.html), [`udp(7)`](https://man7.org/linux/man-pages/man7/udp.7.html), and [`listen(2)`](https://man7.org/linux/man-pages/man2/listen.2.html)
- [`resolv.conf(5)`](https://man7.org/linux/man-pages/man5/resolv.conf.5.html)
- [Kernel documentation: IP sysctl](https://docs.kernel.org/networking/ip-sysctl.html) and [conntrack sysctl](https://docs.kernel.org/networking/nf_conntrack-sysctl.html)
- Linux source: [queue lengths in socket diagnostics](https://github.com/torvalds/linux/blob/master/net/ipv4/tcp_diag.c), [length of `TIME-WAIT`](https://github.com/torvalds/linux/blob/master/include/net/tcp.h), and [removal of the IPv4 route cache](https://github.com/torvalds/linux/commit/89aef8921bfbac22f00e04f8450f6e447db13e42)
- [Kubernetes: Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/)
- [Kubernetes: DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/)
- Kubernetes 1.37 source: [cleanup of stale conntrack entries in kube-proxy](https://github.com/kubernetes/kubernetes/blob/release-1.37/pkg/proxy/conntrack/cleanup.go)

## Next Module

Continue to [Module 3.2: DNS in Linux](../module-3.2-dns-linux/), where you follow a name through the resolver library, the local cache, and CoreDNS, and learn why two tools can give different answers for the same name.
