---
revision_pending: false
title: "Module 5.2: Ingress"
slug: k8s/ckad/part5-networking/module-5.2-ingress
sidebar:
  order: 2
lab:
  id: ckad-5.2-ingress
  url: https://killercoda.com/kubedojo/scenario/ckad-5.2-ingress
  duration: "30 min"
  difficulty: intermediate
  environment: kubernetes
---

> Target exam environment: Kubernetes {{exam-version ckad}} ([Exam version policy](/k8s/releases/exam-version-policy/)).
>
> **Complexity**: `[MEDIUM]` — External HTTP/HTTPS routing, TLS termination, and controller debugging
>
> **Time to Complete**: 45–55 minutes
>
> **Prerequisites**: [Module 5.1: Services](../module-5.1-services/), basic familiarity with HTTP and DNS

---

## Learning Outcomes

After completing this module, you will be able to:

- **Create** Ingress resources with host-based and path-based routing rules that connect external HTTP traffic to internal Services.
- **Configure** TLS termination and multiple backend Services in one Ingress while keeping namespace and certificate boundaries correct.
- **Debug** Ingress routing failures by checking controller status, IngressClass binding, backend Service ports, EndpointSlices, and controller logs.
- **Evaluate** when Ingress is the right exposure mechanism compared with LoadBalancer Services, NodePort Services, and Gateway API.

## Why You Need Ingress

Suppose your team ships a product made of three workloads: a web frontend, an API, and an admin interface. Each already has a `ClusterIP` Service, so traffic works inside the cluster. Now users outside the cluster need clean HTTPS URLs such as `app.example.com`, `api.example.com`, and `app.example.com/admin`.

You could change each Service to type `LoadBalancer`, but that allocates a separate cloud load balancer and public IP for every Service—spreading cost, DNS records, and TLS certificates across objects that are harder to audit during an outage.

**Ingress** (`networking.k8s.io/v1`) solves that by giving Kubernetes a single Layer 7 (HTTP/HTTPS) routing contract. One external entry point inspects each incoming request's `Host` header and URL path, terminates TLS if configured, and forwards the request to the matching internal Service.

### How Ingress Actually Works

The single most important concept to grasp first is the split between **configuration** and **implementation**:

- An **Ingress resource** is just YAML stored in the Kubernetes API server. It does **not** open a port, allocate a public IP, or proxy packets.
- An **Ingress controller** is a running proxy or load-balancer integration—such as Traefik, Project Contour, Kong, Cilium, HAProxy, F5 NGINX Ingress Controller, or a cloud provider's controller—that watches Ingress resources, Services, and EndpointSlices, then translates your rules into live proxy configuration.

The [Kubernetes Ingress documentation](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/) states this directly: *"You must have an Ingress controller to satisfy an Ingress. Only creating an Ingress resource has no effect."*

Think of a hotel reception desk. Guests arrive at one front entrance (the controller's external address), state where they want to go (the HTTP `Host` header and URL path), and the receptionist directs them to the right room (a backend Service whose EndpointSlices list the healthy Pods). Without a receptionist on duty, the directory on the wall routes nobody.

```
Control plane (API server)
  ┌────────────────────────┐   ┌───────────────────────────┐
  │ Ingress resource       │   │ Services & EndpointSlices │
  │ host/path/TLS rules    │   │ backend ports & Pod IPs   │
  └───────────┬────────────┘   └─────────────┬─────────────┘
              │ watches                      │ watches
              ▼                              ▼
Data plane   ┌───────────────────────────────────────────────┐
Internet ──► │ Ingress Controller (Traefik, Contour, Kong…)  │
HTTP/HTTPS   │ terminates TLS, matches Host + Path           │
             └──────────┬───────────────────────┬────────────┘
                        │ /api                  │ /
                        ▼                       ▼
                 ┌─────────────┐         ┌─────────────┐
                 │  api Pods   │         │  web Pods   │
                 │ (via api:80)│         │ (via web:80)│
                 └─────────────┘         └─────────────┘
```

Notice what the arrows show: **client traffic never passes through the Ingress YAML object**. The controller reads your Ingress, Services, and EndpointSlices from the API server, then sends HTTP requests directly toward healthy backend Pod addresses (or the Service VIP, depending on controller settings—Traefik routes straight to Pod IPs from EndpointSlices by default).

### API Status and the CKAD Exam

`networking.k8s.io/v1` Ingress reached general availability in Kubernetes 1.19, and the legacy `v1beta1` API was removed in Kubernetes 1.22. <!-- exam-version-literal: historical 1.19 1.22 --> It remains a core objective in the [CKAD curriculum](https://github.com/cncf/curriculum) (*"Use Ingress rules to expose applications"* under Services and Networking, 20% of the exam).

At the same time, know its lifecycle status: the [Kubernetes Ingress documentation](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/) notes that *"The Kubernetes project recommends using Gateway instead of Ingress. The Ingress API has been frozen."* Upstream has no plans to remove Ingress, so existing manifests and CKAD skills remain valid, but new load-balancing features live in [Gateway API](https://gateway-api.sigs.k8s.io/).

## Writing Routing Rules: Hosts, Paths, and Backends

A minimal `networking.k8s.io/v1` Ingress names its controller class (`spec.ingressClassName`), then lists `rules`. Each rule matches an optional `host` and one or more HTTP `paths`, pointing each path to a backend Service in the **same namespace**:

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: app-ingress
spec:
  ingressClassName: traefik
  rules:
  - host: myapp.example.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: web-service
            port:
              number: 80
```

Three field details prevent the most common exam mistakes:

1. **Service port, not container port.** `backend.service.port` references `service.spec.ports[].port` (either by `number`, such as `80`, or by `name`, such as `http`—mutually exclusive), never the Pod's `targetPort`.
2. **Same-namespace boundary.** Standard Service backends must exist in the same namespace as the Ingress; the `backend.service` object has no `namespace` field.
3. **`pathType` is required.** In `networking.k8s.io/v1`, every path entry must declare `pathType` (`Prefix`, `Exact`, or `ImplementationSpecific`); the API server rejects a path that omits it.

### Path Types and Precedence

Every path rule chooses one of three matching modes defined in the [Ingress path types specification](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/#path-types):

| `pathType` | How It Matches | Example (`path: /api`) | When to Use |
|---|---|---|---|
| `Prefix` | Element-wise by `/`-separated path segments | Matches `/api`, `/api/`, `/api/users`; does **not** match `/apix` | Most application routes and URL trees |
| `Exact` | Exact, case-sensitive URL path match | Matches `/api` only; does **not** match `/api/` or `/api/users` | Single health, webhook, or callback endpoint |
| `ImplementationSpecific` | Controller decides | Varies by controller | Only when a task explicitly asks for controller-specific syntax |

When multiple paths match the same request, the [Kubernetes specification](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/#multiple-matches) defines two tie-breakers in order:

1. **Longest matching path wins** (`/api/v2` beats `/api` for `/api/v2/users`).
2. **If two paths still tie, `Exact` beats `Prefix`** (for `/api`, an `Exact` rule for `/api` beats a `Prefix` rule for `/api`).

Check your controller's documentation on tie-breaking, though: [Traefik's Ingress provider](https://doc.traefik.io/traefik/providers/kubernetes-ingress/), for instance, computes router priority from rule length and explicitly notes that it does not guarantee `Exact` over `Prefix` for the identical path without an explicit priority annotation.

### Host-Based vs. Path-Based Routing

**Host-based routing** sends different DNS names to different Services behind one controller:

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: host-routing
spec:
  ingressClassName: traefik
  rules:
  - host: api.example.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: api-service
            port:
              number: 80
  - host: web.example.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: web-service
            port:
              number: 80
```

**Path-based routing** shares one hostname and splits traffic by URL prefix:

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: path-routing
spec:
  ingressClassName: traefik
  rules:
  - host: example.com
    http:
      paths:
      - path: /api
        pathType: Prefix
        backend:
          service:
            name: api-service
            port:
              number: 80
      - path: /web
        pathType: Prefix
        backend:
          service:
            name: web-service
            port:
              number: 80
```

**How to choose:** prefer **host-based routing** when separate teams or products own the backends—each gets its own browser origin, cookie scope, CORS boundary, and certificate identity, and apps never break because of an unexpected path prefix. Choose **path-based routing** when one cohesive site naturally shares a hostname and the backend apps expect (or are configured for) their prefix. Remember that a standard Ingress forwards the original request path (`/api/users`) to the backend; stripping `/api` requires a controller-specific rewrite annotation or middleware.

### Special Cases Worth Knowing

- **Omitting `host`:** a rule with no `host` field applies to **all** inbound HTTP traffic. That is handy for a quick demo, but in a shared cluster it can swallow requests intended for other hostnames.
- **Wildcard hosts:** `*.example.com` matches exactly **one** DNS label (`api.example.com`), and does **not** match the bare domain (`example.com`) or nested subdomains (`v2.api.example.com`).
- **Default backend (`spec.defaultBackend`):** handles requests that match no rule. It can be declared alongside `rules` or on its own. Keep its response distinctive and logged so typos do not silently look like valid pages. (The API also accepts `backend.resource` instead of `backend.service` for non-Service objects in the same namespace, though general HTTP controllers rarely support it.)
- **Multiple Ingresses sharing a host:** controllers typically merge non-overlapping paths for the same host, but conflicting paths are implementation-specific—inspect `kubectl get ingress -A` (when permitted) if a route behaves unexpectedly.

### Fast Imperative Creation for the Exam

During timed CKAD tasks, [`kubectl create ingress`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_ingress/) scaffolds valid YAML quickly—or creates the object directly:

```bash
# Trailing * sets pathType: Prefix; omitting * sets pathType: Exact
kubectl create ingress app-ingress \
  --class=traefik \
  --rule="example.com/api*=api-service:80" \
  --rule="example.com/health=api-service:80" \
  --rule="secure.example.com/*=web-service:80,tls=web-tls" \
  --default-backend=web-service:80 \
  --dry-run=client -o yaml
```

Watch the trailing `*` closely: `--rule="example.com/api*=api-service:80"` produces `pathType: Prefix` with `path: /api`, whereas `--rule="example.com/api=api-service:80"` (no `*`) produces `pathType: Exact`, which will return `404` for `/api/users`.

## IngressClass, Controllers, and the Ingress NGINX Retirement

A cluster can run more than one Ingress controller—for example, an internal controller for private tools and an internet-facing controller for customer traffic. Each controller watches a named [`IngressClass`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/#ingress-class). Setting `spec.ingressClassName` tells Kubernetes which controller owns your Ingress. (The older `kubernetes.io/ingress.class` annotation is deprecated; do not use it in new manifests.)

Always inspect the cluster's classes first rather than guessing a name:

```bash
kubectl get ingressclass
```

Starting in Kubernetes 1.36, `kubectl get ingressclass` appends a `(default)` marker next to any class carrying the annotation `ingressclass.kubernetes.io/is-default-class: "true"`—for example, `traefik (default)`. <!-- exam-version-literal: historical 1.36 --> That marker is display-only: put the bare name (`traefik`) in `spec.ingressClassName`.

Be careful with default classes in multi-controller clusters. The [Ingress concept documentation](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/#default-ingress-class) states that admission rejects new class-less Ingresses when more than one default class exists, whereas Kubernetes {{exam-version ckad}}'s `DefaultIngressClass` admission plugin actually assigns the **newest** default class (breaking creation-timestamp ties alphabetically). Installing a second controller whose Helm chart marks itself default can therefore silently redirect every new class-less Ingress. Naming `spec.ingressClassName` explicitly eliminates that ambiguity.

### Controller-Specific Annotations Are Not Portable

Because the standard Ingress API covers only hosts, paths, backends, and edge TLS, extra features—URL rewrites, HTTPS redirects, timeouts, and body-size limits—rely on controller-specific annotations or CRDs. Annotations written for one controller (such as legacy `nginx.ingress.kubernetes.io/rewrite-target`) are silently ignored by another controller like Traefik or Contour. Keep portable spec fields clear, and check the running controller's documentation before adding annotations.

### The Ingress NGINX Retirement

Earlier tutorials and labs commonly installed the community **Ingress NGINX** controller (`kubernetes/ingress-nginx`). Kubernetes SIG Network and the Security Response Committee [retired Ingress NGINX on March 24, 2026](https://kubernetes.io/blog/2026/04/22/kubernetes-v1-36-release/) ([retirement announcement](https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/), [Steering & Security statement](https://kubernetes.io/blog/2026/01/29/ingress-nginx-statement/)). Since that date it receives no releases, bug fixes, or security patches, even though older images and Helm charts remain downloadable.

Three practical rules apply:

- **Do not install `kubernetes/ingress-nginx` for new work.** Pick a maintained controller from the [Kubernetes Ingress controllers list](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress-controllers/) (this module's lab uses Traefik as one worked example, not an endorsement) or adopt [Gateway API](https://gateway-api.sigs.k8s.io/).
- **Audit existing clusters** with `kubectl get pods -A -l app.kubernetes.io/name=ingress-nginx`.
- **Do not confuse projects or assume drop-in swaps.** Community `kubernetes/ingress-nginx` is separate from F5's NGINX Ingress Controller ([migration guide](https://kubernetes.io/blog/2026/02/27/ingress-nginx-before-you-migrate/)). No alternative is a drop-in replacement for its annotations and defaults; for moving to Gateway API, SIG Network maintains [`ingress2gateway`](https://kubernetes.io/blog/2026/03/20/ingress2gateway-1-0-release/).

## TLS Termination and HTTPS Boundaries

Standard Ingress supports a **single TLS port (`443`)** and assumes **TLS termination at the controller**: the client connects to the controller over HTTPS, the controller presents the certificate from a Kubernetes Secret, and the controller forwards plain HTTP to the backend Service (unless you configure controller-specific backend TLS or a service mesh).

Store the certificate and private key in a [`kubernetes.io/tls` Secret](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#tls-secrets) (keys `tls.crt` and `tls.key`) in the **same namespace** as the Ingress:

```bash
kubectl create secret tls my-tls-secret \
  --cert=tls.crt \
  --key=tls.key
```

Then reference that Secret in `spec.tls`:

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: tls-ingress
spec:
  ingressClassName: traefik
  tls:
  - hosts:
    - secure.example.com
    secretName: my-tls-secret
  rules:
  - host: secure.example.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: secure-service
            port:
              number: 80
```

Three rules govern TLS on Ingress:

1. **Same namespace.** `spec.tls[].secretName` has no `namespace` field; a Secret in another namespace cannot be referenced.
2. **Hostname and SAN alignment.** Through SNI (Server Name Indication), one controller multiplexes many HTTPS hostnames on port `443`. However, modern TLS clients verify the certificate's **Subject Alternative Name (SAN)** against the requested hostname—not just the legacy Common Name (`CN`)—and the Ingress manifest never rewrites a mismatched certificate.
3. **Certificate lifecycle is external.** Ingress only reads the Secret. Automated issuance and renewal (for example with cert-manager) run outside the Ingress API.

## Debugging the Request Path

When an Ingress does not work, resist jumping straight to Pod logs. Walk the request path in order—from the edge inward—so each symptom points straight to one layer:

| Symptom | Most Likely Layer | First Thing to Check |
|---|---|---|
| Empty `ADDRESS` in `kubectl get ingress` | Controller / IngressClass / LoadBalancer | Confirm a controller is running and matches `spec.ingressClassName`. Note: on plain `kind` clusters (with no LoadBalancer provider), an empty `ADDRESS` is normal and routing still works; on cloud clusters, check the controller's Service and permissions. Also check `.status.loadBalancer.ingress[0].hostname` as well as `.ip`. |
| TLS certificate warning or handshake failure | Secret / SAN / `spec.tls` | Verify the `kubernetes.io/tls` Secret exists in the Ingress's namespace, `secretName` matches, and the certificate's SAN includes the requested hostname. |
| Controller-generated `404` | Host, path, or class match | Check the request's `Host` header, `path` and `pathType` (`Exact` vs. `Prefix`), `ingressClassName`, and competing Ingresses. (An application `404` means the request *did* reach your Pod—debug the app.) |
| Controller-generated `503` | Service port or EndpointSlices | Verify the Service exists and exposes the exact `port.number` (or `port.name`), then inspect its EndpointSlices for healthy endpoints. |

### Checking Backend Health with EndpointSlices

The legacy `v1` Endpoints API was deprecated in Kubernetes 1.33 in favor of [`discovery.k8s.io/v1` EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/). <!-- exam-version-literal: historical 1.33 --> Build the habit of inspecting EndpointSlices directly:

```bash
# 1. Confirm class and controller
kubectl get ingressclass

# 2. Inspect rules, TLS, backends, and events
kubectl describe ingress my-ingress

# 3. Inspect all three endpoint conditions (ready, serving, terminating)
kubectl get endpointslices -l kubernetes.io/service-name=my-service -o yaml

# 4. Read controller logs (namespace and label depend on the controller)
kubectl logs -n traefik -l app.kubernetes.io/name=traefik
```

Why `-o yaml` (or a `jsonpath` reading `.conditions`) on the EndpointSlice? The default `kubectl get endpointslices` table lists IP addresses without showing readiness, and `kubectl describe endpointslices` prints only `Ready:` (showing `<unset>` when omitted, which counts as true). Reading `ready`, `serving`, and `terminating` together reveals the true state—important because controllers such as Traefik send new requests only to endpoints that are `serving` and not `terminating`, returning `503` when no such endpoint remains (for example while a sole Pod is terminating or failing its readiness probe).

When testing, prefer `curl` with explicit `-H 'Host: ...'` or `--connect-to` over a browser so redirects, HSTS caches, and local DNS do not disguise what the controller actually returned.

## Choosing the Right Exposure Mechanism

Ingress is only one way to expose Kubernetes workloads. Pick the smallest abstraction that matches your protocol and operational boundary:

| Need | Prefer | Why |
|---|---|---|
| Internal cluster communication only | `ClusterIP` Service | No edge proxy or external exposure needed. |
| Temporary local or exam debugging | `kubectl port-forward` or `NodePort` | Fast to test without DNS or load balancers; not a production edge. |
| Raw TCP/UDP or a single dedicated external IP | `LoadBalancer` Service | Standard Ingress only models HTTP and HTTPS. |
| Multiple HTTP/HTTPS apps sharing one entry point | `Ingress` | Consolidates host/path routing and TLS termination behind one controller; standard CKAD pattern. |
| Weighted traffic splits, cross-namespace routes, or clear platform/app role separation | [Gateway API](https://gateway-api.sigs.k8s.io/) | Active upstream successor to the frozen Ingress API; separates cluster `Gateway` infrastructure from team `HTTPRoute` manifests. |

## Common Mistakes

| Mistake | Why It Breaks | Fix |
|---|---|---|
| Applying Ingress YAML with no controller | The API server stores the object, but nothing proxies traffic. | Check `kubectl get ingressclass` and confirm the controller Pods are Running. |
| Installing retired `ingress-nginx` | Unmaintained and unpatched since March 24, 2026. | Use a maintained controller (such as Traefik, Contour, Kong, or Cilium) or Gateway API. |
| Omitting `*` in `kubectl create ingress --rule` | Creates `pathType: Exact` instead of `Prefix`, so subpaths return `404`. | Write `--rule="app.local/api*=api:80"` when you want `Prefix`. |
| Pointing at the Pod's `targetPort` | Ingress connects to the Service's exposed `port`, not the container port. | Match `service.spec.ports[].port` (or its `name`). |
| Putting the TLS Secret in another namespace | `spec.tls[].secretName` is namespace-scoped. | Create the `kubernetes.io/tls` Secret in the Ingress's namespace. |
| Signing a test cert with `CN` only (no SAN) | Modern TLS clients reject certificates without a matching Subject Alternative Name. | Include `-addext "subjectAltName=DNS:..."` when generating test certs. |
| Copying annotations from another controller | Annotations are controller-specific and silently ignored elsewhere. | Check the running controller's documentation for rewrites, redirects, and timeouts. |

## Quiz

1. **Your Ingress applies cleanly, but `kubectl get ingress` shows an empty `ADDRESS` on a cloud cluster while backend Services are healthy. What do you check first?**
   <details>
   <summary>Answer</summary>

   Check controller ownership before touching backend Pods. Run `kubectl get ingressclass` to see which classes exist (remembering that `(default)` in the `NAME` column is display-only), confirm `spec.ingressClassName` matches a running controller, and inspect the controller's Pods and its `LoadBalancer` Service—many controllers copy that Service's external IP or hostname into the Ingress status.

   </details>

2. **You run `kubectl create ingress web --class=traefik --rule="shop.example.com/shop=shop-svc:80"`. Requests to `/shop` succeed, but `/shop/cart` returns `404`. Why?**
   <details>
   <summary>Answer</summary>

   Without a trailing `*` in `--rule`, `kubectl create ingress` sets `pathType: Exact`. Only `/shop` matches; `/shop/cart` does not. Use `--rule="shop.example.com/shop*=shop-svc:80"` (or edit `pathType` to `Prefix`) to match subpaths.

   </details>

3. **Users visiting `https://secure.example.com` get a browser certificate warning even though `spec.tls` and `spec.rules` both name `secure.example.com`. What are two likely causes?**
   <details>
   <summary>Answer</summary>

   Either the certificate inside the Secret does not list `secure.example.com` in its Subject Alternative Name (SAN), or the named Secret is missing or invalid in the Ingress's namespace so the controller fell back to a default self-signed certificate. Inspect the Secret in the Ingress namespace and check the certificate's SANs before debugging Services.

   </details>

4. **An Ingress returns a controller-generated `503` for `/api`, and `kubectl describe ingress` shows backend `api-service:80`. What is your next debugging step?**
   <details>
   <summary>Answer</summary>

   A `503` means the rule matched but no healthy backend could take traffic. Confirm `api-service` exposes port `80`, then run `kubectl get endpointslices -l kubernetes.io/service-name=api-service -o yaml` to read `ready`, `serving`, and `terminating` together. If no endpoint is `serving` and not `terminating`, compare the Service's selector with Pod labels and check Pod readiness probes.

   </details>

5. **An Ingress has `path: /api` (`Prefix`) and `path: /api/v2` (`Prefix`) under `example.com`. Which backend receives `example.com/api/v2/users`, and which receives `example.com/apix`?**
   <details>
   <summary>Answer</summary>

   `/api/v2/users` goes to the `/api/v2` backend because Kubernetes gives precedence to the longest matching path. `/apix` matches neither `/api/v2` nor `/api` under Kubernetes element-wise `Prefix` matching (so it hits `/` if defined, `defaultBackend`, or returns `404`).

   </details>

6. **After migrating off retired Ingress NGINX to Traefik, an Ingress with `nginx.ingress.kubernetes.io/rewrite-target: /` routes traffic to the backend, but the URL path is no longer rewritten. Why?**
   <details>
   <summary>Answer</summary>

   Annotations are controller-specific extensions, not part of the portable Ingress contract. Traefik honors the standard host, path, backend, and TLS fields, and ignores Ingress NGINX annotations. Replace controller-specific annotations using the new controller's documentation (or migrate to Gateway API).

   </details>

7. **A teammate wants to install `kubernetes/ingress-nginx` from an old blog post and asks whether Ingress itself is being removed from Kubernetes. What do you tell them?**
   <details>
   <summary>Answer</summary>

   `kubernetes/ingress-nginx` was retired on March 24, 2026 and gets no security fixes, so do not install it for new clusters. Choose a maintained Ingress controller or Gateway API. The Kubernetes Ingress API itself is frozen (no new features, and Gateway API is recommended for new designs), but it remains GA with no plans for removal.

   </details>

## Hands-On Exercise

In this lab you create a throwaway `kind` cluster running Kubernetes `v1.37.0`, install Traefik as a worked example of a maintained Ingress controller, and practice path-based routing, host-based routing, TLS termination with a SAN certificate, `503` backend debugging, and `Exact` vs. `Prefix` isolation.

> **Warning:** Run this exercise only on the dedicated `kind` practice cluster below—never against a shared or production cluster. Installing the Traefik Helm chart adds a default `IngressClass`, and Cleanup deletes the entire cluster.

### Setup

Create an isolated practice cluster pinned to the `v1.37.0` `kind` node image digest ([`kind` v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)). In another terminal, run the export line first.

```bash
kind get clusters            # kubedojo-ckad52 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-ckad52.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-ckad52 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

`kubectl get nodes` should list `kubedojo-ckad52-control-plane` in `Ready` state running `v1.37.0`.

### Task 1: Install Traefik and Deploy Two Backends

**Goal:** Install Traefik (chart `43.4.0` from the [Traefik Helm chart releases](https://github.com/traefik/traefik-helm-chart/releases), which ships Traefik Proxy `v3.8.3` and enables `strictPrefixMatching=true` for Kubernetes element-wise `Prefix` matching), then create two `nginx:1.27-alpine` Deployments (`web` and `api`), expose each on port `80`, configure each to answer every path with its own name (`web` or `api`), and start an in-cluster `client` Pod (`curlimages/curl:8.23.0`) so you can send HTTP and HTTPS requests directly to `traefik.traefik.svc.cluster.local`.

**Hint:** Use `helm install traefik traefik --repo https://traefik.github.io/charts --version 43.4.0 --namespace traefik --create-namespace --set providers.kubernetesIngress.strictPrefixMatching=true`. For `curlimages/curl:8.23.0`, pass `--command -- sleep 3600` to override its `curl` entrypoint.

<details>
<summary>Solution</summary>

```bash
helm install traefik traefik \
  --repo https://traefik.github.io/charts --version 43.4.0 \
  --namespace traefik --create-namespace \
  --set providers.kubernetesIngress.strictPrefixMatching=true
kubectl -n traefik rollout status deployment/traefik --timeout=2m
kubectl create deployment web --image=nginx:1.27-alpine
kubectl create deployment api --image=nginx:1.27-alpine
kubectl expose deployment web --port=80
kubectl expose deployment api --port=80
kubectl run client --image=curlimages/curl:8.23.0 --restart=Never --command -- sleep 3600
kubectl rollout status deployment/web deployment/api --timeout=2m
kubectl wait pod/client --for=condition=Ready --timeout=2m
kubectl exec deploy/web -- sh -c 'printf "server { listen 80; location / { return 200 \"web\\n\"; } }\n" > /etc/nginx/conf.d/default.conf && nginx -s reload'
kubectl exec deploy/api -- sh -c 'printf "server { listen 80; location / { return 200 \"api\\n\"; } }\n" > /etc/nginx/conf.d/default.conf && nginx -s reload'
```

</details>

**Check:** Confirm the `traefik` IngressClass exists, both Services have Pod endpoints, and the backends answer `web` and `api` directly:

```bash
kubectl get ingressclass
kubectl get endpointslices -l 'kubernetes.io/service-name in (web,api)'
kubectl exec client -- curl -sS http://web http://api
```

You should see `traefik (default)` with controller `traefik.io/ingress-controller`, Pod IPs listed for both `web` and `api`, and `web` followed by `api` from `curl`. If `ENDPOINTS` shows `<unset>` or `curl` prints the default NGINX welcome HTML, re-check the rollout and `nginx -s reload` commands before creating any Ingress.

*(Note: Traefik updates routes asynchronously from API watch events. If a `curl` run immediately after `kubectl apply` returns `404` for a moment, wait a second and run it again.)*

### Task 2: Path-Based Routing and Element-Wise Prefix Matching

**Goal:** Create an Ingress named `path-ingress` (class `traefik`) for host `app.local` that routes `/api` (`Prefix`) to `api:80` and `/` (`Prefix`) to `web:80`. Verify that `/api/users` reaches `api` while `/apix` falls through to `web`.

**Hint:** List both paths under one `host: app.local` rule with `pathType: Prefix` and `spec.ingressClassName: traefik`.

<details>
<summary>Solution</summary>

```bash
cat <<'EOF' | kubectl apply -f -
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: path-ingress
spec:
  ingressClassName: traefik
  rules:
  - host: app.local
    http:
      paths:
      - path: /api
        pathType: Prefix
        backend:
          service:
            name: api
            port:
              number: 80
      - path: /
        pathType: Prefix
        backend:
          service:
            name: web
            port:
              number: 80
EOF
```

</details>

**Check:** Inspect the rendered rules and test both `/api/users` and `/apix` through Traefik:

```bash
kubectl describe ingress path-ingress
kubectl exec client -- curl -sS -H 'Host: app.local' http://traefik.traefik.svc.cluster.local/api/users
kubectl exec client -- curl -sS -H 'Host: app.local' http://traefik.traefik.svc.cluster.local/apix
```

`describe` should list `app.local` with `/api` pointing to `api:80` and `/` pointing to `web:80` (an empty `Address` is expected on plain `kind`), `/api/users` should print `api`, and `/apix` should print `web`. If `/apix` prints `api`, `strictPrefixMatching=true` was not enabled on Traefik; if both return `404 page not found`, verify the `Host` header and `ingressClassName`.

### Task 3: Host-Based Routing with `kubectl create ingress`

**Goal:** Create a host-based Ingress named `host-ingress` (class `traefik`) imperatively so `web.local/*` (`Prefix`) routes to `web:80` and `api.local/*` (`Prefix`) routes to `api:80`.

**Hint:** Use `kubectl create ingress host-ingress --class=traefik` with two `--rule` flags, ending each path with `*` so `kubectl` generates `pathType: Prefix`.

<details>
<summary>Solution</summary>

```bash
kubectl create ingress host-ingress \
  --class=traefik \
  --rule="web.local/*=web:80" \
  --rule="api.local/*=api:80"
```

</details>

**Check:** Confirm both host rules use `Prefix` and route subpaths to the right Service:

```bash
kubectl describe ingress host-ingress
kubectl exec client -- curl -sS -H 'Host: api.local' http://traefik.traefik.svc.cluster.local/v1/items
kubectl exec client -- curl -sS -H 'Host: web.local' http://traefik.traefik.svc.cluster.local/home
```

`describe` should list separate `web.local` and `api.local` hosts, and `curl` should return `api` then `web`. If `/v1/items` returns `404 page not found`, check `describe` for `Exact` instead of `Prefix`—that happens when the trailing `*` is omitted from `--rule`.

### Task 4: Terminate TLS with a SAN Certificate

**Goal:** Generate a self-signed certificate with Subject Alternative Name `DNS:secure.local`, create a `kubernetes.io/tls` Secret named `secure-tls` in the `default` namespace, copy the public certificate into `/tmp/tls.crt` on the `client` Pod (removing the temporary host files afterward), and create `tls-ingress` for `secure.local` pointing to `web:80`. Verify HTTPS succeeds with `--cacert /tmp/tls.crt` (real certificate verification, without `-k`).

**Hint:** Pass `-addext "subjectAltName=DNS:secure.local"` to `openssl req -x509`, then test with `curl --cacert /tmp/tls.crt --connect-to secure.local:443:traefik.traefik.svc.cluster.local:443 https://secure.local/` so `curl` sends SNI and verifies the hostname while connecting to Traefik's Service on port `443`.

<details>
<summary>Solution</summary>

```bash
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout /tmp/ckad52-tls.key -out /tmp/ckad52-tls.crt \
  -subj "/CN=secure.local" -addext "subjectAltName=DNS:secure.local"
kubectl create secret tls secure-tls --cert=/tmp/ckad52-tls.crt --key=/tmp/ckad52-tls.key
kubectl exec -i client -- sh -c 'cat > /tmp/tls.crt' < /tmp/ckad52-tls.crt
rm -f /tmp/ckad52-tls.key /tmp/ckad52-tls.crt
cat <<'EOF' | kubectl apply -f -
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: tls-ingress
spec:
  ingressClassName: traefik
  tls:
  - hosts:
    - secure.local
    secretName: secure-tls
  rules:
  - host: secure.local
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: web
            port:
              number: 80
EOF
```

</details>

**Check:** Confirm the TLS Secret type, the Ingress TLS block, and verified HTTPS traffic:

```bash
kubectl get secret secure-tls
kubectl describe ingress tls-ingress
kubectl exec client -- curl -sS --cacert /tmp/tls.crt --connect-to secure.local:443:traefik.traefik.svc.cluster.local:443 https://secure.local/
```

`get secret` should show `TYPE` `kubernetes.io/tls` with `DATA` `2`, `describe` should show `TLS: secure-tls terminates secure.local`, and `curl` should return `web`. If `curl` fails with an SSL certificate or subject alternative name error, the SAN or Secret name does not match `secure.local`.

### Task 5: Diagnose and Fix a 503 Backend Failure

**Goal:** Create a Service `broken-svc` whose selector (`app=nobody`) matches no Pods, expose it at `broken.local` with `broken-ingress`, observe the empty EndpointSlice and `503` response, then fix `broken-svc` so `broken.local` returns `api` without editing `broken-ingress`.

First create the broken Service and Ingress:

```bash
kubectl expose deployment api --name=broken-svc --port=80 --selector=app=nobody
kubectl create ingress broken-ingress --class=traefik --rule="broken.local/*=broken-svc:80"
```

Inspect the backend EndpointSlice and send a request:

```bash
kubectl get endpointslices -l kubernetes.io/service-name=broken-svc
kubectl exec client -- curl -sS -o /dev/null -w "%{http_code}\n" -H 'Host: broken.local' http://traefik.traefik.svc.cluster.local/
```

You should see `<unset>` in the `ENDPOINTS` column and HTTP `503` (the route matched, so Traefik returned `503` instead of `404`).

**Hint:** Patch `broken-svc`'s `spec.selector.app` to `api` so it selects the healthy `api` Pods.

<details>
<summary>Solution</summary>

```bash
kubectl patch service broken-svc --type=merge -p '{"spec":{"selector":{"app":"api"}}}'
```

</details>

**Check:** Verify the EndpointSlice now reports a ready, serving, non-terminating endpoint and that `broken.local` answers `api`:

```bash
kubectl get endpointslices -l kubernetes.io/service-name=broken-svc -o jsonpath='{.items[0].endpoints[*].conditions}{"\n"}'
kubectl exec client -- curl -sS -H 'Host: broken.local' http://traefik.traefik.svc.cluster.local/
```

You should see `{"ready":true,"serving":true,"terminating":false}` and `api`. If `curl` still prints `Service Unavailable` (`503`) or the conditions line is empty, `broken-svc`'s selector still does not match the `app=api` Pods.

### Challenge: `Exact` vs. `Prefix` and Class Isolation

**Goal:** In a new namespace `shop`, deploy `store` and `health` (both `nginx:1.27-alpine` exposed on port `80`, answering `store` and `health`). Create `shop-ingress` (class `traefik`) for `shop.local` routing `/health` (`Exact`) to `health:80` and `/store` (`Prefix`) to `store:80`. Also create `unclaimed-ingress` with `ingressClassName: other-class` for `other.local` to confirm Traefik ignores an Ingress for another class.

**Hint:** Create the backends and both Ingresses in namespace `shop`. With `Exact`, `/health` matches `health` while `/health/deep` returns `404`; with `Prefix`, `/store/items` still reaches `store`; and `other.local` returns `404` because no controller claims `other-class`.

<details>
<summary>Solution</summary>

```bash
kubectl create namespace shop
kubectl -n shop create deployment store --image=nginx:1.27-alpine
kubectl -n shop create deployment health --image=nginx:1.27-alpine
kubectl -n shop expose deployment store --port=80
kubectl -n shop expose deployment health --port=80
kubectl -n shop rollout status deployment/store deployment/health --timeout=2m
kubectl -n shop exec deploy/store -- sh -c 'printf "server { listen 80; location / { return 200 \"store\\n\"; } }\n" > /etc/nginx/conf.d/default.conf && nginx -s reload'
kubectl -n shop exec deploy/health -- sh -c 'printf "server { listen 80; location / { return 200 \"health\\n\"; } }\n" > /etc/nginx/conf.d/default.conf && nginx -s reload'
```

```bash
cat <<'EOF' | kubectl -n shop apply -f -
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: shop-ingress
spec:
  ingressClassName: traefik
  rules:
  - host: shop.local
    http:
      paths:
      - path: /health
        pathType: Exact
        backend:
          service:
            name: health
            port:
              number: 80
      - path: /store
        pathType: Prefix
        backend:
          service:
            name: store
            port:
              number: 80
EOF
kubectl -n shop create ingress unclaimed-ingress --class=other-class --rule="other.local/*=store:80"
```

</details>

**Check:** Test all four cases—`Exact` hit, `Prefix` subpath hit, `Exact` subpath miss (`404`), and unclaimed class (`404`):

```bash
kubectl exec client -- curl -sS -H 'Host: shop.local' http://traefik.traefik.svc.cluster.local/health http://traefik.traefik.svc.cluster.local/store/items
kubectl exec client -- curl -sS -o /dev/null -w "%{http_code}\n" -H 'Host: shop.local' http://traefik.traefik.svc.cluster.local/health/deep
kubectl exec client -- curl -sS -o /dev/null -w "%{http_code}\n" -H 'Host: other.local' http://traefik.traefik.svc.cluster.local/
```

You should see `health` and `store` on the first command, then `404` and `404`. If `/health/deep` returns `health`, `/health` was created as `Prefix` instead of `Exact`; if `other.local` returns `store`, `unclaimed-ingress` was created under `traefik` (or without a class so the default class claimed it).

### Cleanup

Delete the practice cluster and its kubeconfig file when you finish:

```bash
kind delete cluster --name kubedojo-ckad52
rm -f "$HOME/kubedojo-ckad52.yaml"
```

## Sources

- [Kubernetes v1.37: Ingress](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Ingress Controllers](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress-controllers/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: TLS Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#tls-secrets) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Ingress API Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/networking/ingress-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: IngressClass API Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/networking/ingress-class-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Endpoints API Reference (deprecated in v1.33+)](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/endpoints-v1/) <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.33 -->
- [Kubernetes v1.37: `kubectl create ingress`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_ingress/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: `kubectl create secret tls`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_tls/) <!-- exam-version-literal: example 1.37 -->
- [CNCF CKAD Curriculum](https://github.com/cncf/curriculum)
- [Gateway API Documentation](https://gateway-api.sigs.k8s.io/)
- [Ingress NGINX Retirement: What You Need to Know (Kubernetes blog, 2025-11-11)](https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/)
- [Ingress NGINX: Statement from the Kubernetes Steering and Security Response Committees (2026-01-29)](https://kubernetes.io/blog/2026/01/29/ingress-nginx-statement/)
- [Before You Migrate: Five Surprising Ingress-NGINX Behaviors You Need to Know (Kubernetes blog, 2026-02-27)](https://kubernetes.io/blog/2026/02/27/ingress-nginx-before-you-migrate/)
- [Announcing Ingress2Gateway 1.0 (Kubernetes blog, 2026-03-20)](https://kubernetes.io/blog/2026/03/20/ingress2gateway-1-0-release/)
- [Kubernetes v1.36 Release Announcement (Ingress NGINX retirement date)](https://kubernetes.io/blog/2026/04/22/kubernetes-v1-36-release/) <!-- exam-version-literal: example 1.36 -->
- [Traefik Kubernetes Ingress Provider Documentation](https://doc.traefik.io/traefik/providers/kubernetes-ingress/)
- [Traefik Helm Chart Releases (v43.4.0)](https://github.com/traefik/traefik-helm-chart/releases/tag/v43.4.0)
- [`kind` Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/)
- [`kind` v0.33.0 Release Notes (node images and digests)](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)

## Next Module

[Module 5.3: NetworkPolicies](../module-5.3-networkpolicies/) - Control pod-to-pod communication.
