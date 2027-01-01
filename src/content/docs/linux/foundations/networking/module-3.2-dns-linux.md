---
citations_verified: true
revision_pending: false
title: "Module 3.2: DNS in Linux"
slug: linux/foundations/networking/module-3.2-dns-linux
sidebar:
  order: 3
lab:
  id: "linux-3.2-dns"
  url: "https://killercoda.com/kubedojo/scenario/linux-3.2-dns"
  duration: "30 min"
  difficulty: "intermediate"
  environment: "ubuntu"
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 80–110 minutes (long-form read + hands-on exercise)
>
> **Prerequisites**: See [Prerequisites](#prerequisites) below

## Prerequisites

Finish [Module 3.1: TCP/IP Essentials](../module-3.1-tcp-ip-essentials/) first. You should know what an IP address, a port, UDP and TCP are, and be able to read command output in a terminal.

The commands of the lesson only read. The exercise needs `sudo` and a disposable virtual machine with Ubuntu 24.04 or 26.04 LTS. The lesson was checked on Ubuntu 24.04 LTS. Other distributions use the same ideas, but the service that manages DNS may be a different one.

You do **not** need a Kubernetes cluster. One section explains DNS in a Pod, and Task 4 of the exercise is an optional practice for it with a small local cluster.

## Learning Outcomes

After this module, you will be able to:

- **Trace** a name lookup on a Linux host from the program to the DNS server, and name the file or service that decides each step.
- **Predict** which names a resolver asks for from `search` and `ndots`, and **evaluate** a change of these settings.
- **Diagnose** a wrong, missing or slow answer by comparing the system lookup, a direct DNS query, and a query to a chosen server.
- **Locate** the place that keeps an old address, and **plan** a DNS change around its TTL.
- **Debug** name resolution in a Kubernetes Pod by separating the Pod's resolver file, the cluster DNS service, and the upstream servers.

## Why This Module Matters

In the Facebook 2021 BGP outage <!-- incident-xref: facebook-2021-bgp -->, the company's DNS servers [were still running, but nobody could reach them](https://engineering.fb.com/2021/10/05/networking-traffic/outage-details/), because the routes to them had been withdrawn. For users it looked like a DNS failure. The cause was one layer lower.

Small systems have the same problem every day. "DNS is broken" can mean a forgotten line in a local file, a wrong search domain, a server that does not answer, a cache, or a program that never asked DNS at all. All of them can end in the same error message.

This module treats a lookup as a path with stations. At each station, one file or one service makes a decision, and one command shows you that decision. When you know the stations, you stop guessing: you find the first one where the result differs from what you expect.

## 1. The Path from a Name to an Address

A program that wants to connect to `api.example.com` needs an IP address. Most programs do not speak DNS themselves. They call [`getaddrinfo()`](https://man7.org/linux/man-pages/man3/getaddrinfo.3.html), a function of the C library. The library then reads the **Name Service Switch**, the file `/etc/nsswitch.conf`. Its `hosts` line names the sources and [their order](https://man7.org/linux/man-pages/man5/nsswitch.conf.5.html):

```bash
grep '^hosts:' /etc/nsswitch.conf
```

On a server, the answer is often `hosts: files dns`. `files` means `/etc/hosts`. `dns` means: ask the servers that `/etc/resolv.conf` names. The library stops at the first source that has an answer.

```mermaid
flowchart TD
    A["Program calls getaddrinfo()<br/>for api.example.com"] --> N["/etc/nsswitch.conf<br/>hosts: files dns"]
    N --> F{"files: is the name<br/>in /etc/hosts?"}
    F -- "yes" --> R1["Address from /etc/hosts<br/>DNS is not asked"]
    F -- "no" --> C["dns: read /etc/resolv.conf<br/>servers, search list, options"]
    C --> S["Ask the first nameserver<br/>on Ubuntu: 127.0.0.53, a local service"]
    S --> U["The local service asks<br/>the DNS server of the network"]
    U --> R2["Address from DNS"]
```

You may meet other sources on this line. `mdns4_minimal` finds devices on the local network. `mymachines` finds local containers of systemd. [`resolve`](https://man7.org/linux/man-pages/man8/nss-resolve.8.html) asks the service `systemd-resolved` directly, without `/etc/resolv.conf`. It usually stands as `resolve [!UNAVAIL=return] dns`. The part in brackets is a rule: if the service gave any answer, even "not found", stop here. The `dns` source after it is then used only when the service is not running.

### Ask the Way Programs Ask

`getent` sends a name through the same path as a program:

```bash
getent ahosts example.com
```

Each address appears three times, once for each socket type. The first line is the address that most programs try first. If nothing is found, `getent` prints nothing and exits with status 2.

You will often see `getent hosts` instead. It uses [an older function](https://man7.org/linux/man-pages/man1/getent.1.html) that returns one address family only. For a name with IPv4 and IPv6 addresses it can show just the IPv6 ones, and you may think that the IPv4 address is missing. Prefer `ahosts`.

`getent` is not proof for every program. A program can bring its own resolver. Programs in Go [prefer one that is written in Go](https://pkg.go.dev/net#hdr-Name_Resolution), and web browsers may use an encrypted DNS service of their choice. When `getent` is right and the program is wrong, ask how that program resolves names.

### `/etc/hosts`: Fast, Local and Easy to Forget

[`/etc/hosts`](https://man7.org/linux/man-pages/man5/hosts.5.html) is a table of addresses and names:

```text
127.0.0.1       localhost
10.0.0.50       database.internal  database
```

An entry works on this machine only, and within a few seconds. That is useful for a test or an emergency. It is dangerous afterwards, because it has no expiry date. When the DNS record changes, this machine keeps the old address, and nobody sees a failed query, because there is no query. If you add an entry, write down who removes it and when.

> **Pause and predict:** `/etc/hosts` on an application server contains `10.0.0.150 legacy-api.example.com`. The DNS record now says `10.0.0.151`. The `hosts` line is `files dns`. An engineer restarts the application, and then restarts the DNS server. Which address does the application use after that?

<details>
<summary>Check your prediction</summary>

Still `10.0.0.150`. `files` comes first and has an answer, so the library never reaches DNS. Neither restart touches the file. This is the reason to find the station before you repair anything: two restarts cost time and possibly an outage, and could not have helped.
</details>

## 2. `/etc/resolv.conf`: Servers, Search List and Options

When the library asks DNS, [`/etc/resolv.conf`](https://man7.org/linux/man-pages/man5/resolv.conf.5.html) tells it how. A file for a machine in a company network could look like this:

```text
nameserver 10.0.0.2
nameserver 10.0.0.3
search corp.example
options timeout:2 attempts:2
```

| Keyword | Meaning |
|---|---|
| `nameserver` | Address of a DNS server. Up to three are used, in this order. |
| `search` | Domains that are added to short names. If the line appears twice, the last one counts. |
| `options ndots:n` | How many dots a name needs to be tried as it is first. The default is 1. |
| `options timeout:n` | Seconds to wait for one server before the next one is asked. The default is 5. |
| `options attempts:n` | How many rounds through the server list. The default is 2. |

### The Second Server Is Not a Load Balancer

glibc, the C library of Ubuntu, Debian and Fedora, asks the servers one after the other, unless `options rotate` tells it to take turns. It goes to the second server only when the first one does not give a usable reply. If the first server is silent and `timeout` has its default value, every lookup waits five seconds, and then it works. Users report "slow", not "broken", and a check that only asks "does the name resolve?" stays green. The search list in the next part multiplies the delay, because the library waits again for every name. In our test, one lookup that tried four names took 20 seconds.

A server that answers "this name does not exist" has given a usable reply. The second server is not asked. So two servers with different contents do not complete each other: the first one decides.

### The Search List and `ndots`

You can type `db` instead of `db.corp.example` because the library tries the domains of the `search` line. The option `ndots` decides the order:

- The name has **fewer** dots than `ndots`: try the search domains first, and the name as it is last.
- The name has **at least** `ndots` dots: try the name as it is first, and the search domains only if that fails.
- The name ends with a dot: it is complete. Nothing is added.

The library stops at the first name that exists. With the default `ndots:1`, only names without a dot go through the search list first. Kubernetes writes `ndots:5` into its Pods. This is a file from a Pod in the namespace `staging`:

```text
nameserver 10.96.0.10
search staging.svc.cluster.local svc.cluster.local cluster.local
options ndots:5
```

| The program asks for | Dots | Names that the library tries, in order |
|---|---|---|
| `api` | 0 | **`api.staging.svc.cluster.local`** |
| `api.prod` | 1 | `api.prod.staging.svc.cluster.local`, **`api.prod.svc.cluster.local`** |
| `www.example.com` | 2 | `www.example.com.staging.svc.cluster.local`, `www.example.com.svc.cluster.local`, `www.example.com.cluster.local`, **`www.example.com`** |
| `www.example.com.` | ends with a dot | **`www.example.com`** |

The bold name exists, and the search ends there. The table assumes a Service `api` in both namespaces. Real lists are often longer, because the search domains of the node are added at the end. Look at the third row: three names must fail before the right one is asked. The library asks for each name twice, once for IPv4 and once for IPv6, so one lookup sends eight questions instead of two. Every lookup of an external name pays for this.

You have three ways to avoid the cost, and each has a price:

| Change | Gain | Price |
|---|---|---|
| Write the final dot: `www.example.com.` | One name, no guessing | Some programs reject the dot, or pass it on to the certificate check or the HTTP host name. Test your program. |
| Lower `ndots` for this workload | All external names with enough dots get cheaper | Shortened internal names with that many dots, such as `api.prod.svc` with `ndots:2`, now fail once before they work, and with musl they do not work at all (see below). Full Service names, such as `api.prod.svc.cluster.local`, still work, and the library now tries them first. |
| Look up less often: reuse connections, use a cache near the client | Fewer questions of every kind | More state that can hold an old address. |

> **Pause and predict:** The file of the Pod above gets a second `nameserver` with the same content, and later the first one falls silent. How long does a lookup of `api.prod` take now? How long does it take with the full name and a final dot?

<details>
<summary>Check your prediction</summary>

About ten seconds. The library tries two names, `api.prod.staging.svc.cluster.local` and `api.prod.svc.cluster.local`. For each one it asks the silent server first and waits five seconds. With the full name and a final dot there is only one name, so the lookup takes about five seconds.

The shorter list halves the delay, but it repairs nothing. The repair is a first server that answers. The example shows why the same dead server hurts one program much more than another: the delay depends on the names that a program uses.
</details>

### Not Every C Library Does the Same

Alpine Linux uses musl instead of glibc. [Two differences](https://wiki.musl-libc.org/functional-differences-from-glibc.html) matter here. musl asks all nameservers at the same time and takes the first answer. And if a name has at least `ndots` dots, musl tries it only as it is and never goes back to the search list. The same `/etc/resolv.conf` can therefore work in a Debian image and fail in an Alpine image. Test in the image that has the problem.

## 3. `systemd-resolved`: The DNS Server on Your Own Machine

Look at the file on your machine:

```bash
ls -l /etc/resolv.conf
grep -v '^#' /etc/resolv.conf
```

On Ubuntu it is a link to `/run/systemd/resolve/stub-resolv.conf`, and the only server is `127.0.0.53`. That address belongs to [`systemd-resolved`](https://man7.org/linux/man-pages/man8/systemd-resolved.service.8.html), a service on this machine. It takes your question, forwards it to the right DNS server, and keeps the answer in a cache.

Do not edit this file. The service writes it again. Change the owner of the setting instead: on Ubuntu Server that is usually [netplan](https://netplan.readthedocs.io/en/stable/netplan-yaml/), on a desktop NetworkManager. To see the servers that are really in use, ask the service:

```bash
resolvectl status --no-pager
```

The output has a section for each network link. This matters on a machine with a VPN, because each link can have its own DNS servers and domains. A domain with a `~` in front is a **routing domain**: questions for names below it go to the servers of this link. The [closest match wins](https://man7.org/linux/man-pages/man8/systemd-resolved.service.8.html). Names that match no domain go to the links that are marked as default route. So "the DNS server of this machine" may be the wrong question. Ask which server gets *this name*.

### Three Things That Surprise People

**The service reads `/etc/hosts` too.** Many texts say that `dig` ignores `/etc/hosts`. `dig` itself does. But on Ubuntu it asks `127.0.0.53`, and the service answers from `/etc/hosts` before it asks any DNS server. You can see it without changing anything, because Ubuntu's file contains the name `ip6-allnodes`:

```bash
grep ip6-allnodes /etc/hosts
dig +short AAAA ip6-allnodes
```

`dig` prints `ff02::1`, although no DNS server on the internet has this name. So if `getent` and `dig` agree, the DNS record is not proved. Only a question to a named server skips your machine.

**The search list still belongs to the C library.** The service offers its search domains in the file, but it [never adds them to a name that contains a dot](https://man7.org/linux/man-pages/man8/systemd-resolved.service.8.html), and it ignores `ndots`.

**The cache obeys the TTL.** The service drops an answer when its lifetime is over, unless an administrator has set [`StaleRetentionSec`](https://man7.org/linux/man-pages/man5/resolved.conf.5.html). If a machine uses an old address for much longer than the TTL allows, this cache is not your suspect. Section 5 lists better ones.

## 4. The Tools and What Each One Proves

| Command | Who is asked | What it proves | What it does not prove |
|---|---|---|---|
| `getent ahosts NAME` | The whole path of the C library | What most programs get | Where the answer came from |
| `resolvectl query NAME` | `systemd-resolved` | The link that was used, and whether the data came from the network, the cache or a local file | What programs get if `files` answers first |
| `dig NAME` | The servers in `/etc/resolv.conf`, in order, until one answers | What the server in the `SERVER` line says, with status and TTL | The state of the DNS record, if this server is local or has a cache |
| `dig +search NAME` | The same servers, with the search list | Whether the short name works | What programs get |
| `dig @SERVER NAME` | Exactly this server | What this server says | That your programs ever ask it |

`dig` does [not use the search list](https://bind9.readthedocs.io/en/stable/manpages.html#dig-dns-lookup-utility) unless you add `+search`. A plain `dig db` therefore fails on a machine where `db` works in every program. That is no fault.

`nslookup` and `host` also ask a DNS server directly and skip the C library. They are fine for a quick look. This module uses `dig`, because it shows the status, the lifetime and the server in every answer.

### Read the Whole Answer

```bash
dig example.com
```

This is a shortened answer from an Ubuntu machine. Your addresses and times will differ:

```text
;; ->>HEADER<<- opcode: QUERY, status: NOERROR, id: 14325
;; flags: qr rd ra; QUERY: 1, ANSWER: 2, AUTHORITY: 0, ADDITIONAL: 1
...
;; ANSWER SECTION:
example.com.		101	IN	A	172.66.147.243
example.com.		101	IN	A	104.20.23.154

;; Query time: 1 msec
;; SERVER: 127.0.0.53#53(127.0.0.53) (UDP)
```

These parts carry the evidence:

- **`status`** says what kind of answer this is. See the next table.
- **`101`** is the TTL: how many more seconds this answer may be kept. Run the command again after two seconds. If the number has gone down, the answer comes from a cache.
- **`SERVER`** says who answered. Here it is the local service, not the server of the network.
- **`(UDP)`** is the transport. If an answer is too big for UDP, the server marks it as cut off, and [the client repeats the question over TCP](https://www.rfc-editor.org/rfc/rfc7766.html). A firewall that lets only UDP port 53 pass breaks exactly the big answers.
- A line with **`CNAME`**, not in this example, means that the name is an alias. The next lines show where it leads. Each step has its own TTL and often another owner, so find the first step that is wrong.

| What `dig` shows | Meaning | What a program reports |
|---|---|---|
| `NOERROR` with an answer | The record exists | It gets an address and tries to connect, which can still fail |
| `NOERROR` with `ANSWER: 0` | The name exists, but not this record type | `No address associated with hostname`, if neither an `A` nor an `AAAA` record exists |
| `NXDOMAIN` | The server says: this name does not exist | `Name or service not known` |
| `SERVFAIL` | The server tried and could not find out | `Temporary failure in name resolution` |
| `REFUSED` | The server does not want to answer you | `Temporary failure in name resolution` |
| `connection refused` | Something answered with a refusal: no DNS server listens on this address, or a firewall rejects the question | `Temporary failure in name resolution`, at once |
| `timed out` | No answer at all | `Temporary failure in name resolution`, after 10 seconds with one server and the default options |

The right column shows the usual texts of glibc. The difference between the last two texts is worth remembering. "Name or service not known" is a definite *no*: check the spelling, the search list, `/etc/nsswitch.conf` and the record. "Temporary failure" is *no usable answer*: check the servers and the way to them.

To see how the public DNS finds a name, `dig +trace` starts at the root servers and follows each referral itself:

```bash
dig +trace example.com
```

The questions about the name itself go straight to the servers of each zone and skip your resolver and its cache, so you see the published record. Your resolver still helps in the background: it supplies the list of root servers and the addresses of the servers that `dig` meets on the way. `dig +trace` needs direct access to DNS servers on the internet, which many company networks block. Then it fails, although your normal lookups work.

### Worked Example: The Address That Did Not Move

**Hypothetical scenario:** `reports.corp.example` moved from `10.0.0.150` to `10.0.0.151` this morning. The TTL is 60 seconds. Hours later, one Ubuntu server still connects to the old address. An engineer says: "I checked with `dig`, and `dig` shows the old address too. The DNS team made a mistake."

Go through the stations. Each step has a question, and the answer decides the next step.

1. **What does the program get?** `getent ahosts reports.corp.example` prints `10.0.0.150`. The system lookup is wrong, so the fault is not inside the program.
2. **What does the published record say?** `dig @10.0.0.2 reports.corp.example`, sent to the DNS server of the network, prints `10.0.0.151`. The DNS team is right.
3. **What did the first `dig` ask?** Its last lines say `SERVER: 127.0.0.53`. It asked the local service. So the old address sits on this machine: in the cache or in `/etc/hosts`.
4. **Which of the two?** The TTL is 60 seconds and hours have passed, so a cache is unlikely. `resolvectl query reports.corp.example` ends with a line `Data from:`. For the cache it says `cache`. Here it says `synthetic`, which means that the service made the answer itself. Plain `dig` has a second clue: for such an answer it shows a TTL of 0. `grep reports /etc/hosts` shows the line that somebody added for a test.

The repair is to delete that line. A flush of the cache would have changed nothing, and a ticket for the DNS team would have cost a day. Note what found the fault: not one clever command, but two answers to the same question from two different stations.

## 5. Caches, TTL and Old Addresses

Every DNS record has a TTL, a [limit for how long a copy may be kept](https://www.rfc-editor.org/rfc/rfc1034.html#section-3.6). The owner of the record sets it. Copies can sit in `systemd-resolved`, in the DNS server of your network, in CoreDNS, and inside programs. Nothing tells them that the record has changed. They ask again when their time is over.

That gives you a simple rule for a planned move:

1. Look at the current TTL, for example 86400 seconds, which is one day.
2. Lower it, for example to 60 seconds, **at least one old TTL before** the move. A server that copied the record a minute before you lowered it keeps the copy for a whole day.
3. Move the record. Now every correct cache follows within a minute.
4. Keep the old address working until the traffic there has stopped. Then raise the TTL again.

"This name does not exist" is cached as well. [The SOA record of the zone says for how long](https://www.rfc-editor.org/rfc/rfc2308.html#section-3): the smaller one of its own TTL and its last field, `MINIMUM`. If somebody looks up a new name before you publish it, their resolver can repeat the "no" for minutes or hours.

### When the TTL Is Over and the Address Is Still Old

| Where the old address can live | How to see it | What ends it |
|---|---|---|
| `/etc/hosts` | `grep NAME /etc/hosts` | Somebody deletes the line. No time limit. |
| An open connection | `ss -tnp` shows the old address | The connection closes. DNS is asked only for new connections. |
| The program's own cache | `getent` is right, new connections are wrong | Its own setting. Java, for example, has [`networkaddress.cache.ttl`](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/net/InetAddress.html). |
| `systemd-resolved` | `resolvectl query NAME` says `Data from: cache` | The TTL, or `sudo resolvectl flush-caches` |
| The DNS server of the network | `dig @SERVER NAME` shows the old address and a falling TTL | The TTL, or its administrator |

The first three do not know the TTL at all. That is why they are the usual suspects when an address stays old for hours.

Flushing is safe, but it removes your evidence. Save the output of the lookup first.

> **Pause and predict:** You flush the cache of `systemd-resolved`, and the very next `dig` shows the old address again, with a TTL of 2417. Did the flush fail?

<details>
<summary>Check your prediction</summary>

No. The local copy is gone, and the service asked its server again. That server has a cache of its own and still holds the old record for 2417 seconds, about 40 minutes. The odd number is the clue: owners choose round values, and a number like this is the rest of one. Ask the authoritative server of the zone to see the published record. Then wait, or ask the owner of the caching server to flush it.
</details>

## 6. The Same Path in a Kubernetes Pod

A Pod uses the same stations. The [kubelet configures the DNS settings of the Pod](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/), so the Pod's `/etc/resolv.conf` differs from the one on the node. Its `nameserver` is normally the address of a Service with the name `kube-dns`. Behind the Service run the Pods of CoreDNS.

```mermaid
flowchart TD
    P["Program in a Pod asks for: payments"] --> R["The Pod's /etc/resolv.conf<br/>adds shop.svc.cluster.local"]
    R --> V["Service kube-dns<br/>one fixed address, port 53"]
    V --> C["CoreDNS Pods"]
    C -- "names below cluster.local" --> K["Answer from the cluster's own data<br/>the address of the Service"]
    C -- "all other names" --> U["Question goes to an upstream DNS server"]
    U --> X["Address from public or company DNS"]
```

A Service has a full name with four parts:

```mermaid
flowchart LR
    F["payments.shop.svc.cluster.local"] --> A["payments<br/>name of the Service"]
    F --> B["shop<br/>its namespace"]
    F --> C["svc<br/>this is a Service"]
    F --> D["cluster.local<br/>domain of the cluster"]
```

The first search domain contains the namespace of the *Pod*. So `payments` works only for Pods in `shop`. From another namespace you write `payments.shop`.

The stations give you a short list of questions. Always ask from a Pod, because the node has another resolver file:

| What you see from the Pod | What it points to | Look at |
|---|---|---|
| `payments.shop.svc.cluster.local.` works, `payments` does not | Search list or namespace | The Pod's `/etc/resolv.conf`, its namespace, `dnsPolicy` and `dnsConfig` |
| All cluster names get `NXDOMAIN`, external names work | The Pod asks a server that does not know the cluster | The `nameserver` line, `dnsPolicy` |
| One Service gets `NXDOMAIN`, others work | The Service does not exist under this name | `kubectl get service -A` |
| Every lookup times out or is refused | The path to CoreDNS, or CoreDNS itself | Service `kube-dns`, its EndpointSlices, the CoreDNS Pods |
| Cluster names work, external names fail | The upstream server | The CoreDNS logs, and the server to which CoreDNS forwards |
| External names work, but slowly | Search list, or a silent server | Count the names; measure whether the delay is about five seconds |

For the fourth row, a Service that exists proves little. It is an address, not a program. The [EndpointSlices](https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/) show whether any ready CoreDNS Pod stands behind it.

Some clusters run [NodeLocal DNSCache](https://kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/), a DNS cache on every node. Then the `nameserver` can be another address, often from `169.254.0.0/16`, and that is correct. Find out whether the cluster uses it before you call the address wrong.

You can change the options of a single workload in its Pod specification. This Pod keeps the normal cluster settings and lowers only `ndots`:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: external-client
spec:
  dnsConfig:
    options:
      - name: ndots
        value: "2"
  containers:
    - name: app
      image: registry.k8s.io/e2e-test-images/agnhost:2.39
```

`dnsPolicy: None` goes further: it [removes all cluster settings](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-s-dns-policy), and you must supply the servers and the search list yourself.

> **Snapshot — as of 2026-12. Verify before you rely on it.** kubeadm in Kubernetes 1.37 [sets up CoreDNS with `cache 30`](https://github.com/kubernetes/kubernetes/blob/release-1.37/cmd/kubeadm/app/phases/addons/dns/manifests.go) and turns the cache off for successful and failed lookups in the cluster domain. So CoreDNS keeps an external record for at most 30 seconds. A restart of CoreDNS is no cure for an address that has been old for ten minutes.

## Patterns & Anti-Patterns

### Pattern: Ask the Same Question at Two Stations

Compare `getent ahosts` with `dig @SERVER`, where `SERVER` is the DNS server of your network. If they differ, the fault is on this machine. If both show the same wrong address, look at the server and the record. If both show the right one, look at the program. This works for hosts, containers and Pods.

### Pattern: Test Where It Fails

Run the lookup on the affected machine, in the affected container, under the affected VPN. Your laptop has other servers, other search domains and another cache. An answer from there is true, but for another path.

### Pattern: Treat DNS Settings as Part of the Service

Write down the name that a program uses, with or without a final dot, the TTL of the record, and the setting of the program's own cache. During a move, these three values tell you how long the old address will live.

### Anti-Pattern: Repairing `/etc/resolv.conf` by Hand

It works until the next restart, the next DHCP lease or the next VPN connection. Then the fault comes back, and nobody remembers why. Change the netplan or NetworkManager configuration.

### Anti-Pattern: Restarting CoreDNS First

It is easy, it affects every Pod of the cluster, and it destroys logs and state. If the fault was a search list, a missing Service or a program's cache, it changes nothing. Look at one lookup and at the EndpointSlices before.

### Anti-Pattern: The Second Nameserver as a Safety Net

A public server as a second `nameserver` line looks harmless. It is asked only when the company server is silent. Then internal names get a definite "does not exist" from outside, and your internal names have been sent to a third party. Use two servers with the same content.

## Decision Framework

```mermaid
flowchart TD
    A["A connection by name fails, is slow,<br/>or goes to the wrong address"] --> B{"getent ahosts NAME:<br/>what happens?"}
    B -- "right address" --> C["Not the system lookup.<br/>Check the program: own cache,<br/>open connections, own resolver"]
    B -- "right, but slow" --> S["Count the names and look for<br/>a silent first server"]
    B -- "wrong address" --> W{"dig @SERVER NAME:<br/>same address?"}
    W -- "yes" --> W1["The server has it:<br/>cache of the server or the record itself"]
    W -- "no" --> W2["This machine has it:<br/>/etc/hosts or the local cache"]
    B -- "nothing" --> N{"dig @SERVER with<br/>the full name?"}
    N -- "address" --> N1["Search list, nsswitch.conf,<br/>or the local service"]
    N -- "NXDOMAIN" --> N2["Name or record is wrong"]
    N -- "no answer" --> N3["Server or path to it:<br/>port 53, UDP and TCP"]
```

Two more decisions come up again and again:

| Decision | Choose this | When | Not when |
|---|---|---|---|
| How to point one machine at a new address for a test | `/etc/hosts` | Minutes to hours, one owner, a date for removal | More than a few machines, or no end date |
| | A DNS record of its own, such as `api-test` | Several people or machines need it | You must test under the original name |
| How to make external names cheaper in Pods | Final dot in the configuration | Few names, and the program accepts it | The program checks certificates or host names with the dot |
| | `dnsConfig` with a lower `ndots` | One workload with many external names | It uses shortened internal names with that many dots, above all in an image based on musl |
| | A cache on the node | Many workloads, high query rate | You have not measured that DNS is the bottleneck |

## Did You Know?

- **DNS replaced a text file.** Until the 1980s, one organization kept all host names of the network in a file, `HOSTS.TXT`, and every machine copied it. [RFC 1034](https://www.rfc-editor.org/rfc/rfc1034.html#section-2.1) explains why that could not grow. Your `/etc/hosts` is a small relative of that file.
- **`.local` is special.** `systemd-resolved` [does not send names that end in `.local` to a DNS server](https://man7.org/linux/man-pages/man8/systemd-resolved.service.8.html), unless you configure that domain. This is one reason why `payments.shop.svc.cluster.local` does not work on your laptop even with access to the cluster network.
- **Not all addresses are equal.** `getaddrinfo()` [sorts its results](https://man7.org/linux/man-pages/man3/getaddrinfo.3.html), and programs usually try them in that order. A name with a working IPv4 and a broken IPv6 address can therefore fail or be slow for some clients only. Ask for both types: `dig NAME A` and `dig NAME AAAA`.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---|---|---|
| Trusting `dig` as proof of the DNS record | The command looks like a direct question, but on Ubuntu it asks the local service | Read the `SERVER` line, or name the server: `dig @SERVER NAME` |
| Reading "`dig db` fails" as a fault | `dig` ignores the search list by default | Use `dig +search db` or the full name |
| Using `getent hosts` to check for an IPv4 address | It can show only the IPv6 addresses | Use `getent ahosts` or `getent ahostsv4` |
| Ignoring a delay of about five seconds | The name resolves in the end, so the check is green | Measure the time, and test each `nameserver` on its own |
| Lowering the TTL just before the move | It feels like preparation | Lower it at least one old TTL earlier |
| Opening only UDP port 53 | Small answers work, so the rule looks complete | Allow TCP port 53 too, and test it with `dig +tcp` |
| Treating "Name or service not known" and "Temporary failure" as the same | Both appear when a connection by name fails | The first is a definite no, the second is no usable answer. They lead to different stations. |

## Quiz

<details>
<summary>On an Ubuntu server, <code>/etc/resolv.conf</code> is the usual link to the file of <code>systemd-resolved</code>. An administrator adds a new <code>nameserver</code> line at the top and saves the file. <code>dig</code> uses the new server at once. The programs on the machine still get answers from the old one. The <code>hosts</code> line is <code>files resolve [!UNAVAIL=return] dns</code>. Why do the two differ, and where does the change belong?</summary>

`dig` reads `/etc/resolv.conf`. The programs follow the `hosts` line, and there `resolve` comes before `dns`. It talks to `systemd-resolved` directly and does not read the file. The rule in brackets ends the search after any answer of the service, so `dns`, the only source that reads the file, is never reached while the service runs. The change belongs in the configuration that the service uses, for example netplan, and `resolvectl status` shows whether it arrived. An edit of the file would probably be lost anyway, because the service writes it again.
</details>

<details>
<summary>To save DNS queries, a team wants to set <code>ndots:1</code> for all Pods of a cluster. Programs there use names such as <code>payments.shop</code>. Half of the images are based on Debian (glibc), half on Alpine (musl). What happens to these names in each half, and what do you recommend?</summary>

`payments.shop` has one dot, so with `ndots:1` it is tried as it is first. That fails, because no such public name exists. glibc then continues with the search list and finds the Service: the lookup works, with one useless question that also leaves the cluster. musl does not go back to the search list, so in the Alpine half the lookup fails. Recommend a change for single workloads with many external names, not for the whole cluster, and full Service names there. `ndots:2` would keep `payments.shop` working in both halves.
</details>

<details>
<summary>Two servers cannot connect to <code>queue.corp.example</code>. The program on server A logs <code>Name or service not known</code>, on server B <code>Temporary failure in name resolution</code>. A colleague opens one ticket for both: "DNS record missing". Do you agree? What is your first command on each?</summary>

No. Server A got a definite no. The record may be missing, but the program may also use a wrong name, or A's search list, `/etc/nsswitch.conf` or DNS server is different. Start with `dig queue.corp.example` and read the status and the `SERVER` line. Server B got no usable answer, which says nothing about the record. Look for a server that is silent or refuses: ask each server from `resolvectl status` with `dig @SERVER queue.corp.example`. If the record were simply missing, B would report the same text as A. These are two faults until you have shown that they are one.
</details>

<details>
<summary>A database moves on Saturday at 10:00. The TTL of its record is 86400. On Saturday at 09:50 the team lowers it to 60, and at 10:00 it changes the address. Which clients have a problem, for how long, and what should the plan have said?</summary>

Every resolver that copied the record before 09:50 may keep the old address until its copy is 86400 seconds old. In the worst case that is until 09:50 on Sunday. Only resolvers that asked after 09:50 follow within a minute. The plan should lower the TTL on Friday before 10:00 at the latest, and keep the old address in service until its traffic has ended. If it is already Saturday, the team can postpone the move, or forward the traffic from the old address to the new one. Flushing the caches that the team controls helps those clients only.
</details>

<details>
<summary>At 14:00 a new program starts and looks for <code>api-v2.corp.example</code>. The record is published at 14:05. At 14:20 the authoritative server answers correctly, but the program still reports that the name is not known. Nothing is wrong in <code>/etc/hosts</code>, because the name is not there. What happened, and how do you prevent it next time?</summary>

The lookup at 14:00 got "this name does not exist", and a resolver on the way stored that answer. The zone decides how long such a "no" may be kept, through its SOA record, so the time has nothing to do with the TTL of the new record. Ask the DNS server of the network with `dig @SERVER api-v2.corp.example`: `NXDOMAIN` with a falling number at the SOA line proves the stored answer. It ends by itself, or when the cache is flushed. Next time, publish the record first, check it, and start the program after that.
</details>

<details>
<summary>After a change, a Pod reaches <code>www.example.com</code> but no Service of its own cluster. Its specification contains <code>dnsPolicy: None</code> and a <code>dnsConfig</code> with the company's DNS server. The author says that CoreDNS must be broken. Which evidence decides this, and which repairs are possible?</summary>

Read `/etc/resolv.conf` in the Pod. It names the company's server and no search domains of the cluster, because `None` removes all cluster settings. The Pod never asks CoreDNS, so its failure says nothing about CoreDNS. A lookup from another Pod with the default policy confirms that CoreDNS works. If the Pod does not really need the special server, remove the policy. If it needs company names, let CoreDNS forward that domain to the company's server, which helps all Pods. Writing the address of `kube-dns` and the search list into `dnsConfig` works too, but it has to be maintained by hand.
</details>

<details>
<summary>Monitoring shows that most requests of a service to an external API take 40 ms, but some take about 5040 ms. No request fails. The team wants to buy a faster API plan. Why should you look at DNS first, and what do you measure?</summary>

The extra time is almost exactly five seconds, and that is the default waiting time of glibc for one DNS server. It suggests that a lookup sometimes gets no answer, waits, and succeeds at the second try. Requests that reuse a connection need no lookup and stay fast. Measure the lookup alone, on the affected machine: repeat `getent ahosts` for the name and note the time. Then ask each server from `/etc/resolv.conf` or `resolvectl status` directly, many times. If one server is silent now and then, or its UDP packets get lost, you have the cause. If all lookups are fast, the theory is wrong, and the API is a suspect again.
</details>

## Hands-On Exercise

You work for the operations team of a small company. Its zone is `corp.example`, and its database is about to move. In this exercise you run the company's DNS server yourself. So you can see every question that reaches it, change its records, and make it fall silent.

Try each task before you open the hint. Write down your prediction first when a task asks for one.

**Environment:** a disposable Ubuntu 24.04 or 26.04 virtual machine with `sudo` and the standard DNS service `systemd-resolved`. Do not use a shared or production machine. A container is not enough. Use Bash, and work in one terminal session. All addresses and names are reserved for documentation, so nothing here reaches a real company.

### Setup

Install the tools and create a directory for this run:

```bash
sudo apt-get update && sudo apt-get install -y dnsmasq-base bind9-dnsutils
if [ -f "${LAB:-}/.kubedojo-lab" ]; then echo "LAB is already set: $LAB (run Clean Up first)" >&2; false
elif tmp=$(mktemp -d /tmp/dns-lab.XXXXXX) && chmod 755 "$tmp" && cd -- "$tmp" && : > .kubedojo-lab; then LAB=$tmp; unset tmp; echo "Lab directory: $LAB"
else [ -z "${tmp:-}" ] || rmdir -- "$tmp" 2>/dev/null; unset tmp LAB; false; fi
```

Now create the helpers. You do not have to understand every line, but read the comments:

```bash
[ -f "${LAB:?run Setup first}/.kubedojo-lab" ] && cd -- "$LAB" &&
cat > lab.sh <<'EOF' &&
# Helpers of the DNS lab. In a new terminal, load this file again.
[ -f "${LAB:?run Setup first}/.kubedojo-lab" ] || return 1
LAB=${LAB%/}
ID=${LAB##*.}

# dns_server NAME ADDRESS DB: run a DNS server as a systemd unit.
# It knows three names and answers "does not exist" for all others.
dns_server() {
  [ -f "${LAB:-}/.kubedojo-lab" ] || return 1; ID=${LAB##*.}
  sudo systemctl stop "dnslab-$ID-$1*.service"
  sudo systemd-run --quiet --collect --unit="dnslab-$ID-$1" \
    dnsmasq --keep-in-foreground --conf-file=/dev/null --no-resolv --no-hosts \
    --bind-interfaces --listen-address="$2" --log-queries --log-facility=- \
    --local=/#/ \
    --host-record=db.corp.example,"$3",3600 \
    --host-record=api.partner.example,198.51.100.7,3600 \
    --host-record=payments.shop.svc.cluster.local,10.96.0.20,3600
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    if [ "$(dig @"$2" +short +time=1 +tries=1 db.corp.example)" = "$3" ]; then
      echo "DNS server $2: db.corp.example is $3"
      return 0
    fi
    sleep 1
  done
  echo "DNS server $2 does not answer"
  return 1
}

# as_host NAME COMMAND...: run a command that sees the files hosts,
# nsswitch.conf and resolv.conf of the directory NAME instead of your own.
as_host() {
  [ -f "${LAB:-}/.kubedojo-lab" ] || return 1
  local files="$LAB/$1"
  shift
  sudo unshare --mount sh -c '
    for f in hosts nsswitch.conf resolv.conf; do
      mount --bind "$0/$f" "/etc/$f" || exit 1
    done
    exec "$@"' "$files" "$@"
}

# new_queries: the questions that reached the main server since the last call
new_queries() {
  [ -f "${LAB:-}/.kubedojo-lab" ] || return 1; ID=${LAB##*.}
  sudo journalctl --sync
  sudo journalctl --quiet --output=cat --unit="dnslab-$ID-main" \
    --cursor-file="$LAB/.cursor" |
    sed -n 's/.*query\[\([A-Z]*\)\] \([^ ]*\) from .*/  \1 \2/p'
}

# asked COMMAND...: run a command, then show what the main server was asked
asked() {
  new_queries > /dev/null
  "$@"
  echo "questions to the DNS server:"
  new_queries
}
EOF
. ./lab.sh
```

`as_host` is the trick of this lab. It starts a command in a [mount namespace](../../container-primitives/module-2.1-namespaces/) of its own and puts other files over the three in `/etc`. The command believes that it runs on another machine. Your own files never change.

Start the DNS server on an address of its own:

```bash
[ -f "${LAB:?run Setup first}/.kubedojo-lab" ] && LAB=${LAB%/} && ID=${LAB##*.} &&
if ip -oneline address | grep -q ' 192\.0\.2\.53/'; then
  echo "192.0.2.53 is in use, probably by an earlier run. Clean that run up first."
  false
else
  sudo ip link add "dnslab-$ID" type dummy &&
  sudo ip address add 192.0.2.53/32 dev "dnslab-$ID" &&
  sudo ip address add 192.0.2.54/32 dev "dnslab-$ID" &&
  sudo ip link set "dnslab-$ID" up &&
  dns_server main 192.0.2.53 203.0.113.10
fi
```

You must see `DNS server 192.0.2.53: db.corp.example is 203.0.113.10`.

Every name of this run contains its random ID, so the clean-up cannot hit anything else. If you open a new terminal, set `LAB` to the printed path, and run `cd -- "$LAB" && . ./lab.sh`. After a reboot the server and its address are gone. Then start again with the setup. A new terminal also forgets the functions and variables of a task, so begin that task again.

### Task 1: The Stations of Your Own Machine

**Goal:** Describe the path of a lookup on this machine in four short lines. Which sources does the C library use, and in which order? Which server does `/etc/resolv.conf` name? To which server does that one forward? And is this statement true here: "`dig` shows only what is in DNS"? Prove your answer with a name that already exists, without changing a file.

<details>
<summary>Hint</summary>

Section 1 names the file for the first question, section 3 the commands for the next two. For the last one, you need a name that stands in `/etc/hosts` and surely in no DNS zone. Ask for it twice: once with plain `dig`, once with `dig @192.0.2.53`.
</details>

<details>
<summary>Solution</summary>

```bash
grep '^hosts:' /etc/nsswitch.conf
grep '^nameserver' /etc/resolv.conf
resolvectl dns --no-pager
grep ip6-allnodes /etc/hosts
dig +short AAAA ip6-allnodes
dig @192.0.2.53 AAAA ip6-allnodes | grep status
```

On a standard Ubuntu machine, the first server is `127.0.0.53`, and `resolvectl dns` shows the real servers for each link. The statement is false here. Plain `dig` prints `ff02::1`, the address from `/etc/hosts`, because the local service reads that file. The lab server says `NXDOMAIN`: it knows nothing about your file.
</details>

**Check:** this line appears only if your own machine answered from the file.

```bash
got=$(dig +short AAAA ip6-allnodes)
[ -n "$got" ] && grep -w ip6-allnodes /etc/hosts | grep -qF "$got" && echo "dig got a name from /etc/hosts"
```

If it does not appear, look at the `SERVER` line of `dig ip6-allnodes`. If that is not `127.0.0.53`, your machine does not use the local service, and Task 3 will not work on it. If `/etc/hosts` has no such name, choose another one from the file.

### Task 2: Count the Questions

Create two machines. `vm` is a server of the company. `pod` has the resolver file of a Pod in the namespace `shop`:

```bash
[ -f "${LAB:?run Setup first}/.kubedojo-lab" ] && ( set -e; cd -- "$LAB"
mkdir -p vm pod
for h in vm pod; do
  echo '127.0.0.1 localhost' > $h/hosts
  echo 'hosts: files dns' > $h/nsswitch.conf
done
cat > vm/resolv.conf <<'EOF'
nameserver 192.0.2.53
search corp.example
EOF
cat > pod/resolv.conf <<'EOF'
nameserver 192.0.2.53
search shop.svc.cluster.local svc.cluster.local cluster.local
options ndots:5
EOF
)
```

**Goal, part 1:** Predict how many different names each lookup asks for. Then measure it with `asked as_host vm getent ahosts NAME`, and the same for `pod`:

1. `api.partner.example` on `vm`
2. `api.partner.example` on `pod`
3. `api.partner.example.` with the final dot on `pod`
4. `payments` on `pod`

**Goal, part 2:** The programs in the Pod use `api.partner.example`, `payments` and `payments.shop`. Create a third machine `tuned` with a resolver file with which all three names work, and `api.partner.example` costs only one name. Then find a name of the same Service that is now *more* expensive than before.

<details>
<summary>Hint</summary>

Count the dots, compare with `ndots`, and write down the list before you measure. For part 2 you need a number that is greater than the dots in `payments.shop` and not greater than the dots in `api.partner.example`. The name that suffers has as many dots as the partner's name.
</details>

<details>
<summary>Solution</summary>

```bash
asked as_host vm getent ahosts api.partner.example
asked as_host pod getent ahosts api.partner.example
asked as_host pod getent ahosts api.partner.example.
asked as_host pod getent ahosts payments
```

The numbers are 1, 4, 1 and 1. On `pod`, the external name has two dots, which is fewer than five. So three names with the search domains fail before the right one. `payments` is cheap, because the first search domain already fits. You see most names twice: `A` asks for IPv4 and `AAAA` for IPv6. A machine without any IPv6 address asks only for `A`.

```bash
[ -f "${LAB:?run Setup first}/.kubedojo-lab" ] && cd -- "$LAB" && mkdir -p tuned && cp pod/* tuned/ && sed -i 's/ndots:5/ndots:2/' tuned/resolv.conf
asked as_host tuned getent ahosts api.partner.example
asked as_host tuned getent ahosts payments.shop
asked as_host pod getent ahosts payments.shop.svc
asked as_host tuned getent ahosts payments.shop.svc
```

`payments.shop.svc` needs three names with `ndots:5` and four with `ndots:2`, because the name as it is comes first and fails. The setting does not remove work, it moves it. It is a good choice only if you know which names the programs use.
</details>

**Check:** all three names must give an address on `tuned`, and the last command must print 1.

```bash
for n in api.partner.example payments payments.shop; do
  echo "$n: $(as_host tuned getent ahostsv4 $n | awk 'NR == 1 { print $1 }')"
done
asked as_host tuned getent ahosts api.partner.example | awk '/^  A/ { print $2 }' | sort -u | wc -l
```

If a line has no address, look at `cat tuned/resolv.conf`. A missing `search` line breaks both `payments` names. If the last number is 4, the external name still has fewer dots than your `ndots`.

### Task 3: The Database Moves

Your own machine must reach the company's names. Tell `systemd-resolved` that questions for `corp.example`, and only those, go to the lab server:

```bash
[ -f "${LAB:?run Setup first}/.kubedojo-lab" ] && ( set -e; LAB=${LAB%/}; ID=${LAB##*.}; cd -- "$LAB"
dns_server main 192.0.2.53 203.0.113.10
sudo resolvectl revert "dnslab-$ID"
sudo resolvectl dns "dnslab-$ID" 192.0.2.53
sudo resolvectl domain "dnslab-$ID" '~corp.example'
getent ahostsv4 db.corp.example
)
```

The first two lines matter only when you repeat the task: they put it back to its start. You see the current address, `203.0.113.10`. Now the database moves, and the DNS administrator publishes the new address:

```bash
dns_server main 192.0.2.53 203.0.113.11
getent ahostsv4 db.corp.example
```

The server has the new address, and your machine still uses the old one. The TTL of the record is one hour, so you have enough time to look around.

**Goal:** Find the place that holds the old address, and prove it with two answers that differ. Find out how long it would stay there if you did nothing. Then repair it with the smallest action. Do not restart anything.

<details>
<summary>Hint</summary>

Ask the same question at each station: the C library, the local service, the lab server. Compare not only the addresses but also the TTL in the answers. `resolvectl query` tells you where its data came from.
</details>

<details>
<summary>Solution</summary>

```bash
dig +noall +answer db.corp.example
dig +noall +answer @192.0.2.53 db.corp.example
resolvectl query db.corp.example
```

Plain `dig` shows the old address, because it asks the local service. The lab server shows the new one with the full TTL of 3600. `resolvectl query` ends with `Data from: cache`. So the old address sits in the cache of this machine. The TTL in the first answer is the time that it would stay.

This removes it:

```bash
[ -f "${LAB:?run Setup first}/.kubedojo-lab" ] && sudo resolvectl flush-caches
```

That empties the whole DNS cache of the machine. Nothing is lost: the service asks again when it needs a name. In a real move you cannot flush the caches of all clients. You would have lowered the TTL at least one hour before the move.
</details>

**Check:** the address must be the new one now.

```bash
[ "$(getent ahostsv4 db.corp.example | awk 'NR == 1 { print $1 }')" = "203.0.113.11" ] && echo "this machine uses the new address"
```

If the line is missing, repeat the lookups of the solution. If the lab server itself shows the old address, the second block did not run.

### Task 4 (Optional): DNS from Inside a Pod

This task needs [Docker](https://docs.docker.com/engine/install/ubuntu/), [`kind`](https://kind.sigs.k8s.io/docs/user/quick-start/) and `kubectl` on the virtual machine, and about five minutes. Without them, read it as a worked example, and continue with Task 5.

The cluster gets a name and a configuration file of its own, so it does not touch another cluster of yours:

```bash
[ -f "${LAB:?run Setup first}/.kubedojo-lab" ] && cd -- "$LAB" && LAB=${LAB%/} && ID=${LAB##*.} &&
DOCKER_ID=$(docker info --format '{{.ID}}') && [ -n "$DOCKER_ID" ] && printf '%s\n' "$DOCKER_ID" > "$LAB/.daemon" &&
kind create cluster --name "dnslab-${ID,,}" --kubeconfig "$LAB/kubeconfig" --wait 120s &&
kubectl --kubeconfig "$LAB/kubeconfig" --context "kind-dnslab-${ID,,}" create namespace shop &&
kubectl --kubeconfig "$LAB/kubeconfig" --context "kind-dnslab-${ID,,}" -n shop wait --for=create serviceaccount/default --timeout=60s &&
kubectl --kubeconfig "$LAB/kubeconfig" --context "kind-dnslab-${ID,,}" -n shop create service clusterip payments --tcp=80:80 &&
kubectl --kubeconfig "$LAB/kubeconfig" --context "kind-dnslab-${ID,,}" -n shop run probe --image=registry.k8s.io/e2e-test-images/agnhost:2.39 &&
kubectl --kubeconfig "$LAB/kubeconfig" --context "kind-dnslab-${ID,,}" -n shop wait --for=condition=Ready pod/probe --timeout=120s
```

**Goal:** First show the healthy path: the resolver file of the Pod, the Service behind its `nameserver`, the Pods behind that Service, and a lookup of `payments`. Then switch CoreDNS off with the command below, and predict before you look: which of these four still look healthy?

```bash
[ -f "${LAB:?run Setup first}/.kubedojo-lab" ] && [ -f "$LAB/kubeconfig" ] && LAB=${LAB%/} && ID=${LAB##*.} &&
kubectl --kubeconfig "$LAB/kubeconfig" --context "kind-dnslab-${ID,,}" -n kube-system scale deployment coredns --replicas=0 &&
kubectl --kubeconfig "$LAB/kubeconfig" --context "kind-dnslab-${ID,,}" -n kube-system wait --for=delete pod -l k8s-app=kube-dns --timeout=90s
```

<details>
<summary>Hint</summary>

`kubectl -n shop exec probe -- COMMAND` runs a command in the Pod. The image contains `dig`; remember `+search` for a short name. The objects are in the namespace `kube-system`, and the Service has the name `kube-dns`. Its EndpointSlices have the label `kubernetes.io/service-name=kube-dns`.
</details>

<details>
<summary>Solution</summary>

Look at the four stations. Run this once before and once after you switch CoreDNS off. In the healthy state, the lookup prints the address of the Service `payments`:

```bash
[ -f "${LAB:?run Setup first}/.kubedojo-lab" ] && [ -f "$LAB/kubeconfig" ] && ID=${LAB##*.} && kubectl --kubeconfig "$LAB/kubeconfig" --context "kind-dnslab-${ID,,}" -n shop exec probe -- cat /etc/resolv.conf
[ -f "${LAB:?run Setup first}/.kubedojo-lab" ] && [ -f "$LAB/kubeconfig" ] && ID=${LAB##*.} && kubectl --kubeconfig "$LAB/kubeconfig" --context "kind-dnslab-${ID,,}" -n kube-system get service kube-dns
[ -f "${LAB:?run Setup first}/.kubedojo-lab" ] && [ -f "$LAB/kubeconfig" ] && ID=${LAB##*.} && kubectl --kubeconfig "$LAB/kubeconfig" --context "kind-dnslab-${ID,,}" -n kube-system get endpointslice -l kubernetes.io/service-name=kube-dns
[ -f "${LAB:?run Setup first}/.kubedojo-lab" ] && [ -f "$LAB/kubeconfig" ] && ID=${LAB##*.} && kubectl --kubeconfig "$LAB/kubeconfig" --context "kind-dnslab-${ID,,}" -n shop exec probe -- dig +search +short +time=2 +tries=1 payments
```

After the change, the resolver file and the Service look as before. The EndpointSlice has no addresses, and the lookup gets no answer. That is the lesson of this task: a correct file and an existing Service prove only half of the path. The missing endpoints point to the Pods, and `kubectl -n kube-system get deployment coredns` shows the reason, `0/0`.

Repair it and wait until the Pods are ready:

```bash
[ -f "${LAB:?run Setup first}/.kubedojo-lab" ] && [ -f "$LAB/kubeconfig" ] && LAB=${LAB%/} && ID=${LAB##*.} &&
kubectl --kubeconfig "$LAB/kubeconfig" --context "kind-dnslab-${ID,,}" -n kube-system scale deployment coredns --replicas=2 &&
kubectl --kubeconfig "$LAB/kubeconfig" --context "kind-dnslab-${ID,,}" -n kube-system rollout status deployment coredns --timeout=120s
```
</details>

**Check:** the short name must give the address of the Service again. The loop allows the cluster a few seconds:

```bash
[ -f "${LAB:?run Setup first}/.kubedojo-lab" ] && [ -f "$LAB/kubeconfig" ] && ( set -e; LAB=${LAB%/}; ID=${LAB##*.}
want=$(kubectl --kubeconfig "$LAB/kubeconfig" --context "kind-dnslab-${ID,,}" -n shop get service payments -o jsonpath='{.spec.clusterIP}')
for _ in $(seq 1 20); do
  got=$(kubectl --kubeconfig "$LAB/kubeconfig" --context "kind-dnslab-${ID,,}" -n shop exec probe -- dig +search +short +time=1 +tries=1 payments) || true
  [ -n "$want" ] && [ "$got" = "$want" ] && echo "cluster DNS works: payments is $got" && break
  sleep 1
done
)
```

If the line does not appear, look at the CoreDNS Pods with `kubectl -n kube-system get pods -l k8s-app=kube-dns`. Then remove the cluster:

```bash
[ -f "${LAB:?run Setup first}/.kubedojo-lab" ] && LAB=${LAB%/} && ID=${LAB##*.} &&
{ [ -n "${DOCKER_ID:-}" ] || { [ -f "$LAB/.daemon" ] && DOCKER_ID=$(<"$LAB/.daemon"); }; } &&
if [ "$(docker info --format '{{.ID}}')" != "$DOCKER_ID" ]; then echo "Docker daemon differs from Task 4; cluster not deleted" >&2; false
else kind delete cluster --name "dnslab-${ID,,}" --kubeconfig "$LAB/kubeconfig" && rm -f "$LAB/.daemon"; fi
```

### Task 5: Four Servers Without a Database

Four application servers use the short name `db`. Each one gives up after two seconds and prints only `no connection to the database`. The setup gives each server one of four faults, in random order.

<details>
<summary>Setup: copy it without studying it, because it contains the faults</summary>

```bash
[ -f "${LAB:?run Setup first}/.kubedojo-lab" ] && cd -- "$LAB" && . ./lab.sh && ( set -e
dns_server main 192.0.2.53 203.0.113.11
dns_server second 192.0.2.54 203.0.113.11
sudo systemctl kill --signal=STOP "dnslab-$ID-second.service"
set -- $(shuf -e 1 2 3 4)
for h in app-a app-b app-c app-d; do
  mkdir -p $h
  echo '127.0.0.1 localhost' > $h/hosts
  echo 'hosts: files dns' > $h/nsswitch.conf
  printf 'nameserver 192.0.2.53\nsearch corp.example\n' > $h/resolv.conf
  case $1 in
    1) echo '203.0.113.10 db.corp.example db' >> $h/hosts ;;
    2) echo 'hosts: files' > $h/nsswitch.conf ;;
    3) sed -i '1i nameserver 192.0.2.54' $h/resolv.conf ;;
    4) sed -i 's/^search.*/search old.example/' $h/resolv.conf ;;
  esac
  shift
done
)
app() {
  local got
  got=$(as_host "$1" timeout 2 getent ahostsv4 db | awk 'NR == 1 { print $1 }')
  if [ "$got" = "203.0.113.11" ]; then
    echo "$1: connected to the database"
  else
    echo "$1: no connection to the database"
  fi
}
```
</details>

See the symptom. All four must fail:

```bash
for h in app-a app-b app-c app-d; do app $h; done
```

**Goal:** For each server, name the station that fails and the evidence for it. Then repair each server with a change of one line in one of its three files. Collect the evidence with lookups first, and open a file only when the evidence points to it. On a real server, you would not know that only three files are involved.

<details>
<summary>Hint 1: which questions to ask</summary>

You need three facts for each server: which address the C library gets, how long that takes, and which address DNS gives for the same short name. `time as_host app-a getent ahostsv4 db` answers the first two, `as_host app-a dig +search db` the third.
</details>

<details>
<summary>Hint 2: how to read the answers</summary>

Compare the two addresses. Both right, but slow: look at the servers in the order in which they are asked. Different: a station before DNS decides. Only DNS has an answer: does the library ask DNS at all? `asked` shows it. Neither has one: which full name was asked for?
</details>

<details>
<summary>Solution</summary>

Collect the three facts for every server:

```bash
[ -f "${LAB:?run Setup first}/.kubedojo-lab" ] && cd -- "$LAB" &&
for h in app-a app-b app-c app-d; do
  start=$SECONDS
  lib=$(as_host $h getent ahostsv4 db | awk 'NR == 1 { print $1 }')
  took=$((SECONDS - start))
  dns=$(as_host $h dig +search +short +time=1 +tries=1 db | tail -n 1)
  echo "${lib:-nothing} ${dns:-nothing} $took" > $h/evidence
  echo "$h: library ${lib:-nothing} after $took s, DNS ${dns:-nothing}"
done
```

Your order differs, but you find these four:

| Library | DNS | Time | Station | Confirm it with | Repair |
|---|---|---|---|---|---|
| `203.0.113.10` | `203.0.113.11` | short | `/etc/hosts` holds the old address | `grep db app-X/hosts` | Delete the line |
| nothing | `203.0.113.11` | short | `/etc/nsswitch.conf`: the library never asks DNS | `asked` shows no question for `getent` | Add `dns` to the `hosts` line |
| `203.0.113.11` | `203.0.113.11` | 5 s | The first server is silent, the second one answers | `dig @192.0.2.54 db.corp.example` times out | Remove the silent server, or repair it |
| nothing | nothing | short | The search list: the wrong full name is asked | `asked` shows `db.old.example` | Correct the `search` line |

The third server shows why "does it resolve?" is a weak test. The name resolves, but later than the program waits. The fourth looks like a missing record, and the DNS server is right: `db.old.example` does not exist.

These commands apply each repair to the server whose evidence asks for it:

```bash
[ -f "${LAB:?run Setup first}/.kubedojo-lab" ] && cd -- "$LAB" &&
for h in app-a app-b app-c app-d; do
  read -r lib dns took < $h/evidence
  if [ "$lib" = "203.0.113.10" ]; then
    sed -i '/^203\.0\.113\.10 /d' $h/hosts
  elif [ "$lib" = "203.0.113.11" ]; then
    sed -i '/^nameserver 192\.0\.2\.54$/d' $h/resolv.conf
  elif [ "$dns" = "203.0.113.11" ]; then
    sed -i 's/^hosts:.*/hosts: files dns/' $h/nsswitch.conf
  else
    sed -i 's/^search.*/search corp.example/' $h/resolv.conf
  fi
done
```
</details>

**Check:** you must see `connected to the database` four times.

```bash
for h in app-a app-b app-c app-d; do app $h; done
```

If a server still fails, collect its three facts again. The same facts as before mean that your change did not reach the right file. New facts mean that the first repair uncovered or caused another fault.

### Task 6: Three Reports

Three colleagues send you what they have. The reports are invented for this exercise:

```text
Report A   The orders database moved 40 minutes ago. The TTL was 60 seconds.
           On the application server, getent and dig @10.0.0.2 both show the new address.
           ss -tnp: 20 connections of the program to the old address, open for 3 hours.
           The program was started 3 hours ago.

Report B   A laptop with VPN. git.corp.example does not resolve, wiki.corp.internal does.
           resolvectl status:   Link 2 (wlan0)  Protocols: +DefaultRoute
                                                DNS Servers: 192.168.1.1
                                Link 7 (tun0)   Protocols: -DefaultRoute
                                                DNS Servers: 10.8.0.1
                                                DNS Domain: ~corp.internal
           dig @10.8.0.1 git.corp.example    status: NOERROR, one address
           dig git.corp.example              status: NXDOMAIN

Report C   A mail server cannot read one long TXT record. All A records work.
           dig @10.0.0.2 TXT mail.partner.example
           ;; Truncated, retrying in TCP mode.
           ;; communications error to 10.0.0.2#53: timed out
```

**Goal:** For each report, write three lines: the station that fails, the line of the report that decides it, and the next action. Then name one thing for each report that the evidence does *not* prove.

<details>
<summary>Hint</summary>

For A, ask when a program looks up a name, and when it does not. For B, find out which server gets each of the two names. For C, read the second line of the output and section 4.
</details>

<details>
<summary>Solution</summary>

**Report A: open connections, not DNS.** The deciding line is the age of the connections: they are older than the move, and an open connection needs no lookup. Next action: make the program reconnect, for example by a restart during a quiet minute, or close the connections on the old database. Not proved: that the program will use the new address then. It may also keep the address in a cache of its own.

**Report B: the routing of names in `systemd-resolved`.** The deciding lines are `~corp.internal` and the two `DefaultRoute` marks. Only this domain goes to the VPN's server. `git.corp.example` matches no domain, so it goes to the link with `+DefaultRoute`, to the home router, which does not know it. Next action: test it at runtime with `sudo resolvectl domain tun0 '~corp.internal' '~corp.example'`, and then have the domain added to the VPN configuration, because the test is gone after a reconnect. Not proved: that this is the only missing domain. Note also that the internal name was sent to a foreign server.

**Report C: DNS over TCP.** The deciding line is `retrying in TCP mode`: the UDP answer arrived and was cut off, and the second question over TCP got no answer. Next action: check whether TCP port 53 is open between the two machines. `dig +tcp @10.0.0.2` with a small record is a quick test. Not proved: who drops the packets. It can be a firewall on the way, or a server that does not listen on TCP.
</details>

**Check:** compare your notes with these questions. Does each deciding line come from the report and not from your experience? Would your next action also show you that you are wrong? If not, choose a smaller one.

**Transfer:** Choose a real service that you depend on, at work or at home. Write down the name that its clients use, the stations between them and the DNS record, the TTL, and every place that could keep an old address if the service moved tomorrow.

### Clean Up

This removes the cluster of Task 4 if it still exists, stops the DNS servers of this run, and removes its address and its directory. The setting from Task 3 disappears with the address:

```bash
cd ~
if LAB=${LAB%/}; case $LAB in /tmp/dns-lab.*/*) false ;; /tmp/dns-lab.??????) [ ! -L "$LAB" ] && [ -f "$LAB/.kubedojo-lab" ] ;; *) false ;; esac; then
ID=${LAB##*.}
if [ -f "$LAB/.daemon" ] && command -v kind > /dev/null && DOCKER_ID=$(<"$LAB/.daemon") && [ "$(docker info --format '{{.ID}}')" != "$DOCKER_ID" ]; then echo "Docker daemon differs from Task 4; nothing was removed" >&2; false
else
  { [ ! -f "$LAB/.daemon" ] || ! command -v kind > /dev/null || kind delete cluster --name "dnslab-${ID,,}" --kubeconfig "$LAB/kubeconfig"; } &&
  { sudo systemctl stop "dnslab-$ID-*.service"; [ ! -e "/sys/class/net/dnslab-$ID" ] || sudo ip link delete "dnslab-$ID"; rm -rf --one-file-system -- "$LAB"; }
fi
else echo "LAB is not set to a lab directory; nothing was removed"; fi
```

You can run it again if it was interrupted. In a new terminal, first set `LAB` to the printed path. If you stopped in the middle of Task 4, also run `unset KUBECONFIG` in the terminal of that task.

The packages `dnsmasq-base` and `bind9-dnsutils` stay, if they were not installed before, and so do the container image and the Docker network that `kind` creates. For a complete reset, delete the virtual machine.

### Success Criteria

- [ ] Described the stations of a lookup on your own machine, and proved that `dig` can answer from `/etc/hosts`
- [ ] Predicted and measured the number of names for four lookups, and wrote a resolver file that makes external names cheaper
- [ ] Named the name that got more expensive through your change
- [ ] Proved with two different answers where the old address was kept, and removed it without a restart
- [ ] Optional: showed which parts of a Pod's DNS path still look healthy when CoreDNS is off
- [ ] Diagnosed all four servers from lookups, and repaired each with a change of one line
- [ ] Judged three reports by the line that decides them, and named what the evidence does not prove

## Sources

- [`getaddrinfo(3)`](https://man7.org/linux/man-pages/man3/getaddrinfo.3.html) and [`getent(1)`](https://man7.org/linux/man-pages/man1/getent.1.html)
- [`nsswitch.conf(5)`](https://man7.org/linux/man-pages/man5/nsswitch.conf.5.html), [`hosts(5)`](https://man7.org/linux/man-pages/man5/hosts.5.html), and [`resolv.conf(5)`](https://man7.org/linux/man-pages/man5/resolv.conf.5.html)
- [`systemd-resolved.service(8)`](https://man7.org/linux/man-pages/man8/systemd-resolved.service.8.html), [`resolved.conf(5)`](https://man7.org/linux/man-pages/man5/resolved.conf.5.html), [`resolvectl(1)`](https://man7.org/linux/man-pages/man1/resolvectl.1.html), and [`nss-resolve(8)`](https://man7.org/linux/man-pages/man8/nss-resolve.8.html)
- [BIND 9: manual page of `dig`](https://bind9.readthedocs.io/en/stable/manpages.html#dig-dns-lookup-utility)
- [Netplan: YAML configuration](https://netplan.readthedocs.io/en/stable/netplan-yaml/)
- [musl: functional differences from glibc](https://wiki.musl-libc.org/functional-differences-from-glibc.html)
- [Go: name resolution in the package `net`](https://pkg.go.dev/net#hdr-Name_Resolution)
- [Java: caching in `InetAddress`](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/net/InetAddress.html)
- [RFC 1034: Domain Names, Concepts and Facilities](https://www.rfc-editor.org/rfc/rfc1034.html)
- [RFC 1035: Domain Names, Implementation and Specification](https://www.rfc-editor.org/rfc/rfc1035.html)
- [RFC 2308: Negative Caching of DNS Queries](https://www.rfc-editor.org/rfc/rfc2308.html)
- [RFC 7766: DNS Transport over TCP](https://www.rfc-editor.org/rfc/rfc7766.html)
- [Meta Engineering: More details about the October 4 outage](https://engineering.fb.com/2021/10/05/networking-traffic/outage-details/)
- [Kubernetes: DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/)
- [Kubernetes: Debugging DNS Resolution](https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/)
- [Kubernetes: NodeLocal DNSCache](https://kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/)
- [CoreDNS: the `cache` plugin](https://coredns.io/plugins/cache/)
- Kubernetes 1.37 source: [kubeadm's CoreDNS configuration](https://github.com/kubernetes/kubernetes/blob/release-1.37/cmd/kubeadm/app/phases/addons/dns/manifests.go)

## Next Module

Continue to [Module 3.3: Network Namespaces & veth](../module-3.3-network-namespaces/), where you will build the isolated network stacks that containers and Pods use, and follow a packet out of one of them.
