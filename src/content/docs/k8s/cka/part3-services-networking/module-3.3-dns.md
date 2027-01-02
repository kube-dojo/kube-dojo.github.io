---
revision_pending: false
title: "Module 3.3: DNS & CoreDNS"
slug: k8s/cka/part3-services-networking/module-3.3-dns
sidebar:
  order: 4
lab:
  id: cka-3.3-dns
  url: https://killercoda.com/kubedojo/scenario/cka-3.3-dns
  duration: "45 min"
  difficulty: intermediate
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` - Critical infrastructure component (Services and Networking)
>
> **Time to Complete**: 45-60 minutes — a planning estimate for reading and the hands-on exercise, excluding cluster creation and first image pulls.
>
> **Prerequisites**: [Module 3.1: Services](../module-3.1-services/), [Module 3.2: Endpoints & EndpointSlices](../module-3.2-endpoints/)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Every Kubernetes statement below was checked against the Kubernetes 1.37 documentation and `v1.37.0` source, CoreDNS `v1.14.6` documentation and source, and kind `v0.33.0`. <!-- exam-version-literal: example 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Resolve** Service and Pod DNS names across namespaces using short names, fully qualified names, search domains, SRV records, headless answers, and ExternalName aliases.
- **Diagnose** DNS failures by comparing application symptoms, Pod `/etc/resolv.conf`, CoreDNS health, CoreDNS logs, and `kube-dns` EndpointSlice readiness.
- **Configure** CoreDNS safely for `hosts` entries, upstream forwarding, cache behavior, reload timing, and rollback.
- **Evaluate** DNS policies for `ClusterFirst`, `Default`, `ClusterFirstWithHostNet`, and `None` when designing Pods.

---

## Why This Module Matters

Hypothetical scenario: your team deploys a new API behind a Kubernetes Service, readiness probes are green, and the Service has ready endpoints, yet the frontend still reports `could not resolve host`. The application team asks for a firewall change because the error looks like a network outage, while the platform team sees healthy Pods and Services.

The fastest way out of that confusion is to separate three questions before changing anything: **did the name resolve**, **did it resolve to the expected IP**, and **can packets reach the backend after resolution succeeds**?

Pods are replaced constantly, and every replacement gets a new IP address. Kubernetes DNS gives Services stable names so workloads find each other without hardcoding IPs ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/)). Think of DNS as the cluster phone book: **CoreDNS** answers lookup calls, and the `kube-dns` Service is the stable phone number that Pods dial. Unlike a printed book, this one is rebuilt continuously from the Kubernetes API, cached briefly by clients, and governed by each Pod's resolver policy.

---

## How Kubernetes DNS Works

Cluster DNS starts before your application runs. When kubelet creates a Linux Pod sandbox, it writes `/etc/resolv.conf` inside the container according to the Pod's `spec.dnsPolicy` ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#namespaces-of-services)). Under the default `ClusterFirst` policy, that file points the container's standard C or runtime resolver to the cluster DNS Service IP and adds search domains that expand short Service names into cluster names. (Windows nodes handle DNS differently; see [DNS resolution on Windows nodes](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#dns-windows).)

```text
┌────────────────────────────────────────────────────────────────┐
│                   Kubernetes DNS Architecture                   │
│                                                                 │
│   ┌────────────────┐                                           │
│   │  Linux Pod     │                                           │
│   │                │                                           │
│   │ curl web-svc   │                                           │
│   │      │         │                                           │
│   │      ▼         │                                           │
│   │ /etc/resolv.conf                                           │
│   │ nameserver 10.96.0.10  ──────────────────────┐            │
│   │ search default.svc...                         │            │
│   └────────────────┘                              │            │
│                                                   │            │
│                                                   ▼            │
│   ┌──────────────────────────────────────────────────────────┐│
│   │          kube-dns Service (10.96.0.10)                   ││
│   │                                                           ││
│   │  ┌─────────┐ ┌─────────┐                                 ││
│   │  │CoreDNS  │ │CoreDNS  │  (kubeadm default: 2 replicas)  ││
│   │  │  Pod    │ │  Pod    │                                 ││
│   │  └────┬────┘ └────┬────┘                                 ││
│   │       │           │                                       ││
│   │       └─────┬─────┘                                       ││
│   │             ▼                                             ││
│   │    Query: web-svc.default.svc.cluster.local              ││
│   │             │                                             ││
│   │             ▼                                             ││
│   │    Response: 10.96.45.123 (Service ClusterIP)            ││
│   └──────────────────────────────────────────────────────────┘│
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

CoreDNS reached GA for Kubernetes cluster DNS in 1.11 and became the default Kubernetes DNS server in 1.13 ([CoreDNS GA blog](https://kubernetes.io/blog/2018/07/10/coredns-ga-for-kubernetes-cluster-dns/), [Kubernetes 1.13 release announcement](https://kubernetes.io/blog/2018/12/03/kubernetes-1-13-release-announcement/)). <!-- exam-version-literal: historical 1.11 1.13 --> In a kubeadm cluster, CoreDNS runs as a 2-replica Deployment named `coredns` in `kube-system` ([kubeadm DNS add-on](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/dns.go), [kubeadm CoreDNS manifests](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/manifests.go)). Its Service is still named `kube-dns` and its Pods carry `k8s-app=kube-dns` for compatibility with the original `kube-dns` add-on ([Customizing DNS Service](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/#introduction)). kubeadm assigns the tenth IP address of the Service CIDR to `kube-dns` — for example `10.96.0.10` when the Service range is `10.96.0.0/16` ([kubeadm constants](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/constants/constants.go)). That address comes from the cluster's kubelet `clusterDNS` (`--cluster-dns`) configuration, not a hard-coded constant.

| Component | Location | Purpose |
|-----------|----------|---------|
| `coredns` Deployment | `kube-system` | Runs CoreDNS Pods (kubeadm default: 2 replicas) that answer DNS queries |
| `kube-dns` Service | `kube-system` | Stable ClusterIP on ports `53/UDP`, `53/TCP`, and `9153/TCP` (metrics) |
| `coredns` ConfigMap | `kube-system` | Holds the Corefile, which configures CoreDNS plugins |
| Pod `/etc/resolv.conf` | Linux Pods | Sets the nameserver, search domains, and resolver options for container processes |

CoreDNS answers cluster names by watching Kubernetes API objects through its `kubernetes` plugin: Services, EndpointSlices, and Namespaces — plus Pods only when `pods verified` is enabled, which the kubeadm Corefile does not use ([CoreDNS kubernetes controller](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/controller.go)). A normal `ClusterIP` Service gets its DNS record from the Service object itself, so CoreDNS returns the ClusterIP even when the Service has zero ready Pods. A headless Service (`clusterIP: None`) has no ClusterIP, so CoreDNS builds its answers from ready endpoint addresses in EndpointSlices ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#a-aaaa-records)).

The kubeadm `coredns` Deployment runs its own Pods with `dnsPolicy: Default` ([kubeadm CoreDNS manifests](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/manifests.go)). Each CoreDNS Pod therefore receives the node's `/etc/resolv.conf`, which `forward . /etc/resolv.conf` reads when forwarding external queries upstream.

### Inside a Pod's `/etc/resolv.conf`

A Linux Pod using `ClusterFirst` in namespace `default` receives a resolver file shaped like this:

```text
search default.svc.cluster.local svc.cluster.local cluster.local
nameserver 10.96.0.10
options ndots:5
```

- **`nameserver`**: IP address of the `kube-dns` Service.
- **`search`**: `<namespace>.svc.<cluster-domain>`, `svc.<cluster-domain>`, `<cluster-domain>`, followed by deduplicated search domains from the node. Kubernetes caps resolver config at **3 nameservers**, **32 search domains**, and **2048 total search-list characters** (including spaces); kubelet trims longer merged lists and emits a warning event ([DNS search domain list limits](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#dns-search-domain-list-limits), [kubelet DNS configurer](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/network/dns/dns.go)).
- **`options ndots:5`**: kubelet's default threshold ([kubelet DNS configurer](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/network/dns/dns.go)). Any relative name with fewer than five dots is tried against each `search` suffix before an absolute lookup.

That `ndots:5` default makes short Service names effortless, but it surprises teams calling external APIs: `api.example.com` has only two dots, so the resolver queries `api.example.com.default.svc.cluster.local`, `api.example.com.svc.cluster.local`, and `api.example.com.cluster.local` before finally resolving `api.example.com`. Adding a trailing dot (`api.example.com.`) marks the name as absolute and skips the search list.

**Pause and predict:** If a Pod resolves `kubernetes.default.svc.cluster.local` but cannot resolve `example.com`, what is already proven healthy and where do you look next?

<details>
<summary>Check your prediction</summary>

The path from the Pod to `kube-dns` and the CoreDNS `kubernetes` plugin works. Look next at CoreDNS's `forward` plugin, the node's `/etc/resolv.conf`, CoreDNS logs, and egress NetworkPolicy or firewall rules to upstream DNS servers.

</details>

To inspect the cluster DNS components on any cluster, run these read-only commands:

```bash
kubectl get svc kube-dns -n kube-system
kubectl get endpointslices -n kube-system -l kubernetes.io/service-name=kube-dns -o wide
kubectl get pods -n kube-system -l k8s-app=kube-dns -o wide
```

Read EndpointSlices rather than the deprecated `Endpoints` API ([Service: EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpointslices)). Check that CoreDNS Pods are `1/1 Running` and that EndpointSlice endpoints have `conditions.ready: true`, not merely that IPs appear.

---

## Service Names, Search Domains, and Records

A Service's fully qualified domain name (FQDN) has four parts: `<service>.<namespace>.svc.<cluster-domain>` ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#a-aaaa-records)). The default cluster domain is `cluster.local`, configurable via kubelet's `clusterDomain` (`--cluster-domain`) ([Customizing DNS Service](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/#introduction)).

```text
┌────────────────────────────────────────────────────────────────┐
│                   Service DNS Naming                            │
│                                                                 │
│   Full format (FQDN):                                          │
│   <service>.<namespace>.svc.<cluster-domain>                   │
│                                                                 │
│   Example: web-svc.production.svc.cluster.local                │
│            ───────  ──────────  ───  ─────────────             │
│               │        │         │        │                    │
│           service  namespace   fixed   cluster domain          │
│                                 suffix  (default)              │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

Because `<caller-namespace>.svc.<cluster-domain>` comes first in a `ClusterFirst` Pod's search list, a bare name such as `web-svc` resolves in the caller's own namespace first ([Namespaces of Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#namespaces-of-services)). To reach a Service in another namespace, qualify it with the namespace (`api.production`) or write the full FQDN (`api.production.svc.cluster.local`).

```text
┌────────────────────────────────────────────────────────────────┐
│                   Search Domain Resolution                      │
│                                                                 │
│   Pod in namespace "default" resolves "web-svc":               │
│                                                                 │
│   search default.svc.cluster.local svc.cluster.local ...       │
│                                                                 │
│   Step 1: Try web-svc.default.svc.cluster.local                │
│           └── Found! Returns IP                                │
│                                                                 │
│   If not found:                                                │
│   Step 2: Try web-svc.svc.cluster.local                        │
│   Step 3: Try web-svc.cluster.local                            │
│   Step 4: Try web-svc (forwarded upstream)                     │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

**Pause and predict:** A Pod in namespace `staging` requests `api-service`, and Services named `api-service` exist in both `staging` and `production`. Which Service does it reach?

<details>
<summary>Check your prediction</summary>

It reaches `api-service.staging.svc.cluster.local`, because its own namespace search domain (`staging.svc.cluster.local`) is tried first. Always use `service.namespace` or the full FQDN for cross-namespace dependencies so a same-name local Service cannot shadow the intended target.

</details>

### DNS Record Types

Kubernetes DNS publishes different records depending on Service type, port naming, and Pod fields ([DNS Records](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#dns-records)):

| Object | Record Name | Answer |
|--------|-------------|--------|
| ClusterIP Service | `my-svc.my-ns.svc.cluster.local` | A and/or AAAA records for the Service ClusterIP, matching the Service's IP families |
| Headless Service (`clusterIP: None`) | `my-svc.my-ns.svc.cluster.local` | A and/or AAAA records for the IPs of ready Pods selected by the Service |
| Named Service port | `_port-name._protocol.my-svc.my-ns.svc.cluster.local` | SRV records returning priority, weight, port, and target name |
| ExternalName Service | `my-svc.my-ns.svc.cluster.local` | CNAME record pointing to `spec.externalName` |
| Pod (by IP) | `10-244-1-5.my-ns.pod.cluster.local` | A record for that IP, governed by CoreDNS `pods` mode (`disabled`, `insecure`, or `verified`) |
| Endpoint behind a Service | `<endpoint-host>.my-svc.my-ns.svc.cluster.local` | Service-scoped A/AAAA record where `<endpoint-host>` is the endpoint's `hostname` if set, otherwise its dashed IP (or Pod name when `endpoint_pod_names` is enabled) |

Two endpoint rules catch many operators off guard ([CoreDNS `endpointHostname`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/kubernetes.go), [Pod's hostname and subdomain fields](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-hostname-and-subdomain-field)):

1. **Endpoint `hostname` replaces the dashed IP:** When an endpoint carries a `hostname` (such as a StatefulSet Pod or a Pod with `spec.hostname` and `spec.subdomain`), CoreDNS publishes `<hostname>.<service>.<ns>.svc.<domain>` and does **not** publish the dashed-IP service-scoped name — querying the dashed-IP form returns `NXDOMAIN`.
2. **Readiness gates endpoint records:** Unready Pods are omitted from headless answers and `<hostname>.<service>.<ns>.svc.<domain>` records unless the Service sets `publishNotReadyAddresses: true`. Clustered databases and StatefulSets whose peers must find each other before passing readiness probes rely on `publishNotReadyAddresses: true`.

### Pod Records, Hostnames, and StatefulSets

For `<dashed-ip>.<namespace>.pod.<cluster-domain>` queries, CoreDNS behavior depends on the `pods` setting in the `kubernetes` plugin ([CoreDNS kubernetes plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/README.md)):

- `pods disabled` (the plugin's own default): returns `NXDOMAIN`.
- `pods insecure` (kubeadm's default): turns any dashed IP into an A record without checking whether a Pod owns that IP. Never treat a reply as proof that the Pod exists.
- `pods verified`: returns an A record only if a matching Pod exists in that namespace, at the cost of watching all Pods in the cluster.

By default, a container's hostname is `metadata.name`. Setting both `spec.hostname` and `spec.subdomain` gives the Pod an internal FQDN `<hostname>.<subdomain>.<namespace>.svc.<cluster-domain>`, and when a headless Service with the same name as `spec.subdomain` selects the Pod, DNS publishes A/AAAA records for that FQDN ([Pod's hostname and subdomain fields](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-hostname-and-subdomain-field)). StatefulSets use this automatically to give replicas stable peer names such as `web-0.web-svc.default.svc.cluster.local` ([StatefulSet: Stable Network ID](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/#stable-network-id)). Setting `setHostnameAsFQDN: true` makes `hostname` inside the container return the full FQDN; on Linux, if that FQDN exceeds the kernel's 64-character hostname limit, the Pod fails to start ([Pod's setHostnameAsFQDN field](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-sethostnameasfqdn-field)).

### Headless, SRV, and ExternalName Services

A **headless Service** sets `spec.clusterIP: None`, so Kubernetes allocates no virtual IP and `kube-proxy` does not load-balance it; clients receive the ready Pod IPs directly from DNS ([Headless Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#headless-services)):

```yaml
apiVersion: v1
kind: Service
metadata:
  name: web-svc
spec:
  clusterIP: None
  selector:
    app: web
  ports:
  - name: http
    port: 80
    targetPort: 8080
```

**SRV records** exist for every named port on regular and headless Services ([SRV records](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#srv-records)). For a ClusterIP Service, the SRV answer carries the Service port and Service FQDN. For a headless Service, CoreDNS returns one SRV record per ready endpoint — dividing a weight of 100 across equal-priority answers ([CoreDNS SRV weights](https://github.com/coredns/coredns/blob/v1.14.6/plugin/backend_lookup.go)) — with each endpoint's `targetPort` and endpoint hostname (or dashed IP).

```bash
# Inside a Pod with dig: query SRV records for a named Service port
dig +short SRV _http._tcp.web-svc.default.svc.cluster.local
```

An **ExternalName Service** has no selector and no ClusterIP; CoreDNS answers its name with a CNAME to `spec.externalName` ([type: ExternalName](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#externalname)). Because Kubernetes does not proxy the traffic, TLS certificate verification and HTTP `Host` headers see the hostname the client dialed. Never put an IPv4 address string in `spec.externalName` — DNS treats it as an all-digit hostname, not an IP address. To give an external IP an in-cluster Service name, use a selectorless Service with a manual EndpointSlice ([Services without selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#services-without-selectors)).

```bash
# Preview an ExternalName Service manifest (dry-run only)
kubectl create service externalname billing \
  --external-name billing.example.com --dry-run=client -o yaml
```

---

## Pod DNS Policies and `dnsConfig`

A Pod's `spec.dnsPolicy` determines what kubelet writes into `/etc/resolv.conf` ([Pod's DNS Policy](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-s-dns-policy)):

| Policy | Behavior | When to Use |
|--------|----------|-------------|
| `ClusterFirst` | Uses cluster DNS (default when `dnsPolicy` is omitted). **Falls back to `Default` when `hostNetwork: true` is set.** | Standard application Pods |
| `Default` | Inherits the node's resolver configuration (**not** the default policy) | Node-level workloads that intentionally follow host DNS (such as CoreDNS) |
| `ClusterFirstWithHostNet` | Uses cluster DNS even with `hostNetwork: true` (Linux only; unsupported on Windows) | Host-networked agents that still need Service discovery |
| `None` | Ignores Kubernetes DNS settings; uses only `spec.dnsConfig` (must list at least one nameserver) | Custom nameservers, search lists, or resolver options without cluster defaults |

**Immutability:** `spec.dnsPolicy` and `spec.dnsConfig` cannot be changed on a running Pod ([Pod update and replacement](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement)). For controller-managed workloads (Deployments, DaemonSets, StatefulSets), patch the Pod template so replacement Pods get the new policy; for a standalone Pod, delete and recreate it, then check `/etc/resolv.conf` on the new Pod.

```yaml
# Host-networked Pod that still resolves Kubernetes Services
apiVersion: v1
kind: Pod
metadata:
  name: host-network-pod
spec:
  hostNetwork: true
  dnsPolicy: ClusterFirstWithHostNet
  containers:
  - name: app
    image: nginx
```

`spec.dnsConfig` works with **any** `dnsPolicy` ([Pod's DNS Config](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-dns-config)). With `ClusterFirst`, `Default`, or `ClusterFirstWithHostNet`, its `nameservers`, `searches`, and `options` merge with the policy's base settings (duplicates removed, subject to the 3 / 32 / 2048 limits). With `None`, `dnsConfig` is the entire resolver file. You can therefore keep `ClusterFirst` and lower `ndots` on a workload with heavy external lookups, or use `None` to take complete control:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: custom-dns
spec:
  dnsPolicy: "None"
  dnsConfig:
    nameservers:
    - 192.0.2.1
    searches:
    - custom.local
    - svc.cluster.local
    options:
    - name: ndots
      value: "2"
  containers:
  - name: app
    image: nginx
```

Avoid pointing `dnsPolicy: None` exclusively at public resolvers such as `1.1.1.1` if the Pod still needs cluster Services — public resolvers know nothing about `*.svc.cluster.local`.

**NetworkPolicy interaction:** An egress `NetworkPolicy` that isolates a Pod blocks DNS unless you allow **both UDP and TCP port 53** to CoreDNS ([Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#networkpolicy-resource)). Allow TCP as well as UDP because large DNS replies (such as headless Services with many endpoints) fall back to TCP.

---

## CoreDNS Configuration and Customization

CoreDNS loads its plugin configuration (the **Corefile**) from the `coredns` ConfigMap in `kube-system` ([Customizing DNS Service](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/#coredns-configmap-options)):

```bash
kubectl get configmap coredns -n kube-system -o jsonpath='{.data.Corefile}'
```

Below is the exact Corefile kubeadm 1.37 writes for CoreDNS `v1.14.6` with cluster domain `cluster.local` ([kubeadm CoreDNS manifests](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/manifests.go), [kubeadm constants](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/constants/constants.go)). <!-- exam-version-literal: example 1.37 -->

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: coredns
  namespace: kube-system
data:
  Corefile: |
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

| Plugin | Purpose | Operational Clue |
|--------|---------|------------------|
| `kubernetes` | Answers Service, EndpointSlice, and Pod names for `cluster.local` and reverse lookups (30s response TTL) | Cluster names fail when RBAC, cluster domain, or plugin options are wrong |
| `forward` | Sends unmatched queries to nameservers in the CoreDNS Pod's `/etc/resolv.conf` (the node's), capped at 1000 concurrent queries | External names fail when upstream resolvers or egress fail; exceeding `max_concurrent` returns `REFUSED` |
| `cache` | Caches upstream replies up to 30s; kubeadm disables positive (`success`) and negative (`denial`) caching for `cluster.local` | Cluster names come straight from the live API watch; downstream client caches may still hold replies for the 30s TTL |
| `errors` | Logs query errors to stdout | First place to check when `log` is off |
| `health` | Serves `/health` on `:8080` for liveness probes; `lameduck 5s` delays shutdown 5s | Liveness probe failures restart CoreDNS |
| `ready` | Serves `/ready` on `:8181` once plugins such as `kubernetes` finish initial API sync | Unready Pods have `conditions.ready: false` in `kube-dns` EndpointSlices |
| `prometheus` | Exposes Prometheus/OpenMetrics metrics on `:9153` | Tracks query rate, rcodes, cache hits, and reload failures |
| `loop` | Detects forwarding loops at startup and halts CoreDNS | Causes `CrashLoopBackOff` when node `/etc/resolv.conf` loops back to CoreDNS |
| `reload` | Checks the Corefile every 30s (±15s jitter) and reloads on change | Applies ConfigMap updates without Pod restarts |
| `loadbalance` | Randomizes A, AAAA, and MX answer order | Spreads client connections across multiple returned IPs |

Three Corefile mechanics matter in practice:

- **Cluster zone caching is disabled:** Since kubeadm 1.32 ([kubeadm PR #128359](https://github.com/kubernetes/kubernetes/pull/128359)), kubeadm writes `disable success cluster.local` and `disable denial cluster.local` inside `cache 30` ([CoreDNS cache plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/cache/README.md)), so Service additions and endpoint changes become visible as soon as CoreDNS's informer receives them while external lookups remain cached up to 30 seconds. <!-- exam-version-literal: historical 1.32 -->
- **Fallthrough on `kubernetes`:** `fallthrough in-addr.arpa ip6.arpa` passes unresolved reverse lookups to `forward`, while missing names under `cluster.local` return an authoritative `NXDOMAIN` directly from `kubernetes` ([CoreDNS kubernetes plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/README.md)).
- **Execution order is compiled in:** CoreDNS runs plugins in the fixed order built into `plugin.cfg`, **not** the order written in the Corefile ([CoreDNS `plugin.cfg`](https://github.com/coredns/coredns/blob/v1.14.6/plugin.cfg)). In CoreDNS `v1.14.6`, `hosts` always runs before `kubernetes`, and `kubernetes` before `forward`. (The exception is multiple `forward` blocks in one server block, evaluated in listed order ([CoreDNS forward plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/forward/README.md)).)

### Custom `hosts` Entries and Stub Domains

To map an internal hostname cluster-wide or route a private domain to a dedicated DNS server, add an inline `hosts` block with `fallthrough` or a separate stub-domain server block ([CoreDNS hosts plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/hosts/README.md), [Configuration of Stub-domain and upstream nameserver](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/#configuration-of-stub-domain-and-upstream-nameserver-using-coredns)):

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: coredns
  namespace: kube-system
data:
  Corefile: |
    .:53 {
        errors
        health {
           lameduck 5s
        }
        ready
        hosts {
           10.0.0.1 custom.example.com
           fallthrough
        }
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
    corp.example.com:53 {
        errors
        cache 30
        forward . 10.0.0.53
    }
```

**Why `fallthrough` inside `hosts` is mandatory here:** Without explicit zone names, `hosts` is authoritative for `.` and executes before `kubernetes` regardless of where you put it in the Corefile. If you omit `fallthrough`, every unmatched A or AAAA query — including `*.svc.cluster.local` — stops at `hosts`; because `hosts` has no SOA record to construct an `NXDOMAIN`, it returns `SERVFAIL` ([CoreDNS `hosts.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/hosts/hosts.go)). `hosts` still reads the container's `/etc/hosts` (so `localhost` still resolves) and passes unmatched PTR queries on, so neither proves a missing `fallthrough` is harmless. Also, `hosts` can appear only once per server block.

For a **stub domain** (`corp.example.com:53`), CoreDNS picks the most specific matching server block and forwards `corp.example.com` queries to `10.0.0.53` (use IP addresses, not FQDNs, for stub-domain nameservers ([Customizing DNS Service](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/#example))).

### Reload Timing and Safe Corefile Changes

After you update the `coredns` ConfigMap, kubelet updates the mounted file on its periodic sync ([Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)), and CoreDNS's `reload` plugin polls every 30 seconds (±15 seconds jitter) ([CoreDNS reload plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/reload/README.md)). Allow **up to two minutes** for changes to take effect ([Customizing DNS Service](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/#coredns-configmap-options)), then check CoreDNS logs (`kubectl logs -n kube-system -l k8s-app=kube-dns --tail=20`) for `Running configuration SHA512 = ...` ([CoreDNS `reload.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/reload/reload.go)).

> **Warning — Editing the `coredns` ConfigMap can break cluster-wide Service discovery:**
> Always save a backup of the working `Corefile` before editing it, keep `fallthrough` inside any `hosts` block, and **never** run `kubectl rollout restart deployment coredns -n kube-system` after a syntax error. When a new Corefile fails to parse, `reload` logs `Corefile parse failed` (or `Corefile changed but reload failed`) and keeps serving the last good config — whereas a restart boots new Pods with the broken Corefile so they crash, stalling the kubeadm rolling update (`replicas: 2`, `maxUnavailable: 1`) at half capacity or causing a full DNS outage on a single-replica cluster ([kubeadm CoreDNS manifests](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/manifests.go)). Also avoid changing listener ports (`health`, `prometheus`) casually: as documented under [CoreDNS `reload` Bugs](https://github.com/coredns/coredns/blob/v1.14.6/plugin/reload/README.md#bugs), if a new listener port fails to bind, CoreDNS has already closed the old listener before aborting the reload, breaking `/health` or `/metrics`.

Large clusters sometimes add **NodeLocal DNSCache** as a DaemonSet on each node ([Using NodeLocal DNSCache](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/#motivation)). Pods query the node-local agent instead of traversing `iptables` DNAT for UDP DNS, easing `conntrack` pressure and upgrading upstream connections to CoreDNS to TCP. It complements CoreDNS and adds one more hop to check during incidents.

---

## Debugging DNS Failures

Always test DNS from inside the cluster and separate **one affected Pod** from **cluster-wide DNS**. Your workstation's resolver knows nothing about `svc.cluster.local`, Pod `dnsPolicy`, or cluster NetworkPolicies.

The Kubernetes [Debugging DNS Resolution](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/#create-a-simple-pod-to-use-as-a-test-environment) guide uses `registry.k8s.io/e2e-test-images/agnhost:2.39`, which ships BIND `dig`, `nslookup`, `host`, and `curl` ([agnhost Dockerfile](https://github.com/kubernetes/kubernetes/blob/v1.37.0/test/images/agnhost/Dockerfile)). Because its container entrypoint is `/agnhost` (with default command `pause`), pass `--command` when overriding the command in `kubectl run`.

```text
DNS Issue?
    │
    ├── Step 1: Inspect the AFFECTED Pod first, then compare with a same-namespace debug Pod
    │   - Check affected Pod: /etc/resolv.conf, dnsPolicy, dnsConfig, hostNetwork, egress NetworkPolicies
    │   - Test from a fresh debug Pod in the SAME namespace
    │       │
    │       ├── Affected Pod resolves the right IP too? -> DNS is healthy; check EndpointSlices, ports, policy, app
    │       ├── Fresh debug Pod works, affected Pod fails?
    │       │     -> CoreDNS works; fix affected Pod's dnsPolicy/dnsConfig, hostNetwork, or NetworkPolicy
    │       └── Both fail? -> Continue to Step 2
    │
    ├── Step 2: Check CoreDNS Pods AND kube-dns EndpointSlice readiness
    │   - CoreDNS Pods 1/1 Running?
    │   - kube-dns EndpointSlices have endpoints with conditions.ready == true?
    │       │
    │       └── Not ready? -> Check CoreDNS logs, Corefile, and system:coredns RBAC
    │
    ├── Step 3: Check CoreDNS logs and system:coredns ClusterRole
    │   - Look for Corefile parse errors, loop errors, or RBAC list/watch errors
    │
    └── Step 4: Separate cluster names from external names
        - Resolve kubernetes.default.svc.cluster.local vs an external name
            │
            ├── Cluster works, external fails -> Check forward plugin, node resolv.conf, upstream egress
            └── Both fail -> Check kube-dns reachability, CNI, NetworkPolicy port 53 (UDP & TCP)
```

**Why Step 1 starts with the affected Pod:** A fresh debug Pod gets `ClusterFirst`, default labels, and no custom `dnsConfig`. If the affected Pod uses `dnsPolicy: None`, runs with `hostNetwork: true` without `ClusterFirstWithHostNet`, or matches a label-selected egress `NetworkPolicy` blocking port 53, the fresh debug Pod passes while the affected Pod still fails.

**Why Step 2 checks `conditions.ready` on `kube-dns` EndpointSlices:** CoreDNS's `/ready` probe turns ready only after `k.APIConn.HasSynced()` becomes true ([CoreDNS `ready.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/ready.go)). If CoreDNS lacks `list`/`watch` RBAC at startup (on `services`, `endpointslices.discovery.k8s.io`, or `namespaces`), its Pod stays unready (`conditions.ready: false`), `kube-proxy` routes no traffic to it (timeouts through `kube-dns`), and querying that Pod IP directly returns `SERVFAIL` ([CoreDNS `handler.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/handler.go)). If RBAC is revoked **after** initial sync, `HasSynced()` remains true on running Pods: CoreDNS keeps answering existing Services from its local cache, returns `NXDOMAIN` for newly created Services, and logs RBAC watch errors ([Does CoreDNS have sufficient permissions?](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/#does-coredns-have-sufficient-permissions)); `SERVFAIL` appears again only on Pods that start or restart without syncing. (Note that under kubeadm's default `pods insecure`, CoreDNS does not start a Pod informer, so missing `pods` RBAC alone does not block initial sync unless `pods verified` is enabled.)

### Lookup Tools and Known Issues

- **`dig` ignores `/etc/resolv.conf` search domains unless you pass `+search`.** `dig web` queries the root label `web.` and returns nothing; `dig +search web` expands the search list. `nslookup` and `host` apply the search list by default.
- **BusyBox `nslookup` skips search domains for any name with a dot.** In BusyBox `1.36.1` (`add_query_with_search` in [`networking/nslookup.c`](https://github.com/mirror/busybox/blob/1_36_1/networking/nslookup.c)), any dot bypasses `search`. Inside `busybox:1.36`, `nslookup web` can work while `nslookup web.default` returns `NXDOMAIN` even though `wget http://web.default/` succeeds. Retest dotted short names with the full FQDN or `agnhost:2.39`.
- **Two documented environment issues** ([Debugging DNS Resolution: Known issues](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/#known-issues)):
  - **`systemd-resolved` forwarding loops:** On Linux nodes whose `/etc/resolv.conf` points to `127.0.0.53`, CoreDNS's `loop` plugin halts the Pod (`CrashLoopBackOff`). Point kubelet's `--resolv-conf` at the upstream file such as `/run/systemd/resolve/resolv.conf` (`kubeadm` detects this automatically).
  - **Old Alpine images (`<= 3.17`):** Before musl `1.2.4` (Alpine `3.18+`), musl's stub resolver lacked TCP fallback for DNS answers over 512 bytes. Upgrade affected container images to Alpine `3.18+`.

Core debugging commands (replace uppercase placeholders with your Pod, namespace, or CoreDNS IP):

```bash
kubectl exec -n NAMESPACE POD_NAME -- cat /etc/resolv.conf
kubectl exec -n NAMESPACE POD_NAME -- dig +search SERVICE_NAME
kubectl exec -n NAMESPACE POD_NAME -- dig @COREDNS_POD_IP kubernetes.default.svc.cluster.local
kubectl logs -n kube-system -l k8s-app=kube-dns --tail=50
kubectl describe clusterrole system:coredns
```

To confirm whether queries reach CoreDNS at all, temporarily add the `log` plugin inside `.:53 { ... }` and remove it once diagnosis finishes ([Are DNS queries being received/processed?](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/#are-dns-queries-being-received-processed)).

### Symptom-to-Cause Reference

| Symptom | Likely Cause | How to Confirm | Next Step |
|---------|--------------|----------------|-----------|
| `NXDOMAIN` | Wrong Service/namespace, search mismatch, unready headless Pod, BusyBox `nslookup` dot limit, or post-sync CoreDNS RBAC revocation for a new Service | Query full FQDN with `dig`, inspect Services and EndpointSlices, check CoreDNS logs for RBAC watch errors | Fix name/namespace, fix readiness or `publishNotReadyAddresses`, repair RBAC, or retest with `agnhost:2.39` |
| Timeout | CoreDNS unreachable, unready `kube-dns` endpoints (`conditions.ready: false`), egress NetworkPolicy blocking port 53, or CNI failure | Check CoreDNS `READY`, `kube-dns` EndpointSlice `conditions.ready`, and query a ready CoreDNS Pod IP directly | Repair CoreDNS readiness/RBAC, allow UDP+TCP port 53 egress, or inspect CNI |
| `SERVFAIL` | Missing `fallthrough` in custom `hosts`, unsynced CoreDNS queried directly, or failing upstream resolver | Read CoreDNS logs and Corefile; compare `kubernetes.default.svc.cluster.local` vs an external name | Restore `fallthrough`, repair `system:coredns` RBAC, or fix upstream forwarders |
| Wrong IP | Same-name Service shadowing in caller namespace, headless multi-IP answer, or stale client cache | Compare resolved IP with `kubectl get svc` and `kubectl get endpointslices` | Qualify with `service.namespace` or account for client TTL/connection pooling |
| External fails, cluster works | Broken `forward` plugin, node `/etc/resolv.conf`, or blocked upstream egress | Confirm `kubernetes.default.svc.cluster.local` works while `example.com` fails; check CoreDNS logs | Inspect CoreDNS `forward`, node resolvers, and egress firewall/NetworkPolicy |

Once DNS returns the expected IP, leave CoreDNS alone and check the next layers: Service selector, EndpointSlice readiness, `port` vs `targetPort`, NetworkPolicy, and application listener.

---

## Quiz

<details>
<summary>Question 1: Your team reports that <code>curl api</code> from namespace <code>team-a</code> reaches the wrong app after another team created a local <code>api</code> Service. What should you check and change?</summary>

Confirm the caller namespace and `/etc/resolv.conf` in the affected Pod. Because `api` is a bare relative name, the search list expands `api.team-a.svc.cluster.local` first, shadowing `api` in another namespace. Update the client to `api.shared` (or `api.shared.svc.cluster.local`) and retest from `team-a`. Leave CoreDNS alone — search-domain expansion is working as designed.

</details>

<details>
<summary>Question 2: Pods time out resolving Service names even though <code>kubectl get pods -n kube-system -l k8s-app=kube-dns</code> lists CoreDNS Pods. What do you check next?</summary>

Check the `READY` column on the CoreDNS Pods and `conditions.ready` in the `kube-dns` EndpointSlices: an unsynced CoreDNS Pod still appears in EndpointSlices with `conditions.ready: false`, so `kube-proxy` routes it no traffic. Then inspect CoreDNS logs and `kubectl describe clusterrole system:coredns` for Corefile, `loop`, or RBAC `list`/`watch` errors, and test `kubernetes.default.svc.cluster.local` both through `kube-dns` and directly against a CoreDNS Pod IP.

</details>

<details>
<summary>Question 3: You added a CoreDNS <code>hosts</code> block for <code>legacy-api.internal</code> below the <code>kubernetes</code> block, and normal Service lookups now return <code>SERVFAIL</code>. Why?</summary>

The `hosts` block is missing `fallthrough`. Corefile order does not control execution: CoreDNS runs plugins in the build-time order from `plugin.cfg`, where `hosts` runs before `kubernetes`. Without explicit zones, `hosts` is authoritative for `.` and stops unmatched A/AAAA lookups; lacking an SOA record to return `NXDOMAIN`, it returns `SERVFAIL`. Add `fallthrough` (or restore your saved Corefile), wait for the reload log line, and verify both `legacy-api.internal` and `kubernetes.default.svc.cluster.local`.

</details>

<details>
<summary>Question 4: A host-networked monitoring agent with no <code>dnsPolicy</code> resolves <code>example.com</code> but cannot resolve <code>kubernetes.default.svc.cluster.local</code>. Why, and how do you apply the fix?</summary>

Omitting `dnsPolicy` selects `ClusterFirst`, which kubelet falls back to `Default` (node DNS) when `hostNetwork: true` is set. Because `spec.dnsPolicy` is immutable on a running Pod, update the controller's Pod template (or delete and recreate a standalone Pod) to set `dnsPolicy: ClusterFirstWithHostNet`, then verify `/etc/resolv.conf` on the replacement Pod.

</details>

<details>
<summary>Question 5: A Pod resolves <code>web.default.svc.cluster.local</code> to the right ClusterIP, but HTTP requests to <code>web:8080</code> time out. Why should you leave CoreDNS alone?</summary>

DNS already returned the right address. The timeout belongs to a later layer: a Service `port`/`targetPort` mismatch, empty or unready EndpointSlices, a `NetworkPolicy`, or an application not listening on that port.

</details>

<details>
<summary>Question 6: External lookups like <code>api.example.com</code> are slow from Linux Pods while cluster Service lookups are fast. What resolver setting should you inspect?</summary>

Inspect `options ndots:5` and the `search` list in `/etc/resolv.conf`. With `ndots:5`, `api.example.com` (two dots) is tried against every search suffix before the final absolute lookup. Use a trailing dot (`api.example.com.`) in client config or add a scoped `dnsConfig.options` entry with a lower `ndots` on the affected workload (keeping in mind that lowering `ndots` changes relative-name expansion).

</details>

<details>
<summary>Question 7: A StatefulSet needs peers to resolve stable names like <code>db-0.db-headless.default.svc.cluster.local</code> while bootstrapping before passing readiness probes. What Service settings do you need?</summary>

Create a headless Service (`clusterIP: None`) matching `spec.serviceName` and selecting the StatefulSet Pods, and set `publishNotReadyAddresses: true` on the Service so CoreDNS publishes endpoint records before Pods pass readiness.

</details>

<details>
<summary>Question 8: After a typo breaks the CoreDNS Corefile, cluster DNS still answers. A teammate suggests running <code>kubectl rollout restart deployment coredns -n kube-system</code> to force the update. What happens if they do, and what should you do instead?</summary>

Do not restart. The `reload` plugin rejected the broken Corefile and kept serving the previous working configuration. Restarting forces replacement Pods to boot with the broken Corefile and crash; on a 2-replica kubeadm Deployment (`maxUnavailable: 1`), the rollout stalls at one healthy old replica (losing redundancy, or causing a total outage on a 1-replica cluster). Fix or restore the ConfigMap instead, wait up to two minutes for `Running configuration SHA512 = ...` in the logs, and verify resolution.

</details>

---

## Hands-On Exercise

In this exercise you spin up a disposable Kubernetes `v1.37.0` kind cluster (running CoreDNS `v1.14.6`), inspect the cluster DNS baseline, practice cross-namespace shadowing, headless/SRV/ExternalName/Pod lookups, `dnsPolicy: None`, a safe CoreDNS `hosts` edit with rollback, and a host-network troubleshooting challenge. Every workload Pod uses `registry.k8s.io/e2e-test-images/agnhost:2.39`, which includes `dig`, `nslookup`, `curl`, and the `netexec` HTTP server. Try each task from its **Goal** and **Hint** before opening **Solution**, then run **Check**.

### Setup

You need Docker running locally, `kind` (`v0.33.0`), and `kubectl` (client minor `1.36`–`1.38`).

```bash
kind get clusters            # kubedojo-cka33 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka33.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka33 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

In another terminal, run the export line first.

---

### Task 1: Inspect Cluster DNS and Start a Client Pod

**Goal:** Inspect the `kube-dns` Service, its EndpointSlices, the `coredns` Deployment, and the `coredns` Corefile. Then create namespace `dns-lab`, start a Pod named `client` (`registry.k8s.io/e2e-test-images/agnhost:2.39`), wait until it is Ready, and read its `/etc/resolv.conf`.

<details>
<summary>Hint</summary>

Query `svc kube-dns`, `endpointslices -l kubernetes.io/service-name=kube-dns`, `deploy coredns`, and `cm coredns` in `kube-system`. Create namespace `dns-lab`, run `client` with `--restart=Never`, wait for `condition=Ready`, and run `cat /etc/resolv.conf` inside it.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n kube-system get svc kube-dns
kubectl -n kube-system get endpointslices -l kubernetes.io/service-name=kube-dns
kubectl -n kube-system get deploy coredns -o wide
kubectl -n kube-system get cm coredns -o jsonpath='{.data.Corefile}'
kubectl create namespace dns-lab
kubectl -n dns-lab run client --image=registry.k8s.io/e2e-test-images/agnhost:2.39 --restart=Never
kubectl -n dns-lab wait --for=condition=Ready pod/client --timeout=120s
kubectl -n dns-lab exec client -- cat /etc/resolv.conf
```

</details>

**Check:** Inspect `kube-dns`, its ready EndpointSlice addresses, and `client`'s `/etc/resolv.conf`:

```bash
kubectl -n kube-system get svc kube-dns
kubectl -n kube-system get endpointslices -l kubernetes.io/service-name=kube-dns -o custom-columns='READY:.endpoints[*].conditions.ready,ADDRS:.endpoints[*].addresses[*]'
kubectl -n dns-lab exec client -- cat /etc/resolv.conf
```

This prints `kube-dns` at `10.96.0.10` (`53/UDP,53/TCP,9153/TCP`), two `true` EndpointSlice addresses, and `/etc/resolv.conf` with `search dns-lab.svc.cluster.local svc.cluster.local cluster.local`, `nameserver 10.96.0.10`, and `options ndots:5`. If `kube-dns` has fewer than two `true` endpoints or `/etc/resolv.conf` lacks the `dns-lab` search domain, `10.96.0.10`, or `ndots:5`, the baseline is not ready.

---

### Task 2: Resolve Services Across Namespaces and See Short-Name Shadowing

**Goal:** Create a second namespace `dns-other`, deploy a 2-replica `web` Deployment (`agnhost:2.39` running `/agnhost netexec --http-port=8080`) and a ClusterIP Service `web` (named port `http` mapping `80` to `8080`) in **both** `dns-lab` and `dns-other`. From `dns-lab/client`, confirm that short name `web` resolves to `dns-lab/web`, `web.dns-other` and the full FQDN resolve to `dns-other/web`'s distinct ClusterIP, bare `dig +short web` (without `+search`) prints nothing, and `curl http://web/hostname` returns a `web-` Pod name.

<details>
<summary>Hint</summary>

Create `dns-other`, run `kubectl create deployment web ... --replicas=2 -- /agnhost netexec --http-port=8080` in both namespaces, save the `web` Service manifest to `web-svc.yaml` and apply it to both namespaces, wait for both rollouts, then compare `dig +short +search` and `curl` from `dns-lab/client`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create namespace dns-other
kubectl -n dns-lab create deployment web --image=registry.k8s.io/e2e-test-images/agnhost:2.39 --replicas=2 -- /agnhost netexec --http-port=8080
kubectl -n dns-other create deployment web --image=registry.k8s.io/e2e-test-images/agnhost:2.39 --replicas=2 -- /agnhost netexec --http-port=8080
cat <<'EOF' > web-svc.yaml
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector:
    app: web
  ports:
  - name: http
    port: 80
    targetPort: 8080
EOF
kubectl -n dns-lab apply -f web-svc.yaml
kubectl -n dns-other apply -f web-svc.yaml
kubectl -n dns-lab rollout status deployment/web --timeout=120s
kubectl -n dns-other rollout status deployment/web --timeout=120s
```

</details>

**Check:** Compare both `web` ClusterIPs against the DNS replies and HTTP response from `dns-lab/client`:

```bash
kubectl -n dns-lab get svc web && kubectl -n dns-other get svc web
kubectl -n dns-lab exec client -- sh -c 'printf "short=%s\nother=%s\nfqdn=%s\nbare=[%s]\n" "$(dig +short +search web)" "$(dig +short +search web.dns-other)" "$(dig +short web.dns-other.svc.cluster.local)" "$(dig +short web)"'
kubectl -n dns-lab exec client -- curl -fsS --max-time 5 http://web/hostname && echo
```

This shows two distinct `10.96.x.y` ClusterIPs where `short=` matches `dns-lab/web`, `other=` and `fqdn=` match `dns-other/web`, `bare=[]` is empty, and `curl` prints a `web-...` Pod name. If `short=` and `other=` match the same IP, `bare=[]` is non-empty, or `curl` fails, check the Services and rollouts in both namespaces.

---

### Task 3: Query Headless, SRV, ExternalName, and Pod IP Records

**Goal:** In `dns-lab`, create a headless Service `web-headless` (`clusterIP: None`, selector `app: web`, named port `http` mapping `80` to `8080`) and an `ExternalName` Service `api-alias` pointing to `kubernetes.default.svc.cluster.local`. Confirm that `web-headless` returns both `web` Pod IPs, `_http._tcp.web` returns port `80` while `_http._tcp.web-headless` returns two SRV records on port `8080`, `api-alias` returns the CNAME and `kubernetes` ClusterIP, and `10-0-0-99.dns-lab.pod.cluster.local` resolves to `10.0.0.99` (demonstrating `pods insecure`).

<details>
<summary>Hint</summary>

Apply a Service with `clusterIP: None` and named port `http`, create `api-alias` with `kubectl -n dns-lab create service externalname`, then query A, SRV, CNAME, and dashed-IP Pod records from `client`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n dns-lab apply -f - <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: web-headless
spec:
  clusterIP: None
  selector:
    app: web
  ports:
  - name: http
    port: 80
    targetPort: 8080
EOF
kubectl -n dns-lab create service externalname api-alias \
  --external-name kubernetes.default.svc.cluster.local
```

</details>

**Check:** Compare the `web` Pod IPs with the headless, SRV, ExternalName, and Pod IP lookups:

```bash
kubectl -n dns-lab get pods -l app=web -o jsonpath='{range .items[*]}{.status.podIP}{"\n"}{end}' | sort && kubectl -n dns-lab exec client -- dig +short web-headless.dns-lab.svc.cluster.local | sort
kubectl -n dns-lab exec client -- dig +short SRV _http._tcp.web.dns-lab.svc.cluster.local && kubectl -n dns-lab exec client -- dig +short SRV _http._tcp.web-headless.dns-lab.svc.cluster.local
kubectl -n dns-lab exec client -- dig +short api-alias.dns-lab.svc.cluster.local 10-0-0-99.dns-lab.pod.cluster.local
```

The first command prints the two `web` Pod IPs twice (matching identically); the second prints `0 100 80 web.dns-lab.svc.cluster.local.` followed by two `0 50 8080 <dashed-ip>.web-headless.dns-lab.svc.cluster.local.` lines; the third prints `kubernetes.default.svc.cluster.local.`, `10.96.0.1`, and `10.0.0.99`. If `web-headless` returns fewer than two IPs or port `8080` is missing from its SRV lines, check that `clusterIP: None` and port name `http` are set.

---

### Task 4: Override a Pod's Resolver with `dnsPolicy: None`

**Goal:** In `dns-lab`, create a Pod named `custom-dns` (`agnhost:2.39`) with `dnsPolicy: None` and `dnsConfig` pointing to the `kube-dns` ClusterIP, `searches: ["dns-other.svc.cluster.local"]`, and `options: ndots=2`. Verify that `/etc/resolv.conf` contains only those settings and that short name `web` resolves to `dns-other/web` while the full FQDN `web.dns-lab.svc.cluster.local` still resolves to `dns-lab/web`.

<details>
<summary>Hint</summary>

Read the `kube-dns` ClusterIP into `DNS_IP`, embed `$DNS_IP` in a Pod manifest with `dnsPolicy: None`, wait for `pod/custom-dns` to become Ready, and compare `/etc/resolv.conf` and `dig` outputs.

</details>

<details>
<summary>Solution</summary>

```bash
DNS_IP=$(kubectl -n kube-system get svc kube-dns -o jsonpath='{.spec.clusterIP}')
kubectl -n dns-lab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: custom-dns
spec:
  dnsPolicy: None
  dnsConfig:
    nameservers:
    - $DNS_IP
    searches:
    - dns-other.svc.cluster.local
    options:
    - name: ndots
      value: "2"
  containers:
  - name: client
    image: registry.k8s.io/e2e-test-images/agnhost:2.39
EOF
kubectl -n dns-lab wait --for=condition=Ready pod/custom-dns --timeout=120s
```

</details>

**Check:** Inspect `custom-dns`'s policy, `/etc/resolv.conf`, and short vs FQDN lookups:

```bash
kubectl -n dns-lab get pod custom-dns -o custom-columns='NAME:.metadata.name,DNSPOLICY:.spec.dnsPolicy,READY:.status.conditions[?(@.type=="Ready")].status'
kubectl -n dns-lab exec custom-dns -- cat /etc/resolv.conf
kubectl -n dns-lab exec custom-dns -- sh -c 'printf "web=%s\nfqdn=%s\n" "$(dig +short +search web)" "$(dig +short web.dns-lab.svc.cluster.local)"'
```

This shows `DNSPOLICY` `None` (`True`), `/etc/resolv.conf` with only `search dns-other.svc.cluster.local`, `nameserver 10.96.0.10`, and `options ndots:2`, `web=` equal to `dns-other/web`'s ClusterIP, and `fqdn=` equal to `dns-lab/web`'s ClusterIP. If `/etc/resolv.conf` still lists `dns-lab.svc.cluster.local` or `ndots:5`, `dnsPolicy` was not set to `None`.

---

### Task 5: Add a CoreDNS `hosts` Entry with `fallthrough`

**Goal:** Save the original `coredns` Corefile into `Corefile.before` without overwriting an existing backup on retry. Insert a `hosts` block containing `10.0.5.100 legacy-api.internal` and `fallthrough` right after `ready`, review the `diff`, update the `coredns` ConfigMap, allow up to two minutes for `reload`, and verify **every** CoreDNS Pod IP directly resolves both `legacy-api.internal` and `web.dns-lab.svc.cluster.local`.

<details>
<summary>Hint</summary>

Write `Corefile.before` only if it does not already exist (`test -s Corefile.before || ...`), generate `Corefile.new` from `Corefile.before` with `awk`, inspect `diff -u Corefile.before Corefile.new`, and replace the ConfigMap using `kubectl -n kube-system create cm coredns --from-file=Corefile=Corefile.new --dry-run=client -o yaml | kubectl -n kube-system replace -f -`.

</details>

<details>
<summary>Solution</summary>

```bash
test -s Corefile.before || { kubectl -n kube-system get cm coredns -o jsonpath='{.data.Corefile}' > Corefile.tmp && mv -n Corefile.tmp Corefile.before; }
awk '{ print } /^ *ready$/ { print "    hosts {\n       10.0.5.100 legacy-api.internal\n       fallthrough\n    }" }' Corefile.before > Corefile.new
diff -u Corefile.before Corefile.new
kubectl -n kube-system create cm coredns --from-file=Corefile=Corefile.new --dry-run=client -o yaml | kubectl -n kube-system replace -f -
```

</details>

Allow up to two minutes for kubelet to sync the ConfigMap and CoreDNS `reload` to pick up the change (watch `kubectl -n kube-system logs -l k8s-app=kube-dns --tail=5` for `Running configuration SHA512 = ...`), then run Check.

**Check:** Inspect the live `hosts` block and query every CoreDNS Pod IP directly:

```bash
kubectl -n kube-system get cm coredns -o jsonpath='{.data.Corefile}' | grep -n -A 3 'hosts {'
for ip in $(kubectl -n kube-system get pods -l k8s-app=kube-dns -o jsonpath='{.items[*].status.podIP}'); do
  printf '%s legacy=%s web=%s\n' "$ip" \
    "$(kubectl -n dns-lab exec client -- dig +short "@$ip" legacy-api.internal)" \
    "$(kubectl -n dns-lab exec client -- dig +short "@$ip" web.dns-lab.svc.cluster.local)"
done
```

This shows the `hosts {` block with both `10.0.5.100 legacy-api.internal` and `fallthrough`, and two lines (one per CoreDNS Pod IP) each printing `legacy=10.0.5.100` and `web=<dns-lab/web ClusterIP>`. If `legacy=` is empty, wait a few more seconds for reload; if `web=` is empty, `fallthrough` is missing from `hosts {`.

---

### Task 6: Restore the Original Corefile and Verify Rollback

**Goal:** Restore `Corefile.before` into the `coredns` ConfigMap, verify zero `diff` against the saved backup, allow up to two minutes for reload, and confirm every CoreDNS replica drops `10.0.5.100` while `web.dns-lab.svc.cluster.local` keeps resolving.

<details>
<summary>Hint</summary>

Replace the `coredns` ConfigMap from `Corefile.before`, pipe the live Corefile into `diff -u Corefile.before -`, and query every CoreDNS Pod IP again.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n kube-system create cm coredns --from-file=Corefile=Corefile.before --dry-run=client -o yaml | kubectl -n kube-system replace -f -
kubectl -n kube-system get cm coredns -o jsonpath='{.data.Corefile}' | diff -u Corefile.before -
```

</details>

Allow up to two minutes for CoreDNS to reload, then run Check.

**Check:** Confirm the live Corefile matches `Corefile.before` and query every CoreDNS Pod IP:

```bash
kubectl -n kube-system get cm coredns -o jsonpath='{.data.Corefile}' | diff -u Corefile.before - && echo "Corefile restored"
for ip in $(kubectl -n kube-system get pods -l k8s-app=kube-dns -o jsonpath='{.items[*].status.podIP}'); do
  printf '%s legacy=[%s] web=%s\n' "$ip" \
    "$(kubectl -n dns-lab exec client -- dig +short "@$ip" legacy-api.internal)" \
    "$(kubectl -n dns-lab exec client -- dig +short "@$ip" web.dns-lab.svc.cluster.local)"
done
```

This prints `Corefile restored` with no diff lines and two CoreDNS lines showing `legacy=[]` and `web=<dns-lab/web ClusterIP>`. If `diff` prints changes or either replica still prints `legacy=[10.0.5.100]`, the rollback has not finished or `Corefile.before` was overwritten.

---

### Challenge: Diagnose and Fix a Broken Host-Network Workload

First deploy the broken `reporter` workload in `dns-lab`:

```bash
kubectl -n dns-lab apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: reporter
spec:
  replicas: 1
  strategy:
    type: Recreate
  selector:
    matchLabels:
      app: reporter
  template:
    metadata:
      labels:
        app: reporter
    spec:
      hostNetwork: true
      containers:
      - name: reporter
        image: registry.k8s.io/e2e-test-images/agnhost:2.39
EOF
kubectl -n dns-lab rollout status deployment/reporter --timeout=120s
```

**Goal:** `client` in `dns-lab` resolves `web.dns-lab.svc.cluster.local`, yet `deploy/reporter` in the same namespace returns nothing. Inspect `deploy/reporter`'s `/etc/resolv.conf` and Pod spec, fix the Deployment without removing `hostNetwork: true`, wait for the replacement Pod, and confirm it resolves `web.dns-lab.svc.cluster.local`.

<details>
<summary>Hint</summary>

`hostNetwork: true` makes the default `ClusterFirst` policy fall back to `Default` (node DNS), and `spec.dnsPolicy` is immutable on a running Pod. Patch `deployment/reporter` to set `spec.template.spec.dnsPolicy: ClusterFirstWithHostNet` and wait for the rollout.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n dns-lab exec deploy/reporter -- cat /etc/resolv.conf
kubectl -n dns-lab patch deployment reporter --type=strategic \
  -p '{"spec":{"template":{"spec":{"dnsPolicy":"ClusterFirstWithHostNet"}}}}'
kubectl -n dns-lab rollout status deployment/reporter --timeout=120s
kubectl -n dns-lab exec deploy/reporter -- dig +short web.dns-lab.svc.cluster.local
```

</details>

**Check:** Confirm `hostNetwork: true`, `ClusterFirstWithHostNet`, the replacement Pod's `/etc/resolv.conf`, and Service resolution:

```bash
kubectl -n dns-lab get deploy reporter -o jsonpath='{.spec.template.spec.hostNetwork} {.spec.template.spec.dnsPolicy}{"\n"}'
kubectl -n dns-lab exec deploy/reporter -- cat /etc/resolv.conf
kubectl -n dns-lab exec deploy/reporter -- dig +short web.dns-lab.svc.cluster.local
```

This prints `true ClusterFirstWithHostNet`, `/etc/resolv.conf` containing `search dns-lab.svc.cluster.local ...` and `nameserver 10.96.0.10`, and `dns-lab/web`'s ClusterIP. If `dnsPolicy` is not `ClusterFirstWithHostNet` or `dig` prints nothing, the Deployment template was not patched or the replacement Pod has not rolled out.

---

### Cleanup

```bash
kind delete cluster --name kubedojo-cka33
rm -f "$HOME/kubedojo-cka33.yaml" web-svc.yaml Corefile.before Corefile.new Corefile.tmp
```

---

## Sources

Kubernetes behavior was checked against `v1-37.docs.kubernetes.io` and `v1.37.0` source; CoreDNS behavior against `v1.14.6`; BusyBox against `1.36.1`; kind defaults against `v0.33.0`.

- [CKA product page (Linux Foundation)](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/) and [CKA Curriculum v1.37 (CNCF)](https://github.com/cncf/curriculum/blob/main/CKA_Curriculum_v1.37.pdf) — "Understand and use CoreDNS" under Services and Networking. <!-- exam-version-literal: example 1.37 -->
- [DNS for Services and Pods (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/) — namespace search lists, ClusterIP and headless A/AAAA records, SRV records, Pod A records, `hostname`/`subdomain`, `publishNotReadyAddresses`, `setHostnameAsFQDN` 64-character limit, DNS policies, `dnsConfig` limits (3 nameservers, 32 search domains, 2048 characters), and Windows notes. <!-- exam-version-literal: example 1.37 -->
- [Customizing DNS Service (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/) — `kube-dns` Service compatibility name, `--cluster-dns`, `--cluster-domain`, CoreDNS plugins, 2-minute reload guidance, and stub-domain server blocks. <!-- exam-version-literal: example 1.37 -->
- [Debugging DNS Resolution (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/) — `registry.k8s.io/e2e-test-images/agnhost:2.39`, `k8s-app=kube-dns`, EndpointSlice checks, temporary `log` plugin, `system:coredns` permissions, and Known Issues (`systemd-resolved` loop, Alpine/musl TCP fallback). <!-- exam-version-literal: example 1.37 -->
- [Service (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/) — EndpointSlices, headless Services (`clusterIP: None`), `type: ExternalName` (and IPv4 literal caveat), and selectorless Services. <!-- exam-version-literal: example 1.37 -->
- [ConfigMaps: mounted ConfigMaps are updated automatically (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically) and [Pods: Pod update and replacement (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement) — periodic kubelet ConfigMap sync and Pod `spec.dnsPolicy` immutability. <!-- exam-version-literal: example 1.37 -->
- [Using NodeLocal DNSCache (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/), [Network Policies (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/), and [StatefulSet (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/) — local cache DaemonSet, port 53 UDP+TCP egress policy, and stable StatefulSet network IDs. <!-- exam-version-literal: example 1.37 -->
- [kubeadm CoreDNS manifests (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/manifests.go), [kubeadm DNS add-on (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/dns.go), [kubeadm constants (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/constants/constants.go), and [kubeadm PR #128359](https://github.com/kubernetes/kubernetes/pull/128359) — CoreDNS `v1.14.6`, 2 replicas with `maxUnavailable: 1`, `dnsPolicy: Default`, `system:coredns` ClusterRole, tenth Service CIDR IP, and disabled `cluster.local` cache since kubeadm 1.32. <!-- exam-version-literal: historical 1.32 -->
- [kubelet DNS configurer (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/network/dns/dns.go) and [agnhost Dockerfile (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/test/images/agnhost/Dockerfile) — `ndots:5`, search list limits, `bind-tools`, `curl`, `ENTRYPOINT ["/agnhost"]`, `CMD ["pause"]`, and `netexec`.
- [CoreDNS `v1.14.6` plugin.cfg](https://github.com/coredns/coredns/blob/v1.14.6/plugin.cfg), [kubernetes plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/README.md) ([`kubernetes.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/kubernetes.go), [`handler.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/handler.go), [`ready.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/ready.go), [`controller.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/controller.go)), [hosts plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/hosts/README.md) ([`hosts.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/hosts/hosts.go)), [forward plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/forward/README.md), [cache plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/cache/README.md), [reload plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/reload/README.md) ([`reload.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/reload/reload.go)), and [SRV weights](https://github.com/coredns/coredns/blob/v1.14.6/plugin/backend_lookup.go).
- [CoreDNS GA for Kubernetes Cluster DNS](https://kubernetes.io/blog/2018/07/10/coredns-ga-for-kubernetes-cluster-dns/), [Kubernetes 1.13 release announcement](https://kubernetes.io/blog/2018/12/03/kubernetes-1-13-release-announcement/), [BusyBox `nslookup.c` (`1.36.1`)](https://github.com/mirror/busybox/blob/1_36_1/networking/nslookup.c), and [kind `v0.33.0` release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0). <!-- exam-version-literal: historical 1.13 -->

---

## Next Module

[Module 3.4: Ingress](../module-3.4-ingress/) - HTTP routing and external access to services.
