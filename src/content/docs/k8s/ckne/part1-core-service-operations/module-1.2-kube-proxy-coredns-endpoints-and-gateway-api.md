---
title: "Module 1.2: kube-proxy Replacement, CoreDNS, Endpoint Availability & Gateway API"
slug: k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api
sidebar:
  order: 22
---
> **Complexity**: `[COMPLEX]` - Service networking from the node's rules up to the Gateway
>
> **Time to Complete**: 60-75 minutes for the reading; allow about 45 minutes more for the hands-on exercise. Both are unmeasured planning estimates; cluster creation and image pulls are excluded.
>
> **Prerequisites**: [Module 1.1: CNI Configuration, IPAM, Multus & Packet-Level Triage](/k8s/ckne/part1-core-service-operations/module-1.1-cni-ipam-multus-and-packet-triage/), [CKA 3.1: Services Deep-Dive](/k8s/cka/part3-services-networking/module-3.1-services/), [CKA 3.3: DNS & CoreDNS](/k8s/cka/part3-services-networking/module-3.3-dns/) and [CKA 3.5: Gateway API](/k8s/cka/part3-services-networking/module-3.5-gateway-api/)
>
> **Exam environment**: The CKNE exam environment runs Kubernetes {{exam-version ckne}}. The hands-on lab pins the Kubernetes 1.37 kind node image, the exam version recorded in `docs/pins/kubernetes.yaml` on 2026-12-20; if the exam moves to a newer minor before the lab does, the lab still runs 1.37. <!-- exam-version-literal: example 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Compare** kube-proxy's `iptables` and `nftables` modes with Cilium's kube-proxy replacement, and **diagnose** which component translated a given Service connection from its counters, its connection-tracking entries and the agent's service table.
- **Replace** kube-proxy with Cilium on a running cluster, and **verify** ClusterIP, LoadBalancer and `externalTrafficPolicy: Local` behaviour without kube-proxy.
- **Customize** the CoreDNS Corefile with `hosts`, `rewrite` and a stub domain, **verify** that every replica loaded the change, and **recover** from a Corefile that does not parse.
- **Configure** Pod endpoint availability with readiness probes, readiness gates, `publishNotReadyAddresses`, a `preStop` drain and `trafficDistribution`, and **interpret** the EndpointSlice conditions and hints they produce.
- **Configure** Gateway API routing with a `Gateway`, an `HTTPRoute` with filters and a `ReferenceGrant`, and **troubleshoot** a route from its status conditions.

---

## Why This Module Matters

Domain 2 of the CKNE curriculum, Service Networking and DNS, is 25% of the exam, the largest share together with network security. Its six competencies cover how a Service becomes packets: L4 Services, kube-proxy and its alternatives, CoreDNS, Service troubleshooting, Pod endpoint availability and the Gateway API. To a client, a fault in any of these layers can look like "the Service is down", and the fix depends on the layer.

Module 1.1's lab ended on an open question. A Pod's request to a ClusterIP reached a backend, kube-proxy's NAT rules for that Service existed, and yet netfilter's connection tracking recorded nothing. Something translated the request before netfilter saw it. This module starts there: until you know which component translates a Service on a node, you cannot know which evidence to read, and the answer changes with the cluster's configuration.

Hypothetical scenario: after a platform team enables a new feature in their CNI, half of the Pods in one namespace start timing out against a database Service, while `kubectl get endpointslices` lists healthy endpoints. One engineer edits kube-proxy's rules, which change nothing; another restarts CoreDNS, which changes nothing either. The fault is in a component neither of them looked at, because both assumed kube-proxy owned the Service. Proving who owns the translation would have taken one status line and one counter.

---

## Exam Knowledge and Lab Scaffolding

The lab in this module runs on kind, so some of its steps exist only to imitate the exam environment on your machine. **Lesson advice.** Keep the two apart as you read:

| You will see | What it is | On the exam |
|---|---|---|
| `docker exec <node> ...` | kind's way to run a command on a node, because a kind node is a container | `ssh <host>`, then `sudo -i` where the task needs root, following [Part 0](/k8s/ckne/part0-exam-readiness/) and the LF Important Instructions |
| The `svclab` and `svclab_helm` helpers | Wrappers that pin this run's kubeconfig and context; `svclab` also sets the namespace | Plain `kubectl`, or its alias `k`, on the host you reach with `ssh` |
| Envoy Gateway as the Gateway API controller | Illustrative tooling: one implementation of the Gateway API, chosen because it installs in one Helm command | Whatever controller the task's cluster runs; the `Gateway`, `HTTPRoute` and `ReferenceGrant` objects are the same, and a `Gateway` and a route report the same standard conditions |
| A second CoreDNS Pod playing a company DNS server | Lab scaffolding, so the stub domain has something to forward to | Lab only |
| A `CiliumLoadBalancerIPPool` | Lab scaffolding, so `LoadBalancer` Services get an address on a laptop | A cloud load balancer, MetalLB or Cilium LB IPAM, as the task's cluster provides |
| `nicolaka/netshoot` and `agnhost` Pods | Illustrative tooling: `dig` and `curl` in a client, and a backend that answers with its own name | Whatever the task's Pods and nodes provide |
| kube-proxy modes, `cilium-dbg`, Cilium Helm values, the Corefile, EndpointSlice conditions, readiness gates, `trafficDistribution`, Gateway API objects and conditions | This module's choice of what to practise for the Domain 2 competencies | The curriculum names topics, not commands or fields |

The CKNE's allowed documentation is `kubernetes.io/docs`, `kubernetes.io/blog`, `docs.cilium.io`, `istio.io/latest/docs` and the task's Quick Reference box. The CoreDNS plugin pages and the Gateway API project site are not on that list. Kubernetes' own pages cover the parts you need most: [Customizing DNS Service](https://kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/) shows the default Corefile and a stub domain, and the [Gateway API concept page](https://kubernetes.io/docs/concepts/services-networking/gateway/) shows the resource model. **Lesson advice.** Learn the `hosts`, `rewrite` and `forward` syntax and the `ReferenceGrant` shape well enough to write them without a browser.

---

## Who Translates a Service?

### The contract, briefly

[CKA 3.1](/k8s/cka/part3-services-networking/module-3.1-services/) teaches the Service types, and [CKA 3.8](/k8s/cka/part3-services-networking/module-3.8-cluster-networking-data-path/) follows one request through the data path; this module builds on both. The part that matters here is the ClusterIP, a virtual address that belongs to the Service, not to a Pod or a node. On every node, some component watches Services and EndpointSlices and translates a connection to the virtual address into a connection to one of the Service's endpoints. Kubernetes ships one such component, kube-proxy, and a network plugin can replace it.

**Lesson advice.** When a Service misbehaves, find the translator before you read any rules. Reading kube-proxy's rules on a node where something else translates the traffic proves nothing, which is exactly what Module 1.1's empty connection-tracking result showed.

### L4 Service settings that change the translation

CKA 3.1 covers the Service types. The CKNE competency "Configuring L4 Services" names no fields; this module covers these, because they change how the translator behaves. They come from the Kubernetes [Service](https://kubernetes.io/docs/concepts/services-networking/service/), [Virtual IPs](https://kubernetes.io/docs/reference/networking/virtual-ips/), [Dual-stack](https://kubernetes.io/docs/concepts/services-networking/dual-stack/) and [external load balancer](https://kubernetes.io/docs/tasks/access-application-cluster/create-external-load-balancer/) pages:

| Field | What it does |
|---|---|
| `sessionAffinity: ClientIP` | Sends a client's connections to the same backend; `sessionAffinityConfig.clientIP.timeoutSeconds` sets how long (default 10800, three hours) |
| `internalTrafficPolicy: Local` | In-cluster traffic goes only to endpoints on the client's node: ready ones or, if none is ready, terminating ones that still serve; with neither, kube-proxy drops it |
| `externalTrafficPolicy: Local` | The same for external traffic, which keeps the client's source address; see below |
| `nodePort` | A fixed port from the API server's `--service-node-port-range` (default 30000-32767); kube-proxy's `--nodeport-addresses` limits which node addresses accept it |
| `loadBalancerClass`, `allocateLoadBalancerNodePorts: false` | Pick a non-default load balancer implementation, and skip node ports for one that routes straight to Pods |
| `ipFamilyPolicy` | `SingleStack`, `PreferDualStack` or `RequireDualStack` on a dual-stack cluster |

The lab checks `sessionAffinity` and `externalTrafficPolicy: Local` on Cilium's replacement.

### kube-proxy's modes

On Linux, kube-proxy has three modes. The Kubernetes documentation describes them in [Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/):

| Mode | How it translates | Status and notes |
|---|---|---|
| `iptables` | NAT chains in the kernel's netfilter: for a Service port and protocol, a `KUBE-SVC-*` chain that picks one endpoint's `KUBE-SEP-*` chain, with a random-probability match on every endpoint rule but the last | The default on Linux; kind uses it unless its configuration says otherwise |
| `nftables` | The kernel's nftables API: an `ip kube-proxy` table (and `ip6 kube-proxy` for IPv6), with a `service-ips` map from address, protocol and port to each Service's chain | Needs kernel 5.13 or later; the documentation calls the nftables API the successor to iptables and notes behaviour differences, such as accepting NodePort traffic only on the node's primary addresses by default (`--nodeport-addresses primary`) |
| `ipvs` | The kernel's IP Virtual Server load balancer; kube-proxy binds each ClusterIP to a dummy interface, `kube-ipvs0`, so finding the address there is normal in this mode | Deprecated since Kubernetes 1.35; the documentation says it will be disabled by default from 1.40 and removed in 1.43 <!-- exam-version-literal: historical 1.35 1.40 1.43 --> |

The mode is one field, `mode`, in kube-proxy's configuration file; on a kubeadm cluster such as kind, that file lives in the `kube-proxy` ConfigMap in `kube-system`. kube-proxy reads the file when it starts. **Lesson advice.** Restart its Pods after a change. At start, kube-proxy also removes some rules that another mode left behind: in the Kubernetes 1.37 source, a kube-proxy starting in `nftables` mode cleans up leftover `iptables` and `ipvs` rules, and one starting in `iptables` or `ipvs` mode cleans up leftover nftables rules. The lab shows the first case: after the switch, no `KUBE-SVC-*` chain is left in iptables. <!-- exam-version-literal: example 1.37 -->

Each mode has its own evidence. A Service with several ports has several chains in `iptables` mode. **Lesson advice.** Match the port before you read a counter:

```bash
# iptables mode: the Service's chain, with per-rule packet counters
iptables-save -t nat | grep -F 'net-lab/web'
iptables -t nat -L KUBE-SVC-<hash> -n -v -x
# nftables mode: the table and the Service map
nft list table ip kube-proxy
nft list map ip kube-proxy service-ips
# either mode: netfilter's connection tracking for the virtual address
conntrack -L -p tcp -d <cluster-ip>
```

### Cilium with and without kube-proxy replacement

Cilium can take over Service translation in eBPF. The Helm value is `kubeProxyReplacement`, and its default is `false`. The Cilium documentation is precise about what `false` still does: it "only enables per-packet in-cluster load-balancing of ClusterIP" services. That is the answer to Module 1.1's question. Cilium's eBPF datapath, which handles the Pod's traffic as it leaves the Pod, rewrote the destination from the ClusterIP to a backend before the packets reached netfilter, so kube-proxy's NAT rules were never consulted and connection tracking never saw a connection to the ClusterIP. A process on the node itself still goes through kube-proxy: in the lab, kube-proxy's packet counters count its requests and not the Pod's.

With `kubeProxyReplacement=true`, Cilium handles ClusterIP, NodePort, LoadBalancer, externalIPs and HostPort itself. It also enables socket-level load balancing: the Cilium documentation describes how, at `connect()` for TCP and connected UDP, and at `sendmsg()` and `recvmsg()` for UDP, the destination is checked against the service table and the socket is connected straight to a backend, so "no additional lower layer NAT is required". The agent then needs the API server's real address. Without kube-proxy, nothing translates the `kubernetes` Service's ClusterIP until Cilium itself is running, so the agent must reach the API server directly. The Cilium guide sets `k8sServiceHost` and `k8sServicePort` for that; another way is `k8sServiceHost=auto`, which the Helm reference describes as a lookup from the `cluster-info` ConfigMap.

Replacing kube-proxy on a running cluster follows the Cilium guide: delete the `kube-proxy` DaemonSet and its ConfigMap (so a kubeadm upgrade does not reinstall it), remove kube-proxy's leftover rules on every node, and install or upgrade Cilium with the replacement on. The guide's rule removal, `iptables-save | grep -v KUBE | iptables-restore`, is for the iptables mode; for the nftables mode, deleting the `kube-proxy` tables removes its rules. `kube-proxy --cleanup` also removes leftover rules (the 1.37 source cleans all three modes with it), but the Kubernetes documentation calls the cleanup function "not an official feature". The guide warns that removing kube-proxy breaks existing Service connections and stops Service traffic until Cilium's replacement is running. **Lesson advice.** On the exam, make this change only if the task asks for it, because it interrupts Service traffic.

**Lesson advice.** Outside a lab, choose the place for this change with care. The Cilium guide says that kube-proxy and the replacement work independently, with NAT tables that do not know about each other, so existing connections break even if both run for a while; it calls that harmless only on a new node or cluster without user traffic. So prefer new nodes or a new cluster, and use a running one only in a maintenance window. Before you remove anything:

1. Save what you would need to go back: kube-proxy's DaemonSet and ConfigMap as YAML, and the Cilium release's values (`helm get values`).
2. Write down the probes that must pass afterwards, and run them now: a ClusterIP from a Pod and from a node, a NodePort or load balancer address from outside, and a DNS name.
3. Check that every node reaches the API server at the address you will give Cilium.

**Lesson advice.** Rehearse the way back on a test cluster before you need it. `helm rollback` returns the Cilium release to an earlier revision, and the saved objects are what you need to run kube-proxy again. The Cilium guide warns that connections break in this direction too, and this lab does not run it, so prove your own order of steps with the same probes.

**Lesson advice.** Which of the three should a cluster run?

- **Stay with kube-proxy in `iptables` mode** when it works for you. It is the default on Linux. The Kubernetes page says that the faster packet path of `nftables` becomes noticeable only with tens of thousands of Services.
- **Move to `nftables` mode** when endpoint changes reach the rules too slowly on a large cluster: the page describes it as faster and more efficient at processing them. Check first that every node has kernel 5.13 or later, that no firewall needs the accept rules which only the `iptables` mode adds for NodePorts, and that your network plugin supports the mode.
- **Let Cilium replace kube-proxy** when Cilium is already your network plugin and you want what the replacement adds, such as DSR (direct server return, explained below). The price is a new owner: `cilium-dbg` takes the place of the rule listings, and Service traffic depends on the agent's configuration.

The agent reports the replacement's state:

```bash
kubectl -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg status --verbose   # KubeProxyReplacement Details
kubectl -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg service list       # frontends and their backends
kubectl -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg bpf lb list        # the same table, as eBPF maps
```

`cilium-dbg status --verbose` prints a `KubeProxyReplacement Details` block: the status, whether socket LB is enabled, the NodePort mode (`SNAT` by default) and which Service types the agent handles. With the replacement off, the lab's agent lists only `ClusterIP: Enabled`; with it on, every type is enabled. `ds/cilium` picks one agent. **Lesson advice.** When the question is about one node, select the agent on that node, as the lab does.

### Source addresses: SNAT, DSR and externalTrafficPolicy

When a request arrives at a NodePort or LoadBalancer address on one node and its backend runs on another, the first node forwards it. By default, Cilium does this in SNAT mode: the receiving node rewrites the source to an address of its own, so the backend sees that node, not the client. Two features change that:

- **`externalTrafficPolicy: Local`** sends external traffic only to endpoints on the node that received it, so no forwarding and no source rewrite happens. A node without a local endpoint does not forward the traffic. For `LoadBalancer` Services with this policy, Kubernetes allocates a `healthCheckNodePort`. kube-proxy answers it with HTTP 200 while it is healthy and the node has a *ready* local endpoint, and with 503 otherwise. So during a drain, a node whose last local endpoint is terminating already answers 503 while that endpoint still serves: the load balancer can stop sending new clients there before the endpoint is gone. How soon it does depends on how often it polls. In the lab, Cilium answered 200 on the node with a ready endpoint and 503 on the node without one. An external load balancer that polls the port can leave out the nodes that fail the check.
- **DSR (direct server return)**, Cilium's `loadBalancer.mode=dsr`, forwards the request with the original client address and lets the backend's node reply to the client directly. The Cilium documentation lists the client source address preservation as an advantage and states the cost: the IP-option and IPIP dispatch methods need native routing and do not work in encapsulation mode, IPIP also needs the Service's port to equal the backend's port, and the Geneve dispatch works with native routing or Geneve tunnelling, not with VXLAN. A `hybrid` mode uses DSR for TCP and SNAT for UDP.

The lab runs Cilium in its default VXLAN tunnel mode, so it does not enable DSR. **Lesson advice.** Know which knob preserves the source address, and what each requires.

### Troubleshooting Service traffic

[CKA 5.6](/k8s/cka/part5-troubleshooting/module-5.6-services/) teaches the Service troubleshooting ladder. The CKNE adds Cilium's replacement to its translator step. **Lesson advice.** Work from the object model down to the node, and stop at the first layer that is wrong:

1. **Selector and endpoints.** `kubectl get endpointslices -l kubernetes.io/service-name=<svc>`: if the Service has no endpoints, compare its selector with the Pods' labels. A Service without a selector gets no EndpointSlices from Kubernetes, so look for whoever should create them. If endpoints exist but none is `ready`, read their other conditions: `serving=false` points to a Pod that is not ready, and a readiness probe can fail for a network reason too; `terminating=true` means that the Pod is being deleted. The Endpoint Availability section below covers the conditions.
2. **Backend reachable directly.** `curl <pod-ip>:<target-port>` from a Pod. If this fails, go back to Module 1.1's Pod connectivity checks.
3. **Translator.** Identify it (`kube-proxy` mode, or `cilium-dbg status`), then read its table for the Service: a missing frontend, a stale backend or zero counters while clients send traffic.
4. **Name.** Only once the address works, test the name with `dig`. The CoreDNS section covers what can go wrong there.

---

## Customizing CoreDNS

### The Corefile

CoreDNS reads its configuration, the Corefile, from the `coredns` ConfigMap in `kube-system`. [CKA 3.3](/k8s/cka/part3-services-networking/module-3.3-dns/) covers the default file and how Pods use it, and the [Platform DNS deep dive](/platform/toolkits/infrastructure-networking/networking/module-5.3-dns-deep-dive/) goes further into resolution and caching. The lab's cluster ships this Corefile:

```text
.:53 {
    errors
    health {
       lameduck 5s
    }
    ready
    kubernetes cluster.local in-addr.arpa ip6.arpa {
       pods insecure
       fallthrough in-addr.arpa ip6.arpa
       ttl 30
    }
    prometheus :9153
    forward . /etc/resolv.conf {
       max_concurrent 1000
    }
    cache 30 {
       disable success cluster.local
       disable denial cluster.local
    }
    loop
    reload
    loadbalance
}
```

`.:53` opens a server block for every name on port 53. Each directive directly inside the block is a plugin, and some plugins take settings in braces of their own. Two facts about plugins decide whether an edit works:

- **Order in the file is not order of execution.** The CoreDNS manual states that the order of plugins in the Corefile does not determine the order of the plugin chain; the order is fixed in `plugin.cfg` when CoreDNS is built. Where you put `rewrite` inside the block does not matter: it always runs before `hosts` and `kubernetes`.
- **A plugin that owns a name ends the chain, unless it falls through.** `hosts` answers the names it knows. For an `A` or `AAAA` query about any other name in its zones, which default to the server block's zones, it answers `SERVFAIL` itself unless you add `fallthrough`, which passes the query on to the next plugin.

### Three customizations

Three customizations for the "Customizing coreDNS for Services" competency, as they appear in the lab:

```text
.:53 {
    ...
    hosts {
        192.0.2.10 legacy.lab.internal
        fallthrough
    }
    rewrite name exact db.lab.internal web.net-lab.svc.cluster.local
    kubernetes cluster.local in-addr.arpa ip6.arpa {
    ...
}
corp.example:53 {
    errors
    cache 30
    forward . 10.96.x.y
}
```

- **`hosts`** answers `legacy.lab.internal` from an inline entry. `fallthrough` keeps every other name working.
- **`rewrite name exact`** rewrites the query name before the `kubernetes` plugin sees it, so `db.lab.internal` resolves to the `web` Service's ClusterIP. For an `exact` rule, CoreDNS also rewrites the answer back to the name the client asked about. The other match types (`prefix`, `suffix`, `substring`, `regex`) need an `answer` option such as `answer auto` for that, and the CoreDNS documentation warns that some resolvers treat an answer that does not match the question as an attack.
- **A stub domain** is a second server block for one zone, here `corp.example`, whose `forward` plugin sends those queries to another DNS server. The Kubernetes page on customizing DNS uses the same shape for a Consul domain. The target is usually an IP address. Since CoreDNS 1.14.4 it also accepts a host name there, which it resolves once, at startup, through the resolver in CoreDNS's `/etc/resolv.conf` unless the `resolver` option names another. The plugin page names a cluster Service name such as `my-dns.svc.cluster.local` as a possible target, and its example pairs a host-name target with a `resolver` that can answer it. The Kubernetes page still says that CoreDNS does not support FQDNs for stub domains and nameservers; that note predates host-name support in `forward`. **Lesson advice.** On the exam, use the IP address: it needs no name lookup when CoreDNS starts. In the lab, the target is the ClusterIP of the `corp-dns` Service, in front of a second CoreDNS Pod that plays the company DNS server.

### Reload, per replica

The `reload` plugin checks the Corefile every 30 seconds, with up to 15 seconds of jitter, and applies a changed file without a restart. Before that, the kubelet has to update the ConfigMap's file inside each CoreDNS Pod, which takes its own time; the Kubernetes page says to allow two minutes.

Each CoreDNS replica reloads on its own schedule. While one has the new Corefile and another has the old one, the Service spreads queries across both, and answers can disagree. Each successful reload logs `Reloading` and then `Reloading complete`. **Lesson advice.** Prove a change from each replica's log, not from one lucky query.

### A Corefile that does not parse

The `reload` plugin is safe in one direction: if the new Corefile does not parse, CoreDNS keeps running the old configuration and logs an error. In the lab the log line is `[ERROR] plugin/reload: Corefile changed but reload failed: ...`, and DNS keeps answering with the previous configuration. That safety ends at the next restart. A CoreDNS Pod that starts with a broken Corefile exits, so each node drain, rollout or eviction can cost you a replica, and once no old replica is left, a silent mistake has become a DNS outage. The plugin page also names a change that is not safe: if you move the port of `health` or `prometheus` to one that is already in use, the reload fails after the old listener has closed. DNS runs on with the old configuration, but that endpoint is broken.

**Lesson advice.** Two habits protect you from a Corefile that does not parse:

1. **Keep the previous Corefile before you edit**, for example `kubectl -n kube-system get configmap coredns -o jsonpath='{.data.Corefile}' > Corefile.orig`, and roll back by applying it again.
2. **Validate a new Corefile before it reaches the real ConfigMap** by running the cluster's own CoreDNS image against it in a throwaway Pod. A broken file fails at once with the line number and the reason, such as `Unknown directive 'hostz'`.

---

## Pod Endpoint Availability

### What decides whether an endpoint gets traffic

[CKA 3.2](/k8s/cka/part3-services-networking/module-3.2-endpoints/) teaches EndpointSlices, and [CKAD 3.1](/k8s/ckad/part3-observability/module-3.1-probes/) teaches probes. The CKNE competency, configuring Pod endpoint availability, joins them. The EndpointSlice controller turns each Pod into an endpoint with three conditions, defined on the [EndpointSlices page](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/):

| Condition | Meaning | Pod source |
|---|---|---|
| `serving` | The endpoint is serving responses | The Pod's `Ready` condition |
| `terminating` | The endpoint is terminating | The Pod has a deletion timestamp |
| `ready` | A shortcut for `serving` and not `terminating` | Always `true` when the Service sets `publishNotReadyAddresses: true` |

Service proxies normally ignore endpoints that are `terminating`, and use the `serving` ones that are left, which are the `ready` ones. The documentation adds one exception: they may route to endpoints that are both `serving` and `terminating` if all available endpoints are terminating, so a Service whose Pods are all being replaced does not drop traffic outright.

Each of these inputs moves the conditions:

- **A readiness probe** sets the container's readiness, which feeds the Pod's `Ready` condition. While it fails, the endpoint is `serving=false` and `ready=false`.
- **A readiness gate** adds a condition of your own to `spec.readinessGates`. The Pod is `Ready` only when all containers are ready and every gate condition is `True`; a missing condition counts as `False`. Something outside the Pod, such as a load-balancer controller, sets the condition through the Pod's `status` subresource. `kubectl get pod -o wide` shows the gates in a `READINESS GATES` column, such as `0/1`, and the Pod's conditions show `ContainersReady=True` beside `Ready=False`.
- **`publishNotReadyAddresses: true`** on a Service marks every selected endpoint `ready`, whatever the Pod says. The Service API reference names its primary use: a StatefulSet's headless Service that publishes SRV DNS records for its Pods so that peers can discover each other. The lab shows its DNS name returning a Pod that the normal Service refuses to route to.
- **A `preStop` hook** runs when the Pod is deleted, before the container receives `SIGTERM`. During it, the endpoint is `terminating=true`, `ready=false`, and still `serving=true` while the Pod's `Ready` condition is `True`, so while the traffic policy still allows another ready endpoint, proxies send new connections there and the application can finish those in flight. With no such endpoint left, the exception above applies, and the terminating Pod can still receive traffic; under a `Local` policy, only the endpoints on the same node count. The grace period countdown starts before the hook runs, so the hook and the shutdown share `terminationGracePeriodSeconds`. The lab uses the `sleep` handler, which the kubelet runs, so the image needs no `sleep` binary.

### Traffic distribution

`spec.trafficDistribution` expresses a preference for nearby endpoints. The Kubernetes documentation lists `PreferSameZone` (endpoints in the client's zone), `PreferSameNode` (endpoints on the client's node) and `PreferClose`, a deprecated older name for `PreferSameZone`. Without the field, traffic is spread over all endpoints. The EndpointSlice controller expresses the preference as hints on each endpoint, `hints.forZones` and, for `PreferSameNode`, also `hints.forNodes`, and the proxy on each node reads them. With `PreferSameNode`, a client whose node has no available endpoint falls back to its zone, and then to the whole cluster.

Two details about this field:

- **It is a preference, carried out by the proxy.** kube-proxy honours the hints. Cilium's replacement honours them only with `loadBalancer.serviceTopology=true`, which the lab sets, and version 1.20.6 reads the zone hints but not the node hints. There, `PreferSameNode` works as a preference for the zone. <!-- exam-version-literal: example 1.20 --> **Lesson advice.** If the field changes nothing, check the proxy's configuration.
- **A `Local` traffic policy wins.** If `externalTrafficPolicy` or `internalTrafficPolicy` is `Local`, it takes precedence over `trafficDistribution` for that kind of traffic. So does the legacy `service.kubernetes.io/topology-mode: Auto` annotation.

**When not to use it.** A preference for nearby endpoints can overload them. The Kubernetes documentation warns that endpoints may become overloaded when a zone has too few of them for its clients, especially if traffic is not spread evenly over the zones.

Hypothetical scenario: a Service has four Pods, two in zone A and two in zone B, and each Pod can serve 100 requests per second. Clients in zone A send 300 requests per second, clients in zone B 60. Assume that each group of endpoints shares its load equally.

> **Pause and decide:** would you set `PreferSameZone` here? Work out the load per Pod with and without it before you open the answer.

<details>
<summary>Compare the two settings</summary>

| Setting | Each Pod in zone A | Each Pod in zone B |
|---|---|---|
| No `trafficDistribution` | 360 / 4 = 90 | 360 / 4 = 90 |
| `PreferSameZone` | 300 / 2 = 150, over its limit | 60 / 2 = 30, mostly idle |
| `PreferSameZone`, with two more Pods in zone A | 300 / 4 = 75 | 60 / 2 = 30 |

Without the field, all four Pods stay under their limit, but part of the traffic crosses zones. With `PreferSameZone` alone, zone A is overloaded while zone B idles, and as long as the overloaded Pods stay ready, nothing sends their traffic elsewhere. **Lesson advice.** Use the setting once zone A has the capacity for its own clients. The Kubernetes page suggests spreading Pods with topology spread constraints, or a separate Deployment for each zone that scales on its own.

**Lesson advice.** Before you turn the preference on, compare each zone's request rate with the capacity of its own Pods. Afterwards, watch request rate and latency per zone, not only the total: a total does not show that one zone is over its limit.

</details>

The lab labels its two kind nodes as two zones. It tests the zone preference with traffic, and reads the node hints only in the EndpointSlice.

---

## Managing Traffic with the Gateway API

### The resource model and its roles

[CKA 3.5](/k8s/cka/part3-services-networking/module-3.5-gateway-api/) introduces the Gateway API. It splits what an Ingress did in one object across objects that different people own:

```text
  GatewayClass  (cluster-scoped; names the controller)       infrastructure provider
       ^ gatewayClassName
  Gateway       (listeners: port, protocol, hostname,        cluster operator
       ^          which namespaces may attach routes)
       | parentRefs
  HTTPRoute     (matches, filters, backendRefs)              application developer
       | backendRefs (another namespace needs a ReferenceGrant)
       v
  Service  ->  EndpointSlices  ->  Pods
```

The Gateway API is an add-on: its CRDs and a controller must be installed, and nothing happens until a controller accepts the `GatewayClass` through its `controllerName`. The CRDs come in two channels, `standard` and `experimental`; the lab's controller installs Gateway API v1.6.1 from the experimental channel.

### Attaching a route

A route attaches to a Gateway only if both sides agree:

- The route's `parentRefs` names the Gateway (and its namespace, if different).
- The listener's `allowedRoutes.namespaces.from` allows the route's namespace. The default is `Same`, so a route in another namespace is refused unless the listener says `All` or `Selector`. With `Selector`, the route's namespace must carry the selected labels.
- If both the listener and the route set host names, at least one must intersect; a route that sets no `hostnames` matches any listener host name.

A refused route reports it in `status.parents[].conditions`, with `Accepted=False` and a reason such as `NotAllowedByListeners` or `NoMatchingListenerHostname`. Route attachment across namespaces needs no `ReferenceGrant`: the listener's `allowedRoutes` is the consent. Other cross-namespace references need a grant.

### Routing rules and filters

An `HTTPRoute` rule has `matches` (path, headers, query parameters, method), optional `filters` and `backendRefs`. The API's filters include these:

| Filter | What it does |
|---|---|
| `RequestHeaderModifier` | Adds, sets or removes request headers before the backend sees the request |
| `URLRewrite` | Rewrites the host name or path; `ReplacePrefixMatch` replaces the matched path prefix |
| `RequestRedirect` | Answers with a redirect instead of forwarding |
| `RequestMirror` | Sends a copy of the request to another backend and ignores its response |

Several `backendRefs` with `weight` split traffic between backends, which is how a canary works. `GRPCRoute` has the same structure, with matches on gRPC service and method instead of paths.

### ReferenceGrant

A route that sends traffic to a Service in another namespace needs that namespace's permission. A `ReferenceGrant` in the target namespace lists which kinds, from which namespaces, may reference which kinds there:

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: ReferenceGrant
metadata:
  name: allow-net-lab-routes
  namespace: shop                # the namespace that owns the Service
spec:
  from:
  - group: gateway.networking.k8s.io
    kind: HTTPRoute
    namespace: net-lab           # the namespace of the route
  to:
  - group: ""                    # core API group
    kind: Service
    name: catalog                # omit to allow every Service in shop
```

`ReferenceGrant` was promoted to `v1` in Gateway API v1.5, so an older installation does not serve that version. **Lesson advice.** Check what the cluster serves with `kubectl api-resources --api-group=gateway.networking.k8s.io` before you write the manifest.

> **Pause and predict:** a listener allows a route's namespace, the route names a Service in a third namespace, and no grant exists. Does the route attach to its Gateway? What does a client receive?

<details>
<summary>Check your prediction</summary>

The route is still accepted, because attachment is the listener's decision. Its `ResolvedRefs` condition is `False` with reason `RefNotPermitted`, and the `HTTPRoute` API says that requests which would have been routed to an invalid backend must receive HTTP 500.

</details>

### Status triage

**Lesson advice.** Read status before you read logs. Each object reports what its controller made of it. Two checks come first. A condition can be older than your last edit: compare its `observedGeneration` with the object's `metadata.generation`. And a route has one set of conditions for each parent, so read the set whose `parentRef` names your Gateway.

| Object | Condition | Lesson advice: look for |
|---|---|---|
| `GatewayClass` | `Accepted` | `Unknown` with reason `Pending` ("Waiting for controller", the CRD's default status): no controller has processed the class yet. Check that a controller runs and that it owns this `controllerName`. `False`: a controller looked at the class and rejected it |
| `Gateway` | `Accepted`, `Programmed` | Both `Unknown`/`Pending`: no controller has processed it; look at its class first. `Programmed=False` with `AddressNotAssigned`: the controller could not assign the Gateway an address |
| `Gateway` listeners | `attachedRoutes`, per-listener conditions | `0` attached routes while you expect one |
| Route | No entry for the parent | No controller took the route for that parent. Check the name and namespace in `parentRefs`, and that the Gateway's class is accepted |
| Route, per parent | `Accepted` | `NotAllowedByListeners`, `NoMatchingListenerHostname`, `NoMatchingParent` |
| Route, per parent | `ResolvedRefs` | `RefNotPermitted` (no grant), `BackendNotFound` (no such Service), `InvalidKind` |

```bash
kubectl get gatewayclass,gateway -A
kubectl get httproute <name> -o yaml    # metadata.generation, and each parent's parentRef and conditions
```

In the lab the `Gateway` gets its address from a `CiliumLoadBalancerIPPool`, Envoy Gateway's proxy Service is a `LoadBalancer`, and requests go to that address with a `Host` header. The controller is illustrative; Cilium and Istio implement the same Gateway API, and the exam's allowed documentation covers both.

---

## Version Snapshot

> **Landscape snapshot — as of 2026-12.** **Lesson advice.** These versions change, so check each project's own documentation before you rely on them.
>
> | Component | Version in the lab | Note |
> |---|---|---|
> | Kubernetes | 1.37.0 (kind node image) <!-- exam-version-literal: example 1.37 --> | From `docs/pins/kubernetes.yaml`. |
> | Cilium | 1.20.6 <!-- exam-version-literal: example 1.20 --> | Its compatibility list names Kubernetes 1.33 to 1.36 as e2e tested; the lab runs it on a 1.37 node image, which shows this lab working, not upstream support. <!-- exam-version-literal: example 1.33 1.36 1.37 --> |
> | CoreDNS | 1.14.6 | From the cluster that the kind node image creates. The stub DNS server uses the same image. |
> | Envoy Gateway | 1.10.1 | Its compatibility matrix lists Kubernetes 1.34 to 1.37 and Gateway API v1.6.1 for the 1.10 release. <!-- exam-version-literal: example 1.34 1.37 --> |
> | Gateway API CRDs | 1.6.1, experimental channel | The Envoy Gateway chart installs Gateway API CRDs. |
> | kind / node image | 0.33.0 / Kubernetes 1.37.0 <!-- exam-version-literal: example 1.37 --> | From `docs/pins/kubernetes.yaml`. |
> | Lab images | `agnhost` 2.68.0, `netshoot` v0.17 | Illustrative tooling. |

---


## Common Mistakes

| Mistake | Why it happens | Lesson advice: the fix |
|---|---|---|
| Reading kube-proxy's rules to debug a Service on a Cilium cluster | kube-proxy is running and its rules exist | Check `cilium-dbg status` first: even with `kubeProxyReplacement=false`, Cilium translates the Pods' ClusterIP traffic before netfilter |
| Editing the kube-proxy ConfigMap and expecting a new mode | The ConfigMap looks like live configuration | Restart the kube-proxy DaemonSet, then confirm `Using nftables Proxier` (or the mode you chose) in its log |
| Deleting kube-proxy before Cilium knows the API server's address | `k8sServiceHost` looks optional on a cluster that had kube-proxy | Set `k8sServiceHost` and `k8sServicePort` to the API server's real address (or `k8sServiceHost=auto`) in the same change |
| Testing a Corefile change with one query | The first answer is correct | Check that every CoreDNS Pod logged `Reloading complete`, or query each Pod's IP |
| Trusting a Corefile because DNS still works after the edit | `reload` keeps the old configuration when the new one fails | Read the log for `reload failed`, validate the file in a throwaway Pod, and keep the previous Corefile to roll back |
| `hosts` without `fallthrough` in the main server block | The entry answers correctly in testing | Add `fallthrough`, or `hosts` answers `SERVFAIL` for every name it does not know, Service names included |
| A stub-domain `forward` to a host name, on an older CoreDNS or without a `resolver` that can answer it | Host names work almost everywhere else | Host-name targets need CoreDNS 1.14.4 or later and are resolved once at startup through CoreDNS's `/etc/resolv.conf` unless `resolver` is set; use the server's IP address, or name a `resolver` that can answer |
| Patching a readiness gate condition with plain `kubectl patch pod` | The condition is in `status` | Patch the `status` subresource (`kubectl patch --subresource=status`), as the lab does |
| Setting `trafficDistribution` on a Cilium cluster without topology support | The field validates and the hints appear | Enable `loadBalancer.serviceTopology=true`, then prove it from the client side |
| An `HTTPRoute` pointing at a Service in another namespace with no grant | The route reports `Accepted=True` | Read `ResolvedRefs`; add a `ReferenceGrant` in the Service's namespace |

---

## Quiz

<details>
<summary>1. On a cluster running kube-proxy in iptables mode and Cilium with <code>kubeProxyReplacement=false</code>, a Pod's requests to a ClusterIP succeed, but the Service's <code>KUBE-SVC-*</code> chain shows zero packets and <code>conntrack -L -d &lt;cluster-ip&gt;</code> shows nothing. A colleague concludes kube-proxy is broken. Evaluate the conclusion.</summary>

It is wrong. With the replacement off, Cilium still load-balances ClusterIP traffic from the Pods it manages, per packet, in eBPF as the traffic leaves the Pod. The packet's destination is already a backend Pod when it reaches netfilter, so kube-proxy's chain never matches and connection tracking never sees the ClusterIP. kube-proxy still handles traffic that does not pass a Cilium-managed interface, such as a process on the node: a request from the node increments the chain's counters and leaves a connection-tracking entry with the ClusterIP as its original destination. `cilium-dbg status --verbose` shows `ClusterIP: Enabled` under `KubeProxyReplacement Details`.

</details>

<details>
<summary>2. A task asks you to move a kubeadm cluster's kube-proxy from iptables to nftables mode. You change <code>mode</code> in the <code>kube-proxy</code> ConfigMap. Ten minutes later, <code>iptables-save -t nat</code> still shows every <code>KUBE-SVC-*</code> chain. What did you miss, and how do you prove the switch?</summary>

The restart. kube-proxy reads its configuration file when it starts, so a Pod that has not restarted since your change still runs the old mode; `kubectl -n kube-system get pods` shows each Pod's age and restarts. **Lesson advice.** Restart them with `kubectl -n kube-system rollout restart daemonset/kube-proxy`. Prove the switch three ways: the log line `Using nftables Proxier`, the `ip kube-proxy` table in `nft list tables` with the Service's address in its `service-ips` map, and the old `KUBE-SVC-*` chains gone from iptables, because kube-proxy removes them when it starts in `nftables` mode. Then confirm the Service still answers. On a real node, also check the kernel, since the nftables mode needs 5.13 or later.

</details>

<details>
<summary>3. You enabled Cilium's replacement with <code>kubeProxyReplacement=true</code> and deleted kube-proxy, but left out <code>k8sServiceHost</code>. The new agent Pods do not become ready. Why?</summary>

Without kube-proxy, nothing translates the `kubernetes` Service's ClusterIP until Cilium's own service handling is running, and Cilium needs the API server to start. The agent would reach the API server through an address only it can translate. Setting `k8sServiceHost` and `k8sServicePort` to the API server's real address and port breaks that circle; the Cilium kube-proxy-free guide sets both for this reason, and the Helm reference also offers `k8sServiceHost=auto`, which looks the address up in the `cluster-info` ConfigMap.

</details>

<details>
<summary>4. A <code>LoadBalancer</code> Service uses <code>externalTrafficPolicy: Local</code> and has one backend Pod. The cloud load balancer marks one of three nodes healthy. A developer wants all three healthy "for redundancy" and proposes switching to <code>Cluster</code>. What does each choice cost?</summary>

With `Local`, only nodes with a ready local endpoint answer 200 on the `healthCheckNodePort`, so a load balancer that checks the port uses the node that can serve it, and the backend sees the client's real address because no node forwards and rewrites it. With `Cluster`, any healthy node can accept the traffic and forward it to the one backend, so the load balancer can use all three, but in Cilium's default SNAT mode the extra hop hides the client's address from the backend (in the lab, the backend saw an address that was neither the client's nor the one the client called). Redundancy comes from more replicas spread across nodes, not from the policy. Cilium's DSR mode also keeps the source address when a node forwards the request to another, with its routing requirements.

</details>

<details>
<summary>5. After adding a <code>hosts</code> entry to the Corefile, <code>dig legacy.lab.internal</code> answers correctly twice in a row, but an application on another Pod still cannot resolve the name a minute later. What is the likely cause, and what proves it?</summary>

The two CoreDNS replicas reload independently: one has the new Corefile, the other does not yet, because the kubelet updates each Pod's copy of the ConfigMap on its own schedule and `reload` checks every 30 seconds with jitter. The two `dig` queries happened to reach the updated replica. **Lesson advice.** Prove it from every replica's log (`Reloading complete` once per Pod), or query each CoreDNS Pod's IP with `dig @<pod-ip>`. Wait for all replicas before you call the change done.

</details>

<details>
<summary>6. You applied a Corefile edit and DNS still works, but one CoreDNS Pod logs <code>Corefile changed but reload failed: ... Unknown directive</code>. Nothing is broken. Should you leave it until later?</summary>

No. `reload` kept the old configuration, so DNS works now, but the ConfigMap holds a file that does not parse. The next CoreDNS Pod that starts, after a node drain, a rollout or an eviction, reads that file and exits, so DNS capacity drops one replica at a time. **Lesson advice.** Restore the previous Corefile now, wait until each replica that logged the failure also logs `Reloading complete`, and validate the intended edit in a throwaway Pod running the cluster's CoreDNS image before you apply it again.

</details>

<details>
<summary>7. A Deployment's Pods show <code>1/1</code> containers ready and <code>Running</code>, but the Service has no ready endpoints and <code>kubectl get pod -o wide</code> shows <code>0/1</code> under <code>READINESS GATES</code>. What is happening, and who should fix it? Then compare a Pod whose gate condition is already <code>True</code> but whose readiness probe fails: what do <code>ContainersReady</code>, <code>Ready</code>, <code>serving</code> and <code>ready</code> say for each of the two?</summary>

The Pods declare a readiness gate whose condition is missing or `False`. A Pod is `Ready` only when its containers are ready and every gate condition is `True`, so the endpoints stay `serving=false` and `ready=false`, and the Pod conditions show `ContainersReady=True` with `Ready=False`. The condition is set by the controller the gate was made for, such as a load-balancer controller registering the Pod. **Lesson advice.** Find out why that controller has not set it. If you patch the condition by hand, as the lab does with the `status` subresource, the Pod becomes `Ready` even if the thing the gate waits for has not happened.

The second Pod's container is not ready, so it shows `ContainersReady=False` and `Ready=False`. Both Pods have the same endpoint conditions, `serving=false` and `ready=false`, so the EndpointSlice cannot tell them apart; `ContainersReady` can. In a Service with `publishNotReadyAddresses: true`, both endpoints would say `ready=true` and still `serving=false`.

</details>

<details>
<summary>8. An <code>HTTPRoute</code> in namespace <code>net-lab</code> sends <code>/shop</code> to Service <code>catalog</code> in namespace <code>shop</code>. The route shows <code>Accepted=True</code>, yet <code>/shop</code> requests through the Gateway return 500 while <code>/</code> works. What do you read before you change anything? If it says <code>RefNotPermitted</code>, what is the fix, and where does it go?</summary>

**Lesson advice.** Read the `ResolvedRefs` condition and its reason for this Gateway, and check that its `observedGeneration` is current. A 500 alone does not name the cause: a wrong Service name (`BackendNotFound`) or an unsupported kind (`InvalidKind`) makes the backend invalid too, and a grant would fix neither. With `RefNotPermitted`, the route attached, but its cross-namespace backend reference is not permitted. The grant lives with the target because the target's owner decides who may reference it. `ReferenceGrant` has a `v1` only since Gateway API v1.5. **Lesson advice.** Check which API version the cluster serves. Then create a `ReferenceGrant` in the `shop` namespace, from `HTTPRoute` in `net-lab` to `Service` (optionally named `catalog`).

</details>

<details>
<summary>9. A Service has <code>internalTrafficPolicy: Local</code> and two backends, both on node A. Pods on node A reach it; Pods on node B time out, although <code>kubectl get endpointslices</code> lists both endpoints as ready. A colleague suggests <code>trafficDistribution: PreferSameNode</code> instead. Explain the timeouts and compare the two settings.</summary>

`internalTrafficPolicy: Local` sends in-cluster traffic only to endpoints on the client's own node, and when that node has none, kube-proxy drops it: node B has no endpoint, so its Pods time out while the endpoints themselves are healthy. `trafficDistribution: PreferSameNode` is a preference instead of a rule: node A's Pods still get their local endpoints, and node B's Pods fall back to the same zone and then to the whole cluster. **Lesson advice.** Use `Local` only when every node that runs clients also runs a backend; otherwise prefer the distribution setting or spread the replicas. If both are set, the `Local` policy wins for internal traffic.

</details>

---

## Hands-On Exercise

This exercise follows the module on a disposable two-node kind cluster: find who translates a Service with Cilium and kube-proxy side by side, switch kube-proxy to nftables, replace kube-proxy with Cilium, customize and roll back CoreDNS, drive EndpointSlice conditions, and route through a Gateway. Blocks that you can see at once prepare the scene or check your work. Your own part is stated as a goal, and its hints, commands and results are closed until you open them. The check blocks look for the names a goal gives, so use those names. The repository's lab harness runs the blocks of this exercise from a proof file on a hosted Linux runner, with kind v0.33.0, the pinned Kubernetes 1.37.0 node image and the runner's Helm. Record what your cluster shows; when it differs, the difference is the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

You need Docker with a running daemon (every `kind` command selects kind's Docker provider, and node-level steps run inside the kind node containers with `docker exec`), kind v0.33.0, a `kubectl` client from 1.36 to 1.38 (inside the one-minor skew of the 1.37 node image), Helm 3.22 or later or Helm 4, and network access to the Helm repositories and container registries. Use one Bash session for the whole exercise. Task 3 also runs a short-lived `nicolaka/netshoot` container on the Docker network of the kind nodes, as a client outside the cluster. Task 2 needs a Linux kernel 5.13 or later. **Lesson advice.** Give Docker 4 CPUs and 8 GB of memory; this is a planning estimate, not a measured minimum. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block refuses to run if this shell already records a lab cluster, if the `kubectl` client or Helm is outside the supported range, or if Docker reports no daemon ID. Each refusal prints its reason and leaves the block with a non-zero status. It then makes a private directory with `mktemp -d`, derives the cluster name from that directory's random suffix, writes the Docker daemon ID to a `docker-id` file before creating anything (so Cleanup can refuse to run against a different daemon), and creates a two-node cluster from the `kindest/node:v1.37.0` image pinned by the digest recorded in `docs/pins/kubernetes.yaml`. The kind configuration sets `disableDefaultCNI: true`, so kind installs no network plugin, and labels the two nodes as zones `zone-a` and `zone-b` for the traffic-distribution task. kind keeps its default kube-proxy in `iptables` mode. The cluster's kubeconfig is written only into the run directory.

Two helpers keep every call on this run's cluster. `svclab` runs `kubectl` with the run's kubeconfig, its `kind-<cluster name>` context, the `net-lab` namespace and a cache directory inside the run directory. `svclab_helm` runs `helm` with the same kubeconfig and context, and keeps Helm's cache, configuration and data directories inside the run directory too.

```bash
svclab() {
  command kubectl --kubeconfig "${SVCLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$SVCLAB_DIR/cache" \
    --context "kind-${SVCLAB_CLUSTER:?run the Setup block first}" --namespace net-lab "$@"
}
svclab_helm() {
  HELM_CACHE_HOME="${SVCLAB_DIR:?run the Setup block first}/helm/cache" \
    HELM_CONFIG_HOME="$SVCLAB_DIR/helm/config" HELM_DATA_HOME="$SVCLAB_DIR/helm/data" \
    command helm --kubeconfig "$SVCLAB_DIR/kubeconfig" \
    --kube-context "kind-${SVCLAB_CLUSTER:?run the Setup block first}" "$@"
}
svclab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
svclab_helm_version=$(helm version --template '{{.Version}}' 2>/dev/null)
if [[ -n ${SVCLAB_CREATED:-} || -n ${SVCLAB_DIR:-} ]]; then
  echo "This shell already has Setup state for '${SVCLAB_CLUSTER:-unknown}'. Follow the Cleanup block if SVCLAB_CREATED is true or the failed-Setup recovery instructions below otherwise." >&2; false
elif [[ -z $svclab_minor || $svclab_minor -lt 36 || $svclab_minor -gt 38 ]]; then
  echo "kubectl client minor '${svclab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif [[ ! $svclab_helm_version =~ ^v(3\.(2[2-9]|[3-9][0-9])|4\.[0-9]+)\. ]]; then
  echo "Helm '${svclab_helm_version:-not found}' is not 3.22 or later or 4.x; install a supported Helm first." >&2; false
elif ! SVCLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $SVCLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset SVCLAB_DOCKER_ID; false
else
  SVCLAB_DIR=$(mktemp -d /tmp/ckne-svclab.XXXXXXXX) &&
    SVCLAB_CLUSTER=ckne-svclab-$(printf %s "${SVCLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$SVCLAB_DOCKER_ID" > "$SVCLAB_DIR/docker-id" &&
    printf 'SVCLAB_DIR=%s\nSVCLAB_CLUSTER=%s\n%s\n' "$SVCLAB_DIR" "$SVCLAB_CLUSTER" 'SVCLAB_DOCKER_ID=$(<"$SVCLAB_DIR/docker-id")' &&
    mkdir "$SVCLAB_DIR/files" &&
    cat > "$SVCLAB_DIR/files/kind.yaml" <<'EOF' &&
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
networking:
  disableDefaultCNI: true
nodes:
- role: control-plane
  labels:
    topology.kubernetes.io/zone: zone-a
- role: worker
  labels:
    topology.kubernetes.io/zone: zone-b
EOF
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$SVCLAB_CLUSTER" --kubeconfig "$SVCLAB_DIR/kubeconfig" \
      --config "$SVCLAB_DIR/files/kind.yaml" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    SVCLAB_CREATED=true &&
    SVCLAB_CP=$SVCLAB_CLUSTER-control-plane && SVCLAB_WORKER=$SVCLAB_CLUSTER-worker &&
    [[ $(KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name "$SVCLAB_CLUSTER" | LC_ALL=C sort | tr '\n' ' ') == "$SVCLAB_CP $SVCLAB_WORKER " ]] &&
    command kubectl --kubeconfig "$SVCLAB_DIR/kubeconfig" --cache-dir "$SVCLAB_DIR/cache" \
      --context "kind-$SVCLAB_CLUSTER" create namespace net-lab &&
    svclab version && echo "helm $svclab_helm_version" &&
    svclab get nodes -L topology.kubernetes.io/zone
fi
```

Continue only when the block printed the `SVCLAB_DIR=...`, `SVCLAB_CLUSTER=...` and `SVCLAB_DOCKER_ID=...` lines, `namespace/net-lab created`, a server version of `v1.37.0`, and two nodes, `<cluster name>-control-plane` in `zone-a` and `<cluster name>-worker` in `zone-b`, both `NotReady`. NotReady is expected here: the configuration turned kind's default network plugin off, and Task 1 installs one. The node check expects exactly those two node names; if it fails, the cluster is still this run's and the Cleanup block below removes it. Stop if `kind create cluster` fails, and open the recovery steps below.

<details>
<summary>If Setup fails</summary>

If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run directory with `rm -f "$SVCLAB_DIR/files/kind.yaml"; rmdir "$SVCLAB_DIR/files"; kept_id=$(<"$SVCLAB_DIR/docker-id"); rm -f "$SVCLAB_DIR/docker-id" && rmdir "$SVCLAB_DIR" && unset SVCLAB_DIR SVCLAB_CLUSTER SVCLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$SVCLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$SVCLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. **Lesson advice.** Do not assume that a failed `kind create cluster` removed what it started; check for the cluster before you clean up. If `kind get clusters` itself fails, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed and you know that this Setup run created the cluster, run `SVCLAB_CREATED=true` and then the Cleanup block below. If you cannot establish that this run created the cluster, leave it alone. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$SVCLAB_DIR/kubeconfig" "$SVCLAB_DIR/files/kind.yaml"; rmdir "$SVCLAB_DIR/files"; kept_id=$(<"$SVCLAB_DIR/docker-id"); rm -f "$SVCLAB_DIR/docker-id" && rmdir "$SVCLAB_DIR" && unset SVCLAB_DIR SVCLAB_CLUSTER SVCLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$SVCLAB_DIR/docker-id"; false; }`.

</details>

`svclab` and `svclab_helm` refuse to run when `SVCLAB_DIR` or `SVCLAB_CLUSTER` is unset: Bash prints `run the Setup block first` and runs nothing. A new terminal has neither the variables nor the helpers, so Bash reports `svclab: command not found` there. In both cases, the command cannot fall back to another cluster. Some `svclab` commands add `-n kube-system` to read another namespace; the kubeconfig and the context stay this run's.

### Task 1: Find Who Translates a Service

This block builds the scene, so run it as it is. It installs Cilium without turning the kube-proxy replacement on, which leaves kube-proxy in charge of Service translation on paper, then creates a two-replica `web` Service spread over both nodes and a `client` Pod on the worker.

```bash
svclab -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep -E '^mode:'
svclab_helm install cilium cilium --repo https://helm.cilium.io/ --version 1.20.6 \
  --namespace kube-system --set ipam.mode=kubernetes
svclab -n kube-system rollout status daemonset/cilium --timeout=300s
svclab wait --for=condition=Ready node --all --timeout=300s
svclab apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 2
  selector:
    matchLabels: {app: web}
  template:
    metadata:
      labels: {app: web}
    spec:
      tolerations:
      - {key: node-role.kubernetes.io/control-plane, operator: Exists, effect: NoSchedule}
      topologySpreadConstraints:
      - {maxSkew: 1, topologyKey: kubernetes.io/hostname, whenUnsatisfiable: DoNotSchedule, labelSelector: {matchLabels: {app: web}}}
      containers:
      - name: web
        image: registry.k8s.io/e2e-test-images/agnhost:2.68.0
        args: ["netexec", "--http-port=8080"]
        ports: [{containerPort: 8080}]
---
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector: {app: web}
  ports: [{port: 80, targetPort: 8080}]
---
apiVersion: v1
kind: Pod
metadata:
  name: client
spec:
  nodeName: $SVCLAB_WORKER
  containers:
  - name: client
    image: nicolaka/netshoot:v0.17
    command: ["sleep", "infinity"]
EOF
svclab rollout status deployment/web --timeout=180s
svclab wait --for=condition=Ready pod/client --timeout=180s
svclab get pods -o wide
SVCLAB_SVC=$(svclab get service web -o jsonpath='{.spec.clusterIP}') && echo "web ClusterIP: $SVCLAB_SVC"
SVCLAB_AGENT=$(svclab -n kube-system get pods -l k8s-app=cilium --field-selector spec.nodeName="$SVCLAB_WORKER" -o jsonpath='{.items[0].metadata.name}') &&
  echo "worker agent: $SVCLAB_AGENT"
svclab_lb() {  # usage: svclab_lb <service>: print the backend IPs in the worker agent's load-balancing map for port 80, in slot order
  local svclab_vip
  svclab_vip=$(svclab get service "$1" -o jsonpath='{.spec.clusterIP}') &&
    svclab -n kube-system exec "$SVCLAB_AGENT" -c cilium-agent -- cilium-dbg bpf lb list |
    awk -v svc="$svclab_vip:80/" 'index($1, svc) == 1 && $2 != "(0)" {sub(/:.*/, "", $3); print $2, $3}' | sort
}
for svclab_try in $(seq 1 30); do
  [[ $(docker exec "${SVCLAB_WORKER:?run the Setup block first}" iptables-save -t nat | grep -c 'net-lab/web.*--to-destination') -eq 2 && $(svclab_lb web | wc -l) -eq 2 ]] && break
  sleep 1
done
svclab_chain=$(docker exec "${SVCLAB_WORKER:?run the Setup block first}" iptables-save -t nat |
  awk '/^-A KUBE-SERVICES/ && /net-lab\/web/ {for (i = 1; i <= NF; i++) if ($i == "-j") print $(i + 1)}' | head -n 1) &&
  echo "kube-proxy chain for net-lab/web: $svclab_chain"
```

The block prints `mode: iptables` for kube-proxy, the Service's ClusterIP and the name of the worker's Cilium agent; both nodes become Ready. It defines `svclab_lb`, which prints the backends in the map that the worker's data path forwards from. The block does not rely on the rollout alone: it then checks up to 30 times until kube-proxy's rules and Cilium's map each hold two backends. Last, it prints the name of kube-proxy's chain for `web` and keeps it in `svclab_chain`.

**Step 1. Goal:** `client` sends six requests to the ClusterIP of `web`. Decide which component translated them, and prove it from the worker node with two readings: one that shows the translator at work, and one that shows the other candidate idle.

> **Pause and predict:** kube-proxy is running and its rules for `web` exist. After the six requests, what do you expect its packet counters and the node's connection tracking to show?

<details>
<summary>Hint 1: what to compare</summary>

There are two candidates on this node, kube-proxy and the Cilium agent, and each leaves traces of its own. A rule that exists does not show that it was used; a counter that moved during your requests does. Only one of the two sees a Pod's packet first.

</details>

<details>
<summary>Hint 2: where to look</summary>

kube-proxy leaves its traces in the chain in `$svclab_chain`, in the NAT table, and in netfilter's connection tracking for the ClusterIP. Cilium leaves its own in the agent's status, its service list and its own connection-tracking table. [kube-proxy's modes](#kube-proxys-modes) and [Cilium with and without kube-proxy replacement](#cilium-with-and-without-kube-proxy-replacement) show the commands, except the one for the last table: `cilium-dbg bpf ct list global`. The first kind runs on the node (`docker exec "$SVCLAB_WORKER" ...`), the second inside the agent (`svclab -n kube-system exec "$SVCLAB_AGENT" -c cilium-agent -- ...`).

</details>

<details>
<summary>Solution: the commands and what they show</summary>

```bash
docker exec "$SVCLAB_WORKER" iptables-save -t nat | grep -F 'net-lab/web'
svclab_ok=0; for svclab_try in 1 2 3 4 5 6; do svclab exec client -- curl -s --max-time 5 "http://$SVCLAB_SVC/hostname" && svclab_ok=$((svclab_ok + 1)); echo; done; echo "answered from the Pod: $svclab_ok of 6"
docker exec "$SVCLAB_WORKER" iptables -t nat -L "$svclab_chain" -n -v -x
docker exec "$SVCLAB_WORKER" conntrack -L -p tcp -d "$SVCLAB_SVC"
svclab -n kube-system exec "$SVCLAB_AGENT" -c cilium-agent -- cilium-dbg status --verbose | sed -n '/^KubeProxyReplacement Details:/,/^  Annotations:/p'
svclab -n kube-system exec "$SVCLAB_AGENT" -c cilium-agent -- cilium-dbg service list
svclab -n kube-system exec "$SVCLAB_AGENT" -c cilium-agent -- cilium-dbg bpf ct list global | grep -F -- "-> $SVCLAB_SVC:80" | head -n 3
```

Expected results:

- kube-proxy's rules for `net-lab/web` are present: a `KUBE-SERVICES` rule for the ClusterIP that jumps to a `KUBE-SVC-*` chain, a random-probability rule for each endpoint but the last, which takes the remaining traffic, and a `DNAT --to-destination` per endpoint.
- `answered from the Pod: 6 of 6`. The answers can name both `web` Pods.
- Every rule in the `KUBE-SVC-*` chain still counts `0` packets, and `conntrack` reports `0 flow entries have been shown`.
- The agent's `KubeProxyReplacement Details` say `Status: False` and `Socket LB: Disabled`, and under `Services` only `ClusterIP: Enabled`. `cilium-dbg service list` has a `ClusterIP` frontend for `web` with both backends, and Cilium's own connection-tracking table has `TCP SVC` entries from `client`'s address to the ClusterIP.

Cilium translated the Pod's traffic, per packet, as it left the Pod: the `ClusterIP: Enabled` line is the Cilium documentation's "per-packet in-cluster load-balancing of ClusterIP" for `kubeProxyReplacement=false`. No packet addressed to the ClusterIP reached kube-proxy's chain, and conntrack has no entry for one. This is Module 1.1's open question answered: the empty conntrack result there was a Pod's request, translated by Cilium.

</details>

**Step 2. Goal:** predict, then test: if the requests come from the worker node itself instead of from a Pod, which counters move? Write down your prediction before you open the test.

<details>
<summary>Test your prediction</summary>

```bash
svclab_ok=0; for svclab_try in 1 2 3 4 5; do docker exec "${SVCLAB_WORKER:?run the Setup block first}" curl -s --max-time 5 "http://$SVCLAB_SVC/hostname" && svclab_ok=$((svclab_ok + 1)); echo; done; echo "answered from the node: $svclab_ok of 5"
docker exec "$SVCLAB_WORKER" iptables -t nat -L "$svclab_chain" -n -v -x
docker exec "$SVCLAB_WORKER" conntrack -L -p tcp -d "$SVCLAB_SVC"
```

Expected results: `answered from the node: 5 of 5`. The `KUBE-SVC-*` chain's endpoint rules now count 5 packets between them, one per new connection. The chain's `KUBE-MARK-MASQ` rule counts 5 too: the node's own address is outside the cluster's Pod range (`! -s 10.244.0.0/16`), so kube-proxy marks those connections for source NAT. `conntrack` shows 5 entries whose original destination is the ClusterIP and whose reply source is a `web` Pod's address.

The counters show that the node's own connections went through kube-proxy's chain. The NAT table is consulted for the first packet of a new connection, so five requests count as five packets. On the exam, you reach a host with `ssh`, not with `docker exec`. The published curriculum names `iptables` among its Linux tools, but not `conntrack`.

</details>

### Task 2: Switch kube-proxy to nftables Mode

**Goal:** run kube-proxy in `nftables` mode on both nodes, with `web` still answering from the node. Before you start, check that the nodes' kernel supports the mode, and write down three places where you expect to see the switch.

<details>
<summary>Hint 1: what kube-proxy reads, and when</summary>

The mode is one field in kube-proxy's configuration file. Changing the file is half the job: [kube-proxy's modes](#kube-proxys-modes) says when kube-proxy reads it.

</details>

<details>
<summary>Hint 2: the objects to touch</summary>

The file lives in the `kube-proxy` ConfigMap in `kube-system`, and the Pods that read it belong to the `kube-proxy` DaemonSet. Those Pods read `mode` when they start. `uname -r` on a node prints the kernel release.

</details>

<details>
<summary>Solution</summary>

```bash
docker exec "${SVCLAB_WORKER:?run the Setup block first}" uname -r
svclab -n kube-system get configmap kube-proxy -o yaml | sed 's/^    mode: iptables$/    mode: nftables/' | svclab -n kube-system replace -f -
svclab -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep -E '^mode:'
svclab -n kube-system rollout restart daemonset/kube-proxy
svclab -n kube-system rollout status daemonset/kube-proxy --timeout=180s
```

The kernel release must be 5.13 or later (kind nodes share the kernel of the machine that runs Docker). Then the block prints `configmap/kube-proxy replaced` and `mode: nftables`, and the rollout completes. `svclab -n kube-system edit configmap kube-proxy` makes the same change by hand, without `sed`.

</details>

**Check your work.** Write down your three places first. The next block reads them and sends requests from the node. Open it and run it.

<details>
<summary>Check block</summary>

```bash
for svclab_node in "${SVCLAB_CP:?run the Setup block first}" "$SVCLAB_WORKER"; do
  for svclab_try in $(seq 1 30); do
    docker exec "$svclab_node" nft list map ip kube-proxy service-ips 2>/dev/null | grep -q -F -- "$SVCLAB_SVC" && break
    sleep 2
  done
  sleep 5
  echo "$svclab_node: $(docker exec "$svclab_node" nft list tables | grep ' kube-proxy$' | LC_ALL=C sort | tr '\n' ' ')"
done
for svclab_p in $(svclab -n kube-system get pods -l k8s-app=kube-proxy -o name); do svclab -n kube-system logs "$svclab_p" | grep -F 'Proxier'; done
docker exec "$SVCLAB_WORKER" nft list map ip kube-proxy service-ips | grep -F -- "$SVCLAB_SVC"
svclab_src=ok
for svclab_node in "$SVCLAB_CP" "$SVCLAB_WORKER"; do
  svclab_rules=$(docker exec "$svclab_node" iptables-save -t nat) &&
    echo "$svclab_node: KUBE-SVC chains left in iptables: $(grep -c '^:KUBE-SVC-' <<<"$svclab_rules")" ||
    { echo "$svclab_node: could not read its iptables rules" >&2; svclab_src=failed; }
  if grep -q '^:KUBE-SVC-' <<<"$svclab_rules"; then svclab_src=failed; fi
done
docker exec "$SVCLAB_WORKER" conntrack -D -p tcp -d "$SVCLAB_SVC" || echo "no earlier entries to delete"
svclab_ok=0; for svclab_try in 1 2 3; do docker exec "$SVCLAB_WORKER" curl -s --max-time 5 "http://$SVCLAB_SVC/hostname" && svclab_ok=$((svclab_ok + 1)); echo; done; echo "answered from the node: $svclab_ok of 3"
docker exec "$SVCLAB_WORKER" conntrack -L -p tcp -d "$SVCLAB_SVC"
[[ $svclab_src == ok && $svclab_ok -eq 3 ]] || { echo 'Not proved yet: old chains are left or unreadable, or a request failed.' >&2; false; }
```

</details>

<details>
<summary>What the check should show</summary>

Each node lists `table ip kube-proxy` and, on the hosted runner, `table ip6 kube-proxy` too. Each kube-proxy Pod logs `"Using nftables Proxier"`, and the worker's `service-ips` map has an element for the ClusterIP, `<cluster-ip> . tcp . 80 : goto service-...-net-lab/web/tcp/`. Each node reports `KUBE-SVC chains left in iptables: 0`, and the node's requests still succeed, `3 of 3`. `conntrack` then shows three entries whose original destination is the ClusterIP and whose reply source is a `web` Pod. That adds what the map cannot show: the map says that kube-proxy programmed the Service, the entries say that connections were translated.

The block does not rely on the rollout alone: the loop checks up to 30 times on each node until the Service is in the table's map, and the block then waits five seconds more for the `ip6` table.

The restart made the change, not the ConfigMap edit alone. **Lesson advice.** If the check still counts `KUBE-SVC` chains or finds no `kube-proxy` table, look in this order: the mode stored in the ConfigMap, the age of the kube-proxy Pods, and their logs. Zero chains is evidence that kube-proxy's cleanup at start worked.

</details>

### Task 3: Replace kube-proxy with Cilium

**Step 1. Goal:** Cilium handles every Service type, and nothing of kube-proxy is left: no DaemonSet, no ConfigMap, no rules on either node. Keep the Cilium version and its other Helm values as they are. Turn on `loadBalancer.serviceTopology` in the same change, because Task 5 needs it.

> **Pause and predict:** once kube-proxy is gone, how will a restarting Cilium agent reach the API server? What must you tell it?

<details>
<summary>Hint 1: the order</summary>

[Cilium with and without kube-proxy replacement](#cilium-with-and-without-kube-proxy-replacement) lists the steps of the Cilium guide: remove kube-proxy's two objects, remove its leftover rules on every node, then upgrade Cilium with the replacement on. Task 2 left kube-proxy in `nftables` mode, so its rules are in tables, not in iptables chains.

</details>

<details>
<summary>Hint 2: the values</summary>

`svclab_helm upgrade` needs `--version 1.20.6`, `--reuse-values`, which keeps the values of the last release, and four settings: the replacement itself, the API server's address and port, and the topology option. On this cluster the API server answers on port 6443 of the control-plane node, whose name is in `$SVCLAB_CP`. `nft delete table <family> kube-proxy` removes a table on a node.

</details>

<details>
<summary>Solution</summary>

```bash
svclab -n kube-system delete daemonset kube-proxy
svclab -n kube-system delete configmap kube-proxy
svclab -n kube-system wait --for=delete pod -l k8s-app=kube-proxy --timeout=120s
for svclab_node in "${SVCLAB_CP:?run the Setup block first}" "$SVCLAB_WORKER"; do
  for svclab_fam in ip ip6; do
    if docker exec "$svclab_node" nft list table "$svclab_fam" kube-proxy >/dev/null 2>&1; then
      docker exec "$svclab_node" nft delete table "$svclab_fam" kube-proxy && echo "$svclab_node: deleted table $svclab_fam kube-proxy"
    fi
  done
done
svclab_helm upgrade cilium cilium --repo https://helm.cilium.io/ --version 1.20.6 \
  --namespace kube-system --reuse-values \
  --set kubeProxyReplacement=true \
  --set k8sServiceHost="$SVCLAB_CP" --set k8sServicePort=6443 \
  --set loadBalancer.serviceTopology=true
svclab -n kube-system rollout restart daemonset/cilium deployment/cilium-operator
svclab -n kube-system rollout status daemonset/cilium --timeout=300s
svclab -n kube-system rollout status deployment/cilium-operator --timeout=300s
```

Both `delete` commands report the object `deleted from kube-system namespace`, and each node reports `deleted table ip kube-proxy` (and `ip6` where that table exists). Helm reports `Release "cilium" has been upgraded`, the block then restarts the agent and the operator, and both rollouts complete.

The agent needs an address for the API server that works without kube-proxy, which `k8sServiceHost` gives it here, because the `kubernetes` Service's ClusterIP needs a translator that is not running yet while the agent starts.

</details>

**Check your work.** The block reads the agent's status, then repeats Task 1's requests from the Pod and from the node:

```bash
SVCLAB_AGENT=$(svclab -n kube-system get pods -l k8s-app=cilium --field-selector spec.nodeName="$SVCLAB_WORKER" -o jsonpath='{.items[0].metadata.name}') &&
  echo "worker agent: $SVCLAB_AGENT"
svclab -n kube-system exec "$SVCLAB_AGENT" -c cilium-agent -- cilium-dbg status --verbose | sed -n '/^KubeProxyReplacement Details:/,/^  Annotations:/p'
svclab_ok=0; for svclab_try in 1 2 3; do svclab exec client -- curl -s --max-time 5 "http://$SVCLAB_SVC/hostname" && svclab_ok=$((svclab_ok + 1)); echo; done; echo "answered from the Pod: $svclab_ok of 3"
docker exec "$SVCLAB_WORKER" conntrack -D -p tcp -d "$SVCLAB_SVC" || echo "no earlier entries to delete"
svclab_ok=0; for svclab_try in 1 2 3; do docker exec "$SVCLAB_WORKER" curl -s --max-time 5 "http://$SVCLAB_SVC/hostname" && svclab_ok=$((svclab_ok + 1)); echo; done; echo "answered from the node: $svclab_ok of 3"
docker exec "$SVCLAB_WORKER" conntrack -L -p tcp -d "$SVCLAB_SVC"
svclab_left=$(svclab -n kube-system get daemonset/kube-proxy configmap/kube-proxy --ignore-not-found -o name) &&
  echo "kube-proxy objects left: $(grep -c . <<<"$svclab_left")"
for svclab_node in "$SVCLAB_CP" "$SVCLAB_WORKER"; do
  svclab_tables=$(docker exec "$svclab_node" nft list tables) &&
    echo "$svclab_node: kube-proxy tables left: $(grep -c kube-proxy <<<"$svclab_tables")"
done
```

<details>
<summary>What the check should show</summary>

The agent now reports `Status: True`, `Socket LB: Enabled`, `Mode: SNAT`, and every Service type enabled: `ClusterIP`, `NodePort (Range: 30000-32767)`, `LoadBalancer`, `externalIPs` and `HostPort`. Requests from the Pod succeed, `3 of 3`. Before the node's requests, `conntrack -D` deletes the entries that Task 2's requests from the node left behind. By default, netfilter drops an entry after 120 seconds in `TIME_WAIT`, so there may be none left, and the block then says so; it prints the same line if the command fails for another reason. The node's requests then succeed, `3 of 3`, and `conntrack` lists `0 flow entries` for the ClusterIP. No `kube-proxy` object is left, and neither node has a `kube-proxy` table left. A count that is not `0` means that the migration is not finished, even if the requests succeed.

The empty conntrack result has a different cause than in Task 1: socket-level load balancing picked the backend when the socket connected, so no packet addressed to the ClusterIP reached netfilter.

</details>

**Step 2. Goal:** give `LoadBalancer` Services addresses, and run a Service that keeps the client's source address. Create a `CiliumLoadBalancerIPPool` named `lab-pool` (`cilium.io/v2`) with the range `10.250.0.10` to `10.250.0.20`; a one-replica Deployment `solo` on the worker, with the same image and arguments as `web`; and a `LoadBalancer` Service `solo`, port 80 to 8080, that sends external traffic only to endpoints on the receiving node.

<details>
<summary>Hint 1: the field that matters</summary>

[L4 Service settings that change the translation](#l4-service-settings-that-change-the-translation) names the field for external traffic. The pool is one object with `spec.blocks`, a list of `start` and `stop` addresses. `spec.nodeName` in the Pod template places `solo` on `$SVCLAB_WORKER`.

</details>

<details>
<summary>Solution</summary>

```bash
svclab apply -f - <<EOF
apiVersion: cilium.io/v2
kind: CiliumLoadBalancerIPPool
metadata:
  name: lab-pool
spec:
  blocks:
  - start: 10.250.0.10
    stop: 10.250.0.20
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: solo
spec:
  replicas: 1
  selector:
    matchLabels: {app: solo}
  template:
    metadata:
      labels: {app: solo}
    spec:
      nodeName: ${SVCLAB_WORKER:?run the Setup block first}
      containers:
      - name: solo
        image: registry.k8s.io/e2e-test-images/agnhost:2.68.0
        args: ["netexec", "--http-port=8080"]
---
apiVersion: v1
kind: Service
metadata:
  name: solo
spec:
  type: LoadBalancer
  externalTrafficPolicy: Local
  selector: {app: solo}
  ports: [{port: 80, targetPort: 8080}]
EOF
svclab rollout status deployment/solo --timeout=180s
```

</details>

**Check your work.** The next block reads the Service's address and its health check node port, asks both nodes on that port, and calls the address from `client`. Only one node runs `solo`. Write down the status code you expect from each node, then open the block and run it.

<details>
<summary>Check block</summary>

```bash
svclab wait --for=jsonpath='{.status.loadBalancer.ingress[0].ip}' service/solo --timeout=60s
SVCLAB_LB=$(svclab get service solo -o jsonpath='{.status.loadBalancer.ingress[0].ip}') &&
  SVCLAB_HCNP=$(svclab get service solo -o jsonpath='{.spec.healthCheckNodePort}') &&
  echo "solo: load balancer $SVCLAB_LB, health check node port $SVCLAB_HCNP"
for svclab_node in "$SVCLAB_CP" "$SVCLAB_WORKER"; do
  [[ $svclab_node == "$SVCLAB_WORKER" ]] && svclab_want=200 || svclab_want=503
  svclab_ip=$(svclab get node "$svclab_node" -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}')
  for svclab_try in $(seq 1 15); do
    [[ $(docker exec "$SVCLAB_CP" curl -s -o /dev/null -w '%{http_code}' --max-time 5 "http://$svclab_ip:$SVCLAB_HCNP/") == "$svclab_want" ]] && break
    sleep 1
  done
  echo "$svclab_node: $(docker exec "$SVCLAB_CP" curl -s -o /dev/null -w '%{http_code} ' --max-time 5 "http://$svclab_ip:$SVCLAB_HCNP/")$(docker exec "$SVCLAB_CP" curl -s --max-time 5 "http://$svclab_ip:$SVCLAB_HCNP/")"
done
for svclab_try in $(seq 1 15); do
  svclab_r=$(svclab exec client -- curl -s --max-time 5 "http://$SVCLAB_LB/hostname") && [[ -n $svclab_r ]] && break
  sleep 1
done; echo "load balancer address answered: ${svclab_r:-nothing}"
```

</details>

<details>
<summary>What the check should show</summary>

The Service gets an address from the pool and a health check node port. The control-plane node answers `503 {"service":{"namespace":"net-lab","name":"solo"},"localEndpoints":0}` and the worker answers `200 {"service":{"namespace":"net-lab","name":"solo"},"localEndpoints":1}`. The request from `client` to the load-balancer address returns the `solo` Pod's name. Both checks retry for a short time, because each agent opens the health check port and programs the address a moment after the Service has them.

These answers are what a cloud load balancer polls for an `externalTrafficPolicy: Local` Service: it would learn from them to use only the worker. The pool's addresses exist only inside this cluster; Cilium programs them on the nodes, and it can advertise them to the outside with BGP or L2 announcements, which Part 2 covers.

</details>

**Step 3. Goal:** find out which source address `solo` sees when a client outside the cluster calls its NodePort. Predict three cases: under `Local`, a call to the worker and a call to the control-plane node, which has no `solo` Pod; then the same call to the control-plane node under `Cluster`.

<details>
<summary>Hint: why the client must be outside</summary>

A `curl` from a node or a Pod is load-balanced by Cilium on that same node, before any forwarding, so it cannot show what forwarding does to the source. A container on kind's Docker network is outside the cluster but can reach both nodes. agnhost's `/clientip` answers with the address it saw.

</details>

<details>
<summary>Solution and result</summary>

`svclab_outside` runs a throwaway container on kind's Docker network (the block reads the network's name from the worker) and calls `solo`'s NodePort. One of the three calls must get no answer. If a different one gets none, the block restores the policy, says so and ends with an error, and that run has no result.

```bash
svclab_np=$(svclab get service solo -o jsonpath='{.spec.ports[0].nodePort}') &&
  svclab_wip=$(svclab get node "$SVCLAB_WORKER" -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}') &&
  svclab_cip=$(svclab get node "$SVCLAB_CP" -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}') &&
  svclab_net=$(docker inspect -f '{{range $k, $v := .NetworkSettings.Networks}}{{$k}}{{end}}' "$SVCLAB_WORKER") &&
  echo "solo NodePort: $svclab_np; kind's Docker network: $svclab_net"
svclab_outside() {  # usage: svclab_outside <label> <node address>: call solo's NodePort from a container outside the cluster
  docker run --rm --network "$svclab_net" nicolaka/netshoot:v0.17 sh -c '
    c=$(hostname -i | awk "{print \$1}"); r=$(curl -s --max-time 5 "http://$2:$3/clientip")
    [ -n "$r" ] || { echo "$1: no answer from $2:$3"; exit 1; }
    echo "$1: client $c, solo saw ${r%:*}"
    if [ "$c" = "${r%:*}" ]; then echo "$1: source kept"; else echo "$1: source rewritten"; fi' _ "$1" "$2" "$svclab_np"
}
svclab_src=ok
svclab_outside "Local via the worker" "$svclab_wip" || svclab_src=failed
if svclab_outside "Local via the control plane" "$svclab_cip"; then svclab_src=failed; fi
svclab patch service solo -p '{"spec":{"externalTrafficPolicy":"Cluster"}}'
sleep 5
svclab_outside "Cluster via the control plane" "$svclab_cip" || svclab_src=failed
svclab patch service solo -p '{"spec":{"externalTrafficPolicy":"Local"}}'
SVCLAB_HCNP=$(svclab get service solo -o jsonpath='{.spec.healthCheckNodePort}') && echo "solo: health check node port now $SVCLAB_HCNP"
[[ $svclab_src == ok ]] || { echo 'A call did not end as expected; read the lines above and run this block again.' >&2; false; }
```

Through the worker under `Local`, `solo` sees the container's own address: `Local via the worker: source kept`. Through the control-plane node under `Local`, there is no answer: `Local via the control plane: no answer from ...`, because that node runs no backend and may not forward. Under `Cluster`, the same node forwards the request, and `solo` sees another address instead of the container's: `Cluster via the control plane: source rewritten`. In the hosted run, that was not the node address the container had called either.

The last two calls differ only in the policy: `Cluster` buys an answer from every node and pays for it with the source address, which the forwarding hop rewrites. The last patch restores `Local`. Switching the policy away from `Local` releases the health check node port, and switching back allocates one again, so the block reads it anew.

</details>

**Step 4. Goal:** make all of `client`'s requests to `web` reach the same Pod. The field is in the table of [L4 Service settings](#l4-service-settings-that-change-the-translation).

<details>
<summary>Solution</summary>

```bash
svclab patch service web -p '{"spec":{"sessionAffinity":"ClientIP"}}'
```

</details>

**Check your work.** Make your change first. The next block sends 12 requests and counts the answers by Pod. It also turns the setting off again.

<details>
<summary>Check block</summary>

```bash
svclab_n=$(svclab_lb web | wc -l)
sleep 5
svclab_seen=$(for svclab_try in $(seq 1 12); do svclab exec client -- curl -s --max-time 5 "http://$SVCLAB_SVC/hostname"; echo; done | sort | uniq -c); printf '%s\n' "$svclab_seen"
svclab patch service web -p '{"spec":{"sessionAffinity":"None"}}'
[[ $svclab_n -ge 2 && $(awk '{print $1, substr($2, 1, 4)}' <<<"$svclab_seen") == '12 web-' ]] || { echo "Not proved yet: web needs at least 2 backends (saw ${svclab_n:-0}) and all 12 answers must come from one web Pod." >&2; false; }
```

</details>

<details>
<summary>What the check should show</summary>

All 12 requests reach the same `web` Pod (`12 web-...`). Session affinity on Cilium's replacement works a little differently from kube-proxy's for in-cluster clients: with socket-level load balancing, the Cilium documentation says the client's network namespace cookie, not its IP address, is the affinity key; for requests from outside the cluster it is the source address.

</details>

### Task 4: Customize and Roll Back CoreDNS

This block prepares the scene, so run it as it is. It saves the current Corefile, starts a separate CoreDNS Pod that plays a company DNS server for `corp.example`, and defines `svclab_dns_wait`, which checks up to 60 times until each of the cluster's own CoreDNS Pods in `kube-system` has logged a given line since the `coredns` ConfigMap last changed (the newest time in its `managedFields`, which moves when a manager changes a field that it owns), and fails if one has not or if it finds no Pods.

```bash
svclab -n kube-system get configmap coredns -o jsonpath='{.data.Corefile}' > "${SVCLAB_DIR:?run the Setup block first}/files/Corefile.orig" &&
  echo "saved $(wc -l < "$SVCLAB_DIR/files/Corefile.orig" | tr -d ' ') lines"
SVCLAB_COREDNS_IMG=$(svclab -n kube-system get deployment coredns -o jsonpath='{.spec.template.spec.containers[0].image}') &&
  echo "CoreDNS image: $SVCLAB_COREDNS_IMG"
svclab apply -f - <<EOF
apiVersion: v1
kind: ConfigMap
metadata:
  name: corp-dns
data:
  Corefile: |
    corp.example:53 {
        errors
        hosts {
            10.99.0.42 app.corp.example
        }
    }
---
apiVersion: v1
kind: Pod
metadata:
  name: corp-dns
  labels: {app: corp-dns}
spec:
  containers:
  - name: coredns
    image: $SVCLAB_COREDNS_IMG
    args: ["-conf", "/etc/coredns/Corefile"]
    volumeMounts: [{name: config, mountPath: /etc/coredns}]
  volumes:
  - name: config
    configMap: {name: corp-dns}
---
apiVersion: v1
kind: Service
metadata:
  name: corp-dns
spec:
  selector: {app: corp-dns}
  ports:
  - {name: dns, port: 53, protocol: UDP}
  - {name: dns-tcp, port: 53, protocol: TCP}
EOF
svclab wait --for=condition=Ready pod/corp-dns --timeout=180s
SVCLAB_CORP=$(svclab get service corp-dns -o jsonpath='{.spec.clusterIP}') && echo "corp-dns ClusterIP: $SVCLAB_CORP"
for svclab_try in $(seq 1 15); do
  svclab_r=$(svclab exec client -- dig +short +time=2 +tries=1 @"$SVCLAB_CORP" app.corp.example) && [[ $svclab_r == 10.99.0.42 ]] && break
  sleep 2
done; echo "corp-dns answers app.corp.example: ${svclab_r:-nothing}"
svclab_dns_wait() {  # usage: svclab_dns_wait <log text>: wait until every CoreDNS Pod logged it since the coredns ConfigMap last changed
  local svclab_p svclab_all svclab_try svclab_pods svclab_since svclab_want
  svclab_since=$(svclab -n kube-system get configmap coredns --show-managed-fields -o jsonpath='{range .metadata.managedFields[*]}{.time}{"\n"}{end}' | sort | tail -n 1) && [[ -n $svclab_since ]] || return
  svclab_want=$(svclab -n kube-system get deployment coredns -o jsonpath='{.spec.replicas}') && [[ $svclab_want =~ ^[1-9][0-9]*$ ]] || return
  for svclab_try in $(seq 1 60); do
    svclab_all=yes
    svclab_pods=$(svclab -n kube-system get pods -l k8s-app=kube-dns -o name) && [[ -n $svclab_pods && $(wc -l <<<"$svclab_pods") -eq $svclab_want ]] || svclab_all=no
    for svclab_p in $svclab_pods; do
      svclab -n kube-system logs "$svclab_p" --since-time="$svclab_since" | grep -q -F -- "$1" || svclab_all=no
    done
    [[ $svclab_all == yes ]] && break
    sleep 3
  done
  for svclab_p in $svclab_pods; do
    echo "$svclab_p, since $svclab_since: $(svclab -n kube-system logs "$svclab_p" --since-time="$svclab_since" | grep -c -F -- "$1") x $1"
  done
  [[ $svclab_all == yes ]]
}
```

It prints `saved 23 lines`, the CoreDNS image and `corp-dns answers app.corp.example: 10.99.0.42`. The first direct queries can fail until Cilium has programmed the new Service, so the loop tries up to 15 times.

**Step 1. Goal:** write a new Corefile in `$SVCLAB_DIR/files/Corefile.new`, starting from the saved `Corefile.orig` beside it, and apply it as the `coredns` ConfigMap. It must do three things and leave every other name working:

- answer `legacy.lab.internal` with `192.0.2.10`;
- make `db.lab.internal` answer with the ClusterIP of `web`;
- send `corp.example` to the company DNS server, whose address is in `$SVCLAB_CORP`.

<details>
<summary>Hint 1: which plugin for which name</summary>

One name needs a fixed answer, one is another name for a Service, and one is a whole zone that another server owns. [Three customizations](#three-customizations) shows one plugin for each. Two go into the main server block; the third gets a block of its own there.

</details>

<details>
<summary>Hint 2: what breaks other names</summary>

`hosts` takes over every name in its zones unless you add one word; [The Corefile](#the-corefile) says which. `create configmap --from-file --dry-run=client -o yaml`, piped into `apply`, updates the ConfigMap from a file.

</details>

<details>
<summary>Solution</summary>

```bash
awk -v corp="$SVCLAB_CORP" '
  /^ *kubernetes cluster\.local/ && !done {
    print "    hosts {"; print "        192.0.2.10 legacy.lab.internal"; print "        fallthrough"; print "    }"
    print "    rewrite name exact db.lab.internal web.net-lab.svc.cluster.local"; done = 1 }
  { print }
  END { print "corp.example:53 {"; print "    errors"; print "    cache 30"; print "    forward . " corp; print "}" }
' "$SVCLAB_DIR/files/Corefile.orig" > "$SVCLAB_DIR/files/Corefile.new"
diff "$SVCLAB_DIR/files/Corefile.orig" "$SVCLAB_DIR/files/Corefile.new" || true
svclab -n kube-system create configmap coredns --from-file=Corefile="${SVCLAB_DIR:?run the Setup block first}/files/Corefile.new" --dry-run=client -o yaml |
  svclab -n kube-system apply -f -
```

The `diff` shows the five new lines before the `kubernetes` plugin and the new `corp.example:53` block at the end. `apply` prints `configmap/coredns configured`. It also warns that the ConfigMap is missing the `last-applied-configuration` annotation, and says that it will be patched automatically. `svclab -n kube-system edit configmap coredns` makes the same change by hand, without the `create --dry-run | apply` step. **Lesson advice.** Keep the saved copy anyway.

</details>

**Check your work.** The block waits for every replica to reload, asks each replica directly for `db.lab.internal`, and then tests the three names and one that must not change, `web`'s own Service name:

```bash
svclab_src=ok; svclab_dns_wait 'Reloading complete' || svclab_src=failed
svclab_want=$(svclab -n kube-system get deployment coredns -o jsonpath='{.spec.replicas}') &&
  svclab_p=$(svclab -n kube-system get pods -l k8s-app=kube-dns -o jsonpath='{range .items[*]}{.status.podIP}{"\n"}{end}') &&
  [[ $svclab_want =~ ^[1-9][0-9]*$ && -n $svclab_p && $(wc -l <<<"$svclab_p") -eq $svclab_want && $(grep -E '^[0-9a-fA-F.:]+$' <<<"$svclab_p" | sort -u | wc -l) -eq $svclab_want ]] || { svclab_src=failed; svclab_p=''; }
for svclab_ip in $svclab_p; do
  svclab_a=''
  for svclab_try in $(seq 1 20); do
    svclab_r=$(svclab exec client -- dig +noall +comments +answer +time=2 +tries=1 @"$svclab_ip" db.lab.internal)
    svclab_a=$(awk '$4 == "A" {print $5}' <<<"$svclab_r")
    echo "CoreDNS $svclab_ip, try $svclab_try: db.lab.internal $(sed -n 's/.*status: \([A-Z]*\),.*/\1/p' <<<"$svclab_r") ${svclab_a:-no address}"
    [[ $svclab_a == "$SVCLAB_SVC" ]] && break
    sleep 2
  done
  [[ $svclab_a == "$SVCLAB_SVC" ]] || svclab_src=failed
done
svclab exec client -- dig +short legacy.lab.internal
svclab exec client -- dig +noall +answer db.lab.internal
svclab exec client -- dig +short app.corp.example
echo "unchanged name web: $(svclab exec client -- dig +short web.net-lab.svc.cluster.local)"
[[ $svclab_src == ok && $(svclab exec client -- dig +short legacy.lab.internal) == 192.0.2.10 && $(svclab exec client -- dig +short app.corp.example) == 10.99.0.42 && $(svclab exec client -- dig +short web.net-lab.svc.cluster.local) == "$SVCLAB_SVC" ]] ||
  { echo 'Not proved yet: a replica did not report the reload, or a name has the wrong answer. Read the lines above.' >&2; false; }
```

<details>
<summary>What the check should show</summary>

The change can take about two minutes to take effect. Then each CoreDNS Pod reports `1 x Reloading complete`. Each replica then answers `NOERROR` with the `web` ClusterIP. `legacy.lab.internal` answers `192.0.2.10`, `db.lab.internal` answers with a record for `db.lab.internal.` (not the Service's name) holding the `web` ClusterIP, because CoreDNS rewrote the query to the Service's name and the answer back, and `app.corp.example` answers `10.99.0.42` through the stub domain. The unchanged name still answers with the `web` ClusterIP.

The loop asks up to 20 times because a loaded configuration does not mean that every name answers: a reload starts the plugins again, and the CoreDNS documentation says that the starting `kubernetes` plugin delays serving for up to 5 seconds by default while it synchronizes with the API server, and that records it has not synchronized get `SERVFAIL`.

**Lesson advice.** If Service names still fail after that and `dig` reports `status: SERVFAIL`, look at your `hosts` block first. Without `fallthrough`, its zone is the server block's `.`, which is every name, so it answers for names it does not know instead of passing them on. If the block has `fallthrough`, read the CoreDNS log: the `kubernetes` plugin also answers `SERVFAIL` while it cannot read Services from the API server.

**Lesson advice.** If a replica never reports the reload, read its log. A `reload failed` line means that CoreDNS could not restart with your file, and it gives the reason; [A Corefile that does not parse](#a-corefile-that-does-not-parse) covers a file with an error. Without such a line, compare the ConfigMap with your file: it may not have changed. A replica that already started with the new file logs no reload.

</details>

**Step 2.** A colleague now edits your Corefile and applies it without a check. Apply their change. It is encoded, so that you can diagnose it instead of reading it here:

```bash
awk -v edit="$(base64 -d <<<'ICAgIGhvc3R6')" '{ print } /^[[:space:]]*"?(dns:\/\/)?corp\.example/ { print edit }' "${SVCLAB_DIR:?run the Setup block first}/files/Corefile.new" > "$SVCLAB_DIR/files/Corefile.broken" &&
  { ! cmp -s "$SVCLAB_DIR/files/Corefile.new" "$SVCLAB_DIR/files/Corefile.broken" || { echo 'Corefile.new has no corp.example block; finish step 1 first.' >&2; false; }; } &&
  svclab -n kube-system create configmap coredns --from-file=Corefile="$SVCLAB_DIR/files/Corefile.broken" --dry-run=client -o yaml |
  svclab -n kube-system apply -f -
```

> **Pause and predict:** the new file has an error. Will DNS stop answering? Is anything at risk?

**Goal:** find out from every replica what happened to the change, and whether the names from step 1 still resolve. Then prove that the file is broken without touching the cluster's CoreDNS again.

<details>
<summary>Hint 1: what happened to the change</summary>

A name that resolves does not tell you which configuration answered. The log of each replica does: there the `reload` plugin says whether it loaded the new file.

</details>

<details>
<summary>Hint 2: how to test a Corefile safely</summary>

A CoreDNS Pod that starts with a broken file exits. The test is a Pod of its own with the same image (`$SVCLAB_COREDNS_IMG`), the suspect file (`$SVCLAB_DIR/files/Corefile.broken`) in a ConfigMap of its own, and `restartPolicy: Never`: the kubelet does not restart its container, so the Pod ends in `Failed`.

</details>

<details>
<summary>Solution: what the running replicas did</summary>

```bash
diff "$SVCLAB_DIR/files/Corefile.new" "$SVCLAB_DIR/files/Corefile.broken" || true
svclab_src=ok; svclab_dns_wait 'Corefile changed but reload failed' || svclab_src=failed
svclab -n kube-system logs -l k8s-app=kube-dns --tail=-1 --prefix | grep -F 'reload failed'
for svclab_n in legacy.lab.internal db.lab.internal app.corp.example; do
  svclab_r=$(svclab exec client -- dig +short "$svclab_n"); echo "$svclab_n: $svclab_r"
  [[ $svclab_r =~ ^(192\.0\.2\.10|10\.99\.0\.42|$SVCLAB_SVC)$ ]] || svclab_src=failed
done
svclab -n kube-system get pods -l k8s-app=kube-dns
[[ $svclab_src == ok ]] || { echo 'Not every replica has logged the failed reload, or a name has no answer; run this block again.' >&2; false; }
```

The `diff` shows one added line, `hostz`. Each CoreDNS Pod logs `[ERROR] plugin/reload: Corefile changed but reload failed: ... Unknown directive 'hostz'`, yet the three names still answer as they did in step 1, and both CoreDNS Pods are `Running` with no restarts.

This broken edit is the dangerous kind: every running replica refused it, and the names still resolved, so a query-based check passes, while the ConfigMap holds a file that a new CoreDNS Pod cannot start with.

</details>

<details>
<summary>Solution: test the file in a throwaway Pod</summary>

```bash
svclab create configmap corefile-check --from-file=Corefile="$SVCLAB_DIR/files/Corefile.broken"
svclab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: corefile-check
spec:
  restartPolicy: Never
  containers:
  - name: coredns
    image: $SVCLAB_COREDNS_IMG
    args: ["-conf", "/etc/coredns/Corefile"]
    volumeMounts: [{name: config, mountPath: /etc/coredns}]
  volumes:
  - name: config
    configMap: {name: corefile-check}
EOF
svclab wait --for=jsonpath='{.status.phase}'=Failed pod/corefile-check --timeout=120s
svclab logs corefile-check
```

The `corefile-check` Pod ends in `Failed`, and its log names the problem: `/etc/coredns/Corefile:30 - Error during parsing: Unknown directive 'hostz'` (the line number depends on your own Corefile).

</details>

**Step 3. Goal:** return CoreDNS to the saved Corefile, and prove that a restarted CoreDNS works with it. Decide the order first: which must come before the other, the rollback or the restart, and why?

<details>
<summary>Solution</summary>

```bash
svclab -n kube-system create configmap coredns --from-file=Corefile="${SVCLAB_DIR:?run the Setup block first}/files/Corefile.orig" --dry-run=client -o yaml |
  svclab -n kube-system apply -f - &&
  svclab_dns_wait 'Reloading complete' &&
  svclab -n kube-system rollout restart deployment/coredns &&
  svclab -n kube-system rollout status deployment/coredns --timeout=180s
```

Each CoreDNS Pod reports `1 x Reloading complete` since the rollback, and only then does the block restart the Deployment, which rolls out. **Lesson advice.** Restart after the rollback, not after the broken edit: a Pod that starts reads whatever the ConfigMap holds.

</details>

**Check your work:**

```bash
svclab_src=ok
svclab_want=$(svclab -n kube-system get deployment coredns -o jsonpath='{.spec.replicas}') &&
  svclab_p=$(svclab -n kube-system get endpointslices -l kubernetes.io/service-name=kube-dns -o jsonpath='{range .items[*].endpoints[?(@.conditions.ready==true)]}{.addresses[0]}{"\n"}{end}') &&
  [[ $svclab_want =~ ^[1-9][0-9]*$ && -n $svclab_p && $(wc -l <<<"$svclab_p") -eq $svclab_want && $(grep -E '^[0-9a-fA-F.:]+$' <<<"$svclab_p" | sort -u | wc -l) -eq $svclab_want ]] || { svclab_src=failed; svclab_p=''; }
for svclab_ip in $svclab_p; do
  svclab_r=$(svclab exec client -- dig +short @"$svclab_ip" web.net-lab.svc.cluster.local)
  svclab_a=$(svclab exec client -- dig +noall +comments +answer @"$svclab_ip" legacy.lab.internal) || svclab_a=''
  svclab_code=$(sed -n 's/.*status: \([A-Z]*\),.*/\1/p' <<<"$svclab_a")
  svclab_n=$(awk '$4 == "A" {print $5}' <<<"$svclab_a")
  echo "CoreDNS $svclab_ip: web '$svclab_r', legacy.lab.internal '$svclab_n' (${svclab_code:-no reply})"
  [[ $svclab_r == "$SVCLAB_SVC" && ( $svclab_code == NXDOMAIN || $svclab_code == NOERROR ) && -z $svclab_n ]] || { svclab_src=failed; break; }
done
svclab delete pod corefile-check
svclab delete configmap corefile-check
[[ $svclab_src == ok ]] || { echo 'The rollback is not proved: no ready CoreDNS replica, or one with the wrong answers.' >&2; false; }
```

<details>
<summary>What the check should show</summary>

Each new replica answers with the ClusterIP of `web` for its Service name, and with nothing for `legacy.lab.internal`, because the `hosts` entry is gone. The first answer proves that the replica works. The two `delete` commands remove the objects of the throwaway check; they do not remove objects with other names.

</details>

### Task 5: Drive Endpoint Conditions

**Step 1. Goal:** create Pods that run but receive no traffic until something outside them agrees. You need:

- a Deployment `avail` with two replicas, one per node, with the same image, arguments and spreading rules as `web`. Its container, `web`, has a readiness probe on `/readyz`, port 8080, every 2 seconds, and a `preStop` sleep of 20 seconds. Its Pods have a readiness gate for the condition `lab.kubedojo.io/registered`;
- a Service `avail`, port 80 to 8080, that prefers endpoints in the client's zone;
- a headless Service `avail-peers`, port 8080, that publishes the same Pods in DNS even before they are ready.

> **Pause and predict:** both containers will pass their readiness probes. What will `ready` and `serving` say for the same two Pods in the two Services?

<details>
<summary>Hint: one field for each requirement</summary>

[Pod Endpoint Availability](#pod-endpoint-availability) explains most of them. In the Pod template: `readinessGates`, `readinessProbe` and `lifecycle.preStop.sleep`. In the Services: `trafficDistribution`, `publishNotReadyAddresses` and `clusterIP: None`. The hook's time counts toward `terminationGracePeriodSeconds`, which is 30 seconds by default.

</details>

<details>
<summary>Solution</summary>

```bash
svclab apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: avail
spec:
  replicas: 2
  selector:
    matchLabels: {app: avail}
  template:
    metadata:
      labels: {app: avail}
    spec:
      terminationGracePeriodSeconds: 30
      readinessGates:
      - conditionType: lab.kubedojo.io/registered
      tolerations:
      - {key: node-role.kubernetes.io/control-plane, operator: Exists, effect: NoSchedule}
      topologySpreadConstraints:
      - {maxSkew: 1, topologyKey: kubernetes.io/hostname, whenUnsatisfiable: DoNotSchedule, labelSelector: {matchLabels: {app: avail}}}
      containers:
      - name: web
        image: registry.k8s.io/e2e-test-images/agnhost:2.68.0
        args: ["netexec", "--http-port=8080"]
        readinessProbe:
          httpGet: {path: /readyz, port: 8080}
          periodSeconds: 2
        lifecycle:
          preStop:
            sleep: {seconds: 20}
---
apiVersion: v1
kind: Service
metadata:
  name: avail
spec:
  selector: {app: avail}
  trafficDistribution: PreferSameZone
  ports: [{port: 80, targetPort: 8080}]
---
apiVersion: v1
kind: Service
metadata:
  name: avail-peers
spec:
  clusterIP: None
  publishNotReadyAddresses: true
  selector: {app: avail}
  ports: [{port: 8080}]
EOF
```

</details>

**Check your work.** `svclab_slices` prints one line per endpoint with its zone, conditions and hints:

```bash
svclab_slices() {  # usage: svclab_slices <service>
  svclab get endpointslices -l kubernetes.io/service-name="$1" -o jsonpath='{range .items[*].endpoints[*]}{.targetRef.name} zone={.zone} ready={.conditions.ready} serving={.conditions.serving} terminating={.conditions.terminating} forZones={.hints.forZones[*].name} forNodes={.hints.forNodes[*].name}{"\n"}{end}'
}
for svclab_try in $(seq 1 30); do [[ $(svclab get pods -l app=avail -o name | wc -l) -eq 2 ]] && break; sleep 1; done
svclab wait --for=condition=ContainersReady pod -l app=avail --timeout=180s
svclab get pods -l app=avail -o wide
svclab get pods -l app=avail -o jsonpath='{range .items[*]}{.metadata.name}: ContainersReady={.status.conditions[?(@.type=="ContainersReady")].status} Ready={.status.conditions[?(@.type=="Ready")].status}{"\n"}{end}'
for svclab_try in $(seq 1 15); do
  [[ $(svclab_slices avail | wc -l) -eq 2 && $(svclab_slices avail-peers | wc -l) -eq 2 && $(svclab exec client -- dig +short avail-peers.net-lab.svc.cluster.local | wc -l) -eq 2 ]] && break
  sleep 1
done
svclab_slices avail
svclab_slices avail-peers
svclab exec client -- dig +short avail-peers.net-lab.svc.cluster.local
echo "control, web answers: $(svclab exec client -- curl -s --max-time 3 http://web/hostname)"
svclab exec client -- curl -sS --max-time 3 http://avail/hostname || echo "avail: the request failed; the error is above"
```

<details>
<summary>What the check should show</summary>

Both Pods run, one per node, with `0/1` under `READINESS GATES`, and each reports `ContainersReady=True Ready=False`. For `avail`, both endpoints are `ready=false serving=false terminating=false`. For `avail-peers`, the same Pods are `ready=true serving=false`: `publishNotReadyAddresses` overrides `ready`, not `serving`. DNS for `avail-peers` returns both Pod addresses, while the request to `avail` fails. curl's error shows that the name resolved and the connection failed. `web` answers the same client, so the client works, and the two unready endpoints explain the failure.

</details>

**Step 2. Goal:** act as the controller the gate waits for. Set the condition to `True` on both Pods, so that `avail` gets two ready endpoints. Then predict where eight requests from `client`, on the worker in `zone-b`, will go.

<details>
<summary>Hint: where the condition lives</summary>

A gate's condition is in the Pod's `status`, which a plain `kubectl patch pod` cannot change; [Common Mistakes](#common-mistakes) names the flag. An entry in `/status/conditions` has a `type`, a `status` and, here, a `reason`.

</details>

<details>
<summary>Solution</summary>

```bash
for svclab_p in $(svclab get pods -l app=avail -o name); do
  svclab patch "$svclab_p" --subresource=status --type=json \
    -p='[{"op":"add","path":"/status/conditions/-","value":{"type":"lab.kubedojo.io/registered","status":"True","reason":"LabRegistered"}}]'
done
svclab wait --for=condition=Ready pod -l app=avail --timeout=60s
```

</details>

**Check your work.** The next block prints the endpoints, sends the eight requests and reads the worker's map. Open it once you have written down your prediction.

<details>
<summary>Check block</summary>

```bash
for svclab_try in $(seq 1 10); do [[ $(svclab_slices avail | grep -c 'ready=true serving=true terminating=false forZones=zone-') -eq 2 ]] && break; sleep 2; done; svclab_slices avail
SVCLAB_LOCAL=$(svclab get pods -l app=avail --field-selector spec.nodeName="${SVCLAB_WORKER:?run the Setup block first}" -o jsonpath='{.items[0].metadata.name}') &&
  echo "avail Pod in zone-b: $SVCLAB_LOCAL"
svclab_ip=$(svclab get pod "$SVCLAB_LOCAL" -o jsonpath='{.status.podIP}')
for svclab_try in $(seq 1 15); do [[ $(svclab_lb avail) == "(1) $svclab_ip" ]] && break; sleep 2; done
for svclab_try in 1 2 3 4 5 6 7 8; do svclab exec client -- curl -s --max-time 3 http://avail/hostname; echo; done | sort | uniq -c
svclab_map=$(svclab_lb avail); echo "worker's map for avail: ${svclab_map:-empty}"
[[ $svclab_map == "(1) $svclab_ip" ]] || { echo "the worker's map does not hold only the zone-b Pod ($svclab_ip)" >&2; false; }
```

</details>

<details>
<summary>What the check should show</summary>

Both `avail` endpoints are now `ready=true serving=true terminating=false`, each with `forZones` naming its own zone. All 8 requests from `client` reach the zone-b Pod, and the worker's map for `avail` holds one backend, `(1)` with that Pod's address.

The step checks up to 15 times for that map before it sends the requests, because an updated object is not yet an updated data path: each Cilium agent collects Service and EndpointSlice changes, by default for up to half a second, before it writes its map, so a request sent right after the hints appear can still meet the old map.

</details>

**Step 3. Goal:** ask for the client's own node instead of its zone, and find the change in the EndpointSlice. This step reads the hints only: Cilium 1.20.6 ignores node hints, and with one node per zone the traffic would look the same anyway. <!-- exam-version-literal: example 1.20 -->

<details>
<summary>Solution</summary>

```bash
svclab patch service avail -p '{"spec":{"trafficDistribution":"PreferSameNode"}}'
```

</details>

**Check your work.** Say which new field you expect on each endpoint, then open the block and run it.

<details>
<summary>Check block</summary>

```bash
for svclab_try in $(seq 1 10); do [[ $(svclab_slices avail | grep -c "forNodes=$SVCLAB_CLUSTER-") -eq 2 ]] && break; sleep 2; done; svclab_slices avail
```

</details>

<details>
<summary>What the check should show</summary>

Each endpoint now also carries `forNodes` with its own node's name. The EndpointSlice controller writes the hints after the Service changes, so the loop checks up to 10 times for them before printing.

</details>

**Step 4. Goal:** delete the zone-b Pod, and read the endpoints during its 20-second `preStop` sleep. Predict first: how many endpoints will `avail` have, what will each one's three conditions say, and which Pod will answer `client`?

<details>
<summary>Test your prediction</summary>

```bash
SVCLAB_REMOTE=$(svclab get pods -l app=avail --field-selector spec.nodeName="${SVCLAB_CP:?run the Setup block first}" -o jsonpath='{.items[0].metadata.name}') &&
  echo "avail Pod in zone-a: $SVCLAB_REMOTE"
svclab delete pod "${SVCLAB_LOCAL:?run the previous block first}" --wait=false
svclab_ip=$(svclab get pod "$SVCLAB_REMOTE" -o jsonpath='{.status.podIP}')
for svclab_try in $(seq 1 10); do [[ $(svclab_slices avail | grep -c "^$SVCLAB_LOCAL .*terminating=true") -eq 1 && $(svclab_lb avail | head -n 1) == "(1) $svclab_ip" ]] && break; sleep 1; done; svclab_slices avail | grep -E "^($SVCLAB_LOCAL|$SVCLAB_REMOTE) "
svclab_seen=$(for svclab_try in 1 2 3 4 5 6; do svclab exec client -- curl -s --max-time 3 http://avail/hostname; echo; done | sort | uniq -c) &&
  printf '%s\n' "$svclab_seen"
svclab get pods -l app=avail -o wide
for svclab_try in $(seq 1 30); do svclab_new=$(svclab_slices avail | grep -vE "^($SVCLAB_LOCAL|$SVCLAB_REMOTE) ") && [[ -n $svclab_new ]] && break; sleep 2; done; echo "replacement: $svclab_new"
```

</details>

<details>
<summary>What the test should show</summary>

Three endpoints, in two steps. The block deletes the Pod with `--wait=false`, so the command returns while the Pod still terminates. The deleted Pod is `ready=false serving=true terminating=true`; the control-plane Pod is `ready=true serving=true terminating=false`; the replacement Pod is `ready=false serving=false`, and the Pod list shows its readiness gate at `0/1`. The first loop checks up to ten times, with a second between checks, that the deleted Pod is listed as terminating and the zone-a Pod is first in the worker's map. All 6 requests reach the zone-a Pod the block named first, in the other zone, although the deleted Pod is still listed as `Terminating`.

`serving` follows the Pod's `Ready` condition and `ready` adds "not terminating", so the gate held both at `false` until you set it, and deletion moved only `ready` and `terminating`. The draining Pod stayed `serving=true` because the Pod was still `Ready`; with another ready endpoint left, the proxy stopped choosing it because it was terminating, which is the point of a drain. With no ready endpoint left in `zone-b`, Cilium sent the client to `zone-a`. `trafficDistribution` is a preference, not a rule. The replacement Pod will wait at `0/1` gates until something sets its condition, as a real readiness-gate controller would.

**Lesson advice.** To repeat the test, wait until `svclab get pods -l app=avail` no longer lists the deleted Pod. Then set the gate on the replacement Pod as in step 2, run that step's check block again, and start this step again.

</details>

### Task 6: Route Through a Gateway

This block prepares the scene, so run it as it is. It installs Envoy Gateway, which brings the Gateway API CRDs, and creates a backend Service `catalog` in a separate `shop` namespace.

```bash
svclab_helm install eg oci://docker.io/envoyproxy/gateway-helm --version v1.10.1 \
  --namespace envoy-gateway-system --create-namespace
svclab -n envoy-gateway-system wait --for=condition=Available deployment/envoy-gateway --timeout=300s
svclab get crd gateways.gateway.networking.k8s.io -o jsonpath='{.metadata.annotations.gateway\.networking\.k8s\.io/bundle-version} {.metadata.annotations.gateway\.networking\.k8s\.io/channel}{"\n"}'
svclab api-resources --api-group=gateway.networking.k8s.io
svclab create namespace gw-infra
svclab create namespace shop
svclab -n shop create deployment catalog --image=registry.k8s.io/e2e-test-images/agnhost:2.68.0 -- /agnhost netexec --http-port=8080
svclab -n shop expose deployment catalog --port=80 --target-port=8080
svclab -n shop rollout status deployment/catalog --timeout=180s
```

The CRDs report `v1.6.1 experimental`, and the API group serves `GatewayClass`, `Gateway`, `HTTPRoute`, `GRPCRoute` and `ReferenceGrant`, all at `gateway.networking.k8s.io/v1`, and some other kinds.

**Step 1. Goal:** publish `web` and `catalog` behind one address. You need:

- a GatewayClass `lab-eg` for the controller `gateway.envoyproxy.io/gatewayclass-controller`;
- a Gateway `lab-gw` in the namespace `gw-infra`, with one HTTP listener on port 80 for `*.lab.example`. It accepts routes only from namespaces labelled `gateway-access: "true"`;
- an HTTPRoute `app` in `net-lab` for `app.lab.example`. It sends `/shop` to `catalog` in `shop`, with the prefix replaced by `/` and a request header `X-Lab-Route: shop` added, and everything else to `web`.

Create exactly these objects and nothing more. The route will not work yet; the next steps are about finding out why.

<details>
<summary>Hint: the fields</summary>

[The resource model and its roles](#the-resource-model-and-its-roles) shows which object names which. The listener needs `hostname` and `allowedRoutes.namespaces` with `from: Selector`. The route needs `parentRefs` with the Gateway's namespace, two rules, and the filters `URLRewrite` (with `ReplacePrefixMatch`) and `RequestHeaderModifier` on the first one.

</details>

<details>
<summary>Solution</summary>

```bash
svclab apply -f - <<EOF
apiVersion: gateway.networking.k8s.io/v1
kind: GatewayClass
metadata:
  name: lab-eg
spec:
  controllerName: gateway.envoyproxy.io/gatewayclass-controller
EOF
svclab -n gw-infra apply -f - <<EOF
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: lab-gw
spec:
  gatewayClassName: lab-eg
  listeners:
  - name: http
    protocol: HTTP
    port: 80
    hostname: "*.lab.example"
    allowedRoutes:
      namespaces:
        from: Selector
        selector:
          matchLabels: {gateway-access: "true"}
EOF
svclab apply -f - <<EOF
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: app
spec:
  parentRefs:
  - {name: lab-gw, namespace: gw-infra}
  hostnames: ["app.lab.example"]
  rules:
  - matches:
    - path: {type: PathPrefix, value: /shop}
    filters:
    - type: URLRewrite
      urlRewrite:
        path: {type: ReplacePrefixMatch, replacePrefixMatch: /}
    - type: RequestHeaderModifier
      requestHeaderModifier:
        add: [{name: X-Lab-Route, value: shop}]
    backendRefs:
    - {name: catalog, namespace: shop, port: 80}
  - matches:
    - path: {type: PathPrefix, value: /}
    backendRefs:
    - {name: web, port: 80}
EOF
```

</details>

**Check your work.** `svclab_route` prints the route's generation, then each parent and its conditions with the generation they were made for. The block also defines `svclab_weights` for Task 7:

```bash
svclab wait --for=condition=Accepted gatewayclass/lab-eg --timeout=120s
svclab -n gw-infra wait --for=condition=Programmed gateway/lab-gw --timeout=180s
svclab -n gw-infra get gateway lab-gw
svclab_route() {  # usage: svclab_route: print the app route's conditions for its Gateway
  svclab get httproute app -o jsonpath='generation={.metadata.generation}{"\n"}{range .status.parents[*]}parent={.parentRef.name}{"\n"}{range .conditions[*]}{.type}={.status} {.reason} observed={.observedGeneration}{"\n"}{end}{end}'
}
svclab_weights() {  # usage: svclab_weights: print each rule's path matches and its backends with their weights
  svclab get httproute app -o jsonpath='{range .spec.rules[*]}{range .matches[*]}{.path.type}{.path.value}{" "}{end}{"=> "}{range .backendRefs[*]}{.name}={.weight} {end}{"\n"}{end}'
}
for svclab_try in $(seq 1 30); do svclab_route | grep -q '^Accepted=' && break; sleep 2; done; svclab_route
```

The class must report `condition met` for `Accepted`, and the Gateway for `Programmed`, with an `ADDRESS` from the lab pool. The parent is `lab-gw`, both of its conditions are `False`, and their `observed` number equals the route's `generation`, so they describe your last edit. **Lesson advice.** Make that comparison in every status you read below.

**Step 2. Goal:** read the two reasons. For each one, say what is missing, in which namespace, and who would own the fix. Then fix only the condition that stops the route from attaching.

<details>
<summary>Hint: two different consents</summary>

One reason is about the listener and the route's namespace, the other about the route and its backend's namespace. [Attaching a route](#attaching-a-route) and [ReferenceGrant](#referencegrant) explain one each.

</details>

<details>
<summary>Diagnosis and solution</summary>

`Accepted=False NotAllowedByListeners`: `net-lab` does not carry the label the listener selects. `ResolvedRefs=False RefNotPermitted`: nothing permits the reference to `shop`. The first one stops the attachment:

```bash
svclab label namespace net-lab gateway-access=true
```

</details>

**Check your work.** The next block requests `/hostname` and `/shop/hostname` through the Gateway. Write down the status code you expect for each, then open the block and run it.

<details>
<summary>Check block</summary>

```bash
for svclab_try in $(seq 1 30); do svclab_route | grep -q '^Accepted=True' && break; sleep 2; done; svclab_route
SVCLAB_GW=$(svclab -n gw-infra get gateway lab-gw -o jsonpath='{.status.addresses[0].value}') && echo "Gateway address: $SVCLAB_GW"
for svclab_try in $(seq 1 15); do
  svclab_code=$(svclab exec client -- curl -s -o /dev/null -w '%{http_code}' --max-time 5 -H 'Host: app.lab.example' "http://$SVCLAB_GW/hostname") && [[ $svclab_code == 200 ]] && break
  sleep 2
done; echo "/hostname -> $svclab_code"
echo "/shop/hostname -> $(svclab exec client -- curl -s -o /dev/null -w '%{http_code}' --max-time 5 -H 'Host: app.lab.example' "http://$SVCLAB_GW/shop/hostname")"
```

</details>

<details>
<summary>What the check should show</summary>

`Accepted=True Accepted`, while `ResolvedRefs=False RefNotPermitted` remains: the route attached, but its reference to a Service in `shop` is still not permitted. `/hostname -> 200` reaches `web` (the loop asks up to 15 times while the proxy receives the route), and `/shop/hostname -> 500`: the data plane answers the forbidden backend's requests with an error.

</details>

**Step 3. Goal:** permit the reference, for this route's namespace and the `catalog` Service only.

<details>
<summary>Hint: where the permission lives</summary>

The owner of the target gives it, so the object goes in the target's namespace. `from` names the kind and namespace of the referrer; `to` names the kind, and here also the name, of the target.

</details>

<details>
<summary>Solution</summary>

```bash
svclab -n shop apply -f - <<EOF
apiVersion: gateway.networking.k8s.io/v1
kind: ReferenceGrant
metadata:
  name: allow-net-lab-routes
spec:
  from:
  - {group: gateway.networking.k8s.io, kind: HTTPRoute, namespace: net-lab}
  to:
  - {group: "", kind: Service, name: catalog}
EOF
```

</details>

**Check your work:**

```bash
for svclab_try in $(seq 1 30); do svclab_route | grep -q '^ResolvedRefs=True' && break; sleep 2; done; svclab_route
for svclab_try in $(seq 1 15); do
  svclab_code=$(svclab exec client -- curl -s -o /dev/null -w '%{http_code}' --max-time 5 -H 'Host: app.lab.example' "http://$SVCLAB_GW/shop/hostname") && [[ $svclab_code == 200 ]] && break
  sleep 2
done; echo "/shop/hostname -> $svclab_code"
svclab exec client -- curl -s --max-time 5 -H 'Host: app.lab.example' "http://$SVCLAB_GW/shop/hostname"; echo
svclab exec client -- curl -s --max-time 5 -H 'Host: app.lab.example' "http://$SVCLAB_GW/shop/header?key=X-Lab-Route"; echo
svclab exec client -- curl -s --max-time 5 -H 'Host: app.lab.example' "http://$SVCLAB_GW/hostname"; echo
echo "other host -> $(svclab exec client -- curl -s -o /dev/null -w '%{http_code}' --max-time 5 -H 'Host: other.lab.example' "http://$SVCLAB_GW/hostname")"
```

<details>
<summary>What the check should show</summary>

`Accepted=True Accepted` and `ResolvedRefs=True ResolvedRefs`, and `/shop/hostname -> 200`. `/shop/hostname` returns a `catalog-...` Pod name: the rewrite turned `/shop/hostname` into `/hostname` before `catalog` saw it. `/shop/header?key=X-Lab-Route` returns `shop`, the header the filter added. `/hostname` still returns a `web-...` Pod name, and a request for `other.lab.example` gets `404`, because no route claims that host name.

Two different consents were missing, and the status said which. The listener's `allowedRoutes` decides whether a route may attach (`Accepted`); a `ReferenceGrant` in the target namespace decides whether a route may use a Service there (`ResolvedRefs`). On another cluster the controller and the class name can differ; the kinds, conditions and reasons are part of the API. **Lesson advice.** On such a cluster, read `kubectl get gatewayclass` first.

</details>

### Task 7: Split Traffic on Your Own

This last task has no hints. **Goal:** the `shop` team wants to try `catalog` on a tenth of the ordinary traffic. Change the route `app` so that `catalog` receives about one in ten of the requests that the route's rule for `/` handles (everything without the path prefix `/shop`), and `web` the rest. The `/shop` rule and its filters must keep working. Then check the split with 100 requests.

Before you change anything, answer three questions. Which consents does the new reference need, and do they already exist? Which condition would tell you if one were missing? How far from 10 may the count be before you suspect the route?

<details>
<summary>One solution</summary>

```bash
svclab_rule=$(svclab_weights | grep -nE '^=> |(^| )PathPrefix/ ' | cut -d: -f1) && [[ $svclab_rule =~ ^[1-9][0-9]*$ ]] &&
  svclab patch httproute app --type=json -p='[{"op":"replace","path":"/spec/rules/'"$((svclab_rule - 1))"'/backendRefs","value":[{"name":"web","port":80,"weight":9},{"name":"catalog","namespace":"shop","port":80,"weight":1}]}]'
```

</details>

**Check your work.** The block changes nothing. It checks up to 30 times until `catalog` answers for the first time, then prints the route's conditions and counts 100 requests by Service. Open it once you have changed the route.

<details>
<summary>Check block</summary>

```bash
for svclab_try in $(seq 1 30); do
  svclab_r=$(svclab exec client -- sh -c 'for i in $(seq 1 20); do curl -s --max-time 5 -H "Host: app.lab.example" "http://$1/hostname"; echo; done' _ "$SVCLAB_GW")
  grep -q '^catalog-' <<<"$svclab_r" && break
  sleep 1
done
svclab_route
svclab_split=$(svclab exec client -- sh -c 'for i in $(seq 1 100); do curl -s --max-time 5 -H "Host: app.lab.example" "http://$1/hostname"; echo; done' _ "$SVCLAB_GW" | sed 's/-.*//' | sort | uniq -c) &&
  printf '%s\n' "$svclab_split"
svclab_weights
svclab_r=$(svclab exec client -- curl -s --max-time 5 -H 'Host: app.lab.example' "http://$SVCLAB_GW/shop/header?key=X-Lab-Route"); echo "/shop still works: $svclab_r"
[[ $(awk '$2 == "web" || $2 == "catalog" {n++; s += $1} END {print n + 0, s + 0}' <<<"$svclab_split") == '2 100' && $svclab_r == shop ]] &&
  svclab_weights | awk '/^=> |(^| )PathPrefix\/ / {for (i = 1; i <= NF; i++) {split($i, a, "="); w[a[1]] = a[2]}} END {exit !(w["catalog"] > 0 && w["web"] == 9 * w["catalog"])}' ||
  { echo 'Not proved yet: the 100 answers did not come from both Services, the weights are not 9 to 1, or /shop no longer works.' >&2; false; }
```

</details>

<details>
<summary>What the check should show, and the three answers</summary>

Two lines come back, one for `web` and one for `catalog`; together they count 100, with `catalog` somewhere near 10. A third line without a name would count requests that brought no name back. `/shop` still returns `shop`. The sample shows that the split works; the exact ratio is in the route, `web=9 catalog=1`: a weight is a share of the sum of all weights in the rule, not a percentage. The solution finds the rule for `/` by its line number, because `svclab_weights` prints one line for each rule, in the route's order.

The route needs no new consent. The listener already accepts `net-lab`, and the grant in `shop` permits any `HTTPRoute` in `net-lab` to use `catalog`, not only the `/shop` rule. `Accepted` would report a missing consent of the listener, and `ResolvedRefs` a missing grant.

If the proxy chooses for each request on its own, 100 requests will rarely give exactly 10. A count from about 4 to 16 is then ordinary; 0 or 50 is not. **Lesson advice.** To apply the method on another cluster, ask the same three questions: who must consent, which condition reports it, and which measurement proves the result.

</details>

### Prediction Card: Health Checks During a Drain

This card practises Task 3's node-local health check on a case the task did not run: what changes while a backend drains. Decide what you would expect, and the next command, before you open the answer.

On a two-node cluster that runs kube-proxy, a `LoadBalancer` Service with `externalTrafficPolicy: Local` has one backend on each node. Someone scales the Deployment to one replica. The Pod that goes, on node B, has a `preStop` sleep of 20 seconds and still passes its readiness probe. What do both nodes answer on the health check node port before, during and after those 20 seconds? If a client's connection reaches node B during the sleep, is it served?

<details>
<summary>Check your answers</summary>

Before: both nodes answer 200, because each has a ready local endpoint. During: node A still answers 200, and node B answers 503, because the check counts only ready endpoints and a terminating one is not ready. A connection that reaches node B is served all the same: with no ready local endpoint left, kube-proxy falls back to the local endpoint that is terminating but still serving. That overlap is the point of the drain. A load balancer that polls often enough sees the 503 and moves new clients to node A before the Pod is gone. After: node B still answers 503 and has no endpoint, so it drops what still arrives. **Lesson advice.** To see the answers of the health check, read the port with `kubectl get service <name> -o jsonpath='{.spec.healthCheckNodePort}'` and request it with `curl` on both nodes' addresses while you scale.

</details>

### Success Criteria

- [ ] Showed, from kube-proxy's counters, conntrack and the agent, that Cilium translated the Pod's Service traffic and kube-proxy translated the node's, and explained Module 1.1's empty conntrack result.
- [ ] Switched kube-proxy to nftables mode and proved it from its log, its nftables table and the missing iptables chains.
- [ ] Replaced kube-proxy with Cilium, verified the agent's replacement details, read the health check node port of an `externalTrafficPolicy: Local` Service from both nodes, showed, from a client outside the cluster, the source address kept when the receiving node runs the backend (`Local`) and rewritten when a node without one forwards the request (`Cluster`), and pinned a client to one backend with `sessionAffinity`.
- [ ] Added `hosts`, `rewrite` and a stub domain to the Corefile, proved the reload on every replica, caught a broken Corefile in a throwaway Pod, and rolled back.
- [ ] Drove EndpointSlice conditions with a readiness gate, `publishNotReadyAddresses` and a `preStop` drain, and showed `trafficDistribution` hints and their effect.
- [ ] Routed through a Gateway, fixed a route from its `Accepted` and `ResolvedRefs` conditions, and split its traffic between two Services.

### Cleanup

Remove only what Setup created: this run's kind cluster, which also removes every object the exercise created inside it, and the run's private directory. The function refuses to run unless `SVCLAB_CREATED` is `true`, which Setup sets once it has created the cluster, and `SVCLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `SVCLAB_DIR`. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's cache, Helm state, saved files, kubeconfig and directory. It never touches another kind cluster, your usual kubeconfig, or your own Helm or `kubectl` caches.

```bash
svclab_cleanup() {
  local clusters daemon recorded extra
  [[ ${SVCLAB_CREATED:-} == true && -n ${SVCLAB_CLUSTER:-} && -d ${SVCLAB_DIR:-} && -n ${SVCLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $SVCLAB_DIR =~ ^/tmp/ckne-svclab\.[[:alnum:]]{8}$ ||
    $SVCLAB_CLUSTER != "ckne-svclab-$(printf %s "${SVCLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$SVCLAB_DIR and $SVCLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$SVCLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$SVCLAB_DOCKER_ID" ]]; then
    echo "The daemon record $SVCLAB_DIR/docker-id is missing or differs from SVCLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run svclab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$SVCLAB_CLUSTER" --kubeconfig "$SVCLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $SVCLAB_DIR until deletion of $SVCLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$SVCLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $SVCLAB_CLUSTER; run svclab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$SVCLAB_DIR/cache" "$SVCLAB_DIR/helm" "$SVCLAB_DIR/files" && rm -f -- "$SVCLAB_DIR/kubeconfig" && if ! extra=$(find "$SVCLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $SVCLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$SVCLAB_DIR/docker-id" && rmdir -- "$SVCLAB_DIR" || { printf '%s\n' "$recorded" > "$SVCLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $SVCLAB_CLUSTER and $SVCLAB_DIR."
  unset SVCLAB_CREATED SVCLAB_CLUSTER SVCLAB_DIR SVCLAB_DOCKER_ID SVCLAB_CP SVCLAB_WORKER SVCLAB_AGENT SVCLAB_SVC \
    SVCLAB_LB SVCLAB_HCNP SVCLAB_COREDNS_IMG SVCLAB_CORP SVCLAB_LOCAL SVCLAB_GW \
    svclab_minor svclab_helm_version svclab_chain svclab_ok svclab_try svclab_node svclab_fam svclab_ip svclab_r svclab_p \
    svclab_np svclab_wip svclab_cip svclab_net SVCLAB_REMOTE svclab_seen \
    svclab_code svclab_want svclab_a svclab_map svclab_split svclab_left svclab_tables svclab_n svclab_src svclab_new svclab_rules svclab_rule
  unset -f svclab svclab_helm svclab_lb svclab_dns_wait svclab_slices svclab_route svclab_outside svclab_weights
}
if ! svclab_cleanup; then
  echo "svclab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected: kind prints `Deleting cluster "ckne-svclab-..."`, then the `Removed kind cluster ...` line. There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If you stopped in the middle of Task 4 with the broken Corefile applied, deleting the cluster is the restore, because only this run's CoreDNS uses that Corefile.

<details>
<summary>If Cleanup stops, or you lost the Bash session</summary>

**Lesson advice.** If Cleanup reports files left in the directory, move those files out, leave `docker-id` in place, and run the Cleanup block again. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports `failed to update kubeconfig`, remove that file and its lock with `rm -f "$SVCLAB_DIR/kubeconfig" "$SVCLAB_DIR/kubeconfig.lock"` and run the Cleanup block again; the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again.

If you lose the Bash session, paste the `SVCLAB_DIR=...`, `SVCLAB_CLUSTER=...` and `SVCLAB_DOCKER_ID=...` lines Setup printed into a new Bash session, in that order (if you no longer have them, `ls -d /tmp/ckne-svclab.*` shows run directories, and each cluster name is `ckne-svclab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `SVCLAB_DOCKER_ID=$(<"$SVCLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; leave any directory without that record alone). If you reconstructed the values, set `SVCLAB_DIR` and `SVCLAB_CLUSTER` before reading the daemon ID. Confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `SVCLAB_CREATED=true` and the Cleanup block: it refuses a directory and a cluster name that do not belong together, and passes the run's own kubeconfig to `kind delete cluster`, so kind updates that file. **Lesson advice.** Do this only for a run directory and cluster you know this exercise created.

</details>

---

## Sources

Lab observations come from hosted runs of this module's lab through the repository's lab harness. The harness fails a run that does not meet the expectations in the module's proof file, `scripts/labs/proofs/ckne-1.2-kpr-coredns-endpoints-gw.json`.

- [CNCF CKNE curriculum](https://github.com/cncf/curriculum/blob/main/ckne/README.md) and the [LF CKNE product page](https://training.linuxfoundation.org/certification/certified-kubernetes-network-engineer-ckne/) — the five domains and weights (Service Networking and DNS 25%) and the Domain 2 competencies this module covers.
- [LF Certification Resources Allowed, CKNE section](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed#certified-kubernetes-network-engineer-ckne) — the allowed sites (`kubernetes.io/docs`, `kubernetes.io/blog`, `docs.cilium.io`, `istio.io/latest/docs`, Quick Reference).
- [LF Important Instructions: CKNE](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ckne) — the Kubernetes version of the exam environment (recorded in `docs/pins/kubernetes.yaml`) and the SSH host workflow.
- [Kubernetes: Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/), also in its [1.37 version](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/) — kube-proxy's `iptables`, `ipvs` and `nftables` modes; `iptables` as the Linux default; the `ipvs` deprecation since 1.35, default-off from 1.40 and removal in 1.43; nftables' kernel 5.13 requirement, its description as the successor to iptables and its `--nodeport-addresses primary` default; `externalTrafficPolicy: Local` health checks; `trafficDistribution` values, the `PreferSameNode` fallback to the zone and then the cluster, and the precedence of a `Local` traffic policy, and the overload warning with its mitigations; `sessionAffinity: ClientIP` with its 10800-second default timeout; `internalTrafficPolicy: Local` dropping traffic when the node has no local endpoint. <!-- exam-version-literal: historical 1.35 1.40 1.43 -->
- [kube-proxy reference](https://kubernetes.io/docs/reference/command-line-tools-reference/kube-proxy/) — `--proxy-mode` values and the configuration file. [kube-proxy source, v1.37.0, `cmd/kube-proxy/app/server_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go) — `platformCleanup` removes iptables and ipvs rules when starting in nftables mode, and nftables rules when starting in an iptables-based mode, and all three with `--cleanup`. [Kubernetes Blog: NFTables mode for kube-proxy](https://kubernetes.io/blog/2025/02/28/nftables-kube-proxy/) — in nftables mode, kube-proxy deletes existing iptables or ipvs rules, and the reverse when switching back. kube-proxy source, v1.37.0: [`pkg/proxy/topology.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/topology.go), the fallback to local endpoints that are terminating but still serving; [`pkg/proxy/healthcheck/service_health.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/healthcheck/service_health.go), the health check node port's 200 and 503; [`pkg/proxy/iptables/proxier.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go), where the chain names are derived from the Service port name and protocol, and [`pkg/proxy/ipvs/proxier.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/ipvs/proxier.go), which binds each ClusterIP to `kube-ipvs0`. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes: Service](https://kubernetes.io/docs/concepts/services-networking/service/) — `externalTrafficPolicy` and `internalTrafficPolicy` as strict policies and `trafficDistribution` as a preference, the NodePort range and `--nodeport-addresses`, `allocateLoadBalancerNodePorts` and `loadBalancerClass`. [Creating an External Load Balancer](https://kubernetes.io/docs/tasks/access-application-cluster/create-external-load-balancer/) — `externalTrafficPolicy: Local` preserves the client source IP. [Service API reference](https://kubernetes.io/docs/reference/kubernetes-api/core/service-v1/) — `healthCheckNodePort` for `LoadBalancer` Services with `externalTrafficPolicy: Local`, and `publishNotReadyAddresses` with its primary use case, a StatefulSet's headless Service for peer discovery.
- [Kubernetes: EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — the `serving`, `terminating` and `ready` conditions, `ready` always `true` with `publishNotReadyAddresses`, and proxies' use of serving and terminating endpoints.
- [Kubernetes: Topology Aware Routing](https://kubernetes.io/docs/concepts/services-networking/topology-aware-routing/) — `trafficDistribution` as the recommended way to enable it, `PreferSameZone` and `PreferSameNode`, hints, and the legacy `topology-mode: Auto` annotation taking precedence over `trafficDistribution`. [Kubernetes: Dual-stack](https://kubernetes.io/docs/concepts/services-networking/dual-stack/) — `ipFamilyPolicy` values.
- [Kubernetes: Pod Lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) — readiness gates, the condition defaulting to `False`, Ready only when containers are ready and all gate conditions are `True`, the `ContainersReady` condition, and the 30-second default grace period.
- [Kubernetes: Container Lifecycle Hooks](https://kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/) — the `sleep` handler run by the kubelet, and the grace period countdown starting before `PreStop`.
- [`kubectl patch` reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/) — the `--subresource` flag.
- [Kubernetes: Customizing DNS Service](https://kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/) — the default Corefile and its plugins, allowing two minutes for a ConfigMap change, and the stub-domain example with `forward`.
- [CoreDNS manual](https://coredns.io/manual/toc/) — the Corefile's plugin order does not determine the chain; `plugin.cfg` does. CoreDNS plugin pages: [`reload`](https://coredns.io/plugins/reload/) (30-second interval, 15-second jitter, an error keeps the old configuration, and the listener that stays closed after a failed port change), [`hosts`](https://coredns.io/plugins/hosts/) (inline entries, `fallthrough`), [`rewrite`](https://coredns.io/plugins/rewrite/) (`name` rewrites, answers for `exact` rules always rewritten back, `answer auto` for other match types, and resolvers that reject a mismatched answer), [`forward`](https://coredns.io/plugins/forward/) (`forward FROM TO`; a host name as **TO** is resolved at startup, through the system resolver unless `resolver` is set, a cluster Service name as a possible target, and the example that forwards to `dns.example.local` with a `resolver`), added in the [CoreDNS 1.14.4 release](https://coredns.io/2026/06/09/coredns-1.14.4-release/). [CoreDNS source, v1.14.6, `plugin/reload/reload.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/reload/reload.go) — the `Corefile changed but reload failed` message. [`plugin.cfg`, v1.14.6](https://github.com/coredns/coredns/blob/v1.14.6/plugin.cfg) — `rewrite` before `hosts`, and `hosts` before `kubernetes`. [`plugin/hosts/hosts.go`, v1.14.6](https://github.com/coredns/coredns/blob/v1.14.6/plugin/hosts/hosts.go) — `SERVFAIL` for a name it does not know when `fallthrough` is not set. [`plugin/kubernetes/README.md`, v1.14.6](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/README.md#startup) — serving delayed for up to 5 seconds while the plugin synchronizes, then `SERVFAIL` for records not yet synchronized.
- [Cilium: Kubernetes Without kube-proxy](https://docs.cilium.io/en/stable/network/kubernetes/kubeproxy-free/) — `kubeProxyReplacement`, its `false` default enabling only per-packet ClusterIP load balancing, `k8sServiceHost` and `k8sServicePort`, removing kube-proxy from a running cluster and its warnings, `cilium-dbg status --verbose` and `cilium-dbg service list`, socket-LB, SNAT and DSR modes and their routing requirements, hybrid mode, `externalTrafficPolicy=Local`, session affinity keyed on the network namespace cookie under socket-LB, and `loadBalancer.serviceTopology`.
- [Cilium Helm reference](https://docs.cilium.io/en/stable/helm-reference/) — `kubeProxyReplacement` (default `"false"`), `k8sServiceHost` (with `auto` for a lookup from the `cluster-info` ConfigMap), `socketLB.enabled`, `loadBalancer.serviceTopology`, `nodePort.enableHealthCheck`.
- [Cilium: LoadBalancer IP Address Management](https://docs.cilium.io/en/stable/network/lb-ipam/) — `CiliumLoadBalancerIPPool` (`cilium.io/v2`), `blocks` with `start` and `stop`, always enabled but dormant until a pool exists, and BGP or L2 announcements for advertising the addresses.
- [Cilium: Gateway API support](https://docs.cilium.io/en/stable/network/servicemesh/gateway-api/gateway-api/) — Cilium's own Gateway API implementation and its prerequisites, and `healthCheckNodePort` set by Kubernetes for `externalTrafficPolicy: Local`.
- [Cilium: Kubernetes Without kube-proxy, v1.20 source](https://github.com/cilium/cilium/blob/v1.20.6/Documentation/network/kubernetes/kubeproxy-free.rst) — the DSR dispatch table: option dispatch with native routing only, Geneve dispatch with native routing or Geneve tunnelling, neither with VXLAN.
- [Cilium source, v1.20.6, `pkg/loadbalancer/config.go`](https://github.com/cilium/cilium/blob/v1.20.6/pkg/loadbalancer/config.go) — `ReflectorWaitTime`, 500 milliseconds by default: how long the agent collects Service and EndpointSlice events before it processes them as one batch. [`pkg/k8s/endpoints.go`](https://github.com/cilium/cilium/blob/v1.20.6/pkg/k8s/endpoints.go) — the agent reads `forZones` hints and no `forNodes` hints. [`pkg/loadbalancer/README.md`](https://github.com/cilium/cilium/blob/v1.20.6/pkg/loadbalancer/README.md) — the batches are committed periodically, and a reconciler then updates the BPF maps.
- [Cilium Kubernetes compatibility, v1.20 docs](https://docs.cilium.io/en/v1.20/network/kubernetes/compatibility/) — the e2e-tested Kubernetes versions for the snapshot. <!-- exam-version-literal: example 1.20 -->
- [Kubernetes Blog: Gateway API v1.5](https://kubernetes.io/blog/2026/04/21/gateway-api-v1-5/) — the release that moved `ReferenceGrant` to `v1`.
- [Kubernetes: Gateway API](https://kubernetes.io/docs/concepts/services-networking/gateway/) — the add-on model, `GatewayClass`, `Gateway`, `HTTPRoute` and `GRPCRoute`.
- [Gateway API v1.6.1 types: `gateway_types.go`](https://github.com/kubernetes-sigs/gateway-api/blob/v1.6.1/apis/v1/gateway_types.go) — `allowedRoutes.namespaces.from` defaulting to `Same`, the default `Unknown`/`Pending` status ("Waiting for controller"), and `AddressNotAssigned`; [`gatewayclass_types.go`](https://github.com/kubernetes-sigs/gateway-api/blob/v1.6.1/apis/v1/gatewayclass_types.go) — the class's default `Unknown`/`Pending` status and `Accepted=False` when a controller rejects it; [`shared_types.go`](https://github.com/kubernetes-sigs/gateway-api/blob/v1.6.1/apis/v1/shared_types.go) — the route reasons `NotAllowedByListeners`, `NoMatchingListenerHostname`, `NoMatchingParent`, `RefNotPermitted`, `BackendNotFound` and `InvalidKind`; [`referencegrant_types.go`](https://github.com/kubernetes-sigs/gateway-api/blob/v1.6.1/apis/v1/referencegrant_types.go) — the grant lives in the target's namespace, and cross-namespace references other than route attachment require one; [`httproute_types.go`](https://github.com/kubernetes-sigs/gateway-api/blob/v1.6.1/apis/v1/httproute_types.go) — HTTP 500 for requests that would have been routed to an invalid backend, and `RequestMirror` ignoring the mirror's responses. [Gateway API v1.5 changelog](https://github.com/kubernetes-sigs/gateway-api/blob/v1.6.1/CHANGELOG/1.5-CHANGELOG.md) — ReferenceGrant promoted to `v1`; [`httproute_types.go` hostnames](https://github.com/kubernetes-sigs/gateway-api/blob/v1.6.1/apis/v1/httproute_types.go) — listener and route host names must intersect.
- [GEP-1364: Status and Conditions](https://gateway-api.sigs.k8s.io/geps/gep-1364/) — `Accepted` and `Programmed`, and a route whose cross-namespace backend has no ReferenceGrant: `ResolvedRefs` `False` with `RefNotPermitted`, and 500 responses from the data plane.
- [Gateway API: Troubleshooting and Status](https://gateway-api.sigs.k8s.io/docs/concepts/troubleshooting/) — comparing `observedGeneration` with `metadata.generation`, and why a route with an invalid parent has no status for it.
- [Envoy Gateway quickstart](https://gateway.envoyproxy.io/docs/tasks/quickstart/) — the Helm install that also installs the Gateway API CRDs. [Envoy Gateway compatibility matrix](https://gateway.envoyproxy.io/news/releases/matrix/) — the tested Kubernetes versions and Gateway API version per release.
- [`agnhost` netexec, Kubernetes source](https://github.com/kubernetes/kubernetes/blob/master/test/images/agnhost/netexec/netexec.go) — the `/hostname`, `/readyz`, `/header` and `/clientip` endpoints; `/clientip` returns the request's remote address.
- [`docs/pins/kubernetes.yaml`](https://github.com/kube-dojo/kube-dojo.github.io/blob/main/docs/pins/kubernetes.yaml) — the `kindest/node:v1.37.0` digest the lab pins, recorded there from the kind v0.33.0 release notes.

## Next Module

[Module 2.1: Optimizing LLM Traffic on Kubernetes](/k8s/ckne/part2-advanced-traffic/module-2.1-optimizing-llm-traffic/) opens [Part 2](/k8s/ckne/part2-advanced-traffic/), advanced traffic. It keeps the Gateway API objects from this module and changes what a route points at, so that routing can react to what model servers report.
