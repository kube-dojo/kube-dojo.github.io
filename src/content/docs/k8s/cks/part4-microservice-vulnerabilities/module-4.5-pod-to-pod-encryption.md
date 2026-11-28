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

> Updated for Kubernetes 1.37 (exam environment) on 2026-11-28, sources listed in the PR.

## What You'll Be Able to Do

After completing this module, you will be able to design, implement, and verify in-cluster Pod-to-Pod encryption across both service-mesh and CNI layers:

- **Distinguish** what Kubernetes `NetworkPolicy` enforces (Layer 3/4 reachability) from what Pod-to-Pod encryption provides (confidentiality, integrity, and optional workload identity in transit).
- **Implement** Istio mutual TLS (mTLS) using `PeerAuthentication` policies at mesh, namespace, workload, and port scopes, migrating safely from `PERMISSIVE` to `STRICT` mode without breaking live clients.
- **Configure** Cilium transparent encryption using WireGuard or IPsec, including node firewall prerequisites, key management, key rotation, and strict-mode leakage mitigations.
- **Verify** with behavioral and control-plane checks that traffic is genuinely encrypted rather than merely configured, and diagnose common misconfigurations under CKS exam conditions.

---

## Why This Module Matters

A default Kubernetes cluster encrypts control-plane traffic between `kube-apiserver`, `kubelet`, and `etcd`, and teams routinely terminate TLS at an Ingress or Gateway for external traffic ([Module 1.3: Ingress Security](../../part1-cluster-setup/module-1.3-ingress-security/)). Inside the cluster, however, Pod-to-Pod traffic travels in **plaintext** across the cluster network unless an additional mechanism encrypts it. Any workload that calls an internal Service over `http://payments:8080` sends request headers, bearer tokens, session cookies, and database queries unencrypted over node-to-node links.

That default creates a high-value lateral movement surface. On a shared VPC, bare-metal LAN, or multi-tenant cluster, an attacker who compromises a worker node, gains packet-capture capability on an intermediate switch, or redirects traffic via ARP or DNS spoofing can read or alter east-west microservice traffic in flight. Compliance frameworks for healthcare, finance, and government environments also require encryption in transit for all internal traffic carrying sensitive data, not only perimeter traffic.

In the CKS curriculum, **Implement Pod-to-Pod encryption (Cilium, Istio)** sits inside **Minimize Microservice Vulnerabilities (20%)**. You are expected to know two complementary approaches: **Istio** (application-transparent mTLS with cryptographic workload identities) and **Cilium** (CNI-level transparent encryption with WireGuard or IPsec). Neither replaces the other in every architecture, and neither is provided by native Kubernetes `NetworkPolicy`. Knowing what each layer protects, what it deliberately leaves unencrypted, and how to prove encryption is actually active is what separates a secure cluster from a checkbox configuration.

---

## What NetworkPolicy Does — and Does Not — Do

Before configuring Istio or Cilium encryption, lock down a common exam misconception: **Kubernetes `NetworkPolicy` never encrypts traffic**. According to the official Kubernetes Network Policies documentation, `NetworkPolicy` controls traffic flow at OSI Layers 3 and 4 (IP address, protocol, and port for TCP, UDP, and SCTP) and is implemented by the cluster's CNI plugin. By default, Pods are non-isolated for both ingress and egress, meaning all inbound and outbound connections are permitted until a matching policy selects the Pod.

More importantly, the Kubernetes 1.37 NetworkPolicy documentation explicitly states that **"Anything TLS related (use a service mesh or ingress controller for this)"** does not exist in the `NetworkPolicy` API. Applying a strict default-deny `NetworkPolicy` and opening only `frontend -> payments:8443` restricts *who can connect to which IP and port*, not *whether the bytes on the wire are readable*. Even if only authorized Pods can reach `payments`, an observer with access to the physical or virtual wire between nodes can still inspect every unencrypted byte unless a transport-encryption layer is active.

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

In practice, `NetworkPolicy` and Pod-to-Pod encryption work together. You use `NetworkPolicy` (or Cilium/Istio authorization policies) to shrink the allowed communication graph so a compromised frontend Pod cannot even open a socket to an unrelated backend, and you use Istio mTLS or Cilium transparent encryption to guarantee that allowed traffic cannot be passively sniffed or tampered with in transit. In Cilium, egress `NetworkPolicy` also closes an edge case where initial packets to an undiscovered IP can leave a node unencrypted before endpoint propagation completes.

> **Stop and think**: You apply a default-deny ingress `NetworkPolicy` in namespace `payments` and add an allow rule permitting only Pods with `app: checkout` on TCP port `8080`. Does this satisfy a requirement to encrypt Pod-to-Pod traffic to `payments`? Why or why not?

---

## Upstream Compatibility with Kubernetes 1.37

In production and exam preparation, always verify the compatibility matrix of your mesh or CNI against the cluster's Kubernetes minor version before installing or upgrading. Both projects publish explicit version tables:

| Project | Version | Kubernetes Support Status (verified 2026-11-28) | Key Host / Cluster Prerequisites |
|---------|---------|-------------------------------------------------|----------------------------------|
| **Istio** | **1.32** (current) / **1.31** | Explicitly lists Kubernetes **1.37** in Supported Kubernetes Versions (`1.33–1.37` for 1.32; `1.32–1.37` for 1.31). Istio 1.30 ends at 1.36. | Mutating admission webhooks enabled for sidecar injection; `istio-system` root namespace (default). |
| **Cilium** | **1.20.5** (stable) | E2E-tested matrix is frozen at branch cut (`1.33–1.36`); docs state newer Kubernetes minors rely on Kubernetes backward compatibility. | Linux kernel `>= 5.10` (general Cilium), `CONFIG_WIREGUARD=m` (kernel `>= 5.6`) for WireGuard, or `CONFIG_XFRM*` + `CONFIG_CRYPTO_GCM` for IPsec; mounted `bpffs`. |
| **Cilium** | **1.21.0-dev** (`latest` branch) | Explicitly lists Kubernetes **1.34, 1.35, 1.36, 1.37** as e2e-tested. | Same kernel and eBPF requirements as above. |

Notice the operational lesson in that table: Istio 1.31 and 1.32 already include Kubernetes 1.37 in their official support matrices, whereas Cilium's stable release branches keep their e2e test matrix fixed once cut while the development branch (`1.21.0-dev`) tests 1.37 directly. If you run an older Istio release such as 1.30 on a 1.37 cluster, you are outside its supported Kubernetes window.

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

This is the most common CKS exam pattern: lock down one sensitive namespace to `STRICT` without breaking unmeshed workloads in other namespaces.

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

### 1. Behavioral Negative and Positive Test (Fastest Exam Proof)

Send an HTTP request to a `STRICT` workload from two clients: one with a sidecar (`2/2 READY`) and one without a sidecar (`1/1 READY`, e.g., in an unmeshed `legacy` namespace):

```bash
# Expected: 200 from a meshed client
kubectl exec -n frontend deploy/web-client -c curl -- \
  curl -s -o /dev/null -w "%{http_code}\n" http://billing.payments:8080/healthz

# Expected: 000 with curl exit code 56 (connection reset by peer) from an unmeshed client
kubectl exec -n legacy deploy/legacy-client -c curl -- \
  curl -s -o /dev/null -w "%{http_code}\n" http://billing.payments:8080/healthz
```

If the unmeshed client still gets `200`, `STRICT` is **not** enforcing on that target—either the target Pod lacks a sidecar (`1/1`), a narrower `PeerAuthentication` overrides it to `PERMISSIVE`/`DISABLE`, or the policy is in the wrong namespace.

### 2. Inspect `X-Forwarded-Client-Cert` (HTTP Workloads)

When an Istio sidecar terminates mTLS for HTTP traffic, it injects the `X-Forwarded-Client-Cert` (XFCC) header carrying both the server (`By=`) and client (`URI=`) SPIFFE identities. Calling an echo endpoint (such as `httpbin`'s `/headers`) proves mTLS and identity end-to-end:

```bash
# Expected output (illustrative) when mTLS is active:
# "By=spiffe://cluster.local/ns/payments/sa/billing;Hash=<redacted>;Subject=\"\";URI=spiffe://cluster.local/ns/frontend/sa/web"
kubectl exec -n frontend deploy/web-client -c curl -- \
  curl -s http://billing.payments:8080/headers | grep -i X-Forwarded-Client-Cert
```

When a server has no sidecar (plaintext), that header is absent.

### 3. Inspect Envoy State and Certificates with `istioctl`

Use `istioctl` to verify that `istiod` has synced policies, issued workload certificates, and configured the inbound listener (`15006`) for TLS:

```bash
# Confirm sidecars are SYNCED with istiod
istioctl proxy-status

# Confirm the workload sidecar holds an active X.509 certificate and ROOTCA
istioctl proxy-config secret deployment/billing.payments

# Inspect inbound listener 15006 (STRICT removes plaintext filter chains, keeping tls match)
istioctl proxy-config listener deployment/billing.payments --port 15006

# Catch conflicting PeerAuthentication / DestinationRule / injection issues automatically
istioctl analyze -n payments
```

### 4. Wire-Level Confirmation (Packet Capture)

When you need wire-level proof (and either have node access or Istio installed with `values.global.proxy.privileged=true`), `tcpdump` on the target Pod's `eth0` interface shows unreadable TLS records for meshed calls and cleartext HTTP payloads for unmeshed calls.

> **Pause and predict**: You deploy a `PeerAuthentication` with `mode: STRICT` in namespace `payments`, then curl `http://billing.payments:8080` from an unmeshed Pod in `default` and still receive `HTTP 200`. What is the very first `kubectl get pods` column you should check on `billing`?

---

## Cilium Transparent Encryption (WireGuard and IPsec)

While Istio encrypts inside user-space proxies and adds Layer 7 service-mesh features, **Cilium** provides **transparent Pod-to-Pod encryption directly in the Linux kernel via eBPF**. Applications need zero changes, Pods need zero sidecar containers, and every protocol (TCP, UDP, SCTP, gRPC, custom binary protocols) traveling between Cilium-managed Pods on different nodes is encrypted automatically.

Cilium 1.20 supports two primary kernel-level encryption backends—**WireGuard** and **IPsec**—plus a beta Ztunnel mode. Before comparing them, understand two architectural properties shared by both WireGuard and IPsec in Cilium.

### Shared Architectural Invariants

1. **Same-node Pod-to-Pod traffic is NOT encrypted.** Both the Cilium WireGuard and IPsec guides state explicitly: *"Packets are not encrypted when they are destined to the same node from which they were sent. This behavior is intended. Encryption would provide no benefits in that case, given that the raw traffic can be observed on the node anyway."* If a threat model or compliance auditor requires encryption even between co-located Pods on the same node, you need a workload-level layer such as Istio mTLS (or application-level TLS), not CNI inter-node encryption alone.
2. **Undiscovered remote-endpoint window (first-packet leak).** Cilium decides whether to encrypt an outgoing packet by looking up whether the destination IP belongs to a remote Cilium-managed endpoint. If a Pod sends traffic to a brand-new remote Pod IP before `CiliumNode` / endpoint state propagates across the cluster—and the Pod is allowed to talk to arbitrary external IPs (`reserved:world`)—initial packets can leave unencrypted. Cilium documents two mitigations:
   - Restrict egress with a NetworkPolicy that blocks `reserved:world` (or limits external egress to explicit CIDRs/FQDNs).
   - Enable **Encryption Strict Mode**: `encryption.strictMode.egress.enabled=true` with `encryption.strictMode.egress.cidr=<pod-ipv4-cidr>` (IPv4 only; note `allowRemoteNodeIdentities=true` is needed unless using direct routing with non-overlapping node and pod CIDRs), and—for WireGuard only—`encryption.strictMode.ingress.enabled=true`, which drops any cluster-internal ingress traffic to local Pods that did not arrive through the WireGuard tunnel.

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

WireGuard can also be enabled manually in an existing cluster by setting `enable-wireguard: "true"` in the `cilium-config` ConfigMap in `kube-system` and restarting the `cilium` DaemonSet (`kubectl -n kube-system rollout restart ds/cilium`). Remember that when WireGuard and DNS proxy transparent mode are enabled, existing workload Pods should be restarted so port `51871` is reserved from their ephemeral source port range.

**Optional Node-to-Node Encryption (Beta):** By default, WireGuard encrypts only traffic between Cilium-managed Pods (non-host network namespaces). Adding `--set encryption.nodeEncryption=true` also encrypts node-to-node, pod-to-node, and node-to-pod traffic. Importantly, Cilium **automatically opts out control-plane nodes** matching `node-role.kubernetes.io/control-plane` (configurable via `node-encryption-opt-out-labels`) so a rebooted worker node with a new WireGuard key is never locked out from updating its `CiliumNode` public key via `kube-apiserver` (which already uses Kubernetes mTLS, while Cilium-managed Pods on control-plane nodes still get Pod-to-Pod encryption).

### Cilium IPsec Transparent Encryption

IPsec uses the Linux kernel's XFRM subsystem and Encapsulating Security Payload (ESP) rather than WireGuard. It is commonly chosen in environments with FIPS-140 compliance requirements or existing IPsec kernel policies, but it requires **explicit pre-shared key (PSK) management and rotation**.

**Step 1: Create the `cilium-ipsec-keys` Secret in the same namespace as Cilium (`kube-system`).**

The Secret value follows the format `key-id encryption-algorithms PSK-in-hex-format key-size`. Always include the **`+`** suffix on the key ID (for example `3+`): per Cilium's documentation, the `+` forces **per-tunnel derived keys**, whereas legacy global IPsec keys were deprecated in v1.16 due to `GHSA-pwqm-x5x6-5586`.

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

**Step 3: Zero-Downtime Key Rotation.**

To rotate IPsec keys, increment the numeric `KEYID` monotonically (range `1` to `15`, wrapping `15 -> 1`) and patch the `cilium-ipsec-keys` Secret while keeping the `+` marker and the same algorithm/key length. Cilium keeps both old and new keys active during transition and applies random jitter (`[0, keyRotationDuration/10]`) so large clusters do not overwhelm `kube-apiserver`. Never rotate IPsec keys mid-upgrade, and never replace the key without incrementing `KEYID` (doing so triggers `XfrmInStateProtoError` drops).

**IPsec Operational Limitations (Cilium 1.20):**
- Not supported when chaining Cilium on top of another CNI plugin.
- Host Policies are not supported with IPsec encryption.
- Maximum 65,535 nodes per cluster/clustermesh.
- Kernel decryption is limited to a single CPU core per IPsec tunnel, which can bottleneck very high node-to-node throughput.

### Verifying Cilium Encryption (`cilium-dbg encrypt status`)

In Cilium 1.20, the in-pod inspection binary is `cilium-dbg` (older Cilium releases and legacy exam notes often refer to the alias `cilium encrypt status`; check `cilium-dbg encrypt status` first and fall back to `cilium encrypt status` on older clusters). Run it inside the `cilium` DaemonSet in `kube-system`:

```bash
kubectl -n kube-system exec -ti ds/cilium -- cilium-dbg encrypt status
```

You can also check the one-line encryption summary from agent status:

```bash
kubectl -n kube-system exec -ti ds/cilium -- cilium-dbg status | grep -i Encryption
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

Check three things immediately:
1. Interface `cilium_wg0` is present (`cilium-dbg status | grep -i Encryption` and `cilium-dbg debuginfo` also confirm UDP listen port `51871`).
2. **Peer count equals `(number of cluster nodes) - 1`** (`Number of peers: 2` in `cilium-dbg encrypt status`, or `Peers: 2` in `cilium-dbg status`). On a 3-node cluster, every node should see 2 peers. If the peer count is `0` on a multi-node cluster, inspect `CiliumNode` annotations (`kubectl get ciliumnodes -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.metadata.annotations.network\.cilium\.io/wg-pub-key}{"\n"}{end}'`) and `cilium-dbg debuginfo --output json | jq .encryption` to confirm `peers[*].public-key`, `peers[*].allowed-ips`, and `last-handshake-time`.
3. For wire-level proof on cross-node traffic, capture on `cilium_wg0` (`tcpdump -n -i cilium_wg0`) to see Pod packets entering the tunnel, and on the physical node interface (`tcpdump -n -i eth0 udp port 51871`) to see encrypted WireGuard frames on the wire.

**Expected IPsec output (illustrative):**

```text
Encryption: IPsec
Decryption interface(s): eth0
Keys in use: 4
Max Seq. Number: 0x1e3/0xffffffffffffffff
Errors: 0
```

Check three things for IPsec:
1. **`Keys in use`** should be **2 per remote node per enabled IP family** (4 during active key rotation). On a 3-node IPv4-only cluster (2 remote nodes per node), expect `Keys in use: 4`.
2. **`Errors: 0`**. Any non-zero XFRM counter means the Linux kernel dropped packets—for instance, `XfrmInStateProtoError` indicates a key-ID or anti-replay sequence mismatch between nodes (fixed by performing a clean key rotation), while `XfrmOutPolBlock` means Cilium blocked packets that would otherwise have left in plaintext.
3. For wire-level proof, run `tcpdump -l -n -i eth0 esp` (or `-i cilium_vxlan` in tunnel mode) to observe `ESP(spi=..., seq=...)` packets. Remember Cilium's capture nuance: without an `esp` filter on a receiving interface, you will see **both** the outer encrypted ESP packet and the recirculated decrypted inner packet on the same interface—that is normal Linux XFRM recirculation, not a plaintext leak.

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
| **Protocol Coverage** | TCP, UDP, SCTP | All IP traffic (TCP/UDP/ICMP/etc.) | All IP traffic | TCP/HTTP/gRPC (sidecar & HBONE focus) |
| **Firewall / Kernel Needs** | CNI support | Kernel `>= 5.6` WireGuard, UDP `51871` | Kernel `CONFIG_XFRM*` + `GCM`, ESP | Webhook admission, no node UDP tunnel port |

**Decision guidance:**
- **Need fast cluster-wide encryption in transit across nodes with minimal memory overhead and no sidecars?** Use **Cilium WireGuard** (or **Cilium IPsec** if compliance mandates FIPS-validated IPsec ciphers). Pair it with egress `NetworkPolicy` or `encryption.strictMode` to close the first-packet window.
- **Need cryptographic per-ServiceAccount workload identity, same-node Pod encryption, or L7 `AuthorizationPolicy` tied to verified client identities?** Use **Istio mTLS** with `PeerAuthentication` `STRICT`.
- **Running defense-in-depth in a regulated cluster?** Run **Kubernetes `NetworkPolicy`** for L3/L4 segmentation together with **Cilium WireGuard** (protecting all inter-node traffic, including unmeshed/system Pods) and/or **Istio `STRICT` mTLS** (protecting and authenticating application-tier services).

---

## CKS Exam Pattern Walkthroughs

On the CKS exam, Pod-to-Pod encryption tasks are usually bounded and verifiable within 5–8 minutes if you inspect the cluster state first instead of guessing.

### Pattern 1: Enforce Istio `STRICT` mTLS on a Target Namespace

**Scenario:** The exam asks you to ensure all workloads in namespace `payments` only accept encrypted mTLS traffic via Istio, without breaking existing Deployments in `payments`.

1. **Inspect before changing:**
   ```bash
   kubectl get ns payments --show-labels
   kubectl get pods -n payments
   kubectl get peerauthentication,destinationrule -A
   ```
2. **Ensure sidecars are injected:** If `istio-injection=enabled` is missing or Pods show `1/1 READY`, label the namespace and roll the Deployments:
   ```bash
   kubectl label namespace payments istio-injection=enabled --overwrite
   kubectl rollout restart deployment -n payments
   kubectl rollout status deployment -n payments
   kubectl get pods -n payments   # confirm 2/2 READY
   ```
3. **Apply namespace-scoped `PeerAuthentication` (`STRICT`):**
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
4. **Verify:** Check `kubectl get peerauthentication -n payments`, run `istioctl analyze -n payments`, and test from both a meshed Pod (expect `200`) and an unmeshed Pod (expect connection reset / `000`).

### Pattern 2: Diagnose Why `STRICT` mTLS Breaks a Meshed Caller (or Fails to Block Plaintext)

**Scenario:** After enabling `STRICT` in namespace `orders`, either (a) meshed Pod `web` gets `503` / connection failure calling `orders-api`, or (b) an unmeshed Pod still gets `200`.

- **Case (a) — Meshed caller fails:** Check `kubectl get pods -n <client-ns>` (is the caller actually `2/2`?), then run `kubectl get destinationrule -A -o yaml` and `istioctl analyze -A`. A conflicting `DestinationRule` with `trafficPolicy.tls.mode: DISABLE` forces the client sidecar to send plaintext to a `STRICT` server. Change it to `ISTIO_MUTUAL` or remove the conflicting TLS block.
- **Case (b) — Unmeshed caller still succeeds:** Check `kubectl get pods -n orders` (if the server Pod is `1/1`, it has no Envoy sidecar so `PeerAuthentication` cannot intercept its traffic!), then run `kubectl get peerauthentication -n orders -o yaml` to check whether a narrower workload-specific policy overrides `default` to `PERMISSIVE` or `DISABLE`, or whether `portLevelMtls` disables mTLS on the target container port.

### Pattern 3: Verify or Enable Cilium Transparent Encryption

**Scenario:** The exam asks you to verify whether Cilium transparent encryption is enabled on the cluster and, if not, enable WireGuard encryption and confirm peers are active.

1. **Inspect current status:**
   ```bash
   kubectl -n kube-system exec -ti ds/cilium -- cilium-dbg encrypt status
   kubectl -n kube-system get cm cilium-config -o yaml | grep -E "enable-wireguard|enable-ipsec"
   ```
2. **Enable via Helm (if Helm-managed) or ConfigMap:**
   ```bash
   # If managed by Cilium CLI / Helm:
   helm upgrade cilium cilium/cilium --namespace kube-system --reuse-values \
     --set encryption.enabled=true \
     --set encryption.type=wireguard
   kubectl -n kube-system rollout status ds/cilium
   ```
   *(If the cluster installed Cilium from static manifests without Helm, patch `enable-wireguard: "true"` in `cm/cilium-config` and run `kubectl -n kube-system rollout restart ds/cilium`.)*
3. **Verify:** Re-run `kubectl -n kube-system exec -ti ds/cilium -- cilium-dbg encrypt status` (confirming `Encryption: Wireguard`, `Interface: cilium_wg0`, and `Number of peers: <N-1>`) or `cilium-dbg status | grep Encryption` (confirming `Encryption: Wireguard [cilium_wg0 (..., Port: 51871, Peers: <N-1>)]`).

---

## Did You Know?

- **Cilium's IPsec `+` key prefix prevents a published vulnerability**: Legacy global IPsec keys were deprecated in Cilium v1.16 (`GHSA-pwqm-x5x6-5586`) because reusing one static key across every node pair risks nonce reuse; appending `+` to the key ID (e.g., `3+`) instructs Cilium to derive unique per-tunnel keys automatically.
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
<summary>1. **A team adds a default-deny ingress and egress `NetworkPolicy` in namespace `billing`, then opens TCP port `8080` only from `app: checkout` to `app: billing`. An auditor reports that internal HTTP requests carrying card tokens are still readable via packet capture between worker nodes. Why did `NetworkPolicy` fail to prevent this, and what fixes it?**</summary>
Kubernetes `NetworkPolicy` operates strictly at Layers 3 and 4 to allow or block connections based on Pod/Namespace selectors, CIDRs, and ports. As Kubernetes 1.37's documentation explicitly states, `NetworkPolicy` has no TLS or encryption capability. Restricting who can connect does not encrypt the packets of allowed connections. To protect traffic in transit between nodes, add a transport-encryption layer such as Cilium transparent encryption (WireGuard or IPsec) at the CNI layer or Istio mTLS (`PeerAuthentication` `STRICT`) at the service-mesh layer—while keeping `NetworkPolicy` for L3/L4 segmentation.
</details>

<details>
<summary>2. **You label namespace `payments` with `istio-injection=enabled` and apply a namespace-wide `PeerAuthentication` (`name: default`, `namespace: payments`, `mode: STRICT`). When you test with `curl` from an unmeshed Pod in `default` to `http://api.payments:8080`, it still returns `HTTP 200`. What went wrong, and how do you verify the fix?**</summary>
Automatic sidecar injection happens via a mutating admission webhook only when Pods are created. Existing Pods in `payments` were already running before you labeled the namespace, so they are still `1/1 READY` with no `istio-proxy` sidecar to enforce `PeerAuthentication`. Fix it by rolling the workload (`kubectl rollout restart deployment -n payments`), confirming `2/2 READY` on the new Pods, and re-running the unmeshed `curl` test—which must now fail with connection reset (`000` / exit code 56) while a meshed client still gets `200`.
</details>

<details>
<summary>3. **In namespace `shop`, a mesh-wide `PeerAuthentication` in `istio-system` sets `mode: STRICT`, a namespace-wide policy in `shop` sets `mode: PERMISSIVE`, and a workload policy in `shop` selecting `app: ledger` sets `mode: STRICT` with `portLevelMtls` setting port `9090` to `DISABLE`. What mTLS mode applies to (a) `app: catalog` on port `8080`, (b) `app: ledger` on port `8080`, and (c) `app: ledger` on container port `9090` (exposed via Service port `80`)?**</summary>
Istio evaluates `PeerAuthentication` from most specific to least specific (workload > namespace > mesh):
- **(a) `app: catalog:8080`**: `PERMISSIVE`, because the namespace policy in `shop` overrides the mesh-wide `STRICT` policy in `istio-system`.
- **(b) `app: ledger:8080`**: `STRICT`, because the workload-specific policy selecting `app: ledger` overrides the `shop` namespace policy.
- **(c) `app: ledger` container port `9090`**: `DISABLE` (plaintext allowed), because `portLevelMtls` applies to the workload's container port (`9090`), not the Kubernetes Service port (`80`), and the policy includes a workload `selector` and the port is bound to a Service.
</details>

<details>
<summary>4. **Why is leaving Istio in `PERMISSIVE` mode insufficient for a hardened zero-trust namespace even though Istio's Auto mTLS already upgrades traffic between sidecar-injected Pods?**</summary>
Auto mTLS encrypts traffic only when both peers have Istio proxies. Under `PERMISSIVE` mode, the server sidecar still accepts plaintext connections from any unmeshed Pod—including a newly deployed Pod that opts out of injection (`sidecar.istio.io/inject: "false"`) or a compromised workload in an unmeshed namespace. Worse, Istio documents that in `PERMISSIVE` mode no authentication or authorization checks are performed for plaintext traffic by default. Switching to `STRICT` after migrating all clients closes the plaintext downgrade path.
</details>

<details>
<summary>5. **After enabling Cilium WireGuard on a 4-node cluster, you run `kubectl -n kube-system exec -ti ds/cilium -- cilium-dbg encrypt status` on `worker-1` and see `Encryption: Wireguard`, `Interface: cilium_wg0`, and `Number of peers: 0`. What are the two most likely causes to investigate first?**</summary>
On a 4-node cluster, each node should report `Number of peers: 3` (`N - 1`). Seeing `Number of peers: 0` means `worker-1` has no active WireGuard peers registered or reachable. Investigate: (1) whether the other nodes have published their WireGuard public keys in their `CiliumNode` annotations (`network.cilium.io/wg-pub-key`)—confirming every `cilium-agent` Pod actually restarted with WireGuard enabled—and (2) whether host firewalls or cloud security groups are blocking **UDP port `51871`** between cluster nodes, preventing handshakes (inspect `cilium-dbg debuginfo --output json | jq .encryption` for `peers[*].public-key`, `allowed-ips`, and `last-handshake-time`).
</details>

<details>
<summary>6. **A compliance team runs `tcpdump` on a worker node running Cilium WireGuard and discovers plaintext HTTP traffic between `frontend-pod` and `cache-pod`, both scheduled on `worker-2`. Is Cilium WireGuard broken?**</summary>
No—this is expected, documented Cilium behavior. Both Cilium WireGuard and Cilium IPsec intentionally do **not** encrypt traffic between two Pods running on the same node, because packets never traverse an inter-node network link and anyone with root/capture access on the node can already observe local traffic. To verify WireGuard is working, schedule the client and server Pods on **different** nodes and capture on `cilium_wg0` and `eth0` (`udp port 51871`). If compliance requires encrypting same-node Pod-to-Pod traffic as well, layer Istio mTLS (or application-level TLS) on top.
</details>

<details>
<summary>7. **You are configuring Cilium IPsec and see an older blog post suggesting `--from-literal=keys="3 rfc4106(gcm(aes)) <hex> 128"` (without a `+` sign). Why should you change `3` to `3+`, and what happens if you later rotate the key without changing `3` to `4`?**</summary>
The `+` sign tells Cilium to derive **per-tunnel IPsec keys** rather than using a single global IPsec key across all node pairs. Global IPsec keys were deprecated in Cilium v1.16 (`GHSA-pwqm-x5x6-5586`) as insecure. During key rotation, you must increment the numeric `KEYID` monotonically (e.g., `3+` to `4+`, rolling `15 -> 1`). Updating the key material without incrementing `KEYID` causes nodes to disagree on the SPI/key mapping and triggers kernel `XfrmInStateProtoError` packet drops.
</details>

<details>
<summary>8. **A platform team enables Cilium WireGuard with `encryption.nodeEncryption=true` and asks why traffic from worker nodes to `kube-apiserver` on the control plane is not wrapped in WireGuard. Should they clear `node-encryption-opt-out-labels` to force it?**</summary>
No—clearing `node-encryption-opt-out-labels` is strongly discouraged by Cilium. Control-plane nodes (`node-role.kubernetes.io/control-plane`) opt out of node-to-node WireGuard encryption by default to avoid a bootstrapping deadlock: if a worker node reboots and generates a new WireGuard key-pair, it must connect to `kube-apiserver` to update its `CiliumNode` public-key annotation. If that control-plane connection itself required WireGuard using the old key, the worker would be locked out permanently until manually intervened. `kube-apiserver` traffic is already protected by Kubernetes mTLS, and Cilium-managed Pods running on control-plane nodes still receive Pod-to-Pod WireGuard encryption.
</details>

---

## Hands-On Exercise

This two-part lab uses a disposable multi-node `kind` cluster pinned to `kindest/node:v1.37.0`. Because Cilium skips same-node encryption by design, the cluster uses **1 control-plane node and 2 worker nodes** so you can verify genuine cross-node encryption as well as Istio `PeerAuthentication` `STRICT` enforcement.

> **Lab execution note**: All outputs shown below are **expected (illustrative)** outputs derived from upstream Istio v1.32 and Cilium v1.20 documentation; run these steps in your own local Docker/kind environment to observe live cluster output.

### Goal

1. Deploy a 3-node Kubernetes v1.37 `kind` cluster with Cilium WireGuard transparent encryption enabled and verify peer tunnels and cross-node encryption status.
2. Install Istio (`default` profile), migrate a namespace from `PERMISSIVE` to `STRICT` mTLS, and prove with both positive (meshed) and negative (unmeshed) requests that plaintext traffic is rejected.

### Setup

- [ ] Verify Docker, `kind`, `kubectl`, `helm`, and `istioctl` (Istio 1.31 or 1.32) are installed on your local Linux/macOS workstation.
- [ ] Create a 3-node `kind` cluster with default CNI disabled (so Cilium acts as the CNI) using the v1.37.0 node image.

```bash
cat <<'EOF' > kind-p2p-137.yaml
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
  - role: control-plane
    image: kindest/node:v1.37.0
  - role: worker
    image: kindest/node:v1.37.0
  - role: worker
    image: kindest/node:v1.37.0
networking:
  disableDefaultCNI: true
EOF

kind create cluster --name cks-p2p --config kind-p2p-137.yaml
kubectl get nodes
```

*(Nodes remain `NotReady` until Cilium is installed—that is expected.)*

### Step 1 - Install Cilium with WireGuard Encryption and Verify Peers

- [ ] Install Cilium 1.20.5 via Helm with `encryption.enabled=true` and `encryption.type=wireguard`.
- [ ] Wait for all `cilium` Pods and cluster nodes to become `Ready`.
- [ ] Run `cilium-dbg encrypt status` and `cilium-dbg status | grep Encryption` to confirm `Number of peers: 2` (`Peers: 2`) on this 3-node cluster.

```bash
helm repo add cilium https://helm.cilium.io/
helm repo update

docker pull quay.io/cilium/cilium:v1.20.5
kind load docker-image quay.io/cilium/cilium:v1.20.5 --name cks-p2p

helm install cilium cilium/cilium --version 1.20.5 \
  --namespace kube-system \
  --set image.pullPolicy=IfNotPresent \
  --set ipam.mode=kubernetes \
  --set encryption.enabled=true \
  --set encryption.type=wireguard

kubectl -n kube-system rollout status ds/cilium --timeout=180s
kubectl wait --for=condition=Ready nodes --all --timeout=120s

# Verify WireGuard encryption status
kubectl -n kube-system exec -ti ds/cilium -- cilium-dbg encrypt status
kubectl -n kube-system exec -ti ds/cilium -- cilium-dbg status | grep -i Encryption
kubectl get ciliumnodes -o custom-columns=NAME:.metadata.name,WG_PUBKEY:.metadata.annotations.network\\.cilium\\.io/wg-pub-key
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

Each of the 3 nodes should list a non-empty `WG_PUBKEY` annotation and 2 peers (`total nodes - 1`). Note: WireGuard requires the host Linux kernel (or Docker Desktop Linux VM kernel) to include `CONFIG_WIREGUARD`; if `cilium` fails with a missing WireGuard module, check `modinfo wireguard` on the Docker host.
</details>

### Step 2 - Verify Cross-Node Traffic Uses the WireGuard Tunnel

- [ ] Deploy a server Pod (`nginx:alpine`) pinned to `cks-p2p-worker` and a client Pod (`curlimages/curl`) pinned to `cks-p2p-worker2`.
- [ ] Confirm cross-node HTTP reachability and inspect `cilium-dbg debuginfo` to verify both remote Pod IPs appear in `peers[*].allowed-ips`.

```bash
kubectl create namespace cni-test

cat <<'EOF' | kubectl apply -n cni-test -f -
apiVersion: v1
kind: Pod
metadata:
  name: web-server
  labels:
    app: web-server
spec:
  nodeName: cks-p2p-worker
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
  nodeName: cks-p2p-worker2
  containers:
    - name: curl
      image: curlimages/curl
      command: ["sleep", "3600"]
EOF

kubectl -n cni-test wait --for=condition=Ready pod/web-server pod/web-client --timeout=90s
kubectl -n cni-test exec web-client -- curl -s -o /dev/null -w "HTTP %{http_code}\n" http://web-server

# Verify remote Pod IPs are registered in WireGuard peer allowed-ips
kubectl -n kube-system exec ds/cilium -- cilium-dbg debuginfo --output json | \
  grep -E '"listen-port"|"peer-count"|"allowed-ips"|"last-handshake-time"'
```

### Step 3 - Install Istio and Deploy Meshed vs Unmeshed Workloads

- [ ] Install Istio (v1.32 or v1.31) using the `default` profile.
- [ ] Create namespaces `payments` (labeled `istio-injection=enabled`), `frontend` (labeled `istio-injection=enabled`), and `legacy` (no injection label).
- [ ] Deploy a server in `payments` and `curlimages/curl` clients in both `frontend` (meshed, `2/2`) and `legacy` (unmeshed, `1/1`).

```bash
istioctl install --set profile=default -y

kubectl create namespace payments
kubectl create namespace frontend
kubectl create namespace legacy

kubectl label namespace payments istio-injection=enabled --overwrite
kubectl label namespace frontend istio-injection=enabled --overwrite

cat <<'EOF' | kubectl apply -n payments -f -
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
  cat <<'EOF' | kubectl apply -n "${ns}" -f -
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

kubectl -n payments rollout status deployment/billing --timeout=120s
kubectl -n frontend rollout status deployment/client --timeout=120s
kubectl -n legacy rollout status deployment/client --timeout=120s

# Confirm READY counts: payments & frontend = 2/2, legacy = 1/1
kubectl get pods -A -l 'app in (billing,client)'
```

### Step 4 - Prove Default `PERMISSIVE` Behavior, Then Lock Down to `STRICT`

- [ ] Send requests from both `frontend` (meshed) and `legacy` (unmeshed) to `http://billing.payments` — confirm both return `200` under default `PERMISSIVE` mode.
- [ ] Apply a namespace-wide `PeerAuthentication` (`mode: STRICT`) in `payments`.
- [ ] Re-run both requests and confirm `frontend` still returns `200` while `legacy` fails (`000` / curl exit code `56`).

```bash
# Baseline under default PERMISSIVE mode (expected: both 200)
kubectl -n frontend exec deploy/client -c curl -- \
  curl -s -o /dev/null -w "frontend->billing: %{http_code}\n" http://billing.payments
kubectl -n legacy exec deploy/client -c curl -- \
  curl -s -o /dev/null -w "legacy->billing: %{http_code}\n" http://billing.payments

# Lock down payments namespace to STRICT mTLS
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

# Post-lockdown verification
kubectl -n frontend exec deploy/client -c curl -- \
  curl -s -o /dev/null -w "frontend->billing: %{http_code}\n" http://billing.payments
kubectl -n legacy exec deploy/client -c curl -- \
  curl -s -o /dev/null -w "legacy->billing: %{http_code}\n" http://billing.payments
```

### Verification

- [ ] Confirm `istioctl proxy-status` reports `SYNCED` for the `billing` and `frontend` sidecars.
- [ ] Confirm `istioctl proxy-config secret` shows an active workload certificate and `ROOTCA` on `deploy/billing.payments`.
- [ ] Confirm `istioctl analyze -n payments` reports no validation errors.

```bash
istioctl proxy-status
istioctl proxy-config secret deployment/billing -n payments
istioctl analyze -n payments
kubectl get peerauthentication --all-namespaces
```

<details>
<summary>Solution notes</summary>

Under `STRICT` mode, the meshed client (`frontend`, `2/2 READY`) automatically negotiates mTLS via Istio's Auto mTLS and receives `HTTP 200`. The unmeshed client (`legacy`, `1/1 READY`) attempts plaintext HTTP and is rejected by `billing`'s Envoy inbound listener (`0.0.0.0:15006`), returning `000` with curl exit code `56` (`Recv failure: Connection reset by peer`). Running both a positive and a negative test proves both that `STRICT` blocks plaintext and that you did not accidentally break legitimate meshed traffic.
</details>

### Cleanup

- [ ] Delete the disposable `kind` cluster and temporary cluster config file.

```bash
kind delete cluster --name cks-p2p
rm -f kind-p2p-137.yaml
```

### Success Criteria

- You verified Cilium WireGuard is active with `cilium-dbg encrypt status` showing `Interface: cilium_wg0` and `Number of peers: 2` (and `cilium-dbg status | grep -i Encryption` confirming UDP port `51871` and `Peers: 2`) on a 3-node cluster.
- You verified cross-node Pod IPs appear in WireGuard peer `allowed-ips` and can explain why same-node traffic is not encrypted by Cilium.
- You enabled Istio sidecar injection (`2/2 READY`) and enforced namespace-scoped `PeerAuthentication` `STRICT` in `payments`.
- You proved with both a positive test (meshed client `200`) and a negative test (unmeshed client rejected) that plaintext traffic is blocked.
- You can explain why `NetworkPolicy` does not encrypt traffic and how it pairs with Istio or Cilium.

## Learner check

> Configuration alone is not encryption: always prove Pod-to-Pod encryption with a negative plaintext test for Istio `STRICT` or an active peer/key/error-free status check for Cilium.

## Sources

- [CNCF CKS Exam Curriculum v1.37](https://github.com/cncf/curriculum/blob/main/CKS_Curriculum%20v1.37.pdf) - Official CKS curriculum listing "Implement Pod-to-Pod encryption (Cilium, Istio)" under Minimize Microservice Vulnerabilities (20%).
- [Kubernetes Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/) - Defines L3/L4 NetworkPolicy semantics and explicitly notes as of Kubernetes 1.37 that TLS/encryption is not provided by the NetworkPolicy API.
- [Kubernetes Cluster Networking](https://kubernetes.io/docs/concepts/cluster-administration/networking/) - Defines the Kubernetes Pod-to-Pod networking model and CNI IP assignment responsibilities.
- [Istio v1.32 Supported Releases](https://istio.io/v1.32/docs/releases/supported-releases/) - Official Istio support matrix confirming Istio 1.32 and 1.31 support Kubernetes 1.37.
- [Istio v1.32 Security Concepts](https://istio.io/v1.32/docs/concepts/security/) - Explains `istiod` CA, SPIFFE workload identities, Envoy SDS certificate rotation, TLS 1.2 minimum, secure naming, and `PERMISSIVE` vs `STRICT` mTLS.
- [Istio v1.32 PeerAuthentication Reference](https://istio.io/v1.32/docs/reference/config/security/peer_authentication/) - Authoritative API reference for `security.istio.io/v1` `PeerAuthentication` modes, root-namespace selector rules, and `portLevelMtls`.
- [Istio v1.32 Mutual TLS Migration](https://istio.io/v1.32/docs/tasks/security/authentication/mtls-migration/) - Step-by-step migration from `PERMISSIVE` to namespace-wide and mesh-wide `STRICT` mTLS, including verification and `PERMISSIVE` plaintext caveats.
- [Istio v1.32 Authentication Policy Task](https://istio.io/v1.32/docs/tasks/security/authentication/authn-policy/) - Demonstrates Auto mTLS, `X-Forwarded-Client-Cert` verification, policy precedence, and `portLevelMtls` rules.
- [Istio v1.32 Installing the Sidecar](https://istio.io/v1.32/docs/setup/additional-setup/sidecar-injection/) - Documents `istio-injection=enabled`, Pod restart behavior, `sidecar.istio.io/inject`, and `istioctl kube-inject`.
- [Istio v1.32 DestinationRule Reference](https://istio.io/v1.32/docs/reference/config/networking/destination-rule/) - Documents client-side `ClientTLSSettings` (`ISTIO_MUTUAL`, `SIMPLE`, `MUTUAL`, `DISABLE`).
- [Istio v1.32 Debugging Envoy and Istiod](https://istio.io/v1.32/docs/ops/diagnostic-tools/proxy-cmd/) - Documents `istioctl proxy-status`, `proxy-config`, and inbound (`15006`) / outbound (`15001`) listeners.
- [Istio v1.32 Ambient Mode Overview](https://istio.io/v1.32/docs/ambient/overview/) - Explains sidecar-less `ztunnel` L4 mTLS over HBONE and optional L7 waypoint proxies.
- [Cilium v1.20 Kubernetes Requirements](https://docs.cilium.io/en/v1.20/network/kubernetes/requirements/) - Official Cilium 1.20 e2e-tested Kubernetes matrix (`1.33–1.36`) and backward-compatibility note for newer minors.
- [Cilium v1.20 Kubernetes Compatibility](https://docs.cilium.io/en/v1.20/network/kubernetes/compatibility/) - Explains Cilium's release-branch e2e freeze policy and CRD schema compatibility.
- [Cilium Latest (1.21-dev) Kubernetes Requirements](https://docs.cilium.io/en/latest/network/kubernetes/requirements/) - Official Cilium development-branch matrix e2e-testing Kubernetes `1.34–1.37`.
- [Cilium v1.20 System Requirements](https://docs.cilium.io/en/v1.20/operations/system_requirements/) - Linux kernel, eBPF, IPsec `CONFIG_XFRM*`, and WireGuard UDP `51871` requirements.
- [Cilium v1.20 Transparent Encryption Overview](https://docs.cilium.io/en/v1.20/security/network/encryption/) - Documents WireGuard, IPsec, undiscovered-endpoint egress window, and `encryption.strictMode` egress/ingress mitigations.
- [Cilium v1.20 WireGuard Transparent Encryption](https://docs.cilium.io/en/v1.20/security/network/encryption-wireguard/) - Documents `cilium_wg0`, UDP `51871`, `CiliumNode` public-key distribution, same-node non-encryption, node-to-node encryption opt-out, and troubleshooting.
- [Cilium v1.20 IPsec Transparent Encryption](https://docs.cilium.io/en/v1.20/security/network/encryption-ipsec/) - Documents `cilium-ipsec-keys`, `+` per-tunnel key derivation (`GHSA-pwqm-x5x6-5586`), key rotation, `cilium-dbg encrypt status`, XFRM errors, and IPsec limitations.
- [Cilium v1.20 cilium-dbg encrypt status Reference](https://docs.cilium.io/en/v1.20/cmdref/cilium-dbg_encrypt_status/) - CLI reference for inspecting live Cilium encryption state.
- [Cilium v1.20.5 cilium-dbg encrypt_status.go](https://github.com/cilium/cilium/blob/v1.20.5/cilium-dbg/cmd/encrypt_status.go) - Upstream Cilium v1.20.5 source defining exact `cilium-dbg encrypt status` output formats for WireGuard (`Interface`, `Public key`, `Number of peers`) and IPsec.
- [Cilium v1.20 Installation Using Kind](https://docs.cilium.io/en/v1.20/installation/kind/) - Official `kind` configuration (`disableDefaultCNI: true`) and Helm installation workflow for Cilium.

## Next Module

[Module 5.1: Image Security](../../part5-supply-chain-security/module-5.1-image-security/) - Shift from runtime and transport isolation to supply-chain hardening by auditing container images, reducing image attack surface, and controlling which artifacts are allowed into the cluster.
