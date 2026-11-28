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
> Updated for Kubernetes 1.37 (exam environment) on 2026-11-28, sources listed in the PR.

---

## What You'll Be Able to Do

- Configure controller-neutral Ingress TLS (`spec.tls` with a `kubernetes.io/tls` Secret) and evaluate HTTP-to-HTTPS redirect, HSTS, and certificate trust settings.
- Explain the March 2026 retirement of Ingress NGINX, audit clusters for retired controller workloads, and evaluate supported migration paths.
- Implement Gateway API (`gateway.networking.k8s.io/v1`) HTTPS listeners (`certificateRefs`), portable HTTP-to-HTTPS `RequestRedirect`, `ResponseHeaderModifier` security headers, and frontend/backend TLS controls.
- Evaluate edge controller `securityContext`, `NetworkPolicy` isolation, and backend Service exposure as a zero-trust boundary, and recognize legacy `ingress-nginx` settings where exam environments still reference them.
- Debug ingress and gateway TLS, redirect, mTLS, header, and backend bypass failures using manifests, controller logs, external probes, and internal reachability checks.

## Why This Module Matters

Hypothetical scenario: a team publishes a customer API through an edge controller and celebrates because the route works over HTTPS from the public internet. A week later, a tester reaches the same backend through an internal Service from a compromised debug pod, bypassing every header, redirect, rate limit, and mTLS rule attached to the edge. The TLS certificate was configured, but the boundary was not designed; the team protected one door while leaving an internal hallway open to any workload already inside the cluster.

Ingress and Gateway security matter because the edge controller is both a router and a policy enforcement point. It terminates TLS, parses HTTP, evaluates host and path rules, injects headers, may authenticate clients, and then forwards traffic to Services that often trust it implicitly. That combination makes it the place where many controls converge, but it also makes the controller a high-value target whose misconfiguration or unpatched software can expose private dashboards, internal metrics, or service-to-service APIs that were never meant to be internet reachable.

This module treats cluster ingress as an edge security architecture rather than a collection of controller annotations. The Kubernetes `Ingress` API (`networking.k8s.io/v1`) is stable and frozen, the community Ingress NGINX controller was retired in March 2026 with no further security fixes, and Kubernetes recommends Gateway API (`gateway.networking.k8s.io/v1`) as the modern successor. Because the CKS curriculum still tests setting up Ingress objects with TLS—and the Linux Foundation CKS allowed-resources list still includes NGINX Ingress Controller documentation—you will learn the controller-neutral Ingress TLS core first, then the Gateway API security path, then a clearly bounded legacy exam-compatibility reference for retired `ingress-nginx` annotations, and finally backend isolation and debugging.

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

Pause and predict: if a request reaches a backend pod without passing through the edge controller, which controls from the diagram still apply? TLS between the browser and edge no longer matters, HTTP security headers may never be added, rate limits may not run, and mTLS checks are skipped completely. That is why this module keeps returning to the same operational rule: edge policy must be paired with backend `NetworkPolicy` isolation, or the edge policy becomes optional.

The routing object itself is also only part of the security story. The controller Deployment, ConfigMap or policy CRDs, Services, TLS Secrets, `ReferenceGrant` or admission rules, and `NetworkPolicy` all influence the real boundary. A secure review therefore follows the request from the client to the controller, from the controller to the Service, and from the Service to selected pods, then checks whether any side route can avoid the intended decision point.

Host and path matching deserve particular attention because they are the logic that decides which backend receives a request after the controller has accepted it. A wildcard host can be convenient during migration, but it widens the set of names that reach the controller and may route to an application that assumes a narrower origin. A `Prefix` (Ingress) or `PathPrefix` (Gateway API) path is easier to reason about than a complex regular expression, yet it still needs testing for trailing slashes and encoded path variants. The safest design keeps public hosts explicit, keeps sensitive operational routes out of public hosts, and validates the exact request forms attackers are likely to try.

Class selection is another boundary that often gets ignored during security reviews. Multiple controllers may watch different `IngressClass` or `GatewayClass` values so platform teams can separate public internet traffic from internal-only traffic. Since Kubernetes 1.36, `kubectl get ingressclass` displays a `(default)` marker next to the default `IngressClass`, making default-class auditing straightforward. If developers can omit `ingressClassName` and inherit a shared public default without review, a private service can accidentally land on the internet edge. Every Ingress should declare an approved `ingressClassName`, and in Gateway API, cluster operators own the `Gateway` listeners while `allowedRoutes` and `ReferenceGrant` govern who can attach to them.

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

1. **Migrate to Gateway API (`gateway.networking.k8s.io/v1`)**: The Kubernetes project recommends using Gateway API instead of Ingress. Gateway API separates infrastructure (`GatewayClass`), cluster-operator edge listeners and TLS (`Gateway`), and application developer routing (`HTTPRoute`), replacing controller-specific annotations with typed, portable fields.
2. **Switch to an actively maintained Ingress controller**: The `Ingress` API (`networking.k8s.io/v1`) itself has been **frozen**—it remains generally available with GA stability guarantees and no plans for removal, but it receives no new features or updates. If you must keep existing `Ingress` manifests temporarily, move to an actively maintained controller listed in the Kubernetes Ingress Controllers documentation rather than staying on retired Ingress NGINX.

## Controller-Neutral Ingress TLS and Certificate Trust

The CKS curriculum explicitly requires you to *"Properly set up Ingress objects with TLS."* Mastering the controller-neutral `networking.k8s.io/v1` `Ingress` contract ensures your manifests work on any compliant Ingress controller and gives you the foundation needed for both exam tasks and legacy migrations.

Per the Kubernetes Ingress specification, an `Ingress` object secures external traffic by referencing a Kubernetes `Secret` of type `kubernetes.io/tls` that lives in the **same namespace** as the `Ingress` and contains two required keys: `tls.crt` (the PEM-encoded certificate chain) and `tls.key` (the matching private key). The `Ingress` API supports a single TLS port (443), multiplexes multiple hostnames on that port via SNI, and assumes **TLS termination at the ingress point**—meaning traffic from the controller to the backend Service and Pods is plaintext unless you add backend or mesh encryption.

For production, automate certificate issuance and rotation through a trusted certificate authority using a controller such as cert-manager. For a lab or isolated test environment, a self-signed certificate lets you verify the mechanics of TLS Secrets and `spec.tls` references without waiting for public DNS. Include a Subject Alternative Name (`subjectAltName`) extension matching the hostname, because modern TLS clients verify SAN entries rather than relying solely on the legacy Common Name (`CN`):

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
  ingressClassName: example-ingress # Match an active IngressClass from `kubectl get ingressclass`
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

Strong transport baselines—restricting protocols to TLS 1.2 and TLS 1.3, preferring strong authenticated ciphers, and enabling HSTS—should be centralized at the controller or Gateway layer rather than improvised per application. Cipher names look dense, but they encode real security properties: `ECDHE` provides ephemeral key exchange for forward secrecy (so a future server private-key leak does not decrypt previously recorded sessions), and `GCM` provides authenticated encryption (confidentiality plus tamper detection in one mode). For HSTS, remember that `includeSubDomains` and `preload` are sticky in browsers: enabling them on a parent domain before every subdomain supports HTTPS can lock users out of forgotten HTTP-only services.

Certificate rotation should be tested before the first urgent renewal. A sound rotation check proves that the controller detects Secret updates, reloads without dropping healthy traffic, and serves the new certificate chain for the expected host. Redirect loops are a separate TLS failure mode: they commonly appear when a cloud load balancer terminates TLS, forwards plain HTTP to the in-cluster controller, and the controller keeps issuing HTTPS redirects because it does not trust or parse the forwarded protocol header (`X-Forwarded-Proto`). Fixing that requires trusted proxy configuration, never disabling HTTPS redirects.

Finally, be explicit about **edge termination versus end-to-end encryption**. Standard Ingress terminates TLS at the edge and forwards plaintext HTTP to backend Pods. When traffic crosses sensitive boundaries or multi-tenant namespaces, pair edge termination with backend TLS (such as Gateway API `BackendTLSPolicy`) or cluster-wide pod-to-pod encryption (Cilium or Istio).

## Gateway API TLS Listeners, Redirects, and Edge Policies

Gateway API (`gateway.networking.k8s.io/v1`, bundle v1.7 as of late 2026) is the Kubernetes project's official successor to `Ingress`. Its resources are installed as Custom Resource Definitions (CRDs) and fulfilled by a conformant Gateway controller. From a security perspective, Gateway API solves three chronic Ingress weaknesses:

1. **Role-oriented boundaries**: Infrastructure providers define `GatewayClass`, cluster operators own the `Gateway` (listeners, ports, TLS certificates, and frontend mTLS), and application teams own `HTTPRoute` objects (host/path routing and backend Services). Developers no longer edit the object that controls cluster-wide TLS termination.
2. **Typed security controls instead of raw annotations**: HTTPS termination, HTTP-to-HTTPS redirects (`RequestRedirect`), security response headers (`ResponseHeaderModifier`), frontend client certificate validation, and upstream `BackendTLSPolicy` are first-class schema fields rather than controller-specific annotations or raw proxy snippets.
3. **Explicit cross-namespace trust**: A `Gateway` cannot read a TLS `Secret` in another namespace unless the Secret's namespace explicitly permits it with a `ReferenceGrant`.

### HTTPS Listeners and `certificateRefs`

In Gateway API, downstream TLS is configured on individual `listeners` inside a `Gateway` (`apiVersion: gateway.networking.k8s.io/v1`). An HTTPS listener sets `protocol: HTTPS`, `port: 443`, `tls.mode: Terminate` (the default when omitted), and `tls.certificateRefs` pointing to the same `kubernetes.io/tls` Secret (`myapp-tls`) you created earlier. If you want TLS passthrough instead of edge termination—so the Gateway routes on SNI without decrypting the stream—use `protocol: TLS`, `tls.mode: Passthrough`, and a `TLSRoute` (Standard Channel since Gateway API v1.5.0).

To enforce **HTTP-to-HTTPS redirect** portably across Gateway API implementations, define both an `HTTP` listener (port 80) and an `HTTPS` listener (port 443) on the `Gateway`:

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: edge-gateway
  namespace: production
spec:
  gatewayClassName: example-gateway-class # Match an installed GatewayClass in your cluster
  listeners:
  - name: http
    protocol: HTTP
    port: 80
    hostname: myapp.example.com
  - name: https
    protocol: HTTPS
    port: 443
    hostname: myapp.example.com
    tls:
      mode: Terminate
      certificateRefs:
      - kind: Secret
        group: ""
        name: myapp-tls
```

If the `Gateway` runs in a shared `edge-gateway` namespace while `myapp-tls` lives in `production`, the `Gateway` listener must set `namespace: production` in `certificateRefs`, and the controller rejects the cross-namespace reference until the `production` namespace contains a `ReferenceGrant` (`apiVersion: gateway.networking.k8s.io/v1`) authorizing that read. Always set `spec.to[].name` to the specific Secret name—omitting `name` grants access to *every* Secret in the target namespace:

```yaml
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

### Portable HTTP-to-HTTPS Redirect and Security Headers with `HTTPRoute`

Next, attach two `HTTPRoute` resources (`apiVersion: gateway.networking.k8s.io/v1`) to the `Gateway` using `parentRefs[].sectionName`:

1. The `http` route catches plaintext traffic on port 80 and returns a `301` redirect to `https` using the built-in `RequestRedirect` filter—no controller-specific annotation required.
2. The `https` route forwards traffic on port 443 to the `myapp` Service and sets browser security headers—including HSTS—using the typed `ResponseHeaderModifier` filter (an Extended Support feature in Gateway API v1, `HTTPRouteResponseHeaderModification`):

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: myapp-http-redirect
  namespace: production
spec:
  parentRefs:
  - name: edge-gateway
    sectionName: http
  hostnames:
  - myapp.example.com
  rules:
  - filters:
    - type: RequestRedirect
      requestRedirect:
        scheme: https
        statusCode: 301
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: myapp-https-route
  namespace: production
spec:
  parentRefs:
  - name: edge-gateway
    sectionName: https
  hostnames:
  - myapp.example.com
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /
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

Because `RequestRedirect` and `ResponseHeaderModifier` are validated by the Gateway API schema, cluster operators can enforce redirects and headers consistently without ever enabling dangerous raw proxy snippet injection.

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

In Gateway API, frontend client certificate validation (`GatewayFrontendClientCertificateValidation`, an Extended Support feature in the Standard Channel since Gateway API v1.5.0) is configured at the **Gateway level** under `spec.tls.frontend`—globally for all HTTPS listeners or overridden `perPort`—rather than per route. Gateway API deliberately uses Gateway/port scoping to mitigate HTTP/2 and TLS connection coalescing attacks, where a connection established for one hostname could otherwise be reused for another hostname on the same port and bypass per-route client certificate checks.

Store the PEM-encoded client CA bundle in a `ConfigMap` under the key `ca.crt` (the key required by `FrontendTLSValidation.caCertificateRefs`), and reference it in `Gateway.spec.tls.frontend`:

```bash
# Store the public CA certificate that signs trusted partner client certificates
# Gateway API FrontendTLSValidation requires the CA bundle under key 'ca.crt'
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
  gatewayClassName: example-gateway-class
  tls:
    frontend:
      default:
        validation:
          mode: AllowValidOnly # Default: reject clients without a valid cert signed by partner-client-ca
          caCertificateRefs:
          - kind: ConfigMap
            group: ""
            name: partner-client-ca
  listeners:
  - name: partner-https
    protocol: HTTPS
    port: 443
    hostname: secure-api.example.com
    tls:
      mode: Terminate
      certificateRefs:
      - kind: Secret
        group: ""
        name: api-tls
```

Keep `mode: AllowValidOnly` unless you have an explicit, audited reason to use `AllowInsecureFallback` (which accepts missing or invalid client certificates and delegates rejection to the backend). If the referenced `ConfigMap` is missing or lacks a `ca.crt` key, the controller sets the listener condition reason to `InvalidCACertificateRef` and refuses to serve invalid trust policy silently.

### Upstream (Edge-to-Backend) TLS with `BackendTLSPolicy`

Terminating TLS at the Gateway protects the client-to-Gateway leg, while `BackendTLSPolicy` (`apiVersion: gateway.networking.k8s.io/v1`, Standard Channel since Gateway API v1.4.0) secures the upstream Gateway-to-Service leg (terminate and re-encrypt). `BackendTLSPolicy` names the target backend `Service`, the expected backend SNI `hostname`, and either explicit `caCertificateRefs` (a ConfigMap containing the backend CA) or `wellKnownCACertificates: "System"`:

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

Client certificate identity is authentication, not complete authorization. A valid partner certificate proves the caller holds a private key issued under a trusted CA, not which tenant, API scope, or operation the caller may invoke. And CA rotation is the hardest lifecycle event: concatenate old and new CA certificates in `ca.crt` during the overlap window, issue new client certificates before removing the old trust anchor, and verify that stale clients fail only after the planned cutoff.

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

Each header answers a different browser question. `X-Frame-Options` controls framing and clickjacking exposure. `X-Content-Type-Options: nosniff` stops browsers from reinterpreting uploads or static assets as executable MIME types. Content Security Policy (CSP) is broader and more delicate because a strict policy can block legitimate scripts or styles if not staged against the application's actual assets. Do not treat `X-XSS-Protection` as a modern baseline: it is deprecated and non-standard, so build around CSP and safe output handling instead.

Prefer typed header controls—such as Gateway API `ResponseHeaderModifier` (`set:` to avoid duplicating headers)—over raw proxy configuration snippets. Raw snippet annotations (like legacy `ingress-nginx` `configuration-snippet` and `server-snippet`) inject arbitrary proxy directives into generated configuration, expanding any Ingress writer's blast radius to the shared controller process.

> **Pause and predict**: Your edge controller uses TLS 1.2 minimum for all traffic. A compliance audit now requires enforcing TLS 1.3 _only_ for a specific, highly sensitive API endpoint. What percentage of your legitimate clients might this break, and what would be your phased migration plan to implement such a strict requirement without causing a widespread outage? Consider client libraries, TLS telemetry, and separate listeners or hostnames.

Header ownership should be written down because both the application and the edge can set response headers. If the application sets one CSP and the controller appends another, browser enforcement can become stricter than either team expected. A sound review names the owner for each header and verifies responses on normal paths, redirects, and error pages.

**Rate limiting** protects availability and raises the cost of brute-force attacks. Because neither `Ingress` nor core Gateway API v1 defines a universal built-in rate-limit object, implementations provide typed rate-limit policies (or controller-specific configuration). Regardless of implementation, the decisive security property is **client identity**: if the controller sees every caller as the upstream cloud load balancer's IP because forwarded headers (`X-Forwarded-For` or PROXY protocol) are misconfigured, a per-IP limit throttles all users together; if the controller blindly trusts `X-Forwarded-For` from the open internet, attackers spoof arbitrary IPs to bypass the limit. Return `429 Too Many Requests` clearly, and use application or API-gateway quotas when thresholds must reflect user accounts, tenants, or expensive operations.

**Sensitive paths** (`/admin`, `/metrics`, `/health`, `/debug`) need a separate review because edge path-deny rules often fail through normalization differences—encoded characters, trailing slashes, or repeated separators where the proxy and backend parse the URI differently.

Which approach would you choose here and why: deny sensitive paths at the edge, require external authentication, or remove the route from the public host entirely? Deny rules are fragile against path normalization mismatches. External authentication is flexible for genuine administrative UIs, provided it **fails closed** when the auth service is unreachable and uses TLS on the auth call itself. **Removing the route from the public host entirely** is strongest for operational endpoints like `/metrics` or `/debug`, exposing them only on an internal Service or private controller class so there is no public edge decision to bypass.

## Legacy Exam Compatibility: Retired Ingress NGINX Annotations

> **Warning — Retired Software (Do Not Use for New Production Workloads)**: Community Ingress NGINX entered end-of-life in **March 2026** and receives no releases, bugfixes, or security patches. This short reference exists **solely** because the Linux Foundation CKS Allowed Resources page (`https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed`, verified 2026-11-28) still lists NGINX Ingress Controller documentation (`https://kubernetes.github.io/ingress-nginx/user-guide/nginx-configuration/`) for exam tasks, and you may encounter legacy `ingress-nginx` manifests during exam scenarios or production migrations.

If an exam cluster or legacy migration still runs `ingress-nginx`, keep two critical distinctions straight:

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

For a legacy `ingress-nginx` mTLS task in an exam environment, create the CA Secret and bind the verified `auth-tls-*` annotations on a `networking.k8s.io/v1` Ingress:

```bash
# Legacy ingress-nginx mTLS CA Secret (requires key 'ca.crt')
kubectl create secret generic ca-secret \
  --from-file=ca.crt=ca.crt \
  -n production
```

```yaml
# Legacy ingress-nginx exam-compatibility example (do NOT deploy ingress-nginx for new production clusters)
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

Ingress and Gateway rules protect only traffic that actually reaches the edge controller. Kubernetes Services remain reachable inside the cluster unless another control says otherwise, so a compromised pod in the same network plane can connect directly to backend ClusterIPs. `NetworkPolicy` (`apiVersion: networking.k8s.io/v1`) turns the intended edge route into an enforced route by allowing selected backend pods to receive traffic only from the edge controller pods and only on the expected port.

This is where labels become security-critical. The `namespaceSelector` and `podSelector` must match the actual controller namespace and pod labels running in your cluster, not labels you guessed. If the labels are wrong, the policy may block all external traffic and look like an application outage, or select nothing useful and leave the bypass open. Always inspect labels first with `kubectl get namespace --show-labels` and `kubectl get pods -A --show-labels` (for example, adjusting `edge-gateway` and `app.kubernetes.io/component: gateway-proxy` to your Gateway controller or legacy `ingress-nginx` labels):

```yaml
# Restrict pods labeled 'app: myapp' in 'production' so only the edge controller pods can reach port 80
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-from-edge-controller-only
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
          app.kubernetes.io/component: gateway-proxy # Verify actual controller pod labels
    ports:
    - protocol: TCP
      port: 80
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

There is an important tradeoff in `NET_BIND_SERVICE`. Prefer binding unprivileged container ports (`8080`/`8443`) and letting the Kubernetes Service map external ports `80`/`443` so you can keep `capabilities.drop: ["ALL"]` with zero added capabilities. Only add `NET_BIND_SERVICE` when a controller image genuinely cannot bind high ports, and mount minimal `emptyDir` volumes (such as `/tmp`) for proxies that write temporary runtime state under `readOnlyRootFilesystem: true`.

Hardening also includes controller scope and blast radius. If a single controller watches every namespace, a permissive route in one tenant's namespace can affect a shared public edge. Separate `GatewayClass`/`IngressClass` instances, strict `allowedRoutes` namespace selectors on `Gateway` listeners, and admission policies restricting who can publish public routes all reduce blast radius.

`NetworkPolicy` enforcement depends on the cluster networking plugin (CNI). Kubernetes serves the `NetworkPolicy` API even when a CNI does not enforce it, so a valid manifest is not proof of isolation: always run one negative connectivity test from a pod outside the controller namespace (expect failure) and one positive test through the edge controller (expect success).

Resource requests and limits are also security controls on an internet-facing proxy. Without a CPU request, scheduling contention degrades availability; without a memory limit, a request-buffering spike can pressure the node. Tune limits from observed metrics so the proxy fails predictably under stress without self-inflicted OOMKills.

## Debugging Ingress Security Issues

Debugging edge security starts by identifying which layer rejected or mishandled the request. A browser certificate warning points toward TLS Secret keys (`tls.crt`/`tls.key`), hostname/SAN mismatch, chain order, or SNI issues. A 308 or 301 loop points toward redirect logic, forwarded protocol headers, or a load balancer terminating TLS ahead of the controller. A 403 at a sensitive path points toward an edge deny or authentication rule, while a 429 points toward rate limiting or client IP collapse behind a proxy.

Manifest and status inspection is the fastest first pass:

- **For Ingress**: run `kubectl describe ingress <name> -n <ns>` to verify `ingressClassName`, hosts, paths, backend Service names, TLS Secret references, and controller events, and `kubectl get ingressclass` to confirm the target class and `(default)` marker.
- **For Gateway API**: run `kubectl describe gateway <name> -n <ns>` and `kubectl describe httproute <name> -n <ns>` and read `status.conditions` (`Accepted`, `Programmed`, `ResolvedRefs`). Missing cross-namespace `ReferenceGrant` objects or missing `ca.crt` keys in `caCertificateRefs` ConfigMaps surface explicitly in listener conditions (such as `InvalidCACertificateRef`).
- **For Secrets and ConfigMaps**: run `kubectl get secret <name> -n <ns> -o yaml` to confirm `type: kubernetes.io/tls` and keys `tls.crt`/`tls.key`, or inspect the CA ConfigMap/Secret for `ca.crt`.

Controller logs are decisive for mTLS and rate limiting. A client certificate rejected by the controller leaves no backend application log because the request never reached the Service. A backend bypass produces the exact opposite signature: application logs show a request with no matching entry in controller access logs, proving traffic entered directly via ClusterIP or another controller.

External validation closes the loop because it tests what clients actually see. Use `curl -I` and `openssl s_client -connect <host>:443 -servername <host>` (plus external TLS scanners where authorized) to confirm presented certificates, SANs, protocol versions, HTTP-to-HTTPS redirects, and response headers. Pair that with an internal reachability test from a non-controller pod to prove your `NetworkPolicy` blocks direct backend access.

When debugging, change one layer at a time in request-path order: controller health and class binding, TLS Secret/listener identity, HTTP-to-HTTPS redirect and HSTS, frontend mTLS, response headers, rate limits, path exposure, backend `NetworkPolicy`, and controller `securityContext`.

## Worked Example: Hardening a Public API Edge

Exercise scenario: a platform team is asked to expose `api.example.com` for a production API that has public user traffic, a private `/metrics` endpoint, and a partner-only `/partner` route. The first draft uses a single `Ingress` backed by a legacy `ingress-nginx` controller, one TLS Secret, no HTTP redirect, no rate limit, and no `NetworkPolicy`. It responds over HTTPS in a browser, but the security review must decide what has to change before production launch.

The first decision is the controller lifecycle. Running `kubectl get pods --all-namespaces --selector app.kubernetes.io/name=ingress-nginx` confirms the draft relies on retired Ingress NGINX (no security patches since March 2026). The team moves the new production edge to an actively maintained Gateway API (`gateway.networking.k8s.io/v1`) controller so TLS, redirects, headers, and mTLS use typed, supported APIs.

The second decision is to separate user traffic from operational traffic. The `/metrics` endpoint is for operators, not public users, so the team removes `/metrics` from the public `HTTPRoute` entirely and keeps it reachable only via an internal Service for the monitoring namespace. That single choice eliminates an entire class of path-normalization bypasses at the public edge.

The third decision is the public transport baseline. The `Gateway` defines an `HTTP` listener on port 80 and an `HTTPS` listener on port 443 referencing a `kubernetes.io/tls` Secret with a SAN matching `api.example.com`. An `HTTPRoute` on `sectionName: http` applies a `RequestRedirect` (`scheme: https`, `statusCode: 301`), while the HTTPS `HTTPRoute` sets `Strict-Transport-Security` (after confirming every required subdomain supports HTTPS) via `ResponseHeaderModifier`. Controller TLS settings enforce TLS 1.2 and TLS 1.3 only.

The fourth decision is how to protect `/partner`. Because partner identity must be proven before requests reach backend pods, the team places the partner API on a dedicated mTLS listener/port (or separate `Gateway`) with `spec.tls.frontend` referencing a `ConfigMap` containing the partner CA bundle (`ca.crt`) in `AllowValidOnly` mode, avoiding HTTP/2 connection coalescing across unauthenticated and authenticated hostnames. The lifecycle plan names who issues partner certificates, how expiry is monitored, and how old CA anchors are removed after rotation.

The fifth decision is browser and abuse protection. The `ResponseHeaderModifier` on the HTTPS `HTTPRoute` sets `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, and a tested `Content-Security-Policy` with clear ownership between edge and application. Rate limiting uses trusted proxy headers from the upstream load balancer so individual callers—not the shared load balancer IP—are throttled with HTTP 429.

The sixth decision is backend isolation and controller hardening. The API pods receive a `NetworkPolicy` allowing inbound TCP traffic only from the gateway controller namespace and proxy pods on the application port. The gateway proxy Deployment runs non-root with `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`, `capabilities.drop: ["ALL"]`, unprivileged container ports (`8080`/`8443`), and explicit CPU/memory limits.

The finished review produces a concrete test plan: confirm zero retired `ingress-nginx` pods remain in production, verify HTTP-to-HTTPS 301 redirect and TLS 1.2/1.3 cipher scan, verify response headers with `curl -I`, run negative and positive mTLS client tests, test rate limits, verify `/metrics` is absent on the public host, run an internal bypass test from a debug pod (expect blocked by `NetworkPolicy`), and correlate edge logs with backend logs. The rollback plan stays targeted: revert an overly strict CSP to report-only or narrow a `NetworkPolicy` selector rather than deleting edge controls wholesale.

## Patterns & Anti-Patterns

Patterns in ingress security make the intended request path explicit, typed, and verifiable. Good teams run actively maintained controllers, prefer Gateway API's role separation (`Gateway` for TLS/listeners, `HTTPRoute` for app routing, `ReferenceGrant` for cross-namespace Secrets), enforce backend isolation with `NetworkPolicy`, and validate both externally and from inside the cluster.

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---|---|---|---|
| Gateway API role separation (`Gateway` + `HTTPRoute` + `ReferenceGrant`) | New production edges and migrations off retired Ingress NGINX | Separates operator TLS/mTLS ownership from app routing and requires explicit cross-namespace grants | Cleanly scales across multi-team clusters with `allowedRoutes` |
| Typed filters (`RequestRedirect`, `ResponseHeaderModifier`) over snippets | Enforcing HTTP-to-HTTPS redirects and browser security headers | Schema-validated behavior with no raw proxy config injection surface | Portable across conformant Gateway API controllers |
| Edge controller plus `NetworkPolicy` | Backends must receive traffic only through the edge | Direct ClusterIP access cannot bypass TLS, headers, mTLS, or rate limits | Requires accurate namespace and pod labels for the controller |
| Gateway-level frontend mTLS (`spec.tls.frontend`) | Partner or administrative APIs requiring client cert proof | Mitigates HTTP/2 connection coalescing bypasses and rejects unauthenticated callers early | Needs CA bundle rotation, monitoring, and revocation procedures |
| External plus internal validation after changes | Any edge TLS, header, routing, or isolation update | Proves clients see expected edge policy and internal pods cannot bypass it | Automate checks for critical hosts in release pipelines |

Anti-patterns usually appear when routing success is mistaken for security success, or when legacy convenience features persist past end-of-life. A route that returns HTTP 200 may still run an unpatched retired controller, allow plaintext downgrade, leak metrics, or accept direct backend traffic.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|---|---|---|
| Deploying retired Ingress NGINX in new clusters | No releases, bugfixes, or CVE security patches after March 2026 | Migrate to Gateway API or an actively maintained Ingress controller |
| Only adding `spec.tls` to an `Ingress` | No portable HTTP-to-HTTPS redirect, HSTS, or protocol floor; unmatched hosts fall back | Pair TLS Secrets with explicit redirects, HSTS, protocol baselines, or Gateway API `RequestRedirect` |
| Relying on edge controls without `NetworkPolicy` | Compromised in-cluster pods call the backend Service directly over plaintext | Restrict backend pod ingress to controller namespace/pod labels and port |
| Enabling arbitrary `-snippet` annotations | Any Ingress author can inject raw proxy directives into a shared edge | Use typed Gateway API filters (`ResponseHeaderModifier`, `RequestRedirect`) and keep `allow-snippet-annotations: "false"` on legacy clusters |
| Publishing `/metrics` or `/debug` on the public host | Operational endpoints disclose versions, topology, and internals even behind fragile regex blocks | Remove operational paths from public routes and keep them internal-only |
| Trusting unvalidated `X-Forwarded-For` headers | Attackers spoof source IPs to evade per-IP rate limits (or all users share one LB IP) | Trust forwarded headers only from known load balancer hops |

## Decision Framework

Choose controls by asking what must be true before a request reaches the application. Start with the failure mode you must prevent, pick the earliest enforceable control in the request path, and prove it from an attacker's perspective.

| Decision Question | Prefer This Control | Tradeoff to Check | Evidence That It Works |
|---|---|---|---|
| Starting a new cluster edge or replacing retired Ingress NGINX? | Gateway API (`gateway.networking.k8s.io/v1`) or an actively maintained Ingress controller | Gateway API requires installing CRDs and a conformant controller | Zero retired `ingress-nginx` pods; `Gateway` and `HTTPRoute` report `Accepted=True` |
| Must every public client use encrypted transport? | `kubernetes.io/tls` Secret, HTTPS listener/`spec.tls`, `RequestRedirect` (HTTP->HTTPS), HSTS, TLS 1.2/1.3 floor | HSTS `includeSubDomains` can break forgotten HTTP-only subdomains | External check shows 301/308 redirect from HTTP and rejects obsolete TLS versions |
| Must only known clients call a sensitive API? | Frontend mTLS (`Gateway.spec.tls.frontend` with `ca.crt` ConfigMap, or legacy `auth-tls-*` in exam clusters) | Client cert expiration causes outages without rotation tracking | Missing or expired client cert fails at edge before backend logs appear |
| Must edge-to-backend traffic stay encrypted too? | Gateway API `BackendTLSPolicy` or pod-to-pod mesh/CNI encryption | Requires backend certificates and CA trust management | Upstream handshake verifies backend SAN against trusted CA |
| Must browsers receive safer defaults without raw snippets? | Typed `HTTPRoute` `ResponseHeaderModifier` (or application headers with clear ownership) | Strict CSP can block legitimate app scripts if untested | `curl -I` shows expected headers without duplicates |
| Must internal pods be unable to bypass the edge? | `NetworkPolicy` allowing only edge controller pods on backend port | Wrong namespace/pod selectors break legitimate edge traffic | Non-controller pod cannot connect to backend Service; edge request succeeds |
| Must edge compromise have limited blast radius? | Non-root `securityContext`, `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, unprivileged ports, `readOnlyRootFilesystem: true` | Proxy may need explicit `emptyDir` scratch mounts | Controller Deployment runs healthy with reduced privileges |

## Did You Know?

- Kubernetes `Ingress` reached stable `networking.k8s.io/v1` status in Kubernetes 1.19 and is now frozen (still GA with no removal plans, but no new development); Kubernetes recommends Gateway API (`gateway.networking.k8s.io/v1`) for new workloads.
- Kubernetes SIG Network and the Security Response Committee announced the retirement of Ingress NGINX in November 2025, halting maintenance and security fixes in March 2026—and explicitly cited raw `-snippet` annotations as a major source of security flaws and technical debt.
- Gateway API places frontend client certificate validation (`spec.tls.frontend`) at the Gateway and port level rather than per route specifically to prevent HTTP/2 and TLS connection coalescing from letting a client reuse an unverified connection on a protected hostname.
- HSTS preload submission requires a long `max-age`, `includeSubDomains`, a valid certificate chain, and the `preload` directive before browsers accept the domain—and PCI DSS retired early TLS/SSL, which is why TLS 1.0 and 1.1 remain persistent audit findings.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---|---|---|
| Deploying retired Ingress NGINX in new clusters | Old tutorials and templates still pin `ingress-nginx` manifests | Audit with `kubectl get pods -A -l app.kubernetes.io/name=ingress-nginx` and migrate to Gateway API or a maintained Ingress controller |
| Writing nonexistent `nginx.ingress.kubernetes.io/hsts` annotations | Assuming every `ingress-nginx` ConfigMap option is also an Ingress annotation | In legacy `ingress-nginx`, HSTS is a controller ConfigMap key (`hsts`, `hsts-max-age`), not an Ingress annotation; in Gateway API, use `ResponseHeaderModifier` |
| Omitting `ReferenceGrant` (or `spec.to[].name`) for cross-namespace Gateway `certificateRefs` | Assuming a `Gateway` can read any `Secret` by setting `namespace:`, or leaving `spec.to[].name` blank | Create a `ReferenceGrant` (`gateway.networking.k8s.io/v1`) in the Secret's namespace scoped with `spec.to[].name` to the specific Secret, set `namespace:` on `certificateRefs`, and check `Gateway` status conditions |
| Mismatching `spec.tls[].hosts` and `spec.rules[].host` on Ingress | Leaving `host` blank on rules or mistyping the FQDN | Match the exact hostname in both `spec.tls[].hosts` and `spec.rules[].host`, and ensure the certificate SAN matches |
| Forgetting direct Service access inside the cluster | Edge HTTPS works in a browser, hiding open ClusterIP reachability | Apply a `NetworkPolicy` allowing inbound traffic only from verified controller namespace and pod labels |
| Allowing unreviewed proxy snippets for headers or path blocks | Snippets look faster than typed policies or removing public routes | Keep `allow-snippet-annotations: "false"` on legacy controllers; use Gateway API `ResponseHeaderModifier` and remove internal paths like `/metrics` from public routes |
| Hardening controller `securityContext` until pods crash-loop | Dropping all capabilities or setting `readOnlyRootFilesystem: true` without checking ports and scratch directories | Bind unprivileged ports (`8080`/`8443`) behind a Service and mount explicit `emptyDir` scratch volumes only where logs prove required |

## Quiz

<details><summary>Your team enabled TLS on an edge Gateway or Ingress, but an internal test pod can still call the backend Service over plain HTTP. What should you check first?</summary>

Check whether a `NetworkPolicy` restricts backend Pod ingress to the edge controller pods. TLS at the Gateway or Ingress protects the client-to-edge path, not direct ClusterIP traffic inside the cluster. Without a `NetworkPolicy` (enforced by a supporting CNI), any compromised pod in the cluster can bypass TLS, redirects, HSTS, mTLS, headers, and rate limits. Verify the backend pod labels, the controller namespace label (`kubernetes.io/metadata.name`), the controller pod labels, and the destination port, then confirm with a negative connectivity test from a non-controller pod.
</details>

<details><summary>During a late-2026 security audit, you discover a production cluster running community Ingress NGINX pods. Why is this a security finding even if HTTPS currently works, and what is your first verification command?</summary>

Kubernetes SIG Network and the Security Response Committee retired Ingress NGINX in March 2026 (announced November 2025). Although existing deployments keep functioning and installation artifacts remain available, there are no further releases, bugfixes, or security vulnerability patches—leaving an internet-facing proxy unmaintained against future CVEs. Audit running instances with `kubectl get pods --all-namespaces --selector app.kubernetes.io/name=ingress-nginx`, then plan migration to Gateway API (`gateway.networking.k8s.io/v1`) or an actively maintained Ingress controller.
</details>

<details><summary>A Gateway in the `edge-gateway` namespace defines an HTTPS listener whose `certificateRefs` points to `myapp-tls` (`namespace: production`), but the listener fails to serve the certificate. What is missing, and how should it be scoped?</summary>

A `ReferenceGrant` (`apiVersion: gateway.networking.k8s.io/v1`) in the `production` namespace. Gateway API blocks cross-namespace Secret references by default so a `Gateway` in one namespace cannot silently read private keys from another namespace. Create a `ReferenceGrant` in `production` whose `spec.from` allows `Gateway` (`gateway.networking.k8s.io`) from `edge-gateway` and whose `spec.to` allows `Secret` (`group: ""`) scoped specifically with `name: myapp-tls` (omitting `name` would expose every Secret in `production`), then confirm the `Gateway` listener `ResolvedRefs` condition becomes `True`.
</details>

<details><summary>How do you implement an HTTP-to-HTTPS redirect portably in Gateway API without controller-specific annotations?</summary>

Configure a `Gateway` (`gateway.networking.k8s.io/v1`) with both an `HTTP` listener (port 80) and an `HTTPS` listener (port 443, `tls.mode: Terminate`, `certificateRefs` pointing to a `kubernetes.io/tls` Secret). Attach one `HTTPRoute` to `sectionName: http` with a `RequestRedirect` filter (`scheme: https`, `statusCode: 301`), and attach a second `HTTPRoute` to `sectionName: https` that forwards traffic to the backend Service.
</details>

<details><summary>A partner API protected by mTLS suddenly fails for one partner after a weekend certificate rotation. Where do you look before changing the backend application?</summary>

Inspect the partner's client certificate chain, expiration time, issuing CA, and the edge controller's trusted CA bundle—`spec.tls.frontend` `caCertificateRefs` (`ConfigMap` key `ca.crt`) in Gateway API, or `nginx.ingress.kubernetes.io/auth-tls-secret` in a legacy `ingress-nginx` cluster. Check the `Gateway` or `Ingress` status conditions (for example `InvalidCACertificateRef`) and controller logs: an mTLS failure happens at the edge before the backend ever receives the request, so backend logs are typically empty.
</details>

<details><summary>A public host exposes `/metrics` through the same Ingress or HTTPRoute as the user application. Which fix is strongest when metrics are only for operators?</summary>

Remove `/metrics` from the public Ingress or `HTTPRoute` entirely and expose it only through an internal Service or private internal controller class. Edge regex deny rules can be bypassed when proxy and application path normalization disagree, and external authentication still leaves an unnecessary public decision point. Removing the public route eliminates the exposure at its source.
</details>

<details><summary>You hardened the edge controller Deployment's `securityContext` and the pods now crash-loop. How do you debug without abandoning hardening?</summary>

Check pod events and container logs to see which exact privilege or write path failed. A `readOnlyRootFilesystem: true` setting often requires an explicit `emptyDir` mount for `/tmp` or runtime cache files, and binding low ports (`80`/`443`) fails when `capabilities.drop: ["ALL"]` removes `NET_BIND_SERVICE`. Prefer reconfiguring the container to listen on unprivileged ports (`8080`/`8443`) mapped from `80`/`443` via its Kubernetes Service rather than restoring root or broad capabilities.
</details>

## Hands-On Exercise

In this exercise, use the manifests and commands from the module as a complete edge-security build and audit workflow. Work in a disposable namespace (`production`), verify every Kubernetes object's status and labels rather than assuming YAML syntax equals enforcement, and keep legacy `ingress-nginx` commands clearly separated from Gateway API resources.

- [ ] Audit a cluster for retired Ingress NGINX pods and inspect available `IngressClass` resources (including any `(default)` marker), then document the migration posture.
- [ ] Create a `kubernetes.io/tls` Secret in `production` (with a SAN matching `myapp.example.com`) and bind it to a controller-neutral `networking.k8s.io/v1` `Ingress` without relying on controller-specific annotations.
- [ ] Configure a Gateway API (`gateway.networking.k8s.io/v1`) `Gateway` with HTTP and HTTPS listeners (`certificateRefs`), an `HTTPRoute` `RequestRedirect` (HTTP to HTTPS), a `ResponseHeaderModifier` security-header policy, and a `ConfigMap`-backed frontend mTLS CA trust anchor (`ca.crt`).
- [ ] Apply a `NetworkPolicy` restricting backend `app: myapp` pods to traffic from the edge controller's verified namespace and pod labels, and harden the controller Deployment `securityContext`.
- [ ] Debug simulated edge security failures across layers by inspecting `Ingress`/`Gateway`/`HTTPRoute` status conditions, TLS Secrets, controller logs, external `curl -I` / `openssl s_client` probes, and internal bypass reachability.

<details><summary>Solution guidance for task 1</summary>

Run `kubectl get pods --all-namespaces --selector app.kubernetes.io/name=ingress-nginx` and `kubectl get ingressclass`. If `ingress-nginx` pods appear, flag them as end-of-life (retired March 2026, no further security fixes) and note whether an alternative IngressClass or a Gateway API `GatewayClass` (`kubectl get gatewayclass`) is installed as the migration target. Confirm whether a default `IngressClass` is marked `(default)` so developers cannot accidentally expose internal Services publicly by omitting `ingressClassName`.
</details>

<details><summary>Solution guidance for task 2</summary>

Generate a test key/certificate pair with `-addext "subjectAltName=DNS:myapp.example.com"`, create the `production` namespace, and run `kubectl create secret tls myapp-tls --cert=tls.crt --key=tls.key -n production`. Verify with `kubectl get secret myapp-tls -n production -o yaml` that `type` is `kubernetes.io/tls` and both `tls.crt` and `tls.key` exist. Apply the controller-neutral `networking.k8s.io/v1` `Ingress` with `spec.ingressClassName` set and `myapp.example.com` matching in both `spec.tls[].hosts` and `spec.rules[].host`.
</details>

<details><summary>Solution guidance for task 3</summary>

Apply the `Gateway` (`gateway.networking.k8s.io/v1`) with `http` (port 80) and `https` (port 443, `tls.mode: Terminate`, `certificateRefs` referencing `myapp-tls`) listeners. Attach the redirect `HTTPRoute` to `sectionName: http` using `RequestRedirect` (`scheme: https`, `statusCode: 301`), and attach the application `HTTPRoute` to `sectionName: https` with `ResponseHeaderModifier` setting `Strict-Transport-Security`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, and `Content-Security-Policy`. For mTLS, create `kubectl create configmap partner-client-ca --from-file=ca.crt=ca.crt -n production` and reference it under `Gateway.spec.tls.frontend.default.validation.caCertificateRefs`. If the `Gateway` and `Secret` live in different namespaces, set `namespace:` on `certificateRefs` and add a `ReferenceGrant` in the Secret's namespace scoped by `spec.to[].name` to the specific Secret.
</details>

<details><summary>Solution guidance for task 4</summary>

Inspect live labels with `kubectl get namespace --show-labels` and `kubectl get pods -A --show-labels` before applying the `NetworkPolicy` so `namespaceSelector` and `podSelector` match your actual controller. Test connectivity to the backend Service from a debug pod outside the controller namespace (must fail) and through the public edge (must succeed). Review the controller Deployment for `runAsNonRoot: true`, `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`, `capabilities.drop: ["ALL"]`, unprivileged container ports (`8080`/`8443`), explicit `emptyDir` scratch mounts, and CPU/memory requests and limits.
</details>

<details><summary>Solution guidance for task 5</summary>

Separate failures by layer. Check `kubectl describe ingress` or `kubectl describe gateway` / `kubectl describe httproute` for `Accepted`, `Programmed`, and `ResolvedRefs` conditions (catching missing `ReferenceGrant` or `InvalidCACertificateRef`). Use `openssl s_client -connect <host>:443 -servername <host>` to inspect the presented certificate SAN and chain, and `curl -I` to verify HTTP-to-HTTPS redirects and security headers. Compare controller access logs with backend application logs: a request present in backend logs but absent from controller logs proves an edge bypass.
</details>

## Learner check

> A secure edge is only as trustworthy as its full request path: the controller must be actively maintained, the TLS Secret and host bindings must match (`spec.tls` on Ingress or `certificateRefs` + `ReferenceGrant` on Gateway), redirects and headers must use typed controls rather than raw proxy snippets, and a `NetworkPolicy` must stop internal pods from bypassing the edge directly to the backend Service.

Before moving on, explain why running retired Ingress NGINX in production is a security risk even when HTTPS still works, how Gateway API separates TLS/mTLS ownership from `HTTPRoute` routing, and why a `NetworkPolicy` matching verified controller namespace and pod labels is still mandatory even with TLS, redirects, and mTLS enabled at the edge.

## Sources

- https://kubernetes.io/docs/concepts/services-networking/ingress/
- https://kubernetes.io/docs/concepts/services-networking/ingress-controllers/
- https://kubernetes.io/docs/concepts/services-networking/gateway/
- https://kubernetes.io/docs/concepts/configuration/secret/
- https://kubernetes.io/docs/concepts/services-networking/network-policies/
- https://kubernetes.io/docs/tasks/configure-pod-container/security-context/
- https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/
- https://gateway-api.sigs.k8s.io/docs/
- https://gateway-api.sigs.k8s.io/guides/tls/
- https://gateway-api.sigs.k8s.io/guides/http-redirect-rewrite/
- https://gateway-api.sigs.k8s.io/guides/http-header-modifier/
- https://gateway-api.sigs.k8s.io/guides/getting-started/migrating-from-ingress/
- https://gateway-api.sigs.k8s.io/reference/api-spec/
- https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed
- https://kubernetes.github.io/ingress-nginx/user-guide/nginx-configuration/annotations/
- https://kubernetes.github.io/ingress-nginx/user-guide/nginx-configuration/configmap/
- https://kubernetes.github.io/ingress-nginx/examples/auth/client-certs/
- https://cert-manager.io/docs/usage/ingress/
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Strict-Transport-Security
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-XSS-Protection
- https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html
- https://hstspreload.org/
- https://www.pcisecuritystandards.org/document_library?category=pcidss&document=pci_dss

## Next Module

Next, continue to [Module 1.4: Node Metadata Protection](/k8s/cks/part1-cluster-setup/module-1.4-node-metadata/) to protect the cloud identity and instance metadata paths that edge components must never be able to abuse.
