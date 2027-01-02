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

> **Complexity**: `[MEDIUM]` - Understanding service discovery and backend routing mechanics
>
> **Time to Complete**: 45-60 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation and image pulls are excluded.
>
> **Prerequisites**: [Module 3.1 (Services)](../module-3.1-services/)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Every Kubernetes statement below was checked against the Kubernetes 1.37 documentation and `v1.37.0` source; the hands-on lab runs on a pinned Kubernetes 1.37 kind node image. <!-- exam-version-literal: example 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Diagnose** traffic routing failures by evaluating EndpointSlice conditions, Service types, selectors, and pod readiness.
- **Design** manually managed EndpointSlices that give an external database or appliance a stable Service name inside the cluster, while accounting for ownership and hostname/TLS constraints.
- **Compare** the limits of the deprecated `v1` Endpoints API with EndpointSlices, and know which view to trust during an incident.
- **Implement** headless Services for stateful workloads that need direct Pod addressing.
- **Evaluate** cluster topology to choose between `trafficDistribution`, the `service.kubernetes.io/topology-mode` annotation, and ordinary cluster-wide routing.

---

## Why This Module Matters

Hypothetical scenario: your team operates an online checkout API that normally runs a few dozen replicas, then a seasonal traffic event pushes the autoscaler past a thousand replicas. The Service object still exists, DNS still resolves, and many Pods are Ready, yet an older internal load-balancing script sends traffic to only part of the fleet. The script reads the legacy `Endpoints` object, and the controller that maintains that object stops listing backends after 1,000 addresses ([Over-capacity endpoints](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#over-capacity-endpoints)). Nothing about that failure looks dramatic at first; it shows up as latency, hot Pods, and disagreement between inspection commands.

That is why a CKA candidate needs to look beneath the Service abstraction. A **Service** gives clients a stable network name and, for most types, a stable virtual IP (**VIP**) address (**ClusterIP**). **Endpoints** answer a separate operational question: which concrete backend IP addresses and ports should receive traffic right now? When selectors, readiness probes, EndpointSlice conditions, Service types, or topology preferences disagree, the Service name can look healthy while the routing set is empty, stale, truncated, or narrowed.

On the exam version, Kubernetes {{exam-version cka}}, **EndpointSlices** are the discovery API behind every non-`ExternalName` Service: **kube-proxy** (the per-node component that programs packet forwarding rules for Services) reads EndpointSlices ([EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#endpointslice-resource)), and **CoreDNS** (the cluster DNS server) watches EndpointSlices too ([CoreDNS kubernetes plugin](https://coredns.io/plugins/kubernetes/)). The older `v1` **Endpoints** API is deprecated since Kubernetes v1.33 and remains only for compatibility ([Endpoints (deprecated)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints)). <!-- exam-version-literal: historical 1.33 --> This module teaches how those objects are produced, how to read their signals during an incident, and how to design selectorless or headless Services without creating a broken name.

---

## Part 1: Endpoints Fundamentals

### 1.1 What Are Endpoints?

A **Pod** is temporary by design: when a Pod is replaced or rescheduled, its **Pod IP** changes ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). A **Service** hides that churn behind a stable DNS name and usually a virtual IP, while the endpoint layer records the current backend IP addresses, ports, and health conditions behind that Service.

Think of the Service as a reception desk and the endpoint list as the current room sheet. Callers dial the reception desk without memorizing room numbers, and the receptionist relies on an up-to-date sheet to forward the call. In Kubernetes, controllers inside `kube-controller-manager` continually **reconcile** (compare desired state with current state and update objects to match) Services and Pods so that the sheet reflects labels, readiness, deletion, and replacement.

Two APIs carry that backend sheet:

- **EndpointSlice** (`discovery.k8s.io/v1`): the current discovery API. It splits large backend sets into smaller objects, supports dual-stack IPv4/IPv6, records `ready`, `serving`, and `terminating` conditions, and carries node and zone topology data ([EndpointSlice API](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#endpointslice-resource)). Both kube-proxy ([EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#endpointslice-resource)) and CoreDNS ([CoreDNS kubernetes plugin](https://coredns.io/plugins/kubernetes/)) read EndpointSlices.
- **Endpoints** (`v1`, kind `Endpoints`): the legacy API, deprecated since Kubernetes v1.33 ([Endpoints (deprecated)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints)). <!-- exam-version-literal: historical 1.33 --> It stores one object per Service with the exact same name as the Service. The control plane still serves it and maintains it for selector-based Services for backwards compatibility, so you will still see it on live clusters.

> **Legacy Visualization Reference:**
<details>
<summary>View original ASCII architecture diagram</summary>

```text
┌────────────────────────────────────────────────────────────────┐
│                   Service → Endpoints → Pods                    │
│                                                                 │
│   ┌──────────────────┐    ┌──────────────────┐                │
│   │    Service       │    │    Endpoints     │                │
│   │    web-svc       │    │    web-svc       │                │
│   │                  │    │                  │                │
│   │  selector:       │───►│  subsets:        │                │
│   │    app: web      │    │  - addresses:    │                │
│   │                  │    │    - 10.244.1.5  │───► Pod 1      │
│   │  ports:          │    │    - 10.244.2.8  │───► Pod 2      │
│   │  - port: 80      │    │    - 10.244.1.12 │───► Pod 3      │
│   │    targetPort:   │    │    ports:        │                │
│   │      8080        │    │    - port: 8080  │                │
│   └──────────────────┘    └──────────────────┘                │
│                                                                 │
│   Endpoints auto-created and updated by endpoint controller    │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

</details>

Here is the current routing flow:

```mermaid
flowchart LR
    S[Service\nweb-svc\nselector: app=web] -->|EndpointSlice controller| ES[EndpointSlice\nweb-svc-abc12]
    S -.->|Endpoints controller, deprecated API| E[Endpoints\nweb-svc]
    ES -->|endpoints| P1[Pod 1\n10.244.1.5]
    ES -->|endpoints| P2[Pod 2\n10.244.2.8]
    ES -->|endpoints| P3[Pod 3\n10.244.1.12]
    KP[kube-proxy and CoreDNS] -->|watch| ES
    classDef k8s fill:#326ce5,stroke:#fff,stroke-width:2px,color:#fff;
    class S,ES k8s;
```

The legacy `Endpoints` object groups IP addresses and ports into `subsets`, separating `addresses` (ready) from `notReadyAddresses` (not ready). For a Service with a **label selector** (key-value pairs that pick matching Pods), Kubernetes creates and updates both `EndpointSlice` and legacy `Endpoints` objects automatically. Lesson advice. If a Service has a selector, manually editing its endpoints fights the controller; fix the workload labels, readiness probes, or Service selector instead.

**Pause and predict:** if a Deployment has three Pods matching a Service selector, but only two pass their **readiness probe** (the health check kubelet runs to decide whether a container is ready to serve traffic), how many Pod IPs are routable through the Service and where does the third address appear? Decide before opening the answer.

<details>
<summary>Check your prediction</summary>

Two Pod IPs are routable through the Service. The third Pod's IP is still listed in the EndpointSlice with `ready: false` (and in the legacy Endpoints object under `notReadyAddresses`). Kubernetes separates whether a container is `Running` from whether it is `Ready` so that a starting or unhealthy process is kept out of normal Service traffic until its readiness checks pass.

</details>

### 1.2 Endpoint Lifecycle

Two controllers inside `kube-controller-manager` maintain discovery objects in parallel. The **EndpointSlice controller** writes the EndpointSlices that kube-proxy and CoreDNS consume, and the **Endpoints controller** maintains the legacy `Endpoints` object for each selector-based Service. Both controllers watch Services (to read selectors and ports) and Pods (to track labels, Pod IPs, readiness, node placement, and deletion). Neither controller forwards packets itself; they write discovery objects that kube-proxy, CoreDNS, and ingress or gateway controllers watch.

When everything is healthy, the lifecycle follows a predictable sequence ([EndpointSlice Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)):

1. A Pod is created in the Service's namespace with labels matching `spec.selector` and receives a Pod IP.
2. The EndpointSlice controller adds the Pod's IP to an EndpointSlice for that Service with `ready: false`, `serving: false`, and `terminating: false` until the Pod's `Ready` condition becomes `True`.
3. Once the Pod becomes `Ready`, the controller sets `ready: true` and `serving: true`.
4. If the Pod's readiness check later fails, the endpoint stays in the slice with `ready: false` and `serving: false`.
5. When the Pod is deleted and receives a deletion timestamp, the controller marks `terminating: true` and `ready: false` (unless `publishNotReadyAddresses: true` is set on the Service) while the Pod drains; it retains eligible terminating Pods and removes their endpoints once the Pod enters a terminal phase (`Succeeded` or `Failed`) or disappears ([EndpointSlice helpers, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go), [controller utils, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/util/controller_utils.go)). <!-- exam-version-literal: example 1.37 -->

<details>
<summary>View original ASCII lifecycle diagram</summary>

```text
┌────────────────────────────────────────────────────────────────┐
│                   Endpoint Controller                           │
│                                                                 │
│   Watches: Pods and Services                                   │
│   Updates: Endpoints objects                                   │
│                                                                 │
│   Pod Created (label: app=web)                                 │
│       │                                                         │
│       ▼                                                         │
│   Controller finds Service with selector app=web               │
│       │                                                         │
│       ▼                                                         │
│   Adds Pod IP to Service's Endpoints                           │
│                                                                 │
│   Pod Fails Readiness                                          │
│       │                                                         │
│       ▼                                                         │
│   Moves Pod IP to notReadyAddresses in Endpoints               │
│                                                                 │
│   Pod Deleted                                                  │
│       │                                                         │
│       ▼                                                         │
│   Removes Pod IP from Endpoints                                │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

</details>

```mermaid
sequenceDiagram
    participant P as Pod (app=web)
    participant C as EndpointSlice Controller
    participant E as EndpointSlice

    P->>C: Pod gets an IP
    C->>C: Match Service selector (app=web)
    C->>E: Add endpoint (ready: false until Pod Ready=True)
    P->>C: Pod becomes Ready
    C->>E: Set ready: true, serving: true, terminating: false
    P-->>C: Readiness probe fails
    C->>E: Set ready: false, serving: false (endpoint stays listed)
    P-->>C: Pod deleted (deletionTimestamp set)
    C->>E: Set terminating: true, ready: false; remove when terminal or gone
```

Lesson advice. Treat endpoint generation as a chain rather than a single status line: the Service must exist in the target namespace, its type must use endpoints (not `ExternalName`), its selector must match the Pods' actual labels, the Pods must have IP addresses, and readiness must allow traffic. When any link breaks, `kubectl get svc` still looks normal while `kubectl get endpointslices` exposes the missing or unready backends.

### 1.3 Viewing Legacy Endpoints

You can still query the legacy `v1` Endpoints API with `kubectl`, and you should recognize its output on older runbooks. Because `v1` `Endpoints` has been deprecated since Kubernetes v1.33, every `v1` Endpoints request to `kube-apiserver` returns a deprecation warning that `kubectl` prints before the table ([Endpoints deprecation blog](https://kubernetes.io/blog/2025/04/24/endpoints-deprecation/), [core/v1 lifecycle, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/lifecycle.go)). <!-- exam-version-literal: historical 1.33 --> <!-- exam-version-literal: example 1.37 -->

The commands below show read-only syntax using uppercase placeholders; substitute your own Service name in a practice cluster:

```bash
# Syntax: list Endpoints objects in the current namespace (ep is the API short name)
kubectl get endpoints
kubectl get ep

# Syntax: inspect one Service's legacy Endpoints object
kubectl get endpoints SERVICE_NAME
# Example output shape:
# Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice
# NAME           ENDPOINTS                            AGE
# SERVICE_NAME   10.244.0.5:8080,10.244.0.6:8080      5m

# Syntax: view ready and not-ready addresses
kubectl describe endpoints SERVICE_NAME

# Syntax: view full YAML
kubectl get endpoints SERVICE_NAME -o yaml
```

The `ENDPOINTS` column of `kubectl get endpoints` prints only ready addresses (as `ip:port` when ports are present, or bare IPs when a subset defines no ports), up to three entries followed by ` + N more...` ([kubectl printers, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)). <!-- exam-version-literal: example 1.37 --> When `subsets` is empty it prints `<none>`; when `subsets` exists with only `notReadyAddresses` and zero ready `addresses`, the `ENDPOINTS` column prints blank. Not-ready addresses appear in `describe` or structured output (`-o yaml`, `-o json`, or JSONPath). The short name `ep` is registered on the API server itself ([Endpoints storage, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/endpoint/storage/storage.go)), not a shell alias. <!-- exam-version-literal: example 1.37 --> Lesson advice. Write `kubectl` in full inside runbooks and scripts rather than shell aliases like `k`, because shell aliases do not expand by default in non-interactive shells.

### 1.4 Legacy Endpoints Structure

Inspecting the YAML of a legacy `Endpoints` object clarifies why a Service can exist without every listed Pod being routable. `addresses` holds ready Pods, `notReadyAddresses` holds selected Pods failing readiness, `targetRef` points back to the Pod, `nodeName` identifies the host node, and `ports` shows the backend target port rather than the Service's front-door port ([Endpoints API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/endpoints-v1/)).

```yaml
# Example shape of a legacy Endpoints object (deprecated API, shown for recognition)
apiVersion: v1
kind: Endpoints
metadata:
  name: web-svc           # Matches the Service name
  namespace: default
subsets:
- addresses:              # Ready Pod IPs
  - ip: 10.244.1.5
    nodeName: worker-1
    targetRef:
      kind: Pod
      name: web-abc123
      namespace: default
  - ip: 10.244.2.8
    nodeName: worker-2
    targetRef:
      kind: Pod
      name: web-def456
      namespace: default
  notReadyAddresses:      # Selected Pods failing readiness
  - ip: 10.244.1.12
    nodeName: worker-1
    targetRef:
      kind: Pod
      name: web-ghi789
      namespace: default
  ports:
  - port: 8080
    protocol: TCP
```

The legacy `Endpoints` object cannot represent a terminating Pod separately from a removed one: the Endpoints controller drops a Pod from the object as soon as the Pod has a deletion timestamp (unless `publishNotReadyAddresses: true` is set on the Service), whereas its EndpointSlice keeps eligible terminating Pods with `terminating: true` until they enter a terminal phase (`Succeeded`/`Failed`) or disappear ([Endpoints controller, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/endpoint/endpoints_controller.go)). <!-- exam-version-literal: example 1.37 -->

**Pause and predict:** a ClusterIP Service selects three running Pods, and a broken readiness probe causes all three to fail readiness (`ready: false`, `serving: false`, `terminating: false`). What happens when a client Pod resolves the Service name and tries to open a TCP connection to the Service port? Decide before opening the answer.

<details>
<summary>Check your prediction</summary>

DNS resolution still succeeds and returns the Service's ClusterIP, because the Service object itself still exists. However, once kube-proxy updates its rules, a TCP connection attempt to the Service port is rejected—for example, `Connection refused` in iptables mode—because kube-proxy installs a rejection rule whenever a Service port has no usable endpoints (neither ready nor serving-and-terminating) ([kube-proxy endpoint categorization, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/topology.go), [iptables proxier, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go)). <!-- exam-version-literal: example 1.37 --> Readiness excludes unhealthy instances before client traffic ever reaches them.

</details>

---

## Part 2: The Shift to EndpointSlices

As clusters scaled, representing an entire backend set inside a single `Endpoints` object became a control-plane bottleneck. Changing a single Pod meant rewriting the whole object and pushing the full payload to every watcher across the cluster.

**EndpointSlices** (`discovery.k8s.io/v1`) became stable in Kubernetes v1.21 and replace that single large object with smaller, bounded slices ([EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#endpointslice-resource)). <!-- exam-version-literal: historical 1.21 --> The `v1` Endpoints API was deprecated in Kubernetes v1.33 because it cannot represent **dual-stack** (both IPv4 and IPv6) Services, lacks fields needed by newer features such as `trafficDistribution`, and gets truncated by its controller when a Service exceeds 1,000 endpoints ([Endpoints (deprecated)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints)). <!-- exam-version-literal: historical 1.33 -->

### 2.1 Why EndpointSlices?

<details>
<summary>View original ASCII EndpointSlices diagram</summary>

```text
┌────────────────────────────────────────────────────────────────┐
│                   Endpoints Problem                             │
│                                                                 │
│   Large Service with 5000 pods                                 │
│                                                                 │
│   Single Endpoints object:                                     │
│   - Truncated by controller at 1,000 IPs (over-capacity)       │
│   - Any pod change = entire object update                      │
│   - Large payload sent to all watchers                         │
│   - API server and etcd strain                                 │
│                                                                 │
└────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────┐
│                   EndpointSlices Solution                       │
│                                                                 │
│   Same 5000 pods split across 50 slices                        │
│                                                                 │
│   ┌─────────┐ ┌─────────┐ ┌─────────┐      ┌─────────┐        │
│   │ Slice 1 │ │ Slice 2 │ │ Slice 3 │ ...  │Slice 50 │        │
│   │ 100 IPs │ │ 100 IPs │ │ 100 IPs │      │ 100 IPs │        │
│   └─────────┘ └─────────┘ └─────────┘      └─────────┘        │
│                                                                 │
│   Pod change = update only affected slice                      │
│   Small payload, minimal API server load                       │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

</details>

```mermaid
flowchart TD
    subgraph Legacy Endpoints Bottleneck
        S1[Large Service\n5000 Pods] --> E1[Single Endpoints Object\ntruncated by its controller at 1000 IPs]
        E1 -->|Any Pod change rewrites\nthe whole object| API1[Large updates to every watcher]
    end
    subgraph EndpointSlices
        S2[Large Service\n5000 Pods] --> ES1[Slice 1\nup to 100 endpoints]
        S2 --> ES2[Slice 2\nup to 100 endpoints]
        S2 --> ESn[Slice 50\nup to 100 endpoints]
        ES2 -->|Pod Change| API2[Only the affected slice\nis rewritten]
    end
```

By default, the EndpointSlice controller keeps each slice at no more than 100 endpoints, configurable via the `kube-controller-manager` flag `--max-endpoints-per-slice` up to 1,000 ([EndpointSlice API](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#endpointslice-resource)). Slice count is not determined by capacity alone ([Distribution of EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#distribution-of-endpointslices)):

- **Unique port combinations:** each EndpointSlice holds one `ports` list for all endpoints in that slice. If a Service uses a named `targetPort` that resolves to different container port numbers on different Pods, the controller places those Pods into separate slices.
- **Limiting watch churn over packing:** the controller does not actively rebalance slices. If 10 new endpoints arrive and two existing slices each have 5 free slots, the controller creates one new slice instead of modifying two existing slices, because one slice creation causes less network traffic to every watching node than multiple slice updates.
- **One `addressType` per slice:** each slice holds either `IPv4` or `IPv6` addresses, so a reconciled selector-based dual-stack Service has **at least two** EndpointSlices (one or more per IP family); for a selectorless dual-stack Service, create manual slices for each family you want to serve ([Address types](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#address-types)). A third value, `FQDN` (fully qualified domain name), is deprecated in the API types and ignored by both the EndpointSlice controller and kube-proxy ([EndpointSlice API types, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/discovery/v1/types.go)). <!-- exam-version-literal: example 1.37 -->

> **Stop and think**: Imagine a Service backed by 5,000 Pods. If a single Endpoints object had to hold all 5,000 IPs (instead of capping at 1,000) and resend the entire object to every node on each Pod change, what bottleneck would appear, and how do slices avoid it?

The bottleneck is API server serialization, write load on `etcd` (the cluster's key-value store), network bandwidth, and kube-proxy CPU across every node. Splitting endpoints into bounded slices means a Pod update rewrites and broadcasts only the affected slice(s) rather than rewriting a single object containing every backend.

### 2.2 EndpointSlice Structure

Each `EndpointSlice` (`discovery.k8s.io/v1`) is linked to its Service by the `kubernetes.io/service-name` label and, for controller-created slices, an owner reference pointing to the Service ([Ownership](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#ownership)). A second label, `endpointslice.kubernetes.io/managed-by`, records who owns updates to the slice: the built-in controller sets `endpointslice-controller.k8s.io` ([Management](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#management)).

```yaml
# Example shape of a controller-made EndpointSlice
apiVersion: discovery.k8s.io/v1
kind: EndpointSlice
metadata:
  name: web-svc-abc12      # Generated name: Service name plus a random suffix
  labels:
    kubernetes.io/service-name: web-svc
    endpointslice.kubernetes.io/managed-by: endpointslice-controller.k8s.io
addressType: IPv4
ports:
- name: ""
  port: 8080               # The Service's resolved targetPort, not its front-door port
  protocol: TCP
endpoints:
- addresses:
  - 10.244.1.5             # Controller-made endpoints always carry exactly 1 address
  conditions:
    ready: true
    serving: true
    terminating: false
  nodeName: worker-1
  zone: us-east-1a         # Copied from the node's topology.kubernetes.io/zone label
  targetRef:
    kind: Pod
    name: web-abc123
    namespace: default
- addresses:
  - 10.244.2.8
  conditions:
    ready: false
    serving: false
    terminating: false
  nodeName: worker-2
  zone: us-east-1b
  targetRef:
    kind: Pod
    name: web-def456
    namespace: default
```

Two controller details prevent debugging surprises:

- **Empty placeholder slices:** when a selector-based Service matches no Pods, the EndpointSlice controller still creates one empty placeholder slice (with no ports and no endpoints) **for each configured IP family** on the Service—one slice for a single-stack Service, two slices (`IPv4` and `IPv6`) for a dual-stack Service ([EndpointSlice reconciler, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/reconciler.go)). <!-- exam-version-literal: example 1.37 -->
- **Transient duplicates:** because watch events for separate slices can arrive at different times, the same endpoint can briefly appear in two slices at once. Clients reading EndpointSlices directly must iterate across all slices for a Service and deduplicate identical endpoints per Service port and protocol (by backend IP and target port, not by IP alone) ([Duplicate endpoints](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#duplicate-endpoints)).

### 2.3 Viewing EndpointSlices

Because controller-made EndpointSlices have generated suffixes, filter by the `kubernetes.io/service-name` label rather than copying generated names. Unlike `endpoints` (`ep`), `endpointslices` has no built-in API short name on Kubernetes {{exam-version cka}} ([EndpointSlice storage, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/discovery/endpointslice/storage/storage.go)). <!-- exam-version-literal: example 1.37 -->

The commands below show read-only syntax using uppercase placeholders:

```bash
# Syntax: list all EndpointSlices in the current namespace
kubectl get endpointslices

# Syntax: list the slices belonging to one Service
kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME
# Example output shape:
# NAME                 ADDRESSTYPE   PORTS   ENDPOINTS                 AGE
# SERVICE_NAME-abc12   IPv4          8080    10.244.1.5,10.244.2.8     5m

# Syntax: inspect endpoints, ports, and Ready status for every slice of the Service
kubectl describe endpointslices -l kubernetes.io/service-name=SERVICE_NAME

# Syntax: print one line per endpoint with all three conditions (describe shows Ready only)
kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME \
  -o jsonpath='{range .items[*].endpoints[*]}{.addresses[0]} {.targetRef.name} ready={.conditions.ready} serving={.conditions.serving} terminating={.conditions.terminating}{"\n"}{end}'
```

Read the table carefully: the `ENDPOINTS` column of `kubectl get endpointslices` lists ready and not-ready addresses alike—up to three entries followed by ` + N more...`, and `<unset>` when the slice is empty; `PORTS` prints `<unset>` when the slice has no ports ([kubectl printers, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)). <!-- exam-version-literal: example 1.37 --> Seeing IPs in that column does not prove any backend is ready; `describe` prints only `Ready`, so inspect `-o yaml`, `-o json`, or JSONPath when you need `serving` and `terminating` as well ([kubectl describe, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go)). <!-- exam-version-literal: example 1.37 -->

### 2.4 Endpoints vs EndpointSlices Comparison

| Aspect | Endpoints (deprecated) | EndpointSlices |
| --- | --- | --- |
| Objects per Service | At most one, named like the Service | One or more, linked by `kubernetes.io/service-name` |
| Size limit | Endpoints controller truncates above 1,000 addresses ([Over-capacity endpoints](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#over-capacity-endpoints)) | Up to 100 endpoints per controller-made slice by default (`--max-endpoints-per-slice`, max 1,000) |
| Update scope | Entire object rewritten on any change | Only affected slice(s) rewritten |
| API group and version | `v1` | `discovery.k8s.io/v1` |
| Dual-stack Services | Not supported | Reconciled selector Services get at least one slice per IP family (`IPv4` and `IPv6`) |
| Endpoint states | `addresses` (ready) vs `notReadyAddresses` | `ready`, `serving`, and `terminating` conditions |
| Topology metadata | `nodeName` only | `nodeName`, `zone`, and `hints` (`forZones`, `forNodes`) |
| Read by kube-proxy and CoreDNS | No | Yes |

Look closely at the 1,000-address limit. When a selector-based Service has more than 1,000 endpoints, the Endpoints controller keeps at most 1,000 addresses (preferring ready ones) and adds the annotation `endpoints.kubernetes.io/over-capacity: truncated`, removing it when the count drops back to 1,000 or fewer ([Endpoints controller, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/endpoint/endpoints_controller.go)). <!-- exam-version-literal: example 1.37 --> Legacy truncation does not cap kube-proxy's own endpoint set: kube-proxy reads EndpointSlices and routes to all eligible backends (subject to readiness, traffic policy, topology, and IP family), while any legacy tool reading `v1` Endpoints sees at most 1,000 of them. Note that the 1,000-address cap is enforced by the controllers, not by core API validation: `kube-apiserver` accepts a hand-written `Endpoints` object with more than 1,000 addresses ([core validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go)), whereas the mirroring controller (Part 4.3) still copies at most 1,000 addresses per subset into EndpointSlices ([EndpointSlice mirroring](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#endpointslice-mirroring)). <!-- exam-version-literal: example 1.37 -->

---

## Part 3: Debugging Routing and Conditions

### 3.1 No Usable Endpoints Means No Traffic

When in-cluster traffic to a ClusterIP Service fails, check endpoint discovery before guessing from application logs ([Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/#does-the-service-have-any-endpointslices)). A Service without usable endpoints is like a load balancer listener with no healthy targets: DNS resolves the front door, while in iptables mode kube-proxy rejects connections to the virtual IP when zero usable endpoints exist cluster-wide—or drops connections when usable endpoints exist only on other nodes under `internalTrafficPolicy: Local` ([iptables proxier, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go)). <!-- exam-version-literal: example 1.37 -->

The syntax below shows what an empty placeholder EndpointSlice looks like:

```bash
# Syntax: check the Service type and ClusterIP, then its EndpointSlices
kubectl get svc SERVICE_NAME
# Example output shape:
# NAME           TYPE        CLUSTER-IP     EXTERNAL-IP   PORT(S)   AGE
# SERVICE_NAME   ClusterIP   10.96.45.123   <none>        80/TCP    5m

kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME
# Example output shape:
# NAME                 ADDRESSTYPE   PORTS     ENDPOINTS   AGE
# SERVICE_NAME-x7k2p   IPv4          <unset>   <unset>     5m     <- Empty placeholder slice!
```

Separate three different symptoms right away:

- **Placeholder slice (`ENDPOINTS` is `<unset>`):** no eligible Pod for that IP family matched the Service selector in that namespace (for example, mismatched labels, wrong namespace, `Pending` or terminal `Succeeded`/`Failed` phase, missing Node, or lacking an IP in that slice's IP family).
- **Populated slice with `ready: false`:** selection succeeded, and readiness (or termination) is excluding those Pods from normal routing.
- **No slices at all:** expected for `type: ExternalName` (which uses a DNS **CNAME**—a canonical name alias—and no EndpointSlices) and for selectorless Services waiting for manual EndpointSlices (Part 4); on a selector-based Service, check controller reconciliation and events.

### 3.2 Common Causes of Missing or Unready Endpoints

| Symptom | Cause | Read-Only Syntax to Check | Solution |
| --- | --- | --- | --- |
| No slices at all | Service is `type: ExternalName` | `kubectl get svc SERVICE_NAME -o jsonpath='{.spec.type}{"\n"}'` | Normal behavior; `ExternalName` returns a DNS CNAME and uses no EndpointSlices ([ExternalName](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#externalname)) |
| No slices at all | Non-`ExternalName` Service has no selector | `kubectl get svc SERVICE_NAME -o jsonpath='{.spec.type}{"|"}{.spec.selector}{"\n"}'` | Add a selector for Pods, or create manual EndpointSlices (Part 4) |
| Slice `ENDPOINTS` is `<unset>` | No Pods match `spec.selector` | `kubectl get pods --show-labels` | Fix the Service selector or Pod labels |
| Slice `ENDPOINTS` is `<unset>` | Matching Pods live in another namespace | `kubectl get pods -A -l LABEL_SELECTOR` | Services select Pods in their own namespace; deploy in the same namespace or use a cross-namespace Service FQDN |
| Slice `ENDPOINTS` is `<unset>` | Matching Pods have no Pod IP yet (`Pending`) | `kubectl get pods -o wide` | Fix scheduling, quotas, or image pull errors |
| Addresses listed, `ready: false` | Readiness probe failing (or Pod terminating) | `kubectl describe endpointslices -l kubernetes.io/service-name=SERVICE_NAME` | Inspect `kubectl describe pod POD_NAME` and fix the probe, startup timing, or failing dependency |

### 3.3 Debugging Workflow

Lesson advice. Follow the workflow in order so each command narrows the fault instead of jumping straight to recreating resources. All commands below are read-only syntax using uppercase placeholders:

```bash
# Step 1: Confirm the Service exists, check its type, and check its selector
kubectl get svc SERVICE_NAME -o jsonpath='{.spec.type}{"|"}{.spec.selector}{"\n"}'
# ExternalName -> uses DNS CNAME, no EndpointSlices expected.
# Empty selector on ClusterIP/NodePort/LoadBalancer -> expects manual EndpointSlices (Part 4).

# Step 2: Check whether the Service has EndpointSlices and listed addresses
kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME
# ENDPOINTS <unset>: go to Step 3. Addresses listed: go to Step 5.

# Step 3: Check which Pods match the Service selector in this namespace
kubectl get pods -l LABEL_SELECTOR

# Step 4: If none match, compare with the labels actually on your Pods
kubectl get pods --show-labels

# Step 5: Addresses are listed — inspect ports and all three conditions (describe shows Ready only)
kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME -o yaml

# Step 6: For not-ready endpoints, inspect readiness probe events on the Pod
kubectl describe pod POD_NAME
```

### 3.4 EndpointSlice Conditions and Terminating Fallback

Each endpoint in an EndpointSlice carries three boolean conditions, and for Pods the EndpointSlice controller sets all three ([Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions), [EndpointSlice helpers, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go)): <!-- exam-version-literal: example 1.37 -->

- `serving`: reflects the Pod's `Ready` condition (`true` when readiness checks pass).
- `terminating`: `true` once the Pod is deleted (has a deletion timestamp), usually before its containers exit.
- `ready`: normally `serving && !terminating`. The exception is a Service with `spec.publishNotReadyAddresses: true`, where the controller sets `ready: true` for every selected Pod regardless of readiness probes or termination state.

Service proxies route new connections to endpoints whose `ready` condition is `true`. They normally skip terminating endpoints, **with one critical fallback**: when no `ready` endpoint is available for a Service port and IP family, kube-proxy falls back to endpoints that are both `serving: true` and `terminating: true`, allowing **new** connections to reach still-serving terminating endpoints while zero ready endpoints exist in scope (existing TCP sessions depend on connection tracking and graceful shutdown) ([Terminating](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#terminating), [Traffic to terminating endpoints](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#traffic-to-terminating-endpoints), [kube-proxy `CategorizeEndpoints`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/topology.go)). <!-- exam-version-literal: example 1.37 -->

- The fallback triggers whenever zero `ready` endpoints remain in that scope—even if new replacement Pods exist and are still starting (`ready: false`, `serving: false`, `terminating: false`).
- Under `Cluster` traffic policy, kube-proxy evaluates ready endpoints across the cluster; under `Local` (`internalTrafficPolicy: Local` for in-cluster traffic or `externalTrafficPolicy: Local` for external traffic), kube-proxy evaluates only endpoints on the receiving node, so a node with no local ready Pods can fall back to its local `serving && terminating` Pods even while other nodes have ready Pods.

A condition field can also be omitted (`nil`) in a hand-written EndpointSlice. The API and kube-proxy interpret omitted `ready` as `true`, omitted `serving` as `true`, and omitted `terminating` as `false` ([EndpointSlice API types, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/discovery/v1/types.go), [kube-proxy EndpointSliceCache, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/endpointslicecache.go)). <!-- exam-version-literal: example 1.37 --> Watch both implications:

1. A hand-written slice that omits `conditions` altogether is treated as ready for traffic (`ready=true, serving=true, terminating=false`) once kube-proxy syncs the slice.
2. To hold a non-terminating address back from traffic, write `ready: false` explicitly (omitted `terminating` is `false`, so it cannot trigger the terminating fallback). If you also set `terminating: true` on a manual endpoint that must **not** receive fallback traffic, you must set `serving: false` as well, because omitted `serving` counts as `true`.

`spec.publishNotReadyAddresses: true` exists for peer discovery, such as a StatefulSet database whose members must discover each other over DNS before any member passes readiness ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-hostname-and-subdomain-field)). Lesson advice. Avoid setting `publishNotReadyAddresses: true` on a normal client-facing ClusterIP Service, because kube-proxy will send live client requests to Pods whose readiness probes are failing.

For recognition, this is how the legacy `kubectl describe endpoints` output separates ready and not-ready addresses (read-only syntax):

```bash
# Syntax: view ready and not-ready addresses in the legacy Endpoints API
kubectl describe endpoints SERVICE_NAME
# Example output shape:
# Name:         SERVICE_NAME
# Subsets:
#   Addresses:          10.244.1.5,10.244.2.8
#   NotReadyAddresses:  10.244.1.12
#   Ports:
#     Name     Port  Protocol
#     ----     ----  --------
#     <unset>  8080  TCP
```

---

## Part 4: Manual Endpoints and External Services

### 4.1 When to Use Manual Endpoints

A Service without a `spec.selector` receives no EndpointSlices from the control plane ([Services without selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#services-without-selectors)). You can pair it with manually managed EndpointSlices when you want Kubernetes to provide a stable internal Service name for a backend that Kubernetes Pods do not supply—such as a database on virtual machines, a service in another cluster or namespace, or a workload migrating into Kubernetes incrementally.

Manual endpoints carry an operational trade-off: Kubernetes does not watch the remote backend, does not run readiness probes against it, and will not update its IP if the remote server moves. Lesson advice. Whoever owns the external service must own the automation or runbook that updates the EndpointSlice.

Two API and client restrictions apply to manual EndpointSlices ([Custom EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#custom-endpointslices), [Accessing a Service without a selector](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#service-no-selector-access)):

- **Forbidden and unsupported addresses:** API validation rejects loopback (`127.0.0.0/8`, `::1/128`), unspecified (`0.0.0.0`, `::`), link-local unicast (`169.254.0.0/16`, `fe80::/10`), and link-local multicast (`224.0.0.0/24`, `ff02::/16`) endpoint IPs ([core validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go)). <!-- exam-version-literal: example 1.37 --> Separately, kube-proxy does not support using another Kubernetes Service's ClusterIP as an endpoint destination.
- **No `kubectl port-forward` on selectorless Services:** `kubectl port-forward service/SERVICE_NAME LOCAL_PORT:SERVICE_PORT` requires a Service `spec.selector` to choose a Pod and does not consult EndpointSlices, so it fails for a selectorless Service even if its manual slice points to a Pod ([kubectl polymorphic helpers, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/helpers.go)); `kube-apiserver` Service proxying also refuses non-Pod endpoints. <!-- exam-version-literal: example 1.37 -->

### 4.2 Creating a Manual EndpointSlice

Define a Service without `spec.selector`, then create one or more `EndpointSlice` objects in the same namespace ([Custom EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#custom-endpointslices)):

- Give each EndpointSlice a unique name in the namespace (by convention, the Service name plus a suffix).
- Set label `kubernetes.io/service-name` to the exact Service name so kube-proxy and CoreDNS link the slice to the Service. Because that link matches by name alone, deleting and recreating the Service with the same name leaves orphaned manual slices routing traffic to the previous backend—even if the new Service has its own selector. Either add an `ownerReferences` entry pointing to the Service's UID ([Owners and Dependents](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/owners-dependents/#owner-references-in-object-specifications)) so garbage collection removes the slice with the Service, or delete and verify removal of old slices before recreating the Service.
- Set label `endpointslice.kubernetes.io/managed-by` to a valid label value that identifies who maintains it (for example, `staff` for human-managed slices or `db-sync.my-domain.example`—no `/` inside label values), and never use the reserved controller values.
- Match each slice port's `name` and `protocol` to the Service port's `name` and `protocol` (an omitted slice `protocol` defaults to `TCP`), and set `port` to the port the external backend listens on.

```yaml
# Example manifest (not applied automatically — practice this inside the isolated kind lab in Task 4)
apiVersion: v1
kind: Service
metadata:
  name: external-db
spec:
  ports:
  - name: postgres
    port: 5432
    targetPort: 5432
  # No selector: the control plane creates no EndpointSlices for this Service.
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
- addresses:
  - "192.0.2.10"          # Primary database VM (reserved documentation IP, RFC 5737)
  conditions:
    ready: true
- addresses:
  - "192.0.2.11"          # Standby VM: listed, explicitly held back from traffic
  conditions:
    ready: false
```

Preview syntax (renders the manifest locally without creating objects; it does not run full server-side schema validation—use `--dry-run=server` against an isolated practice cluster when you want API validation, and pass `KUBERC=off` with `--edit=false` so personal `kuberc` defaults cannot open an editor and submit a live create):

```bash
# Preview syntax: render locally without creating or overwriting anything
KUBERC=off command kubectl create -f EXTERNAL_DB_FILE --edit=false --dry-run=client -o yaml

# Read-only syntax: inspect the slice once created in a practice cluster
kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME
```

Lesson advice. Failing over from the primary to the standby must follow the database's own failover procedure first: fence or stop the old primary so you cannot end up with two writable primaries ([PostgreSQL warm-standby failover](https://www.postgresql.org/docs/current/warm-standby-failover.html)), verify that promotion succeeded, then update the EndpointSlice in a single change (`ready: true` on the new primary and `ready: false` or removed on the former primary) and reconnect or drain existing clients. An EndpointSlice update neither fences the old primary nor moves already-established TCP connections, and flipping only the standby to `ready: true` would split new connections across both hosts.

### 4.3 Legacy Manual Endpoints (Compatibility Only)

Older manifests create a `v1` `Endpoints` object with the same name as the selectorless Service instead of an `EndpointSlice`. On Kubernetes {{exam-version cka}}, that still works through deprecated compatibility machinery: the **EndpointSlice mirroring controller** copies user-created `Endpoints` objects into EndpointSlices labelled `endpointslice.kubernetes.io/managed-by: endpointslicemirroring-controller.k8s.io`, and kube-proxy routes from those mirrored slices ([EndpointSlice mirroring](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#endpointslice-mirroring), [mirroring controller, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/endpointslicemirroring/endpointslicemirroring_controller.go)). <!-- exam-version-literal: example 1.37 -->

```yaml
# Legacy compatibility pattern — recognize it, but write EndpointSlices for new work.
apiVersion: v1
kind: Service
metadata:
  name: legacy-db
spec:
  ports:
  - name: postgres
    port: 5432
---
apiVersion: v1
kind: Endpoints
metadata:
  name: legacy-db           # Must match the Service name
subsets:
- addresses:
  - ip: 192.0.2.10
  ports:
  - name: postgres
    port: 5432
```

The control plane skips mirroring an `Endpoints` object if any of these apply ([EndpointSlice mirroring](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#endpointslice-mirroring)):

- It has label `endpointslice.kubernetes.io/skip-mirror: "true"`.
- It has the leader-election annotation `control-plane.alpha.kubernetes.io/leader`.
- No matching Service exists in the namespace.
- The matching Service defines a non-nil `spec.selector`.

Mirroring copies at most 1,000 addresses per subset. Mirroring is strictly one-way: creating a manual `EndpointSlice` never generates a `v1` `Endpoints` object, so `kubectl get endpoints SERVICE_NAME` returns `NotFound` even while traffic flows normally.

### 4.4 External Services, `ExternalName`, and HTTPS/TLS Caveats

When an external provider gives you a stable DNS hostname rather than fixed IP addresses, a `type: ExternalName` Service configures CoreDNS to return a DNS **CNAME** record (an alias to another hostname) without allocating a ClusterIP or creating EndpointSlices ([type: ExternalName](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#externalname)). Do not put a raw IPv4 address string in `spec.externalName`; Kubernetes treats it as a DNS name made of digits, which DNS servers do not resolve as an IP address.

**Important protocol caveat for HTTP and HTTPS:** aliasing an external hostname behind a Kubernetes Service name changes the hostname clients connect to, which can break both HTTP and HTTPS ([type: ExternalName caution](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#externalname), [Accessing a Service without a selector](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#service-no-selector-access)):

- With **`type: ExternalName`**, an HTTP client sends the Kubernetes Service name in the `Host:` header (which the origin server may reject), and a TLS client sends the Kubernetes Service name in **TLS SNI** (Server Name Indication) and checks the server's certificate against that Kubernetes name—causing certificate verification to fail when the provider's certificate only covers the provider's own hostname.
- With a **selectorless Service + manual EndpointSlice**, kube-proxy forwards raw TCP packets (Layer 4) to the target IP and port without rewriting HTTP `Host:` headers or TLS SNI. Connecting over HTTPS to `external-api.default.svc.cluster.local:443` fails TLS verification unless the server presents a certificate valid for that name or the client explicitly sets the expected server name.

```yaml
# Example: external TCP/TLS service reached by static IP (ensure TLS hostname/SNI matches the backend cert)
apiVersion: v1
kind: Service
metadata:
  name: external-api
spec:
  ports:
  - name: https
    port: 443
---
apiVersion: discovery.k8s.io/v1
kind: EndpointSlice
metadata:
  name: external-api-1
  labels:
    kubernetes.io/service-name: external-api
    endpointslice.kubernetes.io/managed-by: staff
addressType: IPv4
ports:
- name: https
  protocol: TCP
  port: 443
endpoints:
- addresses:
  - "203.0.113.45"        # Reserved documentation IP (RFC 5737) standing in for a static backend IP
  conditions:
    ready: true
```

Lesson advice. When choosing between a selectorless Service with a manual EndpointSlice, an `ExternalName` Service, or connecting directly to the provider's hostname, check three factors: whether the backend uses static IPs or changing DNS-backed edges, whether TLS/HTTP hostname verification requires clients to dial the provider's real hostname directly (or through an egress proxy), and who owns updating the configuration when endpoints change.

---

## Part 5: Headless Services

### 5.1 What Is a Headless Service?

A **headless Service** is a Service with `spec.clusterIP: None` (and default `type: ClusterIP`) ([Headless Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#headless-services)). Kubernetes allocates no virtual ClusterIP, kube-proxy does not program forwarding rules for it, and there is no platform-level load balancing. Instead, cluster DNS returns the individual backend IP addresses so clients can discover and connect to specific Pods directly.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: headless-svc
spec:
  clusterIP: None          # Opts out of ClusterIP allocation and kube-proxy VIP routing
  selector:
    app: web
  ports:
  - port: 80
```

Setting `clusterIP: None` is a special value, not the same as omitting `clusterIP` (which tells Kubernetes to allocate a virtual IP). You cannot switch an existing Service directly between an allocated ClusterIP and `None` on update; Kubernetes permits changing `clusterIP` on update only when transitioning to or from `type: ExternalName` ([Service update validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go)). <!-- exam-version-literal: example 1.37 -->

> **What would happen if**: You set `clusterIP: None` on a Service backed by three ready Pods, and a client resolves that Service name. Instead of one virtual IP, DNS returns all three Pod IPs. When is that useful, and when is it risky?

It is useful when clients must address specific instances—such as **StatefulSets** (workloads that give each Pod a sticky ordinal identity like `pod-0`, `pod-1`, and persistent storage), clustered databases, message brokers, or client-side load balancers. It is risky for simple stateless clients, because shifting selection from kube-proxy to DNS makes the client responsible for retrying failed IPs and respecting DNS TTLs (time-to-live values) rather than caching one Pod IP indefinitely ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/)).

### 5.2 Headless Service Behavior

How DNS works for a headless Service depends on whether it has a selector ([Headless Services: With selectors / Without selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#with-selectors)):

- **With a selector:** the EndpointSlice controller creates EndpointSlices for matching Pods, and cluster DNS returns A (IPv4) or AAAA (IPv6) records pointing directly to the ready Pods' IPs.
- **Without a selector:** the control plane creates no EndpointSlices. For a non-`ExternalName` headless Service without a selector, cluster DNS returns A/AAAA records for the ready endpoints of any EndpointSlices you create manually. Because there is no kube-proxy VIP to translate ports, clients connect directly to the backend listening port (and DNS SRV records advertise the EndpointSlice port), so keep the Service's `port` and EndpointSlice port aligned with the backend listener ([Without selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#without-selectors)).

<details>
<summary>View original ASCII headless flow</summary>

```text
┌────────────────────────────────────────────────────────────────┐
│                   Regular vs Headless Service                   │
│                                                                 │
│   Regular Service (ClusterIP: 10.96.45.123)                    │
│   ┌─────────────────────────────────────────────────────────┐  │
│   │  DNS: web-svc.default.svc → 10.96.45.123 (Service IP)   │  │
│   │  Client → Service IP → kube-proxy → random Pod          │  │
│   └─────────────────────────────────────────────────────────┘  │
│                                                                 │
│   Headless Service (clusterIP: None)                           │
│   ┌─────────────────────────────────────────────────────────┐  │
│   │  DNS: web-svc.default.svc →                             │  │
│   │       10.244.1.5 (Pod 1)                                │  │
│   │       10.244.2.8 (Pod 2)                                │  │
│   │       10.244.1.12 (Pod 3)                               │  │
│   │  Client gets ALL pod IPs, chooses one itself            │  │
│   └─────────────────────────────────────────────────────────┘  │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

</details>

```mermaid
flowchart TD
    subgraph Regular Service
        C1[Client] -->|DNS resolves to| IP[ClusterIP: 10.96.45.123]
        IP -->|kube-proxy forwards to| P1[Ready Pod]
    end
    subgraph Headless Service
        C2[Client] -->|DNS resolves directly to A/AAAA records| PIP[10.244.1.5 \n 10.244.2.8]
        PIP -->|Client connects directly| P2[Specific Pod]
    end
```

When a **StatefulSet** names a headless Service in `spec.serviceName`, the StatefulSet controller assigns each Pod its ordinal hostname (`kafka-0`, `kafka-1`, ...) and sets `spec.subdomain` to that headless Service name ([Using stable network identities](https://v1-37.docs.kubernetes.io/docs/tutorials/stateful-application/basic-stateful-set/#using-stable-network-identities), [StatefulSet `initIdentity`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/statefulset/stateful_set_utils.go)). <!-- exam-version-literal: example 1.37 --> **The headless Service must also define a `selector` matching those Pods** for the EndpointSlice controller to populate the slices automatically; without a selector (and without manual slices), the Pods receive hostnames and subdomains, yet DNS publishes no A/AAAA records for `kafka-0.kafka-headless.default.svc.cluster.local` ([With selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#with-selectors)).

### 5.3 Headless Service Use Cases

| Use Case | Why Headless? |
| --- | --- |
| StatefulSets | Address individual Pods by stable DNS name (`pod-0.svc...`, `pod-1.svc...`) |
| Client-side load balancing | Clients inspect all ready Pod IPs and run custom routing (e.g., gRPC) |
| Peer discovery | Clustered nodes discover all peers in a ring or quorum |
| Database clusters | Connect directly to a specific primary, follower, or shard owner |

Lesson advice. Choose a headless Service when backend identity is part of the protocol. When replicas are interchangeable, prefer a regular `ClusterIP` Service so kube-proxy handles load balancing transparently.

### 5.4 Headless Service Endpoints and DNS

CoreDNS publishes A/AAAA records for headless-Service endpoints whose `ready` condition is `true` or omitted (`nil`) ([CoreDNS kubernetes plugin](https://coredns.io/plugins/kubernetes/)). For selector-based Services, setting `spec.publishNotReadyAddresses: true` makes the EndpointSlice controller write `ready: true` even for unready Pods so CoreDNS includes them ([Pod's hostname and subdomain fields](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-hostname-and-subdomain-field)); that Service flag does not override a manual EndpointSlice endpoint explicitly marked `ready: false`.

The commands below show read-only and preview syntax (using uppercase placeholders; you will run live headless DNS lookups inside the isolated kind cluster in Task 6):

```bash
# Read-only syntax: list the headless Service's EndpointSlices
kubectl get endpointslices -l kubernetes.io/service-name=HEADLESS_SERVICE_NAME

# Preview syntax: show the temporary DNS-lookup Pod manifest without creating a Pod
# (--rm and -i are omitted here because kubectl rejects attached-container flags with --dry-run=client)
KUBERC=off command kubectl run dns-check --image=busybox:1.36 --restart=Never --dry-run=client -o yaml -- \
  nslookup HEADLESS_SERVICE_NAME.NAMESPACE.svc.cluster.local
```

Three practical DNS details matter during troubleshooting:

- **BusyBox `nslookup` exit status:** BusyBox `nslookup` can exit non-zero when an IPv6 (`AAAA`) query finds no records even though the IPv4 (`A`) answer succeeded. Use an FQDN (`SERVICE.NAMESPACE.svc.cluster.local`) and check the printed `Address:` lines rather than relying on `nslookup`'s exit code alone (Task 6 demonstrates this).
- **Caching and TTL:** a default kubeadm CoreDNS `Corefile` configures `ttl 30` on the `kubernetes` plugin and sets `cache 30` with `disable success` and `disable denial` for the cluster domain ([kubeadm CoreDNS manifest, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/manifests.go)). <!-- exam-version-literal: example 1.37 --> CoreDNS therefore reflects EndpointSlice readiness changes within seconds, while downstream caches (such as a node-local DNS cache or an application resolver cache) can still hold old records for up to the 30-second TTL.
- **Vantage point matters:** run DNS tests from a Pod inside the cluster, because your laptop's resolver does not know `svc.cluster.local` or cluster search paths; inspect Kubernetes objects with `kubectl`, then test name resolution from an in-cluster Pod.

---

## Part 6: Service Topology and Topology Hints

### 6.1 Topology-Aware Routing and Hints

For each Pod endpoint, the EndpointSlice controller records `nodeName` and—when the node carries the `topology.kubernetes.io/zone` label—`zone` ([Topology information](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#topology)). When a Service requests locality preference, the controller populates `endpoints[].hints` with `forZones` (zone hints) and, for same-node preference, `forNodes` (node hints). kube-proxy reads those hints on each node to prefer nearby ready endpoints ([Traffic distribution control](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#traffic-distribution)).

```yaml
# Example shape of an EndpointSlice endpoint with zone and node hints
apiVersion: discovery.k8s.io/v1
kind: EndpointSlice
metadata:
  name: web-svc-abc12
  labels:
    kubernetes.io/service-name: web-svc
addressType: IPv4
endpoints:
- addresses:
  - 10.244.1.5
  conditions:
    ready: true
    serving: true
    terminating: false
  nodeName: worker-1
  zone: us-east-1a
  hints:
    forZones:
    - name: us-east-1a      # Clients in us-east-1a prefer this endpoint
    forNodes:
    - name: worker-1        # Added under trafficDistribution: PreferSameNode
```

The key word is **prefer**. Topology hints optimize latency and cross-zone network cost, while falling back to broader endpoints when local ones are missing; they are not a hard security boundary and do not replace NetworkPolicies.

### 6.2 `trafficDistribution` vs `service.kubernetes.io/topology-mode: Auto`

Kubernetes {{exam-version cka}} provides two mechanisms to request locality, and they behave differently ([Comparison with `service.kubernetes.io/topology-mode: Auto`](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#comparison-with-service-kubernetes-io-topology-mode-auto)):

1. **`spec.trafficDistribution` (preferred today):**
   - `PreferSameZone`: kube-proxy prefers ready endpoints in the client's zone, falling back to cluster-wide endpoints if the client's zone has no ready endpoint ([Traffic distribution control](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#traffic-distribution)).
   - `PreferSameNode`: kube-proxy prefers ready endpoints on the client's node, falling back to same-zone if all ready endpoints have zone hints and one matches the client's zone, and otherwise cluster-wide ([kube-proxy `topologyModeFromHints`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/topology.go)). <!-- exam-version-literal: example 1.37 --> Importantly, the controller writes `hints.forNodes` from `nodeName` **independently of `zone`**—so `PreferSameNode` populates node hints even on clusters whose nodes have no `topology.kubernetes.io/zone` label ([`trafficdist.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/trafficdist/trafficdist.go)). <!-- exam-version-literal: example 1.37 -->
   - When every ready endpoint in scope carries the relevant hints and at least one matches the client's node or zone, kube-proxy routes local traffic to those local endpoints without CPU-proportion safeguards (a single unhinted ready backend causes fallback to cluster-wide routing); preventing overload is your responsibility via Pod Topology Spread Constraints or zone-specific Deployments ([Considerations](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#considerations-for-using-traffic-distribution-control)).
2. **`service.kubernetes.io/topology-mode: Auto` (older Topology Aware Routing annotation):**
   - Allocates endpoints to zones in proportion to each zone's allocatable CPU on ready, non-control-plane nodes, working best with evenly distributed traffic and at least three endpoints per zone ([Topology Aware Routing](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/topology-aware-routing/#how-it-works)).
   - Includes safeguards: the controller sets no hints when there are fewer endpoints than zones, when balanced allocation cannot keep expected overload below threshold, or when an eligible, Ready non-control-plane node lacks `topology.kubernetes.io/zone` or allocatable CPU ([Safeguards](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/topology-aware-routing/#safeguards)).

```yaml
# Preferred mechanism: spec.trafficDistribution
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

```yaml
# Older mechanism: topology-mode annotation (takes precedence over trafficDistribution when set to Auto)
apiVersion: v1
kind: Service
metadata:
  name: web-svc
  annotations:
    service.kubernetes.io/topology-mode: Auto
spec:
  selector:
    app: web
  ports:
  - port: 80
```

Three precedence rules keep the mechanisms predictable ([Interaction with Traffic Policies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#interaction-with-traffic-policies), [Constraints](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/topology-aware-routing/#constraints)):

- If `service.kubernetes.io/topology-mode: Auto` is set, it takes precedence over `spec.trafficDistribution`.
- If `internalTrafficPolicy` or `externalTrafficPolicy` is `Local`, that node-local routing policy takes precedence over `spec.trafficDistribution` for the matching traffic direction (internal or external).
- Hints from `topology-mode: Auto` are not used when `internalTrafficPolicy: Local` is set on the Service.

> **Feature-state snapshot — Kubernetes 1.37 ([Feature gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/), [Feature gates (removed)](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates-removed/)).** <!-- exam-version-literal: example 1.37 -->

| Mechanism | State on Kubernetes {{exam-version cka}} | Notes |
| --- | --- | --- |
| `trafficDistribution: PreferSameZone` and `PreferSameNode` | GA (General Availability, stable) since 1.35 (`PreferSameTrafficDistribution`, locked on) <!-- exam-version-literal: historical 1.35 --> | `ServiceTrafficDistribution` has been GA since 1.33 <!-- exam-version-literal: historical 1.33 --> |
| `trafficDistribution: PreferClose` | Deprecated alias for `PreferSameZone` since 1.35 <!-- exam-version-literal: historical 1.35 --> | Still accepted; docs mark it deprecated in favor of `PreferSameZone` |
| `service.kubernetes.io/topology-mode: Auto` | GA (`TopologyAwareHints` GA in 1.33, gate removed after 1.35) <!-- exam-version-literal: historical 1.33 1.35 --> | Docs note it may be deprecated in favor of `trafficDistribution` |
| `v1` Endpoints API and EndpointSlice mirroring | Deprecated since 1.33, still served <!-- exam-version-literal: historical 1.33 --> | API server emits a deprecation warning on every `v1` Endpoints request |

Lesson advice. Choose `PreferSameZone` or `PreferSameNode` when you have enough healthy endpoints per zone or node and cross-zone traffic has measurable cost or latency. Stick with ordinary cluster-wide routing when replicas are sparse or unevenly placed, so locality hints do not concentrate traffic onto a single overloaded Pod.

---

## Patterns & Anti-Patterns

### Patterns

- **Use selector-based Services for normal Pod workloads:** let the EndpointSlice controller reconcile labels, Pod IPs, and readiness automatically. Lesson advice. Keep Service selectors stable and narrow rather than tying them to release-specific labels.
- **Inspect EndpointSlices first during incidents:** EndpointSlices show `ready`, `serving`, `terminating`, address family, ports, node, zone, and hints—the exact data kube-proxy and CoreDNS read.
- **Use headless Services only when backend identity matters:** StatefulSets, peer discovery, and client-side load balancers need direct Pod A/AAAA records and are built to handle multiple answers.
- **Document ownership on manual EndpointSlices:** pair every selectorless Service with a clear `endpointslice.kubernetes.io/managed-by` value and a runbook or automation that owns IP updates and failovers.

### Anti-Patterns

- **Treating `Running` Pods as routable backends:** `Running` means containers started, not that readiness passed. Always inspect Pod `Ready` status and EndpointSlice conditions.
- **Building new automation on the deprecated `v1` Endpoints API:** its controller truncates selector Services above 1,000 endpoints, it cannot represent dual-stack Services or terminating state, and it is not created automatically for Services backed by manual EndpointSlices.
- **Using a headless Service for simple stateless clients:** clients that cache one DNS lookup or fail to retry across returned IPs behave worse than behind a regular `ClusterIP`.
- **Omitting `conditions` on a held-back manual endpoint:** omitted `ready` and `serving` default to `true`, so an endpoint without `ready: false` receives live traffic.

---

## Decision Framework

Lesson advice. Use the same four-step checklist when designing a Service or debugging a broken one:

1. **Identify the backend source and Service type:**
   - Pods in the same namespace → selector-based Service (controller creates EndpointSlices).
   - External backend with a stable DNS hostname (and compatible HTTP/TLS hostname handling) → `type: ExternalName` (CoreDNS CNAME, no EndpointSlices).
   - External backend with stable IPs (or cross-cluster/migration target) → selectorless Service + manual `EndpointSlice` with `managed-by`.
2. **Choose VIP vs direct addressing:**
   - Interchangeable replicas → regular `ClusterIP` (kube-proxy load balances).
   - Individual Pod identity required (StatefulSet, quorum, custom client balancing) → headless (`clusterIP: None`) with a matching selector (and `publishNotReadyAddresses: true` only when unready peers must discover each other).
3. **Choose routing locality:**
   - Sparse replicas or low cross-zone cost → default cluster-wide routing.
   - Predictable same-zone or same-node preference with well-spread Pods → `spec.trafficDistribution: PreferSameZone` or `PreferSameNode`.
   - Node-local Service routing for the applicable traffic direction (drops traffic when no local endpoint exists in that scope; not a security boundary—in iptables mode, Pod- or node-originated traffic to an external Service address can still take the cluster-wide path under `externalTrafficPolicy: Local`, and direct Pod traffic is unaffected; use `NetworkPolicy` for isolation) → `internalTrafficPolicy: Local` or `externalTrafficPolicy: Local`.
4. **Trace the chain during an outage:** check `spec.type` and `spec.selector` → list EndpointSlices by `kubernetes.io/service-name` → match Pod labels and Pod IPs → inspect EndpointSlice conditions (`ready`, `serving`, `terminating`) and ports → inspect Pod probe events.

---

## Did You Know?

- **EndpointSlices reached GA in Kubernetes v1.21, and `v1` Endpoints was deprecated in v1.33:** kube-proxy ([EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#endpointslice-resource)) and CoreDNS ([CoreDNS kubernetes plugin](https://coredns.io/plugins/kubernetes/)) read EndpointSlices, while the legacy object stays only for compatibility ([Endpoints (deprecated)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints)). <!-- exam-version-literal: historical 1.21 1.33 -->
- **The Endpoints controller truncates selector Services above 1,000 addresses:** it stores at most 1,000 endpoints and sets `endpoints.kubernetes.io/over-capacity: truncated`, warning legacy readers that they see only part of the fleet ([Over-capacity endpoints](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#over-capacity-endpoints)).
- **Controller-made EndpointSlices hold up to 100 endpoints by default:** each endpoint carries exactly one address, and the controller prefers creating a new slice over modifying multiple partially full slices to minimize cluster-wide watch updates ([Distribution of EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#distribution-of-endpointslices)).
- **A selector-based Service with no eligible endpoints gets one placeholder slice per configured IP family:** single-stack Services get one `<unset>` slice; dual-stack Services get two (`IPv4` and `IPv6`) ([EndpointSlice reconciler, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/reconciler.go)). <!-- exam-version-literal: example 1.37 -->
- **EndpointSlice conditions distinguish readiness from termination:** `ready`, `serving`, and `terminating` let kube-proxy fall back safely to `serving && terminating` backends when zero ready endpoints remain ([Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)).

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
| --- | --- | --- |
| **Treating an `ExternalName` Service as missing endpoints** | `ExternalName` Services ignore any selector and do not use EndpointSlices for DNS or routing. | Check `spec.type` first (`kubectl get svc SERVICE_NAME -o jsonpath='{.spec.type}{"\n"}'`); test DNS CNAME resolution instead of creating slices. |
| **Manual slice not linked to the Service** | Missing or misspelled `kubernetes.io/service-name` label on the EndpointSlice. | Set `kubernetes.io/service-name` to the exact Service name and verify with `kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME`. |
| **Port name or protocol mismatch on manual slices** | The EndpointSlice port `name` or `protocol` differs from the Service port (`protocol` defaults to `TCP`). | Match both `ports[].name` and `ports[].protocol` on both objects, and set the EndpointSlice `port` to the backend's actual listening port. |
| **Selector typo** | A Deployment's Pod labels changed while the Service selector stayed on the old labels. | Compare `kubectl get svc SERVICE_NAME -o jsonpath='{.spec.selector}{"\n"}'` with `kubectl get pods --show-labels`, then align them intentionally. |
| **Trusting a populated `ENDPOINTS` column in `get endpointslices`** | The table lists ready and not-ready addresses together. | Inspect `Ready` with `kubectl describe endpointslices -l kubernetes.io/service-name=SERVICE_NAME`, or all three conditions (`ready`, `serving`, `terminating`) with `-o yaml` or JSONPath. |
| **Omitting `conditions` on a held-back manual endpoint** | Assuming omitted `ready` means `false`. | Omitted `ready` and `serving` count as `true`. Set `ready: false` explicitly (and `serving: false` too if `terminating: true` is set). |
| **Diagnosing from `kubectl get endpoints` alone** | Legacy runbooks hide truncation, terminating state, and Services backed by manual EndpointSlices. | Use `kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME` as the primary view. |
| **Using `ExternalName` or a manual slice for HTTPS without checking TLS SNI** | The client sends the Kubernetes Service name in TLS SNI and HTTP `Host:`. | Verify the external server accepts that hostname/certificate, or connect to the provider hostname directly or through a Layer 7 (HTTP/HTTPS) proxy. |
| **Forgetting `selector` on a StatefulSet's headless Service** | Setting `clusterIP: None` and `serviceName` without a Service selector yields no controller-managed EndpointSlices. | Add a `selector` matching the StatefulSet's Pod labels so EndpointSlices and per-Pod DNS records are generated automatically. |

---

## Quiz

<details>
<summary>1. After a deployment update, <code>kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME</code> shows <code>&lt;unset&gt;</code> endpoints, even though 3 Pods are <code>Running</code>. What is your debugging sequence?</summary>

An empty placeholder slice (`<unset>`) means no Pod with an IP matched the Service selector in that namespace—not-ready Pods that matched would still be listed with `ready: false`. Check the Service type and selector (`kubectl get svc SERVICE_NAME -o jsonpath='{.spec.type}{"|"}{.spec.selector}{"\n"}'`), then compare that selector against the actual Pod labels in the same namespace (`kubectl get pods --show-labels`). Also confirm the Pods have IPs (`kubectl get pods -o wide`). Once addresses appear in the slice, verify their conditions (`ready: true`) and confirm the resolved port matches what the container listens on.

</details>

<details>
<summary>2. A PostgreSQL database runs on a VM at <code>192.0.2.50:5432</code> outside the cluster. How do you expose it to Pods as <code>external-db.default.svc.cluster.local:5432</code>, and what happens if the VM IP changes?</summary>

Create a `ClusterIP` Service named `external-db` in `default` **without** `spec.selector` and with a named port (`name: postgres`, `port: 5432`, `targetPort: 5432`). Then create an `EndpointSlice` (`discovery.k8s.io/v1`) in `default` labelled `kubernetes.io/service-name: external-db` and `endpointslice.kubernetes.io/managed-by: staff` (or your automation name), with `addressType: IPv4`, port `name: postgres` on TCP `5432`, and endpoint address `192.0.2.50` with `conditions.ready: true`. If the VM IP changes, Kubernetes does not update the slice automatically because there is no Pod selector; the owner named in `managed-by` must update the EndpointSlice via automation or a runbook and verify client connectivity.

</details>

<details>
<summary>3. <code>kubectl describe endpointslices -l kubernetes.io/service-name=SERVICE_NAME</code> shows one of three endpoints with <code>Ready: false</code>. A colleague suggests deleting the Pod to fix it. Is that the right first move?</summary>

No. Deleting the Pod may create a replacement that fails the exact same way while destroying diagnostic evidence. Because `kubectl describe endpointslices` prints only `Ready: false`, check the EndpointSlice YAML/JSONPath (`ready`, `serving`, `terminating`) and the Pod's `Ready` condition and deletion timestamp first (`kubectl describe pod POD_NAME`): `Ready: false` can mean a terminating Pod (`terminating: true`), a failing readiness probe (`serving: false`), a readiness gate, or a container still starting. Inspect probe events, container logs, and upstream dependencies before acting.

</details>

<details>
<summary>4. A Service has 3,000 Pods. An older monitoring tool reports only 1,000 backends and the legacy <code>Endpoints</code> object has annotation <code>endpoints.kubernetes.io/over-capacity: truncated</code>, while kube-proxy routes to all 3,000 Pods. Why?</summary>

The Endpoints controller stores at most 1,000 addresses in the deprecated `v1` `Endpoints` object and marks it `endpoints.kubernetes.io/over-capacity: truncated`. kube-proxy reads EndpointSlices, which distribute all 3,000 endpoints across slices (up to 100 per slice by default), so normal cluster routing is unaffected. Fix the monitoring tool to list all EndpointSlices matching `kubernetes.io/service-name`, aggregate them, and deduplicate identical endpoints per Service port and protocol (by backend IP and target port).

</details>

<details>
<summary>5. You deploy a Kafka StatefulSet where each broker must be addressable individually as <code>kafka-0</code>, <code>kafka-1</code>, and <code>kafka-2</code>. How do you configure the Service so DNS publishes per-Pod records?</summary>

Create a headless Service (`spec.clusterIP: None`) **with a `spec.selector` matching the Kafka Pods' labels**, and set `spec.serviceName` on the StatefulSet to that Service's name. The StatefulSet gives each Pod its ordinal hostname and sets `subdomain` to the headless Service name; the Service selector causes the EndpointSlice controller to create slices containing each Pod's IP and `hostname`; CoreDNS then serves `kafka-0.<service>.<namespace>.svc.cluster.local` for each ready broker. If brokers must discover each other before becoming Ready, also set `spec.publishNotReadyAddresses: true` on the headless Service. Without a selector (and without manual EndpointSlices), DNS publishes no Pod records for that Service.

</details>

<details>
<summary>6. You review a manual EndpointSlice for an external standby backend. One endpoint has no <code>conditions</code> block at all, and another has <code>ready: false</code> and <code>terminating: true</code> with no <code>serving</code> field. Will kube-proxy keep new traffic away from both?</summary>

No—neither one is safely excluded. In the EndpointSlice API and kube-proxy, omitted `ready` defaults to `true`, omitted `serving` defaults to `true`, and omitted `terminating` defaults to `false`. The endpoint with no `conditions` block is treated as `ready: true` and eligible for normal traffic once kube-proxy syncs the slice. The endpoint with `ready: false` and `terminating: true` (and omitted `serving`) is treated as `serving: true` and `terminating: true`, so kube-proxy can still route new connections to it via the terminating fallback whenever zero `ready` endpoints exist in that scope. To hold a manual endpoint back completely, set `ready: false` explicitly—and if `terminating: true` is present, set `serving: false` as well.

</details>

<details>
<summary>7. During a traffic spike, a Service scales to 1,200 Pods. A legacy ingress controller sends zero traffic to 200 of the Pods while in-cluster clients reach all 1,200. The <code>Endpoints</code> object shows <code>endpoints.kubernetes.io/over-capacity: truncated</code>. What is the root cause and fix?</summary>

The legacy ingress controller reads the deprecated `v1` `Endpoints` API, which the Endpoints controller truncated at 1,000 addresses. In-cluster clients route through kube-proxy, which reads EndpointSlices and sees all 1,200 Pods. The fix is to configure or upgrade the ingress controller to read EndpointSlices rather than adding replicas or splitting the Service.

</details>

<details>
<summary>8. During an aggressive rolling update, every Pod behind a Service is terminating (<code>ready: false</code>, <code>serving: true</code>, <code>terminating: true</code>), yet kube-proxy continues sending new connections to them. Is that a bug?</summary>

No—it is intended fallback behavior. kube-proxy normally ignores terminating endpoints, but when zero `ready` endpoints remain for a Service port and IP family (across the cluster under `Cluster` policy, or on the receiving node under `Local` policy), kube-proxy falls back to endpoints that are both `serving: true` and `terminating: true` so traffic is not dropped while replacements start. Still-starting replacement Pods (`ready: false`, `serving: false`, `terminating: false`) do not block the fallback. Lesson advice. Fix the rollout strategy (for example `maxUnavailable` and readiness timing) so healthy replacement Pods become Ready before old Pods terminate.

</details>

---

## Hands-On Exercise

Build the full Service-to-endpoint chain inside a disposable Kubernetes {{exam-version cka}} kind cluster and verify every behavior from this module: readiness isolation, `publishNotReadyAddresses`, empty placeholder slice diagnosis, manual EndpointSlices, legacy Endpoints mirroring, headless DNS, `trafficDistribution: PreferSameNode` without zone labels, and modeling an external primary/standby database.

Each task gives a **Goal**, a collapsible **Hint**, a collapsible **Solution**, and an open **Check** block. Try solving each task on your own before opening the Solution, then run the **Check** block and compare what it shows against the expected output.

### Setup

This exercise creates a per-session [kind](https://kind.sigs.k8s.io/) cluster on your active Docker daemon, kept separate from your existing kubeconfig and clusters. For strict host-network isolation, run inside a disposable VM or Docker daemon: kind creates or reuses a shared `kind` Docker bridge network whose subnet can conflict with host or VPN routes and removes duplicate unused Docker networks named `kind` ([kind Docker network provider, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/providers/docker/network.go)). You need **Docker** (with a running daemon), **kind `v0.33.0` or newer**, and **`kubectl` 1.36–1.38** (within one minor version of the Kubernetes 1.37 node image, per the [kubectl version skew policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)). <!-- exam-version-literal: example 1.36 1.37 1.38 --> Use one Bash session for the whole exercise.

Before creating any directory or setting lab variables, Setup verifies that this shell does not already record a lab cluster, checks that `kubectl`, `docker`, `kind`, and required core utilities (including `find`) are installed, validates the `kubectl` client minor version (1.36–1.38) with `KUBERC=off` so personal [kuberc](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/) defaults or aliases cannot interfere, checks that `kind` is `v0.33.0` or newer, and confirms Docker answers with a daemon ID. <!-- exam-version-literal: example 1.36 1.38 --> Only after every pre-flight check passes does Setup create a disposable private directory under `/tmp` with `mktemp -d` (do not save personal files inside `$EPLAB_DIR` or its `$EPLAB_DIR/cache` subdirectory), derive a per-run cluster name from that directory's random suffix, record the Docker daemon ID in `$EPLAB_DIR/docker-id`, and create the cluster using the pinned `kindest/node:v1.37.0` digest from the [kind `v0.33.0` release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) (also in `docs/pins/kubernetes.yaml`). Setup records `EPLAB_CREATED=$EPLAB_CLUSTER` only **after** `kind create cluster` succeeds (unlocking Cleanup), waits until all nodes are `Ready` and CoreDNS is `Available`, creates the `endpoints-lab` namespace, confirms `Server Version: v1.37.0`, and **only then** sets `EPLAB_READY=true` (unlocking `eplab` for Tasks 1–8).

Setup defines seven helpers:

- `eplab`: runs `KUBERC=off command kubectl` with `--request-timeout=10s` strictly against this run's kubeconfig, context `kind-$EPLAB_CLUSTER`, private cache directory, and namespace `endpoints-lab`. It refuses to run unless `EPLAB_READY`, `EPLAB_DIR`, and `EPLAB_CLUSTER` are set.
- `eplab_wait <expected> <cmd...>`: polls every 2 seconds (up to 30 tries) until `<cmd...>` exits `0` and matches `<expected>` exactly, then prints the output.
- `eplab_sorted <eplab args...>`: runs `eplab`, splits whitespace-separated values onto lines, sorts them, and joins them with single spaces, failing closed if `eplab` exits non-zero.
- `eplab_http <service> [refused]`: polls `http://<service>` from Pod `client` (up to 15 tries, 1 second apart) and prints `<title>Welcome to nginx!</title>` (or, with `refused`, waits for a `Connection refused` error and prints it).
- `eplab_dns <service>`: queries BusyBox `nslookup` for `<service>.endpoints-lab.svc.cluster.local` from Pod `client` (ignoring BusyBox's non-zero exit on missing IPv6 records while still failing closed on empty output) and prints the count of `Address: 10.244.*` Pod records.
- `eplab_must_fail <expected text> <cmd...>`: passes only when `<cmd...>` exits non-zero **and** its output contains `<expected text>`.
- `eplab_reset_failed_setup`: removes an incomplete run directory (`kubeconfig`, `kubeconfig.lock`, `docker-id`) and unsets lab variables if Setup failed **before** `EPLAB_CREATED` was set, refusing to run if a cluster was created.

```bash
eplab() {
  : "${EPLAB_READY:?run the Setup block first}"
  KUBERC=off command kubectl --request-timeout=10s \
    --kubeconfig "${EPLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "${EPLAB_DIR:?run the Setup block first}/cache" \
    --context "kind-${EPLAB_CLUSTER:?run the Setup block first}" \
    --namespace endpoints-lab "$@"
}
eplab_wait() {  # usage: eplab_wait <expected output> <command...>
  local want=$1 out="" rc=1 attempt
  shift
  for attempt in {1..30}; do
    rc=0
    out=$("$@" 2>/dev/null) || rc=$?
    if [[ $rc -eq 0 && $out == "$want" ]]; then
      printf '%s\n' "$out"
      return 0
    fi
    (( attempt < 30 )) && sleep 2
  done
  echo "Timed out waiting for '$want' (last exit $rc, last output '$out'): $*" >&2
  return 1
}
eplab_sorted() {  # usage: eplab_sorted <eplab arguments>; prints sorted space-joined tokens
  local out
  out=$(eplab "$@") || return 1
  [[ -n $out ]] || return 0
  tr ' ' '\n' <<<"$out" | sort | paste -sd ' ' -
}
eplab_http() {  # usage: eplab_http <service> [refused]
  local attempt out mode=${2:-ok}
  for attempt in {1..15}; do
    if out=$(eplab exec client -- wget -qO- -T 2 "http://$1" 2>&1); then
      if [[ $mode == ok && $out == *'<title>Welcome to nginx!</title>'* ]]; then
        printf '%s\n' '<title>Welcome to nginx!</title>'
        return 0
      fi
    elif [[ $mode == refused && $out == *'Connection refused'* ]]; then
      printf '%s\n' "$out"
      return 0
    fi
    sleep 1
  done
  printf 'Timed out waiting for http://%s (%s); last response:\n%s\n' "$1" "$mode" "$out" >&2
  return 1
}
eplab_dns() {  # usage: eplab_dns <service>; prints how many Pod addresses DNS returns
  local out count
  out=$(eplab exec client -- nslookup "$1.endpoints-lab.svc.cluster.local" 2>/dev/null || true)
  [[ -n $out ]] || return 1
  count=$(grep -c '^Address: 10\.244\.' <<<"$out" || true)
  printf '%s\n' "$count"
}
eplab_must_fail() {  # usage: eplab_must_fail '<text the error must contain>' <command...>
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
eplab_reset_failed_setup() {
  local kept_id="" extra
  if [[ -n ${EPLAB_CREATED:-} ]]; then
    echo "This shell already records created cluster '$EPLAB_CREATED'; run the Cleanup block instead." >&2
    return 1
  fi
  if [[ ! ${EPLAB_DIR:-} =~ ^/tmp/cka-eplab\.[[:alnum:]]{8}$ || ! -d ${EPLAB_DIR:-} ]]; then
    echo "No incomplete Setup directory recorded in EPLAB_DIR; nothing removed." >&2
    return 1
  fi
  if ! : "${EPLAB_DIR:?run the Setup block first}" || ! kept_id=$(<"$EPLAB_DIR/docker-id") || [[ -z $kept_id || $kept_id != "${EPLAB_DOCKER_ID:-}" ]]; then
    echo "The daemon record $EPLAB_DIR/docker-id is missing or differs from EPLAB_DOCKER_ID; inspect $EPLAB_DIR before removing it." >&2
    return 1
  fi
  rm -f -- "${EPLAB_DIR:?run the Setup block first}/kubeconfig" "${EPLAB_DIR:?run the Setup block first}/kubeconfig.lock" &&
    if ! extra=$(find "${EPLAB_DIR:?run the Setup block first}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
      echo "$EPLAB_DIR holds unexpected files (${extra:-unreadable}); move them out and retry." >&2; return 1
    fi &&
    : "${EPLAB_DIR:?run the Setup block first}" && rm -f -- "$EPLAB_DIR/docker-id" &&
    rmdir -- "${EPLAB_DIR:?run the Setup block first}" || { : "${EPLAB_DIR:?run the Setup block first}" && printf '%s\n' "$kept_id" > "$EPLAB_DIR/docker-id"; echo "Could not remove $EPLAB_DIR; kept its files so you can inspect them." >&2; return 1; }
  unset EPLAB_DIR EPLAB_CLUSTER EPLAB_DOCKER_ID EPLAB_CREATED EPLAB_READY
  echo "Cleared incomplete Setup state; you can run Setup again."
}
eplab_setup() {
  local minor tool kind_maj="" kind_min=""
  if [[ -n ${EPLAB_CREATED:-} || -n ${EPLAB_DIR:-} ]]; then
    echo "This shell already records lab cluster '${EPLAB_CLUSTER:-unknown}'; run the Cleanup block below before retrying Setup (or follow the failed-Setup recovery steps)." >&2
    return 1
  fi
  for tool in kubectl docker kind mktemp find grep sed tr wc sort paste; do
    if ! command -v "$tool" >/dev/null 2>&1; then
      echo "Missing required tool '$tool'; install it and run Setup again." >&2
      return 1
    fi
  done
  minor=$(KUBERC=off command kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
  if [[ -z $minor || $minor -lt 36 || $minor -gt 38 ]]; then
    echo "kubectl client minor '${minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2
    return 1
  fi
  read -r kind_maj kind_min < <(kind version 2>/dev/null | sed -n 's/^kind v\([0-9][0-9]*\)\.\([0-9][0-9]*\)\..*/\1 \2/p')
  if [[ -z $kind_maj || ( $kind_maj -eq 0 && $kind_min -lt 33 ) ]]; then
    echo "kind v0.33.0 or newer is required; upgrade kind and run Setup again." >&2
    return 1
  fi
  if ! docker info >/dev/null 2>&1; then
    echo 'This lab needs a running Docker daemon; start it first.' >&2
    return 1
  fi
  if ! EPLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $EPLAB_DOCKER_ID ]]; then
    echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
    unset EPLAB_DOCKER_ID
    return 1
  fi
  EPLAB_DIR=$(mktemp -d /tmp/cka-eplab.XXXXXXXX) &&
    EPLAB_CLUSTER=cka-eplab-$(printf %s "${EPLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    { : "${EPLAB_DIR:?run the Setup block first}" && printf '%s\n' "$EPLAB_DOCKER_ID" > "$EPLAB_DIR/docker-id" || { : "${EPLAB_DIR:?run the Setup block first}" && rm -f -- "$EPLAB_DIR/docker-id" && rmdir -- "${EPLAB_DIR:?run the Setup block first}" || { : "${EPLAB_DIR:?run the Setup block first}" && printf '%s\n' "$EPLAB_DOCKER_ID" > "$EPLAB_DIR/docker-id"; }; unset EPLAB_DIR EPLAB_CLUSTER EPLAB_DOCKER_ID; return 1; }; } &&
    printf 'EPLAB_DIR=%s\nEPLAB_CLUSTER=%s\nEPLAB_DOCKER_ID=%s\n' "$EPLAB_DIR" "$EPLAB_CLUSTER" "$EPLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "${EPLAB_CLUSTER:?run the Setup block first}" --kubeconfig "${EPLAB_DIR:?run the Setup block first}/kubeconfig" --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    EPLAB_CREATED=$EPLAB_CLUSTER &&
    KUBERC=off command kubectl --request-timeout=10s --kubeconfig "${EPLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${EPLAB_DIR:?run the Setup block first}/cache" --context "kind-${EPLAB_CLUSTER:?run the Setup block first}" wait --for=condition=Ready nodes --all --timeout=120s &&
    KUBERC=off command kubectl --request-timeout=10s --kubeconfig "${EPLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${EPLAB_DIR:?run the Setup block first}/cache" --context "kind-${EPLAB_CLUSTER:?run the Setup block first}" -n kube-system wait --for=condition=Available deployment/coredns --timeout=120s &&
    KUBERC=off command kubectl --request-timeout=10s --kubeconfig "${EPLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${EPLAB_DIR:?run the Setup block first}/cache" --context "kind-${EPLAB_CLUSTER:?run the Setup block first}" create namespace endpoints-lab &&
    KUBERC=off command kubectl --request-timeout=10s --kubeconfig "${EPLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${EPLAB_DIR:?run the Setup block first}/cache" --context "kind-${EPLAB_CLUSTER:?run the Setup block first}" version | grep -Fx 'Server Version: v1.37.0' &&
    EPLAB_READY=true &&
    echo "Setup ready: cluster $EPLAB_CLUSTER in namespace endpoints-lab"
}
eplab_setup
```

Continue only when Setup prints `Setup ready: cluster cka-eplab-<suffix> in namespace endpoints-lab`. Recovery for each failure mode:

- **Pre-flight refusal** (missing tool, unsupported `kubectl` minor, `kind` older than `v0.33.0`, stopped Docker daemon): Setup created no folder and set no variables. Fix the reported issue and re-run Setup.
- **Cluster created, later readiness/namespace step failed** (`EPLAB_CREATED` is set, `EPLAB_READY` unset): the cluster belongs to this run; run the **Cleanup** block below, then re-run Setup.
- **`kind create cluster` failed because nodes already exist for that name:** that cluster is not this run's—do not delete it. Run `eplab_reset_failed_setup` to clear the empty directory and variables, then re-run Setup for a new random name.
- **Any other `kind create cluster` failure:** confirm `docker info --format '{{.ID}}'` still prints `$EPLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters`. If `kind get clusters` itself fails (for example because Docker stopped), keep `$EPLAB_DIR` and retry once Docker answers. If `$EPLAB_CLUSTER` is listed, do **not** assume ownership from the name alone—inspect its containers with `docker ps -a --filter "label=io.x-k8s.kind.cluster=$EPLAB_CLUSTER"` and check their creation time and image. Only if those containers were created by this run, set `EPLAB_CREATED=$EPLAB_CLUSTER` and run the **Cleanup** block; if they predate this run or `$EPLAB_CLUSTER` is absent, run `eplab_reset_failed_setup`, then re-run Setup.

### Task 1: Build the Chain and Read Both Views

**Goal:** In namespace `endpoints-lab` (using `eplab`), create:

1. Deployment `web` with `3` replicas using `nginx:1.30`, Pod label `app=web`, container port `80`, and an `exec` readiness probe running `["sh", "-c", "test ! -e /tmp/drain"]` with `periodSeconds: 2` and `failureThreshold: 1`.
2. Pod `client` using `busybox:1.36` with `restartPolicy: Never` running `sleep 86400`.
3. ClusterIP Service `web` selecting `app=web` on TCP port `80` targeting port `80`.

<details>
<summary>Hint</summary>

Apply a multi-document manifest (Deployment `web`, Pod `client`, and Service `web`) with `eplab apply -f -` so the command is safely rerunnable if a wait times out, then wait for `deployment/web` (`Available`) and `pod/client` (`Ready`).

</details>

<details>
<summary>Solution</summary>

```bash
eplab apply -f - <<'EOF' &&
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
        ports:
        - containerPort: 80
        readinessProbe:
          exec:
            command: ["sh", "-c", "test ! -e /tmp/drain"]
          periodSeconds: 2
          failureThreshold: 1
---
apiVersion: v1
kind: Pod
metadata:
  name: client
spec:
  restartPolicy: Never
  containers:
  - name: client
    image: busybox:1.36
    command: ["sleep", "86400"]
---
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector:
    app: web
  ports:
  - port: 80
    targetPort: 80
EOF
  eplab wait --for=condition=Available deployment/web --timeout=120s &&
  eplab wait --for=condition=Ready pod/client --timeout=120s
```

</details>

If `eplab wait` times out before the Pods become ready, run `eplab get pods` and `eplab describe pod POD_NAME` before continuing; an image pull error is a registry or network environment problem, not part of this exercise. Once resolved, you can re-run the Solution block safely.

**Check:** Verify HTTP reachability, inspect `deploy/web` (including probe command, `periodSeconds`, and `failureThreshold`) and `svc/web`, read the EndpointSlice conditions, and wait for the separate legacy `Endpoints` controller before viewing `endpoints/web`:

```bash
eplab_http web &&
  eplab get deploy/web svc/web -o custom-columns='KIND:.kind,NAME:.metadata.name,REPLICAS:.spec.replicas,IMAGE:.spec.template.spec.containers[0].image,PROBE:.spec.template.spec.containers[0].readinessProbe.exec.command[*],PERIOD:.spec.template.spec.containers[0].readinessProbe.periodSeconds,FAIL:.spec.template.spec.containers[0].readinessProbe.failureThreshold,TYPE:.spec.type,PORT:.spec.ports[0].port,TARGET:.spec.ports[0].targetPort' &&
  eplab get endpointslices -l kubernetes.io/service-name=web -o jsonpath='{range .items[*]}{.metadata.labels.endpointslice\.kubernetes\.io/managed-by} {.addressType} port={.ports[*].port}{"\n"}{range .endpoints[*]}{.targetRef.name} ready={.conditions.ready} serving={.conditions.serving} terminating={.conditions.terminating} zone={.zone}{"\n"}{end}{end}' &&
  eplab_wait 111 eplab get endpoints web -o jsonpath='{range .subsets[*].addresses[*]}1{end}' >/dev/null &&
  eplab get endpoints web
```

Expected output: `<title>Welcome to nginx!</title>`, then `Deployment web` with `REPLICAS 3`, `IMAGE nginx:1.30`, `PROBE sh,-c,test ! -e /tmp/drain`, `PERIOD 2`, and `FAIL 1` alongside `Service web` with `TYPE ClusterIP`, `PORT 80`, `TARGET 80`, then `endpointslice-controller.k8s.io IPv4 port=80` with three `web-...` lines showing `ready=true serving=true terminating=false zone=`, and finally `Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice` above the `web` table listing three `<ip>:80` addresses. A wrong answer shows `PROBE <none>` or wrong `PERIOD`/`FAIL` values, a mismatched `TARGET` port or failing `eplab_http`, fewer than three `ready=true` endpoints, or a `NotFound` error.

Notice `zone=` is empty on each endpoint because the kind node has no `topology.kubernetes.io/zone` label. That prevents **zone** hints (`forZones` and `topology-mode: Auto`), whereas Task 7 will show that **node** hints (`forNodes` under `trafficDistribution: PreferSameNode`) still populate from `nodeName`.

### Task 2: Isolate One Pod With Readiness, Test `publishNotReadyAddresses`, and Restore

#### Task 2A: Drain one Pod via its readiness probe

**Goal:** Pick one `web` Pod and create `/tmp/drain` inside its container so its readiness probe fails while the container stays `Running` with `0` restarts.

<details>
<summary>Hint</summary>

Find one Pod name with `eplab get pods -l app=web -o jsonpath='{.items[0].metadata.name}'` and create the drain marker inside that container with `eplab exec POD_NAME -- touch /tmp/drain`.

</details>

<details>
<summary>Solution</summary>

```bash
eplab_pod=$(eplab get pods -l app=web -o jsonpath='{.items[0].metadata.name}') &&
  [[ -n $eplab_pod ]] &&
  echo "Draining pod: $eplab_pod" &&
  eplab exec "${eplab_pod:?pick a web Pod first}" -- touch /tmp/drain
```

</details>

**Check:** Wait for both the EndpointSlice controller (`false true true`) and the independent legacy `Endpoints` controller (2 ready, 1 not ready), then inspect the Pods, EndpointSlice conditions, and legacy `Endpoints` object:

```bash
eplab_wait 'false true true' eplab_sorted get endpointslices -l kubernetes.io/service-name=web -o jsonpath='{.items[*].endpoints[*].conditions.ready}' &&
  eplab_wait '11/1' eplab get endpoints web -o jsonpath='{range .subsets[*].addresses[*]}1{end}/{range .subsets[*].notReadyAddresses[*]}1{end}' >/dev/null &&
  eplab get pods -l app=web &&
  eplab get endpointslices -l kubernetes.io/service-name=web -o jsonpath='{range .items[*].endpoints[*]}{.targetRef.name} ready={.conditions.ready} serving={.conditions.serving} terminating={.conditions.terminating}{"\n"}{end}' &&
  eplab describe endpoints web
```

Expected output: `false true true`, then three `Running` Pods with `0` restarts (one at `0/1` READY and two at `1/1`), three EndpointSlice lines (one `ready=false serving=false terminating=false`, two `ready=true serving=true terminating=false`), and `describe endpoints web` showing two IPs under `Addresses:` and one IP under `NotReadyAddresses:`. A wrong answer times out on `eplab_wait` because all three endpoints stay `true`, or shows fewer than three Pods instead of one `0/1 Running` Pod.

#### Task 2B: Override readiness with `publishNotReadyAddresses: true`

**Goal:** Patch Service `web` so `spec.publishNotReadyAddresses` is `true`, and observe how `ready` diverges from `serving` on the drained Pod.

<details>
<summary>Hint</summary>

Use `eplab patch service web --type=merge -p '{"spec":{"publishNotReadyAddresses":true}}'`.

</details>

<details>
<summary>Solution</summary>

```bash
eplab patch service web --type=merge -p '{"spec":{"publishNotReadyAddresses":true}}'
```

</details>

**Check:** Wait for all three endpoints to report `ready=true`, then inspect `publishNotReadyAddresses` and both conditions:

```bash
eplab_wait 'true true true' eplab get endpointslices -l kubernetes.io/service-name=web -o jsonpath='{.items[*].endpoints[*].conditions.ready}' &&
  eplab get svc web -o jsonpath='publishNotReadyAddresses={.spec.publishNotReadyAddresses}{"\n"}' &&
  eplab get endpointslices -l kubernetes.io/service-name=web -o jsonpath='{range .items[*].endpoints[*]}{.targetRef.name} ready={.conditions.ready} serving={.conditions.serving}{"\n"}{end}'
```

Expected output: `true true true`, `publishNotReadyAddresses=true`, and three endpoint lines where all three show `ready=true` while the drained Pod still shows `serving=false`. A wrong answer leaves `publishNotReadyAddresses=` blank (so `eplab_wait` times out on `false true true`), or shows `serving=true` on all three Pods if `/tmp/drain` was removed early.

#### Task 2C: Restore `publishNotReadyAddresses: false` and remove `/tmp/drain`

**Goal:** Set `spec.publishNotReadyAddresses` back to `false` on Service `web`, remove `/tmp/drain` from the drained Pod, and verify all three endpoints return to `ready=true` and `serving=true`.

<details>
<summary>Hint</summary>

Patch `publishNotReadyAddresses` back to `false`, find the Pod whose `serving` condition is `false`, remove the drain marker inside it with `eplab exec POD_NAME -- rm -f /tmp/drain`, and wait for all three endpoints to pass readiness.

</details>

<details>
<summary>Solution</summary>

```bash
drained=$(eplab get endpointslices -l kubernetes.io/service-name=web -o jsonpath='{.items[*].endpoints[?(@.conditions.serving==false)].targetRef.name}') &&
  [[ -n $drained ]] &&
  eplab patch service web --type=merge -p '{"spec":{"publishNotReadyAddresses":false}}' &&
  eplab exec "${drained:?find the drained Pod first}" -- rm -f /tmp/drain
```

</details>

**Check:** Wait for all three endpoints to report `serving=true`, then confirm `publishNotReadyAddresses` is disabled and every endpoint is ready:

```bash
eplab_wait 'true true true' eplab get endpointslices -l kubernetes.io/service-name=web -o jsonpath='{.items[*].endpoints[*].conditions.serving}' &&
  eplab get svc web -o jsonpath='publishNotReadyAddresses={.spec.publishNotReadyAddresses}{"\n"}' &&
  eplab get endpointslices -l kubernetes.io/service-name=web -o jsonpath='{range .items[*].endpoints[*]}{.targetRef.name} ready={.conditions.ready} serving={.conditions.serving}{"\n"}{end}'
```

Expected output: `true true true`, `publishNotReadyAddresses=` (empty, because Kubernetes omits `false` via `omitempty`) or `publishNotReadyAddresses=false`, and three endpoint lines all showing `ready=true serving=true`. A wrong answer prints `publishNotReadyAddresses=true` or times out waiting for `serving=true` while `/tmp/drain` remains.

### Task 3: Diagnose and Repair an Empty EndpointSlice

#### Task 3A: Create a Service with a mismatched selector

**Goal:** Create ClusterIP Service `broken` using `eplab create service clusterip broken --tcp=80:80` (which sets selector `app=broken`), and inspect its empty placeholder EndpointSlice and rejected connection.

<details>
<summary>Hint</summary>

`eplab create service clusterip NAME --tcp=80:80` automatically assigns `selector: {app: NAME}`, which matches no `app=web` Pods.

</details>

<details>
<summary>Solution</summary>

```bash
eplab create service clusterip broken --tcp=80:80
```

</details>

**Check:** Wait for the empty `IPv4` placeholder slice, show the selector and slice table, and confirm `client` gets `Connection refused`:

```bash
eplab_wait IPv4 eplab get endpointslices -l kubernetes.io/service-name=broken -o jsonpath='{.items[*].addressType}' &&
  eplab get svc broken -o jsonpath='selector={.spec.selector}{"\n"}' &&
  eplab get endpointslices -l kubernetes.io/service-name=broken &&
  eplab_http broken refused
```

Expected output: `IPv4`, `selector={"app":"broken"}`, a `broken-...` EndpointSlice row with `PORTS <unset>` and `ENDPOINTS <unset>`, and `wget: can't connect to remote host (<ClusterIP>): Connection refused`. A wrong answer lists Pod IPs instead of `<unset>` and times out in `eplab_http broken refused` because connections succeed.

#### Task 3B: Repair the selector in place

**Goal:** Update Service `broken` so its selector matches the `app=web` Pods and serves `<title>Welcome to nginx!</title>`.

<details>
<summary>Hint</summary>

Use `eplab set selector service broken app=web` (or patch `.spec.selector`).

</details>

<details>
<summary>Solution</summary>

```bash
eplab set selector service broken app=web
```

</details>

**Check:** Wait for all three endpoints to become ready, show the repaired selector, and fetch the page through `broken`:

```bash
eplab_wait 'true true true' eplab get endpointslices -l kubernetes.io/service-name=broken -o jsonpath='{.items[*].endpoints[*].conditions.ready}' &&
  eplab get svc broken -o jsonpath='selector={.spec.selector}{"\n"}' &&
  eplab_http broken
```

Expected output: `true true true`, `selector={"app":"web"}`, and `<title>Welcome to nginx!</title>`. A wrong answer leaves `selector={"app":"broken"}` (or a typo) and times out on `eplab_wait` with empty output.

### Task 4: Back a Selectorless Service With a Manual EndpointSlice

**Goal:** Create a selectorless ClusterIP Service `external-web` (single port named `http`, TCP port `80`, `targetPort: 80`) and a manual `EndpointSlice` `external-web-1` labelled `kubernetes.io/service-name: external-web` and `endpointslice.kubernetes.io/managed-by: staff`, with `addressType: IPv4`, port `http`/`TCP`/`80`, pointing at one `web` Pod's IP (standing in for an external VM) with `conditions.ready: true`.

<details>
<summary>Hint</summary>

Fetch one `web` Pod's IP with `eplab get pods -l app=web -o jsonpath='{.items[0].status.podIP}'`, then apply both the selectorless `Service` and the `discovery.k8s.io/v1` `EndpointSlice` using an unquoted heredoc (`<<EOF`) so Bash expands the IP variable.

</details>

<details>
<summary>Solution</summary>

```bash
eplab_ip=$(eplab get pods -l app=web -o jsonpath='{.items[0].status.podIP}') &&
  [[ -n $eplab_ip ]] &&
  eplab apply -f - <<EOF
apiVersion: v1
kind: Service
metadata:
  name: external-web
spec:
  ports:
  - name: http
    port: 80
    targetPort: 80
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
- addresses:
  - "${eplab_ip:?fetch a web Pod IP first}"
  conditions:
    ready: true
EOF
```

</details>

**Check:** Show `external-web`, show `external-web-1` (labels, `addressType`, all ports, and every endpoint's IP and explicit `ready` condition), fetch the page, and confirm no legacy `Endpoints` object exists:

```bash
eplab get svc external-web -o jsonpath='type={.spec.type} clusterIP={.spec.clusterIP} selector={.spec.selector} ports={range .spec.ports[*]}{.name}/{.protocol}/{.port}:{.targetPort},{end}{"\n"}' &&
  eplab get endpointslice external-web-1 -o jsonpath='svc={.metadata.labels.kubernetes\.io/service-name} managed-by={.metadata.labels.endpointslice\.kubernetes\.io/managed-by} type={.addressType} ports={range .ports[*]}{.name}/{.protocol}/{.port},{end} endpoints={range .endpoints[*]}{.addresses[*]}(ready={.conditions.ready}),{end}{"\n"}' &&
  eplab_http external-web &&
  eplab_must_fail 'endpoints "external-web" not found' eplab get endpoints external-web
```

Expected output: `type=ClusterIP clusterIP=10.96.<x>.<y> selector= ports=http/TCP/80:80,`, then `svc=external-web managed-by=staff type=IPv4 ports=http/TCP/80, endpoints=10.244.<x>.<y>(ready=true),` (exactly one `web` Pod IP), then `<title>Welcome to nginx!</title>`, and `Failed as expected: ... endpoints "external-web" not found`. A wrong answer shows a non-empty `selector=`, `clusterIP=None`, a second backend IP, blank `ready=` (if `conditions.ready` was omitted), a mismatched port name that breaks `eplab_http`, or an unexpected `Endpoints` object.

### Task 5: Observe Legacy Manual Endpoints Mirroring

**Goal:** Create a selectorless Service `legacy-web` (port named `http`, TCP `80`) and a legacy `v1` `Endpoints` object `legacy-web` pointing at one `web` Pod's IP on port `http`/`80`, then observe the mirroring controller generate a matching EndpointSlice.

<details>
<summary>Hint</summary>

Give the `v1` `Endpoints` object the exact same `metadata.name` (`legacy-web`) and port name (`http`) as the Service; do not add `endpointslice.kubernetes.io/skip-mirror: "true"`.

</details>

<details>
<summary>Solution</summary>

```bash
eplab_ip=$(eplab get pods -l app=web -o jsonpath='{.items[0].status.podIP}') &&
  [[ -n $eplab_ip ]] &&
  eplab apply -f - <<EOF
apiVersion: v1
kind: Service
metadata:
  name: legacy-web
spec:
  ports:
  - name: http
    port: 80
---
apiVersion: v1
kind: Endpoints
metadata:
  name: legacy-web
subsets:
- addresses:
  - ip: "${eplab_ip:?fetch a web Pod IP first}"
  ports:
  - name: http
    port: 80
EOF
```

</details>

**Check:** Wait for the mirrored EndpointSlice (`managed-by: endpointslicemirroring-controller.k8s.io`), show the selectorless Service and the legacy `Endpoints` object, and fetch the page:

```bash
eplab_wait endpointslicemirroring-controller.k8s.io eplab get endpointslices -l kubernetes.io/service-name=legacy-web -o jsonpath='{.items[*].metadata.labels.endpointslice\.kubernetes\.io/managed-by}' &&
  eplab get svc legacy-web -o jsonpath='selector={.spec.selector} port={.spec.ports[0].name}/{.spec.ports[0].port}{"\n"}' &&
  eplab get endpoints legacy-web &&
  eplab_http legacy-web
```

Expected output: `endpointslicemirroring-controller.k8s.io`, `selector= port=http/80`, the `v1` Endpoints deprecation warning with row `legacy-web   10.244.<x>.<y>:80`, and `<title>Welcome to nginx!</title>`. A wrong answer fails on `eplab get endpoints legacy-web` (if you created a manual EndpointSlice instead of a `v1` `Endpoints` object), prints a non-empty `selector=`, or times out waiting for the mirroring controller.

### Task 6: Compare Regular vs Headless DNS and Readiness

#### Task 6A: Create a headless Service and verify DNS A records

**Goal:** Create headless Service `web-headless` (`clusterIP: None`, selector `app=web`, TCP port `80`) and compare its DNS answer with regular Service `web`.

<details>
<summary>Hint</summary>

Apply a `Service` manifest with `spec.clusterIP: None`, `spec.selector.app: web`, and `port: 80`.

</details>

<details>
<summary>Solution</summary>

```bash
eplab apply -f - <<'EOF'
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

**Check:** Show `web-headless` fields, wait for 3 Pod A records from `eplab_dns web-headless`, and compare with `web`'s single ClusterIP A record:

```bash
eplab get svc web-headless -o jsonpath='clusterIP={.spec.clusterIP} selector={.spec.selector.app} port={.spec.ports[0].protocol}/{.spec.ports[0].port}{"\n"}' &&
  eplab_wait 3 eplab_dns web-headless &&
  eplab get svc web -o jsonpath='web clusterIP={.spec.clusterIP}{"\n"}' &&
  eplab exec client -- nslookup -type=A web.endpoints-lab.svc.cluster.local
```

Expected output: `clusterIP=None selector=web port=TCP/80`, then `3` (three Pod A records for `web-headless`), then `web clusterIP=10.96.<x>.<y>` matching the single `Address: 10.96.<x>.<y>` returned by `nslookup -type=A`. A wrong answer prints an allocated `clusterIP=10.96...` instead of `None`, a wrong `port=` or `selector=`, fails `nslookup -type=A`, or times out waiting for `3` Pod records.

#### Task 6B: Drain one Pod and watch headless DNS drop it

**Goal:** Create `/tmp/drain` in one `web` Pod so its readiness probe fails and CoreDNS removes it from `web-headless` DNS answers.

<details>
<summary>Hint</summary>

Pick one `web` Pod with `eplab get pods -l app=web -o jsonpath='{.items[0].metadata.name}'` and create the drain marker inside it with `eplab exec POD_NAME -- touch /tmp/drain`.

</details>

<details>
<summary>Solution</summary>

```bash
eplab_pod=$(eplab get pods -l app=web -o jsonpath='{.items[0].metadata.name}') &&
  [[ -n $eplab_pod ]] &&
  eplab exec "${eplab_pod:?pick a web Pod first}" -- touch /tmp/drain
```

</details>

**Check:** Wait for one endpoint to become `ready=false` and for `web-headless` DNS to return 2 Pod A records:

```bash
eplab_wait 'false true true' eplab_sorted get endpointslices -l kubernetes.io/service-name=web-headless -o jsonpath='{.items[*].endpoints[*].conditions.ready}' &&
  eplab_wait 2 eplab_dns web-headless
```

Expected output: `false true true`, then `2`. A wrong answer times out because all three endpoints remain `true` and DNS keeps returning `3`.

#### Task 6C: Restore the Pod and confirm headless DNS returns all 3 records

**Goal:** Remove `/tmp/drain` from the drained `web` Pod so readiness passes and CoreDNS publishes all 3 Pod A records again.

<details>
<summary>Hint</summary>

Find the unready Pod from `web-headless`'s EndpointSlice (`conditions.ready==false`) and remove the drain marker inside it with `eplab exec POD_NAME -- rm -f /tmp/drain`.

</details>

<details>
<summary>Solution</summary>

```bash
drained=$(eplab get endpointslices -l kubernetes.io/service-name=web-headless -o jsonpath='{.items[*].endpoints[?(@.conditions.ready==false)].targetRef.name}') &&
  [[ -n $drained ]] &&
  eplab exec "${drained:?find the drained Pod first}" -- rm -f /tmp/drain
```

</details>

**Check:** Wait for all three endpoints to become `ready=true` and for `web-headless` DNS to return 3 Pod A records again:

```bash
eplab_wait 'true true true' eplab get endpointslices -l kubernetes.io/service-name=web-headless -o jsonpath='{.items[*].endpoints[*].conditions.ready}' &&
  eplab_wait 3 eplab_dns web-headless
```

Expected output: `true true true`, then `3`. A wrong answer times out with `false true true` and `2` because `/tmp/drain` is still present.

### Task 7: Observe `trafficDistribution: PreferSameNode` Without a Zone Label

#### Task 7A: Enable `PreferSameNode` on Service `web`

**Goal:** Patch Service `web` to set `spec.trafficDistribution: PreferSameNode` and verify that the EndpointSlice controller adds `hints.forNodes` to all three ready endpoints even though the kind node has no `topology.kubernetes.io/zone` label.

<details>
<summary>Hint</summary>

Use `eplab patch service web --type=merge -p '{"spec":{"trafficDistribution":"PreferSameNode"}}'`.

</details>

<details>
<summary>Solution</summary>

```bash
eplab patch service web --type=merge -p '{"spec":{"trafficDistribution":"PreferSameNode"}}'
```

</details>

**Check:** Wait for `hints.forNodes` on all three endpoints, then show `trafficDistribution` and each endpoint's `zone`, `forNodes`, and `forZones`:

```bash
eplab_wait "${EPLAB_CLUSTER:?run the Setup block first}-control-plane ${EPLAB_CLUSTER:?run the Setup block first}-control-plane ${EPLAB_CLUSTER:?run the Setup block first}-control-plane" \
  eplab get endpointslices -l kubernetes.io/service-name=web -o jsonpath='{.items[*].endpoints[*].hints.forNodes[*].name}' &&
  eplab get svc web -o jsonpath='trafficDistribution={.spec.trafficDistribution}{"\n"}' &&
  eplab get endpointslices -l kubernetes.io/service-name=web -o jsonpath='{range .items[*].endpoints[*]}{.targetRef.name} zone={.zone} forNodes={.hints.forNodes[*].name} forZones={.hints.forZones[*].name}{"\n"}{end}'
```

Expected output: three copies of `<cluster>-control-plane`, then `trafficDistribution=PreferSameNode`, then three endpoint lines each showing `zone=` (empty), `forNodes=<cluster>-control-plane`, and `forZones=` (empty). A wrong answer—such as `PreferSameZone` on a node without a zone label—leaves `forNodes=` empty and times out on `eplab_wait`.

#### Task 7B: Clear `trafficDistribution` back to default

**Goal:** Remove `spec.trafficDistribution` from Service `web` and verify that the EndpointSlice controller clears `hints` from all endpoints.

<details>
<summary>Hint</summary>

Patch `spec.trafficDistribution` to `null` with `eplab patch service web --type=merge -p '{"spec":{"trafficDistribution":null}}'`.

</details>

<details>
<summary>Solution</summary>

```bash
eplab patch service web --type=merge -p '{"spec":{"trafficDistribution":null}}'
```

</details>

**Check:** Wait for both `forNodes` and `forZones` hints to clear, show `trafficDistribution` is unset, and confirm all three `web` endpoints remain ready with empty hints:

```bash
eplab_wait '' eplab get endpointslices -l kubernetes.io/service-name=web -o jsonpath='{.items[*].endpoints[*].hints.forNodes[*].name}{.items[*].endpoints[*].hints.forZones[*].name}' &&
  eplab get svc web -o jsonpath='trafficDistribution={.spec.trafficDistribution}{"\n"}' &&
  eplab get endpointslices -l kubernetes.io/service-name=web -o jsonpath='{range .items[*].endpoints[*]}{.targetRef.name} ready={.conditions.ready} forNodes={.hints.forNodes[*].name} forZones={.hints.forZones[*].name}{"\n"}{end}'
```

Expected output: a blank line (no `forNodes` or `forZones` hints), `trafficDistribution=`, and three `web-...` lines each showing `ready=true forNodes= forZones=`. A wrong answer prints `trafficDistribution=PreferSameNode`, times out because hints remain, or loses the three `web-... ready=true` lines if the Service selector was broken.

### Task 8: Challenge — Model an External Database With Active Primary and Held-Back Standby

**Goal:** Create a selectorless ClusterIP Service `payments-db` with a single TCP port named `postgres` on `5432`, backed by manual EndpointSlice `payments-db-1` (labels `kubernetes.io/service-name: payments-db` and `endpointslice.kubernetes.io/managed-by: staff`, `addressType: IPv4`, port `postgres`/`TCP`/`5432`) that lists `192.0.2.10` with `ready: true` and `192.0.2.11` with explicit `ready: false` (and not `terminating: true`). Because these are reserved documentation addresses (RFC 5737) that do not route to a live server, verify the configuration from the API.

<details>
<summary>Hint</summary>

Do not omit `conditions` on `192.0.2.11`: omitted `ready` defaults to `true`, so write `ready: false` explicitly (and do not set `terminating: true` without `serving: false`).

</details>

<details>
<summary>Solution</summary>

```bash
eplab apply -f - <<'EOF'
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
- addresses:
  - "192.0.2.10"
  conditions:
    ready: true
- addresses:
  - "192.0.2.11"
  conditions:
    ready: false
EOF
```

</details>

**Check:** Show `payments-db` (including allocated `clusterIP` and all ports), show `payments-db-1` metadata and all ports, and print every endpoint sorted by IP with all three conditions:

```bash
eplab get svc payments-db -o jsonpath='type={.spec.type} clusterIP={.spec.clusterIP} selector={.spec.selector} ports={range .spec.ports[*]}{.name}/{.protocol}/{.port},{end}{"\n"}' &&
  eplab get endpointslice payments-db-1 -o jsonpath='svc={.metadata.labels.kubernetes\.io/service-name} managed-by={.metadata.labels.endpointslice\.kubernetes\.io/managed-by} type={.addressType} ports={range .ports[*]}{.name}/{.protocol}/{.port},{end}{"\n"}' &&
  eplab get endpointslice payments-db-1 -o jsonpath='{range .endpoints[*]}{.addresses[0]} ready={.conditions.ready} serving={.conditions.serving} terminating={.conditions.terminating}{"\n"}{end}' | sort
```

Expected output: `type=ClusterIP clusterIP=10.96.<x>.<y> selector= ports=postgres/TCP/5432,`, then `svc=payments-db managed-by=staff type=IPv4 ports=postgres/TCP/5432,`, followed by `192.0.2.10 ready=true serving= terminating=` and `192.0.2.11 ready=false serving= terminating=`. A wrong answer prints `clusterIP=None` (headless instead of allocated ClusterIP), extra ports after `postgres/TCP/5432,`, `192.0.2.11 ready= serving= terminating=` (if `conditions` was omitted), `terminating=true` without `serving=false` (allowing terminating fallback), a wrong protocol such as `UDP`, or a non-empty `selector=`.

### Misconception Check Cards

**Card A: Every Running Pod that matches the Service selector is a usable endpoint.** A troubleshooter inspects matching labels on three running containers and assumes the Service sends traffic to all three without checking EndpointSlice conditions.

<details>
<summary>Check your prediction</summary>

Failure layer: Pod lifecycle phase versus EndpointSlice readiness and termination conditions. Next action: inspect the Pod's `Ready` condition and the EndpointSlice's `ready`, `serving`, and `terminating` fields. Under normal routing, new connections go to endpoints with `ready: true`; kube-proxy also falls back to `serving: true` + `terminating: true` endpoints when zero `ready` endpoints exist in the applicable traffic-policy scope (Cluster or Local). A merely `Running` Pod whose readiness check fails (`ready: false`, `serving: false`) is excluded.

</details>

**Card B: A failing readiness probe restarts or deletes the Pod.** An operator observes readiness probe failures and expects kubelet to restart the container.

<details>
<summary>Check your prediction</summary>

Failure layer: readiness probe isolation versus liveness container termination. Next action: verify the probe type in the Pod spec. Readiness probe failures set `serving: false` and `ready: false` to stop Service traffic while leaving the container running (`0` restarts); liveness probe failures cause kubelet to kill the container after `failureThreshold`, and the Pod's `restartPolicy` determines whether kubelet restarts it ([Probe results](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#probe-results)).

</details>

**Card C: EndpointSlices replaced Endpoints, so `kubectl get endpoints` never returns backends anymore.** An engineer knows `v1` `Endpoints` is deprecated and assumes querying it always returns `NotFound` or empty output.

<details>
<summary>Check your prediction</summary>

Failure layer: API deprecation versus API removal. Next action: run `kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME` first. The deprecated `v1` Endpoints API is still served with a warning, and the Endpoints controller still maintains an `Endpoints` object for selector-based Services. Services without an `Endpoints` object include `type: ExternalName` Services, selectorless Services before endpoints are added, and selectorless Services backed by manual EndpointSlices—which is why legacy `Endpoints` output is not a reliable diagnosis.

</details>

**Card D: Addresses listed as `ready: false` never receive new Service traffic.** A developer assumes `ready: false` always blocks every new connection in every situation.

<details>
<summary>Check your prediction</summary>

Failure layer: normal routing versus terminating fallback and omitted condition defaults. Next action: inspect all three EndpointSlice conditions (`ready`, `serving`, `terminating`). kube-proxy skips `ready: false` endpoints during normal routing, **except** when zero `ready` endpoints remain in scope and an endpoint is `serving: true` (or omitted `serving`, which defaults to `true`) and `terminating: true`. Also check `spec.publishNotReadyAddresses: true`, which makes the controller set `ready: true` even when probes fail.

</details>

### Success Criteria

Mark each item only when you can explain the evidence behind it:

- [ ] Read a Service's EndpointSlices by label and explained `managed-by`, `addressType`, `ports`, and `ready`/`serving`/`terminating`.
- [ ] Demonstrated readiness removing a Pod from the routable set while keeping it `Running`, saw `publishNotReadyAddresses` override `ready` while `serving` stayed `false`, and restored the Pod.
- [ ] Diagnosed an empty `<unset>` placeholder slice from the Service selector and Pod labels, confirmed connection rejection, and repaired the selector.
- [ ] Backed a selectorless Service with a manual EndpointSlice, confirmed no legacy `Endpoints` object was created, and observed legacy `Endpoints` mirroring.
- [ ] Verified regular ClusterIP vs headless DNS A records and watched headless DNS track readiness.
- [ ] Observed `trafficDistribution: PreferSameNode` populate `hints.forNodes` without a node zone label.
- [ ] Modeled an external primary/standby database with explicit `ready: false` on the standby.

### Cleanup

Remove only what Setup created: this run's kind cluster and its disposable private `/tmp/cka-eplab.*` directory (including the disposable `$EPLAB_DIR/cache` kubectl cache subtree—do not store personal files inside `$EPLAB_DIR/cache`). Copied alone into a new terminal—or even copied line-by-line after a failed Setup—Cleanup refuses and touches nothing because `kind delete cluster` names `EPLAB_CREATED` (set only after `kind create cluster` succeeded) and every file command requires `EPLAB_DIR`. Cleanup verifies that `EPLAB_CREATED` equals `EPLAB_CLUSTER`, that `EPLAB_CLUSTER` matches the name derived from `EPLAB_DIR`, and that Docker still answers from the exact daemon ID Setup wrote to `$EPLAB_DIR/docker-id`. It deletes the cluster using `--kubeconfig "${EPLAB_DIR:?...}/kubeconfig"`, confirms `kind get clusters` succeeds and no longer lists `$EPLAB_CREATED`, and only then removes the disposable `cache` directory, `kubeconfig`, `kubeconfig.lock`, checks for unexpected top-level files, and removes `docker-id` (writing it back if `rmdir` fails) and the empty run directory.

```bash
eplab_cleanup() {
  local clusters daemon recorded extra
  [[ -n ${EPLAB_CREATED:-} && $EPLAB_CREATED == "${EPLAB_CLUSTER:-}" && -d ${EPLAB_DIR:-} && -n ${EPLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1
  }
  if [[ ! $EPLAB_DIR =~ ^/tmp/cka-eplab\.[[:alnum:]]{8}$ ||
    $EPLAB_CLUSTER != "cka-eplab-$(printf %s "${EPLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$EPLAB_DIR and $EPLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$EPLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$EPLAB_DOCKER_ID" ]]; then
    echo "The daemon record $EPLAB_DIR/docker-id is missing or differs from EPLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run eplab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "${EPLAB_CREATED:?this lesson created no cluster}" --kubeconfig "${EPLAB_DIR:?this lesson created no cluster}/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $EPLAB_DIR until deletion of $EPLAB_CREATED is confirmed." >&2; return 1
  fi
  if grep -qx -- "$EPLAB_CREATED" <<<"$clusters"; then
    echo "kind still lists $EPLAB_CREATED; run eplab_cleanup again." >&2; return 1
  fi
  rm -rf -- "${EPLAB_DIR:?run the Cleanup block}/cache" &&
    rm -f -- "${EPLAB_DIR:?run the Cleanup block}/kubeconfig" "${EPLAB_DIR:?run the Cleanup block}/kubeconfig.lock" &&
    if ! extra=$(find "${EPLAB_DIR:?run the Cleanup block}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
      echo "Cluster is gone, but $EPLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1
    fi &&
    : "${EPLAB_DIR:?run the Cleanup block}" && rm -f -- "$EPLAB_DIR/docker-id" &&
    rmdir -- "${EPLAB_DIR:?run the Cleanup block}" || { : "${EPLAB_DIR:?run the Cleanup block}" && printf '%s\n' "$recorded" > "$EPLAB_DIR/docker-id"; return 1; }
  echo "Removed kind cluster $EPLAB_CREATED and $EPLAB_DIR."
  unset EPLAB_CREATED EPLAB_READY EPLAB_CLUSTER EPLAB_DIR EPLAB_DOCKER_ID eplab_pod eplab_ip drained
  unset -f eplab eplab_must_fail eplab_wait eplab_sorted eplab_http eplab_dns eplab_setup eplab_reset_failed_setup eplab_cleanup
}
eplab_cleanup
```

Recovery if Cleanup stops before finishing:

- **Extra files in `$EPLAB_DIR`:** move your own files out, leave `docker-id` intact, and re-run the Cleanup block.
- **Corrupt/locked kubeconfig (`failed to update kubeconfig`):** remove `"${EPLAB_DIR:?}/kubeconfig"` and `"${EPLAB_DIR:?}/kubeconfig.lock"`, then re-run Cleanup.
- **Wrong Docker daemon:** switch your Docker context or `DOCKER_HOST` back so `docker info --format '{{.ID}}'` matches the recorded ID, then re-run Cleanup.
- **Lost Bash session:** If you lose the Bash session, recover in a new one with the `EPLAB_DIR=...`, `EPLAB_CLUSTER=...`, and `EPLAB_DOCKER_ID=...` lines Setup printed (or locate your run directory with `ls -d /tmp/cka-eplab.*`, derive `EPLAB_CLUSTER` as `cka-eplab-` plus its lowercase 8-character suffix, and read the recorded daemon ID from the run's own record with `EPLAB_DOCKER_ID=$(<"$EPLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; leave any directory without that record alone). Run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` on that recorded daemon: if `$EPLAB_CLUSTER` is listed, inspect its containers (`docker ps -a --filter "label=io.x-k8s.kind.cluster=$EPLAB_CLUSTER"`) to confirm this exercise created them; if the listing succeeds and `$EPLAB_CLUSTER` is already absent (because an earlier Cleanup deleted the cluster before stopping on files), Cleanup will skip node deletion and remove only the remaining lab files. Once verified, set `EPLAB_CREATED=$EPLAB_CLUSTER` and run the Cleanup block. Do this only for a run directory and cluster you know this exercise created.

---

## Sources

Every Kubernetes statement on this page was checked against the Kubernetes 1.37 documentation (`v1-37.docs.kubernetes.io`), the Kubernetes `v1.37.0` source tree, the CoreDNS documentation, and the kind `v0.33.0` release notes. <!-- exam-version-literal: example 1.37 -->

- [EndpointSlices (Kubernetes 1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — 100-endpoint default slice limit and `--max-endpoints-per-slice` up to 1,000, `IPv4`/`IPv6`, `serving`/`terminating`/`ready` conditions, `managed-by`, ownership, distribution rules, duplicates, and deprecated mirroring. <!-- exam-version-literal: example 1.37 -->
- [CoreDNS `kubernetes` plugin](https://coredns.io/plugins/kubernetes/) — CoreDNS watching EndpointSlices via the `discovery.EndpointSlices` API.
- [Service (Kubernetes 1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/) — selectorless Services, custom EndpointSlices, forbidden addresses, `v1` Endpoints deprecation and 1,000-endpoint truncation, `ExternalName` HTTP/TLS caveat, headless Services with and without selectors, and `trafficDistribution`. <!-- exam-version-literal: example 1.37 -->
- [Owners and Dependents (Kubernetes 1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/owners-dependents/) — tying manual EndpointSlices to a Service UID with `ownerReferences` so replacement Services do not inherit orphaned slices. <!-- exam-version-literal: example 1.37 -->
- [Configure Liveness, Readiness and Startup Probes (Kubernetes 1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#probe-results) — liveness failure kills the container and `restartPolicy` determines restart behavior. <!-- exam-version-literal: example 1.37 -->
- [PostgreSQL: Warm-Standby Failover](https://www.postgresql.org/docs/current/warm-standby-failover.html) — fencing the old primary before promoting a standby to avoid split-brain.
- [Continuing the transition from Endpoints to EndpointSlices](https://kubernetes.io/blog/2025/04/24/endpoints-deprecation/) — `v1` Endpoints deprecation in v1.33 and warning text. <!-- exam-version-literal: historical 1.33 -->
- [DNS for Services and Pods (Kubernetes 1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/) — headless Service A/AAAA records, Pod `hostname`/`subdomain` records, and `publishNotReadyAddresses`. <!-- exam-version-literal: example 1.37 -->
- [Topology Aware Routing (Kubernetes 1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/topology-aware-routing/) — `service.kubernetes.io/topology-mode: Auto`, CPU-proportional allocation, safeguards, and `internalTrafficPolicy: Local` constraint. <!-- exam-version-literal: example 1.37 -->
- [Virtual IPs and Service Proxies (Kubernetes 1.37)](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/) — `PreferSameZone`, `PreferSameNode`, `PreferClose`, precedence with `topology-mode: Auto` and `Local` traffic policies, and terminating endpoint fallback. <!-- exam-version-literal: example 1.37 -->
- [Feature gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) and [Feature gates (removed)](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates-removed/) — `ServiceTrafficDistribution` (GA 1.33), `PreferSameTrafficDistribution` (GA 1.35), `TopologyAwareHints` (GA 1.33–1.35, removed). <!-- exam-version-literal: historical 1.33 1.35 -->
- [EndpointSlice API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/discovery/endpoint-slice-v1/) and [Endpoints API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/endpoints-v1/) — resource schemas.
- [Debug Services (Kubernetes 1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/) — Service and EndpointSlice troubleshooting steps. <!-- exam-version-literal: example 1.37 -->
- [StatefulSet Basics (Kubernetes 1.37)](https://v1-37.docs.kubernetes.io/docs/tutorials/stateful-application/basic-stateful-set/) — stable network identity and headless Service usage. <!-- exam-version-literal: example 1.37 -->
- [Version Skew Policy: kubectl (Kubernetes 1.37)](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) and [kubectl user preferences (`kuberc`)](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/) — `kubectl` ±1 minor skew (1.36–1.38 for Kubernetes 1.37) and disabling user preferences with `KUBERC=off`. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- Kubernetes `v1.37.0` source files: [`discovery/v1/types.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/discovery/v1/types.go), [`core/v1/lifecycle.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/lifecycle.go), [`endpointslice/reconciler.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/reconciler.go), [`endpointslice/utils.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go), [`endpointslice/util/controller_utils.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/util/controller_utils.go), [`endpointslice/trafficdist/trafficdist.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/trafficdist/trafficdist.go), [`proxy/topology.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/topology.go), [`proxy/endpointslicecache.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/endpointslicecache.go), [`proxy/iptables/proxier.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go), [`controller/endpoint/endpoints_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/endpoint/endpoints_controller.go), [`controller/endpointslicemirroring/endpointslicemirroring_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/endpointslicemirroring/endpointslicemirroring_controller.go), [`core/validation/validation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go), [`printers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go), [`kubectl/pkg/describe/describe.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go), [`kubectl/pkg/polymorphichelpers/helpers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/helpers.go), [`endpointslice/storage/storage.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/discovery/endpointslice/storage/storage.go), [`endpoint/storage/storage.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/endpoint/storage/storage.go), [`statefulset/stateful_set_utils.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/statefulset/stateful_set_utils.go), and [`kubeadm/dns/manifests.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/manifests.go).
- [kind `v0.33.0` release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) and [`network.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/providers/docker/network.go) — pinned `kindest/node:v1.37.0` digest (`docs/pins/kubernetes.yaml`) and Docker bridge network behavior.
- Docker Hub images [`nginx:1.30`](https://hub.docker.com/_/nginx) and [`busybox:1.36`](https://hub.docker.com/_/busybox).

## Learner check

> On Kubernetes {{exam-version cka}}, EndpointSlices are the discovery API behind every non-`ExternalName` Service: kube-proxy and CoreDNS read them, each endpoint carries `ready`, `serving`, and `terminating` conditions, selectorless Services take manually created slices, and `trafficDistribution` writes topology hints (`forNodes` even without zone labels); the `v1` Endpoints API is deprecated, truncated above 1,000 endpoints by its controller, and kept only for compatibility.

## Next Module

[Module 3.3: DNS & CoreDNS](../module-3.3-dns/) - Deep-dive into Kubernetes DNS, service discovery, and resolving complex naming constraints.
