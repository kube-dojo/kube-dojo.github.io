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
> Updated for Kubernetes 1.37 (exam environment) on 2026-11-28, sources listed in the PR. <!-- exam-version-literal: historical 1.37 -->

> **Complexity**: `[MEDIUM]` - Important for external access, multiple concepts
>
> **Time to Complete**: 45-55 minutes
>
> **Prerequisites**: Module 5.1 (Services), understanding of HTTP and DNS

---

## Learning Outcomes

After completing this module, you will be able to:

- **Create** Ingress resources with host-based and path-based routing rules that connect external HTTP traffic to internal Services.
- **Configure** TLS termination and multiple backend Services in one Ingress while keeping namespace and certificate boundaries correct.
- **Debug** Ingress routing failures by checking controller status, IngressClass binding, backend Service ports, EndpointSlices, and controller logs.
- **Evaluate** when Ingress is the right exposure mechanism compared with LoadBalancer Services, NodePort Services, and Gateway API.

## Why This Module Matters

Hypothetical scenario: your team ships a small product with a web frontend, an API, and an admin interface. Each workload already has a ClusterIP Service, so traffic works inside the cluster, but users outside the cluster need friendly HTTPS URLs such as `app.example.com`, `api.example.com`, and `app.example.com/admin`. You could expose each Service with a separate cloud load balancer, but that choice spreads routing, TLS, and cost across multiple objects that are harder to reason about during an incident.

Ingress gives Kubernetes a standard HTTP routing contract for that situation. The Ingress object describes host names, URL paths, TLS secrets, and backend Services, while an Ingress controller turns that description into real proxy or load balancer configuration. The object by itself does not open a socket, allocate a public IP, or terminate TLS; it is closer to a written routing request that a controller must reconcile.

The CKAD exam usually focuses on the application-owner side of this contract. You are expected to create and inspect Ingress resources, choose `Prefix` or `Exact` path matching, bind to the right backend Service port, and recognize when a missing controller or wrong class explains an empty address. You are not usually asked to design a production edge architecture, but the same mental model helps you avoid exam mistakes and production outages.

`networking.k8s.io/v1` Ingress is generally available and still part of the exam curriculum ("Use Ingress rules to expose applications"), but upstream has stopped developing it. The Kubernetes documentation says it plainly: "The Kubernetes project recommends using Gateway instead of Ingress. The Ingress API has been frozen." The same note adds that "The Kubernetes project has no plans to remove Ingress from Kubernetes" and that the API "is no longer being developed, and will have no further changes or updates made to it." Ingress handles HTTP and HTTPS routing well, yet it will not grow new load-balancing features. Treat this module as the practical CKAD foundation, then compare it with Gateway API when you need richer traffic splitting, cross-namespace attachment, or a more expressive platform contract.

## Ingress as a Routing Contract

Ingress sits one layer above the Service abstraction you learned in Module 5.1. A Service gives Pods a stable virtual address inside the cluster, while an Ingress tells an edge controller how external HTTP requests should reach those Services. The controller might be Traefik, Kong, Cilium, Contour, HAProxy, F5's NGINX Ingress Controller, a cloud provider's controller, or another implementation from the Kubernetes documentation's list of Ingress controllers; whichever it is, it understands Ingress resources and owns the external entry point.

The most important separation is between desired state and implementation. The Ingress resource is stored in the Kubernetes API server, but it does not proxy traffic by itself. The Kubernetes documentation states the rule directly: "You must have an Ingress controller to satisfy an Ingress. Only creating an Ingress resource has no effect." A controller watches Ingress resources, watches the related Services and their endpoints, and updates its own runtime configuration whenever the desired state changes. Without that controller, the YAML can be perfectly valid and still route no traffic.

This is the same control-loop pattern you have seen with Deployments. A Deployment does not launch containers directly; it describes a desired rollout, and controllers create ReplicaSets and Pods. Ingress follows that pattern at the network edge: you write the rule, the controller reconciles the rule, and the controller's load balancer or proxy handles the packets.

The hotel reception analogy is useful if you keep the roles precise. Guests arrive at one entrance, ask for a restaurant, spa, or room, and the receptionist routes them to the correct place. In Kubernetes terms, the entrance is the controller's external address, the request host and path are what the guest asks for, and the destination room is a backend Service that already knows how to reach healthy Pods.

Pause and predict: if you apply an Ingress with valid YAML and `kubectl get ingress` keeps showing an empty `ADDRESS`, what part of the system would you inspect before changing the routing rules? The fastest answer is usually the controller and class binding, not the Service selector, because no address means the edge implementation has not claimed or published the route yet.

```bash
# Which IngressClasses exist, and which controller implements each one?
kubectl get ingressclass
# Then look for that controller's Pods (namespace and labels depend on the controller)
kubectl get pods -A | grep -i -E 'ingress|traefik'
```

`kubectl get ingressclass` is the controller-neutral starting point: its `CONTROLLER` column names the implementation behind each class, for example `traefik.io/ingress-controller` for Traefik. Pod namespaces and labels are controller-specific, so the `grep` is only a discovery aid. Many older labs and tutorials use an `ingress-nginx` namespace; that controller is now retired (see [the Ingress NGINX retirement](#the-ingress-nginx-retirement) below), and a current cluster may run Traefik, Cilium, Kong, Contour, or a managed cloud controller in a different namespace. For exam work, first discover what exists, then adapt the class name and controller log command to the environment you are given.

An Ingress resource needs the usual Kubernetes object envelope plus a `spec` that contains rules. Each rule can match a host, then one or more HTTP paths, and each path points to a backend Service by name and port. The backend Service must live in the same namespace as the Ingress unless the API explicitly says otherwise, and the standard Service backend shown here is the normal CKAD shape.

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: my-ingress
spec:
  rules:
  - host: myapp.example.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: my-service
            port:
              number: 80
```

Read the backend section as a pointer into an existing Service, not directly into a Pod. That detail matters when debugging because a working Ingress can still return a controller-generated 503 if the Service has no ready endpoints. The controller uses the Service to resolve the backend port, and it reads the Service's EndpointSlices to discover which Pod addresses can receive traffic. With this module's lab controller at its default settings, Traefik then sends each request straight from the controller to one of those Pod addresses. Names, ports, and readiness must agree at every step, or the controller has nowhere to send the request. EndpointSlices carry a `kubernetes.io/service-name` label, so `kubectl get endpointslices -l kubernetes.io/service-name=my-service` lists the slices and addresses behind one Service. That table does not show endpoint conditions. `kubectl describe endpointslices -l kubernetes.io/service-name=my-service` prints only each endpoint's `Ready:` condition, and an unset `ready` counts as true but is printed as `<unset>`. The full object, `kubectl get endpointslices -l kubernetes.io/service-name=my-service -o yaml`, shows all three conditions, `ready`, `serving`, and `terminating`; read them together whenever you diagnose a backend. The EndpointSlice documentation calls `ready` "essentially a shortcut for checking "`serving` and not `terminating`"", but `ready` is always true for a Service that sets `publishNotReadyAddresses: true`, and each controller applies the conditions in its own way. This lab's Traefik sends new requests only to endpoints that are `serving` and not `terminating`, treating an unset `serving` as true and an unset `terminating` as false, and it answers 503 when no such endpoint is left, for example while the only backend Pod is being replaced. The older `v1` Endpoints API still exists, but its reference page says "This API is deprecated in v1.33+. Use discoveryv1.EndpointSlice", so build the EndpointSlice habit instead of `kubectl get endpoints`. <!-- exam-version-literal: historical 1.33 -->

The resource also has an important defaulting story. Some clusters define a default IngressClass, which lets an Ingress omit `spec.ingressClassName`; other clusters require you to name the class explicitly. For portable manifests and exam clarity, prefer an explicit class when the environment exposes one, and use `kubectl get ingressclass` before assuming the controller name.

The following diagram is the original module's request-flow picture, with the same protected asset preserved for orientation. It is intentionally static rather than a sequence diagram because the key idea is component placement: the controller owns the external address, the Ingress stores rules, and Services remain the bridge to Pods.

```
┌─────────────────────────────────────────────────────────────┐
│                    Ingress Flow                              │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Internet                                                   │
│     │                                                       │
│     ▼                                                       │
│  ┌─────────────────────────────────────┐                   │
│  │     Ingress Controller              │                   │
│  │     (traefik, kong, cilium, etc.)   │                   │
│  │                                      │                   │
│  │  Reads Ingress rules                │                   │
│  │  Routes based on host/path          │                   │
│  └─────────────────────────────────────┘                   │
│     │                                                       │
│     │ api.example.com/users                                │
│     │                                                       │
│     ▼                                                       │
│  ┌─────────────────────────────────────┐                   │
│  │         Ingress Resource            │                   │
│  │                                      │                   │
│  │  rules:                             │                   │
│  │  - host: api.example.com            │                   │
│  │    paths:                           │                   │
│  │    - /users → user-svc:80           │                   │
│  │    - /orders → order-svc:80         │                   │
│  │  - host: web.example.com            │                   │
│  │    paths:                           │                   │
│  │    - / → frontend-svc:80            │                   │
│  └─────────────────────────────────────┘                   │
│     │                                                       │
│     ▼                                                       │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐                 │
│  │ user-svc │  │order-svc │  │frontend  │                 │
│  │   :80    │  │   :80    │  │svc :80   │                 │
│  └──────────┘  └──────────┘  └──────────┘                 │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

The practical implication is that Ingress debugging begins with ownership. If no controller claims the Ingress, there is no edge configuration to inspect. If a controller claims it but returns an error, the next question is whether the rule matches the request host and path. If the rule matches but the controller cannot reach a backend, the Service and its EndpointSlices become the next layer of evidence.

## Path Matching and Routing Rules

Ingress routing is built from two visible parts of an HTTP request: the `Host` header and the URL path. The host decides which virtual site the request is trying to reach, and the path decides which part of that site should handle the request. This makes Ingress a good fit for many application layouts, such as `api.example.com` for API traffic and `example.com/docs` for documentation traffic.

The first path type you should reach for is `Prefix`. Kubernetes defines this as element-wise prefix matching on path segments, so `/api` matches `/api`, `/api/`, and `/api/users`, but it does not mean arbitrary substring matching. That distinction prevents a route for `/api` from unexpectedly matching a path such as `/apix` when the controller follows the Kubernetes semantics correctly.

```yaml
pathType: Prefix
path: /api
# Matches: /api, /api/, /api/users, /api/users/123
```

`Exact` is stricter and useful when one URL should mean one backend with no child paths. A route for `/api` with `Exact` does not match `/api/` or `/api/users`, so it is rarely the right choice for a whole API surface. It is useful for a health page, a callback endpoint, or an intentionally narrow route that should not swallow adjacent traffic.

```yaml
pathType: Exact
path: /api
# Matches: /api only
# Does NOT match: /api/, /api/users
```

`ImplementationSpecific` delegates path interpretation to the IngressClass implementation. That can be attractive when you depend on a controller-specific feature, but it weakens portability because another controller may interpret the same path differently. In CKAD practice, prefer `Prefix` or `Exact` unless the task explicitly asks for controller-specific behavior.

When multiple paths match, Kubernetes path precedence favors the longest matching path before considering path type. That means `/api/v2` is a more specific match than `/api` for a request such as `/api/v2/users`. Before running this, what output do you expect if an Ingress contains both rules and you curl `/api/v2/users` with the correct host header? The answer should be the backend behind the longer matching path, assuming the controller implements the standard precedence rules.

Host-based routing is the cleanest design when different DNS names represent different applications or security boundaries. It keeps URL paths simple, lets TLS certificates map naturally to hostnames, and reduces the chance that one application accidentally depends on another application's path prefix. The tradeoff is that DNS and certificates become part of every environment you test.

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: host-routing
spec:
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

Path-based routing is useful when one hostname represents a product but different Services own different URL prefixes. It is common for small systems, documentation portals, and internal tools, but it can become fragile if applications assume they are mounted at `/`. When an application generates absolute links, redirects, cookies, or OpenAPI paths, you must verify that it behaves correctly behind the chosen prefix.

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: path-routing
spec:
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

Stop and think: an Ingress has two path rules, `/api` with `pathType: Prefix` and `/api/v2` with `pathType: Prefix`. A request comes in for `/api/v2/users`. Which backend receives the traffic, and what single command would you run afterward to confirm the controller's rendered backend list?

A default backend is the catch-all path for requests that do not match any host or path rule. Some controllers configure a global default backend outside your Ingress object, while Kubernetes also allows an Ingress-level `spec.defaultBackend`. In application modules, use it deliberately for a known fallback Service, not as a way to hide ambiguous routes.

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: with-default
spec:
  defaultBackend:
    service:
      name: default-service
      port:
        number: 80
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
```

The risk with catch-all routing is observability. If a wrong hostname or misspelled path silently lands on a default page, users may report confusing behavior instead of a clear error. For exam tasks, a default backend is straightforward; for production design, pair it with logging, a distinctive response body, and monitoring that separates expected fallback traffic from broken route traffic.

The backend Service port in every route must match the Service's exposed port, not necessarily the Pod container port. If your Service exposes `port: 80` and maps to `targetPort: 8080`, the Ingress backend should usually reference Service port `80`. Many 503 investigations start with someone checking the Pod container port and missing that the Ingress talks to the Service abstraction.

Another routing detail appears when multiple Ingress objects describe the same host. Controllers commonly merge compatible rules, but conflicts are implementation-specific and can be hard to notice from one manifest alone. If two teams both create paths under `example.com`, the route that works in development may collide in a shared cluster. During troubleshooting, inspect all Ingress objects in the namespace, and use `kubectl get ingress -A` when cluster policy allows cross-namespace visibility.

Wildcard hosts deserve the same caution. Kubernetes supports wildcard hostnames in a limited form, but a wildcard certificate, wildcard DNS record, and wildcard Ingress rule are three different pieces of state. They must agree before traffic behaves cleanly. A wildcard route can be useful for preview environments, yet it can also make accidental hostnames look valid, so pair it with explicit ownership and clear cleanup rules.

Path rewrites are where many simple designs become controller-specific. A backend mounted at `/` may not understand that users reached it through `/api`, so teams add a rewrite annotation to strip the prefix. That can be correct, but it changes what the application sees compared with what the client requested. When debugging login redirects, generated links, or OpenAPI docs, ask whether the backend receives the original path or a rewritten path.

## TLS Termination and HTTPS Boundaries

TLS in a standard Ingress usually means termination at the controller. The client connects to the controller over HTTPS, the controller presents a certificate from a Kubernetes Secret, and the controller then forwards the request to the backend Service using the protocol configured by that controller. The Kubernetes Ingress API models the TLS host and Secret reference, but controller-specific annotations may be needed for advanced backend TLS behavior.

The Secret type for certificate material is `kubernetes.io/tls`, and `kubectl create secret tls` creates that shape from a certificate and private key. The Secret must be in the same namespace as the Ingress that references it. That namespace boundary is a common exam and production failure because the Ingress spec only names `secretName`; it does not include a namespace field for the TLS Secret.

```bash
# Create TLS secret from cert and key
kubectl create secret tls my-tls-secret \
  --cert=path/to/tls.crt \
  --key=path/to/tls.key
```

The Ingress `tls` list maps hostnames to Secret names. The hostname in the TLS block should align with the hostname in the rule and with the certificate's Subject Alternative Name. If the Secret contains a valid certificate for a different host, the controller may still load it, but browsers will reject the connection because certificate identity is checked by the client.

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: tls-ingress
spec:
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

Modern controllers usually support SNI, which lets multiple HTTPS hostnames share the same external address while presenting the certificate that matches each requested host. That is one reason a single Ingress controller can front many applications without one load balancer per Service. SNI does not remove the need for correct DNS, Secret placement, and certificate hostnames; it only lets the controller choose among certificates during the TLS handshake.

For CKAD troubleshooting, separate TLS problems from routing problems. A certificate warning before any application response points toward the Secret, certificate name, or TLS host configuration. A clean certificate followed by a 404 or 503 means TLS succeeded and you should inspect host rules, path rules, Services, and EndpointSlices. This ordering keeps you from changing YAML that the request never reached.

There is also a security boundary to remember. If the controller terminates TLS and forwards plain HTTP to the Service, traffic inside the cluster is not encrypted by that Ingress setting alone. Some platforms accept that because the cluster network is trusted; others require controller-specific backend TLS, mTLS, a service mesh, or Gateway API features. Ingress gives you the edge termination contract, not a complete end-to-end encryption design.

Certificate rotation is another place where the Ingress API is deliberately small. The Ingress references a Secret name, and the controller watches that Secret, but the API does not say who obtains, renews, or audits the certificate. Some clusters use cert-manager, some use external automation, and some rely on a platform team. As an application author, you should verify the Secret name, namespace, and hostnames without assuming that the renewal system is part of Ingress itself.

For local testing, remember that HTTPS validates names, not just IP addresses. If you curl the controller IP directly, the certificate for `secure.example.com` will not match that IP unless it was issued with a matching IP subject alternative name. A better test sends the correct host header or configures local name resolution so the client asks for the same hostname that appears in the Ingress rule and certificate.

## IngressClass and Controller-Specific Behavior

IngressClass answers a simple but important question: which controller is responsible for this Ingress? A cluster can run more than one controller, such as an internal-only controller and an internet-facing controller. If your Ingress does not name a class and no default class exists, the controller may ignore it, leaving the object present in the API with no useful external address.

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: my-ingress
spec:
  ingressClassName: traefik    # Which IngressClass (and so which controller)
  rules:
  - host: example.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: my-service
            port:
              number: 80
```

The older `kubernetes.io/ingress.class` annotation is still visible in old examples, but `spec.ingressClassName` is the Kubernetes field to use in current manifests; the Ingress documentation files the annotation under "Deprecated annotation". A default class can be marked on the IngressClass object by the platform team with the `ingressclass.kubernetes.io/is-default-class: "true"` annotation, but application authors should not assume that default exists. On an unfamiliar cluster, list the available classes before deciding whether to set the field.

```bash
# List available IngressClasses (the default one is marked "(default)")
kubectl get ingressclass
```

Since Kubernetes 1.36, `kubectl get ingressclass` prints a `(default)` marker after the name of the default class, so the `NAME` column might read `traefik (default)`. The marker is display only: the class is still named `traefik`, and that bare name is what goes into `spec.ingressClassName`. Be careful when more than one class is marked as default. The Ingress concept page says the admission controller then rejects new Ingresses without an `ingressClassName`, but the Kubernetes 1.37 `DefaultIngressClass` admission plugin instead assigns the newest default class (ties broken by name) and logs that it chose "the newest". Installing a second controller whose chart marks its class as default can therefore silently change which controller owns every new class-less Ingress, which is one more reason to set the field explicitly. <!-- exam-version-literal: historical 1.36 --> <!-- exam-version-literal: example 1.37 -->

Annotations are still common because Ingress is intentionally small. Rewrites, redirect behavior, request body limits, upstream protocol choices, and timeout settings are often controller-specific, so the standard API leaves them to controller documentation. This flexibility is useful, but it means annotations are not portable contracts across controllers.

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: annotated-ingress
  annotations:
    nginx.ingress.kubernetes.io/rewrite-target: /
    nginx.ingress.kubernetes.io/ssl-redirect: "true"
spec:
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
```

The annotations in that preserved example use the `nginx.ingress.kubernetes.io/` prefix of the retired Ingress NGINX controller, so read them as controller-specific examples rather than universal Kubernetes settings. You will still meet them in older manifests and tutorials. A Traefik, Kong, Cilium, or cloud-controller deployment may use different annotations or custom resources for the same intent. When a copied annotation appears to do nothing, first confirm that the running controller supports that exact key.

Ingress NGINX annotations covered URL rewriting, HTTPS redirect behavior, and maximum request body size, among much else. The concept transfers across controllers even when the syntax changes: you are asking the edge implementation to alter request handling beyond the standard host, path, backend, and TLS fields. That boundary helps you decide whether a problem belongs in portable Kubernetes YAML or in controller documentation.

### The Ingress NGINX retirement

Ingress NGINX (`kubernetes/ingress-nginx`) was a community Ingress controller, "developed early in the history of the Kubernetes project as an example implementation of the API", and many older tutorials, including earlier versions of this lab, installed it. Kubernetes SIG Network and the Security Response Committee retired it. The Kubernetes v1.36 release post records the date: they "have retired Ingress NGINX on March 24, 2026. Since that date, there have been no further releases, no bugfixes, and no updates to resolve any security vulnerabilities discovered." Existing installations keep running and its Helm charts and images stay downloadable, which is exactly why the Steering and Security Response Committees warned that "choosing to remain with Ingress NGINX after its retirement leaves you and your users vulnerable to attack." <!-- exam-version-literal: example 1.36 -->

Three practical consequences matter to an application developer:

- **Do not install Ingress NGINX for new work.** The retirement announcement recommends that users "begin migration to Gateway API or another Ingress controller immediately"; alternative Ingress controllers are listed in the Kubernetes documentation. This module's lab uses Traefik, one of the listed controllers, purely as a worked example, not as an endorsement.
- **Find out whether you depend on it.** The retirement announcement gives the check: `kubectl get pods --all-namespaces --selector app.kubernetes.io/name=ingress-nginx` (run with cluster administrator permissions).
- **Do not confuse it with F5's NGINX Ingress Controller.** A Kubernetes blog post on migration states that "Ingress-NGINX and NGINX Ingress are two separate Ingress controllers" and that they both "use NGINX as the dataplane, but are otherwise unrelated." The retirement concerns the community `kubernetes/ingress-nginx` project, not F5's product.

Migrating is not a class-name swap. The Steering and Security Response Committees' statement says "None of the available alternatives are direct drop-in replacements", and the same migration post warns that "Ingress-NGINX is full of surprising defaults and side effects" that a straight translation can miss. For the move to Gateway API, SIG Network publishes `ingress2gateway`, which "translates Ingress resources/manifests along with implementation-specific annotations to Gateway API while warning you about untranslatable configuration".

Ingress status is also controller-owned. The `status.loadBalancer.ingress` field is not something you normally set in the manifest, because the controller updates it after publishing an address or hostname. If status never changes, the controller may be absent, watching a different class, blocked by permissions, or unable to provision its external dependency. That is different from an application-level failure where the address exists but the backend returns an error.

Default IngressClass behavior is convenient but can hide platform changes. If a cluster admin changes which class is default, new Ingresses without `ingressClassName` may start landing on a different controller while older objects keep their previous status. Explicit class names are slightly more verbose, yet they make reviews and incident timelines clearer because the intended controller is written into the application manifest.

The quick reference below preserves the original module's command inventory with the runnable shorthand corrected. Use it as a diagnostic sequence, not as a random command list. Start by confirming the Ingress object, then inspect its rendered rules and events, then check the address, class, and controller logs if the route is not behaving as expected.

```bash
# Create Ingress imperatively (limited)
kubectl create ingress my-ingress --class=traefik \
  --rule="host.example.com/path=service:port"

# View Ingress
kubectl get ingress
kubectl describe ingress NAME

# Get Ingress address (ip and/or hostname — kind/minikube often use hostname)
kubectl get ingress NAME -o jsonpath='{.status.loadBalancer.ingress[0].ip}{"\n"}{.status.loadBalancer.ingress[0].hostname}'

# Check IngressClass
kubectl get ingressclass

# List the EndpointSlices and addresses behind a Service (no readiness column)
kubectl get endpointslices -l kubernetes.io/service-name=SERVICE

# Each endpoint's Ready condition only
kubectl describe endpointslices -l kubernetes.io/service-name=SERVICE

# All endpoint conditions (ready, serving, terminating): use this to diagnose a backend
kubectl get endpointslices -l kubernetes.io/service-name=SERVICE -o yaml

# View controller logs (Traefik installed by the lab's Helm chart; other controllers differ)
kubectl logs -n traefik -l app.kubernetes.io/name=traefik
```

Imperative creation is handy during exam drills, but declarative YAML is better for anything you intend to review or reuse. The imperative command cannot express every controller-specific annotation, TLS layout, or multi-rule design comfortably. Use `kubectl create ingress` when speed matters and the task is simple; switch to a manifest when clarity, reviewability, or repeatability matters more.

## Debugging the Request Path

A reliable Ingress debugging routine follows the same direction as a request. Confirm the client reaches the controller address, confirm the controller has accepted the Ingress, confirm the host and path match the expected rule, confirm the backend Service name and port exist, and finally confirm the Service has ready endpoints. Jumping directly to Pod logs can waste time when the route never selected those Pods.

The `kubectl describe ingress` output is often the best first artifact because it combines rules, backends, address information, annotations, class, and events. If the backend section shows the Service but no endpoint addresses, the controller has enough information to find the Service but not enough healthy targets to proxy. That usually points at a Service selector mismatch, readiness probe failure, or wrong `targetPort`.

When the symptom is an empty address, ask ownership questions first. Is there a controller running? Does the Ingress name the right `ingressClassName`? Does the cluster define a default IngressClass? Does the controller have permission to update Ingress status? These questions belong before path matching because a rule that has not been claimed cannot route any request.

When the symptom is a 404 from the controller, the controller is probably reachable but did not match the request to the intended rule. Check the request's `Host` header, the DNS name or local `/etc/hosts` mapping, the path prefix, and whether another Ingress owns a more specific rule. A backend application 404 is different; it proves the request reached a Pod, so inspect application routing rather than Ingress matching.

When the symptom is a 503 from the controller, the rule usually matched but the backend is unavailable. Inspect the Service, its EndpointSlices, and Pod readiness. Read `ready`, `serving`, and `terminating` together in `kubectl get endpointslices -l kubernetes.io/service-name=<service> -o yaml`. This lab's Traefik answers 503 when no endpoint is both `serving` and not `terminating`, which includes an endpoint that is still `serving` while its Pod is being replaced. The Ingress does not make an unready Pod healthy, and it does not bypass the Service selector. A Service with zero endpoints is a broken bridge between the route and the workload.

Testing tools can accidentally change the problem you are trying to observe. A browser follows redirects, caches HSTS decisions, and may reuse connections, while curl can send an exact host header and path. When diagnosing a route, write down the host, path, scheme, and expected backend before testing. That small discipline turns "Ingress is broken" into a falsifiable statement about one request shape.

DNS is outside the Ingress object but inside the user experience. The Ingress may publish an address correctly while `app.example.com` still points somewhere else or has not propagated. In a lab, you may simulate DNS with a local hosts file or a curl resolve option. In production, include DNS records and certificate issuance in the rollout checklist because users do not interact with Kubernetes object status directly.

Exercise scenario: you create `api.example.com` routing to `api-service:80`, the certificate is valid, and the controller log shows upstream connection errors. In that situation, changing the TLS Secret is low-value because TLS already succeeded. The better path is to inspect `api-service`, verify its selector, confirm ready Pods, and compare Service `port` with Pod `targetPort`.

Controller logs are still valuable, but read them after you know which controller owns the Ingress. The quick reference uses the `app.kubernetes.io/name=traefik` label because this module's lab installs Traefik, yet another cluster might run Cilium, Kong, Contour, HAProxy, or a cloud provider controller, each with its own namespace and labels. Older material often shows an `ingress-nginx` label, which belongs to the retired controller. The `CONTROLLER` column of `kubectl get ingressclass` tells you which implementation should be reconciling your object, and `kubectl get pods -A` then shows you where its Pods run.

Your mental model should also include propagation delay. Applying an Ingress updates the API server immediately, but external load balancer allocation, DNS updates, certificate reloads, and controller reconciliation may take longer. During an exam this delay is usually short; in real clusters it can vary by cloud provider and controller. Re-run focused inspection commands before making unrelated edits.

Events often reveal the first useful controller complaint. A rejected backend, missing Secret, invalid annotation value, or class mismatch may appear in `kubectl describe ingress` before it is obvious from the rendered route. Events are not a durable log store, so use them as fast local evidence, then move to controller logs if you need a longer history. This keeps the investigation grounded in the object that is failing.

## Worked Example: Combining Hosts, Paths, TLS, and Backends

Suppose you need one external entry point for a small application with a frontend and API. Host-based routing would give the API its own DNS name, while path-based routing could put it under the same hostname. The design choice depends on client expectations, certificate ownership, and whether the applications are written to live under a path prefix.

For an exam task, the simplest valid answer is often a single Ingress with two Services and either two host rules or two path rules. You do not need a separate Ingress for every backend unless the task asks for separate ownership, different annotations, or different TLS behavior. Fewer objects can be easier to inspect, but one giant shared Ingress can become a coordination problem in larger teams.

If the API must be reachable as `api.local` and the web UI as `web.local`, host rules keep each backend isolated. If both must share `myapp.local`, path rules such as `/frontend` and `/backend` work, but only if the applications tolerate those prefixes. This is why the hands-on exercise asks you to practice both shapes rather than memorizing only one.

Which approach would you choose here and why: a single hostname with `/api`, or separate `api.example.com` and `web.example.com` names? A strong answer mentions more than YAML length. It should consider browser behavior, cookies, certificates, client bookmarks, path rewriting needs, and how easily an on-call engineer can see which Service should receive a request.

The default backend variant adds a fallback for unmatched traffic. That can be useful for a friendly landing page or an internal diagnostic response, but it also hides mistakes if every typo returns something that looks valid. In a learning lab, it demonstrates API shape; in production, it deserves logging and a very intentional response.

TLS then adds a Secret reference and a hostname identity check. If you test with a self-signed certificate, expect browser trust warnings unless you trust the certificate locally, but still verify that the Ingress loads the Secret and the rule points at the intended Service. The controller status, events, and logs tell you whether it accepted the certificate material.

Now add ownership to the worked example. If the frontend and API are owned by the same team, one Ingress may be a reasonable unit of change because one review can cover the shared host and certificate. If separate teams own them, separate Ingress resources or Gateway API route ownership may reduce coordination risk. The Kubernetes API lets you represent both choices, so choose the shape that matches operational responsibility.

Rollback planning is part of the route design. A host-based split can often roll back by changing DNS or route ownership, while a path-based split may require removing only one path rule. If the Ingress also contains unrelated paths, a rushed rollback can accidentally disturb healthy traffic. Keep manifests small enough that a human can identify the affected host and path under pressure.

The rest of the module turns that reasoning into repeatable decisions, then asks you to build the same patterns in a cluster. Keep the request path in your head while you work: external client, controller address, host and path rule, Service port, endpoints, and ready Pods. That sequence is the shortest route from a symptom to the broken layer.

## Patterns & Anti-Patterns

Patterns and anti-patterns for Ingress are mostly about ownership boundaries. A good Ingress design makes it obvious who owns a hostname, which Service receives a path, where TLS material lives, and which controller-specific behavior is required. A weak design spreads those answers across annotations, implicit defaults, copied snippets, and Services whose selectors nobody checked.

| Pattern | When to Use It | Why It Works |
|---------|----------------|--------------|
| Explicit `ingressClassName` | The cluster has more than one controller, or you are not sure whether a default class exists. | It makes controller ownership visible and prevents a valid Ingress from being ignored by every controller. |
| Host-based routing for separate products | Different teams, clients, cookies, certificates, or security policies belong to different applications. | Hostnames make ownership and TLS identity clear, and they avoid path-prefix surprises inside applications. |
| Path-based routing for one cohesive site | One product naturally shares a hostname, and applications can run correctly under their assigned prefixes. | It keeps DNS and certificates simple while still separating backend Services behind one entry point. |
| Controller annotations kept close to the route | A route needs rewrites, redirects, body-size changes, or timeouts that are specific to one controller. | The manifest documents the non-portable behavior beside the route that depends on it. |

An explicit class is the most important operational pattern because it prevents silent ambiguity. In a cluster with internal and external controllers, omitting the class can expose an application on the wrong edge or leave it unclaimed. Even when a default class exists, naming the class in learning manifests makes your intent easier to review.

Host-based routing is a strong default when applications are independently owned. It maps cleanly to DNS, certificates, browser origins, and access policies. The cost is extra DNS and certificate work, but that work often buys clearer troubleshooting because the hostname itself tells you which route should match.

Path-based routing works best when applications are designed for it. If the backend assumes it runs at `/`, a prefix such as `/api` may require rewrites or application configuration. That is not a Kubernetes failure; it is a mismatch between application URL assumptions and edge routing design.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Installing no controller and only applying Ingress YAML | The API object exists, but no proxy watches it or publishes an address. | Confirm the controller and class before treating the route as live. |
| Copying controller annotations across implementations | The new controller ignores keys or interprets them differently. | Read the running controller's documentation and keep portable fields separate from implementation-specific settings. |
| Pointing Ingress at a Pod port instead of a Service port | The backend appears correct to humans but fails because the Service exposes a different port. | Inspect the Service and reference `service.spec.ports[].port` from the Ingress backend. |
| Using a broad default backend to hide all unmatched traffic | Typos and wrong host headers return plausible pages instead of clear failures. | Use explicit host rules and make fallback responses distinctive and observable. |

The recurring theme is not "use fewer annotations" or "always prefer one routing style." The stronger rule is to make every non-obvious behavior inspectable from Kubernetes objects and controller documentation. If another engineer can run `kubectl describe ingress`, inspect the Service, and predict the request path, the design is probably maintainable.

## Decision Framework

Start the exposure decision with the protocol. If the workload needs raw TCP or UDP, standard Ingress is the wrong first abstraction because it is defined for HTTP and HTTPS routing. If the workload is HTTP, ask whether the route needs simple host/path rules or richer traffic policy such as weighted splits, cross-namespace references, or advanced listener ownership. Simple rules fit Ingress; richer platform contracts often point toward Gateway API.

| Need | Prefer | Reason |
|------|--------|--------|
| One internal-only stable address | ClusterIP Service | The traffic stays inside the cluster and does not need edge routing. |
| One external address directly tied to one Service | LoadBalancer Service | The cloud or platform load balancer can front the Service without host/path routing. |
| Many HTTP routes sharing one entry point | Ingress | Host and path rules consolidate routing through a controller. |
| Rich traffic policy or platform/team separation | Gateway API | Gateway and HTTPRoute separate infrastructure ownership from route ownership more explicitly. |
| Quick local or exam exposure without DNS | NodePort or port-forward | Useful for temporary access, but usually not the clean production edge. |

Use this mental flow when choosing an Ingress shape. First, confirm the traffic is HTTP or HTTPS. Second, identify whether hostnames or paths are the natural user-facing contract. Third, decide whether one controller class is sufficient or whether internal and external traffic need separate classes. Fourth, add TLS only after the hostnames are stable enough to match certificate identities.

The decision between host-based and path-based routing is not only stylistic. Host-based routing gives each application its own browser origin, which affects cookies, CORS, and certificate planning. Path-based routing creates one origin, which can simplify clients but may force prefix-aware applications or rewrite annotations. The right choice follows client behavior and application assumptions, not just YAML compactness.

The decision between Ingress and LoadBalancer Service depends on how much HTTP intelligence you need at the edge. A LoadBalancer Service is straightforward for one externally reachable Service, but it usually does not express multiple hostnames and paths in one Kubernetes object. Ingress adds that HTTP routing layer, but it also depends on a controller and controller-specific operations.

The decision between Ingress and Gateway API is about future shape. Ingress remains useful for CKAD tasks and many straightforward applications, and it is not going away, but it is frozen: "The Kubernetes project recommends using Gateway instead of Ingress." Ingress will receive no new features, while the Ingress NGINX retirement announcement calls Gateway API "the modern replacement for Ingress". When you need listeners, route attachment rules, traffic splitting, or clearer platform ownership, or when you are planning a new platform, evaluate Gateway API instead of forcing everything through annotations.

For the exam, optimize for a working standard Ingress manifest with correct `apiVersion`, backend Service names, Service ports, `pathType`, and class. For real systems, optimize for a route that another engineer can audit under pressure. Those goals overlap, but production adds certificate lifecycle, DNS ownership, logging, controller upgrades, and platform policy to the basic YAML.

There is one more practical decision: whether the application team or platform team owns the controller. Application teams usually own Ingress objects because they know hostnames, paths, and backend Services. Platform teams usually own controller installation, external load balancers, default classes, and shared annotations policy. Blurring that boundary can create incidents where the application manifest is correct but the controller cannot provision infrastructure.

Use labels and naming conventions to make that boundary searchable. A route named `api` in a namespace named `prod` tells you less than `orders-api-public` with labels that identify the owning app and exposure tier. Naming is not a substitute for correct YAML, but it shortens the first minute of an incident. Ingress objects are few enough that clear names pay back quickly.

## Did You Know?

- **Ingress is configuration, not a Service.** The resource is stored in the Kubernetes API, but the actual routing is done by controller Pods or managed load balancer integrations that watch it.
- **Ingress entered general availability in Kubernetes 1.19.** The older beta API was removed from served APIs in Kubernetes 1.22, which is why current manifests use `networking.k8s.io/v1`. <!-- exam-version-literal: historical 1.19 1.22 -->
- **The `kubernetes.io/ingress.class` annotation is legacy.** Current manifests should use `spec.ingressClassName`, while platforms can mark a default IngressClass when they want omitted class names to be assigned automatically. Since Kubernetes 1.36, `kubectl get ingressclass` shows that default with a `(default)` marker beside its name. <!-- exam-version-literal: historical 1.36 -->
- **Standard Ingress only models HTTP and HTTPS routing, and the API is frozen.** For raw TCP or UDP exposure, use a Service type or a controller-specific feature. Upstream has frozen the Ingress API and recommends Gateway API for new work, while keeping Ingress generally available with no plans to remove it.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| No Ingress controller installed | Learners assume the API object itself proxies traffic, so `kubectl apply` feels like enough. | Confirm a controller is running and that it owns the class used by the Ingress. |
| Installing the retired Ingress NGINX controller for new work | Older tutorials and copied lab scripts still install `ingress-nginx`. | It has had no releases or security fixes since its retirement on 2026-03-24; choose a maintained controller or Gateway API. |
| Wrong or missing `ingressClassName` | The cluster has multiple controllers or no default class, so the resource is valid but unclaimed. | Run `kubectl get ingressclass`, then set `spec.ingressClassName` to the intended class. |
| Wrong `pathType` | `Exact` and `Prefix` behave differently, especially for nested application paths. | Use `Prefix` for path trees and `Exact` only for one precise URL path. |
| Service name or port mismatch | The Ingress backend points at a Service port that does not exist or is not the exposed Service port. | Describe the Service and reference `service.spec.ports[].port` in the Ingress backend. |
| Service has no ready endpoints | The route matches, but the controller has nowhere healthy to send traffic. | Read `ready`, `serving`, and `terminating` together in `kubectl get endpointslices -l kubernetes.io/service-name=<service> -o yaml`, then check Pod readiness, labels, and the Service selector. |
| TLS Secret in the wrong namespace | The Ingress can only reference a Secret by name in its own namespace. | Create or copy the `kubernetes.io/tls` Secret into the same namespace as the Ingress. |
| Copying unsupported annotations | Controller-specific snippets are pasted into a cluster running a different controller. | Verify the running controller and use only annotations documented for that implementation. |

## Quiz

1. **Your Ingress manifest applies successfully, but `kubectl get ingress` shows an empty `ADDRESS` after several reconciliation loops. Other Services in the namespace are healthy. What should you check first, and why?**
   <details>
   <summary>Answer</summary>

   Start with controller ownership rather than backend Pods. An empty address usually means no controller has claimed or published the Ingress, so check whether an Ingress controller is running and whether the resource has the correct `ingressClassName`. Then run `kubectl get ingressclass` and compare the class names with your manifest; remember that a `(default)` marker in the `NAME` column is display only and is not part of the class name. Also check whether the controller's own Service has an external address yet, because some controllers, Traefik's Helm chart among them by default, copy that Service's address into the Ingress status. Service endpoints matter later, but they do not explain why the edge address was never assigned.

   </details>

2. **Users reach `https://secure.example.com`, but the browser warns that the certificate is not valid for the site. The Ingress rule and TLS block both mention `secure.example.com`. What are two likely causes?**
   <details>
   <summary>Answer</summary>

   First, the Secret may contain a certificate whose Subject Alternative Name does not include `secure.example.com`; the Ingress field does not rewrite certificate identity. Second, the controller may be loading a different Secret because the named Secret is absent or invalid in the Ingress namespace. Verify the Secret exists beside the Ingress, then inspect the certificate names. Backend Service health is not the first suspect because the warning happens during TLS identity validation.

   </details>

3. **A request to `example.com/api/v2/users` is routed to the legacy API even though a newer `/api/v2` backend exists in the same Ingress. What details would you inspect?**
   <details>
   <summary>Answer</summary>

   Confirm that the newer rule actually uses `path: /api/v2` with `pathType: Prefix` and that the controller rendered it for the same host. Kubernetes path precedence should favor the longest matching prefix, so a correct `/api/v2` rule should beat `/api`. If the rule is missing, assigned to another host, or ignored because of controller-specific behavior, the broader `/api` route can win. Also check whether another Ingress for the same host contributes overlapping paths.

   </details>

4. **An Ingress returns a controller-generated 503 for `/api`, and `kubectl describe ingress` shows backend `api-service:80`. The controller has an address and the host matches. What is your next debugging sequence?**
   <details>
   <summary>Answer</summary>

   A 503 after rule matching usually points to backend availability. Describe `api-service`, verify that port `80` exists on the Service, then read `ready`, `serving`, and `terminating` together in `kubectl get endpointslices -l kubernetes.io/service-name=api-service -o yaml`. The lab's Traefik sends new requests only to endpoints that are `serving` and not `terminating`, so an endpoint that is still `serving` while its Pod terminates can also explain the 503. Do not rely on the deprecated `kubectl get endpoints`, on the address column of `kubectl get endpointslices` (it lists addresses whatever their conditions), or on `describe`'s `Ready:` line alone. If no endpoint is serving and not terminating, compare the Service selector with Pod labels and check Pod readiness. Controller logs can add detail, but they should be read alongside Service and endpoint state.

   </details>

5. **Your team wants `shop.example.com` for the storefront and `blog.example.com` for articles, but also wants `/blog` under the shop host for old links. How would you structure the Ingress?**
   <details>
   <summary>Answer</summary>

   Use host-based rules for both primary hostnames, then add a path rule under `shop.example.com` that sends `/blog` to the blog Service. The shop host should also have a `/` prefix route to the storefront Service. The `/blog` route is more specific than `/`, so it should receive old blog links when the host is `shop.example.com`. Verify the blog application works under that prefix or add controller-supported rewrite behavior.

   </details>

6. **Your team moved an app off the retired Ingress NGINX controller. The copied manifest still includes `nginx.ingress.kubernetes.io/rewrite-target: /`, the new cluster uses a Traefik controller, and the rewrite does not happen. What is the root issue?**
   <details>
   <summary>Answer</summary>
   The annotation is implementation-specific, not part of the portable Ingress API. A Traefik controller is not required to honor an Ingress NGINX annotation key, so the route may match while the rewrite is ignored. Confirm the running controller through IngressClass and controller Pods, then use the documentation and configuration model for that controller. This is why the Kubernetes Steering and Security Response Committees warned that none of the alternatives are "direct drop-in replacements". The standard fields for host, path, backend, and TLS remain portable; the annotation behavior does not.
   </details>

7. **You need to expose an HTTP app for a CKAD-style task. You can choose NodePort, LoadBalancer Service, or Ingress. The task mentions host-based routing and TLS. Which object should you create, and what existing object must already work?**
   <details>
   <summary>Answer</summary>
   Create an Ingress because host-based routing and TLS termination are standard Ingress concerns. The backend Service must already work, because the Ingress points to a Service name and Service port rather than directly to Pods. You should also confirm that an Ingress controller and suitable class exist in the cluster. NodePort or LoadBalancer alone can expose a Service, but they do not express the requested host routing in the same way.
   </details>

8. **A colleague setting up a new practice cluster wants to install Ingress NGINX because an older tutorial does, and asks whether Ingress itself is about to be removed. What do you tell them?**
   <details>
   <summary>Answer</summary>
   Ingress NGINX was retired on March 24, 2026; since then it has had no releases, bug fixes, or security updates, so it should not be installed for new work. Pick a maintained controller from the Kubernetes documentation's list, or use Gateway API, which the Kubernetes project recommends instead of Ingress. The Ingress API itself is frozen but stays generally available, and the project has no plans to remove it, so Ingress manifests and the CKAD skills in this module remain valid.
   </details>

## Hands-On Exercise

This exercise preserves the original module's practical workflow while making the intent more explicit. You will install a maintained Ingress controller, create two simple Deployments, expose them with Services, create three Ingress variants, send test requests through the controller, and then clean up. Without a controller the objects can still be created and described, but no request would be routed.

The first goal is not to memorize YAML. The goal is to see how small changes in host, path, default backend, class, and TLS fields change the controller's routing contract. Read each manifest before applying it, predict which Service should receive traffic, then use `kubectl describe ingress` to compare your prediction with the rendered rule list.

### Setup

This lab installs Traefik, one of the Ingress controllers listed in the Kubernetes documentation, from its official Helm chart with the chart version pinned. Traefik is the worked example here, not an endorsement. The Ingress manifests use only standard fields, so the same YAML works with another maintained controller once you change `ingressClassName`. Earlier versions of this lab used the retired Ingress NGINX controller; do not reinstall it.

> **Controller snapshot, as of 2026-11. Versions change fast; check the [Traefik Helm chart releases](https://github.com/traefik/traefik-helm-chart/releases) before relying on them.** Chart `traefik/traefik` 43.0.0 (released 2026-11-24) installs Traefik Proxy v3.8.0, requires Helm 3.9.0 or newer, and declares `kubeVersion: '>=1.30.0-0'`. Installed with the release name `traefik`, it creates an IngressClass named `traefik` (controller `traefik.io/ingress-controller`) marked as the cluster default, plus a Deployment and a `LoadBalancer` Service, both named `traefik`, with the Service exposing port 80. Its `providers.kubernetesIngress.strictPrefixMatching` value defaults to `false`, which keeps Traefik's character-by-character prefix matching.

The lab runs on a dedicated kind cluster that you create for it and delete at the end, so the controller install and the cleanup touch nothing you did not create. Create it with the kind node image this lab pins, which matched the CKAD exam environment on the update date at the top of this page. The image is pinned by its `@sha256` digest as well as its tag, because the kind v0.33.0 release notes, which publish that digest, say you must use the digest to guarantee an image built for that release:

```bash
# Keep this lab's files, including its kubeconfig, in a new private directory
# and give the cluster a unique name for this run
[[ -z ${INGRESS_LAB_DIR:-} && -z ${INGRESS_LAB_CLUSTER:-} && -z ${INGRESS_LAB_DOCKER_ID:-} ]] ||
  { echo 'This shell already records a lab run; run "Remove the lab cluster" first.' >&2; false; } &&
  { INGRESS_LAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) && [[ -n $INGRESS_LAB_DOCKER_ID ]] ||
    { echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
      unset INGRESS_LAB_DOCKER_ID; false; }; } &&
  INGRESS_LAB_DIR=$(mktemp -d /tmp/ckad-ingress.XXXXXXXX) &&
  INGRESS_LAB_CLUSTER=ckad-ingress-$(printf %s "${INGRESS_LAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
  printf 'INGRESS_LAB_DIR=%s\nINGRESS_LAB_CLUSTER=%s\nINGRESS_LAB_DOCKER_ID=%s\n' "$INGRESS_LAB_DIR" "$INGRESS_LAB_CLUSTER" "$INGRESS_LAB_DOCKER_ID" &&
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$INGRESS_LAB_CLUSTER" \
    --kubeconfig "$INGRESS_LAB_DIR/kubeconfig" \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
  INGRESS_LAB_OLD_KC_SET=${KUBECONFIG+1} INGRESS_LAB_OLD_KC=${KUBECONFIG-} \
  INGRESS_LAB_OLD_KD_SET=${KUBECACHEDIR+1} INGRESS_LAB_OLD_KD=${KUBECACHEDIR-} \
  INGRESS_LAB_ENV_SAVED=1 &&
  export KUBECONFIG="$INGRESS_LAB_DIR/kubeconfig" KUBECACHEDIR="$INGRESS_LAB_DIR/cache" &&
  kubectl --context "kind-$INGRESS_LAB_CLUSTER" config current-context
```

The block first refuses to run while this shell already records an earlier run, so a second run cannot overwrite the first run's directory, cluster name, or daemon ID. It then records the ID of the Docker daemon that answered, so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster.

`mktemp -d` creates a new, empty directory, gives it permissions for your user only (none for group or others), and prints its path. The name is the template with its trailing `X`s replaced by random letters and digits, for example `/tmp/ckad-ingress.Ab3dE5fG`. That path is always absolute and never contains a space, a quote, or a `:`, which `KUBECONFIG` would read as a separator between several files. `INGRESS_LAB_CLUSTER` lowercases that random suffix into a per-run cluster name such as `ckad-ingress-ab3de5fg`, matching kind's cluster-name rule (`^[a-z0-9.-]+$`). Passing `--kubeconfig "$INGRESS_LAB_DIR/kubeconfig"` tells kind to write only that new file instead of merging into your default kubeconfig. Only after `kind create cluster` succeeds does the block save any existing `KUBECONFIG` and `KUBECACHEDIR` values (so Cleanup can restore them) and export the lab's own paths, keeping discovery and HTTP caches inside the run's directory instead of `~/.kube/cache`. `KIND_EXPERIMENTAL_PROVIDER=docker` makes kind use its Docker provider whatever your shell sets, and the cleanup uses the same provider.

Use this terminal for the rest of the exercise. Any other terminal you use, including the port-forward terminal below, first needs the `INGRESS_LAB_DIR=...` and `INGRESS_LAB_CLUSTER=...` lines that Setup printed, pasted as printed. A terminal without them does not see the lab cluster. Every `kubectl` command in this exercise that talks to a cluster names the lab context with `--context`, so none of them depends on which context is current. After Setup, every command in the code blocks that uses a lab variable also refuses to run when that variable is not set: Bash prints the variable's name with a short message, such as `INGRESS_LAB_CLUSTER: parameter null or not set` or `INGRESS_LAB_DIR: set by the Setup block`, and skips that command. `helm install` uses both `INGRESS_LAB_DIR` and `INGRESS_LAB_CLUSTER`, and every `kubectl` command after Setup uses `INGRESS_LAB_CLUSTER`; the port-forward block uses both variables without modifying the second terminal's `KUBECONFIG` or `KUBECACHEDIR`, and the final cleanup uses them and `INGRESS_LAB_DOCKER_ID`; and the three Drill 6 commands that use the lab directory use `INGRESS_LAB_DIR`. A terminal that has both variables but not this run's `KUBECONFIG` still cannot reach another cluster: your usual kubeconfig does not hold the lab context, because kind wrote it only to the lab's own file, so kubectl stops with an error such as `error: context "kind-ckad-ingress-ab3de5fg" does not exist`.

Stop if `kind create cluster` fails. kind checks the cluster name first and refuses a name that is already in use ("node(s) already exist for a cluster with the name ..."). That existing cluster may hold an earlier run or someone else's work, so do not reuse it or run the cleanup block on it; remove only the empty directory with `rmdir "$INGRESS_LAB_DIR"`, run `unset INGRESS_LAB_DIR INGRESS_LAB_CLUSTER INGRESS_LAB_DOCKER_ID`, and run Setup again for a fresh directory and name (your `KUBECONFIG` and `KUBECACHEDIR` were not changed). For any other `kind create cluster` failure—including a kubeconfig export error that leaves this run's nodes behind before or after writing the file—check that `docker info --format '{{.ID}}'` still prints `$INGRESS_LAB_DOCKER_ID`, then run the block in "Remove the lab cluster" at the end of this exercise to delete this run's cluster and directory, then start again. kind names the context `kind-` followed by the cluster name and makes it the current kubectl context, so for this run it is `kind-$INGRESS_LAB_CLUSTER` (for example `kind-ckad-ingress-ab3de5fg`). Continue only when the block printed the `INGRESS_LAB_DIR=...`, `INGRESS_LAB_CLUSTER=...` and `INGRESS_LAB_DOCKER_ID=...` lines and `kubectl config current-context` prints that exact name.

The exercise is written for that dedicated cluster only. Do not run it against a shared or supplied cluster: the Helm install adds a default IngressClass, and the cleanup steps delete objects by name.

Install the controller on the kind cluster and wait for it to become ready. Passing `--repo` directly to `helm install` with private Helm paths under `$INGRESS_LAB_DIR/helm` avoids modifying your Helm repository configuration or refreshing your other repositories, and `--kubeconfig` plus `--kube-context` keep the install pinned to this run's cluster:

```bash
HELM_CONFIG_HOME="${INGRESS_LAB_DIR:?set by the Setup block}/helm/config" \
HELM_CACHE_HOME="$INGRESS_LAB_DIR/helm/cache" \
HELM_DATA_HOME="$INGRESS_LAB_DIR/helm/data" \
helm install traefik traefik \
  --repo https://traefik.github.io/charts --version 43.0.0 \
  --repository-config "$INGRESS_LAB_DIR/helm/repositories.yaml" \
  --repository-cache "$INGRESS_LAB_DIR/helm/repository" \
  --kubeconfig "$INGRESS_LAB_DIR/kubeconfig" \
  --kube-context "kind-${INGRESS_LAB_CLUSTER:?set by the Setup block}" \
  --namespace traefik --create-namespace \
  --set providers.kubernetesIngress.strictPrefixMatching=true &&
  kubectl --context "kind-$INGRESS_LAB_CLUSTER" -n traefik rollout status deployment/traefik --timeout=120s &&
  kubectl --context "kind-$INGRESS_LAB_CLUSTER" get ingressclass
```

The `strictPrefixMatching=true` setting matters for this module. Without it, Traefik matches prefixes character by character, so a `/api` rule would also catch `/apix`. With it, Traefik follows the element-by-element `Prefix` matching that Kubernetes defines and that this module teaches: `/api` matches `/api`, `/api/`, and `/api/users`, but not `/apix`.

Only continue when the rollout finishes and `kubectl get ingressclass` lists the `traefik` class (on a Kubernetes 1.36 or newer cluster the `NAME` column shows `traefik (default)`). Every manifest below sets `spec.ingressClassName: traefik` explicitly. <!-- exam-version-literal: example 1.36 -->

On a plain kind cluster nothing provisions an external address for the `traefik` `LoadBalancer` Service (kind's documentation adds the separate Cloud Provider KIND tool for that), so the Ingress `ADDRESS` column can stay empty. Routing still works. Reach the controller through a port-forward for the `curl` checks below:

```bash
# Run this in a second terminal and leave it running.
# First paste the INGRESS_LAB_DIR=... and INGRESS_LAB_CLUSTER=... lines that the Setup block printed.
: "${INGRESS_LAB_DIR:?set by the Setup block}" "${INGRESS_LAB_CLUSTER:?set by the Setup block}" &&
  KUBECONFIG="$INGRESS_LAB_DIR/kubeconfig" KUBECACHEDIR="$INGRESS_LAB_DIR/cache" \
  kubectl --context "kind-$INGRESS_LAB_CLUSTER" -n traefik port-forward svc/traefik 8080:80
```

Then create the application backends:

```bash
# Create two deployments
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" create deployment web --image=nginx
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" create deployment api --image=nginx

# Create services
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" expose deployment web --port=80
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" expose deployment api --port=80

# Wait for Deployments (avoids racing pod scheduling)
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" wait --for=condition=Available deployment/web deployment/api --timeout=60s

# Give each backend a one-word home page so curl shows which Service answered
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" exec deploy/web -- sh -c 'echo web > /usr/share/nginx/html/index.html'
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" exec deploy/api -- sh -c 'echo api > /usr/share/nginx/html/index.html'
```

The nginx image serves static files from `/usr/share/nginx/html` and answers `/` with `index.html`, so after these two commands a request routed to `web` returns `web` and one routed to `api` returns `api`. Files written inside a container are ephemeral: if a Pod is replaced, run its command again.

Kubernetes stores an Ingress as soon as `kubectl apply` returns, but Traefik updates its routing from watch events, so a new rule can take a moment to start answering. Define this helper in the terminal where you run the checks. It asks the controller up to 10 times, limits each request to 2 seconds with `curl --max-time`, and waits 2 seconds between tries, so it gives up after about 40 seconds:

```bash
expect_backend() {
  want=$1; shift
  for i in $(seq 1 10); do
    if body=$(curl -fs --max-time 2 "$@") && [ "$body" = "$want" ]; then
      echo "OK: $want answered"; return 0
    fi
    sleep 2
  done
  echo "FAIL: no '$want' response within about 40 seconds (last response: '$body')"
  return 1
}
```

It prints `OK: <name> answered` only when one request completed successfully and its body was exactly the expected name. Any curl failure counts as a miss: a timeout, a connection error, or, because of `--fail`, an HTTP status of 400 or above. Otherwise it prints a `FAIL` line with the last response.

### Part 1: Simple Ingress

This first Ingress sends all HTTP traffic that reaches the controller for this namespace and rule set to the `web` Service. It is intentionally minimal, so it is useful for proving that the controller can claim an Ingress and that the Service backend is healthy before adding host or path complexity.

```bash
cat << 'EOF' | kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" apply -f -
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: simple-ingress
spec:
  ingressClassName: traefik
  rules:
  - http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: web
            port:
              number: 80
EOF

kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" get ingress simple-ingress
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" describe ingress simple-ingress
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" describe endpointslices -l kubernetes.io/service-name=web

# With the port-forward running, send requests through the controller
expect_backend web http://127.0.0.1:8080/
```

<details>
<summary>Solution notes</summary>

The describe output should show a `/` prefix rule pointing to `web:80`, and the EndpointSlice for `web` should show an endpoint with `Ready: true`. If it does, the Service selector and Pods are aligned. The check should print `OK: web answered`, which proves the controller routed the request to a `web` Pod. An `apply` only updates the API server, which is why the helper gives the controller time to load the route. An empty `ADDRESS` on kind is expected without a load-balancer provider; on a cluster that does publish an address, an empty value means you should inspect the IngressClass and controller rather than rewriting the backend section first.

</details>

### Part 2: Path-Based Routing

The second Ingress splits one entry point by URL prefix. Requests under `/web` should select the `web` Service, while requests under `/api` should select the `api` Service. This is the lab version of a shared hostname design, and it is where prefix behavior becomes visible.

```bash
cat << 'EOF' | kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" apply -f -
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: path-ingress
spec:
  ingressClassName: traefik
  rules:
  - http:
      paths:
      - path: /web
        pathType: Prefix
        backend:
          service:
            name: web
            port:
              number: 80
      - path: /api
        pathType: Prefix
        backend:
          service:
            name: api
            port:
              number: 80
EOF

kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" describe ingress path-ingress
```

<details>
<summary>Solution notes</summary>

The rendered rules should list both `/web` and `/api` with their matching Services. If both show the same backend, the manifest was edited incorrectly. If one backend has no endpoints, return to the matching Service and Deployment before changing the Ingress path rule.

</details>

### Part 3: Host-Based Routing

The third Ingress uses hostnames instead of path prefixes. In a real cluster you would point DNS or local host entries at the controller address before testing. In a lab, the important inspection step is confirming that `web.local` and `api.local` appear as distinct host rules with separate backend Services.

Part 1's `simple-ingress` and Part 2's `path-ingress` both have rules without a host. The Ingress documentation says such a rule "applies to all inbound HTTP traffic", so while they exist they also match some requests for `web.local` and `api.local`. Remove both first so that only the host rules can match the requests below.

```bash
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete ingress simple-ingress path-ingress

cat << 'EOF' | kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" apply -f -
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: host-ingress
spec:
  ingressClassName: traefik
  rules:
  - host: web.local
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: web
            port:
              number: 80
  - host: api.local
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: api
            port:
              number: 80
EOF

kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" describe ingress host-ingress

# With the port-forward running, choose the virtual host with the Host header
expect_backend api -H 'Host: api.local' http://127.0.0.1:8080/
expect_backend web -H 'Host: web.local' http://127.0.0.1:8080/
```

<details>
<summary>Solution notes</summary>

The describe output should show two host sections, and the checks should print `OK: api answered` and then `OK: web answered`: the same address and path reach different Services because only the `Host` header changed. When you test with curl, send the correct `Host` header or DNS name; otherwise the request may not match either host rule. A correct Service can look broken when the client sends the wrong host.

</details>

### Cleanup

```bash
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete ingress simple-ingress path-ingress host-ingress --ignore-not-found
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete deployment web api
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete svc web api
```

### Practice Drills

The drills below preserve the original timed practice assets with runnable commands corrected. Treat the target times as a pressure exercise after you understand the routing model, not as the first pass through the material. If a drill fails, write down which layer failed before trying again: controller ownership, route match, Service port, endpoints, or TLS material. Run the drills in the Setup terminal. Every drill command uses this run's variables and every drill `kubectl` command names the lab context, so in a terminal without this run's variables or kubeconfig none of them can act on another cluster; Setup describes how each one refuses.

#### Drill 1: Simple Ingress (Target: 2 minutes)

```bash
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" create deployment drill1 --image=nginx
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" expose deployment drill1 --port=80

cat << 'EOF' | kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" apply -f -
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: drill1
spec:
  ingressClassName: traefik
  rules:
  - http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: drill1
            port:
              number: 80
EOF

kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" get ingress drill1
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete ingress drill1
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete deployment drill1
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete svc drill1
```

#### Drill 2: Host-Based Routing (Target: 3 minutes)

```bash
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" create deployment app1 --image=nginx
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" create deployment app2 --image=nginx
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" expose deployment app1 --port=80
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" expose deployment app2 --port=80

cat << 'EOF' | kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" apply -f -
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: drill2
spec:
  ingressClassName: traefik
  rules:
  - host: app1.local
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: app1
            port:
              number: 80
  - host: app2.local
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

kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" describe ingress drill2
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete ingress drill2
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete deployment app1 app2
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete svc app1 app2
```

#### Drill 3: Path-Based Routing (Target: 3 minutes)

```bash
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" create deployment frontend --image=nginx
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" create deployment backend --image=nginx
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" expose deployment frontend --port=80
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" expose deployment backend --port=80

cat << 'EOF' | kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" apply -f -
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: drill3
spec:
  ingressClassName: traefik
  rules:
  - host: myapp.local
    http:
      paths:
      - path: /frontend
        pathType: Prefix
        backend:
          service:
            name: frontend
            port:
              number: 80
      - path: /backend
        pathType: Prefix
        backend:
          service:
            name: backend
            port:
              number: 80
EOF

kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" get ingress drill3
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete ingress drill3
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete deployment frontend backend
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete svc frontend backend
```

#### Drill 4: Ingress with Default Backend (Target: 3 minutes)

```bash
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" create deployment default-app --image=nginx
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" create deployment api-app --image=nginx
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" expose deployment default-app --port=80
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" expose deployment api-app --port=80

cat << 'EOF' | kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" apply -f -
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: drill4
spec:
  ingressClassName: traefik
  defaultBackend:
    service:
      name: default-app
      port:
        number: 80
  rules:
  - http:
      paths:
      - path: /api
        pathType: Prefix
        backend:
          service:
            name: api-app
            port:
              number: 80
EOF

kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" describe ingress drill4
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete ingress drill4
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete deployment default-app api-app
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete svc default-app api-app
```

#### Drill 5: Create Ingress Imperatively (Target: 2 minutes)

```bash
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" create deployment drill5 --image=nginx
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" expose deployment drill5 --port=80

# Create ingress imperatively
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" create ingress drill5 --class=traefik --rule="drill5.local/=drill5:80"

kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" get ingress drill5
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" describe ingress drill5

kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete ingress drill5
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete deployment drill5
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete svc drill5
```

#### Drill 6: Ingress with TLS (Target: 4 minutes)

```bash
# Create self-signed cert (for demo) in the lab's own directory;
# each command that uses it refuses to run if INGRESS_LAB_DIR is not set
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout "${INGRESS_LAB_DIR:?set by the Setup block}/tls.key" \
  -out "$INGRESS_LAB_DIR/tls.crt" \
  -subj "/CN=secure.local" 2>/dev/null

# Create TLS secret
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" create secret tls drill6-tls \
  --cert="${INGRESS_LAB_DIR:?set by the Setup block}/tls.crt" \
  --key="$INGRESS_LAB_DIR/tls.key"

kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" create deployment drill6 --image=nginx
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" expose deployment drill6 --port=80

cat << 'EOF' | kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" apply -f -
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: drill6
spec:
  ingressClassName: traefik
  tls:
  - hosts:
    - secure.local
    secretName: drill6-tls
  rules:
  - host: secure.local
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: drill6
            port:
              number: 80
EOF

kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" describe ingress drill6

kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete ingress drill6
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete secret drill6-tls
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete deployment drill6
kubectl --context "kind-${INGRESS_LAB_CLUSTER:?}" delete svc drill6
rm "${INGRESS_LAB_DIR:?set by the Setup block}/tls.key" "$INGRESS_LAB_DIR/tls.crt"
```

#### Remove the lab cluster

When you have finished the drills, stop the port-forward. Then delete the cluster from the Setup terminal, which still has this run's `INGRESS_LAB_DIR`, `INGRESS_LAB_CLUSTER`, `INGRESS_LAB_DOCKER_ID`, and `KUBECONFIG`. That removes Traefik and everything else the lab created in one step. The block also removes the lab kubeconfig, `kubectl` cache, Helm directory, and run directory that Setup created, restores any prior `KUBECONFIG` and `KUBECACHEDIR` values (or unsets them if they were unset before Setup), and clears the lab's variables.

```bash
# Only for the cluster and directory you created in this lab's Setup
: "${INGRESS_LAB_DIR:?set by the Setup block}" "${INGRESS_LAB_CLUSTER:?set by the Setup block}" \
  "${INGRESS_LAB_DOCKER_ID:?set by the Setup block}" &&
  if [[ ! $INGRESS_LAB_DIR =~ ^/tmp/ckad-ingress\.[[:alnum:]]{8}$ ||
    $INGRESS_LAB_CLUSTER != "ckad-ingress-$(printf %s "${INGRESS_LAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$INGRESS_LAB_DIR and $INGRESS_LAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; false
  fi &&
  if ! ingress_lab_daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $ingress_lab_daemon != "$INGRESS_LAB_DOCKER_ID" ]]; then
    echo "Docker is not answering from the daemon Setup used ($INGRESS_LAB_DOCKER_ID); point Docker back at it and run this block again." >&2; false
  fi &&
  rm -f "$INGRESS_LAB_DIR/kubeconfig" &&
  KUBECONFIG="$INGRESS_LAB_DIR/kubeconfig" KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$INGRESS_LAB_CLUSTER" &&
  if ! ingress_lab_clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $INGRESS_LAB_DIR until deletion of $INGRESS_LAB_CLUSTER is confirmed." >&2; false
  fi &&
  { ! grep -qx -- "$INGRESS_LAB_CLUSTER" <<<"$ingress_lab_clusters" ||
    { echo "kind still lists $INGRESS_LAB_CLUSTER; run this block again." >&2; false; }; } &&
  rm -rf "$INGRESS_LAB_DIR/cache" "$INGRESS_LAB_DIR/helm" &&
  rmdir "$INGRESS_LAB_DIR" &&
  { if [[ -n ${INGRESS_LAB_ENV_SAVED:-} ]]; then
      if [[ -n ${INGRESS_LAB_OLD_KC_SET:-} ]]; then export KUBECONFIG="$INGRESS_LAB_OLD_KC"; else unset KUBECONFIG; fi
      if [[ -n ${INGRESS_LAB_OLD_KD_SET:-} ]]; then export KUBECACHEDIR="$INGRESS_LAB_OLD_KD"; else unset KUBECACHEDIR; fi
    fi
    unset INGRESS_LAB_DIR INGRESS_LAB_CLUSTER INGRESS_LAB_DOCKER_ID \
      INGRESS_LAB_ENV_SAVED INGRESS_LAB_OLD_KC_SET INGRESS_LAB_OLD_KC \
      INGRESS_LAB_OLD_KD_SET INGRESS_LAB_OLD_KD ingress_lab_clusters ingress_lab_daemon; }
```

The first lines stop the block before anything is deleted if `INGRESS_LAB_DIR`, `INGRESS_LAB_CLUSTER` or `INGRESS_LAB_DOCKER_ID` is not set. The block also refuses unless `INGRESS_LAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `INGRESS_LAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. Because each Setup run generates its own unique `INGRESS_LAB_CLUSTER` name, this block deletes only this run's cluster and directory; removing the kubeconfig first with `rm -f` handles both a missing file (if Setup failed before writing it) and a partial file, and passing `KUBECONFIG="$INGRESS_LAB_DIR/kubeconfig"` keeps `kind delete cluster` away from your default kubeconfig. After the delete, the block stores the output of `kind get clusters` and goes on only when kind can list clusters and no longer lists this run's name; otherwise it stops and keeps the directory. If `kind delete cluster` fails (for example, Docker is stopped, or an interrupted run left `"$INGRESS_LAB_DIR/kubeconfig.lock"`), fix the cause—start Docker or remove that stale lock file—and run this same block again; each Setup run generates its own random cluster name, so retrying it does not target a cluster created by a later Setup run. `rmdir` removes the directory only when it is empty. If it reports that the directory is not empty, Drill 6 did not reach its last line; remove its two files as that line does, then run the block again. If the block reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the block again. If you lose the Setup terminal, recover in a new one with the `INGRESS_LAB_DIR=...`, `INGRESS_LAB_CLUSTER=...` and `INGRESS_LAB_DOCKER_ID=...` lines Setup printed (set `INGRESS_LAB_DOCKER_ID` to the output of `docker info --format '{{.ID}}'` only when Docker points at the daemon you ran Setup on), confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, and run the block: it refuses a directory and a name that Setup did not make together. Do this only for a run directory and cluster you know this exercise created.

### Success Criteria

- [ ] You can explain why an Ingress resource needs a controller before it can route traffic.
- [ ] You can create a simple Ingress that points to a Service by name and Service port.
- [ ] You can compare host-based routing with path-based routing for the same two backend Services.
- [ ] You can describe when `Prefix` and `Exact` path matching should be used.
- [ ] You can configure a TLS Secret reference and identify namespace or hostname mismatches.
- [ ] You can debug a failing route by walking from controller ownership to the Service's EndpointSlices.
- [ ] You can explain why new clusters should not install the retired Ingress NGINX controller, and what the frozen Ingress API means for Gateway API.

## Learner check

> On kind/minikube and many cloud load balancers, `status.loadBalancer.ingress` may populate `hostname` instead of `ip`, so a jsonpath that only reads `.ip` can look empty even when the Ingress is healthy.

Before you move on, explain why the hands-on exercise waits on `deployment/web` and `deployment/api` with `condition=Available` instead of `kubectl wait` on `pod -l app=web` or `app=api`. A solid answer mentions ReplicaSet rollout, pod scheduling races, and why Deployment availability is the stable readiness signal before creating Ingress backends.

## Sources

- [Kubernetes Ingress concept documentation](https://kubernetes.io/docs/concepts/services-networking/ingress/)
- [Kubernetes Ingress controllers documentation](https://kubernetes.io/docs/concepts/services-networking/ingress-controllers/)
- [Kubernetes Service concept documentation](https://kubernetes.io/docs/concepts/services-networking/service/)
- [Kubernetes EndpointSlices documentation](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/)
- [Kubernetes TLS Secret documentation](https://kubernetes.io/docs/concepts/configuration/secret/#tls-secrets)
- [Kubernetes Ingress API reference](https://kubernetes.io/docs/reference/kubernetes-api/networking/ingress-v1/)
- [Kubernetes IngressClass API reference](https://kubernetes.io/docs/reference/kubernetes-api/networking/ingress-class-v1/)
- [Kubernetes Endpoints API reference (deprecated in v1.33+)](https://kubernetes.io/docs/reference/kubernetes-api/core/endpoints-v1/) <!-- exam-version-literal: historical 1.33 -->
- [kubectl create ingress reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_ingress/)
- [kubectl create secret tls reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_tls/)
- [Gateway API documentation](https://gateway-api.sigs.k8s.io/)
- [Ingress NGINX Retirement: What You Need to Know (Kubernetes blog, 2025-11-11)](https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/)
- [Ingress NGINX: Statement from the Kubernetes Steering and Security Response Committees (2026-01-29)](https://kubernetes.io/blog/2026/01/29/ingress-nginx-statement/)
- [Kubernetes v1.36 release announcement (Ingress NGINX retirement date)](https://kubernetes.io/blog/2026/04/22/kubernetes-v1-36-release/) <!-- exam-version-literal: example 1.36 -->
- [Before You Migrate: Five Surprising Ingress-NGINX Behaviors You Need to Know (Kubernetes blog)](https://kubernetes.io/blog/2026/02/27/ingress-nginx-before-you-migrate/)
- [Announcing Ingress2Gateway 1.0 (Kubernetes blog, 2026-03-20)](https://kubernetes.io/blog/2026/03/20/ingress2gateway-1-0-release/)
- [Traefik Helm chart 43.0.0 release](https://github.com/traefik/traefik-helm-chart/releases/tag/v43.0.0)
- [Helm `helm install` reference](https://helm.sh/docs/helm/helm_install/)
- [Traefik Kubernetes Ingress provider documentation](https://doc.traefik.io/traefik/providers/kubernetes-ingress/)
- [kind Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/)
- [kind LoadBalancer guide (Cloud Provider KIND)](https://kind.sigs.k8s.io/docs/user/loadbalancer/)
- [kind v0.33.0 release notes (node images and their digests)](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)
- [Cilium Ingress documentation](https://docs.cilium.io/en/stable/network/servicemesh/ingress/)
- [Kong Kubernetes Ingress Controller documentation](https://docs.konghq.com/kubernetes-ingress-controller/latest/)

## Next Module

[Module 5.3: NetworkPolicies](../module-5.3-networkpolicies/) - Control pod-to-pod communication.
