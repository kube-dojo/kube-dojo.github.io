---
title: "Module 0.5: Everyday Networking Tools"
slug: linux/foundations/everyday-use/module-0.5-networking-tools
citations_verified: true
revision_pending: false
sidebar:
  order: 6
lab:
  id: "linux-0.5-networking-tools"
  url: "https://killercoda.com/kubedojo/scenario/linux-0.5-networking-tools"
  duration: "45 min"
  difficulty: "intermediate"
  environment: "ubuntu"
---
> **Complexity**: `[QUICK]`
>
> **Time to Complete**: 70–100 minutes (long-form read + hands-on exercise)
>
> **Prerequisites**: See [Prerequisites](#prerequisites) below

## Prerequisites

You should be comfortable in a shell, read command output carefully, and use `sudo` only when a command needs it. The module builds on two earlier ones, because a network symptom often ends at a process, a service unit, a log line or a permission on the local host:

- [Module 0.2: Environment & Permissions](../module-0.2-environment-permissions/)
- [Module 0.4: Services & Logs Demystified](../module-0.4-services-logs/)

You need no Kubernetes cluster. One section near the end shows how the same tools apply to a cluster node, and it is marked as optional.

> **To run the examples:** use a Linux machine that you may experiment on. The commands were checked on Ubuntu 24.04. Install the tools first:
>
> ```bash
> sudo apt update && sudo apt install -y iputils-ping iputils-tracepath traceroute curl bind9-dnsutils iptables nftables ufw
> ```
>
> The examples use public names such as `example.com`. Addresses, times and hop counts will differ on your network, and some networks block ICMP. The exercise at the end brings its own private network, so its results do not depend on yours.

## Learning Outcomes

After this module, you will be able to:

- **Diagnose** reachability and path problems with `ping`, `traceroute` and `tracepath`, and say what each result does not prove.
- **Debug** HTTP and API failures with `curl`: refused, timed out, untrusted certificate, missing client certificate, or an HTTP error.
- **Inspect** listening sockets with `ss` and decide whether a remote client can reach them.
- **Evaluate** DNS evidence from `getent`, `dig` and `resolvectl`, including which resolver answered and how long an old answer may live.
- **Implement** a narrow, reversible firewall change, and inspect `ufw`, `iptables` and `nft` without destroying rules that others manage.

## Why This Module Matters

Network failures rarely arrive with a label that says "DNS" or "firewall". They arrive as a deployment that rolled out cleanly but now times out, a webhook that works from a laptop but not from a server, or a database that is running but unreachable. Every theory is tempting, because the network sits between the symptom and the system you can see. What helps is not knowing every flag. It is knowing which command can prove the next layer of the path.

Guessing is expensive, because network fixes often change shared paths. A firewall flush can cut your own SSH session, expose a service, or erase rules that Kubernetes or Docker manage. A cache flush can hide the evidence that explained the failure. The safe order is always the same: observe without changing anything, compare the local and the remote viewpoint, and then make the smallest reversible change to the layer that the evidence points to.

This module treats the everyday tools as one investigation instead of a list of commands. Each tool answers one narrow question, and the skill is to know which question you just answered.

## The Tool Stack as a Layered Investigation

Think of the investigation as a ladder. At the bottom is local context: your address, the route the kernel selected, and the resolver your system uses. Above it is reachability, where `ping` and the path tools give early evidence. Then comes naming, because a healthy path to the wrong address is still a failure. At the top are the transport and the application protocol, where TCP, TLS and HTTP finally tell you how the service behaved.

```mermaid
flowchart TD
    Symptom["User symptom or alert"]
    Local["Local host context<br/>ip addr, ip route, resolver state"]
    Reach["Reachability and path<br/>ping, traceroute, tracepath"]
    DNS["Name resolution<br/>getent, dig, host, resolvectl"]
    Socket["Local sockets<br/>ss, service logs"]
    App["Application protocol<br/>curl, HTTP headers, TLS"]
    Policy["Host policy<br/>ufw, iptables, nft"]
    K8s["Kubernetes layer<br/>Pod, Service, CoreDNS, NetworkPolicy"]

    Symptom --> Local
    Local --> Reach
    Reach --> DNS
    DNS --> Socket
    Socket --> App
    App --> Policy
    Policy --> K8s
    DNS --> App
    Reach --> Policy
```

The order is a default, not a law. If the alert says "certificate verify failed", start with `curl -v`. If the symptom is a generic timeout, climb the ladder, because it moves from cheap and harmless observations toward more specific work.

Two mistakes skip rungs. One is to treat a timeout as proof that the application is broken. The other is to treat a working ping as proof that DNS, TLS and the firewall are fine. Write the claim next to the command, and keep it as narrow as the command:

| Command | What a good result proves | What it does not prove |
| :--- | :--- | :--- |
| `ping -c 4 8.8.8.8` | ICMP echo travels to this address and back | DNS, any TCP port, any application |
| `getent ahosts example.com` | This host can turn the name into addresses | That the address is the right one |
| `sudo ss -ltnp` | The kernel holds these listening sockets | That a remote client may reach them |
| `curl -v https://example.com/` | Name, TCP, TLS and HTTP worked from here, now | The same from another host |

Narrow claims also make good handoffs. "The network is down" forces the next person to repeat your work. "From node-a, the resolver 10.0.0.53 returns the old address, and the authoritative server returns the new one" gives them the next move.

## Reachability and Path with `ping`, `traceroute`, and `tracepath`

`ping` sends ICMP Echo Request messages and waits for Echo Reply messages. ([RFC 792](https://www.rfc-editor.org/rfc/rfc792)) Compare a bare address with a name, because the two commands look alike and test different layers:

```bash
# An address: no DNS involved. -n also keeps reverse lookups out of the output
ping -n -c 4 8.8.8.8

# A name: needs DNS first
ping -c 4 example.com
```

Read the result as a measurement. `packet loss` tells you how many replies are missing. The round-trip time covers both directions plus the work at the far end, so it cannot tell you which direction is slow. The exit status is useful in scripts: 0 if replies came back, 1 if none did, and 2 for other errors, such as a name that does not resolve. ([ping(8)](https://man7.org/linux/man-pages/man8/ping.8.html))

A failed ping does not prove that the target is down. Many firewalls and cloud networks discard ICMP and still pass application traffic. Test the real port before you call a host unreachable.

**Pause and predict:** on one host, `ping -c 4 8.8.8.8` succeeds, but `ping -c 4 example.com` fails before it sends a single packet. Which layer do you suspect first, and why does the working probe not clear that layer?

<details><summary>Check your prediction</summary>

Suspect name resolution. The second command never got an address, so it had nowhere to send a packet. The first command did not use DNS at all, so it says nothing about it. Collect the next evidence with `getent ahosts` and `dig`, not with more pings.
</details>

`traceroute` and `tracepath` ask where the packets travel. Every IP packet carries a time-to-live value (TTL), which each router reduces. At zero, the router discards the packet and may report that with an ICMP "time exceeded" message. ([RFC 791](https://www.rfc-editor.org/rfc/rfc791), [RFC 792](https://www.rfc-editor.org/rfc/rfc792)) Both tools send probes with a TTL of 1, 2, 3 and so on, and collect the routers that answer.

```bash
# UDP probes, no root needed
traceroute example.com

# TCP probes to port 443: closer to real HTTPS traffic, but needs root
sudo traceroute -T -p 443 example.com

# No root needed; also reports the path MTU
tracepath example.com
```

The MTU is the largest packet a link carries. If a packet is too large for a link and must not be split, the router discards it and reports that with another ICMP message. ([RFC 1191](https://www.rfc-editor.org/rfc/rfc1191)) If a firewall discards that message as well, small requests work and large responses hang. Tunnels, VPNs and container networks add headers and leave less room, so they are where you meet this. `tracepath` shows the value as `pmtu`.

Read a path as a whole. One slow hop or one row of `* * *` is weak evidence: routers are expected to be able to limit the rate at which they send ICMP errors, and they forward your real traffic all the same. ([RFC 1812, section 4.3.2.8](https://www.rfc-editor.org/rfc/rfc1812#section-4.3.2.8)) A delay that begins at one hop and stays in every later hop is strong evidence.

**Pause and predict:** a traceroute shows `* * *` at hop 3, but hops 4 to 8 reply and the last one is the destination. Is hop 3 where your traffic dies? What evidence would make that claim stronger?

<details><summary>Check your prediction</summary>

No. Every later hop answered, and those probes and their replies had to pass hop 3 or its neighbors. Hop 3 just does not report to you. Stronger evidence would be loss or delay that begins at hop 3 and continues to the end, the same finding from a second place, or real traffic that fails while the path stops there.
</details>

The next diagram turns the ladder into decisions. Use it when all you know is "it times out".

```mermaid
flowchart TD
    Start["Timeout or slow network symptom"]
    NameOK{"Does the name resolve<br/>to the right address?"}
    Port{"What does curl -v say<br/>about the port?"}
    Path{"Does path probing<br/>reach the destination?"}
    Local{"Is the service listening<br/>on that address?"}
    Policy{"Does a rule on the server<br/>drop or reject the flow?"}
    DNSFix["Compare getent, dig<br/>and the authoritative server"]
    RouteFix["Check route, VPN, gateway,<br/>cloud ACL, upstream path"]
    AppFix["Read HTTP status, headers,<br/>service log, backend health"]
    TLSFix["Check name, issuer, dates,<br/>client certificate"]
    BindFix["Fix bind address,<br/>service config or listener"]
    FirewallFix["Change only<br/>the matching rule"]

    Start --> NameOK
    NameOK -- "No" --> DNSFix
    NameOK -- "Yes" --> Port
    Port -- "HTTP status" --> AppFix
    Port -- "TLS error" --> TLSFix
    Port -- "Refused" --> Local
    Port -- "Timeout" --> Path
    Path -- "No" --> RouteFix
    Path -- "Yes" --> Policy
    Local -- "No" --> BindFix
    Local -- "Yes" --> Policy
    Policy -- "Yes" --> FirewallFix
    Policy -- "No" --> RouteFix
```

## HTTP and API Debugging with `curl`

The path is only half of the story. `curl` shows what happened above it: which address it tried, whether TCP connected, whether TLS was accepted, and what the server answered. A user may report all of these as "the API is down", but they need different repairs.

```bash
# The whole conversation
curl -v https://example.com/

# Response headers and body
curl -i https://example.com/

# Headers only: this sends a HEAD request, not a GET
curl -I https://example.com/

# The first answer is a redirect; -L follows it to the end
curl -sSI http://kubernetes.io/
curl -sSIL http://kubernetes.io/
```

In the `-v` output, look at the first character. Lines with `*` are notes from curl, lines with `>` are what the client sent, and lines with `<` are what the server answered. ([curl(1)](https://curl.se/docs/manpage.html#-v)) Read from the top and stop at the first line that is not as you expect.

HEAD should return the same headers as GET without the body. ([RFC 9110, section 9.3.2](https://www.rfc-editor.org/rfc/rfc9110#section-9.3.2)) Not every application implements it well. If `-I` and a real client disagree, trust the GET request.

When there is no HTTP answer, the kind of failure is the clue. Limit the time, so that a dead endpoint cannot hold you up:

```bash
# Nothing should listen on port 9 of your own machine
curl -v http://127.0.0.1:9/

# An address reserved for documentation: nobody answers
curl -v --connect-timeout 3 http://192.0.2.1/
```

@@CURLFAIL@@

This table is the center of the module. The exit codes come from the [curl manual](https://curl.se/docs/manpage.html):

| curl reports | Exit code | What happened | Ask next |
| :--- | :--- | :--- | :--- |
| `Could not resolve host` | 6 | There was no address to connect to | `getent ahosts`, then `dig` |
| `Connection refused` (in `-v`) | 7 | Something answered "no" at once: usually no listener on that address and port, sometimes a firewall rule that rejects | Right address? Then `ss` on the server, then its firewall |
| `No route to host` (in `-v`) | 7 | A router or your own kernel reported that the host cannot be reached | `ip route get`, then the address itself |
| A timeout | 28 | Nobody answered: dropped packets, a lost route, or a host that is off | Path tools, then firewall counters |
| `SSL certificate problem` | 60 | A server answered, but curl does not accept its identity | Name, issuer, dates |
| An HTTP status such as 503 | 0 | HTTP works, and a server or a proxy in front of it made a decision | Response headers, service log, backend |

Look at the last row again: curl exits with 0 on a 503, because the transfer itself worked. A script that checks only the exit code misses the failure. Add `--fail`, or `--fail-with-body` if you want to keep the error text.

**Pause and predict:** your transcript shows a completed TLS handshake for `api.example.com` and then `< HTTP/2 503`. Which layer do you inspect next, and why would another ping add nothing?

<details><summary>Check your prediction</summary>

Inspect the application or the load balancer in front of it. A status line can arrive only after the name, TCP and TLS worked. A 503 means that the server is currently unable to handle the request, for example because of overload or maintenance. ([RFC 9110, section 15.6.4](https://www.rfc-editor.org/rfc/rfc9110#section-15.6.4)) Read the response headers to learn who answered, then look at backend health and the service log. A ping would test again what the 503 already proved.
</details>

To test one particular server behind a shared name, keep the name in the URL and pin the address. This is how you check a new load balancer before you change DNS:

```bash
IP=$(dig +short example.com A | head -1)
curl -sS -o /dev/null -w '%{http_code} from %{remote_ip}\n' \
  --resolve "example.com:443:$IP" https://example.com/
```

Do not use `https://<address>/` with `-H 'Host: example.com'` for this. The header changes only the HTTP request. The TLS handshake happens earlier and uses the address from the URL, so you may get the wrong certificate or none.

### TLS: Who Trusts Whom?

A TLS error means that a server was reached. curl then checks two things: the certificate carries the name from the URL, and a trusted authority signed it. ([curl(1), `--insecure`](https://curl.se/docs/manpage.html#-k)) An expired certificate or a wrong name is therefore not a routing problem. An unknown issuer often means that the service uses a private authority, which you name with `--cacert`.

With mutual TLS (mTLS), the server checks the client as well. The client shows a certificate with `--cert` and proves with `--key` that it owns it. If it shows none, the server may break off with the alert `certificate required`. ([RFC 8446, section 4.4.2.4](https://www.rfc-editor.org/rfc/rfc8446#section-4.4.2.4)) You will run this request in the exercise. Here, read only its shape:

```text
curl -v --cacert ca.crt --cert client.crt --key client.key https://api.internal.example/health
```

`-k` switches the check of the server off. That can be one step in a controlled test, but never the repair: it hides an expired certificate, a wrong server and an attacker in the middle equally well. Private keys do not belong in tickets or chats.

The same care applies to downloads. `curl -fL -o tool.tar.gz <url>` fails on an HTTP error instead of saving the error page as your file. Compare the checksum that the publisher provides before you run anything.

## Local Listening Sockets with `ss`

"Refused" sends you to the server. A process can run, look healthy in its log, and still be unreachable, because it listens on another port or only on the loopback interface. `systemctl status` tells you whether the unit is active. `ss` tells you what the kernel accepts connections for.

```bash
# TCP listeners: numeric, with process names (sudo shows those of other users)
sudo ss -ltnp

# UDP sockets
sudo ss -lunp

# One port only; replace 22 with the port you expect
sudo ss -ltnp 'sport = :22'
```

Read the column `Local Address:Port` first:

| Local address | Who can connect |
| :--- | :--- |
| `127.0.0.1:5432` or `[::1]:5432` | Only processes on this host |
| `192.0.2.10:8080` | Clients that connect to exactly this address |
| `0.0.0.0:8080` | IPv4 clients on any address of the host |
| `*:8080` | IPv4 and IPv6 clients on any address of the host |
| `[::]:8080` | IPv6 clients on any address of the host |

All of these are still subject to routing and firewall rules. Then read the process: an old instance may hold the port while the new one crashes.

**Pause and predict:** `sudo ss -ltnp` shows `127.0.0.1:5432` for PostgreSQL, and a worker on another host cannot connect. Will the worker see a refusal or a timeout? Can more retries help?

<details><summary>Check your prediction</summary>

A refusal, if no firewall is in the way. The worker connects to the address of the server's network card, and on that address nothing listens on port 5432, so the server's kernel answers with a TCP reset. Retries cannot help. Addresses that begin with 127 never leave a host, so this listener is out of reach for every other machine. ([RFC 1122, section 3.2.1.3](https://www.rfc-editor.org/rfc/rfc1122)) The repair is the listen address in the database configuration, followed by a look at who may then connect, and a fresh `ss`.
</details>

`ss` also shows the client side. `ss -tan state syn-sent` lists connections that wait for the first answer, which fits a timeout. `ss -tan state established` lists those that got through.

Older runbooks use `netstat -tulpn`. Its own manual calls the program mostly obsolete and names `ss` as the replacement. ([netstat(8)](https://man7.org/linux/man-pages/man8/netstat.8.html)) The options `-tulpn` work in `ss` too.

## DNS Investigation with `getent`, `dig`, and systemd-resolved

Before you connect to anything, the name has to become the right address. Two tools answer two different questions:

- `getent ahosts` asks what an ordinary program gets. It calls `getaddrinfo()`, which follows `/etc/nsswitch.conf` and therefore also reads `/etc/hosts`. ([getent(1)](https://man7.org/linux/man-pages/man1/getent.1.html))
- `dig` asks a DNS server, and never looks into `/etc/hosts`.

If the two disagree, that is evidence and not noise.

```bash
# What applications get
getent ahosts example.com

# What DNS says, with all details
dig example.com

# Only the addresses, IPv4 and IPv6
dig +short example.com A
dig +short example.com AAAA
```

You will also meet `getent hosts`. It uses an older lookup function and shows only IPv6 addresses when a name has both kinds, so it can hide the IPv4 address that your application uses.

In the full `dig` output, read four things: the `status` (`NOERROR`, or `NXDOMAIN` for a name that does not exist), the answer with its TTL, and at the end `SERVER`, which names who answered. Then ask somebody else on purpose:

```bash
# A public resolver instead of your own
dig @8.8.8.8 example.com

# The authoritative server of the zone: find its name, then ask it directly
NS=$(dig +short example.com NS | head -1)
dig @"$NS" example.com A +norecurse

# Follow the delegation from the root servers downward
dig +trace example.com

# A short, readable form
host example.com
```

The TTL makes DNS a matter of time. It says how long a resolver may keep the record before it asks again. ([RFC 1035, section 3.2.1](https://www.rfc-editor.org/rfc/rfc1035#section-3.2.1)) A resolver that returns the old address with 2400 seconds left is correct, and so is another one that already has the new address. A DNS change is therefore never instant, and your notes must say which server answered and what TTL was left.

**Pause and predict:** `getent ahosts app.internal.example` returns a private address, but `dig @8.8.8.8 app.internal.example` returns nothing. Is the local answer wrong? What do you write down before you change anything?

<details><summary>Check your prediction</summary>

Not necessarily. Many companies answer internal names only inside their network, which is called split-horizon DNS. A public resolver then has nothing to say about them. The difference proves that two sources answer differently, not that one of them is broken. Write down who answered, which address, and the TTL. Then ask which answer the failing application is supposed to get.
</details>

On many distributions, Ubuntu among them, `systemd-resolved` sits between programs and the DNS servers. `/etc/resolv.conf` then names only the local address `127.0.0.53`, and the real servers can differ per network interface or domain. ([systemd-resolved(8)](https://www.freedesktop.org/software/systemd/man/latest/systemd-resolved.service.html)) So do not stop at `/etc/resolv.conf`:

```bash
# The servers and domains in use, per interface
resolvectl status

# A lookup through systemd-resolved; it also names the interface
resolvectl query example.com
```

`sudo resolvectl flush-caches` empties the local cache. Before you use it, record the old answer and its TTL. A flush can make your own test pass while it destroys the explanation, and it changes nothing for other clients or for resolvers further away.

## Local Firewall Inspection with `ufw`, `iptables`, and `nft`

If the name is right, the path works and the service listens on the right address, a rule may stand between them. Here the posture changes, because a firewall command alters the system you are trying to understand. Look first, change one narrow rule at most, and never flush "to see if it helps".

All three tools end in the same place, the packet filter of the Linux kernel:

```text
 ufw       allow/deny in plain words ----+
 iptables  chains and rules -------------+--> kernel packet filter (netfilter)
 nft       tables, chains, sets, maps ---+
```

Ask which of them manages the host, and use that one for changes. A rule that you add behind its back can disappear at the next reload.

```bash
# ufw: is it active, what are the defaults, which rules exist?
sudo ufw status verbose
sudo ufw status numbered

# iptables: which backend, which rules, which counters?
sudo iptables -V
sudo iptables -S
sudo iptables -L -n -v --line-numbers
sudo iptables -t nat -L -n -v --line-numbers

# nft: everything that uses nftables, whoever wrote it
sudo nft list ruleset
```

`ufw` is common on Ubuntu. `Status: inactive` means that ufw filters nothing; other rules may still exist. `sudo ufw show raw` prints the complete firewall instead of only the part that ufw manages. ([ufw(8)](https://manpages.ubuntu.com/manpages/noble/man8/ufw.8.html))

`iptables -V` prints `(nf_tables)` or `(legacy)`. With `nf_tables`, the command is a front end to nftables, so you see the same rules in `nft list ruleset`. ([xtables-nft(8)](https://man7.org/linux/man-pages/man8/xtables-nft.8.html)) That output is not a second firewall.

The packet counters in `iptables -L -v` are the best evidence you can get without a change. Note the number, reproduce the failure, and look again. A DROP rule whose counter grows with every attempt is your suspect. A counter that stands still means that the packet matched another rule, or never arrived.

DROP and REJECT look different from outside. DROP discards the packet in silence, so the client waits for its timeout. REJECT sends an error back, by default ICMP "port unreachable", and the client fails at once. ([iptables-extensions(8)](https://man7.org/linux/man-pages/man8/iptables-extensions.8.html)) For a TCP client on Linux that looks like "refused", the same as a missing listener. You will see both in the exercise.

If you must test with a change, use a lab host, or a change window with a second way in. Insert one rule for one source, protocol and port. Test once. Delete exactly that rule.

## Putting It Together: A Structured First Pass

Start with the symptom in observable terms: who fails, from where, to which name and port, and since when. Then test from the place that fails. A success on your laptop does not clear a server in another network, because its routes, resolver and firewall are different.

```bash
TARGET=example.com

ip -brief addr
ip route get 8.8.8.8
getent ahosts "$TARGET"
dig "$TARGET"
curl -v --connect-timeout 3 --max-time 10 "https://$TARGET/"
```

These commands change nothing. Together they tell you which of the six rows of the curl table you are in. Only then choose the next tool:

| You know | Next evidence | Stop when |
| :--- | :--- | :--- |
| The name gives no address, or a surprising one | `getent ahosts` against `dig`, then against the authoritative server | You can name the source of the wrong answer |
| Refused | `ss -ltnp` on the server, then REJECT rules | You see the listener, or its absence |
| Timeout | `tracepath`, `sudo traceroute -T -p <port>`, counters on the server | You know the last place the packet reached |
| Certificate error | `curl -v`: subject, issuer, dates | You can say which check failed |
| HTTP status | Headers, service log, backend | The owner of the service can take over |

Record what is ruled out as well. "The client times out, the service listens on `0.0.0.0:8443`, and no counter moves" tells the network team that the packet probably never reached the host. And write the way back next to every change: the delete command for a rule, the old answer for a flushed cache, the old address for a changed listener.

### Handing the Problem Over

Often your job ends with a good handoff. Name the source host, the destination name, address and port, the time, the output, and the reason why the next team owns the failing layer. Compare these two notes:

- "DNS still points to the old place."
- "At 13:10 UTC, `dig app.example.com A @10.0.0.53` returned `192.0.2.20` with TTL 2400. The authoritative server returned `192.0.2.30` with TTL 300."

The second note lets the DNS team begin with the cache of one resolver instead of repeating your commands. Also list what you changed. "Tried a firewall change" leaves the next shift with a modified system and no way back.

## Kubernetes Touch-Points

> **Optional:** this section needs a running cluster, for example one created with [`kind`](https://kind.sigs.k8s.io/). Without one, read it as a map. The exercise does not use it.

A Kubernetes node is still a Linux host, and a Pod is still a set of Linux processes with a network namespace. The ladder stays the same, and each rung gets a Kubernetes object:

| Linux question | Kubernetes counterpart | First look |
| :--- | :--- | :--- |
| Which resolver answers? | CoreDNS for Pods, usually another resolver for the node | A lookup from inside a Pod |
| Is anything listening? | Ready Pods behind the Service | `kubectl get endpointslices` |
| Which rules forward or block? | kube-proxy rules, NetworkPolicy | `kubectl get networkpolicy`, then rules on the node |

```bash
kubectl get svc,endpointslices -n default
kubectl get pods -n kube-system -l k8s-app=kube-dns -o wide

# A lookup from a temporary Pod
kubectl run dns-check --rm -i --image=busybox:1.36 --restart=Never \
  -- nslookup kubernetes.default.svc.cluster.local
```

**Names.** A Pod asks the cluster DNS by default, and CoreDNS forwards external names to another resolver. The node itself usually does not use the cluster DNS, so a cluster name that fails on the node is no fault. ([DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/), [Debugging DNS Resolution](https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/)) Test from where the failure is. The probe uses the full name because the `nslookup` in this small image does not complete short names such as `kubernetes.default` reliably.

**Services.** If a Service has no ready endpoints, look at its selector, the Pod labels and the readiness of the Pods, not at the network. ([Debug Services](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/)) If the endpoints are fine but a node cannot reach the Service address, look at kube-proxy. On Linux it writes its rules with iptables or nftables, or with IPVS, a mode that is deprecated since v1.35. ([Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/)) Some network plugins replace kube-proxy altogether.

This is why a flush on a node is so destructive. The rules that make Services work look unfamiliar, belong to a controller, and vanish together with everything else, while every manifest still looks correct.

## Did You Know?

- **A closed port answers faster than a protected one.** A refusal takes one round trip. A dropped packet costs the client its whole timeout.
- **`ping` and `traceroute` share a mechanism.** Both depend on ICMP, `ping` on echo replies and `traceroute` on "time exceeded". A firewall that discards all ICMP blinds both, and breaks path MTU discovery as well.
- **The addresses in this module are reserved for examples.** `192.0.2.0/24`, `198.51.100.0/24` and `203.0.113.0/24` are set aside for documentation, so a copied command cannot hit a real host. ([RFC 5737](https://www.rfc-editor.org/rfc/rfc5737))

## Common Mistakes

| Mistake | Why it happens | Better |
|:---|:---|:---|
| Calling a host down because ping fails | Many networks discard ICMP and pass application traffic | Test the real port with `curl` or `sudo traceroute -T -p <port>` |
| Restarting a service because its client times out | A timeout looks like a hanging application | A refusal or a timeout is decided before the application sees anything; check the listener and the counters first |
| Trusting `dig` alone | It never reads `/etc/hosts` | Compare with `getent ahosts` |
| Flushing a DNS cache at once | It often makes your own test pass | Record server, address and TTL first; other caches keep the old answer anyway |
| Leaving `curl -k` in a script | It made the error go away | Use `--cacert`, or repair the certificate |
| Checking only the exit code of `curl` | A 503 also exits with 0 | Add `--fail` |
| Running `iptables -F` to test a theory | It is short, and it seems reversible | Read the counters; delete one rule by repeating it exactly |

## Quiz

Decide on your own answer before you open one.

<details><summary>1. A monitoring host pings a new server every minute and reports it as down. Users work with the web application on it without any problem. What is wrong with the check, and what would you replace it with?</summary>

The check tests ICMP, and users need HTTPS. Something on the path discards ICMP, which is a common policy and no fault. Replace the ping with a bounded request to the real endpoint, for example `curl --fail --max-time 10`, from the same monitoring host. It covers the name, the port, the certificate and the HTTP status. You can keep the ping as extra information, but it must not decide whether the server is up.
</details>

<details><summary>2. Small API calls to a partner work through a new VPN. Every download of a larger report starts and then hangs. <code>ping</code> to the partner shows no loss. Which evidence do you collect, and what do you suspect?</summary>

Suspect the path MTU. The VPN adds headers, so large packets no longer fit, and somebody discards the ICMP message that should tell the sender. A standard ping is small and passes. Run `tracepath` to the partner and compare `pmtu` with the MTU of your interface. Repeat it from the other side if you can, because the large packets travel toward you. Then bring that evidence to the owner of the VPN or the firewall, instead of raising timeouts in the application.
</details>

<details><summary>3. After a server moved, one application host still connects to the old address. On that host, <code>dig</code> returns the new address, with every resolver you ask. A colleague suggests waiting for the TTL. Do you agree?</summary>

No. DNS is already correct everywhere, so no TTL is running that could help. The application does not have to use DNS alone. Compare with `getent ahosts` on the same host. If it returns the old address, look for a line in `/etc/hosts`. If it returns the new one, the application itself holds the old address, for example in its configuration or in a connection that is still open, which `ss -tan state established` shows.
</details>

<details><summary>4. A service listens on <code>0.0.0.0:9000</code>. From the server itself, a request to the server's own network address works. From a client in the same network, <code>curl</code> fails with "Connection refused" at once. What do you check next, and why is this not a routing problem?</summary>

Check the firewall of the server for a REJECT rule, and its counter. The listener accepts any address, so a missing listener does not explain the refusal. An immediate refusal is an answer, so something was reached; a lost route would end in silence or in "No route to host". Also confirm that the client connects to the same address, because a stale name may send it to another machine that really has no such listener.
</details>

<details><summary>5. <code>curl</code> to an internal API fails with <code>SSL certificate problem: unable to get local issuer certificate</code>. A script "fixes" it with <code>-k</code>. Later, requests fail with <code>certificate required</code>. Explain both messages and give the proper repair.</summary>

The first message is about the server's identity: the client does not know the authority that signed the certificate. `-k` skipped that check, so the script would now also talk to an impostor. The second message is about the client's identity: the server wants mutual TLS and got no certificate. `-k` cannot help with that. The repair is `--cacert` with the internal authority, plus `--cert` and `--key` with the client's own certificate, and no `-k`.
</details>

<details><summary>6. Clients of one server time out. On the server, <code>ufw status</code> says <code>inactive</code>, and a colleague concludes that no firewall is involved. How do you test that conclusion without changing anything?</summary>

`inactive` speaks only for ufw. List the rules directly with `sudo iptables -L -n -v --line-numbers` and `sudo nft list ruleset`, and note the counters. Reproduce one timeout and look again. A DROP rule whose counter grew is the cause. If no counter moved, the packets probably do not reach this host, and you continue with `sudo traceroute -T -p <port>` from the client, or with the firewall of the cloud network.
</details>

<details><summary>7. During an incident on a Kubernetes node, someone wants to run <code>iptables -F</code> "for ten seconds, then we restore it". What do you answer, and what do you offer instead?</summary>

No. On this node, the rules of kube-proxy, the network plugin and the host's own protection live side by side. The flush takes them all, may cut the session that should restore them, and destroys the counters that could have named the guilty rule. It does not even answer the question, because Services can break for a new reason. Offer the read-only way: save the rules, reproduce the failure, and compare the counters. If one rule is guilty, delete exactly that rule, and tell the owner of the controller that wrote it, because it may come back.
</details>

## Hands-On Exercise

You will build a small private network on your own machine, measure it while it is healthy, and then diagnose four broken services in it. The network lives in three network namespaces, so the lab changes no route, DNS setting or firewall rule of the machine itself. ([`ip-netns(8)`](https://man7.org/linux/man-pages/man8/ip-netns.8.html))

**Environment:** a disposable Ubuntu 24.04 machine with `sudo`, such as the Killercoda lab or a virtual machine. Work in one Bash session, because later tasks use functions and variables from the setup. The packages need internet access; everything after that stays on your machine.

```text
 client                 router                          server
 192.0.2.10 ---------- 192.0.2.1                        app.lab.test   port 8080
                       caching resolver                 tls.lab.test   port 8443
                       198.51.100.1 ------------------- 198.51.100.10 and .20
            MTU 1500                      MTU 1400      authoritative DNS server
```

The addresses belong to ranges reserved for documentation, and `.test` is a name reserved for testing, so nothing here can be confused with a real host. ([RFC 5737](https://www.rfc-editor.org/rfc/rfc5737), [RFC 6761](https://www.rfc-editor.org/rfc/rfc6761#section-6.2))

### Setup

Install the tools. `dnsmasq-base` contains only the DNS program; it starts no service.

```bash
sudo apt-get update
sudo apt-get install -y iputils-ping iputils-tracepath traceroute curl bind9-dnsutils \
  dnsmasq-base iptables nftables openssl python3
```

The next block writes a small web application and a file of helper functions into a new directory. It starts nothing yet.

```bash
if LAB_DIR=$(mktemp -d ~/net-lab.XXXXXX); then
  cat > "$LAB_DIR/app.py" <<'EOF'
import http.server, os, sys

name, address, port = sys.argv[1:]
data = os.path.join(os.path.dirname(os.path.abspath(__file__)), name + ".data")

class App(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        ready = os.path.exists(data)
        if not ready:
            self.log_error("cannot read %s", data)
        self.send_response(200 if ready else 503)
        self.end_headers()
        self.wfile.write(f"{name}: {'ok' if ready else 'unavailable'}\n".encode())

http.server.ThreadingHTTPServer((address, int(port)), App).serve_forever()
EOF

  cat > "$LAB_DIR/lab.sh" <<'EOF'
LAB_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
LAB_ID=${LAB_DIR##*.}
CLIENT=client-$LAB_ID ROUTER=router-$LAB_ID SERVER=server-$LAB_ID
ME=$(id -un)

on_client() { sudo ip netns exec "$CLIENT" "$@"; }
on_router() { sudo ip netns exec "$ROUTER" "$@"; }
on_server() { sudo ip netns exec "$SERVER" "$@"; }

# End the processes of one namespace whose command line contains a text
end_in() {
  local pids _
  for _ in {1..25}; do
    pids=$(ps -o pid=,args= -p "$(sudo ip netns pids "$1" | paste -sd,)" 2>/dev/null |
      grep -F -- "$2" | awk '{print $1}')
    [ -n "$pids" ] || return 0
    sudo kill $pids 2>/dev/null
    sleep 0.2
  done
  echo "could not end: $2" >&2
  return 1
}

# start_on_server LOGNAME PORT COMMAND...: run it as your user, wait for the port
start_on_server() {
  local log="$LAB_DIR/$1.log" port=$2 _
  shift 2
  on_server runuser -u "$ME" -- nohup setsid -f "$@" </dev/null >>"$log" 2>&1
  for _ in {1..50}; do
    on_server ss -ltnH "sport = :$port" | grep -q . && return 0
    sleep 0.1
  done
  echo "port $port did not open, read $log" >&2
  return 1
}

# start_app NAME ADDRESS PORT: (re)start one web application
start_app() {
  end_in "$SERVER" "app.py $1 "
  start_on_server "$1" "$3" /usr/bin/python3 "$LAB_DIR/app.py" "$1" "$2" "$3"
}

# publish_app ADDRESS: set the authoritative record of app.lab.test, TTL 30
publish_app() {
  end_in "$SERVER" dnsmasq
  on_server dnsmasq --conf-file=/dev/null --no-hosts --no-resolv --user="$ME" \
    --pid-file="$LAB_DIR/authority.pid" --local=/lab.test/ --local-ttl=300 \
    --host-record=app.lab.test,"$1",30 \
    --host-record=tls.lab.test,alpha.lab.test,bravo.lab.test,198.51.100.10 \
    --host-record=charlie.lab.test,delta.lab.test,198.51.100.10
}

make_certs() (
  set -e
  cd "$LAB_DIR"
  new() { openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 2 "$@"; }
  new -subj "/CN=Lab CA" -keyout ca.key -out ca.crt
  new -CA ca.crt -CAkey ca.key -subj "/CN=tls.lab.test" -keyout tls.key -out tls.crt \
    -addext "subjectAltName=DNS:tls.lab.test" -addext "basicConstraints=critical,CA:FALSE"
  new -CA ca.crt -CAkey ca.key -subj "/CN=learner" -keyout learner.key -out learner.crt \
    -addext "basicConstraints=critical,CA:FALSE"
)

build_lab() (
  set -e
  for ns in "$CLIENT" "$ROUTER" "$SERVER"; do
    sudo ip netns add "$ns"
    sudo ip -n "$ns" link set lo up
  done
  sudo ip -n "$ROUTER" link add lan type veth peer name eth0 netns "$CLIENT"
  sudo ip -n "$ROUTER" link add wan mtu 1400 type veth peer name eth0 mtu 1400 netns "$SERVER"
  sudo ip -n "$CLIENT" addr add 192.0.2.10/24 dev eth0
  sudo ip -n "$ROUTER" addr add 192.0.2.1/24 dev lan
  sudo ip -n "$ROUTER" addr add 198.51.100.1/24 dev wan
  sudo ip -n "$SERVER" addr add 198.51.100.10/24 dev eth0
  sudo ip -n "$SERVER" addr add 198.51.100.20/24 dev eth0
  sudo ip -n "$CLIENT" link set eth0 up
  sudo ip -n "$ROUTER" link set lan up
  sudo ip -n "$ROUTER" link set wan up
  sudo ip -n "$SERVER" link set eth0 up
  sudo ip -n "$CLIENT" route add default via 192.0.2.1
  sudo ip -n "$SERVER" route add default via 198.51.100.1
  on_router sysctl -qw net.ipv4.ip_forward=1

  # Files in /etc/netns/NAME replace those in /etc for commands in that namespace
  if [ ! -d /etc/netns ]; then
    touch "$LAB_DIR/made-etc-netns"
    sudo mkdir /etc/netns
  fi
  sudo mkdir "/etc/netns/$CLIENT"
  echo "nameserver 192.0.2.1" | sudo tee "/etc/netns/$CLIENT/resolv.conf" >/dev/null
  echo "hosts: files dns" | sudo tee "/etc/netns/$CLIENT/nsswitch.conf" >/dev/null
  echo "127.0.0.1 localhost" | sudo tee "/etc/netns/$CLIENT/hosts" >/dev/null

  publish_app 198.51.100.10
  on_router dnsmasq --conf-file=/dev/null --no-hosts --no-resolv --user="$ME" \
    --pid-file="$LAB_DIR/resolver.pid" --server=198.51.100.10
  echo data > "$LAB_DIR/app.data"
  start_app app 0.0.0.0 8080
  make_certs 2>"$LAB_DIR/openssl.log"
  start_on_server tls 8443 openssl s_server -accept 8443 -www \
    -cert "$LAB_DIR/tls.crt" -key "$LAB_DIR/tls.key" \
    -CAfile "$LAB_DIR/ca.crt" -Verify 1 -verify_return_error
  on_server iptables -A INPUT -s 203.0.113.0/24 -j DROP \
    -m comment --comment "site baseline, keep"
  echo "The practice network is ready. Its files are in $LAB_DIR"
)

# Four services, four different faults, dealt out in random order
break_lab() {
  local names=(alpha bravo charlie delta) faults i name port address
  faults=($(shuf -e 1 2 3 4))
  for i in 0 1 2 3; do
    name=${names[i]} port=$((8081 + i)) address=198.51.100.10
    echo data > "$LAB_DIR/$name.data"
    case ${faults[i]} in
      1) address=127.0.0.1 ;;
      2) on_server iptables -A INPUT -p tcp --dport "$port" -j DROP ;;
      3) echo "198.51.100.1 $name.lab.test" |
           sudo tee -a "/etc/netns/$CLIENT/hosts" >/dev/null ;;
      4) rm "$LAB_DIR/$name.data" ;;
    esac
    start_app "$name" "$address" "$port" || return 1
  done
  echo "Four tickets are open."
}

# Remove what this lab created, and nothing else. Safe to run again.
remove_lab() {
  local ns
  for ns in "$CLIENT" "$ROUTER" "$SERVER"; do
    if [ -e "/run/netns/$ns" ]; then
      sudo ip netns pids "$ns" | xargs -r sudo kill
      sudo ip netns del "$ns" || return 1
    fi
    if [ -d "/etc/netns/$ns" ]; then sudo rm -r "/etc/netns/$ns" || return 1; fi
  done
  if [ -e "$LAB_DIR/made-etc-netns" ] && [ -d /etc/netns ]; then
    sudo rmdir --ignore-fail-on-non-empty /etc/netns
  fi
  rm -rf "${LAB_DIR:?}"
  echo "Removed the lab $LAB_ID"
}
EOF
  . "$LAB_DIR/lab.sh"
  echo "Lab directory: $LAB_DIR"
else
  echo "STOP: no lab directory was created, and nothing was started."
fi
```

If you see `STOP`, end the lab here: your home directory is full or not writable. Otherwise build the network:

```bash
build_lab
```

The last line must say that the practice network is ready. If it does not, read the error, run `remove_lab`, and start again with the block before this one.

`on_client`, `on_router` and `on_server` run one command from the viewpoint of that machine. Compare two viewpoints before you go on:

```bash
on_client ip -brief addr
on_server ss -ltn
```

If you lose your shell at any point, open a new one and load the functions again with `. ~/net-lab.*/lab.sh`. (If you built the lab more than once, name one directory instead of using `*`.) The network keeps running until you remove it or reboot.

### Task 1: Measure a Healthy Path

Predict before you run anything: how many hops will `traceroute` print between the client and the server, and which path MTU will `tracepath` report?

```bash
on_client ping -n -c 3 198.51.100.10
on_client traceroute -n 198.51.100.10
on_client tracepath -n 198.51.100.10
```

Write one line per command: what did it prove, and what did it not prove about the web application on port 8080?

<details><summary>Check your measurements</summary>

There are two hops: the router at `192.0.2.1`, then the server. `tracepath` ends with `pmtu 1400`. Your own link has an MTU of 1500, so the first probe was too large for the second link; the router said so in an ICMP message, and `tracepath` continued with 1400. If a firewall dropped that ICMP message, small requests would still work and large ones could hang.

None of the three commands touched port 8080. You know that packets travel both ways, and nothing yet about the application.
</details>

### Task 2: Watch a DNS Change Arrive

`app.lab.test` moves from `198.51.100.10` to `198.51.100.20`. Look up the old state first, once the way an application does and twice the DNS way:

```bash
on_client getent ahosts app.lab.test
on_client dig +noall +answer app.lab.test
sleep 5
on_client dig +noall +answer app.lab.test
```

The second column of the `dig` answers is the TTL. It is lower in the second answer, because the resolver on the router counts down its cached copy.

Now publish the new address, and at once ask both the authoritative server and the resolver. Predict the two answers first:

```bash
publish_app 198.51.100.20
on_client dig +noall +answer @198.51.100.10 app.lab.test
on_client dig +noall +answer app.lab.test
```

A colleague sees the old address and wants to flush every cache. What do you record, and what do you do instead? Test your answer:

```bash
sleep 30
on_client dig +noall +answer app.lab.test
```

<details><summary>Check your reasoning</summary>

The authoritative server gives the new address with the full TTL of 30. The resolver still gives the old address, with the seconds that remain. Both are correct: a resolver may keep a record until its TTL runs out.

Record which server answered, the address and the remaining TTL. That tells you when the old answer must disappear, so you can wait and check again, as the last block does. A flush would hide the evidence and would repair only the one cache you can reach. For the next planned change, lower the TTL well before you change the address.
</details>

### Task 3: Read HTTP and TLS Failures

First compare two ways to ask the healthy application:

```bash
on_client curl -sS -i http://app.lab.test:8080/
on_client curl -sS -I http://app.lab.test:8080/
```

Same URL, same second, two different status codes. Which one would you believe if a health check used `-I`?

Then talk to `tls.lab.test`. Its certificate comes from a private authority, and it admits only clients that show a certificate of their own. The files you need are in `$LAB_DIR`: `ca.crt`, `learner.crt` and `learner.key`. Run the first request, read the error, and add one option at a time until you get status 200. Name what each failure proves.

```bash
on_client curl -sS -o /dev/null -w '%{http_code}\n' https://tls.lab.test:8443/
```

<details><summary>Hint: which option answers which error</summary>

Two parties check each other here. One error is about whether you trust the server, the other about whether the server accepts you. The lesson section on `curl` names one option for the first and two for the second. `-k` is not among them.
</details>

<details><summary>Solution for Task 3</summary>

`-I` sends a HEAD request. This small application implements only GET, so it answers `501`, although it is healthy. The GET request is the better evidence, because it is what the users send.

The first TLS request ended with exit code 60: the server was reached, but its issuer is unknown to the client. Tell curl which authority to trust:

```bash
on_client curl -sS -o /dev/null -w '%{http_code}\n' --cacert "$LAB_DIR/ca.crt" \
  https://tls.lab.test:8443/
```

Now you trust the server, and the server refuses you: `certificate required`. Show your certificate and prove that you own its key:

```bash
on_client curl -sS -o /dev/null -w '%{http_code}\n' --cacert "$LAB_DIR/ca.crt" \
  --cert "$LAB_DIR/learner.crt" --key "$LAB_DIR/learner.key" https://tls.lab.test:8443/
```

Status 200. The name is checked too. The same server under another name fails, even with a trusted issuer:

```bash
on_client curl -sS -o /dev/null -w '%{http_code}\n' --cacert "$LAB_DIR/ca.crt" \
  https://app.lab.test:8443/
```

With `-k`, both the first and the last error would have disappeared, and you would no longer know which server you talk to.
</details>

### Task 4: Block One Flow, Then Undo It

Change the server's firewall by exactly one rule. Look first:

```bash
on_server iptables -S INPUT
```

One rule is already there. Somebody else manages it, and it must survive everything you do.

```bash
on_server iptables -I INPUT 1 -p tcp -s 192.0.2.10 --dport 8080 -j DROP
on_client curl -sv --connect-timeout 3 http://app.lab.test:8080/
on_server iptables -L INPUT -n -v --line-numbers
```

The client waited three seconds and got nothing, and the packet counter of your rule is no longer zero. Now predict what the client will see if the same rule rejects instead of dropping:

```bash
on_server iptables -R INPUT 1 -p tcp -s 192.0.2.10 --dport 8080 -j REJECT
on_client curl -sv --connect-timeout 3 http://app.lab.test:8080/
on_server nft list chain ip filter INPUT
```

`nft` shows the rules you wrote with `iptables`, because on Ubuntu 24.04 `iptables` is a front end to nftables. It also warns you not to touch this table with `nft`, since another tool manages it. Remove your rule, and only yours. Write the command yourself, then prove two things: the application answers again, and the rule list is back to its first state.

<details><summary>Solution for Task 4</summary>

Delete by repeating the exact rule. A delete by number would remove whatever holds that position by then.

```bash
on_server iptables -D INPUT -p tcp -s 192.0.2.10 --dport 8080 -j REJECT
on_client curl -sS http://app.lab.test:8080/
on_server iptables -S INPUT
```

With REJECT, `curl` reported `Connection refused` at once, exactly as if nothing were listening. So "refused" has two explanations, a missing listener and a rejecting rule, and only the server can tell you which one it is.
</details>

### Task 5: Four Tickets, Four Causes

**Exercise scenario:** after a maintenance night, four services fail for the client. The service catalog says that all four run on `198.51.100.10`:

| Service | URL | Healthy answer |
| :--- | :--- | :--- |
| alpha | `http://alpha.lab.test:8081/` | `alpha: ok` |
| bravo | `http://bravo.lab.test:8082/` | `bravo: ok` |
| charlie | `http://charlie.lab.test:8083/` | `charlie: ok` |
| delta | `http://delta.lab.test:8084/` | `delta: ok` |

```bash
break_lab
TICKETS="alpha.lab.test:8081 bravo.lab.test:8082 charlie.lab.test:8083 delta.lab.test:8084"
```

Each service has a different cause, and the causes are dealt out at random, so nobody can tell you which service has which. For each ticket:

1. Reproduce the failure from the client, and write down the exact symptom.
2. Name the layer you suspect, and the command that could prove you wrong.
3. Repair only that cause. Do not flush a firewall, and do not restart things to see what happens.

Two of the four look alike from the client. You may use three facts about the server: `$LAB_DIR/<name>.log` is the log of a service, `start_app <name> <address> <port>` restarts one, and the client reads its own `hosts` file, `/etc/netns/$CLIENT/hosts`.

<details><summary>Hint 1: sort the symptoms</summary>

Run `on_client curl -sv --connect-timeout 3 http://<service>/` for all four, and read the line that starts with `* Trying` as carefully as the error. You should find one timeout, two refusals and one HTTP status. The table in the section on `curl` says where each of them sends you next.
</details>

<details><summary>Hint 2: separate the two that look alike</summary>

For a refused connection, ask two questions in this order. Is the client talking to the address in the catalog? If yes, on which address is the server listening? Compare `getent ahosts` with `dig`, then read the local address column of `ss -ltn` on the server.
</details>

<details><summary>Worked solution for Task 5</summary>

Collect the same evidence for every ticket:

```bash
for t in $TICKETS; do
  host=${t%:*} port=${t#*:}
  echo "== $t"
  echo "application lookup: $(on_client getent ahostsv4 "$host" | awk '{print $1; exit}')"
  echo "DNS lookup:         $(on_client dig +short "$host")"
  echo "listener:           $(on_server ss -ltnH "sport = :$port" | awk '{print $4}')"
  echo "HTTP status:        $(on_client curl -s -o /dev/null -w '%{http_code}' --connect-timeout 3 "http://$t/")"
done
on_server iptables -L INPUT -n -v --line-numbers
tail -n 2 "$LAB_DIR"/{alpha,bravo,charlie,delta}.log
```

| Evidence | Cause | Smallest repair |
| :--- | :--- | :--- |
| Refused; the application lookup and DNS disagree | A stale line in the client's `hosts` file sends it to another machine | Remove that line |
| Refused; the address is right, but the listener is `127.0.0.1` | The service accepts only local connections | Restart it on the address from the catalog |
| Timeout; a DROP rule for that port has a growing counter | A firewall rule discards the packets | Delete that one rule |
| Status 503; the log says `cannot read` a file | The network is fine, the application misses its data | Restore the file |

The same decisions as commands. They read the evidence instead of a service name:

```bash
for t in $TICKETS; do
  host=${t%:*} name=${t%%.*} port=${t#*:}
  if [ "$(on_client getent ahostsv4 "$host" | awk '{print $1; exit}')" != "$(on_client dig +short "$host")" ]; then
    echo "$name: remove the stale hosts line"
    sudo sed -i "/ $host\$/d" "/etc/netns/$CLIENT/hosts"
  elif on_server ss -ltnH "sport = :$port" | grep -q "127.0.0.1:$port"; then
    echo "$name: listen on the address from the catalog"
    start_app "$name" 198.51.100.10 "$port"
  elif on_server iptables -S INPUT | grep -q -- "--dport $port -j DROP"; then
    echo "$name: delete one firewall rule"
    on_server iptables -D INPUT -p tcp --dport "$port" -j DROP
  elif [ ! -e "$LAB_DIR/$name.data" ]; then
    echo "$name: restore the data file"
    echo data > "$LAB_DIR/$name.data"
  fi
done
```

</details>

Prove the repairs from the viewpoint that failed, and check that the rule of the other team is still there:

```bash
for t in $TICKETS; do on_client curl -sS --connect-timeout 3 "http://$t/"; done
on_server iptables -S INPUT
```

### Temporary probe (removed before review)

```bash
p() { echo "\$ $*"; timeout 25 "$@" </dev/null 2>&1 | cut -c1-200 | head -${N:-40}; echo "[exit ${PIPESTATUS[0]}]"; }
part_path() { p ping -n -c 4 8.8.8.8; p ping -c 4 example.com; p ping -c 2 nosuch.invalid; p ping -c 2 -W 1 192.0.2.1; p traceroute -m 6 example.com; p traceroute -T -p 443 example.com; p sudo traceroute -m 6 -T -p 443 example.com; p tracepath -m 6 example.com; p ip -brief addr; p ip route get 8.8.8.8; }
part_curl() { p curl -v https://example.com/; N=20 p curl -i https://example.com/; p curl -I https://example.com/; p curl -sSI http://kubernetes.io/; p curl -sSIL http://kubernetes.io/
  IP=$(dig +short example.com A | head -1); p curl -sS -o /dev/null -w '%{http_code} from %{remote_ip}\n' --resolve "example.com:443:$IP" https://example.com/; p curl -sS -H 'Host: example.com' "https://$IP/"
  p curl -v http://127.0.0.1:9/; p curl -v --connect-timeout 3 http://192.0.2.1/; p curl -sS http://nosuch.invalid/; for h in expired wrong.host self-signed; do p curl -sS -o /dev/null https://$h.badssl.com/; done
  p curl -sS -o /dev/null -w '%{http_code}\n' https://example.com/no-such-page; p curl -sS --fail -o /dev/null https://example.com/no-such-page; }
part_dns() { p getent hosts example.com; p getent ahosts example.com; p getent ahosts nosuch.invalid; p grep ^hosts /etc/nsswitch.conf; p ls -l /etc/resolv.conf; p grep -v '^#' /etc/resolv.conf; p dig example.com; p dig +short example.com A; p dig +short example.com AAAA; p dig @8.8.8.8 example.com; p dig nosuch.example.com
  NS=$(dig +short example.com NS | head -1); p dig @"$NS" example.com A +norecurse; N=60 p dig +trace example.com; p host example.com; p resolvectl status; p resolvectl query example.com; p sudo resolvectl flush-caches; }
part_host() { python3 -c 'import socket,time
a=socket.socket(socket.AF_INET6);a.setsockopt(41,26,1);a.bind(("::",7001));a.listen()
b=socket.socket(socket.AF_INET6);b.setsockopt(41,26,0);b.bind(("::",7002));b.listen();time.sleep(8)' & sleep 1; p ss -ltn; wait; p sudo ss -ltnp; p sudo ss -lunp; p sudo ss -ltnp 'sport = :22'; N=8 p ss -tan state syn-sent; N=8 p ss -tan state established; N=8 p ss -tulpn
  p sudo ufw status verbose; p sudo ufw status numbered; N=8 p sudo ufw show raw; p sudo iptables -V; N=8 p sudo iptables -S; N=8 p sudo iptables -L -n -v --line-numbers; N=8 p sudo iptables -t nat -L -n -v --line-numbers; N=25 p sudo nft list ruleset; }
part_k8s() { kind create cluster --name probe >/dev/null 2>&1; echo "[kind exit $?]"; p kubectl run d1 --rm -i --image=busybox:1.36 --restart=Never -- nslookup kubernetes.default; p kubectl run dns-check --rm -i --image=busybox:1.36 --restart=Never -- nslookup kubernetes.default.svc.cluster.local; p kubectl get svc,endpointslices -n default; p kubectl get pods -n kube-system -l k8s-app=kube-dns -o wide; p kubectl get networkpolicy; kind delete cluster --name probe 2>&1; }
part_break() ( for t in 0.1 0.4 0.8 1.5; do L=$(mktemp -d ~/net-lab.XXXXXX); cp "$LAB_DIR/app.py" "$LAB_DIR/lab.sh" "$L/"
    ( . "$L/lab.sh"; echo "== setup $LAB_ID interrupted after $t s"; build_lab & b=$!; sleep $t; kill $b; wait $b; sleep 0.5; ls /etc/netns | grep "$LAB_ID"; ip netns list | grep "$LAB_ID"
      remove_lab & r=$!; sleep 0.1; kill $r 2>/dev/null; wait $r; echo "[removal interrupted: $?]"
      if [ -e "$L/lab.sh" ]; then . "$L/lab.sh"; remove_lab; echo "[again $?]"; fi
      ls /etc/netns /run/netns | grep "$LAB_ID"; ls -d "$L"; sleep 0.5; pgrep -af "$L"; echo "== end" ) 2>&1; done; )
for part in path curl dns host k8s break; do part_$part > /tmp/part_$part 2>&1 & done
cat > /tmp/paste.py <<'EOF'
import os, pty, re, select, sys, time
blocks = open(sys.argv[1]).read().split("\x00")
pid, fd = pty.fork()
if pid == 0:
    os.environ.update(TERM="xterm", PS1="READY> ")
    os.execvp("bash", ["bash", "--norc", "-i"])
def until(limit):
    buf, end = b"", time.time() + limit
    while time.time() < end:
        if select.select([fd], [], [], 0.2)[0]:
            try: data = os.read(fd, 65536)
            except OSError: break
            buf += data
            if buf.rstrip().endswith(b"READY>"): time.sleep(0.2); 
            if buf.rstrip().endswith(b"READY>") and not select.select([fd], [], [], 0.3)[0]: return buf, True
    return buf, False
until(5)
for n, b in enumerate(blocks, 1):
    t = time.time()
    os.write(fd, b"\x1b[200~" + b.rstrip("\n").encode() + b"\x1b[201~")
    time.sleep(0.3); os.write(fd, b"\r")
    out, ok = until(60)
    text = re.sub(r"\x1b\[[0-9;?]*[a-zA-Z]", "", out.decode("utf-8", "replace")).replace("\r", "")
    print(f"--- pasted block {n}: {'prompt back' if ok else 'NO PROMPT'} after {time.time()-t:.0f}s"); print(text[-900:])
    if not ok: break
EOF
cat > /tmp/blocks <<'EOFBLOCKS'
if LAB_DIR=$(mktemp -d ~/net-lab.XXXXXX); then
  cat > "$LAB_DIR/app.py" <<'EOF'
import http.server, os, sys

name, address, port = sys.argv[1:]
data = os.path.join(os.path.dirname(os.path.abspath(__file__)), name + ".data")

class App(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        ready = os.path.exists(data)
        if not ready:
            self.log_error("cannot read %s", data)
        self.send_response(200 if ready else 503)
        self.end_headers()
        self.wfile.write(f"{name}: {'ok' if ready else 'unavailable'}\n".encode())

http.server.ThreadingHTTPServer((address, int(port)), App).serve_forever()
EOF

  cat > "$LAB_DIR/lab.sh" <<'EOF'
LAB_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
LAB_ID=${LAB_DIR##*.}
CLIENT=client-$LAB_ID ROUTER=router-$LAB_ID SERVER=server-$LAB_ID
ME=$(id -un)

on_client() { sudo ip netns exec "$CLIENT" "$@"; }
on_router() { sudo ip netns exec "$ROUTER" "$@"; }
on_server() { sudo ip netns exec "$SERVER" "$@"; }

# End the processes of one namespace whose command line contains a text
end_in() {
  local pids _
  for _ in {1..25}; do
    pids=$(ps -o pid=,args= -p "$(sudo ip netns pids "$1" | paste -sd,)" 2>/dev/null |
      grep -F -- "$2" | awk '{print $1}')
    [ -n "$pids" ] || return 0
    sudo kill $pids 2>/dev/null
    sleep 0.2
  done
  echo "could not end: $2" >&2
  return 1
}

# start_on_server LOGNAME PORT COMMAND...: run it as your user, wait for the port
start_on_server() {
  local log="$LAB_DIR/$1.log" port=$2 _
  shift 2
  on_server runuser -u "$ME" -- nohup setsid -f "$@" </dev/null >>"$log" 2>&1
  for _ in {1..50}; do
    on_server ss -ltnH "sport = :$port" | grep -q . && return 0
    sleep 0.1
  done
  echo "port $port did not open, read $log" >&2
  return 1
}

# start_app NAME ADDRESS PORT: (re)start one web application
start_app() {
  end_in "$SERVER" "app.py $1 "
  start_on_server "$1" "$3" /usr/bin/python3 "$LAB_DIR/app.py" "$1" "$2" "$3"
}

# publish_app ADDRESS: set the authoritative record of app.lab.test, TTL 30
publish_app() {
  end_in "$SERVER" dnsmasq
  on_server dnsmasq --conf-file=/dev/null --no-hosts --no-resolv --user="$ME" \
    --pid-file="$LAB_DIR/authority.pid" --local=/lab.test/ --local-ttl=300 \
    --host-record=app.lab.test,"$1",30 \
    --host-record=tls.lab.test,alpha.lab.test,bravo.lab.test,198.51.100.10 \
    --host-record=charlie.lab.test,delta.lab.test,198.51.100.10
}

make_certs() (
  set -e
  cd "$LAB_DIR"
  new() { openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 2 "$@"; }
  new -subj "/CN=Lab CA" -keyout ca.key -out ca.crt
  new -CA ca.crt -CAkey ca.key -subj "/CN=tls.lab.test" -keyout tls.key -out tls.crt \
    -addext "subjectAltName=DNS:tls.lab.test" -addext "basicConstraints=critical,CA:FALSE"
  new -CA ca.crt -CAkey ca.key -subj "/CN=learner" -keyout learner.key -out learner.crt \
    -addext "basicConstraints=critical,CA:FALSE"
)

build_lab() (
  set -e
  for ns in "$CLIENT" "$ROUTER" "$SERVER"; do
    sudo ip netns add "$ns"
    sudo ip -n "$ns" link set lo up
  done
  sudo ip -n "$ROUTER" link add lan type veth peer name eth0 netns "$CLIENT"
  sudo ip -n "$ROUTER" link add wan mtu 1400 type veth peer name eth0 mtu 1400 netns "$SERVER"
  sudo ip -n "$CLIENT" addr add 192.0.2.10/24 dev eth0
  sudo ip -n "$ROUTER" addr add 192.0.2.1/24 dev lan
  sudo ip -n "$ROUTER" addr add 198.51.100.1/24 dev wan
  sudo ip -n "$SERVER" addr add 198.51.100.10/24 dev eth0
  sudo ip -n "$SERVER" addr add 198.51.100.20/24 dev eth0
  sudo ip -n "$CLIENT" link set eth0 up
  sudo ip -n "$ROUTER" link set lan up
  sudo ip -n "$ROUTER" link set wan up
  sudo ip -n "$SERVER" link set eth0 up
  sudo ip -n "$CLIENT" route add default via 192.0.2.1
  sudo ip -n "$SERVER" route add default via 198.51.100.1
  on_router sysctl -qw net.ipv4.ip_forward=1

  # Files in /etc/netns/NAME replace those in /etc for commands in that namespace
  if [ ! -d /etc/netns ]; then
    touch "$LAB_DIR/made-etc-netns"
    sudo mkdir /etc/netns
  fi
  sudo mkdir "/etc/netns/$CLIENT"
  echo "nameserver 192.0.2.1" | sudo tee "/etc/netns/$CLIENT/resolv.conf" >/dev/null
  echo "hosts: files dns" | sudo tee "/etc/netns/$CLIENT/nsswitch.conf" >/dev/null
  echo "127.0.0.1 localhost" | sudo tee "/etc/netns/$CLIENT/hosts" >/dev/null

  publish_app 198.51.100.10
  on_router dnsmasq --conf-file=/dev/null --no-hosts --no-resolv --user="$ME" \
    --pid-file="$LAB_DIR/resolver.pid" --server=198.51.100.10
  echo data > "$LAB_DIR/app.data"
  start_app app 0.0.0.0 8080
  make_certs 2>"$LAB_DIR/openssl.log"
  start_on_server tls 8443 openssl s_server -accept 8443 -www \
    -cert "$LAB_DIR/tls.crt" -key "$LAB_DIR/tls.key" \
    -CAfile "$LAB_DIR/ca.crt" -Verify 1 -verify_return_error
  on_server iptables -A INPUT -s 203.0.113.0/24 -j DROP \
    -m comment --comment "site baseline, keep"
  echo "The practice network is ready. Its files are in $LAB_DIR"
)

# Four services, four different faults, dealt out in random order
break_lab() {
  local names=(alpha bravo charlie delta) faults i name port address
  faults=($(shuf -e 1 2 3 4))
  for i in 0 1 2 3; do
    name=${names[i]} port=$((8081 + i)) address=198.51.100.10
    echo data > "$LAB_DIR/$name.data"
    case ${faults[i]} in
      1) address=127.0.0.1 ;;
      2) on_server iptables -A INPUT -p tcp --dport "$port" -j DROP ;;
      3) echo "198.51.100.1 $name.lab.test" |
           sudo tee -a "/etc/netns/$CLIENT/hosts" >/dev/null ;;
      4) rm "$LAB_DIR/$name.data" ;;
    esac
    start_app "$name" "$address" "$port" || return 1
  done
  echo "Four tickets are open."
}

# Remove what this lab created, and nothing else. Safe to run again.
remove_lab() {
  local ns
  for ns in "$CLIENT" "$ROUTER" "$SERVER"; do
    if [ -e "/run/netns/$ns" ]; then
      sudo ip netns pids "$ns" | xargs -r sudo kill
      sudo ip netns del "$ns" || return 1
    fi
    if [ -d "/etc/netns/$ns" ]; then sudo rm -r "/etc/netns/$ns" || return 1; fi
  done
  if [ -e "$LAB_DIR/made-etc-netns" ] && [ -d /etc/netns ]; then
    sudo rmdir --ignore-fail-on-non-empty /etc/netns
  fi
  rm -rf "${LAB_DIR:?}"
  echo "Removed the lab $LAB_ID"
}
EOF
  . "$LAB_DIR/lab.sh"
  echo "Lab directory: $LAB_DIR"
else
  echo "STOP: no lab directory was created, and nothing was started."
fi
build_lab
on_client ip -brief addr
on_server ss -ltn
on_client ping -n -c 3 198.51.100.10
on_client traceroute -n 198.51.100.10
on_client tracepath -n 198.51.100.10
on_client getent ahosts app.lab.test
on_client dig +noall +answer app.lab.test
sleep 5
on_client dig +noall +answer app.lab.test
publish_app 198.51.100.20
on_client dig +noall +answer @198.51.100.10 app.lab.test
on_client dig +noall +answer app.lab.test
sleep 30
on_client dig +noall +answer app.lab.test
on_client curl -sS -i http://app.lab.test:8080/
on_client curl -sS -I http://app.lab.test:8080/
on_client curl -sS -o /dev/null -w '%{http_code}\n' https://tls.lab.test:8443/
on_client curl -sS -o /dev/null -w '%{http_code}\n' --cacert "$LAB_DIR/ca.crt" \
  https://tls.lab.test:8443/
on_client curl -sS -o /dev/null -w '%{http_code}\n' --cacert "$LAB_DIR/ca.crt" \
  --cert "$LAB_DIR/learner.crt" --key "$LAB_DIR/learner.key" https://tls.lab.test:8443/
on_client curl -sS -o /dev/null -w '%{http_code}\n' --cacert "$LAB_DIR/ca.crt" \
  https://app.lab.test:8443/
on_server iptables -S INPUT
on_server iptables -I INPUT 1 -p tcp -s 192.0.2.10 --dport 8080 -j DROP
on_client curl -sv --connect-timeout 3 http://app.lab.test:8080/
on_server iptables -L INPUT -n -v --line-numbers
on_server iptables -R INPUT 1 -p tcp -s 192.0.2.10 --dport 8080 -j REJECT
on_client curl -sv --connect-timeout 3 http://app.lab.test:8080/
on_server nft list chain ip filter INPUT
on_server iptables -D INPUT -p tcp -s 192.0.2.10 --dport 8080 -j REJECT
on_client curl -sS http://app.lab.test:8080/
on_server iptables -S INPUT
break_lab
TICKETS="alpha.lab.test:8081 bravo.lab.test:8082 charlie.lab.test:8083 delta.lab.test:8084"
for t in $TICKETS; do
  host=${t%:*} port=${t#*:}
  echo "== $t"
  echo "application lookup: $(on_client getent ahostsv4 "$host" | awk '{print $1; exit}')"
  echo "DNS lookup:         $(on_client dig +short "$host")"
  echo "listener:           $(on_server ss -ltnH "sport = :$port" | awk '{print $4}')"
  echo "HTTP status:        $(on_client curl -s -o /dev/null -w '%{http_code}' --connect-timeout 3 "http://$t/")"
done
on_server iptables -L INPUT -n -v --line-numbers
tail -n 2 "$LAB_DIR"/{alpha,bravo,charlie,delta}.log
for t in $TICKETS; do
  host=${t%:*} name=${t%%.*} port=${t#*:}
  if [ "$(on_client getent ahostsv4 "$host" | awk '{print $1; exit}')" != "$(on_client dig +short "$host")" ]; then
    echo "$name: remove the stale hosts line"
    sudo sed -i "/ $host\$/d" "/etc/netns/$CLIENT/hosts"
  elif on_server ss -ltnH "sport = :$port" | grep -q "127.0.0.1:$port"; then
    echo "$name: listen on the address from the catalog"
    start_app "$name" 198.51.100.10 "$port"
  elif on_server iptables -S INPUT | grep -q -- "--dport $port -j DROP"; then
    echo "$name: delete one firewall rule"
    on_server iptables -D INPUT -p tcp --dport "$port" -j DROP
  elif [ ! -e "$LAB_DIR/$name.data" ]; then
    echo "$name: restore the data file"
    echo data > "$LAB_DIR/$name.data"
  fi
done
for t in $TICKETS; do on_client curl -sS --connect-timeout 3 "http://$t/"; done
on_server iptables -S INPUT
remove_lab
EOFBLOCKS
tr '\001' '\000' < /tmp/blocks > /tmp/blocks0
timeout 240 python3 /tmp/paste.py /tmp/blocks0 2>&1 || echo "[paste exit $?]"
wait
for part in path curl dns host k8s break; do echo "######## $part"; cat /tmp/part_$part; done
on_client curl -sS http://app.lab.test:8080/
ls -d ~/net-lab.*; ip netns list; ls /etc/netns
```

### Clean Up

`remove_lab` ends the processes in the three namespaces, deletes the namespaces with everything in them, and removes the lab directory last. If it is interrupted, run it again.

```bash
remove_lab
```

In a new shell, load the functions first: `. ~/net-lab.*/lab.sh && remove_lab`. The installed packages stay, because other software on your machine may use them.

## Next Module

Next up: [System Essentials](../../system-essentials/) moves from everyday host operation into the Linux internals that explain processes, kernels, filesystems, and the low-level behavior behind the tools you have been using.

## Sources

- [ping(8) - Linux manual page](https://man7.org/linux/man-pages/man8/ping.8.html)
- [traceroute(8) - Linux manual page](https://man7.org/linux/man-pages/man8/traceroute.8.html)
- [tracepath(8) - Linux manual page](https://man7.org/linux/man-pages/man8/tracepath.8.html)
- [curl(1) - curl manual page](https://curl.se/docs/manpage.html)
- [ss(8) - Linux manual page](https://man7.org/linux/man-pages/man8/ss.8.html)
- [netstat(8) - Linux manual page](https://man7.org/linux/man-pages/man8/netstat.8.html)
- [getent(1) - Linux manual page](https://man7.org/linux/man-pages/man1/getent.1.html)
- [ip-netns(8) - Linux manual page](https://man7.org/linux/man-pages/man8/ip-netns.8.html)
- [iptables(8) - Linux manual page](https://man7.org/linux/man-pages/man8/iptables.8.html)
- [iptables-extensions(8) - Linux manual page](https://man7.org/linux/man-pages/man8/iptables-extensions.8.html)
- [xtables-nft(8) - Linux manual page](https://man7.org/linux/man-pages/man8/xtables-nft.8.html)
- [BIND 9.18 Manual Pages: dig and host](https://bind9.readthedocs.io/en/v9.18.39/manpages.html)
- [dnsmasq(8) manual page](https://thekelleys.org.uk/dnsmasq/docs/dnsmasq-man.html)
- [ufw(8) - Ubuntu 24.04 manual page](https://manpages.ubuntu.com/manpages/noble/man8/ufw.8.html)
- [nft(8) - Debian manual page](https://manpages.debian.org/trixie/nftables/nft.8.en.html)
- [systemd-resolved.service manual](https://www.freedesktop.org/software/systemd/man/latest/systemd-resolved.service.html)
- [resolvectl(1) manual](https://www.freedesktop.org/software/systemd/man/latest/resolvectl.html)
- [RFC 791: Internet Protocol](https://www.rfc-editor.org/rfc/rfc791)
- [RFC 792: Internet Control Message Protocol](https://www.rfc-editor.org/rfc/rfc792)
- [RFC 1035: Domain Names - Implementation and Specification](https://www.rfc-editor.org/rfc/rfc1035)
- [RFC 1122: Requirements for Internet Hosts - Communication Layers](https://www.rfc-editor.org/rfc/rfc1122)
- [RFC 1191: Path MTU Discovery](https://www.rfc-editor.org/rfc/rfc1191)
- [RFC 1812: Requirements for IP Version 4 Routers](https://www.rfc-editor.org/rfc/rfc1812)
- [RFC 5737: IPv4 Address Blocks Reserved for Documentation](https://www.rfc-editor.org/rfc/rfc5737)
- [RFC 6761: Special-Use Domain Names](https://www.rfc-editor.org/rfc/rfc6761)
- [RFC 8446: TLS 1.3](https://www.rfc-editor.org/rfc/rfc8446)
- [RFC 9110: HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110)
- [Kubernetes: DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/)
- [Kubernetes: Debugging DNS Resolution](https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/)
- [Kubernetes: Debug Services](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/)
- [Kubernetes: Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/)
