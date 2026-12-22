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
- **Configure** Pod endpoint availability with readiness probes, readiness gates, `publishNotReadyAddresses`, a `preStop` drain and `trafficDistribution`, and **interpret** the EndpointSlice conditions each one produces.
- **Configure** Gateway API routing with a `Gateway`, an `HTTPRoute` with filters and a `ReferenceGrant`, and **troubleshoot** a route from its status conditions.

---

## Why This Module Matters

Domain 2 of the CKNE curriculum, Service Networking and DNS, is 25% of the exam, the largest share together with network security. Its six competencies cover how a Service becomes packets: L4 Services, kube-proxy and its alternatives, CoreDNS, Service troubleshooting, Pod endpoint availability and the Gateway API. Every one of them fails in a way that looks like "the Service is down", and the fix depends on which layer you are in.

Module 1.1's lab ended on an open question. A Pod's request to a ClusterIP reached a backend, kube-proxy's NAT rules for that Service existed, and yet netfilter's connection tracking recorded nothing. Something translated the request before netfilter saw it. This module starts there, because "which component translates this Service on this node?" is the first question of almost every Service fault, and the answer changes with the cluster's configuration.

Hypothetical scenario: after a platform team enables a new feature in their CNI, half of the Pods in one namespace start timing out against a database Service, while `kubectl get endpointslices` lists healthy endpoints. One engineer edits kube-proxy's rules, which change nothing; another restarts CoreDNS, which changes nothing either. The fault is in a component neither of them looked at, because both assumed kube-proxy owned the Service. Proving who owns the translation would have taken one status line and one counter.

---

## Exam Knowledge and Lab Scaffolding

The lab in this module runs on kind, so some of its steps exist only to imitate the exam environment on your machine. Keep the two apart as you read:

| You will see | What it is | On the exam |
|---|---|---|
| `docker exec <node> ...` | kind's way to run a command on a node, because a kind node is a container | `ssh <host>`, then `sudo -i` where the task needs root, following [Part 0](/k8s/ckne/part0-exam-readiness/) and the LF Important Instructions |
| The `svclab` and `svclab_helm` helpers | Wrappers that pin this run's kubeconfig, context and namespace | Plain `kubectl` (or `k`) and `helm` on the task host, against the context the task names |
| Envoy Gateway as the Gateway API controller | Illustrative tooling: one implementation of the Gateway API, chosen because it installs in one Helm command | Whatever controller the task's cluster runs; the `Gateway`, `HTTPRoute` and `ReferenceGrant` objects and their status conditions are the same |
| A second CoreDNS Pod playing a company DNS server | Lab scaffolding, so the stub domain has something to forward to | The task names the upstream server's address |
| A `CiliumLoadBalancerIPPool` | Lab scaffolding, so `LoadBalancer` Services get an address on a laptop | A cloud load balancer, MetalLB or Cilium LB IPAM, as the task's cluster provides |
| `nicolaka/netshoot` and `agnhost` Pods | Illustrative tooling: `dig` and `curl` in a client, and a backend that answers with its own name | Use what the task's Pods and nodes provide |
| kube-proxy modes, `cilium-dbg`, Cilium Helm values, the Corefile, EndpointSlice conditions, readiness gates, `trafficDistribution`, Gateway API objects and conditions | Exam knowledge | The same commands and objects |

The CKNE's allowed documentation is `kubernetes.io/docs`, `kubernetes.io/blog`, `docs.cilium.io`, `istio.io/latest/docs` and the task's Quick Reference box. The CoreDNS plugin pages and the Gateway API project site are not on that list. Kubernetes' own pages cover the parts you need most: [Customizing DNS Service](https://kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/) shows the default Corefile and a stub domain, and the [Gateway API concept page](https://kubernetes.io/docs/concepts/services-networking/gateway/) shows the resource model. Learn the `hosts`, `rewrite` and `forward` syntax and the `ReferenceGrant` shape well enough to write them without a browser.

---

## Who Translates a Service?

### The contract, briefly

[CKA 3.1](/k8s/cka/part3-services-networking/module-3.1-services/) teaches the Service types, and [CKA 3.8](/k8s/cka/part3-services-networking/module-3.8-cluster-networking-data-path/) follows one request through the data path; this module builds on both. The part that matters here: a ClusterIP is a virtual address that no interface owns. On every node, some component watches Services and EndpointSlices and translates a connection to the virtual address into a connection to one backend Pod. Kubernetes ships one such component, kube-proxy, and a network plugin can replace it.

When a Service misbehaves, find the translator before you read any rules. Reading kube-proxy's rules on a node where something else translates the traffic proves nothing, which is exactly what Module 1.1's empty connection-tracking result showed.

### L4 Service settings the CKNE expects you to configure

CKA 3.1 covers the Service types. These are the fields of the "Configuring L4 Services" competency that change how the translator behaves, from the Kubernetes [Service](https://kubernetes.io/docs/concepts/services-networking/service/), [Virtual IPs](https://kubernetes.io/docs/reference/networking/virtual-ips/), [Dual-stack](https://kubernetes.io/docs/concepts/services-networking/dual-stack/) and [external load balancer](https://kubernetes.io/docs/tasks/access-application-cluster/create-external-load-balancer/) pages:

| Field | What it does |
|---|---|
| `sessionAffinity: ClientIP` | Sends a client's connections to the same backend; `sessionAffinityConfig.clientIP.timeoutSeconds` sets how long (default 10800, three hours) |
| `internalTrafficPolicy: Local` | In-cluster traffic goes only to ready endpoints on the client's node; with none, kube-proxy drops it |
| `externalTrafficPolicy: Local` | The same for external traffic, which keeps the client's source address; see below |
| `nodePort` | A fixed port from the API server's `--service-node-port-range` (default 30000-32767); kube-proxy's `--nodeport-addresses` limits which node addresses accept it |
| `loadBalancerClass`, `allocateLoadBalancerNodePorts: false` | Pick a non-default load balancer implementation, and skip node ports for one that routes straight to Pods |
| `ipFamilyPolicy` | `SingleStack`, `PreferDualStack` or `RequireDualStack` on a dual-stack cluster |

The lab checks `sessionAffinity` and `externalTrafficPolicy: Local` on Cilium's replacement.

### kube-proxy's modes

On Linux, kube-proxy has three modes. The Kubernetes documentation describes them in [Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/):

| Mode | How it translates | Status and notes |
|---|---|---|
| `iptables` | NAT chains in the kernel's netfilter, one `KUBE-SVC-*` chain per Service and one `KUBE-SEP-*` chain per endpoint, chosen with a random-probability match | The default on Linux; kind uses it unless its configuration says otherwise |
| `nftables` | The kernel's nftables API: an `ip kube-proxy` table (and `ip6 kube-proxy` for IPv6), with a `service-ips` map from address, protocol and port to each Service's chain | Needs kernel 5.13 or later; the documentation calls the nftables API the successor to iptables and notes behaviour differences, such as accepting NodePort traffic only on the node's primary addresses by default (`--nodeport-addresses primary`) |
| `ipvs` | The kernel's IP Virtual Server load balancer | Deprecated since Kubernetes 1.35; the documentation says it will be disabled by default from 1.40 and removed in 1.43 <!-- exam-version-literal: historical 1.35 1.40 1.43 --> |

The mode is one field, `mode`, in kube-proxy's configuration file; on a kubeadm cluster such as kind, that file lives in the `kube-proxy` ConfigMap in `kube-system`. kube-proxy reads the file when it starts, so restart its Pods after a change. In a trial run of this lab, neither kube-proxy Pod had restarted two minutes after the ConfigMap edit. At start, kube-proxy also removes the rules of modes it is not running: in the Kubernetes 1.37 source, a kube-proxy starting in `nftables` mode cleans up leftover `iptables` and `ipvs` rules, and one starting in an iptables-based mode cleans up leftover nftables rules. The lab shows the first case: after the switch, no `KUBE-SVC-*` chain is left in iptables. <!-- exam-version-literal: example 1.37 -->

Each mode has its own evidence:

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

Cilium can take over Service translation in eBPF. The Helm value is `kubeProxyReplacement`, and its default is `false`. The Cilium documentation is precise about what `false` still does: it "only enables per-packet in-cluster load-balancing of ClusterIP" services. That is the answer to Module 1.1's question. Cilium's eBPF datapath, which handles the Pod's traffic as it leaves the Pod, rewrote the destination from the ClusterIP to a backend before the packets reached netfilter, so kube-proxy's NAT rules were never consulted and connection tracking never saw a connection to the ClusterIP. A process on the node itself, which has no Cilium-managed interface in front of it, still goes through kube-proxy. The lab proves both halves with kube-proxy's packet counters.

With `kubeProxyReplacement=true`, Cilium handles ClusterIP, NodePort, LoadBalancer, externalIPs and HostPort itself. It also enables socket-level load balancing: the Cilium documentation describes how, at `connect()` and on each `sendmsg()` and `recvmsg()`, the destination is checked against the service table and the socket is connected straight to a backend, so "no additional lower layer NAT is required". The agent then needs the API server's real address. Without kube-proxy, nothing translates the `kubernetes` Service's ClusterIP until Cilium itself is running, so the agent must reach the API server directly: set `k8sServiceHost` and `k8sServicePort`, as the Cilium guide does, or use `k8sServiceHost=auto`, which the Helm reference describes as a lookup from the `cluster-info` ConfigMap.

Replacing kube-proxy on a running cluster follows the Cilium guide: delete the `kube-proxy` DaemonSet and its ConfigMap (so a kubeadm upgrade does not reinstall it), remove kube-proxy's leftover rules on every node, and install or upgrade Cilium with the replacement on. The guide's rule removal, `iptables-save | grep -v KUBE | iptables-restore`, is for the iptables mode; for the nftables mode, deleting the `kube-proxy` tables removes its rules. `kube-proxy --cleanup` also removes leftover rules (the 1.37 source cleans all three modes with it), but the Kubernetes documentation calls the cleanup function "not an official feature". The guide warns that removing kube-proxy breaks existing Service connections and stops Service traffic until Cilium's replacement is running. On the exam, read the task: it may ask for exactly this migration, or for evidence of which mode a cluster runs.

Read the replacement's state from the agent:

```bash
kubectl -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg status --verbose   # KubeProxyReplacement Details
kubectl -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg service list       # frontends and their backends
kubectl -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg bpf lb list        # the same table, as eBPF maps
```

`cilium-dbg status --verbose` prints a `KubeProxyReplacement Details` block: the status, whether socket LB is enabled, the NodePort mode (`SNAT` by default) and which Service types the agent handles. With the replacement off, the lab's agent lists only `ClusterIP: Enabled`; with it on, every type is enabled. `ds/cilium` picks one agent; when the question is about one node, select the agent on that node, as the lab does.

### Source addresses: SNAT, DSR and externalTrafficPolicy

When a request arrives at a NodePort or LoadBalancer address on one node and its backend runs on another, the first node forwards it. By default, Cilium does this in SNAT mode: the receiving node rewrites the source to an address of its own, so the backend sees that node, not the client. Two features change that:

- **`externalTrafficPolicy: Local`** sends external traffic only to endpoints on the node that received it, so no forwarding and no source rewrite happens. A node without a local endpoint does not forward the traffic. For `LoadBalancer` Services with this policy, Kubernetes allocates a `healthCheckNodePort`. kube-proxy answers it with HTTP 200 on a node that has a local endpoint; in the lab, Cilium answered 200 on such a node and 503 on a node without one. An external load balancer that polls the port sends traffic only to nodes that can serve it.
- **DSR (direct server return)**, Cilium's `loadBalancer.mode=dsr`, forwards the request with the original client address and lets the backend's node reply to the client directly. The Cilium documentation lists the client source address preservation as an advantage and states the cost: the IP-option and IPIP dispatch methods need native routing and do not work in encapsulation mode, and the Geneve dispatch works with native routing or Geneve tunnelling, not with VXLAN. A `hybrid` mode uses DSR for TCP and SNAT for UDP.

The lab runs Cilium in its default VXLAN tunnel mode, so it does not enable DSR. Know which knob preserves the source address, and what each requires.

### Troubleshooting Service traffic

[CKA 5.6](/k8s/cka/part5-troubleshooting/module-5.6-services/) teaches the Service troubleshooting ladder. The CKNE adds the translator layer to it. Work from the object model down to the node, and stop at the first layer that is wrong:

1. **Selector and endpoints.** `kubectl get endpointslices -l kubernetes.io/service-name=<svc>`: no endpoints, or none `ready`, is a label or readiness problem, not a network one. The Endpoint Availability section below covers the conditions.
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

`.:53` opens a server block for every name on port 53. Each line inside is a plugin. Two facts about plugins decide whether an edit works:

- **Order in the file is not order of execution.** The CoreDNS manual states that the order of plugins in the Corefile does not determine the order of the plugin chain; the order is fixed in `plugin.cfg` when CoreDNS is built. Where you put `rewrite` inside the block does not matter: it always runs before `hosts` and `kubernetes`.
- **A plugin that owns a name ends the chain, unless it falls through.** `hosts` answers the names it knows. For an `A` or `AAAA` query about any other name in its zones, which default to the server block's zones, it answers `SERVFAIL` itself unless you add `fallthrough`, which passes the query on to the next plugin.

### Three customizations

Three common customizations for the "Customizing coreDNS for Services" competency, as they appear in the lab:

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
- **A stub domain** is a second server block for one zone, here `corp.example`, whose `forward` plugin sends those queries to another DNS server. The Kubernetes page on customizing DNS uses the same shape for a Consul domain. The target is usually an IP address. Since CoreDNS 1.14.4 it also accepts a host name there, which it resolves once, at startup, through the resolver in CoreDNS's `/etc/resolv.conf` unless the `resolver` option names another. The plugin page names a cluster Service name such as `my-dns.svc.cluster.local` as a possible target, and its example pairs a host-name target with a `resolver` that can answer it. The Kubernetes page still says that CoreDNS does not support FQDNs for stub domains and nameservers; that note predates host-name support in `forward`. On the exam, check the cluster's CoreDNS version, or simply use the IP address. In the lab, the target is the ClusterIP of a second CoreDNS Pod that plays the company DNS server.

### Reload, per replica

The `reload` plugin checks the Corefile every 30 seconds, with up to 15 seconds of jitter, and applies a changed file without a restart. Before that, the kubelet has to update the ConfigMap's file inside each CoreDNS Pod, which takes its own time; the Kubernetes page says to allow two minutes. In the lab's first trial run, the first query that saw the change came less than a minute after the edit.

Each CoreDNS replica reloads on its own schedule. While one has the new Corefile and another has the old one, the Service spreads queries across both, and answers can disagree. In the lab's first trial run, that first successful query came while only one of the two replicas had logged the reload. Prove a change from each replica's log, not from one lucky query. Each successful reload logs `Reloading` and then `Reloading complete`.

### A Corefile that does not parse

The `reload` plugin is safe in one direction: if the new Corefile has an error, CoreDNS keeps running the old configuration and logs an error. In the lab the log line is `[ERROR] plugin/reload: Corefile changed but reload failed: ...`, and DNS keeps answering with the previous configuration. That safety ends at the next restart. A CoreDNS Pod that starts with a broken Corefile exits, so the next node drain, rollout or eviction turns a silent mistake into a DNS outage.

Two habits close that gap:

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
- **A `preStop` hook** runs when the Pod is deleted, before the container receives `SIGTERM`. During it, the endpoint is `terminating=true`, `ready=false`, and still `serving=true` while the Pod passes its readiness probe, so proxies stop sending new connections while the application finishes those in flight. The grace period countdown starts before the hook runs, so the hook and the shutdown share `terminationGracePeriodSeconds`. The lab uses the `sleep` handler, which the kubelet runs, so the image needs no `sleep` binary.

### Traffic distribution

`spec.trafficDistribution` expresses a preference for nearby endpoints. The Kubernetes documentation lists `PreferSameZone` (endpoints in the client's zone), `PreferSameNode` (endpoints on the client's node) and `PreferClose`, a deprecated older name for `PreferSameZone`. Without the field, traffic is spread over all endpoints. The EndpointSlice controller expresses the preference as hints on each endpoint, `hints.forZones` and, for `PreferSameNode`, also `hints.forNodes`, and the proxy on each node reads them. With `PreferSameNode`, a client whose node has no available endpoint falls back to its zone, and then to the whole cluster.

Two details matter on the exam:

- **It is a preference, carried out by the proxy.** kube-proxy honours the hints. Cilium's replacement honours them only with `loadBalancer.serviceTopology=true`, which the lab sets. A field that changes nothing is worth checking against the proxy's configuration.
- **A `Local` traffic policy wins.** If `externalTrafficPolicy` or `internalTrafficPolicy` is `Local`, it takes precedence over `trafficDistribution` for that kind of traffic. So does the legacy `service.kubernetes.io/topology-mode: Auto` annotation.

The lab labels its two kind nodes as two zones, sets `PreferSameZone`, and checks that a client on the worker reaches only the worker's endpoint. It then switches to `PreferSameNode`, deletes the worker's endpoint Pod, and checks that the client falls back to the other node while the deleted Pod drains.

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

The Gateway API is an add-on: its CRDs and a controller must be installed, and nothing happens until a controller accepts the `GatewayClass` through its `controllerName`. The CRDs come in two channels, `standard` and `experimental`; the lab's controller installs Gateway API v1.6.1 from the experimental channel, so its cluster serves both standard and experimental kinds.

### Attaching a route

A route attaches to a Gateway only if both sides agree:

- The route's `parentRefs` names the Gateway (and its namespace, if different).
- The listener's `allowedRoutes.namespaces.from` allows the route's namespace. The default is `Same`, so a route in another namespace is refused unless the listener says `All` or `Selector`. With `Selector`, the route's namespace must carry the selected labels.
- If both the listener and the route set host names, at least one must intersect; a route that sets no `hostnames` matches any listener host name.

A refused route reports it in `status.parents[].conditions`, with `Accepted=False` and a reason such as `NotAllowedByListeners` or `NoMatchingListenerHostname`. Route attachment across namespaces needs no `ReferenceGrant`: the listener's `allowedRoutes` is the consent. A `ListenerSet` attaches the same way, through the Gateway's `allowedListeners`, which allows none by default. Other cross-namespace references need a grant.

### Routing rules and filters

An `HTTPRoute` rule has `matches` (path, headers, query parameters, method), optional `filters` and `backendRefs`. The filters to know for Gateway API tasks:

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

`ReferenceGrant` moved to `v1` in Gateway API v1.5; older installations serve it only as `v1beta1`. Check what the cluster serves with `kubectl api-resources --api-group=gateway.networking.k8s.io` before you write the manifest. Without a grant, the route is still accepted, but its `ResolvedRefs` condition is `False` with reason `RefNotPermitted`, and the `HTTPRoute` API says that requests which would have been routed to an invalid backend must receive HTTP 500.

### Status triage

Read status before you read logs. Each object reports what its controller made of it:

| Object | Condition | Look for |
|---|---|---|
| `GatewayClass` | `Accepted` | `Unknown` with reason `Pending` ("Waiting for controller", the CRD's default status): no controller claims this `controllerName`. `False`: a controller looked at the class and rejected it |
| `Gateway` | `Accepted`, `Programmed` | Both `Unknown`/`Pending`: no controller has processed it, often because its class is unclaimed. `Programmed=False` with `AddressNotAssigned`: the controller could not assign the Gateway an address |
| `Gateway` listeners | `attachedRoutes`, per-listener conditions | `0` attached routes while you expect one |
| Route, per parent | `Accepted` | `NotAllowedByListeners`, `NoMatchingListenerHostname`, `NoMatchingParent` |
| Route, per parent | `ResolvedRefs` | `RefNotPermitted` (no grant), `BackendNotFound` (no such Service), `InvalidKind` |

```bash
kubectl get gatewayclass,gateway -A
kubectl get httproute <name> -o jsonpath='{range .status.parents[*].conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'
```

In the lab the `Gateway` gets its address from a `CiliumLoadBalancerIPPool`, Envoy Gateway's proxy Service is a `LoadBalancer`, and requests go to that address with a `Host` header. The controller is illustrative; Cilium and Istio implement the same Gateway API, and the exam's allowed documentation covers both.

---

## Version Snapshot

> **Landscape snapshot — as of 2026-12, checked 2026-12-21. These projects release often; verify against each project's release page and compatibility list before relying on specifics.**
>
> | Component | Version in the lab | Note |
> |---|---|---|
> | Kubernetes, kube-proxy | 1.37.0 (kind node image) <!-- exam-version-literal: example 1.37 --> | From `docs/pins/kubernetes.yaml`; kube-proxy runs the node image's version. |
> | Cilium | 1.20.6 <!-- exam-version-literal: example 1.20 --> | Its compatibility list names Kubernetes 1.33 to 1.36 as e2e tested; the lab runs it on a 1.37 node image, which shows this lab working, not upstream support. <!-- exam-version-literal: example 1.33 1.36 1.37 --> |
> | CoreDNS | 1.14.6 | The version in the kind node image's cluster; the lab reuses this image for its stub DNS server. |
> | Envoy Gateway | 1.10.1 | Its compatibility matrix lists Kubernetes 1.34 to 1.37 and Gateway API v1.6.1 for the 1.10 release. <!-- exam-version-literal: example 1.34 1.37 --> |
> | Gateway API CRDs | 1.6.1, experimental channel | Installed by the Envoy Gateway chart. |
> | kind / node image | 0.33.0 / Kubernetes 1.37.0 <!-- exam-version-literal: example 1.37 --> | From `docs/pins/kubernetes.yaml`. |
> | Lab images | `agnhost` 2.68.0, `netshoot` v0.17 | Illustrative tooling. |

---

## Did You Know?

- **Cilium translates ClusterIP traffic even when you leave kube-proxy in place.** With `kubeProxyReplacement=false`, its agent still load-balances ClusterIP traffic from Pods, per packet, in eBPF. In the lab, kube-proxy's `KUBE-SVC-*` counters stayed at zero for six requests from a Pod and counted five requests from the node.
- **kube-proxy cleans up after its other modes.** In the lab, switching kube-proxy to `nftables` and restarting it left no `KUBE-SVC-*` chain in iptables, because kube-proxy removes the other modes' rules when it starts.
- **One healthy DNS answer proves one replica.** CoreDNS replicas reload independently. In the lab's first trial run, `dig` already returned the new answer while only one of the two replicas had logged `Reloading complete`.
- **The health check node port is a plain HTTP endpoint you can curl.** In the lab, Cilium answered `{"service":{"namespace":"net-lab","name":"solo"},"localEndpoints":1}` with 200 on the node that runs the backend, and the same body with `"localEndpoints":0` and 503 on the other node.

---

## Common Mistakes

| Mistake | Why it happens | Fix |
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

kube-proxy reads its configuration file when it starts, so nothing changes until its Pods restart: `kubectl -n kube-system rollout restart daemonset/kube-proxy`. Prove the switch three ways: the log line `Using nftables Proxier`, the `ip kube-proxy` table in `nft list tables` with the Service's address in its `service-ips` map, and the old `KUBE-SVC-*` chains gone from iptables, because kube-proxy removes the other modes' rules at start. Then confirm the Service still answers. On a real exam node, also check the kernel, since the nftables mode needs 5.13 or later.

</details>

<details>
<summary>3. You enabled Cilium's replacement with <code>kubeProxyReplacement=true</code> and deleted kube-proxy, but left out <code>k8sServiceHost</code>. The new agent Pods do not become ready. Why?</summary>

Without kube-proxy, nothing translates the `kubernetes` Service's ClusterIP until Cilium's own service handling is running, and Cilium needs the API server to start. The agent would reach the API server through an address only it can translate. Setting `k8sServiceHost` and `k8sServicePort` to the API server's real address and port breaks that circle; the Cilium kube-proxy-free guide sets both for this reason, and the Helm reference also offers `k8sServiceHost=auto`, which looks the address up in the `cluster-info` ConfigMap.

</details>

<details>
<summary>4. A <code>LoadBalancer</code> Service uses <code>externalTrafficPolicy: Local</code> and has one backend Pod. The cloud load balancer marks one of three nodes healthy. A developer wants all three healthy "for redundancy" and proposes switching to <code>Cluster</code>. What does each choice cost?</summary>

With `Local`, only nodes with a local endpoint answer 200 on the `healthCheckNodePort`, so the load balancer sends traffic only to the node that can serve it, and the backend sees the client's real address because no node forwards and rewrites it. With `Cluster`, every node accepts the traffic and forwards it to the one backend, so all nodes look healthy, but the extra hop rewrites the source to an address of the forwarding node in Cilium's default SNAT mode (in the lab, one from that node's Pod range, not its node address). Redundancy comes from more replicas spread across nodes, not from the policy. If the source address must survive cross-node forwarding, Cilium's DSR mode is the other option, with its routing requirements.

</details>

<details>
<summary>5. After adding a <code>hosts</code> entry to the Corefile, <code>dig legacy.lab.internal</code> answers correctly twice in a row, but an application on another Pod still cannot resolve the name a minute later. What is the likely cause, and what proves it?</summary>

The two CoreDNS replicas reload independently: one has the new Corefile, the other does not yet, because the kubelet updates each Pod's copy of the ConfigMap on its own schedule and `reload` checks every 30 seconds with jitter. The two `dig` queries happened to reach the updated replica. Prove it from every replica's log (`Reloading complete` once per Pod), or query each CoreDNS Pod's IP with `dig @<pod-ip>`. Wait for all replicas before you call the change done.

</details>

<details>
<summary>6. You applied a Corefile edit and DNS still works, but one CoreDNS Pod logs <code>Corefile changed but reload failed: ... Unknown directive</code>. Nothing is broken. Should you leave it until later?</summary>

No. `reload` kept the old configuration, so DNS works now, but the ConfigMap holds a file that does not parse. The next CoreDNS Pod that starts, after a node drain, a rollout or an eviction, reads that file and exits, so DNS capacity drops one replica at a time. Restore the previous Corefile now, wait for every replica to log `Reloading complete`, and validate the intended edit in a throwaway Pod running the cluster's CoreDNS image before you apply it again.

</details>

<details>
<summary>7. A Deployment's Pods show <code>1/1</code> containers ready and <code>Running</code>, but the Service has no ready endpoints and <code>kubectl get pod -o wide</code> shows <code>0/1</code> under <code>READINESS GATES</code>. What is happening, and who should fix it?</summary>

The Pods declare a readiness gate whose condition is missing or `False`. A Pod is `Ready` only when its containers are ready and every gate condition is `True`, so the endpoints stay `serving=false` and `ready=false`, and the Pod conditions show `ContainersReady=True` with `Ready=False`. The condition is set by the controller the gate was made for, such as a load-balancer controller registering the Pod. Find out why that controller has not set it; patching the condition by hand, as the lab does with the `status` subresource, is only appropriate when you are that controller.

</details>

<details>
<summary>8. An <code>HTTPRoute</code> in namespace <code>net-lab</code> sends <code>/shop</code> to Service <code>catalog</code> in namespace <code>shop</code>. The route shows <code>Accepted=True</code>, yet <code>/shop</code> requests through the Gateway return 500 while <code>/</code> works. What is the fix, and where does it go?</summary>

The route attached, but its cross-namespace backend reference is not permitted: `ResolvedRefs` is `False` with reason `RefNotPermitted`, and the data plane answers that backend's requests with 500. Create a `ReferenceGrant` in the `shop` namespace, from `HTTPRoute` in `net-lab` to `Service` (optionally named `catalog`). The grant lives with the target because the target's owner decides who may reference it. Check which API version the cluster serves first: `v1` since Gateway API v1.5, `v1beta1` before.

</details>

<details>
<summary>9. A Service has <code>internalTrafficPolicy: Local</code> and two backends, both on node A. Pods on node A reach it; Pods on node B time out, although <code>kubectl get endpointslices</code> lists both endpoints as ready. A colleague suggests <code>trafficDistribution: PreferSameNode</code> instead. Explain the timeouts and compare the two settings.</summary>

`internalTrafficPolicy: Local` sends in-cluster traffic only to ready endpoints on the client's own node, and when that node has none, kube-proxy drops it: node B has no endpoint, so its Pods time out while the endpoints themselves are healthy. `trafficDistribution: PreferSameNode` is a preference instead of a rule: node A's Pods still get their local endpoints, and node B's Pods fall back to the same zone and then to the whole cluster. Use `Local` only when a node-local backend is guaranteed, such as a DaemonSet; otherwise prefer the distribution setting or spread the replicas. If both are set, the `Local` policy wins for internal traffic.

</details>

---

## Hands-On Exercise

This exercise follows the module on a disposable two-node kind cluster: find who translates a Service with Cilium and kube-proxy side by side, switch kube-proxy to nftables, replace kube-proxy with Cilium, customize and roll back CoreDNS, drive EndpointSlice conditions, and route through a Gateway. Each task states the result that the repository's lab harness checks when it runs every block of this exercise on a hosted Linux runner, with kind v0.33.0, the pinned Kubernetes 1.37.0 node image and the runner's Helm (3.22.1 when this page was written). Record what your cluster shows; when it differs, the difference is the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

You need Docker with a running daemon (every `kind` command selects kind's Docker provider, and node-level steps run inside the kind node containers with `docker exec`), kind v0.33.0, a `kubectl` client from 1.36 to 1.38 (inside the one-minor skew of the 1.37 node image), Helm 3.22 or later or Helm 4, and network access to the Helm repositories and container registries. Use one Bash session for the whole exercise. Task 3 also runs a short-lived `nicolaka/netshoot` container on kind's `kind` Docker network, as a client outside the cluster. Give Docker at least 4 CPUs and 8 GB of memory. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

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

Continue only when the block printed the `SVCLAB_DIR=...`, `SVCLAB_CLUSTER=...` and `SVCLAB_DOCKER_ID=...` lines, `namespace/net-lab created`, a server version of `v1.37.0`, and two nodes, `<cluster name>-control-plane` in `zone-a` and `<cluster name>-worker` in `zone-b`, both `NotReady`. NotReady is expected: there is no network plugin yet. The node check expects exactly those two node names; if it fails, the cluster is still this run's and the Cleanup block below removes it. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run directory with `rm -f "$SVCLAB_DIR/files/kind.yaml"; rmdir "$SVCLAB_DIR/files"; kept_id=$(<"$SVCLAB_DIR/docker-id"); rm -f "$SVCLAB_DIR/docker-id" && rmdir "$SVCLAB_DIR" && unset SVCLAB_DIR SVCLAB_CLUSTER SVCLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$SVCLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$SVCLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. **Lesson advice.** Do not assume that a failed `kind create cluster` removed what it started; check for the cluster before you clean up. If `kind get clusters` itself fails, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed and you know that this Setup run created the cluster, run `SVCLAB_CREATED=true` and then the Cleanup block below. If you cannot establish that this run created the cluster, leave it alone. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$SVCLAB_DIR/kubeconfig" "$SVCLAB_DIR/files/kind.yaml"; rmdir "$SVCLAB_DIR/files"; kept_id=$(<"$SVCLAB_DIR/docker-id"); rm -f "$SVCLAB_DIR/docker-id" && rmdir "$SVCLAB_DIR" && unset SVCLAB_DIR SVCLAB_CLUSTER SVCLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$SVCLAB_DIR/docker-id"; false; }`.

`svclab` and `svclab_helm` refuse to run when `SVCLAB_DIR` or `SVCLAB_CLUSTER` is unset, so a new terminal cannot fall back to another cluster: Bash names the missing variable, prints `run the Setup block first`, and runs nothing. A `-n kube-system` on a `svclab` command overrides its default namespace but never its kubeconfig or context.

### Task 1: Find Who Translates a Service

Install Cilium with its defaults, which leave kube-proxy in charge of Service translation on paper, then create a two-replica `web` Service spread over both nodes and a `client` Pod on the worker.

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
```

Expected results: kube-proxy's configuration says `mode: iptables`. Helm prints `STATUS: deployed`, the rollout completes and both nodes report `condition met`. One `web` Pod runs on each node, `client` runs on the worker, and the block prints the Service's ClusterIP and the name of the worker's Cilium agent. It also defines `svclab_lb`, which later steps use to read the map that the worker's data path forwards from.

Now send six requests from the Pod to the ClusterIP, and read what kube-proxy and the node's connection tracking recorded.

```bash
for svclab_try in $(seq 1 30); do
  [[ $(docker exec "${SVCLAB_WORKER:?run the Setup block first}" iptables-save -t nat | grep -c 'net-lab/web.*--to-destination') -eq 2 && $(svclab_lb web | wc -l) -eq 2 ]] && break
  sleep 1
done
svclab_chain=$(docker exec "${SVCLAB_WORKER:?run the Setup block first}" iptables-save -t nat |
  awk '/^-A KUBE-SERVICES/ && /net-lab\/web/ {for (i = 1; i <= NF; i++) if ($i == "-j") print $(i + 1)}' | head -n 1) &&
  echo "kube-proxy chain for net-lab/web: $svclab_chain"
docker exec "$SVCLAB_WORKER" iptables-save -t nat | grep -F 'net-lab/web'
svclab_ok=0; for svclab_try in 1 2 3 4 5 6; do svclab exec client -- curl -s --max-time 5 "http://$SVCLAB_SVC/hostname" && svclab_ok=$((svclab_ok + 1)); echo; done; echo "answered from the Pod: $svclab_ok of 6"
docker exec "$SVCLAB_WORKER" iptables -t nat -L "$svclab_chain" -n -v -x
docker exec "$SVCLAB_WORKER" conntrack -L -p tcp -d "$SVCLAB_SVC"
svclab -n kube-system exec "$SVCLAB_AGENT" -c cilium-agent -- cilium-dbg status --verbose | sed -n '/^KubeProxyReplacement Details:/,/^  Annotations:/p'
svclab -n kube-system exec "$SVCLAB_AGENT" -c cilium-agent -- cilium-dbg service list
svclab -n kube-system exec "$SVCLAB_AGENT" -c cilium-agent -- cilium-dbg bpf ct list global | grep -F -- "-> $SVCLAB_SVC:80" | head -n 3
```

Expected results (the loop first waits up to about 30 seconds until kube-proxy's rules and Cilium's map both hold the two backends, because a finished rollout does not mean that either proxy has caught up):

- kube-proxy's rules for `net-lab/web` are present: a `KUBE-SERVICES` rule for the ClusterIP that jumps to a `KUBE-SVC-*` chain, a random-probability rule for each endpoint but the last, which takes the remaining traffic, and a `DNAT --to-destination` per endpoint.
- `answered from the Pod: 6 of 6`, usually with both `web` Pod names among the answers (the choice is random).
- Every rule in the `KUBE-SVC-*` chain still counts `0` packets, and `conntrack` reports `0 flow entries have been shown`.
- The agent's `KubeProxyReplacement Details` say `Status: False` and `Socket LB: Disabled`, and under `Services` only `ClusterIP: Enabled`. `cilium-dbg service list` has a `ClusterIP` frontend for `web` with both backends, and Cilium's own connection-tracking table has `TCP SVC` entries from `client`'s address to the ClusterIP.

Before you read on, predict: if the requests come from the worker node itself instead of from a Pod, which counters move?

```bash
svclab_ok=0; for svclab_try in 1 2 3 4 5; do docker exec "${SVCLAB_WORKER:?run the Setup block first}" curl -s --max-time 5 "http://$SVCLAB_SVC/hostname" && svclab_ok=$((svclab_ok + 1)); echo; done; echo "answered from the node: $svclab_ok of 5"
docker exec "$SVCLAB_WORKER" iptables -t nat -L "$svclab_chain" -n -v -x
docker exec "$SVCLAB_WORKER" conntrack -L -p tcp -d "$SVCLAB_SVC"
```

Expected results: `answered from the node: 5 of 5`. The `KUBE-SVC-*` chain's endpoint rules now count 5 packets between them, one per new connection. The chain's `KUBE-MARK-MASQ` rule counts 5 too: the node's own address is outside the cluster's Pod range (`! -s 10.244.0.0/16`), so kube-proxy marks those connections for source NAT. `conntrack` shows 5 entries whose original destination is the ClusterIP and whose reply source is a `web` Pod's address.

<details>
<summary>Solution notes for Task 1</summary>

The Pod's traffic was translated by Cilium, per packet, as it left the Pod: the `ClusterIP: Enabled` line is the Cilium documentation's "per-packet in-cluster load-balancing of ClusterIP" for `kubeProxyReplacement=false`. Netfilter saw only Pod-to-Pod packets, so kube-proxy's chain did not match and conntrack had no entry with the ClusterIP. The node's own `curl` has no Cilium-managed interface in front of it, so its connections went through kube-proxy's chain, which counts the first packet of each connection, and conntrack recorded the translation. This is Module 1.1's open question answered: the empty conntrack result there was a Pod's request, translated by Cilium. On the exam, run the same reads on the node over SSH.

</details>

### Task 2: Switch kube-proxy to nftables Mode

Change kube-proxy's mode in its ConfigMap, restart it, and read the result in the kernel.

```bash
docker exec "${SVCLAB_WORKER:?run the Setup block first}" uname -r
svclab -n kube-system get configmap kube-proxy -o yaml | sed 's/^    mode: iptables$/    mode: nftables/' | svclab -n kube-system replace -f -
svclab -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep -E '^mode:'
svclab -n kube-system rollout restart daemonset/kube-proxy
svclab -n kube-system rollout status daemonset/kube-proxy --timeout=180s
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
docker exec "$SVCLAB_WORKER" iptables-save -t nat | awk '/^:KUBE-SVC-/ {n++} END {print "KUBE-SVC chains left in iptables:", n + 0}'
svclab_ok=0; for svclab_try in 1 2 3; do docker exec "$SVCLAB_WORKER" curl -s --max-time 5 "http://$SVCLAB_SVC/hostname" && svclab_ok=$((svclab_ok + 1)); echo; done; echo "answered from the node: $svclab_ok of 3"
```

Expected results: the node's kernel release first, which must be 5.13 or later for the nftables mode (kind nodes share the host's kernel); then `configmap/kube-proxy replaced` and `mode: nftables`. The rollout completes. The DaemonSet can report itself rolled out before kube-proxy has written its rules, so the loop waits up to a minute on each node until the Service is in the `ip kube-proxy` table's map, and a few seconds more, because in one hosted run the `ip6` table appeared a moment after the `ip` one. Each node then lists `table ip kube-proxy` and, on the hosted runner, `table ip6 kube-proxy` too. Each kube-proxy Pod logs `"Using nftables Proxier"`, and the worker's `service-ips` map has an element for the ClusterIP, `<cluster-ip> . tcp . 80 : goto service-...-net-lab/web/tcp/`. `KUBE-SVC chains left in iptables: 0`, and the node's requests still succeed, `3 of 3`.

<details>
<summary>Solution notes for Task 2</summary>

The ConfigMap edit alone changed nothing in the kernel; the restart did. In a trial run of this lab, neither kube-proxy Pod had restarted two minutes after the edit. kube-proxy removed its own iptables chains at start because it was now running a mode that does not use them, so you never see both modes' rules on one node. On an exam node you edit the ConfigMap with `kubectl -n kube-system edit configmap kube-proxy` instead of `sed`; the restart and the three proofs are the same.

</details>

### Task 3: Replace kube-proxy with Cilium

Remove kube-proxy, delete its tables on every node, and turn on Cilium's replacement with the API server's real address. Turn on topology hints for Task 5 in the same change.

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
SVCLAB_AGENT=$(svclab -n kube-system get pods -l k8s-app=cilium --field-selector spec.nodeName="$SVCLAB_WORKER" -o jsonpath='{.items[0].metadata.name}') &&
  echo "worker agent: $SVCLAB_AGENT"
svclab -n kube-system exec "$SVCLAB_AGENT" -c cilium-agent -- cilium-dbg status --verbose | sed -n '/^KubeProxyReplacement Details:/,/^  Annotations:/p'
svclab_ok=0; for svclab_try in 1 2 3; do svclab exec client -- curl -s --max-time 5 "http://$SVCLAB_SVC/hostname" && svclab_ok=$((svclab_ok + 1)); echo; done; echo "answered from the Pod: $svclab_ok of 3"
docker exec "$SVCLAB_WORKER" conntrack -D -p tcp -d "$SVCLAB_SVC" || echo "no earlier entries to delete"
svclab_ok=0; for svclab_try in 1 2 3; do docker exec "$SVCLAB_WORKER" curl -s --max-time 5 "http://$SVCLAB_SVC/hostname" && svclab_ok=$((svclab_ok + 1)); echo; done; echo "answered from the node: $svclab_ok of 3"
docker exec "$SVCLAB_WORKER" conntrack -L -p tcp -d "$SVCLAB_SVC"
docker exec "$SVCLAB_WORKER" nft list tables
```

Expected results: both `delete` commands report the object `deleted from kube-system namespace`, and each node reports `deleted table ip kube-proxy` (and `ip6` where that table exists). Helm reports `Release "cilium" has been upgraded`, and both rollouts complete. The agent now reports `Status: True`, `Socket LB: Enabled`, `Mode: SNAT`, and every Service type enabled: `ClusterIP`, `NodePort (Range: 30000-32767)`, `LoadBalancer`, `externalIPs` and `HostPort`. Requests from the Pod succeed, `3 of 3`. Before the node's requests, `conntrack -D` deletes the entries the node's requests in Tasks 1 and 2 left behind (they stay in `TIME_WAIT` for up to two minutes; on a slow machine they may have expired already, and the block says so). The node's requests then succeed, `3 of 3`, and `conntrack` lists `0 flow entries` for the ClusterIP: socket-level load balancing connected those sockets straight to a backend, so no packet addressed to the ClusterIP reached netfilter. `nft list tables` no longer lists a `kube-proxy` table.

Next, give `LoadBalancer` Services addresses with Cilium's LB IPAM, and read the health check node port of a Service with `externalTrafficPolicy: Local` whose only backend runs on the worker.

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
svclab_outside "Local via the worker" "$svclab_wip"
svclab patch service solo -p '{"spec":{"externalTrafficPolicy":"Cluster"}}'
sleep 5
svclab_outside "Cluster via the control plane" "$svclab_cip"
svclab patch service solo -p '{"spec":{"externalTrafficPolicy":"Local"}}'
SVCLAB_HCNP=$(svclab get service solo -o jsonpath='{.spec.healthCheckNodePort}') && echo "solo: health check node port now $SVCLAB_HCNP"
svclab patch service web -p '{"spec":{"sessionAffinity":"ClientIP"}}'
sleep 5
for svclab_try in $(seq 1 12); do svclab exec client -- curl -s --max-time 5 "http://$SVCLAB_SVC/hostname"; echo; done | sort | uniq -c
svclab patch service web -p '{"spec":{"sessionAffinity":"None"}}'
```

Expected results: the pool, `solo` and its Service are created, and the Service gets an address from `10.250.0.10` to `10.250.0.20` and a health check node port. The control-plane node answers `503 {"service":{"namespace":"net-lab","name":"solo"},"localEndpoints":0}` and the worker answers `200 {"service":{"namespace":"net-lab","name":"solo"},"localEndpoints":1}`. The request from `client` to the load-balancer address returns the `solo` Pod's name. Both checks retry for a short time, because each agent opens the health check port and programs the address a moment after the Service has them. `svclab_outside` runs a throwaway container on kind's Docker network (the block reads its name from the worker; it is `kind` unless you changed it), which is outside the cluster, and calls `solo`'s NodePort; a call that gets no answer fails the step. Through the worker under `Local`, `solo` sees the container's own address: `Local via the worker: source kept`. Under `Cluster`, through the control-plane node, which has no `solo` Pod, that node forwards the request with a source address of its own, not the container's: `Cluster via the control plane: source rewritten`. In the hosted run, that address came from the control-plane node's Pod range, not its node address. The two calls differ in both policy and receiving node: the address survives because the receiving node runs the backend and forwards nothing, which `Local` guarantees for external traffic, and it is rewritten by the forwarding hop. The patch then restores `Local`. Switching the policy away from `Local` releases the health check node port, and switching back allocates one again, so the block reads it anew. With `sessionAffinity: ClientIP` on `web`, all 12 requests from `client` reach the same `web` Pod (`12 web-...`); the last patch turns affinity off again.

<details>
<summary>Solution notes for Task 3</summary>

Without kube-proxy, the agent needed `k8sServiceHost` to reach the API server, because the `kubernetes` Service's ClusterIP needs a translator that is not running yet while the agent starts. The empty conntrack result now has a different cause than in Task 1: socket-level load balancing picked the backend when the socket connected, so the kernel never saw a packet addressed to the ClusterIP. The health check answers are what a cloud load balancer polls for an `externalTrafficPolicy: Local` Service: it would send traffic only to the worker. The pool's addresses exist only inside this cluster; Cilium programs them on the nodes, and making them reachable from outside would need BGP or L2 announcements, which Part 2 covers. The source-address check needs a client outside the cluster: a `curl` from a node or a Pod is load-balanced by Cilium on that same node, before any forwarding. Session affinity on Cilium's replacement also works a little differently from kube-proxy's for in-cluster clients: with socket-level load balancing, the Cilium documentation says the client's network namespace cookie, not its IP address, is the affinity key; for requests from outside the cluster it is the source address.

</details>

### Task 4: Customize and Roll Back CoreDNS

Save the current Corefile, start a second CoreDNS Pod that plays a company DNS server for `corp.example`, and build a new Corefile with a `hosts` entry, a `rewrite` rule and a stub domain. `svclab_dns_wait` waits until every CoreDNS Pod's log contains a line a given number of times, so a change is proved on every replica.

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
awk -v corp="$SVCLAB_CORP" '
  /^ *kubernetes cluster\.local/ && !done {
    print "    hosts {"; print "        192.0.2.10 legacy.lab.internal"; print "        fallthrough"; print "    }"
    print "    rewrite name exact db.lab.internal web.net-lab.svc.cluster.local"; done = 1 }
  { print }
  END { print "corp.example:53 {"; print "    errors"; print "    cache 30"; print "    forward . " corp; print "}" }
' "$SVCLAB_DIR/files/Corefile.orig" > "$SVCLAB_DIR/files/Corefile.new"
diff "$SVCLAB_DIR/files/Corefile.orig" "$SVCLAB_DIR/files/Corefile.new" || true
svclab_dns_wait() {  # usage: svclab_dns_wait <log text> <count>
  local svclab_p svclab_all svclab_try
  for svclab_try in $(seq 1 60); do
    svclab_all=yes
    for svclab_p in $(svclab -n kube-system get pods -l k8s-app=kube-dns -o name); do
      (( $(svclab -n kube-system logs "$svclab_p" | grep -c -F -- "$1") >= $2 )) || svclab_all=no
    done
    [[ $svclab_all == yes ]] && break
    sleep 3
  done
  for svclab_p in $(svclab -n kube-system get pods -l k8s-app=kube-dns -o name); do
    echo "$svclab_p: $(svclab -n kube-system logs "$svclab_p" | grep -c -F -- "$1") x $1"
  done
  [[ $svclab_all == yes ]]
}
```

Expected results: `saved 23 lines` and the CoreDNS image, `registry.k8s.io/coredns/coredns:v1.14.6` on the pinned node image. The `corp-dns` objects are created and its Pod is Ready, and `corp-dns answers app.corp.example: 10.99.0.42`. The `diff` shows the five new lines before the `kubernetes` plugin and the new `corp.example:53` block at the end. The first direct query can fail with `host unreachable` while the new Service is being programmed; the loop retries for up to 30 seconds.

Apply the new Corefile, wait for every replica, and test the three names.

```bash
svclab -n kube-system create configmap coredns --from-file=Corefile="${SVCLAB_DIR:?run the Setup block first}/files/Corefile.new" --dry-run=client -o yaml |
  svclab -n kube-system apply -f -
svclab_dns_wait 'Reloading complete' 1
for svclab_ip in $(svclab -n kube-system get pods -l k8s-app=kube-dns -o jsonpath='{.items[*].status.podIP}'); do
  for svclab_try in $(seq 1 20); do
    svclab_r=$(svclab exec client -- dig +noall +comments +answer +time=2 +tries=1 @"$svclab_ip" db.lab.internal)
    svclab_a=$(awk '$4 == "A" {print $5}' <<<"$svclab_r")
    echo "CoreDNS $svclab_ip, try $svclab_try: db.lab.internal $(sed -n 's/.*status: \([A-Z]*\),.*/\1/p' <<<"$svclab_r") ${svclab_a:-no address}"
    [[ $svclab_a == "$SVCLAB_SVC" ]] && break
    sleep 2
  done
done
svclab exec client -- dig +short legacy.lab.internal
svclab exec client -- dig +noall +answer db.lab.internal
svclab exec client -- dig +short app.corp.example
```

Expected results: `configmap/coredns configured`, after a warning that the ConfigMap lacks the `last-applied-configuration` annotation, which `apply` adds. Within about two minutes each CoreDNS Pod reports `1 x Reloading complete`. The loop then asks each replica directly for `db.lab.internal`, up to 20 times, until it answers `NOERROR` with the `web` ClusterIP. A loaded configuration does not mean that every name answers: a reload starts the plugins again, and the CoreDNS documentation says that the starting `kubernetes` plugin delays serving for up to 5 seconds by default while it synchronizes with the API server, and that records it has not synchronized get `SERVFAIL`. Then `legacy.lab.internal` answers `192.0.2.10`, `db.lab.internal` answers with a record for `db.lab.internal.` (not the Service's name) holding the `web` ClusterIP, and `app.corp.example` answers `10.99.0.42` through the stub domain.

Now break the Corefile with a misspelled plugin name, and predict before you run it: will DNS stop answering?

```bash
awk '{ print } /^    cache 30$/ { print "    hostz" }' "${SVCLAB_DIR:?run the Setup block first}/files/Corefile.new" > "$SVCLAB_DIR/files/Corefile.broken"
diff "$SVCLAB_DIR/files/Corefile.new" "$SVCLAB_DIR/files/Corefile.broken" || true
svclab -n kube-system create configmap coredns --from-file=Corefile="$SVCLAB_DIR/files/Corefile.broken" --dry-run=client -o yaml |
  svclab -n kube-system apply -f -
svclab_dns_wait 'Corefile changed but reload failed' 1
svclab -n kube-system logs -l k8s-app=kube-dns --tail=-1 --prefix | grep -F 'reload failed'
svclab exec client -- dig +short legacy.lab.internal
svclab -n kube-system get pods -l k8s-app=kube-dns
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

Expected results: the `diff` shows the one added `hostz` line inside the `corp.example` block. After the apply, each CoreDNS Pod logs `[ERROR] plugin/reload: Corefile changed but reload failed: ... Unknown directive 'hostz'`, yet `legacy.lab.internal` still answers `192.0.2.10` and both CoreDNS Pods are `Running` with no restarts. The throwaway `corefile-check` Pod, which starts CoreDNS with the same file, ends in `Failed`, and its log names the problem: `/etc/coredns/Corefile:32 - Error during parsing: Unknown directive 'hostz'`.

Roll back to the saved Corefile, and prove it on every replica and after a restart.

```bash
svclab -n kube-system create configmap coredns --from-file=Corefile="${SVCLAB_DIR:?run the Setup block first}/files/Corefile.orig" --dry-run=client -o yaml |
  svclab -n kube-system apply -f -
svclab_dns_wait 'Reloading complete' 2
echo "legacy.lab.internal: '$(svclab exec client -- dig +short legacy.lab.internal)'"
svclab -n kube-system rollout restart deployment/coredns
svclab -n kube-system rollout status deployment/coredns --timeout=180s
svclab exec client -- dig +short web.net-lab.svc.cluster.local
svclab delete pod corefile-check
svclab delete configmap corefile-check
```

Expected results: each CoreDNS Pod reports `2 x Reloading complete`, `legacy.lab.internal: ''` because the `hosts` entry is gone, the restarted CoreDNS Deployment rolls out, the `web` Service's name resolves to its ClusterIP, and the check objects are deleted.

<details>
<summary>Solution notes for Task 4</summary>

`dig` showed `db.lab.internal.` in the answer because an `exact` rewrite maps the answer back to the asked name: CoreDNS rewrote the query to the Service's name and the answer back. The broken edit is the dangerous kind: every running replica refused it and kept serving, so a query-based check passes, while the ConfigMap holds a file that a new CoreDNS Pod cannot start with. Restarting CoreDNS after the rollback, not after the broken edit, is the safe order. On the exam, `kubectl -n kube-system edit configmap coredns` replaces the `create --dry-run | apply` step; keep the saved copy anyway.

</details>

### Task 5: Drive Endpoint Conditions

Create a Deployment whose Pods have a readiness probe, a readiness gate and a `preStop` sleep, a Service with `trafficDistribution: PreferSameZone`, and a headless Service with `publishNotReadyAddresses: true`. `svclab_slices` prints one line per endpoint with its zone, conditions and hints.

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
svclab exec client -- curl -s --max-time 3 http://avail/hostname || echo "avail: no ready endpoint answered"
```

Expected results: both Pods run, one per node, with `0/1` under `READINESS GATES`, and each reports `ContainersReady=True Ready=False`. For `avail`, both endpoints are `ready=false serving=false terminating=false`. For `avail-peers`, the same Pods are `ready=true serving=false`: `publishNotReadyAddresses` overrides `ready`, not `serving`. DNS for `avail-peers` returns both Pod addresses, while the request to `avail` fails and prints `avail: no ready endpoint answered`.

Now act as the controller the gate waits for: set the condition on both Pods through the `status` subresource, then test traffic distribution from the worker, in `zone-b`.

```bash
for svclab_p in $(svclab get pods -l app=avail -o name); do
  svclab patch "$svclab_p" --subresource=status --type=json \
    -p='[{"op":"add","path":"/status/conditions/-","value":{"type":"lab.kubedojo.io/registered","status":"True","reason":"LabRegistered"}}]'
done
svclab wait --for=condition=Ready pod -l app=avail --timeout=60s
for svclab_try in $(seq 1 10); do [[ $(svclab_slices avail | grep -c 'ready=true serving=true terminating=false forZones=zone-') -eq 2 ]] && break; sleep 2; done; svclab_slices avail
SVCLAB_LOCAL=$(svclab get pods -l app=avail --field-selector spec.nodeName="${SVCLAB_WORKER:?run the Setup block first}" -o jsonpath='{.items[0].metadata.name}') &&
  echo "avail Pod in zone-b: $SVCLAB_LOCAL"
svclab_ip=$(svclab get pod "$SVCLAB_LOCAL" -o jsonpath='{.status.podIP}')
for svclab_try in $(seq 1 15); do [[ $(svclab_lb avail) == "(1) $svclab_ip" ]] && break; sleep 2; done
for svclab_try in 1 2 3 4 5 6 7 8; do svclab exec client -- curl -s --max-time 3 http://avail/hostname; echo; done | sort | uniq -c
svclab_map=$(svclab_lb avail); echo "worker's map for avail: ${svclab_map:-empty}"
[[ $svclab_map == "(1) $svclab_ip" ]] || { echo "the worker's map does not hold only the zone-b Pod ($svclab_ip)" >&2; false; }
svclab patch service avail -p '{"spec":{"trafficDistribution":"PreferSameNode"}}'
for svclab_try in $(seq 1 10); do [[ $(svclab_slices avail | grep -c "forNodes=$SVCLAB_CLUSTER-") -eq 2 ]] && break; sleep 2; done; svclab_slices avail
```

Expected results: both Pods report `pod/<name> patched` and become Ready. Both `avail` endpoints are now `ready=true serving=true terminating=false`, each with `forZones` naming its own zone. All 8 requests from `client`, on the worker, reach the zone-b Pod, and the worker's map for `avail` holds one backend, `(1)` with that Pod's address. The step waits up to about 30 seconds for that map before it sends the requests, because an updated object is not yet an updated data path: each Cilium agent collects Service and EndpointSlice changes, by default for up to half a second, before it writes its map, so a request sent right after the hints appear can still cross zones. After the patch to `PreferSameNode`, each endpoint also carries `forNodes` with its own node's name. The EndpointSlice controller writes hints asynchronously, so the two loops that read the EndpointSlice each wait up to 20 seconds for them before printing.

Finally, delete the zone-b Pod, and read the endpoints during its 20-second `preStop` sleep.

```bash
SVCLAB_REMOTE=$(svclab get pods -l app=avail --field-selector spec.nodeName="${SVCLAB_CP:?run the Setup block first}" -o jsonpath='{.items[0].metadata.name}') &&
  echo "avail Pod in zone-a: $SVCLAB_REMOTE"
svclab delete pod "${SVCLAB_LOCAL:?run the previous block first}" --wait=false
svclab_ip=$(svclab get pod "$SVCLAB_REMOTE" -o jsonpath='{.status.podIP}')
for svclab_try in $(seq 1 10); do [[ $(svclab_slices avail | wc -l) -eq 3 && $(svclab_lb avail | head -n 1) == "(1) $svclab_ip" ]] && break; sleep 1; done; svclab_slices avail
svclab_seen=$(for svclab_try in 1 2 3 4 5 6; do svclab exec client -- curl -s --max-time 3 http://avail/hostname; echo; done | sort | uniq -c) &&
  printf '%s\n' "$svclab_seen"
svclab get pods -l app=avail -o wide
```

Expected results: three endpoints. The deleted Pod is `ready=false serving=true terminating=true`; the control-plane Pod is `ready=true serving=true terminating=false`; the replacement Pod the Deployment created is `ready=false serving=false`, waiting for its gate. The loop waits, for less than the `preStop` sleep, until all three are listed and the zone-a Pod is first in the worker's map. All 6 requests reach the zone-a Pod the block named first, in the other zone, although the deleted Pod is still running its `preStop` sleep and shows `Terminating`.

<details>
<summary>Solution notes for Task 5</summary>

`serving` follows the Pod's `Ready` condition and `ready` adds "not terminating", so the gate held both at `false` until you set it, and deletion moved only `ready` and `terminating`. The draining Pod stayed `serving=true` during its `preStop` sleep because its readiness probe still passed; proxies stopped choosing it because it was terminating, which is the point of a drain. The zone preference is only a preference: with no ready endpoint left in `zone-b`, Cilium sent the client to `zone-a`. The replacement Pod will wait at `0/1` gates until something sets its condition, as a real readiness-gate controller would.

</details>

### Task 6: Route Through a Gateway

Install Envoy Gateway, which brings the Gateway API CRDs, and create a backend Service in a separate `shop` namespace.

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

Expected results: Helm prints `STATUS: deployed` and the controller becomes Available. The CRDs report `v1.6.1 experimental`, and the API group serves `GatewayClass`, `Gateway`, `HTTPRoute`, `GRPCRoute` and `ReferenceGrant`, among others, all at `gateway.networking.k8s.io/v1`. The namespaces, the `catalog` Deployment and its Service are created, and the rollout completes.

Create the class, a Gateway whose listener only accepts routes from namespaces labelled `gateway-access: "true"`, and a route in `net-lab` that sends `/shop` to `catalog` in the `shop` namespace and everything else to `web`.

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
svclab wait --for=condition=Accepted gatewayclass/lab-eg --timeout=120s
svclab -n gw-infra wait --for=condition=Programmed gateway/lab-gw --timeout=180s
svclab -n gw-infra get gateway lab-gw
svclab_route() {  # usage: svclab_route: print the app route's conditions for its Gateway
  svclab get httproute app -o jsonpath='{range .status.parents[*].conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'
}
for svclab_try in $(seq 1 30); do svclab_route | grep -q '^Accepted=' && break; sleep 2; done; svclab_route
```

Expected results: the class, the Gateway and the route are created. The class reports `condition met` for `Accepted`, and the Gateway for `Programmed`, with an `ADDRESS` from the lab pool. The route's status shows two problems at once: `Accepted=False NotAllowedByListeners`, because `net-lab` does not carry the label the listener selects, and `ResolvedRefs=False RefNotPermitted`, because nothing permits the reference to `shop`.

Fix the attachment, then test both rules.

```bash
svclab label namespace net-lab gateway-access=true
for svclab_try in $(seq 1 30); do svclab_route | grep -q '^Accepted=True' && break; sleep 2; done; svclab_route
SVCLAB_GW=$(svclab -n gw-infra get gateway lab-gw -o jsonpath='{.status.addresses[0].value}') && echo "Gateway address: $SVCLAB_GW"
for svclab_try in $(seq 1 15); do
  svclab_code=$(svclab exec client -- curl -s -o /dev/null -w '%{http_code}' --max-time 5 -H 'Host: app.lab.example' "http://$SVCLAB_GW/hostname") && [[ $svclab_code == 200 ]] && break
  sleep 2
done; echo "/hostname -> $svclab_code"
echo "/shop/hostname -> $(svclab exec client -- curl -s -o /dev/null -w '%{http_code}' --max-time 5 -H 'Host: app.lab.example' "http://$SVCLAB_GW/shop/hostname")"
```

Expected results: `namespace/net-lab labeled`, then `Accepted=True Accepted` while `ResolvedRefs=False RefNotPermitted` remains. The route attached, but its reference to a Service in `shop` is still not permitted. `/hostname -> 200` reaches `web` (the loop waits up to 30 seconds while the proxy receives the route), and `/shop/hostname -> 500`: the data plane answers the forbidden backend's requests with an error.

Grant the reference in the `shop` namespace, and test the filters.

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

Expected results: `referencegrant.gateway.networking.k8s.io/allow-net-lab-routes created`, then `Accepted=True Accepted` and `ResolvedRefs=True ResolvedRefs`, and `/shop/hostname -> 200`. `/shop/hostname` returns a `catalog-...` Pod name: the rewrite turned `/shop/hostname` into `/hostname` before `catalog` saw it. `/shop/header?key=X-Lab-Route` returns `shop`, the header the filter added. `/hostname` still returns a `web-...` Pod name, and a request for `other.lab.example` gets `404`, because no route claims that host name.

<details>
<summary>Solution notes for Task 6</summary>

Two different consents were missing, and the status said which. The listener's `allowedRoutes` decides whether a route may attach (`Accepted`); a `ReferenceGrant` in the target namespace decides whether a route may use a Service there (`ResolvedRefs`). Neither problem shows up in the controller's Pod health, which was green throughout. On the exam the controller and the class name differ, so read `kubectl get gatewayclass` first; the objects, conditions and reasons are the ones you used here.

</details>

### Prediction and Transfer Cards

Use these cards to practise the troubleshooting outcome on cases the tasks did not run. Decide what you would expect, and the next command, before you open each answer.

**Card A.** On a cluster like Task 3's, someone sets `externalTrafficPolicy: Local` on the `web` Service from Task 1, which has one backend per node, and changes its type to `LoadBalancer`.

<details>
<summary>Check what the health check node port answers</summary>

Both nodes answer 200 with `"localEndpoints":1`, because each node runs one `web` Pod. Scale the Deployment to one replica and the node without a Pod switches to 503 with `"localEndpoints":0`. A load balancer polling the port would follow the Pods.

</details>

**Card B.** A teammate adds `hosts { 192.0.2.20 api.lab.internal }` to the main server block, without `fallthrough`, and applies it. Every replica logs `Reloading complete`.

<details>
<summary>Check what happens to Service names</summary>

Service names stop resolving. The `hosts` block lists no zones, so it takes the server block's zone, `.`, which is every name; it runs before the `kubernetes` plugin; and without `fallthrough` it answers an `A` query for a name it does not know with `SERVFAIL` instead of passing it on. Query `web.net-lab.svc.cluster.local` from a Pod: `dig` reports `status: SERVFAIL`. Add `fallthrough` and wait for every replica again.

</details>

### Success Criteria

- [ ] Showed, from kube-proxy's counters, conntrack and the agent, that Cilium translated the Pod's Service traffic and kube-proxy translated the node's, and explained Module 1.1's empty conntrack result.
- [ ] Switched kube-proxy to nftables mode and proved it from its log, its nftables table and the missing iptables chains.
- [ ] Replaced kube-proxy with Cilium, verified the agent's replacement details, read the health check node port of an `externalTrafficPolicy: Local` Service from both nodes, showed, from a client outside the cluster, the source address kept when the receiving node runs the backend (`Local`) and rewritten when a node without one forwards the request (`Cluster`), and pinned a client to one backend with `sessionAffinity`.
- [ ] Added `hosts`, `rewrite` and a stub domain to the Corefile, proved the reload on every replica, caught a broken Corefile in a throwaway Pod, and rolled back.
- [ ] Drove EndpointSlice conditions with a readiness gate, `publishNotReadyAddresses` and a `preStop` drain, and showed `trafficDistribution` hints and their effect.
- [ ] Routed through a Gateway, and fixed a route from its `Accepted` and `ResolvedRefs` conditions.

### Cleanup

Remove only what Setup created: this run's kind cluster, which also removes every object the exercise created inside it, and the run's private directory. The function refuses to run unless this session created the cluster and `SVCLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `SVCLAB_DIR`. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's cache, Helm state, saved files, kubeconfig and directory. It never touches another kind cluster, your usual kubeconfig, or your own Helm or `kubectl` caches.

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
    svclab_code svclab_want svclab_a svclab_map
  unset -f svclab svclab_helm svclab_lb svclab_dns_wait svclab_slices svclab_route svclab_outside
}
if ! svclab_cleanup; then
  echo "svclab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected: kind prints `Deleting cluster "ckne-svclab-..."`, then the `Removed kind cluster ...` line. There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If you stopped in the middle of Task 4 with the broken Corefile applied, deleting the cluster is the restore, because that Corefile exists only inside this run's cluster. If Cleanup reports files left in the directory, move those files out, leave `docker-id` in place, and run the Cleanup block again. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports `failed to update kubeconfig`, remove that file and its lock with `rm -f "$SVCLAB_DIR/kubeconfig" "$SVCLAB_DIR/kubeconfig.lock"` and run the Cleanup block again; the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, paste the `SVCLAB_DIR=...`, `SVCLAB_CLUSTER=...` and `SVCLAB_DOCKER_ID=...` lines Setup printed into a new Bash session, in that order (if you no longer have them, `ls -d /tmp/ckne-svclab.*` shows run directories, and each cluster name is `ckne-svclab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `SVCLAB_DOCKER_ID=$(<"$SVCLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; leave any directory without that record alone). If you reconstructed the values, set `SVCLAB_DIR` and `SVCLAB_CLUSTER` before reading the daemon ID. Confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `SVCLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and passes the run's own kubeconfig to `kind delete cluster`, so kind updates that file. **Lesson advice.** Do this only for a run directory and cluster you know this exercise created.

---

## Sources

All sources were checked on 2026-12-21. Lab observations come from hosted runs of this module's lab through the repository's lab harness; the proof, `scripts/labs/proofs/ckne-1.2-kpr-coredns-endpoints-gw.json`, checks the stated results on every run.

- [CNCF CKNE curriculum](https://github.com/cncf/curriculum/blob/main/ckne/README.md) and the [LF CKNE product page](https://training.linuxfoundation.org/certification/certified-kubernetes-network-engineer-ckne/) — the five domains and weights (Service Networking and DNS 25%) and the Domain 2 competencies this module covers.
- [LF Certification Resources Allowed, CKNE section](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed#certified-kubernetes-network-engineer-ckne) — the allowed sites (`kubernetes.io/docs`, `kubernetes.io/blog`, `docs.cilium.io`, `istio.io/latest/docs`, Quick Reference).
- [LF Important Instructions: CKNE](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ckne) — the Kubernetes version of the exam environment (recorded in `docs/pins/kubernetes.yaml`) and the SSH host workflow.
- [Kubernetes: Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/), the same text in the [1.37 documentation](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/) — kube-proxy's `iptables`, `ipvs` and `nftables` modes; `iptables` as the Linux default; the `ipvs` deprecation since 1.35, default-off from 1.40 and removal in 1.43; nftables' kernel 5.13 requirement, its description as the successor to iptables and its `--nodeport-addresses primary` default; `externalTrafficPolicy: Local` health checks; `trafficDistribution` values, the `PreferSameNode` fallback to the zone and then the cluster, and the precedence of a `Local` traffic policy; `sessionAffinity: ClientIP` with its 10800-second default timeout; `internalTrafficPolicy: Local` dropping traffic when the node has no local endpoint. <!-- exam-version-literal: historical 1.35 1.40 1.43 -->
- [kube-proxy reference](https://kubernetes.io/docs/reference/command-line-tools-reference/kube-proxy/) — `--proxy-mode` values and the configuration file. [kube-proxy source, v1.37.0, `cmd/kube-proxy/app/server_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go) — `platformCleanup` removes iptables and ipvs rules when starting in nftables mode, and nftables rules when starting in an iptables-based mode, and all three with `--cleanup`. [Kubernetes Blog: NFTables mode for kube-proxy](https://kubernetes.io/blog/2025/02/28/nftables-kube-proxy/) — in nftables mode, kube-proxy deletes existing iptables or ipvs rules, and the reverse when switching back. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes: Service](https://kubernetes.io/docs/concepts/services-networking/service/) — `externalTrafficPolicy` and `internalTrafficPolicy` as strict policies and `trafficDistribution` as a preference, the NodePort range and `--nodeport-addresses`, `allocateLoadBalancerNodePorts` and `loadBalancerClass`. [Creating an External Load Balancer](https://kubernetes.io/docs/tasks/access-application-cluster/create-external-load-balancer/) — `externalTrafficPolicy: Local` preserves the client source IP. [Service API reference](https://kubernetes.io/docs/reference/kubernetes-api/core/service-v1/) — `healthCheckNodePort` for `LoadBalancer` Services with `externalTrafficPolicy: Local`, and `publishNotReadyAddresses` with its primary use case, a StatefulSet's headless Service for peer discovery.
- [Kubernetes: EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — the `serving`, `terminating` and `ready` conditions, `ready` always `true` with `publishNotReadyAddresses`, and proxies' use of serving and terminating endpoints.
- [Kubernetes: Topology Aware Routing](https://kubernetes.io/docs/concepts/services-networking/topology-aware-routing/) — `trafficDistribution` as the recommended way to enable it, `PreferSameZone` and `PreferSameNode`, hints, and the legacy `topology-mode: Auto` annotation taking precedence over `trafficDistribution`. [Kubernetes: Dual-stack](https://kubernetes.io/docs/concepts/services-networking/dual-stack/) — `ipFamilyPolicy` values.
- [Kubernetes: Pod Lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) — readiness gates, the condition defaulting to `False`, Ready only when containers are ready and all gate conditions are `True`, the `ContainersReady` condition, and the 30-second default grace period.
- [Kubernetes: Container Lifecycle Hooks](https://kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/) — the `sleep` handler run by the kubelet, and the grace period countdown starting before `PreStop`.
- [`kubectl patch` reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/) — the `--subresource` flag for patching `status`.
- [Kubernetes: Customizing DNS Service](https://kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/) — the default Corefile and its plugins, allowing two minutes for a ConfigMap change, and the stub-domain example with `forward`.
- [CoreDNS manual](https://coredns.io/manual/toc/) — the Corefile's plugin order does not determine the chain; `plugin.cfg` does. CoreDNS plugin pages: [`reload`](https://coredns.io/plugins/reload/) (30-second interval, 15-second jitter, an error keeps the old configuration), [`hosts`](https://coredns.io/plugins/hosts/) (inline entries, `fallthrough`), [`rewrite`](https://coredns.io/plugins/rewrite/) (`name` rewrites, answers for `exact` rules always rewritten back, `answer auto` for other match types, and resolvers that reject a mismatched answer), [`forward`](https://coredns.io/plugins/forward/) (`forward FROM TO`; a host name as **TO** is resolved at startup, through the system resolver unless `resolver` is set, a cluster Service name as a possible target, and the example that forwards to `dns.example.local` with a `resolver`), added in the [CoreDNS 1.14.4 release](https://coredns.io/2026/06/09/coredns-1.14.4-release/). [CoreDNS source, v1.14.6, `plugin/reload/reload.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/reload/reload.go) — the `Corefile changed but reload failed` message. [`plugin/kubernetes/README.md`, v1.14.6](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/README.md#startup) — serving delayed for up to 5 seconds while the plugin synchronizes, then `SERVFAIL` for records not yet synchronized.
- [Cilium: Kubernetes Without kube-proxy](https://docs.cilium.io/en/stable/network/kubernetes/kubeproxy-free/) — `kubeProxyReplacement`, its `false` default enabling only per-packet ClusterIP load balancing, `k8sServiceHost` and `k8sServicePort`, removing kube-proxy from a running cluster and its warnings, `cilium-dbg status --verbose` and `cilium-dbg service list`, socket-LB, SNAT and DSR modes and their routing requirements, hybrid mode, `externalTrafficPolicy=Local`, session affinity keyed on the network namespace cookie under socket-LB, and `loadBalancer.serviceTopology`.
- [Cilium Helm reference](https://docs.cilium.io/en/stable/helm-reference/) — `kubeProxyReplacement` (default `"false"`), `k8sServiceHost` (with `auto` for a lookup from the `cluster-info` ConfigMap), `socketLB.enabled`, `loadBalancer.serviceTopology`, `nodePort.enableHealthCheck`.
- [Cilium: LoadBalancer IP Address Management](https://docs.cilium.io/en/stable/network/lb-ipam/) — `CiliumLoadBalancerIPPool` (`cilium.io/v2`), `blocks` with `start` and `stop`, always enabled but dormant until a pool exists, and BGP or L2 announcements for advertising the addresses.
- [Cilium: Gateway API support](https://docs.cilium.io/en/stable/network/servicemesh/gateway-api/gateway-api/) — Cilium's own Gateway API implementation and its prerequisites, and `healthCheckNodePort` set by Kubernetes for `externalTrafficPolicy: Local`.
- [Cilium: Kubernetes Without kube-proxy, v1.20 source](https://github.com/cilium/cilium/blob/v1.20.6/Documentation/network/kubernetes/kubeproxy-free.rst) — the DSR dispatch table: option dispatch with native routing only, Geneve dispatch with native routing or Geneve tunnelling, neither with VXLAN.
- [Cilium source, v1.20.6, `pkg/loadbalancer/config.go`](https://github.com/cilium/cilium/blob/v1.20.6/pkg/loadbalancer/config.go) — `ReflectorWaitTime`, 500 milliseconds by default: how long the agent collects Service and EndpointSlice events before it processes them as one batch. [`pkg/loadbalancer/README.md`](https://github.com/cilium/cilium/blob/v1.20.6/pkg/loadbalancer/README.md) — the batches are committed periodically, and a reconciler then updates the BPF maps.
- [Cilium Kubernetes compatibility, v1.20 docs](https://docs.cilium.io/en/v1.20/network/kubernetes/compatibility/) — the e2e-tested Kubernetes versions for the snapshot. <!-- exam-version-literal: example 1.20 -->
- [Kubernetes Blog: Gateway API v1.5](https://kubernetes.io/blog/2026/04/21/gateway-api-v1-5/) — the release that moved `ReferenceGrant` to `v1`.
- [Kubernetes: Gateway API](https://kubernetes.io/docs/concepts/services-networking/gateway/) — the add-on model, `GatewayClass`, `Gateway`, `HTTPRoute` and `GRPCRoute`.
- [Gateway API v1.6.1 types: `gateway_types.go`](https://github.com/kubernetes-sigs/gateway-api/blob/v1.6.1/apis/v1/gateway_types.go) — `allowedRoutes.namespaces.from` defaulting to `Same`, the default `Unknown`/`Pending` status ("Waiting for controller"), and `AddressNotAssigned`; [`gatewayclass_types.go`](https://github.com/kubernetes-sigs/gateway-api/blob/v1.6.1/apis/v1/gatewayclass_types.go) — the class's default `Unknown`/`Pending` status and `Accepted=False` when a controller rejects it; [`shared_types.go`](https://github.com/kubernetes-sigs/gateway-api/blob/v1.6.1/apis/v1/shared_types.go) — the route reasons `NotAllowedByListeners`, `NoMatchingListenerHostname`, `NoMatchingParent`, `RefNotPermitted`, `BackendNotFound` and `InvalidKind`; [`referencegrant_types.go`](https://github.com/kubernetes-sigs/gateway-api/blob/v1.6.1/apis/v1/referencegrant_types.go) — the grant lives in the target's namespace, and cross-namespace references other than route attachment require one; [`httproute_types.go`](https://github.com/kubernetes-sigs/gateway-api/blob/v1.6.1/apis/v1/httproute_types.go) — HTTP 500 for requests that would have been routed to an invalid backend, and `RequestMirror` ignoring the mirror's responses. [Gateway API v1.5 changelog](https://github.com/kubernetes-sigs/gateway-api/blob/v1.6.1/CHANGELOG/1.5-CHANGELOG.md) — ReferenceGrant promoted to `v1`; [`httproute_types.go` hostnames](https://github.com/kubernetes-sigs/gateway-api/blob/v1.6.1/apis/v1/httproute_types.go) — listener and route host names must intersect; [`gateway_types.go` `allowedListeners`](https://github.com/kubernetes-sigs/gateway-api/blob/v1.6.1/apis/v1/gateway_types.go) — no ListenerSets by default.
- [GEP-1364: Status and Conditions](https://gateway-api.sigs.k8s.io/geps/gep-1364/) — `Accepted` and `Programmed`, and a route whose cross-namespace backend has no ReferenceGrant: `ResolvedRefs` `False` with `RefNotPermitted`, and 500 responses from the data plane.
- [Envoy Gateway quickstart](https://gateway.envoyproxy.io/docs/tasks/quickstart/) — the Helm install that also installs the Gateway API CRDs. [Envoy Gateway compatibility matrix](https://gateway.envoyproxy.io/news/releases/matrix/) — the tested Kubernetes versions and Gateway API version per release.
- [`agnhost` netexec, Kubernetes source](https://github.com/kubernetes/kubernetes/blob/master/test/images/agnhost/netexec/netexec.go) — the `/hostname`, `/readyz`, `/header` and `/clientip` endpoints the lab's backends serve; `/clientip` returns the request's remote address as `ip:port`.
- [`docs/pins/kubernetes.yaml`](https://github.com/kube-dojo/kube-dojo.github.io/blob/main/docs/pins/kubernetes.yaml) — the `kindest/node:v1.37.0` digest the lab pins, recorded there from the kind v0.33.0 release notes.

## Next Module

[Module 2.1: Optimizing LLM Traffic on Kubernetes](/k8s/ckne/part2-advanced-traffic/module-2.1-optimizing-llm-traffic/) opens [Part 2](/k8s/ckne/part2-advanced-traffic/), advanced traffic. It keeps the Gateway API objects from this module and changes what a route points at, so that routing can react to what model servers report.
