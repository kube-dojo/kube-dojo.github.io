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
:::caution[Use caution with commands]
Some commands on this page may delete resources or files you already have. We are fixing them. Until then, run the commands only in an environment you can afford to lose.
:::

> **Complexity**: `[MEDIUM]` - Critical infrastructure component (Services and Networking)
>
> **Time to Complete**: 50-70 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation and image pulls are excluded.
>
> **Prerequisites**: Module 3.1 (Services), Module 3.2 (Endpoints)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source, and the CoreDNS release that kubeadm 1.37 deploys, on 2026-12-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Resolve** Service and Pod DNS names across namespaces using short names, fully qualified names, search domains, SRV records, headless answers, and ExternalName aliases.
- **Diagnose** DNS failures by comparing application symptoms, Pod `/etc/resolv.conf`, CoreDNS health, CoreDNS logs, and the `kube-dns` EndpointSlices.
- **Configure** CoreDNS safely for hosts entries, upstream forwarding, cache behavior, reload timing, and rollback.
- **Evaluate** DNS policies for `ClusterFirst`, `Default`, `ClusterFirstWithHostNet`, and `None` when designing Pods.

---

## Why This Module Matters

Hypothetical scenario: your team deploys a new API behind a Kubernetes Service, the readiness probes are green, and the Service has endpoints, but the frontend still reports `could not resolve host`. The application team asks for a firewall change because the symptom looks like connectivity, while the platform team sees healthy Pods and healthy Services. The fastest path out of that confusion is to separate three questions: did the name resolve, did it resolve to the expected address, and can packets reach the endpoint after resolution succeeds?

Kubernetes DNS is the naming layer that lets workloads use stable Service names instead of chasing Pod IPs that change whenever Pods are replaced. Every request to a name such as `web-svc`, `web-svc.default`, or `web-svc.default.svc.cluster.local` depends on kubelet-written resolver settings, a ClusterIP Service named `kube-dns`, and CoreDNS Pods that answer Kubernetes-aware DNS queries. When this layer fails, many unrelated applications can appear broken at the same time because their first dependency lookup never reaches the network path you intended to test.

This module treats DNS as an operational system rather than a magic lookup table. You will trace how a Pod receives DNS settings, how CoreDNS turns Service and Pod objects into records, why search domains make short names convenient but occasionally surprising, and how CoreDNS forwards external queries to upstream resolvers. You will also practice the CKA-style debugging habit of proving where a failure sits before changing cluster-wide DNS configuration.

The phone book analogy is still useful if you keep its limits in mind. DNS is the cluster phone book, CoreDNS is the operator answering lookup calls, and the `kube-dns` Service is the stable phone number that Pods dial. Unlike a printed phone book, this one is rebuilt continuously from the Kubernetes API, cached for short periods by clients, and affected by each Pod's resolver policy.

---

## DNS Architecture in Kubernetes

Kubernetes DNS begins before any application code runs. When kubelet creates a Pod sandbox, it writes resolver configuration into the Pod so normal libraries can call DNS without knowing anything about Kubernetes. Under the default `ClusterFirst` policy, that resolver configuration points to the cluster DNS Service and includes search domains that make short Service names expand into Kubernetes names. The application still calls `getaddrinfo`, `curl`, or a language runtime resolver, but the name lookup is steered into the cluster DNS path.

```text
┌────────────────────────────────────────────────────────────────┐
│                   Kubernetes DNS Architecture                   │
│                                                                 │
│   ┌────────────────┐                                           │
│   │     Pod        │                                           │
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

On a kubeadm cluster, CoreDNS runs as a Deployment named `coredns` in the `kube-system` namespace, fronted by a Service named `kube-dns` for compatibility with the older kube-dns add-on. The CoreDNS Pods carry the label `k8s-app=kube-dns` for the same reason. That compatibility name matters during troubleshooting because the running Pods are CoreDNS, but the Service clients use is still called `kube-dns`. kubeadm gives that Service the tenth address of the Service CIDR as its ClusterIP, which is why `10.96.0.10` is common on clusters that use the `10.96.0.0` range, and kubelet writes that IP as the `nameserver` for Pods that use cluster DNS.

| Component | Location | Purpose |
|-----------|----------|---------|
| CoreDNS Deployment `coredns` | `kube-system` namespace | Runs CoreDNS Pods (kubeadm deploys two replicas) that answer DNS queries |
| `kube-dns` Service | `kube-system` namespace | Provides a stable ClusterIP with ports 53/UDP, 53/TCP and 9153/TCP (metrics) |
| `coredns` ConfigMap | `kube-system` namespace | Stores the Corefile, the CoreDNS plugin configuration |
| Pod `/etc/resolv.conf` | Every Pod | Points resolver libraries toward CoreDNS and defines search behavior |

The important operational detail is that DNS lookups are ordinary UDP or TCP requests to the `kube-dns` Service IP, but CoreDNS answers Kubernetes names from watches on the Kubernetes API: Services, EndpointSlices, and Namespaces, plus Pods only when its `pods` mode is `verified`, which the kubeadm Corefile below does not use. If the CoreDNS Pods are down, the Service has no useful backends. If the Pods are up but cannot list and watch the API, Kubernetes names fail while external forwarding can look normal. If kubelet writes an unexpected `resolv.conf`, a single Pod can fail DNS even while the cluster DNS system is healthy for everyone else.

The CoreDNS Pods themselves run with `dnsPolicy: Default`, so their own `/etc/resolv.conf` is the node's resolver configuration. That is the file the default `forward . /etc/resolv.conf` line reads, which means external names leave the cluster through whatever resolvers the node uses.

```bash
# Inside any Pod that uses the default ClusterFirst policy
cat /etc/resolv.conf

# Typical output on a cluster with the 10.96.0.0 Service range:
search default.svc.cluster.local svc.cluster.local cluster.local
nameserver 10.96.0.10
options ndots:5
```

| Field | Purpose |
|-------|---------|
| `nameserver` | IP address of the `kube-dns` Service |
| `search` | `<namespace>.svc.<cluster-domain>`, `svc.<cluster-domain>`, `<cluster-domain>`, then any search domains from the node's own resolver file |
| `ndots:5` | Treats names with fewer than five dots as relative first, so search domains are tried before the final absolute query |

kubelet builds that search list itself: the Pod's namespace domain, the `svc` domain, and the cluster domain come first, and the node's search domains follow with duplicates removed. A merged search list is capped at 32 domains and 2048 characters, and a resolver file holds at most three nameservers, so kubelet trims longer node lists and records a warning event.

The `ndots:5` setting surprises people because a name like `api.example.com` has dots, but not enough dots to be tried as absolute first. The resolver may first query `api.example.com.default.svc.cluster.local`, then `api.example.com.svc.cluster.local`, then `api.example.com.cluster.local`, and only afterward try `api.example.com` itself. That behavior improves short-name ergonomics inside the cluster, but it can add latency for external names if the application performs many fresh DNS lookups. A trailing dot (`api.example.com.`) marks a name as absolute and skips the search list.

**Pause and predict:** if a Pod can resolve `kubernetes.default.svc.cluster.local` but cannot resolve `example.com`, which part of the DNS path is already proven healthy, and which part still needs investigation? Decide where you would collect evidence before opening the explanation.

<details>
<summary>Check your prediction</summary>

The Kubernetes plugin path is working for at least one in-cluster Service, so your next checks should move toward the `forward` plugin, the node resolvers it reads, network policy or firewall rules from CoreDNS to upstream DNS, and any CoreDNS log entries for external queries.

</details>

The next section is a troubleshooting path that turns this prediction into a sequence of checks, starting with the Pod resolver configuration and then comparing the DNS Service with its backing Pods.

For CKA troubleshooting, start by respecting the layers. A failed HTTP request by name may be a DNS failure, a Service selector failure, an endpoint readiness failure, a NetworkPolicy denial, an application port mismatch, or a timeout after resolution. DNS debugging is powerful because it can quickly remove the first layer from suspicion, but it does not prove the whole service path is healthy.

```bash
# Check the DNS Service and the CoreDNS Pods that back it.
kubectl get svc kube-dns -n kube-system
kubectl get endpointslices -n kube-system -l kubernetes.io/service-name=kube-dns
kubectl get pods -n kube-system -l k8s-app=kube-dns -o wide
```

If the Service has no endpoints, do not waste time changing application YAML. The Pod resolver can point at the right ClusterIP all day, but a Service without ready endpoints has nowhere useful to send the DNS packet. Read EndpointSlices rather than the deprecated `Endpoints` API. If the endpoints exist and CoreDNS Pods are ready, the next meaningful question is whether CoreDNS understands the name you asked for and whether the client Pod is asking the name you think it is asking.

CoreDNS also sits in a trust boundary that is easy to overlook. Application teams rarely have permission to edit the `kube-system` namespace, but every application depends on the results produced there. That means DNS incidents often require coordination between workload owners, cluster operators, and sometimes network administrators who manage upstream resolvers. Good evidence shortens that coordination: show the exact name, the client namespace, the resolver file, the DNS response type, and whether a known cluster name resolves.

The API watch behind CoreDNS is another reason to separate object state from DNS state. A Service object can exist while its selector matches no Pods, and CoreDNS still returns the Service ClusterIP because ClusterIP DNS records are tied to the Service, not to endpoint readiness. A headless Service behaves differently because its DNS answers are built directly from ready endpoint addresses. When you know which Service type you are testing, the DNS answer becomes a clue instead of a confusing surprise.

Remember that the `kube-dns` Service IP is not special because it is `10.96.0.10`; that address follows from one Service CIDR and one installer's convention. The stable fact is that kubelet writes the cluster DNS IP from its own configuration (`clusterDNS`) into Pod resolver files according to each Pod's DNS policy. In real environments, read the Service and the Pod resolver file before assuming a numeric address from a tutorial or another cluster.

---

## Service Names, Search Domains, and Records

Kubernetes Service DNS names follow a predictable hierarchy: Service name, namespace, the fixed `svc` label, and the cluster domain. The default cluster domain is `cluster.local`, but clusters can be configured differently, so diagnostic habits should focus on reading the actual Pod search list and not memorizing one domain as universal. In most training clusters, `web-svc.production.svc.cluster.local` means the Service named `web-svc` in namespace `production`.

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

The shortest name that works depends on the client Pod's namespace and search domains. From a Pod in `default`, `web-svc` expands first to `web-svc.default.svc.cluster.local`, so it reaches the `default` namespace if that Service exists. To reach a Service in another namespace, use `api.production` or the full name `api.production.svc.cluster.local`. Short names are convenient for same-namespace traffic, but explicit names are safer in shared libraries, Helm values, and cross-namespace integrations.

```bash
# From a Pod in the "default" namespace, reaching "web-svc" in "default":
curl web-svc
curl web-svc.default
curl web-svc.default.svc
curl web-svc.default.svc.cluster.local

# From a Pod in "default", reaching "api" in "production":
curl api
curl api.production
curl api.production.svc.cluster.local
```

The first cross-namespace command above is deliberately suspicious: `curl api` does not mean "find the API wherever it lives." It means "try this relative name through my search list," so `api.default.svc.cluster.local` is tried before anything else. If a local `api` Service exists, the request reaches that local Service. If none exists, the resolver keeps trying search suffixes and eventually may ask an external resolver for `api`, which is still not the same as `api.production`.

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
│   Step 4: Try web-svc (external DNS)                           │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

**Pause and predict:** a Pod in namespace `staging` runs `curl api-service`, and the cluster has an `api-service` in both `staging` and `production`. Which one does the Pod reach, and why? Decide before opening the explanation.

<details>
<summary>Check your prediction</summary>

The Pod reaches `api-service.staging.svc.cluster.local` because its namespace-specific search domain is tried first. That is useful isolation when teams own their own namespaces, but it becomes a risk when application configuration relies on ambiguous Service names.

</details>

The next part is a closer look at the record types Kubernetes DNS publishes, which helps explain when a short Service name is useful and when a more explicit name matters.

| Object | Record name | Answer |
|--------|-------------|--------|
| ClusterIP Service | `my-svc.my-ns.svc.cluster.local` | A and/or AAAA records with the Service ClusterIP, by the Service's IP families |
| Headless Service (`clusterIP: None`) | `my-svc.my-ns.svc.cluster.local` | A and/or AAAA records with the IPs of the ready Pods behind it |
| Named Service port | `_port-name._protocol.my-svc.my-ns.svc.cluster.local` | SRV records: port plus a target name |
| ExternalName Service | `my-svc.my-ns.svc.cluster.local` | A CNAME to the `externalName` value |
| Pod (by IP) | `10-244-1-5.my-ns.pod.cluster.local` | An A record for that IP, depending on the CoreDNS `pods` mode |
| Pod behind a Service | `10-244-1-5.my-svc.my-ns.svc.cluster.local` | A service-scoped A record that CoreDNS provides for endpoints |

Pod DNS records also exist, although Services should remain the normal stable target for most applications. A Pod IP such as `10.244.1.5` in namespace `default` can be written as `10-244-1-5.default.pod.cluster.local`. What CoreDNS does with that name depends on the `pods` option of its `kubernetes` plugin: `disabled` (the plugin's own default) answers `NXDOMAIN`, `insecure` (what kubeadm writes) returns the IP encoded in the name without checking that such a Pod exists, and `verified` answers only when a Pod with that IP exists in that namespace, at the cost of watching every Pod. Treat these names as identities for tools that need them, not as proof a Pod exists.

```text
┌────────────────────────────────────────────────────────────────┐
│                   Pod DNS Names                                 │
│                                                                 │
│   Pod IP: 10.244.1.5                                           │
│   DNS: 10-244-1-5.default.pod.cluster.local                    │
│        ──────────  ───────  ───  ─────────────                 │
│          IP with   namespace pod  cluster domain               │
│          dashes                                                 │
│                                                                 │
│   For StatefulSet Pods with headless Service:                  │
│   DNS: web-0.web-svc.default.svc.cluster.local                 │
│        ─────  ───────  ───────  ───                            │
│        pod    headless  namespace                              │
│        name   service                                          │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

Headless Services deserve special attention because they intentionally remove the single ClusterIP abstraction. When `clusterIP: None` is set, DNS returns the ready backing Pod IPs instead of a virtual Service IP, which is useful for peer discovery and StatefulSet workloads. Not-ready Pods are left out unless the Service sets `publishNotReadyAddresses: true`. The tradeoff is that clients now see more of the workload topology, so they must handle multiple returned addresses, endpoint churn, and connection behavior that a normal ClusterIP Service would usually hide.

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

SRV records add port information to the DNS answer, which is useful when clients discover both a name and a port. Kubernetes creates SRV records for named Service ports using the shape `_<port-name>._<protocol>.<service>.<namespace>.svc.<cluster-domain>`. For a ClusterIP Service, the answer carries the Service port and the Service name as its target. For a headless Service, there is one answer per ready endpoint, carrying the endpoint's port (the resolved `targetPort`) and a per-endpoint target name: the endpoint's hostname when one is set, otherwise its IP written with dashes.

```bash
# Query SRV records for a named Service port.
# From a Pod with dig, such as the dnsutils Pod from the Kubernetes DNS debugging guide:
dig +short SRV _http._tcp.web-svc.default.svc.cluster.local

# ClusterIP Service: priority, weight, Service port, Service name
# 0 100 80 web-svc.default.svc.cluster.local.
# Headless Service with two ready Pods: one line per endpoint, targetPort, per-endpoint name
# 0 50 8080 10-244-0-7.web-svc.default.svc.cluster.local.
# 0 50 8080 10-244-0-8.web-svc.default.svc.cluster.local.
```

An ExternalName Service has no selector and no ClusterIP. CoreDNS answers its name with a CNAME to the `externalName` value, so `kubectl create service externalname billing --external-name billing.example.com` makes `billing.<namespace>.svc.cluster.local` an alias that clients follow to the external name. Nothing proxies the traffic: the client connects to whatever the CNAME target resolves to, and TLS or HTTP `Host` checks see the name the client used.

| Name Form | Example | Best Use | Operational Risk |
|-----------|---------|----------|------------------|
| Short Service name | `web-svc` | Same-namespace calls where names are unambiguous | Can resolve to the wrong namespace-local Service |
| Service plus namespace | `web-svc.default` | Cross-namespace calls in application config | Depends on the `svc.cluster.local` search suffix |
| Full Service FQDN | `web-svc.default.svc.cluster.local` | Debugging, shared config, and explicit dependencies | More verbose and cluster-domain specific |
| Headless Service name | `web-svc.default.svc.cluster.local` | Stateful peer discovery and direct endpoint answers | Clients must tolerate multiple changing IPs |
| SRV record | `_http._tcp.web-svc.default.svc.cluster.local` | Discovering a named port and target together | Only works when Service ports are named |
| ExternalName alias | `billing.default.svc.cluster.local` | A stable in-cluster name for an external dependency | Only a CNAME: no proxying, ports, or health checks |

Before running this, what output do you expect from a headless Service with three ready Pods: one IP, multiple IPs, or no IP? The correct expectation is three endpoint IPs when the selector matches ready Pods and the DNS query asks for the Service name. If you see no answer, check the Service selector and EndpointSlices before blaming CoreDNS.

Search domains are convenience features, but they are also a form of hidden context. The same application container image can resolve the same bare name differently when it runs in two namespaces, even if the command inside the container is identical. That is why production configuration should make ownership boundaries explicit. A library default of `db` may look harmless in a development namespace, then become dangerous in a cluster where each team owns a local `db` Service.

Fully qualified names are not always necessary, but they are excellent diagnostic tools. When a short name fails, ask for the full Service FQDN and compare the result. If the full name works and the short name fails, the Service probably exists and CoreDNS probably knows it, so the bug is in search behavior, the client configuration, or the lookup tool. If both forms fail, move toward Service existence, namespace spelling, CoreDNS health, or client resolver settings.

The cluster domain is another place where assumptions can leak into manifests. Many examples use `cluster.local`, and most training clusters do too, but Kubernetes allows a different cluster domain. Application configuration that hardcodes a full `cluster.local` name is explicit, but it is also less portable than `service.namespace` when the search list is trustworthy. During exams and incident response, use the full FQDN to remove ambiguity; during product design, decide whether portability or explicitness matters more.

---

## CoreDNS Configuration and Customization

CoreDNS is configured through a ConfigMap named `coredns` in `kube-system`. The Corefile inside that ConfigMap defines server blocks, and each server block lists the plugins that handle, modify, observe, cache, or forward a query for its zones. The plugin model keeps the whole DNS behavior in one readable place: one Corefile shows how Kubernetes names, external names, caching, and health endpoints are handled.

```bash
# Check CoreDNS pods.
kubectl get pods -n kube-system -l k8s-app=kube-dns

# Check the CoreDNS Deployment and the image it runs.
kubectl get deployment coredns -n kube-system -o wide

# Check the DNS Service. kubeadm names it "kube-dns" for compatibility.
kubectl get svc kube-dns -n kube-system

# View CoreDNS configuration.
kubectl get configmap coredns -n kube-system -o yaml
```

The Corefile below is the one kubeadm 1.37 writes for the cluster domain `cluster.local`. Other installers and managed services start from similar plugins, but read your own cluster's ConfigMap before you edit anything. A Corefile error or a careless plugin change can affect every Pod in the cluster, so treat CoreDNS changes like infrastructure changes, not like editing one application's ConfigMap. <!-- exam-version-literal: example 1.37 -->

```yaml
# CoreDNS ConfigMap written by kubeadm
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
| `kubernetes` | Answers Service, endpoint, and Pod names for `cluster.local` and reverse lookups for the Service and Pod ranges, with a 30-second TTL here | Cluster names fail when API access, the cluster domain, or plugin settings are wrong |
| `forward` | Sends other queries to the resolvers in the CoreDNS Pod's `/etc/resolv.conf` (the node's), with at most 1000 concurrent upstream queries | External names fail when upstream resolvers or egress paths are broken |
| `cache` | Caches answers for up to 30 seconds, but not for `cluster.local`: kubeadm disables both positive and negative caching for the cluster zone | Cluster answers follow API changes immediately; external answers can stay cached briefly |
| `errors` | Logs query errors | CoreDNS logs become more useful during failures |
| `health` | Serves `/health` on port 8080 for the liveness probe; `lameduck 5s` keeps answering for five seconds during shutdown | Liveness failures restart the CoreDNS container |
| `ready` | Serves `/ready` on port 8181 once plugins such as `kubernetes` have synced | Not-ready Pods drop out of the `kube-dns` EndpointSlices |
| `prometheus` | Exposes metrics on port 9153 | Query rates, errors, and latency can be scraped for observability |
| `loop` | Detects forwarding loops at startup | A loop stops CoreDNS, so the Pod ends in `CrashLoopBackOff` |
| `reload` | Checks the Corefile every 30 seconds, plus or minus up to 15 seconds of jitter, and reloads gracefully when it changed | Edits apply without a restart; a broken Corefile is rejected and the old one keeps running |
| `loadbalance` | Shuffles the order of A, AAAA, and MX records in an answer | Clients avoid always choosing the first returned address |

The `kubernetes` plugin is the piece that makes a Service object appear as a DNS answer. It watches Kubernetes resources and responds for the configured zones, here `cluster.local`, `in-addr.arpa`, and `ip6.arpa`. The `fallthrough in-addr.arpa ip6.arpa` line tells CoreDNS to pass reverse lookups the plugin cannot answer to later plugins, normally `forward`, instead of returning `NXDOMAIN`. Names under `cluster.local` never fall through: a missing Service is an authoritative `NXDOMAIN` from the plugin.

The `cache` stanza explains a behavior many older guides get wrong. Because kubeadm disables caching for `cluster.local`, CoreDNS answers cluster names from its live API watch, so a new or changed Service shows up in DNS as soon as the watch delivers the change. Clients can still hold an answer for its TTL, 30 seconds with this Corefile, and external names are cached by CoreDNS for up to 30 seconds. kubeadm has written this stanza since its 1.32 release. <!-- exam-version-literal: historical 1.32 -->

Plugin order is a common source of confusion. CoreDNS runs the plugins of a server block in an order fixed when CoreDNS was built, not in the order you write them in the Corefile. In the standard build, `hosts` runs before `kubernetes`, and `kubernetes` before `forward`, wherever those lines sit in the block. The one ordering you control is between several `forward` lines in one block: they are evaluated in the order listed, so a more specific domain must come before `forward .`.

Custom entries are sometimes needed for legacy systems, split-horizon names, or lab environments. The safest pattern is to add a narrow `hosts` entry or a specific forwarding rule while preserving normal Kubernetes resolution. The dangerous pattern is a plugin that stops queries for names it does not know, because then the rest of the plugin chain never gets a chance to answer cluster Service names.

```yaml
# Add custom DNS entries and a stub domain.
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

The `fallthrough` inside the `hosts` block is not decorative. Without a zone, `hosts` is authoritative for every zone of its server block, which here is the root zone `.`, and it runs before `kubernetes`. Without `fallthrough`, an A or AAAA lookup for a name that has no address in the `hosts` data stops at the `hosts` plugin instead of continuing to the Kubernetes plugin or the general forwarder, and that includes every Service name. The client gets `SERVFAIL`, not `NXDOMAIN`: the `hosts` plugin has no SOA record to build a proper negative answer. The `hosts` data is the inline entries plus the CoreDNS container's own `/etc/hosts`, so `localhost` still answers, and reverse (PTR) lookups that `hosts` cannot answer are passed on even without `fallthrough`; do not read either as proof that the block is harmless. That one missing line can turn a small custom mapping into a cluster-wide Service discovery outage, which is why CoreDNS edits should be reviewed and rolled out with a quick rollback command ready.

The second server block, `corp.example.com:53`, is a stub domain: CoreDNS picks the server block with the most specific matching zone, so queries under `corp.example.com` go to `10.0.0.53` while everything else uses the first block. The Kubernetes documentation writes stub domains this way. A `forward corp.example.com 10.0.0.53` line placed before `forward .` in the first block also works, because several `forward` lines are evaluated in order.

```bash
# After editing, the reload plugin applies the change without a restart.
# Wait for the kubelet to update the mounted ConfigMap and for the reload check:
# the Kubernetes documentation says to allow up to two minutes.
kubectl logs -n kube-system -l k8s-app=kube-dns --tail=20
```

Reload is graceful in both directions. When the new Corefile parses, each CoreDNS Pod logs a new `Running configuration SHA512 = ...` line and switches over. When it does not, the Pod logs `Corefile parse failed` or `Corefile changed but reload failed` and keeps serving the previous configuration. That safety net disappears when a Pod restarts: a new CoreDNS container reads the broken Corefile at startup and fails. A `kubectl rollout restart deployment coredns -n kube-system` after a bad edit replaces working Pods with failing ones, so check the logs for the new hash before you restart anything.

Exercise scenario: you need `legacy-api.internal` to resolve to `10.0.5.100` for every Pod while ordinary Service names continue working. A `hosts` block can solve that requirement, but the cluster-wide blast radius means you should save the previous Corefile, change only the minimum lines, verify `kubernetes.default.svc.cluster.local`, verify the new legacy name, and check CoreDNS logs. If either verification fails, put the saved Corefile back before troubleshooting application teams one by one.

```bash
# Capture the current ConfigMap before editing.
saved=coredns-before-$(date +%Y%m%d-%H%M%S).yaml
kubectl get configmap coredns -n kube-system -o yaml > "$saved"

# Open the live ConfigMap in your editor, but only when the copy is not empty.
test -s "$saved" && kubectl edit configmap coredns -n kube-system
```

Each run saves a new file, so a second edit does not overwrite the first copy. To go back, run the next block in the same directory: it puts back the copy named in `$saved`, prints `configmap/coredns replaced`, and sends nothing when that file is missing or empty. In a new terminal, or when `$saved` was made after the wrong edit, first go to the directory with the copies, list them with `ls -l coredns-before-*.yaml`, and set `saved=` to the last one that is not empty and was made before the wrong edit; the name holds the date and time. `sed` removes the old `resourceVersion`, because the API server refuses a replace that carries an outdated one.

```bash
test -s "$saved" && sed '/^  resourceVersion:/d' "$saved" | kubectl replace -f -
```

Do not use CoreDNS customizations to hide poor Service naming. If a team keeps confusing `db` in multiple namespaces, adding a global DNS alias may make the next outage harder to diagnose because the name no longer reflects ownership or namespace. Prefer explicit application configuration, stable naming conventions, and namespace-qualified Service references before you reach for cluster-wide DNS rewrites.

Treat the Corefile like executable infrastructure code. A small indentation mistake may not matter to YAML if the block scalar still parses, but a malformed Corefile is rejected by every reload and breaks every CoreDNS Pod that restarts. Before editing, capture the current ConfigMap, make one conceptual change, and verify both a known cluster name and the custom behavior you intended. If your environment has change control, include the exact rollback command in the change record.

Caching is another reason DNS changes can appear inconsistent for a short time. CoreDNS caches external answers according to its `cache` plugin settings, and client libraries or language runtimes can maintain their own caches as well. If you change a Service, the Corefile, or an upstream record and one process still sees the old answer briefly, check TTLs and client behavior before assuming the cluster ignored your change. For critical migrations, design a transition period rather than relying on instant DNS convergence.

Forwarding rules deserve the same narrowness as firewall rules. A broad `forward .` sends everything not handled earlier to upstream resolvers, while a stub domain such as `corp.example.com:53` affects only a chosen suffix. When a private corporate zone must resolve inside Pods, a narrow stub domain is usually easier to reason about than replacing every upstream resolver. It also makes failure isolation clearer when only one external suffix fails.

Observability turns CoreDNS from a black box into a debuggable service. Logs help during acute failures, but metrics are better for spotting rising query volume, error rates, and latency before users complain. Because every Pod depends on DNS, CoreDNS saturation can look like a random application slowdown across many namespaces. In production, alerting on CoreDNS availability and error patterns is a practical part of service discovery reliability, not an optional extra.

Large clusters often add NodeLocal DNSCache, a caching agent that runs as a DaemonSet on every node. Pods send queries to the agent on their own node, which answers from its cache and forwards cluster names to CoreDNS. The documented benefits are fewer conntrack entries and races for UDP DNS, and connections to CoreDNS that can be upgraded to TCP. It is a performance and reliability layer on top of CoreDNS, not a replacement, and it adds one more hop to check when DNS misbehaves.

---

## Debugging DNS Failures

DNS debugging should start from a real client Pod or from a temporary Pod in the same namespace. Testing on your laptop proves almost nothing about cluster search domains, DNS policies, NetworkPolicy, or the cluster DNS IP written by kubelet. A temporary debug Pod gives you the same resolver configuration an application gets, and that makes your evidence much more useful during an incident or an exam task.

The Kubernetes "Debugging DNS Resolution" guide uses a `dnsutils` Pod built from `registry.k8s.io/e2e-test-images/agnhost:2.39`. That image carries BIND's `dig`, `nslookup`, and `host`, plus `curl`, so its lookups follow the Pod's search list and `ndots` the way application resolvers do. Because the image's entrypoint is the `agnhost` binary, add `--command` when you pass a lookup command to `kubectl run`.

```text
DNS Issue?
    │
    ├── Step 1: Test from inside a Pod in the affected namespace
    │   kubectl run dns-test -n <ns> --rm -i --restart=Never \
    │     --image=registry.k8s.io/e2e-test-images/agnhost:2.39 --command -- nslookup <service>
    │       │
    │       ├── Works? -> DNS is fine, issue is elsewhere
    │       │
    │       └── Fails? -> Continue debugging
    │
    ├── Step 2: Check CoreDNS is running and has endpoints
    │   kubectl get pods -n kube-system -l k8s-app=kube-dns
    │   kubectl get endpointslices -n kube-system -l kubernetes.io/service-name=kube-dns
    │       │
    │       └── Not running or no endpoints? -> Fix the CoreDNS Deployment
    │
    ├── Step 3: Check CoreDNS logs
    │   kubectl logs -n kube-system -l k8s-app=kube-dns
    │       │
    │       └── Errors? -> Check the Corefile and the system:coredns ClusterRole
    │
    ├── Step 4: Check Pod resolv.conf
    │   kubectl exec <pod-name> -n <ns> -- cat /etc/resolv.conf
    │       │
    │       └── Wrong nameserver? -> Check kubelet clusterDNS and Pod DNS policy
    │
    └── Step 5: Test external DNS
        kubectl run dns-test -n <ns> --rm -i --restart=Never \
          --image=registry.k8s.io/e2e-test-images/agnhost:2.39 --command -- nslookup example.com
            │
            └── Fails? -> Check the forward plugin and upstream reachability
```

The workflow separates symptoms that sound similar. `NXDOMAIN` means the DNS server answered that the name does not exist, which points toward spelling, namespace, Service existence, or search behavior. A timeout means the query did not get an answer, which points toward CoreDNS reachability, NetworkPolicy, CNI problems, or upstream DNS failure. `SERVFAIL` means a DNS server responded but could not complete the lookup, which often sends you to CoreDNS logs, its API permissions, or upstream resolver health.

```bash
# Test DNS from inside the cluster.
kubectl run dns-test --rm -i --restart=Never \
  --image=registry.k8s.io/e2e-test-images/agnhost:2.39 --command -- nslookup kubernetes

# Test a specific Service FQDN.
kubectl run dns-test --rm -i --restart=Never \
  --image=registry.k8s.io/e2e-test-images/agnhost:2.39 --command -- \
  nslookup web-svc.default.svc.cluster.local

# Test with the DNS Service IP explicitly.
kubectl run dns-test --rm -i --restart=Never \
  --image=registry.k8s.io/e2e-test-images/agnhost:2.39 --command -- \
  nslookup web-svc.default.svc.cluster.local "$(kubectl get svc kube-dns -n kube-system -o jsonpath='{.spec.clusterIP}')"
```

Those three tests answer different questions. The first asks whether the default resolver path in the temporary Pod can resolve a known cluster Service through the search list. The second removes namespace ambiguity by using the full Service name. The third bypasses the Pod's `nameserver` setting and sends the query to the current DNS Service IP, which helps identify whether `/etc/resolv.conf` is wrong or CoreDNS itself is not answering correctly.

BusyBox images need one extra caution, because BusyBox's `nslookup` is its own small DNS client rather than the C library resolver. In the BusyBox 1.36 source, it appends the `search` domains only to a name with no dot at all, and it ignores `ndots`. So from a `busybox:1.36` Pod, `nslookup web` can succeed while `nslookup web.default` returns `NXDOMAIN` even though cluster DNS is healthy, and `wget http://web.default/` in the same Pod still works because `wget` uses the C library resolver. Treat a BusyBox `NXDOMAIN` on a dotted short name as a tool limit, not a DNS failure: repeat it with the FQDN, or use the `dnsutils` Pod. <!-- exam-version-literal: example 1.36 -->

```bash
# Check resolver configuration in an existing Pod.
kubectl exec my-app-pod -- cat /etc/resolv.conf

# Check CoreDNS logs.
kubectl logs -n kube-system -l k8s-app=kube-dns --tail=50

# Confirm CoreDNS can still list and watch what it needs.
kubectl describe clusterrole system:coredns
```

When you need to see whether queries reach CoreDNS at all, the debugging guide adds the `log` plugin to the Corefile for a short time, which logs every query with its response code. Remove it again afterward: on a busy cluster it produces a log line per query. A `system:coredns` ClusterRole that lost `list` and `watch` on Services, EndpointSlices, or Namespaces shows up as `SERVFAIL` answers and errors in the CoreDNS logs. kubeadm's ClusterRole also grants Pods, but CoreDNS starts a Pod watch only under `pods verified`, so with the default `pods insecure` Corefile a missing Pods rule is not the cause of a `SERVFAIL`.

Keep a debug Pod running when you need repeated interactive tests. In restricted environments, a small image that is already cached on the nodes may be more reliable than a tool-heavy image that must be pulled during a failure.

```bash
# Create a debug Pod with dig, nslookup, host, and curl (the documented dnsutils image).
kubectl run dnsutils --image=registry.k8s.io/e2e-test-images/agnhost:2.39 --restart=Never

# Wait for the Pod to be ready.
kubectl wait --for=condition=Ready pod/dnsutils --timeout=60s

# Use it for DNS debugging.
kubectl exec dnsutils -- dig +search web-svc
kubectl exec dnsutils -- dig web-svc.default.svc.cluster.local
kubectl exec dnsutils -- host web-svc
kubectl exec dnsutils -- nslookup web-svc

# Cleanup.
kubectl delete pod dnsutils
```

`dig` is the exception among these tools: it does not use the search list unless you pass `+search`, so `dig web-svc` asks for the single-label name `web-svc.` and gets no Kubernetes answer. `nslookup` and `host` apply the search list by default.

When DNS succeeds, keep going until you prove the next layer. A successful lookup of `web-svc.default.svc.cluster.local` only proves name resolution. It does not prove that the Service selects ready endpoints, that the target port is correct, that NetworkPolicy allows traffic, or that the application is listening. Follow DNS with `kubectl get endpointslices`, `kubectl describe service`, and an actual connection test when the reported symptom is an application timeout.

| Symptom | Likely Cause | How to Confirm | Better Next Step |
|---------|--------------|----------------|------------------|
| `NXDOMAIN` | Service name, namespace, or search path mismatch | Query the full FQDN and list Services in the namespace | Correct the name or use namespace-qualified config |
| Timeout | DNS packet is not answered | Query the `kube-dns` Service IP directly and check network policy | Inspect CoreDNS reachability, CNI, and policy rules |
| `SERVFAIL` | CoreDNS or upstream resolver cannot complete the query, or a custom `hosts` block without `fallthrough` | Check CoreDNS logs, the Corefile, and query a known cluster name | Separate Kubernetes plugin failures from forwarding failures and recent Corefile edits |
| Wrong IP returned | Unexpected Service, stale client cache, or headless endpoint behavior | Compare the DNS answer to the Service ClusterIP and EndpointSlices | Fix selectors or wait for TTL/client cache expiration |
| External domains fail | Forwarding path or upstream DNS is broken | Resolve cluster Service names and then test external names | Check Corefile `forward`, node DNS, and egress rules |

Stop and think: a Pod reports `connection timed out` when calling another Service by name. Is this necessarily a DNS problem? No. First resolve the name from the same namespace, then connect to the resolved target or Service name with the expected port, then inspect Service endpoints. DNS is only one layer, and changing CoreDNS before proving a name lookup failure can create a wider incident than the one you started with.

The exam-friendly habit is to write down the smallest fact each command proves. `kubectl get pods -n kube-system -l k8s-app=kube-dns` proves Pods exist, not that they answer correctly. `kubectl logs` proves whether CoreDNS saw or reported errors, not that every client can reach it. `cat /etc/resolv.conf` proves the client's configured resolver path, not that the resolver is healthy. That discipline prevents random command hopping under time pressure.

Namespace placement matters even for temporary debug Pods. If the affected application runs in `staging`, a debug Pod in `default` has a different first search domain and may miss the exact ambiguity causing the failure. Create the diagnostic Pod in the same namespace unless you are deliberately comparing namespaces. That one habit catches many mistakes where `api` means one Service to the application and another Service to the engineer running ad hoc commands.

Do not ignore negative evidence from successful lookups. If a full FQDN resolves and the returned IP matches the Service ClusterIP, DNS has done its job for that name at that moment. Continuing to restart CoreDNS after that point wastes time and can disrupt other workloads. Move to Service selectors, EndpointSlices, target ports, readiness, and policies. DNS troubleshooting is most valuable when it tells you when to stop troubleshooting DNS.

Client behavior can complicate clean laboratory reasoning. Some applications cache DNS answers longer than the DNS TTL, some retry with their own resolver libraries, and some connection pools keep using old addresses until connections are recycled. When command-line tools show a corrected answer but the application still fails, compare the application runtime's DNS behavior, connection reuse, and rollout timing. The cluster DNS layer may already be fixed while the workload process still needs a restart or configuration reload.

CoreDNS logs should be interpreted with query volume in mind. A quiet log is not proof that clients are not querying; the default Corefile has `errors` but not `log`, so successful queries are not logged. A noisy log during a failure can be useful, but repeated messages from one namespace may hide a broader pattern. Pair logs with targeted queries from a debug Pod and object inspection from the Kubernetes API so you are not reading isolated log lines as the whole story.

```bash
# Inspect Service and EndpointSlice state after DNS succeeds.
kubectl get svc web-svc -n default
kubectl get endpointslices -n default -l kubernetes.io/service-name=web-svc
kubectl describe svc web-svc -n default
```

---

## DNS Policies, Pod Records, and SRV Lookups

Pod DNS policy decides what kubelet writes into the Pod resolver file. A Pod without a `dnsPolicy` gets `ClusterFirst`, which sends every query to cluster DNS; CoreDNS answers cluster names and forwards the rest upstream. `Default` is not the default: it means the Pod inherits the node's resolver settings, which is useful for rare host-like workloads but usually wrong for applications that need Service names. `None` means you supply the DNS configuration yourself through `dnsConfig`.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: dns-policy-demo
spec:
  dnsPolicy: ClusterFirst
  containers:
  - name: app
    image: nginx
```

| Policy | Behavior | Use Carefully When |
|--------|----------|--------------------|
| `ClusterFirst` | Uses cluster DNS, which answers cluster names and forwards external names; on a `hostNetwork: true` Pod it falls back to `Default` behavior | Default for ordinary Pods |
| `Default` | Uses the node's DNS settings | A Pod intentionally should behave like the node resolver |
| `ClusterFirstWithHostNet` | Uses cluster DNS even when `hostNetwork: true` | Host-networked Pods still need Service discovery |
| `None` | Uses only the DNS settings you provide in `dnsConfig`, which must list at least one nameserver | You need custom nameservers, searches, or resolver options |

Host-networked Pods are a common DNS trap because they share the node network namespace. A `hostNetwork: true` Pod that keeps the default `ClusterFirst` policy silently gets the node's resolver, the same as `Default`. External names may then work through the node resolver while Kubernetes Service names fail. That asymmetry is a clue: the Pod can resolve public names, but it is not asking CoreDNS for `*.svc.cluster.local` names.

```yaml
# Pod using host network while still using cluster DNS.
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

`dnsConfig` works with every policy. Its `nameservers` (at most three), `searches` (at most 32 domains and 2048 characters, counting the spaces), and `options` are merged into what the policy generates, with duplicates removed, and with `None` they are the whole configuration. That makes a narrow change possible: keep `ClusterFirst` and add one option, such as a lower `ndots`, instead of replacing the whole resolver path.

Custom DNS settings are valid, but they should be narrow and intentional. Setting `dnsPolicy: None` with public nameservers such as `1.1.1.1` or `8.8.8.8` can make external DNS work while breaking Service discovery because those public resolvers do not know your Kubernetes cluster domain.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: custom-dns
spec:
  dnsPolicy: "None"
  dnsConfig:
    nameservers:
    - 1.1.1.1
    - 8.8.8.8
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

What would happen if you set `dnsPolicy: Default` on a Pod and then tried to resolve `my-service.default.svc.cluster.local`? It depends on the node's resolver, but the safe expectation is failure unless the node resolver has been configured to forward cluster domains into CoreDNS. Ordinary nodes usually do not know Kubernetes Service records, so `Default` moves the Pod away from the cluster DNS path that makes Service discovery work.

A Pod's own name can also matter. By default the hostname inside a Pod is its `metadata.name`. Setting `spec.hostname` and `spec.subdomain` gives the Pod a fully qualified name such as `busybox-1.busybox-subdomain.my-namespace.svc.cluster.local`, and DNS publishes an A or AAAA record for that name when a headless Service with the same name as the subdomain exists in the namespace. StatefulSets use exactly this mechanism to give `web-0` and `web-1` stable names through their headless Service. `setHostnameAsFQDN: true` makes `hostname` inside the container return the full name, and a Pod whose FQDN would exceed the 64-character kernel hostname limit then fails to start.

Named ports and SRV records connect DNS to port discovery. A Service with `name: http` on a TCP port produces an SRV answer under `_http._tcp.<service>.<namespace>.svc.cluster.local`. Many HTTP applications still use normal A or AAAA lookups plus configured ports, but SRV records are useful in systems that discover peers and ports dynamically. For the CKA, know how to recognize the record shape, why the named port is required, and that a headless Service answers with each endpoint's target port.

```yaml
# Service with a named port.
apiVersion: v1
kind: Service
metadata:
  name: web-svc
spec:
  selector:
    app: web
  ports:
  - name: http
    port: 80
    targetPort: 8080
```

```bash
# SRV record format:
# _<port-name>._<protocol>.<service>.<namespace>.svc.cluster.local
# From a Pod with dig:
dig +short SRV _http._tcp.web-svc.default.svc.cluster.local
```

There is a design tradeoff hiding behind every DNS policy change. Lowering `ndots` can reduce wasted search-domain attempts for external names, but it can also change lookup order for relative names that applications already rely on. Replacing nameservers can satisfy a special compliance or network requirement, but it can remove CoreDNS from the path. Using host networking can be necessary for node-level agents, but it forces you to choose `ClusterFirstWithHostNet` when the agent also needs Service discovery.

The safest default is to leave ordinary workloads on `ClusterFirst`. Most application Pods need Service discovery more than they need direct access to the node's resolver behavior, and CoreDNS can still forward external names. Reach for `Default` only when the workload intentionally behaves like software on the node, and document that cluster Service names may not resolve. Reach for `None` only when you can state every nameserver, search suffix, and option you are taking responsibility for.

DNS policy also interacts with security controls. A NetworkPolicy may allow application traffic but accidentally block UDP and TCP port 53 from Pods to CoreDNS, or it may block CoreDNS egress to upstream resolvers. The symptom changes depending on which leg is blocked: cluster names may time out from selected namespaces, or external names may fail while Service names work. When policies are in play, include DNS traffic in the allowed paths deliberately instead of assuming it is always exempt.

For StatefulSets, DNS identity is part of the workload contract. A database member or queue broker may need to know peer names such as `web-0` and `web-1`, and a headless Service gives those identities a stable DNS form. That does not mean every StatefulSet client should bypass Services completely. Use stable Pod names for peer protocols that require them, and use normal Services when clients simply need to reach any healthy instance.

SRV records are powerful precisely because they include more than an address, but many applications do not query them by default. If a system expects SRV discovery, ensure the Service port has a stable name and the client is actually asking the SRV record shape. If a system expects a normal A record, adding a named port will not magically teach the client to discover ports. DNS can publish information only in formats the client knows how to read.

---

## Patterns & Anti-Patterns

Use DNS names as part of an explicit service contract. A same-namespace application can use short names when the namespace is the ownership boundary, but shared platform components and cross-namespace clients should prefer namespace-qualified names. This pattern works because it makes the dependency visible in configuration, reduces accidental shadowing by same-name Services, and gives reviewers a clear place to evaluate whether namespace coupling is intentional.

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---------|----------------|--------------|-----------------------|
| Namespace-qualified Service names | Shared dependencies and cross-team calls | Avoids accidental same-namespace resolution | Document the owning namespace and lifecycle |
| Full FQDNs in diagnostics | Incident response and CKA tasks | Removes search-domain ambiguity | Adjust if the cluster domain is not `cluster.local` |
| Headless Service for stable peers | StatefulSets and peer discovery | Returns endpoint identities instead of one virtual IP | Clients must handle multiple addresses and churn |
| CoreDNS change with rollback | Cluster-wide DNS customization | Limits blast radius and improves recovery | Keep the previous Corefile and verify core names immediately |
| Node-local DNS caching | Large clusters with heavy DNS load | Shortens the query path and reduces conntrack pressure | One more component to monitor and upgrade |

Another strong pattern is to debug DNS from the namespace where the workload runs. Search domains are namespace-sensitive, so a lookup from `default` can prove the wrong thing for an application in `payments`, `staging`, or `team-a`. Create the temporary Pod in the target namespace, resolve the same name the application uses, and then resolve the full FQDN to compare ambiguity against explicit intent.

```bash
kubectl run dns-test -n staging --rm -i --restart=Never \
  --image=registry.k8s.io/e2e-test-images/agnhost:2.39 --command -- nslookup api-service

kubectl run dns-test -n staging --rm -i --restart=Never \
  --image=registry.k8s.io/e2e-test-images/agnhost:2.39 --command -- \
  nslookup api-service.production.svc.cluster.local
```

Avoid treating CoreDNS as the first place to patch every connectivity problem. Teams fall into this anti-pattern because the error message mentions a host name, and DNS is easier to change centrally than application configuration. The better alternative is to classify the failure by response: `NXDOMAIN`, timeout, `SERVFAIL`, wrong IP, or post-resolution connection failure. That classification tells you whether to inspect names, CoreDNS, network reachability, upstream forwarding, Service selectors, or application ports.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Using `Default` DNS policy for ordinary Pods | Service names stop resolving because the node resolver is used | Keep `ClusterFirst` unless the Pod truly needs node DNS behavior |
| Relying on short names across namespaces | Clients can reach a same-name local Service unexpectedly | Use `service.namespace` or the full FQDN |
| Editing CoreDNS without rollback | One typo can break cluster-wide discovery at the next CoreDNS restart | Save the Corefile first and verify immediately after the reload |
| Removing `fallthrough` from custom plugins | Unmatched names stop before Kubernetes or forwarding plugins answer | Preserve fallthrough where later plugins must handle misses |
| Restarting CoreDNS to "apply" an edit | A broken Corefile kills Pods that reload had kept running on the old config | Wait for the reload log line, then verify; restart only a known-good config |
| Debugging from the wrong namespace | Search-domain results do not match the affected workload | Run temporary debug Pods in the workload namespace |
| Assuming DNS success proves app connectivity | The request can still fail on Service selectors, ports, policy, or app health | Follow resolution with endpoint and connection checks |

The most reliable operating model is conservative: use Kubernetes-native Service names for normal discovery, keep custom CoreDNS rules small, monitor CoreDNS health and errors, and reserve DNS policy overrides for workloads that genuinely need them. That does not make DNS boring. It makes DNS predictable, which is exactly what you want from the system every microservice depends on before it can call anything else.

---

## Decision Framework

Choose the narrowest DNS change that solves the actual problem you proved. If the problem is an ambiguous name, change application configuration to a namespace-qualified name. If the problem is a missing Service record, fix the Service or namespace. If the problem is external forwarding, inspect the Corefile `forward` plugin and upstream reachability. If the problem is one Pod's resolver file, inspect `dnsPolicy`, `dnsConfig`, and whether host networking changed the expected behavior.

```text
Start with the failing name
    │
    ├── Does the full Service FQDN resolve from the affected namespace?
    │       │
    │       ├── Yes -> Short-name/search behavior, lookup tool, or app config is suspect
    │       └── No  -> Check Service existence, namespace, endpoints, and CoreDNS
    │
    ├── Does kubernetes.default.svc.cluster.local resolve?
    │       │
    │       ├── Yes -> CoreDNS Kubernetes path works for at least one known Service
    │       └── No  -> Check CoreDNS Pods, kube-dns EndpointSlices, logs, and client resolv.conf
    │
    ├── Do external names fail while cluster names work?
    │       │
    │       ├── Yes -> Check CoreDNS forward plugin and upstream DNS egress
    │       └── No  -> Continue testing the application path after DNS
    │
    └── Is only one Pod affected?
            │
            ├── Yes -> Inspect dnsPolicy, dnsConfig, hostNetwork, and resolv.conf
            └── No  -> Treat CoreDNS, Service naming, or network policy as shared suspects
```

| Situation | Prefer This | Avoid This | Reason |
|-----------|-------------|------------|--------|
| Same-namespace app-to-app call | Short Service name | Full domain everywhere by habit | Short names are readable when namespace ownership is clear |
| Cross-namespace dependency | `service.namespace` or full FQDN | Bare Service name | Search domains try the caller's namespace first |
| Host-networked agent needs Services | `ClusterFirstWithHostNet` | `ClusterFirst` or `Default` | Host networking makes `ClusterFirst` fall back to the node resolver |
| External name latency from many search attempts | Review `ndots` and trailing-dot behavior | Replacing CoreDNS wholesale | The issue may be lookup order, not DNS failure |
| Legacy internal name for all Pods | Small CoreDNS `hosts` rule or stub domain with rollback | Per-Pod hardcoded hacks | Cluster-wide rule is maintainable when narrowly scoped |
| Stable alias for an external dependency | ExternalName Service | Hardcoded external names in every app | One in-cluster name can be repointed later |
| Stateful peer identity | Headless Service plus StatefulSet naming | Random Pod IP references | Stable DNS identity matches workload semantics |

This framework is intentionally practical for Kubernetes {{exam-version cka}} and the CKA style of troubleshooting. You are usually not asked to design a global enterprise DNS architecture during an exam; you are asked to prove why a Service name does or does not resolve and fix the smallest broken part. The same approach scales to production because it avoids broad changes until the evidence points at a shared DNS component.

When you are under time pressure, prefer questions that divide the problem space cleanly. "Can this Pod resolve `kubernetes.default.svc.cluster.local`?" separates the basic cluster DNS path from the application-specific name. "Can it resolve the full FQDN?" separates Service existence from search-domain behavior. "Does the Service have EndpointSlices?" separates DNS from traffic delivery. These questions are faster than memorizing long command sequences because each answer changes your next move.

For design reviews, write DNS decisions in the same language you use for ownership and failure domains. A short name says the dependency is local to the namespace. A namespace-qualified name says another namespace owns the dependency. A headless Service says clients are allowed to see individual endpoints. A CoreDNS customization says the platform owns a cluster-wide naming rule. Making those meanings explicit prevents DNS from becoming an accidental architecture diagram that nobody agreed to maintain.

---

## Did You Know?

- **CoreDNS reached general availability for Kubernetes cluster DNS in 1.11, when kubeadm made it its default, and became the default DNS server for Kubernetes in 1.13**: kube-dns, the original add-on, ran several containers per Pod, while CoreDNS brought a single plugin-based server that is easier to extend and inspect through a Corefile. <!-- exam-version-literal: historical 1.11 1.13 -->
- **The DNS Service is still named `kube-dns` and the CoreDNS Pods still carry `k8s-app=kube-dns`**: those compatibility names keep older assumptions working, so troubleshooting commands should check the Service name and the backing CoreDNS Pods together.
- **kubelet writes `ndots:5` into every `ClusterFirst` Pod's `/etc/resolv.conf`**: names with fewer than five dots are tried through the cluster search domains before the final absolute query, which can affect external DNS latency.
- **kubeadm's Corefile does not cache `cluster.local` answers**: the `cache` plugin skips the cluster zone, so CoreDNS serves Service names from its live API watch, while external answers are still cached for up to 30 seconds.

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Using a bare Service name for a cross-namespace dependency | Search domains try the caller's namespace first, so a same-name local Service can shadow the intended target | Use `service.namespace` or the full FQDN in cross-namespace configuration |
| Assuming CoreDNS is healthy because Pods are running | A ready-looking Pod can still have Corefile errors, API watch issues, or no useful Service endpoints | Test a known cluster name, inspect the `kube-dns` EndpointSlices, and read CoreDNS logs |
| Setting `dnsPolicy: Default` on ordinary application Pods | The Pod inherits node resolver behavior and may stop resolving `*.svc.cluster.local` names | Keep `ClusterFirst` unless you intentionally need node DNS settings |
| Forgetting `ClusterFirstWithHostNet` for host-networked Pods | `ClusterFirst` on a `hostNetwork: true` Pod falls back to the node resolver, so external names work while Service names fail | Set `dnsPolicy: ClusterFirstWithHostNet` when host-networked Pods still need cluster DNS |
| Editing the CoreDNS ConfigMap without preserving `fallthrough` | A custom plugin can stop queries before later plugins see them; a `hosts` block without `fallthrough` makes normal cluster names fail with `SERVFAIL` | Keep `fallthrough` where unresolved names must continue through the plugin chain |
| Restarting CoreDNS right after an edit | `reload` keeps a working config when the new Corefile is broken, but restarted Pods cannot start with it | Read the logs for the new configuration hash or a parse error before restarting |
| Trusting a BusyBox `NXDOMAIN` for `service.namespace` | BusyBox `nslookup` skips the search list for names with a dot | Retest with the FQDN or the `dnsutils` Pod |
| Treating a timeout as proof of DNS failure | Timeouts can happen after DNS resolution due to selectors, ports, NetworkPolicy, or application health | Resolve the name first, then check EndpointSlices, Service ports, and actual connectivity |
| Replacing cluster nameservers in `dnsConfig` casually | Public or node resolvers do not know Kubernetes Service records | Preserve the CoreDNS path or document why the Pod must opt out of cluster discovery |

---

## Quiz

<details>
<summary>Question 1: Your team reports that <code>curl api</code> from namespace <code>team-a</code> reaches the wrong application after another team created an <code>api</code> Service locally. What should you check and change?</summary>

Start by confirming the caller namespace and the search domains in the affected Pod's `/etc/resolv.conf`, because `api` is a relative name. The resolver will try `api.team-a.svc.cluster.local` before any other namespace-qualified form, so the local Service can shadow the intended dependency. Change the application configuration to `api.shared` or `api.shared.svc.cluster.local`, then verify the resolved address from a debug Pod in `team-a`. Do not patch CoreDNS for this first, because the DNS system is behaving according to normal search-domain rules.

</details>

<details>
<summary>Question 2: After a cluster upgrade, applications cannot resolve Service names, but <code>kubectl get pods -n kube-system -l k8s-app=kube-dns</code> shows running CoreDNS Pods. What is your next diagnostic path?</summary>

Running Pods are only one fact, so test whether CoreDNS answers a known name such as `kubernetes.default.svc.cluster.local` from inside the cluster. Then inspect the `kube-dns` EndpointSlices, CoreDNS logs, and a failing Pod's `/etc/resolv.conf` to verify the client is using the expected nameserver. If CoreDNS logs show Corefile errors or API permission errors, focus on configuration and the `system:coredns` ClusterRole. If the known name resolves, move toward the specific Service name, namespace, and EndpointSlice state instead of restarting DNS blindly.

</details>

<details>
<summary>Question 3: You added a CoreDNS <code>hosts</code> entry for <code>legacy-api.internal</code>, and suddenly normal Service names fail with <code>SERVFAIL</code>. You wrote the <code>hosts</code> block below the <code>kubernetes</code> block. What went wrong?</summary>

The custom `hosts` block lacks `fallthrough`. Its position in the Corefile does not matter: CoreDNS runs plugins in an order fixed at build time, and `hosts` runs before `kubernetes`. Without a zone, `hosts` is authoritative for the whole server block, so it answers the one name you added and stops the A and AAAA lookups for names it has no address for, including every Service name; because it has no SOA record to build an `NXDOMAIN`, it reports `SERVFAIL` instead. That is also why the symptom points at CoreDNS rather than at a misspelled name. Put the saved Corefile back or add `fallthrough`, wait for the reload log line, and immediately verify both `legacy-api.internal` and `kubernetes.default.svc.cluster.local`. A narrow custom rule still sits in the shared cluster DNS path.

</details>

<details>
<summary>Question 4: A host-networked monitoring agent with no <code>dnsPolicy</code> set resolves <code>example.com</code> but cannot resolve <code>kubernetes.default.svc.cluster.local</code>. Why, and what do you change?</summary>

Without `dnsPolicy`, the Pod gets `ClusterFirst`, and kubelet treats `ClusterFirst` on a `hostNetwork: true` Pod as `Default`: the Pod uses the node's resolver. External DNS works through the node resolver while cluster Service names fail, because the node resolver does not normally know Kubernetes DNS records. Set `dnsPolicy: ClusterFirstWithHostNet` when the agent needs host networking and cluster service discovery. After changing it, inspect the Pod's `/etc/resolv.conf` to prove the `kube-dns` Service IP and the cluster search domains are present.

</details>

<details>
<summary>Question 5: A Pod resolves <code>web.default.svc.cluster.local</code> successfully, but HTTP requests to <code>web:8080</code> time out. Why should you avoid changing CoreDNS first?</summary>

Successful resolution proves DNS is not the first broken layer for that name. The timeout may be caused by a Service port or `targetPort` mismatch, empty or unready endpoints, NetworkPolicy, or an application that is not listening on the expected port. Check the Service, EndpointSlices, selected Pods, and a direct connection test before touching CoreDNS. Changing DNS after a successful lookup risks adding a cluster-wide problem without addressing the actual network or application failure.

</details>

<details>
<summary>Question 6: External lookups such as <code>api.example.com</code> are slow from Pods, while cluster Service lookups are fast. What resolver behavior should you investigate?</summary>

Investigate search-domain expansion and the `ndots` option in the Pod's `/etc/resolv.conf`. With kubelet's `ndots:5`, a name like `api.example.com` is tried through the cluster search domains before the final absolute query succeeds. Depending on the application and resolver library, using a trailing dot for absolute names or adding `dnsConfig.options` with a lower `ndots` to the affected Pods may reduce wasted lookups. Keep the fix scoped, because lowering `ndots` changes the lookup order for relative names too.

</details>

<details>
<summary>Question 7: A StatefulSet needs each replica to discover stable peer identities instead of one shared ClusterIP. Which DNS pattern fits, and what must clients handle?</summary>

Use a headless Service with the StatefulSet so each Pod receives a predictable DNS identity such as `web-0.web-svc.default.svc.cluster.local`. This pattern fits peer discovery because DNS exposes individual endpoint identities instead of one virtual Service IP, and SRV queries for a named port return one answer per ready Pod with its target port. Clients must handle multiple addresses, endpoint changes, and the possibility that a peer is not ready yet. For ordinary stateless traffic, a normal ClusterIP Service is usually simpler because it hides those details.

</details>

<details>
<summary>Question 8: You edited the <code>coredns</code> ConfigMap, a typo broke the Corefile, and DNS still works. A teammate wants to run <code>kubectl rollout restart deployment coredns -n kube-system</code> to "make the change apply". What do you tell them?</summary>

Do not restart. The `reload` plugin found the changed Corefile, failed to parse it, logged `Corefile parse failed` or `Corefile changed but reload failed`, and kept serving the previous configuration, which is why DNS still works. New CoreDNS containers read the broken Corefile at startup and fail, so a restart turns a harmless typo into a cluster-wide DNS outage. Fix or revert the ConfigMap, wait up to about two minutes for the kubelet update and the reload check, confirm a new `Running configuration SHA512` line in the logs, and verify a cluster name and the intended change.

</details>

---

## Hands-On Exercise

In this exercise you build a disposable kind cluster, read the DNS components kubeadm installed, then prove short-name, namespace-qualified, and FQDN lookups, same-name shadowing across namespaces, headless, SRV, Pod, and ExternalName records, a `dnsPolicy: None` Pod with `dnsConfig`, and one CoreDNS Corefile change that you restore and verify restored. Every client and server Pod uses `registry.k8s.io/e2e-test-images/agnhost:2.39`, the image the Kubernetes DNS debugging guide uses for its `dnsutils` Pod: it carries BIND's `dig` and `nslookup` plus `curl`, so lookups follow the Pod's search list and `ndots`, and its `netexec` mode serves HTTP for the backends. The image is pinned by tag because its publisher documents the tag, not a digest. kind pulls it from `registry.k8s.io` the first time, so the cluster needs internet access.

This exercise was NOT EXECUTED for this revision of the lesson. Each task states the expected result, derived from the Kubernetes 1.37, CoreDNS `v1.14.6`, and kind v0.33.0 behaviour cited in Sources, not from a recorded run: record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

You need Docker with a running daemon, kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that Docker answers, and records the ID of the Docker daemon that answered, writes it to a `docker-id` file in the run directory before creating the cluster, and so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. <!-- exam-version-literal: example 1.36 1.38 -->

The block defines two helpers. `dnslab` runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, and a `kubectl` cache directory inside the run directory on every call, so discovery and HTTP caches for this cluster never land in your home directory; every task names its namespace with `--namespace`. `dnslab_until <seconds> is|not <value> <command...>` repeats a command every 5 seconds until it passes or the time runs out. `is` passes only when the command exits 0 and its output equals the value; `not` passes only when the command exits 0 and its output does not contain the value. A failing command, such as an `exec` into a Pod that is gone or a `dig` that gets no reply, never passes either check.

```bash
dnslab() {
  command kubectl --kubeconfig "${DNSLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$DNSLAB_DIR/cache" \
    --context "kind-${DNSLAB_CLUSTER:?run the Setup block first}" "$@"
}
dnslab_until() {  # usage: dnslab_until <seconds> is|not <value> <command...>
  local limit=$1 mode=$2 want=$3 out rc waited=0
  shift 3
  while :; do
    rc=0
    out=$("$@") || rc=$?
    if [[ $rc -eq 0 && ( ( $mode == is && $out == "$want" ) || ( $mode == not && $out != *"$want"* ) ) ]]; then
      echo "PASS ($mode '$want') after ${waited}s: $*"
      return 0
    fi
    if (( waited >= limit )); then
      echo "FAIL: expected output that $mode '$want', got exit $rc and output '$out': $*" >&2
      return 1
    fi
    sleep 5
    waited=$((waited + 5))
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
dnslab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${DNSLAB_CREATED:-} || -n ${DNSLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${DNSLAB_CLUSTER:-unknown}'; run dnslab_cleanup first." >&2; false
elif [[ -z $dnslab_minor || $dnslab_minor -lt 36 || $dnslab_minor -gt 38 ]]; then
  echo "kubectl client minor '${dnslab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! docker info >/dev/null 2>&1; then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif ! DNSLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $DNSLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset DNSLAB_DOCKER_ID; false
else
  DNSLAB_DIR=$(mktemp -d /tmp/cka-dnslab.XXXXXXXX) &&
    DNSLAB_CLUSTER=cka-dnslab-$(printf %s "${DNSLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$DNSLAB_DOCKER_ID" > "$DNSLAB_DIR/docker-id" &&
    printf 'DNSLAB_DIR=%s\nDNSLAB_CLUSTER=%s\nDNSLAB_DOCKER_ID=%s\n' "$DNSLAB_DIR" "$DNSLAB_CLUSTER" "$DNSLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$DNSLAB_CLUSTER" \
      --kubeconfig "$DNSLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    DNSLAB_CREATED=true &&
    dnslab version
fi
```

Continue only when the block printed the `DNSLAB_DIR=...`, `DNSLAB_CLUSTER=...` and `DNSLAB_DOCKER_ID=...` lines, kind reported the cluster ready, and `dnslab version` shows a server version of `v1.37.0`. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the empty directory with `kept_id=$(<"$DNSLAB_DIR/docker-id"); rm -f "$DNSLAB_DIR/docker-id" && rmdir "$DNSLAB_DIR" && unset DNSLAB_DIR DNSLAB_CLUSTER DNSLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$DNSLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$DNSLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `DNSLAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$DNSLAB_DIR/kubeconfig"; kept_id=$(<"$DNSLAB_DIR/docker-id"); rm -f "$DNSLAB_DIR/docker-id" && rmdir "$DNSLAB_DIR" && unset DNSLAB_DIR DNSLAB_CLUSTER DNSLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$DNSLAB_DIR/docker-id"; false; }`.

`dnslab` refuses to run when `DNSLAB_DIR` or `DNSLAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `DNSLAB_DIR: run the Setup block first` and runs nothing.

### Task 1: Read the Cluster DNS Baseline

Wait for CoreDNS to roll out (it needs the node's network plugin first), then read the Service, its EndpointSlices, the Deployment, and the Corefile kubeadm wrote.

```bash
dnslab --namespace kube-system rollout status deployment/coredns --timeout=180s
dnslab --namespace kube-system get service kube-dns
dnslab --namespace kube-system get endpointslices -l kubernetes.io/service-name=kube-dns
dnslab --namespace kube-system get deployment coredns \
  -o jsonpath='{.spec.replicas} {.spec.template.spec.containers[0].image} {.spec.template.spec.dnsPolicy}{"\n"}'
dnslab --namespace kube-system get configmap coredns -o jsonpath='{.data.Corefile}'
```

Expected results: the rollout reports `deployment "coredns" successfully rolled out`. The `kube-dns` Service is type `ClusterIP` with CLUSTER-IP `10.96.0.10` (kind uses the Service CIDR `10.96.0.0/16`, and kubeadm takes its tenth address) and PORT(S) `53/UDP,53/TCP,9153/TCP`. One IPv4 EndpointSlice lists ports 53 and 9153 and two endpoint addresses from the Pod range `10.244.0.0/16`. The Deployment line reads `2 registry.k8s.io/coredns/coredns:v1.14.6 Default`: two replicas, the CoreDNS version kubeadm 1.37 deploys, and the node's resolver for CoreDNS itself. The Corefile matches the kubeadm Corefile in the CoreDNS Configuration section of this lesson, including the `cache 30` block with `disable success cluster.local` and `disable denial cluster.local`. <!-- exam-version-literal: example 1.37 -->

### Task 2: Read a Pod's Resolver File

Create the lab namespace and a long-running client Pod. Without arguments, the agnhost image runs its `pause` mode and simply waits, which makes it a good target for `exec`.

```bash
dnslab create namespace dns-lab
dnslab --namespace dns-lab run client --image=registry.k8s.io/e2e-test-images/agnhost:2.39 --restart=Never
dnslab --namespace dns-lab wait --for=condition=Ready pod/client --timeout=180s
dnslab --namespace dns-lab exec client -- cat /etc/resolv.conf
```

Expected results: `namespace/dns-lab created`, `pod/client created`, and `pod/client condition met`. The resolver file has three lines: `search dns-lab.svc.cluster.local svc.cluster.local cluster.local`, possibly followed by search domains your Docker host passes to the kind node; `nameserver 10.96.0.10`; and `options ndots:5`. The first search domain names the Pod's namespace, which is what makes short names namespace-local.

### Task 3: Resolve One Service by Short, Namespace-Qualified, and Full Names

Write a small Deployment and Service manifest into the run directory, apply it, and resolve the Service in three forms. The backends run agnhost's `netexec` HTTP server on a named container port `http`, and the Service maps its named port `http` from 80 to that port.

```bash
cat > "$DNSLAB_DIR/web.yaml" <<'EOF'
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
dnslab --namespace dns-lab apply -f "$DNSLAB_DIR/web.yaml"
dnslab --namespace dns-lab rollout status deployment/web --timeout=180s
dnslab_web_ip=$(dnslab --namespace dns-lab get service web -o jsonpath='{.spec.clusterIP}') &&
  echo "dns-lab web ClusterIP: $dnslab_web_ip"
dnslab --namespace dns-lab exec client -- dig +short +search web
dnslab --namespace dns-lab exec client -- dig +short +search web.dns-lab
dnslab --namespace dns-lab exec client -- dig +short web.dns-lab.svc.cluster.local
dnslab --namespace dns-lab exec client -- dig +short web
dnslab --namespace dns-lab exec client -- curl -sS --max-time 3 http://web.dns-lab/hostname
```

Expected results: `deployment.apps/web created`, `service/web created`, and a successful rollout. The echo prints a ClusterIP from `10.96.0.0/16`. The three lookups that use the search list or the full name each print exactly that ClusterIP: `web` matched the first search domain, `web.dns-lab` (one dot, fewer than five) was expanded through the search list until `web.dns-lab.svc.cluster.local` matched, and the FQDN needed no expansion. `dig +short web` without `+search` prints no address, because `dig` asked for the single-label name `web.`, which nothing in the cluster answers. The `curl` line prints the name of one `web` Pod (`web-` followed by two generated suffixes), proving an application-style resolver reached the Service by its namespace-qualified name.

### Task 4: See Same-Name Shadowing Across Namespaces

Create a second namespace with its own Service called `web`, then resolve both from the client in `dns-lab`.

```bash
dnslab create namespace dns-other
dnslab --namespace dns-other apply -f "$DNSLAB_DIR/web.yaml"
dnslab --namespace dns-other rollout status deployment/web --timeout=180s
dnslab_other_ip=$(dnslab --namespace dns-other get service web -o jsonpath='{.spec.clusterIP}') &&
  echo "dns-other web ClusterIP: $dnslab_other_ip"
dnslab --namespace dns-lab exec client -- dig +short +search web
dnslab --namespace dns-lab exec client -- dig +short +search web.dns-other
dnslab --namespace dns-lab exec client -- dig +short web.dns-other.svc.cluster.local
```

Expected results: the echo prints a second, different ClusterIP. From the client in `dns-lab`, `web` still resolves to the `dns-lab` ClusterIP from Task 3, because the client's own namespace comes first in its search list, while `web.dns-other` and the full `dns-other` FQDN both print the `dns-other` ClusterIP. Same name, two Services: only the namespace in the name, or the caller's namespace, decides which one a client reaches.

### Task 5: Read Headless, SRV, Pod, and ExternalName Records

Add a headless Service for the same `web` Pods and an ExternalName alias, then query the records Kubernetes DNS publishes for them.

```bash
dnslab --namespace dns-lab apply -f - <<'EOF'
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
  --external-name kubernetes.default.svc.cluster.local
dnslab --namespace dns-lab get endpointslices -l kubernetes.io/service-name=web-headless
dnslab --namespace dns-lab exec client -- dig +short web-headless.dns-lab.svc.cluster.local
dnslab --namespace dns-lab exec client -- dig +short SRV _http._tcp.web.dns-lab.svc.cluster.local
dnslab --namespace dns-lab exec client -- dig +short SRV _http._tcp.web-headless.dns-lab.svc.cluster.local
dnslab --namespace dns-lab exec client -- dig +short api-alias.dns-lab.svc.cluster.local
dnslab_pod_ip=$(dnslab --namespace dns-lab get pod client -o jsonpath='{.status.podIP}') &&
  echo "client Pod IP: $dnslab_pod_ip"
dnslab --namespace dns-lab exec client -- dig +short "${dnslab_pod_ip//./-}.dns-lab.pod.cluster.local"
dnslab --namespace dns-lab exec client -- dig +short 10-0-0-99.dns-lab.pod.cluster.local
```

Expected results: `service/web-headless created` and `service/api-alias created`. The headless EndpointSlice lists port 8080 and the two `web` Pod IPs, and the headless lookup prints those same two IPs (in either order, because `loadbalance` shuffles answers) instead of a ClusterIP. The ClusterIP SRV query prints one line, `0 100 80 web.dns-lab.svc.cluster.local.`: priority, weight, the Service port, and the Service name. The headless SRV query prints two lines of the form `0 50 8080 10-244-0-N.web-headless.dns-lab.svc.cluster.local.`: the weight is shared between the two endpoints, the port is the endpoint's target port, and the target is each Pod IP with dashes. The ExternalName lookup prints the CNAME target `kubernetes.default.svc.cluster.local.` followed by `10.96.0.1`, the `kubernetes` Service ClusterIP that CoreDNS resolved for you. The Pod record lookup prints the client's own IP, and `10-0-0-99.dns-lab.pod.cluster.local` prints `10.0.0.99` even though no Pod has that address: that is what `pods insecure` means.

### Task 6: Replace a Pod's Resolver With dnsPolicy None

Create a Pod that ignores the policy-generated settings and supplies its own: the cluster DNS server, but a search list that names `dns-other` instead of the Pod's own namespace, and `ndots:2`. The manifest reads the `kube-dns` ClusterIP into a variable first, and the heredoc is unquoted so the shell fills it in; `:?` stops the command if the variable is empty.

```bash
dnslab_dns_ip=$(dnslab --namespace kube-system get service kube-dns -o jsonpath='{.spec.clusterIP}') &&
  echo "kube-dns ClusterIP: $dnslab_dns_ip"
dnslab --namespace dns-lab apply -f - <<EOF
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
dnslab --namespace dns-lab wait --for=condition=Ready pod/custom-dns --timeout=180s
dnslab --namespace dns-lab exec custom-dns -- cat /etc/resolv.conf
dnslab --namespace dns-lab exec custom-dns -- dig +short +search web
dnslab --namespace dns-lab exec custom-dns -- dig +short web.dns-lab.svc.cluster.local
```

Expected results: `kube-dns ClusterIP: 10.96.0.10`, `pod/custom-dns created`, and `pod/custom-dns condition met`. The resolver file holds exactly `search dns-other.svc.cluster.local`, `nameserver 10.96.0.10`, and `options ndots:2`: with `None`, nothing from the namespace, the cluster, or the node is added. Although this Pod runs in `dns-lab`, `web` now resolves to the `dns-other` ClusterIP from Task 4, because the search list, not the Pod's namespace, decides the expansion. The FQDN still prints the `dns-lab` ClusterIP, because the nameserver is still CoreDNS. Replace the nameserver with a public resolver and the FQDN would fail as well.

### Task 7: Change the Corefile, Then Restore It

Add a `hosts` entry for `legacy-api.internal`, prove it and the normal Service names both resolve, then put the saved Corefile back and prove the restore. The block saves the live Corefile into the run directory and writes a copy with a four-line `hosts` block after the `ready` line; `diff` then shows exactly the added lines. `dnslab_corefile` replaces the `coredns` ConfigMap with one built from a Corefile file; `kubectl edit configmap coredns -n kube-system` does the same interactively in the exam.

```bash
dnslab_corefile() {  # usage: dnslab_corefile <Corefile path>
  dnslab --namespace kube-system create configmap coredns --from-file=Corefile="$1" \
    --dry-run=client -o yaml > "$DNSLAB_DIR/coredns-configmap.yaml" &&
    dnslab --namespace kube-system replace -f "$DNSLAB_DIR/coredns-configmap.yaml"
}
dnslab --namespace kube-system get configmap coredns -o jsonpath='{.data.Corefile}' \
  > "$DNSLAB_DIR/Corefile.before" &&
  grep -qx ' *ready' "$DNSLAB_DIR/Corefile.before" &&
  awk '{ print } /^ *ready$/ { print "    hosts {"; print "       10.0.5.100 legacy-api.internal"; print "       fallthrough"; print "    }" }' \
    "$DNSLAB_DIR/Corefile.before" > "$DNSLAB_DIR/Corefile.new" &&
  dnslab_must_fail 'legacy-api.internal' diff "$DNSLAB_DIR/Corefile.before" "$DNSLAB_DIR/Corefile.new"
dnslab_corefile "$DNSLAB_DIR/Corefile.new"
dnslab_until 180 is 10.0.5.100 dnslab --namespace dns-lab exec client -- dig +short legacy-api.internal &&
( dnslab_want=$(dnslab --namespace kube-system get deployment coredns -o jsonpath='{.spec.replicas}') ||
    { echo 'FAIL: cannot read the coredns Deployment replica count' >&2; exit 1; }
  [[ $dnslab_want =~ ^[1-9][0-9]*$ ]] ||
    { echo "FAIL: expected a positive coredns Deployment replica count, got '${dnslab_want}'" >&2; exit 1; }
  dnslab_pods=$(dnslab --namespace kube-system get pods -l k8s-app=kube-dns \
    -o jsonpath='{range .items[*]}{.metadata.name}={.status.podIP}{" "}{end}') ||
    { echo 'FAIL: cannot list CoreDNS Pods' >&2; exit 1; }
  set -f -- $dnslab_pods
  [[ $# -eq $dnslab_want ]] ||
    { echo "FAIL: expected $dnslab_want CoreDNS Pods, found $#" >&2; exit 1; }
  for dnslab_pod; do
    [[ -n ${dnslab_pod#*=} ]] || { echo "FAIL: ${dnslab_pod%=} has no Pod IP yet" >&2; exit 1; }
    dnslab_until 180 is 10.0.5.100 dnslab --namespace dns-lab exec client -- dig +short "@${dnslab_pod#*=}" legacy-api.internal || exit 1
  done ) &&
dnslab_until 30 is "$dnslab_web_ip" dnslab --namespace dns-lab exec client -- dig +short web.dns-lab.svc.cluster.local
dnslab --namespace kube-system logs -l k8s-app=kube-dns --tail=5
```

`dnslab_must_fail` passes only when `diff` fails and its output contains `legacy-api.internal`, so identical files or another error print `UNEXPECTED:`. The difference is the normal path and does not end a shell that has `errexit` set. Expected results: `diff` prints the four added lines (`hosts {`, the `10.0.5.100 legacy-api.internal` entry, `fallthrough`, and `}`) after the `ready` line, and nothing else. The replace prints `configmap/coredns replaced`. The first wait passes within about two minutes, once the kubelet has updated the mounted ConfigMap and the CoreDNS replica that answered that lookup has reloaded. Each replica runs its own `reload` check on its own jittered timer, so the other replica can still answer from the old Corefile for a while, and that first wait proves only one of them. The block in parentheses first checks that the number of CoreDNS Pods matches the `coredns` Deployment's replica count, then asks each Pod directly by its Pod IP and prints one `PASS` line per Pod once that Pod returns the new entry; it stops at the first `FAIL`, including a Pod that has no IP yet. The three checks are joined with `&&`, so the first `FAIL` stops the rest of the chain; the `logs` line after it runs either way, so judge the step by its `PASS` and `FAIL` lines, not by the block's final exit status. The Service-name wait passes at once, because `fallthrough` lets Service names continue to the `kubernetes` plugin. The logs show a `plugin/reload` line `Running configuration SHA512 = ...` with a new hash for each Pod that has reloaded; treat them as a hint, because the per-Pod lookups are the proof. If the first wait fails, read those logs: a `Corefile parse failed` line means the old configuration is still running, so restore the saved Corefile with the next block.

Now restore the saved Corefile and verify the restore, first in the API and then in DNS.

```bash
dnslab_corefile "$DNSLAB_DIR/Corefile.before" &&
  dnslab --namespace kube-system get configmap coredns -o jsonpath='{.data.Corefile}' \
    > "$DNSLAB_DIR/Corefile.live" &&
  diff "$DNSLAB_DIR/Corefile.before" "$DNSLAB_DIR/Corefile.live" &&
  echo 'coredns ConfigMap matches the saved Corefile'
dnslab_until 180 not 10.0.5.100 dnslab --namespace dns-lab exec client -- dig +short legacy-api.internal &&
( dnslab_want=$(dnslab --namespace kube-system get deployment coredns -o jsonpath='{.spec.replicas}') ||
    { echo 'FAIL: cannot read the coredns Deployment replica count' >&2; exit 1; }
  [[ $dnslab_want =~ ^[1-9][0-9]*$ ]] ||
    { echo "FAIL: expected a positive coredns Deployment replica count, got '${dnslab_want}'" >&2; exit 1; }
  dnslab_pods=$(dnslab --namespace kube-system get pods -l k8s-app=kube-dns \
    -o jsonpath='{range .items[*]}{.metadata.name}={.status.podIP}{" "}{end}') ||
    { echo 'FAIL: cannot list CoreDNS Pods' >&2; exit 1; }
  set -f -- $dnslab_pods
  [[ $# -eq $dnslab_want ]] ||
    { echo "FAIL: expected $dnslab_want CoreDNS Pods, found $#" >&2; exit 1; }
  for dnslab_pod; do
    [[ -n ${dnslab_pod#*=} ]] || { echo "FAIL: ${dnslab_pod%=} has no Pod IP yet" >&2; exit 1; }
    dnslab_until 180 not 10.0.5.100 dnslab --namespace dns-lab exec client -- dig +short "@${dnslab_pod#*=}" legacy-api.internal || exit 1
  done ) &&
dnslab_until 30 is "$dnslab_web_ip" dnslab --namespace dns-lab exec client -- dig +short web.dns-lab.svc.cluster.local
```

Expected results: `configmap/coredns replaced`, no `diff` output, and `coredns ConfigMap matches the saved Corefile`. The first wait passes once the CoreDNS replica that answered has reloaded the original Corefile and `legacy-api.internal` no longer returns `10.0.5.100`; the name then goes to the upstream resolvers, which answer that it does not exist, so `dig` prints nothing. The block in parentheses then asks every CoreDNS Pod directly and prints one `PASS` line per Pod once that Pod no longer returns `10.0.5.100`, so a replica that has not reloaded yet cannot hide behind one that has. A Pod still running the old Corefile answers that name from its `hosts` block, so any other answer, an empty `NXDOMAIN` from upstream or a `SERVFAIL` from the forwarder, shows that the Pod has dropped the entry. If your Docker host has no working upstream DNS, `dig` can time out instead, the first wait reports `FAIL` with exit 9 and the chain stops there. The restore can still be correct, but without upstream DNS this lab cannot prove it for every replica: the API check above proves the stored Corefile, and each Pod's latest `Running configuration SHA512` line in `dnslab --namespace kube-system logs <pod>` is only a hint, because a replica that restarted logs whichever Corefile it started with. Run the last line on its own to prove Service names still resolve, and record the restore as not proven in DNS. The last wait proves Service names still resolve after the restore.

**Card A: Resolving `kubernetes.default.svc.cluster.local` proves that `example.com` will resolve.** A learner sees one successful cluster lookup and assumes every external name must follow the same working DNS path.

<details>
<summary>Check your prediction</summary>

Failure layer: cluster name resolution versus external forwarding. Next action: test the external name separately, then inspect CoreDNS forwarding configuration, upstream resolver reachability, and relevant logs; a working Kubernetes Service lookup proves only that part of the path.

</details>

**Card B: From namespace `staging`, `curl api-service` reaches the `production` Service when both exist.** A learner expects the shared short name to select the production endpoint despite a same-named local Service.

<details>
<summary>Check your prediction</summary>

Failure layer: short-name expansion in the caller's namespace. Next action: inspect the Pod's `/etc/resolv.conf` and resolve the namespace-qualified names separately; the local `api-service.staging.svc.cluster.local` is selected first when both Services exist, exactly as `web` stayed in `dns-lab` in Task 4.

</details>

**Card C: Under `ndots:5`, `api.example.com` is queried as an absolute name first.** A learner sees dots in the name and assumes the resolver skips the configured suffixes.

<details>
<summary>Check your prediction</summary>

Failure layer: resolver search order versus the name's dot count. Next action: inspect `/etc/resolv.conf` and compare the expanded queries with a trailing-dot absolute lookup; with fewer than five dots, the resolver tries the search suffixes first.

</details>

**Card D: `dnsPolicy: Default` still sends Service names to CoreDNS.** A learner changes the policy and assumes the Pod retains cluster DNS even when the node uses another resolver.

<details>
<summary>Check your prediction</summary>

Failure layer: Pod DNS policy versus resolver destination. Next action: read the Pod's `/etc/resolv.conf` and compare it with the node resolver settings; `Default` inherits the node configuration and does not guarantee queries reach CoreDNS.

</details>

**Success Criteria**:

- [ ] Resolve Service and Pod DNS names using short names, namespace-qualified names, FQDNs, headless Service answers, SRV records, and ExternalName aliases.
- [ ] Diagnose DNS failures by comparing CoreDNS Pods, the `kube-dns` EndpointSlices, CoreDNS logs, Pod `/etc/resolv.conf`, Service objects, and EndpointSlices.
- [ ] Configure CoreDNS safely with a saved Corefile, a `hosts` entry with `fallthrough`, verification after reload, and a verified restore.
- [ ] Evaluate `ClusterFirst`, `Default`, `ClusterFirstWithHostNet`, and `None` DNS policies for ordinary Pods, host-networked Pods, and custom resolver cases.
- [ ] Explain when DNS has been proven healthy and when the remaining failure belongs to Service selectors, ports, NetworkPolicy, or application behavior.

### Optional Speed Drills

These drills are optional and run on the same lab cluster. They build command muscle memory without replacing the reasoning workflow above.

```bash
# Drill 1: CoreDNS health in one pass.
dnslab --namespace kube-system get pods -l k8s-app=kube-dns -o wide
dnslab --namespace kube-system get deployment coredns
dnslab --namespace kube-system get endpointslices -l kubernetes.io/service-name=kube-dns
dnslab --namespace kube-system logs -l k8s-app=kube-dns --tail=10
```

```bash
# Drill 2: Find the Corefile lines that matter.
dnslab --namespace kube-system get configmap coredns -o jsonpath='{.data.Corefile}' |
  grep -nE 'kubernetes|forward|cache|hosts'
```

```bash
# Drill 3: A throwaway lookup from a fresh Pod in another namespace.
dnslab --namespace dns-other run probe --rm -i --restart=Never \
  --image=registry.k8s.io/e2e-test-images/agnhost:2.39 --command -- \
  sh -c 'cat /etc/resolv.conf; dig +short +search web; dig +short +search web.dns-lab'
```

Expected results: Drill 1 shows two `Running` CoreDNS Pods, `2/2` ready replicas, the EndpointSlice from Task 1, and recent log lines. Drill 2 prints the numbered `kubernetes`, `forward`, and `cache` lines and no `hosts` line after the Task 7 restore. Drill 3 prints a resolver file whose first search domain is `dns-other.svc.cluster.local`, then the `dns-other` ClusterIP for `web` and the `dns-lab` ClusterIP for `web.dns-lab`, and finally a line confirming that the `probe` Pod was deleted.

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise object) and the run's private directory. The function refuses to run unless this session created the cluster and `DNSLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `DNSLAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by its per-run name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, the manifests and Corefile copies, the kubeconfig, and the now empty directory. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
dnslab_cleanup() {
  local clusters daemon recorded extra
  [[ ${DNSLAB_CREATED:-} == true && -n ${DNSLAB_CLUSTER:-} && -d ${DNSLAB_DIR:-} && -n ${DNSLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $DNSLAB_DIR =~ ^/tmp/cka-dnslab\.[[:alnum:]]{8}$ ||
    $DNSLAB_CLUSTER != "cka-dnslab-$(printf %s "${DNSLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$DNSLAB_DIR and $DNSLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$DNSLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$DNSLAB_DOCKER_ID" ]]; then
    echo "The daemon record $DNSLAB_DIR/docker-id is missing or differs from DNSLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run dnslab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$DNSLAB_CLUSTER" --kubeconfig "$DNSLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $DNSLAB_DIR until deletion of $DNSLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$DNSLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $DNSLAB_CLUSTER; run dnslab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$DNSLAB_DIR/cache" &&
    rm -f -- "$DNSLAB_DIR/kubeconfig" "$DNSLAB_DIR/web.yaml" "$DNSLAB_DIR/coredns-configmap.yaml" \
      "$DNSLAB_DIR/Corefile.before" "$DNSLAB_DIR/Corefile.new" "$DNSLAB_DIR/Corefile.live" &&
    if ! extra=$(find "$DNSLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $DNSLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$DNSLAB_DIR/docker-id" && rmdir -- "$DNSLAB_DIR" || { printf '%s\n' "$recorded" > "$DNSLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $DNSLAB_CLUSTER and $DNSLAB_DIR."
  unset DNSLAB_CREATED DNSLAB_CLUSTER DNSLAB_DIR DNSLAB_DOCKER_ID dnslab_minor dnslab_web_ip dnslab_other_ip dnslab_dns_ip dnslab_pod_ip
  unset -f dnslab dnslab_must_fail dnslab_until dnslab_corefile
}
if ! dnslab_cleanup; then
  echo "dnslab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected result: kind prints `Deleting cluster "cka-dnslab-..."`, then the final line reads `Removed kind cluster cka-dnslab-<suffix> and /tmp/cka-dnslab.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. Deleting the cluster also ends every namespace, Pod, Service, and Corefile change the tasks made, because they exist only inside this run's cluster. If `rmdir` reports that the directory is not empty, you saved other files there; move them out, leave the `docker-id` file in place, and run the Cleanup block again. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$DNSLAB_DIR/kubeconfig" "$DNSLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `DNSLAB_DIR=...`, `DNSLAB_CLUSTER=...` and `DNSLAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/cka-dnslab.*` shows run directories, and each cluster name is `cka-dnslab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `DNSLAB_DOCKER_ID=$(<"$DNSLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `DNSLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster through the run's own kubeconfig, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

---

## Sources

Each entry names what it backs. Kubernetes behaviour was checked on 2026-12-02 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag, and the 1.35 to 1.37 changelogs; CoreDNS behaviour against the CoreDNS `v1.14.6` plugin documentation and source; kind behaviour against the kind v0.33.0 release notes and source. <!-- exam-version-literal: historical 1.35 1.37 -->

- [CKA product page (Linux Foundation)](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/) and [CKA Curriculum v1.37 (CNCF)](https://github.com/cncf/curriculum/blob/main/CKA_Curriculum_v1.37.pdf) — "Understand and use CoreDNS" under Services and Networking (20%). <!-- exam-version-literal: example 1.37 -->
- [DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/) — namespace-relative queries and the kubelet search list, A/AAAA records for ClusterIP and headless Services, SRV records for named ports on both, Pod A records and the service-scoped form CoreDNS adds, `hostname` and `subdomain`, the readiness and `publishNotReadyAddresses` note, `setHostnameAsFQDN` and the 64-character limit, the four DNS policies with `ClusterFirst` falling back to `Default` on `hostNetwork` Pods, "Default is not the default DNS policy", `dnsConfig` merging and its limits (three nameservers, 32 search domains, 2048 characters).
- [Customizing DNS Service](https://kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/) — the plugin descriptions (`health` on 8080 with `lameduck`, `ready` on 8181, `prometheus` on 9153, `pods insecure`, `verified` and `disabled`, the `kubernetes` `ttl`), "allow two minutes" after a ConfigMap edit, and stub domains as separate server blocks.
- [Debugging DNS Resolution](https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/) and its [dnsutils manifest](https://k8s.io/examples/admin/dns/dnsutils.yaml) — the `registry.k8s.io/e2e-test-images/agnhost:2.39` debug Pod, the resolver-file, Pod, Service and EndpointSlice checks, the `k8s-app=kube-dns` label and `kube-dns` Service name kept for compatibility, the temporary `log` plugin, and the `system:coredns` permissions.
- [Using CoreDNS for Service Discovery](https://kubernetes.io/docs/tasks/administer-cluster/coredns/) — CoreDNS as the cluster DNS add-on installed by kubeadm.
- [Service](https://kubernetes.io/docs/concepts/services-networking/service/) — headless Services (`clusterIP: None`) and `type: ExternalName`.
- [ConfigMaps: mounted ConfigMaps are updated automatically](https://kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically) — kubelet refreshing a mounted ConfigMap on its periodic sync, the delay before the reload plugin can see an edit.
- [Using NodeLocal DNSCache in Kubernetes Clusters](https://kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/) — the per-node caching DaemonSet, fewer conntrack races, and TCP upgrade to CoreDNS.
- [Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/) and [StatefulSet](https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/) — DNS traffic as a policy path, and stable Pod identities through a headless Service.
- [kubeadm CoreDNS manifests, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/manifests.go) and [kubeadm DNS add-on, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/dns.go) — the Corefile kubeadm writes (including the `cache 30` block that disables success and denial caching for the cluster domain), the `kube-dns` Service ports, the `coredns` Deployment with two replicas, its probes on 8080 and 8181, `dnsPolicy: Default`, and the `system:coredns` ClusterRole. [kubeadm constants, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/constants/constants.go) — `CoreDNSVersion = "v1.14.6"` and the tenth Service CIDR address as the DNS IP. [kubeadm PR #128359](https://github.com/kubernetes/kubernetes/pull/128359) — the cache change, first released in kubeadm 1.32. <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.32 -->
- [kubelet DNS configurer, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/network/dns/dns.go) and [Pod validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go) — `ndots:5`, the generated search list with node domains appended, the `ClusterFirst` fallback for `hostNetwork` Pods, `None` starting from empty settings, and the `MaxDNSNameservers`, `MaxDNSSearchPaths` and `MaxDNSSearchListChars` limits with the required nameserver for `None`. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md), [v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) and [v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — the CoreDNS updates kubeadm took in these releases, ending at `v1.14.6` (#140497), and no change to Pod DNS policy or `dnsConfig` behaviour. <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- [CoreDNS kubernetes plugin](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/README.md) and [source](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/kubernetes.go) — `pods disabled|insecure|verified`, `fallthrough` with zones, `ttl`, headless endpoint names from the hostname or the dashed IP, endpoint ports in headless SRV answers, and ExternalName CNAMEs; the Pod cache is enabled only for `pods verified`. [CoreDNS kubernetes controller](https://github.com/coredns/coredns/blob/v1.14.6/plugin/kubernetes/controller.go) — the Service, EndpointSlice and Namespace informers, and the Pod informer started only when that cache is enabled. [SRV weights](https://github.com/coredns/coredns/blob/v1.14.6/plugin/backend_lookup.go) — weight 100 shared across answers of equal priority.
- [CoreDNS plugin order (plugin.cfg)](https://github.com/coredns/coredns/blob/v1.14.6/plugin.cfg), [hosts](https://github.com/coredns/coredns/blob/v1.14.6/plugin/hosts/README.md), [forward](https://github.com/coredns/coredns/blob/v1.14.6/plugin/forward/README.md), [cache](https://github.com/coredns/coredns/blob/v1.14.6/plugin/cache/README.md), [reload](https://github.com/coredns/coredns/blob/v1.14.6/plugin/reload/README.md) and [reload source](https://github.com/coredns/coredns/blob/v1.14.6/plugin/reload/reload.go), [loop](https://github.com/coredns/coredns/blob/v1.14.6/plugin/loop/README.md) — the build-time plugin order (`hosts` before `kubernetes` before `forward`), `fallthrough` in `hosts` and, from the [hosts source](https://github.com/coredns/coredns/blob/v1.14.6/plugin/hosts/hosts.go), `SERVFAIL` without it for an A or AAAA lookup of a name that has no address, unanswered PTR lookups passed on regardless, and `/etc/hosts` as the default file beside inline entries, several `forward` plugins evaluated in listed order, `disable success|denial`, the 30-second interval with 15-second jitter, graceful reload that keeps the old config on errors and its log messages, and loop detection stopping the process.
- [CoreDNS GA for Kubernetes Cluster DNS](https://kubernetes.io/blog/2018/07/10/coredns-ga-for-kubernetes-cluster-dns/) and [Kubernetes 1.13 release announcement](https://kubernetes.io/blog/2018/12/03/kubernetes-1-13-release-announcement/) — CoreDNS GA and kubeadm default in 1.11, default DNS server in 1.13. <!-- exam-version-literal: historical 1.11 1.13 -->
- [agnhost image, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/test/images/agnhost/Dockerfile) — `bind-tools` (`dig`, `nslookup`, `host`) and `curl` in the image, `ENTRYPOINT ["/agnhost"]` with `CMD ["pause"]`, and the `netexec` HTTP server with its `/hostname` path. <!-- exam-version-literal: example 1.37 -->
- [BusyBox `nslookup` source, 1.36.1](https://github.com/mirror/busybox/blob/1_36_1/networking/nslookup.c) — search domains appended only to names without a dot, and no `ndots` handling. <!-- exam-version-literal: example 1.36 -->
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest"; [kind cluster defaults, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/internal/apis/config/default.go) — the `10.244.0.0/16` Pod subnet and `10.96.0.0/16` Service subnet.

---

## Next Module

[Module 3.4: Ingress](../module-3.4-ingress/) - HTTP routing and external access to services.

---

## Learner check

> DNS debugging should start from a real client Pod or from a temporary Pod in the same namespace.
