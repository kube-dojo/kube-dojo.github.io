---
citations_verified: true
revision_pending: false
title: "Module 3.4: iptables & netfilter"
slug: linux/foundations/networking/module-3.4-iptables-netfilter
sidebar:
  order: 5
lab:
  id: "linux-3.4-iptables"
  url: "https://killercoda.com/kubedojo/scenario/linux-3.4-iptables"
  duration: "45 min"
  difficulty: "advanced"
  environment: "ubuntu"
---

> **Complexity**: `[COMPLEX]`
>
> **Time to Complete**: 80–110 minutes (reading and exercise)
>
> **Prerequisites**: [Module 3.1: TCP/IP Essentials](../module-3.1-tcp-ip-essentials/) and [Module 3.3: Network Namespaces & veth](../module-3.3-network-namespaces/). You should know what a route, a TCP handshake, and a network namespace are.
>
> - **Required**: a disposable Ubuntu 24.04 VM with `sudo`.
> - **Optional**: Docker, [`kind`](https://kind.sigs.k8s.io/), and `kubectl`, for one block that looks at a real Kubernetes node.

---

## What You'll Be Able to Do

After completing this module, you will be able to:

- **Diagnose** where a packet stopped by mapping a symptom to a hook, a table, a chain, and a counter.
- **Implement** filtering, port forwarding, and masquerading without breaking established connections or your own remote access.
- **Trace** how a Kubernetes Service becomes NAT rules on a node, and build a small one by hand.
- **Evaluate** whether iptables, nftables, or an eBPF data plane fits a node, and which tool owns a rule before you change it.

## Why This Module Matters

**Hypothetical scenario:** An engineer runs a database in a container on an Ubuntu server and publishes its port. The host firewall denies that port. The rule is correct, it is loaded, and it stands in the right order. A colleague connects from another network anyway, and the database answers. The packet counter of the deny rule shows `0`.

The rule is not broken. The packet never came past it. [Docker's documentation](https://docs.docker.com/engine/network/packet-filtering-firewalls/#docker-and-ufw) describes this case for `ufw`, Ubuntu's firewall tool. You will rebuild it in Part 2 of the exercise.

That is the main lesson of this module. "Which rule is wrong?" is the second question. The first one is "Which way did the packet go through the kernel?". The same question explains a container that cannot reach the internet, a Kubernetes Service that times out, and a firewall change that locks you out of a server.

### Your practice network

All examples run in a small network of their own, made of the namespaces from [Module 3.3](../module-3.3-network-namespaces/). Each network namespace has its own firewall, so no command of this lesson changes a rule of your VM. **Run the [setup](#setup-build-the-practice-network) of the exercise now**, and keep that terminal open while you read.

```text
 kd-client                 kd-node                      kd-web1
 192.0.2.10 ---- uplink 192.0.2.1   10.244.1.1 web1 ---- 10.244.1.5
 (the outside)             |                            kd-web2
                           +--------10.244.2.1 web2 ---- 10.244.2.6
```

`kd-node` plays a server or a Kubernetes node: it routes between the outside and two backends. All four run a web server on port 8080 that says who it is. Two short commands save typing: `node COMMAND` runs a command in `kd-node`, and `fetch FROM URL` requests a page from one of the four.

## The Path Comes Before the Rule

**netfilter** is the part of the Linux kernel that lets code look at packets at five fixed points, the *hooks*. **iptables** is a command that puts rules at these hooks. It is not a running service: after the command ends, the kernel applies the rules by itself.

Between the hooks lies the routing decision. The kernel asks: is this packet for me, or do I pass it on? The answer selects the way.

```mermaid
flowchart TD
    Incoming[Packet arrives] --> Pre[PREROUTING<br/>raw, mangle, nat]
    Pre --> Route{Routing decision}

    Route -->|For this host| In[INPUT<br/>mangle, filter, nat]
    In --> Local[Local process]

    Route -->|For another host| Fwd[FORWARD<br/>mangle, filter]
    Fwd --> Post[POSTROUTING<br/>mangle, nat]

    Local -->|Sends a packet| OutChain[OUTPUT<br/>raw, mangle, nat, filter]
    OutChain --> Post

    Post --> Outgoing[Packet leaves]
```

Each box is a **chain**, an ordered list of rules at one hook. The names below it are the **tables** that have a chain there, in the order in which the kernel asks them. That order is [fixed by priorities in the kernel](https://github.com/torvalds/linux/blob/master/include/uapi/linux/netfilter_ipv4.h). You choose the table by what you want to do:

| Table | Use it to | Built-in chains |
|---|---|---|
| `filter` (default) | accept or refuse packets | INPUT, FORWARD, OUTPUT |
| `nat` | rewrite addresses and ports | PREROUTING, INPUT, OUTPUT, POSTROUTING |
| `mangle` | change marks and header fields | all five |
| `raw` | exempt packets from connection tracking, or trace them | PREROUTING, OUTPUT |

A fifth table, `security`, serves systems such as SELinux; you rarely touch it. [`iptables(8)`](https://man7.org/linux/man-pages/man8/iptables.8.html) describes all five.

**Pause and predict:** Three requests go to port 8080. For each one, write down which of the five chains in `kd-node` see it:

1. `kd-client` asks `kd-node` itself.
2. `kd-node` asks `kd-web1`.
3. `kd-web1` asks `kd-web2`.

A rule without a target does nothing but count. So put one into each chain of the `mangle` table, which has all five, and let the kernel answer:

```bash
for chain in PREROUTING INPUT FORWARD OUTPUT POSTROUTING; do
  node iptables -t mangle -A "$chain" -p tcp --dport 8080
done
show_path() {
  node iptables -t mangle -Z
  "$@"
  node iptables-save -c -t mangle | grep 'dport 8080'
}
show_path fetch client http://192.0.2.1:8080/
show_path fetch node http://10.244.1.5:8080/
show_path fetch web1 http://10.244.2.6:8080/
```

<details>
<summary>Check your prediction</summary>

```text
hello from node
[7:449] -A PREROUTING -p tcp -m tcp --dport 8080
[7:449] -A INPUT -p tcp -m tcp --dport 8080
[0:0] -A FORWARD -p tcp -m tcp --dport 8080
[0:0] -A OUTPUT -p tcp -m tcp --dport 8080
[0:0] -A POSTROUTING -p tcp -m tcp --dport 8080
hello from web1
[0:0] -A PREROUTING -p tcp -m tcp --dport 8080
[0:0] -A INPUT -p tcp -m tcp --dport 8080
[0:0] -A FORWARD -p tcp -m tcp --dport 8080
[7:450] -A OUTPUT -p tcp -m tcp --dport 8080
[7:450] -A POSTROUTING -p tcp -m tcp --dport 8080
hello from web2
[6:398] -A PREROUTING -p tcp -m tcp --dport 8080
[0:0] -A INPUT -p tcp -m tcp --dport 8080
[6:398] -A FORWARD -p tcp -m tcp --dport 8080
[0:0] -A OUTPUT -p tcp -m tcp --dport 8080
[6:398] -A POSTROUTING -p tcp -m tcp --dport 8080
```

The first number in the brackets counts packets, the second one bytes. Yours may differ a little.

- **For the host itself:** PREROUTING, INPUT.
- **From the host itself:** OUTPUT, POSTROUTING.
- **Through the host:** PREROUTING, FORWARD, POSTROUTING. INPUT and OUTPUT stay at `0`.

The replies go the other way and have port 8080 as their *source*, so these rules do not count them.
</details>

The third case is the one that surprises people. Traffic between a container or pod and another machine is *forwarded* by the container's host, so a rule in the host's INPUT chain never sees it. If a container cannot reach the internet, INPUT is the wrong place to look.

Two cases look similar and take another path. A connection to a process of the host itself comes through INPUT, also when a container opens it. A connection that the host itself opens goes through OUTPUT, also when its destination is a container or a Service.

These counting rules have done their work. Remove them:

```bash
node iptables -t mangle -F
```

`-F` deletes every rule of the table. That is fine here, because everything in `kd-node` is yours. On a real host it also deletes the rules of Docker, Kubernetes, and everybody else.

## Reading a Rule

```mermaid
flowchart TD
    Command["iptables -t filter -A INPUT -p tcp --dport 22 -j ACCEPT"]

    Table["Table: filter (the default)"]
    Chain["Append to the INPUT chain"]
    Match["Match: TCP to port 22"]
    Target["Target: accept"]

    Command -->|"-t filter"| Table
    Command -->|"-A INPUT"| Chain
    Command -->|"-p tcp --dport 22"| Match
    Command -->|"-j ACCEPT"| Target
```

The kernel reads a chain from the top. If a rule does not match, it tries the next one. If it matches, the target decides:

| Target | What happens | Does the chain go on? |
|---|---|---|
| `ACCEPT` | the packet passes this chain | no |
| `DROP` | the packet disappears without an answer | no |
| `REJECT` | the packet is refused, and the sender gets an error | no |
| `LOG` | the kernel log gets a line | yes |
| `DNAT`, `REDIRECT` | the destination is rewritten | no |
| `SNAT`, `MASQUERADE` | the source is rewritten | no |
| name of your own chain | the kernel continues there, and comes back at its end | yes, after the return |
| `RETURN` | back to the chain that called this one; in a built-in chain, the policy decides | yes, in the calling chain |

If no rule decides, the **policy** of the built-in chain does: `ACCEPT` or `DROP`, set with `-P`. `REJECT` cannot be a policy.

Two consequences matter every day:

- **Order is part of the meaning.** `-A` appends at the end, where a broad `DROP` above may already have decided. `-I INPUT 1` inserts at the top.
- **`ACCEPT` is valid for one table at one hook only.** A packet that `mangle` accepts can still be dropped by `filter`, and a packet accepted in PREROUTING still has to pass FORWARD.

### What the sender sees

`DROP` and `REJECT` both stop a packet, but the client's error message differs, and you will read these messages in many incidents. Watch `kd-client` while the rule changes. `-R INPUT 1` replaces the first rule:

```bash
client nc -zvw 2 192.0.2.1 8080
node iptables -A INPUT -p tcp --dport 8080 -j DROP
client nc -zvw 2 192.0.2.1 8080
node iptables -R INPUT 1 -p tcp --dport 8080 -j REJECT
client nc -zvw 2 192.0.2.1 8080
node iptables -R INPUT 1 -p tcp --dport 8080 -j REJECT --reject-with icmp-host-prohibited
client nc -zvw 2 192.0.2.1 8080
client nc -zvw 2 192.0.2.1 8081
node iptables -D INPUT 1
```

```text
Connection to 192.0.2.1 8080 port [tcp/http-alt] succeeded!
nc: connect to 192.0.2.1 port 8080 (tcp) timed out: Operation now in progress
nc: connect to 192.0.2.1 port 8080 (tcp) failed: Connection refused
nc: connect to 192.0.2.1 port 8080 (tcp) failed: No route to host
nc: connect to 192.0.2.1 port 8081 (tcp) failed: Connection refused
```

| Message | It can mean |
|---|---|
| timed out | a `DROP`, a lost route, a host that is off, or replies that get lost |
| Connection refused | nobody listens on the port, **or** a firewall with `REJECT` |
| No route to host | nobody answers ARP, a router has no route, **or** a firewall with `REJECT --reject-with icmp-host-prohibited` |

The fifth line shows the point: port 8081 has no rule, and no server. Its answer cannot be told apart from the default `REJECT`. The message narrows the search, but only a counter proves that a rule was the cause.

Which one should you use? `REJECT` lets programs fail at once, which helps inside your own network. `DROP` gives a scanner less information and makes it wait, but your colleagues wait as well. Neither is safer as such: the packet is refused in both cases.

## Connection Tracking: the Firewall's Memory

Suppose a server drops everything that arrives, except SSH. Now the server itself downloads a package. The request leaves, but the answer arrives at a random high port and is dropped. Must you open all high ports? No, because the kernel remembers connections. This is **connection tracking**, or conntrack. It gives each packet a state that a rule can match:

| State | The packet |
|---|---|
| `NEW` | starts a connection, or belongs to one without an answer yet |
| `ESTABLISHED` | belongs to a connection that has seen packets in both directions |
| `RELATED` | starts something new that belongs to a known connection, such as an ICMP error |
| `INVALID` | fits no known connection |

So a firewall that remembers needs only two kinds of rules: one for everything already known, and one for each *new* connection that you want:

```text
-A INPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
-A INPUT -p tcp --dport 22 -m conntrack --ctstate NEW -j ACCEPT
-P INPUT DROP
```

The first rule handles most packets, so put it at the top. Do not forget `RELATED`: the ICMP message "fragmentation needed" arrives with this state, and without it large transfers can hang, as the [MTU section of Module 3.3](../module-3.3-network-namespaces/) explains.

The memory is a table with a limit. When it is full, the kernel first tries to remove an entry that is not marked `ASSURED`, such as a connection that is still being set up. If it cannot free an entry, it drops the new packet and can log [`nf_conntrack: table full, dropping packet`](https://github.com/torvalds/linux/blob/v6.8/net/netfilter/nf_conntrack_core.c#L1619-L1627). Established connections usually continue, so this looks like a server that is "sometimes" unreachable. Compare [`nf_conntrack_count` with `nf_conntrack_max`](https://docs.kernel.org/networking/nf_conntrack-sysctl.html).

## NAT: Rewriting Addresses

Filtering decides *whether* a packet passes. NAT decides *where it seems to go* or *where it seems to come from*:

- **DNAT** changes the destination: "Port 80 of this server is really port 8080 of that container."
- **SNAT** changes the source: "This container has a private address, so let it speak with mine."
- **MASQUERADE** is SNAT that takes the current address of the outgoing interface. [The manual](https://man7.org/linux/man-pages/man8/iptables-extensions.8.html) recommends it for addresses that change, and plain SNAT for a fixed one.
- **REDIRECT** is DNAT to the host itself.

**Pause and predict:** Why does DNAT belong into PREROUTING, and SNAT into POSTROUTING? Look at the routing decision in the first diagram.

<details>
<summary>Check your prediction</summary>

DNAT changes the destination, and routing needs the destination. If the rewrite came later, the kernel would already have delivered the packet to the host itself. SNAT needs the outgoing interface, because its address becomes the new source, and that interface is only known after routing.

For packets that the host itself sends there is no PREROUTING, so DNAT works in OUTPUT for them. After a rewrite there, the kernel looks up the route again.
</details>

Three facts explain most NAT puzzles:

1. **Only the first packet of a connection reads the `nat` table.** Conntrack remembers the result, applies it to all later packets, and reverses it for the replies. You never write a rule for the way back. It also means that a `nat` rule usually counts one packet for each new connection. But conntrack keeps a new connection only when its first packet [has passed the last hook](https://github.com/torvalds/linux/blob/v6.8/net/netfilter/nf_conntrack_proto.c#L235-L261). If the packet is dropped before that, the repeated packet reads the table again. So a count of 2 proves neither two connections nor a successful one.
2. **FORWARD sees the rewritten destination.** DNAT happens before it. A filter rule for a published port must therefore name the backend's address and port.
3. **NAT gives no permission.** The packet still needs `net.ipv4.ip_forward=1`, a route, and a FORWARD chain that accepts it.

Now the scenario from the beginning is clear. Publishing a container port creates a DNAT rule. The packet gets a new destination in PREROUTING, is forwarded, and never comes to INPUT, where the deny rule waits. Docker provides the chain [`DOCKER-USER`](https://docs.docker.com/engine/network/firewall-iptables/) in the FORWARD path for your own rules.

## Changing a Firewall Without Locking Yourself Out

Rules take effect at once. On a remote server, one wrong line can end your own session, and then you cannot repair it. Four habits prevent this.

**1. Accept before you refuse.** First the rule for known connections, then the rule for your SSH port, and only then the policy `DROP`. Test with a *second* login while the first one is still open. The first one says nothing about new logins: a rule for known connections may be all that keeps it alive. Look at the counters too, because only they tell you which rule accepted a packet.

**2. Let the machine undo the change.** `iptables-apply`, part of Ubuntu's `iptables` package, loads a rule file and asks whether you can still work. [Without an answer it restores the old rules](https://manpages.ubuntu.com/manpages/noble/en/man8/iptables-apply.8.html). This file would drop everything that arrives, and here nobody answers the question:

```bash
node iptables-save -t filter > "$LAB/old.rules"
sed 's/^:INPUT ACCEPT/:INPUT DROP/' "$LAB/old.rules" > "$LAB/new.rules"
diff "$LAB/old.rules" "$LAB/new.rules"
node iptables-apply -t 3 "$LAB/new.rules" < /dev/null
node iptables -S INPUT
```

```text
3c3
< :INPUT ACCEPT [0:0]
---
> :INPUT DROP [0:0]
Applying new iptables rules from '/var/tmp/kd-nf-lab/new.rules'... done.
Can you establish NEW connections to the machine? (y/N)
Timeout! Something happened (or did not). Better play it safe...
Reverting to old iptables rules... done.
-P INPUT ACCEPT
```

**3. Know who owns the chain.** Docker, kube-proxy, network plugins, and `ufw` create their own chains and write them again when they like. A change by hand in such a chain disappears, or breaks the tool. Change the Service, the policy, or the configuration of the tool instead. Give your own rules your own chain or a comment, so that others can recognize them:

```text
-A INPUT -p tcp --dport 9100 -m comment --comment "metrics, owner: ops" -j ACCEPT
```

**4. Think about the next boot.** Rules live in the kernel and are gone after a restart. On Ubuntu, `ufw` or the package `iptables-persistent` loads them again. Do not save *all* rules of a Docker or Kubernetes host with `iptables-save`: the file would also restore old generated rules, with addresses that no longer exist. `netfilter-persistent save` does exactly that.

Two more traps wait on real machines:

- **Two backends.** On current distributions, `iptables` is usually [`iptables-nft`](https://man7.org/linux/man-pages/man8/xtables-nft.8.html): the old syntax, stored as nftables rules. `iptables-legacy` uses the older kernel interface. Each shows only its own rules, but the kernel applies both. `iptables -V` tells you which one you have, and `iptables-nft` prints a warning if legacy tables exist as well.
- **Two address families.** `iptables` handles IPv4 only. IPv6 has its own rules, and its own command, `ip6tables`. A port that you closed with `iptables` can still be open over IPv6.

These commands only read. You can run them on the VM itself:

```bash
iptables -V
sudo iptables -S
sudo iptables -t nat -S
sudo ip6tables -S
```

`-S` and `iptables-save` print rules as commands, with all details. The better-known `iptables -L` hides the interfaces unless you add `-v`, so a rule for `lo` looks as if it accepted everything.

## Kubernetes: a Service Is a Set of NAT Rules

An ordinary Kubernetes Service has a virtual address, the ClusterIP. ([Headless Services](https://kubernetes.io/docs/concepts/services-networking/service/#headless-services) have none.) On each node, **kube-proxy** watches the Services and their endpoints. In its iptables mode it writes rules that change the destination [from the ClusterIP to the address of one pod](https://kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-iptables). No interface carries the ClusterIP in this mode. The IPVS mode is different: it [binds the address to a dummy interface](https://github.com/kubernetes/kubernetes/blob/v1.35.0/pkg/proxy/ipvs/proxier.go#L1052). The iptables mode uses three levels of chains:

```mermaid
flowchart TD
    Start["Connection to 10.96.0.100:80<br/>(PREROUTING or OUTPUT, table nat)"]
    KubeSvc["KUBE-SERVICES<br/>one rule per Service port: which one is it?"]
    KubeLb["KUBE-SVC-...<br/>one rule per endpoint: which pod?"]
    SepA["KUBE-SEP-...<br/>DNAT to 10.244.1.5:8080"]
    SepB["KUBE-SEP-...<br/>DNAT to 10.244.2.6:8080"]

    Start --> KubeSvc
    KubeSvc -->|"-d 10.96.0.100/32 --dport 80"| KubeLb
    KubeLb -->|"--probability 0.5"| SepA
    KubeLb -->|"the rest"| SepB
```

iptables has no load balancer. kube-proxy builds one from the match `statistic`, which lets a rule match at random with a given probability.

**Pause and predict:** With three endpoints, `KUBE-SVC-...` has three rules. Each pod should receive one third of the connections. Which probabilities do the three rules need? Remember that the second rule only sees what the first one left over.

<details>
<summary>Check your prediction</summary>

The first rule takes 1/3 of all connections. Two thirds are left, and the second rule must take half of them: 0.5. The last rule has no condition and takes the rest. So the probabilities are 0.333, 0.5, and "always". A list with 0.333 three times would send some connections nowhere.
</details>

A **NodePort** adds a second entrance: a port on the node's own address. Since the client comes from outside, kube-proxy must consider how the reply gets back:

```mermaid
flowchart TD
    Start["Connection to node address, port 30080"] --> NP["KUBE-SERVICES, last rule<br/>destination is an address of this node"]
    NP --> Ports["KUBE-NODEPORTS<br/>--dport 30080"]
    Ports --> Ext["KUBE-EXT-..."]
    Ext -->|"externalTrafficPolicy: Cluster"| Mark["KUBE-MARK-MASQ<br/>mark for masquerading"]
    Mark --> Svc["KUBE-SVC-...<br/>any pod of the Service"]
    Ext -->|"externalTrafficPolicy: Local"| Svl["KUBE-SVL-...<br/>only pods on this node"]
```

With the policy `Cluster`, the chosen pod may be on another node. That pod would answer the client directly, from an address that the client never contacted. So the first node puts its own address in as the source, the reply comes back through it, and the pod does not see the client's address. With `Local`, the pod sees the real client, but a node without a pod of the Service cannot serve the connection. The names of the chains come from [kube-proxy's source code](https://github.com/kubernetes/kubernetes/blob/master/pkg/proxy/iptables/proxier.go).

Two more rules help you in an incident:

- **No usable endpoint:** kube-proxy uses the ready endpoints. If there are none, it [falls back to pods that are terminating but still serve](https://github.com/kubernetes/kubernetes/blob/v1.35.0/pkg/proxy/topology.go#L38-L40). If there are none of these either, it writes a `REJECT` into the `filter` table with the comment `has no endpoints`. The client gets "Connection refused" although DNS and the ClusterIP are fine. Look at the readiness of the pods, not at the network.
- **NetworkPolicy is not kube-proxy's job.** [The network plugin enforces it](https://kubernetes.io/docs/concepts/services-networking/network-policies/#prerequisites), with iptables, nftables, or eBPF. For pod traffic, look for the plugin's own chains in the FORWARD path, for example `cali-...` for Calico with iptables.

## Finding the Place Where a Packet Stops

Do not read a long rule set from top to bottom. Turn it into an experiment:

1. **Name the packet:** source, destination, port, IPv4 or IPv6, and the machine that should handle it. For a Service, that is the node where the client pod runs.
2. **Predict its path:** for the host, from the host, or through the host. Is there a DNAT on the way?
3. **Compare counters** around *one* request: `iptables-save -c` before, the request, `iptables-save -c` after, then `diff`.
4. **Find the last counter that moved.** There you saw the packet for the last time. Where it stopped is still a guess: a later rule may simply not match, or another hook may have dropped the packet.
5. **Test the guess.** Put a rule without a target at the next hook and repeat the request, or [trace the packet](#following-a-single-packet).

On a production host, take two snapshots instead of resetting counters with `-Z`: others may need the old numbers. Counters have three traps:

| Observation | Tempting conclusion | What it may really mean |
|---|---|---|
| A `nat` rule counts 1, but megabytes flow | the rule does not work | only the first packet of a connection reads `nat` |
| A `DROP` counter grows | here is the fault | it may be the usual noise from the internet; check with one request of your own |
| No counter moves at all | the packet was lost on the network | wrong node, wrong address family, or another backend, such as `iptables-legacy`, nftables, or eBPF |

Sometimes PREROUTING counts a packet, and neither INPUT nor FORWARD does. First make sure that they would count it: add a rule without a target to INPUT and FORWARD in `mangle`, as in the first experiment. If these rules stay at `0` too, the routing decision is the main suspect, and no rule will show you why. Check three settings: `net.ipv4.ip_forward`, the route to the destination, and [`rp_filter`](https://docs.kernel.org/networking/ip-sysctl.html), which drops packets whose source address does not fit the interface they came in on. For `rp_filter`, the kernel takes the higher value of `all` and the interface: `1` is strict, and Ubuntu's `2` only wants any route back to the source.

### Following a single packet

If counters are not enough, the target `TRACE` in the table `raw` marks a packet, and the kernel reports each rule that this packet meets. Try it on a rule set that you have not read.

<details>
<summary>Rules for the trace: copy them without reading, because they contain the answer</summary>

```bash
node iptables -A INPUT -p tcp --dport 22 -j ACCEPT
node iptables -A INPUT -s 192.0.2.0/24 -p tcp -j DROP
```
</details>

Now a request from `kd-client` to port 8080 of the node times out. Which rule decides, and in which chain? Answer from the trace, before you list any rules:

```bash
node iptables -t raw -A PREROUTING -s 192.0.2.10 -p tcp --dport 8080 -j TRACE
sudo timeout 5 ip netns exec kd-node xtables-monitor --trace > "$LAB/trace.txt" 2>&1 &
MONITOR=$!
sleep 1
client nc -zvw 1 192.0.2.1 8080
wait "$MONITOR"
grep TRACE "$LAB/trace.txt"
```

<details>
<summary>Check your reading</summary>

```text
 TRACE: 2 deebe2c2 raw:PREROUTING:rule:0x2:CONTINUE  -4 -t raw -A PREROUTING -s 192.0.2.10/32 -p tcp -m tcp --dport 8080 -j TRACE
 TRACE: 2 deebe2c2 raw:PREROUTING:policy:ACCEPT
 TRACE: 2 deebe2c2 mangle:PREROUTING:policy:ACCEPT
 TRACE: 2 deebe2c2 mangle:INPUT:policy:ACCEPT
 TRACE: 2 deebe2c2 filter:INPUT:rule:0x6:DROP  -4 -t filter -A INPUT -s 192.0.2.0/24 -p tcp -j DROP
```

Read it from top to bottom: the packet passed `raw` and `mangle`, came to INPUT, and the last line names the rule that ended its journey. The rule for port 22 does not appear, because it did not match. `deebe2c2` identifies the packet, and `0x6` is an internal number, not the position in the chain. If the client tries a second time, the lines repeat. On Ubuntu 26.04 (`iptables` 1.8.11), `xtables-monitor` prints `iptables` where Ubuntu 24.04 prints `-4`.
</details>

Remove the trace rule, and then the rules in INPUT. At this point of the lesson, the chain holds nothing else:

```bash
node iptables -t raw -D PREROUTING -s 192.0.2.10 -p tcp --dport 8080 -j TRACE
node iptables -F INPUT
```

Where the report appears depends on the backend. With `iptables-nft`, the kernel sends it to `xtables-monitor`. [With `iptables-legacy`, it goes to a logging backend, usually the kernel log](https://man7.org/linux/man-pages/man8/iptables-extensions.8.html). There, a trace of all traffic to a busy port floods the log. In both cases, match one client and one port, make one request, and delete the rule.

## Choosing a Data Plane

The iptables mode has a cost that grows with the cluster. [`KUBE-SERVICES` has one rule for each Service address and port](https://kubernetes.io/blog/2025/02/28/nftables-kube-proxy/), and the first packet of a connection tries them one after the other. nftables asks one question instead, "Which entry of this map fits?", and the answer takes about the same time for ten Services or ten thousand. Updates get cheaper as well.

> **Snapshot, as of December 2026. Check the [kube-proxy documentation](https://kubernetes.io/docs/reference/networking/virtual-ips/) for your version.**

| Data plane | How it finds a Service | State in Kubernetes | Choose it when |
|---|---|---|---|
| kube-proxy, `iptables` | one rule after the other | the default on Linux; a later version will change this | the cluster works well and your tools expect it |
| kube-proxy, `nftables` | lookup in a map | [stable since 1.33](https://kubernetes.io/blog/2025/04/23/kubernetes-v1-33-release/), needs kernel 5.13 or later | you build a new cluster, or first packets and rule updates are slow |
| kube-proxy, `ipvs` | hash table | deprecated since 1.35, off by default from 1.40, removed in 1.43 | never for new clusters; plan the way out |
| eBPF, for example [Cilium](https://docs.cilium.io/en/stable/network/kubernetes/kubeproxy-free/) | lookup in an eBPF map | a network plugin replaces kube-proxy | you also want its policies and visibility, and the team learns its tools |

Do not decide by the number of Services alone. The Kubernetes documentation says that the faster packet handling of nftables only becomes noticeable [with tens of thousands of Services](https://kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-nftables). Measure instead: kube-proxy's metric `kubeproxy_sync_proxy_rules_duration_seconds` shows how long updates take. Include the people as well. After the change, `iptables-save` no longer shows the Services, and everybody on call must know what replaces it. The nftables mode also differs in details. For example, it opens NodePorts only on the node's primary addresses by default, and it does not add exceptions to your host firewall.

## Patterns and Anti-Patterns

| Pattern | Why it works |
|---|---|
| Decide the path first, then read rules | It reduces hundreds of rules to one or two chains |
| Accept `ESTABLISHED,RELATED` first | Replies pass without open high ports, and most packets need one rule only |
| Own chain or comment for each purpose | You can count, find, and remove your rules without touching others |
| Compare the Service in the API with the rules on the node | You see whether the intent is wrong or its implementation |

| Anti-pattern | What goes wrong | Better |
|---|---|---|
| Append an "emergency accept" with `-A` | An earlier `DROP` still wins | List with `--line-numbers`, then insert at the right place |
| `iptables -F` over SSH | With the policy `DROP`, only the rules that let you in are gone | `iptables-apply`, and a console as a second way in |
| Edit a `KUBE-` or `DOCKER` chain by hand | The owner writes it again | Change the Service, the port mapping, or `DOCKER-USER` |
| Block a published container port in INPUT | The packet is forwarded and never comes there | Filter in the FORWARD path |

## Decision Framework

```mermaid
flowchart TD
    Symptom[A connection fails] --> Direction{Who should receive the packet?}
    Direction -->|A process on this host| Input[filter INPUT]
    Direction -->|Another machine, through this host| Forward[ip_forward, then filter FORWARD]
    Direction -->|Another machine, sent by this host| Output[filter OUTPUT]
    Direction -->|A Service or published port| PreNat["From outside: nat PREROUTING, then filter FORWARD,<br/>or INPUT if a process on this host is the backend.<br/>From this host: nat OUTPUT, then filter OUTPUT"]
    Direction -->|The internet, from a private address| PostNat[filter FORWARD,<br/>then nat POSTROUTING]
    Input --> Counters[Compare counters around one request]
    Forward --> Counters
    Output --> Counters
    PreNat --> Counters
    PostNat --> Counters
    Counters --> Owner{Who owns the chain?}
    Owner -->|You| Change[Change it, with a way back]
    Owner -->|Docker, Kubernetes, a plugin| Intent[Change the object or the configuration]
```

| Situation | First place to look | Then |
|---|---|---|
| New SSH logins fail, old sessions work | `filter` INPUT: is the rule for `NEW` missing or too low? | console access before any change |
| A pod cannot reach the internet | `ip_forward`, `filter` FORWARD | `nat` POSTROUTING: does the source range fit? |
| A ClusterIP times out | the Service's rules on the *client's* node | FORWARD and the network plugin's policy |
| A ClusterIP refuses at once | endpoints: `kubectl get endpointslice -l kubernetes.io/service-name=NAME` | the `REJECT` rule `has no endpoints` |
| A NodePort answers on one node only | `externalTrafficPolicy: Local` | on which nodes the pods run |

## Did You Know?

- An idle TCP connection stays in the conntrack table for [five days by default](https://docs.kernel.org/networking/nf_conntrack-sysctl.html) (432000 seconds). Clients that vanish without closing their connections can therefore fill the table long after they are gone.
- Docker [sets the policy of FORWARD to `DROP`](https://docs.docker.com/engine/network/packet-filtering-firewalls/#docker-on-a-router) when it enables IP forwarding itself. A machine that routed for others, a VM host for example, can stop doing so after you install Docker.
- kube-proxy asks for a probability of one third, and `iptables-save` prints `0.33333333349`. The kernel stores the value in [steps of 1/2147483648](https://man7.org/linux/man-pages/man8/iptables-extensions.8.html), so you see the nearest step.

## Common Mistakes

| Mistake | Why it happens | How to fix it |
|---|---|---|
| Accept only `NEW` packets for a port | The first packet passes, the rest does not | Also accept `ESTABLISHED,RELATED` |
| Name the published port in FORWARD | DNAT has already replaced it | Name the backend's port, or match `--ctorigdstport` |
| Add MASQUERADE and expect internet access | NAT gives no permission | Check `ip_forward` and FORWARD as well |
| Test a new rule with an old connection | Conntrack knows it, so it skips `nat` and the `NEW` rules | Open a new connection for each test |
| Read "Connection refused" as "no firewall" | `REJECT` sends the same error | Look at the counter |
| Test only IPv4 | `ip6tables` has separate rules | Test each address family that the host uses |
| Leave a `TRACE` or `LOG` rule behind | It worked, and nobody remembered it | Delete it in the same session |

## Quiz

Write down your answer, and the command that would prove it, before you open the solution.

<details>
<summary>1. A server resolves DNS names, but every HTTPS download hangs. Which counters in INPUT and OUTPUT would distinguish blocked replies from a blocked outbound request? What do you conclude if neither chain drops anything?</summary>

Make one request and compare the counters before and after it.

- **Blocked request:** a `DROP` rule or the policy `DROP` in OUTPUT grows. INPUT counts nothing for this connection, because no reply can come.
- **Blocked replies:** OUTPUT accepts the packets to port 443, and in INPUT a `DROP` rule or the policy `DROP` grows. DNS can still work, for example because of a rule of its own.
- **Neither:** OUTPUT accepts the request, and INPUT sees no reply at all. Then look outside these two chains: at the route, at another firewall, or at the other server.

For blocked replies, accept `ESTABLISHED,RELATED` in INPUT. Do not open the high ports, and do not accept everything *from* port 443: the sender chooses its source port, so both would admit new connections from outside. The rule for `ESTABLISHED` does not open anything new. It admits later packets of every known connection, those that others opened to this server included.

</details>

<details>
<summary>2. The public ports 80 and 8088 of a host both lead to the same container on port 8080. How do you block only port 8088, and how do you prove that port 80 still works?</summary>

Both kinds of packets look the same in FORWARD: DNAT has already given them the container's address and port 8080. A rule with `--dport 8080` blocks both, one with `--dport 8088` blocks neither. Only conntrack still knows the port that the client asked for:

`iptables -I FORWARD 1 -p tcp -m conntrack --ctorigdstport 8088 -j DROP`

For the proof, open a new connection to each port. Port 8088 must time out while the counter of the rule grows. Port 80 must answer while the counter stands still. On a Docker host, the rule belongs into `DOCKER-USER`.

</details>

<details>
<summary>3. A container cannot reach the internet, and the counter of the <code>MASQUERADE</code> rule stays at <code>0</code>. Which two counters distinguish a forwarding failure from a source range that does not fit?</summary>

The counters of FORWARD, and the policy counter of POSTROUTING in the table `nat`. Watch both during one new request:

- **Forwarding failure:** a `DROP` rule or the policy `DROP` in FORWARD grows, and POSTROUTING counts nothing. The `0` of the NAT rule is a consequence, not the cause. Repair FORWARD first.
- **Range does not fit:** the rule in FORWARD that accepts new connections grows. In POSTROUTING, the packet passes the `MASQUERADE` rule without a match, and the policy counts it. Compare `-s`, and also `-o`, with the real packet.

If neither counter moves, the packet did not come as far as FORWARD. Check `ip_forward` and the routes.

</details>

<details>
<summary>4. A Service has four ready endpoints. How do the probabilities in its <code>KUBE-SVC-...</code> chain look, and what happens to a connection that is already open when you add a fifth pod?</summary>

0.25, 0.333, 0.5, and a last rule without a condition. Each rule takes its share of what the rules above it left over. The open connection does not move: only its first packet read the `nat` table, and conntrack keeps the chosen pod until the connection ends. That is also why one long-lived connection puts all its load on one pod.

</details>

<details>
<summary>5. Two nodes serve the same ClusterIP. On one of them, <code>iptables-save | grep KUBE-SVC</code> prints rules, on the other one nothing. What evidence distinguishes a different proxy mode from a different iptables backend?</summary>

Ask kube-proxy on the silent node for its mode: `curl http://localhost:10249/proxyMode`.

- **It says `nftables`:** the mode differs. `nft list tables` shows a table `kube-proxy`, and neither iptables backend needs a `KUBE-SVC` chain.
- **It says `iptables`:** the rules must be somewhere on this node. Search for the ClusterIP itself in `iptables-legacy-save` and in `iptables-nft-save`. If only one of them knows it, and your `iptables-save` does not, you have asked the wrong backend. Then follow the jump of its rule: with [`internalTrafficPolicy: Local`](https://kubernetes.io/docs/concepts/services-networking/service-traffic-policy/), it leads to a `KUBE-SVL-...` chain, and no `KUBE-SVC` is needed for this address. Only if neither backend names the ClusterIP have you found a real fault: even a Service without endpoints has a rule that stops its connections.
- **Nobody answers:** perhaps there is no kube-proxy, because an eBPF network plugin replaces it. Look at the pods in `kube-system`.

That the Service works on both nodes decides nothing: each of these data planes can serve it.

</details>

<details>
<summary>6. A cluster has 300 Services. Somebody proposes to move it to IPVS "because hash tables are faster". What do you recommend?</summary>

Not IPVS: it is deprecated since Kubernetes 1.35 and will be removed, so the move would have to be done twice. With 300 Services, the lookup time is probably not a problem at all. Measure the duration of the rule updates and the time that new connections take. If one of them hurts, test the `nftables` mode on some nodes. Check the kernel version, tools that read iptables rules, NodePorts on secondary addresses, and the host firewall first.

</details>

<details>
<summary>7. After a firewall change, a second SSH login to a remote server times out, while the first session survives. Which counter changes distinguish a missing rule for <code>NEW</code> from a rule that an earlier <code>DROP</code> shadows?</summary>

Try one more login from your own address, and compare INPUT before and after it.

- **Missing rule:** no rule matches the attempt, and the policy `DROP` grows. If the rule for `ESTABLISHED` grows as well, that is your first session, not the attempt.
- **Shadowed rule:** the rule for new SSH connections is there, but its counter stands still. A `DROP` above it grows instead.
- **Neither:** if the rule for `NEW` does count, INPUT has let the login in. Look for the fault behind it, for example in the replies or in `sshd`.

The surviving shell does not help with this question. Its packets may be accepted by the rule for `ESTABLISHED`, or by a rule for port 22 without a state; again, only the counters tell. Keep it open: with it you can insert the missing rule above the `DROP`. Then prove the repair with a new login.

</details>

## Hands-On Exercise

You are responsible for `kd-node`. You protect it, publish a backend, give the backends a way out, build a Service by hand, and then find four faults. Work in one terminal on a disposable Ubuntu 24.04 VM.

All rules live in the namespace `kd-node`. The firewall, the forwarding setting, and the interfaces of the VM itself stay as they are, so you cannot lock yourself out. If a step fails or you lose the terminal, run the [clean-up](#part-6-clean-up) and start again.

### Setup: Build the practice network

```bash
sudo apt-get update && sudo apt-get install -y conntrack curl iproute2 iptables iputils-ping netcat-openbsd python3
LAB=/var/tmp/kd-nf-lab
in_use=$(ls -d "$LAB" /run/netns/kd-{client,node,web1,web2} 2>/dev/null || true)
if [ -n "$in_use" ]; then
  echo "STOP, already in use:" $in_use
else
  mkdir "$LAB" && echo "Ready: $LAB"
fi
```

If `STOP` names `/var/tmp/kd-nf-lab`, an earlier run of this lab is still there: run the clean-up. If it names only namespaces, they are not yours. Use another machine.

The next block creates the four namespaces and connects them, as you did in Module 3.3. It also writes the short commands `client`, `node`, `web1`, `web2`, and `fetch` into a file:

```bash
cat > "$LAB/env" <<'EOF'
LAB=/var/tmp/kd-nf-lab
client() { sudo ip netns exec kd-client "$@"; }
node() { sudo ip netns exec kd-node "$@"; }
web1() { sudo ip netns exec kd-web1 "$@"; }
web2() { sudo ip netns exec kd-web2 "$@"; }
fetch() { sudo ip netns exec "kd-$1" curl -sS --noproxy '*' -m 2 "$2"; }
EOF
. "$LAB/env"

join() { # name, its address, address of kd-node, device in kd-node
  sudo ip netns add "kd-$1"
  sudo ip link add eth0 netns "kd-$1" type veth peer name "$4" netns kd-node
  sudo ip -n "kd-$1" addr add "$2/24" dev eth0
  sudo ip -n "kd-$1" link set lo up
  sudo ip -n "kd-$1" link set eth0 up
  sudo ip -n kd-node addr add "$3/24" dev "$4"
  sudo ip -n kd-node link set "$4" up
}
sudo ip netns add kd-node
sudo ip -n kd-node link set lo up
join client 192.0.2.10 192.0.2.1 uplink
join web1 10.244.1.5 10.244.1.1 web1
join web2 10.244.2.6 10.244.2.1 web2
sudo ip -n kd-node route add default via 192.0.2.10
sudo ip -n kd-web1 route add default via 10.244.1.1
sudo ip -n kd-web2 route add default via 10.244.2.1
node sysctl -w net.ipv4.ip_forward=1
```

`kd-client` plays a machine on the internet. Inspect its routes when you need to explain a reply. Now start the web servers:

```bash
for name in client node web1 web2; do
  mkdir "$LAB/$name"
  echo "hello from $name" > "$LAB/$name/index.html"
  sudo ip netns exec "kd-$name" python3 -m http.server 8080 --directory "$LAB/$name" > "$LAB/$name.log" 2>&1 &
done
for address in 192.0.2.10 192.0.2.1 10.244.1.5 10.244.2.6; do
  node curl -s --noproxy '*' --retry 20 --retry-delay 1 --retry-connrefused "http://$address:8080/"
done
```

You see four greetings. If you open a new terminal later, load the short commands with `. /var/tmp/kd-nf-lab/env`.

If you came here from the beginning of the lesson, [go back](#the-path-comes-before-the-rule) now and continue there.

### Part 1: Protect the node

Write an INPUT policy for `kd-node` that does the following:

1. `kd-client` may open connections to TCP port 8080, and may send `ping`.
2. `kd-node` may connect to others and gets their answers.
3. Loopback traffic is free.
4. Everything else that arrives for the node is dropped.

Think about the order before you type. The section on [connection tracking](#connection-tracking-the-firewalls-memory) has the pattern.

<details>
<summary>Hint</summary>

You need four rules and a policy. If you match the source, the client is `-s 192.0.2.10`. A `ping` is `-p icmp --icmp-type echo-request`.
</details>

<details>
<summary>Solution</summary>

```bash
node iptables -A INPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
node iptables -A INPUT -i lo -j ACCEPT
node iptables -A INPUT -s 192.0.2.10 -p tcp --dport 8080 -m conntrack --ctstate NEW -j ACCEPT
node iptables -A INPUT -s 192.0.2.10 -p icmp --icmp-type echo-request -j ACCEPT
node iptables -P INPUT DROP
```
</details>

Check it. The first three commands must succeed, and the last one must time out:

```bash
fetch client http://192.0.2.1:8080/
client ping -c 1 192.0.2.1
fetch node http://10.244.1.5:8080/
fetch web1 http://10.244.1.1:8080/
```

**Predict, then try:** You delete the rule for `ESTABLISHED,RELATED`. Which of the two requests below still works?

```bash
node iptables -D INPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
fetch client http://192.0.2.1:8080/
fetch node http://10.244.1.5:8080/
node iptables -I INPUT 1 -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
```

<details>
<summary>What happened</summary>

Neither. From `node`, the first packet leaves, but the answer of `kd-web1` is dropped at INPUT. From `client`, the first packet matches the rule for `NEW` and is accepted. The next one belongs to an established connection, and now no rule accepts it. The last command puts the rule back at the top.
</details>

### Part 2: Publish a backend

Port 80 of the node should lead to `kd-web1`, port 8080. The node forwards nothing unless a rule allows it. A colleague has written the rules for it.

<details>
<summary>The colleague's rules: copy them without reading, because they contain a fault</summary>

```bash
node iptables -P FORWARD DROP
node iptables -A FORWARD -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
node iptables -A FORWARD -d 10.244.1.5 -p tcp --dport 80 -m conntrack --ctstate NEW -j ACCEPT
node iptables -t nat -A PREROUTING -d 192.0.2.1 -p tcp --dport 80 -j DNAT --to-destination 10.244.1.5:8080
```
</details>

The public request times out:

```bash
fetch client http://192.0.2.1/
```

Before you look at any rule, write down which destination address and port the packet should have when it arrives at FORWARD. Then compare the counters of NAT and filter. Where did the packet stop, which rule is wrong, and what must it say?

```bash
node iptables -t nat -L PREROUTING -nv
node iptables -L FORWARD -nv
```

<details>
<summary>Solution</summary>

```text
Chain PREROUTING (policy ACCEPT 0 packets, 0 bytes)
 pkts bytes target     prot opt in     out     source               destination
    2   120 DNAT       6    --  *      *       0.0.0.0/0            192.0.2.1            tcp dpt:80 to:10.244.1.5:8080
Chain FORWARD (policy DROP 2 packets, 120 bytes)
 pkts bytes target     prot opt in     out     source               destination
    0     0 ACCEPT     0    --  *      *       0.0.0.0/0            0.0.0.0/0            ctstate RELATED,ESTABLISHED
    0     0 ACCEPT     6    --  *      *       0.0.0.0/0            10.244.1.5           tcp dpt:80 ctstate NEW
```

(`6` in the column `prot` is TCP.) You see two packets, but only one connection attempt: the client repeated its first packet. Both were dropped before conntrack kept the connection, so both read the `nat` table.

The DNAT rule has matched, so the packets came with the right public address and port. In FORWARD, both rules show `0`, and the policy has dropped the packets. The second rule waits for port 80, but DNAT has already changed the destination to port 8080. Replace the second rule:

```bash
node iptables -R FORWARD 2 -d 10.244.1.5 -p tcp --dport 8080 -m conntrack --ctstate NEW -j ACCEPT
fetch client http://192.0.2.1/
node conntrack -L -p tcp --orig-port-dst 80
```

```text
tcp      6 119 TIME_WAIT src=192.0.2.10 dst=192.0.2.1 sport=48118 dport=80 src=10.244.1.5 dst=192.0.2.10 sport=8080 dport=48118 [ASSURED] mark=0 use=1
```

The entry in the conntrack table contains both views. The first pair of addresses is what the client sent. The second pair is the reply that the kernel expects, from the backend. With this entry it translates all later packets.
</details>

Now add an explicit rule against port 80 at the end of INPUT:

```bash
node iptables -A INPUT -p tcp --dport 80 -j DROP
fetch client http://192.0.2.1/
```

The client still gets a page. There are two explanations: an earlier rule in INPUT accepts the packet, or the packet does not come to INPUT at all. Which pair of counters would distinguish them? Plan the test before you open the next block.

<details>
<summary>One way to test it</summary>

A rule without a target at the top of INPUT counts every packet to port 80 that arrives there. Take a snapshot of all counters before and after one request:

```bash
node iptables -I INPUT 1 -p tcp --dport 80
node iptables-save -c -t filter > "$LAB/before"
fetch client http://192.0.2.1/
node iptables-save -c -t filter | diff "$LAB/before" -
node iptables -D INPUT 1
node iptables -D INPUT -p tcp --dport 80 -j DROP
```

`diff` prints only what changed. If an earlier rule in INPUT accepted the packet, the counting rule would appear, and the `DROP` would not. Here neither appears, but the rule for `NEW` in FORWARD does. So the packet bypasses INPUT: this is the scenario from the beginning of the lesson. To close the port, you must work in FORWARD.
</details>

### Part 3: Give the backends a way out

`kd-web1` wants to reach `kd-client`, which stands for the internet:

```bash
fetch web1 http://192.0.2.10:8080/
```

It times out. Find the first place where the packet does not go on, repair it, and test again. If the request still fails, trace the reply separately.

<details>
<summary>Hint</summary>

`sudo ip -n kd-client route get 10.244.1.5` shows what `kd-client` does with an answer to `kd-web1`.
</details>

<details>
<summary>Solution</summary>

First, FORWARD must accept new connections from the backends:

```bash
node iptables -A FORWARD -s 10.244.0.0/16 -m conntrack --ctstate NEW -j ACCEPT
fetch web1 http://192.0.2.10:8080/
```

This still times out. The packet now reaches `kd-client`, but `kd-client` has no route to `10.244.1.5`. A server on the internet has none either. So the node must put its own address in:

```bash
node iptables -t nat -A POSTROUTING -s 10.244.0.0/16 -o uplink -j MASQUERADE
fetch web1 http://192.0.2.10:8080/
```
</details>

The web servers write down who asked them. Compare the two logs:

```bash
tail -n 1 "$LAB/client.log"
grep '192.0.2' "$LAB/web1.log" | tail -n 1
```

`kd-client` saw `192.0.2.1`, the node: MASQUERADE has hidden the backend. `kd-web1` saw `192.0.2.10`, the real client of Part 2, because DNAT leaves the source alone.

### Part 4: Build a Service by hand

Now you do kube-proxy's work. The Service has the address `10.96.0.100`, port 80, and two endpoints. No interface has this address. The chains have the same structure as in the [diagram above](#kubernetes-a-service-is-a-set-of-nat-rules):

```bash
for chain in MY-SERVICES MY-SVC MY-SEP-1 MY-SEP-2; do node iptables -t nat -N "$chain"; done
node iptables -t nat -A PREROUTING -j MY-SERVICES
node iptables -t nat -A OUTPUT -j MY-SERVICES
node iptables -t nat -A MY-SERVICES -d 10.96.0.100 -p tcp --dport 80 -j MY-SVC
node iptables -t nat -A MY-SVC -m statistic --mode random --probability 0.5 -j MY-SEP-1
node iptables -t nat -A MY-SVC -j MY-SEP-2
node iptables -t nat -A MY-SEP-1 -p tcp -j DNAT --to-destination 10.244.1.5:8080
node iptables -t nat -A MY-SEP-2 -p tcp -j DNAT --to-destination 10.244.2.6:8080
```

**Predict:** You send 20 requests. What do the counters of the two rules in `MY-SVC` add up to: 20, or the number of all packets?

```bash
for i in $(seq 20); do fetch node http://10.96.0.100/; done | sort | uniq -c
node iptables -t nat -L MY-SVC -nv
```

The counters add up to 20, one for each connection. The distribution is random: 13 to 7 is normal, and it only evens out with many connections.

So far, the node itself was the client. A pod is a client more often. Send the same request from `kd-web1`, which is also an endpoint of the Service:

```bash
for i in $(seq 10); do fetch web1 http://10.96.0.100/ 2>&1; done | cut -c1-40 | sort | uniq -c
```

About half of the requests time out. Which ones? Look at the answers that do arrive, and explain what happens to the others.

<details>
<summary>Hint</summary>

No answer says `hello from web1`. What is the source address of a packet from `kd-web1` after the DNAT to `10.244.1.5`, and what is its destination?
</details>

<details>
<summary>Solution</summary>

If the Service chooses `kd-web1` itself, the packet comes back to it with its own address as the source. A host does not accept a packet from outside that claims to come from itself, so the kernel drops it in the routing decision, before INPUT. This is called the *hairpin* case. The node must change the source for these connections:

```bash
node iptables -t nat -A POSTROUTING -s 10.244.1.5 -d 10.244.1.5 -j MASQUERADE
node iptables -t nat -A POSTROUTING -s 10.244.2.6 -d 10.244.2.6 -j MASQUERADE
node conntrack -F
for i in $(seq 10); do fetch web1 http://10.96.0.100/ 2>&1; done | cut -c1-40 | sort | uniq -c
```

`conntrack -F` makes the node forget its old connections. Each request that hung has left an entry that keeps the old translation for up to [120 seconds](https://docs.kernel.org/networking/nf_conntrack-sysctl.html). A new request that happens to get the same source port would hang as well, although the rules are now right.

Now all ten requests succeed. kube-proxy solves it in each endpoint's chain: if the source is the endpoint itself, the packet gets a mark, and marked packets are masqueraded.
</details>

#### Optional: compare it with a real node

This block needs Docker, `kind`, and `kubectl`. It creates a throwaway cluster with kube-proxy in iptables mode. A `kind` node is a container, so the rules are not on your VM but in the container `kd-nf-control-plane`. The access data goes into the lab's directory, and your own kubeconfig stays as it is. The first two lines note which Docker daemon gets the cluster, so that the clean-up deletes the right one:

```bash
DAEMON=$(docker info --format '{{.ID}}')
[ -z "$DAEMON" ] || kind get clusters 2>/dev/null | grep -qx kd-nf || echo "DAEMON=$DAEMON" > "$LAB/cluster"
kind create cluster --name kd-nf --kubeconfig "$LAB/kubeconfig" --wait 120s --config - <<'EOF'
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
networking:
  kubeProxyMode: iptables
EOF
cluster() { kubectl --kubeconfig "$LAB/kubeconfig" "$@"; }
cluster create deployment web --replicas=3 --image=registry.k8s.io/e2e-test-images/agnhost:2.53 -- /agnhost netexec --http-port=8080
cluster rollout status deployment/web --timeout=120s
cluster expose deployment web --type=NodePort --port=80 --target-port=8080
sleep 3
docker exec kd-nf-control-plane curl -s http://localhost:10249/proxyMode; echo
docker exec kd-nf-control-plane iptables-save -t nat | grep default/web
```

```text
iptables
...
-A KUBE-NODEPORTS -p tcp -m comment --comment "default/web" -m tcp --dport 32422 -j KUBE-EXT-LOLE4ISW44XBNF3G
-A KUBE-SEP-5ORQWIE3QG6L2KWO -s 10.244.0.5/32 -m comment --comment "default/web" -j KUBE-MARK-MASQ
-A KUBE-SEP-5ORQWIE3QG6L2KWO -p tcp -m comment --comment "default/web" -m tcp -j DNAT --to-destination 10.244.0.5:8080
...
-A KUBE-SERVICES -d 10.96.94.12/32 -p tcp -m comment --comment "default/web cluster IP" -m tcp --dport 80 -j KUBE-SVC-LOLE4ISW44XBNF3G
...
-A KUBE-SVC-LOLE4ISW44XBNF3G -m comment --comment "default/web -> 10.244.0.5:8080" -m statistic --mode random --probability 0.33333333349 -j KUBE-SEP-5ORQWIE3QG6L2KWO
-A KUBE-SVC-LOLE4ISW44XBNF3G -m comment --comment "default/web -> 10.244.0.6:8080" -m statistic --mode random --probability 0.50000000000 -j KUBE-SEP-GXIHJEETW6REKY4G
-A KUBE-SVC-LOLE4ISW44XBNF3G -m comment --comment "default/web -> 10.244.0.7:8080" -j KUBE-SEP-XDHX275YCRSJH7TB
```

The output here is shortened, and your names and addresses differ. `iptables-save` sorts the chains by name, not by the way of the packet. Find your own chains in it: which line is `MY-SERVICES`, which ones are `MY-SVC`, and where is the hairpin rule? Then take the endpoints away:

```bash
cluster scale deployment/web --replicas=0
cluster wait --for=delete pod -l app=web --timeout=120s
sleep 3
docker exec kd-nf-control-plane iptables-save -t filter | grep default/web
```

```text
-A KUBE-EXTERNAL-SERVICES -p tcp -m comment --comment "default/web has no endpoints" -m addrtype --dst-type LOCAL -m tcp --dport 32422 -j REJECT --reject-with icmp-port-unreachable
-A KUBE-SERVICES -d 10.96.94.12/32 -p tcp -m comment --comment "default/web has no endpoints" -m tcp --dport 80 -j REJECT --reject-with icmp-port-unreachable
```

The first rule covers the NodePort, the second one the ClusterIP. Leave the cluster alone from here on; the clean-up deletes it.

### Part 5: Find four faults

The first block loads a known good rule set with everything that you have built. It also writes a check:

```bash
cat > "$LAB/good.rules" <<'EOF'
*filter
:INPUT DROP [0:0]
:FORWARD DROP [0:0]
:OUTPUT ACCEPT [0:0]
-A INPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
-A INPUT -i lo -j ACCEPT
-A INPUT -s 192.0.2.10 -p tcp --dport 8080 -m conntrack --ctstate NEW -j ACCEPT
-A INPUT -s 192.0.2.10 -p icmp --icmp-type echo-request -j ACCEPT
-A FORWARD -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
-A FORWARD -d 10.244.1.5 -p tcp --dport 8080 -m conntrack --ctstate NEW -j ACCEPT
-A FORWARD -s 10.244.0.0/16 -m conntrack --ctstate NEW -j ACCEPT
COMMIT
*nat
:PREROUTING ACCEPT [0:0]
:INPUT ACCEPT [0:0]
:OUTPUT ACCEPT [0:0]
:POSTROUTING ACCEPT [0:0]
:MY-SERVICES - [0:0]
:MY-SVC - [0:0]
:MY-SEP-1 - [0:0]
:MY-SEP-2 - [0:0]
-A PREROUTING -d 192.0.2.1 -p tcp --dport 80 -j DNAT --to-destination 10.244.1.5:8080
-A PREROUTING -j MY-SERVICES
-A OUTPUT -j MY-SERVICES
-A POSTROUTING -s 10.244.0.0/16 -o uplink -j MASQUERADE
-A POSTROUTING -s 10.244.1.5 -d 10.244.1.5 -j MASQUERADE
-A POSTROUTING -s 10.244.2.6 -d 10.244.2.6 -j MASQUERADE
-A MY-SERVICES -d 10.96.0.100 -p tcp --dport 80 -j MY-SVC
-A MY-SVC -m statistic --mode random --probability 0.5 -j MY-SEP-1
-A MY-SVC -j MY-SEP-2
-A MY-SEP-1 -p tcp -j DNAT --to-destination 10.244.1.5:8080
-A MY-SEP-2 -p tcp -j DNAT --to-destination 10.244.2.6:8080
COMMIT
EOF
cat > "$LAB/check" <<'EOF'
#!/usr/bin/env bash
probe() {
  local label=$1 from=$2 url=$3 i
  for i in $(seq "${4:-1}"); do
    ip netns exec "kd-$from" curl -s --noproxy '*' -m 1 -o /dev/null "$url" || { echo "$label FAILED"; return; }
  done
  echo "$label ok"
}
probe "client -> node, port 8080   " client http://192.0.2.1:8080/
probe "client -> node, port 80     " client http://192.0.2.1/
probe "node   -> web1              " node http://10.244.1.5:8080/
probe "web1   -> client            " web1 http://192.0.2.10:8080/
probe "web1   -> Service, 10 times " web1 http://10.96.0.100/ 10
EOF
node iptables-restore < "$LAB/good.rules"
sudo bash "$LAB/check"
```

All five lines end with `ok`. The next block writes a script that breaks one thing at a time.

<details>
<summary>Fault script: copy it without reading, because reading it spoils the exercise</summary>

```bash
cat > "$LAB/break-next" <<'EOF'
#!/usr/bin/env bash
cd "$(dirname "$0")" || exit 1
[ -e order ] || shuf -e a b c d > order
fault=$(head -n 1 order)
[ -n "$fault" ] || { echo "No fault left."; exit 0; }
sed -i 1d order
n() { ip netns exec kd-node "$@"; }
case $fault in
  a) n iptables -I INPUT 2 -s 192.0.2.0/24 -p tcp -j DROP ;;
  b) n iptables -R FORWARD 1 -m conntrack --ctstate RELATED -j ACCEPT ;;
  c) n iptables -t nat -R POSTROUTING 1 -s 10.224.0.0/16 -o uplink -j MASQUERADE ;;
  d) n sysctl -qw net.ipv4.ip_forward=0 ;;
esac
echo "Something broke. $(wc -l < order) more to come."
EOF
```
</details>

Now break something, and check again:

```bash
sudo bash "$LAB/break-next"
sudo bash "$LAB/check"
```

For each fault, write down two things before you repair it: at which point of the path the packet stops, and which counter or setting proves it. Then repair it with one command, and run the check until all five lines are `ok`. Repeat the block above until no fault is left. Do not load the good rules again: finding the place is the exercise. Two of the four faults look the same in the check, so the check alone is not enough.

<details>
<summary>Hint 1: where to start</summary>

Which probes fail, and what do their paths have in common? Which probes with a similar path still work?
</details>

<details>
<summary>Hint 2: how to see the last counter that moved</summary>

`node iptables-save -c > "$LAB/before"`, then one failing request, then `node iptables-save -c | diff "$LAB/before" -`. If no rule and no policy in `filter` counts the packet, it did not come that far.
</details>

<details>
<summary>Solutions, in the order of the script and not of your run</summary>

| Evidence | Fault | Repair |
|---|---|---|
| Only `client -> node, port 8080` fails. In INPUT, rule 2 is a `DROP`, and its counter grows with each request. | A broad `DROP` stands above the narrow `ACCEPT` | `node iptables -D INPUT 2` |
| Everything that goes *through* the node fails, and everything to and from the node works. In FORWARD, a rule for `NEW` counts, and so does the policy `DROP`. | The first packet passes, but its answer does not: rule 1 accepts only `RELATED` | `node iptables -R FORWARD 1 -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT` |
| Only `web1 -> client` fails. FORWARD accepts the packet, but the first rule in POSTROUTING does not count. | The rule names `10.224.0.0/16` instead of `10.244.0.0/16`, so the packet leaves with its private source address | `node iptables -t nat -R POSTROUTING 1 -s 10.244.0.0/16 -o uplink -j MASQUERADE` |
| Everything that goes *through* the node fails, as with the second fault. But FORWARD counts nothing, neither in a rule nor in its policy. | `net.ipv4.ip_forward` is `0`, so the routing decision throws the packet away | `node sysctl -w net.ipv4.ip_forward=1` |
</details>

### Part 6: Clean up

This block works in a new terminal too, and you can run it twice. Without the lab's directory it removes nothing, and it deletes the `kind` cluster only if the lab has created it:

```bash
if [ -d /var/tmp/kd-nf-lab ]; then
  for ns in kd-client kd-web1 kd-web2 kd-node; do
    if [ -e "/run/netns/$ns" ]; then
      sudo ip netns pids "$ns" | xargs -r sudo kill
      sudo ip netns delete "$ns"
    fi
  done
  if [ -e /var/tmp/kd-nf-lab/cluster ]; then
    . /var/tmp/kd-nf-lab/cluster
    if [ "$(docker info --format '{{.ID}}' 2>/dev/null)" != "$DAEMON" ]; then
      echo "STOP: the cluster kd-nf runs on another Docker daemon. Switch back to it, then repeat this block."
    else
      kind delete cluster --name kd-nf --kubeconfig /var/tmp/kd-nf-lab/kubeconfig && rm /var/tmp/kd-nf-lab/cluster
    fi
  fi
  [ -e /var/tmp/kd-nf-lab/cluster ] || sudo rm -rf /var/tmp/kd-nf-lab
fi
ip netns list | grep -E 'kd-(client|node|web1|web2)' || echo "no lab namespaces"
```

The last line says `no lab namespaces`. The rules, the forwarding setting, and the network devices were part of the namespaces and disappeared with them. The installed packages stay.

### Success criteria

- [ ] I predicted the chains for the three paths, and the counters agreed or showed me why not.
- [ ] `kd-node` serves `kd-client`, gets answers to its own requests, and drops the rest.
- [ ] The published port works, and I can explain why a `DROP` in INPUT does not close it.
- [ ] `kd-web1` reaches the outside, and I know which address the outside saw.
- [ ] My hand-made Service answers all requests from `kd-web1`, the hairpin case included.
- [ ] For each of the four faults, I named the place and the proof before I opened the solutions.
- [ ] The clean-up reports that no namespace of the lab is left.
- [ ] *(Optional)* I found the three levels of chains and the `has no endpoints` rule on a real node.

**Go further:** Limit the published port to one source address, so that `kd-client` gets in and all others do not. Decide first whether the rule belongs into INPUT or FORWARD, and whether the source address has already changed when the packet comes there.

## Next Module

[Security](../../../security/) moves from packets to processes: kernel hardening, AppArmor, SELinux, and seccomp.

## Sources

- [iptables(8)](https://man7.org/linux/man-pages/man8/iptables.8.html)
- [iptables-extensions(8): matches and targets](https://man7.org/linux/man-pages/man8/iptables-extensions.8.html)
- [xtables-nft(8): iptables on nftables](https://man7.org/linux/man-pages/man8/xtables-nft.8.html)
- [xtables-monitor(8)](https://man7.org/linux/man-pages/man8/xtables-monitor.8.html)
- [iptables-apply(8), Ubuntu 24.04](https://manpages.ubuntu.com/manpages/noble/en/man8/iptables-apply.8.html)
- [Hook priorities, Linux source](https://github.com/torvalds/linux/blob/master/include/uapi/linux/netfilter_ipv4.h)
- [Connection tracking settings, Linux kernel documentation](https://docs.kernel.org/networking/nf_conntrack-sysctl.html)
- [Connection tracking core, Linux source](https://github.com/torvalds/linux/blob/master/net/netfilter/nf_conntrack_core.c)
- [Connection tracking hooks, Linux source](https://github.com/torvalds/linux/blob/v6.8/net/netfilter/nf_conntrack_proto.c)
- [IP settings, Linux kernel documentation](https://docs.kernel.org/networking/ip-sysctl.html)
- [Docker: packet filtering and firewalls](https://docs.docker.com/engine/network/packet-filtering-firewalls/)
- [Docker with iptables](https://docs.docker.com/engine/network/firewall-iptables/)
- [Kubernetes: virtual IPs and Service proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/)
- [kube-proxy's iptables mode, Kubernetes source](https://github.com/kubernetes/kubernetes/blob/master/pkg/proxy/iptables/proxier.go)
- [Kubernetes: headless Services](https://kubernetes.io/docs/concepts/services-networking/service/#headless-services)
- [Kubernetes: conditions of an EndpointSlice](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)
- [How kube-proxy selects endpoints, Kubernetes source](https://github.com/kubernetes/kubernetes/blob/v1.35.0/pkg/proxy/topology.go)
- [kube-proxy's IPVS mode, Kubernetes source](https://github.com/kubernetes/kubernetes/blob/v1.35.0/pkg/proxy/ipvs/proxier.go)
- [Kubernetes blog: nftables mode for kube-proxy](https://kubernetes.io/blog/2025/02/28/nftables-kube-proxy/)
- [Kubernetes: network policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/)
- [Cilium: Kubernetes without kube-proxy](https://docs.cilium.io/en/stable/network/kubernetes/kubeproxy-free/)
