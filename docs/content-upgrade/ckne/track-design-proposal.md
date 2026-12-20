# CKNE Track Design Proposal (AC-02)

- **Issue:** [kube-dojo/kube-dojo.github.io#4777](https://github.com/kube-dojo/kube-dojo.github.io/issues/4777) (AC-02; delivery plan for AC-03 and AC-04)
- **Date:** `2026-12-20` (UTC)
- **Research basis:** [`curriculum-research-and-mapping.md`](./curriculum-research-and-mapping.md) (AC-01)
- **Target deadline (AC-04):** Track hub + Part 0 + Part 1 live **before 15 February 2027** (when CKNE becomes required for Kubestronaut and Golden Kubestronaut status)
- **Status:** Proposal for designated council review before writing any module pages under `src/content/docs/k8s/ckne/`

---

## 1. Architectural Decision & Simplest-First Rationale

### Recommendation: Hybrid Reuse-First Track (1 Hub + 9 Modules across 4 Parts = 10 English Pages)

We evaluated three architectures for `src/content/docs/k8s/ckne/`:

| Option | Shape | Pros | Cons / Rejection Reason |
|---|---|---|---|
| **Option A (Recommended)** — Hybrid Reuse-First Track | **1 Hub + 9 focused modules in 4 Parts** (10 primary pages + 4 lightweight Part index pages = 14 files); reuses existing CKA, CKAD, CKS, CCA, ICA, Linux, Platform, On-Premises, and Cloud lessons where they meet the competency; writes dedicated modules only for genuine gaps, tool integrations, exam workflow, and a timed mock exam. | Covers 22/22 CKNE competencies with zero unnecessary duplication; closes `D3.1` (LLM Traffic) and all hands-on gaps; ships Wave 1 (4 primary pages + 2 Part indexes) comfortably before `2027-02-15` under full content-upgrade gates. | Requires maintaining clean cross-links and tracking acceptance/version alignment on 16 priority reused modules under `#2280`. |
| **Option B** — Full Standalone Track (1 module per competency) | 1 Hub + 22 modules + mock exam (24 pages). | Self-contained directory. | **Rejected:** duplicates 14+ existing networking modules across CKA/CKS/CCA/ICA/Linux/Platform, violates AC-02 ("reuse existing lessons where they meet the competency"), and cannot pass full content-upgrade acceptance gates before `2027-02-15`. |
| **Option C** — Thin CNPE-Style Wrapper (Hub + 4–5 lab shells) | 1 Hub + 5 lab-only pages (6 pages). | Smallest page count. | **Rejected:** CNPE had ~90–95% direct coverage in Platform Engineering, whereas CKNE has a zero-coverage critical gap (`D3.1` Optimizing LLM Traffic / Gateway API Inference Extension) plus multi-tool integration gaps (`cert-manager`+Gateway API, Cilium+Istio Egress Gateways, Cross-Cluster labs, Traffic Auditing) that require substantive teaching, not bare lab prompts. |

### Placement & Navigation

1. **Content root:** `src/content/docs/k8s/ckne/` (English) and later `src/content/docs/uk/k8s/ckne/` (Ukrainian, following `#2291` once English stabilizes).
2. **Sidebar placement (`astro.config.mjs`):** Add CKNE inside **`Core Kubernetes`** (immediately after `CKS: Security Specialist`), NOT under `Ecosystem Certifications`, because CKNE becomes the 6th required Kubestronaut certification on **15 February 2027**:
   ```js
   { label: 'CKNE: K8s Network Engineer', collapsed: true, items: [{ autogenerate: { directory: 'k8s/ckne', collapsed: true } }] },
   ```
3. **Hub integration (AC-03):**
   - `src/content/docs/k8s/index.md` and `src/content/docs/uk/k8s/index.md` (building on PR `#4765` / `#4772`): add CKNE to the Core Certifications table, update the Kubestronaut diagram to reflect the 6-certification path from `2027-02-15`, and update the Networking Specialist route to `CKA → CKNE` (with optional `CCA` / `ICA`).
   - Update cross-track mentions currently marking CKNE as `(Coming)` in `src/content/docs/k8s/cca/index.md`, `cgoa/index.md`, `cnpa/index.md`, and `cnpe/index.md` (and their `/uk/` counterparts where present).
4. **Exam-version pin invariant:** Every CKNE page MUST render the exam cluster version via `{{exam-version ckne}}` (currently `1.37` in `docs/pins/kubernetes.yaml`, per PR `#3930`), never a hard-coded `1.37` minor in prose.

---

## 2. Parts, Modules, and Competency Coverage Blueprint

Every one of the **22 official CKNE competencies** (`D1.1`–`D5.3`) is explicitly owned by either a reused study path + exam drill in Part 1–3 or a new dedicated module.

### Track Map (`src/content/docs/k8s/ckne/`)

| Wave | Path (`src/content/docs/k8s/ckne/...`) | `sidebar.order` | Title | CKNE Competencies Owned / Bridged | Reused Lessons Linked (No Duplication) |
|---|---|---:|---|---|---|
| **W1** | `index.md` | `1` | CKNE — Certified Kubernetes Network Engineer | All 22 (full study map, weights, Kubestronaut timeline, prerequisites, lab index) | Maps all 5 domains to CKA, CKAD, CKS, CCA, ICA, PCA, Linux, Platform, On-Premises, Cloud |
| **W1** | `part0-exam-readiness/index.md` | `10` | Part 0: Exam Readiness | Overview & checklist | — |
| **W1** | `part0-exam-readiness/module-0.1-exam-strategy-and-environment.md` | `11` | Module 0.1: CKNE Exam Strategy, Environment & Allowed Docs | Exam mechanics (15–20 tasks, 2h, 67% pass, SSH `base`→`host`, `k`/`yq`/`curl`/`man`, Cilium/Istio/k8s.io doc navigation, 9 featured tools) | `k8s/cka/part0-environment/module-0.4-k8s-docs.md` |
| **W1** | `part1-core-service-operations/index.md` | `20` | Part 1: Core Infrastructure, CNI, Services & DNS | D1 (15%) + D2 (25%) = 40% overview | — |
| **W1** | `part1-core-service-operations/module-1.1-cni-ipam-multus-and-packet-triage.md` | `21` | Module 1.1: CNI Configuration, IPAM, Multus & Packet-Level Triage | **D1.1, D1.2, D1.3, D1.4, D1.5** (closes `G-08` D1 gaps) | `k8s/cka/part3-services-networking/module-3.7-cni.md`, `module-3.8-cluster-networking-data-path.md`, `k8s/cka/part5-troubleshooting/module-5.5-networking.md`, `linux/foundations/networking/module-3.3-network-namespaces.md`, `module-3.4-iptables-netfilter.md`, `linux/operations/troubleshooting/module-6.4-network-debugging.md`, `platform/toolkits/infrastructure-networking/networking/module-5.1-cilium.md`, `module-5.8-multus.md` |
| **W1** | `part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api.md` | `22` | Module 1.2: kube-proxy Replacement, CoreDNS, Endpoint Availability & Gateway API | **D2.1, D2.2, D2.3, D2.4, D2.5, D2.6** (closes `G-08` D2 gaps) | `k8s/cka/part3-services-networking/module-3.1-services.md`, `module-3.2-endpoints.md`, `module-3.3-dns.md`, `module-3.5-gateway-api.md`, `k8s/cka/part5-troubleshooting/module-5.6-services.md`, `k8s/ckad/part3-observability/module-3.1-probes.md`, `platform/toolkits/infrastructure-networking/networking/module-5.3-dns-deep-dive.md` |
| **W2** | `part2-advanced-traffic/index.md` | `30` | Part 2: Advanced Traffic Management | D3 (20%) overview | — |
| **W2** | `part2-advanced-traffic/module-2.1-optimizing-llm-traffic.md` | `31` | Module 2.1: Optimizing LLM Traffic on Kubernetes | **D3.1** (closes critical gap `G-01`) | Background only: `platform/disciplines/data-ai/ai-infrastructure/module-1.5-llm-serving.md`, `platform/toolkits/data-ai-platforms/ml-platforms/module-9.4-vllm.md` |
| **W2** | `part2-advanced-traffic/module-2.2-external-routing-and-egress-gateways.md` | `32` | Module 2.2: Routing to Expose Networks & Cluster Egress Gateways | **D3.2, D3.3** (closes `G-04`, `G-06`) | `k8s/cca/module-1.1-advanced-cilium.md`, `k8s/ica/module-1.2-istio-traffic-management.md`, `platform/toolkits/infrastructure-networking/networking/module-5.4-metallb.md`, `on-premises/networking/module-3.2-bgp-routing.md`, `module-3.3-load-balancing.md` |
| **W2** | `part2-advanced-traffic/module-2.3-cross-cluster-discovery-and-load-balancing.md` | `33` | Module 2.3: Cross-Cluster Service Discovery & Load Balancing | **D3.4** (closes `G-05`) | `platform/disciplines/reliability-security/networking/module-1.5-multi-cluster-networking.md`, `k8s/cca/module-1.1-advanced-cilium.md`, `on-premises/networking/module-3.5-cross-cluster-networking.md`, `on-premises/multi-cluster/module-5.5-active-active-multi-site.md`, `on-premises/resilience/module-8.2-hybrid-connectivity.md`, `cloud/advanced-operations/module-8.3-cross-cluster-networking.md`, `cloud/gke-deep-dive/module-6.5-gke-fleet.md`, `cloud/enterprise-hybrid/module-10.7-multi-cloud-mesh.md` |
| **W3** | `part3-security-observability-mock/index.md` | `40` | Part 3: Network Security, Observability & Mock Exam | D4 (25%) + D5 (15%) + Exam Rehearsal | — |
| **W3** | `part3-security-observability-mock/module-3.1-gateway-tls-encryption-and-pod-authn-authz.md` | `41` | Module 3.1: Network Policies, Gateway TLS with cert-manager, Encryption & Pod AuthN/AuthZ | **D4.1, D4.2, D4.3, D4.4** (closes `G-02`) | `k8s/cka/part3-services-networking/module-3.6-network-policies.md`, `k8s/cks/part1-cluster-setup/module-1.1-network-policies.md`, `module-1.3-ingress-security.md`, `k8s/cks/part4-microservice-vulnerabilities/module-4.5-pod-to-pod-encryption.md`, `k8s/ica/module-1.3-istio-security-troubleshooting.md`, `platform/toolkits/infrastructure-networking/platforms/module-7.3-cert-manager.md`, `platform/toolkits/security-quality/security-tools/module-4.8-spiffe-spire.md` |
| **W3** | `part3-security-observability-mock/module-3.2-network-metrics-tracing-and-traffic-auditing.md` | `42` | Module 3.2: Network Observability — Metrics, End-to-End Tracing & Traffic Auditing | **D5.1, D5.2, D5.3** (closes `G-03`, `G-07`) | `platform/toolkits/observability-intelligence/observability/module-1.1-prometheus.md`, `module-1.5-tracing.md`, `module-1.7-hubble.md`, `k8s/ica/module-1.4-istio-observability.md`, `k8s/pca/module-1.1-promql-deep-dive.md` |
| **W3** | `part3-security-observability-mock/module-3.3-full-mock-exam.md` | `43` | Module 3.3: CKNE Full Mock Exam | **All 22** (16 domain-weighted performance tasks, 120 min, 67% rubric) | Integrates all Part 0–3 lessons |

*(Note: Part index pages `part*/index.md` are lightweight Starlight section indexes — 20–40 lines each — matching `k8s/cka/part*/index.md`; total teaching pages = **1 Hub + 9 Modules**.)*

### Detailed Teaching Scope per New Module

1. **`module-0.1-exam-strategy-and-environment.md`** (45–60 min):
   - Contract-first triage for networking tasks (control plane vs CNI vs kube-proxy/eBPF vs DNS vs Gateway/mesh vs node kernel).
   - Exact LF CKNE host model (`base` → `ssh <host>` → `sudo -i` → `exit`; no nested SSH), `k` alias + `yq`/`curl`/`man` shortcuts, and rapid lookup workflows across the four allowed documentation roots (`kubernetes.io/docs`, `docs.cilium.io`, `istio.io/latest/docs`, Quick Reference).
   - Three-pass pacing budget for 15–20 tasks in 120 minutes targeting well above the 67% passing threshold.
2. **`module-1.1-cni-ipam-multus-and-packet-triage.md`** (60–75 min):
   - Installing/configuring Cilium via Helm on `{{exam-version ckne}}` and repairing broken `/etc/cni/net.d/` plugin configs.
   - Diagnosing IPAM & Pod CIDR exhaustion (`cluster-pool` vs `kubernetes` host-scope IPAM, `CiliumNode` IPAM allocations, `node-cidr-mask-size`, multi-pool/CIDR overlap).
   - Configuring Multus `NetworkAttachmentDefinition` (bridge/macvlan + Whereabouts IPAM) and verifying secondary interfaces (`net1`) inside pods.
   - Node-level packet triage using `ip netns`/`nsenter`, `ip route get`, `iptables -t nat -L -n -v` / `nft list ruleset`, `conntrack -L`, and bounded `tcpdump` on veth/overlay interfaces.
3. **`module-1.2-kube-proxy-coredns-endpoints-and-gateway-api.md`** (60–75 min):
   - Inspecting and comparing `kube-proxy` (`iptables`, `nftables`) vs Cilium eBPF `kubeProxyReplacement=true` (`cilium status`, `cilium service list`, DSR/source-IP preservation).
   - Live CoreDNS `Corefile` customization (`rewrite`, custom stub domain, `hosts`, conditional `forward`), `reload` verification, and rollback from broken Corefiles.
   - Unified Pod Endpoint Availability: `readinessProbe`, custom `readinessGates`, `publishNotReadyAddresses`, `EndpointSlice` conditions (`ready`, `serving`, `terminating`), `preStop` graceful drain, `healthCheckNodePort`, and v1.37 `trafficDistribution` (`PreferSameZone`/`PreferSameNode`).
   - Exam-paced Gateway API (`GatewayClass`, `Gateway`, `HTTPRoute`, `GRPCRoute`, `ReferenceGrant`, header/URLRewrite/mirroring filters, status condition triage).
4. **`module-2.1-optimizing-llm-traffic.md`** (60–75 min — **closes critical gap `G-01`**):
   - Why stateless L7 round-robin fails LLM workloads: prefill vs decode asymmetry, TTFT vs TPOT, long-lived SSE streaming connections, KV-cache memory pressure, and prefix-cache locality.
   - Kubernetes **Gateway API Inference Extension** (`kubernetes-sigs/gateway-api-inference-extension`) + **Envoy Gateway with Envoy AI Gateway** (`envoyproxy/ai-gateway` `InferencePool` extension-server integration + RBAC for `inference.networking.k8s.io/inferencepools`, per the upstream `llm-d` Envoy AI Gateway recipe) + **`llm-d/llm-d-router`** (`InferenceObjective` in `llm-d.ai/v1` and metrics-aware Envoy `ext-proc` **Endpoint Picker (EPP)**, released in `v1.0.0` on `2026-10-16`; note `InferenceModel` deprecation): wiring `InferencePool` (`selector`, `targetPorts`, `endpointPickerRef`) as an `HTTPRoute` custom `backendRef`, setting priority/criticality via `InferenceObjective`, and scoring endpoints on live KV-cache usage, waiting queue depth, and prefix-cache affinity.
   - Configuring Gateway/Envoy streaming timeouts, idle-connection bounds, per-tenant token/request rate limits, and safe retry boundaries (preventing duplicate token generation on non-idempotent streams).
   - Runnable CPU-only lab using mock OpenAI-compatible HTTP inference pods exporting vLLM-shaped `/metrics` behind a compatible pinned gateway stack: **Envoy Gateway + Envoy AI Gateway** (`InferencePool` integration enabled) + `gateway-api-inference-extension` (`InferencePool`) + `llm-d/llm-d-router` (`InferenceObjective` + metrics-aware EPP) — zero GPU required.
5. **`module-2.2-external-routing-and-egress-gateways.md`** (60–75 min):
   - Exposing cluster networks externally via BGP and L2: **reuse** `on-premises/networking/module-3.2-bgp-routing.md` for MetalLB+FRR BGP fundamentals and `k8s/cca/module-1.1-advanced-cilium.md` for Cilium BGPv2 CRD shapes; scope new CKNE teaching/lab work to live v1.37 **Cilium BGP Control Plane** peering (`CiliumBGPClusterConfig`, `CiliumBGPPeerConfig`, `CiliumBGPAdvertisement`, `CiliumLoadBalancerIPPool`) against a containerized FRR peer (`vtysh -c "show ip bgp"`) and `externalTrafficPolicy: Local` vs `Cluster` source-IP verification.
   - Cluster exit control (uncovered hands-on gap `G-04`): **Cilium Egress Gateway** (`CiliumEgressGatewayPolicy`, egress node selection, deterministic SNAT source IP verification) and **Istio Egress Gateway** (`meshConfig.outboundTrafficPolicy: REGISTRY_ONLY`, `ServiceEntry`, `Gateway`, `VirtualService`, `DestinationRule`).
6. **`module-2.3-cross-cluster-discovery-and-load-balancing.md`** (60–75 min):
   - **Reuse** existing lesson-embedded exercises rather than duplicating them: `k8s/cca/module-1.1-advanced-cilium.md`, `cloud/advanced-operations/module-8.3-cross-cluster-networking.md`, and `on-premises/networking/module-3.5-cross-cluster-networking.md` for Cilium Cluster Mesh setup, affinity, and MTU probing; `on-premises/resilience/module-8.2-hybrid-connectivity.md` as the local Submariner/Lighthouse MCS seed; `cloud/gke-deep-dive/module-6.5-gke-fleet.md` for cloud GKE Fleet MCS (`net.gke.io/v1`); and `on-premises/multi-cluster/module-5.5-active-active-multi-site.md` for Lighthouse `ServiceExport` manifest authoring.
   - Scope new CKNE teaching and local dual-`kind` `v1.37` exercises to the remaining gaps: (1) **adapting and proving `on-premises/resilience/module-8.2-hybrid-connectivity.md`'s Submariner/Lighthouse MCS walkthrough on `v1.37`** (fixing its exporter/consumer cluster context split, explicitly asserting the consumer-side `ServiceImport`, and proving a remote cluster response via `clusterset.local`), (2) **live local `v1.37` Istio Multi-Cluster East-West Gateway** installation and locality failover (currently simulated in `cloud/enterprise-hybrid/module-10.7-multi-cloud-mesh.md`), and (3) cross-cluster fault triage (CIDR overlap, CA/trust mismatch, MTU fragmentation, asymmetric routing).
7. **`module-3.1-gateway-tls-encryption-and-pod-authn-authz.md`** (60–75 min):
   - Defense-in-depth policy enforcement: native `NetworkPolicy` + `CiliumNetworkPolicy` (L7 HTTP method/path and DNS/FQDN egress policies) + `AdminNetworkPolicy` awareness.
   - End-to-end **cert-manager + Gateway API TLS**: `ClusterIssuer`/`Issuer`, `cert-manager` Gateway API integration (`gateway-shim` annotation vs explicit `Certificate` → `Secret` → `Gateway.spec.listeners[].tls.certificateRefs`), cross-namespace `ReferenceGrant` for TLS Secrets, `Terminate` vs `Passthrough` (`TLSRoute`), and `BackendTLSPolicy` for encrypted gateway-to-backend hops.
   - Node-level vs pod-level encryption verification: Cilium WireGuard/IPsec (`cilium encrypt status`, `wg show` / `tcpdump` UDP/51871) vs Istio mTLS (`PeerAuthentication STRICT`, `istioctl authn tls-check`).
   - Pod-level AuthN/AuthZ: Istio `RequestAuthentication` (JWT) + `AuthorizationPolicy` (DENY/ALLOW evaluation precedence, SPIFFE principals) and Cilium identity-based L7 authorization.
8. **`module-3.2-network-metrics-tracing-and-traffic-auditing.md`** (60–75 min):
   - **Metrics (`D5.1`):** Network-health PromQL using Prometheus across Hubble (`hubble_flows_processed_total`, `hubble_drop_total`, `hubble_dns_queries_total`), CoreDNS (`coredns_dns_requests_total`, `coredns_dns_responses_total`), Envoy/Istio (`istio_requests_total`, latency histograms), and node conntrack/TCP drop metrics.
   - **End-to-End Tracing (`D5.2`):** Configuring Istio/Envoy `Telemetry` tracing to **Jaeger**, propagating W3C `traceparent`/B3 headers, and isolating proxy queuing vs DNS vs upstream latency spans.
   - **Auditing Traffic with Logs (`D5.3`):** Hubble CLI & flow logs (`hubble observe --verdict DROPPED`, `--verdict AUDIT`, policy audit mode), Envoy/Gateway structured access logs (interpreting response flags `NR`, `UF`, `UO`, `URX`, `DC`, `RL`), plus CoreDNS `log` plugin and `iptables`/`nftables` drop logs.
9. **`module-3.3-full-mock-exam.md`** (120 min rehearsal):
   - 16 domain-weighted performance tasks matching the official blueprint: D1 = 2–3 tasks (15%), D2 = 4 tasks (25%), D3 = 3 tasks (20%), D4 = 4 tasks (25%), D5 = 2–3 tasks (15%).
   - Deterministic grading checklist per task mapped to the 67% passing bar, with SSH-host context discipline and clean-cluster reset steps.

---

## 3. Labs Architecture (Dual-Layer: `kind` Proof Harness + Killercoda)

### Layer 1: Local & CI-Proven `kind` Labs (`scripts/labs/proofs/ckne-*.json`)

Per `docs/labs/README.md`, every new hands-on CKNE module MUST ship with a `scripts/labs/lab_proof.py` proof executed on `kind v0.33.0` / `kindest/node:v1.37.0` (from `docs/pins/kubernetes.yaml`) in `.github/workflows/lab-pilot.yml`.

| Proof File | Parent Module | Cluster Topology & Stack | Runner Feasibility & Canary Requirement |
|---|---|---|---|
| `ckne-1.1-cni-ipam-multus.json` | `1.1` | 2-node kind (default CNI disabled) + Cilium via Helm + Multus + Whereabouts + `ip`/`tcpdump` container/node inspection | Standard Ubuntu GitHub runner; verify Cilium Helm install time < 3 min in canary. |
| `ckne-1.2-kpr-coredns-endpoints-gw.json` | `1.2` | 2-node kind + Cilium KPR + live CoreDNS ConfigMap edit + EndpointSlice/readinessGate/preStop + Envoy Gateway (`HTTPRoute`/`ReferenceGrant`) | Straightforward on GitHub runner. |
| `ckne-2.1-llm-traffic-routing.json` | `2.1` | 1-control-plane + 1-worker kind + compatible pinned **Envoy Gateway + Envoy AI Gateway** (`InferencePool` extension-server integration + RBAC enabled) + **Gateway API Inference Extension** (`InferencePool`) + **`llm-d/llm-d-router`** (`InferenceObjective` `llm-d.ai/v1` + metrics-aware EPP) + 2 CPU-only mock inference pods exposing vLLM `/metrics` | **Zero GPU required**; **feasibility canary required** to verify `HTTPRoute` resolves its `InferencePool` custom backend via Envoy AI Gateway before asserting the `llm-d-router` EPP routing shift when one mock pod reports high KV-cache/queue metrics. |
| `ckne-2.2-bgp-egress-gateway.json` | `2.2` | 2-node kind + Cilium BGPv2 live peering against containerized FRR peer on `kind` Docker network + `CiliumEgressGatewayPolicy` (plus Istio Egress Gateway block; reuses `on-premises/networking/module-3.2-bgp-routing.md` for MetalLB+FRR rather than duplicating it) | **Feasibility canary required** before authoring: verify FRR container peering over Docker bridge + Cilium egress node SNAT on GitHub runner. |
| `ckne-2.3-cross-cluster-discovery.json` | `2.3` | Two 1-node kind clusters (`cluster-a` `10.10.0.0/16`, `cluster-b` `10.20.0.0/16`) on shared `kind` Docker network adapting `on-premises/resilience/module-8.2-hybrid-connectivity.md`'s Submariner/Lighthouse MCS walkthrough for `v1.37` (distinct exporter `cluster-b` and consumer `cluster-a` contexts, explicit consumer-side `ServiceImport` and remote-response assertions) plus live **Istio East-West Gateway** failover (reusing CCA 1.1, Cloud 8.3, and On-Prem 3.5 for Cluster Mesh teaching) | **Feasibility canary required**: verify memory/CPU footprint (< 7 GB RAM on standard GitHub runner) and multi-cluster readiness timeout; skip any multi-region cloud-only step with explicit `reason`. |
| `ckne-3.1-gateway-tls-authz.json` | `3.1` | 2-node kind + Cilium (WireGuard encryption check) + `cert-manager` (`--enable-gateway-api`) + Envoy Gateway (`Certificate`, `ReferenceGrant`, `BackendTLSPolicy`) + Istio (`PeerAuthentication`, `AuthorizationPolicy`) | **Feasibility canary required** for WireGuard kernel module on GitHub runner (`modprobe wireguard`); if runner kernel lacks module or nested caps block `wg0`, verify WireGuard via `cilium encrypt status` or mark host `wg show` block `"run": "skip"` with recorded runner evidence per `docs/labs/README.md`. |
| `ckne-3.2-network-obs-audit.json` | `3.2` | 2-node kind + Cilium + Hubble Relay/Metrics + Prometheus + Jaeger + Istio/Envoy `Telemetry` (access logs + tracing) | Verify resource footprint on GitHub runner (use lightweight Jaeger all-in-one + single-replica Prometheus with short retention). |
| `ckne-3.3-mock-exam-checks.json` | `3.3` | Verification script smoke test for mock exam grader assertions | Lightweight manifest/grader validation (full 16-task mock runs as learner self-paced cluster setup). |

### Layer 2: Interactive Browser Labs (`kube-dojo/kubedojo-labs` on Killercoda)

1. **Reuse 18 existing scenarios unchanged** (linked directly from the CKNE Hub and domain study maps):
   - CKA: `cka-3.1-services`, `cka-3.2-endpoints`, `cka-3.3-dns`, `cka-3.4-ingress` *(reference only for Ingress→Gateway migration)*, `cka-3.5-gateway-api`, `cka-3.6-network-policies`, `cka-3.7-cni`, `cka-3.8-cluster-networking`, `cka-5.5-networking`, `cka-5.6-services`
   - CKS: `cks-1.1-network-policies`, `cks-1.3-ingress-security`, `cks-3.4-network-security`
   - Linux: `linux-3.1-tcp-ip`, `linux-3.2-dns`, `linux-3.3-network-namespaces`, `linux-3.4-iptables`, `linux-6.4-network-debugging`
2. **Add 6 new CKNE Killercoda scenarios** in `kube-dojo/kubedojo-labs` (separate PRs in `kubedojo-labs` paired with each wave):
   - `ckne-1.1-cni-ipam-multus` (Wave 1, `kubernetes-kubeadm-2nodes` — matches LF SSH-to-node workflow)
   - `ckne-1.2-kpr-coredns-gateway` (Wave 1, `kubernetes-kubeadm-2nodes`)
   - `ckne-2.1-llm-traffic-routing` (Wave 2, `kubernetes-kubeadm-1node` — CPU-only mock LLM + EPP)
   - `ckne-2.2-bgp-egress-gateway` (Wave 2, `kubernetes-kubeadm-2nodes` + FRR container)
   - `ckne-3.1-gateway-tls-authz` (Wave 3, `kubernetes-kubeadm-2nodes`)
   - `ckne-3.2-network-obs-audit` (Wave 3, `kubernetes-kubeadm-2nodes`)
   *(Cross-cluster `2.3` and full 16-task mock `3.3` run locally on dual-`kind` because Killercoda free backends expose a single 2-node cluster per scenario; document this environment boundary explicitly on those pages.)*

---

## 4. Daily Dojo Packs Plan (Bound to `docs/daily-dojo/pack-spec.md`)

Under `docs/daily-dojo/pack-spec.md` rule **G1**, a pack may ONLY be registered in `src/data/daily/registry.ts` after:
1. Its English lesson reports `acceptance_recorded: true` in `/api/content/coverage` (computed from the underlying acceptance evidence, deployed smoke, and current page and seed digests stored in `docs/content-upgrade/page-reviews.json`, as checked by `tests/daily-state.test.ts`), AND
2. The pack passes exact-head independent review against rules `V1`–`V5`, `L1`–`L6`, `Q1`–`Q9`, `S1`–`S6`, `G1`–`G6`, and `H1`–`H3`.

### Track A: 8 New CKNE Daily Dojo Packs (One per Teaching Module)

| Pack ID (`src/data/daily/<id>.ts`) | Parent Module | Target Units (3–6) | Core Concepts Practiced (All Sourced from Accepted Seed) | Gate |
|---|---|---:|---|---|
| `ckne-module-0.1` | `module-0.1-exam-strategy-and-environment` | 4 | SSH `base`→`host` workflow, allowed-docs boundaries, fault-layer triage, time-boxing | Ships after `0.1` accepted (Wave 1) |
| `ckne-module-1.1` | `module-1.1-cni-ipam-multus-and-packet-triage` | 5 | CNI plugin config repair, IPAM/CIDR exhaustion diagnosis, Multus NAD attachment, `ip`/`iptables`/`tcpdump` evidence | Ships after `1.1` accepted (Wave 1) |
| `ckne-module-1.2` | `module-1.2-kube-proxy-coredns-endpoints-and-gateway-api` | 5 | `kube-proxy` vs eBPF KPR, Corefile customization, EndpointSlice conditions & `trafficDistribution`, Gateway/HTTPRoute/ReferenceGrant | Ships after `1.2` accepted (Wave 1) |
| `ckne-module-2.1` | `module-2.1-optimizing-llm-traffic` | 5 | Prefill/decode & KV-cache bottlenecks, `InferencePool` vs `Service`, EPP scoring signals, SSE timeout & retry safety | Ships after `2.1` accepted (Wave 2) |
| `ckne-module-2.2` | `module-2.2-external-routing-and-egress-gateways` | 5 | BGP vs L2 exposure, `externalTrafficPolicy` source IP, Cilium Egress Gateway SNAT, Istio Egress Gateway `REGISTRY_ONLY` | Ships after `2.2` accepted (Wave 2) |
| `ckne-module-2.3` | `module-2.3-cross-cluster-discovery-and-load-balancing` | 4 | Cluster Mesh global services & affinity, Istio East-West Gateway, MCS API `ServiceExport`/`ServiceImport`, CIDR/MTU failure modes | Ships after `2.3` accepted (Wave 2) |
| `ckne-module-3.1` | `module-3.1-gateway-tls-encryption-and-pod-authn-authz` | 5 | `CiliumNetworkPolicy` L7/FQDN, `cert-manager` Gateway TLS & `BackendTLSPolicy`, WireGuard vs mTLS verification, `AuthorizationPolicy` precedence | Ships after `3.1` accepted (Wave 3) |
| `ckne-module-3.2` | `module-3.2-network-metrics-tracing-and-traffic-auditing` | 5 | Hubble/CoreDNS/Envoy PromQL, Jaeger trace span triage, Hubble `DROPPED`/`AUDIT` flow logs, Envoy access-log response flags | Ships after `3.2` accepted (Wave 3) |

- **No pack for `module-3.3-full-mock-exam`:** A timed mock exam is a performance rehearsal, not a concept-teaching lesson (per `pack-spec.md` §2 rule L5).
- **Variant & option compliance:** Every unit ships with 2–4 checks, ≥2 items per variant group (`variantOf`, rule Q9), 3 options per check (rule Q2) backed by lesson Common Mistakes / contradicted claims (rule Q3), and 100% qualifying official sources (rule S4).

### Track B: Reused-Lesson Packs (Zero Duplication of Withdrawn IDs)

Per `pack-spec.md` rule **G2**, **do NOT create `ckne-*` packs for reused CKA/CKS lessons.** Instead, as the Priority Reuse Audit Set gains content-upgrade acceptance under `#2280`, rebuild the **12 existing withdrawn networking pack IDs** in-place and remove them from `src/data/daily/withdrawn.ts`:
- `cka-module-1.2`, `cka-module-3.1`, `cka-module-3.2`, `cka-module-3.3`, `cka-module-3.5`, `cka-module-3.6`, `cka-module-3.7`, `cka-module-3.8`, `cka-module-5.5`, `cka-module-5.6`, `cks-module-1.3`, `cks-module-4.5`.

---

## 5. Phased Rollout Plan to Meet AC-04 (Before 15 February 2027)

From `2026-12-20`, there are **57 calendar days** until CKNE enters the Kubestronaut requirement on `2027-02-15`. Sequencing by wave guarantees AC-04 lands on time without bypassing any content-upgrade gate.

| Wave | Target Window | Deliverables | Acceptance Gate to Close Wave |
|---|---|---|---|
| **Wave 0 (This PR)** | `2026-12-20` – `2026-12-27` | AC-01 research & mapping + AC-02 track design proposal under `docs/content-upgrade/ckne/`. | PR merged + **designated council review approved** (excluding author family) before any module authoring begins. |
| **Wave 1 (AC-04 Deadline Wave)** | `2026-12-28` – `2027-01-31` *(2-week buffer before `2027-02-15`)* | `k8s/ckne/index.md`, `part0/` (`index.md`, `module-0.1`), `part1/` (`index.md`, `module-1.1`, `module-1.2`); `ckne-1.1` & `ckne-1.2` kind proofs + Killercoda labs; `astro.config.mjs` `Core Kubernetes` sidebar entry; both `/k8s/` and `/uk/k8s/` hubs link CKNE; Wave 1 Daily Dojo packs (`0.1`, `1.1`, `1.2`). | All 6 Wave 1 files (4 primary pages + 2 Part indexes) report `acceptance_recorded: true` in `/api/content/coverage` (backed by `page-reviews.json` evidence), lab proofs green, deployed smoke verified, live on both hubs before `2027-02-15`. |
| **Wave 2 (Advanced Traffic & LLM Gap)** | `2027-02-01` – `2027-02-28` | `part2/` (`index.md`, `module-2.1` LLM Traffic — first priority in Wave 2!, `module-2.2` Cilium BGPv2 & Egress Gateways, `module-2.3` Cross-Cluster Istio/MCS & v1.37 verification); runner feasibility canaries + `ckne-2.1`–`2.3` kind proofs + 2 Killercoda labs; Wave 2 Daily Dojo packs (`2.1`, `2.2`, `2.3`). | All 4 Wave 2 files (3 modules + Part 2 index) report `acceptance_recorded: true` in `/api/content/coverage`, kind proofs green, deployed smoke verified. |
| **Wave 3 (Security, Observability, Mock & Reuse Hygiene)** | `2027-03-01` – `2027-03-31` | `part3/` (`index.md`, `module-3.1` Security/cert-manager/AuthZ, `module-3.2` Metrics/Jaeger/Traffic Auditing, `module-3.3` Full Mock Exam); `ckne-3.1`–`3.3` kind proofs + 2 Killercoda labs; Wave 3 Daily Dojo packs (`3.1`, `3.2`); update `(Coming)` references in `cca`/`cgoa`/`cnpa`/`cnpe`. | All 14 English CKNE files (10 primary pages + 4 Part indexes) report `acceptance_recorded: true` in `/api/content/coverage` (`14/14`) → closes AC-03 for English. |
| **Parallel / Follow-on** | Coordinated with `#2280` & `#2291` | (a) Priority Reuse Audit Set (16 core reused modules: CKA `3.1`–`3.3`, `3.5`–`3.8`, `5.5`–`5.6`, CKS `1.1`, `1.3`, `4.5`, CCA `1.1`, ICA `1.2`–`1.4`) accepted under `#2280` + v1.35→v1.37 alignment + 12 withdrawn Daily Dojo packs rebuilt; (b) Ukrainian `src/content/docs/uk/k8s/ckne/` translation under `#2291` gated by `verify-ukrainian` and independent Ukrainian review. | Tracked under existing `#2280` and `#2291` batches; does not block Wave 1 AC-04 launch. |

---

## 6. Content-Upgrade Acceptance Contract, Risks & Designated Review Gate

### Per-Module Acceptance Checklist (AC-03)

Every new CKNE page in Waves 1–3 follows `docs/content-upgrade/execution-plan.md`, `evidence-and-acceptance.md`, and `source-receipt-procedure.md`:
1. **Citation seed & source receipt** (`docs/citation-seeds/k8s-ckne-*.json`) grounded in primary official docs (`kubernetes.io`, `cncf/curriculum`, `docs.cilium.io`, `istio.io`, `gateway-api.sigs.k8s.io`, `gateway-api-inference-extension.sigs.k8s.io`, `aigateway.envoyproxy.io`, `github.com/llm-d/llm-d-router`, `envoyproxy.io`, `coredns.io`, `cert-manager.io`, `prometheus.io`, `jaegertracing.io`, Linux man pages).
2. **Dynamic version pin** (`{{exam-version ckne}}`) verified by `scripts/quality/exam-version-marker.mjs`; zero volatile exam prices in learner-facing lessons.
3. **Runnable lab proof** (`scripts/labs/proofs/ckne-*.json`) passing `.github/workflows/lab-pilot.yml` on `kind v0.33.0` / `v1.37.0` (with explicit skip reasons only for verified host-kernel limits).
4. **Independent cross-family editorial + source acceptance review** recorded in `docs/content-upgrade/page-reviews.json` alongside deployed smoke evidence so `/api/content/coverage` reports `acceptance_recorded: true`.

### Explicit Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| **Gateway API Inference Extension / Envoy AI Gateway / `llm-d-router` version skew** (`InferencePool` stays in `gateway-api-inference-extension`, `HTTPRoute` → `InferencePool` resolution requires Envoy AI Gateway's extension server, and `InferenceObjective` `llm-d.ai/v1` + metrics-aware EPP live in `llm-d/llm-d-router`) | High | Medium | Pin a tested, compatible release triple of Envoy Gateway + Envoy AI Gateway (`InferencePool` add-on), `gateway-api-inference-extension` (`InferencePool`), and `llm-d/llm-d-router` (`llm-d.ai/v1` + EPP) in `module-2.1` citation seed + kind proof, gated by a canary verifying `HTTPRoute` resolves `InferencePool` before asserting the routing shift; teach durable architectural invariants alongside exact manifest versions. |
| **GitHub runner limits for multi-cluster (`2.3`), FRR BGP (`2.2`), or WireGuard kernel module (`3.1`)** | Medium | Medium | Run a bounded feasibility canary PR before authoring each Wave 2/3 lab; fall back to documented `"run": "skip"` with runner evidence only for kernel-blocked steps. |
| **Reused modules remain unaccepted / cite K8s 1.35** | High | Medium | Track the 16-module Priority Reuse Audit Set explicitly under `#2280`; add an explicit "Exam version note" callout on `k8s/ckne/index.md` reminding learners that CKNE runs `{{exam-version ckne}}` even when reading older companion tracks. |
| **Deadline slip past `2027-02-15` (AC-04)** | Low-Medium | High | Wave 1 scopes tightly to 4 pages (`index.md`, `0.1`, `1.1`, `1.2`) targeting `2027-01-31`, leaving a 15-day buffer before the Kubestronaut cutoff. |

### Designated Review Gate (Before AC-03 Authoring)

Per Issue `#4777` AC-02 ("designated review before writing") and P6 designated-approval rules:
- **Author family of this proposal:** `gemini` (`gemini-4-neon-high`).
- **Required designated council reviewers (excluding author family):** **`claude-opus-5-5`** and **`gpt-6.3-astra`** (routed by `claude-cto`).
- **Specific decisions requested in designated review:**
  1. Confirm **Option A** (1 Hub + 9 modules in 4 Parts, placed under `Core Kubernetes` in `astro.config.mjs`).
  2. Confirm **Wave 1 scope** (`index.md` + `0.1` + `1.1` + `1.2` + both `/k8s/` hubs) satisfies AC-04 before `2027-02-15`.
  3. Confirm **Dual-layer lab split** (8 `kind` proofs + 6 new Killercoda scenarios + 18 reused Killercoda scenarios, with local-only dual-`kind` documented for `2.3` and `3.3`).
  4. Confirm **Daily Dojo policy** (8 new `ckne-module-*` packs gated on acceptance; 12 withdrawn CKA/CKS networking packs rebuilt in-place under `#2280` with zero duplicate IDs).
