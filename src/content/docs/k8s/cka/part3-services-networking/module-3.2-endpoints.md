---
title: "Module 3.2: Endpoints & EndpointSlices"
slug: k8s/cka/part3-services-networking/module-3.2-endpoints
sidebar:
  order: 3
revision_pending: false
lab:
  id: cka-3.2-endpoints
  url: https://killercoda.com/kubedojo/scenario/cka-3.2-endpoints
  duration: "30 min"
  difficulty: intermediate
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` - Service discovery and backend routing mechanics
>
> **Time to Complete**: 35-45 minutes
>
> **Prerequisites**: [Module 3.1 (Services)](../module-3.1-services/)
>
> **Exam environment**: Kubernetes {{exam-version cka}}.

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Explain** how the EndpointSlice controller connects a Service to its Pods and why `v1` Endpoints is deprecated.
- **Read** `ready`, `serving`, and `terminating` conditions to predict when kube-proxy routes or blocks traffic.
- **Diagnose** an empty or unready EndpointSlice systematically and repair the broken link.
- **Configure** manual EndpointSlices for external backends and headless Services for direct Pod addressing.
- **Choose** between default routing, `trafficDistribution`, and `service.kubernetes.io/topology-mode: Auto`.

---

## Why This Module Matters

Hypothetical scenario: your team runs an online checkout API that normally serves traffic with a few dozen Pods. During a seasonal spike, the autoscaler grows the Deployment past 1,000 replicas. The Service still exists, DNS still resolves, and every Pod is Ready, yet an older internal load-balancing script sends traffic to only part of the fleet. That script reads the legacy `Endpoints` object, and the controller that maintains `Endpoints` stops listing backends after 1,000 addresses ([Over-capacity endpoints](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#over-capacity-endpoints)). Nothing crashes at first; the failure shows up as hot Pods, rising latency, and two `kubectl` commands that disagree.

A **Service** gives clients a stable DNS name and, for most types, a stable virtual IP (**ClusterIP**). By itself, a Service has no backends. **EndpointSlices** answer the live routing question: which concrete IP addresses and ports should receive traffic right now? On Kubernetes {{exam-version cka}}, both **kube-proxy** ([EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#endpointslice-resource)) and **CoreDNS** ([CoreDNS kubernetes plugin](https://coredns.io/plugins/kubernetes/)) watch `EndpointSlice` objects (`discovery.k8s.io/v1`). The older `v1` `Endpoints` API has been deprecated since Kubernetes v1.33 and stays only for compatibility ([Endpoints (deprecated)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints)). <!-- exam-version-literal: historical 1.33 -->

---

## 1. How a Service Finds Its Pods

### 1.1 Reception Desk and Room Sheet

Pods are temporary: when a Pod is replaced or rescheduled, it gets a new IP address ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). Think of a **Service** as a hotel reception desk and its **EndpointSlices** as the current room sheet. Callers dial the desk without knowing room numbers, and the desk checks the sheet to forward the call.

Inside `kube-controller-manager`, the **EndpointSlice controller** continuously watches Services and Pods. For every selector-based Service, it finds matching Pods in the **same namespace**, reads their IPs, resolved target ports, readiness, and node placement, and writes `EndpointSlice` objects. The controller sets two labels on every slice it creates—`kubernetes.io/service-name` (linking the slice to the Service) and `endpointslice.kubernetes.io/managed-by: endpointslice-controller.k8s.io`—along with an owner reference pointing to the `Service` ([Ownership](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#ownership)). The EndpointSlice controller does not forward packets; kube-proxy and CoreDNS watch the slices and program node routing rules and DNS answers.

```mermaid
flowchart LR
    S["Service\nweb-svc\nselector: app=web"] -->|EndpointSlice controller| ES["EndpointSlice\nweb-svc-abc12"]
    S -.->|"Endpoints controller (deprecated API)"| E["Endpoints\nweb-svc"]
    ES -->|endpoints| P1["Pod 1\n10.244.1.5"]
    ES -->|endpoints| P2["Pod 2\n10.244.2.8"]
    ES -->|endpoints| P3["Pod 3\n10.244.1.12"]
    KP["kube-proxy and CoreDNS"] -->|watch| ES
    classDef k8s fill:#326ce5,stroke:#fff,stroke-width:2px,color:#fff;
    class S,ES k8s;
```

If a Service has a `spec.selector`, never edit its EndpointSlices by hand—the controller will overwrite your changes. Fix the Pod labels, readiness probes, or Service selector instead.

### 1.2 Why EndpointSlices Replaced Endpoints

The legacy `v1` `Endpoints` API stores every backend of a Service inside a single object. On a large Service, one Pod restart rewrote the entire object and pushed the full payload to every node in the cluster, and the Endpoints controller capped selector Services at 1,000 addresses.

**EndpointSlices** (GA in Kubernetes v1.21) solve that by splitting backends into small, bounded slices ([EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#endpointslice-resource)). <!-- exam-version-literal: historical 1.21 --> Each slice holds up to 100 endpoints by default (configurable via `--max-endpoints-per-slice`, up to 1,000), so a single Pod change updates only one small slice.

```mermaid
flowchart TD
    subgraph Legacy Endpoints Bottleneck
        S1["Large Service\n5000 Pods"] --> E1["Single Endpoints Object\ntruncated at 1000 IPs"]
        E1 -->|Any Pod change rewrites\nthe whole object| API1["Large updates to every watcher"]
    end
    subgraph EndpointSlices
        S2["Large Service\n5000 Pods"] --> ES1["Slice 1\nup to 100 endpoints"]
        S2 --> ES2["Slice 2\nup to 100 endpoints"]
        S2 --> ESn["Slice 50\nup to 100 endpoints"]
        ES2 -->|Pod change| API2["Only the affected slice\nis rewritten"]
    end
```

Three design details explain why a Service can have more than one slice even with fewer than 100 Pods ([Distribution of EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#distribution-of-endpointslices)):

- **One `addressType` per slice:** each slice holds either `IPv4` or `IPv6` addresses, so a reconciled dual-stack Service has at least two slices. (`FQDN` is deprecated in the API and ignored by both the controller and kube-proxy.)
- **One `ports` list per slice:** if a named `targetPort` resolves to different container port numbers on different Pods, the controller puts them in separate slices.
- **Less watch churn over tight packing:** the controller does not pack half-empty slices aggressively; creating one new slice sends less cluster-wide watch traffic than rewriting several existing slices. Because watch updates across slices are independent, custom clients that read EndpointSlices directly must aggregate all slices for a Service and deduplicate identical backends per Service port and protocol ([Duplicate endpoints](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#duplicate-endpoints)).

### 1.3 Anatomy and Inspection

Here is the structure of a controller-managed `EndpointSlice`:

```yaml
apiVersion: discovery.k8s.io/v1
kind: EndpointSlice
metadata:
  name: web-svc-abc12
  labels:
    kubernetes.io/service-name: web-svc
    endpointslice.kubernetes.io/managed-by: endpointslice-controller.k8s.io
addressType: IPv4
ports:
- name: ""
  port: 8080               # Resolved targetPort, not the Service front-door port
  protocol: TCP
endpoints:
- addresses: ["10.244.1.5"]
  conditions:
    ready: true
    serving: true
    terminating: false
  nodeName: worker-1
  zone: us-east-1a         # Copied from node label topology.kubernetes.io/zone
  targetRef:
    kind: Pod
    name: web-abc123
    namespace: default
```

Because slice names have random suffixes, filter by `kubernetes.io/service-name`. Unlike `endpoints` (`ep`), `endpointslices` has no built-in API short name on Kubernetes {{exam-version cka}}.

```bash
kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME
kubectl describe endpointslices -l kubernetes.io/service-name=SERVICE_NAME
kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME -o yaml
```

Read the table output carefully: the `ENDPOINTS` column of `kubectl get endpointslices` prints ready and unready IPs alike (up to three, then `+ N more...`, or `<unset>` when empty). Seeing an IP there does **not** prove the Pod is ready. Use `kubectl describe endpointslices` to check `Ready`, and `-o yaml` when you need `serving`, `terminating`, or topology hints too.

---

## 2. What Readiness Does to Endpoints

### 2.1 Endpoint Lifecycle

When a selector-based Service matches Pods, the EndpointSlice controller tracks each Pod through five stages ([Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)):

1. A matching Pod in the same namespace receives a Pod IP.
2. The controller adds its IP with `ready: false`, `serving: false`, and `terminating: false` until the Pod's `Ready` condition is `True`.
3. Once readiness passes, the controller sets `ready: true` and `serving: true`.
4. If the readiness probe later fails, the Pod stays `Running` with `0` restarts, and its endpoint stays in the slice with `ready: false` and `serving: false`. (Only a failing **liveness** probe causes kubelet to kill the container, and `restartPolicy` controls whether it restarts; see [Probe results](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#probe-results).)
5. When the Pod is deleted (receives a deletion timestamp), the controller marks `terminating: true` and `ready: false` while it drains, then removes the endpoint once the Pod reaches a terminal phase (`Succeeded`/`Failed`) or disappears.

```mermaid
sequenceDiagram
    participant P as Pod (app=web)
    participant C as EndpointSlice Controller
    participant E as EndpointSlice

    P->>C: Pod gets an IP
    C->>C: Match Service selector (app=web)
    C->>E: Add endpoint (ready: false until Ready=True)
    P->>C: Readiness probe passes
    C->>E: Set ready: true, serving: true, terminating: false
    P-->>C: Readiness probe fails
    C->>E: Set ready: false, serving: false (Pod stays Running)
    P-->>C: Pod deleted (deletionTimestamp set)
    C->>E: Set terminating: true, ready: false; remove when terminal or gone
```

**Pause and predict:** a Deployment has three `Running` Pods matching a Service selector, and one of them fails its readiness probe. How many IPs are routable through the Service, and where does the third IP appear?

<details>
<summary>Check your prediction</summary>

Two Pod IPs receive normal Service traffic. The third IP stays listed in the EndpointSlice with `ready: false` and `serving: false` (and under `NotReadyAddresses` in legacy `Endpoints`). Kubernetes separates whether a container is `Running` from whether it is `Ready` so unhealthy instances stop receiving traffic without being restarted.

</details>

### 2.2 Conditions, Terminating Fallback, and `publishNotReadyAddresses`

Each endpoint carries three boolean conditions:

- **`serving`**: mirrors the Pod's `Ready` condition (`true` while readiness probes pass).
- **`terminating`**: `true` once the Pod has a deletion timestamp.
- **`ready`**: normally `serving && !terminating`.

kube-proxy routes new connections to `ready: true` endpoints and skips terminating ones—**with one important fallback**: when **zero** `ready` endpoints remain in scope (`Cluster` scope by default, or the receiving node under `internalTrafficPolicy: Local` / `externalTrafficPolicy: Local`), kube-proxy routes new connections to endpoints that are both `serving: true` and `terminating: true` ([Traffic to terminating endpoints](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#traffic-to-terminating-endpoints)). This prevents a total outage during an aggressive rollout even while replacement Pods are still starting (`ready: false`, `serving: false`).

Two special cases change how conditions behave:

- **Omitted conditions on manual slices:** in the API and kube-proxy, an omitted `ready` counts as `true`, an omitted `serving` counts as `true`, and an omitted `terminating` counts as `false` ([EndpointSlice API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/discovery/endpoint-slice-v1/)). A hand-written endpoint with no `conditions` block receives live traffic immediately. To hold a manual endpoint back, write `ready: false` explicitly—and if you also set `terminating: true`, set `serving: false` as well so terminating fallback cannot send traffic to it.
- **`spec.publishNotReadyAddresses: true`:** tells the controller to set `ready: true` for every selected Pod even when probes fail or the Pod is terminating. Use this for peer discovery (such as a StatefulSet cluster whose members must find each other over DNS before becoming Ready), **not** on a client-facing Service, where it would send live user traffic to unhealthy Pods.

---

## 3. Finding the Fault When Endpoints Are Missing

When traffic to a ClusterIP Service fails, DNS can still resolve the virtual IP while kube-proxy rejects connections (`Connection refused` in iptables mode, or drops packets under `internalTrafficPolicy: Local` when usable endpoints exist only on other nodes). Check EndpointSlices before digging into application logs ([Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/#does-the-service-have-any-endpointslices)).

First separate three symptoms:

- **Empty placeholder slice (`PORTS: <unset>`, `ENDPOINTS: <unset>`):** for a selector-based Service matching no eligible Pods, the controller still creates one empty placeholder slice per configured IP family. Cause: wrong selector, wrong namespace, or matching Pods that are `Pending` without a Pod IP or in terminal `Succeeded`/`Failed` phase. (A `Pending` Pod that already has an IP—for example while pulling an image or running an init container—is listed with `ready: false`, not omitted.)
- **Populated slice with `Ready: false`:** selection succeeded; readiness probes or termination are blocking traffic.
- **No slices at all:** normal for `type: ExternalName` (uses DNS CNAME, no EndpointSlices) and for selectorless Services that have no manual or mirrored slices yet.

| Symptom | Cause | Command to Check | Fix |
| --- | --- | --- | --- |
| No slices at all | Service is `type: ExternalName` | `kubectl describe svc SERVICE_NAME` | Normal; test DNS CNAME instead |
| No slices at all | Non-`ExternalName` Service has no selector | `kubectl describe svc SERVICE_NAME` | Add a selector for Pods, or add a manual EndpointSlice |
| Slice `ENDPOINTS` is `<unset>` | No Pods match `spec.selector` | `kubectl get pods --show-labels` | Align Service selector and Pod labels |
| Slice `ENDPOINTS` is `<unset>` | Matching Pods live in another namespace | `kubectl get pods -A -l LABEL_SELECTOR` | Create the Service in the Pods' namespace and have clients use its namespace-qualified DNS name |
| Slice `ENDPOINTS` is `<unset>` | Matching Pods have no Pod IP yet (`Pending`) | `kubectl get pods -o wide` | Fix scheduling, node readiness, quotas, or CNI IP allocation |
| IPs listed, `Ready: false` | Readiness probe failing or Pod terminating | `kubectl describe endpointslices -l kubernetes.io/service-name=SERVICE_NAME` | Run `kubectl describe pod POD_NAME` and fix the probe or dependency |

Follow this five-step debugging sequence in order:

```bash
# 1. Check Service type, selector, and ports
kubectl describe svc SERVICE_NAME

# 2. Check whether EndpointSlices exist and have addresses
kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME

# 3. Check matching Pods in this namespace (and compare labels if empty)
kubectl get pods -l LABEL_SELECTOR -o wide
kubectl get pods --show-labels

# 4. If IPs are listed, inspect ready/serving/terminating and Pod events
kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME -o yaml
kubectl describe pod POD_NAME
```

---

## 4. Special Cases You Need for Practice and the Exam

### 4.1 Manual EndpointSlices and External Services

The ordinary EndpointSlice controller does not create EndpointSlices for a Service without `spec.selector`; backends come from manual EndpointSlices you create (or, for legacy compatibility, from mirrored `v1` `Endpoints`) ([Services without selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#services-without-selectors)). Use this pattern to give an external database, legacy VM, or cross-cluster target a stable internal Service name.

Because Kubernetes does not watch or probe the remote server, whoever owns the external system must own updating the EndpointSlice. Keep four rules in mind ([Custom EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#custom-endpointslices)):

- **Labels and ownership:** set `kubernetes.io/service-name` to the exact Service name and `endpointslice.kubernetes.io/managed-by` to your maintainer name (such as `staff`, never a reserved controller name). Because linkage matches by name, deleting and recreating a Service with the same name leaves orphaned manual slices still routing to the old IP—even if the new Service has a selector. Add an `ownerReferences` entry pointing to the Service UID ([Owners and Dependents](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/owners-dependents/#owner-references-in-object-specifications)) or delete old slices before recreating the Service.
- **Port matching:** match `ports[].name` and `ports[].protocol` (default `TCP`) on both objects, and set the slice `port` to the backend's actual listening port.
- **Forbidden and unsupported IPs:** API validation rejects loopback (`127.0.0.0/8`, `::1/128`), unspecified (`0.0.0.0`, `::`), link-local unicast (`169.254.0.0/16`, `fe80::/10`), and link-local multicast (`224.0.0.0/24`, `ff02::/16`) addresses, and kube-proxy does not support another Service's ClusterIP as an endpoint.
- **No `kubectl port-forward`:** `kubectl port-forward service/SERVICE_NAME` looks up Pods via `spec.selector`, so it fails on selectorless Services.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: external-db
spec:
  ports:
  - name: postgres
    port: 5432
---
apiVersion: discovery.k8s.io/v1
kind: EndpointSlice
metadata:
  name: external-db-1
  labels:
    kubernetes.io/service-name: external-db
    endpointslice.kubernetes.io/managed-by: staff
addressType: IPv4
ports:
- name: postgres
  protocol: TCP
  port: 5432
endpoints:
- addresses: ["192.0.2.10"]      # Active primary (RFC 5737 documentation IP)
  conditions:
    ready: true
- addresses: ["192.0.2.11"]      # Standby: explicitly held back from traffic
  conditions:
    ready: false
```

**Failover warning:** updating an EndpointSlice neither fences the old primary nor moves already-open TCP connections. For a database failover, fence or stop the old primary and promote the standby first ([PostgreSQL warm-standby failover](https://www.postgresql.org/docs/current/warm-standby-failover.html)), then flip the EndpointSlice in a single update and drain existing connections so you do not split writes across two primaries.

**`type: ExternalName` and HTTPS/TLS caveat:** when an external backend has a stable DNS hostname instead of fixed IPs, a `type: ExternalName` Service makes CoreDNS return a DNS `CNAME` without a ClusterIP or EndpointSlices (never put a raw IP string in `spec.externalName`). However, with both `ExternalName` and manual EndpointSlices, clients still send the Kubernetes Service name in HTTP `Host:` headers and **TLS SNI** ([ExternalName caution](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#externalname)). HTTPS will fail certificate verification unless the remote server's certificate covers that Kubernetes name or the client overrides the expected server name.

### 4.2 Headless Services (`clusterIP: None`)

Setting `spec.clusterIP: None` creates a **headless Service**: Kubernetes allocates no virtual IP and kube-proxy writes no load-balancing rules ([Headless Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#headless-services)). Instead, CoreDNS returns A/AAAA records for every ready endpoint IP so clients can connect to specific Pods directly. (You cannot switch an existing Service between an allocated ClusterIP and `None` on update except when moving to or from `type: ExternalName`.)

```mermaid
flowchart TD
    subgraph Regular Service
        C1["Client"] -->|DNS resolves to| IP["ClusterIP: 10.96.45.123"]
        IP -->|kube-proxy forwards to| P1["Ready Pod"]
    end
    subgraph Headless Service
        C2["Client"] -->|DNS resolves directly to A/AAAA records| PIP["10.244.1.5\n10.244.2.8"]
        PIP -->|Client connects directly| P2["Specific Pod"]
    end
```

- **With a selector:** the EndpointSlice controller creates slices for matching Pods and CoreDNS serves A/AAAA records for endpoints whose `ready` condition is `true` (or omitted).
- **Without a selector:** the ordinary EndpointSlice controller creates no slices; CoreDNS serves A/AAAA records from any manual (or mirrored) EndpointSlices you provide. Because there is no ClusterIP to translate ports, align the Service and EndpointSlice ports with the backend listener.
- **StatefulSets:** a StatefulSet that sets `spec.serviceName` gives each Pod a per-Pod DNS name (`kafka-0.<service>.<namespace>.svc.cluster.local`), **provided the headless Service defines a matching `selector`**. If peers must discover one another before becoming Ready, set **both** `podManagementPolicy: Parallel` on the StatefulSet ([Parallel Pod Management](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/#parallel-pod-management)) and `publishNotReadyAddresses: true` on the headless Service—with the default `OrderedReady` policy, the StatefulSet waits for `kafka-0` to become Ready before creating `kafka-1`, so startup stalls.

Use headless Services for StatefulSets, peer discovery, and client-side load balancing (such as gRPC). For ordinary stateless clients, stick with a regular `ClusterIP` so kube-proxy handles retries and Pod churn instead of leaving clients caching stale DNS IPs. Note that BusyBox `nslookup` can exit non-zero on missing IPv6 (`AAAA`) records even when IPv4 (`A`) answers succeed; pass `-type=A` or read the printed `Address:` lines.

### 4.3 Legacy `v1` Endpoints and Mirroring

Although `v1` `Endpoints` (`kubectl get ep`) is deprecated since Kubernetes v1.33 and prints a warning on every request, the Endpoints controller still maintains it for selector-based Services for compatibility ([Endpoints (deprecated)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints)). <!-- exam-version-literal: historical 1.33 -->

| Aspect | `v1` Endpoints (deprecated) | `discovery.k8s.io/v1` EndpointSlices |
| --- | --- | --- |
| Objects per Service | At most one, same name as Service | One or more, linked by `kubernetes.io/service-name` |
| Scale cap | Controller truncates above 1,000 IPs (`endpoints.kubernetes.io/over-capacity: truncated`) | Up to 100 endpoints per slice by default (max 1,000 per slice) |
| Dual-stack IPv4/IPv6 | Not supported | Separate slices per IP family |
| States tracked | `addresses` vs `notReadyAddresses` (terminating Pods dropped) | `ready`, `serving`, and `terminating` |
| Topology metadata | `nodeName` only | `nodeName`, `zone`, and `hints` (`forZones`, `forNodes`) |
| Watched by kube-proxy & CoreDNS | No | Yes |

For older selectorless manifests that still create a manual `v1` `Endpoints` object with the same name as the Service, the **EndpointSlice mirroring controller** copies it (up to 1,000 addresses per subset) into an EndpointSlice labelled `endpointslice.kubernetes.io/managed-by: endpointslicemirroring-controller.k8s.io` with an owner reference pointing to the **`Endpoints`** object ([EndpointSlice mirroring](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#endpointslice-mirroring)). Mirroring is skipped when the `Endpoints` object has label `endpointslice.kubernetes.io/skip-mirror: "true"`, carries the leader-election annotation `control-plane.alpha.kubernetes.io/leader`, has no matching Service, or matches a Service with a selector. Mirroring is one-way: manual `EndpointSlice` objects never generate a `v1` `Endpoints` object.

### 4.4 Traffic Distribution and Topology Hints

EndpointSlices carry `nodeName`, `zone` (when nodes have the `topology.kubernetes.io/zone` label), and optional `hints` (`forZones`, `forNodes`). Hints **prefer** nearby ready endpoints to cut latency and cross-zone cost, falling back broadly when local endpoints are missing; they are not a security boundary ([Traffic distribution control](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#traffic-distribution)).

On Kubernetes {{exam-version cka}}, **`spec.trafficDistribution`** is the preferred setting:

- **`PreferSameZone`** (GA since 1.35; replaces deprecated `PreferClose`): prefers ready endpoints in the client's zone, falling back cluster-wide. <!-- exam-version-literal: historical 1.35 -->
- **`PreferSameNode`** (GA since 1.35): prefers ready endpoints on the client's node, falling back to same-zone (if zone hints exist) and then cluster-wide. <!-- exam-version-literal: historical 1.35 --> The controller populates `hints.forNodes` from `nodeName` **even on clusters whose nodes have no zone label**.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: web-svc
spec:
  selector:
    app: web
  ports:
  - port: 80
  trafficDistribution: PreferSameZone   # Or PreferSameNode
```

`trafficDistribution` applies no CPU-proportion overload safeguards—ensure replicas are well spread (for example with Pod Topology Spread Constraints) so local routing does not overload a single Pod.

The older annotation **`service.kubernetes.io/topology-mode: Auto`** (GA, though docs note it may be deprecated in favor of `trafficDistribution`) allocates endpoints to zones proportionally to zone allocatable CPU and disables hints if nodes lack zone labels or replicas are too sparse ([Topology Aware Routing](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/topology-aware-routing/)). Precedence rules: `topology-mode: Auto` overrides `trafficDistribution`, and `internalTrafficPolicy: Local` or `externalTrafficPolicy: Local` overrides `trafficDistribution` for its traffic direction (and `internalTrafficPolicy: Local` disables `topology-mode: Auto` hints).

---

## Choosing the Right Pattern

| Situation | Use | Watch Out For |
| --- | --- | --- |
| Interchangeable Pods in the same namespace | Selector-based `ClusterIP` Service | Keep selectors narrow and stable; inspect EndpointSlices first |
| External server with fixed IP(s) | Selectorless Service + manual `EndpointSlice` | Set `managed-by`, `ownerReferences`, explicit `ready: false` on standbys, and check TLS SNI |
| External service with a DNS name | `type: ExternalName` (or connect directly) | CoreDNS returns a CNAME with no EndpointSlices; check HTTP `Host:` and TLS SNI |
| Individual Pod identity (StatefulSet, quorum) | Headless Service (`clusterIP: None`) + selector | Add `podManagementPolicy: Parallel` + `publishNotReadyAddresses: true` if unready peers must discover each other |
| Lower cross-zone traffic on well-spread Pods | `spec.trafficDistribution: PreferSameZone` / `PreferSameNode` | No overload safeguard; avoid when replicas are sparse |

---

## Quiz

<details>
<summary>1. After a rollout, <code>kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME</code> shows <code>&lt;unset&gt;</code> endpoints even though 3 Pods are <code>Running</code>. What do you check first?</summary>

An `<unset>` placeholder slice means no eligible Pod matched the Service selector in that namespace—matching Pods that fail readiness would still appear with `ready: false`. Run `kubectl describe svc SERVICE_NAME` to check `Type` and `Selector`, then compare with `kubectl get pods --show-labels` and `kubectl get pods -o wide` in the same namespace. Once matching Pods appear in the slice, verify their `Ready` condition and target port.

</details>

<details>
<summary>2. A PostgreSQL database runs on a VM at <code>192.0.2.50:5432</code>. How do you expose it as <code>external-db.default.svc.cluster.local:5432</code>, and what happens if the VM IP changes?</summary>

Create a `ClusterIP` Service named `external-db` in `default` **without** `spec.selector` and with port `name: postgres`, `port: 5432`. Then create an `EndpointSlice` (`discovery.k8s.io/v1`) in `default` labelled `kubernetes.io/service-name: external-db` and `endpointslice.kubernetes.io/managed-by: staff`, with `addressType: IPv4`, port `name: postgres` on TCP `5432`, and address `192.0.2.50` with `conditions.ready: true`. Because there is no selector, Kubernetes will not update the slice if the VM IP changes; your automation or runbook must update it.

</details>

<details>
<summary>3. <code>kubectl describe endpointslices -l kubernetes.io/service-name=SERVICE_NAME</code> shows one of three endpoints with <code>Ready: false</code>. Should you delete the Pod right away?</summary>

No. Deleting the Pod destroys diagnostic evidence and the replacement may fail the same way. Because `describe` shows only `Ready`, inspect `kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME -o yaml` (`ready`, `serving`, `terminating`) and `kubectl describe pod POD_NAME` to tell whether the Pod is terminating, failing its readiness probe, or waiting on a dependency.

</details>

<details>
<summary>4. A Service has 3,000 Pods. An older monitoring tool reports only 1,000 backends and legacy <code>Endpoints</code> has annotation <code>endpoints.kubernetes.io/over-capacity: truncated</code>, while kube-proxy routes to all 3,000. Why?</summary>

The Endpoints controller caps the deprecated `v1` `Endpoints` object at 1,000 addresses and adds `endpoints.kubernetes.io/over-capacity: truncated`. kube-proxy reads EndpointSlices, which hold all 3,000 backends across slices (up to 100 per slice by default). Migrate the monitoring tool to list all EndpointSlices for `kubernetes.io/service-name`, aggregate them, and deduplicate per Service port and protocol.

</details>

<details>
<summary>5. You deploy a Kafka StatefulSet where brokers must be reachable individually as <code>kafka-0</code>, <code>kafka-1</code>, and <code>kafka-2</code>, and must discover each other over DNS before becoming Ready. What do you configure?</summary>

Create a headless Service (`spec.clusterIP: None`) with a `spec.selector` matching the Kafka Pods and `spec.publishNotReadyAddresses: true`, set `spec.serviceName` on the StatefulSet to that Service, and set `spec.podManagementPolicy: Parallel` on the StatefulSet. Without a matching selector, no EndpointSlices or Pod DNS records are created; without `podManagementPolicy: Parallel`, the default `OrderedReady` policy waits for `kafka-0` to become Ready before creating `kafka-1`, causing startup to stall.

</details>

<details>
<summary>6. A manual EndpointSlice for a standby database has one endpoint with no <code>conditions</code> block and another with <code>ready: false</code> and <code>terminating: true</code> (no <code>serving</code> field). Are both safely kept out of traffic?</summary>

No—neither is safe. In the EndpointSlice API and kube-proxy, omitted `ready` defaults to `true`, omitted `serving` defaults to `true`, and omitted `terminating` defaults to `false`. The first endpoint receives normal traffic immediately; the second is treated as `serving: true` + `terminating: true` and can receive new connections via terminating fallback whenever zero `ready` endpoints remain. Set `ready: false` explicitly—and if `terminating: true` is set, also set `serving: false`.

</details>

<details>
<summary>7. During an aggressive rollout, every Pod behind a Service is terminating (<code>ready: false</code>, <code>serving: true</code>, <code>terminating: true</code>), yet kube-proxy still sends new connections to them. Is that a bug?</summary>

No. When zero `ready` endpoints remain in scope (`Cluster` or `Local`), kube-proxy intentionally falls back to `serving: true` + `terminating: true` endpoints so traffic is not dropped while replacement Pods start. Adjust the rollout settings (such as `maxUnavailable` and readiness probes) so new Pods become Ready before old Pods terminate.

</details>

---

## Hands-On Exercise

Practice the Service-to-EndpointSlice chain in a disposable Kubernetes 1.37 kind cluster using plain `kubectl`. <!-- exam-version-literal: example 1.37 --> Try each task before opening the **Solution**, then run **Check** and compare with the expected output.

### Setup

You need Docker, `kind`, and `kubectl` installed locally. Run Setup in one terminal:

```bash
kind get clusters
export KUBECONFIG="$HOME/kubedojo-cka32.yaml"   # this terminal now talks only to the practice cluster
kind create cluster --name kubedojo-cka32 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

If the list already shows `kubedojo-cka32`, it is left from an earlier run of this lesson: run [Cleanup](#cleanup) first. In every other terminal, run the `export` line first.

### Task 1: Build a Deployment and Service, and Inspect the EndpointSlice

**Goal:** Create a 3-replica `nginx:1.30` Deployment named `web` (label `app=web`, with an `exec` readiness probe running `test ! -e /tmp/drain` every 2 seconds and `failureThreshold: 1`, so it passes while `/tmp/drain` does not exist), expose it as ClusterIP Service `web` on port `80`, and start a `busybox:1.36` Pod named `client` to test HTTP traffic.

<details>
<summary>Hint</summary>

Apply the Deployment with `kubectl apply -f -`, expose it with `kubectl expose deploy web --port=80`, start `client` with `kubectl run`, and wait for both with `kubectl rollout status` and `kubectl wait`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 3
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
      - name: nginx
        image: nginx:1.30
        readinessProbe:
          exec: { command: ["sh", "-c", "test ! -e /tmp/drain"] }
          periodSeconds: 2
          failureThreshold: 1
EOF
kubectl expose deploy web --port=80
kubectl run client --image=busybox:1.36 --restart=Never -- sleep 3600
kubectl rollout status deploy/web --timeout=120s
kubectl wait --for=condition=Ready pod/client --timeout=120s
```

</details>

**Check:** Inspect `web`'s EndpointSlice and fetch the page from `client` (if fewer than three endpoints are ready yet, wait a few seconds and run again):

```bash
kubectl get endpointslices -l kubernetes.io/service-name=web
kubectl describe endpointslices -l kubernetes.io/service-name=web
kubectl exec client -- wget -qO- -T 2 http://web
```

Expected output: `get endpointslices` shows an `IPv4` slice on port `80` with three `10.244.x.y` Pod IPs; `describe endpointslices` shows `managed-by=endpointslice-controller.k8s.io` and three `Pod/web-...` endpoints with `Ready: true`; `wget` prints the nginx page containing `<title>Welcome to nginx!</title>`. A wrong result shows `<unset>` under `ENDPOINTS`, fewer than three `Ready: true` endpoints, or a `Connection refused` error.

### Task 2: Take One Pod Out With Its Readiness Probe and Bring It Back

**Goal:** Create `/tmp/drain` inside one `web` Pod so its readiness probe fails while the Pod stays `Running`, verify its EndpointSlice entry turns `Ready: false`, then remove `/tmp/drain` and verify all three endpoints return to `Ready: true`.

<details>
<summary>Hint</summary>

Save one Pod name with `POD=$(kubectl get pods -l app=web -o name | head -n 1)`, run `touch /tmp/drain` inside it, inspect the slice, then run `rm -f /tmp/drain`.

</details>

#### Step A: Drain one Pod

<details>
<summary>Solution</summary>

```bash
POD=$(kubectl get pods -l app=web -o name | head -n 1)
kubectl exec "$POD" -- touch /tmp/drain
```

</details>

**Check:** Wait a few seconds for the 2-second probe to fail, then check Pods and the EndpointSlice:

```bash
kubectl get pods -l app=web
kubectl describe endpointslices -l kubernetes.io/service-name=web
```

Expected output: `get pods` lists three `Running` Pods with `0` restarts—one at `0/1` READY and two at `1/1`—and `describe endpointslices` shows one endpoint with `Ready: false` and two with `Ready: true`. A wrong result leaves all three Pods at `1/1` and `Ready: true`, or shows container restarts instead of a `0/1 Running` Pod.

#### Step B: Bring the Pod back

<details>
<summary>Solution</summary>

```bash
kubectl exec "$POD" -- rm -f /tmp/drain
```

</details>

**Check:** Wait a few seconds for readiness to pass, then confirm all three endpoints are ready again:

```bash
kubectl get pods -l app=web
kubectl describe endpointslices -l kubernetes.io/service-name=web
```

Expected output: all three Pods show `1/1 Running` and all three endpoints in `describe endpointslices` show `Ready: true`. A wrong result leaves one Pod at `0/1` and `Ready: false` because `/tmp/drain` is still present.

### Task 3: Diagnose and Repair an Empty EndpointSlice

**Goal:** Create a ClusterIP Service named `broken` with a mismatched selector (`app=broken`), verify its empty placeholder EndpointSlice and rejected traffic, then update its selector to `app=web` and confirm traffic succeeds.

<details>
<summary>Hint</summary>

`kubectl create service clusterip broken --tcp=80:80` sets selector `app=broken`; repair it with `kubectl set selector service broken app=web`.

</details>

#### Step A: Create and diagnose the broken Service

<details>
<summary>Solution</summary>

```bash
kubectl create service clusterip broken --tcp=80:80
```

</details>

**Check:** Inspect `broken`, its EndpointSlice, and a request from `client`:

```bash
kubectl describe svc broken
kubectl get endpointslices -l kubernetes.io/service-name=broken
kubectl exec client -- wget -qO- -T 2 http://broken
```

Expected output: `describe svc broken` shows `Selector: app=broken`, `get endpointslices` shows `PORTS: <unset>` and `ENDPOINTS: <unset>`, and `wget` fails with `Connection refused`. A wrong result lists Pod IPs under `ENDPOINTS` or returns the nginx page instead of `Connection refused`.

#### Step B: Repair the selector

<details>
<summary>Solution</summary>

```bash
kubectl set selector service broken app=web
```

</details>

**Check:** Wait a few seconds if needed, then verify `broken`'s EndpointSlice and HTTP traffic:

```bash
kubectl get endpointslices -l kubernetes.io/service-name=broken
kubectl exec client -- wget -qO- -T 2 http://broken
```

Expected output: `get endpointslices` lists three `web` Pod IPs on port `80` and `wget` returns `<title>Welcome to nginx!</title>`. A wrong result still shows `<unset>` under `ENDPOINTS` and fails `wget` because the selector does not match `app=web`.

### Task 4: Back a Selectorless Service With a Manual EndpointSlice

**Goal:** Create a selectorless ClusterIP Service `external-web` (TCP port `80`, named `http`) and a manual `EndpointSlice` `external-web-1` labelled `kubernetes.io/service-name: external-web` and `endpointslice.kubernetes.io/managed-by: staff` pointing to one `web` Pod IP with `ready: true`, verify HTTP traffic, and confirm no legacy `Endpoints` object exists.

<details>
<summary>Hint</summary>

Capture one `web` Pod IP into `WEB_IP`, then apply the selectorless `Service` and `EndpointSlice` in an unquoted heredoc (`<<EOF`) so Bash substitutes `$WEB_IP`.

</details>

<details>
<summary>Solution</summary>

```bash
WEB_IP=$(kubectl get pods -l app=web --no-headers -o custom-columns=IP:.status.podIP | head -n 1)
kubectl apply -f - <<EOF
apiVersion: v1
kind: Service
metadata:
  name: external-web
spec:
  ports:
  - name: http
    port: 80
---
apiVersion: discovery.k8s.io/v1
kind: EndpointSlice
metadata:
  name: external-web-1
  labels:
    kubernetes.io/service-name: external-web
    endpointslice.kubernetes.io/managed-by: staff
addressType: IPv4
ports:
- name: http
  protocol: TCP
  port: 80
endpoints:
- addresses: ["$WEB_IP"]
  conditions: { ready: true }
EOF
```

</details>

**Check:** Inspect `external-web-1`, fetch the page through `external-web`, and confirm legacy `Endpoints` is absent:

```bash
kubectl describe endpointslice external-web-1
kubectl exec client -- wget -qO- -T 2 http://external-web
kubectl get endpoints external-web
```

Expected output: `describe endpointslice` shows `kubernetes.io/service-name=external-web`, `managed-by=staff`, port `http 80 TCP`, and one `Ready: true` endpoint; `wget` returns `<title>Welcome to nginx!</title>`; and `kubectl get endpoints external-web` fails with `endpoints "external-web" not found`. A wrong result fails `wget` (mismatched label or port name `http`) or returns an `Endpoints` object because a selector was added.

### Task 5: Compare Regular and Headless Service DNS

**Goal:** Create a headless Service `web-headless` (`clusterIP: None`, selector `app=web`, port `80`) and compare its DNS A records with regular Service `web`.

<details>
<summary>Hint</summary>

Apply a `Service` with `clusterIP: None` and selector `app: web`, then run `nslookup -type=A` from `client` against both FQDNs.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: web-headless
spec:
  clusterIP: None
  selector:
    app: web
  ports:
  - port: 80
EOF
```

</details>

**Check:** Compare both Services and their DNS answers (wait a few seconds if `web-headless` has not synced yet):

```bash
kubectl get svc web web-headless
kubectl exec client -- nslookup -type=A web.default.svc.cluster.local
kubectl exec client -- nslookup -type=A web-headless.default.svc.cluster.local
```

Expected output: `get svc` shows a `10.96.x.y` ClusterIP for `web` and `None` for `web-headless`; `nslookup` for `web` returns that single ClusterIP, whereas `nslookup` for `web-headless` returns all three `10.244.x.y` Pod IPs. A wrong result shows a ClusterIP on `web-headless` or returns no Pod addresses because the selector does not match `app=web`.

### Challenge: Model an External Database With an Active Primary and Held-Back Standby

**Goal:** Create a selectorless ClusterIP Service `payments-db` (TCP port `5432`, named `postgres`) and a manual `EndpointSlice` `payments-db-1` (labels `kubernetes.io/service-name: payments-db` and `endpointslice.kubernetes.io/managed-by: staff`, `addressType: IPv4`, port `postgres`/`TCP`/`5432`) with `192.0.2.10` marked `ready: true` and `192.0.2.11` explicitly marked `ready: false` (setting `serving: false` or `terminating: false` on the standby is also valid, but do not set `terminating: true` without `serving: false`). Because these are RFC 5737 documentation IPs, verify from the API.

<details>
<summary>Hint</summary>

Write `ready: false` explicitly on `192.0.2.11`—if you omit `conditions`, Kubernetes treats the standby as ready for traffic.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: payments-db
spec:
  ports:
  - name: postgres
    port: 5432
---
apiVersion: discovery.k8s.io/v1
kind: EndpointSlice
metadata:
  name: payments-db-1
  labels:
    kubernetes.io/service-name: payments-db
    endpointslice.kubernetes.io/managed-by: staff
addressType: IPv4
ports:
- name: postgres
  protocol: TCP
  port: 5432
endpoints:
- addresses: ["192.0.2.10"]
  conditions: { ready: true }
- addresses: ["192.0.2.11"]
  conditions: { ready: false }
EOF
```

</details>

**Check:** Inspect both `payments-db` and `payments-db-1`:

```bash
kubectl describe svc payments-db
kubectl describe endpointslice payments-db-1
```

Expected output: `describe svc payments-db` shows `Type: ClusterIP`, an allocated `IP`, `Selector: <none>`, and `Port: postgres 5432/TCP`; `describe endpointslice payments-db-1` shows `kubernetes.io/service-name=payments-db`, `managed-by=staff`, `Ports: postgres 5432 TCP`, `192.0.2.10` with `Ready: true`, and `192.0.2.11` with `Ready: false`. A wrong result shows `Ready: true` (or blank) on `192.0.2.11`, a non-empty `Selector`, or a mismatched port name or protocol.

### Cleanup

```bash
kind delete cluster --name kubedojo-cka32
rm -f "$HOME/kubedojo-cka32.yaml"
```

Close this terminal.

---

## Sources

- [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/)
- [Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)
- [DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/)
- [Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/)
- [Topology Aware Routing](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/topology-aware-routing/)
- [StatefulSets — Parallel Pod Management](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/#parallel-pod-management)
- [Owners and Dependents](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/owners-dependents/)
- [Liveness, Readiness, and Startup Probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#probe-results)
- [Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/)
- [EndpointSlice API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/discovery/endpoint-slice-v1/)
- [Continuing the transition from Endpoints to EndpointSlices](https://kubernetes.io/blog/2025/04/24/endpoints-deprecation/)
- [CoreDNS `kubernetes` plugin](https://coredns.io/plugins/kubernetes/)
- [PostgreSQL: Warm-Standby Failover](https://www.postgresql.org/docs/current/warm-standby-failover.html)
- [kind `v0.33.0` release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)

## Next Module

[Module 3.3: DNS & CoreDNS](../module-3.3-dns/) - Deep-dive into Kubernetes DNS, service discovery, and resolving complex naming constraints.
