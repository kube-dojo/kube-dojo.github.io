---
title: "Module 3.5: Gateway API"
revision_pending: false
slug: k8s/cka/part3-services-networking/module-3.5-gateway-api
sidebar:
  order: 6
lab:
  id: cka-3.5-gateway-api
  url: https://killercoda.com/kubedojo/scenario/cka-3.5-gateway-api
  duration: "40 min"
  difficulty: advanced
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - CKA competency "Use the Gateway API to manage Ingress traffic" (Services and Networking, 20%)
>
> **Time to Complete**: 50-65 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation and image pulls are excluded.
>
> **Prerequisites**: Module 3.1 (Services), Module 3.4 (Ingress)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation and release notes, the Gateway API v1.7.0 release and source, and the Envoy Gateway `v1.10.0` release and source on 2026-12-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

**Short on time?** Practice this module in 3–5 minute bite-size lessons with [Daily Dojo](/daily/#cka-module-3.5) (8 units, browser-only progress, no analytics).

---

## What You'll Be Able to Do

After completing this module, you will be able to:

- **Design** a multi-tenant traffic management strategy using Gateway API's role-oriented model.
- **Implement** path, header and weighted routing with HTTPRoute, and know which filters are Core and which are Extended.
- **Diagnose** routing failures and namespace boundary issues from GatewayClass, Gateway and HTTPRoute status conditions.
- **Evaluate** the architectural tradeoffs between the frozen Ingress API and the Gateway API.
- **Compare** HTTP, gRPC, TLS, TCP and UDP route kinds, and check which Gateway API release and channel a cluster actually runs.

## Why This Module Matters

Hypothetical scenario: your platform team owns the public entry point for a shared cluster, while separate application teams own checkout, reporting, and customer-facing APIs. With a classic Ingress workflow, one team may need controller-specific annotations for rewrites, another may need header routing, and a third may ask for canary traffic. Those requirements often accumulate inside one resource shape, which makes ownership blurry and turns routine application changes into infrastructure-risky edits.

Gateway API exists because Kubernetes networking needed a stronger contract than "put every advanced behavior into an annotation and hope the controller interprets it the same way." It separates infrastructure concerns from routing concerns, so a cluster operator can publish a Gateway while application teams attach routes that fit explicit namespace and listener rules. That separation does not eliminate the need for careful review, but it gives you clearer failure boundaries and better status conditions when something is rejected.

In this module, you will move from the Ingress mental model to the Gateway API model used by modern Kubernetes networking controllers. You will read and write GatewayClass, Gateway, HTTPRoute, GRPCRoute, TLSRoute, and ReferenceGrant manifests, then practice diagnosing attachment and reference failures from status. The goal is not just to memorize new resource names; the goal is to decide where a routing change belongs and prove that the controller accepted the intent.

The CKA curriculum lists "Use the Gateway API to manage Ingress traffic" next to "Know how to use Ingress controllers and Ingress resources" in Services and Networking. The competency is using the API: reading which classes and Gateways exist, attaching routes, and proving from status that they work. Installing cluster components is a separate competency ("Use Helm and Kustomize to install cluster components"), so when a task hands you a cluster, start by checking which Gateway API CRDs, GatewayClasses and Gateways it already has instead of assuming you must install anything.

The airport analogy is still useful if you keep the responsibilities precise. Ingress is like a small terminal where one desk handles runway requests, ticket counter rules, and security exceptions. Gateway API is closer to a modern airport: infrastructure operators manage runways and gates, application teams manage route assignments for their services, and security policy decides which teams can cross shared boundaries. The API is valuable because those roles become visible in Kubernetes objects instead of being hidden in comments and annotations.

## Part 1: Gateway API vs Ingress

Ingress is stable and widely deployed, but it was designed for a narrower problem: expose HTTP and HTTPS services through host and path rules. As soon as teams needed portable header routing, traffic splitting, request rewrites, mirroring, TCP forwarding, or gRPC-aware routing, controllers filled the gap with annotations. Annotations are flexible, but they are also weakly typed and controller-specific, so a manifest that works with one implementation may be silently ignored or interpreted differently by another.

The Kubernetes Ingress documentation now states: *"The Kubernetes project recommends using Gateway instead of Ingress. The Ingress API has been frozen."* Frozen means the `networking.k8s.io/v1` Ingress API stays generally available with no plans for removal, but it receives no new features. Module 3.4 covers what that means for existing Ingress resources and for the retired community `ingress-nginx` controller.

Gateway API takes a different approach by making common routing capabilities part of the API surface. Instead of hiding a canary policy in a controller annotation or a provider-specific custom field, you express weighted backends inside an HTTPRoute. Instead of relying on a controller manual for header matching syntax, you use standard match fields. The result is not perfect portability across every feature, because implementations still declare which Extended features they support, but the baseline contract is much stronger.

| Aspect | Ingress | Gateway API |
|--------|---------|-------------|
| Resources | 1 (Ingress, plus IngressClass) | A family: GatewayClass, Gateway, route kinds, ReferenceGrant, ListenerSet |
| Protocols | HTTP/HTTPS | HTTP, HTTPS, gRPC, TLS, TCP, UDP |
| Role model | Single resource | Separated by role |
| Extensibility | Annotations (non-portable) | Typed fields with Core, Extended and Implementation-specific support levels |
| Header routing | Controller-specific | Standard match field (Core) |
| Traffic splitting | Controller-specific | Backend `weight` (Core) |
| Delivery | Built into Kubernetes (`networking.k8s.io/v1`) | CRDs installed into the cluster, released separately from Kubernetes |
| API status | GA and frozen | GA (`v1`) since Gateway API v1.0.0, October 2023 |

That comparison explains why Gateway API is not merely a "new Ingress." It is a resource family that models the people and systems involved in traffic management. GatewayClass identifies the controller and implementation family, Gateway describes listeners and addresses, Route resources describe application routing, and ReferenceGrant permits a cross-namespace reference only from the namespace that owns the target object.

The route kinds cover different layers. `HTTPRoute` is a Layer 7 route type with features such as path matching, header matching, and traffic splitting, and `GRPCRoute` matches gRPC services and methods. `TLSRoute` routes encrypted connections by SNI, and `TCPRoute` and `UDPRoute` forward Layer 4 traffic without inspecting it. Which of these your cluster can store depends on the Gateway API release and channel installed in it, and which of them your traffic can use depends on the controller: check both before you design around a route kind (Part 2 shows how).

The important design habit is to separate "what traffic should do" from "who is allowed to decide that." Ingress usually made the routing author and infrastructure author the same person or at least the same manifest reviewer. Gateway API lets the platform team publish a constrained listener and lets the application team express routing inside those constraints. That split is especially useful when a cluster has many namespaces because the object graph itself shows where authority starts and ends.

```mermaid
graph TD
    GC["GatewayClass<br>(Defines controller - like IngressClass)<br>Created by: Infrastructure Provider"]
    G["Gateway<br>(Infrastructure - listeners, addresses)<br>Created by: Cluster Operator"]
    HR["HTTPRoute<br>App team"]
    TR["TCPRoute<br>App team"]
    GR["GRPCRoute<br>App team"]
    S1["Services"]
    S2["Services"]
    S3["Services"]

    GC --> G
    G --> HR
    G --> TR
    G --> GR
    HR --> S1
    TR --> S2
    GR --> S3
```

**Pause and predict:** platform and application teams both edit one shared Ingress object. What could go wrong when each team ships a change, and how would you separate their work? Decide before opening the explanation.

<details>
<summary>Check your prediction</summary>

A shared Ingress blurs review ownership and rollback responsibility: reverting one team's change can remove another team's rules, while a bad annotation on the shared object can affect every attached application. Gateway API separates infrastructure configuration on Gateway from application routing on HTTPRoute, giving each team a smaller change surface and blast radius.

</details>

Use the role table to map each edit to the resource a reviewer would inspect before allowing the change into a shared cluster.

| Role | Resources | Responsibilities |
|------|-----------|-----------------|
| **Infrastructure Provider** | GatewayClass | Defines how gateways are implemented |
| **Cluster Operator** | Gateway, ReferenceGrant | Configures listeners, addresses, TLS, and which namespaces may attach routes |
| **Application Developer** | HTTPRoute, GRPCRoute, TLSRoute, TCPRoute, UDPRoute | Defines routing rules for applications |

This role-oriented design is one of the most important exam points because it changes how you debug. If a Gateway is not programmed, you investigate the controller, GatewayClass, listener, address, and infrastructure side first. If an HTTPRoute is not accepted, you inspect its `parentRefs`, listener compatibility, namespace permissions, and backend references. Those are different failure domains, and Gateway API exposes them through status conditions so you do not need to infer everything from controller logs.

There is also a cultural benefit to this model. A route review can focus on application behavior, such as whether `/api` should point to `api-service` and whether a canary should receive ten percent of requests. A Gateway review can focus on shared infrastructure, such as certificate references, listener hostnames, namespace selectors, and controller class. Those conversations still overlap, but they no longer have to happen inside one overloaded YAML document.

## Part 2: Installing Gateway API

Gateway API is an add-on, not a default data plane: Kubernetes does not ship its CRDs or a Gateway controller. Installing the CustomResourceDefinitions only teaches the Kubernetes API server how to store Gateway API objects; it does not create load balancers, Envoy processes, cloud forwarding rules, or listener sockets. A functional setup needs both CRDs and a controller implementation that watches those resources and programs actual traffic handling.

Because the CRDs are released by the Gateway API project, not by Kubernetes, a Kubernetes minor release does not change Gateway API: the Kubernetes changelogs for 1.35 to 1.37 contain no Gateway API changes. Each Gateway API release supports the five most recent Kubernetes minor versions, so the question for a cluster is "which Gateway API release and channel are installed, and does my controller support them?", not "which Kubernetes version added this field?" <!-- exam-version-literal: historical 1.35 1.37 -->

The Gateway API release process is channel-based. The Standard channel holds the GA and beta resources and fields with strong compatibility expectations; the Experimental channel adds alpha resources and fields that can change or be removed. The Standard CRDs are a subset of the Experimental ones for the same release. Since Gateway API v1.5, the release also installs a ValidatingAdmissionPolicy named `safe-upgrades.gateway.networking.k8s.io`. It refuses to replace a Standard CRD with an Experimental one (replacing Experimental CRDs with Standard ones is allowed), and it refuses CRD bundles older than a release-specific floor, shown in the snapshot below. A careless re-install from the wrong URL therefore fails loudly instead of silently changing the channel or downgrading the API.

> **Landscape snapshot — as of 2026-12. This changes fast; verify against the Gateway API releases and your controller's documentation before relying on specifics.**
>
> | Item | State on 2026-12-02 |
> |------|---------------------|
> | Latest Gateway API release | `v1.7.0` (2026-10-29); `v1.6.3` is the latest patch of the previous line |
> | Standard channel kinds at `v1` in `v1.7.0` | GatewayClass, Gateway, HTTPRoute, GRPCRoute, TLSRoute, TCPRoute, UDPRoute, ListenerSet, BackendTLSPolicy, ReferenceGrant |
> | Recent graduations | `v1.5.0`: TLSRoute `v1` and ListenerSet to Standard, ReferenceGrant gains `v1`; `v1.6.0`: TCPRoute and UDPRoute to `v1` (their `v1alpha2` is no longer served by the Standard channel); `v1.7.0`: HTTPRoute retries to Standard |
> | Still served for compatibility | `v1beta1` of GatewayClass, Gateway, HTTPRoute and ReferenceGrant |
> | `safe-upgrades` policy in `v1.7.0` | Both channels refuse Experimental CRDs over Standard ones; the Standard policy refuses CRD bundles older than `v1.7.0`, the Experimental policy bundles older than `v1.5` |
> | Experimental-only kinds in `v1.7.0` | `XBackend`, `XBackendTrafficPolicy`, `XMesh`, `XTelemetryPolicy` (group `gateway.networking.x-k8s.io`) |
> | Controller used in this module's lab | Envoy Gateway `v1.10.0`: built against Gateway API `v1.6.1`, tested on Kubernetes `v1.34` to `v1.37`; its `install.yaml` bundles the `v1.6.1` **Experimental** CRDs |
>
> Other conformant implementations include Contour, Istio, Cilium, NGINX Gateway Fabric, Traefik and many more; the Gateway API implementations page lists them with their conformance reports. The lab uses Envoy Gateway as an illustrative example, not an endorsement.

```bash
# Install the Gateway API Standard channel CRDs, pinned to one release.
# Server-side apply avoids the size limit of the client-side last-applied annotation.
kubectl apply --server-side -f https://github.com/kubernetes-sigs/gateway-api/releases/download/v1.7.0/standard-install.yaml

# Read which kinds exist and the preferred version of each.
kubectl api-resources --api-group=gateway.networking.k8s.io

# Read every version one CRD serves; api-resources prints only the preferred one.
kubectl get crd tcproutes.gateway.networking.k8s.io \
  -o jsonpath='{range .spec.versions[*]}{.name} served={.served}{"\n"}{end}'
# v1 served=true
# v1alpha2 served=false

# Read the release and channel the CRDs came from.
kubectl get crd gateways.gateway.networking.k8s.io \
  -o jsonpath='{.metadata.annotations.gateway\.networking\.k8s\.io/bundle-version} {.metadata.annotations.gateway\.networking\.k8s\.io/channel}{"\n"}'
# v1.7.0 standard
```

The two CRD annotations are the fastest way to answer "what does this cluster run?" on a cluster you did not build. `kubectl api-resources` then shows which kinds exist and the preferred version of each, and a CRD's `.spec.versions` lists every version with its `served` flag, so you know whether an older `TCPRoute` manifest still works, must be rewritten as `gateway.networking.k8s.io/v1`, or targets a kind that is missing entirely. `api-resources` alone cannot answer the second question: it prints one preferred version even when the CRD also serves an older one, as ReferenceGrant still serves `v1beta1`. Older examples on the web still pin releases such as `v1.0.0`; they teach the shape of the API, while the release notes decide the exact version you install.

The controller decides the release as much as you do. Pin the Gateway API release your controller documents: Envoy Gateway's single-file `install.yaml` installs its own Gateway API CRDs, and its documentation says not to use that file when the cluster provider already manages compatible Gateway API CRDs. Install the CRDs one way, record the release and channel, and check the controller's compatibility matrix before upgrading either side.

If you install the Experimental channel only because one tutorial used it, you may expose your cluster to APIs your platform team never intended to support, and moving back to Standard later means first migrating every object that uses an Experimental-only kind, field or version, because the Standard CRDs do not serve them. If you install a release older than your manifests expect, the API server rejects a kind or version it does not serve. Neither result is mysterious once you remember that the release and channel decide which CRDs exist. Treat them as part of the platform contract, not as an incidental download URL.

| Implementation | Data plane | Typical context |
|----------------|------------|-----------------|
| **Envoy Gateway** | Envoy, one proxy Deployment per Gateway | Standalone edge gateway (used in this module's lab) |
| **Contour** | Envoy | Standalone edge; also serves Ingress and its own HTTPProxy (Module 3.4 lab) |
| **Istio** | Envoy | Teams that also run the Istio service mesh |
| **Cilium** | eBPF datapath with Envoy | Clusters that already use Cilium as the CNI |
| **NGINX Gateway Fabric** | NGINX | Teams standardizing on NGINX |
| **Traefik Proxy** | Traefik | Teams already running Traefik |

Choosing a controller is an implementation decision, not a Gateway API syntax decision. The same HTTPRoute should mean the same thing on every conformant implementation for its Core features, while Extended features (such as URL rewrites or request mirroring) work only where the implementation claims them. Real clusters fail when the API release and the controller version are treated as interchangeable, so the platform team should document both.

Controller choice also affects how quickly status becomes useful. A controller that does not own your GatewayClass will ignore the Gateway entirely, while a controller that owns the class but cannot obtain an address may accept the object and report a programming failure. Both situations start with a manifest that applied successfully, so the API server response alone is not enough. Your normal workflow should include checking the GatewayClass, then the Gateway conditions, then the attached routes.

Before running this in a shared environment, what output do you expect from `kubectl get gatewayclass` after only the CRDs are installed? The command works and prints `No resources found`, because no controller has created or claimed a class yet. If you create a GatewayClass whose `controllerName` no controller owns, its `ACCEPTED` column stays `Unknown`: the CRD's default status says `Waiting for controller`, and nothing ever replaces it.

## Part 3: GatewayClass and Gateway

`GatewayClass` is the cluster-scoped resource that names the implementation family. It is similar to `IngressClass`, but it participates in a broader model where infrastructure operators and application developers use different resources. In many real environments, application teams never create GatewayClasses; they select from classes that the platform team has already approved, documented, and wired to a controller.

```yaml
# GatewayClass - created by infrastructure provider
apiVersion: gateway.networking.k8s.io/v1
kind: GatewayClass
metadata:
  name: example-gateway-class
spec:
  controllerName: example.io/gateway-controller
  description: "Example Gateway controller"
```

```bash
# List GatewayClasses (short name gc).
kubectl get gatewayclass
kubectl get gc
# NAME                    CONTROLLER                      ACCEPTED   AGE
# example-gateway-class   example.io/gateway-controller   Unknown    10s
```

The `controllerName` field is not a friendly label; it is the string the controller uses to decide whether it owns this class. If it does not match a running implementation, the class stays at `Accepted: Unknown` with reason `Pending`, and a Gateway that references it is never programmed, no matter how correct the listener YAML looks. A controller that owns the class sets `Accepted` to `True`, or to `False` with a reason such as `InvalidParameters` or `UnsupportedVersion`. When you diagnose a Gateway that never becomes programmed, start by checking the class and its status before you spend time editing route rules.

Because GatewayClass is cluster-scoped, it is usually part of platform bootstrap rather than application deployment. That does not mean application developers can ignore it. A route that attaches to a Gateway ultimately depends on a chain that begins with the class and ends with backend endpoints. When the chain breaks near the top, route YAML changes will not help, so the first diagnostic question should be whether the infrastructure class exists and is accepted.

```yaml
# Gateway - created by cluster operator
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: example-gateway
  namespace: default
spec:
  gatewayClassName: example-gateway-class
  listeners:
  - name: http
    protocol: HTTP
    port: 80
    allowedRoutes:
      namespaces:
        from: All        # Allow routes from all namespaces
```

A Gateway is the resource where listeners, ports, hostnames, TLS settings, and route attachment rules meet. The listener says what traffic the Gateway accepts, while `allowedRoutes` says which route objects may attach to that listener. When `allowedRoutes` is omitted, a listener accepts routes only from the Gateway's own namespace (`from: Same`); `from: All` opens it to every namespace, and `from: Selector` with a label selector opens it to chosen namespaces. This is a powerful boundary because platform teams can expose a shared entry point without granting every namespace equal rights to every hostname and protocol.

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: multi-listener-gateway
spec:
  gatewayClassName: example-gateway-class
  listeners:
  - name: http
    protocol: HTTP
    port: 80
    hostname: "*.example.com"
    allowedRoutes:
      namespaces:
        from: All
  - name: https
    protocol: HTTPS
    port: 443
    hostname: "*.example.com"
    tls:
      mode: Terminate
      certificateRefs:
      - name: example-tls
        kind: Secret
    allowedRoutes:
      namespaces:
        from: Same       # Only routes from same namespace
```

The multiple-listener example shows how the operator can publish different attachment policies on the same Gateway. HTTP traffic may accept routes from any namespace for a broad migration period, while HTTPS routes may be restricted to the Gateway namespace until certificate ownership is mature. That design is much clearer than relying on a naming convention or a controller admission rule that application developers cannot see from their route manifest.

Listener design is where many production disagreements should be resolved before they become outages. If a listener accepts every namespace and every hostname pattern, it is easy for a route to attach in a surprising way. If a listener is too narrow, application teams will create duplicate Gateways or ask for exceptions. A good platform design documents which listener names are stable, which hostnames they cover, and which namespaces are expected to attach routes.

```bash
# Get Gateway resources (short name gtw).
kubectl get gateway
kubectl get gtw
# NAME              CLASS                   ADDRESS      PROGRAMMED   AGE
# example-gateway   example-gateway-class   10.96.7.42   True         2m

# Describe the Gateway and inspect conditions.
kubectl describe gateway example-gateway

# Read the two Gateway conditions controllers set: Accepted and Programmed.
kubectl get gateway example-gateway \
  -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'
# Accepted=True Accepted
# Programmed=True Programmed

# Read each listener's attached route count and conditions.
kubectl get gateway example-gateway \
  -o jsonpath='{range .status.listeners[*]}{.name} attachedRoutes={.attachedRoutes}{"\n"}{end}'
```

A Gateway reports two top-level conditions. `Accepted` says whether the controller considers the configuration valid (reason `ListenersNotValid`, `UnsupportedAddress` or `InvalidParameters` when it does not), and `Programmed` says whether the controller has generated configuration that it expects the data plane to have ready soon (`False` reasons include `Invalid`, `Pending`, `NoResources` and `AddressNotAssigned`). What a controller checks before it sets `Programmed: True` is implementation-specific: Envoy Gateway, used in the lab, also requires an assigned address and an available Envoy replica, while another implementation may check less. Treat `Programmed: True` as the controller's summary, then confirm the address and send a request. Each listener has its own `Accepted`, `Programmed`, `ResolvedRefs` and `Conflicted` conditions plus an `attachedRoutes` count. Do not wait for a `Ready` condition: the API reserves `Ready` for future use and tells implementations not to set it, so a query for it returns nothing on current controllers.

That distinction matters during time-sensitive troubleshooting. Editing an HTTPRoute because a Gateway has no address yet only adds noise, and restarting a controller because a route references the wrong parent wastes the signal the API already gave you. Gateway API's status model rewards a patient read of conditions. Look for who rejected the object, what relationship failed, and whether the failure is about attachment, reference resolution, listener compatibility, or data-plane programming.

The address deserves its own check. With no `spec.addresses`, the controller chooses how to expose the Gateway; many implementations, Envoy Gateway among them, create a `LoadBalancer` Service. On a cluster with no load-balancer provider, such as a plain kind cluster, that Service's external IP stays `<pending>`, the Gateway has no address, and Envoy Gateway reports `Programmed: False` with reason `AddressNotAssigned` and the message `No addresses have been assigned to the Gateway`. The fix is infrastructure, not routing: provide a load balancer, or tell the controller to use a ClusterIP or NodePort Service through its parameters, as the lab does.

## Part 4: HTTPRoute

`HTTPRoute` is the core route resource for HTTP application traffic. It attaches to one or more parent Gateways, optionally restricts hostnames, then evaluates rules containing matches, filters, and backend references. The key operational shift is that an application team can change path matching, canary weights, or header routing without editing the Gateway object that owns the listener and public address.

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: simple-route
spec:
  parentRefs:
  - name: example-gateway       # Attach to this Gateway
  rules:
  - backendRefs:
    - name: web-service         # Target service
      port: 80
```

The simplest HTTPRoute has no explicit match, and a rule without `matches` defaults to a `PathPrefix` match on `/`, so it catches every request that reaches the attached listener and hostname. That simplicity is useful for initial connectivity tests, but production routes usually need explicit host or path boundaries. Without those boundaries, two teams can believe they own the same listener behavior and then discover that rule precedence decides the result.

Parent references are deliberately explicit because one route can target more than one parent in advanced designs. For the CKA level, focus on the normal case: an HTTPRoute names the Gateway it wants to attach to, and the Gateway listener decides whether that attachment is allowed. A `parentRefs` entry defaults to the route's own namespace, so a Gateway in another namespace needs `namespace:` in the parent reference, and that Gateway's listener must allow the route's namespace. To attach to one listener only, add `sectionName` with the listener's name.

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: path-route
spec:
  parentRefs:
  - name: example-gateway
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /api
    backendRefs:
    - name: api-service
      port: 80
  - matches:
    - path:
        type: PathPrefix
        value: /
    backendRefs:
    - name: web-service
      port: 80
```

Path routing is the first place where rule ordering and specificity matter, and Gateway API does not leave the order to the controller. When several routes on the same listener claim intersecting hostnames, such as `shop.example.com` and `*.example.com`, the rules of the route with the more specific matching hostname win first: the most characters in a matching non-wildcard hostname, then the most characters in any matching hostname. Among the rules that remain, precedence goes to an `Exact` path match, then the longest `PathPrefix` match, then a method match, then the largest number of header matches, then the largest number of query parameter matches. Remaining ties go to the oldest route, then to the route first in `namespace/name` order, then to the first matching rule in list order. A request that matches no attached rule gets HTTP 404.

`PathPrefix` matches whole path elements, split on `/`: `/api` matches `/api` and `/api/v1/users`, but not `/apiary`. A trailing `/` in the value is ignored. Path matching is case-sensitive. `Exact` and `PathPrefix` are Core features every implementation supports, while `RegularExpression` is implementation-specific, including its precedence.

A reliable review question is whether every request path has an intentional destination or an intentional rejection. The default `/` prefix can be helpful, but it can also mask missing routes by sending unexpected traffic to a frontend. For APIs, teams often prefer explicit prefixes and a clear fallback behavior. Whatever convention you choose, write tests or curl checks that cover the root path, the special prefix, and a path that only looks like the special prefix, such as `/apiary` next to `/api`.

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: host-route
spec:
  parentRefs:
  - name: example-gateway
  hostnames:
  - "api.example.com"
  - "api.example.org"
  rules:
  - backendRefs:
    - name: api-service
      port: 80
```

Hostnames give application teams a clean way to describe ownership of a DNS-facing API. A route with `api.example.com` should not accidentally receive traffic for `www.example.com`, even when both routes attach to the same Gateway. In multi-tenant clusters, hostnames also create a review surface: the operator can decide which namespaces may attach to a listener and which names are valid for that listener.

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: header-route
spec:
  parentRefs:
  - name: example-gateway
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /api
      headers:
      - name: X-Version
        value: v2
    backendRefs:
    - name: api-v2
      port: 80
  - matches:
    - path:
        type: PathPrefix
        value: /api
    backendRefs:
    - name: api-v1
      port: 80
```

Inside one `matches` entry, the path and header conditions are ANDed; separate entries in the `matches` list are ORed. Both rules above match `/api`, so the precedence list decides: the rule with one header match beats the rule with none, which makes `X-Version: v2` an opt-in to `api-v2` while every other `/api` request goes to `api-v1`. Header names match case-insensitively, header values exactly by default.

Header-based routing is valuable when the client can intentionally select a version, tenant, or experiment cohort. It is also easy to abuse if the header is not trustworthy, because any client may be able to send the value unless another layer controls it. Treat header matches as routing signals, not authentication signals, unless you have a separate security mechanism that proves who added the header.

For canary and experiment traffic, header routing and weighted routing solve different problems. Header routing is deterministic for clients that carry the header, which makes it good for internal testers, partner integrations, or explicit opt-in flows. Weighted routing is probabilistic across a broader request stream, which makes it good for progressive rollout. Many teams use both: a header match for forced testing and a weighted default rule for gradual exposure.

**Pause and predict:** you want to send a small share of requests to a new API version while preserving enough capacity for both versions. Which resource would you change to control the request split? Decide before opening the explanation.

<details>
<summary>Check your prediction</summary>

Set backend weights on the HTTPRoute to control the traffic percentage. Each Deployment can scale independently to meet its own capacity needs; changing replica counts is not the route's request-splitting control. This keeps rollout exposure separate from the number of Pods available to serve each backend.

</details>

The next section is a chance to examine how the route configuration shapes incoming traffic and what evidence would help you evaluate its behavior.

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: canary-route
spec:
  parentRefs:
  - name: example-gateway
  rules:
  - backendRefs:
    - name: api-stable
      port: 80
      weight: 90           # 90% to stable
    - name: api-canary
      port: 80
      weight: 10           # 10% to canary
```

```mermaid
flowchart TD
    In["Incoming Traffic (100%)"]
    HR["HTTPRoute"]
    S["Stable (90%)"]
    C["Canary (10%)"]

    In --> HR
    HR -->|weight: 90| S
    HR -->|weight: 10| C
```

Each backend receives `weight` divided by the sum of the weights in its rule, and `weight` defaults to `1`, so two backends without weights split traffic evenly. A weight of `0` sends that backend no traffic while keeping it in the manifest, which is a convenient way to stage a canary. The split is applied per request, so a small sample does not land on exactly the configured ratio.

Weighted backends are a good example of Gateway API's practical advantage over replica-count canaries. You may want two canary pods for cost reasons but still send enough traffic to validate behavior quickly. You may also want ten stable pods to handle existing load while the canary receives a measured fraction. Routing and scaling are related, but they should not be the same control knob.

Do not treat route weights as a substitute for release safety. A ten percent canary can still hit every high-value customer if the traffic mix is unlucky, and a mirrored request can still overload a downstream dependency. The route gives you control over distribution, but you need metrics, logs, health checks, and rollback authority to make the rollout safe. In practice, the route change should be paired with a short observation plan and a clear revert command.

## Part 5: HTTPRoute Filters

Filters let an HTTPRoute transform or duplicate requests as part of standard routing behavior. In older Ingress deployments, these features often appeared as controller-specific annotations whose meaning changed between controllers, cloud load balancers, and service mesh gateways. Gateway API moves common behaviors into typed fields, which makes review easier and gives controllers a clearer conformance target.

Not every filter is guaranteed everywhere. `RequestHeaderModifier` and `RequestRedirect` are Core, so every conformant implementation supports them (for redirects, status codes `301` and `302` are Core; changing the scheme is Extended). `ResponseHeaderModifier`, `URLRewrite`, `RequestMirror` and `CORS` are Extended: they behave the same wherever they are supported, but an implementation supports them only if its conformance report claims them. `ExtensionRef` is implementation-specific. Check the controller's report before you depend on an Extended filter.

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: header-filter-route
spec:
  parentRefs:
  - name: example-gateway
  rules:
  - filters:
    - type: RequestHeaderModifier
      requestHeaderModifier:
        add:
        - name: X-Custom-Header
          value: "added-by-gateway"
        remove:
        - X-Unwanted-Header
    backendRefs:
    - name: web-service
      port: 80
```

Request header modification is useful when you need to add a gateway-controlled marker or remove a header that should not reach the backend. The dangerous version is using header modification to paper over unclear ownership between clients, gateways, and applications. If an application depends on a header for authorization or tenant identity, document exactly which component sets it and how spoofed client-supplied values are handled.

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: rewrite-route
spec:
  parentRefs:
  - name: example-gateway
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /old-api
    filters:
    - type: URLRewrite
      urlRewrite:
        path:
          type: ReplacePrefixMatch
          replacePrefixMatch: /new-api
    backendRefs:
    - name: api-service
      port: 80
```

URL rewrites help during migrations because clients can keep using an old external path while the backend receives a newer internal path. `ReplacePrefixMatch` replaces only the part of the path the `PathPrefix` match consumed, so `/old-api/users` reaches the backend as `/new-api/users`. The tradeoff is observability: logs, metrics, and traces may show different paths at different layers. A clean migration plan records both the external contract and the backend contract so troubleshooting does not become a guessing exercise.

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: redirect-route
spec:
  parentRefs:
  - name: example-gateway
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /old-path
    filters:
    - type: RequestRedirect
      requestRedirect:
        scheme: https
        hostname: new.example.com
        statusCode: 301
```

Redirects are client-visible changes, so they should be treated differently from rewrites. A rewrite keeps the browser or client URL stable and changes only what the backend receives. A redirect tells the client to make a new request somewhere else, and a permanent status code can be cached aggressively. A redirect rule has no `backendRefs`: the Gateway answers the client itself. For migrations, start with temporary behavior (`302`) until you are confident that old clients, crawlers, and integrations handle the new URL.

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: mirror-route
spec:
  parentRefs:
  - name: example-gateway
  rules:
  - filters:
    - type: RequestMirror
      requestMirror:
        backendRef:
          name: api-canary
          port: 80
    backendRefs:
    - name: api-stable
      port: 80
```

Request mirroring duplicates traffic to another backend without using the mirrored response for the client. It is excellent for validating parsing, latency, and error rates against live-shaped traffic, but it is not harmless by default. The mirrored service must tolerate duplicate reads, avoid side effects, and protect downstream systems from unexpected load. If the mirror writes to a database or sends external notifications, you have built a production incident into your test plan.

Filters are easiest to operate when each route has one clear transformation purpose. A route that rewrites paths, modifies headers, redirects some clients, and mirrors requests at the same time may be valid, but it becomes difficult to reason about during failure. If several transformations are needed for a migration, stage them deliberately and record which layer owns each behavior. The reviewer should be able to predict the incoming request, gateway-transformed request, backend request, and client-visible response.

## Part 6: GRPCRoute and Protocol-Specific Routing

Gateway API provides native support for gRPC traffic through the `GRPCRoute` resource, allowing you to route requests based on gRPC services and methods rather than plain HTTP paths. That distinction matters because gRPC technically uses HTTP/2, but operators usually reason about protobuf service names, method names, and backend ports. A route that speaks the same language as the application protocol is less error-prone than encoding protocol details into generic path rules.

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: GRPCRoute
metadata:
  name: grpc-route
spec:
  parentRefs:
  - name: example-gateway
  rules:
  - matches:
    - method:
        service: myapp.v1.MyService
        method: MyMethod
    backendRefs:
    - name: grpc-backend
      port: 50051
```

Use a dedicated GRPCRoute when the routing decision is naturally about a gRPC service or method. It lets reviewers see the application-level intent directly and gives the implementation room to validate protocol-specific behavior. You could sometimes approximate this with HTTPRoute behavior, but the result is harder to read and easier to break when service names or generated paths change.

Channel status also affects protocol planning, and it moves with each release. In current releases, HTTPRoute, GRPCRoute, TLSRoute, TCPRoute and UDPRoute are all `v1` in the Standard channel: TLSRoute since Gateway API v1.5.0 and TCPRoute and UDPRoute since v1.6.0, when their `v1alpha2` versions stopped being served by the Standard channel. A cluster with an older release may have no TCPRoute at all on the Standard channel, or only the `v1alpha2` form on the Experimental channel. Layer 4 routes are also less widely implemented than HTTPRoute, so the right conversation is not only "is the kind installed?" but also "does our controller's conformance report cover it?"

Protocol-specific resources also help avoid false assumptions about what the Gateway can inspect. An HTTPRoute can inspect HTTP request attributes after the gateway understands the HTTP stream. A TLS passthrough design may only inspect SNI before forwarding encrypted bytes. A TCPRoute cannot make decisions based on HTTP headers because it is not operating at that layer. Matching the route kind to the actual protocol keeps your manifests honest and your troubleshooting path shorter.

## Part 7: Cross-Namespace Routing

Cross-namespace references are where Gateway API's security model becomes concrete. A route in one namespace may attach to a Gateway in another namespace if the Gateway listener allows that route kind and namespace. A route may also want to send traffic to a Service in another namespace, but that backend reference requires consent from the namespace that owns the Service. Gateway API makes that consent explicit through ReferenceGrant.

**Pause and predict:** an HTTPRoute in one namespace points to a Service in another namespace, but the Service's namespace has granted no permission. What status and traffic behavior would you expect? Decide before opening the explanation.

<details>
<summary>Check your prediction</summary>

The route can still be `Accepted` by its parent, but its `ResolvedRefs` condition is `False` with reason `RefNotPermitted`, and the controller must not use that backend. Requests that would have gone to it get HTTP 500, because the API requires a 500 for traffic sent to an invalid backend reference; the route must not silently substitute another backend. The target namespace must grant consent before the controller may use that Service.

</details>

Inspect the following manifest as the receiving namespace's declaration of consent, then compare its from and to fields with the route.

```yaml
# In the target namespace (where the service lives)
apiVersion: gateway.networking.k8s.io/v1
kind: ReferenceGrant
metadata:
  name: allow-routes-from-default
  namespace: backend-ns
spec:
  from:
  - group: gateway.networking.k8s.io
    kind: HTTPRoute
    namespace: default        # Allow HTTPRoutes from the default namespace
  to:
  - group: ""
    kind: Service
    name: backend-service     # Only this Service; omit name to allow every Service here
```

ReferenceGrant has been `v1` in the Standard channel since Gateway API v1.5.0; the older `gateway.networking.k8s.io/v1beta1` form is still served, so existing manifests keep working, but write new ones as `v1`. The ReferenceGrant belongs in the namespace being referenced, not the namespace making the reference. That placement is the security feature. The owner of `backend-ns` decides which source namespace and route kind may point at its Service, so a team cannot expose another team's backend simply by editing its own route manifest.

```yaml
# HTTPRoute in default namespace can now reference backend-ns service
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: cross-ns-route
  namespace: default
spec:
  parentRefs:
  - name: example-gateway
  rules:
  - backendRefs:
    - name: backend-service
      namespace: backend-ns    # Cross-namespace reference
      port: 80
```

When cross-namespace routing fails, avoid starting with packet captures. First inspect the HTTPRoute status and look for accepted parent references and resolved backend references. Then inspect the target namespace for a ReferenceGrant that matches the route group, kind, namespace, and target kind and name. Most failures are simple mismatches in namespace, kind, or an omitted grant, and the API is designed to expose those as configuration problems.

ReferenceGrant is intentionally narrow. It does not grant broad namespace-to-namespace trust, and it does not let the source namespace decide what it may consume. Two different permissions are involved in shared designs, and they are easy to confuse: `allowedRoutes` on the Gateway listener decides which namespaces may *attach* routes, while ReferenceGrant decides which objects a route or Gateway may *reference* in another namespace, such as a backend Service or a TLS Secret. That design may feel verbose in small labs, but it scales well when teams own different services.

## Part 8: TLS Configuration

Gateway listeners can terminate TLS or pass encrypted traffic through depending on the protocol and route type. In termination mode, the Gateway presents a certificate, decrypts the connection, and forwards HTTP traffic to a backend. In passthrough mode, the Gateway uses the TLS Server Name Indication (SNI) to select a backend while the backend terminates the encrypted connection. Those choices affect certificate ownership, observability, and where policy can inspect traffic.

In practice that means two listener shapes. An `HTTPS` listener with `tls.mode: Terminate` (the default when `mode` is omitted) and `certificateRefs` pointing at a `kubernetes.io/tls` Secret serves HTTPRoutes. A `TLS` listener with `tls.mode: Passthrough` serves TLSRoutes, which match on SNI hostnames only. Gateway API v1.5.0 moved TLSRoute `v1`, ListenerSet, Gateway client certificate validation and certificate selection for TLS origination into the Standard channel; TLSRoute's CEL validation needs Kubernetes 1.31 or later, which every currently supported Kubernetes release meets. A certificate Secret in another namespace needs a ReferenceGrant in that namespace, just like a backend Service. <!-- exam-version-literal: historical 1.31 -->

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: tls-gateway
spec:
  gatewayClassName: example-gateway-class
  listeners:
  - name: https
    protocol: HTTPS
    port: 443
    hostname: secure.example.com
    tls:
      mode: Terminate
      certificateRefs:
      - name: secure-tls        # TLS secret
        kind: Secret
    allowedRoutes:
      namespaces:
        from: All
```

| Mode | Listener protocol | Route kind | Behavior |
|------|-------------------|------------|----------|
| `Terminate` | `HTTPS` (or `TLS`) | HTTPRoute, GRPCRoute (or TLSRoute) | Gateway terminates TLS and routes the decrypted traffic |
| `Passthrough` | `TLS` | TLSRoute | Gateway routes by SNI and passes the encrypted stream to the backend |

Termination is easier to observe because the Gateway can apply HTTP-aware routing and filters after decryption. Passthrough is useful when backend teams must own certificates or when the Gateway should not inspect application traffic. Neither mode is universally better. The correct design depends on who owns certificates, which layer enforces policy, and whether the gateway implementation supports the exact route type and TLS behavior you intend to use. CKS Module 1.3 goes deeper into HTTPS listeners, redirects and frontend client certificate validation.

Certificate references deserve the same ownership review as backend references. If the Gateway terminates TLS, the Gateway namespace usually contains or references the certificate material, and the platform team must define how certificates are rotated. If application teams own certificates, a passthrough or delegated model may fit better, but it changes which route fields are available for HTTP-aware behavior. The TLS decision is therefore both a security decision and a routing-capability decision.

## Part 9: Debugging Gateway API

Gateway API debugging is a dependency walk, not a random sequence of `describe` commands. Start at the class because no Gateway can be programmed by a controller that does not own the referenced GatewayClass. Move to the Gateway because listeners, hostnames, TLS settings, addresses and allowedRoutes determine whether routes may attach and whether traffic can arrive. Then inspect the Route because parent acceptance, rule validity, and backend reference resolution decide whether traffic reaches a Service.

```mermaid
flowchart TD
    Start["Gateway API Issue?"]
    C0["kubectl api-resources (CRDs, release, channel)"]
    C1["kubectl get gatewayclass (ACCEPTED True?)"]
    C2["kubectl get gateway (PROGRAMMED True? ADDRESS set?)"]
    C3["Not Programmed? -> read reason (AddressNotAssigned, NoResources)"]
    C4["HTTPRoute status.parents: Accepted?"]
    C5["Accepted False? -> parentRefs, allowedRoutes, hostnames"]
    C6["HTTPRoute status.parents: ResolvedRefs?"]
    C7["ResolvedRefs False? -> Service name/port, ReferenceGrant"]
    C8["Check backend Services<br>kubectl get svc,endpointslices"]

    Start --> C0
    C0 --> C1
    C1 --> C2
    C2 --> C3
    C2 --> C4
    C4 --> C5
    C4 --> C6
    C6 --> C7
    C6 --> C8
```

Use status conditions as the primary evidence. A Gateway that is accepted but not programmed points you toward infrastructure or controller readiness. An HTTPRoute whose parent status says `Accepted: False` points you toward parent references, listener compatibility, hostnames or allowedRoutes. A route with `ResolvedRefs: False` points you toward missing Services, wrong ports, or missing ReferenceGrant permissions. This method keeps you from changing three unrelated objects at once and losing the original signal.

```bash
# List all Gateway API resources.
kubectl get gatewayclass,gateway,httproute -A

# Check Gateway status.
kubectl describe gateway example-gateway

# Check HTTPRoute status.
kubectl describe httproute my-route

# Print each parent's conditions with their reasons.
kubectl get httproute my-route \
  -o jsonpath='{range .status.parents[*].conditions[*]}{.type}={.status} {.reason}: {.message}{"\n"}{end}'
```

Route status lives under `status.parents`, one entry per parent reference an implementation has processed, and each entry names its `parentRef` and the `controllerName` that wrote it. An empty `status.parents` only says that the route is not attached to any Gateway, and it has several causes: the route has no `parentRefs` entry, the entry names a Gateway that does not exist or sits in another namespace without `namespace:`, or no running controller owns that Gateway's class. Implementations do not add parent references they cannot resolve, so check the `parentRefs` and the parent Gateway before you suspect the controller.

| Symptom | Likely cause | Next action |
|---------|--------------|-------------|
| GatewayClass `ACCEPTED` stays `Unknown` | No running controller owns its `controllerName` | Install or fix the controller, or use a class a controller owns |
| Gateway `PROGRAMMED` `False`, reason `AddressNotAssigned` | No address: for example a `LoadBalancer` Service with no load-balancer provider | Provide a load balancer or configure a ClusterIP or NodePort Service through the controller's parameters |
| Route `Accepted` `False`, reason `NotAllowedByListeners` | The listener's `allowedRoutes` does not admit this namespace or kind | Fix the namespace selector or the route's namespace |
| Route `Accepted` `False`, reason `NoMatchingParent` or `NoMatchingListenerHostname` | Wrong `sectionName` or port, or route hostnames outside the listener's hostname | Fix `parentRefs` or `hostnames` |
| Route `ResolvedRefs` `False`, reason `RefNotPermitted` | Cross-namespace backend without a matching ReferenceGrant | Create a narrow ReferenceGrant in the target namespace |
| Route `ResolvedRefs` `False`, reason `BackendNotFound` | The referenced Service does not exist (wrong name or namespace) | Fix the `backendRefs` entry |
| Route `ResolvedRefs` `False`, an implementation-specific reason such as Envoy Gateway's `PortNotFound` | The Service exists but has no port matching `backendRefs[].port` | Use a port the Service defines |
| HTTP 404 from the Gateway | No attached rule matches the host and path | Check hostnames, paths and attachment |
| HTTP 500 from the Gateway | The matching rule's backend reference is invalid | Read `ResolvedRefs` |
| HTTP 503 from the Gateway | The backend Service has no ready endpoints (implementations should return 503) | Check the Service's EndpointSlices and Pod readiness |

When a request fails, separate routing failure from backend failure. A route that never attached or never matched produces a gateway-level 404 before the backend sees traffic. A rule whose backend reference is invalid produces a 500, and a backend Service with no ready endpoints should produce a 503. Check the route status, then check the Service and its EndpointSlices, then test the backend directly from inside the cluster if the route looks healthy.

For exam practice, build a short diagnostic script in your head rather than memorizing individual commands. First confirm the CRDs and class exist, then confirm the Gateway is accepted and programmed, then confirm the route is accepted by the intended parent, then confirm resolved references, and only then test the backend Service. This order matches the dependency graph. It also prevents a common mistake where learners inspect pods first even though the route never attached.

## Patterns & Anti-Patterns

The strongest Gateway API pattern is to keep infrastructure ownership and application ownership separate. Platform teams should publish a small number of documented Gateways with clear listener names, hostname rules, TLS posture, and namespace attachment policies. Application teams should own HTTPRoutes or GRPCRoutes that attach to those Gateways and describe only their application routing. This reduces surprise because each manifest answers one ownership question.

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---------|----------------|--------------|-----------------------|
| Shared Gateway, namespace-scoped routes | Many teams share one public entry point | Operators own listeners while app teams own routes | Requires clear allowedRoutes and hostname governance |
| Weighted HTTPRoute canaries | You need controlled rollout without changing replicas | Routing percentage is independent from pod count | Needs metrics per backend and rollback discipline |
| ReferenceGrant for shared backends | A route must point to a Service in another namespace | Target namespace grants explicit consent | Name the exact Service; review grants like access-control changes |
| Pinned CRD release and controller compatibility matrix | Platform team supports several environments | API support is checked before manifests ship | Record the release and Standard or Experimental channel decision |

Another reliable pattern is to make listener names meaningful and stable. Routes can refer to a Gateway as a parent, and in more constrained designs they may target a specific listener with `sectionName`. If listener names change casually, application route ownership becomes fragile. Treat listener names like an API contract, especially when multiple teams attach routes to the same Gateway.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| One giant route owns every path | Reviewers cannot identify ownership or rollback safely | Split routes by application boundary and hostname |
| Experimental CRDs in production by accident | Alpha fields and kinds change across releases, and returning to Standard means migrating every object that uses them first | Install Experimental CRDs only through an explicit platform decision |
| Cross-namespace references without grants | Routes fail with unresolved references and unclear ownership | Create ReferenceGrant in the target namespace with narrow scope |
| Controller-specific assumptions hidden in routes | Manifests appear portable but depend on one implementation | Check conformance for every Extended feature and document implementation-specific ones |

The common thread is that Gateway API gives you better primitives, but it does not remove the need for governance. A shared Gateway with `allowedRoutes.namespaces.from: All` can be appropriate in a lab and risky in a production namespace with many tenants. A canary route can be safer than replica-count routing, but only if you monitor the right backend and can revert the weights quickly. The API improves the shape of the decision; it does not make the decision for you.

## Decision Framework

Start by asking what layer of the request you need to inspect. If the decision depends on HTTP path, host, header, query, or request filters, HTTPRoute is the natural tool. If the decision depends on gRPC service and method names, GRPCRoute communicates intent better. If the decision depends on TLS SNI without decrypting application traffic, evaluate TLSRoute and a passthrough listener. If the decision is raw TCP or UDP forwarding, confirm that the installed release serves TCPRoute or UDPRoute at `v1` and that your controller supports it before you design around it.

| Decision Point | Choose This | Avoid This When |
|----------------|-------------|-----------------|
| Simple host/path HTTP routing | HTTPRoute | You need raw TCP/UDP forwarding |
| gRPC method-aware routing | GRPCRoute | The controller does not support GRPCRoute |
| TLS termination at the edge | HTTPS listener with `Terminate` | Backend teams must own end-to-end TLS termination |
| SNI routing without decryption | TLS listener with `Passthrough` and TLSRoute | You need HTTP-level matching or filters |
| Cross-namespace backend reuse | HTTPRoute plus ReferenceGrant | Target namespace has not granted explicit permission |
| Legacy controller migration | ingress2gateway plus manual review | Provider-specific annotations encode critical behavior |
| Low-risk canary rollout | Weighted backendRefs | You lack backend-specific metrics or rollback authority |

The practical flow is: choose the route kind, choose the parent Gateway, verify the listener allows your namespace and route kind, verify backend references are local or explicitly granted, and then verify controller support for every Extended feature you used. That sequence catches most design mistakes before traffic is involved. It also maps directly to troubleshooting, which is why the same framework helps during both implementation and incident response.

Which approach would you choose here and why: a team wants `/api` and `/admin` on the same hostname, but only the platform team may change TLS settings. The right design is usually a platform-owned Gateway with an HTTPS listener and application-owned HTTPRoutes for path routing. If `/admin` belongs to a different namespace than `/api`, make the ownership explicit with separate routes and avoid hiding both applications inside one oversized manifest.

When comparing Gateway API with alternatives, do not frame the choice as modern versus obsolete. Ingress can still be appropriate for simple, stable HTTP exposure on a maintained controller when portability is not a priority. Gateway API is the better default when several teams share entry points, when advanced routing needs should be typed and reviewable, or when you want status conditions that describe attachment and reference failures directly, and it is what the Kubernetes project recommends for new designs.

For the CKA exam, practice explaining the tradeoff in operational language. A strong answer says that Gateway API reduces annotation dependence, separates platform and application ownership, supports richer route kinds, and gives clearer status. A weak answer only says that Gateway API is newer. Kubernetes rewards precise reasoning: choose the API because it models the routing problem more accurately, not because a newer resource name sounds more impressive.

## Did You Know?

- Gateway API is an add-on: like Ingress, it needs a separate controller implementation to process traffic, and Kubernetes does not ship a default Gateway controller or the Gateway API CRDs.
- The CRDs carry their own version: the `gateway.networking.k8s.io/bundle-version` and `gateway.networking.k8s.io/channel` annotations on each CRD record the release and channel that installed it, which is the quickest way to learn what a cluster runs.
- The Ingress API is frozen: it stays GA with no plans for removal but gets no new features, and the Kubernetes documentation recommends Gateway API instead.
- Implementations publish conformance reports for the Core and Extended features they claim, which gives platform teams a stronger baseline than annotation-only portability.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Missing CRDs | The learner applies Gateway resources before the API server knows their kinds | Install the Gateway API CRDs for the intended release and channel first |
| Wrong `gatewayClassName` | The Gateway references a class no running controller owns | Match the GatewayClass name and inspect its `Accepted` status |
| Waiting for a `Ready` condition | Older examples used `Ready`, which the API now reserves and controllers do not set | Read `Accepted` and `Programmed` on the Gateway and `Accepted` and `ResolvedRefs` on route parents |
| Missing or wrong `parentRefs` | The route exists but never attaches to a Gateway listener | Add the correct parent Gateway name, namespace, and `sectionName` when needed |
| Listener does not allow the namespace | `allowedRoutes` defaults to `Same`, so routes from other namespaces are refused with `NotAllowedByListeners` | Set `from: Selector` or `from: All` deliberately on the listener |
| Cross-namespace backend without consent | Cross-namespace routing fails because ownership was assumed | Create a narrow ReferenceGrant in the target namespace |
| Wrong path type | Requests do not match because `Exact`, `PathPrefix`, and regex semantics differ | Choose the match type deliberately and test representative paths, including near misses such as `/apiary` |
| Mixing release channels or old API versions | The cluster lacks a kind, or no longer serves a version such as TCPRoute `v1alpha2` on Standard | Use one release and channel, read the CRD annotations and served versions, and write current `v1` manifests |
| Testing routing without a controller | CRDs apply successfully, but no data plane programs traffic | Install or select a conformant controller, such as Envoy Gateway, Contour, Istio, Cilium or Traefik |
| Expecting an external IP on a local cluster | The controller asks for a `LoadBalancer` Service that nothing fulfills | Use a ClusterIP or NodePort Service through the controller's parameters, or add a load-balancer provider |
| Treating headers as identity | A route trusts a client-supplied header that anyone can send | Use header routing only as a routing signal unless another layer authenticates it |

## Quiz

<details>
<summary>Question 1: Your team is migrating a shared HTTP entry point from Ingress to Gateway API. A colleague asks why you cannot just keep the same Ingress objects and swap controllers. What limitation would you explain first?</summary>

Ingress can remain useful for simple host and path routing, but advanced behavior usually depends on controller-specific annotations, and the Ingress API is frozen, so it will not gain typed fields for them. Gateway API makes common features such as weighted backends, header matching, request modification, and cross-namespace reference control part of typed resources. The migration is justified when portability, role separation, and status-driven debugging matter more than preserving a familiar single-object shape. You would also explain that the controller still matters, so migration includes both API design and implementation compatibility checks.

</details>

<details>
<summary>Question 2: A platform team wants only the <code>payments</code> namespace to attach HTTPRoutes to the production Gateway, while all namespaces may attach to the staging Gateway. Where should this policy live?</summary>

The policy belongs on the Gateway listeners through `allowedRoutes`, because the Gateway owner controls who may attach routes to each listener. The production listener should use `from: Selector` with a namespace selector that matches only the approved namespace label, while staging can use `from: All`. This is better than relying on naming conventions because a refused route reports `Accepted: False` with reason `NotAllowedByListeners` and the permission is visible in the infrastructure resource. Application teams still own their routes, but they cannot bypass listener attachment rules.

</details>

<details>
<summary>Question 3: You shift a canary from 90/10 to 50/50, but you do not want to change the number of stable and canary pods. How does Gateway API support that design?</summary>

Gateway API supports this with weighted `backendRefs` inside an HTTPRoute: each backend gets its weight divided by the sum of the rule's weights. You change the weights to represent the traffic split while each Deployment scales according to its own resource needs. That separation is useful because traffic percentage and replica count are not the same operational concern. You should still verify backend metrics separately, because a small canary pool receiving half the traffic may need autoscaling or a temporary capacity increase.

</details>

<details>
<summary>Question 4: An HTTPRoute in <code>team-a</code> references a Service in <code>team-b</code>, and the route status reports <code>ResolvedRefs: False</code> with reason <code>RefNotPermitted</code>. What object is missing, where should it be created, and what do clients see meanwhile?</summary>

A ReferenceGrant is missing in `team-b`, the namespace that owns the referenced Service. Gateway API requires the target namespace to grant permission for cross-namespace references, so creating the grant in `team-a` would not prove target-owner consent. The grant should name the source route kind and namespace and the target Service. Until it exists, requests that would go to that backend get HTTP 500. After creating it, re-check the route's `ResolvedRefs` condition and send a request rather than assuming traffic changed immediately.

</details>

<details>
<summary>Question 5: A developer wants to route API v2 traffic only when <code>X-Version: v2</code> is present, with v1 as the default for the same <code>/api</code> path. What makes HTTPRoute a better fit than an annotation-heavy Ingress, and which rule wins?</summary>

HTTPRoute has standard header match fields, so the routing intent is visible in the resource schema rather than encoded in a controller-specific annotation. Both rules match `/api`, and Gateway API's precedence rules give the rule with more header matches priority, so requests carrying `X-Version: v2` go to v2 and all other `/api` requests go to v1, on every conformant implementation. You still test the controller's behavior, but the configuration is no longer tied to one annotation vocabulary.

</details>

<details>
<summary>Question 6: A copied manifest says <code>apiVersion: gateway.networking.k8s.io/v1alpha2</code> and <code>kind: TCPRoute</code>. The cluster runs the Standard channel of a current Gateway API release, and <code>kubectl apply</code> fails with "no matches for kind" for that version. What should you check before changing anything else?</summary>

Read which versions the TCPRoute CRD serves from its `.spec.versions` entries with `served: true` (`kubectl api-resources` shows only the preferred version), and read the CRD's `bundle-version` and `channel` annotations. TCPRoute and UDPRoute graduated to `v1` in Gateway API v1.6.0, and the Standard channel no longer serves `v1alpha2`, so the fix is to write the manifest as `gateway.networking.k8s.io/v1`, not to install the Experimental channel. Then confirm that the controller supports TCPRoute before you rely on it.

</details>

<details>
<summary>Question 7: A TLSRoute manifest that installs cleanly on current clusters is rejected by an old cluster's API server before any controller sees it. How would you explain the difference?</summary>

Current Gateway API TLSRoute CRDs use CEL validation rules that need a Kubernetes 1.31 or later API server, so an older API server cannot run them, while every currently supported Kubernetes release can. The right response is to align the Gateway API release, the Kubernetes version and the controller compatibility matrix. Editing random route fields without checking those versions is likely to hide the actual cause. <!-- exam-version-literal: historical 1.31 -->

</details>

<details>
<summary>Question 8: On a local kind cluster, a Gateway owned by a working controller shows <code>PROGRAMMED False</code> and no address, and the controller's Service shows <code>EXTERNAL-IP &lt;pending&gt;</code>. The HTTPRoutes are accepted. What is wrong, and what is not?</summary>

The routing configuration is not the problem: the route is accepted, so editing it changes nothing. The Gateway asked for a `LoadBalancer` Service and the cluster has no load-balancer provider, so no address is assigned and the controller reports `Programmed: False` with reason `AddressNotAssigned`. Fix the infrastructure: provide a load balancer, or configure the controller (for Envoy Gateway, through an `EnvoyProxy` referenced by `infrastructure.parametersRef`) to expose the Gateway with a ClusterIP or NodePort Service.

</details>

## Hands-On Exercise

In this exercise you create a throwaway Kubernetes 1.37 cluster, install a real Gateway API controller into it, and prove the whole chain from status and from live requests: the CRDs and their release, an accepted GatewayClass, a Gateway that is refused an address and then programmed, path and header matches, a weighted split, a refused route namespace, and a cross-namespace backend that is refused until its namespace grants it. The controller is Envoy Gateway `v1.10.0`, used as an illustrative example because it is conformant, ships as one pinned file with the Gateway API CRDs it was built against, and is tested on Kubernetes `v1.34` to `v1.37`; any conformant controller would teach the same status model. <!-- exam-version-literal: example 1.37 -->

This exercise was NOT EXECUTED for this revision of the lesson. Each task states the expected result, derived from the Kubernetes 1.37, kind v0.33.0, Gateway API and Envoy Gateway `v1.10.0` behaviour cited in Sources, not from a recorded run: record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

The lab pulls these images, each pinned: the kind node image by tag and digest; `envoyproxy/gateway:v1.10.0`, the controller and its certificate job, from the pinned `install.yaml`; the Envoy proxy image that Envoy Gateway `v1.10.0` pins by digest (`envoyproxy/envoy:distroless-v1.40.2`) for each Gateway; `nginx:1.30` for the backends, because its image renders `/etc/nginx/templates/*.template` files with environment variables at start-up, so one small template makes each backend answer with its own name; and `curlimages/curl:8.23.0` for an in-cluster client, because `curl` can set the `Host` header, extra headers and a status-code readout in one command.

### Setup

You need Docker with a running daemon and internet access for the image pulls, kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that Docker answers, and records the ID of the Docker daemon that answered, writes it to a `docker-id` file in the run directory before creating the cluster, and so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. <!-- exam-version-literal: example 1.36 1.38 -->

The block defines five helpers. `gwlab` runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, and a `kubectl` cache directory inside the run directory on every call, so discovery and HTTP caches for this cluster never land in your home directory; every task names its namespace with `--namespace`. `gwlab_expect_route <namespace> <route> <condition> <status> <reason>` reads the condition of the route's first parent every 2 seconds for about a minute and passes only when the `kubectl` call succeeds and prints exactly that status and reason; a failed `kubectl` call never counts as a match. `gwlab_backend <namespace> <name>` creates an `nginx:1.30` Deployment and Service that answer every request with the backend's name. `gwlab_curl <host> <path> [curl arguments]` sends one request from the client Pod to the Gateway's address with that `Host` header and prints the body followed by the status code in brackets, such as `web [200]`. `gwlab_expect_http '<expected output>' <host> <path> [curl arguments]` repeats `gwlab_curl` every 2 seconds for about 30 seconds, because the controller programs Envoy shortly after the API accepts a change, and passes only when `curl` exits 0 and the output matches exactly.

```bash
gwlab() {
  command kubectl --kubeconfig "${GWLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$GWLAB_DIR/cache" \
    --context "kind-${GWLAB_CLUSTER:?run the Setup block first}" "$@"
}
gwlab_expect_route() {  # usage: gwlab_expect_route <namespace> <route> <condition> <status> <reason>
  local ns=$1 route=$2 cond=$3 want="$4 $5" out attempt
  for attempt in {1..30}; do
    if out=$(gwlab get httproute "$route" --namespace "$ns" \
        -o jsonpath="{.status.parents[0].conditions[?(@.type==\"$cond\")].status} {.status.parents[0].conditions[?(@.type==\"$cond\")].reason}"); then
      if [[ $out == "$want" ]]; then echo "PASS $ns/$route $cond: $out"; return 0; fi
    fi
    sleep 2
  done
  echo "FAIL: $ns/$route $cond: expected '$want', last output '$out'" >&2
  return 1
}
gwlab_backend() {  # usage: gwlab_backend <namespace> <name>
  gwlab apply --namespace "$1" -f - <<EOF &&
apiVersion: apps/v1
kind: Deployment
metadata:
  name: $2
spec:
  replicas: 1
  selector:
    matchLabels:
      app: $2
  template:
    metadata:
      labels:
        app: $2
    spec:
      containers:
      - name: nginx
        image: nginx:1.30
        env:
        - name: BACKEND_NAME
          value: $2
        ports:
        - containerPort: 80
        volumeMounts:
        - name: template
          mountPath: /etc/nginx/templates
      volumes:
      - name: template
        configMap:
          name: echo-template
EOF
    gwlab expose deployment "$2" --namespace "$1" --port 80
}
gwlab_curl() {  # usage: gwlab_curl <host> <path> [curl arguments]
  local host=$1 path=$2
  shift 2
  gwlab exec client --namespace team-a -- curl -sS --max-time 5 -w ' [%{http_code}]' \
    -H "Host: $host" "$@" "http://${GWLAB_ADDR:?finish Task 2 first}$path"
}
gwlab_expect_http() {  # usage: gwlab_expect_http '<expected output>' <host> <path> [curl arguments]
  local want=$1 out rc attempt
  shift
  for attempt in {1..15}; do
    rc=0
    out=$(gwlab_curl "$@") || rc=$?
    if [[ $rc -eq 0 && $out == "$want" ]]; then echo "PASS $*: $out"; return 0; fi
    sleep 2
  done
  echo "FAIL: $*: expected '$want', got exit $rc and output '$out'" >&2
  return 1
}
gwlab_must_fail() {  # usage: gwlab_must_fail '<text the error must contain>' <command...>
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
gwlab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${GWLAB_CREATED:-} || -n ${GWLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${GWLAB_CLUSTER:-unknown}'; run gwlab_cleanup first." >&2; false
elif [[ -z $gwlab_minor || $gwlab_minor -lt 36 || $gwlab_minor -gt 38 ]]; then
  echo "kubectl client minor '${gwlab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! docker info >/dev/null 2>&1; then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif ! GWLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $GWLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset GWLAB_DOCKER_ID; false
else
  GWLAB_DIR=$(mktemp -d /tmp/cka-gwlab.XXXXXXXX) &&
    GWLAB_CLUSTER=cka-gwlab-$(printf %s "${GWLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$GWLAB_DOCKER_ID" > "$GWLAB_DIR/docker-id" &&
    printf 'GWLAB_DIR=%s\nGWLAB_CLUSTER=%s\nGWLAB_DOCKER_ID=%s\n' "$GWLAB_DIR" "$GWLAB_CLUSTER" "$GWLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$GWLAB_CLUSTER" \
      --kubeconfig "$GWLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    GWLAB_CREATED=true &&
    gwlab version
fi
```

Continue only when the block printed the `GWLAB_DIR=...`, `GWLAB_CLUSTER=...` and `GWLAB_DOCKER_ID=...` lines, kind reported the cluster ready, and `gwlab version` shows a server version of `v1.37.0`. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the empty directory with `kept_id=$(<"$GWLAB_DIR/docker-id"); rm -f "$GWLAB_DIR/docker-id" && rmdir "$GWLAB_DIR" && unset GWLAB_DIR GWLAB_CLUSTER GWLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$GWLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$GWLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `GWLAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$GWLAB_DIR/kubeconfig"; kept_id=$(<"$GWLAB_DIR/docker-id"); rm -f "$GWLAB_DIR/docker-id" && rmdir "$GWLAB_DIR" && unset GWLAB_DIR GWLAB_CLUSTER GWLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$GWLAB_DIR/docker-id"; false; }`.

`gwlab` refuses to run when `GWLAB_DIR` or `GWLAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `GWLAB_DIR: run the Setup block first` and runs nothing. Each `gwlab_expect_route` and `gwlab_expect_http` line prints `PASS ...` or `FAIL: ...`; any `FAIL:` line means the cluster disagrees with the expected result, so stop and explain it before you continue.

### Task 1: Read What the Cluster Has, Then Install a Controller

A new kind cluster has no Gateway API at all. Prove that, install Envoy Gateway `v1.10.0` from its pinned release file, and then read which Gateway API release and channel it brought.

```bash
gwlab_must_fail 'gateways.gateway.networking.k8s.io" not found' gwlab get crd gateways.gateway.networking.k8s.io
gwlab apply --server-side -f https://github.com/envoyproxy/gateway/releases/download/v1.10.0/install.yaml
gwlab wait deployment/envoy-gateway --namespace envoy-gateway-system --for=condition=Available --timeout=300s
gwlab api-resources --api-group=gateway.networking.k8s.io
gwlab get crd gateways.gateway.networking.k8s.io httproutes.gateway.networking.k8s.io referencegrants.gateway.networking.k8s.io \
  -o 'custom-columns=CRD:.metadata.name,RELEASE:.metadata.annotations.gateway\.networking\.k8s\.io/bundle-version,CHANNEL:.metadata.annotations.gateway\.networking\.k8s\.io/channel'
```

Each expected refusal runs through the lab's `must_fail` helper, which passes only when the command fails and its output contains the text the task names, and which keeps that command inside an `if`, so a refusal is the normal path and does not end a shell that has `errexit` set; an `UNEXPECTED:` line means the API server accepted or returned something it should have refused, so stop and explain it. Expected results: the first command fails with `Error from server (NotFound): customresourcedefinitions.apiextensions.k8s.io "gateways.gateway.networking.k8s.io" not found`, because kind installs no Gateway API. The apply prints one `serverside-applied` line per object, among them the Gateway API CRDs, Envoy Gateway's own CRDs such as `envoyproxies.gateway.envoyproxy.io`, the `envoy-gateway-system` namespace, and the `safe-upgrades.gateway.networking.k8s.io` ValidatingAdmissionPolicy. Server-side apply is required here: the Experimental CRDs are too large for the annotation client-side apply writes. The wait prints `deployment.apps/envoy-gateway condition met` once the controller is available. `api-resources` lists ten kinds in the `gateway.networking.k8s.io/v1` API version, among them `gatewayclasses` (`gc`), `gateways` (`gtw`), `httproutes`, `grpcroutes`, `referencegrants` (`refgrant`), `tlsroutes`, `tcproutes`, `udproutes` and `listenersets` (`lset`). The last table shows `v1.6.1` and `experimental` for all three CRDs: this controller release bundles the Experimental channel of the Gateway API release it was built against. On a production platform you would decide the channel deliberately and follow the controller's documentation for clusters whose CRDs are managed separately.

### Task 2: Accept a GatewayClass and Program a Gateway

Create the class Envoy Gateway owns and, for contrast, a class nobody owns. Then create a Gateway with the controller's defaults and watch it fail to get an address, and finally a Gateway whose infrastructure parameters ask for a ClusterIP Service.

```bash
gwlab apply -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: GatewayClass
metadata:
  name: eg
spec:
  controllerName: gateway.envoyproxy.io/gatewayclass-controller
---
apiVersion: gateway.networking.k8s.io/v1
kind: GatewayClass
metadata:
  name: nobody-owns-this
spec:
  controllerName: example.com/no-such-controller
EOF
gwlab wait gatewayclass/eg --for=condition=Accepted --timeout=120s
gwlab get gatewayclass
gwlab delete gatewayclass nobody-owns-this
```

Expected results: `gatewayclass.gateway.networking.k8s.io/eg created` and the same for `nobody-owns-this`, then `gatewayclass.gateway.networking.k8s.io/eg condition met`. The table shows `eg` with `CONTROLLER` `gateway.envoyproxy.io/gatewayclass-controller` and `ACCEPTED` `True`, and `nobody-owns-this` with `ACCEPTED` `Unknown`: the CRD's default status (`Waiting for controller`, reason `Pending`) is still there because no controller claims that name. The delete prints `gatewayclass.gateway.networking.k8s.io "nobody-owns-this" deleted`.

```bash
gwlab create namespace infra
gwlab apply --namespace infra -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: demo-lb
spec:
  gatewayClassName: eg
  listeners:
  - name: http
    protocol: HTTP
    port: 80
EOF
gwlab wait gateway/demo-lb --namespace infra --for=condition=Programmed=false --timeout=120s
gwlab get gateway demo-lb --namespace infra \
  -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}: {.message}{"\n"}{end}'
gwlab_demo_ok=false
for gwlab_try in {1..30}; do
  if gwlab_demo_type=$(gwlab get service --namespace envoy-gateway-system \
      -l gateway.envoyproxy.io/owning-gateway-name=demo-lb -o jsonpath='{.items[*].spec.type}') &&
    [[ $gwlab_demo_type == LoadBalancer ]]; then
    gwlab_demo_ok=true
    break
  fi
  sleep 2
done
if [[ $gwlab_demo_ok == true ]]; then
  gwlab get service --namespace envoy-gateway-system -l gateway.envoyproxy.io/owning-gateway-name=demo-lb &&
    gwlab delete gateway demo-lb --namespace infra
else
  echo 'FAIL: no LoadBalancer Service for demo-lb after about 60 seconds; kept the Gateway for inspection.' >&2
fi
```

Expected results: `namespace/infra created`, `gateway.gateway.networking.k8s.io/demo-lb created`, and `condition met`. The conditions read `Accepted=True Accepted: ...` and `Programmed=False AddressNotAssigned: No addresses have been assigned to the Gateway`. Envoy Gateway reports `AddressNotAssigned` both before it has created the Gateway's Service and when that Service has no external address, so the wait can return before the Service exists; the loop then polls for up to a minute, checking each `kubectl` call's exit status, until the `LoadBalancer` Service appears. The Service table shows one `envoy-infra-demo-lb-<hash>` Service of `TYPE` `LoadBalancer` with `EXTERNAL-IP` `<pending>`: Envoy Gateway asked for a load balancer, and a kind cluster has none to give, so the Gateway has no address. Nothing about routing is wrong. Deleting the Gateway also makes the controller remove its Envoy Deployment and Service.

```bash
gwlab apply --namespace infra -f - <<'EOF'
apiVersion: gateway.envoyproxy.io/v1alpha1
kind: EnvoyProxy
metadata:
  name: cluster-ip-proxy
spec:
  provider:
    type: Kubernetes
    kubernetes:
      envoyService:
        type: ClusterIP
---
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: web-gw
spec:
  gatewayClassName: eg
  infrastructure:
    parametersRef:
      group: gateway.envoyproxy.io
      kind: EnvoyProxy
      name: cluster-ip-proxy
  listeners:
  - name: http
    protocol: HTTP
    port: 80
    allowedRoutes:
      namespaces:
        from: Selector
        selector:
          matchLabels:
            gateway-access: "true"
EOF
gwlab wait gateway/web-gw --namespace infra --for=condition=Programmed --timeout=300s
gwlab get gateway web-gw --namespace infra
GWLAB_ADDR=$(gwlab get gateway web-gw --namespace infra -o jsonpath='{.status.addresses[0].value}') &&
  [[ -n $GWLAB_ADDR ]] && echo "GWLAB_ADDR=$GWLAB_ADDR"
```

Expected results: `envoyproxy.gateway.envoyproxy.io/cluster-ip-proxy created`, `gateway.gateway.networking.k8s.io/web-gw created`, and `condition met` once the Envoy Deployment is available, which can take a minute while the proxy image is pulled. The Gateway table shows `CLASS` `eg`, an `ADDRESS` from the Service range such as `10.96.x.y`, and `PROGRAMMED` `True`; with a ClusterIP Service the controller reports the ClusterIP as the Gateway's address and the message `Address assigned to the Gateway, 1/1 envoy replicas available`. The last line prints `GWLAB_ADDR=` and that address. `infrastructure.parametersRef` is a standard Gateway field; what it points at (here an `EnvoyProxy`) is implementation-specific. The address is reachable only from inside the cluster, which is why the tasks send requests from a client Pod. The listener admits routes only from namespaces labelled `gateway-access=true`.

### Task 3: Attach a Route, Then Prove Path and Header Matches

Create the application namespace, its backends and a client Pod, then attach an HTTPRoute before the namespace is allowed to, and read the refusal.

```bash
gwlab create namespace team-a
gwlab create configmap echo-template --namespace team-a \
  --from-literal=default.conf.template='server { listen 80; location / { default_type text/plain; return 200 "${BACKEND_NAME}"; } }'
gwlab_backend team-a web
gwlab_backend team-a api-v1
gwlab_backend team-a api-v2
gwlab run client --namespace team-a --image=curlimages/curl:8.23.0 --restart=Never --command -- sleep 86400
gwlab rollout status deployment/web deployment/api-v1 deployment/api-v2 --namespace team-a --timeout=180s
gwlab wait pod/client --namespace team-a --for=condition=Ready --timeout=180s
```

Expected results: `namespace/team-a created`, `configmap/echo-template created`, then for each backend `deployment.apps/<name> created` and `service/<name> exposed`, then `pod/client created`, three `successfully rolled out` lines, and `pod/client condition met`. The single quotes keep your shell from expanding `${BACKEND_NAME}`; the nginx image fills it in from each container's environment when it starts.

```bash
gwlab apply --namespace team-a -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: shop
spec:
  parentRefs:
  - name: web-gw
    namespace: infra
  hostnames:
  - shop.example.com
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /api
      headers:
      - name: X-Version
        value: v2
    backendRefs:
    - name: api-v2
      port: 80
  - matches:
    - path:
        type: PathPrefix
        value: /api
    backendRefs:
    - name: api-v1
      port: 80
  - backendRefs:
    - name: web
      port: 80
EOF
gwlab_expect_route team-a shop Accepted False NotAllowedByListeners
gwlab label namespace team-a gateway-access=true
gwlab_expect_route team-a shop Accepted True Accepted
gwlab_expect_route team-a shop ResolvedRefs True ResolvedRefs
```

Expected results: `httproute.gateway.networking.k8s.io/shop created`, then `PASS team-a/shop Accepted: False NotAllowedByListeners`: the parent reference is right, but the listener's selector does not admit `team-a` yet, and the controller says so with the message `No listeners included by this parent ref allowed this attachment.`. After `namespace/team-a labeled`, the controller re-evaluates the route on its own and the next two lines print `PASS team-a/shop Accepted: True Accepted` and `PASS team-a/shop ResolvedRefs: True ResolvedRefs`.

```bash
gwlab_expect_http 'api-v1 [200]' shop.example.com /api/orders
gwlab_expect_http 'api-v2 [200]' shop.example.com /api/orders -H 'X-Version: v2'
gwlab_expect_http 'web [200]' shop.example.com /
gwlab_expect_http 'web [200]' shop.example.com /apiary
gwlab_expect_http ' [404]' unknown.example.com / -o /dev/null
```

Expected results: five `PASS` lines. `/api/orders` reaches `api-v1`; the same path with `X-Version: v2` reaches `api-v2`, because both rules match the path and the rule with a header match takes precedence. `/` falls through to the default rule, whose omitted `matches` means `PathPrefix /`. `/apiary` also reaches `web`, not an API backend, because `PathPrefix /api` matches whole path elements. A host that no attached route names gets `404` from the Gateway with an empty body; `-o /dev/null` discards the body, so only the space and the status code remain.

### Task 4: Split Traffic by Weight

Send one hostname's traffic to two backends at 80 to 20 without touching either Deployment.

```bash
gwlab apply --namespace team-a -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: canary
spec:
  parentRefs:
  - name: web-gw
    namespace: infra
  hostnames:
  - canary.example.com
  rules:
  - backendRefs:
    - name: api-v1
      port: 80
      weight: 80
    - name: api-v2
      port: 80
      weight: 20
EOF
gwlab_expect_route team-a canary Accepted True Accepted
gwlab_expect_http 'api-v1 [200]' canary.example.com /
gwlab_split=$(gwlab exec client --namespace team-a -- sh -c \
  'for i in $(seq 1 100); do curl -fsS --max-time 5 -H "Host: canary.example.com" "http://$0/" || exit 1; echo; done' \
  "$GWLAB_ADDR") && sort <<<"$gwlab_split" | uniq -c
```

Expected results: `httproute.gateway.networking.k8s.io/canary created`, `PASS team-a/canary Accepted: True Accepted`, and a `PASS` line once the route serves traffic (each attempt has an 80 percent chance of reaching `api-v1`, so the retry loop passes within a few attempts). The final command prints two counted lines, `api-v1` and `api-v2`, adding up to 100. Envoy picks a backend per request with probability weight divided by the weight total, so `api-v2` gets about 20 of 100 requests: most runs fall roughly between 10 and 30, and no run is guaranteed to show exactly 80 and 20. If the command prints nothing, one request failed and the loop stopped: read the `curl` error it printed. Each Deployment still has one replica: the split is a routing decision, not a capacity decision.

### Task 5: Cross a Namespace Boundary With a ReferenceGrant

Put a shared backend in `team-b` and point a `team-a` route at it, first without consent and then with it.

```bash
gwlab create namespace team-b
gwlab create configmap echo-template --namespace team-b \
  --from-literal=default.conf.template='server { listen 80; location / { default_type text/plain; return 200 "${BACKEND_NAME}"; } }'
gwlab_backend team-b catalog
gwlab rollout status deployment/catalog --namespace team-b --timeout=180s
gwlab apply --namespace team-a -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: catalog
spec:
  parentRefs:
  - name: web-gw
    namespace: infra
  hostnames:
  - catalog.example.com
  rules:
  - backendRefs:
    - name: catalog
      namespace: team-b
      port: 80
EOF
gwlab_expect_route team-a catalog Accepted True Accepted
gwlab_expect_route team-a catalog ResolvedRefs False RefNotPermitted
gwlab get httproute catalog --namespace team-a \
  -o jsonpath='{.status.parents[0].conditions[?(@.type=="ResolvedRefs")].message}{"\n"}'
gwlab_expect_http ' [500]' catalog.example.com / -o /dev/null
```

Expected results: `namespace/team-b created`, the ConfigMap, Deployment and Service lines, and `successfully rolled out`. The route is accepted by its parent, because `team-a` may attach to the listener, but `PASS team-a/catalog ResolvedRefs: False RefNotPermitted` shows the backend was refused. The message reads `Failed to process route rule 0 backendRef 0: Backend ref to Service team-b/catalog not permitted by any ReferenceGrant.` The request gets `500`: Gateway API requires a 500 for traffic sent to an invalid backend reference, and the controller never used `team-b`'s Service.

```bash
gwlab apply --namespace team-b -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: ReferenceGrant
metadata:
  name: team-a-routes-to-catalog
spec:
  from:
  - group: gateway.networking.k8s.io
    kind: HTTPRoute
    namespace: team-a
  to:
  - group: ""
    kind: Service
    name: catalog
EOF
gwlab_expect_route team-a catalog ResolvedRefs True ResolvedRefs
gwlab_expect_http 'catalog [200]' catalog.example.com /
gwlab get gateway web-gw --namespace infra -o jsonpath='{.status.listeners[0].attachedRoutes}{"\n"}'
```

Expected results: `referencegrant.gateway.networking.k8s.io/team-a-routes-to-catalog created`, then `PASS team-a/catalog ResolvedRefs: True ResolvedRefs` and `PASS catalog.example.com /: catalog [200]`. The grant lives in `team-b`, the namespace that owns the Service, and names exactly one Service; without `name`, it would allow every Service in `team-b`. The last command prints `3`: `shop`, `canary` and `catalog` are attached to the `http` listener.

**Card A: Platform and application teams can safely edit one shared Ingress object.** What failure would this assumption hide during review or rollback? Decide before opening the explanation.

<details>
<summary>Check your prediction</summary>

Failure layer: shared configuration ownership and change isolation. Next action: assign the platform team the Gateway and the application team its HTTPRoute, then review and roll back their changes separately; a shared Ingress can couple both teams' edits and widen the impact of a mistake.

</details>

**Card B: A canary percentage has to be implemented by changing Deployment replica counts.** What would you inspect before changing workload capacity? Decide before opening the explanation.

<details>
<summary>Check your prediction</summary>

Failure layer: request routing versus workload capacity. Next action: inspect and change the HTTPRoute backend weights for the desired request split, then scale each Deployment according to its capacity needs; Pod counts do not directly set the route's percentage.

</details>

**Card C: An HTTPRoute can reference a Service in another namespace without a ReferenceGrant.** What evidence would you seek before trusting that backend? Decide before opening the explanation.

<details>
<summary>Check your prediction</summary>

Failure layer: cross-namespace backend authorization. Next action: check the route's `ResolvedRefs` status, expect reason `RefNotPermitted` and HTTP 500 for that backend, and create a matching ReferenceGrant in the Service's namespace with consent from that namespace's owner; without it, the backend reference remains unresolved.

</details>

**Card D: An HTTPRoute with no parentRef still programs the Gateway.** Which attachment evidence would you check before testing traffic? Decide before opening the explanation.

<details>
<summary>Check your prediction</summary>

Failure layer: route attachment to a Gateway. Next action: add a valid `parentRefs` entry and inspect the HTTPRoute parent status for acceptance; without a parent reference, this route cannot affect Gateway traffic and gets no `status.parents` entry, even if the Gateway itself is already programmed.

</details>

**Success Criteria**:

- [ ] Explain the Gateway API resource hierarchy from GatewayClass to Route to Service.
- [ ] Read which Gateway API release, channel and kinds a cluster serves before writing manifests.
- [ ] Explain why a GatewayClass stays `Unknown` and why a Gateway reports `AddressNotAssigned`, and fix the second one.
- [ ] Configure path-based and header-based routing and predict which rule wins.
- [ ] Configure weighted traffic splitting without changing Deployment replica counts.
- [ ] Diagnose `NotAllowedByListeners` and `RefNotPermitted` from route status and fix each in the right namespace.

### Practice Drills

These drills build exam speed on manifest shape. Run them in the lab cluster, after Task 5 and before Cleanup. Drills 1 to 6 use a GatewayClass that no controller owns, so expect the API server to accept every object while nothing programs traffic: the Gateways stay `PROGRAMMED` `Unknown`, the routes get no `status.parents`, and the drills create no backends because no traffic will flow. Drill 7 uses the working `web-gw` Gateway and real backends.

#### Drill 1: Check Gateway API Installation

```bash
gwlab api-resources --api-group=gateway.networking.k8s.io
gwlab get gatewayclass
gwlab get gateway --all-namespaces
gwlab get httproute --all-namespaces
gwlab create namespace drills
```

Expected results: the ten `v1` kinds from Task 1, the `eg` class with `ACCEPTED` `True`, the `web-gw` Gateway in `infra`, the `shop`, `canary` and `catalog` routes in `team-a`, and `namespace/drills created`.

#### Drill 2: Create Basic Gateway

```bash
gwlab apply -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: GatewayClass
metadata:
  name: drill-class
spec:
  controllerName: drill.example.com/controller
EOF
gwlab apply --namespace drills -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: drill-gateway
spec:
  gatewayClassName: drill-class
  listeners:
  - name: http
    protocol: HTTP
    port: 80
    allowedRoutes:
      namespaces:
        from: Same
EOF
gwlab get gateway drill-gateway --namespace drills
```

Expected results: both objects are created, and the Gateway shows `CLASS` `drill-class`, no `ADDRESS` and `PROGRAMMED` `Unknown`: the default status is still `Waiting for controller`.

#### Drill 3: Path-Based HTTPRoute

```bash
gwlab apply --namespace drills -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: path-route
spec:
  parentRefs:
  - name: drill-gateway
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /service1
    backendRefs:
    - name: svc1
      port: 80
  - matches:
    - path:
        type: PathPrefix
        value: /service2
    backendRefs:
    - name: svc2
      port: 80
EOF
gwlab get httproute path-route --namespace drills -o jsonpath='{.status.parents}{"\n"}'
```

Expected results: `httproute.gateway.networking.k8s.io/path-route created` and an empty line: no controller owns `drill-class`, so nobody wrote route status, and the missing Services `svc1` and `svc2` go unreported for the same reason.

#### Drill 4: Traffic Splitting

```bash
gwlab apply --namespace drills -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: split-route
spec:
  parentRefs:
  - name: drill-gateway
  rules:
  - backendRefs:
    - name: stable
      port: 80
      weight: 80
    - name: canary
      port: 80
      weight: 20
EOF
gwlab get httproute split-route --namespace drills -o jsonpath='{.spec.rules[0].backendRefs[*].weight}{"\n"}'
```

Expected results: the route is created and the last command prints `80 20`.

#### Drill 5: Header-Based Routing

```bash
gwlab apply --namespace drills -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: header-route
spec:
  parentRefs:
  - name: drill-gateway
  rules:
  - matches:
    - headers:
      - name: X-Version
        value: v2
    backendRefs:
    - name: v2
      port: 80
  - backendRefs:
    - name: v1
      port: 80
EOF
gwlab get httproute header-route --namespace drills -o jsonpath='{.spec.rules[0].matches[0].headers[0].type}{"\n"}'
```

Expected results: the route is created and the last command prints `Exact`: the API server filled in the default header match type. The second rule shows the same defaulting for paths: its omitted `matches` becomes `PathPrefix /`.

#### Drill 6: Host-Based Routing and Server-Side Dry Run

```bash
gwlab_must_fail 'value must be an absolute path' gwlab apply --namespace drills --dry-run=server -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: api-route
spec:
  parentRefs:
  - name: drill-gateway
  hostnames:
  - "api.example.com"
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: api
    backendRefs:
    - name: api
      port: 80
EOF
```

As in Task 1, the expected refusal runs through `gwlab_must_fail`. Expected result: the API server rejects the route with `The HTTPRoute "api-route" is invalid:` followed by the CRD's validation message `value must be an absolute path and start with '/' when type one of ['Exact', 'PathPrefix']`. `--dry-run=server` runs the full CRD schema and CEL validation without storing anything, which makes it a fast way to check a Gateway API manifest. Fix the value to `/api` and run it again: `httproute.gateway.networking.k8s.io/api-route created (server dry run)`.

#### Drill 7: Challenge - Complete Gateway API Setup

Complete this without looking at the solution first. In the `drills` namespace, create backends named `frontend`, `backend`, and `admin`; let the namespace attach routes to `web-gw`; create one HTTPRoute for host `challenge.example.com` that sends `/admin` to `admin`, `/api` to `backend`, and everything else to `frontend`; prove each path with a request; then remove the drill objects.

```bash
# YOUR TASK: Complete the challenge in one focused practice session.
```

<details>
<summary>Solution</summary>

```bash
# 1. Backends and namespace permission.
gwlab create configmap echo-template --namespace drills \
  --from-literal=default.conf.template='server { listen 80; location / { default_type text/plain; return 200 "${BACKEND_NAME}"; } }'
gwlab_backend drills frontend
gwlab_backend drills backend
gwlab_backend drills admin
gwlab rollout status deployment/frontend deployment/backend deployment/admin --namespace drills --timeout=180s
gwlab label namespace drills gateway-access=true

# 2. One route, three rules.
gwlab apply --namespace drills -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: challenge-routes
spec:
  parentRefs:
  - name: web-gw
    namespace: infra
  hostnames:
  - challenge.example.com
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /admin
    backendRefs:
    - name: admin
      port: 80
  - matches:
    - path:
        type: PathPrefix
        value: /api
    backendRefs:
    - name: backend
      port: 80
  - backendRefs:
    - name: frontend
      port: 80
EOF

# 3. Verify status, then traffic.
gwlab_expect_route drills challenge-routes Accepted True Accepted
gwlab_expect_http 'admin [200]' challenge.example.com /admin/users
gwlab_expect_http 'backend [200]' challenge.example.com /api
gwlab_expect_http 'frontend [200]' challenge.example.com /

# 4. Remove the drill objects.
gwlab delete namespace drills
gwlab delete gatewayclass drill-class
```

Expected results: three backends roll out, the namespace is labelled, the route is accepted, and the three requests print `PASS` with `admin [200]`, `backend [200]` and `frontend [200]`. Deleting the namespace removes the drill Gateway, routes and backends; the GatewayClass is cluster-scoped, so it needs its own delete. The Cleanup block below removes everything else.

</details>

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes the controller, every Gateway API object and every workload the tasks created) and the run's private directory. The function refuses to run unless this session created the cluster and `GWLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `GWLAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by its per-run name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, its kubeconfig, and the now empty directory. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
gwlab_cleanup() {
  local clusters daemon recorded extra
  [[ ${GWLAB_CREATED:-} == true && -n ${GWLAB_CLUSTER:-} && -d ${GWLAB_DIR:-} && -n ${GWLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $GWLAB_DIR =~ ^/tmp/cka-gwlab\.[[:alnum:]]{8}$ ||
    $GWLAB_CLUSTER != "cka-gwlab-$(printf %s "${GWLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$GWLAB_DIR and $GWLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$GWLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$GWLAB_DOCKER_ID" ]]; then
    echo "The daemon record $GWLAB_DIR/docker-id is missing or differs from GWLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run gwlab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$GWLAB_CLUSTER" --kubeconfig "$GWLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $GWLAB_DIR until deletion of $GWLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$GWLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $GWLAB_CLUSTER; run gwlab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$GWLAB_DIR/cache" &&
    rm -f -- "$GWLAB_DIR/kubeconfig" &&
    if ! extra=$(find "$GWLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $GWLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$GWLAB_DIR/docker-id" && rmdir -- "$GWLAB_DIR" || { printf '%s\n' "$recorded" > "$GWLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $GWLAB_CLUSTER and $GWLAB_DIR."
  unset GWLAB_CREATED GWLAB_CLUSTER GWLAB_DIR GWLAB_DOCKER_ID GWLAB_ADDR gwlab_minor gwlab_split gwlab_demo_ok gwlab_demo_type gwlab_try
  unset -f gwlab gwlab_must_fail gwlab_expect_route gwlab_backend gwlab_curl gwlab_expect_http
}
if ! gwlab_cleanup; then
  echo "gwlab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected result: kind prints `Deleting cluster "cka-gwlab-..."`, then the final line reads `Removed kind cluster cka-gwlab-<suffix> and /tmp/cka-gwlab.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. Deleting the cluster also ends the controller, the Envoy proxies and every object the tasks created, because they exist only inside this run's cluster; the images Docker pulled for the kind node stay in your local image store, which kind does not manage. If `rmdir` reports that the directory is not empty, you saved other files there; move them out, leave the `docker-id` file in place, and run the Cleanup block again. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$GWLAB_DIR/kubeconfig" "$GWLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `GWLAB_DIR=...`, `GWLAB_CLUSTER=...` and `GWLAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/cka-gwlab.*` shows run directories, and each cluster name is `cka-gwlab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `GWLAB_DOCKER_ID=$(<"$GWLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then paste the Cleanup block, which defines `gwlab_cleanup` again, after running `GWLAB_CREATED=true`: it refuses a directory and a name that Setup did not make together, and it deletes the cluster through the run's own kubeconfig, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

## Sources

Each entry names what it backs. Checked on 2026-12-02: Kubernetes behaviour against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation) and the 1.35 to 1.37 changelogs; Gateway API behaviour against the v1.7.0 release, its source and its install manifests; Envoy Gateway behaviour against the `v1.10.0` release, documentation and source; kind behaviour against the kind v0.33.0 release notes. <!-- exam-version-literal: historical 1.35 1.37 -->

- [CKA Curriculum v1.37 (CNCF)](https://github.com/cncf/curriculum/blob/main/CKA_Curriculum_v1.37.pdf) — "Use the Gateway API to manage Ingress traffic", "Know how to use Ingress controllers and Ingress resources" and "Use Helm and Kustomize to install cluster components" as separate competencies. <!-- exam-version-literal: example 1.37 -->
- [Gateway API (Kubernetes documentation)](https://kubernetes.io/docs/concepts/services-networking/gateway/) — Gateway API as an add-on, the three roles, the resource model, and listeners accepting only same-namespace routes by default.
- [Ingress (Kubernetes documentation)](https://kubernetes.io/docs/concepts/services-networking/ingress/) — "The Kubernetes project recommends using Gateway instead of Ingress. The Ingress API has been frozen.", as quoted in renewed Module 3.4.
- [Kubernetes v1.35](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md), [v1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) and [v1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) changelogs — no Gateway API changes, because Gateway API ships outside Kubernetes. <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- [Gateway API v1.7.0 release](https://github.com/kubernetes-sigs/gateway-api/releases/tag/v1.7.0) — the latest release on the check date and HTTPRoute retries moving to Standard; its `standard-install.yaml` and `experimental-install.yaml` assets list the kinds, served versions and channel annotations in the snapshot, including ReferenceGrant serving `v1` and `v1beta1`. [v1.6.0 release](https://github.com/kubernetes-sigs/gateway-api/releases/tag/v1.6.0) — TCPRoute and UDPRoute graduating to `v1` with `v1alpha2` deprecated. [v1.5.0 release](https://github.com/kubernetes-sigs/gateway-api/releases/tag/v1.5.0) — TLSRoute `v1`, ListenerSet, client certificate validation and certificate selection for TLS origination moving to Standard, ReferenceGrant moving to `v1`, TLSRoute CEL validation needing Kubernetes 1.31 or later, the `safe-upgrades` ValidatingAdmissionPolicy, and server-side apply for the large Experimental CRDs. <!-- exam-version-literal: historical 1.31 -->
- [Gateway API README, v1.7.0](https://github.com/kubernetes-sigs/gateway-api/blob/v1.7.0/README.md) — the list of resources with GA support at `v1`.
- [Gateway API CRD management](https://gateway-api.sigs.k8s.io/guides/crd-management/) — each release supporting the five most recent Kubernetes minor versions. [Versioning](https://gateway-api.sigs.k8s.io/docs/concepts/versioning/) — Standard and Experimental channels and release numbering. [Getting started](https://gateway-api.sigs.k8s.io/guides/getting-started/) — installing the CRDs with `kubectl apply --server-side`.
- [API overview](https://gateway-api.sigs.k8s.io/docs/concepts/api-overview/) and [Roles and personas](https://gateway-api.sigs.k8s.io/docs/concepts/roles-and-personas/) — the resource family and role model. [Conformance](https://gateway-api.sigs.k8s.io/docs/conformance/) and [Implementations](https://gateway-api.sigs.k8s.io/implementations/) — Core and Extended support, conformance reports, and the implementations named in the snapshot.
- [GatewayClass](https://gateway-api.sigs.k8s.io/reference/api-types/gatewayclass/), [Gateway](https://gateway-api.sigs.k8s.io/reference/api-types/gateway/), [HTTPRoute](https://gateway-api.sigs.k8s.io/reference/api-types/httproute/), [GRPCRoute](https://gateway-api.sigs.k8s.io/reference/api-types/grpcroute/), [TLSRoute](https://gateway-api.sigs.k8s.io/reference/api-types/tlsroute/), [TCPRoute](https://gateway-api.sigs.k8s.io/reference/api-types/tcproute/), [ListenerSet](https://gateway-api.sigs.k8s.io/reference/api-types/listenerset/) and [ReferenceGrant](https://gateway-api.sigs.k8s.io/reference/api-types/referencegrant/) API types, and the [API specification](https://gateway-api.sigs.k8s.io/reference/api-spec/) — the fields and manifests used throughout.
- [Gateway API source, v1.7.0: HTTPRoute types](https://github.com/kubernetes-sigs/gateway-api/blob/v1.7.0/apis/v1/httproute_types.go) — the default `PathPrefix /` match, match precedence and tie-breaking, element-wise `PathPrefix`, the 404 for unmatched requests, the 500 for invalid backends and 503 for backends without ready endpoints, weights, and the Core and Extended support level of each match and filter. [Gateway types](https://github.com/kubernetes-sigs/gateway-api/blob/v1.7.0/apis/v1/gateway_types.go) — the `Accepted` and `Programmed` conditions and reasons, listener conditions, and `Ready` reserved for future use. [GatewayClass types](https://github.com/kubernetes-sigs/gateway-api/blob/v1.7.0/apis/v1/gatewayclass_types.go) — the `Accepted` condition and the `Waiting for controller` default. [Shared types](https://github.com/kubernetes-sigs/gateway-api/blob/v1.7.0/apis/v1/shared_types.go) — route `Accepted` and `ResolvedRefs` reasons such as `NotAllowedByListeners`, `RefNotPermitted` and `BackendNotFound`.
- [HTTP routing](https://gateway-api.sigs.k8s.io/guides/http-routing/), [Traffic splitting](https://gateway-api.sigs.k8s.io/guides/traffic-splitting/), [Cross-namespace routing](https://gateway-api.sigs.k8s.io/guides/multiple-ns/), [HTTP redirects and rewrites](https://gateway-api.sigs.k8s.io/guides/http-redirect-rewrite/), [HTTP header modifier](https://gateway-api.sigs.k8s.io/guides/http-header-modifier/), [HTTP request mirroring](https://gateway-api.sigs.k8s.io/guides/http-request-mirroring/), [gRPC routing](https://gateway-api.sigs.k8s.io/guides/grpc-routing/), [TLS](https://gateway-api.sigs.k8s.io/guides/tls/), [Migrating from Ingress](https://gateway-api.sigs.k8s.io/guides/getting-started/migrating-from-ingress/) and the [FAQ](https://gateway-api.sigs.k8s.io/docs/faq/) — the guides behind Parts 4 to 8 and the Decision Framework.
- [Gateway API v1.5 announcement (Kubernetes blog, 2026-04-21)](https://kubernetes.io/blog/2026/04/21/gateway-api-v1-5/) — historical context for the v1.5 graduations.
- [Envoy Gateway compatibility matrix](https://gateway.envoyproxy.io/news/releases/matrix/) — `v1.10` built against Gateway API `v1.6.1`, tested on Kubernetes `v1.34` to `v1.37`. [Install with Kubernetes YAML](https://gateway.envoyproxy.io/docs/install/install-yaml/) — `kubectl apply --server-side` of the release `install.yaml`, which includes the Gateway API CRDs. [Customize EnvoyProxy](https://gateway.envoyproxy.io/docs/tasks/operations/customize-envoyproxy/) — linking an `EnvoyProxy` through a Gateway's `infrastructure.parametersRef`. [Envoy Gateway v1.10.0 release](https://github.com/envoyproxy/gateway/releases/tag/v1.10.0) — the pinned `install.yaml` (Gateway API `v1.6.1` Experimental CRDs, controller name `gateway.envoyproxy.io/gatewayclass-controller`, image `envoyproxy/gateway:v1.10.0`). <!-- exam-version-literal: example 1.10 -->
- [Envoy Gateway source, v1.10.0: Gateway status](https://github.com/envoyproxy/gateway/blob/v1.10.0/internal/gatewayapi/status/gateway.go) — ClusterIP addresses as Gateway addresses, `AddressNotAssigned` with `No addresses have been assigned to the Gateway`, and the `Programmed` message with available replicas. [Backend validation](https://github.com/envoyproxy/gateway/blob/v1.10.0/internal/gatewayapi/validate.go) and [route translation](https://github.com/envoyproxy/gateway/blob/v1.10.0/internal/gatewayapi/route.go) — the `RefNotPermitted` message, `NotAllowedByListeners` and the 500 direct response. [Kubernetes provider](https://github.com/envoyproxy/gateway/blob/v1.10.0/internal/provider/kubernetes/controller.go) — re-evaluating routes when namespace labels change. [Shared API types](https://github.com/envoyproxy/gateway/blob/v1.10.0/api/v1alpha1/shared_types.go) — the default Envoy image pinned by digest. <!-- exam-version-literal: example 1.10 -->
- [nginx official image](https://hub.docker.com/_/nginx) — the `nginx:1.30` tag and environment-variable substitution of `/etc/nginx/templates/*.template` files at start-up. [curl container image](https://hub.docker.com/r/curlimages/curl) — the `curlimages/curl:8.23.0` tag.
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest"; [kind kubeconfig export, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeconfig/kubeconfig.go) — the exported kubeconfig is read from `/etc/kubernetes/admin.conf`.

## Learner check

> Gateway API exists because Kubernetes networking needed a stronger contract than "put every advanced behavior into an annotation and hope the controller interprets it the same way."

## Next Module

[Module 3.6: Network Policies](../module-3.6-network-policies/) - Controlling pod-to-pod communication.
