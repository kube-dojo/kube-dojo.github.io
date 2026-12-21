# CKNE Lab Feasibility: Modules 2.1 and 2.2

- **Issue:** [kube-dojo/kube-dojo.github.io#4777](https://github.com/kube-dojo/kube-dojo.github.io/issues/4777) (AC-02 condition: "run canaries for 2.1, 2.2, 2.3, 3.1 before writing them; a skipped block is not proof")
- **Date:** `2026-12-21` (UTC)
- **Design:** [`track-design-proposal.md`](./track-design-proposal.md) §2 items 4 and 5, §3 Layer 1, §6 risk table
- **Backend:** the committed lab harness `scripts/labs/lab_proof.py`, run by the **Lab proofs on kind** workflow on a GitHub-hosted `ubuntu-24.04` runner (image `ubuntu24 20261129.29.1`) with kind `v0.33.0`, kubectl `v1.37.3` and the runner's Helm `v3.22.1`
- **Kubernetes:** `1.37.0`, the CKNE exam pin, from the digest-pinned kind node image in `docs/pins/kubernetes.yaml`

## Result

All three canaries ran on the hosted runner with every block required and none skipped.

| Module | Backend | Result | Run | Versions | Must be taught as reasoning |
| --- | --- | --- | --- | --- | --- |
| 2.1 Optimizing LLM Traffic | One-node kind; Istio Gateway; `InferencePool`; llm-d-router Endpoint Picker (EPP); two `llm-d-inference-sim` Pods | **PASS** in both runs, 13 of 13 blocks, 0 skipped, 122 s and 133 s | [run 50903750710, shard 4](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50903750710/job/157130590042) at `85694b03c`; first run [50899643261, shard 4](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50899643261/job/157116523560) at `878c2e0de` | Gateway API `v1.7.0`, Inference Extension `v1.6.2`, llm-d-router `v1.1.0`, Istio `1.32.2`, simulator `v1.1.0` | Model quality, GPU KV-cache and prefill/decode behaviour, prefix-cache affinity, `InferenceObjective` priority under saturation, streaming (SSE) timeouts |
| 2.2, part A: BGP, `externalTrafficPolicy`, Cilium Egress Gateway | Two-node kind without kube-proxy; Cilium with kube-proxy replacement; FRR router container on kind's Docker network | **PASS** after one fix (see below), 10 of 10 blocks, 0 skipped, 89 s | [run 50903750710, shard 1](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50903750710/job/157130589439) at `85694b03c`; first run [50899643261, shard 1](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50899643261/job/157116523359) ran every step and failed one printed-text check | Cilium `1.20.6`, FRR `10.7.1` | Real fabric behaviour (ToR ECMP limits, BFD, graceful restart), L2 announcements, multi-gateway egress failover, cloud egress addresses |
| 2.2, part B: Istio egress gateway with `REGISTRY_ONLY` | One-node kind with its default CNI; Istio sidecar mode; external server container on kind's Docker network | **PASS** in both runs, 9 of 9 blocks, 0 skipped, 83 s and 81 s | [run 50903750710, shard 2](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50903750710/job/157130589791) at `85694b03c`; first run [50899643261, shard 2](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50899643261/job/157116522898) at `878c2e0de` | Istio `1.32.2` | TLS origination and HTTPS passthrough, ambient-mode egress, egress gateway HA |

The first run's only 2.2a failure was the canary's own check: it expected the agent setting `enable-ipv4-egress-gateway`, and Cilium 1.20.6 names it `enable-egress-gateway` (chart template `cilium-configmap.yaml` at `v1.20.6`). Every BGP, source-IP and egress step had already passed in that run.

## Recommendation

**Writing can start for both modules** with the lab shapes below. Each shape is the canary's, which ran end to end on the backend the module's proof will use; the module writer turns it into teaching text and a page proof.

### Module 2.1: one cluster, controlled load, observed routing

1. kind cluster on the pinned 1.37 image; install the Gateway API standard CRDs, the Inference Extension `v1-manifests.yaml` and the two llm-d-router CRDs (`InferenceObjective`, `InferenceModelRewrite`), each download checked by SHA-256.
2. Istio `base` and `istiod` from Helm with `pilot.env.ENABLE_GATEWAY_API_INFERENCE_EXTENSION=true`. Without that flag Istio ignores `InferencePool` backends.
3. Two simulator Pods (`--mode echo`, `POD_NAME` set so every response carries an `x-inference-pod` header naming the Pod that served it).
4. The `llm-d-router-gateway` chart with `provider.name=istio`, the EPP image pinned by tag and digest, and small resource requests. It creates the `InferencePool` (selector, `targetPorts`, `endpointPickerRef` with `failureMode: FailOpen`) and an Istio `DestinationRule` for the EPP's TLS.
5. A `Gateway` (annotated `networking.istio.io/service-type: ClusterIP`, since kind has no load balancer) and an `HTTPRoute` whose `backendRef` is the `InferencePool`. **Prove resolution first:** the route reports `Accepted=True` and `ResolvedRefs=True`, the pool reports both conditions for its parent Gateway, and Istio creates a headless shadow Service (`sim-pool-ip-<hash>`) for the pool.
6. The routing lesson: set one Pod busy through the simulator's `POST /admin/config` (`fake-metrics`: 40 waiting, 5 running, KV cache 0.95) and the other idle, read both `/metrics`, send 20 requests, then swap the load. In both runs, 20 of 20 went to the idle Pod each time and the traffic followed the swap, which shows the EPP scoring the queue and KV-cache metrics. With both idle, the 20 requests split 10 and 10 in both runs.
7. Failure mode: scale the EPP to zero. With `FailOpen` all 20 requests still returned 200, spread over both Pods without scoring.
8. `InferenceObjective` (`llm-d.ai/v1`, `priority`, `poolRefs`): the API server accepted it. Its effect needs saturation and flow control, which the canary did not exercise, so teach priority as reasoning.

The design names Envoy Gateway with Envoy AI Gateway as the Gateway. This canary used Istio instead, for three reasons: Istio is the Gateway that llm-d-router's own kind development environment uses (`scripts/kind-dev-env.sh` at `v1.1.0`), the chart has an Istio provider and no Envoy AI Gateway provider, and Module 2.2 already teaches Istio, so the learner installs one mesh product, not two. The Envoy AI Gateway path is **untested**. If the module must use it, it needs its own canary first. Teach the `InferencePool` and EPP contract as implementation-neutral: the Gateway sends each request to the EPP over ext_proc and routes it to the endpoint the EPP returns.

Since the design was approved, upstream moved the EPP, `InferenceObjective` and `InferenceModelRewrite` from the Gateway API Inference Extension to llm-d-router. Inference Extension `v1.6.0` removed those APIs and kept only `InferencePool`. The module should name that split and date it.

### Module 2.2: two clusters, one per part

Use **two disposable clusters**, as the canaries did. The canaries did not test Istio sidecars on a Cilium kube-proxy-replacement cluster, which needs extra Cilium settings. Running the parts separately keeps each failure local.

**Part A (Cilium):**

1. kind with `disableDefaultCNI: true` and `kubeProxyMode: "none"`, two nodes; Cilium `1.20.6` from Helm with `kubeProxyReplacement=true`, `k8sServiceHost` set to the control-plane container, `bgpControlPlane.enabled=true`, `egressGateway.enabled=true` and `bpf.masquerade=true`. The egress gateway needs the last two settings and kube-proxy replacement.
2. FRR `10.7.1` in a privileged container on kind's network with `bgpd=yes`, `bgp listen range <kind subnet> peer-group CILIUM` (dynamic neighbours, so the router needs no node addresses), `no bgp ebgp-requires-policy` and `maximum-paths 8`. Mount a `vtysh.conf` too: without it every `vtysh` call warns about the missing file. The router has to be privileged so it can install learned routes in its kernel table, and that is what lets a client in its network namespace reach the Service.
3. `CiliumBGPClusterConfig` (local AS 65001, peer AS 65000), `CiliumBGPPeerConfig` (IPv4 unicast, advertisement selector), `CiliumBGPAdvertisement` (`Service`, `LoadBalancerIP`) and a `CiliumLoadBalancerIPPool`. Use a `start`/`stop` range: with `cidr: 10.250.0.0/28` the first run assigned the network address `10.250.0.0` to the Service. Both nodes reached `Established` within seconds, and FRR held the `/32` with two multipath next hops and installed an ECMP kernel route.
4. Source IP with a backend on the worker only, under `externalTrafficPolicy: Cluster`. Through the control-plane NodePort, the backend saw the control-plane node's Cilium internal address (`cilium_host`, the node's `CiliumInternalIP`), not the client: `10.244.0.228` in the first run and `10.244.0.138` in the second, each equal to that run's `CiliumInternalIP`. Through the LoadBalancer IP, all six requests in a run took the same path, but the two runs differed: in the first, all six reached the worker and kept the client address; in the second, all six entered at the control plane and showed its `cilium_host` address. After the switch to `Local`, FRR withdrew the control-plane path and kept one next hop (the worker), every request kept the client address, and the control-plane NodePort refused the connection (`curl` exit 7). **Teach the Cluster-policy SNAT through the cross-node NodePort hop**, not through the LoadBalancer IP, where ECMP decides whether it shows.
5. Egress Gateway: an external agnhost container on kind's network echoes the source address. Before the policy it saw the worker's address. After a `CiliumEgressGatewayPolicy` (Pod selector, destination `/32`, gateway node selector = control plane, no `egressIP`, so the default-route interface's address applies), five of five requests showed the control-plane address. `cilium-dbg bpf egress list` shows the entry.

`cilium-dbg bgp peers` still works in 1.20.6 but prints a deprecation notice that points to `cilium-dbg shell -- bgp/peers`. The upstream operations guide uses the separate `cilium` CLI (`cilium bgp peers`), which the canary did not install. The `CiliumBGPNodeConfig` status and the FRR side (`vtysh -c "show bgp ipv4 unicast summary"`, `show ip bgp <ip>/32`, `ip route show <ip>`) give the same evidence without an extra download.

**Part B (Istio):** one-node kind with its default CNI; Istio `base`, `istiod` (`meshConfig.outboundTrafficPolicy.mode=REGISTRY_ONLY`, `meshConfig.accessLogFile=/dev/stdout`) and the `gateway` chart as `istio-egressgateway` (`service.type=ClusterIP`, `autoscaling.enabled=false` so that scaling it to zero sticks). The external host is an agnhost container on kind's network, reached as `external.lab` with `curl --resolve`, so the lab needs no Internet destination. The run showed five states a learner can predict and then check:

| State | Client result | Sidecar access log |
| --- | --- | --- |
| No `ServiceEntry` | connection reset, `curl` exit 56, HTTP `000` | `BlackHoleCluster` |
| `ServiceEntry` for `external.lab` (`MESH_EXTERNAL`, `STATIC`, endpoint = the container address) | HTTP `200` | `outbound\|8080\|\|external.lab` |
| Same, host `other.lab` | HTTP `502` | `block_all` |
| `Gateway` + `DestinationRule` (subset) + `VirtualService` (mesh → gateway, gateway → `external.lab`) | HTTP `200`; the gateway log shows the request arriving over HTTP/2 from the client Pod | gateway: `outbound\|8080\|\|external.lab` |
| Egress gateway scaled to zero | HTTP `503` | n/a |

The `000` versus `502` difference is worth teaching: with no listener for the port, the sidecar resets the connection; once a registered host creates an HTTP listener on that port, unregistered hosts get Envoy's `502` from the `block_all` route.

## Canary disposition: kept until the module pages replace them

The canaries stay in `scripts/labs/proofs/` as `ckne-canary-2.1-llm-routing`, `ckne-canary-2.2a-cilium-bgp-egress` and `ckne-canary-2.2b-istio-egress` (page and proof each). `docs/labs/README.md` sets no rule for canaries. This report recommends keeping them, because:

- the module writers get a proven, digest-pinned starting point to adapt, not a description of one;
- the **Lab proofs on kind** workflow reruns them whenever lab files change, so upstream drift (a moved chart repository, a renamed setting) shows up before the module proof hits it;
- they cost about five minutes of runner time per run, spread over three shards.

**Removal trigger:** the pull request that adds Module 2.1's page proof deletes `ckne-canary-2.1-*`, and the one that adds Module 2.2's proof deletes both `ckne-canary-2.2*` files, as the Module 1.1 trial page was replaced in its lesson's pull request. If upstream drift breaks a canary before then, fix or delete it in its own pull request; it is not a required check.

## Pinned versions (snapshot as of 2026-12-21; verify before reuse)

Each version was checked against the upstream release page, Helm index or registry on 2026-12-21. Downloads are checked by SHA-256 inside the canaries; images are pinned by digest.

| Component | Version | Pin |
| --- | --- | --- |
| kind node image | `v1.37.0` | `sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5` |
| Gateway API CRDs (`standard-install.yaml`) | `v1.7.0` (the version Istio 1.32.2 builds against) | file `sha256:4e2602c4cbe1afbc394d86f4ac6522e1a5263b01133bba1e40a6d1a549e753a1` |
| Gateway API Inference Extension (`v1-manifests.yaml`) | `v1.6.2` (the version llm-d-router `v1.1.0` uses) | file `sha256:f410dfca474608c02903087b47f1ac081706dfb6dfe7f83d00a7cc7e00c4ad0d` |
| llm-d-router CRDs `InferenceObjective`, `InferenceModelRewrite` | `v1.1.0` | files `sha256:ff12ac55b79a8db719be4da2082b02cbf9b35e482cf20c040c9304f766beeaf4`, `sha256:62a07fff40e10e919c245d895457a9c15be22947b45f06815552ae8fffaab405` |
| llm-d-router-gateway chart (`oci://ghcr.io/llm-d/charts`) | `v1.1.0` | `sha256:d9d95c9c41c8cc507dfd5f35d6cf969ea64f210f0e494503081de67f3a8e8ec6` |
| Endpoint Picker image `ghcr.io/llm-d/llm-d-router-endpoint-picker` | `v1.1.0` | `sha256:66cac0fba6de24a582e3cc8b1bd5d4b803da8dbfcb78aec08fb1192faff60940` |
| `ghcr.io/llm-d/llm-d-inference-sim` | `v1.1.0` (latest GitHub release; registry also has a `v1.2.0` tag with no release) | `sha256:d7d53cae99338eee030d79dd511ad1874916e0700d14b9860c39c7dfe7c7f617` |
| Istio charts `base`, `istiod`, `gateway` (`https://blob.istio.io/istio-release/charts`) | `1.32.2` | index digests `0f03833c6bc321914a79f65a252f55c73b8e7ed8989d785bed863f9634a14a90`, `a9dac4cecc539a40783b896ddca99f91de4293215a18ecab29aa09c64381c3c5`, `8106b253bd19d5d247f84801fc04a32602a453aad234e50951955fcf0cdb4c88` |
| Istio images `istio/pilot`, `istio/proxyv2` | `1.32.2` | `sha256:4e01f68ed6978eb34384c30799a748f6b27f69201cb66e949e1dfef4486bcd9d`, `sha256:70a3c7ecfb675488d3466bcca2e0ed9594aafc46b487ac76e209f37ca3214024` |
| Cilium chart (`https://helm.cilium.io/`) | `1.20.6` | index digest `f7039072dc5b78e038aa6327deb37f6e74f9a0a659b9a2113e9616aab750d46a`; the chart pins its images by digest |
| `quay.io/frrouting/frr` | `10.7.1` | `sha256:e995beaa50fdc9edb35eadcfefa29b7f062cc06f2b812613789b68fa541554d2` |
| `registry.k8s.io/e2e-test-images/agnhost` | `2.61` | `sha256:101f3357d1ad890c3090e78ea6c6a47dc5137cbe19836796e13d5dcb2b84d2e6` |
| `curlimages/curl` | `8.24.0` | `sha256:7e4453d5b75226300a567e6b7b865d8c0da503d1550bbf5cd57849d69c8d9d4c` |

Each canary's "Record what ran" block prints the image and image ID of every running container, so the job log records what actually ran; 2.1 also records the Endpoint Picker's image ID before it scales the picker to zero.

Istio's older chart repository host (`istio-release.storage.googleapis.com`) answered HTTP 403 on 2026-12-21; the Istio Helm install guide now names `https://blob.istio.io/istio-release/charts`, which the canaries use.

## Time and runner budget

Harness run times in the second run: 2.1 133 s, 2.2a 89 s, 2.2b 81 s. The proofs run in shards 4, 1 and 2, whose jobs took 1177 s, 557 s and 701 s from job start, all proofs of each shard included, against the workflow's 30-minute step limit for the proofs. These times include the image pulls on a hosted runner with a fast connection; a learner's first run on a laptop takes longer, by however long the pulls take there.
