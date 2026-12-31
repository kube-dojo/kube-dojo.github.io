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

> **Complexity**: `[MEDIUM]` - Understanding service mechanics
>
> **Time to Complete**: 45-60 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation and image pulls are excluded.
>
> **Prerequisites**: [Module 3.1 (Services)](../module-3.1-services/)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-12-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Diagnose** traffic routing failures by evaluating EndpointSlice conditions and pod readiness.
- **Design** manually managed EndpointSlices that give an external database or appliance a stable Service name inside the cluster.
- **Compare** the limits of the deprecated v1 Endpoints API with EndpointSlices, and know which view to trust during an incident.
- **Implement** headless services for stateful workloads requiring direct pod addressing.
- **Evaluate** cluster topology to choose between `trafficDistribution`, the `service.kubernetes.io/topology-mode` annotation and ordinary cluster-wide routing.

---

## Why This Module Matters

Hypothetical scenario: your team operates an online checkout API that normally runs a few dozen replicas, then a seasonal traffic event pushes the autoscaler into four-digit replica counts. The Service object still exists, DNS still resolves, and many pods are Ready, but an old internal load-balancing script starts sending traffic to only part of the fleet, because it reads the legacy Endpoints object, and the controller that maintains that object stops listing backends after 1,000 addresses. Nothing about that failure looks dramatic at first; it appears as latency, hot pods, and confusing disagreement between different inspection commands.

That is why a CKA candidate needs to look beneath the Service abstraction. A Service is the stable address, but endpoints are the current answer to a more operational question: which network destinations should receive traffic right now? When selectors, readiness probes, EndpointSlice conditions, or topology preferences disagree, the Service name can look healthy while the actual routing set is empty, stale, truncated, or intentionally narrowed.

On the exam version, Kubernetes {{exam-version cka}}, EndpointSlices are the discovery API behind every Service: kube-proxy and cluster DNS read them, and the older v1 Endpoints API is deprecated and kept only for compatibility. This module teaches you how those objects are produced, how to read their signals during an incident, and how to design selectorless or headless services without accidentally creating a dead name. You will practice the same mental model repeatedly: start with the stable Service, inspect the backing endpoints, explain why each backend is included or excluded, and then choose the lowest-risk correction.

---

## Part 1: Endpoints Fundamentals

### 1.1 What Are Endpoints?

Endpoints are the glue between Services and Pods. A Service gives clients a durable name and usually a stable virtual IP, but a Pod IP is temporary by design; it changes when a replica is rescheduled, replaced, or recreated. The endpoint layer bridges that gap by recording the current backend addresses for a Service, whether each one should receive traffic, and the port information needed to connect to them.

Think of the Service as a reception desk and the endpoint set as the current room assignment sheet. Callers do not need to know which room each engineer occupies today, but the receptionist needs a fresh sheet or the call goes nowhere. In Kubernetes, controllers in the controller manager continually reconcile Services and Pods so that the sheet reflects labels, readiness, deletion, and replacement. When the sheet is empty, no amount of confidence in the reception desk helps the caller reach a person.

Two APIs hold that sheet. The **EndpointSlice** API (`discovery.k8s.io/v1`) is the current one: kube-proxy programs routing from it and CoreDNS answers headless lookups from it. The older **Endpoints** API (`v1`, kind `Endpoints`) keeps one object per Service with the Service's name; it is deprecated but still served and still maintained for Services with a selector, so you meet both on a live cluster.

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
│   │                  │    │    ports:        │                │
│   │                  │    │    - port: 8080  │                │
│   └──────────────────┘    └──────────────────┘                │
│                                                                 │
│   Endpoints auto-created and updated by endpoint controller    │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

</details>

Here is the current routing flow visualized:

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

The legacy Endpoints object stores addresses in `subsets`, which group a set of IPs with a set of ports. That shape matters when you debug older tools because the object does not simply say "three pods"; it says "these addresses are ready for these ports, and these other addresses are not ready." A selector-based Service normally receives both objects automatically, so manually editing either is usually a sign that you are fighting the controller rather than fixing the workload.

**Pause and predict:** if a Deployment has three Pods, but only two pass readiness, how many Pod IPs should be usable through the Service and where would you expect to find the excluded address? Decide before opening the explanation.

<details>
<summary>Check your prediction</summary>

Only two Pod IPs are usable through the Service. The EndpointSlice still lists the third address, with `ready: false`, and the legacy Endpoints object lists it under `notReadyAddresses`. The correct answer is not all Running pods. Kubernetes intentionally separates container lifecycle and scheduling state from network readiness so that an active process is shielded from incoming client requests until health probes pass.

</details>

The next section is an operational look at the reconciliation cycle; follow how control plane loops track matching Pods and synchronize discovery data.

### 1.2 Endpoint Lifecycle

Two controllers in kube-controller-manager do this work, side by side. The EndpointSlice controller writes the EndpointSlices that kube-proxy and DNS consume, and the Endpoints controller still maintains the legacy Endpoints object for each Service that has a selector. Both watch Services, because selectors define intent, and Pods, because labels, IPs, readiness, node placement, and deletion determine the actual backend set. Neither makes traffic flow by itself; they write discovery objects that other components, such as kube-proxy, CoreDNS, and ingress controllers, consume.

The lifecycle is deliberately boring when everything is healthy. A Pod appears with labels that match a Service selector and gets an IP, the controller records it as an endpoint, the Pod becomes Ready, the endpoint's `ready` condition turns true, and clients can be routed to it. When the Pod fails readiness the endpoint stays listed with `ready: false`; when the Pod starts terminating it is marked `terminating: true`; when the Pod is gone, so is the endpoint. The practical diagnostic lesson is simple: always ask whether the Service selector matched the Pod, and then ask whether readiness allowed that match to become routable.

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
│   Pod Deleted or Fails Readiness                               │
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
    C->>E: Add endpoint (ready: false until the Pod is Ready)
    P->>C: Pod becomes Ready
    C->>E: Set ready: true, serving: true
    P-->>C: Readiness fails
    C->>E: Set ready: false, serving: false (endpoint stays listed)
    P-->>C: Pod deleted
    C->>E: Set terminating: true, then remove the endpoint when the Pod is gone
```

One useful habit is to treat endpoint generation as a reconciliation chain rather than as a single command output. The Service must exist in the namespace you are querying, its selector must match the labels that are actually on the Pods, the Pods must have assigned IP addresses, and readiness must permit routing. If any link breaks, `kubectl get svc` can still look normal while `kubectl get endpointslices` reveals the real failure.

### 1.3 Viewing Endpoints

You can still read the legacy Endpoints API with `kubectl`, and you should recognize its output. The Endpoints API has been deprecated since Kubernetes v1.33 and is still served; every request for it, including `kubectl get endpoints`, comes back with a warning from the API server that kubectl prints first. EndpointSlices are the replacement and the view kube-proxy actually uses, so treat Endpoints output as a quick compatibility glance and confirm anything scale-sensitive or condition-sensitive with EndpointSlices. <!-- exam-version-literal: historical 1.33 -->

```bash
# List all Endpoints objects in the namespace (ep is the built-in short name)
kubectl get endpoints
kubectl get ep

# One Service's Endpoints object
kubectl get endpoints web-svc
# Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice
# NAME      ENDPOINTS                                      AGE
# web-svc   10.244.1.5:8080,10.244.2.8:8080                5m

# Ready and not-ready addresses
kubectl describe endpoints web-svc

# Full object
kubectl get endpoints web-svc -o yaml
```

The `ENDPOINTS` column of `kubectl get endpoints` lists only ready addresses, as `ip:port`, at most three followed by `+ N more...`; an object with no subsets at all prints `<none>`. Not-ready addresses appear only in `describe` or the YAML. The short form `ep` is a real resource short name served by the API server, not a shell alias. Avoid using a local shorthand for `kubectl` in shared runbooks, copied exercises, or CI scripts because aliases often do not expand in non-interactive shells.

### 1.4 Endpoint Structure

The YAML shape explains several common debugging surprises. Ready addresses and not-ready addresses can live in the same object, which means an endpoint object can exist without every listed Pod being eligible for normal traffic. The `targetRef` links an address back to the Pod that produced it, the `nodeName` shows where that backend resides, and `ports` describes the backend port, not just the front-door Service port.

```yaml
# What an Endpoints object looks like (deprecated API, shown for recognition)
apiVersion: v1
kind: Endpoints
metadata:
  name: web-svc           # Must match Service name
  namespace: default
subsets:
- addresses:              # Ready pod IPs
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
  notReadyAddresses:      # Pods not passing readiness probe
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

When you read this object, do not stop at the address list. Ask whether the backend port matches the container port the application actually listens on, whether the endpoint is ready or not ready, and whether the Pod reference still exists. A stale-looking reference usually points to a reconciliation lag or a race you should recheck, while a stable not-ready entry points toward application health, probe configuration, or dependency readiness. The legacy object also has no way to say "terminating": the Endpoints controller drops a Pod from the object as soon as it is deleted (unless the Service sets `publishNotReadyAddresses`), while its EndpointSlice keeps the Pod, marked `terminating: true`, until the Pod is gone.

**Pause and predict:** you have a Service backed by three endpoints and introduce a readiness probe that encounters failing HTTP status codes on every single replica. What happens to the Service endpoints, and can clients still reach the application? Decide before opening the explanation.

<details>
<summary>Check your prediction</summary>

Every endpoint stays listed in the EndpointSlice with `ready: false` (and in the legacy object's `notReadyAddresses`), leaving the Service with no usable backends. Clients can still resolve the Service DNS name and connect to its ClusterIP, but their requests fail: kube-proxy rejects connections to a Service that has no ready endpoints. The key is that readiness is an admission control signal for Service traffic, not a statement about whether the process exists; omitting unready instances is protective because routing callers to broken instances causes degraded user experiences.

</details>

The next section is an architectural overview of EndpointSlices; examine how Kubernetes addresses scalability limits by dividing large endpoint sets into sharded resources.

---

## Part 2: The Shift to EndpointSlices

As clusters grew, the legacy `Endpoints` API became a bottleneck because it represented an entire backend set in one object. Any Pod addition, deletion, readiness transition, or IP change could require a large object update, and every watcher had to process the new version. That design is tolerable for small Services, but it becomes wasteful when a single Service has hundreds or thousands of backends across many nodes and zones.

EndpointSlices solve the same discovery problem with smaller, shard-like objects under `discovery.k8s.io/v1`. The API has been stable since Kubernetes v1.21, and it is the one to reach for first for scalable service discovery, dual-stack addressing, endpoint conditions, and topology-aware routing. The Endpoints API was deprecated in v1.33 because it cannot represent dual-stack Services, lacks the data newer features such as `trafficDistribution` need, and its controller truncates large backend sets; it remains relevant mainly because you still meet it in commands, legacy integrations, and compatibility behavior. <!-- exam-version-literal: historical 1.21 1.33 -->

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
│   - Contains all 5000 IPs                                      │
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
        E1 -->|Any single Pod change rewrites\nthe whole object| API1[Large updates to every watcher]
    end
    subgraph EndpointSlices
        S2[Large Service\n5000 Pods] --> ES1[Slice 1\nup to 100 endpoints]
        S2 --> ES2[Slice 2\nup to 100 endpoints]
        S2 --> ESn[Slice 50\nup to 100 endpoints]
        ES2 -->|Pod Change| API2[Only the affected slice\nis rewritten]
    end
```

By default the EndpointSlice controller keeps each slice at no more than 100 endpoints, and it creates a new slice only once the existing slices are full and one more endpoint needs a home. The kube-controller-manager flag `--max-endpoints-per-slice` changes that limit, up to a maximum of 1000, but larger slices trade fewer objects for larger updates, so the default is a reasonable operational compromise. The controller also prefers creating one new slice over updating several existing ones, so slices are not always full; it does not actively rebalance them. The point is not that 100 is magic; the point is that a change to one backend should not force every node in the cluster to reprocess every backend.

EndpointSlices also carry details that the legacy object either cannot express or expresses poorly. Each slice holds one `addressType`, `IPv4` or `IPv6`, so a dual-stack Service gets at least two slices; a third type, `FQDN`, is deprecated, and kube-proxy never processes it. Endpoint conditions add richer lifecycle meaning, while zone data and hints let proxies prefer nearby endpoints when the Service asks for it. Those fields turn EndpointSlices from a scale fix into the central service-discovery API.

> **Stop and think**: Imagine a Service backed by 5,000 pods. Every time a single pod is added or removed, the entire Endpoints object containing all 5,000 IPs must be sent to every node watching it. What problem does this create, and how would you design a better solution?

The design pressure is bandwidth, CPU, watch latency, and unnecessary churn in components that need routing data. A better design splits the backend set into bounded chunks, lets each chunk carry enough metadata to be useful on its own, and updates only the affected chunk when one Pod changes. That is exactly the shape EndpointSlices provide, which is why modern debugging should start with them even when the legacy output looks familiar.

### 2.2 EndpointSlice Structure

An EndpointSlice is a dedicated Kubernetes API resource under `discovery.k8s.io/v1`. A single Service may be associated with multiple EndpointSlice objects, tied to it by the `kubernetes.io/service-name` label and, for controller-made slices, an owner reference to the Service. That label is not decoration; it is how you reliably list the slices for one Service without relying on generated object names. A second label, `endpointslice.kubernetes.io/managed-by`, names who maintains the slice: the built-in controller sets `endpointslice-controller.k8s.io`.

```yaml
# What a controller-made EndpointSlice looks like
apiVersion: discovery.k8s.io/v1
kind: EndpointSlice
metadata:
  name: web-svc-abc12      # Generated name: the Service name plus a random suffix
  labels:
    kubernetes.io/service-name: web-svc
    endpointslice.kubernetes.io/managed-by: endpointslice-controller.k8s.io
addressType: IPv4
ports:
- name: ""
  port: 8080               # The Service's targetPort, not its port
  protocol: TCP
endpoints:
- addresses:
  - 10.244.1.5             # The controller always writes exactly one address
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

The fields you inspect most often are `ports`, `addressType`, `endpoints[].addresses`, `endpoints[].conditions`, `endpoints[].nodeName`, and, when the cluster has zones, `endpoints[].zone` and `endpoints[].hints`. A Service whose selector matches no Pods still gets one slice from the controller, with no endpoints and no ports, so an empty slice is a symptom to explain rather than a missing object. Transient duplication can occur because watchers do not observe every slice update at the same instant, so clients must merge all of a Service's slices and drop duplicates; do not build automation that assumes a backend appears in exactly one slice at every moment.

### 2.3 Viewing EndpointSlices

EndpointSlices have generated object names, so the safest query starts with the Service label. When you only run `kubectl get endpointslices`, a busy namespace can produce a noisy list that hides the slice you care about. Filtering by `kubernetes.io/service-name` keeps the output tied to the Service under investigation and matches how controllers associate slices with Services.

```bash
# List all EndpointSlices in the namespace (the resource has no short name)
kubectl get endpointslices

# The slices for one Service
kubectl get endpointslices -l kubernetes.io/service-name=web-svc
# NAME            ADDRESSTYPE   PORTS   ENDPOINTS                AGE
# web-svc-abc12   IPv4          8080    10.244.1.5,10.244.2.8   5m

# Conditions for every endpoint of the Service, without copying a generated name
kubectl describe endpointslices -l kubernetes.io/service-name=web-svc

# One line per endpoint, exact enough to compare or script
kubectl get endpointslices -l kubernetes.io/service-name=web-svc \
  -o jsonpath='{range .items[*].endpoints[*]}{.addresses[0]} {.targetRef.name} ready={.conditions.ready}{"\n"}{end}'
```

Read the table carefully, because it hides readiness. The `ENDPOINTS` column prints every address, ready or not, at most three followed by `+ N more...`, and `<unset>` when the slice is empty; `PORTS` prints `<unset>` when the slice has no ports. A populated `ENDPOINTS` column therefore does not prove a ready backend; `describe`, `-o yaml` or a JSONPath query shows the conditions. In troubleshooting notes, prefer the label selector query over a copied slice name, because the generated suffix changes whenever the controller replaces a slice.

### 2.4 Endpoints vs EndpointSlices Comparison

| Aspect | Endpoints (deprecated) | EndpointSlices |
|--------|------------------------|----------------|
| Objects per Service | Exactly one, named like the Service | Any number, linked by the `kubernetes.io/service-name` label |
| Size limit | The Endpoints controller truncates it above 1000 endpoints | 100 endpoints per controller-made slice by default (flag maximum 1000) |
| Update scope | Entire object | Single slice |
| API group and version | `v1` | `discovery.k8s.io/v1` |
| Dual-stack Services | Not supported | One slice per address family |
| Endpoint states | Ready or not ready | `ready`, `serving` and `terminating` conditions |
| Zone, hints, node hints | No | Yes |
| Read by kube-proxy and CoreDNS | No | Yes |

The size row needs one correction in your mental model. When a selector Service has more than 1000 backing endpoints, the Endpoints controller stores at most 1000 of them, preferring ready ones, and annotates the object with `endpoints.kubernetes.io/over-capacity: truncated`; it removes the annotation when the count drops again. Traffic still reaches every backend through kube-proxy, which reads EndpointSlices, but any tool that reads only the legacy object sees, and balances across, at most 1000 of them. The limit belongs to the controller, not to API validation: the Kubernetes 1.37 API server accepts a hand-written Endpoints object with more addresses, but the mirroring controller (Part 4.3) copies at most 1000 addresses per subset into EndpointSlices, so kube-proxy would still not see the rest. <!-- exam-version-literal: example 1.37 -->

For exam and production work, treat EndpointSlices as the authoritative view while still knowing how to interpret Endpoints. You may glance at both because old commands are familiar, but your conclusion should come from the API that kube-proxy reads. Large Services, dual-stack clusters, terminating endpoint behavior, and topology-aware routing all push you toward EndpointSlices.

---

## Part 3: Debugging Routing and Conditions

### 3.1 No Endpoints Means No Traffic

When traffic drops, your first stop is usually verifying endpoint generation. A Service with no ready endpoints is like a load balancer with a listener and no healthy backend targets; the front door exists, but it has nowhere useful to send the request. This is one of the fastest failures to diagnose if you resist the temptation to start with application logs before checking the discovery layer.

```bash
# Service exists but has no endpoints
kubectl get svc web-svc
# NAME      TYPE        CLUSTER-IP     EXTERNAL-IP   PORT(S)   AGE
# web-svc   ClusterIP   10.96.45.123   <none>        80/TCP    5m

kubectl get endpointslices -l kubernetes.io/service-name=web-svc
# NAME            ADDRESSTYPE   PORTS     ENDPOINTS   AGE
# web-svc-x7k2p   IPv4          <unset>   <unset>     5m     ← Problem!
```

An empty slice does not prove the Service is broken by itself. It tells you the Service selector, the Pod labels, the namespace, or Pod IP assignment is preventing a backend from entering the endpoint set at all. A slice that lists addresses whose `ready` condition is false is a different finding: selection worked and readiness is excluding the backends. The right move is to preserve the chain of evidence: record the Service selector, list the matching Pods, check readiness, and then read the EndpointSlice conditions.

### 3.2 Common Causes of Missing Endpoints

| Symptom | Cause | Debug Command | Solution |
|---------|-------|---------------|----------|
| Slice `ENDPOINTS` is `<unset>` | No Pods match the selector | `kubectl get pods --show-labels` | Fix selector or Pod labels |
| Slice `ENDPOINTS` is `<unset>` | Pods exist only in another namespace | `kubectl get pods -A -l <selector>` | Services select Pods in their own namespace only |
| Slice `ENDPOINTS` is `<unset>` | Matching Pods have no IP yet (Pending) | `kubectl get pods -o wide` | Fix scheduling or image pull |
| Addresses listed, `ready: false` | Readiness probe failing | `kubectl describe endpointslices -l kubernetes.io/service-name=<svc>` | Fix the probe or the dependency it checks |
| No slices at all | The Service has no selector | `kubectl get svc <svc> -o jsonpath='{.spec.selector}'` | Create the EndpointSlice yourself (Part 4) |

Selector problems are especially common after template rewrites because a Deployment can keep creating healthy Pods with labels the Service no longer selects. Namespace mistakes look similar because Services select Pods only in their own namespace, even when the same label exists elsewhere. Readiness problems are subtler because the Pod can be Running and still excluded from normal Service traffic; that is a feature, not a contradiction.

Before running this, what output do you expect if the Service selector is `app: web` but the Pods are labeled `app: api`? You should expect the selector query to return no Pods, and therefore the Service's only EndpointSlice to have no endpoints. If the selector query does return Pods, shift your attention to readiness, ports, and conditions rather than repeatedly recreating the Service.

### 3.3 Debugging Workflow

The workflow below starts with the smallest question and only moves deeper when the previous answer does not explain the failure. That matters during incidents because random command hopping creates contradictory notes and makes handoff harder. Each command either confirms the Service exists, confirms the selector, confirms matching Pods, or checks whether readiness keeps those Pods out of the routable set.

```bash
# Step 1: Does the Service have endpoints?
kubectl get endpointslices -l kubernetes.io/service-name=web-svc
# ENDPOINTS <unset>: go to step 2. Addresses listed: go to step 5.

# Step 2: What does the Service select?
kubectl get svc web-svc -o jsonpath='{.spec.selector}{"\n"}'
# {"app":"web"}

# Step 3: Which Pods carry those labels?
kubectl get pods -l app=web
# "No resources found" means a selection problem

# Step 4: If none, compare with the labels the Pods really have
kubectl get pods --show-labels

# Step 5: Addresses are listed: are they ready?
kubectl describe endpointslices -l kubernetes.io/service-name=web-svc

# Step 6: For not-ready endpoints, read the probe events
kubectl describe pod <pod-name>
```

The workflow deliberately uses the Service selector as a boundary. If `kubectl get pods -l app=web` returns nothing, you have a selection problem; reading conditions will mostly confirm what you already know. If matching Pods exist, then EndpointSlice inspection becomes more valuable because it can reveal port mismatches, condition values, terminating endpoints, or topology information that the old Endpoints view compresses away.

### 3.4 Endpoints with NotReady Pods and EndpointSlice Conditions

Readiness is where many learners first realize that endpoints are not just a list of Pod IPs. Kubernetes can know about a Pod, include a reference to it in discovery data, and still protect clients from it. The legacy object shows this as `NotReadyAddresses`; EndpointSlices express the same idea through conditions that are more precise for service proxies.

```bash
# The legacy view: describe shows both ready and not-ready addresses
kubectl describe endpoints web-svc
# Name:         web-svc
# Subsets:
#   Addresses:          10.244.1.5,10.244.2.8
#   NotReadyAddresses:  10.244.1.12
#   Ports:
#     Name     Port  Protocol
#     ----     ----  --------
#     <unset>  8080  TCP
```

Each endpoint in a slice carries three conditions, and for Pods the EndpointSlice controller sets all three:

- `serving` is the Pod's `Ready` condition: true when its readiness checks pass.
- `terminating` is true from the moment the Pod is deleted (it has a deletion timestamp), usually before its containers exit.
- `ready` is normally "`serving` and not `terminating`". The exception is a Service with `spec.publishNotReadyAddresses: true`, where the controller sets `ready: true` for every selected Pod, whatever its probes say.

Service proxies route new connections to endpoints whose `ready` condition is true. They normally ignore terminating endpoints, but when no ready endpoint is left, kube-proxy falls back to the ones that are both `serving` and `terminating`, so no traffic is lost while a rolling update finishes. The trigger is the absence of ready endpoints, not "every endpoint is terminating": a new Pod that is still starting (not ready, not terminating) does not block the fallback. kube-proxy makes that decision separately for each Service port and IP family. With the `Cluster` traffic policy it looks at that port's endpoints across the cluster; with `Local` it looks only at the endpoints on the node that handles the traffic (the client's node for in-cluster traffic under `internalTrafficPolicy: Local`, the receiving node for external traffic under `externalTrafficPolicy: Local`), so that node can use its own serving-and-terminating Pods even while other nodes have ready ones. That fallback avoids an immediate total outage during aggressive rollouts, but you should still fix the rollout shape so healthy replacements exist before old Pods disappear.

A condition can also be missing. The API defines a missing (nil) `ready` or `serving` as true and a missing `terminating` as false, and kube-proxy reads them that way for every endpoint, whether a controller or a person wrote the slice. A hand-written slice that omits `conditions` therefore receives traffic, which is convenient for an external backend and dangerous if you meant to hold it back: write `ready: false` explicitly when an address must not receive traffic.

`publishNotReadyAddresses` exists for peer discovery. A StatefulSet whose members must find each other before any of them is Ready, a database cluster forming quorum for example, uses a headless Service with this field so DNS returns every member from the start. On a normal client-facing Service it is a mistake, because kube-proxy then sends traffic to Pods whose probes are failing.

When diagnosing a readiness-related outage, keep the human explanation tied to the condition. Say "the Pods are Running but excluded because readiness is false" instead of "Kubernetes lost the Pods." That phrasing prevents the team from deleting random resources and points them toward probe paths, dependency checks, application startup time, or resource pressure. It also maps cleanly to the CKA troubleshooting style, where you need to identify the broken link and correct it directly.

---

## Part 4: Manual Endpoints and External Services

### 4.1 When to Use Manual Endpoints

A Service without a label selector gets no EndpointSlices from the control plane; whoever wants it to route somewhere must create them. This pattern is useful when Kubernetes should provide the stable Service name, policy surface, or DNS name, but the backend does not come from Pods selected in the same namespace. Common examples include a database on virtual machines, a service in another cluster, or a workload you are migrating into Kubernetes piece by piece.

Manual endpoints are powerful because they let workloads use normal Service DNS for resources that Kubernetes does not own. They are risky for the same reason: the control plane cannot infer when an external IP changes, whether the remote process is healthy, or whether a listed address is still safe. If you choose this design, the operational owner of the external resource also owns the automation or runbook that keeps the endpoint data current.

Two restrictions apply to the addresses. They must not be loopback or link-local addresses, and they cannot be the ClusterIP of another Service, because kube-proxy does not support a virtual IP as a destination. The API server also refuses to proxy to endpoints that do not belong to Pods, so `kubectl port-forward service/<name>` fails for a selectorless Service even when clients inside the cluster reach it fine.

### 4.2 Creating a Manual EndpointSlice

Create the Service without a selector, then create one or more EndpointSlices that point at the backend. The Service name and the slice are linked only by the `kubernetes.io/service-name` label, so the slice can have any unique name in the namespace; the convention is the Service name plus a suffix. Set `endpointslice.kubernetes.io/managed-by` to a value that names you or your tool, such as `staff` for slices people maintain with kubectl, and never the controller's own value. The slice's port `name` must match the Service port's `name`, and its `port` is the port the backend really listens on.

```yaml
# external-db.yaml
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
  name: external-db-1                               # Any unique name; Service name as prefix by convention
  labels:
    kubernetes.io/service-name: external-db         # Links the slice to the Service
    endpointslice.kubernetes.io/managed-by: staff   # Who maintains it
addressType: IPv4
ports:
- name: postgres                                    # Must match the Service port name
  protocol: TCP
  port: 5432
endpoints:
- addresses:
  - "192.168.1.100"                                 # Primary database VM
  conditions:
    ready: true
- addresses:
  - "192.168.1.101"                                 # Standby: listed, but held back from traffic
  conditions:
    ready: false
```

First check that the Service name is free in your current namespace:

```bash
kubectl get service external-db
# Error from server (NotFound): services "external-db" not found
```

Go on only when the answer is `NotFound`. If a Service is listed, use another name or namespace: `kubectl create` refuses to overwrite the Service, but it still creates the slice, which adds a backend to that Service.

```bash
kubectl create -f external-db.yaml
# service/external-db created
# endpointslice.discovery.k8s.io/external-db-1 created

kubectl get endpointslices -l kubernetes.io/service-name=external-db
# NAME            ADDRESSTYPE   PORTS   ENDPOINTS                     AGE
# external-db-1   IPv4          5432    192.168.1.100,192.168.1.101   10s

# Pods now reach the database as:
# external-db.default.svc.cluster.local:5432
```

This pattern works because clients only need the Service name and port. They do not care whether the backend IP came from a Pod selector or a human-maintained slice. The danger appears later, when the database moves to a new address and no Kubernetes controller updates the slice. At that point the Service name still resolves, but traffic follows stale endpoint data until someone patches or reapplies the backend list. Failing over to the standby is two separate operations, and your runbook should describe both. First promote the database itself; Kubernetes knows nothing about database roles. Then change the slice in one edit so the new primary is `ready: true` and the former primary is removed or set to `ready: false`, and verify that new connections reach the new primary. Flipping only the standby's condition would leave both addresses ready, and kube-proxy would keep sending some new connections to the former primary.

### 4.3 Legacy Manual Endpoints (Compatibility Only)

Older manifests and many tutorials write an `Endpoints` object with the same name as the selectorless Service instead of an EndpointSlice. That still works on the exam version, but only through compatibility machinery: the EndpointSlice mirroring controller copies the Endpoints object into one or more EndpointSlices labelled `endpointslice.kubernetes.io/managed-by: endpointslicemirroring-controller.k8s.io`, and kube-proxy routes from those copies. Mirroring is deprecated along with the Endpoints API, so write EndpointSlices for new work and recognize this form when you inherit it.

```yaml
# Recognize this form; do not use it for new integrations.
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
  name: legacy-db           # Must match the Service name exactly
subsets:
- addresses:
  - ip: 192.168.1.100
  ports:
  - name: postgres
    port: 5432
```

Creating it prints `Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice`. The control plane mirrors an Endpoints object unless it carries the label `endpointslice.kubernetes.io/skip-mirror: "true"`, carries a leader-election annotation, has no matching Service, or its Service has a selector; it mirrors at most 1000 addresses per subset. The reverse never happens: a Service that you back with a hand-written EndpointSlice has no Endpoints object, so `kubectl get endpoints` returns `NotFound` for it even while traffic flows. That is one more reason not to base a diagnosis on the legacy view.

### 4.4 Manual Endpoints Use Cases

The same technique can give an external HTTPS API a stable in-cluster name. In production, prefer a DNS-based design when the provider gives you a stable hostname, because raw public IPs can change and may represent a load-balanced edge rather than a durable server. An `ExternalName` Service returns a DNS CNAME for that hostname and needs no endpoints at all. Use static endpoint IPs only when your network team can guarantee that those addresses are meant to be targets.

```yaml
# Example: an external API reached through a selectorless Service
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
  - "203.0.113.45"       # Documentation-range address standing in for the provider's IP
```

Exercise scenario: your application team wants `payments-db.default.svc.cluster.local` to point at a managed database outside the cluster. Which approach would you choose here and why: a selectorless Service with a manual EndpointSlice, an ExternalName Service that points at a provider hostname, or moving the database behind an internal load balancer? The best answer depends on who owns address changes, whether clients need a port-level Service abstraction, and whether your network policy or DNS requirements favor one layer over another.

When you design manual endpoint configurations, document ownership as carefully as YAML. A selector-based Service has obvious ownership because the Deployment template controls the selected Pods, but a selectorless Service can become an orphaned name if no one owns the external lifecycle. A good runbook states where the backend address comes from, how to validate it, how to update it, and how to confirm clients are reaching the intended service; the `managed-by` label points readers to that runbook's owner.

---

## Part 5: Headless Services

### 5.1 What Is a Headless Service?

A headless service explicitly has no `ClusterIP`. Instead of returning a single virtual IP, cluster DNS returns the individual backend addresses so that clients can connect directly to selected Pods. kube-proxy does not handle headless Services at all, so there is no proxy-level load balancing. This is most useful when the client must know the identity of the backend rather than treating all replicas as interchangeable.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: headless-svc
spec:
  clusterIP: None          # This makes it headless
  selector:
    app: web
  ports:
  - port: 80
```

The distinction is not "headless means no Service." The Service still defines a name, selector, and ports; it simply opts out of the ClusterIP load-balancing abstraction. `clusterIP: None` is a special value, not the same as leaving the field unset, and it can only be set when the Service is created. For StatefulSets, that is exactly what you want because `pod-0`, `pod-1`, and `pod-2` may have different identities, storage, replication roles, or quorum responsibilities. For a stateless web frontend, it is often unnecessary because most clients should not care which replica answered.

> **What would happen if**: You set `clusterIP: None` on a Service. A pod does `nslookup` on that service name. Instead of getting one IP, it gets three. Why is this useful, and when would you NOT want this behavior?

The useful part is direct discovery: a client library can see all available backends and choose according to its own protocol rules. The risky part is that you have shifted load-balancing responsibility away from Kubernetes service proxying and toward the client. If the client caches DNS forever, chooses poorly, or cannot retry across returned addresses, a headless Service can expose more failure modes than a regular ClusterIP Service.

### 5.2 Headless Service Behavior

For a headless Service with a selector, the control plane creates EndpointSlices as for any other selector Service, and DNS answers from them with A or AAAA records that point directly at the Pods. For a headless Service without a selector, the control plane creates no EndpointSlices; DNS returns A or AAAA records for the ready endpoints of whatever slices you create, and the Service's `port` must match its `targetPort`. Both objects have `clusterIP: None`, but only one has a selector Kubernetes can reconcile; without it, you must provide the discovery data yourself.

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
        IP -->|kube-proxy load balances| P1[Pod 1 or Pod 2]
    end
    subgraph Headless Service
        C2[Client] -->|DNS resolves directly to A records| PIP[10.244.1.5 \n 10.244.2.8]
        PIP -->|Client manages connection directly| P2[Specific Pod]
    end
```

This behavior explains why headless Services pair naturally with StatefulSets. When a StatefulSet names the headless Service in `spec.serviceName`, each Pod gets a hostname and that Service as its subdomain, the EndpointSlice controller copies the hostname into the endpoint's `hostname` field, and DNS serves a per-Pod record such as `kafka-0.kafka-headless.default.svc.cluster.local`. That directness is valuable for databases, message brokers, and clustered systems that have leader, follower, shard, or replica identities.

### 5.3 Headless Service Use Cases

| Use Case | Why Headless? |
|----------|---------------|
| StatefulSets | Need to address specific pods (pod-0, pod-1) |
| Client-side load balancing | Client needs all IPs to implement custom balancing |
| Service discovery | Discover all backend instances |
| Database clusters | Need direct connection to specific node |

Choose a headless Service when backend identity is part of the protocol, not just an implementation detail. If every replica is equivalent, a regular ClusterIP Service keeps client behavior simpler and lets Kubernetes handle proxy selection. If the client must choose a leader, connect to a shard owner, or list all peers, direct DNS records may be the right interface.

### 5.4 Headless Service Endpoints

Endpoints still matter for headless Services because DNS needs to know which backend records to return. A selector-based headless Service uses the same reconciliation chain as other selector Services, and DNS answers only with endpoints whose `ready` condition is true, unless the Service sets `publishNotReadyAddresses: true`. You can inspect the slices and then test DNS from inside the cluster to confirm whether clients will see individual Pod addresses.

```bash
# The slices still track the Pods
kubectl get endpointslices -l kubernetes.io/service-name=headless-svc
# NAME                 ADDRESSTYPE   PORTS   ENDPOINTS                                     AGE
# headless-svc-q8t4n   IPv4          80      10.244.1.5,10.244.2.8,10.244.1.12            2m

# DNS returns one A record per ready Pod (use the full name with BusyBox)
kubectl run test --rm -i --image=busybox:1.36 --restart=Never -- \
  nslookup headless-svc.default.svc.cluster.local
# Name:    headless-svc.default.svc.cluster.local
# Address: 10.244.1.5
# Name:    headless-svc.default.svc.cluster.local
# Address: 10.244.2.8
# Name:    headless-svc.default.svc.cluster.local
# Address: 10.244.1.12
```

BusyBox `nslookup` exit code is unreliable: it can exit non-zero when the IPv6 (AAAA) lookup finds nothing even though the IPv4 answer is complete, so judge success by the printed `Address:` lines for the intended name, not by the exit code. Use a fully qualified name with it, and use a netshoot pod for `host` or `dig` if you need a clean exit status. CoreDNS itself answers from the current EndpointSlices: a default kubeadm cluster's Corefile turns off success and denial caching for the cluster domain, so a fresh lookup reflects a readiness change within seconds, once the controller has updated the slice and CoreDNS's watch has seen it. The records still carry a 30-second TTL, so a cache downstream of CoreDNS, such as a node-local DNS cache or the client library's own resolver cache, can keep returning the old set for up to that long.

DNS tests are most meaningful when run from inside the cluster because cluster DNS names and search paths are meant for Pods. If you test from your laptop, you may be querying a completely different resolver that knows nothing about `svc.cluster.local`. A CKA troubleshooting answer should be precise about vantage point: inspect Kubernetes objects with `kubectl`, then test in-cluster name resolution with a temporary Pod.

---

## Part 6: Service Topology and Topology Hints

### 6.1 Topology-Aware Routing

EndpointSlices carry the topology data that locality-aware routing needs. For each Pod endpoint the controller records `nodeName` and, when the node has a `topology.kubernetes.io/zone` label, `zone`. When a Service asks for locality, the controller adds `hints` to each endpoint, `forZones` for zone preference and `forNodes` for node preference, and kube-proxy on each node filters the endpoints it routes to by those hints. The feature does not guarantee that all traffic stays local, because Kubernetes must balance locality against availability, endpoint distribution, and Service configuration.

```yaml
# EndpointSlice endpoint with hints, as the controller writes them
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
  zone: us-east-1a          # Where the Pod runs
  hints:
    forZones:
    - name: us-east-1a      # Clients in this zone should use this endpoint
```

The important word is "prefer." A hint tells a proxy which endpoints are suitable for a locality-aware choice, but it is not a hard security boundary or a replacement for network policy. If a zone has no healthy endpoint, or if the distribution would make routing unsafe, Kubernetes still sends traffic elsewhere. Treat hints as an optimization signal, not as a correctness requirement.

### 6.2 Enabling Topology-Aware Routing

Two mechanisms ask for locality, and older examples often show only the first. The `service.kubernetes.io/topology-mode: Auto` annotation (Topology Aware Routing) makes the controller allocate endpoints to zones in proportion to each zone's allocatable CPU, with safeguards: it sets no hints when there are fewer endpoints than zones, when it cannot reach a balanced allocation, or when any node lacks a zone label or allocatable CPU, and it works best with at least three endpoints per zone. The Service field `spec.trafficDistribution` is simpler and more predictable: with `PreferSameZone`, every endpoint in a zone serves that zone's clients and traffic leaves the zone only when it has no endpoint; with `PreferSameNode`, the proxy prefers endpoints on the client's own node, then the same zone, then the whole cluster.

```yaml
# Preferred today: the trafficDistribution field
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
# Older mechanism: the topology-mode annotation (takes precedence over the field when set to Auto)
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

Three precedence rules keep the mechanisms apart. If the annotation is set to `Auto`, it wins over `trafficDistribution`. If `internalTrafficPolicy` or `externalTrafficPolicy` is `Local`, that strict policy wins over `trafficDistribution` for the matching kind of traffic. Hints from the annotation are not used on a Service with `internalTrafficPolicy: Local`. With `trafficDistribution`, preventing overload is your job: spread the Pods with topology spread constraints, or run a Deployment per zone when zones see different load.

> **Feature-state snapshot — as of 2026-12, Kubernetes 1.37. These states change between releases; check the feature-gates reference before relying on them.** <!-- exam-version-literal: example 1.37 -->

| Mechanism | State on the exam version | Notes |
|-----------|---------------------------|-------|
| `trafficDistribution: PreferSameZone` and `PreferSameNode` | GA since 1.35 (`PreferSameTrafficDistribution`, gate locked on) <!-- exam-version-literal: historical 1.35 --> | The field itself has been GA since 1.33 <!-- exam-version-literal: historical 1.33 --> |
| `trafficDistribution: PreferClose` | Deprecated alias for `PreferSameZone` since 1.35 <!-- exam-version-literal: historical 1.35 --> | Setting it returns a deprecation warning |
| `service.kubernetes.io/topology-mode: Auto` | GA (the `TopologyAwareHints` gate went GA in 1.33 and has since been removed) <!-- exam-version-literal: historical 1.33 --> | Docs say it may be deprecated in favor of the field |
| v1 Endpoints API and EndpointSlice mirroring | Deprecated since 1.33, still served <!-- exam-version-literal: historical 1.33 --> | API server warns on every Endpoints request |

Which approach would you choose here and why: same-zone preference for a latency-sensitive internal API, or ordinary cluster-wide balancing for a tiny service with one replica per region? Same-zone preference makes sense when you have enough healthy endpoints per zone and cross-zone traffic has measurable cost or latency. Ordinary balancing is simpler when replicas are sparse, traffic is low, or reliability would suffer if locality rules narrow the eligible backend set too much.

---

## Patterns & Anti-Patterns

### Patterns

Use selector-based Services for normal Pod-backed workloads because they let Kubernetes own endpoint reconciliation. This pattern works best when Deployment labels are stable, readiness probes represent real serving ability, and the Service selector is intentionally narrow but not version-specific. It scales operationally because the controller updates EndpointSlices as Pods come and go, while your runbook stays focused on labels and readiness.

Use EndpointSlices as the primary diagnostic view. The legacy Endpoints command is familiar, but it is deprecated, hides terminating state, flattens dual-stack Services, and its controller truncates large ones. EndpointSlices let you inspect ready, serving, terminating, node, zone, and address family data in one place, which is exactly the information you need when traffic behaves differently across rollouts, zones, or IP families.

Use headless Services when backend identity is part of the protocol. StatefulSets, peer discovery systems, and client-side load balancers often need direct backend records instead of a single virtual IP. The pattern works when clients understand multiple DNS answers and can retry intelligently, but it is a poor fit for simple stateless clients that expect Kubernetes to hide backend choice.

Use selectorless Services with manually managed EndpointSlices only when an external lifecycle owns the backend. A manual slice can be clean and useful when a database, appliance, or other cluster cannot be selected as Pods in the namespace. The pattern needs explicit ownership, recorded in the `managed-by` label and a runbook, because Kubernetes will not discover, health-check, or update those addresses automatically.

### Anti-Patterns

Do not treat a Running Pod as proof that Service routing is healthy. Running only means the containers have started and not exited; readiness determines whether a Pod should receive normal Service traffic. The better alternative is to compare Pod status, readiness, EndpointSlice conditions, and Service selector matches before changing any workload objects.

Do not build new automation on the legacy Endpoints API. It is deprecated, its controller truncates Services above 1000 endpoints, and it has no object at all for Services backed by hand-written EndpointSlices. The better alternative is to read EndpointSlices through the discovery API, gather all slices with the Service label, and merge duplicates.

Do not use a headless Service as a casual performance tweak. Direct DNS answers can make clients responsible for balancing, caching, retrying, and handling backend churn, and many simple clients do those things badly. The better alternative is to use regular ClusterIP Services unless backend identity is a genuine requirement of the application protocol.

Do not leave manual endpoints undocumented. A selectorless Service can look like a normal Kubernetes abstraction while secretly depending on a spreadsheet, a ticket, or a person remembering to update an IP address. The better alternative is a clear `managed-by` value, a runbook, and preferably automation that owns updates to the manual EndpointSlices.

---

## Decision Framework

Start with the workload source. If the backend is a normal set of Pods in the same namespace, use a selector-based Service and let Kubernetes create EndpointSlices automatically. If the backend is outside Kubernetes or outside the namespace selector model, use a selectorless Service and create the EndpointSlices deliberately, or an ExternalName Service when the backend has a stable DNS name. If backend identity matters to clients, consider a headless Service; if identity does not matter, prefer ClusterIP because it keeps client behavior simpler.

Next evaluate scale and metadata needs. Whatever the Service's size, read EndpointSlices first; legacy Endpoints output is at most a compatibility glance, and for a large Service, dual-stack Service, topology-aware design, or rollout involving terminating endpoints it omits or flattens exactly the details you need. This distinction is especially important on the exam because the most familiar command is not always the most complete explanation.

Finally evaluate who owns correctness after deployment. Selector-based Services have controller ownership, readiness-based admission, and automatic reconciliation. Manual EndpointSlices need external ownership and a tested update process. Headless Services need clients that can handle multiple records and backend churn. Locality preferences need enough endpoints per zone or node to preserve availability while improving locality. A good design answer names the owner of each moving part, not just the YAML field that enables it.

Use that framework during troubleshooting as well as design. If a Service has a selector, your first hypothesis should be reconciliation: labels, namespaces, Pod IPs, readiness, and EndpointSlice conditions. If a Service lacks a selector, your first hypothesis should be ownership: who created the slices, whether the `kubernetes.io/service-name` label and port names connect them to the Service, and whether the external address is still valid. If a Service is headless, your first hypothesis should include client behavior because DNS exposes multiple backends instead of hiding selection behind a virtual IP.

---

## Did You Know?

- **EndpointSlices became stable in Kubernetes 1.21, and the Endpoints API was deprecated in 1.33:** the discovery API is not experimental; it is what kube-proxy and CoreDNS read, while the legacy object stays only for compatibility. <!-- exam-version-literal: historical 1.21 1.33 -->
- **The Endpoints controller truncates above 1,000 addresses:** it keeps at most 1,000 endpoints in the legacy object it maintains for a selector Service and marks it with `endpoints.kubernetes.io/over-capacity: truncated`, a warning that legacy readers see only part of the backend set.
- **A controller-made EndpointSlice holds at most 100 endpoints by default:** the controller creates additional slices as Services grow, and each endpoint it writes carries exactly one address, reducing the update payload when one Pod changes.
- **An empty selector Service still gets a slice:** when no Pod matches, the controller keeps one placeholder EndpointSlice with no endpoints, which `kubectl get endpointslices` prints with `<unset>` endpoints.
- **EndpointSlice conditions distinguish readiness from termination:** `ready`, `serving`, and `terminating` let service proxies reason about rollout edge cases that the legacy object cannot describe at all.

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| **Slice not linked to the Service** | A manual EndpointSlice is created without the `kubernetes.io/service-name` label, or with a typo in it. | Set the label to the Service name exactly, then verify with `kubectl get endpointslices -l kubernetes.io/service-name=<svc>`. |
| **Port name mismatch** | The manual slice's port `name` differs from the Service port's `name`, so the proxy finds no endpoint for that port. | Use the same port name in the Service and the slice, and the backend's real port number in the slice. |
| **Selector typo** | A Deployment template label changes, but the Service selector still points at the old label set. | Compare `kubectl get svc <name> -o jsonpath='{.spec.selector}'` with `kubectl get pods --show-labels`, then fix the selector or labels intentionally. |
| **Trusting a populated `ENDPOINTS` column** | The `kubectl get endpointslices` table lists not-ready addresses too. | Read conditions with `kubectl describe endpointslices -l kubernetes.io/service-name=<svc>` or a JSONPath query on `.conditions.ready`. |
| **Ignoring not-ready endpoints** | Engineers assume Running Pods are routable and overlook readiness probe failures. | Inspect EndpointSlice conditions, then debug the readiness probe path, dependency, or startup timing. |
| **Diagnosing from the legacy Endpoints view** | Older runbooks query only the deprecated object and miss truncation, terminating state, or slices without an Endpoints object. | Use EndpointSlices as the source of truth; read Endpoints only as a compatibility glance. |
| **Writing new manual Endpoints objects** | Tutorials predate the deprecation, and mirroring hides the cost. | Create the EndpointSlice directly, with `kubernetes.io/service-name` and a `managed-by` value of your own. |
| **Omitting conditions on a held-back address** | Authors assume a missing `ready` means not ready. | A missing `ready` counts as true; write `ready: false` for an address that must not receive traffic. |
| **Forgetting selectorless headless rules** | A headless Service without a selector is expected to auto-discover backends, but no controller can infer them. | Create the EndpointSlice manually, keep `port` equal to `targetPort`, then test DNS from an in-cluster Pod. |

---

## Quiz

<details>
<summary>1. You deploy a new version of your app and <code>kubectl get endpointslices -l kubernetes.io/service-name=my-svc</code> suddenly shows <code>&lt;unset&gt;</code> endpoints, even though <code>kubectl get pods</code> shows 3 pods in Running state. The previous version worked fine. What is your debugging process?</summary>

An empty slice means no Pod is selected at all, so start with selection rather than readiness: a not-ready Pod would still be listed, with `ready: false`. Compare the Service selector (`kubectl get svc my-svc -o jsonpath='{.spec.selector}'`) with the labels on the new Pods (`kubectl get pods --show-labels`); a changed template label is the usual cause. Also confirm the Pods are in the Service's namespace and have IPs. Once the slice lists addresses, check their conditions and confirm the target port still matches what the container listens on. This process diagnoses routing failures by following the Service-to-endpoint chain instead of guessing from application symptoms.

</details>

<details>
<summary>2. Your company has a PostgreSQL database running on a VM at 192.168.1.50, outside the Kubernetes cluster. You want pods to reach it as <code>external-db.default.svc.cluster.local:5432</code>. How do you set this up, and what happens if the database IP changes?</summary>

Create a Service without a selector, with a named port such as `postgres` on 5432, and an EndpointSlice labelled `kubernetes.io/service-name: external-db` and `endpointslice.kubernetes.io/managed-by` with a value of your own, whose port has the same name and whose single endpoint is `192.168.1.50`. A legacy Endpoints object with the Service's name also works through the deprecated mirroring controller, but new work should write the slice. If the database IP changes, Kubernetes will not update it, because no selector points to a Pod set; the owner named in `managed-by` needs automation or a runbook that updates the slice and verifies clients still connect through the Service name.

</details>

<details>
<summary>3. You run <code>kubectl describe endpointslices -l kubernetes.io/service-name=my-svc</code> and see one of three endpoints with <code>Ready: false</code>. A colleague says "just delete the not-ready pod to fix it." Is this the right approach? What should you investigate first?</summary>

Deleting the Pod may temporarily create a replacement, but it does not explain why Kubernetes excluded the backend from Service traffic. The Pod is selected and has an IP, so it appears in discovery data, yet its readiness checks fail, so `serving` and `ready` are false. First inspect readiness probe events in `kubectl describe pod`, application logs, the configured probe path and port, and any dependency the probe checks. Kubernetes is doing the protective thing here, so the fix should target the readiness failure rather than bypassing the signal.

</details>

<details>
<summary>4. Your cluster has a Service backed by 3,000 pods. An old monitoring tool reports only 1,000 backends and the Endpoints object carries an annotation you have not seen before. kube-proxy routes fine. What is happening, and what should the tool do?</summary>

The Endpoints controller stores at most 1,000 endpoints in the legacy object it maintains, so it truncated this one and set `endpoints.kubernetes.io/over-capacity: truncated`. kube-proxy reads EndpointSlices, which hold every backend in slices of up to 100 endpoints by default, so routing is unaffected; only readers of the deprecated object see a partial set. The tool should list EndpointSlices with the `kubernetes.io/service-name` label, merge all slices and drop duplicates. Raising a limit or splitting the Service would treat the symptom instead of the reader.

</details>

<details>
<summary>5. You are deploying a StatefulSet for a Kafka cluster where each broker needs to be individually addressable. A regular ClusterIP Service gives you a single virtual IP. How do you configure DNS so that producers can connect to <code>kafka-0</code>, <code>kafka-1</code>, and <code>kafka-2</code> individually?</summary>

Create a headless Service by setting `clusterIP: None`, and set that Service as the StatefulSet `serviceName`. Each Pod then gets its own hostname with the Service as subdomain, the EndpointSlice records that hostname, and cluster DNS publishes per-Pod records such as `kafka-0.kafka-headless.default.svc.cluster.local`. If brokers must find each other before they are Ready, add `publishNotReadyAddresses: true` to that headless Service. A regular ClusterIP Service would hide the backend choice, which is useful for stateless applications but wrong when each backend has a distinct role.

</details>

<details>
<summary>6. You are reviewing a hand-written EndpointSlice for an external backend. One endpoint has no <code>conditions</code> block at all. A junior engineer says kube-proxy will drop it because it is not marked ready. Are they correct?</summary>

No. The API defines a missing `ready` or `serving` condition as true and a missing `terminating` condition as false, and kube-proxy applies that reading to every endpoint, hand-written or controller-made. The endpoint therefore receives traffic. If the address was meant to be held back, for example a standby database, the slice must say `ready: false` explicitly. Writing the conditions out is clearer for the next reader either way.

</details>

<details>
<summary>7. During a traffic spike, your application auto-scales to 1,200 pods. Metrics show that 200 of the newest pods receive zero traffic from a legacy ingress controller, while in-cluster clients reach all of them. You notice an <code>endpoints.kubernetes.io/over-capacity: truncated</code> annotation. What is the root cause, and how do you route traffic to the stranded pods?</summary>

The ingress controller reads the deprecated Endpoints API, and the backend set crossed the Endpoints controller's 1,000-endpoint limit, so the object lists only 1,000 Pods. In-cluster clients go through kube-proxy, which reads EndpointSlices and sees every Pod. The stranded Pods are healthy; they are invisible to the legacy reader. The fix is an ingress controller version or configuration that reads EndpointSlices, not more replicas or a second Service.

</details>

<details>
<summary>8. During an aggressive rolling update, you observe a brief window where all pods behind a Service are terminating, yet kube-proxy still routes new connections to them. The endpoints show <code>serving: true</code> and <code>terminating: true</code>. Is this a bug in the proxy or intended behavior?</summary>

This is intended fallback behavior. Service proxies normally ignore terminating endpoints, but when no ready endpoint is left for that Service port (on the node handling the traffic, under a `Local` policy), kube-proxy routes to those that are both serving and terminating, so traffic is not dropped outright while replacements start; replacement Pods that are not yet ready do not prevent the fallback. The real fix is not to depend on that edge case: change the rollout settings so replacement Pods become Ready before the old ones start terminating. The EndpointSlice conditions let you distinguish this controlled fallback from a mysterious proxy bug.

</details>

---

## Hands-On Exercise

**Task**: Build the endpoint chain on a real cluster and break it in the ways this module describes: watch readiness remove an endpoint from the routable set, see how `publishNotReadyAddresses` changes the conditions, diagnose an empty slice, back a selectorless Service with a manual EndpointSlice, meet the legacy Endpoints path and its mirroring, and compare normal routing with headless DNS.

This exercise was NOT EXECUTED for this revision of the lesson. Each task states the expected result, derived from the Kubernetes 1.37 and kind v0.33.0 behaviour cited in Sources, not from a recorded run: record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

This exercise runs in a disposable [kind](https://kind.sigs.k8s.io/) cluster that the Setup block creates for this run only. You need Docker with a running daemon (every `kind` command in this exercise selects kind's Docker provider), kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that Docker answers, and records the ID of the Docker daemon that answered, writes it to a `docker-id` file in the run directory before creating the cluster, and so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. It then creates the `endpoints-lab` namespace. <!-- exam-version-literal: example 1.36 1.38 -->

The block defines five helpers. `eplab` runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, the `endpoints-lab` namespace, and a `kubectl` cache directory inside the run directory on every call, so discovery and HTTP caches for this cluster never land in your home directory. `eplab_wait <expected output> <command...>` runs a command every 2 seconds for about a minute and passes only when the command exits 0 and its output equals the expected text exactly; a failing command can never pass, even when the expected text is empty. `eplab_title <service>` fetches the Service's page from the BusyBox client Pod that Task 1 creates and prints the page's `<title>` line; it fails when `kubectl exec` or `wget` fails, so a refused or timed-out request never prints a title. `eplab_count <arguments>` runs `eplab` and prints how many words its output has, for example how many addresses a JSONPath query returns; it fails when `kubectl` fails, so an error can never count as zero. Controllers, probes, kube-proxy and CoreDNS apply changes after your command returns, which is why the tasks wait for a result instead of reading once. `eplab_must_fail` checks that a command fails and its output contains the expected text.

```bash
eplab() {
  command kubectl --kubeconfig "${EPLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$EPLAB_DIR/cache" \
    --context "kind-${EPLAB_CLUSTER:?run the Setup block first}" --namespace endpoints-lab "$@"
}
eplab_wait() {  # usage: eplab_wait <expected output> <command> [arguments]
  local want=$1 out rc attempt
  shift
  for attempt in {1..30}; do
    rc=0
    out=$("$@" 2>/dev/null) || rc=$?
    if [[ $rc -eq 0 && $out == "$want" ]]; then
      echo "PASS: $want"
      return 0
    fi
    sleep 2
  done
  rc=0
  out=$("$@") || rc=$?
  echo "FAIL: expected '$want', got exit $rc and output '$out': $*" >&2
  return 1
}
eplab_title() {  # usage: eplab_title <service name>
  local page
  page=$(eplab exec client -- wget -qO- -T 2 "http://$1") || return 1
  grep -o '<title>.*</title>' <<<"$page"
}
eplab_count() {  # usage: eplab_count <eplab arguments>; prints how many words the output has
  local out
  out=$(eplab "$@") || return 1
  wc -w <<<"$out" | tr -d ' '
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
eplab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${EPLAB_CREATED:-} || -n ${EPLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${EPLAB_CLUSTER:-unknown}'; run the entire Cleanup block below in this shell before retrying Setup. If cluster creation failed, follow the recovery steps just after Setup instead." >&2; false
elif [[ -z $eplab_minor || $eplab_minor -lt 36 || $eplab_minor -gt 38 ]]; then
  echo "kubectl client minor '${eplab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! docker info >/dev/null 2>&1; then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif ! EPLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $EPLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset EPLAB_DOCKER_ID; false
else
  EPLAB_DIR=$(mktemp -d /tmp/cka-eplab.XXXXXXXX) &&
    EPLAB_CLUSTER=cka-eplab-$(printf %s "${EPLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$EPLAB_DOCKER_ID" > "$EPLAB_DIR/docker-id" &&
    printf 'EPLAB_DIR=%s\nEPLAB_CLUSTER=%s\nEPLAB_DOCKER_ID=%s\n' "$EPLAB_DIR" "$EPLAB_CLUSTER" "$EPLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$EPLAB_CLUSTER" \
      --kubeconfig "$EPLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    EPLAB_CREATED=true &&
    command kubectl --kubeconfig "$EPLAB_DIR/kubeconfig" --cache-dir "$EPLAB_DIR/cache" \
      --context "kind-$EPLAB_CLUSTER" create namespace endpoints-lab &&
    eplab version
fi
```

Continue only when the block printed the `EPLAB_DIR=...`, `EPLAB_CLUSTER=...` and `EPLAB_DOCKER_ID=...` lines, kind reported the cluster ready, `namespace/endpoints-lab created` appeared, and `eplab version` shows a server version of `v1.37.0`. If the namespace step fails, the cluster is still this run's and the Cleanup block below removes it. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the empty directory with `kept_id=$(<"$EPLAB_DIR/docker-id"); rm -f "$EPLAB_DIR/docker-id" && rmdir "$EPLAB_DIR" && unset EPLAB_DIR EPLAB_CLUSTER EPLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$EPLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$EPLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `EPLAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$EPLAB_DIR/kubeconfig"; kept_id=$(<"$EPLAB_DIR/docker-id"); rm -f "$EPLAB_DIR/docker-id" && rmdir "$EPLAB_DIR" && unset EPLAB_DIR EPLAB_CLUSTER EPLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$EPLAB_DIR/docker-id"; false; }`.

`eplab` refuses to run when `EPLAB_DIR` or `EPLAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `EPLAB_DIR: run the Setup block first` and runs nothing.

### Task 1: Build the Chain and Read Both Views

Create an nginx Deployment whose readiness you can switch off by hand, a BusyBox client Pod, and a Service. The lab uses two small public images pinned by tag: `nginx:1.30` because it serves a page with a recognizable title on port 80 and ships the `sh`, `test`, `touch` and `rm` commands the readiness probe and Task 2 use, and `busybox:1.36` because it is a minimal client with `wget` and `nslookup`. The readiness probe passes while the file `/tmp/drain` does not exist in the container, and it runs every 2 seconds, so creating that file takes a Pod out of the routable set within seconds without restarting anything.

```bash
eplab apply -f - <<'EOF'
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
EOF
eplab run client --image=busybox:1.36 --restart=Never -- sleep 86400
eplab wait --for=condition=Available deployment/web --timeout=120s
eplab wait --for=condition=Ready pod/client --timeout=120s
eplab expose deployment web --port=80
```

Expected: `deployment.apps/web created`, `pod/client created`, `deployment.apps/web condition met`, `pod/client condition met`, and `service/web exposed`. If a wait times out, run `eplab get pods` and `eplab describe pod <name>` before continuing; an image pull failure here is an environment problem, not part of the exercise.

```bash
eplab_wait 'true true true' eplab get endpointslices -l kubernetes.io/service-name=web \
  -o jsonpath='{.items[*].endpoints[*].conditions.ready}'
eplab_wait 3 eplab_count get endpoints web -o jsonpath='{.subsets[*].addresses[*].ip}'
eplab get endpointslices -l kubernetes.io/service-name=web
eplab get endpointslices -l kubernetes.io/service-name=web \
  -o jsonpath='{range .items[*]}{.metadata.labels.endpointslice\.kubernetes\.io/managed-by} {.addressType} {.ports[*].port}{"\n"}{end}'
eplab get endpointslices -l kubernetes.io/service-name=web \
  -o jsonpath='{range .items[*].endpoints[*]}{.targetRef.name} ready={.conditions.ready} serving={.conditions.serving} terminating={.conditions.terminating} zone={.zone}{"\n"}{end}'
eplab get endpoints web
eplab_wait '<title>Welcome to nginx!</title>' eplab_title web
```

Expected results:

- `PASS: true true true` once the EndpointSlice controller has written the new Service's slice, and `PASS: 3` once the separate Endpoints controller has written the legacy object; the two controllers work independently, so neither read proves the other.
- One slice named `web-<suffix>` with `ADDRESSTYPE` `IPv4`, `PORTS` `80` and three `10.244.x.y` Pod IPs in `ENDPOINTS`.
- `endpointslice-controller.k8s.io IPv4 80`: the built-in controller made this slice.
- Three lines of the form `web-<hash>-<suffix> ready=true serving=true terminating=false zone=`. The zone is empty because kind's node carries no `topology.kubernetes.io/zone` label, so no topology hints could be computed in this cluster.
- `Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice`, then a table row `web` with the same three addresses as `<ip>:80`.
- `PASS: <title>Welcome to nginx!</title>`, usually on the first try; the wait covers the moment before kube-proxy has programmed the new Service on the node.

### Task 2: Watch Readiness Remove an Endpoint, Then Publish It Anyway

Take one Pod out of service by failing its readiness probe, read the conditions, then see what `publishNotReadyAddresses` does to them. Before you run it, predict which of the three conditions change for the drained Pod and whether its address stays in the slice.

```bash
eplab_pod=$(eplab get pods -l app=web -o jsonpath='{.items[0].metadata.name}') && [[ -n $eplab_pod ]] && echo "$eplab_pod"
eplab_ready="{.items[*].endpoints[?(@.targetRef.name==\"$eplab_pod\")].conditions.ready}"
eplab_serving="{.items[*].endpoints[?(@.targetRef.name==\"$eplab_pod\")].conditions.serving}"
eplab exec "$eplab_pod" -- touch /tmp/drain
eplab_wait false eplab get endpointslices -l kubernetes.io/service-name=web -o jsonpath="$eplab_ready"
eplab get pod "$eplab_pod"
eplab get endpointslices -l kubernetes.io/service-name=web \
  -o jsonpath='{range .items[*].endpoints[*]}{.targetRef.name} ready={.conditions.ready} serving={.conditions.serving} terminating={.conditions.terminating}{"\n"}{end}'
eplab_wait 2 eplab_count get endpoints web -o jsonpath='{.subsets[*].addresses[*].ip}'
eplab get endpoints web
```

Expected results: the name of one `web-...` Pod, then `PASS: false`. `get pod` shows `READY` `0/1` with `STATUS` `Running` and no restarts: a readiness failure never restarts a container. The drained Pod's line reads `ready=false serving=false terminating=false` and the other two still read `ready=true serving=true terminating=false`, so the address is still in the slice, only excluded. `PASS: 2` follows once the Endpoints controller has moved the Pod to the legacy object's not-ready list; then `get endpoints web` prints the deprecation warning and lists only two `<ip>:80` addresses, because its `ENDPOINTS` column shows ready addresses only.

```bash
eplab patch service web --type=merge -p '{"spec":{"publishNotReadyAddresses":true}}'
eplab_wait true eplab get endpointslices -l kubernetes.io/service-name=web -o jsonpath="$eplab_ready"
eplab get endpointslices -l kubernetes.io/service-name=web -o jsonpath="$eplab_serving{\"\n\"}"
eplab patch service web --type=merge -p '{"spec":{"publishNotReadyAddresses":false}}'
eplab_wait false eplab get endpointslices -l kubernetes.io/service-name=web -o jsonpath="$eplab_ready"
```

Expected results: `service/web patched`, then `PASS: true` and `false`: with `publishNotReadyAddresses` the controller marks the drained endpoint `ready` although `serving` still reports the failing probe, so kube-proxy would send it traffic. After the second patch, `service/web patched` and `PASS: false` again. Now restore the Pod and prove all three endpoints are ready again.

```bash
eplab exec "$eplab_pod" -- rm /tmp/drain
eplab_wait true eplab get endpointslices -l kubernetes.io/service-name=web -o jsonpath="$eplab_ready"
eplab_wait 'true true true' eplab get endpointslices -l kubernetes.io/service-name=web \
  -o jsonpath='{.items[*].endpoints[*].conditions.ready}'
```

Expected results: `PASS: true`, then `PASS: true true true`. Do not continue until both pass; the later tasks expect three ready endpoints.

### Task 3: Diagnose an Empty Slice

`kubectl create service clusterip` writes a selector `app=<service name>`, which matches nothing here. Use it to produce the classic empty Service, diagnose it with the workflow from Part 3, then fix the selector in place.

```bash
eplab create service clusterip broken --tcp=80:80
eplab_wait IPv4 eplab get endpointslices -l kubernetes.io/service-name=broken -o jsonpath='{.items[*].addressType}'
eplab_wait '' eplab get endpointslices -l kubernetes.io/service-name=broken \
  -o jsonpath='{.items[*].endpoints[*].addresses[*]}'
eplab get endpointslices -l kubernetes.io/service-name=broken
eplab get svc broken -o jsonpath='{.spec.selector}{"\n"}'
eplab get pods -l app=broken
eplab get pods --show-labels
```

Expected results: `service/broken created`, then `PASS: IPv4` once the controller has written the Service's one slice, and `PASS: ` (an empty expected output, reached only when the command succeeds): the slice exists and holds no addresses. The table shows one slice `broken-<suffix>` with `ADDRESSTYPE` `IPv4`, `PORTS` `<unset>` and `ENDPOINTS` `<unset>`. The selector is `{"app":"broken"}`, `get pods -l app=broken` prints `No resources found in endpoints-lab namespace.`, and the label listing shows the `web` Pods labelled `app=web` and the client labelled `run=client`.

<details>
<summary>Solution</summary>

```bash
eplab set selector service broken app=web
eplab_wait 'true true true' eplab get endpointslices -l kubernetes.io/service-name=broken \
  -o jsonpath='{.items[*].endpoints[*].conditions.ready}'
eplab get endpointslices -l kubernetes.io/service-name=broken
```

Expected results: `service/broken selector updated`, then `PASS: true true true`, and a slice with `PORTS` `80` and three Pod IPs. Nothing about the Pods changed; the Service simply started selecting them. Recreating the Service with `kubectl expose deployment web` would also work, because `expose` copies the Deployment's selector.

</details>

### Task 4: Back a Selectorless Service With a Manual EndpointSlice

Give a backend outside the Service's selector a stable name. A real lab would point at a VM or a managed database; here one `web` Pod's IP stands in for that external address, so the test can succeed inside the cluster. The heredoc is unquoted on purpose, so Bash puts the IP into the manifest.

```bash
eplab_ip=$(eplab get pod "$eplab_pod" -o jsonpath='{.status.podIP}') && [[ -n $eplab_ip ]] && echo "$eplab_ip"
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
  - "$eplab_ip"
  conditions:
    ready: true
EOF
eplab get endpointslices -l kubernetes.io/service-name=external-web
eplab_wait '<title>Welcome to nginx!</title>' eplab_title external-web
eplab_must_fail 'endpoints "external-web" not found' eplab get endpoints external-web
```

Expected results: the Pod IP, then `service/external-web created` and `endpointslice.discovery.k8s.io/external-web-1 created`. The slice table shows `external-web-1`, `IPv4`, `80` and the one IP. `PASS: <title>Welcome to nginx!</title>`: kube-proxy routed the Service to the hand-written endpoint. The last command runs through `eplab_must_fail`, which passes only when the error contains `endpoints "external-web" not found`; a success or a different error prints `UNEXPECTED:`, so stop and explain it. It prints the deprecation warning and `Error from server (NotFound): endpoints "external-web" not found`: nothing mirrors an EndpointSlice back into the legacy API, so the legacy view says this working Service has no endpoints object at all.

### Task 5: Meet the Legacy Manual Endpoints Path

Now create the same kind of Service the old way, with an Endpoints object, and watch the mirroring controller translate it.

```bash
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
  - ip: "$eplab_ip"
  ports:
  - name: http
    port: 80
EOF
eplab_wait endpointslicemirroring-controller.k8s.io eplab get endpointslices -l kubernetes.io/service-name=legacy-web \
  -o jsonpath='{.items[*].metadata.labels.endpointslice\.kubernetes\.io/managed-by}'
eplab_wait '<title>Welcome to nginx!</title>' eplab_title legacy-web
```

Expected results: `service/legacy-web created`, the deprecation warning, and `endpoints/legacy-web created`; then `PASS: endpointslicemirroring-controller.k8s.io` once the mirroring controller has written a slice for the Endpoints object, and `PASS: <title>Welcome to nginx!</title>`. kube-proxy routed this Service from the mirrored slice, not from the Endpoints object. Compare the two `managed-by` values you have now seen: `staff` for your own slice, the mirroring controller's name for the translated one.

### Task 6: Compare a Headless Service

Expose the same Pods through a headless Service and check what DNS returns. `eplab_dns` counts the Pod addresses BusyBox `nslookup` prints for a Service's full name; it ignores `nslookup`'s exit code, which is unreliable (Part 5), but fails when the `kubectl exec` call itself prints nothing.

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
eplab_dns() {  # usage: eplab_dns <service name>; prints how many Pod addresses DNS returns
  local out
  out=$(eplab exec client -- nslookup "$1.endpoints-lab.svc.cluster.local" 2>/dev/null)
  [[ -n $out ]] || return 1
  grep -c '^Address: 10\.244\.' <<<"$out"
}
eplab get svc web web-headless
eplab_wait 3 eplab_dns web-headless
eplab exec client -- nslookup web.endpoints-lab.svc.cluster.local
```

Expected results: `service/web-headless created`. `get svc` shows `web` with a `10.96.x.y` `CLUSTER-IP` and `web-headless` with `None`. `PASS: 3`: the headless name returns one A record per ready Pod. The last lookup, for the normal Service, returns a single `Address:` line with the `10.96.x.y` ClusterIP after the lines for the DNS server `10.96.0.10`.

Now drain the same Pod as in Task 2 and watch DNS follow readiness, then restore it.

```bash
eplab exec "$eplab_pod" -- touch /tmp/drain
eplab_wait 2 eplab_dns web-headless
eplab exec "$eplab_pod" -- rm /tmp/drain
eplab_wait 3 eplab_dns web-headless
eplab_wait 'true true true' eplab get endpointslices -l kubernetes.io/service-name=web \
  -o jsonpath='{.items[*].endpoints[*].conditions.ready}'
```

Expected results: `PASS: 2`, then `PASS: 3` and `PASS: true true true`. Each DNS wait usually passes within a few probe periods: the probe must fail or pass, the controller must update the slice, and CoreDNS must see the change, while CoreDNS itself caches no answers for the cluster domain; the helper retries for about a minute. DNS dropped the not-ready Pod because CoreDNS publishes only endpoints whose `ready` condition is true.

### Task 7: Challenge - Model an External Database

Without looking at the solution, create a selectorless Service `payments-db` with a port named `postgres` on 5432, backed by one EndpointSlice managed by `staff` that lists `192.0.2.10` as ready and `192.0.2.11` as held back. These are documentation-range addresses, so no connection will succeed; prove the configuration from the API instead.

```bash
# YOUR TASK: create the Service and the EndpointSlice, then prove both addresses and their conditions
```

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
eplab get endpointslices -l kubernetes.io/service-name=payments-db \
  -o jsonpath='{range .items[*].endpoints[*]}{.addresses[0]} ready={.conditions.ready}{"\n"}{end}'
eplab get svc payments-db -o jsonpath='{.spec.selector}{"|"}{.spec.ports[0].name}{"\n"}'
```

Expected results: `service/payments-db created` and `endpointslice.discovery.k8s.io/payments-db-1 created`, then `192.0.2.10 ready=true` and `192.0.2.11 ready=false`, and `|postgres`: the empty selector before the bar proves the Service is selectorless. Had you omitted the second endpoint's `conditions`, it would read `ready=` and kube-proxy would treat it as ready.

</details>

**Card A: Every Running Pod that matches the Service selector is a usable endpoint.** A troubleshooter inspects matching labels on three running containers and assumes the Service distributes incoming connections across all of them without checking health conditions.

<details>
<summary>Check your prediction</summary>

Failure layer: Pod lifecycle phase versus Service endpoint readiness. Next action: inspect the Pod's Ready condition and the conditions block in the EndpointSlice; a selected Pod receives Service traffic only while its endpoint is `ready: true`, which for an ordinary Service means its Ready condition is true and it is not terminating, rather than merely being in the Running phase.

</details>

**Card B: A failing readiness probe deletes the Pod.** An operator observes a health check threshold breach and expects kubelet to terminate or restart the container immediately.

<details>
<summary>Check your prediction</summary>

Failure layer: readiness probe isolation versus liveness container restarts. Next action: verify the probe type in the Pod specification; readiness failures adjust network routing to isolate endpoints from Service traffic while leaving containers running, whereas liveness failures trigger container restarts.

</details>

**Card C: EndpointSlices replaced Endpoints, so kubectl get endpoints no longer lists backends.** An engineer knows the Endpoints API is deprecated and expects legacy Endpoints queries to return errors or empty results for every Service.

<details>
<summary>Check your prediction</summary>

Failure layer: API deprecation versus API removal. Next action: run `kubectl get endpoints` alongside `kubectl get endpointslices`; the deprecated API is still served with a warning, and the control plane still maintains an Endpoints object for every Service with a selector. Only Services you back with hand-written EndpointSlices have none, which is why the legacy view is not a diagnosis.

</details>

**Card D: Addresses listed as not ready still receive new Service traffic.** A developer assumes that appearing inside an endpoint resource guarantees traffic delivery regardless of whether the address is categorized under ready or not-ready conditions.

<details>
<summary>Check your prediction</summary>

Failure layer: unready endpoint tracking versus active proxy data plane programming. Next action: inspect EndpointSlice conditions; new connections go to `ready: true` endpoints, while proxies ignore unready ones except for the serving-plus-terminating fallback when no ready endpoint is left for that Service port, and except when the Service's `publishNotReadyAddresses` marks every selected Pod ready.

</details>

**Success Criteria**: Mark each item only when you can explain the evidence behind it. For example, "endpoints exist" should mean you can name the command that showed them, the selector that produced them, and the Pod labels that made the match valid.

- [ ] Read a Service's EndpointSlices by label and explain the `managed-by`, address type, port and condition values.
- [ ] Showed readiness removing an endpoint from the routable set while its address stayed in the slice, and restored it.
- [ ] Explained what `publishNotReadyAddresses` changes in the conditions and why it does not belong on a client-facing Service.
- [ ] Diagnosed an empty slice from the Service selector and Pod labels.
- [ ] Backed a selectorless Service with a manual EndpointSlice, and recognized the legacy Endpoints path and its mirrored slice.
- [ ] Explained DNS behavior differences for `clusterIP: None`.

The exercise starts by building the chain and reading both views because every later failure is a change to one link of it. Readiness is broken first because it is the failure that leaves the most misleading evidence behind: a Running Pod with an address still in the slice. The selector mismatch, the manual slice and the legacy path then show the three ways a Service gets, or fails to get, its endpoints, and the headless step proves that the same backend set can be exposed through a different DNS behavior without changing the Pods.

If one of the tasks behaves differently in your cluster, treat that as useful signal rather than noise. DNS Pods may take a few seconds to answer, readiness probes need one or two probe periods before the slice changes, and a `PASS` that never comes usually means a previous step did not finish. The disciplined response is to re-run the relevant inspection command, identify whether the object state or timing explains the difference, and fix only what the exercise created.

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise object) and the run's private directory. The function refuses to run unless this session created the cluster and `EPLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `EPLAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by its per-run name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, the kubeconfig file and the now empty directory. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
eplab_cleanup() {
  local clusters daemon recorded extra
  [[ ${EPLAB_CREATED:-} == true && -n ${EPLAB_CLUSTER:-} && -d ${EPLAB_DIR:-} && -n ${EPLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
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
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$EPLAB_CLUSTER" --kubeconfig "$EPLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $EPLAB_DIR until deletion of $EPLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$EPLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $EPLAB_CLUSTER; run eplab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$EPLAB_DIR/cache" &&
    rm -f -- "$EPLAB_DIR/kubeconfig" &&
    if ! extra=$(find "$EPLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $EPLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$EPLAB_DIR/docker-id" && rmdir -- "$EPLAB_DIR" || { printf '%s\n' "$recorded" > "$EPLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $EPLAB_CLUSTER and $EPLAB_DIR."
  unset EPLAB_CREATED EPLAB_CLUSTER EPLAB_DIR EPLAB_DOCKER_ID eplab_minor eplab_pod eplab_ip eplab_ready eplab_serving
  unset -f eplab eplab_must_fail eplab_wait eplab_title eplab_count eplab_dns
}
if ! eplab_cleanup; then
  echo "eplab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected result: kind prints `Deleting cluster "cka-eplab-..."`, then the final line reads `Removed kind cluster cka-eplab-<suffix> and /tmp/cka-eplab.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If `rmdir` reports that the directory is not empty, you saved other files there; move them out, leave the `docker-id` file in place, and run the Cleanup block again. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$EPLAB_DIR/kubeconfig" "$EPLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `EPLAB_DIR=...`, `EPLAB_CLUSTER=...` and `EPLAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/cka-eplab.*` shows run directories, and each cluster name is `cka-eplab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `EPLAB_DOCKER_ID=$(<"$EPLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `EPLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster through the run's own kubeconfig, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

---

## Sources

Each entry names what it backs. Kubernetes behaviour was checked on 2026-12-02 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag, and the 1.35 to 1.37 changelogs; kind behaviour against the kind v0.33.0 release notes and source. <!-- exam-version-literal: historical 1.35 1.37 -->

- [EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — no more than 100 endpoints per slice by default and `--max-endpoints-per-slice` up to 1000; IPv4 and IPv6 address types; the `serving`, `terminating` and `ready` conditions (`ready` always true with `publishNotReadyAddresses`) and the serving-and-terminating fallback; `endpointslice.kubernetes.io/managed-by` and `endpointslice-controller.k8s.io`; ownership and the `kubernetes.io/service-name` label; fill-without-rebalancing; duplicate endpoints; EndpointSlice mirroring, deprecated since v1.33, its skip conditions and the 1000-addresses-per-subset limit. <!-- exam-version-literal: historical 1.33 -->
- [Service](https://kubernetes.io/docs/concepts/services-networking/service/) — Services without selectors and manual EndpointSlices, custom slice names, `managed-by` values such as `staff`, forbidden endpoint addresses, no API-server proxying to non-Pod endpoints; "Endpoints (deprecated)" since v1.33, its three problems and over-capacity truncation at 1000 with `endpoints.kubernetes.io/over-capacity: truncated`; headless Services with and without selectors; `trafficDistribution` values and `PreferClose` (deprecated). <!-- exam-version-literal: historical 1.33 -->
- [Continuing the transition from Endpoints to EndpointSlices](https://kubernetes.io/blog/2025/04/24/endpoints-deprecation/) — the deprecation in v1.33 and the warning `v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice` printed by `kubectl get endpoints`. <!-- exam-version-literal: historical 1.33 -->
- [DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/) — headless Services resolving to the selected Pods' IPs, per-Pod hostname and subdomain records, the EndpointSlice `hostname`, and readiness required for a record unless `publishNotReadyAddresses` is set.
- [Topology Aware Routing](https://kubernetes.io/docs/concepts/services-networking/topology-aware-routing/) — `service.kubernetes.io/topology-mode: Auto`, CPU-proportional allocation, three or more endpoints per zone, the safeguards, and no hints with `internalTrafficPolicy: Local`.
- [Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/) — `PreferSameZone` and `PreferSameNode` behaviour and fallbacks, the comparison with `topology-mode: Auto` and its precedence, the precedence of `Local` traffic policies, and avoiding endpoint overload.
- [Feature gates](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) and [Feature gates (removed)](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates-removed/) — `ServiceTrafficDistribution` GA since 1.33, `PreferSameTrafficDistribution` GA and locked since 1.35, and `TopologyAwareHints` GA in 1.33 and since removed. <!-- exam-version-literal: historical 1.33 1.35 -->
- [EndpointSlice API reference](https://kubernetes.io/docs/reference/kubernetes-api/discovery/endpoint-slice-v1/) and [Endpoints API reference](https://kubernetes.io/docs/reference/kubernetes-api/core/endpoints-v1/) — the object fields used above.
- [EndpointSlice API types, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/discovery/v1/types.go) — `FQDN` deprecated, controller-made endpoints with exactly one address, nil `ready` and `serving` read as true and nil `terminating` as false, `forZones` and `forNodes` hints. [Endpoints lifecycle, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/lifecycle.go) — Endpoints deprecated in 1.33 with EndpointSlice as replacement. [Service API types, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/types.go) — `publishNotReadyAddresses` and the `trafficDistribution` values. <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.33 -->
- [EndpointSlice controller helpers, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go) and [reconciler, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/reconciler.go) — `serving` from Pod readiness, `terminating` from the deletion timestamp, `ready` as `publishNotReadyAddresses` or serving-and-not-terminating, `zone` from the node label, and the placeholder slice with no ports or endpoints. [Controller defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/endpointslice/config/v1alpha1/defaults.go) — 100 endpoints per slice. [Endpoints controller, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/endpoint/endpoints_controller.go) — the 1000-endpoint truncation and annotation; [core API validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go) — no limit on the number of addresses in a hand-written Endpoints object (the Service page's statement that you cannot write more than 1000 is not enforced there). [Mirroring controller, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/endpointslicemirroring/endpointslicemirroring_controller.go) — `endpointslicemirroring-controller.k8s.io`. [kube-proxy EndpointSlice cache, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/endpointslicecache.go) — nil conditions read as ready and serving for every endpoint; [kube-proxy endpoint selection, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/topology.go) — the serving-and-terminating fallback when no ready endpoint exists, decided per Service port and IP family, separately for `Cluster` and `Local` scope; [Virtual IPs: traffic to terminating endpoints](https://kubernetes.io/docs/reference/networking/virtual-ips/#traffic-to-terminating-endpoints) — the same fallback for external traffic under `externalTrafficPolicy: Local`. <!-- exam-version-literal: example 1.37 -->
- [Deprecation warnings, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/deprecation/deprecation.go) — the warning text format. [kubectl printers, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go) — the Endpoints and EndpointSlice columns, ready-only `ENDPOINTS` for Endpoints, `<none>` and `<unset>`, three entries then `+ N more...`. [Endpoints storage, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/endpoint/storage/storage.go) — the `ep` short name. [kubectl create service, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_service.go) — the default `app=<name>` selector; [kubectl set selector, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/set/set_selector.go) — `selector updated`. [kubeadm CoreDNS manifest, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/addons/dns/manifests.go) — the `kubernetes` plugin's `ttl 30`, and `cache 30` with `disable success` and `disable denial` for the cluster domain. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md) — `PreferSameZone` and `PreferSameNode` GA and `PreferClose` deprecated, and kubectl dropping `discovery/v1beta1` EndpointSlice support. [Kubernetes v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) — EndpointSlice `endpoints` optional in OpenAPI. [Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — the API server's `service/proxy` subresource reading EndpointSlices instead of Endpoints; no change to the Endpoints deprecation. <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- [Debug Services](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/) — Kubernetes task guide for tracing Service selector and endpoint failures.
- [StatefulSet Basics](https://kubernetes.io/docs/tutorials/stateful-application/basic-stateful-set/) — stable network identity and headless Service usage for StatefulSets.
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest".
- Docker Hub tags [`nginx:1.30`](https://hub.docker.com/_/nginx) and [`busybox:1.36`](https://hub.docker.com/_/busybox) — the lab images, both checked as published tags on 2026-12-02.

## Learner check

> On Kubernetes {{exam-version cka}}, EndpointSlices are the discovery API behind every Service: kube-proxy and DNS read them, each endpoint carries `ready`, `serving` and `terminating` conditions, and a Service without a selector gets its endpoints from slices you create; the v1 Endpoints API is deprecated, its controller truncates the objects it maintains above 1000 endpoints, and it remains only for compatibility.

## Next Module

[Module 3.3: DNS & CoreDNS](../module-3.3-dns/) - Deep-dive into Kubernetes DNS, service discovery, and resolving complex naming constraints.
