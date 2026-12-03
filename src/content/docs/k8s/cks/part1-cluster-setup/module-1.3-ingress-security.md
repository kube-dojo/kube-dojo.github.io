---
title: "Module 1.3: Ingress Security"
slug: k8s/cks/part1-cluster-setup/module-1.3-ingress-security
sidebar:
  order: 3
revision_pending: false
lab:
  id: cks-1.3-ingress-security
  url: https://killercoda.com/kubedojo/scenario/cks-1.3-ingress-security
  duration: "35 min"
  difficulty: advanced
  environment: kubernetes
---

> **Complexity**: `[ADVANCED]`
>
> **Time to Complete**: 35 min
>
> **Prerequisites**: Kubernetes Services and Ingress, TLS basics, NetworkPolicy, and Pod securityContext
>
> Updated for Kubernetes 1.37 (exam environment) on 2026-11-28, sources listed in the PR. <!-- exam-version-literal: historical 1.37 -->

**Short on time?** Practice this module in 3–5 minute bite-size lessons with [Daily Dojo](/daily/#cks-module-1.3) (7 units, browser-only progress, no analytics).

---

## What You'll Be Able to Do

- Configure controller-neutral Ingress TLS (`spec.tls` with a `kubernetes.io/tls` Secret) and evaluate HTTP-to-HTTPS redirect, HSTS, and certificate trust settings.
- Explain the March 2026 retirement of Ingress NGINX, audit clusters for retired controller workloads, and evaluate supported migration paths.
- Implement Gateway API (`gateway.networking.k8s.io/v1`) HTTPS listeners (`certificateRefs`), cross-namespace route attachment (`allowedRoutes` + `parentRefs[].namespace`) and Secret grants (`ReferenceGrant`), and Extended security controls (`HTTPRouteSchemeRedirect`, `HTTPRouteResponseHeaderModification`, `GatewayFrontendClientCertificateValidation`, and `BackendTLSPolicy`) verified against your controller's conformance report.
- Evaluate edge controller `securityContext`, `NetworkPolicy` isolation (including additive policy evaluation and CNI limits), and backend Service exposure as a layered boundary, while anchoring CKS exam preparation to controller-neutral Ingress TLS and keeping legacy `ingress-nginx` keys strictly as reference material.
- Debug ingress and gateway TLS, redirect, mTLS, header, and backend bypass failures using manifests, verified log correlation, strict `openssl s_client` trust/hostname probes, and internal reachability checks.

## Why This Module Matters

Hypothetical scenario: a team publishes a customer API through an edge controller and celebrates because the route works over HTTPS from the public internet. A week later, a tester reaches the same backend through an internal Service from a compromised debug pod, bypassing every header, redirect, rate limit, and mTLS rule attached to the edge. The TLS certificate was configured, but the boundary was not designed; the team protected one door while leaving an internal hallway open to any workload already inside the cluster.

Ingress and Gateway security matter because the edge controller is both a router and a policy enforcement point. It terminates TLS, parses HTTP, evaluates host and path rules, injects headers, may authenticate clients, and then forwards traffic to Services that often trust it implicitly. That combination makes it the place where many controls converge, but it also makes the controller a high-value target whose misconfiguration or unpatched software can expose private dashboards, internal metrics, or service-to-service APIs that were never meant to be internet reachable.

This module treats cluster ingress as an edge security architecture rather than a collection of controller annotations. The Kubernetes `Ingress` API (`networking.k8s.io/v1`) is stable and frozen, the community Ingress NGINX controller was retired in March 2026 with no further security fixes, and Kubernetes recommends Gateway API (`gateway.networking.k8s.io/v1`) as the modern successor. Because the CKS curriculum tests setting up Ingress objects with TLS—and the Linux Foundation CKS Allowed Resources list still permits the retired NGINX Ingress Controller documentation, leaving its live presence in exam clusters unverified—you will anchor exam preparation to the controller-neutral Ingress TLS core first, then learn the Gateway API security path, then a clearly bounded legacy reference for retired `ingress-nginx` annotations, and finally backend isolation and debugging.

## The Ingress Attack Surface: Your Cluster's Exposed Edge

An edge controller (whether an Ingress controller or a Gateway API implementation) usually sits at the first Layer 7 boundary a request sees before it enters your application network. A cloud load balancer may accept the TCP connection, but the controller is the component that understands HTTP hosts, paths, headers, cookies, and TLS Server Name Indication (SNI). That extra application awareness is useful because it lets you route many services through one entry point, but it also means the controller must safely parse hostile input before your application ever receives a request.

The threat model is wider than "someone might forget TLS." A weak edge configuration can allow plaintext downgrade paths, route ambiguous URLs to the wrong backend, leak browser context through missing security headers, expose operational status locations, run unpatched proxy software, or let one client consume enough controller capacity to starve everyone else. Attackers also look for ways to skip the controller entirely, because a backend Service that accepts traffic from any pod does not care whether the original internet request satisfied your edge policy.

```mermaid
graph TD
    Internet --> EdgeController["Edge Controller (Ingress or Gateway)"]
    EdgeController --> AppService
    EdgeController --> APIService

    subgraph EdgeRisk["Edge Attack Surface"]
        direction LR
        A["Attack vectors:"]
        B["No TLS = data exposed"]
        C["Weak TLS or unpatched proxy"]
        D["Missing security headers"]
        E["Path traversal or exposed metrics"]
        F["Arbitrary config snippets"]
        G["No rate limiting or backend isolation"]
    end

    Internet --> A
    A --> B
    A --> C
    A --> D
    A --> E
    A --> F
    A --> G
```

Read this diagram as a set of enforcement questions, not as a checklist of vendor annotations. Does the controller reject plaintext and weak transport before a request reaches the application? Is the controller itself actively maintained and receiving security fixes? Does it normalize and match paths without exposing internal operational routes? Does it inject browser-facing headers through typed configuration rather than arbitrary proxy snippets? The answers shape the design more than any single YAML field.

Pause and predict: if a request reaches a backend pod without passing through the edge controller, which controls from the diagram still apply? TLS between the browser and edge no longer matters, HTTP security headers may never be added, rate limits may not run, and mTLS checks are skipped completely. That is why this module keeps returning to the same operational rule: edge policy must be paired with audited backend `NetworkPolicy` isolation on an enforcing CNI (while accounting for Kubernetes's local-node exception and CNI-dependent `hostNetwork` behavior), or the edge policy becomes easy to bypass from inside the cluster.

The routing object itself is also only part of the security story. The controller Deployment, ConfigMap or policy CRDs, Services, TLS Secrets, `ReferenceGrant` or admission rules, and `NetworkPolicy` all influence the real boundary. A secure review therefore follows the request from the client to the controller, from the controller to the Service, and from the Service to selected pods, then checks whether any side route can avoid the intended decision point.

Host and path matching deserve particular attention because they are the logic that decides which backend receives a request after the controller has accepted it. A wildcard host can be convenient during migration, but it widens the set of names that reach the controller and may route to an application that assumes a narrower origin. A `Prefix` (Ingress) or `PathPrefix` (Gateway API) path is easier to reason about than a complex regular expression, yet a catch-all `/` prefix still forwards every path served on the target backend port—including `/metrics` or `/debug` unless you separate operational endpoints onto an internal-only backend port or route only explicit public prefixes. The safest design keeps public hosts explicit, isolates sensitive operational endpoints from public listeners at the backend, and validates the exact request forms attackers are likely to try.

Class selection is another boundary that often gets ignored during security reviews. Multiple controllers may watch different `IngressClass` or `GatewayClass` values so platform teams can separate public internet traffic from internal-only traffic. Since Kubernetes 1.36, `kubectl get ingressclass` displays a `(default)` marker next to the default `IngressClass`, making default-class auditing straightforward. If developers can omit `ingressClassName` and inherit a shared public default without review, a private service can accidentally land on the internet edge. Every Ingress should declare an approved `ingressClassName`, and in Gateway API, cluster operators own the `Gateway` listeners: `allowedRoutes` controls which namespaces may attach routes (defaulting to the `Gateway`'s own namespace), while `ReferenceGrant` separately authorizes cross-namespace object references such as TLS `Secret`s. <!-- exam-version-literal: historical 1.36 -->

## Ingress NGINX Retirement and the Shift to Gateway API

In November 2025, Kubernetes SIG Network and the Kubernetes Security Response Committee announced the retirement of the community **Ingress NGINX** controller (`kubernetes/ingress-nginx`). Best-effort maintenance continued only until **March 2026**. After March 2026, there are **no further releases, no bugfixes, and no updates to resolve newly discovered security vulnerabilities**.

Existing Ingress NGINX deployments continue to run, and existing Helm charts and container images remain downloadable. From a security standpoint, that continuity is the trap: a cluster can appear healthy while running an internet-facing reverse proxy that will never receive another CVE patch. The retirement announcement also highlighted a core architectural lesson for CKS practitioners: features that once looked convenient—especially raw configuration injection through `-snippet` annotations such as `configuration-snippet` and `server-snippet`—became serious security flaws and unsustainable technical debt.

Start any cluster edge audit by checking whether retired Ingress NGINX pods are still running:

```bash
# Detect community Ingress NGINX controller pods across all namespaces
# (upstream detection command from the Kubernetes SIG Network retirement notice)
kubectl get pods --all-namespaces --selector app.kubernetes.io/name=ingress-nginx

# Inspect configured IngressClass resources (displays a "(default)" marker on Kubernetes 1.36+)
kubectl get ingressclass
```

When you find Ingress NGINX in a real cluster, treat it as an unmaintained edge component and plan migration along one of the two paths Kubernetes recommends:

1. **Migrate to Gateway API (`gateway.networking.k8s.io/v1`)**: The Kubernetes project recommends using Gateway API instead of Ingress. Gateway API separates infrastructure (`GatewayClass`), cluster-operator edge listeners and TLS (`Gateway`), and application developer routing (`HTTPRoute`), replacing controller-specific annotations with typed, standardized fields (checking each Extended feature against your selected controller's Gateway API conformance report).
2. **Switch to an actively maintained Ingress controller**: The `Ingress` API (`networking.k8s.io/v1`) itself has been **frozen**—it remains generally available with no plans for removal from Kubernetes (older `v1beta1` versions were removed in v1.22), but it receives no new features or updates. If you must keep existing `Ingress` manifests temporarily, move to an actively maintained controller listed in the Kubernetes Ingress Controllers documentation rather than staying on retired Ingress NGINX. <!-- exam-version-literal: historical 1.22 -->

## Controller-Neutral Ingress TLS and Certificate Trust

The CKS curriculum explicitly requires you to *"Properly set up Ingress objects with TLS."* Mastering the controller-neutral `networking.k8s.io/v1` `Ingress` contract ensures your manifests work on any compliant Ingress controller and gives you the foundation needed for both exam tasks and legacy migrations.

Per the Kubernetes Ingress specification, an `Ingress` object secures external traffic by referencing a Kubernetes `Secret` of type `kubernetes.io/tls` that lives in the **same namespace** as the `Ingress` and contains two required keys: `tls.crt` (the PEM-encoded certificate chain) and `tls.key` (the matching private key). The `Ingress` API supports a single TLS port (443), multiplexes multiple hostnames on that port via SNI, and assumes **TLS termination at the ingress point**—meaning traffic from the controller to the backend Service and Pods is plaintext unless you add backend or mesh encryption.

For production, automate certificate issuance and rotation through a trusted certificate authority using a controller such as cert-manager. For a lab or isolated test environment, a self-signed certificate lets you verify the mechanics of TLS Secrets and `spec.tls` references without waiting for public DNS. Include a Subject Alternative Name (`subjectAltName`) `DNS` entry matching the hostname: per RFC 9525, modern TLS clients verify DNS service identities via `subjectAltName` (`dNSName`) and must not rely on the legacy Common Name (`CN`):

```bash
# Generate a self-signed certificate with a SAN for testing only
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout tls.key -out tls.crt \
  -subj "/CN=myapp.example.com" \
  -addext "subjectAltName=DNS:myapp.example.com"

# Create the namespace used by the lab objects, then create the kubernetes.io/tls Secret
kubectl create namespace production

kubectl create secret tls myapp-tls \
  --cert=tls.crt \
  --key=tls.key \
  -n production

# Verify the Secret type (kubernetes.io/tls) and expected keys (tls.crt, tls.key)
kubectl get secret myapp-tls -n production -o yaml
```

Once the Secret exists, bind it in `spec.tls`. Notice the critical matching rule from the Kubernetes Ingress documentation: **TLS does not work on the default rule**, so the hostnames listed under `spec.tls[].hosts` must **explicitly match** the `host` fields under `spec.rules[]`.

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: secure-ingress
  namespace: production
spec:
  ingressClassName: traefik # Match an active IngressClass from `kubectl get ingressclass`
  tls:
  - hosts:
    - myapp.example.com # Must explicitly match spec.rules[].host
    secretName: myapp-tls # Must exist in the same namespace (production) with tls.crt and tls.key
  rules:
  - host: myapp.example.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: myapp
            port:
              number: 80
```

Notice what is intentionally absent from this controller-neutral `Ingress`: **HTTP-to-HTTPS redirects, HSTS headers, minimum TLS protocol versions, and cipher lists are not part of the `networking.k8s.io/v1` Ingress schema.** Different Ingress controllers handle plaintext HTTP requests differently—some redirect automatically when `spec.tls` is present, others serve HTTP until configured otherwise, and every controller uses its own annotations or CRDs for HSTS and TLS policy. That portability gap is a major reason Kubernetes froze `Ingress` and moved edge security configuration into Gateway API.

> **Stop and think**: You configured TLS on your Ingress with a valid `kubernetes.io/tls` Secret and verified HTTPS works from outside the cluster. A penetration tester then sends a plain HTTP request directly to the backend Service's ClusterIP from a compromised pod inside the cluster, bypassing your edge entirely. What additional Kubernetes control ensures the backend Pods _only_ accept traffic from the edge controller?

Strong transport baselines—restricting protocols to TLS 1.2 and TLS 1.3 (RFC 8996 deprecates TLS 1.0 and TLS 1.1), preferring strong authenticated ciphers, and enabling HSTS (RFC 6797)—should be centralized at the controller or Gateway layer rather than improvised per application. Cipher names look dense, but they encode real security properties: `ECDHE` provides ephemeral key exchange for forward secrecy (so a future server private-key leak does not decrypt previously recorded sessions), and `GCM` provides authenticated encryption (confidentiality plus tamper detection in one mode). For HSTS, remember that `includeSubDomains` and `preload` are sticky in browsers: enabling them on a parent domain before every subdomain supports HTTPS can lock users out of forgotten HTTP-only services.

Certificate rotation should be tested before the first urgent renewal. A sound rotation check proves that the controller detects Secret updates, reloads without dropping healthy traffic, and serves the new certificate chain for the expected host. Redirect loops are a separate TLS failure mode: because `X-Forwarded-Proto` identifies the original client-to-load-balancer protocol when an upstream load balancer terminates TLS and forwards plain HTTP to an in-cluster controller, an in-cluster controller that does not trust or inspect `X-Forwarded-Proto` from that load balancer sees plain HTTP and keeps issuing HTTPS redirects. Fixing that requires trusted proxy configuration on the chosen controller, never disabling HTTPS redirects.

Finally, be explicit about **edge termination versus end-to-end encryption**. Standard Ingress terminates TLS at the edge and forwards plaintext HTTP to backend Pods. When traffic crosses sensitive boundaries or multi-tenant namespaces, pair edge termination with backend TLS (such as Gateway API `BackendTLSPolicy`) or in-cluster encryption—keeping each tool's encryption scope explicit: Cilium transparent encryption (WireGuard or IPsec) encrypts cross-node traffic between Cilium-managed endpoints (packets destined to pods on the same node are not WireGuard-encrypted), while Istio mutual TLS encrypts service-to-service traffic between workloads enrolled in the mesh (requiring `STRICT` peer authentication to reject plaintext).

## Gateway API TLS Listeners, Redirects, and Edge Policies

Gateway API (`gateway.networking.k8s.io/v1`, bundle v1.7 as of late 2026) is the Kubernetes project's official successor to `Ingress`. Its resources are installed as Custom Resource Definitions (CRDs) and fulfilled by a conformant Gateway controller. From a security perspective, Gateway API solves three chronic Ingress weaknesses:

1. **Role-oriented boundaries**: Infrastructure providers define `GatewayClass`, cluster operators own the `Gateway` (listeners, ports, TLS certificates, and frontend mTLS), and application teams own `HTTPRoute` objects (host/path routing and backend Services). Developers no longer edit the object that controls cluster-wide TLS termination.
2. **Typed security controls instead of raw annotations**: HTTPS termination, HTTP-to-HTTPS redirects (`RequestRedirect`), security response headers (`ResponseHeaderModifier`), frontend client certificate validation, and upstream `BackendTLSPolicy` are first-class schema fields rather than controller-specific annotations or raw proxy snippets.
3. **Explicit cross-namespace trust**: A `Gateway` cannot read a TLS `Secret` in another namespace unless the Secret's namespace explicitly permits it with a `ReferenceGrant`.

### HTTPS Listeners and `certificateRefs`

In Gateway API, downstream TLS is configured on individual `listeners` inside a `Gateway` (`apiVersion: gateway.networking.k8s.io/v1`). An HTTPS listener sets `protocol: HTTPS`, `port: 443`, `tls.mode: Terminate` (the default when omitted), and `tls.certificateRefs` pointing to the same `kubernetes.io/tls` Secret (`myapp-tls`) you created earlier. If you want TLS passthrough instead of edge termination—so the Gateway routes on SNI without decrypting the stream—use `protocol: TLS`, `tls.mode: Passthrough`, and a `TLSRoute` (Standard Channel since Gateway API v1.5.0).

To enforce **HTTP-to-HTTPS redirect** using Gateway API's typed `RequestRedirect` filter, define both an `HTTP` listener and an `HTTPS` listener on the `Gateway`. Keep two operational details explicit:

1. **Conformance levels**: while `statusCode: 301` is **Core**, the `scheme` field (`scheme: https`) is an **Extended** feature (`HTTPRouteSchemeRedirect`) in Gateway API v1.7.0—so verify that your selected controller's Gateway API v1.7 conformance report passes `HTTPRouteSchemeRedirect` (as well as `HTTPRouteResponseHeaderModification`, `GatewayFrontendClientCertificateValidation`, and `BackendTLSPolicy` when you use those Extended features).
2. **Listener ports vs controller EntryPoints**: controllers that provision dedicated proxies often listen on `80`/`443` directly, whereas **Traefik v3.8.0** requires Gateway listener ports to match the deployment's configured EntryPoint container ports (`8000` for `web` mapped from Service port `80`, and `8443` for `websecure` mapped from Service port `443`, keeping the proxy unprivileged). The manifests below use Traefik's unprivileged `8000`/`8443` EntryPoint ports so they match the runnable exercise fixture verbatim:

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: edge-gateway
  namespace: production
spec:
  gatewayClassName: traefik # Match an installed conformant GatewayClass in your cluster
  listeners:
  - name: http
    protocol: HTTP
    port: 8000 # Matches Traefik 'web' EntryPoint (Service exposedPort 80 -> 8000)
    hostname: myapp.example.com
  - name: https
    protocol: HTTPS
    port: 8443 # Matches Traefik 'websecure' EntryPoint (Service exposedPort 443 -> 8443)
    hostname: myapp.example.com
    tls:
      mode: Terminate
      certificateRefs:
      - kind: Secret
        group: ""
        name: myapp-tls
```

In a **shared-Gateway** layout—where `Gateway/edge-gateway` runs in an operator-owned `edge-gateway` namespace while `Secret/myapp-tls` and the application `HTTPRoute`s live in `production`—**two separate cross-namespace controls** are required:

1. **Route attachment (`allowedRoutes` + `parentRefs[].namespace`)**: By default, Gateway listeners set `allowedRoutes.namespaces.from: Same` (accepting routes only from `edge-gateway`), and an `HTTPRoute`'s `parentRefs` defaults to the route's own namespace when `namespace` is omitted. Add a scoped `allowedRoutes` namespace selector (`from: Selector`, matching `kubernetes.io/metadata.name: production`) to each listener on the shared `Gateway`, and set `parentRefs[].namespace: edge-gateway` on every `HTTPRoute` in `production`.
2. **Secret authorization (`certificateRefs[].namespace` + `ReferenceGrant`)**: Set `namespace: production` in the HTTPS listener's `certificateRefs`, and create a `ReferenceGrant` (`apiVersion: gateway.networking.k8s.io/v1`) in `production` authorizing `Gateway` in `edge-gateway` to read that specific Secret. Always set `spec.to[].name` to the exact Secret name—omitting `name` grants access to *every* Secret in `production`:

```yaml
# Shared-Gateway variant: listener attachment policy + Secret reference in namespace edge-gateway
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: edge-gateway
  namespace: edge-gateway
spec:
  gatewayClassName: traefik
  listeners:
  - name: http
    protocol: HTTP
    port: 8000 # Matches Traefik 'web' EntryPoint (Service exposedPort 80 -> 8000)
    hostname: myapp.example.com
    allowedRoutes:
      namespaces:
        from: Selector
        selector:
          matchLabels:
            kubernetes.io/metadata.name: production
  - name: https
    protocol: HTTPS
    port: 8443 # Matches Traefik 'websecure' EntryPoint (Service exposedPort 443 -> 8443)
    hostname: myapp.example.com
    allowedRoutes:
      namespaces:
        from: Selector
        selector:
          matchLabels:
            kubernetes.io/metadata.name: production
    tls:
      mode: Terminate
      certificateRefs:
      - kind: Secret
        group: ""
        name: myapp-tls
        namespace: production
---
# Authorizes the separate cross-namespace Secret reference (does NOT authorize route attachment)
apiVersion: gateway.networking.k8s.io/v1
kind: ReferenceGrant
metadata:
  name: allow-edge-gateway-tls-secret
  namespace: production
spec:
  from:
  - group: gateway.networking.k8s.io
    kind: Gateway
    namespace: edge-gateway
  to:
  - group: ""
    kind: Secret
    name: myapp-tls # Scope to the specific TLS Secret; omitting name exposes all Secrets in production
```

### Typed HTTP-to-HTTPS Redirect and Security Headers with `HTTPRoute`

Next, attach two `HTTPRoute` resources (`apiVersion: gateway.networking.k8s.io/v1`) to the `Gateway` using `parentRefs[].sectionName` (add `namespace: edge-gateway` under `parentRefs` when targeting the shared-Gateway variant above):

1. The `http` route catches plaintext traffic on the HTTP listener (`web` EntryPoint `8000`, Service port `80`) and returns a `301` redirect to `https` using the `RequestRedirect` filter (`statusCode: 301` is Core; `scheme: https` requires Extended feature `HTTPRouteSchemeRedirect`—verify controller conformance). Because `port` is omitted with `scheme: https`, Gateway API derives the well-known HTTPS port (`443`) without appending a port suffix, matching the Traefik Service's `exposedPort: 443`.
2. The `https` route forwards only the explicit public prefix (`/api`) on the HTTPS listener (`websecure` EntryPoint `8443`, Service port `443`) to the `myapp` Service and sets browser security headers—including HSTS—using the `ResponseHeaderModifier` filter (Extended feature `HTTPRouteResponseHeaderModification`):

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: myapp-http-redirect
  namespace: production
spec:
  parentRefs:
  - name: edge-gateway
    # Add `namespace: edge-gateway` when targeting the shared-Gateway variant
    sectionName: http
  hostnames:
  - myapp.example.com
  rules:
  - filters:
    - type: RequestRedirect
      requestRedirect:
        scheme: https # Extended feature: HTTPRouteSchemeRedirect (verify controller v1.7 conformance)
        statusCode: 301 # Core support
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: myapp-https-route
  namespace: production
spec:
  parentRefs:
  - name: edge-gateway
    # Add `namespace: edge-gateway` when targeting the shared-Gateway variant
    sectionName: https
  hostnames:
  - myapp.example.com
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /api # Route only explicit public prefixes (and keep /metrics on a separate internal port)
    filters:
    - type: ResponseHeaderModifier
      responseHeaderModifier:
        set:
        - name: Strict-Transport-Security
          value: "max-age=31536000; includeSubDomains"
        - name: X-Frame-Options
          value: "SAMEORIGIN"
        - name: X-Content-Type-Options
          value: "nosniff"
        - name: Referrer-Policy
          value: "strict-origin-when-cross-origin"
        - name: Content-Security-Policy
          value: "default-src 'self'"
    backendRefs:
    - name: myapp
      port: 80
```

Notice the path choice on `myapp-https-route`: a catch-all `PathPrefix: /` forwards `/metrics` and any other path that the backend serves on port `80`, even if no separate `/metrics` route exists. Either bind operational endpoints onto a separate internal-only backend port/Service (never referenced by any public route) or route only explicit public prefixes such as `/api`, and verify externally that `https://myapp.example.com/metrics` cannot serve metrics. Check `HTTPRoute` `status.parents[].conditions` (`Accepted`) after applying, keeping the spec's exact boundary in mind: Gateway API v1.7.0 requires `Accepted: False` with `Reason: UnsupportedValue` for **unknown enum values**, but does not universally guarantee that a controller omitting an Extended feature like `HTTPRouteSchemeRedirect` will reject the route in status. Always verify support in your controller's Gateway API v1.7 conformance report and prove enforcement externally with `curl -I` (observing HTTP `301` with `Location: https://...` and the expected security headers). Because `RequestRedirect` and `ResponseHeaderModifier` are validated by the Gateway API schema, cluster operators can enforce redirects and headers through typed controls without ever enabling dangerous raw proxy snippet injection.

## Mutual TLS, Upstream Encryption, and Client Identity

Standard TLS proves the server identity to the client, but it does not prove that the client is allowed to call the API. Mutual TLS (mTLS) adds that second proof by requiring the client to present a certificate signed by a certificate authority the edge controller trusts. This is a strong fit for partner APIs, administrative endpoints, and service-to-service interfaces where possession of a private key is part of the access model.

The operational cost is certificate lifecycle management. Someone must issue client certificates, distribute private keys safely, rotate certificates before expiration, revoke or stop trusting lost credentials, and decide whether backend applications need the verified certificate details. If those processes are vague, mTLS can create brittle outages even while the cryptography itself is strong.

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server

    Note over C,S: Standard TLS 1.3 Handshake (One-way verification)
    C->>S: ClientHello (SNI, supported ciphers)
    S-->>C: ServerHello, EncryptedExtensions, Server Certificate, CertificateVerify, Finished
    C->>S: Finished
    Note over C,S: Encrypted Application Data exchange starts

    alt Mutual TLS 1.3 Handshake (Two-way verification)
        Note over C,S: Client initiates handshake
        C->>S: ClientHello (SNI, supported ciphers)
        S-->>C: ServerHello, EncryptedExtensions, CertificateRequest, Server Certificate, CertificateVerify, Finished
        Note over C: Server requests client certificate
        C->>S: Client Certificate, CertificateVerify, Finished
        Note over S: Server verifies client certificate against its trusted CAs
        Note over C,S: Encrypted Application Data exchange starts
    end

    Note over S: Common mTLS Use Cases:
    Note over S: - Service-to-service authentication in microservices
    Note over S: - Securing API access for trusted partners
    Note over S: - Implementing zero-trust network principles
```

The trust anchor for mTLS is a CA certificate bundle, not every individual client certificate. The edge controller receives a client certificate during the handshake, verifies it against the trusted CA bundle, and only then forwards the request. A single CA bundle can authorize many clients, which also means compromise of the issuing CA is a far larger incident than compromise of one client key.

### Frontend Client Certificate Validation in Gateway API

In Gateway API, frontend client certificate validation (`GatewayFrontendClientCertificateValidation`, an **Extended** Support feature in the Standard Channel since Gateway API v1.5.0—verify support in your controller's v1.7 conformance report) is configured at the **Gateway level** under `spec.tls.frontend`—globally for all HTTPS listeners or overridden `perPort`—rather than per route. Gateway API deliberately uses Gateway/port scoping to mitigate HTTP/2 and TLS connection coalescing attacks, where a connection established for one hostname could otherwise be reused for another hostname on the same port and bypass per-route client certificate checks.

Store the PEM-encoded client CA certificate in a `ConfigMap` under the key `ca.crt` (Core support in `FrontendTLSValidation.caCertificateRefs` covers a single ConfigMap reference with `ca.crt`), and reference it in `Gateway.spec.tls.frontend`:

```bash
# Store the public CA certificate that signs trusted partner client certificates
# Gateway API FrontendTLSValidation requires the CA certificate under key 'ca.crt'
kubectl create configmap partner-client-ca \
  --from-file=ca.crt=ca.crt \
  -n production
```

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: mtls-edge-gateway
  namespace: production
spec:
  gatewayClassName: traefik # Controller must support GatewayFrontendClientCertificateValidation
  tls:
    frontend:
      default:
        validation:
          mode: AllowValidOnly # Default (Core): reject clients without a valid cert signed by partner-client-ca
          caCertificateRefs:
          - kind: ConfigMap
            group: ""
            name: partner-client-ca
  listeners:
  - name: partner-https
    protocol: HTTPS
    port: 9443 # Dedicated Traefik 'mtls' EntryPoint (avoids FrontendValidationConflict with edge-gateway on 8443)
    hostname: secure-api.example.com
    tls:
      mode: Terminate
      certificateRefs:
      - kind: Secret
        group: ""
        name: api-tls
---
# Wire an explicit HTTPRoute to the separate mTLS Gateway and secure-api backend
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: secure-api-mtls-route
  namespace: production
spec:
  parentRefs:
  - name: mtls-edge-gateway
    sectionName: partner-https
  hostnames:
  - secure-api.example.com
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /partner
    backendRefs:
    - name: secure-api
      port: 80
```

Keep `mode: AllowValidOnly` unless you have an explicit, audited reason to use `AllowInsecureFallback` (Extended support, which accepts missing or invalid client certificates and delegates rejection to the backend). If the referenced `ConfigMap` is missing or lacks a `ca.crt` key, the controller sets the Gateway listener's `ResolvedRefs` condition reason (`status.listeners[].conditions`) to `InvalidCACertificateRef` and refuses to serve invalid trust policy silently.

### Upstream (Edge-to-Backend) TLS with `BackendTLSPolicy`

Terminating TLS at the Gateway protects the client-to-Gateway leg, while `BackendTLSPolicy` (`apiVersion: gateway.networking.k8s.io/v1`, Standard Channel since Gateway API v1.4.0; **Extended** Support—verify your controller's v1.7 conformance report) secures the upstream Gateway-to-Service leg (terminate and re-encrypt). `BackendTLSPolicy` names the target backend `Service`, the expected backend SNI/authentication `hostname`, and either `caCertificateRefs` (Core support for a single ConfigMap containing `ca.crt`; multiple references or multiple certificates in one reference are **Implementation-specific**) or `wellKnownCACertificates: "System"` (**Implementation-specific**):

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: BackendTLSPolicy
metadata:
  name: secure-api-upstream-tls
  namespace: production
spec:
  targetRefs:
  - group: ""
    kind: Service
    name: secure-api
  validation:
    hostname: secure-api.production.svc.cluster.local
    caCertificateRefs:
    - group: ""
      kind: ConfigMap
      name: backend-ca-bundle
```

> **What would happen if**: You configure mTLS on your Gateway or Ingress, requiring client certificates. A legitimate partner's client certificate expires over the weekend. What happens to their requests, and how should you design your certificate lifecycle management to prevent service interruptions due to expired credentials?

In an exam or incident, distinguish authentication failure from routing failure. An expired, untrusted, or missing client certificate fails during the TLS handshake or early edge processing, before the backend application logs anything. A wrong Service name, missing endpoint, or path mismatch is different: the request passed TLS verification at the edge and then failed during forwarding.

Client certificate identity is authentication, not complete authorization. A valid partner certificate proves the caller holds a private key issued under a trusted CA, not which tenant, API scope, or operation the caller may invoke. And CA rotation requires implementation-specific verification: in Gateway API `FrontendTLSValidation.caCertificateRefs`, Core support covers only a single ConfigMap reference with one CA certificate in `ca.crt`, while **multiple `caCertificateRefs` entries or a single `ca.crt` containing multiple concatenated CA certificates are Implementation-specific** (the same implementation-specific limit applies to `BackendTLSPolicy.validation.caCertificateRefs`). Before concatenating old and new CA certificates into `ca.crt` (or adding a second reference) for a zero-downtime overlap window, verify that your selected controller supports multiple CA anchors and run a staged overlap test confirming that both old-CA and new-CA client certificates succeed during rotation and that old-CA clients fail once the old anchor is removed.

## Security Headers, Rate Limits, and Sensitive Paths

TLS protects the transport, but browsers still need instructions about how to handle returned content. Security headers reduce the blast radius of application bugs by constraining framing, content sniffing, referrer leakage, and script loading. They do not replace application security, yet they are valuable because the edge can apply them consistently across services.

```mermaid
graph TD
    H1["X-Frame-Options: SAMEORIGIN"] --> H1D["Prevents clickjacking attacks by controlling iframes"]
    H2["X-Content-Type-Options: nosniff"] --> H2D["Prevents MIME type sniffing, enforcing declared content types"]
    H3["X-XSS-Protection"] --> H3D["Deprecated legacy filter; prefer CSP"]
    H4["Referrer-Policy: strict-origin-when-cross-origin"] --> H4D["Controls referrer information leakage to third parties"]
    H5["Content-Security-Policy: default-src 'self'"] --> H5D["Restricts resource loading to trusted sources, mitigating XSS"]
    H6["Strict-Transport-Security (HSTS)"] --> H6D["Forces HTTPS for specified duration, preventing protocol downgrade attacks"]
```

Each header answers a different browser question. `X-Frame-Options` controls whether a document may be embedded in `<frame>`/`<iframe>` elements to mitigate clickjacking. `X-Content-Type-Options: nosniff` prevents browsers from MIME-sniffing responses away from their declared `Content-Type`. `Referrer-Policy` (such as `strict-origin-when-cross-origin`) controls how much referrer URL information is sent cross-origin. Content Security Policy (CSP) restricts which scripts and resources a document may load to mitigate cross-site scripting (XSS), and must be staged against the application's actual assets so a strict policy does not break legitimate scripts or styles. Do not rely on `X-XSS-Protection`: MDN marks it non-standard and deprecated in modern browsers, recommending CSP and safe output handling instead.

Prefer typed header controls—such as Gateway API `ResponseHeaderModifier` (`set:` to avoid duplicating headers)—over raw proxy configuration snippets. Raw snippet annotations (like legacy `ingress-nginx` `configuration-snippet` and `server-snippet`) inject arbitrary proxy directives into generated configuration, expanding any Ingress writer's blast radius to the shared controller process.

> **Pause and predict**: Your edge controller uses TLS 1.2 minimum for all traffic. A compliance audit now requires enforcing TLS 1.3 _only_ for a specific, highly sensitive API endpoint. What percentage of your legitimate clients might this break, and what would be your phased migration plan to implement such a strict requirement without causing a widespread outage? Consider client libraries, TLS telemetry, and separate listeners or hostnames.

Header ownership should be written down because both the application and the edge can set response headers. If the application sets one CSP and the controller appends another, browser enforcement can become stricter than either team expected. A sound review names the owner for each header and verifies responses on normal paths, redirects, and error pages.

**Rate limiting** protects availability and raises the cost of brute-force attacks. Because neither `Ingress` nor core Gateway API v1 defines a universal built-in rate-limit object, implementations provide typed rate-limit policies (or controller-specific configuration). Regardless of implementation, the decisive security property is **client identity**: per MDN's `X-Forwarded-For` security guidance, rate limiting must only rely on IP addresses added by trusted proxies. If the controller sees every caller as the upstream load balancer's IP because forwarded headers are unconfigured, a per-IP limit throttles all users together; if it trusts client-supplied `X-Forwarded-For` values from the open internet, attackers spoof arbitrary IPs to evade limits. Return HTTP `429 Too Many Requests` (RFC 6585), and use application or API-gateway quotas when thresholds must reflect user accounts, tenants, or expensive operations.

**Sensitive paths** (`/admin`, `/metrics`, `/health`, `/debug`) need a separate review because edge path-deny rules often fail through normalization differences—encoded characters, trailing slashes, or repeated separators where the proxy and backend parse the URI differently.

Which approach would you choose here and why: deny sensitive paths at the edge, require external authentication, or isolate operational endpoints away from public routing entirely? Deny rules are fragile against path normalization mismatches. External authentication is flexible for genuine administrative UIs, provided it **fails closed** when the auth service is unreachable and uses TLS on the auth call itself. For operational endpoints like `/metrics` or `/debug`, simply deleting an explicit `/metrics` route is **not enough** if a catch-all `PathPrefix: /` (or Ingress `Prefix: /`) still forwards requests to the same backend port that serves `/metrics`. **Separating operational endpoints at the backend onto a dedicated internal-only port and internal Service** (never referenced by any public route)—or routing only explicit public prefixes (such as `/api`) when a backend shares a port—eliminates the public exposure at its source; always verify externally that the public host cannot serve `/metrics`.

## Legacy Reference: Retired Ingress NGINX Annotations

> **Warning — Retired Software (Do Not Use for New Production Workloads)**: Community Ingress NGINX entered end-of-life in **March 2026** and receives no releases, bugfixes, or security patches. The CKS curriculum objective is controller-neutral (*"Properly set up Ingress objects with TLS"*). This short reference exists **solely** because the Linux Foundation CKS Allowed Resources page (`https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed#certified-kubernetes-security-specialist-cks`, verified 2026-11-28) still lists NGINX Ingress Controller documentation (`https://kubernetes.github.io/ingress-nginx/user-guide/nginx-configuration/`)—leaving whether `ingress-nginx` is actually installed in live exam clusters **unverified**. Anchor exam preparation to controller-neutral `networking.k8s.io/v1` Ingress TLS, and keep these keys strictly as reference material for reading legacy manifests or migrating retired clusters.

If you encounter a legacy `ingress-nginx` deployment during migration or reference review, keep two critical distinctions straight:

1. **Ingress annotations versus controller ConfigMap keys**: In `ingress-nginx`, HSTS (`hsts`, `hsts-max-age`, `hsts-include-subdomains`, `hsts-preload`) and minimum TLS protocols (`ssl-protocols`, defaulting to `TLSv1.2 TLSv1.3`) are **controller ConfigMap** keys—there is **no** `nginx.ingress.kubernetes.io/hsts` Ingress annotation. Conversely, redirects (`ssl-redirect` / `force-ssl-redirect`), client certificate mTLS (`auth-tls-*`), cipher order (`ssl-prefer-server-ciphers`), and rate limits (`limit-rps`, `limit-connections`, `limit-burst-multiplier`) are supported as **Ingress annotations**.
2. **Snippet annotations are disabled by default for security**: In the `ingress-nginx` ConfigMap, `allow-snippet-annotations` defaults to `false` because `configuration-snippet` and `server-snippet` let any Ingress author inject raw `nginx.conf` directives. Avoid enabling snippets unless explicitly required and gated by strict admission controls.

| Control | Legacy `ingress-nginx` Location | Exact Key(s) (Verified Upstream) |
|---|---|---|
| HTTP-to-HTTPS redirect | Ingress annotation (or ConfigMap) | `nginx.ingress.kubernetes.io/ssl-redirect: "true"`, `nginx.ingress.kubernetes.io/force-ssl-redirect: "true"` |
| HSTS & TLS protocol floor | Controller **ConfigMap** only | `hsts: "true"`, `hsts-max-age: "31536000"`, `hsts-include-subdomains: "true"`, `hsts-preload: "true"`, `ssl-protocols: "TLSv1.2 TLSv1.3"` |
| Client certificate mTLS | Ingress annotation + Opaque `ca.crt` Secret | `nginx.ingress.kubernetes.io/auth-tls-verify-client: "on"`, `nginx.ingress.kubernetes.io/auth-tls-secret: "production/ca-secret"`, `nginx.ingress.kubernetes.io/auth-tls-verify-depth: "1"`, `nginx.ingress.kubernetes.io/auth-tls-pass-certificate-to-upstream: "true"` |
| Rate limiting | Ingress annotation | `nginx.ingress.kubernetes.io/limit-rps`, `nginx.ingress.kubernetes.io/limit-connections`, `nginx.ingress.kubernetes.io/limit-burst-multiplier` |
| Cipher suite & preference | Ingress annotation (`ssl-ciphers` also in ConfigMap) | `nginx.ingress.kubernetes.io/ssl-ciphers` (global default via ConfigMap `ssl-ciphers`), `nginx.ingress.kubernetes.io/ssl-prefer-server-ciphers: "true"` |
| Raw snippet guard | Controller **ConfigMap** only | `allow-snippet-annotations: "false"` (default) |

For reference when reading or migrating a legacy `ingress-nginx` mTLS configuration, the CA Secret and verified `auth-tls-*` annotations on a `networking.k8s.io/v1` Ingress look like this:

```bash
# Legacy ingress-nginx mTLS CA Secret (requires key 'ca.crt')
kubectl create secret generic ca-secret \
  --from-file=ca.crt=ca.crt \
  -n production
```

```yaml
# Legacy ingress-nginx reference example (do NOT deploy ingress-nginx for new production clusters)
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: legacy-mtls-ingress
  namespace: production
  annotations:
    nginx.ingress.kubernetes.io/ssl-redirect: "true"
    nginx.ingress.kubernetes.io/auth-tls-verify-client: "on"
    nginx.ingress.kubernetes.io/auth-tls-secret: "production/ca-secret"
    nginx.ingress.kubernetes.io/auth-tls-verify-depth: "1"
spec:
  ingressClassName: nginx
  tls:
  - hosts:
    - secure-api.example.com
    secretName: api-tls
  rules:
  - host: secure-api.example.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: secure-api
            port:
              number: 80
```

## Backend Isolation and Controller Hardening

Ingress and Gateway rules protect only traffic that actually reaches the edge controller. Kubernetes Services remain reachable inside the cluster unless another control restricts pod-to-pod access, so a compromised pod in the same network plane can connect directly to backend ClusterIPs. `NetworkPolicy` (`apiVersion: networking.k8s.io/v1`) narrows cross-pod ingress on an enforcing CNI by allowing selected backend pods to receive traffic only from matching edge controller pods on the expected port—**subject to three important Kubernetes semantics**:

1. **Policies are additive**: Kubernetes combines all `NetworkPolicy` allow rules selecting the same pod as a union. One restrictive policy only blocks other pods if **no other `NetworkPolicy`** in the namespace selects those backend pods with broader ingress rules—always audit every policy in the namespace (`kubectl get networkpolicy -n production -o yaml`).
2. **Local-node traffic is always allowed**: Per the Kubernetes `NetworkPolicy` specification, traffic to and from the node where a pod is running is always allowed regardless of `NetworkPolicy` (so host-originated connections on that node are not blocked by pod ingress policies).
3. **`hostNetwork` behavior is CNI-dependent**: Kubernetes documents `NetworkPolicy` behavior for `hostNetwork` pods as undefined across plugins—some CNIs treat `hostNetwork` pods as node traffic and ignore `podSelector`/`namespaceSelector`. Never assume a `hostNetwork` controller pod matches pod selectors uniformly without testing on your specific CNI.

This is where labels and complete backend coverage become security-critical. By default, Kubernetes pods are **non-isolated for ingress** (all inbound connections are allowed), so every backend exposed through the edge—both `myapp` and the mTLS partner backend `secure-api`—must be selected by a `NetworkPolicy`. Conversely, once a `NetworkPolicy` isolates `myapp` for ingress, every intended internal caller (such as a labeled metrics scraper reaching `myapp-metrics` on `containerPort: 9090`) must be explicitly allowed or it will be blocked too. The `namespaceSelector` and `podSelector` must match the actual controller namespace and pod labels running in your cluster (combined in a single `from` item so both must match together), not labels you guessed. Always inspect live labels first with `kubectl get namespace --show-labels` and `kubectl get pods -A --show-labels` (the Traefik Helm chart v43.0.0 fixture below uses `kubernetes.io/metadata.name: edge-gateway` and `app.kubernetes.io/name: traefik` / `app.kubernetes.io/instance: traefik-edge-gateway`; substitute your actual controller labels if deploying the illustrative `edge-gateway-proxy` Deployment or another controller):

```yaml
# Restrict 'app: myapp' in 'production' to edge controller pods on 8080 and the intended metrics scraper on 9090
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-myapp-from-edge-controller-only
  namespace: production
spec:
  podSelector:
    matchLabels:
      app: myapp
  policyTypes:
  - Ingress
  ingress:
  - from:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: edge-gateway # Verify actual controller namespace label
      podSelector:
        matchLabels:
          app.kubernetes.io/name: traefik # Verify actual controller pod labels (e.g. Traefik chart v43.0.0)
          app.kubernetes.io/instance: traefik-edge-gateway
    ports:
    - protocol: TCP
      port: 8080 # Match the backend Pod's containerPort/targetPort (8080), not the Service port (80)
  - from:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: monitoring # Explicit namespace/pod allowance for internal /metrics scraping
      podSelector:
        matchLabels:
          app: metrics-scraper
    ports:
    - protocol: TCP
      port: 9090 # Match myapp's internal metrics containerPort (9090)
---
# Restrict the mTLS partner backend ('app: secure-api') so non-controller pods cannot bypass mtls-edge-gateway
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-secure-api-from-edge-controller-only
  namespace: production
spec:
  podSelector:
    matchLabels:
      app: secure-api
  policyTypes:
  - Ingress
  ingress:
  - from:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: edge-gateway # Verify actual controller namespace label
      podSelector:
        matchLabels:
          app.kubernetes.io/name: traefik
          app.kubernetes.io/instance: traefik-edge-gateway
    ports:
    - protocol: TCP
      port: 8080 # Match secure-api's containerPort/targetPort (8080)
```

The edge controller itself also deserves hardening because it is exposed to untrusted internet input by design. If an attacker exploits a parser or memory bug in the proxy, the container `securityContext` determines whether that exploit can write to the filesystem, run as root, gain additional privileges, or abuse Linux capabilities. A hardened controller Deployment (`apiVersion: apps/v1`) runs as non-root, drops `ALL` capabilities, sets `allowPrivilegeEscalation: false` and `readOnlyRootFilesystem: true`, binds unprivileged ports (such as `8080` and `8443`, mapped from `80` and `443` by its Service so `NET_BIND_SERVICE` is unnecessary), and defines explicit CPU and memory requests and limits:

```yaml
# Hardened controller Deployment pattern (illustrative image; substitute your maintained Gateway/Ingress controller image)
apiVersion: apps/v1
kind: Deployment
metadata:
  name: edge-gateway-proxy
  namespace: edge-gateway
spec:
  selector:
    matchLabels:
      app.kubernetes.io/name: edge-gateway
      app.kubernetes.io/component: gateway-proxy
  template:
    metadata:
      labels:
        app.kubernetes.io/name: edge-gateway
        app.kubernetes.io/component: gateway-proxy
    spec:
      containers:
      - name: proxy
        image: example.registry/edge-gateway-proxy:1.0 # Replace with a pinned, actively maintained controller image
        ports:
        - name: http
          containerPort: 8080 # Unprivileged ports avoid requiring NET_BIND_SERVICE
        - name: https
          containerPort: 8443
        securityContext:
          runAsNonRoot: true
          runAsUser: 10001
          readOnlyRootFilesystem: true
          allowPrivilegeEscalation: false
          capabilities:
            drop:
            - ALL
        volumeMounts:
        - name: tmp
          mountPath: /tmp # Explicit ephemeral scratch mount when readOnlyRootFilesystem is true
        resources:
          limits:
            cpu: "1"
            memory: 512Mi
          requests:
            cpu: 100m
            memory: 256Mi
      volumes:
      - name: tmp
        emptyDir: {}
```

There is an important tradeoff in `NET_BIND_SERVICE`. On Linux, the privileged-port threshold is defined per network namespace by the `net.ipv4.ip_unprivileged_port_start` sysctl (default `1024`); binding ports below that threshold requires root or `CAP_NET_BIND_SERVICE` (`capabilities(7)`). Even though a cluster or runtime can adjust that sysctl, binding high container ports (`8080`/`8443`) mapped from external ports `80`/`443` by the Kubernetes Service remains the portable pattern across default namespaces so you can keep `capabilities.drop: ["ALL"]` with zero added capabilities. Only add `NET_BIND_SERVICE` when a controller binary genuinely requires binding privileged ports, and mount minimal `emptyDir` volumes (Kubernetes temporary scratch space, such as `/tmp`) only where runtime logs show the proxy must write temporary files under `readOnlyRootFilesystem: true`.

Hardening also includes controller scope and blast radius. If a single controller watches every namespace, a permissive route in one tenant's namespace can affect a shared public edge. Separate `GatewayClass`/`IngressClass` instances, strict `allowedRoutes` namespace selectors on `Gateway` listeners, and admission policies restricting who can publish public routes all reduce blast radius.

`NetworkPolicy` enforcement depends on the cluster networking plugin (CNI). Kubernetes serves the `NetworkPolicy` API even when a CNI does not enforce it, so a valid manifest is not proof of isolation: audit all `NetworkPolicy` objects selecting the backend pods (`kubectl get networkpolicy -n production -o yaml`) to confirm no broader allow rule cancels out your restriction, and run both a negative connectivity test from a pod outside the controller namespace (expect failure) and a positive test through the edge controller (expect success) on your chosen CNI.

Resource requests and limits are also availability controls on an internet-facing proxy. Kubernetes uses resource requests for Pod scheduling decisions, and the Linux kernel enforces container memory limits with out-of-memory (OOM) kills. Tune requests and limits from observed traffic metrics on your selected controller so the proxy behaves predictably under load without avoidable scheduling starvation or OOMKills.

## Debugging Ingress Security Issues

Debugging edge security starts by identifying which layer rejected or mishandled the request. A browser certificate warning points toward TLS Secret keys (`tls.crt`/`tls.key`), hostname/SAN mismatch, chain order, or SNI issues. A 308 or 301 loop points toward redirect logic, forwarded protocol headers, or a load balancer terminating TLS ahead of the controller. A 403 at a sensitive path points toward an edge deny or authentication rule, while a 429 points toward rate limiting or client IP collapse behind a proxy.

Manifest and status inspection is the fastest first pass:

- **For Ingress**: `IngressStatus` exposes only `loadBalancer` (not condition arrays like Gateway API), so inspect `kubectl describe ingress <name> -n <ns>` for `ingressClassName`, hosts, paths, backend Service names, TLS Secret references, and **events**, pair that with controller logs, and run `kubectl get ingressclass` to confirm the target class and `(default)` marker.
- **For Gateway API**: inspect the exact status field for each object. On `kubectl describe gateway <name> -n <ns>`, read top-level `status.conditions` (`Accepted`, `Programmed`) and per-listener `status.listeners[].conditions` (`Accepted`, `Programmed`, `ResolvedRefs`, `Conflicted`—where missing cross-namespace `ReferenceGrant` objects surface as `RefNotPermitted`, missing `ca.crt` keys in `caCertificateRefs` ConfigMaps surface as `ResolvedRefs` reason `InvalidCACertificateRef`, and conflicting frontend validation on a shared Traefik EntryPoint surfaces as `FrontendValidationConflict`). On `kubectl describe httproute <name> -n <ns>`, read `status.parents[].conditions` (`Accepted`, `ResolvedRefs`—where rejected `allowedRoutes` attachment surfaces as `NotAllowedByListeners`, and unknown enum values surface as `UnsupportedValue`). Whether an Extended feature is actually enforced must still be confirmed from your controller's v1.7 conformance report and external probes.
- **For Secrets and ConfigMaps**: run `kubectl get secret <name> -n <ns> -o yaml` to confirm `type: kubernetes.io/tls` and keys `tls.crt`/`tls.key`, or inspect the CA ConfigMap/Secret for `ca.crt`.

Controller logs are essential for mTLS, rate limiting, and bypass investigations, but interpret missing entries carefully. A client certificate rejected at the TLS handshake leaves no backend application log because the request never reached the Service. Conversely, an absent controller access-log entry for a backend request is **only a clue** to edge bypass—not proof by itself—because access logging may be disabled (for example, Traefik disables access logs by default and drops headers by default), sampled, buffered, or handled by another controller replica. To prove or rule out a bypass, first enable controller access logging and prove one **successful positive correlation** using a field both controller and backend logs are configured to record—such as a unique path token under an allowed route prefix (for example `/api/edge-check-01`, recorded in both Traefik's `common` CLF access log and NGINX's default access log), or a custom header only after explicitly configuring both logs to emit it—before treating a missing controller entry for a separate request as diagnostic evidence.

External validation closes the loop because it tests what clients actually see. Distinguish **certificate inspection** from **trust and hostname verification**: `openssl s_client -connect <host>:443 -servername <host>` sets the TLS SNI extension (`-servername`) to inspect the presented certificate chain and SANs, **but by default `s_client` continues even when certificate verification fails**. To verify chain trust and hostname matching against your intended trust anchor and fail closed on errors, add `-verify_hostname <host> -verify_return_error -CAfile <ca.crt>` (or omit `-CAfile` to validate against the system trust store; note that OpenSSL `-verify_hostname` can match a Common Name when SANs are absent, so it proves hostname verification for the fixture's SAN-bearing certificate rather than enforcing SAN-only presence). Combine that with `curl -I` to confirm redirects and response headers, and pair external probes with an internal reachability test from a non-controller pod on the enforcing CNI to prove your `NetworkPolicy` blocks direct cross-pod backend access.

When debugging, change one layer at a time in request-path order: controller health and class binding, TLS Secret/listener identity, HTTP-to-HTTPS redirect and HSTS, frontend mTLS, response headers, rate limits, path exposure, backend `NetworkPolicy` (all policies selecting the backend), and controller `securityContext`.

## Worked Example: Hardening a Public API Edge

Exercise scenario: a platform team is asked to expose `api.example.com` for a production API that has public user traffic, a private `/metrics` endpoint, and a partner-only `/partner` route. The first draft uses a single `Ingress` backed by a legacy `ingress-nginx` controller, one TLS Secret, no HTTP redirect, no rate limit, and no `NetworkPolicy`. It responds over HTTPS in a browser, but the security review must decide what has to change before production launch.

The first decision is the controller lifecycle. Running `kubectl get pods --all-namespaces --selector app.kubernetes.io/name=ingress-nginx` confirms the draft relies on retired Ingress NGINX (no security patches since March 2026). The team moves the new production edge to an actively maintained Gateway API (`gateway.networking.k8s.io/v1`) controller whose v1.7 conformance report confirms support for Core plus the required Extended features (`HTTPRouteSchemeRedirect`, `HTTPRouteResponseHeaderModification`, and `GatewayFrontendClientCertificateValidation`).

The second decision is to separate user traffic from operational traffic. Removing an explicit `/metrics` route is **not** enough if a catch-all `PathPrefix: /` rule still forwards `/metrics` to the same backend port serving metrics. Instead, the team binds `/metrics` on a separate internal-only backend port (for example `:9090`) exposed exclusively through an internal monitoring `Service` that no public `HTTPRoute` references, and scopes the public `HTTPRoute` to explicit public API prefixes (such as `PathPrefix: /v1`) rather than `/`. That architectural split eliminates both catch-all forwarding and path-normalization bypasses at the public edge.

The third decision is the public transport baseline. The `Gateway` defines an `HTTP` listener on port 80 and an `HTTPS` listener on port 443 referencing a `kubernetes.io/tls` Secret with a SAN matching `api.example.com`. An `HTTPRoute` on `sectionName: http` applies a `RequestRedirect` (`scheme: https` via `HTTPRouteSchemeRedirect`, `statusCode: 301`), while the HTTPS `HTTPRoute` sets `Strict-Transport-Security` (after confirming every required subdomain supports HTTPS) via `ResponseHeaderModifier` (`HTTPRouteResponseHeaderModification`). Controller TLS settings enforce TLS 1.2 and TLS 1.3 only.

The fourth decision is how to protect `/partner`. Because partner identity must be proven before requests reach backend pods, the team places the partner API on a dedicated mTLS listener/port (or separate `Gateway`) with `spec.tls.frontend` referencing a `ConfigMap` containing the partner CA certificate (`ca.crt`) in `AllowValidOnly` mode, avoiding HTTP/2 connection coalescing across unauthenticated and authenticated hostnames. The lifecycle plan names who issues partner certificates, how expiry is monitored, and includes a staged overlap test on the chosen controller before relying on multi-CA rotation.

The fifth decision is browser and abuse protection. The `ResponseHeaderModifier` on the HTTPS `HTTPRoute` sets `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, and a tested `Content-Security-Policy` with clear ownership between edge and application. Rate limiting uses trusted proxy headers from the upstream load balancer so individual callers—not the shared load balancer IP—are throttled with HTTP `429 Too Many Requests`.

The sixth decision is backend isolation and controller hardening. Because Kubernetes pods are non-isolated for ingress by default, both the public API pods and the mTLS partner API pods receive `NetworkPolicy` rules allowing inbound TCP traffic only from the gateway controller namespace and proxy pods on the application port (plus an explicit ingress rule on port `9090` for the intended metrics scraper where internal metrics remain scraped), and the team audits all `NetworkPolicy` objects in the namespace to verify no other policy adds broader ingress rules (while accounting for Kubernetes's local-node exception and CNI-dependent `hostNetwork` behavior). The gateway proxy Deployment runs non-root with `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`, `capabilities.drop: ["ALL"]`, unprivileged container ports (`8080`/`8443`), and explicit CPU/memory requests and limits.

The finished review produces a concrete test plan: confirm zero retired `ingress-nginx` pods remain in production, verify HTTP-to-HTTPS 301 redirect and TLS 1.2/1.3 cipher scan, verify certificate trust and hostname verification (matching the fixture's SAN-bearing certificate) with `openssl s_client -connect api.example.com:443 -servername api.example.com -verify_hostname api.example.com -verify_return_error`, verify response headers with `curl -I`, run negative and positive mTLS client tests, test rate limits, verify `https://api.example.com/metrics` cannot serve metrics on the public host, run negative (non-controller debug pod blocked on every backend), metrics-scraper, and positive (edge path succeeds) `NetworkPolicy` tests on the enforcing CNI, and confirm a positive path-token correlation across enabled edge and backend logs before using missing entries as bypass evidence. The rollback plan stays targeted: revert an overly strict CSP to report-only or narrow a `NetworkPolicy` selector rather than deleting edge controls wholesale.

## Patterns & Anti-Patterns

Patterns in ingress security make the intended request path explicit, typed, and verifiable. Good teams run actively maintained controllers, prefer Gateway API's role separation (`Gateway` for TLS/listeners, `HTTPRoute` for app routing, `ReferenceGrant` for cross-namespace Secrets), enforce backend isolation with `NetworkPolicy`, and validate both externally and from inside the cluster.

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---|---|---|---|
| Gateway API role separation (`Gateway` + `HTTPRoute` + `ReferenceGrant`) | New production edges and migrations off retired Ingress NGINX | Separates operator TLS/mTLS ownership from app routing (`allowedRoutes` controls attachment; `ReferenceGrant` authorizes Secret refs) | Cleanly scales across multi-team clusters with scoped `allowedRoutes` namespace selectors |
| Typed filters (`RequestRedirect`, `ResponseHeaderModifier`) over snippets | Enforcing HTTP-to-HTTPS redirects and browser security headers | Schema-validated behavior with no raw proxy config injection surface | Verify Extended feature conformance (`HTTPRouteSchemeRedirect`, `HTTPRouteResponseHeaderModification`) on your selected controller |
| Edge controller plus audited `NetworkPolicy` | Narrowing cross-pod backend access to the edge controller | On an enforcing CNI with no broader allow policy, restricts direct cross-pod ClusterIP bypass (local-node traffic remains allowed; `hostNetwork` is CNI-dependent) | Requires accurate namespace/pod labels, full-namespace policy audits, and CNI testing |
| Gateway-level frontend mTLS (`spec.tls.frontend`) | Partner or administrative APIs requiring client cert proof | Mitigates HTTP/2 connection coalescing bypasses and rejects unauthenticated callers early | Verify `GatewayFrontendClientCertificateValidation` conformance and test multi-CA overlap support before rotation |
| External plus internal validation after changes | Any edge TLS, header, routing, or isolation update | Proves clients pass strict TLS trust and hostname verification and non-controller pods are blocked on the enforcing CNI | Automate checks (including `/metrics` non-exposure) in release pipelines |

Anti-patterns usually appear when routing success is mistaken for security success, or when legacy convenience features persist past end-of-life. A route that returns HTTP 200 may still run an unpatched retired controller, allow plaintext downgrade, leak metrics, or accept direct backend traffic.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|---|---|---|
| Deploying retired Ingress NGINX in new clusters | No releases, bugfixes, or CVE security patches after March 2026 | Migrate to Gateway API or an actively maintained Ingress controller |
| Only adding `spec.tls` to an `Ingress` | No standardized HTTP-to-HTTPS redirect, HSTS, or protocol floor; unmatched hosts fall back | Pair TLS Secrets with explicit redirects, HSTS, protocol baselines, or Gateway API `RequestRedirect` (on a controller supporting `HTTPRouteSchemeRedirect`) |
| Relying on edge controls without audited `NetworkPolicy` | Compromised in-cluster pods call the backend Service directly over plaintext | Restrict backend pod ingress to controller namespace/pod labels and port, audit all policies selecting the backend, and test on an enforcing CNI |
| Enabling arbitrary `-snippet` annotations | Any Ingress author can inject raw proxy directives into a shared edge | Use typed Gateway API filters (`ResponseHeaderModifier`, `RequestRedirect`) and keep `allow-snippet-annotations: "false"` on legacy clusters |
| Exposing `/metrics` behind a catch-all `PathPrefix: /` or fragile regex deny | Catch-all `/` still forwards `/metrics` if the backend serves it on the same port, and regex blocks fail on path normalization | Separate `/metrics` onto an internal-only backend port/Service (never referenced by public routes) or route only explicit public prefixes, and verify `/metrics` is unreachable publicly |
| Trusting unvalidated `X-Forwarded-For` headers | Attackers spoof source IPs to evade per-IP rate limits (or all users share one LB IP) | Trust forwarded headers only from known load balancer hops |

## Decision Framework

Choose controls by asking what must be true before a request reaches the application. Start with the failure mode you must prevent, pick the earliest enforceable control in the request path, and prove it from an attacker's perspective.

| Decision Question | Prefer This Control | Tradeoff to Check | Evidence That It Works |
|---|---|---|---|
| Starting a new cluster edge or replacing retired Ingress NGINX? | Gateway API (`gateway.networking.k8s.io/v1`) or an actively maintained Ingress controller | Gateway API requires installing CRDs and a controller conformant with needed Extended features | Zero retired `ingress-nginx` pods; `Gateway` `status.conditions` and `HTTPRoute` `status.parents[].conditions` report `Accepted=True` |
| Must every public client use encrypted transport? | `kubernetes.io/tls` Secret, HTTPS listener/`spec.tls`, `RequestRedirect` (`HTTPRouteSchemeRedirect`), HSTS, TLS 1.2/1.3 floor | HSTS `includeSubDomains` can break forgotten HTTP-only subdomains; verify `HTTPRouteSchemeRedirect` conformance | External check shows 301/308 redirect from HTTP and rejects obsolete TLS versions |
| Must only known clients call a sensitive API? | Frontend mTLS (`Gateway.spec.tls.frontend` with `ca.crt` ConfigMap on a conformant controller, or legacy `auth-tls-*` only on existing `ingress-nginx` clusters) | Client cert expiration causes outages without rotation tracking; multi-CA overlap is implementation-specific | Missing or expired client cert fails at edge before backend logs appear |
| Must edge-to-backend traffic stay encrypted too? | Gateway API `BackendTLSPolicy` (Extended) or scoped pod-to-pod encryption (Cilium cross-node / Istio mesh `STRICT`) | Requires backend certificates/CA trust management and verifying scope limits | Upstream handshake verifies backend SAN against trusted CA |
| Must browsers receive safer defaults without raw snippets? | Typed `HTTPRoute` `ResponseHeaderModifier` (`HTTPRouteResponseHeaderModification`) or app headers with clear ownership | Strict CSP can block legitimate app scripts if untested | `curl -I` shows expected headers without duplicates |
| Must cross-pod traffic be restricted to the edge controller? | `NetworkPolicy` allowing only edge controller pods on backend port, audited across all namespace policies | Wrong selectors break edge traffic; local-node traffic remains allowed and `hostNetwork` is CNI-dependent | Non-controller pod cannot connect to backend Service on enforcing CNI; edge request succeeds |
| Must edge compromise have limited blast radius? | Non-root `securityContext`, `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, unprivileged ports, `readOnlyRootFilesystem: true` | Proxy may need explicit `emptyDir` scratch mounts or unprivileged-port support | Controller Deployment runs healthy with reduced privileges |

## Did You Know?

- Kubernetes `Ingress` reached stable `networking.k8s.io/v1` status in Kubernetes 1.19 (with `v1beta1` removed in v1.22) and is now frozen (still GA with no plans for removal from Kubernetes, but no new development); Kubernetes recommends Gateway API (`gateway.networking.k8s.io/v1`) for new workloads. <!-- exam-version-literal: historical 1.19 1.22 -->
- Kubernetes SIG Network and the Security Response Committee announced the retirement of Ingress NGINX in November 2025, halting maintenance and security fixes in March 2026—and explicitly cited raw `-snippet` annotations as a major source of security flaws and technical debt.
- Gateway API places frontend client certificate validation (`spec.tls.frontend`) at the Gateway and port level rather than per route specifically to prevent HTTP/2 and TLS connection coalescing from letting a client reuse an unverified connection on a protected hostname.
- HSTS preload submission requires a valid certificate, HTTPS redirects, a long `max-age`, `includeSubDomains`, and the `preload` directive—and early TLS deprecation progressed in stages: the PCI SSC set a June 30, 2018 deadline to disable SSL and early TLS in favor of TLS 1.1 or higher (strongly encouraging TLS 1.2), and IETF RFC 8996 (March 2021) subsequently deprecated both TLS 1.0 and TLS 1.1.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---|---|---|
| Deploying retired Ingress NGINX in new clusters | Old tutorials and templates still pin `ingress-nginx` manifests | Audit with `kubectl get pods -A -l app.kubernetes.io/name=ingress-nginx` and migrate to Gateway API or a maintained Ingress controller |
| Writing nonexistent `nginx.ingress.kubernetes.io/hsts` annotations | Assuming every `ingress-nginx` ConfigMap option is also an Ingress annotation | In legacy `ingress-nginx`, HSTS is a controller ConfigMap key (`hsts`, `hsts-max-age`), not an Ingress annotation; in Gateway API, use `ResponseHeaderModifier` |
| Assuming `ReferenceGrant` alone attaches cross-namespace routes to a shared `Gateway` | Confusing Secret authorization with route attachment, or omitting `parentRefs[].namespace` | Add a scoped `allowedRoutes` namespace selector on the shared `Gateway` listeners (overriding the `Same` default) and set `parentRefs[].namespace` on the `HTTPRoute`; use a Secret-scoped `ReferenceGrant` (`spec.to[].name`) separately for cross-namespace `certificateRefs` |
| Mismatching `spec.tls[].hosts` and `spec.rules[].host` on Ingress | Leaving `host` blank on rules or mistyping the FQDN | Match the exact hostname in both `spec.tls[].hosts` and `spec.rules[].host`, and ensure the certificate SAN matches |
| Assuming one `NetworkPolicy` guarantees edge-only access without auditing siblings or CNI behavior | Overlooking additive policy union, local-node allowance, CNI-dependent `hostNetwork`, or non-enforcing CNIs | Audit all `NetworkPolicy` objects selecting the backend pods, verify CNI enforcement, and test both blocked non-controller pods and allowed edge paths |
| Removing an explicit `/metrics` route while keeping `PathPrefix: /` to the same backend port | Assuming omitting `/metrics` from the YAML blocks it even when `/` forwards every path to the backend | Bind `/metrics` on a separate internal-only backend port/Service (or route only explicit public prefixes such as `/api`), and verify `https://<host>/metrics` is not served |
| Hardening controller `securityContext` until pods crash-loop | Dropping all capabilities or setting `readOnlyRootFilesystem: true` without checking ports and scratch directories | Bind unprivileged ports (`8080`/`8443`) behind a Service (avoiding `CAP_NET_BIND_SERVICE`) and mount explicit `emptyDir` scratch volumes only where logs prove required |

## Quiz

<details><summary>Your team enabled TLS on an edge Gateway or Ingress, but an internal test pod can still call the backend Service over plain HTTP. What should you check first?</summary>

Check whether an enforcing CNI is active, whether a `NetworkPolicy` restricts backend Pod ingress to the edge controller's verified namespace and pod labels on the destination port, and whether **any other `NetworkPolicy` in the namespace** selects the same backend pods with broader allow rules (Kubernetes combines applicable allow rules additively). Also remember that traffic originating from the pod's own node is always allowed and `hostNetwork` behavior is CNI-dependent. Audit all policies (`kubectl get networkpolicy -n <ns> -o yaml`), verify the controller's namespace (`kubernetes.io/metadata.name`) and pod labels, and test both a non-controller pod (must fail) and the edge path (must succeed) on the chosen CNI.
</details>

<details><summary>During a late-2026 security audit, you discover a production cluster running community Ingress NGINX pods. Why is this a security finding even if HTTPS currently works, and what is your first verification command?</summary>

Kubernetes SIG Network and the Security Response Committee retired Ingress NGINX in March 2026 (announced November 2025). Although existing deployments keep functioning and installation artifacts remain available, there are no further releases, bugfixes, or security vulnerability patches—leaving an internet-facing proxy unmaintained against future CVEs. Audit running instances with `kubectl get pods --all-namespaces --selector app.kubernetes.io/name=ingress-nginx`, then plan migration to Gateway API (`gateway.networking.k8s.io/v1`) or an actively maintained Ingress controller.
</details>

<details><summary>A shared Gateway in namespace <code>edge-gateway</code> references Secret <code>myapp-tls</code> (<code>namespace: production</code>) and needs to accept <code>HTTPRoute</code>s from <code>production</code>, but both the Secret reference and route attachment fail. What two mechanisms are required?</summary>

Two separate cross-namespace controls are required: (1) for the TLS Secret, create a `ReferenceGrant` (`apiVersion: gateway.networking.k8s.io/v1`) in `production` whose `spec.from` allows `Gateway` (`gateway.networking.k8s.io`) from `edge-gateway` and whose `spec.to` allows `Secret` (`group: ""`) scoped specifically with `name: myapp-tls` (omitting `name` would expose every Secret in `production`); and (2) for route attachment, configure a scoped `allowedRoutes` namespace selector on the `Gateway` listeners (overriding the default `from: Same`) and set `parentRefs[].namespace: edge-gateway` on each `HTTPRoute` in `production`. Then confirm `ResolvedRefs=True` on Gateway `status.listeners[].conditions` and `Accepted=True` on HTTPRoute `status.parents[].conditions`.
</details>

<details><summary>How do you implement an HTTP-to-HTTPS redirect with typed Gateway API fields without controller-specific annotations, and what conformance check applies to <code>scheme: https</code>?</summary>

Configure a `Gateway` (`gateway.networking.k8s.io/v1`) with both an `HTTP` listener (port 80) and an `HTTPS` listener (port 443, `tls.mode: Terminate`, `certificateRefs` pointing to a `kubernetes.io/tls` Secret). Attach one `HTTPRoute` to `sectionName: http` with a `RequestRedirect` filter (`scheme: https`, `statusCode: 301`), and attach a second `HTTPRoute` to `sectionName: https` that forwards traffic to the backend Service. While `statusCode: 301` has **Core** support in Gateway API v1.7.0, the `scheme` field is **Extended** (`HTTPRouteSchemeRedirect`), so you must check the chosen controller's Gateway API v1.7 conformance report before relying on it.
</details>

<details><summary>A partner API protected by mTLS suddenly fails for one partner after a weekend certificate rotation. Where do you look before changing the backend application?</summary>

Inspect the partner's client certificate chain, expiration time, issuing CA, and the edge controller's trusted CA anchor—`spec.tls.frontend` `caCertificateRefs` (`ConfigMap` key `ca.crt`) in Gateway API, or `nginx.ingress.kubernetes.io/auth-tls-secret` if troubleshooting a legacy `ingress-nginx` cluster. For Gateway API, check the Gateway listener's `status.listeners[].conditions` (`ResolvedRefs` reason `InvalidCACertificateRef`) and controller logs; for `Ingress` (whose `IngressStatus` exposes `loadBalancer` rather than condition arrays), check `kubectl describe ingress` events and controller logs. An mTLS failure happens at the edge before the backend ever receives the request, so backend logs are typically empty. If the failure followed a CA rotation, also verify whether the controller supports multiple CA certificates in `ca.crt` (implementation-specific in Gateway API).
</details>

<details><summary>A public host exposes <code>/metrics</code> through the same backend Service as the user application behind a catch-all <code>PathPrefix: /</code> route. Why is deleting an explicit <code>/metrics</code> route insufficient, and what is the strongest fix?</summary>

Deleting a separate `/metrics` route does not stop public exposure if a catch-all `PathPrefix: /` (or Ingress `Prefix: /`) rule still forwards `/metrics` to the same backend port serving metrics—and edge regex deny rules remain fragile against path normalization mismatches. The strongest fix is to separate operational endpoints at the backend onto a dedicated internal-only port (for example `:9090`) exposed only through a separate internal monitoring `Service` that no public route references, or to route only explicit public prefixes (such as `/api`) when a backend shares a port, and verify externally that `https://<public-host>/metrics` cannot serve metrics.
</details>

<details><summary>You hardened the edge controller Deployment's <code>securityContext</code> and the pods now crash-loop. How do you debug without abandoning hardening?</summary>

Check pod events and container logs to see which exact privilege or write path failed. A `readOnlyRootFilesystem: true` setting often requires an explicit `emptyDir` scratch mount for `/tmp` or runtime cache files, and binding ports below the network namespace's `net.ipv4.ip_unprivileged_port_start` threshold (default `1024`, covering `80`/`443`) fails when `capabilities.drop: ["ALL"]` removes `CAP_NET_BIND_SERVICE`. Prefer reconfiguring the container to listen on unprivileged ports (`8080`/`8443`) mapped from `80`/`443` via its Kubernetes Service as the portable pattern rather than restoring root or broad capabilities.
</details>

## Hands-On Exercise

### Lab Prerequisites and Runnable Fixture

To run the full workflow end to end on a disposable cluster, prepare the following verified baseline:

- **Cluster & CNI**: A disposable Kubernetes cluster (such as `kind` with a `NetworkPolicy`-enforcing CNI like Calico or Cilium) matching the exam minor noted at the top of this module. Because `kind` provides no `LoadBalancer` implementation out of the box (unless you install Cloud Provider KIND or MetalLB separately), the Helm install below sets `service.spec.type=ClusterIP` and exposes all three Service ports (`80`, `443`, `9443`) through one deterministic `kubectl port-forward` session on unprivileged local ports (`18080`, `18443`, `19443`).
- **Gateway API v1.7.0 CRDs & Pinned Controller (Traefik Helm chart `43.0.0` / Traefik `v3.8.0`)**: Install the Gateway API **v1.7.0** Standard Channel CRDs and Traefik chart **`43.0.0`** (`appVersion: v3.8.0`, whose official Gateway API v1.7 conformance report passes Core plus `HTTPRouteSchemeRedirect`, `HTTPRouteResponseHeaderModification`, `GatewayFrontendClientCertificateValidation`, and `BackendTLSPolicy`). Because Traefik requires every `Gateway` listener port to match a configured EntryPoint container port—and reports `Conflicted` (`FrontendValidationConflict`) if two Gateways share one EntryPoint port with different frontend mTLS settings—configure three unprivileged EntryPoints (`web` `8000` -> Service `80`, `websecure` `8443` -> Service `443`, and dedicated `mtls` `9443` -> Service `9443`), enable `providers.kubernetesGateway`, enable `accessLog.enabled=true` (disabled by default in chart `43.0.0`, using Traefik's default `common` CLF format that records request paths while dropping headers by default), disable the chart's default `Gateway`, and wait for controller readiness before probing. Chart `43.0.0` creates `GatewayClass/traefik` automatically when `providers.kubernetesGateway.enabled=true` and `gatewayClass.enabled=true` (its default):

```bash
# 1. Install Gateway API v1.7.0 Standard Channel CRDs
kubectl apply -f https://github.com/kubernetes-sigs/gateway-api/releases/download/v1.7.0/standard-install.yaml

# 2. Install pinned Traefik chart 43.0.0 (appVersion v3.8.0) with ClusterIP Service,
#    access logs enabled, and matching unprivileged EntryPoint ports (8000/8443/9443)
helm repo add traefik https://traefik.github.io/charts && helm repo update
helm install traefik traefik/traefik \
  --version 43.0.0 \
  --namespace edge-gateway --create-namespace \
  --set service.spec.type=ClusterIP \
  --set accessLog.enabled=true \
  --set providers.kubernetesGateway.enabled=true \
  --set gateway.enabled=false \
  --set ports.web.port=8000 \
  --set ports.web.exposedPort=80 \
  --set ports.websecure.port=8443 \
  --set ports.websecure.exposedPort=443 \
  --set ports.mtls.port=9443 \
  --set ports.mtls.expose.default=true \
  --set ports.mtls.exposedPort=9443

# 3. Wait for Traefik readiness and confirm GatewayClass/traefik exists before probing
kubectl rollout status deployment/traefik -n edge-gateway --timeout=120s
kubectl get gatewayclass traefik

# 4. In a separate terminal, forward all three Traefik Service ports (80, 443, 9443)
#    to unprivileged local ports for every curl and openssl probe below
kubectl port-forward svc/traefik -n edge-gateway 18080:80 18443:443 19443:9443
```

```yaml
# Reference GatewayClass manifest (created automatically by chart 43.0.0 when gatewayClass.enabled=true;
# apply manually only if you disable gatewayClass.enabled)
apiVersion: gateway.networking.k8s.io/v1
kind: GatewayClass
metadata:
  name: traefik
spec:
  controllerName: traefik.io/gateway-controller
```

- **Fixture Workloads, Services, and Test Certificates**: Create the `production` namespace, deploy minimal `myapp` (serving `/api` on port `8080` behind public Service `myapp:80`, with `/metrics` isolated on internal port `9090` behind internal-only Service `myapp-metrics:9090`) and `secure-api` (serving `/partner` on port `8080` behind Service `secure-api:80`), and generate test certificates for `myapp.example.com`, `secure-api.example.com`, and a partner client CA + signed client cert:

```yaml
# Exercise fixture: backend ConfigMaps, Deployments, and Services in namespace production
apiVersion: v1
kind: ConfigMap
metadata:
  name: myapp-nginx-conf
  namespace: production
data:
  default.conf: |
    server {
      listen 8080;
      location /api { return 200 "myapp api ok\n"; }
      location / { return 404; }
    }
    server {
      listen 9090;
      location = /metrics { return 200 "myapp_up 1\n"; }
    }
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: myapp
  namespace: production
spec:
  replicas: 1
  selector:
    matchLabels:
      app: myapp
  template:
    metadata:
      labels:
        app: myapp
    spec:
      containers:
      - name: app
        image: nginxinc/nginx-unprivileged:1.27-alpine
        ports:
        - name: http
          containerPort: 8080
        - name: metrics
          containerPort: 9090
        volumeMounts:
        - name: conf
          mountPath: /etc/nginx/conf.d
      volumes:
      - name: conf
        configMap:
          name: myapp-nginx-conf
---
apiVersion: v1
kind: Service
metadata:
  name: myapp
  namespace: production
spec:
  selector:
    app: myapp
  ports:
  - name: http
    port: 80
    targetPort: 8080
---
# Internal-only metrics Service (never referenced by any public Ingress or HTTPRoute)
apiVersion: v1
kind: Service
metadata:
  name: myapp-metrics
  namespace: production
spec:
  selector:
    app: myapp
  ports:
  - name: metrics
    port: 9090
    targetPort: 9090
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: secure-api-nginx-conf
  namespace: production
data:
  default.conf: |
    server {
      listen 8080;
      location /partner { return 200 "partner api ok\n"; }
      location / { return 404; }
    }
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: secure-api
  namespace: production
spec:
  replicas: 1
  selector:
    matchLabels:
      app: secure-api
  template:
    metadata:
      labels:
        app: secure-api
    spec:
      containers:
      - name: api
        image: nginxinc/nginx-unprivileged:1.27-alpine
        ports:
        - name: http
          containerPort: 8080
        volumeMounts:
        - name: conf
          mountPath: /etc/nginx/conf.d
      volumes:
      - name: conf
        configMap:
          name: secure-api-nginx-conf
---
apiVersion: v1
kind: Service
metadata:
  name: secure-api
  namespace: production
spec:
  selector:
    app: secure-api
  ports:
  - name: http
    port: 80
    targetPort: 8080
```

```bash
# 1. Server TLS Secret for secure-api.example.com (in addition to myapp-tls created earlier)
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout api-tls.key -out api-tls.crt \
  -subj "/CN=secure-api.example.com" \
  -addext "subjectAltName=DNS:secure-api.example.com"
kubectl create secret tls api-tls --cert=api-tls.crt --key=api-tls.key -n production

# 2. Test client CA and signed partner client certificate for mtls-edge-gateway
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout ca.key -out ca.crt -subj "/CN=partner-client-ca"
openssl req -nodes -newkey rsa:2048 -keyout client.key -out client.csr \
  -subj "/CN=partner-client-01"
openssl x509 -req -in client.csr -CA ca.crt -CAkey ca.key -CAcreateserial \
  -out client.crt -days 365
kubectl create configmap partner-client-ca --from-file=ca.crt=ca.crt -n production
```

Work in `production`, verify every Kubernetes object's status and labels rather than assuming YAML syntax equals enforcement, and keep legacy `ingress-nginx` commands strictly separated from Gateway API resources.

- [ ] Audit a cluster for retired Ingress NGINX pods and inspect available `IngressClass` and `GatewayClass` resources (including any `(default)` marker), then verify your controller's Gateway API v1.7 conformance report for `HTTPRouteSchemeRedirect`, `HTTPRouteResponseHeaderModification`, and `GatewayFrontendClientCertificateValidation`.
- [ ] Create the `myapp-tls` `kubernetes.io/tls` Secret in `production` (SAN `DNS:myapp.example.com`) and bind it to a controller-neutral `networking.k8s.io/v1` `Ingress` (`ingressClassName: traefik`) without controller-specific annotations.
- [ ] Delete Task 2's `secure-ingress` so it does not compete with Gateway API routes for `myapp.example.com`, then apply `edge-gateway` (`8000`/`8443` EntryPoint listeners) with `myapp-http-redirect` and `myapp-https-route` (`PathPrefix: /api`, `ResponseHeaderModifier`), plus `mtls-edge-gateway` (dedicated `9443` EntryPoint, `api-tls`, `partner-client-ca`) wired explicitly to `secure-api-mtls-route`. Wait for both Gateways to report `Programmed=True`, then verify via `curl --connect-to` against the local `port-forward` ports (`18080`, `18443`, `19443`) that HTTP redirects `301` to `https://myapp.example.com/api`, `https://myapp.example.com/metrics` returns `404`, `https://secure-api.example.com:9443/partner` returns `200` with `client.crt`/`client.key`, and requests without a client certificate are rejected.
- [ ] Audit all `NetworkPolicy` resources in `production`, apply both `allow-myapp-from-edge-controller-only` (allowing `8080` from Traefik and `9090` from the `monitoring` `app=metrics-scraper` pod) and `allow-secure-api-from-edge-controller-only` (allowing `8080` from Traefik) using verified controller namespace and pod labels, test that a non-controller pod is blocked from `myapp`, `secure-api`, and `myapp-metrics`, test that the labeled `metrics-scraper` pod reaches `myapp-metrics:9090` (while still blocked from `myapp:80` and `secure-api:80`), verify both edge paths still succeed, and review the hardened controller `Deployment` `securityContext`.
- [ ] Debug simulated edge security failures across layers using `kubectl describe` (`Gateway` `status.listeners[].conditions`, `HTTPRoute` `status.parents[].conditions`, and `Ingress` events/controller logs), strict `openssl s_client` trust/hostname verification (`-connect 127.0.0.1:18443`, `-servername`, `-verify_hostname`, `-verify_return_error`, `-CAfile`), complete `curl -I --connect-to` probes, and a verified positive `/api/<token>` path correlation across enabled Traefik and NGINX access logs before treating missing controller entries as bypass evidence.

<details><summary>Solution guidance for task 1</summary>

Run `kubectl get pods --all-namespaces --selector app.kubernetes.io/name=ingress-nginx`, `kubectl get ingressclass`, and `kubectl get gatewayclass`. If `ingress-nginx` pods appear, flag them as end-of-life (retired March 2026, no further security fixes). Confirm whether a default `IngressClass` is marked `(default)` so developers cannot accidentally expose internal Services publicly by omitting `ingressClassName`, and verify on the Gateway API v1.7 conformance matrix that your selected `GatewayClass` controller (such as Traefik v3.8.0) supports `HTTPRouteSchemeRedirect`, `HTTPRouteResponseHeaderModification`, and `GatewayFrontendClientCertificateValidation`.
</details>

<details><summary>Solution guidance for task 2</summary>

Generate `tls.key`/`tls.crt` with `-addext "subjectAltName=DNS:myapp.example.com"`, create the `production` namespace, and run `kubectl create secret tls myapp-tls --cert=tls.crt --key=tls.key -n production`. Verify with `kubectl get secret myapp-tls -n production -o yaml` that `type` is `kubernetes.io/tls` and both `tls.crt` and `tls.key` exist. Apply the controller-neutral `networking.k8s.io/v1` `Ingress` with `spec.ingressClassName: traefik` (or your active class) and `myapp.example.com` matching in both `spec.tls[].hosts` and `spec.rules[].host`.
</details>

<details><summary>Solution guidance for task 3</summary>

First delete Task 2's `Ingress` (`kubectl delete ingress secure-ingress -n production`) so its Traefik Ingress router for `myapp.example.com` (`Prefix: /`) does not compete on the same EntryPoints with Task 3's Gateway API routes. Apply the fixture workloads/Services (`myapp`, `myapp-metrics`, `secure-api`) and test certificates (`myapp-tls`, `api-tls`, `partner-client-ca`, `client.crt`/`client.key`), then apply `edge-gateway` (`gateway.networking.k8s.io/v1`, listeners on Traefik EntryPoint ports `8000` and `8443`, `certificateRefs: myapp-tls`), `myapp-http-redirect` (`sectionName: http`, `RequestRedirect` `scheme: https`, `statusCode: 301`), `myapp-https-route` (`sectionName: https`, `PathPrefix: /api`, `ResponseHeaderModifier`), `mtls-edge-gateway` (dedicated `9443` EntryPoint, `api-tls`, `spec.tls.frontend.default.validation.caCertificateRefs: partner-client-ca`), and `secure-api-mtls-route` (`parentRefs: mtls-edge-gateway`, `sectionName: partner-https`, `hostnames: ["secure-api.example.com"]` -> Service `secure-api`). Wait for both Gateways to become ready (`kubectl wait --for=condition=Programmed gateway/edge-gateway gateway/mtls-edge-gateway -n production --timeout=120s`), ensure the single `kubectl port-forward svc/traefik -n edge-gateway 18080:80 18443:443 19443:9443` session from Prerequisites is running, and probe all three ports with `curl --connect-to` (which redirects only the TCP connection without changing the HTTP `Host` header, `Location` target, or TLS SNI/certificate hostname check): `curl -i --connect-to myapp.example.com:80:127.0.0.1:18080 http://myapp.example.com/api` (`301` with `Location: https://myapp.example.com/api`), `curl -i --cacert tls.crt --connect-to myapp.example.com:443:127.0.0.1:18443 https://myapp.example.com/api` (`200` `myapp api ok` with all five security headers), `curl -i --cacert tls.crt --connect-to myapp.example.com:443:127.0.0.1:18443 https://myapp.example.com/metrics` (`404`), `curl -i --cacert api-tls.crt --cert client.crt --key client.key --connect-to secure-api.example.com:9443:127.0.0.1:19443 https://secure-api.example.com:9443/partner` (`200` `partner api ok`), and `curl -i --cacert api-tls.crt --connect-to secure-api.example.com:9443:127.0.0.1:19443 https://secure-api.example.com:9443/partner` (rejected during the TLS handshake). If using the shared-Gateway variant (`edge-gateway` in namespace `edge-gateway`), configure both (a) a scoped `allowedRoutes` namespace selector on the `Gateway` listeners plus `parentRefs[].namespace: edge-gateway` on the `production` `HTTPRoute`s for route attachment, and (b) `certificateRefs[].namespace: production` plus a `ReferenceGrant` in `production` scoped with `spec.to[].name: myapp-tls` for the separate Secret reference.
</details>

<details><summary>Solution guidance for task 4</summary>

Inspect live labels with `kubectl get namespace --show-labels` and `kubectl get pods -A --show-labels`, and audit existing policies with `kubectl get networkpolicy -n production -o yaml` (since `NetworkPolicy` allow rules combine additively and pods without a selecting policy remain non-isolated for ingress by default). Create the scraper namespace (`kubectl create namespace monitoring`), then apply both `allow-myapp-from-edge-controller-only` (allowing TCP `8080` from verified Traefik labels `app.kubernetes.io/name: traefik` + `app.kubernetes.io/instance: traefik-edge-gateway` in `edge-gateway`, and TCP `9090` from `app: metrics-scraper` in `monitoring`) and `allow-secure-api-from-edge-controller-only` (allowing TCP `8080` from Traefik in `edge-gateway`). Verify all three paths on the enforcing CNI: (1) from a non-controller debug pod (`kubectl run netpol-debug --rm -i --restart=Never --image=nginxinc/nginx-unprivileged:1.27-alpine -n default -- sh -c 'curl -sf --max-time 3 http://myapp.production.svc.cluster.local/api || echo myapp-blocked; curl -sf --max-time 3 http://secure-api.production.svc.cluster.local/partner || echo secure-api-blocked; curl -sf --max-time 3 http://myapp-metrics.production.svc.cluster.local:9090/metrics || echo metrics-blocked'`), all three direct calls must fail (note that local-node traffic remains allowed and `hostNetwork` behavior is CNI-dependent); (2) from the allowed metrics scraper (`kubectl run metrics-scraper --rm -i --restart=Never --image=nginxinc/nginx-unprivileged:1.27-alpine -n monitoring --labels=app=metrics-scraper -- sh -c 'curl -sf --max-time 3 http://myapp-metrics.production.svc.cluster.local:9090/metrics; curl -sf --max-time 3 http://myapp.production.svc.cluster.local/api || echo myapp-blocked; curl -sf --max-time 3 http://secure-api.production.svc.cluster.local/partner || echo secure-api-blocked'`), `myapp-metrics:9090` must return `myapp_up 1` while `myapp:80` and `secure-api:80` remain blocked; and (3) re-run the external Task 3 `curl --connect-to` probes for both `https://myapp.example.com/api` and `https://secure-api.example.com:9443/partner` (with `client.crt`/`client.key`) to confirm both edge paths still succeed. Review the controller Deployment for `runAsNonRoot: true`, `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`, `capabilities.drop: ["ALL"]`, unprivileged container ports (`8080`/`8443`), explicit `emptyDir` scratch mounts, and CPU/memory requests and limits.
</details>

<details><summary>Solution guidance for task 5</summary>

Separate failures by layer and object schema. For `Ingress` (whose Kubernetes `IngressStatus` exposes `loadBalancer` rather than condition arrays—for example when troubleshooting Task 2's `secure-ingress` before deleting it), inspect `kubectl describe ingress <name> -n production` events and controller logs (`kubectl logs -n edge-gateway -l app.kubernetes.io/name=traefik`). For Gateway API, check `kubectl describe gateway edge-gateway mtls-edge-gateway -n production` for top-level `status.conditions` (`Accepted`, `Programmed`) and per-listener `status.listeners[].conditions` (`ResolvedRefs` reasons `RefNotPermitted` and `InvalidCACertificateRef`, or Traefik `Conflicted` reason `FrontendValidationConflict`), and check `kubectl describe httproute myapp-http-redirect myapp-https-route secure-api-mtls-route -n production` for `status.parents[].conditions` (`Accepted` reasons `NotAllowedByListeners` and `UnsupportedValue`, plus `ResolvedRefs`), always confirming Extended feature enforcement with external probes rather than relying on `Accepted=True` alone. Distinguish inspection (`openssl s_client -connect 127.0.0.1:18443 -servername myapp.example.com`) from strict trust and hostname verification (`openssl s_client -connect 127.0.0.1:18443 -servername myapp.example.com -verify_hostname myapp.example.com -verify_return_error -CAfile tls.crt`), and reuse complete Task 3 probes to inspect redirect and security headers: `curl -I --connect-to myapp.example.com:80:127.0.0.1:18080 http://myapp.example.com/api` and `curl -I --cacert tls.crt --connect-to myapp.example.com:443:127.0.0.1:18443 https://myapp.example.com/api`. To test for edge bypass, rely on a field both enabled logs actually record—Traefik chart `43.0.0` with `--set accessLog.enabled=true` logs request paths in its default `common` CLF format (while dropping request headers by default), and NGINX's default access log records `"$request"` to stdout. First prove one **positive correlation** with a unique path token under `/api`: send `curl -i --cacert tls.crt --connect-to myapp.example.com:443:127.0.0.1:18443 https://myapp.example.com/api/edge-check-01`, then confirm `edge-check-01` appears in **both** `kubectl logs -n edge-gateway -l app.kubernetes.io/name=traefik | grep edge-check-01` and `kubectl logs -n production -l app=myapp | grep edge-check-01`. Only after that positive correlation succeeds can an absent controller log entry for a distinct token seen in backend logs (such as `/api/edge-check-02`) serve as diagnostic evidence of edge bypass.
</details>

## Learner check

> A secure edge is only as trustworthy as its full request path: the controller must be actively maintained, the TLS Secret and host bindings must match (`spec.tls` on Ingress or `certificateRefs` + `ReferenceGrant` and `allowedRoutes` on Gateway), redirects and headers must use typed controls verified against controller conformance rather than raw proxy snippets, operational endpoints must be separated from public prefixes, and audited `NetworkPolicy` rules on an enforcing CNI must restrict direct cross-pod access to backend Services.

Before moving on, explain why running retired Ingress NGINX in production is a security risk even when HTTPS still works, how Gateway API separates route attachment (`allowedRoutes` + `parentRefs[].namespace`) from cross-namespace Secret authorization (`ReferenceGrant`), why `HTTPRoute` `scheme: https` requires checking controller conformance, and what Kubernetes `NetworkPolicy` caveats (additive policies, local-node allowance, CNI-dependent `hostNetwork`) you must check when isolating backend pods.

## Sources

- https://kubernetes.io/docs/concepts/services-networking/ingress/
- https://kubernetes.io/docs/concepts/services-networking/ingress-controllers/
- https://kubernetes.io/docs/concepts/services-networking/gateway/
- https://kubernetes.io/docs/concepts/configuration/secret/
- https://kubernetes.io/docs/concepts/services-networking/network-policies/
- https://kubernetes.io/docs/tasks/configure-pod-container/security-context/
- https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/
- https://kubernetes.io/docs/concepts/storage/volumes/
- https://kubernetes.io/docs/reference/using-api/deprecation-guide/
- https://kubernetes.io/docs/reference/generated/kubernetes-api/v1.37/
- https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/
- https://kind.sigs.k8s.io/docs/user/loadbalancer/
- https://gateway-api.sigs.k8s.io/docs/
- https://gateway-api.sigs.k8s.io/docs/implementations/versions/v1.7/
- https://gateway-api.sigs.k8s.io/guides/tls/
- https://gateway-api.sigs.k8s.io/guides/http-redirect-rewrite/
- https://gateway-api.sigs.k8s.io/guides/http-header-modifier/
- https://gateway-api.sigs.k8s.io/guides/getting-started/migrating-from-ingress/
- https://gateway-api.sigs.k8s.io/reference/api-spec/
- https://gateway-api.sigs.k8s.io/reference/api-types/tlsroute/
- https://doc.traefik.io/traefik/v3.8/reference/routing-configuration/kubernetes/gateway-api/
- https://doc.traefik.io/traefik/v3.8/reference/install-configuration/providers/kubernetes/kubernetes-gateway/
- https://doc.traefik.io/traefik/v3.8/observe/logs-and-access-logs/
- https://raw.githubusercontent.com/traefik/traefik-helm-chart/v43.0.0/traefik/values.yaml
- https://nginx.org/en/docs/http/ngx_http_log_module.html
- https://curl.se/docs/manpage.html
- https://www.kernel.org/doc/html/latest/networking/ip-sysctl.html
- https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed
- https://kubernetes.github.io/ingress-nginx/user-guide/nginx-configuration/annotations/
- https://kubernetes.github.io/ingress-nginx/user-guide/nginx-configuration/configmap/
- https://kubernetes.github.io/ingress-nginx/examples/auth/client-certs/
- https://cert-manager.io/docs/usage/ingress/
- https://docs.cilium.io/en/stable/security/network/encryption-wireguard/
- https://istio.io/latest/docs/concepts/security/
- https://docs.openssl.org/3.5/man1/openssl-s_client/
- https://docs.openssl.org/3.5/man1/openssl-verification-options/
- https://man7.org/linux/man-pages/man7/capabilities.7.html
- https://www.rfc-editor.org/rfc/rfc9525
- https://www.rfc-editor.org/rfc/rfc8996
- https://www.rfc-editor.org/rfc/rfc8446
- https://www.rfc-editor.org/rfc/rfc6797
- https://www.rfc-editor.org/rfc/rfc6585
- https://www.rfc-editor.org/rfc/rfc3986
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Strict-Transport-Security
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Content-Type-Options
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Frame-Options
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Forwarded-For
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Forwarded-Proto
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-XSS-Protection
- https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html
- https://hstspreload.org/
- https://blog.pcisecuritystandards.org/are-you-ready-for-30-june-2018-sayin-goodbye-to-ssl-early-tls

## Next Module

Next, continue to [Module 1.4: Node Metadata Protection](/k8s/cks/part1-cluster-setup/module-1.4-node-metadata/) to protect the cloud identity and instance metadata paths that edge components must never be able to abuse.
