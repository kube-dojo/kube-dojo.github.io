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
> **Time to Complete**: 50-70 minutes — a planning estimate for reading and the hands-on exercise, excluding cluster creation and first image pulls.
>
> **Prerequisites**: [Module 3.1: Services](../module-3.1-services/), [Module 3.2: Endpoints & EndpointSlices](../module-3.2-endpoints/)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Every Kubernetes statement below was checked against the Kubernetes 1.37 documentation and `v1.37.0` source, CoreDNS `v1.14.6` documentation and source, and kind `v0.33.0`. <!-- exam-version-literal: historical 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Resolve** Service and Pod DNS names across namespaces using short names, fully qualified names, search domains, SRV records, headless answers, and ExternalName aliases.
- **Diagnose** DNS failures by comparing application symptoms, Pod `/etc/resolv.conf`, CoreDNS health, CoreDNS logs, and `kube-dns` EndpointSlice readiness.
- **Configure** CoreDNS safely for `hosts` entries, upstream forwarding, cache behavior, reload timing, and rollback.
- **Evaluate** DNS policies for `ClusterFirst`, `Default`, `ClusterFirstWithHostNet`, and `None` when designing Pods.

---

## Why This Module Matters

Pods are replaced frequently, and each replacement gets a new IP address. Kubernetes DNS assigns stable names to Services so workloads can find each other by name instead of hardcoding IP addresses ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/)).

When cluster DNS fails, many unrelated workloads fail at once with name-resolution errors that look like network outages. Lesson advice. Separate three layers before you change anything: did the name resolve, did it resolve to the expected address, and can packets reach the backend after resolution succeeds?

You can picture DNS as the cluster phone book: CoreDNS answers lookup calls, and the `kube-dns` Service is the stable phone number that Pods dial. Unlike a printed book, CoreDNS rebuilds answers continuously from the Kubernetes API, clients can cache replies briefly, and each Pod's resolver policy decides whether it calls CoreDNS at all.

---

## DNS Architecture in Kubernetes

DNS setup begins before your container starts. When the kubelet (the node agent that runs Pods) creates a Linux Pod sandbox, it writes `/etc/resolv.conf` inside the container according to the Pod's `dnsPolicy` ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#namespaces-of-services)). Under the default `ClusterFirst` policy, that file points to the cluster DNS Service IP and lists search domains that expand short Service names into Kubernetes names. (Windows nodes handle DNS differently; see [DNS resolution on Windows nodes](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#dns-windows).)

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

In a kubeadm cluster, CoreDNS runs as a Deployment named `coredns` (2 replicas by default) in the `kube-system` namespace ([kubeadm DNS add-on](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/dns.go), [kubeadm CoreDNS manifests](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/manifests.go)). Its Service is still named `kube-dns` and its Pods carry `k8s-app=kube-dns` for backward compatibility with the legacy `kube-dns` add-on ([Customizing DNS Service](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/#introduction), [Debugging DNS Resolution](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/#check-if-the-dns-pod-is-running)). kubeadm assigns the tenth IP address of the Service CIDR to `kube-dns` — for example `10.96.0.10` when the Service range is `10.96.0.0/16` ([kubeadm constants](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/constants/constants.go)). That numeric address is a convention of the cluster's Service CIDR, not a universal constant: kubelet passes the configured address via `--cluster-dns` ([Customizing DNS Service](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/#introduction)).

| Component | Location | Purpose |
|-----------|----------|---------|
| CoreDNS Deployment `coredns` | `kube-system` namespace | Runs CoreDNS Pods (kubeadm default: 2 replicas) that answer DNS queries |
| `kube-dns` Service | `kube-system` namespace | Provides a stable ClusterIP on ports `53/UDP`, `53/TCP`, and `9153/TCP` (metrics) |
| `coredns` ConfigMap | `kube-system` namespace | Stores the Corefile, the CoreDNS plugin configuration |
| Pod `/etc/resolv.conf` | Linux Pods | Configures the nameserver, search domains, and resolver options for container processes |

CoreDNS answers cluster names by watching Kubernetes API objects through its `kubernetes` plugin: Services, EndpointSlices, and Namespaces — plus Pods when `pods verified` is configured, which the kubeadm Corefile does not use ([CoreDNS kubernetes controller](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/controller.go)). A normal ClusterIP Service gets its DNS record from the Service object itself, so CoreDNS returns the ClusterIP even when the Service selects zero ready Pods. A headless Service (`clusterIP: None`) has no ClusterIP, so its DNS answers come from ready endpoint addresses in EndpointSlices ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#a-aaaa-records)).

The kubeadm `coredns` Deployment sets `dnsPolicy: Default` on the CoreDNS Pods ([kubeadm CoreDNS manifests](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/manifests.go)). Each CoreDNS Pod therefore receives the node's `/etc/resolv.conf`, which is the file `forward . /etc/resolv.conf` reads when forwarding external queries upstream.

```text
# Typical /etc/resolv.conf inside a Linux Pod using ClusterFirst (10.96.0.0/16 Service CIDR):
search default.svc.cluster.local svc.cluster.local cluster.local
nameserver 10.96.0.10
options ndots:5
```

| Field | Purpose |
|-------|---------|
| `nameserver` | IP address of the cluster DNS Service (`kube-dns`) |
| `search` | `<namespace>.svc.<cluster-domain>`, `svc.<cluster-domain>`, `<cluster-domain>`, followed by deduplicated search domains from the node |
| `ndots:5` | Tells the Linux resolver to try the `search` list first for any relative name containing fewer than five dots |

Kubelet writes `options ndots:5` by default and merges the cluster search domains ahead of the node's search domains ([kubelet DNS configurer](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/network/dns/dns.go)). Kubernetes enforces limits of 3 nameservers, 32 search domains, and 2048 total search-list characters (including spaces); kubelet trims longer merged lists and emits a warning event ([DNS search domain list limits](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#dns-search-domain-list-limits), [kubelet DNS configurer](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/network/dns/dns.go)).

Because `ndots:5` counts dots, an external name such as `api.example.com` (two dots, fewer than five) is tried against each search suffix first (`api.example.com.default.svc.cluster.local`, then `svc.cluster.local`, then `cluster.local`) before the final absolute lookup succeeds. Adding a trailing dot (`api.example.com.`) marks the name as a fully qualified domain name (FQDN) and skips the search list.

**Pause and predict:** If a Pod resolves `kubernetes.default.svc.cluster.local` but cannot resolve `example.com`, which part of DNS is already working and where do you look next?

<details>
<summary>Check your prediction</summary>

The path from the Pod to `kube-dns` and the CoreDNS `kubernetes` plugin works for at least that cluster Service. Investigate the CoreDNS `forward` plugin, the node's `/etc/resolv.conf`, CoreDNS logs, and egress NetworkPolicy or firewall rules to upstream DNS servers.

</details>

Use these read-only inspection commands (general syntax; the Hands-On Exercise runs them against your disposable lab cluster) to verify the DNS Service, its EndpointSlices, and the backing CoreDNS Pods:

```bash
# General syntax (read-only): inspect the DNS Service, EndpointSlices, and CoreDNS Pods.
kubectl get svc kube-dns -n kube-system
kubectl get endpointslices -n kube-system -l kubernetes.io/service-name=kube-dns -o wide
kubectl get pods -n kube-system -l k8s-app=kube-dns -o wide
```

Read EndpointSlices rather than the deprecated `Endpoints` API ([Service: EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpointslices)). Check that CoreDNS Pods are `1/1 Running` and that the EndpointSlice endpoints are ready (`conditions.ready: true`), not merely listed.

---

## Service Names, Search Domains, and Records

A Service's fully qualified domain name (FQDN) combines four labels: `<service>.<namespace>.svc.<cluster-domain>` ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#a-aaaa-records)). The default cluster domain is `cluster.local`, though an administrator can configure another domain with kubelet's `--cluster-domain` flag ([Customizing DNS Service](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/#introduction)).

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

Because `<caller-namespace>.svc.<cluster-domain>` is first in a `ClusterFirst` Pod's search list, a bare name such as `web-svc` expands in the caller's own namespace first ([Namespaces of Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#namespaces-of-services)). To reach a Service in another namespace, qualify it with the namespace (`api.production`) or use the full FQDN (`api.production.svc.cluster.local`).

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

**Pause and predict:** A Pod in namespace `staging` requests `api-service`, and Services named `api-service` exist in both `staging` and `production`. Which Service does the Pod reach?

<details>
<summary>Check your prediction</summary>

The Pod reaches `api-service.staging.svc.cluster.local` because its own namespace search domain (`staging.svc.cluster.local`) is tried first. Lesson advice. Use `service.namespace` or the full FQDN for cross-namespace calls so a same-name local Service cannot shadow the intended target.

</details>

### DNS Record Types

Kubernetes DNS publishes different record shapes depending on the Service type, port naming, and Pod fields ([DNS Records](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#dns-records)):

| Object | Record Name | Answer |
|--------|-------------|--------|
| ClusterIP Service | `my-svc.my-ns.svc.cluster.local` | A and/or AAAA records containing the Service ClusterIP, by the Service's IP families |
| Headless Service (`clusterIP: None`) | `my-svc.my-ns.svc.cluster.local` | A and/or AAAA records containing the IPs of ready Pods selected by the Service |
| Named Service port | `_port-name._protocol.my-svc.my-ns.svc.cluster.local` | SRV records returning priority, weight, port, and target name |
| ExternalName Service | `my-svc.my-ns.svc.cluster.local` | CNAME record pointing to `spec.externalName` |
| Pod (by IP) | `10-244-1-5.my-ns.pod.cluster.local` | A record for that IP, controlled by CoreDNS `pods` mode (`disabled`, `insecure`, or `verified`) |
| Endpoint behind a Service | `<endpoint-host>.my-svc.my-ns.svc.cluster.local` | Service-scoped A/AAAA record where `<endpoint-host>` is the endpoint's `hostname` if set, otherwise its dashed IP (or Pod name when `endpoint_pod_names` is enabled) |

Two endpoint details frequently surprise operators ([CoreDNS `endpointHostname`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/kubernetes.go), [Pod's hostname and subdomain fields](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-hostname-and-subdomain-field)):

1. **Hostname beats dashed IP:** When an endpoint has a `hostname` (for example, a StatefulSet Pod or a Pod with `spec.hostname` and `spec.subdomain`), CoreDNS registers `<hostname>.<service>.<ns>.svc.<domain>` and does **not** register the dashed-IP service-scoped name for that endpoint — querying the dashed-IP form returns `NXDOMAIN`.
2. **Readiness gates endpoint records:** An unready Pod is omitted from headless Service answers and from its `<hostname>.<service>.<ns>.svc.<domain>` record unless the Service sets `publishNotReadyAddresses: true`. Stateful workloads whose peers must discover each other before passing readiness probes rely on `publishNotReadyAddresses: true`.

### Pod IP Records, Hostnames, and StatefulSets

For `<dashed-ip>.<namespace>.pod.<cluster-domain>` queries, CoreDNS behavior depends on the `pods` directive in the `kubernetes` plugin ([CoreDNS kubernetes plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/README.md)):

- `pods disabled` (the plugin's own default): returns `NXDOMAIN`.
- `pods insecure` (kubeadm's default): converts the dashed IP directly into an A record without checking whether any Pod has that IP. Do not use it as proof that a Pod exists.
- `pods verified`: returns an A record only if a Pod with that IP exists in that namespace, at the cost of watching all Pods in the cluster.

By default, a Pod's in-container hostname equals `metadata.name`. Setting both `spec.hostname` and `spec.subdomain` gives the Pod an internal FQDN `<hostname>.<subdomain>.<namespace>.svc.<cluster-domain>`, and when a headless Service with the same name as `spec.subdomain` exists in that namespace, DNS publishes A/AAAA records for that FQDN ([Pod's hostname and subdomain fields](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-hostname-and-subdomain-field)). StatefulSets use this mechanism to give replicas stable peer names such as `web-0.web-svc.default.svc.cluster.local` ([StatefulSet: Stable Network ID](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/#stable-network-id)). Setting `setHostnameAsFQDN: true` makes `hostname` inside the container return the full FQDN instead of the short hostname; on Linux, if that FQDN exceeds the kernel's 64-character hostname limit, the Pod fails to start ([Pod's setHostnameAsFQDN field](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-sethostnameasfqdn-field)).

### Headless, SRV, and ExternalName Services

A **headless Service** sets `spec.clusterIP: None` explicitly, so Kubernetes allocates no virtual IP and `kube-proxy` does not load-balance it; clients receive the ready Pod IPs directly from DNS ([Headless Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#headless-services)).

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

**SRV records** are created for named ports on regular and headless Services ([SRV records](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#srv-records)). For a ClusterIP Service, the SRV answer carries the Service port and the Service FQDN. For a headless Service, CoreDNS returns one SRV record per ready endpoint, sharing a total weight of 100 across equal-priority answers ([CoreDNS SRV weights](https://github.com/coredns/coredns/blob/v1.14.6/plugin/backend_lookup.go)), with each endpoint's `targetPort` and its endpoint hostname (or dashed IP if no hostname is set).

```bash
# General syntax inside a Pod with dig: query SRV records for a named Service port.
dig +short SRV _PORT_NAME._tcp.SERVICE_NAME.NAMESPACE.svc.cluster.local
```

An **ExternalName Service** has no selector and no ClusterIP; CoreDNS answers its name with a CNAME to `spec.externalName` ([type: ExternalName](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#externalname)). Kubernetes does not proxy the traffic, so TLS certificate checks and HTTP `Host` headers see the name the client connected to. Do not put an IPv4 address string in `spec.externalName`: DNS treats it as an all-digit hostname rather than an IP address. Use a selectorless Service with a custom EndpointSlice to point at an external IP ([Services without selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#services-without-selectors)).

```bash
# Preview an ExternalName Service manifest (dry-run only; changes nothing).
kubectl create service externalname billing \
  --external-name billing.example.com --dry-run=client -o yaml
```

| Name Form | Example | Best Use | Operational Risk |
|-----------|---------|----------|------------------|
| Short Service name | `web-svc` | Same-namespace calls where names are unambiguous | Can resolve to a same-name Service in the caller's namespace |
| Service plus namespace | `web-svc.default` | Cross-namespace calls in application config | Depends on the `svc.<cluster-domain>` search suffix |
| Full Service FQDN | `web-svc.default.svc.cluster.local` | Diagnostics and explicit cross-namespace references | Tied to the cluster domain (`cluster.local` by default) |
| Headless Service name | `web-svc.default.svc.cluster.local` | StatefulSets and direct peer discovery | Clients must handle multiple changing IPs and readiness delays |
| SRV record | `_http._tcp.web-svc.default.svc.cluster.local` | Discovering a named port and target together | Created only for named ports; clients must query SRV explicitly |
| ExternalName alias | `billing.default.svc.cluster.local` | Stable in-cluster CNAME for an external hostname | No proxying, ports, or health checks; not for raw IPv4 literals |

---

## CoreDNS Configuration and Customization

CoreDNS reads its plugin configuration (the **Corefile**) from the `coredns` ConfigMap in `kube-system` ([Customizing DNS Service](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/#coredns-configmap-options)).

```bash
# General syntax (read-only): inspect CoreDNS Deployment, Service, and Corefile.
kubectl get deployment coredns -n kube-system -o wide
kubectl get svc kube-dns -n kube-system
kubectl get configmap coredns -n kube-system -o jsonpath='{.data.Corefile}'
```

The Corefile below is the exact configuration kubeadm 1.37 writes for CoreDNS `v1.14.6` with cluster domain `cluster.local` ([kubeadm CoreDNS manifests](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/manifests.go), [kubeadm constants](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/constants/constants.go)). <!-- exam-version-literal: example 1.37 -->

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

| Plugin | Purpose | Troubleshooting Clue |
|--------|---------|----------------------|
| `kubernetes` | Answers Service, EndpointSlice, and Pod names for `cluster.local` and reverse lookups, with a 30-second response TTL here | Cluster names fail when API permissions, cluster domain, or plugin options are wrong |
| `forward` | Sends unmatched queries to resolvers in the CoreDNS Pod's `/etc/resolv.conf` (the node's), capped at 1000 concurrent upstream queries | External names fail when upstream resolvers or egress paths fail; exceeding `max_concurrent` returns `REFUSED` |
| `cache` | Caches upstream replies up to 30 seconds; kubeadm disables both positive (`success`) and negative (`denial`) caching for `cluster.local` | CoreDNS serves cluster names from its live API watch rather than its cache; clients may still cache for the 30-second TTL |
| `errors` | Logs query errors to stdout | Primary source for CoreDNS query failures when `log` is not enabled |
| `health` | Serves `/health` on port 8080 for the liveness probe; `lameduck 5s` delays shutdown by 5 seconds | Liveness probe failures restart the CoreDNS container |
| `ready` | Serves `/ready` on port 8181 once plugins such as `kubernetes` finish their initial API sync | Unready Pods have `conditions.ready: false` in `kube-dns` EndpointSlices |
| `prometheus` | Exposes Prometheus/OpenMetrics metrics on port 9153 | Tracks query volume, rcodes, cache hits, and reload failures |
| `loop` | Detects simple forwarding loops at startup and halts CoreDNS | Causes `CrashLoopBackOff` when node `/etc/resolv.conf` loops back to CoreDNS |
| `reload` | Checks the Corefile every 30 seconds (±15 seconds jitter) and reloads gracefully on changes | Applies ConfigMap edits without restarting Pods; see the listener-change caveat below |
| `loadbalance` | Randomizes the order of A, AAAA, and MX records in each reply | Spreads connections across multiple returned IPs |

### Key Behaviors in the kubeadm Corefile

- **Cluster zone caching is disabled:** Since kubeadm 1.32 ([kubeadm PR #128359](https://github.com/kubernetes/kubernetes/pull/128359)), kubeadm writes `disable success cluster.local` and `disable denial cluster.local` inside `cache 30` ([CoreDNS cache plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/cache/README.md)). CoreDNS answers cluster names from its live API watch once the informer receives the update, while external replies are cached for up to 30 seconds. <!-- exam-version-literal: historical 1.32 -->
- **Fallthrough on `kubernetes`:** With kubeadm's `fallthrough in-addr.arpa ip6.arpa`, reverse lookups that `kubernetes` cannot answer pass to `forward`, while missing names under `cluster.local` return an authoritative `NXDOMAIN` from `kubernetes` without falling through ([CoreDNS kubernetes plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/README.md)).
- **Plugin execution order:** CoreDNS executes plugins in the fixed order compiled into `plugin.cfg`, **not** the order written in the Corefile ([CoreDNS `plugin.cfg`](https://github.com/coredns/coredns/blob/v1.14.6/plugin.cfg)). In standard CoreDNS `v1.14.6`, `hosts` runs before `kubernetes`, and `kubernetes` runs before `forward`, regardless of where you place those blocks. The exception is multiple `forward` directives in one server block, which are evaluated in listed order ([CoreDNS forward plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/forward/README.md)).

### Custom `hosts` Entries and Stub Domains

To map a custom internal hostname cluster-wide or send one private domain to a dedicated DNS server, add an inline `hosts` block with `fallthrough` or a separate stub-domain server block ([CoreDNS hosts plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/hosts/README.md), [Configuration of Stub-domain and upstream nameserver](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/#configuration-of-stub-domain-and-upstream-nameserver-using-coredns)):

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

**Why `fallthrough` inside `hosts` is critical:** Without explicit zones, `hosts` is authoritative for the entire server block (`.` here) and runs before `kubernetes` in build order. If you omit `fallthrough`, any A or AAAA lookup not present in `hosts` stops at the `hosts` plugin instead of reaching `kubernetes` or `forward` — breaking cluster Service discovery. Because `hosts` has no SOA record to construct an `NXDOMAIN`, it returns `SERVFAIL` ([CoreDNS `hosts.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/hosts/hosts.go)). Note two traps: `hosts` still reads the CoreDNS container's `/etc/hosts` (so `localhost` still answers) and passes unmatched PTR lookups on even without `fallthrough`. Do not take either as proof that a missing `fallthrough` is harmless. Also, `hosts` can appear only once per server block ([CoreDNS hosts plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/hosts/README.md)).

For a **stub domain** (`corp.example.com:53`), CoreDNS routes queries to the server block with the most specific matching zone, sending `corp.example.com` queries to `10.0.0.53` (CoreDNS requires IP addresses, not FQDNs, for stub-domain nameservers in the documented Kubernetes configuration ([Customizing DNS Service](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/#example))).

### Reload Timing, Safety Limits, and Rollout Restarts

After you update the `coredns` ConfigMap, kubelet updates the mounted file on its periodic sync ([Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)), and each CoreDNS replica's `reload` plugin checks the Corefile every 30 seconds (±15 seconds jitter) ([CoreDNS reload plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/reload/README.md)). The Kubernetes documentation advises allowing up to two minutes for changes to take effect ([Customizing DNS Service](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/#coredns-configmap-options)).

```bash
# General syntax (read-only): check CoreDNS logs for reload hash or parse errors.
kubectl logs -n kube-system -l k8s-app=kube-dns --tail=20
```

When a Corefile parses cleanly, each replica logs `Running configuration SHA512 = ...` ([CoreDNS `reload.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/reload/reload.go)). When a new Corefile has a syntax error, `reload` logs `Corefile parse failed` or `Corefile changed but reload failed` and keeps serving the old configuration. Two caveats apply:

1. **Listener changes during failed reload:** As documented under [CoreDNS `reload` Bugs](https://github.com/coredns/coredns/blob/v1.14.6/plugin/reload/README.md#bugs), if an edit changes a listener port (such as `health` or `prometheus`) and the new port fails to bind, CoreDNS has already closed the old listener before aborting the reload. DNS queries continue, but `/health` or `/metrics` fails, which can then cause liveness probe restarts.
2. **Do not blindly restart after a bad edit:** A new CoreDNS container reads the broken Corefile at startup and crashes. On a kubeadm cluster (`replicas: 2`, `RollingUpdate` with `maxUnavailable: 1` ([kubeadm CoreDNS manifests](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/manifests.go))), running general syntax `kubectl rollout restart deployment DEPLOYMENT_NAME -n kube-system` after a syntax error creates crashing replacement Pods and stalls the rollout while leaving one old healthy replica serving. That cuts DNS capacity in half and removes redundancy; on a single-replica cluster or if the remaining old replica is restarted, cluster DNS stops completely. Lesson advice. Save the working Corefile before editing, confirm the new `SHA512` hash in logs, and never restart CoreDNS to work around a parse error.

In Task 6 and Task 7 of the Hands-On Exercise, you will save `Corefile.before`, apply a `hosts` block with `fallthrough`, verify every replica directly, and restore `Corefile.before`.

### NodeLocal DNSCache

Large clusters can add **NodeLocal DNSCache**, a caching agent running as a DaemonSet on cluster nodes ([Using NodeLocal DNSCache](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/#motivation)). Pods query the local node agent instead of traversing `iptables` DNAT for UDP DNS, reducing `conntrack` table pressure and races, and the agent can upgrade connections to CoreDNS to TCP. It complements CoreDNS rather than replacing it, and adds one more hop to check during DNS incidents.

---

## Debugging DNS Failures

Start DNS diagnosis by separating **one affected Pod** from **cluster-wide DNS**. Testing from your laptop proves nothing about cluster search domains, Pod `dnsPolicy`, or cluster NetworkPolicies.

The Kubernetes [Debugging DNS Resolution](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/#create-a-simple-pod-to-use-as-a-test-environment) guide uses `registry.k8s.io/e2e-test-images/agnhost:2.39` (`dnsutils`). That image includes BIND's `dig`, `nslookup`, and `host`, plus `curl` ([agnhost Dockerfile](https://github.com/kubernetes/kubernetes/blob/v1.37.0/test/images/agnhost/Dockerfile)). Because its container entrypoint is `/agnhost` (with default command `pause`), pass `--command` when overriding the command in `kubectl run`.

```text
DNS Issue?
    │
    ├── Step 1: Check the AFFECTED Pod first, then compare with a same-namespace debug Pod
    │   - Inspect affected Pod: /etc/resolv.conf, dnsPolicy, dnsConfig, hostNetwork, egress NetworkPolicies
    │   - Test from a fresh debug Pod in the SAME namespace
    │       │
    │       ├── Affected Pod works too? -> DNS works for that name; check endpoints, ports, policy, app
    │       ├── Fresh debug Pod works, affected Pod fails?
    │       │     -> CoreDNS works; fix affected Pod's dnsPolicy/dnsConfig, hostNetwork, or label-selected NetworkPolicy
    │       └── Both fail? -> Continue to Step 2
    │
    ├── Step 2: Check CoreDNS Pods AND kube-dns EndpointSlice readiness
    │   - CoreDNS Pods 1/1 Running?
    │   - kube-dns EndpointSlices have endpoints with conditions.ready == true?
    │       │
    │       └── Not ready or no ready endpoints? -> Check CoreDNS logs, Corefile, and system:coredns RBAC
    │
    ├── Step 3: Check CoreDNS logs and system:coredns ClusterRole
    │   - Look for Corefile parse errors, loop errors, or RBAC list/watch errors
    │   - Remember: unsynced CoreDNS fails /ready (Service queries time out; direct Pod query returns SERVFAIL)
    │
    └── Step 4: Separate cluster names from external names
        - Resolve kubernetes.default.svc.cluster.local vs an external name
            │
            ├── Cluster works, external fails -> Check forward plugin, node resolv.conf, upstream egress
            └── Both fail -> Check kube-dns reachability, CNI, NetworkPolicy port 53 (UDP & TCP)
```

Why Step 1 checks the affected Pod before trusting a fresh debug Pod: a fresh debug Pod in the same namespace gets `ClusterFirst`, default labels, and no custom `dnsConfig`. If the affected Pod sets `dnsPolicy: None`, runs with `hostNetwork: true` without `ClusterFirstWithHostNet`, or matches a label-selected egress `NetworkPolicy` that omits port 53, the fresh debug Pod will resolve names cleanly while the affected Pod still fails ([Pod's DNS Policy](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-s-dns-policy), [The NetworkPolicy resource](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#networkpolicy-resource)).

Why Step 2 checks `conditions.ready` on `kube-dns` EndpointSlices: CoreDNS's `/ready` probe returns ready only after `k.APIConn.HasSynced()` is true ([CoreDNS `ready.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/ready.go)). If CoreDNS loses `list`/`watch` RBAC permissions at startup (for example on `services`, `endpointslices.discovery.k8s.io`, or `namespaces`), its Pod stays unready, so its IP can appear in a `kube-dns` EndpointSlice with `conditions.ready: false` while `kube-proxy` routes no Service traffic to it (causing timeouts through `kube-dns`). Querying that unsynced CoreDNS Pod IP directly returns `SERVFAIL` ([CoreDNS `handler.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/handler.go)). If RBAC permissions are revoked **after** initial sync has already completed, `HasSynced()` stays true on running Pods, so CoreDNS continues serving from its local cache — returning stale answers for existing Services and `NXDOMAIN` for newly created Services while logging RBAC watch errors ([Does CoreDNS have sufficient permissions?](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/#does-coredns-have-sufficient-permissions)); `SERVFAIL` recurs only on CoreDNS Pods that start or restart without completing sync.

### Lookup Tools: `dig`, `nslookup`, and BusyBox Caveats

- **`dig` skips `/etc/resolv.conf` search domains unless you pass `+search`.** Running `dig web-svc` asks for the top-level name `web-svc.` and gets no cluster answer; `dig +search web-svc` applies the search list. `nslookup` and `host` apply the search list by default.
- **BusyBox `nslookup` ignores `ndots` and skips search domains for any name with a dot.** In BusyBox `1.36.1` (`add_query_with_search` in [`networking/nslookup.c`](https://github.com/mirror/busybox/blob/1_36_1/networking/nslookup.c)), `strchr(dname, '.')` bypasses `search` completely. From a `busybox:1.36` Pod, `nslookup web` can succeed while `nslookup web.default` returns `NXDOMAIN` even though cluster DNS is healthy and `wget -O - http://web.default/` succeeds via the C library resolver. Retest dotted short names with the full FQDN or with `agnhost:2.39`.

```bash
# General syntax: preview creating a debug Pod (dry-run only; changes nothing).
kubectl run DNS_TEST -n NAMESPACE --restart=Never --dry-run=client -o yaml \
  --image=registry.k8s.io/e2e-test-images/agnhost:2.39

# General syntax (read-only) against an existing Pod named POD_NAME in NAMESPACE:
kubectl exec -n NAMESPACE POD_NAME -- cat /etc/resolv.conf
kubectl exec -n NAMESPACE POD_NAME -- dig +search SERVICE_NAME
kubectl exec -n NAMESPACE POD_NAME -- dig SERVICE_NAME.NAMESPACE.svc.cluster.local
kubectl exec -n NAMESPACE POD_NAME -- nslookup kubernetes.default.svc.cluster.local
# Query a CoreDNS Pod IP directly (bypasses /etc/resolv.conf and kube-dns):
kubectl exec -n NAMESPACE POD_NAME -- dig @COREDNS_POD_IP kubernetes.default.svc.cluster.local

# General syntax: preview deleting a temporary debug Pod (dry-run only).
kubectl delete pod DNS_TEST -n NAMESPACE --dry-run=client
```

```bash
# General syntax (read-only): inspect CoreDNS logs, ClusterRole, and EndpointSlice readiness.
kubectl logs -n kube-system -l k8s-app=kube-dns --tail=50
kubectl describe clusterrole system:coredns
kubectl get endpointslices -n kube-system -l kubernetes.io/service-name=kube-dns -o yaml
```

To verify whether queries reach CoreDNS at all, the [Debugging DNS Resolution](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/#are-dns-queries-being-received-processed) guide temporarily adds the `log` plugin inside `.:53 { ... }` in the `coredns` ConfigMap. Remember to remove `log` afterward because it logs every DNS query.

Note that `kubeadm`'s `system:coredns` ClusterRole grants `list` and `watch` on `endpoints`, `services`, `pods`, `namespaces`, and `endpointslices.discovery.k8s.io` ([kubeadm CoreDNS manifests](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/manifests.go)). Under the default `pods insecure`, CoreDNS does not start a Pod informer, so missing `pods` RBAC alone does not prevent initial sync or cause `SERVFAIL` unless you switch to `pods verified` ([CoreDNS kubernetes controller](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/controller.go)).

### Documented Known Issues

Two host/container pitfalls in Kubernetes {{exam-version cka}} are documented in [Debugging DNS Resolution: Known issues](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/#known-issues):

- **`systemd-resolved` forwarding loops:** On Linux nodes running `systemd-resolved`, `/etc/resolv.conf` can point at a local stub (`127.0.0.53`), triggering CoreDNS's `loop` plugin to halt the Pod (`CrashLoopBackOff`). On real nodes, operators configure kubelet's `--resolv-conf` flag to point at the upstream resolver file (such as `/run/systemd/resolve/resolv.conf`, which `kubeadm` detects automatically).
- **Old Alpine base images (`<= 3.17`):** Before musl `1.2.4` (Alpine `3.18+`), musl's stub resolver lacked TCP fallback for DNS responses larger than 512 bytes. Upgrade affected container images to Alpine `3.18` or newer.

### Symptom-to-Cause Diagnostic Table

| Symptom | Likely Cause | How to Confirm | Next Step |
|---------|--------------|----------------|-----------|
| `NXDOMAIN` | Wrong Service name, wrong namespace, search-domain mismatch, unready headless Pod, BusyBox `nslookup` dot limit, or post-sync CoreDNS RBAC revocation for a newly created Service | Query the full FQDN with `dig`, list Services and EndpointSlices in the target namespace, and check CoreDNS logs for RBAC watch errors | Fix the name, qualify with namespace, check readiness, fix `system:coredns` RBAC, or retest with `agnhost:2.39` |
| Timeout | CoreDNS unreachable, unready `kube-dns` endpoints (`conditions.ready: false`), NetworkPolicy blocking port 53, or CNI failure | Check CoreDNS Pod `READY`, `kube-dns` EndpointSlice `conditions.ready`, and query a ready CoreDNS Pod IP directly | Repair CoreDNS readiness/RBAC, add UDP+TCP port 53 egress rule, or inspect CNI |
| `SERVFAIL` | Missing `fallthrough` in custom `hosts`, unsynced CoreDNS queried directly, or failing upstream resolver | Read CoreDNS logs, inspect the Corefile, and compare `kubernetes.default.svc.cluster.local` against an external name | Restore `fallthrough`, fix `system:coredns` RBAC on unsynced Pods, or fix upstream forwarders |
| Wrong IP returned | Same-name Service shadowing in caller namespace, headless multi-IP answer, or stale client cache | Compare resolved IP against `kubectl get svc` and `kubectl get endpointslices` | Qualify the Service with its namespace or account for client TTL/connection pooling |
| External domains fail while cluster names work | Broken `forward` plugin, node `/etc/resolv.conf`, or blocked upstream egress | Confirm `kubernetes.default.svc.cluster.local` works while `example.com` fails; check CoreDNS logs | Inspect CoreDNS `forward`, node resolvers, and egress firewall/NetworkPolicy |

When DNS returns the right IP, stop troubleshooting DNS and inspect the next layers: Service selector, EndpointSlice readiness, `port` vs `targetPort`, NetworkPolicy, and client-side DNS caches or long-lived connection pools.

```bash
# General syntax (read-only): inspect Service and EndpointSlices after DNS succeeds.
kubectl get svc SERVICE_NAME -n NAMESPACE
kubectl get endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME -o wide
kubectl describe svc SERVICE_NAME -n NAMESPACE
```

---

## DNS Policies and Custom `dnsConfig`

A Pod's `spec.dnsPolicy` controls what kubelet writes into `/etc/resolv.conf` ([Pod's DNS Policy](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-s-dns-policy)):

| Policy | Behavior | When to Use |
|--------|----------|-------------|
| `ClusterFirst` | Sends queries to cluster DNS (default when `dnsPolicy` is omitted). **Falls back to `Default` behavior when `hostNetwork: true` is set.** | Standard application Pods |
| `Default` | Inherits the node's resolver settings (**not** the default `dnsPolicy`) | Node-level workloads that intentionally follow host DNS (such as CoreDNS itself) |
| `ClusterFirstWithHostNet` | Uses cluster DNS even when `hostNetwork: true` is set (Linux only; unsupported on Windows) | Host-networked agents that still need Kubernetes Service discovery |
| `None` | Ignores Kubernetes DNS settings; uses only `spec.dnsConfig`, which must list at least one `nameservers` entry | Custom nameservers, search lists, or resolver options without cluster defaults |

**Immutability note:** `spec.dnsPolicy` and `spec.dnsConfig` cannot be patched on a running Pod ([Pod update and replacement](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement)). For controller-managed Pods (Deployments, DaemonSets, StatefulSets), update the Pod template so replacement Pods receive the new policy; for a standalone Pod, delete and recreate it, then verify `/etc/resolv.conf` on the replacement Pod.

```yaml
# Host-networked Pod that still resolves Kubernetes Services.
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

`spec.dnsConfig` works with **any** `dnsPolicy` ([Pod's DNS Config](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-dns-config)). With `ClusterFirst`, `Default`, or `ClusterFirstWithHostNet`, its `nameservers` (at most 3), `searches` (at most 32 domains and 2048 total characters), and `options` are merged with the policy's base settings (duplicates removed). With `None`, `dnsConfig` is the entire resolver configuration and must include at least one nameserver. You can therefore keep `ClusterFirst` and lower `ndots` without replacing CoreDNS, or use `None` to take complete control:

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

Beware of pointing `dnsPolicy: None` solely at public resolvers such as `1.1.1.1`: external lookups succeed, while `*.svc.cluster.local` Service names fail because public resolvers know nothing about your cluster.

**NetworkPolicy interaction:** When an egress `NetworkPolicy` isolates a Pod, it blocks DNS too unless you explicitly allow UDP and TCP port 53 to CoreDNS ([Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#networkpolicy-resource)). Allow both UDP and TCP port 53, because large DNS responses (such as headless Services with many endpoints) fall back to TCP.

---

## Patterns & Anti-Patterns

Lesson advice. Keep DNS predictable by scoping overrides narrowly and making cross-namespace dependencies explicit.

| Pattern | When to Use It | Why It Works | Tradeoff |
|---------|----------------|--------------|----------|
| Namespace-qualified Service names (`svc.ns`) | Shared dependencies and cross-namespace calls | Prevents same-name local Services from shadowing the target | Depends on `svc.<cluster-domain>` in the search list |
| Full FQDNs in diagnostics | Incident response and CKA tasks | Eliminates search-domain and `ndots` ambiguity | Tied to the cluster domain (`cluster.local` by default) |
| Headless Service for stable peers | StatefulSets and peer-to-peer protocols | Exposes individual Pod identities instead of one virtual IP | Clients must handle multiple changing IPs and readiness (`publishNotReadyAddresses` if needed) |
| CoreDNS edit with saved rollback | Cluster-wide `hosts` rules or stub domains | Protects cluster discovery if a Corefile edit misbehaves | Requires verifying reload across every CoreDNS replica |
| NodeLocal DNSCache | High-QPS clusters with UDP conntrack pressure | Answers cached queries locally and upgrades upstream queries to TCP | Adds a DaemonSet hop to monitor and troubleshoot |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Setting `dnsPolicy: Default` on app Pods | Pod uses the node resolver, which normally cannot resolve `*.svc.cluster.local` | Keep `ClusterFirst` unless the Pod intentionally needs node DNS |
| Keeping `ClusterFirst` with `hostNetwork: true` | `ClusterFirst` silently falls back to `Default`, breaking Service discovery | Set `dnsPolicy: ClusterFirstWithHostNet` in the Pod template and replace the Pod |
| Bare short names across namespaces | A same-name local Service shadows the intended target | Use `service.namespace` or the full FQDN |
| Omitting `fallthrough` in a CoreDNS `hosts` block | Unmatched A/AAAA lookups (including cluster Services) fail with `SERVFAIL` | Include `fallthrough` inside `hosts { ... }` |
| Restarting CoreDNS after a broken Corefile edit | Replacement Pods crash and stall the rollout, cutting healthy replicas in half (or to zero on 1 replica) | Fix or revert the ConfigMap, wait for the `SHA512` reload log line, and verify |
| Stopping DNS diagnosis after a fresh debug Pod works | Misses per-Pod `dnsPolicy`, `dnsConfig`, `hostNetwork`, or label-selected egress NetworkPolicy faults | Check the affected Pod's `/etc/resolv.conf` and policies too |
| Trusting BusyBox `nslookup` on `service.namespace` | BusyBox `nslookup` skips the search list for any name containing a dot | Retest with the full FQDN or `agnhost:2.39` |
| Changing CoreDNS when DNS already resolves the right IP | Risks cluster-wide impact without fixing Service selectors, ports, NetworkPolicy, or app timeouts | Verify EndpointSlices, ports, and connectivity next |

---

## Decision Framework

Lesson advice. Choose the smallest change that matches the layer you proved is broken.

```text
Start with the failing name in the affected Pod
    │
    ├── Does the full FQDN work in the affected Pod?
    │       ├── Yes -> Short-name shadowing, search list, ndots, or lookup tool (e.g. BusyBox)
    │       └── No  -> Compare with a fresh debug Pod in the same namespace
    │
    ├── Does the fresh debug Pod resolve the full FQDN?
    │       ├── Yes -> Fault is local to the affected Pod (dnsPolicy, dnsConfig, hostNetwork, NetworkPolicy)
    │       └── No  -> Test kubernetes.default.svc.cluster.local from the debug Pod
    │
    ├── Does kubernetes.default.svc.cluster.local resolve?
    │       ├── Yes -> CoreDNS kubernetes plugin works; check target Service, namespace, EndpointSlices
    │       └── No  -> Check CoreDNS Pods, kube-dns EndpointSlice readiness, logs, Corefile, RBAC
    │
    └── Do external names fail while cluster names work?
            ├── Yes -> Check CoreDNS forward plugin, node resolv.conf, upstream egress
            └── No  -> DNS is healthy; move to Service ports, EndpointSlices, NetworkPolicy, app
```

| Situation | Prefer This | Avoid This | Reason |
|-----------|-------------|------------|--------|
| Same-namespace call | Short Service name | Hardcoding `cluster.local` everywhere | Readable when namespace ownership is clear |
| Cross-namespace call | `service.namespace` or full FQDN | Bare Service name | Search domains try the caller's namespace first |
| Host-networked agent needing Services | `ClusterFirstWithHostNet` | `ClusterFirst` or `Default` | `ClusterFirst` falls back to `Default` under `hostNetwork: true` |
| Slow external lookups from search attempts | Trailing dot or scoped `dnsConfig` `ndots` | Replacing CoreDNS cluster-wide | Avoids extra search-domain queries without affecting other workloads |
| Cluster-wide custom hostname | Small CoreDNS `hosts` block with `fallthrough` (or stub domain) + saved rollback | Per-Pod `/etc/hosts` hacks | Central, versionable, and reversible |
| Alias for an external hostname | `type: ExternalName` Service | Duplicating external hostnames in every app | One in-cluster CNAME target (never use raw IPv4 literals) |
| Stateful peer discovery | Headless Service + StatefulSet (`publishNotReadyAddresses: true` if peers bootstrap before Ready) | Hardcoded Pod IPs | Stable peer DNS identities survive Pod rescheduling |

---

## Did You Know?

- **CoreDNS reached GA for Kubernetes cluster DNS in 1.11 (when kubeadm made it the default) and became the default Kubernetes DNS server in 1.13** ([CoreDNS GA blog](https://kubernetes.io/blog/2018/07/10/coredns-ga-for-kubernetes-cluster-dns/), [Kubernetes 1.13 announcement](https://kubernetes.io/blog/2018/12/03/kubernetes-1-13-release-announcement/)), replacing the multi-container `kube-dns` Pod with a single plugin-driven binary. <!-- exam-version-literal: historical 1.11 1.13 -->
- **The DNS Service is still named `kube-dns` and CoreDNS Pods still carry `k8s-app=kube-dns`** ([Customizing DNS Service](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/#introduction)), preserving compatibility with scripts and policies written for the original add-on.
- **Kubelet writes `options ndots:5` by default into Linux `ClusterFirst` Pods** (unless overridden by `dnsConfig` or bypassed via `hostNetwork: true` fallback to `Default`) ([kubelet DNS configurer](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/network/dns/dns.go)), causing two-dot external names like `api.example.com` to walk the search list first.
- **kubeadm's Corefile disables caching for `cluster.local`** ([kubeadm CoreDNS manifests](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/manifests.go)), so CoreDNS serves cluster names from its live API watch while still caching external replies for up to 30 seconds.

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Using a bare Service name across namespaces | Search domains try the caller's namespace first, so a local Service shadows the target | Use `service.namespace` or the full FQDN |
| Checking only that CoreDNS Pods exist or that IPs appear in EndpointSlices | An unsynced CoreDNS Pod can fail `/ready` and sit in EndpointSlices with `conditions.ready: false` | Check Pod `READY`, EndpointSlice `conditions.ready`, CoreDNS logs, and a live lookup |
| Trusting a fresh debug Pod as proof the affected Pod's DNS works | The affected Pod may have custom `dnsPolicy`/`dnsConfig`, `hostNetwork: true`, or a label-selected egress NetworkPolicy | Inspect the affected Pod's `/etc/resolv.conf`, spec, and matching NetworkPolicies |
| Setting `dnsPolicy: Default` on ordinary Pods | `Default` is not the default; it inherits node DNS, which normally cannot resolve cluster Services | Use `ClusterFirst` unless host-like DNS is intended |
| Patching `spec.dnsPolicy` on a running Pod | `spec.dnsPolicy` is immutable on an existing Pod | Update the controller's Pod template (or recreate a standalone Pod) and check the replacement Pod |
| Omitting `fallthrough` in a CoreDNS `hosts` block | `hosts` runs before `kubernetes` and returns `SERVFAIL` for unmatched A/AAAA lookups (including cluster Services) | Keep `fallthrough` inside `hosts { ... }` and test a cluster Service right after the reload completes |
| Restarting CoreDNS right after a broken Corefile edit | New Pods crash at startup and stall the rollout, leaving fewer healthy replicas (or none if single-replica) | Fix or revert the ConfigMap, wait up to 2 minutes for reload logs, and verify before restarting |
| Assuming dashed-IP service records work for StatefulSet Pods | CoreDNS registers `<hostname>.<svc>.<ns>.svc.<domain>` when an endpoint has a `hostname`, and unready Pods need `publishNotReadyAddresses: true` | Query `<pod-hostname>.<headless-svc>.<ns>.svc.cluster.local` and check readiness |
| Trusting BusyBox `nslookup` `NXDOMAIN` for `service.namespace` | BusyBox `nslookup` skips the search list for any name containing a dot | Retest with the full FQDN or `agnhost:2.39` |

---

## Quiz

<details>
<summary>Question 1: Your team reports that <code>curl api</code> from namespace <code>team-a</code> reaches the wrong application after another team created a local <code>api</code> Service. What should you check and change?</summary>

Confirm the caller namespace and `/etc/resolv.conf` in the affected Pod. Because `api` is a bare relative name, the resolver expands `api.team-a.svc.cluster.local` first, so the local Service shadows `api` in another namespace. Update the client configuration to `api.shared` (or `api.shared.svc.cluster.local`) and verify from `team-a`. Do not edit CoreDNS: search-domain expansion is working as designed.

</details>

<details>
<summary>Question 2: After a cluster change, Pods time out resolving Service names even though <code>kubectl get pods -n kube-system -l k8s-app=kube-dns</code> shows CoreDNS Pods present. What do you check next?</summary>

Check the `READY` column on the CoreDNS Pods and `conditions.ready` in the `kube-dns` EndpointSlices (an unsynced CoreDNS Pod can still appear in EndpointSlices with `conditions.ready: false`, so `kube-proxy` sends it no traffic). Then read CoreDNS logs and `kubectl describe clusterrole system:coredns` for Corefile, `loop`, or RBAC `list`/`watch` errors, and test `kubernetes.default.svc.cluster.local` both through `kube-dns` and directly against a CoreDNS Pod IP.

</details>

<details>
<summary>Question 3: You added a CoreDNS <code>hosts</code> block for <code>legacy-api.internal</code> below the <code>kubernetes</code> block, and normal Service lookups now return <code>SERVFAIL</code>. Why?</summary>

The `hosts` block is missing `fallthrough`. Its position in the Corefile does not change execution order: CoreDNS runs plugins in the build-time order from `plugin.cfg`, where `hosts` runs before `kubernetes`. Without explicit zones, `hosts` is authoritative for `.` and stops unmatched A/AAAA lookups; because it has no SOA record to construct an `NXDOMAIN`, it returns `SERVFAIL`. Add `fallthrough` (or restore your saved Corefile), wait for the reload log line, and verify both `legacy-api.internal` and `kubernetes.default.svc.cluster.local`.

</details>

<details>
<summary>Question 4: A host-networked monitoring agent with no <code>dnsPolicy</code> resolves <code>example.com</code> but cannot resolve <code>kubernetes.default.svc.cluster.local</code>. Why, and how do you apply the fix?</summary>

Omitting `dnsPolicy` selects `ClusterFirst`, and kubelet makes `ClusterFirst` fall back to `Default` (the node's resolver) when `hostNetwork: true` is set. Because `spec.dnsPolicy` is immutable on a running Pod, update the workload controller's Pod template (for example, the DaemonSet) to set `dnsPolicy: ClusterFirstWithHostNet` — or delete and recreate the Pod if it is standalone — then inspect `/etc/resolv.conf` on the replacement Pod to confirm the `kube-dns` IP and cluster search domains.

</details>

<details>
<summary>Question 5: A Pod resolves <code>web.default.svc.cluster.local</code> to the right ClusterIP, but HTTP requests to <code>web:8080</code> time out. Why should you leave CoreDNS alone?</summary>

DNS has already done its job for that name. The timeout belongs to a later layer: a Service `port`/`targetPort` mismatch, unready or empty EndpointSlices, a `NetworkPolicy`, or an application not listening on that port. Inspect the Service, EndpointSlices, and Pod readiness before touching shared cluster DNS.

</details>

<details>
<summary>Question 6: External lookups such as <code>api.example.com</code> are slow from Linux Pods, while Service lookups are fast. What resolver setting should you inspect?</summary>

Check `options ndots:5` and the `search` list in `/etc/resolv.conf`. With `ndots:5`, `api.example.com` (two dots) is tried against the search domains in `/etc/resolv.conf` before the final absolute lookup. Where appropriate, use a trailing dot (`api.example.com.`) in application configuration or add a scoped `dnsConfig.options` entry with a lower `ndots` value on the affected workload, keeping in mind that lowering `ndots` also changes relative-name expansion.

</details>

<details>
<summary>Question 7: A StatefulSet needs peers to discover each other by stable DNS names such as <code>db-0.db-headless.default.svc.cluster.local</code>, including while initializing before passing readiness probes. What Service settings do you need?</summary>

Create a headless Service (`clusterIP: None`) matching `spec.serviceName` so each Pod receives `<pod-name>.<service>.<ns>.svc.cluster.local` (and SRV records for any named ports). Because Kubernetes omits unready Pods from headless DNS answers by default, also set `publishNotReadyAddresses: true` on the headless Service so peers can resolve each other during bootstrap before becoming Ready.

</details>

<details>
<summary>Question 8: After a typo broke the CoreDNS Corefile, cluster DNS still answers. A teammate suggests running general syntax <code>kubectl rollout restart deployment DEPLOYMENT_NAME -n kube-system</code> to force the update. What happens if they do, and what should you do instead?</summary>

Do not restart. The `reload` plugin failed to parse the new Corefile, logged `Corefile parse failed` (or `Corefile changed but reload failed`), and kept serving the previous working configuration. Starting new Pods forces them to boot with the broken Corefile and crash. On a default kubeadm 2-replica Deployment (`maxUnavailable: 1`), the rollout stalls with crashing replacement Pods and leaves only one old replica serving (losing redundancy — and a 1-replica cluster or eviction of the last old replica causes a complete DNS outage). Fix or restore the ConfigMap instead, wait up to two minutes for `Running configuration SHA512 = ...` in the logs, and verify resolution.

</details>

---

## Hands-On Exercise

In this exercise you create an isolated kind cluster pinned to Kubernetes `v1.37.0` (CoreDNS `v1.14.6`), inspect the cluster DNS baseline, test short-name, namespace-qualified, FQDN, headless, SRV, Pod, and ExternalName lookups, override a Pod's resolver with `dnsPolicy: None`, and perform a safe Corefile edit with full rollback verification. Every workload Pod you create in this exercise runs `registry.k8s.io/e2e-test-images/agnhost:2.39` — the image documented in [Debugging DNS Resolution](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/#create-a-simple-pod-to-use-as-a-test-environment) — which includes BIND `dig`, `nslookup`, `curl`, and the `netexec` HTTP server. First-time image pulls require internet access.

Every exercise block below is verified in CI by **Lab proofs on kind** (`scripts/labs/proofs/cka-3.3-dns.json`). Try each task from its **Goal** and **Hint** before opening **Solution**, then run the **Check** block to inspect the live state and compare it with the expected output.

### Setup

You need a fresh Bash session with `docker` (running daemon), `kind` (`v0.33.0`), `kubectl` (client minor `1.36` to `1.38`, within the one-minor [Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) for Kubernetes `1.37`), `env`, `mktemp`, `awk`, `cat`, `diff`, `find`, `grep`, `mv`, `sed`, `sort`, and `tr`.

Setup checks every tool and prerequisite **before** creating a directory or setting any `DNSLAB_*` variable. The `dnslab` wrapper and Setup's own `kubectl` calls set `KUBERC=off` and `KUBECTL_KUBERC=false` so personal `kuberc` defaults and aliases cannot redirect or alter lab commands ([kubectl User Preferences (kuberc)](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/)). Setup creates a private folder under `/tmp/cka-dnslab.*`, derives a unique kind cluster name from that folder's suffix, checks that no cluster with that name already exists, writes the Docker daemon ID to `docker-id`, and creates the cluster with `--kubeconfig "$DNSLAB_DIR/kubeconfig"`. It sets `DNSLAB_CREATED` **only** after `kind create cluster` succeeds, and sets `DNSLAB_READY` (unlocking `dnslab`) **only** after the cluster reports server version `v1.37.0`, CoreDNS rolls out, and `kube-dns` exposes 2 ready endpoints. Your default kubeconfig and `kubectl` cache are never touched.

```bash
dnslab() {
  [[ -n ${DNSLAB_READY:-} && $DNSLAB_READY == "${DNSLAB_CLUSTER:-}" && -d ${DNSLAB_DIR:-} ]] || {
    echo "Run Setup and wait for DNSLAB_READY first." >&2; return 1;
  }
  KUBERC=off KUBECTL_KUBERC=false command kubectl \
    --kubeconfig "${DNSLAB_DIR:?run Setup first}/kubeconfig" \
    --cache-dir "${DNSLAB_DIR:?run Setup first}/cache" \
    --context "kind-${DNSLAB_CLUSTER:?run Setup first}" "$@"
}
dnslab_count() { local out; out=$("$@") || return; grep -c . <<<"$out" || true; }
dnslab_until() {  # usage: dnslab_until <seconds> is|not|contains <value> <command...>
  local limit=$1 mode=$2 want=$3 out rc waited=0
  shift 3
  while :; do
    rc=0
    out=$("$@") || rc=$?
    if [[ $rc -eq 0 && ( ( $mode == is && $out == "$want" ) || ( $mode == not && $out != *"$want"* ) || ( $mode == contains && $out == *"$want"* ) ) ]]; then
      echo "PASS ($mode '$want') after ${waited}s: $*"
      return 0
    fi
    if (( waited >= limit )); then
      echo "FAIL: expected output that $mode '$want', got exit $rc and output '$out': $*" >&2
      return 1
    fi
    sleep 2
    waited=$((waited + 2))
  done
}
dnslab_must_fail() {  # usage: dnslab_must_fail '<text the error must contain>' <command...>
  local out
  if out=$("${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
dnslab_corefile() {  # usage: dnslab_corefile <Corefile path>
  dnslab --namespace kube-system create configmap coredns --from-file=Corefile="$1" \
    --dry-run=client -o yaml > "${DNSLAB_DIR:?run Setup first}/coredns-configmap.yaml" &&
    dnslab --namespace kube-system replace -f "${DNSLAB_DIR:?run Setup first}/coredns-configmap.yaml"
}
dnslab_coredns_wait() {  # usage: dnslab_coredns_wait is|not <value> <name>
  local mode=$1 val=$2 name=$3 want pods ip
  want=$(dnslab --namespace kube-system get deployment coredns -o jsonpath='{.spec.replicas}') && [[ $want =~ ^[1-9][0-9]*$ ]] || return 1
  pods=$(dnslab --namespace kube-system get pods -l k8s-app=kube-dns -o jsonpath='{.items[*].status.podIP}') || return 1
  set -f -- $pods
  [[ $# -eq $want ]] || { echo "Expected $want CoreDNS Pod IPs, found $#" >&2; return 1; }
  for ip; do dnslab_until 180 "$mode" "$val" dnslab --namespace dns-lab exec client -- dig +short "@$ip" "$name" || return 1; done
}
_dnslab_setup() {
  local tool missing="" minor clusters dir cluster
  if [[ -n ${DNSLAB_CREATED:-} || -n ${DNSLAB_READY:-} || -n ${DNSLAB_DIR:-} ]]; then
    echo "This shell already records lab cluster '${DNSLAB_CLUSTER:-unknown}'; run the Cleanup block first." >&2
    return 1
  fi
  for tool in docker kind kubectl env mktemp awk cat diff find grep mv sed sort tr; do
    command -v "$tool" >/dev/null 2>&1 || missing+="$tool "
  done
  if [[ -n $missing ]]; then
    echo "Missing required tool(s): ${missing% }; install them and re-run Setup." >&2
    return 1
  fi
  minor=$(KUBERC=off KUBECTL_KUBERC=false command kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
  if [[ -z $minor || $minor -lt 36 || $minor -gt 38 ]]; then
    echo "kubectl client minor '${minor:-unknown}' is outside 1.36-1.38; install a supported client and re-run Setup." >&2
    return 1
  fi
  if ! docker info >/dev/null 2>&1; then
    echo 'This lab needs a running Docker daemon; start Docker and re-run Setup.' >&2
    return 1
  fi
  if ! DNSLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $DNSLAB_DOCKER_ID ]]; then
    unset DNSLAB_DOCKER_ID
    echo 'Docker reported no daemon ID; check your Docker context and re-run Setup.' >&2
    return 1
  fi
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null); then
    unset DNSLAB_DOCKER_ID
    echo 'Cannot list kind clusters; check Docker access and re-run Setup.' >&2
    return 1
  fi
  if ! dir=$(mktemp -d /tmp/cka-dnslab.XXXXXXXX); then
    unset DNSLAB_DOCKER_ID
    return 1
  fi
  cluster="cka-dnslab-$(printf %s "${dir##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')"
  if grep -qx -- "$cluster" <<<"$clusters"; then
    rmdir -- "$dir" 2>/dev/null || true
    unset DNSLAB_DOCKER_ID
    echo "Cluster name $cluster already exists; re-run Setup for a new name." >&2
    return 1
  fi
  DNSLAB_DIR=$dir
  if ! { [[ ${DNSLAB_DIR:-} =~ ^/tmp/cka-dnslab\.[[:alnum:]]{8}$ && -d $DNSLAB_DIR && -n ${DNSLAB_DOCKER_ID:-} ]] && printf '%s\n' "$DNSLAB_DOCKER_ID" > "$DNSLAB_DIR/docker-id"; }; then
    rmdir -- "${DNSLAB_DIR:?run Setup first}" 2>/dev/null || true
    unset DNSLAB_DIR DNSLAB_DOCKER_ID
    echo "Failed to write docker-id in $dir; free space or permissions in /tmp and re-run Setup." >&2
    return 1
  fi
  DNSLAB_CLUSTER=$cluster
  unset DNSLAB_CREATED DNSLAB_READY
  printf 'DNSLAB_DIR=%s\nDNSLAB_CLUSTER=%s\nDNSLAB_DOCKER_ID=%s\n' "$DNSLAB_DIR" "$DNSLAB_CLUSTER" "$DNSLAB_DOCKER_ID"
  if ! KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster \
      --name "${DNSLAB_CLUSTER:?run Setup first}" \
      --kubeconfig "${DNSLAB_DIR:?run Setup first}/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5; then
    if clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null) && ! grep -qx -- "$DNSLAB_CLUSTER" <<<"$clusters"; then
      [[ ${DNSLAB_DIR:-} =~ ^/tmp/cka-dnslab\.[[:alnum:]]{8}$ && -d $DNSLAB_DIR && -n ${DNSLAB_DOCKER_ID:-} ]] &&
        rm -f -- "${DNSLAB_DIR:?run Setup first}/kubeconfig" "${DNSLAB_DIR:?run Setup first}/kubeconfig.lock" &&
        { rm -f -- "$DNSLAB_DIR/docker-id" && rmdir -- "$DNSLAB_DIR" && unset DNSLAB_DIR DNSLAB_CLUSTER DNSLAB_DOCKER_ID || { printf '%s\n' "$DNSLAB_DOCKER_ID" > "$DNSLAB_DIR/docker-id"; false; }; }
      echo "Cluster creation failed and no cluster was left; fix the cause above and re-run Setup." >&2
    else
      echo "Cluster creation failed; confirm '$DNSLAB_CLUSTER' in 'KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters', then set DNSLAB_CREATED=$DNSLAB_CLUSTER and run the Cleanup block before re-running Setup." >&2
    fi
    return 1
  fi
  DNSLAB_CREATED=$DNSLAB_CLUSTER
  if ! KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${DNSLAB_DIR:?run Setup first}/kubeconfig" --cache-dir "${DNSLAB_DIR:?run Setup first}/cache" \
      --context "kind-${DNSLAB_CLUSTER:?run Setup first}" version | grep -Fx 'Server Version: v1.37.0' >/dev/null ||
     ! KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${DNSLAB_DIR:?run Setup first}/kubeconfig" --cache-dir "${DNSLAB_DIR:?run Setup first}/cache" \
      --context "kind-${DNSLAB_CLUSTER:?run Setup first}" -n kube-system rollout status deployment/coredns --timeout=180s ||
     ! dnslab_until 120 is 2 dnslab_count env KUBERC=off KUBECTL_KUBERC=false kubectl --kubeconfig "${DNSLAB_DIR:?run Setup first}/kubeconfig" --cache-dir "${DNSLAB_DIR:?run Setup first}/cache" \
      --context "kind-${DNSLAB_CLUSTER:?run Setup first}" -n kube-system get endpointslices -l kubernetes.io/service-name=kube-dns -o jsonpath='{range .items[*].endpoints[?(@.conditions.ready==true)]}{.addresses[0]}{"\n"}{end}'; then
    echo "Cluster DNS did not become ready; run the Cleanup block, then re-run Setup." >&2
    return 1
  fi
  DNSLAB_READY=$DNSLAB_CLUSTER
  printf 'DNSLAB_READY=%s\n' "$DNSLAB_READY"
}
_dnslab_setup
```

Continue only when you see `DNSLAB_READY=cka-dnslab-...`. Save the `DNSLAB_DIR`, `DNSLAB_CLUSTER`, and `DNSLAB_DOCKER_ID` lines for Cleanup.

- **If Setup stops before creating a cluster** (missing tool, unsupported `kubectl` minor, Docker down, `/tmp` error, or `kind create cluster` failed with no cluster left): Setup leaves no lab state behind; fix the reported cause and re-run Setup directly.
- **If `kind create cluster` stopped partway and left `$DNSLAB_CLUSTER` listed** in `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters`: confirm that listing shows `$DNSLAB_CLUSTER`, run `DNSLAB_CREATED=$DNSLAB_CLUSTER` and the [Cleanup](#cleanup) block, then re-run Setup.
- **If Setup stops after `kind create cluster` succeeded** (`DNSLAB_CREATED` is set, `DNSLAB_READY` is not): run the [Cleanup](#cleanup) block to remove the cluster and folder, then re-run Setup.

---

### Task 1: Read the Cluster DNS Baseline and Start a Client Pod

**Goal:** Inspect the `kube-dns` Service, its EndpointSlices, the `coredns` Deployment (`v1.14.6`, `dnsPolicy: Default`), and the `coredns` Corefile. Then create namespace `dns-lab`, run a Pod named `client` using `registry.k8s.io/e2e-test-images/agnhost:2.39` (which pauses by default), wait until it is Ready, and inspect its `/etc/resolv.conf`.

<details>
<summary>Hint</summary>

Use `dnslab --namespace kube-system get ...` to inspect `service kube-dns`, `endpointslices -l kubernetes.io/service-name=kube-dns`, `deployment coredns`, and `configmap coredns`. Create `dns-lab` with `dnslab create namespace dns-lab`, create `client` with `dnslab --namespace dns-lab run client --image=registry.k8s.io/e2e-test-images/agnhost:2.39 --restart=Never`, and wait with `dnslab --namespace dns-lab wait --for=condition=Ready pod/client --timeout=180s`.

</details>

<details>
<summary>Solution</summary>

```bash
dnslab --namespace kube-system get service kube-dns &&
dnslab --namespace kube-system get endpointslices -l kubernetes.io/service-name=kube-dns &&
dnslab --namespace kube-system get deployment coredns \
  -o jsonpath='{.spec.replicas} {.spec.template.spec.containers[0].image} {.spec.template.spec.dnsPolicy}{"\n"}' &&
dnslab --namespace kube-system get configmap coredns -o jsonpath='{.data.Corefile}' &&
dnslab create namespace dns-lab &&
dnslab --namespace dns-lab run client --image=registry.k8s.io/e2e-test-images/agnhost:2.39 --restart=Never &&
dnslab --namespace dns-lab wait --for=condition=Ready pod/client --timeout=180s &&
dnslab --namespace dns-lab exec client -- cat /etc/resolv.conf
```

</details>

**Check:** Inspect `kube-dns`, `coredns`, the `kube-dns` EndpointSlices, and `client`'s readiness and `/etc/resolv.conf`:

```bash
dnslab --namespace kube-system get service kube-dns -o custom-columns='NAME:.metadata.name,CLUSTER-IP:.spec.clusterIP,PORTS:.spec.ports[*].port' && dnslab --namespace kube-system get deployment coredns -o custom-columns='REPLICAS:.spec.replicas,IMAGE:.spec.template.spec.containers[0].image,DNSPOLICY:.spec.template.spec.dnsPolicy'
dnslab --namespace kube-system get endpointslices -l kubernetes.io/service-name=kube-dns -o custom-columns='READY:.endpoints[*].conditions.ready,ADDRS:.endpoints[*].addresses[*]'
dnslab --namespace dns-lab get pod client -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status' && dnslab --namespace dns-lab exec client -- cat /etc/resolv.conf
```

Expected output: `kube-dns` shows ClusterIP `10.96.0.10` and ports `53,53,9153`; `coredns` shows `2`, `registry.k8s.io/coredns/coredns:v1.14.6`, and `Default`; `kube-dns` EndpointSlices show `READY` `true,true` with two `10.244.0.x` addresses; `client` shows `READY` `True`; and `/etc/resolv.conf` contains `search dns-lab.svc.cluster.local svc.cluster.local cluster.local`, `nameserver 10.96.0.10`, and `options ndots:5`.
If `client` is missing or not `True`, `kube-dns` lacks two `true` endpoints, or `/etc/resolv.conf` does not show the `dns-lab` search domain, the `kube-dns` IP, and `options ndots:5`, Task 1 is incomplete.

---

### Task 2: Resolve a Service by Short, Namespace-Qualified, and Full Names

**Goal:** In namespace `dns-lab`, save a manifest to `"$DNSLAB_DIR/web.yaml"` (so you can reuse it in Task 3) and apply it to create a 2-replica Deployment named `web` (label `app: web`) running `registry.k8s.io/e2e-test-images/agnhost:2.39` with args `["netexec", "--http-port=8080"]`, container port `http` on `8080`, and an HTTP readiness probe on `/` port `http`, exposed by a ClusterIP Service named `web` mapping named port `http` from `80` to `targetPort: http`. Verify that from `client`, `web`, `web.dns-lab`, and `web.dns-lab.svc.cluster.local` all resolve to `web`'s ClusterIP, `dig +short web` without `+search` returns nothing, and `curl -sS --max-time 3 http://web.dns-lab/hostname` returns a `web-` Pod name.

<details>
<summary>Hint</summary>

Write the Deployment and Service YAML into `"${DNSLAB_DIR:?run Setup first}/web.yaml"`, apply it into `dns-lab`, wait for `rollout status deployment/web` and 2 ready `web` endpoints, then test lookups from `client` with `dig +short +search` and `curl`.

</details>

<details>
<summary>Solution</summary>

```bash
cat > "${DNSLAB_DIR:?run Setup first}/web.yaml" <<'EOF' &&
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 2
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
      - name: web
        image: registry.k8s.io/e2e-test-images/agnhost:2.39
        args: ["netexec", "--http-port=8080"]
        ports:
        - name: http
          containerPort: 8080
        readinessProbe:
          httpGet:
            path: /
            port: http
---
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
    targetPort: http
EOF
dnslab --namespace dns-lab apply -f "${DNSLAB_DIR:?run Setup first}/web.yaml" &&
dnslab --namespace dns-lab rollout status deployment/web --timeout=180s &&
dnslab_until 60 is 2 dnslab_count dnslab --namespace dns-lab get endpointslices -l kubernetes.io/service-name=web -o jsonpath='{range .items[*].endpoints[?(@.conditions.ready==true)]}{.addresses[0]}{"\n"}{end}' &&
dnslab_web_ip=$(dnslab --namespace dns-lab get service web -o jsonpath='{.spec.clusterIP}') &&
echo "dns-lab web ClusterIP: $dnslab_web_ip" &&
dnslab_until 60 is "$dnslab_web_ip" dnslab --namespace dns-lab exec client -- dig +short +search web &&
dnslab_until 60 is "$dnslab_web_ip" dnslab --namespace dns-lab exec client -- dig +short +search web.dns-lab &&
dnslab_until 60 is "$dnslab_web_ip" dnslab --namespace dns-lab exec client -- dig +short web.dns-lab.svc.cluster.local &&
dnslab --namespace dns-lab exec client -- dig +short web &&
dnslab_until 60 contains web- dnslab --namespace dns-lab exec client -- curl -sS --max-time 3 http://web.dns-lab/hostname
```

</details>

**Check:** Compare `web`'s ClusterIP and ready endpoints against the three DNS lookups, the bare `dig` result, the HTTP hostname reply, and `"$DNSLAB_DIR/web.yaml"`:

```bash
dnslab --namespace dns-lab get service web -o custom-columns='NAME:.metadata.name,CLUSTER-IP:.spec.clusterIP' && dnslab --namespace dns-lab get endpointslices -l kubernetes.io/service-name=web -o custom-columns='READY:.endpoints[*].conditions.ready,ADDRS:.endpoints[*].addresses[*]'
dnslab --namespace dns-lab exec client -- sh -c 'printf "short=%s\nns=%s\nfqdn=%s\nbare=[%s]\n" "$(dig +short +search web)" "$(dig +short +search web.dns-lab)" "$(dig +short web.dns-lab.svc.cluster.local)" "$(dig +short web)"'
dnslab --namespace dns-lab exec client -- curl -fsS --max-time 5 http://web.dns-lab/hostname && echo && test -s "${DNSLAB_DIR:?run Setup first}/web.yaml"
```

Expected output: `web` shows a `10.96.x.y` ClusterIP and `READY` `true,true` with two Pod IPs; `short=`, `ns=`, and `fqdn=` all equal `web`'s ClusterIP while `bare=[]` is empty; `curl` prints a `web-...` Pod name; and `"$DNSLAB_DIR/web.yaml"` exists and is non-empty.
If `web` lacks two `true` endpoints, any of `short`/`ns`/`fqdn` differs from `web`'s ClusterIP, `bare` is non-empty, `curl` fails or returns another hostname, or `web.yaml` is missing, Task 2 is incomplete.

---

### Task 3: Observe Same-Name Shadowing Across Namespaces

**Goal:** Create a second namespace `dns-other` and deploy the same `web` Deployment and `web` Service into it. Prove that from `client` in `dns-lab`, the short name `web` still resolves to `dns-lab`'s ClusterIP while `web.dns-other` and `web.dns-other.svc.cluster.local` resolve to `dns-other`'s distinct ClusterIP.

<details>
<summary>Hint</summary>

Apply `"$DNSLAB_DIR/web.yaml"` into `dns-other` (recreate the manifest from Task 2 if you applied it inline), wait for `deployment/web` to roll out, read both `web` ClusterIPs, and compare `dig +short +search web` against `dig +short +search web.dns-other` from `dns-lab/client`.

</details>

<details>
<summary>Solution</summary>

```bash
dnslab create namespace dns-other &&
dnslab --namespace dns-other apply -f "${DNSLAB_DIR:?run Setup first}/web.yaml" &&
dnslab --namespace dns-other rollout status deployment/web --timeout=180s &&
dnslab_until 60 is 2 dnslab_count dnslab --namespace dns-other get endpointslices -l kubernetes.io/service-name=web -o jsonpath='{range .items[*].endpoints[?(@.conditions.ready==true)]}{.addresses[0]}{"\n"}{end}' &&
dnslab_web_ip=$(dnslab --namespace dns-lab get service web -o jsonpath='{.spec.clusterIP}') &&
dnslab_other_ip=$(dnslab --namespace dns-other get service web -o jsonpath='{.spec.clusterIP}') &&
echo "dns-other web ClusterIP: $dnslab_other_ip" &&
dnslab_until 60 is "$dnslab_web_ip" dnslab --namespace dns-lab exec client -- dig +short +search web &&
dnslab_until 60 is "$dnslab_other_ip" dnslab --namespace dns-lab exec client -- dig +short +search web.dns-other &&
dnslab_until 60 is "$dnslab_other_ip" dnslab --namespace dns-lab exec client -- dig +short web.dns-other.svc.cluster.local
```

</details>

**Check:** Compare the ClusterIPs in `dns-lab` and `dns-other`, `dns-other/web` endpoint readiness, and the DNS answers from `dns-lab/client`:

```bash
dnslab --namespace dns-lab get service web -o jsonpath='dns-lab/web={.spec.clusterIP}{"\n"}' && dnslab --namespace dns-other get service web -o jsonpath='dns-other/web={.spec.clusterIP}{"\n"}'
dnslab --namespace dns-other get endpointslices -l kubernetes.io/service-name=web -o custom-columns='READY:.endpoints[*].conditions.ready,ADDRS:.endpoints[*].addresses[*]'
dnslab --namespace dns-lab exec client -- sh -c 'printf "web=%s\nweb.dns-other=%s\nfqdn=%s\n" "$(dig +short +search web)" "$(dig +short +search web.dns-other)" "$(dig +short web.dns-other.svc.cluster.local)"'
```

Expected output: `dns-lab/web=` and `dns-other/web=` print two distinct `10.96.x.y` IPs; `dns-other/web` shows `READY` `true,true`; and `web=` matches `dns-lab/web` while `web.dns-other=` and `fqdn=` both match `dns-other/web`.
If `dns-other/web` is missing or lacks two `true` endpoints, `web=` does not match `dns-lab/web`, or `web.dns-other=`/`fqdn=` do not match `dns-other/web`'s distinct IP, Task 3 is incomplete.

---

### Task 4: Verify Headless, SRV, ExternalName, and Pod Records

**Goal:** In `dns-lab`, create a headless Service `web-headless` (`clusterIP: None`, selector `app: web`, named port `http` mapping `80` to `http`) and an ExternalName Service `api-alias` pointing to `kubernetes.default.svc.cluster.local`. Wait for the `web-headless` EndpointSlice to publish both ready `web` Pod IPs, then verify:

- `web-headless.dns-lab.svc.cluster.local` returns both `web` Pod IPs.
- `_http._tcp.web.dns-lab.svc.cluster.local` returns `0 100 80 web.dns-lab.svc.cluster.local.`.
- `_http._tcp.web-headless.dns-lab.svc.cluster.local` returns 2 SRV records on port `8080` pointing to dashed-IP targets under `web-headless.dns-lab.svc.cluster.local.`.
- `api-alias.dns-lab.svc.cluster.local` returns a CNAME to `kubernetes.default.svc.cluster.local.` and its ClusterIP.
- Both `client`'s own dashed-IP Pod record and the nonexistent `10-0-0-99.dns-lab.pod.cluster.local` resolve (demonstrating `pods insecure`).

<details>
<summary>Hint</summary>

Because the EndpointSlice controller reconciles asynchronously after Service creation, wait with `dnslab_until` and `dnslab_count` for 2 ready endpoints on `web-headless` and for CoreDNS to serve `web-headless` before running the SRV and A assertions.

</details>

<details>
<summary>Solution</summary>

```bash
dnslab --namespace dns-lab apply -f - <<'EOF' &&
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
    targetPort: http
EOF
dnslab --namespace dns-lab create service externalname api-alias \
  --external-name kubernetes.default.svc.cluster.local &&
dnslab_until 60 is 2 dnslab_count dnslab --namespace dns-lab get endpointslices -l kubernetes.io/service-name=web-headless -o jsonpath='{range .items[*].endpoints[?(@.conditions.ready==true)]}{.addresses[0]}{"\n"}{end}' &&
dnslab_until 60 is 2 dnslab_count dnslab --namespace dns-lab exec client -- dig +short web-headless.dns-lab.svc.cluster.local &&
dnslab --namespace dns-lab exec client -- dig +short web-headless.dns-lab.svc.cluster.local &&
dnslab --namespace dns-lab exec client -- dig +short SRV _http._tcp.web.dns-lab.svc.cluster.local &&
dnslab_until 60 is 2 dnslab_count dnslab --namespace dns-lab exec client -- dig +short SRV _http._tcp.web-headless.dns-lab.svc.cluster.local &&
dnslab --namespace dns-lab exec client -- dig +short SRV _http._tcp.web-headless.dns-lab.svc.cluster.local &&
dnslab_until 60 contains kubernetes.default.svc.cluster.local. dnslab --namespace dns-lab exec client -- dig +short api-alias.dns-lab.svc.cluster.local &&
dnslab_pod_ip=$(dnslab --namespace dns-lab get pod client -o jsonpath='{.status.podIP}') &&
echo "client Pod IP: $dnslab_pod_ip" &&
dnslab --namespace dns-lab exec client -- dig +short "${dnslab_pod_ip//./-}.dns-lab.pod.cluster.local" &&
dnslab --namespace dns-lab exec client -- dig +short 10-0-0-99.dns-lab.pod.cluster.local
```

</details>

**Check:** Inspect `web-headless`, `api-alias`, the `web` Pod IPs, and the live headless, SRV, ExternalName, and Pod DNS replies:

```bash
dnslab --namespace dns-lab get service web-headless api-alias -o custom-columns='NAME:.metadata.name,TYPE:.spec.type,CLUSTER-IP:.spec.clusterIP,EXTERNAL-NAME:.spec.externalName' && dnslab --namespace dns-lab get pods -l app=web -o jsonpath='{range .items[*]}{.status.podIP}{"\n"}{end}' | sort
dnslab --namespace dns-lab exec client -- dig +short web-headless.dns-lab.svc.cluster.local | sort && dnslab --namespace dns-lab exec client -- dig +short SRV _http._tcp.web.dns-lab.svc.cluster.local && dnslab --namespace dns-lab exec client -- dig +short SRV _http._tcp.web-headless.dns-lab.svc.cluster.local
dnslab --namespace dns-lab exec client -- dig +short api-alias.dns-lab.svc.cluster.local && dnslab --namespace dns-lab exec client -- dig +short "$(dnslab --namespace dns-lab get pod client -o jsonpath='{.status.podIP}' | tr . -).dns-lab.pod.cluster.local" 10-0-0-99.dns-lab.pod.cluster.local
```

Expected output: `web-headless` shows `CLUSTER-IP` `None` and `api-alias` shows `ExternalName` `kubernetes.default.svc.cluster.local`; the two sorted `web-headless` A records match the two sorted `web` Pod IPs; the ClusterIP SRV line is `0 100 80 web.dns-lab.svc.cluster.local.` and the two headless SRV lines use port `8080` with `<dashed-ip>.web-headless.dns-lab.svc.cluster.local.` targets; `api-alias` prints `kubernetes.default.svc.cluster.local.` plus `10.96.0.1`; and the two Pod lookups print `client`'s Pod IP and `10.0.0.99`.
If `web-headless` has a numeric ClusterIP or does not return both `web` Pod IPs, the headless SRV lines omit port `8080`, `api-alias` lacks the `kubernetes.default.svc.cluster.local.` CNAME, or either Pod A record is empty, Task 4 is incomplete.

---

### Task 5: Replace a Pod's Resolver with `dnsPolicy: None`

**Goal:** In `dns-lab`, create a Pod named `custom-dns` (`registry.k8s.io/e2e-test-images/agnhost:2.39`) with `dnsPolicy: None` and `dnsConfig` containing:

- `nameservers`: the `kube-dns` ClusterIP
- `searches`: `["dns-other.svc.cluster.local"]`
- `options`: `ndots: "2"`

Prove that `/etc/resolv.conf` contains only those settings, short name `web` resolves to `dns-other`'s ClusterIP even though `custom-dns` lives in `dns-lab`, and the full FQDN `web.dns-lab.svc.cluster.local` still resolves to `dns-lab`'s ClusterIP.

<details>
<summary>Hint</summary>

Read the `kube-dns` ClusterIP into a variable first (`dnslab --namespace kube-system get service kube-dns -o jsonpath='{.spec.clusterIP}'`) and expand it in an unquoted heredoc with `${dnslab_dns_ip:?...}`. Wait for `pod/custom-dns` to become Ready before checking `/etc/resolv.conf` and `dig`.

</details>

<details>
<summary>Solution</summary>

```bash
dnslab_dns_ip=$(dnslab --namespace kube-system get service kube-dns -o jsonpath='{.spec.clusterIP}') &&
echo "kube-dns ClusterIP: $dnslab_dns_ip" &&
dnslab --namespace dns-lab apply -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: custom-dns
spec:
  dnsPolicy: None
  dnsConfig:
    nameservers:
    - ${dnslab_dns_ip:?read the kube-dns ClusterIP first}
    searches:
    - dns-other.svc.cluster.local
    options:
    - name: ndots
      value: "2"
  containers:
  - name: client
    image: registry.k8s.io/e2e-test-images/agnhost:2.39
EOF
dnslab --namespace dns-lab wait --for=condition=Ready pod/custom-dns --timeout=180s &&
dnslab --namespace dns-lab exec custom-dns -- cat /etc/resolv.conf &&
dnslab --namespace dns-lab exec custom-dns -- dig +short +search web &&
dnslab --namespace dns-lab exec custom-dns -- dig +short web.dns-lab.svc.cluster.local
```

</details>

**Check:** Inspect `custom-dns`'s `dnsPolicy`, `/etc/resolv.conf`, and short-name vs FQDN resolution:

```bash
dnslab --namespace dns-lab get pod custom-dns -o custom-columns='NAME:.metadata.name,DNSPOLICY:.spec.dnsPolicy,READY:.status.conditions[?(@.type=="Ready")].status'
dnslab --namespace dns-lab exec custom-dns -- cat /etc/resolv.conf
dnslab --namespace dns-lab exec custom-dns -- sh -c 'printf "web=%s\nfqdn=%s\n" "$(dig +short +search web)" "$(dig +short web.dns-lab.svc.cluster.local)"'
```

Expected output: `custom-dns` shows `DNSPOLICY` `None` and `READY` `True`; `/etc/resolv.conf` contains only `search dns-other.svc.cluster.local`, `nameserver 10.96.0.10`, and `options ndots:2` (no `dns-lab.svc.cluster.local`); and `web=` matches `dns-other/web`'s ClusterIP while `fqdn=` matches `dns-lab/web`'s ClusterIP.
If `DNSPOLICY` is not `None`, `/etc/resolv.conf` still lists `dns-lab.svc.cluster.local` or `ndots:5`, or `web=` does not resolve to `dns-other/web`, Task 5 is incomplete.

---

### Task 6: Add a CoreDNS `hosts` Entry and Verify Every Replica

**Goal:** Save the original `coredns` Corefile into `"$DNSLAB_DIR/Corefile.before"` without ever overwriting an existing backup on retry. Insert a `hosts` block with `10.0.5.100 legacy-api.internal` and `fallthrough` directly after the `ready` line, verify the diff contains `legacy-api.internal`, update the `coredns` ConfigMap, and prove that **every** CoreDNS replica (queried directly by its Pod IP) returns `10.0.5.100` for `legacy-api.internal` while `web.dns-lab.svc.cluster.local` still resolves to `dns-lab`'s ClusterIP.

In the exam, general syntax `kubectl edit configmap CONFIGMAP_NAME -n kube-system` edits the ConfigMap interactively (in this lab, use `dnslab --namespace kube-system ...` instead of bare `kubectl`); here the `dnslab_corefile` helper from Setup replaces the ConfigMap from a file so the diff is repeatable.

<details>
<summary>Hint</summary>

Protect the original backup by reading into `Corefile.live`, checking `grep -qx ' *ready'`, and moving it with `mv -n` into `Corefile.before` only when `Corefile.before` does not exist yet. Generate `Corefile.new` from `Corefile.before` (never from the live ConfigMap), check the diff with `dnslab_must_fail 'legacy-api.internal' diff ...`, replace the ConfigMap with `dnslab_corefile "${DNSLAB_DIR:?run Setup first}/Corefile.new"`, and wait for every CoreDNS Pod IP with `dnslab_coredns_wait is 10.0.5.100 legacy-api.internal`.

</details>

<details>
<summary>Solution</summary>

```bash
if [[ ! -e "${DNSLAB_DIR:?run Setup first}/Corefile.before" ]]; then
  dnslab --namespace kube-system get configmap coredns -o jsonpath='{.data.Corefile}' > "${DNSLAB_DIR:?run Setup first}/Corefile.live" &&
  grep -qx ' *ready' "${DNSLAB_DIR:?run Setup first}/Corefile.live" &&
  mv -n "${DNSLAB_DIR:?run Setup first}/Corefile.live" "${DNSLAB_DIR:?run Setup first}/Corefile.before"
fi &&
grep -qx ' *ready' "${DNSLAB_DIR:?run Setup first}/Corefile.before" &&
awk '{ print } /^ *ready$/ { print "    hosts {"; print "       10.0.5.100 legacy-api.internal"; print "       fallthrough"; print "    }" }' \
  "${DNSLAB_DIR:?run Setup first}/Corefile.before" > "${DNSLAB_DIR:?run Setup first}/Corefile.new" &&
dnslab_must_fail 'legacy-api.internal' diff "${DNSLAB_DIR:?run Setup first}/Corefile.before" "${DNSLAB_DIR:?run Setup first}/Corefile.new" &&
dnslab_corefile "${DNSLAB_DIR:?run Setup first}/Corefile.new" &&
dnslab_coredns_wait is 10.0.5.100 legacy-api.internal &&
dnslab --namespace kube-system logs -l k8s-app=kube-dns --tail=5
```

</details>

**Check:** Verify `Corefile.before` is untouched, inspect the live `hosts` block, and query every CoreDNS Pod IP directly for both `legacy-api.internal` and `web.dns-lab.svc.cluster.local`:

```bash
test -s "${DNSLAB_DIR:?run Setup first}/Corefile.before" && ! grep -q 'legacy-api\.internal' "${DNSLAB_DIR:?run Setup first}/Corefile.before" && echo "Corefile.before: clean backup"
dnslab --namespace kube-system get configmap coredns -o jsonpath='{.data.Corefile}' | grep -n -A 3 'hosts {'
for ip in $(dnslab --namespace kube-system get pods -l k8s-app=kube-dns -o jsonpath='{.items[*].status.podIP}'); do printf '%s legacy=%s web=%s\n' "$ip" "$(dnslab --namespace dns-lab exec client -- dig +short "@$ip" legacy-api.internal)" "$(dnslab --namespace dns-lab exec client -- dig +short "@$ip" web.dns-lab.svc.cluster.local)"; done
```

Expected output: `Corefile.before: clean backup`; the live Corefile prints the `hosts {` block containing both `10.0.5.100 legacy-api.internal` and `fallthrough`; and two lines (one per CoreDNS Pod IP) each show `legacy=10.0.5.100` and `web=<dns-lab/web ClusterIP>`.
If `Corefile.before` is missing or contains `legacy-api.internal`, `fallthrough` is missing inside `hosts {`, fewer than two CoreDNS replicas answer, or any replica fails to return both `10.0.5.100` and `dns-lab/web`'s ClusterIP, Task 6 is incomplete.

---

### Task 7: Restore the Original Corefile and Verify Rollback

**Goal:** Restore `"$DNSLAB_DIR/Corefile.before"` into the `coredns` ConfigMap, verify the live ConfigMap matches `Corefile.before` with zero `diff`, and verify that every CoreDNS replica drops `10.0.5.100` for `legacy-api.internal` while `web.dns-lab.svc.cluster.local` continues to resolve.

<details>
<summary>Hint</summary>

Call `dnslab_corefile "$DNSLAB_DIR/Corefile.before"`, dump the live Corefile to `Corefile.live`, confirm `diff "$DNSLAB_DIR/Corefile.before" "$DNSLAB_DIR/Corefile.live"` exits 0, and wait for every CoreDNS Pod IP with `dnslab_coredns_wait not 10.0.5.100 legacy-api.internal`.

</details>

<details>
<summary>Solution</summary>

```bash
dnslab_corefile "${DNSLAB_DIR:?run Setup first}/Corefile.before" &&
dnslab --namespace kube-system get configmap coredns -o jsonpath='{.data.Corefile}' \
  > "${DNSLAB_DIR:?run Setup first}/Corefile.live" &&
diff "${DNSLAB_DIR:?run Setup first}/Corefile.before" "${DNSLAB_DIR:?run Setup first}/Corefile.live" &&
echo 'coredns ConfigMap matches the saved Corefile' &&
dnslab_coredns_wait not 10.0.5.100 legacy-api.internal
```

</details>

**Check:** Diff the live Corefile against `Corefile.before` and query every CoreDNS Pod IP directly. (If your Docker host has no upstream DNS, `dig` on `legacy-api.internal` can time out with exit 9; in that offline case verify the first line and the `web.dns-lab.svc.cluster.local` lookup.)

```bash
test -s "${DNSLAB_DIR:?run Setup first}/Corefile.before" && dnslab --namespace kube-system get configmap coredns -o jsonpath='{.data.Corefile}' | diff -u "${DNSLAB_DIR:?run Setup first}/Corefile.before" - && echo "Corefile matches Corefile.before"
for ip in $(dnslab --namespace kube-system get pods -l k8s-app=kube-dns -o jsonpath='{.items[*].status.podIP}'); do printf '%s legacy=[%s] web=%s\n' "$ip" "$(dnslab --namespace dns-lab exec client -- dig +short "@$ip" legacy-api.internal)" "$(dnslab --namespace dns-lab exec client -- dig +short "@$ip" web.dns-lab.svc.cluster.local)"; done
```

Expected output: `Corefile matches Corefile.before` with no diff lines, and two lines (one per CoreDNS Pod IP) each showing `legacy=[]` and `web=<dns-lab/web ClusterIP>`.
If `diff` prints any mismatch, `Corefile.before` is missing, either CoreDNS replica still prints `legacy=[10.0.5.100]`, or `web=` does not match `dns-lab/web`'s ClusterIP, Task 7 is incomplete.

---

### Prediction Cards

**Card A: Resolving `kubernetes.default.svc.cluster.local` proves `example.com` will resolve.**

<details>
<summary>Check your prediction</summary>

False. A working lookup of `kubernetes.default.svc.cluster.local` proves the Pod-to-CoreDNS `kubernetes` plugin path, not external forwarding. Test an external name separately and inspect the `forward` plugin, node `/etc/resolv.conf`, CoreDNS logs, and egress rules.

</details>

**Card B: From namespace `staging`, `curl api-service` reaches `api-service` in `production` when both namespaces define `api-service`.**

<details>
<summary>Check your prediction</summary>

False. The caller's namespace search domain (`staging.svc.cluster.local`) is tried first, so `api-service` resolves to `staging`, just as `web` stayed in `dns-lab` in Task 3.

</details>

**Card C: Under `ndots:5`, `api.example.com` is queried as an absolute name first.**

<details>
<summary>Check your prediction</summary>

False. `api.example.com` has two dots (fewer than five), so the Linux resolver tries the configured search domains before the final absolute lookup unless you add a trailing dot (`api.example.com.`).

</details>

**Card D: `dnsPolicy: Default` keeps sending Service names to CoreDNS.**

<details>
<summary>Check your prediction</summary>

False. `Default` inherits the node's resolver configuration, which does not normally know cluster Service records. Inspect `/etc/resolv.conf` to verify which nameserver the Pod actually uses.

</details>

**Success Criteria:**

- [ ] Resolve Service and Pod DNS names using short names, namespace-qualified names, FQDNs, headless Service answers, SRV records, and ExternalName aliases.
- [ ] Diagnose DNS failures by comparing CoreDNS Pods, `kube-dns` EndpointSlice readiness, CoreDNS logs, Pod `/etc/resolv.conf`, Service objects, and EndpointSlices.
- [ ] Configure CoreDNS safely with a saved Corefile backup, a `hosts` entry with `fallthrough`, per-replica reload verification, and a verified restore.
- [ ] Evaluate `ClusterFirst`, `Default`, `ClusterFirstWithHostNet`, and `None` DNS policies for ordinary Pods, host-networked Pods, and custom resolver cases.
- [ ] Explain when DNS has been proven healthy and when the remaining failure belongs to Service selectors, ports, NetworkPolicy, or application behavior.

---

### Optional Speed Drills

These optional drills run inside the same isolated lab cluster (`dnslab`) to build CKA troubleshooting speed.

```bash
# Drill 1: CoreDNS health in one pass.
dnslab --namespace kube-system get pods -l k8s-app=kube-dns -o wide &&
dnslab --namespace kube-system get deployment coredns &&
dnslab --namespace kube-system get endpointslices -l kubernetes.io/service-name=kube-dns &&
dnslab --namespace kube-system logs -l k8s-app=kube-dns --tail=10
```

```bash
# Drill 2: Find the Corefile lines that matter (after Task 7 restore, no hosts line appears).
dnslab --namespace kube-system get configmap coredns -o jsonpath='{.data.Corefile}' |
  grep -nE 'kubernetes|forward|cache|hosts'
```

```bash
# Drill 3: Throwaway lookup Pod from dns-other comparing local vs cross-namespace web.
dnslab --namespace dns-other run probe --restart=Never \
  --image=registry.k8s.io/e2e-test-images/agnhost:2.39 --command -- \
  sh -c 'cat /etc/resolv.conf && printf "web=%s\n" "$(dig +short +search web)" && printf "web.dns-lab=%s\n" "$(dig +short +search web.dns-lab)"' &&
dnslab --namespace dns-other wait --for=jsonpath='{.status.phase}'=Succeeded pod/probe --timeout=120s &&
dnslab --namespace dns-other logs probe &&
dnslab --namespace dns-other delete pod probe
```

Expected: `search dns-other.svc.cluster.local ...`, `web=` matches `dns-other/web`'s ClusterIP, and `web.dns-lab=` matches `dns-lab/web`'s ClusterIP.

---

### Cleanup

Cleanup removes only this run's kind cluster and private `/tmp/cka-dnslab.*` directory. Copied alone into a new terminal with no session variables set — or after a refused Setup — it prints a refusal and touches nothing. It checks `DNSLAB_CREATED` (set only after `kind create cluster` succeeded), verifies that `DNSLAB_DIR` matches `/tmp/cka-dnslab.<8 chars>`, that `DNSLAB_CREATED` matches the lowercase suffix of `DNSLAB_DIR`, and that Docker is still answering from the exact daemon ID Setup wrote to `docker-id`. It deletes the cluster through the run's `--kubeconfig`, confirms `kind get clusters` no longer lists it, and only then removes the run files (writing `docker-id` back if `rmdir` fails due to extra files).

```bash
dnslab_cleanup() {
  local clusters daemon recorded extra
  [[ -n ${DNSLAB_CREATED:-} && $DNSLAB_CREATED == "${DNSLAB_CLUSTER:-}" && -d ${DNSLAB_DIR:-} && -n ${DNSLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $DNSLAB_DIR =~ ^/tmp/cka-dnslab\.[[:alnum:]]{8}$ ||
    $DNSLAB_CREATED != "cka-dnslab-$(printf %s "${DNSLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$DNSLAB_DIR and $DNSLAB_CREATED are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"${DNSLAB_DIR:?run Setup first}/docker-id") || [[ -z $recorded || $recorded != "$DNSLAB_DOCKER_ID" ]]; then
    echo "The daemon record $DNSLAB_DIR/docker-id is missing or differs from DNSLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run dnslab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster \
    --name "${DNSLAB_CREATED:?this lesson created no cluster}" \
    --kubeconfig "${DNSLAB_DIR:?run Setup first}/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $DNSLAB_DIR until deletion of $DNSLAB_CREATED is confirmed." >&2; return 1
  fi
  if grep -qx -- "$DNSLAB_CREATED" <<<"$clusters"; then
    echo "kind still lists $DNSLAB_CREATED; run dnslab_cleanup again." >&2; return 1
  fi
  rm -rf -- "${DNSLAB_DIR:?run Setup first}/cache" &&
    rm -f -- "${DNSLAB_DIR:?run Setup first}/kubeconfig" "${DNSLAB_DIR:?run Setup first}/kubeconfig.lock" "${DNSLAB_DIR:?run Setup first}/web.yaml" "${DNSLAB_DIR:?run Setup first}/coredns-configmap.yaml" \
      "${DNSLAB_DIR:?run Setup first}/Corefile.before" "${DNSLAB_DIR:?run Setup first}/Corefile.new" "${DNSLAB_DIR:?run Setup first}/Corefile.live" &&
    if ! extra=$(find "${DNSLAB_DIR:?run Setup first}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $DNSLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "${DNSLAB_DIR:?run Setup first}/docker-id" && rmdir -- "${DNSLAB_DIR:?run Setup first}" || { [[ ${DNSLAB_DIR:-} =~ ^/tmp/cka-dnslab\.[[:alnum:]]{8}$ && -d $DNSLAB_DIR && -n ${recorded:-} ]] && printf '%s\n' "$recorded" > "$DNSLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $DNSLAB_CREATED and $DNSLAB_DIR."
  unset DNSLAB_CREATED DNSLAB_READY DNSLAB_CLUSTER DNSLAB_DIR DNSLAB_DOCKER_ID dnslab_web_ip dnslab_other_ip dnslab_dns_ip dnslab_pod_ip
  unset -f dnslab dnslab_count dnslab_must_fail dnslab_until dnslab_corefile dnslab_coredns_wait _dnslab_setup
}
if ! dnslab_cleanup; then
  echo "dnslab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
  false
fi
```

If you lose the Bash session, paste the `DNSLAB_DIR=...` and `DNSLAB_CLUSTER=...` lines Setup printed into a fresh Bash terminal. Read the daemon ID Setup recorded in this run's `docker-id` file with `DNSLAB_DOCKER_ID=$(<"$DNSLAB_DIR/docker-id")`. If the file is missing, unreadable, or empty, stop. If you saved the `DNSLAB_DOCKER_ID=...` line, compare its value with `printf '%s\n' "$DNSLAB_DOCKER_ID"` and stop if they differ. Run `DNSLAB_CREATED=$DNSLAB_CLUSTER` and then the Cleanup block. `dnslab_cleanup` compares the recorded ID with the ID Docker reports now and stops without removing anything if they differ. Move any extra files out of the directory and retry Cleanup.

---

## Sources

Kubernetes behavior was checked against the `v1-37.docs.kubernetes.io` documentation snapshot and `v1.37.0` source tree; CoreDNS behavior against `v1.14.6`; kind defaults against `v0.33.0`.

- [CKA product page (Linux Foundation)](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/) and [CKA Curriculum v1.37 (CNCF)](https://github.com/cncf/curriculum/blob/main/CKA_Curriculum_v1.37.pdf) — "Understand and use CoreDNS" under Services and Networking. <!-- exam-version-literal: example 1.37 -->
- [DNS for Services and Pods (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/) — namespace search lists, ClusterIP and headless A/AAAA records, SRV records, Pod A records, `hostname`/`subdomain`, `publishNotReadyAddresses`, `setHostnameAsFQDN` 64-character limit, DNS policies (`ClusterFirst`, `Default`, `ClusterFirstWithHostNet`, `None`), `dnsConfig` merging and limits (3 nameservers, 32 search domains, 2048 characters), and Windows notes. <!-- exam-version-literal: example 1.37 -->
- [Customizing DNS Service (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/) — `kube-dns` Service compatibility name, `--cluster-dns`, `--cluster-domain`, CoreDNS plugins, 2-minute reload guidance, and stub-domain server blocks. <!-- exam-version-literal: example 1.37 -->
- [Debugging DNS Resolution (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/) — `registry.k8s.io/e2e-test-images/agnhost:2.39` (`dnsutils`), `k8s-app=kube-dns`, EndpointSlice checks, temporary `log` plugin, `system:coredns` permissions, and Known Issues (`systemd-resolved` loop, Alpine/musl TCP fallback). <!-- exam-version-literal: example 1.37 -->
- [Using CoreDNS for Service Discovery (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/coredns/) — CoreDNS add-on overview. <!-- exam-version-literal: example 1.37 -->
- [Service (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/) — EndpointSlices, headless Services (`clusterIP: None`), `type: ExternalName` (and IPv4 literal caveat), and selectorless Services. <!-- exam-version-literal: example 1.37 -->
- [ConfigMaps: mounted ConfigMaps are updated automatically (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically) — periodic kubelet sync of mounted ConfigMaps. <!-- exam-version-literal: example 1.37 -->
- [Pods: Pod update and replacement (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement) — immutability of Pod fields such as `spec.dnsPolicy`. <!-- exam-version-literal: example 1.37 -->
- [Using NodeLocal DNSCache (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/) — DaemonSet local cache, reduced conntrack races, and TCP upgrade to CoreDNS. <!-- exam-version-literal: example 1.37 -->
- [Network Policies (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/) and [StatefulSet (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/) — DNS port 53 egress policy and stable StatefulSet network IDs. <!-- exam-version-literal: example 1.37 -->
- [kubeadm CoreDNS manifests (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/manifests.go), [kubeadm DNS add-on (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/dns.go), [kubeadm constants (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/constants/constants.go), and [kubeadm PR #128359](https://github.com/kubernetes/kubernetes/pull/128359) — `CoreDNSVersion = "v1.14.6"`, 2 replicas with `maxUnavailable: 1`, `dnsPolicy: Default`, `system:coredns` ClusterRole, tenth Service CIDR IP, and disabled `cluster.local` cache since kubeadm 1.32. <!-- exam-version-literal: historical 1.32 -->
- [kubelet DNS configurer (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/network/dns/dns.go) — `ndots:5`, search list merging, and limit trimming with warning events.
- [CoreDNS `v1.14.6` plugin.cfg](https://github.com/coredns/coredns/blob/v1.14.6/plugin.cfg), [kubernetes plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/README.md) ([`kubernetes.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/kubernetes.go), [`handler.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/handler.go), [`ready.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/ready.go), [`controller.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/controller.go)), [hosts plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/hosts/README.md) ([`hosts.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/hosts/hosts.go)), [forward plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/forward/README.md), [cache plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/cache/README.md), [reload plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/reload/README.md) ([`reload.go`](https://github.com/coredns/coredns/blob/v1.14.6/plugin/reload/reload.go)), [loop plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/loop/README.md), and [SRV weights](https://github.com/coredns/coredns/blob/v1.14.6/plugin/backend_lookup.go).
- [CoreDNS GA for Kubernetes Cluster DNS](https://kubernetes.io/blog/2018/07/10/coredns-ga-for-kubernetes-cluster-dns/) and [Kubernetes 1.13 release announcement](https://kubernetes.io/blog/2018/12/03/kubernetes-1-13-release-announcement/) — CoreDNS GA in 1.11 and default DNS server in 1.13. <!-- exam-version-literal: historical 1.11 1.13 -->
- [agnhost Dockerfile (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/test/images/agnhost/Dockerfile) — `bind-tools`, `curl`, `ENTRYPOINT ["/agnhost"]`, `CMD ["pause"]`, and `netexec`.
- [BusyBox `nslookup.c` (`1.36.1`)](https://github.com/mirror/busybox/blob/1_36_1/networking/nslookup.c) — `add_query_with_search` skipping search domains when a name contains `.`.
- [Version Skew Policy: kubectl (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) — `kubectl` ±1 minor version skew (`1.36` to `1.38` for `1.37`). <!-- exam-version-literal: example 1.37 -->
- [kubectl User Preferences (kuberc) (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/) — disabling user `kuberc` defaults and aliases with `KUBERC=off` / `KUBECTL_KUBERC=false`. <!-- exam-version-literal: example 1.37 -->
- [kind `v0.33.0` release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) and [kind cluster defaults (`v0.33.0`)](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/internal/apis/config/default.go) — pinned `kindest/node:v1.37.0` digest and default `10.244.0.0/16` Pod / `10.96.0.0/16` Service subnets.

---

## Next Module

[Module 3.4: Ingress](../module-3.4-ingress/) - HTTP routing and external access to services.

---

## Learner check

> DNS debugging should start from the affected Pod (inspecting its `/etc/resolv.conf`, `dnsPolicy`, and policies) and compare it against a temporary debug Pod in the same namespace.
