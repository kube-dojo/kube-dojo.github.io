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

Before starting this module, you should be comfortable moving around a shell, reading command output carefully, and using `sudo` only when a command needs elevated privileges. The examples build directly on [Module 0.2: Environment & Permissions](../module-0.2-environment-permissions/) and [Module 0.4: Services & Logs Demystified](../module-0.4-services-logs/), because network symptoms often end at a process, a service unit, a log line, or a permission boundary that lives on the local host.

The required foundations focus strictly on Linux host networking tools. You will need [Module 0.2: Environment & Permissions](../module-0.2-environment-permissions/), [Module 0.4: Services & Logs Demystified](../module-0.4-services-logs/), and a Linux VM or lab host with `sudo`, standard networking utilities (`ip`, `ping`, `tracepath`, `traceroute`, `curl`, `ss`, `dig`, `host`, `getent`), and firewall tools (`iptables`, `nft`, or `ufw`).

The commands were checked on Ubuntu 24.04. A minimal install lacks some of them, so install the set first:

```bash
sudo apt update
sudo apt install -y iputils-ping iputils-tracepath traceroute curl bind9-dnsutils bind9-host iptables nftables ufw
```

The examples use `example.com`, a name reserved for documentation that really resolves and really serves a page. Its addresses belong to a content network and change, so your numbers will differ. Names such as `api.example.com` and addresses from `192.0.2.0/24` or `203.0.113.0/24` are placeholders that lead nowhere.

Optional Kubernetes cluster familiarity helps if you take the cluster fork. Basic familiarity with pods, Services, EndpointSlices, CoreDNS, and `kubectl` helps with the **Kubernetes Touch-Points** section and optional cluster triage. That cluster material is gated behind an explicit fork below.

A running Kubernetes cluster is **not** required for this module. The Killercoda lab `linux-0.5-networking-tools` is an Ubuntu host scenario with no cluster provided, and the full networking tools exercise — including every hands-on task and success criterion — completes on any Linux host without `kubectl`.

You do not need to be a network engineer to use these tools well. You do need a disciplined habit of asking one narrow question at a time, recording what the answer proves, and refusing to treat a single passing command as proof that every layer is healthy. KubeDojo examples assume modern Linux distributions and Kubernetes 1.35+ when cluster behavior appears, but this module stays grounded in host evidence first because a Kubernetes node is still a Linux machine with sockets, resolvers, routes, packet filters, and local services.

## Learning Outcomes

- **Diagnose** reachability and latency failures with `ping`, `traceroute`, and `tracepath` before escalating to application debugging. *(Host-only)*
- **Debug** HTTP and API behavior with `curl` verbose output, headers, redirects, TLS evidence, and mTLS client-certificate basics. *(Host-only)*
- **Inspect** listening ports and service binding choices with `ss`, while recognizing why `netstat` is now mostly a compatibility habit. *(Host-only)*
- **Evaluate** DNS resolver, cache, record, and TTL evidence with `getent`, `dig`, `host`, and systemd-resolved tools. *(Host-only; on the optional cluster path, compare host resolvers with cluster CoreDNS behavior — see the Kubernetes Touch-Points fork.)*
- **Implement** a local firewall troubleshooting sequence with `ufw`, `iptables`, and `nft` that inspects state, reads rule counters, and tests targeted rules without flushing production policy. *(Host-only)*

## Why This Module Matters

Production networking failures rarely arrive with a label that says "DNS" or "firewall." They arrive as a deployment that rolled out cleanly but now times out, a webhook that works from a laptop but not from a node, a database process that is running but unreachable, or a Kubernetes Service that has endpoints but still fails from one namespace. In those moments, every theory is tempting because the network sits between the symptom and the system you can see. The practical operator advantage is not knowing every flag by memory; it is knowing which command can prove the next layer of the path.

The cost of guessing is high because network fixes often change shared paths. A firewall flush can disconnect SSH sessions, expose services, or erase rules managed by Kubernetes, Docker, cloud-init, or a security baseline. A DNS change made during panic can create a second incident when caches expire at different times. A restart of the wrong service can hide evidence that would have explained the root cause. The safest workflow is to start with read-only observations, compare local and remote viewpoints, then make the smallest reversible change only after the evidence points to that layer.

This module treats everyday tools as an investigation sequence rather than as a command catalog. `ping` and `tracepath` ask whether packets can travel and what the path seems to look like. `curl` asks whether an application protocol can connect, negotiate TLS, send headers, and receive a response. `ss` asks what the local kernel believes is listening. `getent`, `dig`, and `host` ask whether name resolution agrees across the local system, a chosen resolver, and authoritative DNS. `ufw`, `iptables`, and `nft` ask whether host policy permits the traffic you expect.

The same sequence also makes Kubernetes troubleshooting less magical. Pods, Services, CoreDNS, kube-proxy, CNI plugins, NetworkPolicy controllers, and cloud load balancers add layers, but they do not remove the Linux facts underneath. If a node cannot resolve a name, pods on that node start from bad evidence. If a service listens only on `127.0.0.1`, another host cannot reach it by retrying harder. If a host firewall rejects a node port, the Service object can still look correct. Reliable operators prove the host layer before blaming the cluster layer.

## The Tool Stack as a Layered Investigation

A useful troubleshooting session starts with a ladder. At the bottom is local context: the address you are testing from, the route the kernel selected, and the resolver your system actually uses. Above that is network reachability, where ICMP and path probes give early evidence without proving application health. Above reachability is naming, because a healthy path to the wrong address is still a failure. Above naming is the transport and application protocol, where TCP, TLS, HTTP status codes, headers, and response bodies finally tell you how the service behaved.

The ladder prevents two common mistakes. The first mistake is skipping straight to the application and treating a timeout as proof that the app is broken. The second mistake is stopping after a low-level success and treating a working ping as proof that HTTPS, DNS, certificates, and firewall policy must also be healthy. A passing result only proves the question that command asked. A failing result only narrows the next question if you understand which layer produced the failure.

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

The order in the diagram is a default, not a law. If the alert says "certificate verify failed," start with `curl -v` and certificate evidence, then work down only if the connection itself fails. If a pod is `CrashLoopBackOff`, start with process and log evidence before testing the network. When the symptom is a generic timeout, though, the ladder is a good discipline because it moves from cheap, low-risk observations toward more specific and potentially state-changing work.

The strongest habit is to write down the claim next to the command. A successful `ping -c 4 8.8.8.8` does not mean "the internet works"; it means this host sent ICMP echo requests to one public address and received replies. `curl -v https://api.example.com/health` does not mean "the API is healthy"; it means DNS, TCP, TLS, and HTTP progressed far enough to show the exact response or failure mode. `sudo ss -ltnp` does not mean "remote clients can connect"; it means the local kernel has a listening socket on a specific address and port.

That claim discipline is especially important during handoffs. A message such as "network is down" forces the next engineer to repeat your work. A message such as "from node-a, `dig api.example.com @10.96.0.10` returns the old address, but `dig api.example.com @8.8.8.8` returns the new address" gives a clear next move. It separates resolver behavior from route behavior and keeps the incident from drifting into vague opinions.

## Reachability and Latency with `ping`, `traceroute`, and `tracepath`

`ping` sends ICMP Echo Request messages and waits for Echo Reply messages. That makes it a fast reachability probe, but its scope is narrower than many operators assume. A successful ping proves that the target or an intermediate system answered ICMP for that address at that time. It does not prove that TCP port 443 is open, that TLS will verify, that the HTTP handler is healthy, or that a Kubernetes Service is routing traffic correctly. A failed ping also does not prove the target is down, because many firewalls and cloud networks intentionally block ICMP while allowing application ports.

```bash
# Compare direct IP reachability with name-based reachability.
ping -c 4 8.8.8.8
ping -c 4 example.com

# Keep DNS out of the output when reverse lookups make the result noisy.
ping -n -c 4 8.8.8.8
```

Read ping output as a measurement rather than as decoration. Packet loss tells you whether replies disappeared, and intermittent loss often explains flaky deployments better than average latency does. Round-trip time includes outbound travel, remote handling, and the return path, so it is not a one-way measurement. TTL is useful as a clue because IP decrements it at each hop, but it is not a reliable operating-system fingerprint. RFC 791 defines the IPv4 TTL field as a lifetime limiter, and RFC 792 defines the ICMP messages that make echo tests and time-exceeded diagnostics useful.

The first comparison is almost always IP address versus hostname, because two commands that look similar can test very different layers. If the name resolves and packets leave but no replies return, do not stop there. Test the application port with `curl`, test the path with `tracepath` or `traceroute`, and remember that the target may simply refuse ICMP while still serving HTTPS.

**Pause and predict:** On one host, `ping -c 4 8.8.8.8` succeeds, but `ping -c 4 example.com` fails before a single packet is sent. Which layer do you suspect first, and why does the passing IP probe not clear that layer?

<details><summary>Check your prediction</summary>

Suspect name resolution first. The IP probe proves the host can send ICMP to one public address and receive replies, but the hostname probe failed before any packet left the machine — ping never obtained an address to send to. That failure happens inside the local resolver path, so the next evidence comes from `getent ahosts` and `dig`, not from more pings. The passing IP ping cannot clear DNS, because it never exercised DNS at all.
</details>

`traceroute` and `tracepath` ask a different question: where do probes appear to travel before they reach the destination or stop producing useful answers? They use increasing TTL or hop-limit values so that routers along the way send back time-exceeded messages. That technique reveals a sequence of responding hops, but it does not reveal every device and it does not prove the return path is symmetric. Modern networks often rate-limit or suppress probe replies, so stars in the middle of the output are evidence to interpret, not proof that traffic died there.

```bash
# Classic path probe. UDP is common, but firewalls may treat it differently from HTTPS.
traceroute example.com

# TCP probes are useful when you need the path to resemble HTTPS more closely.
# This mode needs root.
sudo traceroute -T -p 443 example.com

# Non-root path probing with path-MTU hints.
tracepath example.com
```

`tracepath` is useful on locked-down systems because it needs no root privileges, and it reports the path MTU: the largest packet that fits through every hop. ([`tracepath(8)`](https://man7.org/linux/man-pages/man8/tracepath.8.html)) It ends with `Resume: pmtu` and a number. If the far end filters its UDP probes, it prints `no reply` lines up to its hop limit and `Too many hops`, even though HTTPS to the same name works. Path MTU matters when small tests pass but large responses stall, because an oversized packet that cannot be fragmented or cannot receive the needed ICMP message can create confusing hangs. Operators often see this around VPNs, tunnels, cloud overlays, and container networks where encapsulation adds headers and reduces the usable payload size.

The most useful traceroute pattern is persistence. A single high number or a row of stars at one intermediate hop is weak evidence because that router may deprioritize replies to probes while forwarding real traffic normally. A latency jump that begins at one hop and remains high through every later hop is stronger evidence. A path that reaches the destination but `curl` still times out suggests that routing is probably not the only problem. In that case, move up to DNS, TCP, TLS, service binding, or policy instead of rerunning path probes until the output looks dramatic.

**Pause and predict:** A traceroute shows `* * *` at hop 3, but hops 4 through 8 reply normally and the destination answers on the final hop. Is hop 3 where your traffic is dying, and what evidence would make that claim stronger?

<details><summary>Check your prediction</summary>

Not on this evidence alone. Hop 3 is probably rate-limiting or refusing probe replies while forwarding real traffic, because every later hop — including the destination — still answered. Stronger evidence would be latency or loss that begins at hop 3 and persists through every hop after it, matching failures from a second vantage point, or the destination itself becoming unreachable. Treat a silent middle hop as a clue, not a culprit.
</details>

```mermaid
flowchart TD
    Start["Timeout or slow network symptom"]
    IPPing{"Can an IP address be reached?"}
    NamePing{"Does the hostname resolve and respond?"}
    Path{"Does path probing reach the destination?"}
    Port{"Does TCP or HTTPS connect with curl?"}
    Local{"Is the service listening on the expected address?"}
    Policy{"Do host firewall rules allow the flow?"}
    DNSFix["Investigate resolver, cache, and authoritative DNS"]
    RouteFix["Investigate route, VPN, gateway, cloud ACL, or upstream path"]
    AppFix["Inspect HTTP status, TLS, service logs, and backend health"]
    BindFix["Fix bind address, service config, or listener"]
    FirewallFix["Inspect and adjust only targeted firewall rules"]

    Start --> IPPing
    IPPing -- "No" --> RouteFix
    IPPing -- "Yes" --> NamePing
    NamePing -- "No" --> DNSFix
    NamePing -- "Yes or ICMP blocked" --> Path
    Path -- "Stops early and TCP fails too" --> RouteFix
    Path -- "Reaches destination, or probes are filtered" --> Port
    Port -- "Connects and returns HTTP" --> AppFix
    Port -- "Connection refused" --> Local
    Local -- "Address is right, still refused" --> Policy
    Port -- "Timeout" --> Policy
    Local -- "Wrong bind address" --> BindFix
    Policy -- "Drop or reject found" --> FirewallFix
```

The two TCP failures at the bottom deserve a precise reading. **Connection refused** means something answered and said no: usually the kernel of the target, because no process listens on that address and port, but a firewall rule with a `REJECT` action looks the same to `curl`. **Timeout** means nothing answered: a rule with a `DROP` action, a routing problem, or a dead machine. A process that listens only on loopback therefore gives a remote client a refusal, not a timeout. `curl` shows the difference in its exit status and in its wording. A refusal is exit status 7, `Couldn't connect to server`, within milliseconds; with `-v` you also see `Connection refused`. A timeout is exit status 28, `Timeout was reached`, after the limit you set.

## HTTP and API Debugging with `curl`

`curl` is the everyday tool for proving what happened at the application protocol layer. It can show DNS selection, TCP connection attempts, TLS negotiation, request headers, response headers, redirects, status codes, and response bodies. That range matters because many incidents look identical from a browser or a client library. A timeout, a refused connection, a certificate failure, an HTTP 401, an HTTP 429, and an HTTP 503 can all be reported as "the API is down," but they point to very different fixes.

```bash
# Show the full conversation without hiding connection setup.
curl -v https://example.com/

# Show response headers and the body together.
curl -i https://example.com/

# Follow redirects while still surfacing failure as a nonzero exit.
curl -L --fail-with-body https://example.com/
```

The most important part of `curl -v` is the direction marker. Lines beginning with `*` are curl's own progress and connection notes. Lines beginning with `>` are request data sent by the client. Lines beginning with `<` are response data returned by the server. Reading those markers in order turns a vague "the API is down" report into a precise record of which stage succeeded and which stage produced the failure.

**Pause and predict:** Your transcript shows `* Connected to api.example.com`, a completed TLS handshake, and then `< HTTP/2 503`. Which layer do you inspect next, and why would another ping add nothing?

<details><summary>Check your prediction</summary>

Inspect the application or load-balancer layer next. The transcript proves that DNS resolved, TCP connected, and TLS verified, because an HTTP status line can only arrive after all three succeed. A 503 means something at the far end answered and declared itself unavailable, so the next evidence is backend health, overload, routing rules, or dependency behavior. Another ping would only re-prove the reachability layers that the `Connected` line and the 503 already cleared.
</details>

Headers are often enough to separate network failures from application decisions. `curl -I` sends a HEAD request, which is useful for checking status, redirects, cache headers, and server identity without downloading the body. Some applications mishandle HEAD, so compare with `curl -i` when a HEAD result disagrees with a browser, a health check, or an application client. RFC 9110 (HTTP semantics) and RFC 9112 (HTTP/1.1 message syntax) are the current references, and even when HTTP/2 or HTTP/3 is negotiated, the habit of reading method, target, headers, status, and body remains the same.

```bash
# Compare status, redirects and headers over HTTP and HTTPS.
curl -I http://example.com/
curl -I https://example.com/

# Test one specific server or ingress address under its real name.
IP=$(dig +short example.com A | head -1)
curl -v --resolve "example.com:443:$IP" https://example.com/

# Bound a test so it fails quickly during an incident.
curl --connect-timeout 3 --max-time 10 -v https://example.com/
```

`--resolve` replaces only the DNS answer; the name in the URL still goes into the TLS handshake, the certificate check, and the HTTP `Host` header. Setting the header yourself, as in `curl -H 'Host: example.com' "https://$IP/"`, is a common mistake for HTTPS: the header is sent after the handshake, so the server never learns which certificate you want, and the certificate is checked against the IP address. Against `example.com` that command fails with a TLS error before any HTTP is exchanged. ([`curl(1)`, `--resolve`](https://man7.org/linux/man-pages/man1/curl.1.html))

TLS failures deserve their own reading discipline. A certificate-name mismatch usually means the client reached a server, but not the server name it expected. An unknown certificate authority may mean the service uses a private CA that the client does not trust. An expired certificate is not a route failure. A handshake failure can involve protocol versions, cipher suites, client certificates, or a proxy between the client and service. `curl -v` shows enough of the handshake to decide whether you need certificate material, load balancer configuration, or application logs.

mTLS adds one more identity check: the server asks the client to present a certificate, and the client must also trust the server. In a lab or controlled environment, curl can send a client certificate and key with `--cert` and `--key`, and it can pin trust to a specific CA bundle with `--cacert`. Do not paste private keys into tickets or chat, and do not use `-k` as a permanent fix. `-k` only disables certificate verification for that request, which can hide a man-in-the-middle risk or a wrong endpoint during the exact moment when you need stronger evidence.

```bash
# Shape only: replace the files and the URL with those of your own lab.
curl -v \
  --cert ./client.crt \
  --key ./client.key \
  --cacert ./ca.crt \
  https://api.example.com/health
```

For downloads, `curl` can also prove whether automation is handling redirects, partial failures, and checksums safely. The curl manual documents many flags, but a practical baseline is `-fL` for fail-on-error and redirects, `-o` for an explicit output path, and a checksum command from the publisher before execution. Infrastructure incidents get worse when a recovery script silently downloads an HTML error page into a binary path or runs an unverified replacement tool. The network test and the supply-chain check belong in the same workflow because both protect the operator from trusting the wrong evidence.

## Local Listening Sockets with `ss`

When a remote client cannot connect to a service, inspect the server before blaming the network. The Linux kernel owns the socket table, and `ss` reads that table quickly. A process can be running, healthy in logs, and still unreachable because it listened on the wrong address, the wrong port, the wrong protocol, or only the loopback interface. `systemctl status` tells you whether a service unit is active; `ss` tells you what the kernel is prepared to accept.

```bash
# Listening TCP sockets, numeric addresses, process names when permitted.
sudo ss -ltnp

# Listening UDP sockets as well.
sudo ss -lunp

# Filter to one expected port.
sudo ss -ltnp 'sport = :8080'
```

The address column is the first thing to read. `0.0.0.0:8080` means the process accepts IPv4 connections on all local interfaces, subject to routing and firewall policy. `*:8080` means the process accepts IPv6 and IPv4 on all interfaces through one socket, and `[::]:8080` means IPv6 only. A specific interface address limits the listener to that one network. These details explain why "the process is running" is not enough evidence.

**Pause and predict:** `sudo ss -ltnp` shows `127.0.0.1:5432` owned by PostgreSQL, and a worker on another host cannot connect no matter how many times it retries. Can that remote worker ever reach this socket, and what exactly has the `ss` line proven?

<details><summary>Check your prediction</summary>

No. A listener on `127.0.0.1` accepts connections only from the same host, because loopback addresses are never routed between machines, so retrying harder from the remote worker cannot change the bind address. The `ss` line has proven that the process exists, that the kernel holds a listening socket on port 5432, and that the socket is bound to IPv4 loopback only; it has proven nothing about firewalls or routes, which you test separately. A remote client that reaches the machine gets `Connection refused`, because no socket listens on the address it used. The fix lives in the database's listen-address configuration, followed by fresh `ss` output to verify the new bind.
</details>

Process ownership is the second thing to read. With `sudo`, `ss -p` can show which process owns the socket, which helps you catch port conflicts and wrong daemons. A failed deployment may leave an old process listening while the new service crashes. A local development server may bind a port expected by a production daemon. A container runtime or sidecar may expose a listener that makes the host look healthy even though the application process inside the container is not the one answering.

`netstat` appears in older runbooks because it was historically common through the `net-tools` package. On modern Linux systems, `ss` from iproute2 is the preferred tool: it shows more TCP state than other tools, and the `netstat` manual itself calls `netstat` mostly obsolete and names `ss` as its replacement. ([`netstat(8)`](https://man7.org/linux/man-pages/man8/netstat.8.html)) You may still need to read old `netstat -tulpn` examples, but new procedures should teach `ss` first and mention `netstat` only as a compatibility translation for legacy hosts.

Socket state also helps with client-side failures. A client machine can show many connections stuck in `SYN-SENT` when outbound packets leave but no reply completes the TCP handshake. A server can show a growing set of `ESTAB` connections when clients connect but the application stalls later. `ss -tan state syn-sent` and `ss -tan state established` are not replacements for tracing, but they tell you whether the kernel sees connection attempts at all. That is often the difference between debugging policy and debugging application behavior.

## DNS Investigation with `getent`, `dig`, `host`, and systemd-resolved

DNS troubleshooting starts with a subtle question: are you testing the same resolver path your application uses? `dig` is excellent for asking DNS questions, but by default it may not exercise every Name Service Switch rule, `/etc/hosts` entry, mDNS path, or systemd-resolved routing policy that ordinary applications use. `getent ahosts <name>` is often the first local check because it calls `getaddrinfo`, the same library function most applications use, and lists every address they may try. `getent hosts` uses an older interface and typically shows only the IPv6 or only the IPv4 addresses. ([`getent(1)`](https://man7.org/linux/man-pages/man1/getent.1.html)) If `getent` and `dig` disagree, that disagreement is evidence, not noise.

```bash
# Application-like local resolution through NSS. Each address appears once per socket type.
getent ahosts example.com

# DNS-focused lookup through the configured resolver.
dig example.com

# Compact answer view.
dig +short example.com A
dig +short example.com AAAA
```

`dig` becomes powerful when you choose the resolver explicitly. If the local resolver returns one answer and a public resolver returns another, you have separated local caching or policy from authoritative data. If a Kubernetes pod uses CoreDNS but the node uses systemd-resolved, you must test both views before deciding where the fault lives.

**Pause and predict:** `getent ahosts app.internal.example` returns a private address, but `dig @8.8.8.8 app.internal.example` returns a public address or no answer at all. Is the local answer automatically wrong, and what do you record before changing anything?

<details><summary>Check your prediction</summary>

No. Private-versus-public disagreement is often correct split-horizon DNS: internal clients are supposed to receive the private address, and a public resolver has no business answering for internal names. The disagreement proves the two resolver paths differ, not that one of them is broken. Record which resolver answered, which address each returned, and the remaining TTLs, then compare against the viewpoint the failing application is supposed to use. Treating the public resolver as the source of truth is how operators "fix" working internal DNS into an outage.
</details>

```bash
# Compare the local configured resolver with a chosen recursive resolver.
dig example.com
dig @8.8.8.8 example.com

# Ask for specific record types instead of relying on defaults.
dig example.com A
dig example.com AAAA
dig example.com CNAME
dig example.com MX
dig example.com TXT
```

Read the `status` and the `ANSWER` count in the header before the records. `NXDOMAIN` means the name does not exist. `NOERROR` with `ANSWER: 0` means the name exists but has no record of that type, which is what the CNAME query for `example.com` returns.

TTL is the field that turns DNS from a yes-or-no question into a timeline. A resolver that returns an old address with a remaining TTL of 2800 seconds may be behaving correctly if it cached the record before a change. Another resolver that returns the new address may also be correct if it missed the earlier cache window or refreshed later. RFC 1035 defines the DNS message and resource-record model, but the operational lesson is simple: a DNS change is not globally instantaneous, and your evidence should name which resolver answered and what TTL remained.

`dig +trace` is a deeper tool because it walks the delegation chain from the root toward the authoritative servers. It is slower and noisier than a normal query, but it is useful when you need to prove whether the public delegation path is intact. Use it after simpler comparisons, not as your first command during every incident. If a normal query to the authoritative server returns the expected record, but a recursive resolver returns something else, the problem is often cache, forwarding policy, or resolver configuration rather than the zone itself.

```bash
# Trace delegation from the root down toward the authoritative answer.
dig +trace example.com

# Find an authoritative server, then ask it directly.
NS=$(dig +short NS example.com | head -1)
dig @"$NS" example.com A

# Use host for a quick human-readable lookup.
host example.com
host -t MX example.com
```

An answer from an authoritative server carries the `aa` flag in the header, and its TTL is the full configured value on every query. An answer from a cache has no `aa` flag, and its TTL counts down.

On many distributions, systemd-resolved sits between applications and upstream DNS servers. It can provide a local stub listener, route queries by domain, maintain per-link DNS settings, and expose status through `resolvectl`. That design is useful on laptops, VPN-connected hosts, and servers with multiple interfaces, but it can confuse investigations if you only read `/etc/resolv.conf` and assume it is the whole story. The systemd-resolved documentation explains the stub and routing behavior; in practice, `resolvectl status` is the everyday command that shows which DNS servers and domains each link is using.

```bash
# Inspect systemd-resolved's current view when it is present.
resolvectl status

# Query through resolved and include detail.
resolvectl query example.com

# Flush caches only in a disposable lab or after recording evidence.
sudo resolvectl flush-caches
```

Be careful with cache-clearing commands. Flushing a resolver cache may make your local test pass while erasing the evidence needed to explain why the application failed. In production, capture the old and new answers, TTLs, resolver addresses, and relevant timestamps before clearing anything. The better first move is comparison: local application-like lookup with `getent ahosts`, local DNS lookup with `dig`, chosen public or internal resolver with `dig @server`, and authoritative or traced evidence when the delegation path is in question.

## Local Firewall Inspection with `ufw`, `iptables`, and `nft`

Host firewalls are powerful because they sit close to the workload. They are also risky because they share a host with SSH, package management, monitoring, Kubernetes node agents, container runtimes, and sometimes cloud-init or security tooling. During troubleshooting, your default posture should be inspect first, change only a targeted rule, and never flush a ruleset just to "see if it helps." Flushing can disconnect you, break cluster networking, and erase the exact state another controller expects to manage.

`ufw` is a friendly interface commonly used on Ubuntu systems. It expresses policy in a way humans can read quickly, but it is still backed by netfilter machinery underneath. Start with `sudo ufw status verbose` and `sudo ufw status numbered` so you can see whether it is active, what the defaults are, and which rules are present. `sudo ufw show raw` can reveal lower-level rules when the simple status output is not enough. Do not run `ufw reset` during an incident unless a runbook explicitly says the host is disposable and you have console access.

```bash
# UFW read-only inspection.
sudo ufw status verbose
sudo ufw status numbered
sudo ufw show raw
```

`iptables` is both a tool and a compatibility surface. Many distributions now route iptables commands through an nftables backend, while older systems may still use legacy iptables. That is why `iptables -V` matters: it tells you whether the command is using an nf_tables backend or a legacy backend. For inspection, prefer commands that list rules with counters and numeric addresses. Counters are useful because a rule that never matches may not be involved, while a rule whose packet count increases during your test is strong evidence.

```bash
# Inspect iptables without changing state.
sudo iptables -V
sudo iptables -S
sudo iptables -L -n -v --line-numbers
sudo iptables -t nat -L -n -v --line-numbers
```

`nft` is the native userspace tool for nftables. It represents rules as tables, chains, sets, maps, hooks, and priorities. For everyday troubleshooting, the first command is usually `sudo nft list ruleset`, optionally filtered with normal text tools after you have captured the full output. The nftables model can coexist with iptables-nft compatibility commands, so seeing a rule through `iptables` does not always mean the host is using the legacy kernel interface. The important operational question is which frontend manages the rule and whether another controller will rewrite it.

```bash
# Inspect nftables state without flushing or editing.
sudo nft list ruleset
sudo nft list tables
sudo nft list ruleset | grep -n "dport 443"
```

For some tables `nft` prints `managed by iptables-nft, do not touch!`. Take it literally: change those rules through `iptables`, or through the tool that called it. The last command prints no rule when nothing names port 443. That proves only that no rule mentions the port literally: a default `drop` policy or a rule for a port range can still block it.

Kubernetes makes firewall inspection more delicate. kube-proxy, CNIs, service meshes, node-local DNS caches, and host security agents can all create rules that look unfamiliar. A node may have chains for service load balancing, masquerade behavior, pod CIDRs, or policy enforcement. If you flush those chains, the cluster can lose Service routing even though the manifests remain unchanged. When a node-level firewall is suspected, capture `ss`, `ip route`, relevant `iptables` or `nft` output, and Kubernetes Service or endpoint evidence before making a targeted change.

The safest live test is a reversible rule with a narrow destination, protocol, and port in a lab host. Insert it at a known position, run one verification command, then delete the exact rule you inserted. Never use broad defaults as a quick experiment on a remote production machine. If you cannot guarantee console access and rollback, stop at inspection and propose the change through the normal incident process. A firewall command is not just a diagnostic; it changes the system you are trying to understand.

## A Structured Troubleshooting Sequence

A structured sequence keeps the investigation from bouncing between layers. Start by stating the symptom in observable terms: who is failing, from where, to which name or address, on which port, and since when. Then test from the failing vantage point first. A successful test from your laptop does not clear a node, a pod, a private subnet, or a VPN-connected host. The source matters because routes, resolvers, firewalls, and certificates are often different for each viewpoint.

The first host commands should be read-only and cheap. Capture address and route context, compare IP reachability with name-based reachability, inspect DNS answers and TTLs, and check whether the target service listens on the expected address. Use `curl -v` only after you know which hostname, address, and port you are testing. If the curl output returns an HTTP status, read the status and headers before calling it a network failure. A server-generated error is valuable proof that the network path reached something.

```bash
# A compact first-pass host checklist.
TARGET=example.com
ip -brief addr
ip route get 8.8.8.8
getent ahosts "$TARGET"
dig "$TARGET"
ping -c 4 "$TARGET"
tracepath "$TARGET"
curl -v --connect-timeout 3 --max-time 10 "https://$TARGET/"

# On the machine that should serve the traffic
sudo ss -ltnp
```

After the first pass, branch based on the failure mode. Name lookup failures go to resolver comparison, TTLs, `/etc/hosts`, systemd-resolved, CoreDNS, or authoritative DNS. Connection refused goes to `ss`, bind addresses, service configuration, process ownership, and local logs; if `ss` shows a listener on the right address, look for a firewall rule that rejects. Connection timeout goes to routing, security groups, firewalls, NetworkPolicy, load balancers, or a remote process that is not replying. HTTP errors go to application logs, upstream health, authentication, rate limits, or dependency behavior. TLS errors go to certificates, SNI, trust stores, client certificates, and proxy configuration.

Good troubleshooting also records negative evidence. If `ss` shows no listener on port 8080, you have explained a refused connection without any firewall theory. If `dig @8.8.8.8` and `dig @1.1.1.1` agree but `getent` returns a different result, local resolver policy deserves attention. If `curl -v` connects to the IP but fails certificate verification for the hostname, you likely reached an endpoint that is not presenting the expected identity. These negative facts keep the team from reopening discarded theories.

When you do change something, make the rollback as explicit as the change. A temporary iptables rule should have a matching delete command. A DNS cache flush should be recorded with the before and after answers. A service bind change should be followed by `ss` output that proves the new listener. A Kubernetes Service change should be followed by endpoints, events, and a test from the original failing vantage point. Verification is not an afterthought; it is the second half of every fix.

## Kubernetes Touch-Points: Host Networking to Pod, Service, and DNS Failures

> **Host-only vs cluster fork:** This section uses `kubectl` and needs a running Kubernetes cluster. Pick your path before running anything:
>
> - **Killercoda lab / local Linux host:** The linked lab `linux-0.5-networking-tools` is an Ubuntu host scenario without a cluster. Complete the host networking exercises there and read this section as a worked example — nothing here is required for the host path.
> - **Optional cluster path:** If you have a local [`kind`](https://kind.sigs.k8s.io/) cluster or an existing cluster with `kubectl` access, run the commands below live on it.
> - **Skip-as-read:** Without a cluster, read the commands and outputs as illustrative examples; pod names, namespaces, and cluster responses below are illustrative, and a live cluster will differ.

Kubernetes networking adds abstractions, but host tools still answer important questions. A Pod IP is usually routed through a CNI-provided path. A Service virtual IP is usually implemented by kube-proxy through iptables or nftables; its IPVS mode is deprecated since Kubernetes v1.35, and some CNI plugins replace kube-proxy altogether. ([Virtual IPs and Service Proxies](https://v1-35.docs.kubernetes.io/docs/reference/networking/virtual-ips/)) DNS inside the cluster is usually served by CoreDNS, while the node may use systemd-resolved or another resolver for its own lookups. When a pod cannot reach an API, you need to know which layer produced the failure before editing manifests.

Start outside the pod when the node itself looks suspicious. If the node cannot reach a registry, package mirror, external API, or internal DNS server, pods scheduled there may inherit the same path problem or a closely related policy problem. Host commands such as `ip route get`, `resolvectl status`, `dig`, `curl -v`, and firewall inspection can prevent a long detour through Deployment YAML. Once the host path is plausible, move into Kubernetes evidence with pod status, events, Services, EndpointSlices, and CoreDNS behavior.

```bash
# Illustrative Kubernetes evidence without shorthand aliases (cluster path only).
kubectl get pods -A -o wide
kubectl get events -n default
kubectl get svc,endpointslices -n default
kubectl get pods -n kube-system -l k8s-app=kube-dns -o wide
```

For one failing pod, `kubectl describe pod -n <namespace> <pod>` adds its conditions and events.

DNS failures are a classic place where host and pod views diverge. A node may resolve `example.com` through systemd-resolved, while a pod resolves through CoreDNS. CoreDNS may forward external names to the node's resolver, to a configured upstream resolver, or to cluster-specific rules. A useful sequence is to compare `getent` or `dig` on the node, a short-lived diagnostic pod query inside the cluster, and CoreDNS logs or events only after the answers differ. Do not assume the pod and node use the same resolver just because they run on the same machine.

```bash
# Illustrative disposable DNS probe pod using a tiny image with nslookup (cluster path only).
kubectl run dns-check \
  --rm -it \
  --image=busybox:1.36 \
  --restart=Never \
  -- nslookup kubernetes.default.svc.cluster.local
```

The full name matters here. The `nslookup` in this BusyBox image does not apply the pod's DNS search list to a name that contains a dot, so `kubernetes.default` fails with `NXDOMAIN` even when cluster DNS is healthy. ([BusyBox 1.36 source](https://github.com/mirror/busybox/blob/1_36_stable/networking/nslookup.c)) `cluster.local` is the usual cluster domain; yours may differ.

Service failures also need layered evidence. If a Service has no endpoints, the network is not the first problem; selectors, readiness, or pod labels are. If endpoints exist but a node cannot reach the Service IP, inspect kube-proxy mode and node packet-filter state. If a pod can reach the Service but external clients cannot, move outward to Ingress, load balancers, node ports, cloud security groups, and host firewalls. The same ladder applies, but each rung has a Kubernetes object paired with a Linux fact.

The best Kubernetes troubleshooting notes name both sides. Illustrative example: "CoreDNS is broken" is vague. "From pod `dns-check` in namespace `default`, `nslookup kubernetes.default.svc.cluster.local` times out; from node `worker-2`, `resolvectl query kubernetes.default.svc.cluster.local` is not relevant because that name is cluster-only; CoreDNS pods are running but their logs show upstream timeouts for external names" is actionable. It protects the team from mixing cluster DNS, node DNS, and public DNS into one confused bucket.

## Turning Evidence into an Escalation Note

The final skill in everyday networking work is deciding when the local investigation has enough evidence to involve another owner. Network, DNS, security, platform, and application teams all receive vague tickets during incidents. A vague ticket forces the receiver to rediscover the problem and often creates argument about ownership before anyone tests the next useful layer. A strong escalation note is short, but it contains the source host, destination name, destination address if known, port, command output summary, timestamps, and the reason you believe the next owner controls the failing layer.

For a DNS escalation, include the resolver that answered, the record type, the returned value, and the TTL. Saying "DNS still points to the old place" is weaker than saying "`dig app.example.com A @10.0.0.53` returned `192.0.2.20` with TTL 2400 at 13:10 UTC, while the authoritative server returned `192.0.2.30` with TTL 300." The second form gives the DNS owner enough data to check cache, forwarding, split-horizon policy, or zone publication without asking for the same commands again.

For a firewall or routing escalation, include both the positive and negative evidence. If `ss` proves the service is listening on `0.0.0.0:8443`, and `curl -v` from the same host succeeds through loopback, but a remote client times out and firewall counters increase on a deny rule, the security owner has a concrete starting point. If counters do not move, that fact is also useful because it suggests the packet may not be reaching the host firewall. Evidence that rules out a layer is as valuable as evidence that confirms one.

For an application escalation, include the protocol proof. A `curl -v` transcript that reaches `< HTTP/2 503` or `< HTTP/1.1 429` should shift the conversation away from basic reachability and toward service behavior, load balancer routing, dependency health, rate limiting, or authentication. This does not mean the network can never be involved after an HTTP response appears, but it means the next owner should start from a real application response rather than from a generic timeout report. The command output narrows the argument.

Escalation quality also protects rollback. If your note says which temporary rule was inserted, which DNS cache was flushed, or which service bind address was changed, another operator can reverse the experiment or check whether it drifted. If your note only says "tried firewall change," the next shift may inherit a modified system without knowing which assumption created it. Everyday tools are simple, but the professionalism comes from preserving the chain of evidence.

## Did You Know?

- **ICMP is more than ping.** RFC 792 defines ICMP messages such as Echo Reply and Time Exceeded, which is why both ping-style checks and TTL-based path discovery can produce useful network evidence.
- **`curl -v` separates client and server speech.** The `>` lines show request data sent by curl, while `<` lines show response data from the server, making it easier to tell transport failure from application response.
- **`ss` replaced many everyday `netstat` habits.** The `netstat` manual page calls its own tool mostly obsolete and points to `ss`, which comes from the iproute2 package.
- **DNS TTL is a countdown, not a promise of instant change.** A resolver can return an old value correctly until its cached record expires, so always record which resolver answered and what TTL remained.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|:---|:---|:---|
| Treating a successful ping as proof that an API is healthy | ICMP echo replies do not test TCP, TLS, HTTP headers, authentication, or application dependencies. | Use ping only for reachability evidence, then test the actual protocol with `curl -v` and read the status or failure mode. |
| Declaring a host down because ping fails | Firewalls, cloud networks, and appliances often block ICMP while allowing service ports. | Test the intended port with `curl`, `traceroute -T`, or another protocol-aware check before escalating the host as unreachable. |
| Ignoring bind addresses in `ss` output | A process can be active while listening only on loopback or the wrong interface. | Read the local address column first, then compare `127.0.0.1`, `0.0.0.0`, `*`, `[::]`, and specific interface addresses. |
| Using `dig` alone and missing local resolver policy | Applications may use NSS, `/etc/hosts`, mDNS, systemd-resolved routing, or split DNS behavior that a simple dig query does not fully exercise. | Compare `getent ahosts`, normal `dig`, `dig @resolver`, and `resolvectl status` when local and DNS-specific views differ. |
| Flushing firewall rules to test a theory | Flushes erase managed state and can break SSH, Kubernetes Services, container networking, or security baselines. | Inspect with `ufw status`, `iptables -S`, and `nft list ruleset`, then use only narrow reversible rules in a lab or approved change window. |
| Reading traceroute stars as certain packet loss | Intermediate routers may rate-limit or suppress probe replies while forwarding real traffic normally. | Look for persistent latency changes, destination behavior, and tests from multiple vantage points before blaming a middle hop. |
| Using `curl -k` as a permanent workaround | Disabling certificate verification can hide wrong endpoints, expired certificates, and trust-store problems. | Use `-k` only for a controlled experiment, then fix CA trust, certificate names, SNI, or mTLS material properly. |

## Quiz

**Test your understanding. Try to answer before revealing the solution.**

<details><summary>1. A service fails from one Linux host, but <code>ping -c 4 8.8.8.8</code> succeeds. What has that result proven, and what has it not proven?</summary>

It proves that the host could send ICMP Echo Requests to one public IP address and receive Echo Replies at that moment. It does not prove DNS, TCP port reachability, TLS trust, HTTP health, proxy behavior, or Kubernetes Service routing. The next check should match the failing path more closely, such as `getent ahosts`, `dig`, `tracepath`, or `curl -v` against the actual hostname and port.
</details>

<details><summary>2. You want to test a new load balancer at <code>203.0.113.10</code> before DNS points to it. <code>curl -H 'Host: app.example.com' https://203.0.113.10/</code> fails with a TLS error. Does that prove the load balancer is broken, and what do you run instead?</summary>

No. `curl` sent the `Host` header only after the TLS handshake, and the handshake itself carried no server name, so the load balancer could not choose the certificate for `app.example.com`. `curl` would also have checked the certificate against the IP address. Run `curl -v --resolve app.example.com:443:203.0.113.10 https://app.example.com/`. It connects to the new address and uses the real name for TLS and HTTP. A failure of that command is evidence about the load balancer.
</details>

<details><summary>3. From a remote worker, <code>curl -v http://db-01:8080/health</code> reports <code>Connection refused</code> at once. A colleague says a firewall would cause a timeout, so it cannot be the firewall. What do you check on <code>db-01</code>?</summary>

The colleague is half right. A `DROP` rule causes a timeout, but a `REJECT` rule sends an answer that `curl` reports as a refusal. Start with `sudo ss -ltnp 'sport = :8080'`. No line, or a line with `127.0.0.1:8080`, explains the refusal: nothing listens on the address the worker used. A line with `0.0.0.0:8080` or `*:8080` clears the bind address, so read the firewall counters with `sudo iptables -L INPUT -n -v --line-numbers` while the worker retries.
</details>

<details><summary>4. After a DNS change, <code>dig app.example.com @10.0.0.53</code> returns the old address with a TTL of 2400, and the authoritative server returns the new one with a TTL of 300. A teammate wants to flush every cache now. What does the evidence say, and what do you record first?</summary>

The zone is correct, and the resolver at `10.0.0.53` is serving a record it cached before the change. That is normal behavior, and the record will expire in at most 2400 seconds. Record both answers, both TTLs, the resolver address and the time before anyone flushes, because the flush destroys the only proof of why clients saw the old address. Flush if the failing clients use that resolver and cannot wait. The remaining 2400 also tells you that the old record had a longer TTL than the new one, which is worth lowering before the next planned change.
</details>

<details><summary>5. Over a VPN, <code>ping</code> works and small API calls succeed, but large responses hang. <code>tracepath</code> to the server ends with <code>pmtu 1400</code>. Which layer do you suspect, and why did <code>ping</code> not show it?</summary>

Suspect the path MTU. The tunnel accepts packets of at most 1400 bytes, while the hosts on both sides normally build packets of up to 1500 bytes. If the ICMP messages that report "packet too big" are filtered, large packets disappear and the transfer stalls. `ping` sends small packets by default, which fit through the tunnel, so it proves reachability only for small packets. Hand the `tracepath` output to the owner of the VPN.
</details>

<details><summary>6. During a node incident, someone proposes <code>iptables -F</code> to test whether the firewall is responsible. Why is that unsafe, and what should you do instead?</summary>

Flushing rules can erase SSH protection, Kubernetes service routing, container networking rules, NAT behavior, and security-managed policy. Start with read-only inspection: `iptables -V`, `iptables -S`, `iptables -L -n -v --line-numbers`, and `nft list ruleset` if nftables is involved. If a change is required, use a narrow reversible rule in a lab or approved window and document the matching rollback command.
</details>

<details><summary>7. (Cluster path) A pod cannot resolve <code>kubernetes.default</code>, but the node can resolve public names with systemd-resolved. What should you compare next?</summary>

You should compare pod DNS and cluster DNS evidence rather than treating the node's public resolver result as decisive. Check CoreDNS pods, Kubernetes Service and EndpointSlice objects for DNS, a disposable pod lookup such as `nslookup kubernetes.default`, and CoreDNS logs if the pod-side query fails. Node DNS and pod DNS can use different resolver paths.
</details>

## Hands-On Practice

All tasks below are host-only: a learner on the Killercoda `linux-0.5-networking-tools` ubuntu lab or any local Linux host with `sudo` can complete every task and verification without a Kubernetes cluster. The `kubectl` commands from the **Kubernetes Touch-Points** section form an optional cluster path for learners who already have a running cluster.

These exercises are written for the Killercoda Ubuntu lab or another disposable Linux environment. Do not run firewall-changing commands on a production host, a shared bastion, or a remote machine where you lack console access. The goal is not to memorize output; it is to collect evidence in an order that would be safe during a real incident and to explain what each command proves.

### Task 1: Five-Tool Checklist

**Exercise scenario:** a website is reported as slow or unavailable, and you need a first-pass investigation before escalating. Use the same target hostname for every step so the evidence stays comparable. You may replace `example.com` with a site you are allowed to test. The curl timeout keeps a broken endpoint from stalling your whole investigation. Before each command, say which layer it tests and what a success would *not* prove.

```bash
TARGET=example.com

getent ahosts "$TARGET"
dig "$TARGET"
ping -c 4 "$TARGET" || echo "no ICMP reply: test the real port before you call it down"
tracepath "$TARGET"
curl -v --connect-timeout 3 --max-time 10 "https://$TARGET/"
```

Some networks drop ICMP, including those of some cloud providers and lab platforms. If `ping` shows 100% packet loss and `curl` still returns a page, you have just seen why a failed ping does not prove an outage.

After running the checklist, write one sentence for each tool: what did it prove, what did it not prove, and what would you test next if it failed. This is the main muscle of the module. A clean `getent` result does not prove HTTPS. A clean ping does not prove HTTP. A curl response with a status code does not prove the application is healthy, but it does prove the request reached an HTTP-speaking endpoint.

<details><summary>Solution guidance for Task 1</summary>

A strong answer names the layer behind each result. `getent` proves the local application-like name path returned an address. `dig` gives DNS-specific evidence from the configured resolver. `ping` tests ICMP reachability but not the service port. `tracepath` gives path and MTU hints without proving application health. `curl -v` shows TCP, TLS, HTTP, headers, status, and body evidence for the real endpoint.
</details>

- [ ] I compared local name resolution with DNS-specific lookup for the same target. *(Host-only)*
- [ ] I recorded whether reachability evidence came from ICMP, path probing, or the actual HTTP endpoint. *(Host-only)*
- [ ] I can name the next layer to inspect for timeout, connection refused, TLS failure, and HTTP error responses. *(Host-only)*

### Task 2: DNS from Local Resolver to Delegation Path

**Exercise scenario:** a DNS change was made recently, and different clients disagree about the address for the same name. This task compares the local system view, a chosen recursive resolver, and the public delegation chain. Use a domain you control if possible, because authoritative answers and TTLs are easiest to interpret when you know the intended record.

```bash
NAME=example.com

getent ahosts "$NAME"
dig "$NAME" A
dig "$NAME" AAAA
dig @8.8.8.8 "$NAME" A
dig +trace "$NAME"
host "$NAME"
resolvectl status
```

Now create a disagreement yourself. This adds a name to the local hosts file and asks for it in two ways:

```bash
echo '192.0.2.20 dojo-web.test' | sudo tee -a /etc/hosts
getent ahosts dojo-web.test
dig +noall +comments @8.8.8.8 dojo-web.test
```

Before you read on, say which client on this machine would connect to `192.0.2.20`, and what the public resolver's `status` tells you. Then remove the line:

```bash
sudo sed -i '/dojo-web\.test/d' /etc/hosts
```

Focus on resolver identity and TTL. If your local resolver returns an old address with a high remaining TTL, that may explain why one environment is stale without proving the zone is wrong. If `dig +trace` reaches the expected authoritative answer but the local resolver disagrees, investigate cache, forwarding, split DNS, VPN domain routing, or systemd-resolved per-link settings. If the trace fails before the authoritative servers, delegation or public DNS configuration deserves attention.

<details><summary>Solution guidance for Task 2</summary>

A strong answer records the answer address, record type, resolver used, and TTL for each command. It does not simply say "DNS is wrong." It separates application-like local lookup through `getent`, DNS-specific lookup through `dig`, explicit resolver lookup through `dig @8.8.8.8`, delegation evidence through `dig +trace`, and systemd-resolved routing evidence through `resolvectl status`.

For `dojo-web.test`, `getent` returns `192.0.2.20`, so ordinary applications on this machine would try that address. The public resolver answers `NXDOMAIN`, because the name exists only in your hosts file. On Ubuntu a plain `dig dojo-web.test` would mislead you: it asks the local systemd-resolved stub, which also answers from `/etc/hosts`. The `SERVER` line in the `dig` output tells you who answered. If an application connects to an address that no DNS server knows, check `/etc/hosts` before you blame DNS.
</details>

- [ ] I captured the local system answer and at least one explicit resolver answer. *(Host-only)*
- [ ] I compared A and AAAA records instead of assuming IPv4 and IPv6 behave the same. *(Host-only)*
- [ ] I recorded TTLs and resolver addresses before clearing any cache. *(Host-only)*

### Task 3: One Narrow Firewall Rule, In and Out

**Exercise scenario:** you need to prove how a narrow host firewall rule changes one outbound connection without flushing any ruleset. The example blocks HTTP to one current address of example.com and then deletes the exact same rule. Run it only in a lab, keep another terminal open, and read the delete command before you insert the rule.

```bash
# Inspect first.
sudo iptables -V
sudo iptables -S OUTPUT

# Pick one IPv4 address of example.com and take a baseline.
TARGET_IP=$(dig +short example.com A | head -1)
curl -sS -o /dev/null -w '%{http_code}\n' --max-time 6 "http://$TARGET_IP/"
```

The baseline prints an HTTP status. An error status such as `403` is fine here: it proves that the connection works, and the server only dislikes a request for a bare IP address.

Now write three commands before you open the solution:

1. Insert one rule at the top of `OUTPUT` that rejects TCP to `$TARGET_IP` on port 80.
2. Show the rule with its packet counter.
3. Delete exactly that rule, without using its number.

Predict what `curl` will report while the rule is in place: a timeout or a refusal?

<details><summary>Hint for the rule</summary>

`-I OUTPUT 1` inserts at position 1. The match needs a protocol, a destination address and a destination port, in that order, and `-j REJECT` names the action. To delete a rule by its content, repeat the same words after `-D OUTPUT`, without the position.
</details>

<details><summary>Solution for Task 3</summary>

```bash
# Insert one narrow temporary rule.
sudo iptables -I OUTPUT 1 -p tcp -d "$TARGET_IP" --dport 80 -j REJECT

# Verify the effect with a bounded request.
curl -v --connect-timeout 3 --max-time 6 "http://$TARGET_IP/"

# The packet counter of the rule shows that this rule caused it.
sudo iptables -L OUTPUT -n -v --line-numbers
```

```bash
# Remove exactly the rule you inserted.
sudo iptables -D OUTPUT -p tcp -d "$TARGET_IP" --dport 80 -j REJECT
```

`curl` reports a refusal (exit status 7), not a timeout, because `REJECT` sends an error back; `DROP` would have stayed silent. The packet counter of the rule rose during the request, which proves that this rule caused the failure and not something else on the path.
</details>

Check that the chain is back to its first listing and that the baseline works again:

```bash
sudo iptables -S OUTPUT
curl -sS -o /dev/null -w '%{http_code}\n' --max-time 6 "http://$TARGET_IP/"
```

The point is not that example.com is special. The point is the pattern: inspect, insert one narrow rule, run one verification, and delete the exact rule. If your distribution uses iptables-nft, inspect `sudo nft list ruleset` afterward and notice how the compatibility command appears through nftables. If UFW is active, also compare `sudo ufw status numbered` before and after so you understand which layer is managing policy on your lab host.

A strong note for this task says that the chain changed by exactly one rule, that the counter rose, and that the listing matches the first one again. It also records whether `iptables -V` reported an `nf_tables` backend, because then `nft` shows the same rules.

- [ ] I inspected firewall state before changing anything. *(Host-only)*
- [ ] I inserted only a narrow temporary rule and verified its effect with a bounded request. *(Host-only)*
- [ ] I removed the exact rule and confirmed the chain returned to its prior shape. *(Host-only)*

### Task 4: Diagnose an Unknown Fault

**Exercise scenario:** a health endpoint on this machine should answer on port 8080, and a client reports that it does not work. The setup picks one of four faults at random, so reading it does not tell you which one you have. The client uses the machine's own network address, as a remote client would.

```bash
mkdir -p ~/net-lab
echo ok > ~/net-lab/health
HOST_IP=$(ip route get 8.8.8.8 | sed -n 's/.* src \([0-9.]*\).*/\1/p')
BIND=0.0.0.0

case $(shuf -n 1 -e 1 2 3 4) in
  1) BIND=127.0.0.1 ;;
  2) sudo iptables -I INPUT 1 -p tcp --dport 8080 -j DROP ;;
  3) sudo iptables -I INPUT 1 -p tcp --dport 8080 -j REJECT ;;
  4) mv ~/net-lab/health ~/net-lab/healthz ;;
esac

python3 -m http.server 8080 --bind "$BIND" --directory ~/net-lab >/dev/null 2>&1 &
unset BIND
sleep 1

curl -v --fail-with-body --connect-timeout 3 "http://$HOST_IP:8080/health"
```

Write down the symptom first: refused, timeout, or an HTTP status? One of these symptoms has two possible causes in this lab. Then collect evidence until only one cause is left, and answer: which layer is it, which line proves it, and what is the smallest repair?

<details><summary>Hint: which command answers which question</summary>

`sudo ss -ltnp 'sport = :8080'` shows whether a process listens, and on which address. `sudo iptables -L INPUT -n -v --line-numbers` shows the rules with packet counters; run `curl` again and see which counter rises. An HTTP status of any kind means that both of those layers work.
</details>

<details><summary>Worked solution for Task 4</summary>

| `curl -v` reports | `ss` shows | `iptables` shows | Layer and cause | Smallest repair |
|:---|:---|:---|:---|:---|
| Refused | `127.0.0.1:8080` | No rule for port 8080 | Service binding: loopback only | Start the server on the right address |
| Timeout | `0.0.0.0:8080` | `DROP` rule, counter rises | Host firewall discards silently | Delete that one rule |
| Refused | `0.0.0.0:8080` | `REJECT` rule, counter rises | Host firewall refuses | Delete that one rule |
| HTTP `404` | `0.0.0.0:8080` | No rule for port 8080 | Application: the path is missing | Restore the file |

Rows 1 and 3 look the same to the client, so `curl` alone cannot separate them. `ss` can. Collect both readings before you repair anything:

```bash
sudo ss -ltnp 'sport = :8080'
sudo iptables -L INPUT -n -v --line-numbers
```

Then make the one repair that your evidence supports, and repeat the client's request. The block below chooses by the same readings; `iptables -C` only checks whether a rule exists:

```bash
if ss -ltn 'sport = :8080' | grep -q '127.0.0.1:8080'; then
  pkill -f 'http.server 8080'
  sleep 1
  python3 -m http.server 8080 --bind 0.0.0.0 --directory ~/net-lab >/dev/null 2>&1 &
elif sudo iptables -C INPUT -p tcp --dport 8080 -j DROP 2>/dev/null; then
  sudo iptables -D INPUT -p tcp --dport 8080 -j DROP
elif sudo iptables -C INPUT -p tcp --dport 8080 -j REJECT 2>/dev/null; then
  sudo iptables -D INPUT -p tcp --dport 8080 -j REJECT
else
  mv ~/net-lab/healthz ~/net-lab/health
fi

sleep 1
curl -v --fail-with-body --connect-timeout 3 "http://$HOST_IP:8080/health"
```

The answer is now `200` with the body `ok`. Clean up below, then run the setup again to meet the other faults.
</details>

Clean up after each round:

```bash
pkill -f 'http.server 8080'
rm -r ~/net-lab
sudo iptables -S INPUT
```

The last command must not show a rule for port 8080.

- [ ] I named the layer from evidence before I changed anything. *(Host-only)*
- [ ] I can explain which command separates a loopback bind from a rejecting firewall, and why `curl` cannot. *(Host-only)*
- [ ] I made one repair, repeated the client's own request, and left no rule behind. *(Host-only)*
- [ ] *(Cluster path — optional)* I compared pod DNS with node DNS using `kubectl run dns-check`, or read the Kubernetes Touch-Points section as a worked example.

## Next Module

Next up: [System Essentials](../../system-essentials/) moves from everyday host operation into the Linux internals that explain processes, kernels, filesystems, and the low-level behavior behind the tools you have been using.

## Sources

- [ping(8) - Linux manual page](https://man7.org/linux/man-pages/man8/ping.8.html)
- [traceroute(8) - Linux manual page](https://man7.org/linux/man-pages/man8/traceroute.8.html)
- [tracepath(8) - Linux manual page](https://man7.org/linux/man-pages/man8/tracepath.8.html)
- [curl(1) - Linux manual page](https://man7.org/linux/man-pages/man1/curl.1.html)
- [ss(8) - Linux manual page](https://man7.org/linux/man-pages/man8/ss.8.html)
- [netstat(8) - Linux manual page](https://man7.org/linux/man-pages/man8/netstat.8.html)
- [getent(1) - Linux manual page](https://man7.org/linux/man-pages/man1/getent.1.html)
- [iptables-extensions(8) - Linux manual page, REJECT target](https://man7.org/linux/man-pages/man8/iptables-extensions.8.html)
- [iptables(8) - Linux manual page](https://man7.org/linux/man-pages/man8/iptables.8.html)
- [xtables-nft(8) - Linux manual page](https://man7.org/linux/man-pages/man8/xtables-nft.8.html)
- [BIND 9 Manual Pages: dig and host](https://bind9.readthedocs.io/en/v9.20.23/manpages.html)
- [ufw(8) - Ubuntu manual page](https://manpages.ubuntu.com/manpages/noble/man8/ufw.8.html)
- [nft(8) - Debian manual page](https://manpages.debian.org/trixie/nftables/nft.8.en.html)
- [RFC 791: Internet Protocol](https://www.rfc-editor.org/rfc/rfc791)
- [RFC 792: Internet Control Message Protocol](https://www.rfc-editor.org/rfc/rfc792)
- [RFC 1035: Domain Names - Implementation and Specification](https://www.rfc-editor.org/rfc/rfc1035)
- [RFC 9110: HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110)
- [RFC 9112: HTTP/1.1](https://www.rfc-editor.org/rfc/rfc9112)
- [curl Manual](https://curl.se/docs/manual.html)
- [Kubernetes: Virtual IPs and Service Proxies](https://v1-35.docs.kubernetes.io/docs/reference/networking/virtual-ips/)
- [Kubernetes: Troubleshooting Applications](https://kubernetes.io/docs/tasks/debug/debug-application/)
- [systemd-resolved.service manual](https://www.freedesktop.org/software/systemd/man/latest/systemd-resolved.service.html)
- [Netfilter nftables project](https://netfilter.org/projects/nftables/)

## Probe

```bash
bash <<'PROBE_END' 2>&1
set +e
mkdir -p /tmp/body && cd /tmp/body

cat > /tmp/ptyrun.py <<'PY'
import os,pty,select,sys,time,json
spec=json.load(open(sys.argv[1])); pid,fd=pty.fork()
if pid==0:
    os.environ.update(PS1='$ ',TERM='xterm'); os.execvp('bash',['bash','--norc','-i'])
import fcntl,struct,termios
fcntl.ioctl(fd,termios.TIOCSWINSZ,struct.pack('HHHH',24,110,0,0))
out=b''
def drain(t):
    global out
    end=time.time()+t
    while time.time()<end:
        r,_,_=select.select([fd],[],[],.1)
        if r:
            try: out+=os.read(fd,65536)
            except OSError: return
drain(.8)
for keys,wait in spec: os.write(fd,keys.encode()); drain(wait)
for _ in range(3):
    try: os.write(fd,b'exit\n'); drain(.4)
    except OSError: break
import re
text=out.decode(errors='replace').replace('\r','')
print(re.sub(r'\x1b[\[(][0-9;?]*[A-Za-z]|\x1b[=>]','',text)[:6000])
PY
run_pty() { printf '%s' "$1" > /tmp/spec.json; python3 /tmp/ptyrun.py /tmp/spec.json; }

kind create cluster --name kp5 --wait 90s >/tmp/kind.log 2>&1

echo; echo '##### body block 1 (page line 29)'; echo 'sudo apt update
sudo apt install -y iputils-ping iputils-tracepath traceroute curl bind9-dnsutils bind9-host iptables nftables ufw
'; echo '--- output'
{ sudo apt update
sudo apt install -y iputils-ping iputils-tracepath traceroute curl bind9-dnsutils bind9-host iptables nftables ufw

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
echo; echo '##### body block 2 (page line 98)'; echo '# Compare direct IP reachability with name-based reachability.
ping -c 4 8.8.8.8
ping -c 4 example.com

# Keep DNS out of the output when reverse lookups make the result noisy.
ping -n -c 4 8.8.8.8
'; echo '--- output'
{ # Compare direct IP reachability with name-based reachability.
ping -c 4 8.8.8.8
ping -c 4 example.com

# Keep DNS out of the output when reverse lookups make the result noisy.
ping -n -c 4 8.8.8.8

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
echo; echo '##### body block 3 (page line 120)'; echo '# Classic path probe. UDP is common, but firewalls may treat it differently from HTTPS.
traceroute example.com

# TCP probes are useful when you need the path to resemble HTTPS more closely.
# This mode needs root.
sudo traceroute -T -p 443 example.com

# Non-root path probing with path-MTU hints.
tracepath example.com
'; echo '--- output'
{ # Classic path probe. UDP is common, but firewalls may treat it differently from HTTPS.
traceroute example.com

# TCP probes are useful when you need the path to resemble HTTPS more closely.
# This mode needs root.
sudo traceroute -T -p 443 example.com

# Non-root path probing with path-MTU hints.
tracepath example.com

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
echo; echo '##### body block 4 (page line 179)'; echo '# Show the full conversation without hiding connection setup.
curl -v https://example.com/

# Show response headers and the body together.
curl -i https://example.com/

# Follow redirects while still surfacing failure as a nonzero exit.
curl -L --fail-with-body https://example.com/
'; echo '--- output'
{ # Show the full conversation without hiding connection setup.
curl -v https://example.com/

# Show response headers and the body together.
curl -i https://example.com/

# Follow redirects while still surfacing failure as a nonzero exit.
curl -L --fail-with-body https://example.com/

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
echo; echo '##### body block 5 (page line 201)'; echo '# Compare status, redirects and headers over HTTP and HTTPS.
curl -I http://example.com/
curl -I https://example.com/

# Test one specific server or ingress address under its real name.
IP=$(dig +short example.com A | head -1)
curl -v --resolve "example.com:443:$IP" https://example.com/

# Bound a test so it fails quickly during an incident.
curl --connect-timeout 3 --max-time 10 -v https://example.com/
'; echo '--- output'
{ # Compare status, redirects and headers over HTTP and HTTPS.
curl -I http://example.com/
curl -I https://example.com/

# Test one specific server or ingress address under its real name.
IP=$(dig +short example.com A | head -1)
curl -v --resolve "example.com:443:$IP" https://example.com/

# Bound a test so it fails quickly during an incident.
curl --connect-timeout 3 --max-time 10 -v https://example.com/

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
echo; echo '##### body block 6 (page line 220)'; echo '# Shape only: replace the files and the URL with those of your own lab.
curl -v \
  --cert ./client.crt \
  --key ./client.key \
  --cacert ./ca.crt \
  https://api.example.com/health
'; echo '--- output'
echo 'NOT RUN: placeholder files; the same flags ran against a local TLS server in run 51130830258'
echo; echo '##### body block 7 (page line 235)'; echo '# Listening TCP sockets, numeric addresses, process names when permitted.
sudo ss -ltnp

# Listening UDP sockets as well.
sudo ss -lunp

# Filter to one expected port.
sudo ss -ltnp '\''sport = :8080'\''
'; echo '--- output'
{ # Listening TCP sockets, numeric addresses, process names when permitted.
sudo ss -ltnp

# Listening UDP sockets as well.
sudo ss -lunp

# Filter to one expected port.
sudo ss -ltnp 'sport = :8080'

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
echo; echo '##### body block 8 (page line 265)'; echo '# Application-like local resolution through NSS. Each address appears once per socket type.
getent ahosts example.com

# DNS-focused lookup through the configured resolver.
dig example.com

# Compact answer view.
dig +short example.com A
dig +short example.com AAAA
'; echo '--- output'
{ # Application-like local resolution through NSS. Each address appears once per socket type.
getent ahosts example.com

# DNS-focused lookup through the configured resolver.
dig example.com

# Compact answer view.
dig +short example.com A
dig +short example.com AAAA

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
echo; echo '##### body block 9 (page line 286)'; echo '# Compare the local configured resolver with a chosen recursive resolver.
dig example.com
dig @8.8.8.8 example.com

# Ask for specific record types instead of relying on defaults.
dig example.com A
dig example.com AAAA
dig example.com CNAME
dig example.com MX
dig example.com TXT
'; echo '--- output'
{ # Compare the local configured resolver with a chosen recursive resolver.
dig example.com
dig @8.8.8.8 example.com

# Ask for specific record types instead of relying on defaults.
dig example.com A
dig example.com AAAA
dig example.com CNAME
dig example.com MX
dig example.com TXT

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
echo; echo '##### body block 10 (page line 305)'; echo '# Trace delegation from the root down toward the authoritative answer.
dig +trace example.com

# Find an authoritative server, then ask it directly.
NS=$(dig +short NS example.com | head -1)
dig @"$NS" example.com A

# Use host for a quick human-readable lookup.
host example.com
host -t MX example.com
'; echo '--- output'
{ # Trace delegation from the root down toward the authoritative answer.
dig +trace example.com

# Find an authoritative server, then ask it directly.
NS=$(dig +short NS example.com | head -1)
dig @"$NS" example.com A

# Use host for a quick human-readable lookup.
host example.com
host -t MX example.com

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
echo; echo '##### body block 11 (page line 322)'; echo '# Inspect systemd-resolved'\''s current view when it is present.
resolvectl status

# Query through resolved and include detail.
resolvectl query example.com

# Flush caches only in a disposable lab or after recording evidence.
sudo resolvectl flush-caches
'; echo '--- output'
{ # Inspect systemd-resolved's current view when it is present.
resolvectl status

# Query through resolved and include detail.
resolvectl query example.com

# Flush caches only in a disposable lab or after recording evidence.
sudo resolvectl flush-caches

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
echo; echo '##### body block 12 (page line 341)'; echo '# UFW read-only inspection.
sudo ufw status verbose
sudo ufw status numbered
sudo ufw show raw
'; echo '--- output'
{ # UFW read-only inspection.
sudo ufw status verbose
sudo ufw status numbered
sudo ufw show raw

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
echo; echo '##### body block 13 (page line 350)'; echo '# Inspect iptables without changing state.
sudo iptables -V
sudo iptables -S
sudo iptables -L -n -v --line-numbers
sudo iptables -t nat -L -n -v --line-numbers
'; echo '--- output'
{ # Inspect iptables without changing state.
sudo iptables -V
sudo iptables -S
sudo iptables -L -n -v --line-numbers
sudo iptables -t nat -L -n -v --line-numbers

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
echo; echo '##### body block 14 (page line 360)'; echo '# Inspect nftables state without flushing or editing.
sudo nft list ruleset
sudo nft list tables
sudo nft list ruleset | grep -n "dport 443"
'; echo '--- output'
{ # Inspect nftables state without flushing or editing.
sudo nft list ruleset
sudo nft list tables
sudo nft list ruleset | grep -n "dport 443"

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
echo; echo '##### body block 15 (page line 379)'; echo '# A compact first-pass host checklist.
TARGET=example.com
ip -brief addr
ip route get 8.8.8.8
getent ahosts "$TARGET"
dig "$TARGET"
ping -c 4 "$TARGET"
tracepath "$TARGET"
curl -v --connect-timeout 3 --max-time 10 "https://$TARGET/"

# On the machine that should serve the traffic
sudo ss -ltnp
'; echo '--- output'
{ # A compact first-pass host checklist.
TARGET=example.com
ip -brief addr
ip route get 8.8.8.8
getent ahosts "$TARGET"
dig "$TARGET"
ping -c 4 "$TARGET"
tracepath "$TARGET"
curl -v --connect-timeout 3 --max-time 10 "https://$TARGET/"

# On the machine that should serve the traffic
sudo ss -ltnp

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
echo; echo '##### body block 16 (page line 412)'; echo '# Illustrative Kubernetes evidence without shorthand aliases (cluster path only).
kubectl get pods -A -o wide
kubectl get events -n default
kubectl get svc,endpointslices -n default
kubectl get pods -n kube-system -l k8s-app=kube-dns -o wide
'; echo '--- output'
{ # Illustrative Kubernetes evidence without shorthand aliases (cluster path only).
kubectl get pods -A -o wide
kubectl get events -n default
kubectl get svc,endpointslices -n default
kubectl get pods -n kube-system -l k8s-app=kube-dns -o wide

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
echo; echo '##### body block 17 (page line 424)'; echo '# Illustrative disposable DNS probe pod using a tiny image with nslookup (cluster path only).
kubectl run dns-check \
  --rm -it \
  --image=busybox:1.36 \
  --restart=Never \
  -- nslookup kubernetes.default.svc.cluster.local
'; echo '--- output'
{ # Illustrative disposable DNS probe pod using a tiny image with nslookup (cluster path only).
kubectl run dns-check \
  --rm -it \
  --image=busybox:1.36 \
  --restart=Never \
  -- nslookup kubernetes.default.svc.cluster.local

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
echo '##### kind'
kubectl run dns-check --rm -i --image=busybox:1.36 --restart=Never -- nslookup kubernetes.default.svc.cluster.local </dev/null; echo rc=$?; kind delete cluster --name kp5
echo; echo '##### 0.3 terminal examples, one interactive shell'
sudo apt-get update -qq >/dev/null 2>&1; sudo apt-get install -y -qq htop >/dev/null 2>&1
cat > /tmp/term3.py <<'PY'
import fcntl, os, pty, re, select, struct, sys, termios, time
def session(steps, hangup=False):
    pid, fd = pty.fork()
    if pid == 0:
        os.environ.update(PS1='$ ', TERM='xterm')
        os.execvp('bash', ['bash', '--norc', '-i'])
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack('HHHH', 20, 100, 0, 0))
    out = b''
    def drain(t):
        nonlocal out
        end = time.time() + t
        while time.time() < end:
            if select.select([fd], [], [], .1)[0]:
                try: out += os.read(fd, 65536)
                except OSError: return
    drain(.8)
    for keys, wait in steps:
        os.write(fd, keys.encode()); drain(wait)
    if hangup: os.close(fd); time.sleep(2)
    else:
        for _ in range(3):
            try: os.write(fd, b'exit\n'); drain(.4)
            except OSError: break
    text = re.sub(r'\x1b\[[0-9;?]*[A-Za-z]|\x1b[()][A-Z0-9]|\x1b[=>]', '', out.decode(errors='replace')).replace('\r', '')
    print(text)
Z, C = '\x1a', '\x03'
os.chdir('/tmp'); os.path.exists('nohup.out') and os.remove('nohup.out')
print('--- lesson, in order')
session([('ps\n', .8), ('sleep 300 &\n', .6), ('kill "$!"\n', .6), ('sleep 300 &\n', .6), ('kill -KILL "$!"\n', .6), ('jobs\n', .5),
         ('sleep 300 &\n', .5), ('sleep 301 &\n', .5), ('pgrep -a -P $$ sleep\n', .6), ('pkill -P $$ sleep\n', .6), ('jobs\n', .5),
         ('sleep 120 & PID=$!\n', .5), ('kill "$PID"\n', .6), ('ps -p "$PID"\n', .6),
         ('sleep 300 &\n', .6), ('jobs\n', .6), ('kill %1\n', .6), ('jobs\n', .5),
         ('sleep 300\n', .8), (Z, .8), ('jobs\n', .6), ('bg\n', .6), ('fg\n', .6), (C, .8),
         ('nohup sleep 300 &\n', .8), ('ls -l nohup.out\n', .6), ('nohup sleep 300 > /tmp/my-output.log 2>&1 &\n', .8), ('cat /tmp/my-output.log\n', .6),
         ('disown -h %1\n', .6), ('jobs\n', .6), ('kill %1 %2\n', .8), ('jobs\n', .5)])
print('--- htop: F5 tree, / search, q'); session([('htop\n', 2), ('\x1b[15~', 1.5), ('/', .6), ('dockerd', 1), ('\x1b', .8), ('q', .8), ('echo HTOP_EXIT $?\n', .5)])
print('--- hangup'); session([('sleep 7345 &\n', .5), ('sleep 7346 & disown -h %2\n', .5), ('nohup sleep 7347 &\n', .8), ('jobs\n', .5)], hangup=True)
PY
python3 /tmp/term3.py | cut -c1-110
echo "still running after the terminal went away:"; pgrep -a -f '^sleep 734[567]$'; pkill -f '^sleep 734[567]$'
systemd-analyze cat-config systemd/logind.conf | grep -i KillUser
echo '--- PID 1 part with a terminal'
cat > /tmp/term7.py <<'PY'
import sys; sys.argv = ['x']
src = open('/tmp/term3.py').read().split("print('--- lesson")[0]
exec(src)
session([('sudo -v\n', .8), ('sudo unshare --pid --fork --mount-proc sleep 777 &\n', .4), ('INNER=$!\n', 1.2),
         ('while CHILD=$(pgrep -P "$INNER"); do INNER=$CHILD; done\n', .8), ('ps -p "$INNER" -o pid,ppid,cmd\n', .6), ('grep NSpid /proc/$INNER/status\n', .5),
         ('sudo kill -TERM "$INNER"; sleep 2; ps -p "$INNER" -o pid,stat,cmd\n', 3), ('sudo kill -KILL "$INNER"; sleep 1; ps -p "$INNER" -o pid,stat,cmd || echo "PID $INNER is gone."\n', 2.2),
         ('sleep 100 &\n', .4), ('sleep 200 &\n', .4), ('sleep 300 &\n', .4), ('jobs\n', .5), ('fg %2\n', .6), (Z, .7), ('bg %2\n', .5), ('kill %1 %2 %3\n', .8), ('jobs\n', .5)])
PY
python3 /tmp/term7.py | cut -c1-110

echo; echo '##### FAULT 1'
{ mkdir -p ~/net-lab
echo ok > ~/net-lab/health
HOST_IP=$(ip route get 8.8.8.8 | sed -n 's/.* src \([0-9.]*\).*/\1/p')
BIND=0.0.0.0

case 1 in
  1) BIND=127.0.0.1 ;;
  2) sudo iptables -I INPUT 1 -p tcp --dport 8080 -j DROP ;;
  3) sudo iptables -I INPUT 1 -p tcp --dport 8080 -j REJECT ;;
  4) mv ~/net-lab/health ~/net-lab/healthz ;;
esac

python3 -m http.server 8080 --bind "$BIND" --directory ~/net-lab >/dev/null 2>&1 &
unset BIND
sleep 1

curl -v --fail-with-body --connect-timeout 3 "http://$HOST_IP:8080/health"

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
{ sudo ss -ltnp 'sport = :8080'
sudo iptables -L INPUT -n -v --line-numbers

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
{ if ss -ltn 'sport = :8080' | grep -q '127.0.0.1:8080'; then
  pkill -f 'http.server 8080'
  sleep 1
  python3 -m http.server 8080 --bind 0.0.0.0 --directory ~/net-lab >/dev/null 2>&1 &
elif sudo iptables -C INPUT -p tcp --dport 8080 -j DROP 2>/dev/null; then
  sudo iptables -D INPUT -p tcp --dport 8080 -j DROP
elif sudo iptables -C INPUT -p tcp --dport 8080 -j REJECT 2>/dev/null; then
  sudo iptables -D INPUT -p tcp --dport 8080 -j REJECT
else
  mv ~/net-lab/healthz ~/net-lab/health
fi

sleep 1
curl -v --fail-with-body --connect-timeout 3 "http://$HOST_IP:8080/health"

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
{ pkill -f 'http.server 8080'
rm -r ~/net-lab
sudo iptables -S INPUT

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
echo; echo '##### FAULT 2'
{ mkdir -p ~/net-lab
echo ok > ~/net-lab/health
HOST_IP=$(ip route get 8.8.8.8 | sed -n 's/.* src \([0-9.]*\).*/\1/p')
BIND=0.0.0.0

case 2 in
  1) BIND=127.0.0.1 ;;
  2) sudo iptables -I INPUT 1 -p tcp --dport 8080 -j DROP ;;
  3) sudo iptables -I INPUT 1 -p tcp --dport 8080 -j REJECT ;;
  4) mv ~/net-lab/health ~/net-lab/healthz ;;
esac

python3 -m http.server 8080 --bind "$BIND" --directory ~/net-lab >/dev/null 2>&1 &
unset BIND
sleep 1

curl -v --fail-with-body --connect-timeout 3 "http://$HOST_IP:8080/health"

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
{ sudo ss -ltnp 'sport = :8080'
sudo iptables -L INPUT -n -v --line-numbers

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
{ if ss -ltn 'sport = :8080' | grep -q '127.0.0.1:8080'; then
  pkill -f 'http.server 8080'
  sleep 1
  python3 -m http.server 8080 --bind 0.0.0.0 --directory ~/net-lab >/dev/null 2>&1 &
elif sudo iptables -C INPUT -p tcp --dport 8080 -j DROP 2>/dev/null; then
  sudo iptables -D INPUT -p tcp --dport 8080 -j DROP
elif sudo iptables -C INPUT -p tcp --dport 8080 -j REJECT 2>/dev/null; then
  sudo iptables -D INPUT -p tcp --dport 8080 -j REJECT
else
  mv ~/net-lab/healthz ~/net-lab/health
fi

sleep 1
curl -v --fail-with-body --connect-timeout 3 "http://$HOST_IP:8080/health"

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
{ pkill -f 'http.server 8080'
rm -r ~/net-lab
sudo iptables -S INPUT

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
echo; echo '##### FAULT 3'
{ mkdir -p ~/net-lab
echo ok > ~/net-lab/health
HOST_IP=$(ip route get 8.8.8.8 | sed -n 's/.* src \([0-9.]*\).*/\1/p')
BIND=0.0.0.0

case 3 in
  1) BIND=127.0.0.1 ;;
  2) sudo iptables -I INPUT 1 -p tcp --dport 8080 -j DROP ;;
  3) sudo iptables -I INPUT 1 -p tcp --dport 8080 -j REJECT ;;
  4) mv ~/net-lab/health ~/net-lab/healthz ;;
esac

python3 -m http.server 8080 --bind "$BIND" --directory ~/net-lab >/dev/null 2>&1 &
unset BIND
sleep 1

curl -v --fail-with-body --connect-timeout 3 "http://$HOST_IP:8080/health"

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
{ sudo ss -ltnp 'sport = :8080'
sudo iptables -L INPUT -n -v --line-numbers

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
{ if ss -ltn 'sport = :8080' | grep -q '127.0.0.1:8080'; then
  pkill -f 'http.server 8080'
  sleep 1
  python3 -m http.server 8080 --bind 0.0.0.0 --directory ~/net-lab >/dev/null 2>&1 &
elif sudo iptables -C INPUT -p tcp --dport 8080 -j DROP 2>/dev/null; then
  sudo iptables -D INPUT -p tcp --dport 8080 -j DROP
elif sudo iptables -C INPUT -p tcp --dport 8080 -j REJECT 2>/dev/null; then
  sudo iptables -D INPUT -p tcp --dport 8080 -j REJECT
else
  mv ~/net-lab/healthz ~/net-lab/health
fi

sleep 1
curl -v --fail-with-body --connect-timeout 3 "http://$HOST_IP:8080/health"

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
{ pkill -f 'http.server 8080'
rm -r ~/net-lab
sudo iptables -S INPUT

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
echo; echo '##### FAULT 4'
{ mkdir -p ~/net-lab
echo ok > ~/net-lab/health
HOST_IP=$(ip route get 8.8.8.8 | sed -n 's/.* src \([0-9.]*\).*/\1/p')
BIND=0.0.0.0

case 4 in
  1) BIND=127.0.0.1 ;;
  2) sudo iptables -I INPUT 1 -p tcp --dport 8080 -j DROP ;;
  3) sudo iptables -I INPUT 1 -p tcp --dport 8080 -j REJECT ;;
  4) mv ~/net-lab/health ~/net-lab/healthz ;;
esac

python3 -m http.server 8080 --bind "$BIND" --directory ~/net-lab >/dev/null 2>&1 &
unset BIND
sleep 1

curl -v --fail-with-body --connect-timeout 3 "http://$HOST_IP:8080/health"

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
{ sudo ss -ltnp 'sport = :8080'
sudo iptables -L INPUT -n -v --line-numbers

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
{ if ss -ltn 'sport = :8080' | grep -q '127.0.0.1:8080'; then
  pkill -f 'http.server 8080'
  sleep 1
  python3 -m http.server 8080 --bind 0.0.0.0 --directory ~/net-lab >/dev/null 2>&1 &
elif sudo iptables -C INPUT -p tcp --dport 8080 -j DROP 2>/dev/null; then
  sudo iptables -D INPUT -p tcp --dport 8080 -j DROP
elif sudo iptables -C INPUT -p tcp --dport 8080 -j REJECT 2>/dev/null; then
  sudo iptables -D INPUT -p tcp --dport 8080 -j REJECT
else
  mv ~/net-lab/healthz ~/net-lab/health
fi

sleep 1
curl -v --fail-with-body --connect-timeout 3 "http://$HOST_IP:8080/health"

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
{ pkill -f 'http.server 8080'
rm -r ~/net-lab
sudo iptables -S INPUT

} </dev/null >/tmp/o 2>&1; rc=$?; cut -c1-200 /tmp/o | head -${HEAD:-45}; echo "[rc $rc]"
PROBE_END
```
