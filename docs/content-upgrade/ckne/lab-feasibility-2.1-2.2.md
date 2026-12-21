# CKNE Lab Feasibility: Modules 2.1 and 2.2

- **Issue:** [kube-dojo/kube-dojo.github.io#4777](https://github.com/kube-dojo/kube-dojo.github.io/issues/4777) (AC-02 condition: "run canaries for 2.1, 2.2, 2.3, 3.1 before writing them; a skipped block is not proof")
- **Date:** `2026-12-21` (UTC)
- **Design:** [`track-design-proposal.md`](./track-design-proposal.md) §2 items 4 and 5, §3 Layer 1, §6 risk table
- **Backend:** the committed lab harness `scripts/labs/lab_proof.py`, run by the **Lab proofs on kind** workflow on a GitHub-hosted runner (`ubuntu24 20261129.29.1`, Linux amd64) with kind `v0.33.0`, kubectl `v1.37.3` and the runner's Helm `v3.22.1`
- **Kubernetes:** `1.37.0`, the CKNE exam pin, from the digest-pinned kind node image in `docs/pins/kubernetes.yaml`

## Result

All four canaries passed on the hosted runner at one commit, with every block required and none skipped.

| Module | Canary and backend | Result | Run | Versions | Must be taught as reasoning |
| --- | --- | --- | --- | --- | --- |
| 2.1 Optimizing LLM Traffic, **approved design stack** | 2.1b: two-node kind; Envoy Gateway with the Envoy AI Gateway `InferencePool` add-on; `InferencePool`; llm-d-router Endpoint Picker (EPP); two `llm-d-inference-sim` Pods | **PASS**, 12 of 12 blocks, 0 skipped, 147 s | [job 157172327657](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50915965902/job/157172327657) | Envoy Gateway `v1.10.0`, Envoy AI Gateway (Agent Router) `v1.3.0`, Inference Extension `v1.6.2`, llm-d-router `v1.1.0`, simulator `v1.1.0` | Model quality, GPU KV-cache and prefill/decode behaviour, prefix-cache affinity, which single metric moved the pick, `InferenceObjective` priority under saturation, streaming (SSE) timeouts |
| 2.1, tested alternative | 2.1: one-node kind; Istio as the Gateway; same pool, EPP and simulators | **PASS**, 13 of 13 blocks, 0 skipped, 121 s | [job 157172327317](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50915965902/job/157172327317) | Gateway API `v1.7.0`, Istio `1.32.2`, the same pool, EPP and simulator versions | As above |
| 2.2, part A: BGP, `externalTrafficPolicy`, Cilium Egress Gateway | 2.2a: two-node kind without kube-proxy; Cilium with kube-proxy replacement in VXLAN tunnel mode; FRR router container on kind's Docker network | **PASS**, 10 of 10 blocks, 0 skipped, 100 s | [job 157172327785](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50915965902/job/157172327785) | Cilium `1.20.6`, FRR `10.7.1` | Real fabric behaviour (ToR ECMP limits, BFD, graceful restart), L2 announcements, multi-gateway egress failover, cloud egress addresses |
| 2.2, part B: Istio egress gateway with `REGISTRY_ONLY` | 2.2b: one-node kind with its default CNI (kindnet); Istio sidecar mode; external server container on kind's Docker network | **PASS**, 10 of 10 blocks, 0 skipped, 95 s | [job 157172327852](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50915965902/job/157172327852) | Istio `1.32.2` | TLS origination and HTTPS passthrough, ambient-mode egress, egress gateway HA |

All four jobs belong to run [50915965902](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50915965902), whose run record names the tested checkout and PR head `c20e4d17e13403fde586f6156c2ef99d531e86df`.

## Where the canaries are

The canary pages and proofs are not on `main`. This pull request removed them from its final head after the run, so that they add no lab CI time and set no convention for proof pages outside the site. They stay at the tested commit `c20e4d17e13403fde586f6156c2ef99d531e86df`, which remains reachable through the pull request's ref `refs/pull/4803/head`:

| Canary | Page (the runnable blocks) | Proof (expectations and checks) | Page SHA-256 at the tested commit |
| --- | --- | --- | --- |
| 2.1b Envoy AI Gateway | [`scripts/labs/proofs/ckne-canary-2.1b-envoy-ai-gateway.md`](https://github.com/kube-dojo/kube-dojo.github.io/blob/c20e4d17e13403fde586f6156c2ef99d531e86df/scripts/labs/proofs/ckne-canary-2.1b-envoy-ai-gateway.md) | [`ckne-canary-2.1b-envoy-ai-gateway.json`](https://github.com/kube-dojo/kube-dojo.github.io/blob/c20e4d17e13403fde586f6156c2ef99d531e86df/scripts/labs/proofs/ckne-canary-2.1b-envoy-ai-gateway.json) | `5e0fe273d1be3436cde583f9a9a9a2267bea367af1b0ab08ec3f2d87d2f0a80e` |
| 2.1 Istio | [`scripts/labs/proofs/ckne-canary-2.1-llm-routing.md`](https://github.com/kube-dojo/kube-dojo.github.io/blob/c20e4d17e13403fde586f6156c2ef99d531e86df/scripts/labs/proofs/ckne-canary-2.1-llm-routing.md) | [`ckne-canary-2.1-llm-routing.json`](https://github.com/kube-dojo/kube-dojo.github.io/blob/c20e4d17e13403fde586f6156c2ef99d531e86df/scripts/labs/proofs/ckne-canary-2.1-llm-routing.json) | `f4b45d1ecbe5b827a49cd3d8fbdad3053c763a0f2a017e339e2c2365381a4006` |
| 2.2a Cilium | [`scripts/labs/proofs/ckne-canary-2.2a-cilium-bgp-egress.md`](https://github.com/kube-dojo/kube-dojo.github.io/blob/c20e4d17e13403fde586f6156c2ef99d531e86df/scripts/labs/proofs/ckne-canary-2.2a-cilium-bgp-egress.md) | [`ckne-canary-2.2a-cilium-bgp-egress.json`](https://github.com/kube-dojo/kube-dojo.github.io/blob/c20e4d17e13403fde586f6156c2ef99d531e86df/scripts/labs/proofs/ckne-canary-2.2a-cilium-bgp-egress.json) | `c1e46bd9bca98c22406449bc0d4a73c9cb529bd07dee4d6974b987cf27a0c05b` |
| 2.2b Istio egress | [`scripts/labs/proofs/ckne-canary-2.2b-istio-egress.md`](https://github.com/kube-dojo/kube-dojo.github.io/blob/c20e4d17e13403fde586f6156c2ef99d531e86df/scripts/labs/proofs/ckne-canary-2.2b-istio-egress.md) | [`ckne-canary-2.2b-istio-egress.json`](https://github.com/kube-dojo/kube-dojo.github.io/blob/c20e4d17e13403fde586f6156c2ef99d531e86df/scripts/labs/proofs/ckne-canary-2.2b-istio-egress.json) | `ecf95398183c9d5970264fb9f91d596cdd971a6185687ab26dd42a6df38463b7` |

**Module 2.1 and 2.2 writers: copy the lab blocks from that commit**, then write the module's own page proof (`docs/labs/README.md`, "Prove a lab"). In a checkout:

```bash
git fetch origin refs/pull/4803/head
git show c20e4d17e13403fde586f6156c2ef99d531e86df:scripts/labs/proofs/ckne-canary-2.1b-envoy-ai-gateway.md
```

Earlier runs of the same pull request found and fixed the problems this report describes: [50899643261](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50899643261) (2.2a checked an old Cilium setting name), [50903750710](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50903750710) (all three first canaries passed) and [50911621005](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50911621005) (2.1b stopped on Envoy Gateway's missing `InferencePool` permission; 2.2b read an access log before it was flushed).

## Recommendation

**Writing can start for both modules.** Module 2.1 uses the approved design stack, which 2.1b proved. Module 2.2 uses two clusters, one per part. Each shape below is a canary's shape, which ran end to end on the backend the module's proof will use.

### Module 2.1: one cluster, controlled load, observed routing

1. Two-node kind on the pinned 1.37 image. Install the Inference Extension `v1-manifests.yaml` (the `InferencePool` CRD) and the two llm-d-router CRDs (`InferenceObjective`, `InferenceModelRewrite`); check each download by SHA-256. Install the Envoy Gateway and Gateway API CRDs from `gateway-crds-helm` (Gateway API bundle `v1.6.1`, experimental channel, the one Envoy AI Gateway `v1.3.0` builds against).
2. Envoy Gateway `v1.10.0` (`gateway-helm`) with two values files from Envoy AI Gateway `v1.3.0`: `manifests/envoy-gateway-values.yaml` (extension manager pointed at the AI Gateway controller) and `examples/inference-pool/envoy-gateway-values-addon.yaml` (`InferencePool` as an extension backend resource, Envoy deployed in the Gateway's namespace). Then `ai-gateway-crds-helm` and `ai-gateway-helm` `v1.3.0`. **Order matters:** with the add-on, Envoy Gateway watches `InferencePool`s and does not become ready until its service account may list them. The `ai-gateway-helm` chart grants that permission, so waiting on Envoy Gateway before installing it timed out in run 50911621005 (`inferencepools ... is forbidden`). Teach that permission as a step; `kubectl auth can-i watch inferencepools.inference.networking.k8s.io --all-namespaces --as=system:serviceaccount:envoy-gateway-system:envoy-gateway` turns from `no` to `yes` once the chart is installed.
3. Two simulator Pods (`--mode echo`, `POD_NAME` set so every response carries an `x-inference-pod` header naming the Pod that served it).
4. The `llm-d-router-gateway` chart `v1.1.0` with `provider.name=none` (its providers are `gke`, `istio` and `none`; see `config/charts/llm-d-router-gateway/values.yaml` at `v1.1.0`), the EPP image pinned by tag and digest, and small resource requests: the chart's default EPP request is 8 CPUs and 8 GiB. It creates the `InferencePool` (selector, `targetPorts`, `endpointPickerRef` with `failureMode: FailOpen`).
5. An `EnvoyProxy` that sets the Envoy Service to `ClusterIP` (kind has no load balancer), a `GatewayClass` that references it, a `Gateway` and an `HTTPRoute` whose `backendRef` is the `InferencePool`. **Prove resolution first:** the route reports `Accepted=True` and `ResolvedRefs=True`, and the pool reports `Accepted=True` and `ResolvedRefs=True` for its parent Gateway.
6. The routing lesson: through the simulator's `POST /admin/config`, report one Pod as busy (`fake-metrics`: 40 waiting, 5 running, KV cache 0.95) and the other as idle, read both `/metrics`, send 20 requests, then swap the load. In every run of both 2.1 canaries, 20 of 20 requests went to the Pod reporting low load, and the traffic followed the swap: the EPP steered all traffic away from the Pod reporting high queue depth and KV-cache use. The canary changes three metrics at once and does not log the EPP's decision, so it does not show which signal or which scorer or filter decided. Teach the scoring signals as reasoning, or extend the lab to change one metric at a time. With both Pods idle the 20 requests split 10 and 10 in every run, but a 10/10 split also appears without the EPP (Istio below), so the idle baseline is not evidence of EPP routing; the busy/idle contrast is.
7. Failure mode, which depends on the implementation: with the EPP scaled to zero and the pool set to `FailOpen`, Envoy AI Gateway answered **500 to all 20 requests**, while Istio served all 20 with `200`. Teach that `failureMode` is a request to the Gateway implementation and has to be checked on the one in use. The canary records the behaviour and does not explain it.
8. `InferenceObjective` (`llm-d.ai/v1`, `priority`, `poolRefs`): the Istio canary showed the API server accepting one. Its effect needs saturation and flow control, which no canary exercised, so teach priority as reasoning.

**Volatile facts to date in the module (as of 2026-12-21):**

- Envoy AI Gateway is now published as **Agent Router**. The GitHub repository `envoyproxy/ai-gateway` redirects to `theagentrouter/agent-router`, and the `v1.3.0` release notes say "Agent Router v1.3.0". The Helm charts are still `oci://docker.io/envoyproxy/ai-gateway-crds-helm` and `ai-gateway-helm`, and the controller image is `docker.io/envoyproxy/ai-gateway-controller`. The design's name for it predates the rename.
- Inference Extension `v1.6.0` moved the EPP, `InferenceObjective` and `InferenceModelRewrite` to llm-d-router and kept only `InferencePool`, so `InferenceObjective` is now `llm-d.ai/v1`.

**Istio, the tested alternative.** The 2.1 canary ran the same pool, EPP and simulators with Istio `1.32.2` as the Gateway (`pilot.env.ENABLE_GATEWAY_API_INFERENCE_EXTENSION=true`; the chart's `provider.name=istio` adds a `DestinationRule` with `tls: SIMPLE` for the EPP, recorded as `DestinationRule sim-pool-epp host=sim-pool-epp.llm.svc.cluster.local tls=SIMPLE`; Istio creates a headless shadow Service for the pool). It is the Gateway in llm-d-router's own kind development environment (`scripts/kind-dev-env.sh` at `v1.1.0`), and Module 2.2 already installs Istio. It ran on one node, not the design's two. Switching Module 2.1 to it is a design change and needs designated approval. The canary shows only that the alternative works. It also shows that `HTTPRoute`-to-`InferencePool` resolution does not need the Envoy AI Gateway extension server in general, as the design's risk row puts it: it needs it on Envoy Gateway.

### Module 2.2: two clusters, one per part

Use **two disposable clusters**, as the canaries did. The canaries did not test Istio sidecars on a Cilium kube-proxy-replacement cluster, which needs extra Cilium settings. Separate clusters keep each failure local.

**Part A (Cilium):**

1. kind with `disableDefaultCNI: true` and `kubeProxyMode: "none"`, two nodes. Cilium `1.20.6` from Helm with `kubeProxyReplacement=true`, `k8sServiceHost` set to the control-plane container, `bgpControlPlane.enabled=true`, `egressGateway.enabled=true` and `bpf.masquerade=true`. The egress gateway needs the last two and kube-proxy replacement. The agent setting is named `enable-egress-gateway` in 1.20.6. Cilium ran in its default VXLAN tunnel mode (`Routing: Network: Tunnel [vxlan]`).
2. FRR `10.7.1` in a container on kind's network with `--cap-add NET_ADMIN --cap-add NET_RAW --cap-add SYS_ADMIN` (not `--privileged`; the proof checks that the container is not privileged). Configure `bgpd=yes`, `bgp listen range <kind subnet> peer-group CILIUM` (dynamic neighbours, so the router needs no node addresses), `no bgp ebgp-requires-policy` and `maximum-paths 8`, and mount a `vtysh.conf` (`service integrated-vtysh-config`). Without it, every `vtysh` call prints a missing-file warning, which FRR words as a `frr.conf` processing failure. With those capabilities FRR installed the learned routes in its kernel table, so a client in its network namespace reached the Service.
3. `CiliumBGPClusterConfig` (local AS 65001, peer AS 65000), `CiliumBGPPeerConfig` (IPv4 unicast, advertisement selector), `CiliumBGPAdvertisement` (`Service`, `LoadBalancerIP`) and a `CiliumLoadBalancerIPPool`. Use a `start`/`stop` range: with `cidr: 10.250.0.0/28`, run 50899643261 assigned the network address `10.250.0.0` to the Service. Both nodes reached `Established` within seconds, and FRR held the `/32` with two multipath next hops and installed an ECMP kernel route.
4. Source IP with one backend on the worker, under `externalTrafficPolicy: Cluster`. Through the control-plane NodePort, the backend saw the control-plane node's Cilium internal address (`cilium_host`), not the client. In each of the three runs that checked it, that address equalled the node's `CiliumInternalIP`. This is a Cilium VXLAN-mode observation. Other datapaths (kube-proxy, or Cilium native routing) typically show a node address. The durable exam point is only that `Cluster` can lose the client address when a hop crosses nodes, and `Local` keeps it. Through the LoadBalancer IP, all six requests in a run took the same path, but runs differed: in three runs all six reached the worker and kept the client address; in run 50903750710 all six entered at the control plane and showed its `cilium_host` address. **Teach the SNAT through the cross-node NodePort hop**, not through the LoadBalancer IP, where ECMP decides whether it shows.
5. After the switch to `Local`, FRR withdrew the control-plane path and kept one next hop (the worker), every request kept the client address, and the control-plane NodePort refused the connection (`curl` exit 7).
6. Egress Gateway: an external agnhost container on kind's network echoes the source address. Before the policy it saw the worker's address. After a `CiliumEgressGatewayPolicy` (Pod selector, destination `/32`, gateway node selector = control plane, no `egressIP`, so the default-route interface's address applies), five of five requests showed the control-plane address, and `cilium-dbg bpf egress list` showed the entry.

`cilium-dbg bgp peers` still works in 1.20.6 but prints a deprecation notice pointing to the `shell bgp/peers` subcommand. The upstream operations guide uses the separate `cilium` CLI (`cilium bgp peers`), which the canary did not install. The FRR side (`vtysh -c "show bgp ipv4 unicast summary"`, `show ip bgp <ip>/32`, `ip route show <ip>`) gives the same evidence without an extra download.

**Part B (Istio):** one-node kind with its default CNI. Istio `base`, `istiod` (`meshConfig.outboundTrafficPolicy.mode=REGISTRY_ONLY`, `meshConfig.accessLogFile=/dev/stdout`) and the `gateway` chart installed as `istio-egressgateway` (`service.type=ClusterIP`, and `autoscaling.enabled=false` so that scaling it to zero sticks). The external host is an agnhost container on kind's network, reached as `external.lab` with `curl --resolve`, so the lab needs no Internet destination. A learner can predict and then check each state:

| State | Client result | Access log |
| --- | --- | --- |
| No `ServiceEntry` | HTTP `000`; `kubectl exec` reports `command terminated with exit code 56` (curl: failure receiving data) | client sidecar: `UH` to `BlackHoleCluster` |
| `ServiceEntry` for `external.lab` (`MESH_EXTERNAL`, `STATIC`, endpoint = the container address) | HTTP `200` | client sidecar: `outbound\|8080\|\|external.lab` |
| Same, host `other.lab` | HTTP `502` | client sidecar: `block_all` |
| `Gateway` + `DestinationRule` (subset) + `VirtualService` (mesh → gateway, gateway → `external.lab`) | HTTP `200` | client sidecar: `outbound\|80\|external-lab\|istio-egressgateway.istio-system.svc.cluster.local`; gateway: the request arriving over HTTP/2, then `outbound\|8080\|\|external.lab` |
| Egress gateway scaled to zero | HTTP `503` | n/a |
| A Pod without a sidecar (`sidecar.istio.io/inject=false`), direct to the host | HTTP `200`: it bypasses `REGISTRY_ONLY` and the gateway | n/a |
| Same Pod after a NetworkPolicy that allows the namespace egress only to `istio-system` and DNS | HTTP `000`, `curl` exit 28 (timeout); the sidecar Pod still gets `200` through the egress gateway | n/a |

Teach three points from this. First, the `000` and `502` differ: with no listener for the port, the sidecar drops the connection; once a registered host creates an HTTP listener on that port, an unregistered host gets Envoy's `502` from the `block_all` route. Second, Envoy writes access logs with a short delay: read them a few seconds after the request, as the canary does. Third, **`REGISTRY_ONLY` and an egress gateway do not enforce egress on their own**. They govern only traffic that passes through a sidecar. Enforcement needs a NetworkPolicy, or a firewall outside the cluster, that blocks the direct path. kind's default CNI (kindnet) enforced the NetworkPolicy in both runs that tested it.

### What the canaries did not test

- **Platforms.** All runs were on Linux amd64. Every pinned image publishes linux/arm64 too (checked in the registries: EPP, simulator, FRR, agnhost, curl, Istio pilot and proxy, kind node), but none ran on arm64 or on Docker Desktop. Cilium kube-proxy replacement on Docker Desktop's kernel is untested. The blocks use GNU `sed -i` (2.2a; on macOS use `sed -i ''`), `sha256sum` (macOS: `shasum -a 256`, or GNU coreutils) and the host's `jq` (2.2a).
- **2.1:** the separate contributions of queue depth, KV-cache use and running requests to the pick; prefix-cache affinity; `InferenceObjective` priority; streaming responses.
- **2.2:** Istio sidecars on the Cilium cluster; L2 announcements; MetalLB (the design reuses an existing module); egress TLS origination.

## Pinned versions (snapshot as of 2026-12-21; verify before reuse)

Each version was checked against the upstream release page, Helm index or registry on 2026-12-21. The canaries check downloads by SHA-256 and pin images by digest. Each canary's "Record what ran" block prints the image ID of every running container; 2.1 and 2.1b also record the EPP's, before they scale the EPP to zero.

| Component | Version | Pin |
| --- | --- | --- |
| kind node image | `v1.37.0` | `sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5` |
| Gateway API Inference Extension (`v1-manifests.yaml`) | `v1.6.2` (the version llm-d-router `v1.1.0` and Envoy AI Gateway `v1.3.0` use) | file `sha256:f410dfca474608c02903087b47f1ac081706dfb6dfe7f83d00a7cc7e00c4ad0d` |
| llm-d-router CRDs `InferenceObjective`, `InferenceModelRewrite` | `v1.1.0` | files `sha256:ff12ac55b79a8db719be4da2082b02cbf9b35e482cf20c040c9304f766beeaf4`, `sha256:62a07fff40e10e919c245d895457a9c15be22947b45f06815552ae8fffaab405` |
| llm-d-router-gateway chart (`oci://ghcr.io/llm-d/charts`) | `v1.1.0` | `sha256:d9d95c9c41c8cc507dfd5f35d6cf969ea64f210f0e494503081de67f3a8e8ec6` |
| EPP image `ghcr.io/llm-d/llm-d-router-endpoint-picker` | `v1.1.0` | `sha256:66cac0fba6de24a582e3cc8b1bd5d4b803da8dbfcb78aec08fb1192faff60940` |
| `ghcr.io/llm-d/llm-d-inference-sim` | `v1.1.0` (latest GitHub release; the registry also has a `v1.2.0` tag with no release) | `sha256:d7d53cae99338eee030d79dd511ad1874916e0700d14b9860c39c7dfe7c7f617` |
| Envoy Gateway charts `gateway-crds-helm`, `gateway-helm` (`oci://docker.io/envoyproxy`) | `v1.10.0` (the version Envoy AI Gateway `v1.3.0` names) | `sha256:475c39aad3a05e3974a29fb80cfefe882b743e45e2ec0f751790ff0cb83bfa5d`, `sha256:dcb82a14c04b426615a71d97222c7edf9f5ff58b800d241e71ac5784ae6dc7b7` |
| Envoy AI Gateway charts `ai-gateway-crds-helm`, `ai-gateway-helm` (`oci://docker.io/envoyproxy`) | `v1.3.0` | `sha256:03a81d91fc93a2b47b03779f71b7e2b2180dccfdf6561d2fbccafc598125aa80`, `sha256:a78d01521215b0a3fe9fe2ab3eaa35991e6b571fe00969765a0abce3ca3b9dde` |
| Envoy AI Gateway values files at tag `v1.3.0` (`envoy-gateway-values.yaml`, `envoy-gateway-values-addon.yaml`) | `v1.3.0` | files `sha256:b2bf492487a21277ba38da8303337dff0cda59e647a53ff0a6ec16eb5a490a36`, `sha256:612a69cc07a604133350800b432632d077714f89cadf2a9127fb6c7ac28ecc8a` |
| Gateway API CRDs for the Istio canary (`standard-install.yaml`) | `v1.7.0` (the version Istio 1.32.2 builds against) | file `sha256:4e2602c4cbe1afbc394d86f4ac6522e1a5263b01133bba1e40a6d1a549e753a1` |
| Istio charts `base`, `istiod`, `gateway` (`https://blob.istio.io/istio-release/charts`) | `1.32.2` | index digests `0f03833c6bc321914a79f65a252f55c73b8e7ed8989d785bed863f9634a14a90`, `a9dac4cecc539a40783b896ddca99f91de4293215a18ecab29aa09c64381c3c5`, `8106b253bd19d5d247f84801fc04a32602a453aad234e50951955fcf0cdb4c88` |
| Istio images `istio/pilot`, `istio/proxyv2` | `1.32.2` | `sha256:4e01f68ed6978eb34384c30799a748f6b27f69201cb66e949e1dfef4486bcd9d`, `sha256:70a3c7ecfb675488d3466bcca2e0ed9594aafc46b487ac76e209f37ca3214024` |
| Cilium chart (`https://helm.cilium.io/`) | `1.20.6` | index digest `f7039072dc5b78e038aa6327deb37f6e74f9a0a659b9a2113e9616aab750d46a`; the chart pins its images by digest |
| `quay.io/frrouting/frr` | `10.7.1` | `sha256:e995beaa50fdc9edb35eadcfefa29b7f062cc06f2b812613789b68fa541554d2` |
| `registry.k8s.io/e2e-test-images/agnhost` | `2.61` | `sha256:101f3357d1ad890c3090e78ea6c6a47dc5137cbe19836796e13d5dcb2b84d2e6` |
| `curlimages/curl` | `8.24.0` | `sha256:7e4453d5b75226300a567e6b7b865d8c0da503d1550bbf5cd57849d69c8d9d4c` |

Istio's older chart host (`istio-release.storage.googleapis.com`) answered HTTP 403 on 2026-12-21. The Istio Helm install guide now names `https://blob.istio.io/istio-release/charts`, which the canaries used.

## Time

Harness run times at the tested commit: 2.1b 147 s, 2.1 121 s, 2.2a 100 s, 2.2b 95 s. Each ran in its own shard, and the shard jobs took 674 s, 857 s, 775 s and 739 s from job start with all their other proofs, against the workflow's 30-minute limit for the proof step. These times include image pulls on a hosted runner. A learner's first run on a laptop also has to pull the images first.
