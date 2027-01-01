---
revision_pending: false
title: "Module 3.4: Ingress"
slug: k8s/cka/part3-services-networking/module-3.4-ingress
sidebar:
  order: 5
lab:
  id: cka-3.4-ingress
  url: https://killercoda.com/kubedojo/scenario/cka-3.4-ingress
  duration: "40 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - HTTP/HTTPS routing
>
> **Time to Complete**: 45-55 minutes
>
> **Prerequisites**: Module 3.1 (Services), Module 3.3 (DNS)

> Updated for Kubernetes 1.37 (exam environment) on 2026-11-28, sources listed in the PR. <!-- exam-version-literal: historical 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Design** path-based and host-based Ingress routing that sends HTTP traffic to the correct Kubernetes Service.
- **Configure** TLS termination with Kubernetes TLS Secrets and explain namespace constraints.
- **Evaluate** Ingress controllers, IngressClass selection, and Gateway API migration tradeoffs for modern Kubernetes clusters.
- **Diagnose** routing failures by inspecting Ingress status, controller logs, Services, EndpointSlices, and path rules.

## Why This Module Matters

Hypothetical scenario: a platform team has moved fifteen internal web applications into Kubernetes, and every application team asks for public HTTPS access before a launch window. If the cluster exposes each workload with its own `LoadBalancer` Service, the team gets fifteen external load balancers, fifteen public endpoints, duplicated TLS work, and no shared place to express host or path policy. The applications might work, but the operating model becomes expensive and difficult to reason about under pressure.

Ingress exists to solve that Layer 7 routing problem. A Service gives stable access to Pods inside the cluster, while an Ingress describes HTTP and HTTPS rules that a controller turns into real proxy configuration. The common mental model is a hotel reception desk: guests arrive at one front door, the receptionist reads the name or room request, and the guest is sent to the correct room without every room needing its own street entrance.

For the CKA, you need to create an Ingress quickly, explain why an Ingress resource alone does nothing, and debug why a request falls through to the wrong backend. For production design, you also need the wider context from the official Kubernetes documentation:

> "The Kubernetes project recommends using Gateway instead of Ingress. The Ingress API has been frozen."

"Frozen" means the `networking.k8s.io/v1` Ingress API remains generally available under Kubernetes GA stability guarantees with no plans for removal, while receiving no new features. Separately, the community `ingress-nginx` controller (`kubernetes/ingress-nginx`) was retired in March 2026 with no further releases, bug fixes, or security patches. New platforms should prefer Gateway API, and labs or existing Ingress deployments must use an actively maintained controller rather than the retired `ingress-nginx` controller.

## Ingress Architecture and Responsibility Boundaries

The first trap with Ingress is assuming that the YAML resource is the network component. It is not. An Ingress resource is a desired-state document stored in the Kubernetes API, and an Ingress controller is the running software that watches those documents, programs a proxy, and exposes that proxy through its own Service. Without a controller, the API server will happily store your Ingress, but no data-plane component will accept external traffic or populate the `ADDRESS` field.

```
┌────────────────────────────────────────────────────────────────┐
│                   Ingress Architecture                          │
│                                                                 │
│   External Traffic                                              │
│        │                                                        │
│        ▼                                                        │
│   ┌─────────────────────────────────────────────────────────┐  │
│   │            Load Balancer / NodePort                      │  │
│   │            (Ingress Controller's Service)                │  │
│   └────────────────────────┬────────────────────────────────┘  │
│                            │                                    │
│                            ▼                                    │
│   ┌─────────────────────────────────────────────────────────┐  │
│   │              Ingress Controller                          │  │
│   │              (Contour, Traefik, HAProxy, etc.)           │  │
│   │                                                          │  │
│   │   Reads Ingress resources and configures routing        │  │
│   └─────────────────────────┬────────────────────────────────┘  │
│                             │                                   │
│               ┌─────────────┼─────────────┐                    │
│               │             │             │                    │
│               ▼             ▼             ▼                    │
│         ┌──────────┐  ┌──────────┐  ┌──────────┐             │
│         │ Service  │  │ Service  │  │ Service  │             │
│         │   /api   │  │   /web   │  │   /docs  │             │
│         └────┬─────┘  └────┬─────┘  └────┬─────┘             │
│              │             │             │                    │
│              ▼             ▼             ▼                    │
│         ┌──────┐      ┌──────┐      ┌──────┐                 │
│         │ Pods │      │ Pods │      │ Pods │                 │
│         └──────┘      └──────┘      └──────┘                 │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

The architecture is easier to debug when you separate control plane from data plane. The Kubernetes API stores Ingress, Service, EndpointSlice, Secret, and IngressClass objects. The controller reads those objects and rewrites its proxy configuration. The proxy then accepts packets from the controller Service, applies HTTP routing rules, and forwards traffic to backend Services that in turn select Pods.

| Feature | NodePort | LoadBalancer | Ingress |
|---------|----------|--------------|---------|
| Layer | L4 (TCP/UDP) | L4 (TCP/UDP) | L7 (HTTP/HTTPS) |
| Path routing | No | No | Yes |
| Virtual hosts | No | No | Yes |
| TLS termination | No | Limited | Yes |
| Cost | Free | $ per LB | One controller for many services |
| External IP | Node IP:Port | Cloud LB IP | Controller's IP |

NodePort and LoadBalancer are still useful, but they solve a lower-level exposure problem. A `LoadBalancer` Service can put one application behind a cloud load balancer, and that is often the right answer for a TCP service, a database endpoint inside a private network, or a dedicated appliance-style workload. Ingress is the better fit when the decision depends on HTTP hostnames, paths, TLS certificates, and shared routing policy.

| Component | Purpose | Who Creates |
|-----------|---------|-------------|
| Ingress Controller | Actually routes traffic | Cluster admin |
| Ingress Resource | Defines routing rules | Developer |
| Backend Services | Target services | Developer |
| TLS Secret | HTTPS certificates | Developer/cert-manager |

**Pause and predict:** if you apply a valid Ingress manifest to a cluster with no Ingress controller installed, which Kubernetes object accepts the manifest, and which visible field will usually remain empty? Decide before opening the explanation.

<details>
<summary>Check your prediction</summary>

The API server accepts the object because the schema is valid, but the controller-owned status is not updated because no controller is reconciling the resource.

</details>

The next section is an operational guide to class definitions and routing engines; review how implementation choices fulfill these declarative manifests.

## Controllers, IngressClass, and the Post-Retirement Landscape

The controller is an implementation choice, not a property of the Ingress API itself. In older tutorials, `nginx` often appeared as the default example because the community `kubernetes/ingress-nginx` controller was widely deployed for years. That controller was retired in March 2026: Kubernetes SIG Network and the Security Response Committee ended best-effort maintenance in March 2026, with no further releases, bug fixes, or security patches afterward, warning that remaining on `ingress-nginx` leaves clusters vulnerable to unpatched security issues.

Meanwhile, the official Kubernetes Ingress documentation states: *"The Kubernetes project recommends using Gateway instead of Ingress. The Ingress API has been frozen."* The `networking.k8s.io/v1` API stays generally available with no plans for removal, but it will not gain new features. Where Ingress is still required—such as existing clusters or CKA exam tasks—use an actively maintained controller pinned to a released version, and evaluate Gateway API (Module 3.5) for new platform designs.

| Controller | Description | Best For |
|------------|-------------|----------|
| **Contour** | Envoy-based CNCF Incubating project; supports Ingress v1, HTTPProxy, and Gateway API | Modern Ingress labs and Gateway API migration paths (used in this module) |
| **Traefik** | Traefik proxy controller; supports Ingress v1 and Gateway API | Dynamic routing and teams adopting Gateway API with Traefik |
| **HAProxy** | HAProxy Ingress Controller for Kubernetes | Teams standardizing on HAProxy |
| **F5 NGINX Ingress Controller** | Vendor-maintained NGINX Ingress Controller (separate from retired community `kubernetes/ingress-nginx`) | Organizations standardizing on NGINX with active support |
| **AWS Load Balancer Controller** | Provisions AWS Application Load Balancers (ALB) for Ingress and Network Load Balancers (NLB) for Services | AWS EKS environments |

When an organization chooses a controller today, the decision should include active maintenance status, Kubernetes version compatibility, Gateway API support, cloud integration, security policy support, observability, and how controller-specific annotations will be migrated later.

This module uses **Project Contour `v1.33.8`** (Helm chart `0.9.0`, Envoy `v1.38.9`), which is explicitly CI-tested against Kubernetes 1.35, 1.36, and 1.37 in the Project Contour compatibility matrix and creates an `IngressClass` named `contour`. Setting `contour.ingressClass.default=false` keeps this installation from changing which class new Ingresses receive by default, while leaving `envoy.useHostPort` at the chart's default (`false`) avoids host-port `80`/`443` conflicts with existing workloads. The file below belongs to a host-port variant for `kind`. Read it, but do not create a cluster from it here. Always pin a released version instead of applying manifests from a moving `main` branch. <!-- exam-version-literal: example 1.35 1.36 1.37 -->

```yaml
# kind-config.yaml (from Project Contour's kind guide: maps host ports 80/443 to the worker node)
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
- role: control-plane
- role: worker
  extraPortMappings:
  - containerPort: 80
    hostPort: 80
    listenAddress: "0.0.0.0"
  - containerPort: 443
    hostPort: 443
    listenAddress: "0.0.0.0"
```

That variant needs the file above plus `--set envoy.useHostPort.http=true --set envoy.useHostPort.https=true` at install. The exercise sends its requests from a Pod, so it needs neither. A plain `kind create cluster` also [writes to your usual kubeconfig](https://kind.sigs.k8s.io/docs/user/quick-start/#interacting-with-your-cluster).

**Practise the Helm install in the disposable lab cluster only.** You need [`helm`](https://helm.sh/docs/intro/install/) for this block. Run the exercise's [Setup](#setup) once, then paste the whole block in the same Bash session. [`--repo`](https://helm.sh/docs/helm/helm_install/) names the chart repository directly, so your saved repositories stay as they are. The [`HELM_*` settings](https://helm.sh/docs/helm/helm/) keep Helm's own files in the run's private directory.

```bash
# Install Project Contour v1.33.8 (pinned Helm chart version 0.9.0).
# The class is not the default, so lab routes must select contour explicitly.
(
  [[ ${INGLAB_CREATED:-} == true ]] && declare -F inglab >/dev/null || exit 1
  unset "${!HELM_@}"
  export HELM_CACHE_HOME="${INGLAB_DIR:?run the Setup block first}/cache/helm"
  export HELM_CONFIG_HOME="$HELM_CACHE_HOME/config" HELM_DATA_HOME="$HELM_CACHE_HOME/data"
  helm install contour contour \
    --repo https://projectcontour.github.io/helm-charts/ \
    --version 0.9.0 \
    --kubeconfig "$INGLAB_DIR/kubeconfig" \
    --kube-context "kind-${INGLAB_CLUSTER:?run the Setup block first}" \
    --namespace projectcontour \
    --create-namespace \
    --set contour.ingressClass.default=false || exit 1
  inglab get pods,svc -n projectcontour
) || { echo 'Contour install stopped. If no error is shown above, run Setup in this shell first.' >&2; false; }
```

If the install fails or you interrupt it, run [Cleanup](#cleanup) and start again with a fresh Setup. Otherwise keep this cluster for the `inglab` checks and the TLS example below. Before Task 1, run Cleanup and Setup again, because Task 1 installs Contour from a static manifest.

(If you prefer static YAML without Helm, Project Contour publishes a pinned release manifest at `https://raw.githubusercontent.com/projectcontour/contour/v1.33.8/examples/render/contour.yaml`, which configures Envoy `hostPort` 80/443 directly—use it only where node ports 80/443 are free, such as a disposable `kind` cluster—names the workloads Deployment `contour`, DaemonSet `envoy`, and Service `envoy`, and reconciles `ingressClassName: contour`, though it does not create a cluster `IngressClass` object automatically like the Helm chart does.)

That installation block gives you a maintained controller to inspect. The important operational detail is not the tool choice itself; it is the fact that with the `contour` Helm release, the control-plane Deployment (`contour-contour`, label `app.kubernetes.io/component=contour`) watches Kubernetes API objects, programs the Envoy data-plane DaemonSet (`contour-envoy`, label `app.kubernetes.io/component=envoy`), exposes a Service (`contour-envoy`), and registers an `IngressClass` (`contour`). If you can find those objects, you can reason about whether the cluster has the control loop and data plane required for an Ingress to work.

```bash
# Check controller and data-plane pods in the lab cluster
inglab get pods -n projectcontour

# Check services
inglab get svc -n projectcontour

# Check IngressClass (Kubernetes 1.36+ shows a (default) marker next to any default class)
inglab get ingressclass
```

Starting in Kubernetes 1.36, `kubectl get ingressclass` displays a `(default)` marker beside each class annotated with `ingressclass.kubernetes.io/is-default-class: "true"`. Check those markers before installing a controller. <!-- exam-version-literal: historical 1.36 -->

What if several classes are marked default? The [1.37 guide](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/#default-ingress-class) describes rejection. On the exercise's Kubernetes 1.37.0 cluster, the `DefaultIngressClass` admission plugin assigns the **most recently created** default when a new Ingress omits both `spec.ingressClassName` and the legacy `kubernetes.io/ingress.class` annotation. Equal creation timestamps favor the lexicographically first name. The time you added the annotation does not decide the winner. <!-- exam-version-literal: example 1.37 -->

If the newer controller serves public traffic, an Ingress intended for a private network could get the public class. Keep at most one default, set `contour.ingressClass.default=false` when installing alongside it, and name the intended class in each route.

## Designing Path and Host Routing

In these Contour examples, a path names a Service and its port. The Service gives the route a stable target as Pods change. The Kubernetes Ingress API also accepts a `backend.resource` reference to an object in the same namespace. Choose exactly one of `service` and `resource`. Contour `v1.33.8` requires a Service for this path, logs an error for a resource backend and skips that path. Check both the stored Ingress and the controller logs when an accepted rule fails to serve traffic.

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: simple-ingress
spec:
  ingressClassName: contour          # Which controller to use
  rules:
  - http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: web-service        # Target service
            port:
              number: 80             # Service port
```

The simplest route above is deliberately plain: every HTTP request handled by this Ingress goes to `web-service` on Service port `80`. This is not a replacement for the Service selector or the Pod container port. It is the last hop in a chain: client to controller, controller to Service, Service to endpoints, and endpoints to Pods.

Path-based routing becomes useful when a single hostname or external address fronts several applications. A common pattern is to put `/api` in front of an API Service, `/web` in front of a web Service, and `/` in front of a default frontend or landing page. The catch is that path rules are not evaluated as a top-to-bottom firewall list; Kubernetes defines precedence rules so the most specific match wins.

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: path-ingress
spec:
  ingressClassName: contour
  rules:
  - http:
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
      - path: /
        pathType: Prefix
        backend:
          service:
            name: default-service
            port:
              number: 80
```

```
┌────────────────────────────────────────────────────────────────┐
│                   Path-Based Routing                            │
│                                                                 │
│   Request: http://mysite.com/api/users                         │
│                        │                                        │
│                        ▼                                        │
│   ┌────────────────────────────────────────────────────────┐   │
│   │                    Ingress                              │   │
│   │                                                         │   │
│   │   /api/*  ──────────► api-service                      │   │
│   │   /web/*  ──────────► web-service                      │   │
│   │   /*      ──────────► default-service                  │   │
│   │                                                         │   │
│   └────────────────────────────────────────────────────────┘   │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

| PathType | Behavior | Example |
|----------|----------|---------|
| `Exact` | Exact match only | `/api` matches `/api`, not `/api/` |
| `Prefix` | Prefix match | `/api` matches `/api`, `/api/users` |
| `ImplementationSpecific` | Controller decides | Varies by controller |

`Prefix` is usually the CKA-friendly choice because it covers both the base path and child paths. `Exact` is valuable when one endpoint must be isolated from nearby paths, such as `/healthz` or a callback route that should not match `/healthz/debug`. `ImplementationSpecific` can unlock controller-specific behavior, including regex-like matches in some controllers, but it trades portability for power and should be used only when you know which controller will process the resource.

**Pause and predict:** you have two Ingress path rules, `/api` with `pathType: Prefix` and `/api/v1` with `pathType: Exact`. A request arrives for `/api/v1/users`, and a second request arrives for `/api/v1`; which rule handles each request? Predict the matching behavior before opening the explanation.

<details>
<summary>Check your prediction</summary>

The longer exact path handles only `/api/v1`, while `/api/v1/users` falls back to the `/api` prefix, which is the only prefix that matches `/api/v1/users` in this example.

</details>

The next section is an introduction to domain routing and virtual host dispatching across distinct backend services sharing one public IP.

Host-based routing, also called virtual hosting, uses the HTTP `Host` header to choose a backend. This is the same idea that lets one web server host several websites on one IP address. In Kubernetes, it lets one controller Service accept traffic for `api.example.com` and `web.example.com` while sending each hostname to a different internal Service.

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: virtual-host-ingress
spec:
  ingressClassName: contour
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

```
┌────────────────────────────────────────────────────────────────┐
│                   Host-Based Routing                            │
│                                                                 │
│   api.example.com  ──────────► api-service                     │
│   web.example.com  ──────────► web-service                     │
│   *.example.com    ──────────► default-service (if configured) │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

Host and path rules compose cleanly when you need a real application shape. One hostname can route `/api` to a backend API and `/` to a frontend, while another hostname routes everything to an admin application. This is where Ingress starts to feel like a small HTTP router rather than a simple exposure knob.

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: combined-ingress
spec:
  ingressClassName: contour
  rules:
  - host: app.example.com
    http:
      paths:
      - path: /api
        pathType: Prefix
        backend:
          service:
            name: api-service
            port:
              number: 80
      - path: /
        pathType: Prefix
        backend:
          service:
            name: web-service
            port:
              number: 80
  - host: admin.example.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: admin-service
            port:
              number: 80
```

Before running this in a lab, what output do you expect from `kubectl describe ingress` if the backend Service names exist but no Pods match the Service selectors? The Ingress rule can still appear valid because it points at Services, while the actual request path fails later because the Services have no endpoints.

## TLS Termination and Controller-Specific Behavior

TLS termination is the point where encrypted HTTPS traffic becomes decrypted HTTP traffic. With a typical Ingress setup, the client speaks HTTPS to the controller, the controller presents a certificate from a Kubernetes TLS Secret, and the controller forwards plain HTTP to the backend Service inside the cluster. Some environments also encrypt the backend hop, but that is not part of the basic Ingress contract and depends on controller features or service mesh policy.

Run this in the same lab session. The key and certificate go into the run's private directory, which Cleanup removes.

```bash
# Generate self-signed certificate with a DNS SAN for hostname verification
# (lab/testing only; pass --cacert "$INGLAB_DIR/tls.crt" to curl to supply trust for this self-signed certificate)
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout "${INGLAB_DIR:?run the Setup block first}/tls.key" -out "$INGLAB_DIR/tls.crt" \
  -subj "/CN=example.com" \
  -addext "subjectAltName=DNS:example.com" &&
  inglab create secret tls example-tls --namespace default \
    --cert="$INGLAB_DIR/tls.crt" --key="$INGLAB_DIR/tls.key"
```

That Secret must live in the same namespace as the Ingress. This namespace rule is not a controller quirk; it is part of how the Ingress API references Secrets. If you create `example-tls` in `default` and the Ingress in `production`, the controller cannot use that Secret through the Ingress reference, and you may see a default certificate or a TLS error depending on the controller.

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: tls-ingress
spec:
  ingressClassName: contour
  tls:
  - hosts:
    - example.com                # Matches the certificate DNS SAN above (add extra SAN entries for additional hosts like www.example.com)
    secretName: example-tls      # TLS secret name
  rules:
  - host: example.com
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

```
┌────────────────────────────────────────────────────────────────┐
│                   TLS Termination                               │
│                                                                 │
│   Client (HTTPS)                                               │
│        │                                                        │
│        │ TLS/SSL encrypted                                     │
│        ▼                                                        │
│   ┌─────────────────────────────────────────────────────────┐  │
│   │              Ingress Controller                          │  │
│   │              (TLS terminates here)                       │  │
│   │                                                          │  │
│   │   Uses certificate from Secret: example-tls             │  │
│   └─────────────────────────────────────────────────────────┘  │
│        │                                                        │
│        │ Plain HTTP (inside cluster)                           │
│        ▼                                                        │
│   ┌──────────────────┐                                         │
│   │     Service      │                                         │
│   │     (port 80)    │                                         │
│   └──────────────────┘                                         │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

Annotations are where Ingress becomes powerful and messy. The Kubernetes Ingress API defines hosts, paths, TLS, default backends, and backend references, but it does not standardize every proxy behavior that teams expect. Controllers therefore expose features such as redirects, rewrites, timeouts, rate limiting, and CORS through annotations, which means the YAML can become tied to one controller implementation.

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: annotated-ingress
  annotations:
    # Force HTTP-to-HTTPS redirect (requires a matching named host and tls block)
    ingress.kubernetes.io/force-ssl-redirect: "true"

    # Envoy HTTP route response timeout (Go duration; default is 15s)
    projectcontour.io/response-timeout: "30s"

    # Retry policy on upstream 5xx responses
    projectcontour.io/retry-on: "5xx"
    projectcontour.io/num-retries: "2"

    # Enforce TLS 1.3 minimum on the TLS listener
    projectcontour.io/tls-minimum-protocol-version: "1.3"
spec:
  ingressClassName: contour
  tls:
  - hosts:
    - example.com
    secretName: example-tls
  rules:
  - host: example.com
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

URL rewriting is the classic example of that portability tradeoff. A backend might serve `/dashboard`, while the public URL should be `/app/dashboard`; without a rewrite, the backend receives the public prefix and may return a valid application-level 404. Because the frozen Ingress v1 API has no built-in URL rewrite field, controllers historically solved this in incompatible ways—legacy `ingress-nginx` manifests used annotations like `nginx.ingress.kubernetes.io/rewrite-target`, while Contour handles path rewrites through its `HTTPProxy` CRD rather than an Ingress annotation. **Gateway API** (Module 3.5) standardizes path rewriting in the API schema via the `HTTPRoute` `URLRewrite` filter (an **Extended**-support feature in Gateway API v1, available across conformant implementations that opt into Extended path rewriting rather than a Core requirement for every implementation).

Stop and think: your Ingress serves both `api.example.com` and `web.example.com`, and you want HTTPS for both with different certificates. You need two TLS Secrets if the certificates are distinct, both Secrets must be in the same namespace as the Ingress that references them, and termination happens at the controller unless you deliberately configure a different backend encryption model.

## Diagnosing Ingress Routing Failures

Ingress debugging works best when you walk the request path in order instead of staring at the Ingress manifest alone. Start with whether a controller has processed the resource, then check whether the controller can reach a Service, then check whether the Service has endpoints, and only then investigate application-level behavior. Most exam failures fit into one of those steps, and most production incidents benefit from the same discipline.

```
Ingress Not Working?
    │
    ├── kubectl get ingress (check ADDRESS)
    │       │
    │       ├── No ADDRESS → Check IngressClass and the controller Service.
    │       │                On kind, routing can work without an external IP.
    │       │
    │       └── Has ADDRESS → Continue debugging
    │
    ├── kubectl describe ingress (check events)
    │       │
    │       └── Errors? → Fix configuration
    │
    ├── Check backend service and endpoints
    │   kubectl get svc,endpointslices
    │       │
    │       └── No endpoints? → Service has no ready pods
    │
    ├── Check Contour and Envoy logs using the matching pair below
    │   ├── Static manifest (hands-on exercise) → app=contour or app=envoy
    │   └── Helm chart → app.kubernetes.io/component=contour or app.kubernetes.io/component=envoy
    │
    └── Test from inside cluster
        (client Pod of the hands-on exercise, after Task 1)
        inglab exec client -n ingress-lab -- curl -s http://<service>
```

```bash
# List ingresses
kubectl get ingress
kubectl get ing              # Short form

# Describe ingress
kubectl describe ingress my-ingress

# Get ingress YAML
kubectl get ingress my-ingress -o yaml

# Check IngressClass (shows (default) marker in Kubernetes 1.36+)
kubectl get ingressclass

# Check Contour controller and Envoy data-plane pods
kubectl get pods -n projectcontour
```

Choose the pair for your install. Look for reconciliation errors in the Contour logs first, then check the Envoy proxy logs. A selector from the other install can match no Pods even when both components are running.

**Static manifest (hands-on exercise).** After Task 1, use the Setup block's `inglab` helper to stay on the exercise cluster.

```bash
inglab logs -n projectcontour -l app=contour
inglab logs -n projectcontour -l app=envoy -c envoy
```

**Helm chart.** Use `inglab` in the lab session where you installed the chart.

```bash
inglab logs -n projectcontour -l app.kubernetes.io/component=contour
inglab logs -n projectcontour -l app.kubernetes.io/component=envoy -c envoy
```

Use the table below as general diagnostic heuristics and starting expectations for this module's Contour lab fixtures; always confirm the actual failure layer with `kubectl describe`, `EndpointSlice` checks, and controller logs.

| Common Symptom | Typical Cause | First Check |
|----------------|---------------|-------------|
| No ADDRESS assigned | No Ingress controller or no LoadBalancer provider | Verify controller Pods, `IngressClass`, and controller Service |
| ADDRESS assigned but 404 | Host or path rule doesn't match | Check `host`, `path`, and `pathType` |
| 503 Service Unavailable | No ready endpoints | Check Service selector, Pods, and EndpointSlices |
| SSL error | Wrong/missing TLS secret | Verify Secret exists in the same namespace and matches host |
| Wrong IngressClass | Multiple controllers | Specify `spec.ingressClassName` explicitly |

An empty `ADDRESS` usually means the controller did not claim or reconcile the Ingress, or that the controller's own Service has no external load-balancer address yet (common on local `kind` clusters without a `LoadBalancer` provider). Other causes include a missing controller, a wrong `ingressClassName`, a class that points to a different controller, or a controller that lacks permission to update status. A `404` usually means the controller is alive but the request did not match the host and path combination you expected. A `503` usually means the route matched but the backend Service has no usable endpoints.

Which requests reach `defaultBackend`? Contour `v1.33.8` turns it into a hostless rule on Envoy's wildcard virtual host (`*`). Envoy `v1.38.9` selects the virtual host first and searches that host's routes. Predict what happens to `/missing` with and without the host `api.example.com`.

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: default-backend-ingress
spec:
  ingressClassName: contour
  defaultBackend:                    # For hosts without a more specific match
    service:
      name: default-service
      port:
        number: 80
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
```

With `path: /` and `pathType: Prefix`, even `api.example.com/missing` reaches `api-service`. Narrow the prefix to `/api` and the same request gets Envoy's local `404`. The exact host still wins, so Envoy never retries the wildcard. Change only the host to `other.example.com` and `/missing` reaches `default-service`. To catch misses on the exact host too, add a separate `/` prefix there pointing to the fallback Service.

Exercise scenario: you apply an Ingress with `ingressClassName: contour`, `kubectl get ingress` shows an address, and `/api/users` returns a frontend page. The best first check is not the controller Pod restart count; it is whether the `/api` path uses `Prefix`, whether a more specific rule exists for that hostname, and whether the request includes the host header that matches the rule you think you are testing.

### Worked Request Walkthrough

Imagine a request for `https://app.example.com/api/users` entering the cluster through an external load balancer in front of the controller. DNS has already resolved the hostname to the controller's public address, and the client now opens a TLS connection to that controller. At this moment, Kubernetes Services for `api` and `web` are not visible to the client; the client only sees the endpoint exposed by the controller Service.

The controller receives the TLS handshake and selects a certificate by using the requested server name and the `tls.hosts` entries from matching Ingress resources. If the certificate Secret exists in the correct namespace and contains usable certificate material, the controller can complete the handshake. If the Secret is wrong, the failure still happens before any Service or Pod receives traffic, which is why TLS errors should not send you straight to Deployment debugging.

After TLS termination, the controller reads the HTTP request line and headers. The `Host` header decides which host rule is eligible, and the path decides which backend under that host should receive the request. This ordering matters because `/api` under `app.example.com` is different from `/api` under `admin.example.com`; a path that looks correct in one host block does nothing for a request carrying another host value.

For `pathType: Prefix`, Kubernetes defines path elements rather than a naive string prefix in the common case. A route for `/api` is intended to match `/api` and `/api/users`, but you should still be precise when trailing slashes or similarly named paths appear. A route for `/api` should not be treated as a casual match for every application path that merely begins with the same letters, and controller documentation is worth reading when behavior gets subtle.

For this Contour route, inspect the Service name and port, then check its ready endpoints. The Ingress does not select Pods by label. The Service selector determines which Pods can supply those endpoints.

That separation gives you a clean troubleshooting sequence. If the Ingress rule names `api` on port `80`, start by confirming that a Service named `api` exists in the same namespace and exposes port `80`. Then confirm that the Service selector matches the intended Pods. Finally, confirm that the Pods are running and ready, because a Service without endpoints is a common cause of route-matched but backend-unavailable responses.

The response path follows the reverse direction, but the important ownership boundaries remain the same. Application code owns the response status and body after the request reaches the Pod. The Service owns endpoint selection. The controller owns HTTP matching, TLS termination, and proxy behavior. The external load balancer or NodePort owns the first network entry point into the controller.

This boundary model helps you interpret status codes. A TLS alert usually points toward certificate selection, Secret shape, or client trust. A controller-generated 404 usually points toward unmatched host or path rules. A 503 usually points toward an unavailable backend after a route matched. A backend-generated 404 usually means the request arrived at the application but the application did not recognize the path it received.

When rewriting or stripping prefixes, be especially careful to identify which component produced the 404. If the controller never matched the route, rewrite rules or annotations cannot help because the request did not reach that rule. If the backend received `/app/dashboard` and expected `/dashboard`, a rewrite mechanism (an annotation on controllers that support one, a CRD such as Contour's `HTTPProxy`, or Gateway API's Extended-support `HTTPRoute` `URLRewrite` filter) can help, though with Ingress your portability depends on the chosen controller.

This is also why curl tests should include the host header when DNS is not configured. Testing `curl http://controller-ip/api` without `-H "Host: app.example.com"` does not exercise the same rule as a real browser request for `app.example.com`. In exam labs, local clusters often make this easy to forget because everything seems reachable through localhost, but HTTP routing decisions still depend on the host value.

The same discipline applies when several Ingress resources share a hostname. Controllers typically merge routes for the same host according to their implementation, and conflicts may be rejected, warned about, or resolved by precedence rules. For learning and exam work, keep related rules in one manifest when possible so you can see the complete host and path shape in one `kubectl describe ingress` output.

Namespaces add one more boundary that is easy to overlook. An Ingress backend Service reference is namespaced, so the route points to Services in the same namespace as the Ingress. A TLS Secret reference is also namespaced. If platform teams want cross-namespace attachment models, they should evaluate Gateway API because it has explicit concepts for delegation and reference permission rather than relying on accidental cross-namespace assumptions.

### Production Readiness and Migration Notes

Ingress is still worth learning deeply because many clusters will run Ingress manifests for years, even as new designs move toward Gateway API. A production operator needs to distinguish three separate statuses: **"the API is frozen"** (the `networking.k8s.io/v1` Ingress API keeps GA stability guarantees with no plans for removal, but receives no new features), **"an API is deprecated"** (a signal to consult the API's stability level and support/removal policy—under Kubernetes's API deprecation policy, GA API versions may be marked deprecated but must not be removed within a Kubernetes major version, while alpha or beta versions follow their own removal timelines; cite a removal version only when upstream explicitly announces one), and **"a particular controller is retired"** (the community `ingress-nginx` controller stopped receiving releases and security patches in March 2026). Each status leads to a different action: a retired controller requires urgent migration to Gateway API or a maintained controller, whereas existing Ingress resources on a maintained controller can be migrated methodically.

The community `ingress-nginx` retirement raises that distinction directly. Existing clusters may still contain many Ingress resources that are valid Kubernetes API objects, but the data-plane controller behind them may no longer receive maintenance. That means a migration plan should inventory controller Deployments, IngressClasses, annotations, admission webhooks, custom snippets, TLS automation, and operational dashboards rather than merely counting Ingress objects.

Gateway API improves several areas that Ingress stretched through annotations. It separates infrastructure-owned listeners from application-owned routes, models more routing behavior as first-class fields, and provides clearer cross-namespace attachment patterns. That does not make every Ingress urgent to replace, but it does mean new platform work should justify why it is choosing Ingress rather than defaulting to the newer routing model.

For CKA purposes, focus on the stable Ingress behaviors that transfer across controllers: class selection, host rules, path rules, Service backends, TLS Secret references, and basic troubleshooting. Do not try to memorize every annotation from one controller. The exam expects you to apply core Kubernetes networking concepts, and controller-specific features are more likely to appear as contextual clues than as the main learning target.

For platform design, annotations deserve a migration label. A route that only sets `ssl-redirect` may be easy to recreate elsewhere, while a route that uses regex paths, complex rewrites, custom snippets, and rate limits may require careful translation. The route with the most annotations is often the route that looks simple to application owners but carries the most hidden platform coupling.

Certificate management also changes with scale. A self-signed certificate created by `openssl` is fine for a lab, but production certificates should be requested, renewed, and distributed by automation. If the platform uses cert-manager, external DNS automation, or cloud certificate managers, the Ingress manifest becomes one part of a larger chain, and debugging must include issuer status, DNS records, and controller event logs.

Access control is another production difference. In a shared cluster, not every namespace should be allowed to create internet-facing routes, choose every IngressClass, or attach arbitrary annotations. Admission policies can require approved class names, block dangerous annotation patterns, enforce host naming conventions, and require TLS for public hosts. These controls turn routing rules from individual YAML choices into platform policy.

Observability should be planned before the first outage. The controller should expose metrics for request rates, response codes, latency, configuration reloads, and rejected resources. Logs should let operators distinguish an unmatched route from an upstream failure. Application teams should know whether they can see controller access logs or whether the platform team owns that evidence during an incident.

Capacity planning belongs in the controller layer too. A single shared controller can simplify external exposure, but it can also become a shared bottleneck if resource requests, autoscaling, and load balancer settings are neglected. High availability usually means multiple controller replicas, disruption budgets, careful node placement, and enough load balancer health checking to avoid sending traffic to a broken proxy.

The backend Services still matter when the controller is healthy. If readiness probes are too strict, a Deployment can have running Pods but no endpoints, causing route-matched traffic to fail. If readiness probes are too weak, the Service can send traffic to Pods that are not actually ready. Ingress debugging often reveals application readiness problems because HTTP traffic concentrates through a visible entry point.

Path ownership should be written down for shared hostnames. If one team owns `/api` and another owns `/api/admin`, the teams need agreement about precedence, rewrites, authentication, and rollout order. Otherwise a harmless-looking route can shadow a more specific route or change the path a backend receives. Hostname-per-product boundaries are often easier to operate because ownership is visible in DNS and certificates.

A fallback page that returns success can hide requests sent to an unknown hostname. Give that response a distinct status and log the requested host so operators can recognize this case.

When comparing Ingress and Gateway API, do not frame the choice as "old versus new" only. The practical question is who owns the listener, who owns the route, how much behavior needs to be portable, and how many controller-specific features are already in use. A small existing Ingress with one host and one Service may not deserve urgent migration, while a new shared platform should strongly prefer the clearer Gateway API ownership model.

For the exam, practice writing the boring correct manifest before reaching for advanced behavior. Set the class, set the host when required, choose `Prefix` or `Exact` deliberately, reference the Service port correctly, and verify endpoints before blaming the controller. That routine solves more failures than memorizing rare annotations, and it gives you a reliable fallback when time pressure makes complex debugging tempting.

The final operational habit is to keep route tests realistic. Include the host header, use the right scheme, test the exact path, and know whether you are testing from outside the cluster, from a node, or from a temporary Pod. Each location bypasses or includes different parts of the request path. A passing in-cluster Service curl proves the backend works, but it does not prove TLS, host matching, or external load balancer behavior.

### Reading Ingress Manifests Under Exam Pressure

When you read an Ingress manifest during the CKA, scan it in the same order a request uses it. Start with `ingressClassName`, because a beautifully written route is inert if no matching controller processes it. Then scan `tls` for host coverage and Secret names. Finally, read each host rule and path rule, checking that every backend Service name and port can exist in the same namespace as the Ingress.

The backend port is worth a deliberate pause. Kubernetes lets a Service expose one port while forwarding to a different target port on Pods, and the Ingress backend references the Service port. If a Deployment listens on container port `8080`, the Service exposes port `80`, and the Ingress points at port `8080`, the route may fail because the Service does not expose that port number.

Read the manifest for hidden controller assumptions as well. An annotation key beginning with `projectcontour.io/` or legacy `nginx.ingress.kubernetes.io/` tells you the manifest expects controller-specific behavior, not generic Ingress behavior. Another controller might ignore that annotation or interpret a similar feature differently. In an exam setting, that clue helps you understand the intended behavior; in production, it becomes migration inventory.

Hostnames should make you ask how the test request is formed. If the Ingress rule says `host: api.example.com`, then a curl to an IP address without a host header is not a faithful test. The controller sees the HTTP host value, not the comment you had in mind. This is why many local tests use `curl -H "Host: api.example.com"` while DNS is still absent.

For path rules, check whether the route family needs child paths. A frontend route for `/` with `Prefix` is broad by design, so any more specific route must be correct enough to beat it. If `/api/users` falls through to `/`, the issue is commonly an `Exact` path, a host mismatch, or a test request that never reached the intended host block.

Descriptions and events are faster than guessing. `kubectl describe ingress` usually shows the rules in a compact form, the class, the address, and recent controller events. If the controller rejected a rule, could not find a Service, or had trouble loading a TLS Secret, the event stream may give you the direct clue. Treat describe output as the bridge between YAML intent and controller reconciliation.

Controller logs add detail when events are not enough, but they should not be the first stop for every failure. Logs can be noisy, especially on shared controllers handling many namespaces. Narrow the problem first with the Ingress object, Service, endpoints, and a realistic curl test. Then use logs to confirm whether the controller matched the route, selected an upstream, or generated the response itself.

Endpoint inspection is the shortest path through many 503 failures. A Service can exist, have the right port, and still have no ready endpoints because Pod labels do not match, readiness probes are failing, or the Deployment has not rolled out. In that case, editing Ingress only adds churn. Fix the backend availability problem, then retest the same route without changing the routing rule.

TLS failures deserve their own branch in your mental checklist. Confirm that the Secret type is `kubernetes.io/tls`, that the Secret contains certificate and key data, and that the Secret is in the same namespace as the Ingress. Then confirm that the host in the TLS section matches the hostname clients actually use. A certificate for the wrong name can look like an Ingress failure even when routing is otherwise correct.

Finally, remember that Ingress is one layer in a longer chain. DNS, cloud load balancers, node networking, controller Pods, Ingress rules, Services, EndpointSlices, Pod readiness, and application routing all participate in the final user experience. The practical skill is not blaming the right layer by instinct; it is walking the chain quickly enough that each observation eliminates several wrong theories at once.

The safest exam strategy is to keep your first manifest conservative. Avoid optional annotations until the required route works, use `Prefix` only where a route family needs child paths, and keep host rules obvious. Once the core route is healthy, add TLS or rewrites one change at a time so the next failure has a small search space.

In production, that same habit becomes change management. A route change, certificate change, and rewrite change in one pull request can make rollback unclear because any one of those edits can alter user-visible behavior. Smaller route changes are easier to review, easier to test with realistic curl commands, and easier to reverse if the controller accepts the manifest but traffic behaves unexpectedly.

If you remember only one debugging sentence, make it this: no address points toward controller or class reconciliation, 404 points toward host and path matching, and 503 points toward matched routes with unavailable backends. That shorthand is not a substitute for evidence, but it gives you a fast starting hypothesis that maps cleanly onto the Kubernetes objects you can inspect.

## Patterns & Anti-Patterns

Ingress patterns are less about memorizing YAML and more about making routing ownership explicit. A good pattern lets an application team ship a route without accidentally taking over another team's hostname, while a good platform pattern lets cluster administrators change controllers without rewriting every application from scratch. The table below focuses on decisions you can defend in an exam explanation and in a design review.

| Pattern | Use When | Why It Works | Scaling Consideration |
|---------|----------|--------------|-----------------------|
| One shared controller with explicit `ingressClassName` | Several teams need HTTP routing through one platform entry point | Each Ingress says which controller owns it, avoiding accidental default behavior | Add admission policy or templates so teams do not omit the class |
| Host-based routing per application boundary | Different apps need independent DNS names | Hostnames create clean ownership and avoid path prefix coupling | Certificate automation becomes important as host count grows |
| Path-based routing inside one product surface | One public app has multiple internal backends | Users see one hostname while services remain separately deployable | Document prefix ownership so teams do not collide on `/api` or `/admin` |
| TLS Secrets managed by automation | Certificates rotate regularly or many hosts exist | Manual Secret replacement becomes operational risk | Use cert-manager or platform tooling with clear namespace rules |

The main anti-pattern is treating annotations as harmless decoration. An annotation such as a rewrite rule, redirect, or timeout can change request semantics just as much as a route rule can. If those annotations are tied to one controller, they should be documented as implementation-specific behavior and considered migration work when the organization evaluates Gateway API or a different controller.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Omit `ingressClassName` in multi-controller clusters | No controller claims the route, or the wrong default controller does | Require explicit class names in manifests and policy |
| Put one unrelated fleet behind path prefixes | Backends become coupled to public path structure and rewrites multiply | Prefer host-based routing when products have separate ownership |
| Store TLS Secret in a different namespace | The Ingress cannot reference the certificate | Keep the Secret beside the Ingress or use Gateway API cross-namespace mechanisms where appropriate |
| Use `ImplementationSpecific` for ordinary prefixes | Behavior changes when controllers change | Use `Prefix` or `Exact` unless a controller-specific feature is required |

## Decision Framework

Choose Ingress when the routing problem is HTTP or HTTPS, the cluster already has a maintained controller, and the needed features fit the stable Ingress API plus a small number of accepted annotations. Choose a `LoadBalancer` Service when the workload is not HTTP-aware or deserves its own dedicated L4 endpoint. Choose Gateway API for new platform designs that need richer, more portable routing features, separate infrastructure and application ownership, or cleaner cross-namespace delegation.

| Question | Prefer This | Reason |
|----------|-------------|--------|
| Do you need TCP or UDP without HTTP host/path decisions? | `LoadBalancer` Service | Ingress is HTTP-oriented and adds unnecessary Layer 7 machinery |
| Do you need many HTTP apps behind one external entry point? | Ingress or Gateway API | Both can route by host and path through shared infrastructure |
| Are you building a new Kubernetes platform? | Gateway API | The Kubernetes project recommends Gateway instead of the frozen Ingress API; it offers better role separation and richer routing concepts |
| Are you maintaining existing Ingress manifests? | Ingress with migration planning | The API remains supported, but controller and annotation choices need review |
| Do you rely heavily on controller-specific annotations? | Evaluate migration effort | Those annotations are the cost center when controllers change |

Use this sequence during design reviews. First, decide whether the traffic is HTTP-aware. Second, decide who owns the external listener and certificate. Third, decide whether routing rules must be portable across controllers. Finally, decide whether the cluster already has the controller and policy needed to make the chosen model reliable.

## Did You Know?

- The Ingress API moved to `networking.k8s.io/v1` and has been stable since Kubernetes 1.19: HTTP paths require `pathType`, and Service backends use `service.name` and `service.port` (mutually exclusive with a `resource` backend). The Ingress API is now frozen: it keeps GA stability guarantees with no plans for removal, receives no new features, and the Kubernetes project recommends Gateway API instead. <!-- exam-version-literal: historical 1.19 -->
- The community `ingress-nginx` controller was retired in March 2026 with no further releases or security patches, which makes migrating off `ingress-nginx` urgent even though the Ingress API itself is not removed.
- Starting in Kubernetes 1.36, `kubectl get ingressclass` displays a `(default)` marker beside the default `IngressClass`, so you no longer need a custom JSONPath query just to spot the cluster default. <!-- exam-version-literal: historical 1.36 -->
- A single Ingress can contain multiple host rules and multiple path rules, but TLS Secrets referenced by that Ingress still have to live in the same namespace as the Ingress object.
- Kubernetes path matching uses longest-path precedence, and when an `Exact` and `Prefix` match are tied for the longest path, the `Exact` match wins.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Creating an Ingress before any controller exists | The API accepts the object, so learners assume routing exists | Install or identify a controller, then verify Pods, Service, and `IngressClass` |
| Omitting `ingressClassName` in a shared cluster | Local labs often have one default class, hiding the dependency | Set `spec.ingressClassName` explicitly and confirm it matches `kubectl get ingressclass` |
| Sending the Ingress backend to the container port instead of the Service port | The backend block says `port`, so it is easy to think Pod-first | Match the Ingress backend to the Service port that fronts the Pods |
| Using `Exact` for paths that need children | `/api` works in a quick test but `/api/users` falls through | Use `Prefix` for route families and reserve `Exact` for single endpoints |
| Expecting TLS Secrets to work across namespaces | Secret names look global when read quickly | Create the TLS Secret in the same namespace as the Ingress |
| Treating a 404 and a 503 as the same failure | Both are visible to users as broken pages | Use 404 as a match/routing clue and 503 as a backend endpoint clue |
| Copying controller-specific annotations without reading controller docs | Examples often hide portability assumptions | Document the controller dependency or use Gateway API features where available |

## Quiz

<details>
<summary>Question 1: Your team runs several HTTPS web services and proposes one <code>LoadBalancer</code> Service per workload. What design would you recommend, and what tradeoff should you mention?</summary>

Use a Gateway API route or an Ingress through a shared maintained controller when the traffic is HTTP or HTTPS and the platform needs host-based or path-based routing. A separate `LoadBalancer` per workload can be valid for dedicated endpoints, but it increases external IPs, cloud load balancer cost, certificate duplication, and operational surface area. For a new Kubernetes platform, mention that the Ingress API is frozen and the Kubernetes project recommends Gateway API, while Ingress remains supported for existing routing on maintained controllers.

</details>

<details>
<summary>Question 2: You apply an Ingress and <code>kubectl get ingress</code> shows no address after several minutes. What should you inspect first?</summary>

Start by checking whether an Ingress controller is installed and healthy, because the API server does not route traffic by itself. Then inspect `kubectl get ingressclass` (which displays a `(default)` marker in Kubernetes 1.36+) and compare the class name with `spec.ingressClassName` on the Ingress. If the controller and class look correct, describe the Ingress and inspect controller logs to see whether the controller rejected the resource or lacks permission to update status. <!-- exam-version-literal: historical 1.36 -->

</details>

<details>
<summary>Question 3: Requests to <code>/api/users</code> are returning the frontend page, while <code>/</code> is meant for the frontend and <code>/api</code> is meant for the API. What is the likely routing mistake?</summary>

The most likely mistake is that the `/api` path uses `Exact`, is attached to a different host rule, or is not being matched because the test request lacks the expected host header. With `pathType: Prefix`, `/api/users` should match `/api` and beat the `/` prefix because Kubernetes uses longest-path precedence. After checking the path type and host, inspect the rendered Ingress with `kubectl describe ingress` and confirm the backend Service name and port.

</details>

<details>
<summary>Question 4: A TLS Ingress references <code>secretName: prod-tls</code>, but clients see a default certificate. What namespace rule should you verify?</summary>

Verify that `prod-tls` exists in the same namespace as the Ingress object. The Ingress API does not let a route in one namespace directly reference a TLS Secret in another namespace. If the Secret is missing, in the wrong namespace, malformed, or not a Kubernetes TLS Secret, the controller may serve a fallback certificate or report an error in events and logs.

</details>

<details>
<summary>Question 5: A backend serves <code>/dashboard</code>, but users visit <code>/app/dashboard</code> through Ingress and receive an application 404. How do you diagnose the difference between Ingress routing and application routing?</summary>

First confirm whether the request reaches the intended backend by checking controller access logs, Service endpoints, and a direct in-cluster request to the Service. If the backend receives `/app/dashboard` but only serves `/dashboard`, the Ingress matched correctly and the remaining problem is URL shape. Because the frozen Ingress v1 API has no built-in rewrite field, some controllers expose a controller-specific rewrite annotation, while Contour requires its `HTTPProxy` CRD rather than an Ingress annotation; Gateway API standardizes rewrites via the `HTTPRoute` `URLRewrite` filter (an Extended-support feature supported by conformant implementations that enable Extended path rewriting).

</details>

<details>
<summary>Question 6: A platform has both public and private Ingress controllers. Why is an explicit <code>ingressClassName</code> part of the security posture?</summary>

An explicit class prevents a route from being claimed by whichever controller is default or by no controller at all. In a public/private split, the class can encode whether a route is internet-facing or internal, which is an infrastructure ownership decision rather than a small YAML detail. Admission policy can require allowed class names so application teams cannot accidentally publish an internal service through the public controller.

</details>

<details>
<summary>Question 7: An Ingress returns 503 for a path that appears to match correctly. What backend checks should you perform before editing the route?</summary>

A 503 usually means the controller matched the route but could not reach healthy backend endpoints. Check the Service name and port referenced by the Ingress, then run `kubectl get svc,endpointslices` (preferring `EndpointSlice` over the deprecated `Endpoints` API). If there are no ready endpoints, fix the Service selector, Pod labels, Pod readiness, or Deployment health before changing path rules.

</details>

<details>
<summary>Question 8: A colleague says "Ingress was removed after <code>ingress-nginx</code> retired in March 2026." What is accurate and what is inaccurate about that statement?</summary>

The community `ingress-nginx` controller (`kubernetes/ingress-nginx`) was retired in March 2026 with no further releases, bug fixes, or security patches, so clusters still running it are exposed to unpatched vulnerabilities and must migrate. However, the `networking.k8s.io/v1` Ingress API itself was **not** removed—it is **frozen**, meaning it remains GA with stability guarantees and no plans for removal, but receives no new features. The Kubernetes project recommends Gateway API for new deployments, or an actively maintained Ingress controller (such as Project Contour or Traefik) where Ingress is still needed.

</details>

## Hands-On Exercise

In this exercise you create a throwaway Kubernetes 1.37 cluster, install Project Contour `v1.33.8` from its pinned static release manifest, register the `contour` `IngressClass`, deploy two distinct backend Services (`api` and `web`) with an in-cluster `curl` client, and prove the full Ingress lifecycle from live traffic: schema validation, path-based routing and element-wise prefix matching, host-based routing and class isolation, TLS termination verified without `-k`, and diagnosing and repairing a `503` backend with zero ready endpoints. Each task states the expected result observed on Kubernetes 1.37 with kind v0.33.0 and Project Contour `v1.33.8`: record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

The lab pulls these images, each pinned: the kind node image by tag and digest; `ghcr.io/projectcontour/contour:v1.33.8` and `docker.io/envoyproxy/envoy:distroless-v1.38.9` from Contour's pinned `examples/render/contour.yaml`; `nginx:1.30` for the `api` and `web` backends, which renders `/etc/nginx/templates/*.template` with environment variables at start-up so each backend answers with its own name; and `curlimages/curl:8.23.0` for the in-cluster HTTP/HTTPS client Pod, so every request runs through Envoy's in-cluster Service without binding host ports 80 or 443.

### Setup

You need Docker with a running daemon and internet access for the pinned manifest and image pulls, kind v0.33.0, a `kubectl` client from 1.36 to 1.38 (keeping it inside the one-minor version skew of the Kubernetes 1.37 node image), and `openssl` for the Task 4 self-signed certificate. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that `openssl` is installed, checks that Docker answers, and records the ID of the Docker daemon that answered, writing it to a `docker-id` file in the run directory before creating the cluster, so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. <!-- exam-version-literal: example 1.36 1.38 -->

The block defines six helpers. `inglab` runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, and a `kubectl` cache directory inside the run directory on every call, so discovery and HTTP caches for this cluster never land in your home directory; every namespaced command passes `--namespace`. `inglab_backend <namespace> <name>` creates an `nginx:1.30` Deployment and ClusterIP Service on port 80 that answers every request with `<name>-backend`. `inglab_curl <host> <path> [curl arguments]` sends one HTTP request from the in-cluster `client` Pod to Envoy's ClusterIP with that `Host` header and prints the body followed by the status code in brackets, such as `api-backend [200]`. `inglab_expect_http '<expected output>' <host> <path> [curl arguments]` repeats `inglab_curl` every 2 seconds for about a minute, because Contour updates Envoy asynchronously after the API server accepts a change, and passes only when `curl` exits 0 and the output matches exactly. `inglab_expect_https '<expected output>' <host> <path> [curl arguments]` does the same over HTTPS using `--cacert /tmp/tls.crt` and `--connect-to` without `-k`. `inglab_must_fail '<text>' <command...>` runs a command that the task expects to fail inside an `if`, passing only when the command exits non-zero and its output contains the expected text.

```bash
inglab() {
  command kubectl --kubeconfig "${INGLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$INGLAB_DIR/cache" \
    --context "kind-${INGLAB_CLUSTER:?run the Setup block first}" "$@"
}
inglab_backend() {  # usage: inglab_backend <namespace> <name>
  inglab apply --namespace "$1" -f - <<EOF &&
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
    inglab expose deployment "$2" --namespace "$1" --port 80
}
inglab_curl() {  # usage: inglab_curl <host> <path> [curl arguments]
  local host=$1 path=$2
  shift 2
  inglab exec client --namespace ingress-lab -- curl -sS --max-time 5 -w ' [%{http_code}]' \
    -H "Host: $host" "$@" "http://${INGLAB_ADDR:?finish Task 1 first}$path"
}
inglab_expect_http() {  # usage: inglab_expect_http '<expected output>' <host> <path> [curl arguments]
  local want=$1 out rc attempt
  shift
  for attempt in {1..30}; do
    rc=0
    out=$(inglab_curl "$@") || rc=$?
    if [[ $rc -eq 0 && $out == "$want" ]]; then echo "PASS $*: $out"; return 0; fi
    sleep 2
  done
  echo "FAIL: $*: expected '$want', got exit $rc and output '$out'" >&2
  return 1
}
inglab_expect_https() {  # usage: inglab_expect_https '<expected output>' <host> <path> [curl arguments]
  local want=$1 host=$2 path=$3 out rc attempt
  shift 3
  for attempt in {1..30}; do
    rc=0
    out=$(inglab exec client --namespace ingress-lab -- curl -sS --max-time 5 -w ' [%{http_code}]' \
      --cacert /tmp/tls.crt --connect-to "${host}:443:${INGLAB_ADDR:?finish Task 1 first}:443" \
      "$@" "https://${host}${path}") || rc=$?
    if [[ $rc -eq 0 && $out == "$want" ]]; then echo "PASS https://${host}${path}: $out"; return 0; fi
    sleep 2
  done
  echo "FAIL: https://${host}${path}: expected '$want', got exit $rc and output '$out'" >&2
  return 1
}
inglab_must_fail() {  # usage: inglab_must_fail '<text the error must contain>' <command...>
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
inglab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${INGLAB_CREATED:-} || -n ${INGLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${INGLAB_CLUSTER:-unknown}'; run inglab_cleanup first." >&2; false
elif [[ -z $inglab_minor || $inglab_minor -lt 36 || $inglab_minor -gt 38 ]]; then
  echo "kubectl client minor '${inglab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! command -v openssl >/dev/null 2>&1; then
  echo 'This lab needs openssl for Task 4; install it first.' >&2; false
elif ! docker info >/dev/null 2>&1; then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif ! INGLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $INGLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset INGLAB_DOCKER_ID; false
else
  INGLAB_DIR=$(mktemp -d /tmp/cka-inglab.XXXXXXXX) &&
    INGLAB_CLUSTER=cka-inglab-$(printf %s "${INGLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$INGLAB_DOCKER_ID" > "$INGLAB_DIR/docker-id" &&
    printf 'INGLAB_DIR=%s\nINGLAB_CLUSTER=%s\nINGLAB_DOCKER_ID=%s\n' "$INGLAB_DIR" "$INGLAB_CLUSTER" "$INGLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$INGLAB_CLUSTER" \
      --kubeconfig "$INGLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    INGLAB_CREATED=true &&
    inglab version
fi
```

Continue only when the block printed the `INGLAB_DIR=...`, `INGLAB_CLUSTER=...` and `INGLAB_DOCKER_ID=...` lines, kind reported the cluster ready, and `inglab version` shows a server version of `v1.37.0`. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the empty directory with `: "${INGLAB_DIR:?run the Setup block first}"; kept_id=$(<"$INGLAB_DIR/docker-id"); rm -f "$INGLAB_DIR/docker-id" && rmdir "$INGLAB_DIR" && unset INGLAB_DIR INGLAB_CLUSTER INGLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$INGLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$INGLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `INGLAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with `: "${INGLAB_DIR:?run the Setup block first}"; rm -f "$INGLAB_DIR/kubeconfig"; kept_id=$(<"$INGLAB_DIR/docker-id"); rm -f "$INGLAB_DIR/docker-id" && rmdir "$INGLAB_DIR" && unset INGLAB_DIR INGLAB_CLUSTER INGLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$INGLAB_DIR/docker-id"; false; }`.

`inglab` refuses to run when `INGLAB_DIR` or `INGLAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `INGLAB_DIR: run the Setup block first` and runs nothing. Each `inglab_expect_http` and `inglab_expect_https` line prints `PASS ...` or `FAIL: ...`; any `FAIL:` line means the cluster disagrees with the expected result, so stop and explain it before you continue.

### Task 1: Install Project Contour and Create Backend Services

A fresh kind cluster has no Ingress controller and no `IngressClass`. Prove that, install Project Contour `v1.33.8` from its pinned static manifest, create the explicit `contour` `IngressClass` (non-default so every Ingress declares its class), wait for Contour and Envoy to roll out, and record Envoy's ClusterIP.

```bash
inglab get ingressclass
inglab apply -f https://raw.githubusercontent.com/projectcontour/contour/v1.33.8/examples/render/contour.yaml
inglab apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: IngressClass
metadata:
  name: contour
spec:
  controller: projectcontour.io/ingress-controller
EOF
inglab wait job/contour-certgen-v1-33-8 --namespace projectcontour --for=condition=Complete --timeout=180s
inglab rollout status deployment/contour --namespace projectcontour --timeout=300s
inglab rollout status daemonset/envoy --namespace projectcontour --timeout=300s
inglab get ingressclass
inglab get pods,svc --namespace projectcontour
INGLAB_ADDR=$(inglab get service envoy --namespace projectcontour -o jsonpath='{.spec.clusterIP}') &&
  [[ -n $INGLAB_ADDR ]] && echo "INGLAB_ADDR=$INGLAB_ADDR"
```

Expected results: the first `get ingressclass` prints `No resources found`. The Contour manifest creates the `projectcontour` namespace, CRDs, RBAC, `Job/contour-certgen-v1-33-8`, `Deployment/contour` (two replicas), `DaemonSet/envoy` (one pod on the single kind node), and `Service/envoy` (`TYPE` `LoadBalancer`, `EXTERNAL-IP` `<pending>` on kind, with a ClusterIP on ports `80` and `443`). The `contour` `IngressClass` is listed with `CONTROLLER` `projectcontour.io/ingress-controller`, and the last line prints `INGLAB_ADDR=` followed by Envoy's ClusterIP.

Next, create the `ingress-lab` namespace, two ConfigMap-backed `nginx:1.30` Deployments (`api` and `web`) exposed as ClusterIP Services on port 80, and an in-cluster `client` Pod (`curlimages/curl:8.23.0`). Verify both rollouts, both Services, and `EndpointSlice` readiness (`conditions.ready=true`) before writing any Ingress rule, because a correct route cannot save a missing backend.

```bash
inglab create namespace ingress-lab
inglab create configmap echo-template --namespace ingress-lab \
  --from-literal=default.conf.template='server { listen 80; location / { default_type text/plain; return 200 "${BACKEND_NAME}-backend"; } }'
inglab_backend ingress-lab api
inglab_backend ingress-lab web
inglab run client --namespace ingress-lab --image=curlimages/curl:8.23.0 --restart=Never --command -- sleep 86400
inglab rollout status deployment/api deployment/web --namespace ingress-lab --timeout=180s
inglab wait pod/client --namespace ingress-lab --for=condition=Ready --timeout=180s
inglab get svc api web --namespace ingress-lab
inglab get endpointslices --namespace ingress-lab -l 'kubernetes.io/service-name in (api,web)' \
  -o 'custom-columns=SLICE:.metadata.name,SERVICE:.metadata.labels.kubernetes\.io/service-name,READY:.endpoints[*].conditions.ready,ADDRESSES:.endpoints[*].addresses'
```

Expected results: `namespace/ingress-lab created`, `configmap/echo-template created`, both Deployments roll out cleanly, `pod/client condition met`, both Services show `TYPE` `ClusterIP` on port `80`, and the `EndpointSlice` table shows `READY` `true` with an IP address for both `api` and `web`.

<details>
<summary>Solution notes for Task 1</summary>

The single quotes around `default.conf.template` keep your local shell from expanding `${BACKEND_NAME}`; the `nginx:1.30` entrypoint renders the template inside each container from its environment variable at start-up so `api` always returns `api-backend` and `web` always returns `web-backend` on HTTP 200 for any path. Printing `.endpoints[*].conditions.ready` confirms the endpoints are ready to receive traffic (the default `get endpointslices` table hides readiness).

</details>

### Test competing defaults, host misses and unsupported backends

Use **only this disposable cluster**. The next check temporarily marks two synthetic classes as defaults. Record their server timestamps now. You'll compare them after the routing checks, when you create a third class.

```bash
inglab_default() {
  inglab create -f - -o jsonpath='{.metadata.name}{" "}{.metadata.creationTimestamp}{"\n"}' <<EOF
apiVersion: networking.k8s.io/v1
kind: IngressClass
metadata:
  name: $1
  annotations:
    ingressclass.kubernetes.io/is-default-class: "true"
spec:
  controller: example.com/test
EOF
}
inglab_default a-first
inglab_default b-second
```

Recreate the default backend example using `api` for the exact host and `web` for the fallback. The trailing `*` in the kubectl rule sets `pathType: Prefix`. Keep the request fixed as you narrow the prefix, then change only the host. Use `/api/users` to check that the exact host still serves traffic.

```bash
inglab create ingress probe -n ingress-lab --class=contour \
  --default-backend=web:80 --rule='api.example.com/*=api:80'
inglab_expect_http 'api-backend [200]' api.example.com /missing
inglab patch ingress probe -n ingress-lab --type=json -p='[
  {"op":"replace","path":"/spec/rules/0/http/paths/0/path","value":"/api"}]'
inglab_expect_http ' [404]' api.example.com /missing
inglab_expect_http 'web-backend [200]' other.example.com /missing
inglab_expect_http 'api-backend [200]' api.example.com /api/users
```

Can an accepted path disappear from the proxy? Give `/asset` a working Service first. Replace just its backend with a reference to the existing ConfigMap. Check what the API stored, what Envoy serves and what Contour logged.

```bash
inglab patch ingress probe -n ingress-lab --type=json -p='[
  {"op":"add","path":"/spec/rules/0/http/paths/-","value":{"path":"/asset","pathType":"Exact",
   "backend":{"service":{"name":"web","port":{"number":80}}}}}]'
inglab_expect_http 'web-backend [200]' api.example.com /asset
inglab patch ingress probe -n ingress-lab --type=json -p='[
  {"op":"replace","path":"/spec/rules/0/http/paths/1/backend",
   "value":{"resource":{"kind":"ConfigMap","name":"echo-template"}}}]'
inglab get ingress probe -n ingress-lab -o jsonpath='{.spec.rules[0].http.paths[1].backend.resource.name}' | grep -Fx echo-template
inglab_expect_http ' [404]' api.example.com /asset
inglab logs -n projectcontour -l app=contour --tail=-1 | grep 'resource backends are not supported' | grep 'name=probe'
inglab delete ingress probe -n ingress-lab
```

Now omit the class. A server dry run returns the admission decision without saving another Ingress. Compare the first two timestamps before testing the tie. For the newest test, verify that `z-newest` really is later than both older defaults.

```bash
inglab_stamp() { inglab get ingressclass "$1" -o jsonpath='{.metadata.creationTimestamp}'; }
inglab_selection() {
  local chosen
  chosen=$(inglab create ingress class-test -n ingress-lab --default-backend=web:80 \
    --dry-run=server -o jsonpath='{.spec.ingressClassName}') || return
  echo "Expected $1, admitted $chosen"
  [[ $chosen == "$1" ]]
}
inglab_first=$(inglab_stamp a-first)
inglab_second=$(inglab_stamp b-second)
if [[ -n $inglab_first && $inglab_first == "$inglab_second" ]]; then
  inglab_selection a-first
else
  echo 'Timestamp tie NOT RUN (creation times differ)'
fi
inglab_default z-newest
inglab_newest=$(inglab_stamp z-newest)
if [[ -n $inglab_first && -n $inglab_second && $inglab_newest > $inglab_first && $inglab_newest > $inglab_second ]]; then
  inglab_selection z-newest
else
  echo 'Newest test failed. Check all three creation timestamps.' >&2
  false
fi
inglab delete ingressclass a-first b-second z-newest
unset -f inglab_default inglab_stamp inglab_selection
unset inglab_first inglab_second inglab_newest
```

| Check | Expected evidence |
| --- | --- |
| Original `/` prefix | `api.example.com /missing` returns `api-backend [200]` |
| Narrowed `/api` prefix | `/missing` gives `[404]` on the exact host and `web-backend [200]` on the other host. `/api/users` still gives `api-backend [200]`. |
| Resource backend | `echo-template` is stored. `/asset` changes from `web-backend [200]` to `[404]` and Contour logs `resource backends are not supported` for `probe`. |
| Equal timestamps | `admitted a-first` if tied. Otherwise record `Timestamp tie NOT RUN`. |
| Later timestamp | `admitted z-newest` even though its name sorts last. |

### Task 2: Create Path-Based Routing and Verify Longest-Path Precedence

First confirm that `networking.k8s.io/v1` enforces `pathType` at the API server, then create `multi-path-ingress` sending `/api` (`Prefix`) to `api:80` and `/` (`Prefix`) to `web:80`. Prove both longest-path precedence and element-wise prefix matching (`/apiary` must fall through to `/`), then delete `multi-path-ingress` so its hostless catch-all route does not answer Task 3's unmatched-host check.

```bash
inglab_must_fail 'pathType: Required value' inglab apply --namespace ingress-lab --dry-run=server -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: missing-pathtype
spec:
  ingressClassName: contour
  rules:
  - http:
      paths:
      - path: /api
        backend:
          service:
            name: api
            port:
              number: 80
EOF
inglab apply --namespace ingress-lab -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: multi-path-ingress
spec:
  ingressClassName: contour
  rules:
  - http:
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
inglab get ingress --namespace ingress-lab
inglab describe ingress multi-path-ingress --namespace ingress-lab
```

```bash
inglab_expect_http 'api-backend [200]' demo.example.com /api &&
  inglab_expect_http 'api-backend [200]' demo.example.com /api/users &&
  inglab_expect_http 'web-backend [200]' demo.example.com / &&
  inglab_expect_http 'web-backend [200]' demo.example.com /apiary &&
  inglab delete ingress multi-path-ingress --namespace ingress-lab
```

Each expected refusal runs through `inglab_must_fail`, which passes only when the command fails and its output contains the text the task names, and keeps the refusal inside an `if` so it does not end a shell with `errexit` set; an `UNEXPECTED:` line means the cluster accepted something it should have refused, so stop and explain it. Expected results: the server dry-run fails with `The Ingress "missing-pathtype" is invalid: spec.rules[0].http.paths[0].pathType: Required value: pathType must be specified`. `multi-path-ingress` is created (its `ADDRESS` stays blank on kind because `Service/envoy` has no external load balancer, which does not stop Envoy from routing traffic). All four `inglab_expect_http` checks print `PASS`: `/api` and `/api/users` reach `api-backend`, while `/` and `/apiary` reach `web-backend`. Only after all four checks pass does the chain delete `multi-path-ingress`.

<details>
<summary>Solution notes for Task 2</summary>

Longest-path precedence sends `/api` and `/api/users` to `api` instead of `/`, while element-wise `Prefix` matching prevents `/api` from swallowing `/apiary`. Because `multi-path-ingress` omits `host`, it acts as a wildcard catch-all; deleting it after verification ensures Task 3's `unknown.example.com` test returns `404` instead of falling through to `web-backend`.

</details>

### Task 3: Create Host-Based Routing and Verify Class Isolation

Create `host-ingress` under `ingressClassName: contour` to route `api.example.com` to `api` and `web.example.com` to `web`. At the same time, create `ignored-ingress` under `ingressClassName: other-class` for `ignored.example.com` to prove that the API server accepts the object while Contour ignores it.

```bash
inglab apply --namespace ingress-lab -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: host-ingress
spec:
  ingressClassName: contour
  rules:
  - host: api.example.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: api
            port:
              number: 80
  - host: web.example.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: web
            port:
              number: 80
---
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: ignored-ingress
spec:
  ingressClassName: other-class
  rules:
  - host: ignored.example.com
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
inglab describe ingress host-ingress --namespace ingress-lab
inglab_expect_http 'api-backend [200]' api.example.com / &&
  inglab_expect_http 'web-backend [200]' web.example.com / &&
  inglab_expect_http ' [404]' unknown.example.com / -o /dev/null &&
  inglab_expect_http ' [404]' ignored.example.com / -o /dev/null &&
  inglab delete ingress ignored-ingress --namespace ingress-lab
```

Expected results: both Ingresses are accepted by the API server (`host-ingress` shows both hosts in `describe`). All four `inglab_expect_http` checks print `PASS`: `api.example.com` returns `api-backend [200]`, `web.example.com` returns `web-backend [200]`, `unknown.example.com` returns ` [404]` (no matching host rule), and `ignored.example.com` also returns ` [404]` because Contour ignores `ingressClassName: other-class`. The final command deletes `ignored-ingress`.

<details>
<summary>Solution notes for Task 3</summary>

Host-based routing isolates unrelated applications on one proxy entry point without sharing path prefixes. The `ignored-ingress` check demonstrates the control-plane versus data-plane boundary from the theory section: a syntactically valid Ingress is stored in etcd even when no controller claims its `ingressClassName`, so Envoy never receives a route for it.

</details>

### Task 4: Add TLS Termination With a SAN Certificate

Generate a self-signed certificate with a `DNS:secure.example.com` Subject Alternative Name inside `$INGLAB_DIR` (keeping your working directory clean), store it in `ingress-lab` as `example-tls`, copy the public certificate into the `client` Pod, and attach it to `tls-ingress`. Then prove both verified HTTPS (with `--cacert /tmp/tls.crt` and no `-k`) and certificate trust enforcement (without `--cacert`, `curl` refuses the self-signed certificate).

```bash
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout "${INGLAB_DIR:?run the Setup block first}/tls.key" \
  -out "$INGLAB_DIR/tls.crt" \
  -subj "/CN=secure.example.com" \
  -addext "subjectAltName=DNS:secure.example.com"
inglab create secret tls example-tls --namespace ingress-lab \
  --cert="$INGLAB_DIR/tls.crt" --key="$INGLAB_DIR/tls.key" \
  --dry-run=client -o yaml | inglab apply --namespace ingress-lab -f -
inglab get secret example-tls --namespace ingress-lab
inglab exec client --namespace ingress-lab -- sh -c 'printf "%s\n" "$1" > /tmp/tls.crt' sh "$(<"$INGLAB_DIR/tls.crt")"
inglab apply --namespace ingress-lab -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: tls-ingress
spec:
  ingressClassName: contour
  tls:
  - hosts:
    - secure.example.com
    secretName: example-tls
  rules:
  - host: secure.example.com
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
inglab describe ingress tls-ingress --namespace ingress-lab
```

```bash
inglab_expect_https 'web-backend [200]' secure.example.com / &&
  inglab_must_fail 'self-signed certificate' inglab exec client --namespace ingress-lab -- \
    curl -fsS --max-time 5 --connect-to "secure.example.com:443:${INGLAB_ADDR}:443" \
    https://secure.example.com/
```

Expected results: `secret/example-tls` has type `kubernetes.io/tls` with `DATA` `2` in `ingress-lab`, and `tls-ingress` is created referencing `example-tls`. `inglab_expect_https` prints `PASS https://secure.example.com/: web-backend [200]`: `--cacert /tmp/tls.crt` supplies trust for the self-signed certificate, the `DNS:secure.example.com` SAN satisfies hostname verification, and `--connect-to` sends TCP to Envoy's ClusterIP while preserving SNI and `Host: secure.example.com`. The second command runs without `--cacert` through `inglab_must_fail` and prints `Failed as expected:` with curl's `curl: (60) SSL certificate OpenSSL verify result: self-signed certificate (18)` error, proving that TLS verification is active rather than bypassed.

<details>
<summary>Solution notes for Task 4</summary>

`example-tls` lives in `ingress-lab`, the same namespace as `tls-ingress`. Placing the key and certificate inside `$INGLAB_DIR` keeps temporary key material out of your working directory so Cleanup removes it with the run directory. In production, automated certificate tooling such as cert-manager owns the Secret rather than manual `openssl` commands.

</details>

### Task 5: Diagnose and Repair a 503 Backend Failure

Create a Service `empty-svc` whose selector (`app: nobody`) matches no Pods, expose it via `broken-ingress` for `broken.example.com`, and observe the `503` that Envoy returns when a route matches a Service with zero ready endpoints. Then patch the Service selector to `app: api` without touching the Ingress, and confirm the route recovers to `api-backend [200]`.

```bash
inglab apply --namespace ingress-lab -f - <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: empty-svc
spec:
  selector:
    app: nobody
  ports:
  - port: 80
    targetPort: 80
---
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: broken-ingress
spec:
  ingressClassName: contour
  rules:
  - host: broken.example.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: empty-svc
            port:
              number: 80
EOF
inglab get endpointslices --namespace ingress-lab -l kubernetes.io/service-name=empty-svc
inglab_expect_http ' [503]' broken.example.com / -o /dev/null
```

```bash
inglab patch service empty-svc --namespace ingress-lab --type=merge -p '{"spec":{"selector":{"app":"api"}}}'
inglab_expect_http 'api-backend [200]' broken.example.com / &&
  inglab get endpointslices --namespace ingress-lab -l kubernetes.io/service-name=empty-svc \
    -o 'custom-columns=SLICE:.metadata.name,READY:.endpoints[*].conditions.ready,ADDRESSES:.endpoints[*].addresses' &&
  inglab delete ingress broken-ingress --namespace ingress-lab &&
  inglab delete service empty-svc --namespace ingress-lab
```

Expected results: before the patch, the `EndpointSlice` for `empty-svc` has `<unset>` endpoints and `inglab_expect_http` prints `PASS broken.example.com / -o /dev/null:  [503]` (the route matched, so Envoy returned `503` instead of `404`). After patching `empty-svc`'s selector to `app: api`, `inglab_expect_http` prints `PASS broken.example.com /: api-backend [200]`, the `EndpointSlice` table shows `READY` `true` and an address, and the final commands remove `broken-ingress` and `empty-svc`.

<details>
<summary>Solution notes for Task 5</summary>

This demonstrates the central troubleshooting rule from the lesson: `404` points to host, path, or `ingressClassName` matching (Task 3), whereas `503` points to a matched route whose backend Service has no ready endpoints. Fixing the Service selector repaired traffic without editing `broken-ingress` at all.

</details>

**Card A: A valid Ingress manifest publishes an address even when no Ingress controller is installed.** A learner creates an Ingress resource in a fresh cluster and expects external routing to function immediately without any controller running.

<details>
<summary>Check your prediction</summary>

Failure layer: control loop reconciliation versus declarative API schema. Next action: inspect the Ingress with `kubectl get ingress` and verify whether an Ingress controller is installed and running; the API server accepts the valid resource schema, but without an active controller reconciling the class, the address field remains unpopulated and external traffic cannot be routed.

</details>

**Card B: A request for /api/v1/users matches the Exact rule on /api/v1 when /api is Prefix.** An operator assumes an Exact match on a shorter path will automatically match all subpath requests before checking broader Prefix rules.

<details>
<summary>Check your prediction</summary>

Failure layer: path matching specification and precedence. Next action: review the path rules in the Ingress resource; an Exact rule on `/api/v1` matches only identical request paths, meaning a request for `/api/v1/users` will evaluate against other matching rules and fall back to the `/api` Prefix rule.

</details>

**Card C: An Ingress TLS Secret in another namespace is selected by name alone.** An administrator stores TLS certificates in a shared system namespace and references the Secret name inside an application Ingress deployed in a different namespace.

<details>
<summary>Check your prediction</summary>

Failure layer: namespace isolation and certificate reference boundaries. Next action: verify the Secret location with `kubectl get secrets -n <namespace>`; the Kubernetes Ingress specification requires TLS Secrets to reside in the exact same namespace as the Ingress resource itself to prevent cross-tenant credential access.

</details>

**Card D: The Ingress object itself proxies packets to the backend Pods.** A newcomer views an Ingress manifest as an active network proxy component.

<details>
<summary>Check your prediction</summary>

Failure layer: control plane resource specification versus data plane packet forwarding. Next action: inspect the controller Pods and backing Services; the Ingress resource is merely a declarative routing specification stored in etcd and consumed by a controller rather than an active proxy component, while the separate Ingress controller data plane receives network traffic and forwards connections to backend endpoints.

</details>

**Success Criteria**:

- [ ] Install a maintained Ingress controller (`Project Contour`) and register an explicit `IngressClass`.
- [ ] Design path-based and host-based Ingress routing for two backend Services and prove longest-path precedence, element-wise prefix matching, and class isolation.
- [ ] Configure TLS termination with a Kubernetes TLS Secret in the same namespace and verify HTTPS without `-k`.
- [ ] Diagnose `404` versus `503` routing failures using `kubectl describe ingress`, Services, EndpointSlices, and controller logs.
- [ ] Explain when Gateway API would be a better next design than adding more annotations to Ingress.
- [ ] Remove the disposable lab cluster and its run directory with the ownership-checked Cleanup block.

### Timed Practice Drills

These drills build exam speed on manifest shape. Run them in the lab cluster after Task 5 and before Cleanup, inside a dedicated `drills` namespace using `inglab` so they stay isolated from `ingress-lab` and your usual kubeconfig.

#### Drill 1: Basic Ingress

```bash
inglab create namespace drills
inglab create deployment drill-app --namespace drills --image=nginx:1.30
inglab expose deployment drill-app --namespace drills --port=80

inglab apply --namespace drills -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: drill-ingress
spec:
  ingressClassName: contour
  rules:
  - http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: drill-app
            port:
              number: 80
EOF

inglab get ingress drill-ingress --namespace drills
inglab describe ingress drill-ingress --namespace drills

inglab delete ingress drill-ingress --namespace drills
inglab delete deployment drill-app --namespace drills
inglab delete svc drill-app --namespace drills
```

Expected results: `namespace/drills`, `deployment.apps/drill-app`, `service/drill-app`, and `ingress.networking.k8s.io/drill-ingress` are created. `inglab get ingress` prints `CLASS` `contour`, `HOSTS` `*`, blank `ADDRESS` (on kind), and `PORTS` `80`; `inglab describe ingress` shows `Ingress Class: contour`, `Default backend: <default>`, and rule `*` `/` -> `drill-app:80` (showing `()` before the Pod is Ready, or `<pod-ip>:80` once Ready). The final three commands delete `drill-ingress`, the `drill-app` Deployment, and the `drill-app` Service from `drills` while keeping the `drills` namespace for the remaining drills.

#### Drill 2: Multi-Path Ingress

```bash
inglab create deployment api --namespace drills --image=nginx:1.30
inglab create deployment web --namespace drills --image=nginx:1.30
inglab expose deployment api --namespace drills --port=80
inglab expose deployment web --namespace drills --port=80

inglab apply --namespace drills -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: multi-path
spec:
  ingressClassName: contour
  rules:
  - http:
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

inglab describe ingress multi-path --namespace drills

inglab delete ingress multi-path --namespace drills
inglab delete deployment api web --namespace drills
inglab delete svc api web --namespace drills
```

Expected results: `api` and `web` Deployments and Services and `ingress.networking.k8s.io/multi-path` are created. `inglab describe ingress` shows `Ingress Class: contour`, `Default backend: <default>`, and host `*` routing `/api` -> `api:80` and `/` -> `web:80` (endpoints `()` until the Pods are Ready, or `<pod-ip>:80` once Ready). The final three commands delete `multi-path`, both Deployments, and both Services from `drills`.

#### Drill 3: Host-Based Ingress

```bash
inglab create deployment app1 --namespace drills --image=nginx:1.30
inglab create deployment app2 --namespace drills --image=nginx:1.30
inglab expose deployment app1 --namespace drills --port=80
inglab expose deployment app2 --namespace drills --port=80

inglab apply --namespace drills -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: host-based
spec:
  ingressClassName: contour
  rules:
  - host: app1.example.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: app1
            port:
              number: 80
  - host: app2.example.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: app2
            port:
              number: 80
EOF

inglab get ingress host-based --namespace drills
inglab describe ingress host-based --namespace drills

inglab delete ingress host-based --namespace drills
inglab delete deployment app1 app2 --namespace drills
inglab delete svc app1 app2 --namespace drills
```

Expected results: `app1` and `app2` Deployments and Services and `ingress.networking.k8s.io/host-based` are created. `inglab get ingress` prints `CLASS` `contour`, `HOSTS` `app1.example.com,app2.example.com`, blank `ADDRESS`, and `PORTS` `80`; `inglab describe ingress` lists two separate host rules—`app1.example.com` `/` -> `app1:80` and `app2.example.com` `/` -> `app2:80` (endpoints `()` until Ready, or `<pod-ip>:80` once Ready). The final three commands delete `host-based`, both Deployments, and both Services from `drills`.

#### Drill 4: TLS Ingress

```bash
inglab create deployment secure-app --namespace drills --image=nginx:1.30
inglab expose deployment secure-app --namespace drills --port=80

openssl req -x509 -nodes -days 1 -newkey rsa:2048 \
  -keyout "${INGLAB_DIR:?run the Setup block first}/drill-tls.key" \
  -out "$INGLAB_DIR/drill-tls.crt" \
  -subj "/CN=secure.local" \
  -addext "subjectAltName=DNS:secure.local"

inglab create secret tls tls-secret --namespace drills \
  --cert="$INGLAB_DIR/drill-tls.crt" --key="$INGLAB_DIR/drill-tls.key"

inglab apply --namespace drills -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: tls-ingress
spec:
  ingressClassName: contour
  tls:
  - hosts:
    - secure.local
    secretName: tls-secret
  rules:
  - host: secure.local
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: secure-app
            port:
              number: 80
EOF

inglab describe ingress tls-ingress --namespace drills

inglab delete ingress tls-ingress --namespace drills
inglab delete deployment secure-app --namespace drills
inglab delete svc secure-app --namespace drills
inglab delete secret tls-secret --namespace drills
rm -f -- "${INGLAB_DIR:?run the Setup block first}/drill-tls.key" "$INGLAB_DIR/drill-tls.crt"
```

Expected results: `secure-app` Deployment and Service are created, `openssl` writes `drill-tls.key` and `drill-tls.crt` into `$INGLAB_DIR`, and `secret/tls-secret` and `ingress.networking.k8s.io/tls-ingress` are created in `drills`. `inglab describe ingress` shows `Ingress Class: contour`, `TLS: tls-secret terminates secure.local`, and host `secure.local` `/` -> `secure-app:80` (endpoints `()` until Ready, or `<pod-ip>:80` once Ready). The cleanup lines delete `tls-ingress`, the `secure-app` Deployment and Service, `tls-secret`, and the temporary key/cert files in `$INGLAB_DIR`.

#### Drill 5: Check IngressClass

```bash
# List IngressClasses (Kubernetes 1.36+ shows a (default) marker next to any default class)
inglab get ingressclass

# Describe
inglab describe ingressclass contour

# Inspect the default-class annotation explicitly (single-quoted so escaped dots survive bash;
# shows "true" on any default class, or "<none>" on the non-default contour class created in Task 1)
inglab get ingressclass -o 'custom-columns=NAME:.metadata.name,DEFAULT:.metadata.annotations.ingressclass\.kubernetes\.io/is-default-class'
```

Expected results: `inglab get ingressclass` lists `contour` with `CONTROLLER` `projectcontour.io/ingress-controller`, `PARAMETERS` `<none>`, and no `(default)` marker because Task 1 created `contour` as a non-default class. `inglab describe ingressclass contour` shows `Annotations: <none>` and `Controller: projectcontour.io/ingress-controller`. The custom-columns query prints `NAME` `contour` and `DEFAULT` `<none>`.

#### Drill 6: Ingress with Annotations

```bash
inglab create deployment annotated-app --namespace drills --image=nginx:1.30
inglab expose deployment annotated-app --namespace drills --port=80

inglab apply --namespace drills -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: annotated-ingress
  annotations:
    projectcontour.io/response-timeout: "30s"
    projectcontour.io/retry-on: "5xx"
    projectcontour.io/num-retries: "2"
spec:
  ingressClassName: contour
  rules:
  - http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: annotated-app
            port:
              number: 80
EOF

inglab get ingress annotated-ingress --namespace drills -o yaml | grep -A5 annotations

inglab delete ingress annotated-ingress --namespace drills
inglab delete deployment annotated-app --namespace drills
inglab delete svc annotated-app --namespace drills
```

Expected results: `annotated-app` Deployment and Service and `ingress.networking.k8s.io/annotated-ingress` are created. The `grep -A5 annotations` pipeline prints `metadata.annotations`, including `kubectl.kubernetes.io/last-applied-configuration` followed by all three Contour annotations (`projectcontour.io/num-retries: "2"`, `projectcontour.io/response-timeout: 30s`, and `projectcontour.io/retry-on: 5xx`). The final three commands delete `annotated-ingress`, the `annotated-app` Deployment, and the `annotated-app` Service from `drills`.

#### Drill 7: Debug Ingress

```bash
inglab apply --namespace drills -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: broken-ingress
spec:
  ingressClassName: contour
  rules:
  - http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: nonexistent-service
            port:
              number: 80
EOF

inglab describe ingress broken-ingress --namespace drills
inglab logs --namespace projectcontour -l app=contour --tail=10

inglab create deployment fix-app --namespace drills --image=nginx:1.30
inglab expose deployment fix-app --namespace drills --port=80 --name=nonexistent-service

inglab describe ingress broken-ingress --namespace drills

inglab delete ingress broken-ingress --namespace drills
inglab delete deployment fix-app --namespace drills
inglab delete svc nonexistent-service --namespace drills
```

Expected results: `ingress.networking.k8s.io/broken-ingress` is created, and the first `inglab describe ingress` shows `/` -> `nonexistent-service:80 (<error: services "nonexistent-service" not found>)`. `inglab logs --namespace projectcontour -l app=contour --tail=10` prints recent logs from the two `contour` Pods, including `level=error msg="unresolved service reference" context=IngressProcessor error="service \"drills/nonexistent-service\" not found" name=broken-ingress namespace=drills` once Contour reconciles the object. After creating `fix-app` and exposing it as `nonexistent-service`, the second `describe` replaces the missing-service error with `nonexistent-service:80 ()` (or `<pod-ip>:80` once the Pod is Ready), and the final three commands delete `broken-ingress`, `fix-app`, and `nonexistent-service` from `drills`.

#### Drill 8: Challenge - Complete Ingress Setup

Without looking at the solution, create deployments named `api` and `frontend` in the `drills` namespace, expose both as ClusterIP Services on port `80`, create an Ingress for host `myapp.local`, route `/api` to `api`, route `/` to `frontend`, add a TLS Secret, verify with `describe`, and remove the `drills` namespace.

```bash
# YOUR TASK: Complete the challenge in under 7 minutes
```

<details>
<summary>Solution</summary>

```bash
# 1. Create deployments
inglab create deployment api --namespace drills --image=nginx:1.30
inglab create deployment frontend --namespace drills --image=nginx:1.30

# 2. Expose as ClusterIP
inglab expose deployment api --namespace drills --port=80
inglab expose deployment frontend --namespace drills --port=80

# 3. Create Ingress
inglab apply --namespace drills -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: challenge-ingress
spec:
  ingressClassName: contour
  rules:
  - host: myapp.local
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
            name: frontend
            port:
              number: 80
EOF

# 4. Add TLS (self-signed certificate with DNS SAN inside $INGLAB_DIR, lab/testing only)
openssl req -x509 -nodes -days 1 -newkey rsa:2048 \
  -keyout "${INGLAB_DIR:?run the Setup block first}/drill-tls.key" \
  -out "$INGLAB_DIR/drill-tls.crt" \
  -subj "/CN=myapp.local" \
  -addext "subjectAltName=DNS:myapp.local"
inglab create secret tls myapp-tls --namespace drills \
  --cert="$INGLAB_DIR/drill-tls.crt" --key="$INGLAB_DIR/drill-tls.key" \
  --dry-run=client -o yaml | inglab apply --namespace drills -f -

# Update Ingress with TLS
inglab apply --namespace drills -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: challenge-ingress
spec:
  ingressClassName: contour
  tls:
  - hosts:
    - myapp.local
    secretName: myapp-tls
  rules:
  - host: myapp.local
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
            name: frontend
            port:
              number: 80
EOF

# 5. Verify
inglab describe ingress challenge-ingress --namespace drills

# 6. Cleanup drill resources
inglab delete namespace drills
rm -f -- "${INGLAB_DIR:?run the Setup block first}/drill-tls.key" "$INGLAB_DIR/drill-tls.crt"
```

Expected results: `api` and `frontend` Deployments and Services are created, and `challenge-ingress` is first `created` and then `configured` with TLS after `openssl` writes `$INGLAB_DIR/drill-tls.{key,crt}` and creates `secret/myapp-tls`. `inglab describe ingress challenge-ingress` shows `Ingress Class: contour`, `TLS: myapp-tls terminates myapp.local`, and host `myapp.local` routing `/api` -> `api:80` and `/` -> `frontend:80` (each showing `<pod-ip>:80` once Ready, or `()` before Ready). The final two commands print `namespace "drills" deleted` (removing all drill resources) and delete `drill-tls.key` and `drill-tls.crt` from `$INGLAB_DIR`.

</details>

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes Contour, Envoy, and every exercise object) and the run's private directory, including the generated TLS key and certificate. The function refuses to run unless this session created the cluster and `INGLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `INGLAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by its per-run name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, kubeconfig, TLS files, `docker-id` record, and empty directory. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
inglab_cleanup() {
  local clusters daemon recorded extra
  [[ ${INGLAB_CREATED:-} == true && -n ${INGLAB_CLUSTER:-} && -d ${INGLAB_DIR:-} && -n ${INGLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $INGLAB_DIR =~ ^/tmp/cka-inglab\.[[:alnum:]]{8}$ ||
    $INGLAB_CLUSTER != "cka-inglab-$(printf %s "${INGLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$INGLAB_DIR and $INGLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$INGLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$INGLAB_DOCKER_ID" ]]; then
    echo "The daemon record $INGLAB_DIR/docker-id is missing or differs from INGLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run inglab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$INGLAB_CLUSTER" --kubeconfig "$INGLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $INGLAB_DIR until deletion of $INGLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$INGLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $INGLAB_CLUSTER; run inglab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$INGLAB_DIR/cache" &&
    rm -f -- "$INGLAB_DIR/kubeconfig" "$INGLAB_DIR/kubeconfig.lock" \
      "$INGLAB_DIR/tls.key" "$INGLAB_DIR/tls.crt" \
      "$INGLAB_DIR/drill-tls.key" "$INGLAB_DIR/drill-tls.crt" || return
  if ! extra=$(find "$INGLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
    echo "Cluster is gone, but $INGLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1
  fi
  rm -f -- "$INGLAB_DIR/docker-id" && rmdir -- "$INGLAB_DIR" || { printf '%s\n' "$recorded" > "$INGLAB_DIR/docker-id"; return 1; }
  echo "Removed kind cluster $INGLAB_CLUSTER and $INGLAB_DIR."
  unset INGLAB_CREATED INGLAB_CLUSTER INGLAB_DIR INGLAB_DOCKER_ID INGLAB_ADDR inglab_minor
  unset -f inglab inglab_backend inglab_curl inglab_expect_http inglab_expect_https inglab_must_fail
}
if ! inglab_cleanup; then
  echo "inglab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
  false
fi
```

Expected result: kind prints `Deleting cluster "cka-inglab-..."`, then the final line reads `Removed kind cluster cka-inglab-<suffix> and /tmp/cka-inglab.<suffix>.` Running the Cleanup block a second time in the same session refuses with `This session did not create a lab cluster; nothing removed.` and removes nothing. There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. Deleting the cluster also removes Contour, Envoy, and every object the tasks and drills created, because they exist only inside this run's cluster; the images Docker pulled for the kind node stay in your local image store, which kind does not manage. If Cleanup reports that the run directory holds files this lab did not create, you saved other files there: move them out, leave the `docker-id` file in place, and run the Cleanup block again. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `: "${INGLAB_DIR:?run the Setup block first}"; rm -f "$INGLAB_DIR/kubeconfig" "$INGLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `INGLAB_DIR=...`, `INGLAB_CLUSTER=...` and `INGLAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/cka-inglab.*` shows run directories, and each cluster name is `cka-inglab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `INGLAB_DOCKER_ID=$(<"$INGLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `INGLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster through the run's own kubeconfig, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

## Sources

- [Kubernetes default class selection](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/network/defaultingressclass/admission.go#L101-L155) and [timestamp tie test](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/network/defaultingressclass/admission_test.go#L164-L171)
- [Ingress backend types](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/networking/v1/types.go#L518-L529) and [validation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/networking/validation/validation.go#L506-L518)
- [Contour's hostless default rule](https://github.com/projectcontour/contour/blob/v1.33.8/internal/dag/ingress_processor.go#L365-L388), [wildcard host and resource handling](https://github.com/projectcontour/contour/blob/v1.33.8/internal/dag/ingress_processor.go#L171-L208)
- [Envoy virtual host selection](https://github.com/envoyproxy/envoy/blob/v1.38.9/source/common/router/config_impl.cc#L2024-L2057) and [local 404](https://github.com/envoyproxy/envoy/blob/v1.38.9/source/common/router/router.cc#L510-L515)

- [Ingress | Kubernetes](https://kubernetes.io/docs/concepts/services-networking/ingress/)
- [Ingress Controllers | Kubernetes](https://kubernetes.io/docs/concepts/services-networking/ingress-controllers/)
- [IngressClass | Kubernetes](https://kubernetes.io/docs/concepts/services-networking/ingress/#ingress-class)
- [Ingress path types | Kubernetes](https://kubernetes.io/docs/concepts/services-networking/ingress/#path-types)
- [Ingress TLS | Kubernetes](https://kubernetes.io/docs/concepts/services-networking/ingress/#tls)
- [Ingress v1 API Reference | Kubernetes](https://kubernetes.io/docs/reference/kubernetes-api/networking/ingress-v1/)
- [Kubernetes Deprecation Policy](https://kubernetes.io/docs/reference/using-api/deprecation-policy/)
- [Services, Load Balancing, and Networking | Kubernetes](https://kubernetes.io/docs/concepts/services-networking/)
- [Service | Kubernetes](https://kubernetes.io/docs/concepts/services-networking/service/)
- [EndpointSlices | Kubernetes](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/)
- [Kubernetes Gateway API](https://gateway-api.sigs.k8s.io/)
- [Migrating from Ingress | Kubernetes Gateway API](https://gateway-api.sigs.k8s.io/guides/getting-started/migrating-from-ingress/)
- [HTTP Redirects and Rewrites | Kubernetes Gateway API](https://gateway-api.sigs.k8s.io/guides/http-redirect-rewrite/)
- [Ingress NGINX Retirement: What You Need to Know | Kubernetes Blog](https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/)
- [Ingress NGINX Statement | Kubernetes Blog](https://kubernetes.io/blog/2026/01/29/ingress-nginx-statement/)
- [ingress2gateway | Kubernetes SIGs](https://github.com/kubernetes-sigs/ingress2gateway)
- [Project Contour Compatibility Matrix](https://projectcontour.io/resources/compatibility-matrix/)
- [Getting Started with Contour](https://projectcontour.io/getting-started/)
- [Contour 1.33 Ingress v1 Support](https://projectcontour.io/docs/1.33/config/ingress/) <!-- exam-version-literal: example 1.33 -->
- [Contour 1.33 Annotations Reference](https://projectcontour.io/docs/1.33/config/annotations/) <!-- exam-version-literal: example 1.33 -->
- [Creating a Contour-compatible kind cluster](https://projectcontour.io/docs/1.33/guides/kind/)
- [Kubernetes v1.36 Changelog (`kubectl get ingressclass` default marker)](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) <!-- exam-version-literal: historical 1.36 -->

## Next Module

[Module 3.5: Gateway API](../module-3.5-gateway-api/) - The next generation of Kubernetes ingress, with richer route resources and cleaner platform ownership boundaries.

## Learner check

> If you remember only one debugging sentence, make it this: no address points toward controller or class reconciliation, 404 points toward host and path matching, and 503 points toward matched routes with unavailable backends.
