---
title: "Module 4.5: Pod-to-Pod Encryption (Cilium & Istio)"
slug: k8s/cks/part4-microservice-vulnerabilities/module-4.5-pod-to-pod-encryption
sidebar:
  order: 5
---

> **Complexity**: `[MEDIUM]` - In-cluster transport encryption
>
> **Time to Complete**: 45-55 minutes
>
> **Prerequisites**: [Module 1.1: Network Policies](../../part1-cluster-setup/module-1.1-network-policies/), [Module 4.3: Secrets Management](../module-4.3-secrets-management/), [Module 4.4: Runtime Sandboxing](../module-4.4-runtime-sandboxing/)

> The CKS exam environment runs Kubernetes {{exam-version cks}}. Lesson content verified against Kubernetes 1.37 upstream sources on 2026-11-28 (sources listed in the PR). <!-- exam-version-literal: historical 1.37 -->

## What You'll Be Able to Do

After completing this module, you will be able to design, implement, and verify in-cluster Pod-to-Pod encryption across both service-mesh and CNI layers:

- **Distinguish** what Kubernetes `NetworkPolicy` enforces (Layer 3/4 reachability) from what Pod-to-Pod encryption provides (confidentiality, integrity, and optional workload identity in transit).
- **Implement** Istio mutual TLS (mTLS) using `PeerAuthentication` policies at mesh, namespace, workload, and port scopes, migrating safely from `PERMISSIVE` to `STRICT` mode without breaking live clients.
- **Configure** Cilium transparent encryption using WireGuard or IPsec, including node firewall prerequisites, key management, key rotation, and strict-mode leakage mitigations.
- **Verify** with behavioral and control-plane checks that traffic is genuinely encrypted rather than merely configured, and diagnose common misconfigurations under CKS exam conditions.

---

## Why This Module Matters

In a standard Kubernetes cluster, node-to-control-plane connections terminate at the `kube-apiserver` HTTPS endpoint (while API server-to-`kubelet` HTTPS connections still require `--kubelet-certificate-authority` for server-certificate verification, and `etcd` peer/client TLS is configured separately), and teams routinely terminate TLS at an Ingress or Gateway for external traffic ([Module 1.3: Ingress Security](../../part1-cluster-setup/module-1.3-ingress-security/)). Inside the cluster, however, Pod-to-Pod traffic travels in **plaintext** across the cluster network unless an additional mechanism encrypts it. Any workload that calls an internal Service over `http://payments:8080` sends request headers, bearer tokens, session cookies, and database queries unencrypted over node-to-node links.

That default creates a high-value lateral movement surface. On a shared VPC, bare-metal LAN, or multi-tenant cluster, an attacker who compromises a worker node, gains packet-capture capability on an intermediate switch, or redirects traffic via ARP or DNS spoofing can read or alter east-west microservice traffic in flight. Many regulated environments and organizational security policies also require encryption in transit for internal traffic carrying sensitive data, not only perimeter traffic (exact cipher and validation requirements depend on the applicable standard and audited cryptographic module).

In the CKS curriculum, **Implement Pod-to-Pod encryption (Cilium, Istio)** sits inside **Minimize Microservice Vulnerabilities (20%)**. You are expected to know two complementary approaches: **Istio** (application-transparent mTLS with cryptographic workload identities) and **Cilium** (CNI-level transparent encryption with WireGuard or IPsec). Neither replaces the other in every architecture, and neither is provided by native Kubernetes `NetworkPolicy`. Knowing what each layer protects, what it deliberately leaves unencrypted, and how to prove encryption is actually active is what separates a secure cluster from a checkbox configuration.

---

## What NetworkPolicy Does — and Does Not — Do

Before configuring Istio or Cilium encryption, lock down a common exam misconception: **Kubernetes `NetworkPolicy` never encrypts traffic**. According to the official Kubernetes Network Policies documentation, `NetworkPolicy` controls traffic flow at OSI Layers 3 and 4 (IP address, protocol, and port for TCP, UDP, and SCTP) and is implemented by the cluster's CNI plugin. By default, Pods are non-isolated for both ingress and egress, meaning all inbound and outbound connections are permitted until a matching policy selects the Pod.

More importantly, the Kubernetes 1.37 NetworkPolicy documentation explicitly states that **"Anything TLS related (use a service mesh or ingress controller for this)"** does not exist in the `NetworkPolicy` API. Applying a strict default-deny `NetworkPolicy` and opening only `frontend -> payments:8443` restricts *who can connect to which IP and port*, not *whether the bytes on the wire are readable*. Even if only authorized Pods can reach `payments`, an observer with access to the physical or virtual wire between nodes can still inspect every unencrypted byte unless a transport-encryption layer is active. <!-- exam-version-literal: example 1.37 -->

```mermaid
flowchart LR
    subgraph ControlPlane ["Defense in Depth for East-West Traffic"]
        direction TB
        NP["Kubernetes NetworkPolicy
        L3/L4 reachability (allow/deny)
        NO encryption, NO TLS"]
        CNI["Cilium Transparent Encryption
        Kernel WireGuard or IPsec
        Encrypts cross-node packets"]
        SM["Istio Service Mesh mTLS
        Proxy-to-proxy TLS + SPIFFE ID
        Encrypts & authenticates workloads"]
    end

    PodA["Client Pod (Node 1)"] -->|"1. Allowed by NetworkPolicy?"| NP
    NP -->|"2. Encrypted on wire"| CNI
    NP -->|"2. Encrypted + Identity verified"| SM
    CNI --> PodB["Server Pod (Node 2)"]
    SM --> PodB
```

In practice, `NetworkPolicy` and Pod-to-Pod encryption work together. You use `NetworkPolicy` (or Cilium/Istio authorization policies) to shrink the allowed communication graph so a compromised frontend Pod cannot even open a socket to an unrelated backend, and you use Istio mTLS or Cilium transparent encryption to guarantee that allowed traffic cannot be passively sniffed or tampered with in transit. In Cilium, restricting egress (for example, disallowing `reserved:world` or limiting external destinations with `toCIDR`/`toCIDRSet`/`toFQDNs` in a `CiliumNetworkPolicy`/`CiliumClusterwideNetworkPolicy`, or restricting egress CIDRs with Kubernetes `NetworkPolicy`) also mitigates an edge case where initial packets to a not-yet-discovered remote endpoint IP can leave a node unencrypted before endpoint propagation completes.

> **Stop and think**: You apply a default-deny ingress `NetworkPolicy` in namespace `payments` and add an allow rule permitting only Pods with `app: checkout` on TCP port `8080`. Does this satisfy a requirement to encrypt Pod-to-Pod traffic to `payments`? Why or why not?

---

## Upstream Compatibility with Current Kubernetes Releases

In production and exam preparation (the CKS exam environment runs Kubernetes {{exam-version cks}}), always verify the compatibility matrix of your mesh or CNI against the cluster's Kubernetes minor version before installing or upgrading. Both projects publish explicit version tables:

| Project | Version | Kubernetes Support Status (verified 2026-11-28) | Key Host / Cluster Prerequisites |
|---------|---------|-------------------------------------------------|----------------------------------|
| **Istio** | **1.32** (current) / **1.31** <!-- exam-version-literal: example 1.31 1.32 --> | Explicitly lists Kubernetes **1.37** in Supported Kubernetes Versions (`1.33–1.37` for 1.32; `1.32–1.37` for 1.31). Istio 1.30 ends at 1.36. <!-- exam-version-literal: example 1.30 1.31 1.32 1.36 1.37 --> | Mutating admission webhooks enabled for sidecar injection; `istio-system` root namespace (default). |
| **Cilium** | **1.20.5** (stable) <!-- exam-version-literal: example 1.20 --> | E2E-tested matrix typically stays fixed at branch cut (`1.33–1.36`); docs state newer Kubernetes minors depend on Kubernetes forward/backward compatibility. | Linux kernel `>= 5.10` (general Cilium), `CONFIG_WIREGUARD=m` (kernel `>= 5.6`) for WireGuard, or `CONFIG_XFRM*` + `CONFIG_CRYPTO_GCM` for IPsec; mounted `bpffs`. |
| **Cilium** | **1.21.0-dev** (`latest` branch) <!-- exam-version-literal: example 1.21 --> | Explicitly lists Kubernetes **1.34, 1.35, 1.36, 1.37** as e2e-tested. <!-- exam-version-literal: example 1.34 1.35 1.36 1.37 --> | Same kernel and eBPF requirements as above. |

Notice the operational lesson in that table: Istio 1.31 and 1.32 already include Kubernetes 1.37 in their official support matrices, whereas Cilium's stable release branches typically keep their e2e test matrix fixed once cut while the development branch (`1.21.0-dev`) tests 1.37 directly. If you run an older Istio release such as 1.30 on a 1.37 cluster, you are outside its supported Kubernetes window. <!-- exam-version-literal: example 1.30 1.31 1.32 1.37 -->

---

## Istio Mutual TLS (mTLS) Architecture

Istio provides Pod-to-Pod encryption at the service-mesh layer without requiring changes to application code. Instead of asking every microservice to load certificates, implement TLS handshakes, and rotate keys, Istio intercepts network connections through a data-plane proxy and manages cryptographic identities automatically from the control plane.

### How Sidecar Mode Establishes mTLS

In Istio's classic **sidecar mode**, a mutating admission webhook injects an `istio-proxy` container (running Envoy) and an `istio-init` container into each mesh Pod. The init container configures `iptables` rules (or Istio CNI does so without requiring `NET_ADMIN` inside the Pod) so that outbound traffic from the application container is redirected to Envoy's outbound listener (`0.0.0.0:15001`) and inbound traffic arriving at the Pod is redirected to Envoy's inbound listener (`0.0.0.0:15006`).

```mermaid
flowchart LR
    subgraph PodA ["Client Pod (ns: frontend, sa: web)"]
        AppA["App Container"] -->|"Plaintext localhost"| EnvoyA["istio-proxy (Envoy :15001)"]
    end

    subgraph Control ["Istio Control Plane (istio-system)"]
        Istiod["istiod CA
        Signs X.509 SPIFFE certs
        Distributes PeerAuthentication"]
    end

    subgraph PodB ["Server Pod (ns: payments, sa: billing)"]
        EnvoyB["istio-proxy (Envoy :15006)"] -->|"Plaintext localhost"| AppB["App Container"]
    end

    Istiod -.->|"SDS: SPIFFE cert + ROOTCA"| EnvoyA
    Istiod -.->|"SDS: SPIFFE cert + ROOTCA"| EnvoyB
    EnvoyA <-->|"mTLS (TLS 1.2+) + Secure Naming"| EnvoyB
```

When the client application opens a plain HTTP or TCP connection to a server Service, four steps happen transparently:

1. **Identity provisioning**: Each sidecar's Istio agent generates a private key and Certificate Signing Request (CSR) and sends it with its Kubernetes ServiceAccount token to `istiod`. After validating the credentials, the CA inside `istiod` signs a short-lived X.509 certificate encoding the workload's **SPIFFE identity** (`spiffe://cluster.local/ns/<namespace>/sa/<service-account>`), which the agent delivers to Envoy over Envoy's Secret Discovery Service (SDS) API and rotates automatically before expiry.
2. **Mutual handshake**: Client Envoy intercepts the outbound request and opens an mTLS connection (minimum `TLSv1_2` with AEAD cipher suites) to the server Envoy. Both sides present their X.509 certificates and verify them against the mesh root CA.
3. **Secure naming verification**: During the handshake, client Envoy checks **secure naming** mappings distributed by `istiod` to confirm that the ServiceAccount identity in the server certificate is actually authorized to run the target Kubernetes Service. This prevents a compromised Pod with a valid mesh certificate for `sa/test-team` from impersonating `payments` via traffic hijacking. (For raw non-HTTP/HTTPS TCP traffic, note that Envoy routes by destination IP without an HTTP `Host` header, so secure naming alone cannot stop DNS spoofing that rewrites the destination IP before Envoy receives the packet.)
4. **Local handoff**: Server Envoy enforces any configured `PeerAuthentication` and `AuthorizationPolicy` rules and forwards the request over Pod-local loopback (`localhost`) to the application container. Notice that because each Pod terminates mTLS in its own sidecar, traffic between two Pods on the **same node** is still encrypted between their sidecars—a key difference from Cilium's inter-node encryption.

### A Brief Note on Istio Ambient Mode

Modern Istio also supports **ambient mode** (sidecar-less mesh), where a per-node Rust proxy DaemonSet called **`ztunnel`** handles Layer 4 mTLS over an HTTP CONNECT tunneling protocol called **HBONE**, with optional Layer 7 **waypoint proxies** deployed only when a namespace needs L7 routing or policy. In ambient mode, `ztunnel` transparently encrypts mesh traffic without injecting Envoy into application Pods, so `PeerAuthentication` `DISABLE` mode is not supported while `STRICT` remains useful to block connections that bypass the mesh. On the CKS exam, know sidecar injection and `PeerAuthentication` cold, and recognize ambient mode if you encounter `ztunnel` or `istio.io/dataplane-mode=ambient` in a cluster.

---

## Configuring Istio Sidecar Injection and `PeerAuthentication`

Enforcing Istio mTLS requires two things working together: **workloads must actually be in the mesh** (sidecar injected), and **`PeerAuthentication` must enforce `STRICT` mode** at the right scope.

### Enabling Sidecar Injection

Automatic sidecar injection is controlled by labeling the namespace:

```bash
kubectl label namespace payments istio-injection=enabled --overwrite
kubectl get namespace -L istio-injection
```

Because the mutating webhook acts **at Pod creation time**, adding the namespace label does **not** inject sidecars into Pods that are already running. You must recreate existing Pods—typically via a rolling restart—and confirm that the `READY` column changes from `1/1` to `2/2` (application container plus `istio-proxy`):

```bash
kubectl rollout restart deployment -n payments
kubectl get pods -n payments
```

Individual Pods can opt in or out via the Pod label `sidecar.istio.io/inject: "true"` or `"false"`, and when using control-plane revisions you label with `istio.io/rev=<revision>` (if both `istio-injection` and `istio.io/rev` are set on a namespace, `istio-injection` takes precedence). For single manifests without automatic injection, you can also inject manually with `istioctl kube-inject -f app.yaml | kubectl apply -f -`.

### `PeerAuthentication` Modes and Precedence

`PeerAuthentication` (`apiVersion: security.istio.io/v1`) controls **server-side** mTLS requirements—what incoming connections a workload proxy will accept. It supports four modes:

| Mode | Incoming Plaintext | Incoming mTLS | Typical Use |
|------|--------------------|---------------|-------------|
| **`PERMISSIVE`** | Accepted | Accepted | Mesh default; safe during gradual migration while some clients still lack sidecars. |
| **`STRICT`** | **Rejected** | Accepted | Target hardened state; enforces encrypted, authenticated Pod-to-Pod traffic. |
| **`DISABLE`** | Accepted | Not tunneled | Legacy exception (sidecar mode only; unsupported in ambient mode). Avoid unless another encryption layer is required. |
| **`UNSET`** | Inherited | Inherited | Inherits from parent scope (namespace or mesh); falls back to `PERMISSIVE` if no parent is set. |

**Important security detail about `PERMISSIVE` mode**: Istio's Auto mTLS automatically upgrades connections between two sidecar-injected Pods to mTLS even when no `PeerAuthentication` object exists. However, leaving a namespace in `PERMISSIVE` mode means any unmeshed Pod (or an attacker Pod that opts out of sidecar injection with `sidecar.istio.io/inject: "false"`) can still send plaintext traffic—and Istio explicitly warns that **when configured with `PERMISSIVE` mode, no authentication or authorization checks are performed for plaintext traffic by default**.

`PeerAuthentication` follows a strict **narrowest-scope-wins** precedence hierarchy: **Workload-specific > Namespace-wide > Mesh-wide**.

#### 1. Mesh-Wide `STRICT` Policy

Place a `PeerAuthentication` with **no `selector`** in the Istio root namespace (`istio-system` by default). Every meshed workload in every namespace inherits `STRICT` unless overridden by a narrower policy:

```yaml
apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata:
  name: default
  namespace: istio-system
spec:
  mtls:
    mode: STRICT
```

Watch out for a subtle trap documented in the Istio `PeerAuthentication` reference: **policies with a workload `selector` are ignored when deployed in the root namespace**. Keep mesh-wide root policies selector-free, and place selector-scoped policies in the workload's own namespace.

#### 2. Namespace-Wide `STRICT` Policy

Place a `PeerAuthentication` with **no `selector`** inside the target namespace (conventionally named `default`):

```yaml
apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata:
  name: default
  namespace: payments
spec:
  mtls:
    mode: STRICT
```

This namespace-scoped policy scopes `STRICT` enforcement to destination workloads in `payments` (leaving destination workloads in other namespaces under their own or mesh-wide policy). Because `PeerAuthentication` applies at the destination sidecar, any unmeshed caller in another namespace still loses plaintext access to `payments`—migrate all callers into the mesh first following the [client-first migration walkthrough](#pattern-1-migrate-a-target-namespace-to-istio-strict-mtls-without-breaking-callers) below.

#### 3. Workload-Specific Policy with Port-Level Override

To target a single workload, add `spec.selector.matchLabels` in that workload's namespace. You can also carve out an exception for one container port (such as a plaintext metrics or legacy health port) using `portLevelMtls`:

```yaml
apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata:
  name: billing-strict
  namespace: payments
spec:
  selector:
    matchLabels:
      app: billing
  mtls:
    mode: STRICT
  portLevelMtls:
    9090:
      mode: DISABLE
```

Two rules trip people up on `portLevelMtls`:
1. **`portLevelMtls` only works when `spec.selector` is present**—you cannot put `portLevelMtls` on a selector-less namespace or mesh policy.
2. **The port number is the container (workload) port, not the Kubernetes `Service` port**, and the port must be bound to a Kubernetes `Service` or Istio ignores the override.

### Safe Migration Pattern (`PERMISSIVE` to `STRICT`) and `DestinationRule` Conflicts

To lock down an existing namespace without causing an outage, follow Istio's migration sequence:

1. Check existing policies (`kubectl get peerauthentication,destinationrule -A`) so no hidden `DestinationRule` overrides client TLS behavior.
2. Label client and server namespaces (`istio-injection=enabled`) and roll their Deployments so every caller runs `istio-proxy` (`2/2 READY`). While in `PERMISSIVE`, Istio's Auto mTLS upgrades meshed-to-meshed calls to mTLS while unmeshed callers keep working.
3. Verify no callers are still sending plaintext (via Istio metrics/telemetry or auditing unmeshed Pods in caller namespaces).
4. Apply the namespace-wide `PeerAuthentication` with `mode: STRICT`.
5. Run both a positive test (from a meshed Pod) and a negative test (from an unmeshed Pod).

Remember the asymmetry between `PeerAuthentication` and `DestinationRule`: `PeerAuthentication` governs what the **server** accepts, while `DestinationRule` (`apiVersion: networking.istio.io/v1`) governs what the **client** sends (`spec.trafficPolicy.tls.mode`: `ISTIO_MUTUAL`, `SIMPLE`, `MUTUAL`, or `DISABLE`). With Auto mTLS enabled, you usually do **not** need a `DestinationRule` just to send mTLS. However, if a legacy `DestinationRule` sets `trafficPolicy.tls.mode: DISABLE` for a host whose server switches to `STRICT`, every meshed client call to that host will fail because the client is explicitly instructed to send plaintext to a server that rejects plaintext. Always check `kubectl get destinationrule -A` when `STRICT` breaks meshed-to-meshed traffic.

---

## Verifying Istio mTLS Is Really Active

Never assume mTLS is working just because `kubectl apply` succeeded. A `PeerAuthentication` in the wrong namespace, a Pod running `1/1` without a sidecar, or a conflicting workload-level `DISABLE` policy can silently leave traffic unencrypted. Use four layers of verification:

### 1. Behavioral Negative and Positive Test (Fastest Behavioral Proof)

Send an HTTP request to a `STRICT` workload from two clients: one with a sidecar (`2/2 READY`) and one without a sidecar (`1/1 READY`, e.g., in an unmeshed `legacy` namespace), after first confirming both succeed in the `PERMISSIVE` baseline:

```bash
# Meshed client: continues to succeed (e.g., HTTP 200)
kubectl exec -n frontend deploy/web-client -c curl -- \
  curl -s -o /dev/null -w "%{http_code}\n" http://billing.payments:8080/healthz

# Unmeshed client: plaintext request must fail
# (illustrative curl outcome from Istio's migration fixture: HTTP 000 / exit code 56, connection reset by peer)
kubectl exec -n legacy deploy/legacy-client -c curl -- \
  curl -s -o /dev/null -w "%{http_code}\n" http://billing.payments:8080/healthz
```

If the unmeshed client still gets `200`, `STRICT` is **not** enforcing on that target—either the target Pod lacks a sidecar (`1/1`), a narrower `PeerAuthentication` overrides it to `PERMISSIVE`/`DISABLE`, or the policy is in the wrong namespace.

### 2. Inspect `X-Forwarded-Client-Cert` (Controlled Echo Fixture)

When an Istio sidecar terminates mTLS for HTTP traffic, the proxy injects the `X-Forwarded-Client-Cert` (XFCC) header into the upstream request carrying both the server (`By=`) and client (`URI=`) SPIFFE identities. Istio's Auto Mutual TLS task demonstrates this against a **controlled echo fixture** (`httpbin` serving `/headers` and `curl` clients, running with named `httpbin` and `curl` ServiceAccounts in meshed `foo` and unmeshed `legacy` namespaces—note that the `nginx:alpine` Deployment in this module's hands-on lab below does not expose a `/headers` echo endpoint or custom ServiceAccounts):

```bash
# Positive check (meshed client -> meshed httpbin echo service):
# Expected output (illustrative):
# "By=spiffe://cluster.local/ns/foo/sa/httpbin;Hash=<redacted>;Subject=\"\";URI=spiffe://cluster.local/ns/foo/sa/curl"
kubectl exec "$(kubectl get pod -l app=curl -n foo -o jsonpath='{.items[0].metadata.name}')" -c curl -n foo -- \
  curl -s http://httpbin.foo:8000/headers | jq '.headers["X-Forwarded-Client-Cert"][0]' | sed 's/Hash=[a-z0-9]*;/Hash=<redacted>;/'

# Negative check (meshed client -> unmeshed httpbin in legacy namespace):
# Expected: empty output (no server sidecar injected X-Forwarded-Client-Cert)
kubectl exec "$(kubectl get pod -l app=curl -n foo -o jsonpath='{.items[0].metadata.name}')" -c curl -n foo -- \
  curl -s http://httpbin.legacy:8000/headers | grep -i X-Forwarded-Client-Cert
```

**Proxy trust assumption (why XFCC alone is not standalone end-to-end proof):** `X-Forwarded-Client-Cert` is an HTTP header handled by Envoy (`forwardClientCertDetails` controls whether Envoy sanitizes, sets, appends, or forwards it). Observing `X-Forwarded-Client-Cert` at an arbitrary backend does **not** by itself prove mTLS: the backend must trust the proxy in front of it to sanitize and populate the header (for example, an in-Pod Istio sidecar on a `STRICT` workload). Without a trusted proxy sanitizing inbound headers—or if a gateway uses `ALWAYS_FORWARD_ONLY`—an unencrypted client could send a forged `X-Forwarded-Client-Cert` header directly. Treat the controlled positive/negative echo test as corroborating evidence alongside `PeerAuthentication` `STRICT` plaintext rejection and control-plane or wire checks.

### 3. Inspect Envoy State and Certificates with `istioctl`

Use `istioctl` to inspect whether `istiod` has synced xDS configuration, examine loaded Envoy secrets and listeners, and check for potential Istio configuration issues:

```bash
# Confirm sidecars are SYNCED with istiod
istioctl proxy-status

# Retrieve secret configuration (workload certificate and ROOTCA) loaded by Envoy
istioctl proxy-config secret deployment/billing.payments

# Retrieve inbound listener 15006 configuration (use -o json to inspect TLS transport matches)
istioctl proxy-config listener deployment/billing.payments --port 15006

# Run Istio's static/live analyzers to detect potential configuration issues
istioctl analyze -n payments
```

### 4. Wire-Level Confirmation (Packet Capture)

When you need wire-level confirmation and Istio is installed with `values.global.proxy.privileged=true` (or you have host-level packet-capture access on the node), Istio's migration guide demonstrates running `tcpdump` inside `istio-proxy` on `eth0` (for example, `kubectl exec -n <ns> <pod> -c istio-proxy -- sudo tcpdump dst port <port> -A`) to distinguish plaintext traffic from unmeshed clients from encrypted traffic from meshed clients.

> **Pause and predict**: You deploy a `PeerAuthentication` with `mode: STRICT` in namespace `payments`, then curl `http://billing.payments:8080` from an unmeshed Pod in `default` and still receive `HTTP 200`. What is the very first `kubectl get pods` column you should check on `billing`?

---

## Cilium Transparent Encryption (WireGuard and IPsec)

While Istio encrypts inside user-space proxies and adds Layer 7 service-mesh features, **Cilium** provides **transparent encryption in the Linux kernel via eBPF** for eligible cross-node traffic between Cilium-managed endpoints (Pods in non-host network namespaces), without application changes or sidecar containers. Host-network (`hostNetwork: true`) and node traffic are **not** encrypted by default (node-to-node encryption is an opt-in beta WireGuard feature with a control-plane opt-out), same-node Pod traffic is skipped by design, and specific forwarding paths documented below remain unencrypted.

Cilium 1.20 supports two primary kernel-level encryption backends—**WireGuard** and **IPsec**—plus **Ztunnel Transparent Encryption (Beta)**. Before comparing them, understand two architectural properties shared by both WireGuard and IPsec in Cilium. <!-- exam-version-literal: example 1.20 -->

### Shared Architectural Invariants

1. **Same-node Pod-to-Pod traffic is NOT encrypted.** Both the Cilium WireGuard and IPsec guides state explicitly: *"Packets are not encrypted when they are destined to the same node from which they were sent. This behavior is intended. Encryption would provide no benefits in that case, given that the raw traffic can be observed on the node anyway."* If a threat model or compliance auditor requires encryption even between co-located Pods on the same node, you need a workload-level layer such as Istio mTLS (or application-level TLS), not CNI inter-node encryption alone.
2. **Undiscovered remote-endpoint window (first-packet leak).** Cilium decides whether to encrypt an outgoing packet by looking up whether the destination IP belongs to a remote Cilium-managed endpoint. If a Pod sends traffic to a brand-new remote Pod IP before `CiliumNode` / endpoint state propagates across the cluster—and the Pod is allowed to initiate traffic to arbitrary external targets—initial packets can leave unencrypted. Cilium documents two mitigations with distinct guarantees and limits:
   - **Restrict egress with Cilium policy (`CiliumNetworkPolicy` / `CiliumClusterwideNetworkPolicy`)**: disallow `reserved:world` identities or limit external egress to trusted targets using `toCIDR`, `toCIDRSet`, and `toFQDNs` rules (native Kubernetes `NetworkPolicy` supports Pod/Namespace selectors and `ipBlock` CIDRs, not `reserved:world` entities or FQDN selectors).
   - **Enable Encryption Strict Mode** (separate egress and ingress controls):
     - **Egress strict mode** (`encryption.strictMode.egress.enabled=true` with `encryption.strictMode.egress.cidr=<pod-ipv4-cidr>`): enforces that traffic exiting a node to the configured **IPv4-only** pod CIDR is encrypted (IPv6 traffic is not protected and can leak). Unless using direct routing with non-overlapping node and pod CIDRs, you must also set `encryption.strictMode.egress.allowRemoteNodeIdentities=true`, which allows unencrypted traffic sent from or to IP addresses associated with a node identity.
     - **Ingress strict mode** (`encryption.strictMode.ingress.enabled=true`): **WireGuard-only** (not supported with IPsec or CNI chaining); drops cluster-internal Pod traffic that did not arrive through the WireGuard tunnel **at the receiving node after it has crossed the wire**, preventing delivery to local endpoints rather than preventing cleartext egress. It does not cover node-to-node traffic and requires Cilium BPF programs to be attached to **all pod-routable network interfaces** on the node (unmanaged pod-routable interfaces bypass enforcement).

```mermaid
flowchart LR
    subgraph Node1 ["Worker Node 1"]
        Pod1A["Pod A (10.244.1.10)"]
        Pod1B["Pod B (10.244.1.11)"]
        WG1["Cilium eBPF + cilium_wg0
        (or IPsec XFRM)
        UDP :51871 / ESP"]
        Pod1A -.->|"Same node: NOT encrypted"| Pod1B
        Pod1A --> WG1
    end

    subgraph Node2 ["Worker Node 2"]
        WG2["Cilium eBPF + cilium_wg0
        (or IPsec XFRM)
        UDP :51871 / ESP"]
        Pod2["Pod C (10.244.2.20)"]
        WG2 --> Pod2
    end

    WG1 <-->|"Encrypted cross-node tunnel"| WG2
```

### Cilium WireGuard Transparent Encryption

WireGuard is usually the simplest and cleanest choice for Cilium transparent encryption because **key management is completely automatic**. When enabled, each node's `cilium-agent` generates a WireGuard key-pair, creates the `cilium_wg0` virtual interface listening on **UDP port 51871**, and publishes its public key via the `network.cilium.io/wg-pub-key` annotation on its Kubernetes `CiliumNode` custom resource. Peer nodes watch `CiliumNode` objects and establish full-mesh encrypted tunnels automatically.

**Prerequisites:**
- Kernel support for WireGuard (`CONFIG_WIREGUARD=m` on Linux 5.6+, or the out-of-tree module on older kernels).
- Host and cloud firewalls must permit **UDP port `51871`** between all cluster nodes.
- Note that in tunnel routing mode (VXLAN or Geneve), Pod traffic is encapsulated twice (first by VXLAN/Geneve, then by WireGuard); when using CNI chaining, set `cni.enableRouteMTUForCNIChaining=true` to avoid fragmentation.

**Enabling WireGuard (Cilium CLI, Helm, or ConfigMap):**

```bash
# Option 1: Cilium CLI (pinning Cilium 1.20.5)
cilium install --version 1.20.5 \
  --set encryption.enabled=true \
  --set encryption.type=wireguard

# Option 2: Helm (existing cluster upgrade or fresh install)
helm upgrade --install cilium cilium/cilium --version 1.20.5 \
  --namespace kube-system \
  --set encryption.enabled=true \
  --set encryption.type=wireguard
```

In clusters not reconciled by Helm or GitOps, Cilium's WireGuard guide also notes that WireGuard may be enabled manually by setting `enable-wireguard: "true"` in the `cilium-config` ConfigMap in `kube-system` and restarting each Cilium agent instance (`kubectl -n kube-system rollout restart ds/cilium`). Remember that when WireGuard and DNS proxy transparent mode are enabled, `container-ip-local-reserved-ports` (default `auto`) reserves port `51871` during Pod network setup, so workload Pods that were already running must be restarted for that reservation to take effect.

**Optional Node-to-Node Encryption (Beta) and Unencrypted Paths:** By default, WireGuard encrypts only traffic between Cilium-managed Pods (non-host network namespaces). Adding `--set encryption.nodeEncryption=true` also encrypts eligible node-to-node, pod-to-node, and node-to-pod traffic (where "Node" includes Pods running in the host network namespace managed by Cilium). Even with node-to-node encryption enabled, Cilium documents explicit exceptions and unencrypted paths:
- **Control-plane opt-out:** Cilium automatically opts out nodes matching `node-role.kubernetes.io/control-plane` (configurable via `node-encryption-opt-out-labels`) so a rebooted worker with a new WireGuard key is never locked out from updating its `CiliumNode` public key via `kube-apiserver` (while Cilium-managed Pods on control-plane nodes still get Pod-to-Pod encryption). Note also that `encryption.strictMode.ingress` protects cluster-internal Pod traffic, not node-to-node traffic.
- **Same-node Pod traffic:** Skipped by design.
- **Specific load-balancer, XDP, and external hops:** North/south load-balancer traffic redirected by an intermediate node is **not** encrypted under LoadBalancer & NodePort XDP Acceleration or non-Geneve Direct Server Return (DSR); Egress Gateway replies are not encrypted when XDP Acceleration is enabled; external client-to-node hops are outside cluster encryption; and any communication pair absent from Cilium's *"Which traffic is encrypted"* table is assumed unencrypted.

### Cilium IPsec Transparent Encryption

IPsec uses the Linux kernel's XFRM subsystem and Encapsulating Security Payload (ESP) rather than WireGuard, supporting Linux-supported IPsec algorithms such as `rfc4106(gcm(aes))`. Organizations that choose IPsec for existing kernel IPsec policies or cryptographic requirements must verify the applicable standard and host kernel's validated cryptographic module independently; operationally, IPsec requires **explicit pre-shared key (PSK) management and rotation**.

**Step 1: Create the `cilium-ipsec-keys` Secret in the same namespace as Cilium (`kube-system`).**

The Secret value follows the format `key-id encryption-algorithms PSK-in-hex-format key-size`. Always include the **`+`** suffix on the key ID (for example `3+`): per Cilium's documentation, the `+` forces **per-tunnel derived keys**, whereas legacy global IPsec keys were deprecated in v1.16 due to `GHSA-pwqm-x5x6-5586`. <!-- exam-version-literal: historical 1.16 -->

```bash
# Option 1: Cilium CLI helper
cilium encrypt create-key --auth-algo rfc4106-gcm-aes

# Option 2: kubectl directly (GCM-128-AES: 20 bytes = 16-byte key + 4-byte salt)
kubectl create -n kube-system secret generic cilium-ipsec-keys \
  --from-literal=keys="3+ rfc4106(gcm(aes)) $(dd if=/dev/urandom count=20 bs=1 2>/dev/null | xxd -p -c 64) 128"
```

**Step 2: Enable IPsec in Cilium.**

```bash
helm upgrade --install cilium cilium/cilium --version 1.20.5 \
  --namespace kube-system \
  --set encryption.enabled=true \
  --set encryption.type=ipsec
```

Note that `encryption.type` defaults to `ipsec` when `encryption.enabled=true` is set without a type. In direct-routing clusters, set `ipv4NativeRoutingCIDR` (or `--ipv4-native-routing-cidr`), and if Cilium logs `Device eth0 does not exist`, pass `--set encryption.ipsec.interface=<iface>`.

**Step 3: Key Rotation.**

To rotate IPsec keys, increment the numeric `KEYID` monotonically (range `1` to `15`, wrapping `15 -> 1`) and patch the `cilium-ipsec-keys` Secret while keeping the `+` marker and avoiding algorithm changes with different authentication key lengths. During transition, Cilium keeps both old and new keys active (tracking per-endpoint key usage so encryption continues while new keys roll out) and applies random jitter (`[0, keyRotationDuration/10]`) to mitigate thundering-herd `CiliumNode` updates against `kube-apiserver`. Never rotate IPsec keys during upgrades or downgrades, and never replace the key without incrementing `KEYID` (doing so triggers `XfrmInStateProtoError` drops).

**IPsec Operational Limitations (Cilium 1.20):** <!-- exam-version-literal: example 1.20 -->
- Not supported when chaining Cilium on top of another CNI plugin.
- Host Policies are not supported with IPsec encryption.
- Maximum 65,535 nodes per cluster/clustermesh.
- Kernel decryption is limited to a single CPU core per IPsec tunnel, which can bottleneck very high node-to-node throughput.

### Verifying Cilium Encryption (`cilium-dbg encrypt status`)

In Cilium 1.20, the in-pod inspection binary is `cilium-dbg`. Note that `kubectl -n kube-system exec ds/cilium` selects a single arbitrary DaemonSet Pod—to inspect a specific node (or verify every node in a multi-node cluster), select the agent Pod scheduled on that node via `--field-selector spec.nodeName=<node>`: <!-- exam-version-literal: example 1.20 -->

```bash
# Inspect the Cilium agent on a specific node (replace worker-1 with your target node name)
NODE_NAME="worker-1"
CILIUM_POD=$(kubectl -n kube-system get pod -l k8s-app=cilium \
  --field-selector "spec.nodeName=${NODE_NAME}" -o jsonpath='{.items[0].metadata.name}')
kubectl -n kube-system exec -ti "${CILIUM_POD}" -- cilium-dbg encrypt status
kubectl -n kube-system exec -ti "${CILIUM_POD}" -- cilium-dbg status | grep -i Encryption
```

**Expected WireGuard output from `cilium-dbg encrypt status` (illustrative):**

```text
Encryption: Wireguard
Interface: cilium_wg0
  Public key: <node-pubkey>
  Number of peers: 2
```

**Expected WireGuard one-line summary from `cilium-dbg status | grep -i Encryption` (illustrative):**

```text
Encryption: Wireguard [cilium_wg0 (Pubkey: <node-pubkey>, Port: 51871, Peers: 2)]
```

Check three things immediately—and distinguish **peer registration** from **live traffic encryption**:
1. Interface `cilium_wg0` is present (`cilium-dbg status | grep -i Encryption` and `cilium-dbg debuginfo` also confirm UDP listen port `51871`).
2. **Peer count equals `(number of cluster nodes) - 1`** (`Number of peers: 2` in `cilium-dbg encrypt status`, or `Peers: 2` in `cilium-dbg status`). In Cilium v1.20.5 (`dumpWireGuardStatus`), `PeerCount` is `len(wgDevice.Peers)`—the count of **configured** WireGuard peers on `cilium_wg0`. If `Number of peers: 0` on a multi-node cluster, diagnose a **peer registration/discovery problem first** (confirm other agents restarted with WireGuard enabled and published `network.cilium.io/wg-pub-key` on their `CiliumNode` objects via `kubectl get ciliumnodes -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.metadata.annotations.network\.cilium\.io/wg-pub-key}{"\n"}{end}'`). Conversely, a firewall blocking **UDP port `51871`** can prevent handshakes even while configured peers remain present; to diagnose connectivity after sending cross-node test traffic, run `cilium-dbg debuginfo --output json | jq .encryption` on the agents on **both** test nodes and confirm matching `peers[*].public-key`, expected `peers[*].allowed-ips` (in Cilium v1.20.5 `pkg/wireguard/agent/agent.go`, default tunnel mode registers remote **node IPs** while native routing mode also registers remote **Pod IPs**), and a valid, non-empty `last-handshake-time` for the matching peer. Note that WireGuard reuses an established symmetric session and rekeys on protocol timers (approximately every `Rekey-After-Time` = 120 seconds, or after `Rekey-After-Messages` transport packets), so a single successful HTTP request need not advance `last-handshake-time`; use the correlated packet captures below to prove the test flow itself traversed WireGuard. <!-- exam-version-literal: example 1.20 -->
3. **Flow-correlated wire-level proof (routing-mode aware):** Peer configuration alone does not prove a specific test flow traversed WireGuard. Generate cross-node traffic between two test Pods on different nodes and match captures on `cilium_wg0` and the underlay interface (`eth0`):
   - In **default VXLAN tunnel mode** (UDP `8472`), packets handed to `cilium_wg0` are VXLAN-encapsulated with **worker node IPs** in the outer header and **Pod IPs** inside the VXLAN payload—capture with `tcpdump -l -n -v -T vxlan -i cilium_wg0 'udp port 8472 and host <node1-ip> and host <node2-ip>'` and verify the decoded inner headers show `<client-pod-ip> <-> <server-pod-ip>`.
   - In **native routing mode** (`routingMode=native`), `cilium_wg0` carries unencapsulated Pod-to-Pod IP packets directly—capture with `tcpdump -l -n -i cilium_wg0 'host <client-pod-ip> and host <server-pod-ip>'`.
   - On the physical/underlay interface in either mode, capture encrypted WireGuard frames with `tcpdump -l -n -i eth0 'udp port 51871 and host <node1-ip> and host <node2-ip>'` at the same timestamps.

**Expected IPsec output (illustrative):**

```text
Encryption: IPsec
Decryption interface(s): eth0
Keys in use: 4
Max Seq. Number: 0x1e3/0xffffffffffffffff
Errors: 0
```

Check three things for IPsec:
1. **`Keys in use`** should be **2 per remote node per enabled IP family**, and during an active key rotation it can double to **4 per remote node per enabled IP family**. On a 3-node IPv4-only cluster (2 remote nodes per node), expect `Keys in use: 4` in steady state and up to `8` during active key rotation (or `8` in steady state when both IPv4 and IPv6 are enabled).
2. **`Errors: 0`**. All XFRM errors correspond to packet drops in the Linux kernel (some transient drops, such as `XfrmInError`/`XfrmFwdHdrError` for packets still in flight to a recently deleted Pod or brief `XfrmInNoStates`/`XfrmOutNoStates` during a node reboot, can happen legitimately). Persistent `XfrmInStateProtoError` indicates a key-ID or anti-replay sequence mismatch between nodes (mitigated by performing a proper key rotation), while `XfrmOutPolBlock` means Cilium dropped packets that would otherwise have left in plaintext.
3. For wire-level proof, run `tcpdump -l -n -i eth0 esp` (or `-i cilium_vxlan` in tunnel mode) to observe `ESP(spi=..., seq=...)` packets corresponding to your cross-node test flow. Remember Cilium's capture nuance: without an `esp` filter on a receiving interface, you will see **both** the outer encrypted ESP packet and the recirculated decrypted inner packet on the same interface—that is normal Linux XFRM recirculation, not a plaintext leak.

---

## Comparison and Decision Framework: Istio vs Cilium vs NetworkPolicy

Choose the tool based on the security boundary you actually need—and remember that mature clusters frequently combine them.

| Dimension | Kubernetes `NetworkPolicy` | Cilium WireGuard | Cilium IPsec | Istio mTLS (Sidecar / Ambient) |
|-----------|----------------------------|------------------|--------------|--------------------------------|
| **Primary Job** | L3/L4 reachability (allow/deny) | Transparent cross-node encryption | Transparent cross-node encryption | Workload-to-workload encryption + identity |
| **OSI Layer** | L3/L4 | L3 (kernel WireGuard tunnel) | L3 (kernel XFRM/ESP) | L4/L7 (Envoy sidecar or `ztunnel` HBONE) |
| **Same-Node Pod Traffic** | Filtered (allow/deny) | **Not encrypted** (by design) | **Not encrypted** (by design) | **Encrypted** (between Pod proxies) |
| **Cryptographic Identity** | None (IP/label selectors) | Node-level key-pair (`CiliumNode`) | Cluster PSK (`+` per-tunnel derived) | Per-Pod X.509 **SPIFFE** (`ns`/`sa`) |
| **Key Management** | N/A | Automatic (`cilium-agent`) | Manual Secret + periodic rotation | Automatic (`istiod` CA + SDS) |
| **Sidecar Overhead** | None | None | None | Envoy sidecar per Pod (or per-node `ztunnel`) |
| **Traffic Coverage** | TCP, UDP, SCTP | Eligible cross-node IP traffic between Cilium-managed Pods (host/node traffic opt-in via beta `nodeEncryption`; excludes same-node, control-plane host traffic by default, XDP/non-Geneve DSR paths) | Eligible cross-node IP traffic between Cilium-managed Pods (excludes same-node, host policies, CNI chaining) | TCP/HTTP/gRPC (sidecar & HBONE focus) |
| **Firewall / Kernel Needs** | CNI support | Kernel `>= 5.6` WireGuard, UDP `51871` | Kernel `CONFIG_XFRM*` + `GCM`, ESP | Webhook admission, no node UDP tunnel port |

**Decision guidance:**
- **Need transparent cross-node encryption between Cilium-managed Pods with minimal memory overhead and no sidecars?** Use **Cilium WireGuard** (or **Cilium IPsec** if your environment requires kernel XFRM/ESP IPsec; verify any compliance/FIPS requirement against the applicable standard and host OS validated cryptographic module). To mitigate the undiscovered-endpoint first-packet window, combine it with egress controls: use `CiliumNetworkPolicy`/`CiliumClusterwideNetworkPolicy` to disallow `reserved:world` or restrict external egress with `toCIDR`/`toCIDRSet`/`toFQDNs` (native Kubernetes `NetworkPolicy` supports Pod/Namespace selectors and `ipBlock` CIDRs, not `reserved:world` entities or FQDN selectors), and/or enable `encryption.strictMode.egress` (covers only the configured IPv4 pod CIDR and allows unencrypted node-identity traffic when `allowRemoteNodeIdentities=true` is required). Optionally add `encryption.strictMode.ingress` (WireGuard-only, unsupported with IPsec or CNI chaining, and reliant on Cilium BPF programs attached to all pod-routable interfaces) as a receiver-side backstop that drops unencrypted cluster-internal Pod traffic after it has crossed the wire.
- **Need cryptographic per-ServiceAccount workload identity, same-node Pod encryption, or L7 `AuthorizationPolicy` tied to verified client identities?** Use **Istio mTLS** with `PeerAuthentication` `STRICT`.
- **Running defense-in-depth in a regulated cluster?** Run **Kubernetes `NetworkPolicy`** for L3/L4 segmentation together with **Cilium WireGuard** (protecting eligible cross-node paths between Cilium-managed Pods in non-host network namespaces; note that host-network Pods and node traffic require opt-in beta `encryption.nodeEncryption=true`, control-plane nodes opt out by default, and same-node traffic, external hops, and XDP/non-Geneve DSR load-balancer redirects remain outside WireGuard encryption) and/or **Istio `STRICT` mTLS** (protecting and authenticating application-tier services, including same-node Pod-to-Pod traffic).

---

## CKS Practice Pattern Walkthroughs

The public CNCF CKS v1.37 curriculum includes **Implement Pod-to-Pod encryption (Cilium, Istio)** under **Minimize Microservice Vulnerabilities (20%)**. Inspect live cluster state before changing policies using these three operational workflows. <!-- exam-version-literal: example 1.37 -->

### Pattern 1: Migrate a Target Namespace to Istio `STRICT` mTLS Without Breaking Callers

**Practice scenario:** Ensure workloads in namespace `payments` only accept encrypted mTLS traffic via Istio, without disrupting existing callers or Deployments in `payments`.

1. **Inspect current state and inventory callers:**
   ```bash
   kubectl get ns payments --show-labels
   kubectl get pods -n payments
   kubectl get peerauthentication,destinationrule -A
   ```
   Identify every client namespace/workload calling services in `payments`, and check for any `DestinationRule` setting `trafficPolicy.tls.mode: DISABLE` on `payments` hosts.
2. **Migrate servers AND all callers into the mesh (while still in `PERMISSIVE`):** Label `payments` and each caller namespace with `istio-injection=enabled`, roll their Deployments, and verify `2/2 READY` on both server and client Pods (and fix or remove any conflicting `DestinationRule` with `tls.mode: DISABLE`):
   ```bash
   kubectl label namespace payments istio-injection=enabled --overwrite
   kubectl rollout restart deployment -n payments
   kubectl rollout status deployment -n payments
   kubectl get pods -n payments   # confirm 2/2 READY

   # Repeat for every caller namespace (e.g., frontend) before enforcing STRICT:
   kubectl label namespace frontend istio-injection=enabled --overwrite
   kubectl rollout restart deployment -n frontend
   kubectl rollout status deployment -n frontend
   kubectl get pods -n frontend   # confirm 2/2 READY
   ```
3. **Verify no remaining plaintext callers before enforcement:** Check Istio telemetry (such as the Grafana dashboard referenced in Istio's migration guide) or audit caller namespaces to confirm no active caller is still sending plaintext. If a caller cannot yet be migrated to Istio, keep `PERMISSIVE` mode (paired with authorization policies) rather than locking down prematurely.
4. **Apply namespace-scoped `PeerAuthentication` (`STRICT`):**
   ```bash
   cat <<'EOF' | kubectl apply -f -
   apiVersion: security.istio.io/v1
   kind: PeerAuthentication
   metadata:
     name: default
     namespace: payments
   spec:
     mtls:
       mode: STRICT
   EOF
   ```
5. **Verify:** Check `kubectl get peerauthentication -n payments`, run `istioctl analyze -n payments`, and verify a successful baseline followed by continued meshed client success and failed plaintext access from an unmeshed Pod (for example, illustrative `000` / curl exit code `56` in Istio's migration fixture).

### Pattern 2: Diagnose Why `STRICT` mTLS Breaks a Meshed Caller (or Fails to Block Plaintext)

**Practice scenario:** After enabling `STRICT` in namespace `orders`, either (a) meshed Pod `web` fails when calling `orders-api`, or (b) an unmeshed Pod still receives `200`.

- **Case (a) — Meshed caller fails:** Check `kubectl get pods -n <client-ns>` (is the caller actually `2/2`?), then run `kubectl get destinationrule -A -o yaml` and `istioctl analyze -A`. A conflicting `DestinationRule` with `trafficPolicy.tls.mode: DISABLE` forces the client sidecar to send plaintext to a `STRICT` server. Change it to `ISTIO_MUTUAL` or remove the conflicting TLS block.
- **Case (b) — Unmeshed caller still succeeds:** Check `kubectl get pods -n orders` (if the server Pod is `1/1`, it has no Envoy sidecar so `PeerAuthentication` cannot intercept its traffic!), then run `kubectl get peerauthentication -n orders -o yaml` to check whether a narrower workload-specific policy overrides `default` to `PERMISSIVE` or `DISABLE`, or whether `portLevelMtls` disables mTLS on the target container port.

### Pattern 3: Verify or Enable Cilium Transparent Encryption

**Practice scenario:** Verify whether Cilium transparent encryption is enabled on the cluster and, if not, enable WireGuard encryption and confirm peers and cross-node tunnel traffic are active.

1. **Inspect current status across nodes:**
   ```bash
   for pod in $(kubectl -n kube-system get pod -l k8s-app=cilium -o jsonpath='{.items[*].metadata.name}'); do
     echo "=== $pod ==="
     kubectl -n kube-system exec "$pod" -- cilium-dbg encrypt status
   done
   kubectl -n kube-system get cm cilium-config -o yaml | grep -E "enable-wireguard|enable-ipsec"
   ```
2. **Enable via Helm (if Helm-managed) or ConfigMap (static/unmanaged installs):**
   ```bash
   # If managed by Cilium CLI / Helm:
   helm upgrade cilium cilium/cilium --namespace kube-system --reuse-values \
     --set encryption.enabled=true \
     --set encryption.type=wireguard
   kubectl -n kube-system rollout status ds/cilium
   ```
   *(If Cilium is not reconciled by Helm or GitOps, Cilium's WireGuard guide documents setting `enable-wireguard: "true"` in `cm/cilium-config` and restarting each Cilium agent instance with `kubectl -n kube-system rollout restart ds/cilium`.)*
3. **Verify:** Re-run `cilium-dbg encrypt status` across the Cilium agent Pods (confirming `Encryption: Wireguard`, `Interface: cilium_wg0`, and `Number of peers: <N-1>`), check `cilium-dbg debuginfo --output json | jq .encryption` on the agents hosting cross-node test Pods after sending traffic (confirming matching peer public keys, expected peer IPs in `peers[*].allowed-ips`—remote node IPs in default tunnel mode, or remote Pod IPs in native routing mode—and a valid `last-handshake-time` for the matching peer, noting that WireGuard reuses an active session between timer-driven rekeys), and use routing-mode-aware flow-correlated captures on `cilium_wg0` (decoded VXLAN UDP `8472` inner Pod flow in tunnel mode, or Pod IPs directly in native mode) and underlay UDP `51871` to verify the test flow itself.

---

## Did You Know?

- **Cilium's IPsec `+` key prefix prevents a published vulnerability**: Legacy global IPsec keys were deprecated in Cilium v1.16 (`GHSA-pwqm-x5x6-5586`) because reusing one static key across every node pair risks nonce reuse; appending `+` to the key ID (e.g., `3+`) instructs Cilium to derive unique per-tunnel keys automatically. <!-- exam-version-literal: historical 1.16 -->
- **Istio root-namespace `PeerAuthentication` policies silently ignore selectors**: Putting `spec.selector` inside a `PeerAuthentication` in `istio-system` does not target workloads across namespaces—Istio's reference explicitly notes that root-namespace `PeerAuthentication` policies with workload selectors are ignored.
- **Same-node traffic stays plaintext in Cilium by design**: Both Cilium WireGuard and Cilium IPsec intentionally skip encrypting packets between two Pods scheduled on the same worker node, because an attacker who already has host-level packet-capture privileges on that node can inspect local interfaces regardless.
- **Cilium automatically exempts control-plane nodes from node-to-node WireGuard**: When `encryption.nodeEncryption=true` is enabled, Cilium opts out nodes labeled `node-role.kubernetes.io/control-plane` so a rebooted worker with a fresh WireGuard key can still reach `kube-apiserver` to publish its new public key.

---

## Common Mistakes

| Mistake | Why It Hurts | Solution |
|---------|--------------|----------|
| Assuming `NetworkPolicy` encrypts traffic | `NetworkPolicy` only filters L3/L4 reachability; bytes still travel in plaintext across nodes. | Pair `NetworkPolicy` with Istio mTLS or Cilium WireGuard/IPsec for confidentiality in transit. |
| Labeling a namespace `istio-injection=enabled` without restarting Pods | Existing Pods remain `1/1` without `istio-proxy`, so `PeerAuthentication` never enforces on them. | Run `kubectl rollout restart deployment -n <ns>` and verify `2/2 READY` on every Pod. |
| Putting a `selector` on a `PeerAuthentication` in `istio-system` | Istio ignores workload selectors on root-namespace `PeerAuthentication` objects, leaving workloads unprotected. | Keep mesh-wide `istio-system` policies selector-free; place selector-scoped policies in the workload's namespace. |
| Using the Kubernetes `Service` port in `portLevelMtls` | `portLevelMtls` matches the container's workload port, not the Service port, so the override silently fails to match. | Specify the container's `containerPort` (which must also be bound to a Service) and include `spec.selector`. |
| Leaving a conflicting `DestinationRule` with `tls.mode: DISABLE` | Meshed clients are forced to send plaintext to a `STRICT` server and fail even though both Pods have sidecars. | Audit `kubectl get destinationrule -A` and use `ISTIO_MUTUAL` (or remove the override to rely on Auto mTLS). |
| Creating `cilium-ipsec-keys` in `default` instead of `kube-system` | `cilium-agent` Pods fail to start or mount the key because the Secret must live in Cilium's namespace. | Always create `cilium-ipsec-keys` in `kube-system` (or whichever namespace runs the `cilium` DaemonSet). |
| Testing Cilium encryption between two Pods on the same node | Same-node traffic bypasses `cilium_wg0` and IPsec XFRM by design, producing misleading capture results. | Schedule test Pods on **different** worker nodes (e.g., via `podAntiAffinity` or `nodeName`) before running `tcpdump`. |

---

## Quiz

Test your ability to reason about Istio mTLS, Cilium transparent encryption, and `NetworkPolicy` boundaries.

<details>
<summary>1. <strong>A team adds a default-deny ingress and egress <code>NetworkPolicy</code> in namespace <code>billing</code>, then opens TCP port <code>8080</code> only from <code>app: checkout</code> to <code>app: billing</code>. An auditor reports that internal HTTP requests carrying card tokens are still readable via packet capture between worker nodes. Why did <code>NetworkPolicy</code> fail to prevent this, and what fixes it?</strong></summary>

Kubernetes `NetworkPolicy` operates strictly at Layers 3 and 4 to allow or block connections based on Pod/Namespace selectors, CIDRs, and ports. As Kubernetes 1.37's documentation explicitly states, `NetworkPolicy` has no TLS or encryption capability. Restricting who can connect does not encrypt the packets of allowed connections. To protect traffic in transit between nodes, add a transport-encryption layer such as Cilium transparent encryption (WireGuard or IPsec) at the CNI layer or Istio mTLS (`PeerAuthentication` `STRICT`) at the service-mesh layer—while keeping `NetworkPolicy` for L3/L4 segmentation. <!-- exam-version-literal: example 1.37 -->

</details>

<details>
<summary>2. <strong>You label namespace <code>payments</code> with <code>istio-injection=enabled</code> and apply a namespace-wide <code>PeerAuthentication</code> (<code>name: default</code>, <code>namespace: payments</code>, <code>mode: STRICT</code>). When you test with <code>curl</code> from an unmeshed Pod in <code>default</code> to <code>http://api.payments:8080</code>, it still returns <code>HTTP 200</code>. What went wrong, and how do you verify the fix?</strong></summary>

Automatic sidecar injection happens via a mutating admission webhook only when Pods are created. Existing Pods in `payments` were already running before you labeled the namespace, so they are still `1/1 READY` with no `istio-proxy` sidecar to enforce `PeerAuthentication`. Fix it by rolling the workload (`kubectl rollout restart deployment -n payments`), confirming `2/2 READY` on the new Pods, and re-running both tests—a meshed client must continue to succeed while the unmeshed plaintext request must now fail (for example, `000` / curl exit code `56`, connection reset by peer, as illustrated in Istio's migration guide).

</details>

<details>
<summary>3. <strong>In namespace <code>shop</code>, a mesh-wide <code>PeerAuthentication</code> in <code>istio-system</code> sets <code>mode: STRICT</code>, a namespace-wide policy in <code>shop</code> sets <code>mode: PERMISSIVE</code>, and a workload policy in <code>shop</code> selecting <code>app: ledger</code> sets <code>mode: STRICT</code> with <code>portLevelMtls</code> setting port <code>9090</code> to <code>DISABLE</code>. What mTLS mode applies to (a) <code>app: catalog</code> on port <code>8080</code>, (b) <code>app: ledger</code> on port <code>8080</code>, and (c) <code>app: ledger</code> on container port <code>9090</code> (exposed via Service port <code>80</code>)?</strong></summary>

Istio evaluates `PeerAuthentication` from most specific to least specific (workload > namespace > mesh):
- **(a) `app: catalog:8080`**: `PERMISSIVE`, because the namespace policy in `shop` overrides the mesh-wide `STRICT` policy in `istio-system`.
- **(b) `app: ledger:8080`**: `STRICT`, because the workload-specific policy selecting `app: ledger` overrides the `shop` namespace policy.
- **(c) `app: ledger` container port `9090`**: `DISABLE` (plaintext allowed), because `portLevelMtls` applies to the workload's container port (`9090`), not the Kubernetes Service port (`80`), and the policy includes a workload `selector` and the port is bound to a Service.

</details>

<details>
<summary>4. <strong>Why is leaving Istio in <code>PERMISSIVE</code> mode insufficient for a hardened zero-trust namespace even though Istio's Auto mTLS already upgrades traffic between sidecar-injected Pods?</strong></summary>

Auto mTLS encrypts traffic only when both peers have Istio proxies. Under `PERMISSIVE` mode, the server sidecar still accepts plaintext connections from any unmeshed Pod—including a newly deployed Pod that opts out of injection (`sidecar.istio.io/inject: "false"`) or a compromised workload in an unmeshed namespace. Worse, Istio documents that in `PERMISSIVE` mode no authentication or authorization checks are performed for plaintext traffic by default. Switching to `STRICT` after migrating all clients closes the plaintext downgrade path.

</details>

<details>
<summary>5. <strong>After enabling Cilium WireGuard on a 4-node cluster, you select the Cilium agent Pod on <code>worker-1</code> (<code>CILIUM_POD=$(kubectl -n kube-system get pod -l k8s-app=cilium --field-selector spec.nodeName=worker-1 -o jsonpath='{.items[0].metadata.name}')</code>) and run <code>kubectl -n kube-system exec "$CILIUM_POD" -- cilium-dbg encrypt status</code>. It reports <code>Encryption: Wireguard</code>, <code>Interface: cilium_wg0</code>, and <code>Number of peers: 0</code>. What problem class does <code>Number of peers: 0</code> indicate first, and how does that differ from diagnosing a firewall blocking UDP port <code>51871</code>?</strong></summary>

On a 4-node cluster, each node should report `Number of peers: 3` (`N - 1`). In Cilium v1.20.5 (`dumpWireGuardStatus`), `Number of peers` is computed directly from `len(wgDevice.Peers)`—the number of **configured** WireGuard peers on `cilium_wg0`. Therefore, `Number of peers: 0` indicates a **peer registration/discovery problem first**: inspect `CiliumNode` annotations (`network.cilium.io/wg-pub-key`) to verify the other nodes actually restarted with WireGuard enabled and published their public keys, and check whether `worker-1`'s `cilium-agent` is syncing `CiliumNode` objects from `kube-apiserver`. By contrast, a host firewall or security group blocking **UDP port `51871`** can prevent WireGuard handshakes even while configured peers remain present (`Number of peers: 3`); to diagnose connectivity, generate cross-node test traffic and verify via `cilium-dbg debuginfo --output json | jq .encryption` on the agents on both test nodes that the matching peer has a valid, non-empty `last-handshake-time` (alongside matching `peers[*].public-key` and expected `peers[*].allowed-ips`—remote node IPs in default tunnel mode, or remote Pod IPs in native routing mode; note that WireGuard reuses an established session between timer-driven rekeys, so a single request need not advance `last-handshake-time`), and use correlated `cilium_wg0` and underlay UDP `51871` captures to prove the test flow traversed the tunnel. <!-- exam-version-literal: example 1.20 -->

</details>

<details>
<summary>6. <strong>A compliance team runs <code>tcpdump</code> on a worker node running Cilium WireGuard and discovers plaintext HTTP traffic between <code>frontend-pod</code> and <code>cache-pod</code>, both scheduled on <code>worker-2</code>. Is Cilium WireGuard broken?</strong></summary>

No—this is expected, documented Cilium behavior. Both Cilium WireGuard and Cilium IPsec intentionally do **not** encrypt traffic between two Pods running on the same node, because packets never traverse an inter-node network link and anyone with root/capture access on the node can already observe local traffic. To verify WireGuard is working, schedule the client and server Pods on **different** nodes and capture on `cilium_wg0` and `eth0` (`udp port 51871`). If compliance requires encrypting same-node Pod-to-Pod traffic as well, layer Istio mTLS (or application-level TLS) on top.

</details>

<details>
<summary>7. <strong>You are configuring Cilium IPsec and see an older blog post suggesting <code>--from-literal=keys="3 rfc4106(gcm(aes)) &lt;hex&gt; 128"</code> (without a <code>+</code> sign). Why should you change <code>3</code> to <code>3+</code>, and what happens if you later rotate the key without changing <code>3</code> to <code>4</code>?</strong></summary>

The `+` sign tells Cilium to derive **per-tunnel IPsec keys** rather than using a single global IPsec key across all node pairs. Global IPsec keys were deprecated in Cilium v1.16 (`GHSA-pwqm-x5x6-5586`) as insecure. During key rotation, you must increment the numeric `KEYID` monotonically (e.g., `3+` to `4+`, rolling `15 -> 1`). Updating the key material without incrementing `KEYID` causes nodes to disagree on the SPI/key mapping and triggers kernel `XfrmInStateProtoError` packet drops. <!-- exam-version-literal: historical 1.16 -->

</details>

<details>
<summary>8. <strong>A platform team enables Cilium WireGuard with <code>encryption.nodeEncryption=true</code> and asks why traffic from worker nodes to <code>kube-apiserver</code> on the control plane is not wrapped in WireGuard. Should they clear <code>node-encryption-opt-out-labels</code> to force it?</strong></summary>

No—clearing `node-encryption-opt-out-labels` is strongly discouraged by Cilium. Control-plane nodes (`node-role.kubernetes.io/control-plane`) opt out of node-to-node WireGuard encryption by default to avoid a bootstrapping deadlock: if a worker node reboots and generates a new WireGuard key-pair, it must connect to `kube-apiserver` to update its `CiliumNode` public-key annotation. If that control-plane connection itself required WireGuard using the old key, the worker would be locked out permanently until manually intervened. `kube-apiserver` traffic is already protected by Kubernetes mTLS, and Cilium-managed Pods running on control-plane nodes still receive Pod-to-Pod WireGuard encryption.

</details>

---

## Hands-On Exercise

This two-part lab uses a disposable multi-node `kind` cluster (`kind` v0.33.0 defaults to `kindest/node:v1.37.0`, and its release notes state that you must pin the published `@sha256` digest to guarantee the release image). Because Cilium skips same-node encryption by design, the cluster uses **1 control-plane node and 2 worker nodes** so you can verify genuine cross-node encryption as well as Istio `PeerAuthentication` `STRICT` enforcement.

> **Lab execution note**: All outputs shown below are **expected (illustrative)** outputs derived from upstream Istio v1.32 and Cilium v1.20 documentation; run these steps in your own local Docker/kind environment to observe live cluster output. <!-- exam-version-literal: example 1.20 1.32 -->

### Goal

1. Deploy a 3-node Kubernetes v1.37 `kind` cluster with Cilium WireGuard transparent encryption enabled, verify peer registration across all nodes, and prove with test-node `debuginfo` inspection and flow-correlated `cilium_wg0` (VXLAN-decoded inner Pod flow in default tunnel mode) and underlay UDP `51871` captures that cross-node test traffic traverses WireGuard. <!-- exam-version-literal: example 1.37 -->
2. Install Istio (`default` profile), verify a successful `PERMISSIVE` baseline, lock down a namespace to `STRICT` mTLS, and prove continued meshed success and rejected unmeshed plaintext access.

### Setup

- [ ] Verify Docker, `kind` (v0.33.0+), `kubectl`, `helm`, `jq`, and `istioctl` (Istio 1.31 or 1.32) are installed on your local Linux/macOS workstation. <!-- exam-version-literal: example 1.31 1.32 -->
- [ ] Create a 3-node `kind` cluster with default CNI disabled (so Cilium acts as the CNI) using the v1.37.0 node image (`kind` v0.33.0 publishes `kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5`). <!-- exam-version-literal: example 1.37 -->

```bash
[[ -z ${P2P_CREATED:-} && -z ${P2P_DIR:-} ]] ||
  { echo 'This shell already records a lab run; run the cleanup block first.' >&2; false; } &&
  { P2P_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) && [[ -n $P2P_DOCKER_ID ]] ||
    { echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
      unset P2P_DOCKER_ID; false; }; } &&
  P2P_DIR=$(mktemp -d /tmp/cks-p2p.XXXXXXXX) &&
  P2P_CLUSTER=cks-p2p-$(printf %s "${P2P_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
  printf '%s\n' "$P2P_DOCKER_ID" > "$P2P_DIR/docker-id" &&
  cat <<'EOF' > "$P2P_DIR/kind-p2p-137.yaml" &&
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
  - role: control-plane
    image: kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
  - role: worker
    image: kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
  - role: worker
    image: kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
networking:
  disableDefaultCNI: true
EOF
  printf 'P2P_DIR=%s\nP2P_CLUSTER=%s\nP2P_DOCKER_ID=%s\n' "$P2P_DIR" "$P2P_CLUSTER" "$P2P_DOCKER_ID" &&
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$P2P_CLUSTER" --config "$P2P_DIR/kind-p2p-137.yaml" \
    --kubeconfig "$P2P_DIR/kubeconfig" \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
  P2P_CREATED=true &&
  export KUBECONFIG="$P2P_DIR/kubeconfig" KUBECACHEDIR="$P2P_DIR/cache" &&
  kubectl --context "kind-${P2P_CLUSTER:?}" get nodes
```

The block refuses to run while this shell still records an earlier run, so a second run cannot overwrite the first run's names. It records the ID of the Docker daemon that answered, so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private directory with `mktemp -d`, derives a per-run cluster name such as `cks-p2p-ab3de5fg` from its random suffix, and creates the cluster with kind's Docker provider (`KIND_EXPERIMENTAL_PROVIDER=docker`, whatever your shell sets), writing its kubeconfig into that directory so your usual kubeconfig is not changed. `--image` applies the same pinned digest to every node. Only after creation succeeds does it set `P2P_CREATED` and export `KUBECONFIG` for the run's kubeconfig and `KUBECACHEDIR` for a cache directory beside it, so `kubectl` and Helm in this terminal reach only this cluster and keep their discovery and HTTP caches out of `~/.kube/cache`. kind names the worker nodes `<cluster>-worker` and `<cluster>-worker2` and the context `kind-<cluster>`; the commands below build those names from `P2P_CLUSTER`, and every `kubectl`, `helm install` and `istioctl` command passes that context (`--context` or `--kube-context`). In a terminal without `P2P_CLUSTER` Bash refuses to run them, and in one without this run's `KUBECONFIG` they stop because the context does not exist, so no command can fall back to your default cluster. Use this terminal for the whole lab. Continue only when the block printed the `P2P_DIR=...`, `P2P_CLUSTER=...` and `P2P_DOCKER_ID=...` lines and `kubectl get nodes` listed the three nodes. If `kind create cluster` fails, `P2P_CREATED` stays unset, but the cluster can survive the failure. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run's directory with `rm -f "$P2P_DIR/kubeconfig" "$P2P_DIR/kind-p2p-137.yaml"; kept_id=$(<"$P2P_DIR/docker-id"); rm -f "$P2P_DIR/docker-id" && rmdir "$P2P_DIR" && unset P2P_DIR P2P_CLUSTER P2P_DOCKER_ID || { printf '%s\n' "$kept_id" > "$P2P_DIR/docker-id"; false; }`, and run the block again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$P2P_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for the `P2P_CLUSTER` name the block printed. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `P2P_CREATED=true` and then the Cleanup block, which deletes it. If the listing succeeds and does not show the name, remove the directory and variables as for a name clash.

*(Nodes remain `NotReady` until Cilium is installed—that is expected.)*

### Step 1 - Install Cilium with WireGuard Encryption and Verify Peers

- [ ] Install Cilium 1.20.5 via Helm with `encryption.enabled=true` and `encryption.type=wireguard`. <!-- exam-version-literal: example 1.20 -->
- [ ] Wait for all `cilium` Pods and cluster nodes to become `Ready`.
- [ ] Check `cilium-dbg encrypt status` and `cilium-dbg status | grep -i Encryption` on every Cilium agent Pod (not a single arbitrary `ds/cilium` Pod) to confirm `Number of peers: 2` (`Peers: 2`) on all 3 nodes, and confirm every `CiliumNode` published `network.cilium.io/wg-pub-key`.

```bash
helm repo add cilium https://helm.cilium.io/
helm repo update

docker pull quay.io/cilium/cilium:v1.20.5
KIND_EXPERIMENTAL_PROVIDER=docker kind load docker-image quay.io/cilium/cilium:v1.20.5 --name "${P2P_CLUSTER:?set by the Setup block}"

helm install --kube-context "kind-${P2P_CLUSTER:?}" cilium cilium/cilium --version 1.20.5 \
  --namespace kube-system \
  --set image.pullPolicy=IfNotPresent \
  --set ipam.mode=kubernetes \
  --set encryption.enabled=true \
  --set encryption.type=wireguard

kubectl --context "kind-${P2P_CLUSTER:?}" -n kube-system rollout status ds/cilium --timeout=180s
kubectl --context "kind-${P2P_CLUSTER:?}" wait --for=condition=Ready nodes --all --timeout=120s

# Verify WireGuard encryption status on every cluster node's Cilium agent
for node in $(kubectl --context "kind-${P2P_CLUSTER:?}" get nodes -o jsonpath='{.items[*].metadata.name}'); do
  pod=$(kubectl --context "kind-${P2P_CLUSTER:?}" -n kube-system get pod -l k8s-app=cilium --field-selector "spec.nodeName=${node}" -o jsonpath='{.items[0].metadata.name}')
  echo "=== ${node} (${pod}) ==="
  kubectl --context "kind-${P2P_CLUSTER:?}" -n kube-system exec "${pod}" -- cilium-dbg encrypt status
  kubectl --context "kind-${P2P_CLUSTER:?}" -n kube-system exec "${pod}" -- cilium-dbg status | grep -i Encryption
done

# Single-quote the full custom-columns spec so the shell preserves \. inside the annotation key
kubectl --context "kind-${P2P_CLUSTER:?}" get ciliumnodes -o 'custom-columns=NAME:.metadata.name,WG_PUBKEY:.metadata.annotations.network\.cilium\.io/wg-pub-key'
```

<details>
<summary>Expected output and troubleshooting notes</summary>

Expected `cilium-dbg encrypt status` output (illustrative):

```text
Encryption: Wireguard
Interface: cilium_wg0
  Public key: <base64-pubkey>
  Number of peers: 2
```

Expected `cilium-dbg status | grep -i Encryption` output (illustrative):

```text
Encryption: Wireguard [cilium_wg0 (Pubkey: <base64-pubkey>, Port: 51871, Peers: 2)]
```

Each of the 3 nodes should list a non-empty `WG_PUBKEY` annotation and 2 configured peers (`total nodes - 1`). Note: WireGuard requires the host Linux kernel (or Docker Desktop Linux VM kernel) to include `CONFIG_WIREGUARD`; if `cilium` fails with a missing WireGuard module, check `modinfo wireguard` on the Docker host.
</details>

### Step 2 - Verify Cross-Node Traffic Uses the WireGuard Tunnel

- [ ] Deploy a server Pod (`nginx:alpine`) pinned to `$P2P_CLUSTER-worker` and a client Pod (`curlimages/curl`) pinned to `$P2P_CLUSTER-worker2`.
- [ ] Select the Cilium agent Pods on **both** test nodes, generate cross-node HTTP traffic, and verify `cilium-dbg debuginfo` shows matching peer public keys, expected `peers[*].allowed-ips` (remote worker node IPs in Cilium's default VXLAN tunnel mode; remote Pod IPs are also added in native routing mode), and a valid, non-empty `last-handshake-time` for the matching peer (WireGuard reuses an established session and rekeys on timers, so a single HTTP request need not advance the timestamp; the correlated packet captures below verify the test flow itself).
- [ ] Run bounded flow-correlated captures in the same shell on `cilium_wg0` (decoding VXLAN UDP `8472` outer node-IP frames to confirm the inner `${CLIENT_IP} <-> ${SERVER_IP}` flow) and on `eth0` (`udp port 51871`) while sending a live `curl` request.

```bash
kubectl --context "kind-${P2P_CLUSTER:?}" create namespace cni-test

cat <<EOF | kubectl --context "kind-${P2P_CLUSTER:?}" apply -n cni-test -f -
apiVersion: v1
kind: Pod
metadata:
  name: web-server
  labels:
    app: web-server
spec:
  nodeName: ${P2P_CLUSTER:?}-worker
  containers:
    - name: nginx
      image: nginx:alpine
      ports:
        - containerPort: 80
---
apiVersion: v1
kind: Service
metadata:
  name: web-server
spec:
  selector:
    app: web-server
  ports:
    - port: 80
      targetPort: 80
---
apiVersion: v1
kind: Pod
metadata:
  name: web-client
spec:
  nodeName: ${P2P_CLUSTER:?}-worker2
  containers:
    - name: curl
      image: curlimages/curl
      command: ["sleep", "3600"]
EOF

kubectl --context "kind-${P2P_CLUSTER:?}" -n cni-test wait --for=condition=Ready pod/web-server pod/web-client --timeout=90s

# Capture the actual test Pod IPs, worker node IPs, and the Cilium agents on BOTH test nodes
SERVER_IP=$(kubectl --context "kind-${P2P_CLUSTER:?}" -n cni-test get pod web-server -o jsonpath='{.status.podIP}')
CLIENT_IP=$(kubectl --context "kind-${P2P_CLUSTER:?}" -n cni-test get pod web-client -o jsonpath='{.status.podIP}')
WORKER1_IP=$(kubectl --context "kind-${P2P_CLUSTER:?}" get node "${P2P_CLUSTER:?}-worker" -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}')
WORKER2_IP=$(kubectl --context "kind-${P2P_CLUSTER:?}" get node "${P2P_CLUSTER:?}-worker2" -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}')
CILIUM_W1=$(kubectl --context "kind-${P2P_CLUSTER:?}" -n kube-system get pod -l k8s-app=cilium --field-selector "spec.nodeName=${P2P_CLUSTER:?}-worker" -o jsonpath='{.items[0].metadata.name}')
CILIUM_W2=$(kubectl --context "kind-${P2P_CLUSTER:?}" -n kube-system get pod -l k8s-app=cilium --field-selector "spec.nodeName=${P2P_CLUSTER:?}-worker2" -o jsonpath='{.items[0].metadata.name}')

echo "web-server=${SERVER_IP} (on ${P2P_CLUSTER}-worker ${WORKER1_IP}, agent ${CILIUM_W1})"
echo "web-client=${CLIENT_IP} (on ${P2P_CLUSTER}-worker2 ${WORKER2_IP}, agent ${CILIUM_W2})"

# Generate cross-node HTTP traffic
kubectl --context "kind-${P2P_CLUSTER:?}" -n cni-test exec web-client -- curl -s -o /dev/null -w "HTTP %{http_code}\n" http://web-server

# Inspect WireGuard peer entries on BOTH test-node agents:
# In default VXLAN tunnel mode (Cilium v1.20.5 pkg/wireguard/agent/agent.go), peers[*].allowed-ips
# contains the remote worker node IPs (WORKER2_IP/32 on CILIUM_W1, WORKER1_IP/32 on CILIUM_W2);
# in native routing mode, it also includes remote Pod IPs. Confirm matching peer public keys and
# a valid, non-empty last-handshake-time for the matching peer (WireGuard reuses an established
# session between timer-driven rekeys, so a single HTTP request need not advance this timestamp;
# the correlated packet captures below prove the test flow traversed the tunnel).
for agent in "${CILIUM_W1}" "${CILIUM_W2}"; do
  echo "=== WireGuard debuginfo on ${agent} ==="
  kubectl --context "kind-${P2P_CLUSTER:?}" -n kube-system exec "${agent}" -- cilium-dbg debuginfo --output json | \
    jq '.encryption.wireguard.interfaces[0] | {name, listen_port: .["listen-port"], public_key: .["public-key"], peer_count: .["peer-count"], peers: [.peers[] | {endpoint, public_key: .["public-key"], allowed_ips: .["allowed-ips"], last_handshake: .["last-handshake-time"]}]}'
done

# Flow-correlated wire-level proof (same shell, bounded captures — no missing variables or hanging tcpdump):
# 1) Install tcpdump inside the test node's Cilium Pod (per Cilium's Validate the Setup guide)
kubectl --context "kind-${P2P_CLUSTER:?}" -n kube-system exec "${CILIUM_W1}" -- bash -c 'apt-get update -qq && apt-get install -y -qq tcpdump'

# 2) Start bounded captures on BOTH cilium_wg0 (decoding VXLAN UDP 8472 to inspect the inner
#    CLIENT_IP <-> SERVER_IP Pod flow in default tunnel mode; in native routing mode, filter
#    cilium_wg0 directly on "host ${CLIENT_IP} and host ${SERVER_IP}") and eth0 (UDP 51871):
if [[ -n ${P2P_DIR:-} && -d $P2P_DIR ]]; then
  kubectl --context "kind-${P2P_CLUSTER:?}" -n kube-system exec "${CILIUM_W1}" -- \
    timeout 15 tcpdump -l -n -v -T vxlan -c 20 -i cilium_wg0 \
    "udp port 8472 and host ${WORKER1_IP} and host ${WORKER2_IP}" > "$P2P_DIR/wg0-capture.txt" 2>&1 &
  PID_WG=$!

  kubectl --context "kind-${P2P_CLUSTER:?}" -n kube-system exec "${CILIUM_W1}" -- \
    timeout 15 tcpdump -l -n -c 20 -i eth0 \
    "udp port 51871 and host ${WORKER1_IP} and host ${WORKER2_IP}" > "$P2P_DIR/eth0-capture.txt" 2>&1 &
  PID_ETH=$!

  sleep 2
  # 3) Send the correlated cross-node HTTP request while both captures are running
  kubectl --context "kind-${P2P_CLUSTER:?}" -n cni-test exec web-client -- curl -s -o /dev/null -w "HTTP %{http_code}\n" http://web-server

  # 4) Wait for both bounded captures to finish and inspect correlated timestamps and inner Pod IPs
  wait "${PID_WG}" "${PID_ETH}" || true
  echo "=== cilium_wg0 (decoded VXLAN inner headers should show ${CLIENT_IP} <-> ${SERVER_IP}) ==="
  cat "$P2P_DIR/wg0-capture.txt"
  echo "=== eth0 (encrypted WireGuard UDP 51871 frames between ${WORKER2_IP} and ${WORKER1_IP}) ==="
  cat "$P2P_DIR/eth0-capture.txt"
  rm -f -- "$P2P_DIR/wg0-capture.txt" "$P2P_DIR/eth0-capture.txt"
fi
```

### Step 3 - Install Istio and Deploy Meshed vs Unmeshed Workloads

- [ ] Install Istio (v1.32 or v1.31) using the `default` profile. <!-- exam-version-literal: example 1.31 1.32 -->
- [ ] Create namespaces `payments` (labeled `istio-injection=enabled`), `frontend` (labeled `istio-injection=enabled`), and `legacy` (no injection label).
- [ ] Deploy a server in `payments` and `curlimages/curl` clients in both `frontend` (meshed, `2/2`) and `legacy` (unmeshed, `1/1`).

```bash
istioctl --context "kind-${P2P_CLUSTER:?}" install --set profile=default -y

kubectl --context "kind-${P2P_CLUSTER:?}" create namespace payments
kubectl --context "kind-${P2P_CLUSTER:?}" create namespace frontend
kubectl --context "kind-${P2P_CLUSTER:?}" create namespace legacy

kubectl --context "kind-${P2P_CLUSTER:?}" label namespace payments istio-injection=enabled --overwrite
kubectl --context "kind-${P2P_CLUSTER:?}" label namespace frontend istio-injection=enabled --overwrite

cat <<'EOF' | kubectl --context "kind-${P2P_CLUSTER:?}" apply -n payments -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: billing
spec:
  replicas: 1
  selector:
    matchLabels:
      app: billing
  template:
    metadata:
      labels:
        app: billing
    spec:
      containers:
        - name: nginx
          image: nginx:alpine
          ports:
            - containerPort: 80
---
apiVersion: v1
kind: Service
metadata:
  name: billing
spec:
  selector:
    app: billing
  ports:
    - name: http
      port: 80
      targetPort: 80
EOF

for ns in frontend legacy; do
  cat <<'EOF' | kubectl --context "kind-${P2P_CLUSTER:?}" apply -n "${ns}" -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: client
spec:
  replicas: 1
  selector:
    matchLabels:
      app: client
  template:
    metadata:
      labels:
        app: client
    spec:
      containers:
        - name: curl
          image: curlimages/curl
          command: ["sleep", "3600"]
EOF
done

kubectl --context "kind-${P2P_CLUSTER:?}" -n payments rollout status deployment/billing --timeout=120s
kubectl --context "kind-${P2P_CLUSTER:?}" -n frontend rollout status deployment/client --timeout=120s
kubectl --context "kind-${P2P_CLUSTER:?}" -n legacy rollout status deployment/client --timeout=120s

# Confirm READY counts: payments & frontend = 2/2, legacy = 1/1
kubectl --context "kind-${P2P_CLUSTER:?}" get pods -A -l 'app in (billing,client)'
```

### Step 4 - Prove Default `PERMISSIVE` Behavior, Then Lock Down to `STRICT`

- [ ] Send requests from both `frontend` (meshed) and `legacy` (unmeshed) to `http://billing.payments` — confirm a successful baseline (`200`) from both under default `PERMISSIVE` mode.
- [ ] Apply a namespace-wide `PeerAuthentication` (`mode: STRICT`) in `payments`.
- [ ] Re-run both requests and confirm continued meshed success (`frontend` returns `200`) while plaintext access from `legacy` fails (for example, illustrative `000` / curl exit code `56` as shown in Istio's migration guide fixture).

```bash
p2p_must_fail() {  # usage: p2p_must_fail '<text the error must contain>' <command...>
  local out
  if out=$("${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* || ( $1 == no && $out == *[[:space:]]* ) || ( $1 == no && $out != *no ) ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
# Baseline under default PERMISSIVE mode (expected: both 200)
kubectl --context "kind-${P2P_CLUSTER:?}" -n frontend exec deploy/client -c curl -- \
  curl -s -o /dev/null -w "frontend->billing: %{http_code}\n" http://billing.payments
kubectl --context "kind-${P2P_CLUSTER:?}" -n legacy exec deploy/client -c curl -- \
  curl -s -o /dev/null -w "legacy->billing: %{http_code}\n" http://billing.payments

# Lock down payments namespace to STRICT mTLS
cat <<'EOF' | kubectl --context "kind-${P2P_CLUSTER:?}" apply -f -
apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata:
  name: default
  namespace: payments
spec:
  mtls:
    mode: STRICT
EOF

# Post-lockdown verification
kubectl --context "kind-${P2P_CLUSTER:?}" -n frontend exec deploy/client -c curl -- \
  curl -s -o /dev/null -w "frontend->billing: %{http_code}\n" http://billing.payments
p2p_must_fail 'Connection reset by peer' \
  kubectl --context "kind-${P2P_CLUSTER:?}" -n legacy exec deploy/client -c curl -- \
  curl -sS -o /dev/null -w "legacy->billing: %{http_code}\n" http://billing.payments
```

The expected refusal of the `legacy` request runs through `p2p_must_fail`, which requires `Connection reset by peer`, so a refusal is the normal path and does not end a shell that has `errexit` set; an `UNEXPECTED:` line means `billing`'s sidecar accepted a plaintext request it should have refused, so stop and explain it.

### Verification

- [ ] Confirm `istioctl proxy-status` reports `SYNCED` for the `billing` and `frontend` sidecars.
- [ ] Confirm `istioctl proxy-config secret` shows an active workload certificate and `ROOTCA` on `deployment/billing` in `payments`.
- [ ] Confirm `istioctl analyze -n payments` reports no validation errors.

```bash
istioctl --context "kind-${P2P_CLUSTER:?}" proxy-status
istioctl --context "kind-${P2P_CLUSTER:?}" proxy-config secret deployment/billing -n payments
istioctl --context "kind-${P2P_CLUSTER:?}" analyze -n payments
kubectl --context "kind-${P2P_CLUSTER:?}" get peerauthentication --all-namespaces
```

<details>
<summary>Solution notes</summary>

Under `STRICT` mode, the meshed client (`frontend`, `2/2 READY`) continues to succeed (`HTTP 200`) because Istio's Auto mTLS negotiates mTLS between the two sidecars. The unmeshed client (`legacy`, `1/1 READY`) attempts plaintext HTTP and is rejected by `billing`'s Envoy inbound listener (`0.0.0.0:15006`)—in Istio's migration guide fixture, `curl` prints `000` and exits with code `56` (`Connection reset by peer`), though the key verification criterion is a successful `PERMISSIVE` baseline, continued meshed success, and failed plaintext access after `STRICT`. Running both positive and negative tests proves both that `STRICT` blocks plaintext and that you did not break legitimate meshed traffic.
</details>

### Cleanup

- [ ] Delete this run's disposable `kind` cluster, its run directory, and the temporary cluster config file.

The block deletes the cluster only when this session created it (`P2P_CREATED`) and `P2P_CLUSTER` is the name Setup derives from the `mktemp` directory in `P2P_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by its per-run name and with the same Docker provider. It then stores the output of `kind get clusters` and removes the run's directory (kubeconfig and `kubectl` cache) and the config file only when kind can list clusters and no longer lists the name; otherwise it stops and keeps them so you can run it again. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way: remove that file and its lock with `rm -f "$P2P_DIR/kubeconfig" "$P2P_DIR/kubeconfig.lock"` and run the block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. On success it unsets `KUBECONFIG` and `KUBECACHEDIR`, so this shell falls back to `~/.kube/config`. If the block reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the block again. If you lose the Bash session, recover in a new one with the `P2P_DIR=...`, `P2P_CLUSTER=...` and `P2P_DOCKER_ID=...` lines Setup printed (take the daemon ID from the run's own record with `P2P_DOCKER_ID=$(<"$P2P_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone), confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `P2P_CREATED=true` and the block: it refuses a directory and a name that Setup did not make together. Do this only for a run directory and cluster you know this exercise created.

```bash
if [[ ${P2P_CREATED:-} == true && -n ${P2P_CLUSTER:-} && -d ${P2P_DIR:-} && -n ${P2P_DOCKER_ID:-} ]]; then
  if [[ ! $P2P_DIR =~ ^/tmp/cks-p2p\.[[:alnum:]]{8}$ ||
    $P2P_CLUSTER != "cks-p2p-$(printf %s "${P2P_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$P2P_DIR and $P2P_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2
  elif ! recorded=$(<"$P2P_DIR/docker-id") || [[ -z $recorded || $recorded != "$P2P_DOCKER_ID" ]]; then
    echo "The daemon record $P2P_DIR/docker-id is missing or differs from P2P_DOCKER_ID; nothing removed." >&2
  elif ! p2p_daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $p2p_daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run this block again." >&2
  elif KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$P2P_CLUSTER" --kubeconfig "$P2P_DIR/kubeconfig" &&
    p2p_clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) &&
    ! grep -qx -- "$P2P_CLUSTER" <<<"$p2p_clusters"; then
    rm -rf -- "$P2P_DIR/cache" && rm -f -- "$P2P_DIR/kubeconfig" "$P2P_DIR/kind-p2p-137.yaml" "$P2P_DIR/wg0-capture.txt" "$P2P_DIR/eth0-capture.txt" && if ! extra=$(find "$P2P_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $P2P_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; false; elif rm -f -- "$P2P_DIR/docker-id" && rmdir -- "$P2P_DIR"; then true; else printf '%s\n' "$recorded" > "$P2P_DIR/docker-id"; false; fi &&
      unset KUBECONFIG KUBECACHEDIR P2P_DIR P2P_CLUSTER P2P_CREATED P2P_DOCKER_ID p2p_clusters p2p_daemon
  else
    echo "Could not confirm that kind deleted $P2P_CLUSTER; kept $P2P_DIR. Fix the error and run this block again." >&2
  fi
else
  echo 'This session did not create the lab cluster; nothing removed.' >&2
fi
```

### Success Criteria

- You verified Cilium WireGuard is active across every cluster node's Cilium agent (`cilium-dbg encrypt status` showing `Interface: cilium_wg0` and `Number of peers: 2`, `cilium-dbg status | grep -i Encryption` confirming UDP port `51871`, and every `CiliumNode` showing its `network.cilium.io/wg-pub-key` annotation).
- On the two test-node Cilium agents (`$P2P_CLUSTER-worker` and `$P2P_CLUSTER-worker2`), you verified matching peer public keys, expected `peers[*].allowed-ips` (remote worker node IPs in default VXLAN tunnel mode, or remote Pod IPs in native routing mode), and a valid, non-empty `last-handshake-time` for the matching peer (remembering that WireGuard reuses an active session between timer-driven rekeys), verified the test flow via flow-correlated captures on `cilium_wg0` (decoded VXLAN UDP `8472` inner `${CLIENT_IP} <-> ${SERVER_IP}` headers in tunnel mode) and encrypted UDP `51871` frames on the underlay interface (`eth0`), and can explain why same-node traffic is not encrypted by Cilium.
- You enabled Istio sidecar injection (`2/2 READY`) and enforced namespace-scoped `PeerAuthentication` `STRICT` in `payments`.
- You proved a successful `PERMISSIVE` baseline, continued meshed client success (`200`), and failed plaintext access from the unmeshed client after enforcing `STRICT`.
- You can explain why `NetworkPolicy` does not encrypt traffic and how it pairs with Istio or Cilium.

## Learner check

> Configuration alone is not encryption: always prove Pod-to-Pod encryption with a successful baseline plus meshed-pass / plaintext-fail behavioral test for Istio `STRICT`, or with test-node peer/handshake checks and routing-mode-aware flow-correlated tunnel (`cilium_wg0`, decoding VXLAN UDP `8472` in tunnel mode or Pod IPs in native routing) and underlay (UDP `51871` or IPsec `ESP`) packet captures for Cilium.

## Sources

- [CNCF CKS Exam Curriculum v1.37](https://github.com/cncf/curriculum/blob/main/CKS_Curriculum%20v1.37.pdf) - Official CKS curriculum listing "Implement Pod-to-Pod encryption (Cilium, Istio)" under Minimize Microservice Vulnerabilities (20%). <!-- exam-version-literal: example 1.37 -->
- [Kubernetes Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/) - Defines L3/L4 NetworkPolicy semantics and explicitly notes as of Kubernetes 1.37 that TLS/encryption is not provided by the NetworkPolicy API. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes Cluster Networking](https://kubernetes.io/docs/concepts/cluster-administration/networking/) - Defines the Kubernetes Pod-to-Pod networking model and CNI IP assignment responsibilities.
- [Kubernetes Control Plane–Node Communication](https://kubernetes.io/docs/concepts/architecture/control-plane-node-communication/) - Documents default HTTPS from nodes/Pods to `kube-apiserver` and why API server-to-`kubelet` verification requires `--kubelet-certificate-authority`.
- [Kubernetes kubectl Overview & Output Formats](https://kubernetes.io/docs/reference/kubectl/) - Official `kubectl` reference for `-o custom-columns` and `-o jsonpath` output formatting.
- [Kubernetes kubectl JSONPath Support](https://kubernetes.io/docs/reference/kubectl/jsonpath/) - Documents single-quoting and backslash escaping (`\.`) for annotation/label keys with dots.
- [Kubernetes Field Selectors](https://kubernetes.io/docs/concepts/overview/working-with-objects/field-selectors/) - Official reference for selecting Pods by `spec.nodeName` with `--field-selector`.
- [kind v0.33.0 Release](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) - Sets `kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5` as the v0.33.0 default image and requires `@sha256` digest pinning to guarantee the release image.
- [Istio v1.32 Supported Releases](https://istio.io/v1.32/docs/releases/supported-releases/) - Official Istio support matrix confirming Istio 1.32 and 1.31 support Kubernetes 1.37. <!-- exam-version-literal: example 1.31 1.32 1.37 -->
- [Istio v1.32 Security Concepts](https://istio.io/v1.32/docs/concepts/security/) - Explains `istiod` CA, SPIFFE workload identities, Envoy SDS certificate rotation, TLS 1.2 minimum, secure naming, and `PERMISSIVE` vs `STRICT` mTLS. <!-- exam-version-literal: example 1.32 -->
- [Istio v1.32 PeerAuthentication Reference](https://istio.io/v1.32/docs/reference/config/security/peer_authentication/) - Authoritative API reference for `security.istio.io/v1` `PeerAuthentication` modes, root-namespace selector rules, and `portLevelMtls`. <!-- exam-version-literal: example 1.32 -->
- [Istio v1.32 Mutual TLS Migration](https://istio.io/v1.32/docs/tasks/security/authentication/mtls-migration/) - Step-by-step client-first migration from `PERMISSIVE` to namespace-wide and mesh-wide `STRICT` mTLS, `tcpdump` with `values.global.proxy.privileged=true`, illustrative `000`/exit `56` results, and `PERMISSIVE` plaintext caveats. <!-- exam-version-literal: example 1.32 -->
- [Istio v1.32 Authentication Policy Task](https://istio.io/v1.32/docs/tasks/security/authentication/authn-policy/) - Demonstrates Auto mTLS, controlled `httpbin`/`curl` positive and negative `X-Forwarded-Client-Cert` verification, policy precedence, and `portLevelMtls` rules. <!-- exam-version-literal: example 1.32 -->
- [Istio v1.32 Configuring Gateway Network Topology](https://istio.io/v1.32/docs/ops/configuration/traffic-management/network-topologies/) - Documents `X-Forwarded-Client-Cert` (`forwardClientCertDetails` modes `SANITIZE`, `SANITIZE_SET`, `ALWAYS_FORWARD_ONLY`) and proxy trust boundaries. <!-- exam-version-literal: example 1.32 -->
- [Istio v1.32 Installing the Sidecar](https://istio.io/v1.32/docs/setup/additional-setup/sidecar-injection/) - Documents `istio-injection=enabled`, Pod restart behavior, `sidecar.istio.io/inject`, and `istioctl kube-inject`. <!-- exam-version-literal: example 1.32 -->
- [Istio v1.32 DestinationRule Reference](https://istio.io/v1.32/docs/reference/config/networking/destination-rule/) - Documents client-side `ClientTLSSettings` (`ISTIO_MUTUAL`, `SIMPLE`, `MUTUAL`, `DISABLE`). <!-- exam-version-literal: example 1.32 -->
- [Istio v1.32 Debugging Envoy and Istiod](https://istio.io/v1.32/docs/ops/diagnostic-tools/proxy-cmd/) - Documents `istioctl proxy-status`, `proxy-config`, and inbound (`15006`) / outbound (`15001`) listeners. <!-- exam-version-literal: example 1.32 -->
- [Istio v1.32 Diagnose your Configuration with Istioctl Analyze](https://istio.io/v1.32/docs/ops/diagnostic-tools/istioctl-analyze/) - Documents `istioctl analyze` for detecting potential Istio configuration issues. <!-- exam-version-literal: example 1.32 -->
- [Istio v1.32 istioctl CLI Reference](https://istio.io/v1.32/docs/reference/commands/istioctl/) - Official CLI syntax for `istioctl proxy-status`, `proxy-config secret`, and `proxy-config listener`. <!-- exam-version-literal: example 1.32 -->
- [Istio v1.32 Ambient Mode Overview](https://istio.io/v1.32/docs/ambient/overview/) - Explains sidecar-less `ztunnel` L4 mTLS over HBONE and optional L7 waypoint proxies. <!-- exam-version-literal: example 1.32 -->
- [Cilium v1.20 Kubernetes Requirements](https://docs.cilium.io/en/v1.20/network/kubernetes/requirements/) - Official Cilium 1.20 e2e-tested Kubernetes matrix (`1.33–1.36`) and forward/backward-compatibility note for newer minors. <!-- exam-version-literal: example 1.20 -->
- [Cilium v1.20 Kubernetes Compatibility](https://docs.cilium.io/en/v1.20/network/kubernetes/compatibility/) - Explains that release branches typically keep their e2e-tested Kubernetes matrix unchanged and documents CRD schema compatibility. <!-- exam-version-literal: example 1.20 -->
- [Cilium Latest (1.21-dev) Kubernetes Requirements](https://docs.cilium.io/en/latest/network/kubernetes/requirements/) - Official Cilium development-branch matrix e2e-testing Kubernetes `1.34–1.37`. <!-- exam-version-literal: example 1.21 -->
- [Cilium v1.20 System Requirements](https://docs.cilium.io/en/v1.20/operations/system_requirements/) - Linux kernel, eBPF, IPsec `CONFIG_XFRM*`, and WireGuard UDP `51871` requirements. <!-- exam-version-literal: example 1.20 -->
- [Cilium v1.20 Transparent Encryption Overview](https://docs.cilium.io/en/v1.20/security/network/encryption/) - Documents WireGuard, IPsec, Ztunnel Transparent Encryption (Beta), undiscovered-endpoint egress window, `CiliumNetworkPolicy` egress restrictions, and separate `encryption.strictMode.egress` (IPv4-only CIDR; `allowRemoteNodeIdentities`) vs `encryption.strictMode.ingress` (WireGuard-only receiver-side drop, no CNI chaining, all pod-routable interfaces) guarantees and limitations. <!-- exam-version-literal: example 1.20 -->
- [Cilium v1.20 Layer 3 Network Policies](https://docs.cilium.io/en/v1.20/security/policy/layer3/) - Documents `CiliumNetworkPolicy` / `CiliumClusterwideNetworkPolicy` entity-based (`world`), CIDR, and DNS (`toFQDNs`) egress selectors. <!-- exam-version-literal: example 1.20 -->
- [WireGuard Protocol Whitepaper](https://www.wireguard.com/papers/wireguard.pdf) - Defines WireGuard's timer state machine (§6.2–6.3), including session reuse and timer-driven rekeying (`Rekey-After-Time` = 120 seconds).
- [Cilium v1.20 WireGuard Transparent Encryption](https://docs.cilium.io/en/v1.20/security/network/encryption-wireguard/) - Documents `cilium_wg0`, UDP `51871`, `CiliumNode` public-key distribution, manual `enable-wireguard` ConfigMap option, same-node non-encryption, opt-in beta node-to-node encryption, control-plane opt-out, unencrypted paths ("Which traffic is encrypted"), `tcpdump` validation, and `cilium-dbg debuginfo` troubleshooting. <!-- exam-version-literal: example 1.20 -->
- [Cilium v1.20 IPsec Transparent Encryption](https://docs.cilium.io/en/v1.20/security/network/encryption-ipsec/) - Documents `cilium-ipsec-keys`, `+` per-tunnel key derivation (`GHSA-pwqm-x5x6-5586`), key rotation (jitter, `KEYID` 1–15, `Keys in use` doubling to 4 per remote node per enabled IP family), `cilium-dbg encrypt status`, XFRM errors/recirculation, and IPsec limitations. <!-- exam-version-literal: example 1.20 -->
- [Cilium v1.20 cilium-dbg encrypt status Reference](https://docs.cilium.io/en/v1.20/cmdref/cilium-dbg_encrypt_status/) - CLI reference for inspecting live Cilium encryption state. <!-- exam-version-literal: example 1.20 -->
- [Cilium v1.20 Routing Concepts](https://docs.cilium.io/en/v1.20/network/concepts/routing/) - Documents default VXLAN encapsulation (`8472/UDP`) versus native-routing mode. <!-- exam-version-literal: example 1.20 -->
- [Cilium v1.20.5 WireGuard Agent (`pkg/wireguard/agent/agent.go`)](https://github.com/cilium/cilium/blob/v1.20.5/pkg/wireguard/agent/agent.go) - Upstream Cilium v1.20.5 source showing `needsIPCache()` populates remote node IPs in `allowed-ips` in tunneling mode and adds IPCache/Pod IPs in native routing mode. <!-- exam-version-literal: example 1.20 -->
- [Cilium v1.20.5 cilium-dbg encrypt_status.go](https://github.com/cilium/cilium/blob/v1.20.5/cilium-dbg/cmd/encrypt_status.go) - Upstream Cilium v1.20.5 source defining `dumpWireGuardStatus` (`PeerCount: int64(len(wgDevice.Peers))`) and `cilium-dbg encrypt status` output formats. <!-- exam-version-literal: example 1.20 -->
- [Cilium v1.20 Installation Using Kind](https://docs.cilium.io/en/v1.20/installation/kind/) - Official `kind` configuration (`disableDefaultCNI: true`) and Helm installation workflow for Cilium. <!-- exam-version-literal: example 1.20 -->

## Next Module

[Module 5.1: Image Security](../../part5-supply-chain-security/module-5.1-image-security/) - Shift from runtime and transport isolation to supply-chain hardening by auditing container images, reducing image attack surface, and controlling which artifacts are allowed into the cluster.
