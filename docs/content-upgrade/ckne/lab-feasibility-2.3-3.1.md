# CKNE Lab Feasibility: Modules 2.3 and 3.1

- **Issue:** [kube-dojo/kube-dojo.github.io#4777](https://github.com/kube-dojo/kube-dojo.github.io/issues/4777), design decision (AC-02): "run canaries for 2.1, 2.2, 2.3, 3.1 before writing them; a skipped block is not proof"
- **Date:** 2026-12-21 (UTC)
- **Author:** claude-opus-5-5 (dispatch task `kd-opus2-ckne-canb`), pull request [#4804](https://github.com/kube-dojo/kube-dojo.github.io/pull/4804)
- **Design inputs:** [`track-design-proposal.md`](./track-design-proposal.md) §2 items 6 and 7, §3 Layer 1; `docs/pins/kubernetes.yaml` (exam pin 1.37, kind node image); `docs/labs/README.md`
- **Answer:** both intended labs run on the committed lab-proof backend with every block executed. Writing can start for both modules with the lab shapes below.

## Results

Each canary ran on the committed lab-proof backend: the **Lab proofs on kind** workflow (`.github/workflows/lab-pilot.yml`) on a GitHub-hosted `ubuntu-24.04` runner, kind v0.33.0, kubectl v1.37.3, and `kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5` from `docs/pins/kubernetes.yaml`, through `scripts/labs/lab_proof.py`. Every block was `"run": "required"`; no block was skipped.

| Module | Backend | Result | Run | Pinned versions | Must be taught as reasoning only |
| --- | --- | --- | --- | --- | --- |
| 2.3 Cross-cluster discovery and load balancing | Two one-node kind clusters on kind's Docker network (Pods `10.10.0.0/16` and `10.20.0.0/16`, Services `10.110.0.0/16` and `10.120.0.0/16`) | **PASS**: 138 of 138 statements, 9 of 9 blocks, 0 skipped; 284 s; peak host memory 3779 MiB | [run 50925098067, job 157203159960](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50925098067/job/157203159960) at `a8fd39535dcb439b6c26abe34232bbbdc78aabbd` | Submariner/subctl v0.25.0 (Lighthouse, libreswan cable driver); MetalLB v0.16.2; Istio 1.32.2 (`istioctl`, `minimal` profile, east-west gateway); agnhost 2.68.0; netshoot v0.17 | Overlapping CIDRs and Globalnet; CA or trust-domain mismatch between meshes; MTU and fragmentation on a WAN path; asymmetric routing; NAT traversal and gateway high availability; managed fleet MCS (GKE); Cilium Cluster Mesh (reused lessons) |
| 3.1 Gateway TLS, encryption and Pod authn/authz | One kind cluster, one control-plane and one worker node, kind's default CNI disabled, Cilium the only network plugin | **PASS**: 198 of 198 statements, 13 of 13 blocks, 0 skipped; 316 s; peak host memory 3090 MiB | [run 50925098067, job 157203160623](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50925098067/job/157203160623) at `a8fd39535dcb439b6c26abe34232bbbdc78aabbd` | Cilium 1.20.6 (WireGuard); Gateway API v1.7.0 standard CRDs; cert-manager v1.22.0; Istio 1.32.2 (`minimal` profile, Istio's Gateway API implementation); agnhost 2.68.0; netshoot v0.17 | AdminNetworkPolicy; IPsec and Cilium node-to-node encryption; `TLSRoute` passthrough; Envoy Gateway as the Gateway implementation (not run); BackendTLSPolicy `hostname`-only name checking on Istio 1.32.2 (see Module 3.1) |

Peak host memory is `MemTotal - MemAvailable` on the runner, sampled every 2 s from Setup to the last task. It includes the runner's own use, which was about 1.0 to 1.1 GiB before the first kind cluster existed. Both labs stay well inside the design budget of under 7 GB.

## Where the canary sources are

The canary files are not on `main` (decision of the parent turn `turn-kd-opus2`, for consistency with the 2.1 and 2.2 canaries). The final canary head of pull request #4804 is `a8fd39535dcb439b6c26abe34232bbbdc78aabbd`, the head that run 50925098067 tested. The commit stays reachable through the pull request (`refs/pull/4804/head` history). Writers copy blocks from it:

- Module 2.3: `scripts/labs/proofs/ckne-canary-2.3-cross-cluster.md` and `.json` at `a8fd39535dcb439b6c26abe34232bbbdc78aabbd`
- Module 3.1: `scripts/labs/proofs/ckne-canary-3.1-gateway-tls-authz.md` and `.json` at `a8fd39535dcb439b6c26abe34232bbbdc78aabbd`

```bash
git fetch origin pull/4804/head
git show a8fd39535dcb439b6c26abe34232bbbdc78aabbd:scripts/labs/proofs/ckne-canary-2.3-cross-cluster.md
git show a8fd39535dcb439b6c26abe34232bbbdc78aabbd:scripts/labs/proofs/ckne-canary-3.1-gateway-tls-authz.md
```

A canary page is test data, not a lesson: it has no learner prose, and it keeps diagnostics and an `EXIT` trap that a module's lab would explain or replace.

## Module 2.3: Cross-cluster discovery and load balancing

### What the canary proved

- **Two clusters joined with Submariner.** `subctl deploy-broker` on cluster-a, then `subctl join` on both clusters, with libreswan (the default cable driver) and `--natt=false`. Both gateways reported `connected` (the wait ended 80 to 110 s after the proof started, across runs), and `subctl show connections` listed the peer's node address, cable driver and both CIDRs.
- **MCS export and import.** A `ServiceExport` (`multicluster.x-k8s.io/v1alpha1`) for `web/echo` on cluster-b produced a `ServiceImport` named `echo` in the `web` namespace on cluster-a, type `ClusterSetIP` with no IP. `echo.web.svc.clusterset.local` resolved on cluster-a to cluster-b's own ClusterIP for the Service, and an HTTP call through that name was answered by a cluster-b Pod. The canary checks that Pod name against cluster-b.
- **Withdrawal.** Deleting the `ServiceExport` removed the consumer's `ServiceImport` (`NotFound`), and the name then answered `NXDOMAIN` with `ANSWER: 0`, both within seconds.
- **Istio multi-primary on two networks.** A shared root CA (`cacerts` from the release's `tools/certs/Makefile.selfsigned.mk`), `topology.istio.io/network` on `istio-system`, `meshID`, `clusterName` and `network` values, an east-west gateway from `samples/multicluster/gen-eastwest-gateway.sh`, `expose-services.yaml`, and `istioctl create-remote-secret` in both directions. MetalLB gave each east-west gateway an address from its cluster's slice of kind's Docker network.
- **Cross-cluster load balancing.** The client's sidecar on cluster-a listed two healthy endpoints for the Service: the local Pod and cluster-b's east-west gateway on port 15443. Before any locality rule, 20 requests were answered by both clusters (11 and 9 in the final run).
- **Locality failover.** A `DestinationRule` with `localityLbSetting.failover` from `region1` to `region2` and `outlierDetection` (as in Istio's locality failover task) kept 10 of 10 requests in `region1`. After `POST /drain_listeners` on the local Pod's sidecar, 10 of 10 requests were answered from `region2`. The node locality came from `topology.kubernetes.io/region` and `zone` labels on each kind node.

### Findings the writer must use

1. **Use per-cluster kubeconfigs that name the API server by its address on kind's Docker network.** kind writes `https://127.0.0.1:<port>`, which Pods in the other cluster cannot reach. The broker URL in `broker-info.subm` and the remote secrets both carry the API server address from the kubeconfig. The canary builds each kubeconfig from `kind get kubeconfig --internal` with the control-plane container's IP on the `kind` network, which kind's API server certificate accepts. On Linux the host reaches that address directly. Docker Desktop on macOS or Windows does not route the host to container addresses; that case was not run, so the lab should require a Linux Docker host or run its commands from a container attached to the `kind` network.
2. **Fix the context split in `on-premises/resilience/module-8.2-hybrid-connectivity.md`.** Its walkthrough switches to cluster-a, then creates and exports the Service in the same context. Give every command an explicit cluster (the canary uses two kubectl functions, one per kubeconfig), export on cluster-b, and check the import and the answer on cluster-a.
3. **Lighthouse 0.25 places the `ServiceImport` in the Service's namespace on the consumer** (`web`), not in `submariner-operator` as Module 8.2's quiz says. The canary created the `web` namespace on cluster-a first; whether the import appears without that namespace was not tested.
4. **Label the gateway node before `subctl join`.** With one node per cluster, the canary labels it `submariner.io/gateway=true` in advance; subctl otherwise asks which node to use, and a lab shell has no terminal to answer. The canary also passes `--clustercidr` and `--servicecidr`; joining without them was not tested.
5. **Wait until every CoreDNS replica answers the cluster-set name, not one lookup.** After the join, cluster-a's Corefile has a `clusterset.local:53` stanza that forwards to an in-cluster Service address (Lighthouse's DNS server), and each CoreDNS replica loads a changed Corefile through its `reload` plugin. In run 50925098067, at the moment the first lookup succeeded, one replica answered `SERVFAIL` and the other answered with cluster-b's ClusterIP; at the same moment one replica's log still showed only its startup configuration while the other had logged `Reloading complete` with a new configuration SHA-512. Once both logs showed the same configuration, both replicas answered. Earlier runs fit the same split: `Could not resolve host ... (Domain name not found)` from `curl` right after a successful `dig`, and one replica returning no address. The canary now waits until every replica answers, then requires five consecutive answers through the name. Teach it as a triage step: query each replica with `dig @<Pod IP>` and compare the `reload` log lines.
6. **Istio needs a LoadBalancer address for each east-west gateway.** kind has none; MetalLB in L2 mode with a 10-address pool per cluster from the `kind` network worked. The `minimal` profile plus the generated east-west gateway was enough; no ingress gateway was installed.
7. **Locality failover needs `outlierDetection`,** and failover is not instant: after the drain, the canary needed about a minute of repeated calls (some failing) before 10 of 10 answers came from `region2`.

### Recommended lab shape

One exercise, two one-node clusters, in this order: create both clusters with non-overlapping CIDRs and the locality labels; join them with Submariner; export on cluster-b and prove the import, the name and a remote answer on cluster-a; give each cluster a MetalLB pool; install Istio on two networks with a shared root CA and east-west gateways; show the cross-cluster spread, then locality failover; withdraw the export last; delete both clusters. Expect about 5 minutes of runner time and under 4 GiB of host memory. Teach the fault-triage list (CIDR overlap, trust mismatch, MTU, asymmetric routing) through the reasoning and quiz items listed in the table, anchored on the commands this lab already ran (`subctl show connections`, `ServiceImport` state, per-replica DNS answers, `istioctl proxy-config endpoints`).

## Module 3.1: Gateway TLS, encryption and Pod authn/authz

### What the canary proved

- **WireGuard on the wire.** Cilium 1.20.6 with `encryption.enabled=true` and `encryption.type=wireguard`. `cilium-dbg status` reported `Encryption: Wireguard [NodeEncryption: Disabled, cilium_wg0 (... Port: 51871, Peers: 1)]`. During cross-node Pod-to-Pod HTTP, a capture on the worker's `eth0` saw UDP port 51871 packets and 0 packets matching `tcp port 8080 or udp port 8472`. A capture on `cilium_wg0` showed VXLAN packets (UDP 8472, Cilium's default tunnel mode) whose inner packets carried the plaintext `GET /hostname`, so the tunnel traffic travelled inside WireGuard. The runner kernel (`7.0.0-1020-azure`) has the `wireguard` module; it was not loaded before Cilium started and the peer came up anyway, so no host-kernel skip is needed.
- **L7 HTTP policy.** A `CiliumNetworkPolicy` allowing only `GET /hostname` from `role: frontend` returned `200` for that call and `Access denied` with HTTP `403` for `GET /echo`; a Pod without the label timed out (`curl` exit 28).
- **DNS-name egress.** A `toFQDNs` `matchName: kubernetes.io` rule with the DNS-proxy rule to `kube-dns` allowed `https://kubernetes.io/` (HTTP 200) and blocked `https://github.com` (exit 28); `cilium-dbg fqdn cache list` showed the `kubernetes.io` lookup.
- **Gateway TLS from cert-manager.** Gateway API v1.7.0 standard CRDs installed before cert-manager v1.22.0 (`config.gatewayAPI.enabled=true`). A `Gateway` with `cert-manager.io/cluster-issuer: lab-ca` got a `Certificate` for its listener hostname from cert-manager. `curl --cacert` against the lab CA verified the chain (`issuer: CN=ckne-lab-root-ca`, `subjectAltName: "gw.ckne.test" matches`).
- **Plain HTTP to a TLS backend, then `BackendTLSPolicy`.** Before the policy, the gateway sent plain HTTP to the backend's TLS port and returned the backend's `Client sent an HTTP request to an HTTPS server.` with HTTP 400. With a `BackendTLSPolicy` (CA from a ConfigMap, `hostname` set), the hop worked (HTTP 200) and the policy reported `Accepted` and `ResolvedRefs`.
- **ReferenceGrant.** A second listener referencing a Secret in another namespace reported `ResolvedRefs` reason `RefNotPermitted` until a `ReferenceGrant` in that namespace allowed it; then the listener resolved and served the other namespace's certificate.
- **Istio mTLS and authorization.** Before `PeerAuthentication STRICT`, a Pod outside the mesh reached the service; after it, the call failed (`curl` exit 56, a receive failure). The server sidecar's `X-Forwarded-Client-Cert` header carried the client's SPIFFE URI. An ALLOW `AuthorizationPolicy` for one principal and two paths denied the other service account (`RBAC: access denied`, HTTP 403); a DENY policy on a header won over the matching ALLOW. An ALLOW path rule of `/header` also matched a request for `/header?key=...`.
- **JWT.** A `RequestAuthentication` with Istio's sample JWKS plus an ALLOW policy on `requestPrincipals`: five consecutive calls with the sample token were allowed, a malformed token got HTTP 401 (`Jwt header is an invalid JSON`), and no token got 403.

### Findings the writer must use

1. **On Istio 1.32.2, a BackendTLSPolicy `hostname` became the upstream SNI only.** With `hostname` set to a name the backend certificate does not carry, the gateway Envoy cluster held only `{"sni": ...}` and a fresh gateway Pod still reached the backend (HTTP 200). With `subjectAltNames` set explicitly to the wrong name, the cluster gained `matchSubjectAltNames` and the hop failed (HTTP 503). With a CA that did not issue the backend certificate, the hop failed (HTTP 503). The Gateway API v1.7.0 type (`apis/v1/backendtlspolicy_types.go`, field `Hostname`, `Support: Core`) says the hostname "MUST be used for authentication and MUST match the certificate served by the matching backend, unless SubjectAltNames is specified". Teach that rule from the specification, show name checking in the lab with explicit `subjectAltNames`, and do not present Istio 1.32.2 as checking the `hostname` alone. Recheck when the pinned Istio changes.
2. **Use Istio's Gateway API implementation, or canary Envoy Gateway first.** The design's lab table names Envoy Gateway; this canary used Istio's implementation because the module needs Istio anyway, which saved a second control plane. Envoy Gateway was not run.
3. **The Gateway's address is a host name, not an IP.** With `networking.istio.io/service-type: ClusterIP`, `status.addresses` held `Hostname=edge-istio.edge.svc.cluster.local`; the canary used the generated Service's ClusterIP with `curl --resolve`.
4. **Gateway API CRDs before cert-manager.** cert-manager's Gateway API support is enabled with `config.gatewayAPI.enabled=true`, and its documentation says the CRDs must exist before cert-manager starts (or the controller restarted).
5. **Do not teach `istioctl authn tls-check`.** `istioctl` 1.32.2 registers no `authn` command (`istioctl/cmd/root.go` at tag `1.32.2`). Use STRICT-mode rejection of a plaintext client and the `X-Forwarded-Client-Cert` identity as the canary did.
6. **Use the current curl wording.** curl 8.23 in the client image prints `OpenSSL verify result: 0` and `SSL certificate verified via OpenSSL.`, not the older `SSL certificate verify ok`.
7. **Check authorization with repeated calls.** In one run (50913833647) the first call with a valid token was allowed and the next identical call was denied. A later run with a path without a query string and five consecutive calls did not reproduce it; the cause was not determined.

### Recommended lab shape

One two-node cluster with Cilium (WireGuard on) as the only network plugin, in this order: encryption on the wire; L7 and DNS-name policies; Gateway API CRDs, cert-manager and Istio (`minimal`); Gateway TLS from cert-manager; `BackendTLSPolicy` (with explicit `subjectAltNames` for the name check and a wrong-CA failure); `ReferenceGrant`; STRICT mTLS, ALLOW and DENY policies; JWT. Expect about 5 to 6 minutes of runner time and under 3.5 GiB of host memory. AdminNetworkPolicy, IPsec, node-to-node encryption and `TLSRoute` passthrough stay in the reasoning and quiz items.

## Pinned versions and checksums

Checked upstream on 2026-12-21 (UTC) and verified in the canaries:

- kind node image: `kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5` (from `docs/pins/kubernetes.yaml`)
- subctl v0.25.0 (`subctl-v0.25.0-linux-amd64.tar.gz`, SHA-256 `4f59f04647c7f7ab9084e36f8c447147b53b1ef7afb8ae76fcb0f9a15295e1f6`); Submariner images `quay.io/submariner/*:0.25.0`: gateway `sha256:13033325dcfd85a733880e4f82eacc7e5eb358e49336bbe9d3f5734c74cf7e80`, route agent `sha256:b817bd6b14c6a58f368587fa2b551732d147649408618ac5cb97cd909238d68f`, operator `sha256:91ab0208204f549b61dbed87cb7ad3d32377a15d2d0637c701ec04e2fca53df3`, Lighthouse agent `sha256:7fcd82fce08f68932a30f2378913905b2fb1199af9b332825c44ed5de4a9b5d8`, Lighthouse CoreDNS `sha256:9815e1e947104899dbd53cf16aa8b35442af796fb5607ffe1f7c5c154f1fa1ce`
- MetalLB v0.16.2 (`config/manifests/metallb-native.yaml`, SHA-256 `e5f7c268f114c446dc60aaad71b7cabf861f637743e033e354d7d48592807c6d`): controller `sha256:34a6f107f29c4fc6e9d084a7f3bdb781aae7b5ee2b534195a2775ab68c09c503`, speaker `sha256:01666518b091a6651d68891c802db84b2219495d7e0e41c2e61c46f9976be231`
- Istio 1.32.2 (`istio-1.32.2-linux-amd64.tar.gz`, SHA-256 `a9aedb1cc3ba5fb70bad60cc18799711ef3d7f51ddd1ab4c89b7c15cc375ff11`): `docker.io/istio/pilot@sha256:4e01f68ed6978eb34384c30799a748f6b27f69201cb66e949e1dfef4486bcd9d`, `docker.io/istio/proxyv2@sha256:70a3c7ecfb675488d3466bcca2e0ed9594aafc46b487ac76e209f37ca3214024`. Istio's supported-releases page lists Kubernetes 1.33 to 1.37 for Istio 1.32.
- Cilium 1.20.6 Helm chart (`cilium-1.20.6.tgz`, SHA-256 `f7039072dc5b78e038aa6327deb37f6e74f9a0a659b9a2113e9616aab750d46a`): `quay.io/cilium/cilium@sha256:1c74d06a0214bb81b427a4b1f975834664348aad8519b0a1b070b90a0db6fee7`, `quay.io/cilium/operator-generic@sha256:f921e4fa5085f5b9f4d58778e41abe523c67ddc06903968c28554506fb37ad6c`, `quay.io/cilium/cilium-envoy@sha256:1e8c95f83ea8b4837790e8277d0cacf585e8dfca29bcb0807967bc1a2c6e8411`
- Gateway API v1.7.0 `standard-install.yaml` (SHA-256 `4e2602c4cbe1afbc394d86f4ac6522e1a5263b01133bba1e40a6d1a549e753a1`)
- cert-manager v1.22.0 Helm chart (`cert-manager-v1.22.0.tgz`, SHA-256 `32282a777ad6a5719960dc9792877520bfa209dd5344e27f642860f28bd19301`): controller `sha256:cf1702d844d598bb53e8a4dd4effe4f841b3794859283f82fb8f450dd0e46802`, webhook `sha256:22153db422d5069ee492b77d62891e4b8b9ab9dd11f18eaee0ff24d4af89ee5b`, cainjector `sha256:bdadc8b553f396f148ad62586b573f8faf47a1e4fc4891114374e1ac387aa7ca`
- Istio sample JWT files at tag `1.32.2`: `jwks.json` SHA-256 `140682cf86b98a53c51b10d42b8047027d412608bd8663964670c0708746e020`, `demo.jwt` SHA-256 `040a3ece426701f8bb68540cb81844971f78b0ef6815af58d440a0e0d75e80d5`
- Workload images: `registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062`, `nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a`
- Runner tools in the runs: Helm v3.22.1 (runner image), kind v0.33.0, kubectl v1.37.3

The council's version condition still applies: Kubernetes 1.38 shipped on 2026-12-16, and these canaries ran on the 1.37 exam pin. Re-prove both labs when the pin moves.

## Run history

Each run is the pull request's **Lab proofs on kind** run for that head; every proof in the repository ran.

- [50900520404](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50900520404) at `537a682`: 2.3 PASS (125 of 125); 3.1 FAIL at the first Gateway TLS call, with no diagnostics. Next: retry the 3.1 handshake and print diagnostics; make the 2.3 withdrawal require `NotFound` and `NXDOMAIN` instead of empty output.
- [50904809762](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50904809762) at `c9f6c6b`: 2.3 FAIL, the new `NotFound` check never matched; 3.1 FAIL, the handshake succeeded but the check looked for the older curl wording. Next: the 2.3 check ran under `pipefail`, so `kubectl get`'s exit 1 failed the pipe even when `grep` matched (capture first); match curl 8.23 output in 3.1.
- [50909271335](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50909271335) at `2bff4e2`: 2.3 FAIL (the old check); 3.1 FAIL, a wrong policy hostname still answered 200. Next: move the 3.1 negative check last and print the gateway's upstream TLS settings.
- [50913833647](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50913833647) at `7a88c80`: 2.3 FAIL, `curl` NXDOMAIN right after `dig` resolved; 3.1 FAIL, JWT allow then deny, and a fresh gateway still answered 200 on the hostname mismatch. Next: per-replica DNS answers and five consecutive answers in 2.3; rework 3.1 Tasks 9 and 10 as described above.
- [50917716188](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50917716188) at `59c5294`: 2.3 PASS (127 of 127, 290 s, peak 3789 MiB); 3.1 PASS (198 of 198, 322 s, peak 3128 MiB). Next: add the 2.3 DNS-stability wait from the previous run.
- [50917940670](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50917940670) at `77b1a2c`: 2.3 FAIL, one CoreDNS replica returned no address, five calls happened to reach the other, then `curl` failed; 3.1 PASS (198 of 198). Next: wait until every replica answers, and print each replica's status, the Corefile stanza and the `reload` log lines.
- [50925098067](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50925098067) at `a8fd395`: 2.3 PASS (138 of 138, 284 s, peak 3779 MiB); 3.1 PASS (198 of 198, 316 s, peak 3090 MiB). The final canary head; the canary files were deleted in the next commit.

Run 50909271335 also failed once in shard 3 on the merged CKNE 1.1 proof (`ckne-1.1-cni-ipam-multus.json`, block 10: the worker had no `00-multus.conflist` after the block's wait). That proof passed in every other run here; it is outside this change and was reported to the parent turn.

## Residuals

- Envoy Gateway as the 3.1 Gateway implementation was not run. Owner: the Module 3.1 writer, who either uses Istio's implementation as proven here or runs an Envoy Gateway canary first.
- The Istio 1.32.2 `hostname`-only behaviour is upstream behaviour at this version, not a lab defect. Owner: the Module 3.1 writer (teach as above); recheck at the next Istio pin.
- The single JWT allow-then-deny flip was not reproduced and its cause is not proven. Owner: the Module 3.1 writer keeps the repeated-call check.
- Docker Desktop (macOS, Windows) was not run for the two-cluster lab. Owner: the Module 2.3 writer (state the Linux-host requirement or the in-network container alternative).
- Kubernetes 1.38 re-proof when the exam pin moves. Owner: the CKNE driver, under the council's version condition.
