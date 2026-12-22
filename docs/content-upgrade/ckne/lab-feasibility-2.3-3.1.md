# CKNE Lab Feasibility: Modules 2.3 and 3.1

- **Issue:** [kube-dojo/kube-dojo.github.io#4777](https://github.com/kube-dojo/kube-dojo.github.io/issues/4777), design decision (AC-02): "run canaries for 2.1, 2.2, 2.3, 3.1 before writing them; a skipped block is not proof"
- **Date:** 2026-12-22 (UTC)
- **Pull request:** [#4804](https://github.com/kube-dojo/kube-dojo.github.io/pull/4804)
- **Design inputs:** [`track-design-proposal.md`](./track-design-proposal.md) §2 items 6 and 7, §3 Layer 1; [`curriculum-research-and-mapping.md`](./curriculum-research-and-mapping.md); `docs/pins/kubernetes.yaml` (exam pin 1.37, kind node image); `docs/labs/README.md`
- **Scope:** the kind proofs (design Layer 1). The Killercoda scenarios (Layer 2) are not part of this work.

## Answer

- **Module 2.3:** writing can start with the lab shape below. The canary ran the design's stack (Submariner and Lighthouse, then Istio multi-primary on two networks with locality failover) end to end; the failover step needs `maxEjectionPercent` in the `DestinationRule` (2.3 finding 7). The design's fault-triage exercises (CIDR overlap, trust mismatch, MTU, asymmetric routing) were not run, and the driver should decide whether 2.3 also needs a Cilium Cluster Mesh lab (see "Decisions for the driver").
- **Module 3.1:** writing can start with the lab shape below once the driver accepts one design change: the canary used Istio's Gateway API implementation, not Envoy Gateway. Everything else the design lists for 3.1 ran and was asserted, except AdminNetworkPolicy, IPsec and node-to-node encryption.

## Results

Each canary ran on the committed lab-proof backend: the **Lab proofs on kind** workflow (`.github/workflows/lab-pilot.yml`) on a GitHub-hosted `ubuntu-24.04` runner (4 vCPUs, about 15.3 to 15.6 GiB of memory visible), kind v0.33.0, kubectl v1.37.3, and `kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5` from `docs/pins/kubernetes.yaml`, through `scripts/labs/lab_proof.py`. Every block was `"run": "required"`; no block was skipped.

| Module | Backend | Result | Run | Pinned versions | Reasoning only, or not attempted |
| --- | --- | --- | --- | --- | --- |
| 2.3 Cross-cluster discovery and load balancing | Two one-node kind clusters on kind's Docker network (Pods `10.10.0.0/16` and `10.20.0.0/16`, Services `10.110.0.0/16` and `10.120.0.0/16`) | **PASS**: 158 of 158 statements, 9 of 9 blocks, 0 skipped; 278 s; peak host memory 3836 MiB (about 2.7 GiB above the runner's own use) | [run 50946427997, job 157274913927](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50946427997/job/157274913927) at `ca9ecd6351b6934a962e5273a63a83761f9531ef` | Submariner/subctl v0.25.0 (Lighthouse, libreswan cable driver); MetalLB v0.16.2; Istio 1.32.2 (`istioctl`, `minimal` profile, east-west gateway); agnhost 2.68.0; netshoot v0.17 | **Reasoning only (no kind equivalent):** managed fleet MCS (GKE); NAT traversal and gateway placement across real sites. **Not attempted (feasibility open):** overlapping CIDRs with Globalnet; Istio CA or trust-domain mismatch; MTU and fragmentation; asymmetric routing; Cilium Cluster Mesh on 1.37 |
| 3.1 Gateway TLS, encryption and Pod authn/authz | One kind cluster, one control-plane and one worker node, kind's default CNI disabled, Cilium the only network plugin | **PASS**: 233 of 233 statements, 14 of 14 blocks, 0 skipped; 412 s; peak host memory 3168 MiB (about 2.1 GiB above the runner's own use) | [run 50946427997, job 157274913649](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50946427997/job/157274913649) at `ca9ecd6351b6934a962e5273a63a83761f9531ef` | Cilium 1.20.6 (WireGuard); Gateway API v1.7.0 standard CRDs; cert-manager v1.22.0; Istio 1.32.2 (`minimal` profile, Istio's Gateway API implementation); agnhost 2.68.0; netshoot v0.17 | **Reasoning only:** none established. **Not attempted (feasibility open):** Envoy Gateway as the Gateway implementation; `ClusterNetworkPolicy` (network-policy-api's successor kind to AdminNetworkPolicy); IPsec; Cilium node-to-node encryption |

Peak host memory is `MemTotal - MemAvailable` on the runner, sampled every 2 s from Setup until the last task's reading. The runner used about 1.0 to 1.1 GiB before the first kind cluster existed, so the labs themselves added about 2.7 GiB (2.3) and 2.1 GiB (3.1). Both stay well inside the design budget of under 7 GB.

## Where the canary sources are

The canary pages and proofs are not kept on `main`; for the CKNE canaries the parent turn ruled that the report pins the tested commit instead. Every canary file at `ca9ecd6351b6934a962e5273a63a83761f9531ef` is the one run 50946427997 tested (the run's log prints the same page SHA-256 values), and the commit stays reachable through the pull request:

- Module 2.3: `scripts/labs/proofs/ckne-canary-2.3-cross-cluster.md` and `.json` (page SHA-256 `0239b7a256dd014f00ba9ad7525191c6b36a6f1a3db8b024e73d048b67a9150b`)
- Module 3.1: `scripts/labs/proofs/ckne-canary-3.1-gateway-tls-authz.md` and `.json` (page SHA-256 `6eca2798b5f52679e68b1cc62e98d275ff92a6ae9ebe9c52d9d13381fffb0102`)

```bash
git fetch origin pull/4804/head
git show ca9ecd6351b6934a962e5273a63a83761f9531ef:scripts/labs/proofs/ckne-canary-2.3-cross-cluster.md
git show ca9ecd6351b6934a962e5273a63a83761f9531ef:scripts/labs/proofs/ckne-canary-3.1-gateway-tls-authz.md
```

A canary page is test data, not a lesson: it has no learner prose, and it keeps diagnostics and an `EXIT` trap that a module's lab would explain or replace. GitHub keeps workflow logs for a limited time, so the observations a writer needs are quoted in this report.

## Module 2.3: Cross-cluster discovery and load balancing

### Asserted by the harness

Details marked "printed" come from the run log; the harness did not check them.

- **Submariner joins.** `subctl deploy-broker` on cluster-a and `subctl join` on both clusters with libreswan (the default cable driver) and `--natt=false`; both gateways reported `connected` (80 to 110 s after the proof started, across runs).
- **MCS export and import.** A `ServiceExport` (`multicluster.x-k8s.io/v1alpha1`) for `web/echo` on cluster-b produced a `ServiceImport` named `echo` in the `web` namespace on cluster-a (printed: type `ClusterSetIP`, no IP). Every CoreDNS replica on cluster-a answered `echo.web.svc.clusterset.local` with cluster-b's own ClusterIP, five consecutive HTTP calls through that name were answered, and the answering Pod's name was checked against cluster-b.
- **Withdrawal.** Deleting the `ServiceExport` removed the consumer's `ServiceImport` (`NotFound`), and the name answered `NXDOMAIN` with `ANSWER: 0`.
- **Istio multi-primary on two networks.** A shared root CA (`cacerts` from the release's `tools/certs/Makefile.selfsigned.mk`), `topology.istio.io/network` on `istio-system`, `meshID`, `clusterName` and `network` values, the generated east-west gateway, `expose-services.yaml` and `istioctl create-remote-secret` in both directions; each east-west gateway got an address from MetalLB.
- **Cross-cluster load balancing.** The client's sidecar listed two healthy endpoints (the local Pod and cluster-b's east-west gateway on port 15443), and 20 requests were answered by both clusters before any locality rule.
- **Locality failover by outlier ejection.** With a `DestinationRule` using `localityLbSetting.failover` from `region1` to `region2` and `outlierDetection` (`consecutive5xxErrors: 1`, `interval: 1s`, `baseEjectionTime: 1m`), 10 of 10 requests stayed in `region1` while it was healthy. The canary then made the `region1` Pod answer every request with 503 while staying Ready (agnhost `--http-override`), and patched `maxEjectionPercent: 100` into the rule. 10 of 10 requests were then answered from `region2`, and `istioctl proxy-config endpoints` on the client showed the `region1` endpoint with `OUTLIER CHECK` `FAILED`.

### Observed, not asserted

- **Without `maxEjectionPercent`, traffic did not leave the failing region.** The `DestinationRule` from Istio's locality failover task has no `maxEjectionPercent`. With that rule, run 50941807637 failed: the 120 s wait for 10 of 10 answers from `region2` timed out, and its last 10 requests were all answered by the failing `region1` Pod. In run 50946427997 the same rule gave 50 of 50 answers with 503 from `region1` in the first 5 s, and the client listed both endpoints with `OUTLIER CHECK` `OK`. The canary then patched only `maxEjectionPercent: 100`; once the client's sidecar carried it, 9 of 10 requests were answered from `region2` at +1 s and 10 of 10 at +7 s. Istio's `DestinationRule` reference gives `maxEjectionPercent` a default of 10%. Ejecting one of this lab's two endpoints is 50%, which fits the result; Envoy's ejection decision itself was not traced.
- **Draining the sidecar is slower, and was not shown to be outlier ejection.** Earlier runs failed over by `POST /drain_listeners` on the `region1` sidecar, as Istio's task does, with no `maxEjectionPercent`. All 10 requests came from `region2` after 49 s (run 50932493431), 55 s (run 50935924363) and 66 s (run 50939579914); before that, almost every request failed (the last two runs recorded `upstream connect error or disconnect/reset before headers`). Those runs did not record the outlier check or the Pod's readiness, so the reason for the switch is not proven.

### Findings the writer must use

1. **Name each API server by its address on kind's Docker network.** kind writes `https://127.0.0.1:<port>`, which Pods in the other cluster cannot reach, and both the broker URL in `broker-info.subm` and the Istio remote secrets carry the kubeconfig's server address. The canary builds each kubeconfig from `kind get kubeconfig --internal` with the control-plane container's IP, which the API server certificate accepts. kind's known-issues page (v0.33.0) says Docker Desktop on macOS and Windows does not expose container networks to the host ("you cannot reach the kind nodes via IP"), so the lab needs a Linux Docker host or must run its commands from a container on the `kind` network.
2. **Adapt Module 8.2's walkthrough; do not copy it.** `on-premises/resilience/module-8.2-hybrid-connectivity.md` switches to cluster-a, then creates and exports the Service in that same context, uses kind's `127.0.0.1` kubeconfigs, and leaves the gateway node unlabelled. Give every command an explicit cluster (the canary uses one kubectl function per kubeconfig), export on cluster-b, and check the import and the answer on cluster-a.
3. **Lighthouse 0.25 places the `ServiceImport` in the Service's namespace on the consumer** (`web`), not in `submariner-operator` as Module 8.2's quiz says. The canary created `web` on cluster-a first; whether the import appears without that namespace was not tested.
4. **Label the gateway node before `subctl join`.** With one node per cluster the canary labels it `submariner.io/gateway=true` in advance, because subctl otherwise asks which node to use and a lab shell cannot answer. The canary passes `--clustercidr` and `--servicecidr`; joining without them was not tested.
5. **Wait until every CoreDNS replica answers the cluster-set name.** After the join, cluster-a's Corefile has a `clusterset.local:53` stanza that forwards to an in-cluster Service address (Lighthouse's DNS server), and each CoreDNS replica loads a changed Corefile through its `reload` plugin. In run 50925098067, when the first lookup succeeded, one replica answered `SERVFAIL` and the other answered cluster-b's ClusterIP; at that moment one replica's log still showed only its startup configuration while the other had logged `Reloading complete` with a new configuration SHA-512, and both answered once both logs showed the same configuration. Earlier runs fit the same split (`Could not resolve host ... (Domain name not found)` from `curl` right after a successful `dig`). The ConfigMap volume update on each Pod may add to the delay; that was not measured. Teach it as a triage step: `dig @<Pod IP>` against each replica, then compare the `reload` log lines.
6. **Give each east-west gateway a LoadBalancer address.** kind has none; MetalLB in L2 mode with a 10-address pool per cluster from the `kind` network worked. The pool split assumes kind's network is a `/16`, which it was on every run.
7. **Set `maxEjectionPercent: 100` in the failover `DestinationRule`, and fail the region with 503 answers, not a drain.** This is the only failover method the canary proved to work by outlier detection. Show the learner the `OUTLIER CHECK` column before and after. Running the rule without `maxEjectionPercent` first makes a good triage step: the Pod is Ready, its endpoint is `HEALTHY`, and traffic still goes to it.
8. **Host limits.** kind's known-issues page says "too many open files" Pod errors may come from running out of inotify resources, for example in a cluster with many nodes on Ubuntu's defaults, and gives the `fs.inotify.max_user_watches` and `fs.inotify.max_user_instances` settings; the runner did not hit them.

### Recommended lab shape

One exercise, two one-node clusters, in this order: create both clusters with non-overlapping CIDRs and locality labels; join them with Submariner; export on cluster-b and prove the import, every CoreDNS replica's answer and a remote response on cluster-a; give each cluster a MetalLB pool; install Istio on two networks with a shared root CA and east-west gateways; show the cross-cluster spread, then locality failover from a `region1` Pod that answers 503; withdraw the export last; delete both clusters. On the runner this took about 4.5 to 5 minutes and added about 2.7 GiB of memory; a learner needs a Linux Docker host with 4 CPUs and 8 GB of memory. Teach the not-attempted fault cases in reasoning and quiz items, anchored on commands this lab ran (`subctl show connections`, `ServiceImport` state, per-replica DNS answers, `istioctl proxy-config endpoints`), or canary them first if the driver wants them hands-on.

## Module 3.1: Gateway TLS, encryption and Pod authn/authz

### Asserted by the harness

Details marked "printed" come from the run log; the harness did not check them.

- **WireGuard.** Cilium 1.20.6 with `encryption.enabled=true` and `encryption.type=wireguard`. `cilium-dbg status` showed `Wireguard` and `Peers: 1` (printed in full: `Encryption: Wireguard [NodeEncryption: Disabled, cilium_wg0 (... Port: 51871, Peers: 1)]`), and `cilium-dbg encrypt status` showed `Number of peers: 1` (also printed: `Interface: cilium_wg0`). During cross-node Pod-to-Pod HTTP, a capture on the worker's `eth0` saw UDP port 51871 packets and 0 packets matching `tcp port 8080 or udp port 8472`, while a capture on `cilium_wg0` contained the plaintext `GET /hostname` to the server Pod on port 8080, carried in VXLAN (Cilium's default tunnel mode).
- **NetworkPolicy, then L7.** Before any policy a Pod labelled `role: other` reached the server (HTTP 200). A native `NetworkPolicy` allowing TCP 8080 from `role: frontend` let a frontend Pod call `/echo` as well (HTTP 200) and blocked the `role: other` Pod (`curl` failed; printed exit 28). A `CiliumNetworkPolicy` allowing only `GET /hostname` then returned 200 for that call and `Access denied` with HTTP 403 for `/echo`.
- **DNS-name egress.** Before the policy the Pod reached `https://github.com` (HTTP 200). A `toFQDNs` `matchName: kubernetes.io` rule with the DNS-proxy rule to `kube-dns` allowed `https://kubernetes.io/` (HTTP 200) and blocked `https://github.com` (`curl` failed; printed exit 28).
- **Gateway TLS from cert-manager.** With Gateway API v1.7.0 standard CRDs installed before cert-manager v1.22.0 (`config.gatewayAPI.enabled=true`), a `Gateway` annotated `cert-manager.io/cluster-issuer: lab-ca` got a `Certificate` for its listener hostname, and `curl --cacert` verified it (`issuer: CN=ckne-lab-root-ca`, `subjectAltName: "gw.ckne.test" matches`).
- **`BackendTLSPolicy`.** Before the policy, the gateway answered with the backend's `Client sent an HTTP request to an HTTPS server.` and not with 200 (printed: HTTP 400); with it, the hop answered 200 and the policy reported `Accepted` and `ResolvedRefs`. On a fresh gateway Pod, none of 10 consecutive calls returned 200 (printed for the tenth: HTTP 503) when `subjectAltNames` held a name the backend certificate lacks, and again when `caCertificateRefs` named a CA that did not issue it. Each time the canary also required a `CERTIFICATE_VERIFY_FAILED` entry in the gateway's access log; the printed entries read `verify_cert_failed:_SAN_matcher` for the name and `unable_to_get_local_issuer_certificate` for the CA.
- **`ReferenceGrant`.** A listener referencing a Secret in another namespace reported `ResolvedRefs` reason `RefNotPermitted` until a `ReferenceGrant` allowed it, then served that certificate.
- **`TLSRoute` passthrough.** A `TLS` listener in `Passthrough` mode with a `TLSRoute` delivered the backend's own certificate (`subjectAltName: "backend.edge.svc.cluster.local" matches`, body `backend`) through a Service with no `BackendTLSPolicy`.
- **Istio mTLS.** Plaintext calls from a Pod outside the mesh were accepted at first. After `PeerAuthentication STRICT`, 10 consecutive plaintext calls from that Pod got no HTTP response (code 000; a further call printed `curl` exit 56), the server sidecar's `X-Forwarded-Client-Cert` header carried the client's SPIFFE URI, and `istioctl x describe pod` printed `Workload mTLS mode: STRICT`.
- **Istio authorization.** With an ALLOW policy for one principal and two paths, 10 consecutive calls each showed the other service account denied (`RBAC: access denied`, 403), and the allowed principal allowed on `/hostname`, denied on `/echo` and allowed on `/header?key=...` (the path rule matched a request with a query string). A DENY policy on `/hostname` with a debug header then denied 10 consecutive calls that the ALLOW policy matched.
- **JWT.** With the ALLOW and DENY policies above removed, `RequestAuthentication` alone (Istio's sample JWKS) rejected a malformed token with 401 (`Jwt header is an invalid JSON`), accepted the sample token, and still let a call without a token through. After an ALLOW rule on `requestPrincipals`, the call without a token was denied with 403, the sample token was still allowed, and the malformed token still got 401. Each outcome held on 10 consecutive calls.

### Observed, not asserted

- **The runner's kernel had WireGuard.** In run 50946427997 the 3.1 runner's kernel (`7.0.0-1018-aws`) had the `wireguard` module, not loaded before Cilium started, so no host-kernel skip was needed. Hosted runners vary: the 3.1 job of run 50935924363 got `7.0.0-1020-azure`.
- **After a policy change, old and new outcomes mixed for a few seconds.** In run 50946427997, the 12 calls made one second apart right after each change returned `200 200 403 403 ...` (ALLOW policy), `200 200 403 403 200 403 ...` (DENY policy) and `200 200 200 403 ...` (`requestPrincipals` rule), then only 403, while the api sidecar's admin stats showed `listener_manager.total_filter_chains_draining` at 3, 6 and 8. In run 50925098067, single follow-up calls after a passing check still returned the old outcome. The cause is not proven; connections opened before the change being served by the old filter chain until they drain fits the evidence.
- **On Istio 1.32.2, a BackendTLSPolicy `hostname` became the upstream SNI only.** With `hostname` set to a name the backend certificate lacks, the gateway's Envoy cluster held only `{"sni": ...}` and a fresh gateway Pod still answered 200. With that name in `subjectAltNames` instead, the cluster gained `matchSubjectAltNames`, and the hop failed as asserted above. Runs 50917716188, 50925098067 and 50935924363 printed the same results.
- **A `BackendTLSPolicy` on the passthrough route's Service broke passthrough.** Pointing the `TLSRoute` at the policied `backend` Service gave the client `wrong version number`, which fits the gateway originating TLS inside the passed-through stream; the policy-free `backend-pt` Service worked.
- Applying the DENY policy (path `/hostname` and header `x-debug: true`, no port) printed `Warning: configured AuthorizationPolicy will deny all traffic to TCP ports under its scope due to the use of only HTTP attributes in a DENY rule; it is recommended to explicitly specify the port`.

### Findings the writer must use

1. **Verify every policy change with repeated calls, and say why.** For a few seconds after a change, one allowed or denied call proves nothing (see the observation above). The lab should wait for several consecutive calls with the new outcome, and the module should tell learners that the old outcome can still appear for a few seconds.
2. **Teach BackendTLSPolicy name checking from the specification, and show it with `subjectAltNames`.** The Gateway API type (`apis/v1/backendtlspolicy_types.go`, field `Hostname`, `Support: Core`; the same text at v1.6.1 and v1.7.0) says the hostname "MUST be used for authentication and MUST match the certificate served by the matching backend, unless SubjectAltNames is specified". Istio 1.32.2 did not check it in this setup, so the lab shows name checking with explicit `subjectAltNames` and the CA check with a wrong CA, and the module must not present Istio 1.32.2 as checking `hostname` alone. Recheck when the pinned Istio changes.
3. **Test backend TLS changes with a fresh gateway Pod, and read the reason in its access log.** The canary deletes the gateway Pod before each negative backend-TLS check, because an existing gateway kept answering after the policy changed. The client only sees a generic 503, so the canary installs Istio with `meshConfig.accessLogFile=/dev/stdout` and reads the verification error there. The gateway's `ssl.fail_verify_san` counter is no substitute: it read 0 in run 50941807637 after 10 of 10 calls had failed.
4. **Keep passthrough and `BackendTLSPolicy` on different Services.**
5. **The Gateway's address is a host name.** With `networking.istio.io/service-type: ClusterIP`, `status.addresses` held `Hostname=edge-istio.edge.svc.cluster.local`; use the generated Service's ClusterIP with `curl --resolve`.
6. **Install the Gateway API CRDs before cert-manager.** cert-manager's Gateway documentation says the CRDs must exist before cert-manager starts, or the controller must be restarted.
7. **Use `istioctl x describe pod`, not `istioctl authn tls-check`.** `istioctl` 1.32.2 registers no `authn` command (`istioctl/cmd/root.go` at tag `1.32.2`); `x describe pod` printed the effective mTLS mode.
8. **`wg show` needs a host with wireguard-tools.** The capture image had no `wg` binary; `cilium-dbg encrypt status` gave the interface and peer count.
9. **Use the current curl wording:** curl 8.23 prints `OpenSSL verify result: 0` and `SSL certificate verified via OpenSSL.`, not `SSL certificate verify ok`.
10. **Gateway API version.** Istio's supported-releases page lists Gateway API v1.6.1 as the version Istio 1.32 is built and tested against, and Istio's Gateway API task page installs v1.7.0; the canary used v1.7.0. The `hostname` text above is the same in both.
11. **AdminNetworkPolicy naming.** network-policy-api v0.3.1 defines `ClusterNetworkPolicy` in `v1alpha2` and `v1beta1` and keeps `AdminNetworkPolicy` and `BaselineAdminNetworkPolicy` only in `v1alpha1`. Check which kind the exam's environment uses before teaching either.

### Recommended lab shape

One two-node cluster with Cilium (WireGuard on) as the only network plugin, in this order: encryption on the wire; NetworkPolicy, then L7 and DNS-name policies; Gateway API CRDs, cert-manager and Istio (`minimal`); Gateway TLS from cert-manager; `BackendTLSPolicy` with explicit `subjectAltNames` and a wrong-CA failure, tested on fresh gateway Pods; `ReferenceGrant`; `TLSRoute` passthrough on its own Service; STRICT mTLS with `istioctl x describe pod`; ALLOW and DENY policies and JWT, each verified with repeated calls. On the runner this took about 6 to 7 minutes and added about 2.1 GiB of memory, and the DNS-name step needs internet access to `kubernetes.io` and `github.com`.

## Decisions for the driver

- **3.1 Gateway implementation.** The design's lab table names Envoy Gateway; the canary used Istio's Gateway API implementation, which the module needs anyway for mTLS and authorization, and whose documentation (`istio.io/latest/docs/`) the research doc lists among the exam's allowed resources. Accept this, or run an Envoy Gateway canary before 3.1 is written.
- **2.3 Cluster Mesh.** The design adapts Submariner for 2.3 and reuses existing Cluster Mesh lessons, but the featured tools in the research doc (from the LF Important Instructions) include Cilium and Istio and not Submariner, and no v1.37 Cluster Mesh proof exists in `scripts/labs/proofs/`. Decide whether 2.3 needs a Cluster Mesh lab block (and its canary) beside or instead of Submariner.
- **2.3 fault triage.** The design scopes CIDR overlap, trust mismatch, MTU and asymmetric routing as local exercises; none was run here. Decide whether they stay hands-on (canary them first) or become reasoning items.

## Pinned versions and checksums

Checked upstream on 2026-12-21 (UTC) and verified in the canaries:

- kind node image `kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5` (from `docs/pins/kubernetes.yaml`)
- subctl v0.25.0 (`subctl-v0.25.0-linux-amd64.tar.gz`, SHA-256 `4f59f04647c7f7ab9084e36f8c447147b53b1ef7afb8ae76fcb0f9a15295e1f6`); Submariner images `quay.io/submariner/*:0.25.0`: gateway `sha256:13033325dcfd85a733880e4f82eacc7e5eb358e49336bbe9d3f5734c74cf7e80`, route agent `sha256:b817bd6b14c6a58f368587fa2b551732d147649408618ac5cb97cd909238d68f`, operator `sha256:91ab0208204f549b61dbed87cb7ad3d32377a15d2d0637c701ec04e2fca53df3`, Lighthouse agent `sha256:7fcd82fce08f68932a30f2378913905b2fb1199af9b332825c44ed5de4a9b5d8`, Lighthouse CoreDNS `sha256:9815e1e947104899dbd53cf16aa8b35442af796fb5607ffe1f7c5c154f1fa1ce`, nettest `sha256:7706c10b91b5cc54048dda189d829748d723dc0835948e2111be99c679766845`
- MetalLB v0.16.2 (`config/manifests/metallb-native.yaml`, SHA-256 `e5f7c268f114c446dc60aaad71b7cabf861f637743e033e354d7d48592807c6d`): controller `sha256:34a6f107f29c4fc6e9d084a7f3bdb781aae7b5ee2b534195a2775ab68c09c503`, speaker `sha256:01666518b091a6651d68891c802db84b2219495d7e0e41c2e61c46f9976be231`
- Istio 1.32.2 (`istio-1.32.2-linux-amd64.tar.gz`, SHA-256 `a9aedb1cc3ba5fb70bad60cc18799711ef3d7f51ddd1ab4c89b7c15cc375ff11`): `docker.io/istio/pilot@sha256:4e01f68ed6978eb34384c30799a748f6b27f69201cb66e949e1dfef4486bcd9d`, `docker.io/istio/proxyv2@sha256:70a3c7ecfb675488d3466bcca2e0ed9594aafc46b487ac76e209f37ca3214024`. Istio's supported-releases page lists Kubernetes 1.33 to 1.37 for Istio 1.32.
- Cilium 1.20.6 Helm chart (`cilium-1.20.6.tgz`, SHA-256 `f7039072dc5b78e038aa6327deb37f6e74f9a0a659b9a2113e9616aab750d46a`): `quay.io/cilium/cilium@sha256:1c74d06a0214bb81b427a4b1f975834664348aad8519b0a1b070b90a0db6fee7`, `quay.io/cilium/operator-generic@sha256:f921e4fa5085f5b9f4d58778e41abe523c67ddc06903968c28554506fb37ad6c`, `quay.io/cilium/cilium-envoy@sha256:1e8c95f83ea8b4837790e8277d0cacf585e8dfca29bcb0807967bc1a2c6e8411`
- Gateway API v1.7.0 `standard-install.yaml` (SHA-256 `4e2602c4cbe1afbc394d86f4ac6522e1a5263b01133bba1e40a6d1a549e753a1`; `TLSRoute` and `BackendTLSPolicy` served as `v1`)
- cert-manager v1.22.0 Helm chart (`cert-manager-v1.22.0.tgz`, SHA-256 `32282a777ad6a5719960dc9792877520bfa209dd5344e27f642860f28bd19301`): controller `sha256:cf1702d844d598bb53e8a4dd4effe4f841b3794859283f82fb8f450dd0e46802`, webhook `sha256:22153db422d5069ee492b77d62891e4b8b9ab9dd11f18eaee0ff24d4af89ee5b`, cainjector `sha256:bdadc8b553f396f148ad62586b573f8faf47a1e4fc4891114374e1ac387aa7ca`
- Istio sample JWT files at tag `1.32.2`: `jwks.json` SHA-256 `140682cf86b98a53c51b10d42b8047027d412608bd8663964670c0708746e020`, `demo.jwt` SHA-256 `040a3ece426701f8bb68540cb81844971f78b0ef6815af58d440a0e0d75e80d5`
- Workload images `registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062` and `nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a`
- Runner: image `ubuntu24 20261129.29.1`, Helm v3.22.1 from the image, kind v0.33.0, kubectl v1.37.3

Issue #4777's version condition still applies: these canaries ran on the 1.37 exam pin; re-prove both labs when the pin moves.

## Run history

Each entry is the pull request's **Lab proofs on kind** run for that head; every proof in the repository ran.

- [50900520404](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50900520404) at `537a682`: 2.3 PASS; 3.1 FAIL at the first Gateway TLS call, without diagnostics. Next: diagnostics for 3.1; explicit `NotFound` and `NXDOMAIN` checks for the 2.3 withdrawal.
- [50904809762](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50904809762) at `c9f6c6b`: 2.3 FAIL (the new check ran under `pipefail`, so `kubectl get`'s exit 1 failed the pipe even when `grep` matched); 3.1 FAIL (the handshake worked; the check looked for older curl wording).
- [50909271335](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50909271335) at `2bff4e2`: 2.3 FAIL (old check); 3.1 FAIL (a wrong policy hostname still answered 200). Run 50910444423 at `d466f49` was cancelled by the next push before it started.
- [50913833647](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50913833647) at `7a88c80`: 2.3 FAIL (`curl` NXDOMAIN right after `dig` resolved); 3.1 FAIL (JWT allowed, then denied; fresh gateway still 200 on the hostname mismatch).
- [50917716188](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50917716188) at `59c5294`: both PASS.
- [50917940670](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50917940670) at `77b1a2c`: 2.3 FAIL (one CoreDNS replica returned no address); 3.1 PASS.
- [50925098067](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50925098067) at `a8fd395`: both PASS. A red-team review then showed that single follow-up calls in 3.1 still returned the old authorization outcome and that the `cilium_wg0` plaintext claim rested on run 50900520404 only.
- [50932493431](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50932493431) at `92871fb`: 2.3 PASS; 3.1 FAIL at the new `TLSRoute` task (`wrong version number` through the policied Service).
- [50935924363](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50935924363) at `26f6bf2`: both PASS (2.3: 142 of 142, 256 s; 3.1: 222 of 222, 371 s).
- [50939579914](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50939579914) at `a35c797` (report change only, same canaries): both PASS (2.3 in 298 s, 3.1 in 384 s). A second red-team review then showed that the drain-based failover never showed outlier detection at work and that the JWT check ran with the earlier ALLOW and DENY policies still in place.
- [50941807637](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50941807637) at `543d02b`: 2.3 FAIL (no failover within 120 s without `maxEjectionPercent`); 3.1 FAIL (the new check read the gateway's `ssl.fail_verify_san` counter, which was 0).
- [50946427997](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/50946427997) at `ca9ecd6`: both PASS (2.3: 158 of 158, 278 s; 3.1: 233 of 233, 412 s). This is the run the report pins.

Runs 50909271335 and 50941807637 also failed in shard 3 on the merged CKNE 1.1 proof (`ckne-1.1-cni-ipam-multus.json`, block 10: the worker had no `00-multus.conflist` after the block's wait). That proof passed in every other run here; it is outside this change and was reported to the CKNE driver.

## Residuals

- Envoy Gateway, Cluster Mesh and the 2.3 fault-triage exercises: decisions above. Owner: the CKNE driver.
- `ClusterNetworkPolicy`, IPsec and node-to-node encryption were not attempted. Owner: the Module 3.1 writer (canary before making any of them hands-on).
- Istio 1.32.2's `hostname`-only behaviour and the mixed outcomes after a policy change were observed at this version and are not treated as lab defects. Owner: the Module 3.1 writer; recheck at the next Istio pin.
- Module 8.2's walkthrough and quiz defects (2.3 findings 2 and 3) are outside this change. Owner: proposed to the CTO as a separate repair.
- Docker Desktop (macOS, Windows) was not run. Owner: the Module 2.3 writer (state the Linux-host requirement).
- The Killercoda 3.1 scenario (design Layer 2) is outside this work. Owner: the CKNE driver.
- Kubernetes pin change: re-prove both labs. Owner: the CKNE driver, under issue #4777's version condition.
