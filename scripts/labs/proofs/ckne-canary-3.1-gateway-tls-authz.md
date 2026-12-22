# CKNE lab feasibility canary: Module 3.1 Gateway TLS, encryption and Pod authn/authz

Test data for `scripts/labs/lab_proof.py`, not a lesson. Issue #4777 requires a
canary before Module 3.1 is written: run the intended lab on the committed
lab-proof backend (kind on the GitHub-hosted runner) and measure it. The result
is recorded in `docs/content-upgrade/ckne/lab-feasibility-2.3-3.1.md`.

The intended lab, on one two-node kind cluster with Cilium as the only network
plugin: Cilium WireGuard pod-to-pod encryption checked on the wire,
`CiliumNetworkPolicy` L7 HTTP and DNS/FQDN egress rules, cert-manager issuing
the TLS certificate of a Gateway API `Gateway` (Istio's Gateway API
implementation), a cross-namespace certificate reference through
`ReferenceGrant`, `BackendTLSPolicy` for the gateway-to-backend hop, and Istio
`PeerAuthentication STRICT`, `AuthorizationPolicy` (ALLOW and DENY) and
`RequestAuthentication` (JWT).

The Setup block registers an `EXIT` trap that deletes the cluster, so a failed
run does not leave it behind for the next proof in the shard. Cleanup removes
the trap after it deletes the cluster itself.

## Hands-On Exercise

### Setup

```bash
set -o pipefail
C31_DIR=$(mktemp -d /tmp/ckne-canary-31.XXXXXXXX) && echo "C31_DIR=$C31_DIR"
C31_NAME=ckne31
C31_CP=$C31_NAME-control-plane
C31_WORKER=$C31_NAME-worker
C31_NODE_IMAGE=kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
C31_NETSHOOT=nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
C31_AGNHOST=registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062
k31() { command kubectl --kubeconfig "${C31_DIR:?run Setup first}/kubeconfig" "$@"; }
h31() {
  HELM_CACHE_HOME="${C31_DIR:?run Setup first}/helm/cache" HELM_CONFIG_HOME="$C31_DIR/helm/config" \
    HELM_DATA_HOME="$C31_DIR/helm/data" command helm --kubeconfig "$C31_DIR/kubeconfig" "$@"
}
c31_wait() {  # usage: c31_wait <seconds> <description> <command...>
  local deadline=$((SECONDS + $1)) what=$2
  shift 2
  until "$@"; do
    if (( SECONDS >= deadline )); then echo "TIMEOUT after ${SECONDS}s waiting for: $what" >&2; return 1; fi
    sleep 5
  done
  echo "ready after ${SECONDS}s: $what"
}
c31_diag() {
  echo "===== pods" >&2
  k31 get pods -A -o wide >&2
  echo "===== recent events" >&2
  k31 get events -A --sort-by=.lastTimestamp 2>&1 | tail -40 >&2
  return 1
}
c31_mem() {
  awk '/^MemTotal:/{t=$2} /^MemAvailable:/{a=$2} END{printf "host memory in use: %d MiB of %d MiB\n", (t-a)/1024, t/1024}' /proc/meminfo
  docker stats --no-stream --format '{{.Name}} {{.MemUsage}}' "$C31_CP" "$C31_WORKER" 2>/dev/null || true
}
c31_cleanup() {
  [[ -n ${C31_SAMPLER:-} ]] && kill "$C31_SAMPLER" 2>/dev/null
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$C31_NAME"
}
trap c31_cleanup EXIT
c31_mem
( while :; do
    used=$(awk '/^MemTotal:/{t=$2} /^MemAvailable:/{a=$2} END{print int((t-a)/1024)}' /proc/meminfo)
    peak=$(cat "$C31_DIR/peak-host-mib" 2>/dev/null || echo 0)
    if (( used > peak )); then echo "$used" > "$C31_DIR/peak-host-mib"; fi
    sleep 2
  done ) </dev/null >/dev/null 2>&1 7>&- 8>&- &
C31_SAMPLER=$!
uname -r
lsmod | grep -w wireguard || echo 'wireguard module not loaded before Cilium starts'
modinfo -F filename wireguard 2>&1 || echo 'no wireguard module file on the runner kernel'
cat > "$C31_DIR/kind.yaml" <<'EOF'
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
networking:
  disableDefaultCNI: true
nodes:
- role: control-plane
- role: worker
EOF
KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$C31_NAME" --kubeconfig "$C31_DIR/kubeconfig" \
  --config "$C31_DIR/kind.yaml" --image "$C31_NODE_IMAGE"
k31 version && k31 get nodes -o wide && helm version --template '{{.Version}}{{"\n"}}'
c31_mem
echo "runner: $(nproc) vCPUs, kernel $(uname -r)"
echo "setup elapsed: ${SECONDS}s"
```

### Task 1: Install Cilium with WireGuard and see only ciphertext on the wire

```bash
mkdir -p "$C31_DIR/charts" && h31 pull cilium --repo https://helm.cilium.io/ --version 1.20.6 -d "$C31_DIR/charts"
echo "f7039072dc5b78e038aa6327deb37f6e74f9a0a659b9a2113e9616aab750d46a  $C31_DIR/charts/cilium-1.20.6.tgz" | sha256sum --check --strict
h31 install cilium "$C31_DIR/charts/cilium-1.20.6.tgz" --namespace kube-system \
  --set encryption.enabled=true --set encryption.type=wireguard
k31 -n kube-system rollout status daemonset/cilium --timeout=300s && k31 -n kube-system rollout status daemonset/cilium-envoy --timeout=300s
k31 -n kube-system rollout status deployment/cilium-operator --timeout=300s
k31 wait --for=condition=Ready node --all --timeout=300s
C31_AGENT_W=$(k31 -n kube-system get pods -l k8s-app=cilium --field-selector spec.nodeName="$C31_WORKER" -o jsonpath='{.items[0].metadata.name}') && echo "worker agent: $C31_AGENT_W"
c31_peer() { k31 -n kube-system exec "$C31_AGENT_W" -c cilium-agent -- cilium-dbg status | grep -q 'Peers: 1'; }
c31_wait 180 "WireGuard peer on the worker agent" c31_peer || { k31 -n kube-system exec "$C31_AGENT_W" -c cilium-agent -- cilium-dbg status; false; }
k31 -n kube-system exec "$C31_AGENT_W" -c cilium-agent -- cilium-dbg status | grep -E 'Encryption|Routing|KubeProxyReplacement'
k31 -n kube-system exec "$C31_AGENT_W" -c cilium-agent -- cilium-dbg encrypt status
k31 create namespace wg
k31 -n wg apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: wg-server
spec:
  nodeSelector:
    kubernetes.io/hostname: $C31_WORKER
  containers:
  - name: server
    image: $C31_AGNHOST
    args: ["netexec", "--http-port=8080"]
---
apiVersion: v1
kind: Pod
metadata:
  name: wg-client
spec:
  nodeSelector:
    kubernetes.io/hostname: $C31_CP
  tolerations:
  - key: node-role.kubernetes.io/control-plane
    operator: Exists
    effect: NoSchedule
  containers:
  - name: client
    image: $C31_NETSHOOT
    command: ["sleep", "infinity"]
---
apiVersion: v1
kind: Pod
metadata:
  name: capture
spec:
  hostNetwork: true
  nodeSelector:
    kubernetes.io/hostname: $C31_WORKER
  containers:
  - name: tcpdump
    image: $C31_NETSHOOT
    command: ["sleep", "infinity"]
    securityContext:
      privileged: true
EOF
k31 -n wg wait --for=condition=Ready pod --all --timeout=300s || c31_diag
C31_SERVER_IP=$(k31 -n wg get pod wg-server -o jsonpath='{.status.podIP}') && echo "server Pod IP on the worker: $C31_SERVER_IP"
c31_traffic() { local i; for i in 1 2 3 4 5; do k31 -n wg exec wg-client -- curl -sS --max-time 5 "http://$C31_SERVER_IP:8080/hostname"; echo; sleep 1; done; }
k31 -n wg exec capture -- timeout 40 tcpdump -nn -i eth0 -c 6 udp port 51871 > "$C31_DIR/wg-eth0.txt" 2>&1 &
C31_CAP=$!
sleep 5 && c31_traffic
wait "$C31_CAP" && cat "$C31_DIR/wg-eth0.txt" && grep -q '6 packets captured' "$C31_DIR/wg-eth0.txt"
k31 -n wg exec capture -- timeout 20 tcpdump -nn -i eth0 -c 1 'tcp port 8080 or udp port 8472' > "$C31_DIR/plain-eth0.txt" 2>&1 &
C31_CAP=$!
sleep 5 && c31_traffic
c31_rc=0; wait "$C31_CAP" || c31_rc=$?
cat "$C31_DIR/plain-eth0.txt" && echo "plaintext capture exit: $c31_rc" && grep -q '^0 packets captured' "$C31_DIR/plain-eth0.txt"
k31 -n wg exec capture -- timeout 20 tcpdump -l -nn -i cilium_wg0 -c 400 > "$C31_DIR/wg0.txt" 2>&1 &
C31_CAP=$!
sleep 3 && c31_traffic
c31_rc=0; wait "$C31_CAP" || c31_rc=$?
echo "cilium_wg0 capture exit: $c31_rc" && grep -E 'packets captured' "$C31_DIR/wg0.txt"
grep -B1 'HTTP: GET /hostname' "$C31_DIR/wg0.txt" | head -4 && grep -q "$C31_SERVER_IP.8080: .*HTTP: GET /hostname" "$C31_DIR/wg0.txt" && echo "plaintext GET /hostname to $C31_SERVER_IP:8080 seen inside cilium_wg0"
k31 -n wg exec capture -- sh -c 'if command -v wg >/dev/null; then wg show cilium_wg0; else echo "wg is not in the capture image"; fi'
c31_mem
echo "cilium-wireguard elapsed: ${SECONDS}s"
```

### Task 2: Allow one HTTP method and path with an L7 CiliumNetworkPolicy

```bash
k31 create namespace l7
k31 -n l7 apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: api
  labels:
    app: api
spec:
  containers:
  - name: api
    image: $C31_AGNHOST
    args: ["netexec", "--http-port=8080"]
---
apiVersion: v1
kind: Service
metadata:
  name: api
spec:
  selector:
    app: api
  ports:
  - port: 8080
---
apiVersion: v1
kind: Pod
metadata:
  name: frontend
  labels:
    role: frontend
spec:
  containers:
  - name: client
    image: $C31_NETSHOOT
    command: ["sleep", "infinity"]
---
apiVersion: v1
kind: Pod
metadata:
  name: other
  labels:
    role: other
spec:
  containers:
  - name: client
    image: $C31_NETSHOOT
    command: ["sleep", "infinity"]
---
apiVersion: v1
kind: Pod
metadata:
  name: egress
  labels:
    role: egress
spec:
  containers:
  - name: client
    image: $C31_NETSHOOT
    command: ["sleep", "infinity"]
EOF
k31 -n l7 wait --for=condition=Ready pod --all --timeout=300s || c31_diag
c31_other_reaches() { [[ $(k31 -n l7 exec other -- curl -sS --max-time 5 -o /dev/null -w '%{http_code}' http://api:8080/hostname 2>/dev/null) == 200 ]]; }
c31_wait 120 "before any policy, the unlabelled Pod reaches api" c31_other_reaches && echo "baseline: other -> api HTTP 200"
k31 -n l7 apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-l4
spec:
  podSelector:
    matchLabels:
      app: api
  policyTypes: ["Ingress"]
  ingress:
  - from:
    - podSelector:
        matchLabels:
          role: frontend
    ports:
    - protocol: TCP
      port: 8080
EOF
c31_np_blocks() { ! k31 -n l7 exec other -- curl -sS --max-time 3 -o /dev/null http://api:8080/hostname 2>/dev/null; }
c31_wait 120 "NetworkPolicy blocks the unlabelled Pod" c31_np_blocks
k31 -n l7 exec frontend -- curl -sS --max-time 5 -w ' (HTTP %{http_code})\n' 'http://api:8080/echo?msg=l4-allows-any-path'
if k31 -n l7 exec other -- curl -sS --max-time 5 http://api:8080/hostname; then echo "UNEXPECTED: other reached api"; false; else echo "NetworkPolicy: other Pod blocked (curl exit $?)"; fi
k31 -n l7 delete networkpolicy api-l4
k31 -n l7 apply -f - <<'EOF'
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata:
  name: api-l7
spec:
  endpointSelector:
    matchLabels:
      app: api
  ingress:
  - fromEndpoints:
    - matchLabels:
        role: frontend
    toPorts:
    - ports:
      - port: "8080"
        protocol: TCP
      rules:
        http:
        - method: GET
          path: "/hostname"
EOF
c31_l7_denies() { [[ $(k31 -n l7 exec frontend -- curl -sS --max-time 5 -o /dev/null -w '%{http_code}' 'http://api:8080/echo?msg=hi') == 403 ]]; }
c31_wait 120 "L7 policy enforced on the api Pod" c31_l7_denies
k31 -n l7 exec frontend -- curl -sS --max-time 5 -w ' (HTTP %{http_code})\n' http://api:8080/hostname
k31 -n l7 exec frontend -- curl -sS --max-time 5 -w ' (HTTP %{http_code})\n' 'http://api:8080/echo?msg=hi'
if k31 -n l7 exec other -- curl -sS --max-time 5 http://api:8080/hostname; then echo "UNEXPECTED: other reached api"; false; else echo "other Pod blocked before HTTP (curl exit $?)"; fi
```

### Task 3: Restrict egress to one DNS name with a toFQDNs rule

```bash
k31 -n l7 exec egress -- curl -sS --max-time 10 -o /dev/null -w 'baseline: github.com HTTP %{http_code}\n' https://github.com
k31 -n l7 apply -f - <<'EOF'
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata:
  name: egress-fqdn
spec:
  endpointSelector:
    matchLabels:
      role: egress
  egress:
  - toFQDNs:
    - matchName: kubernetes.io
  - toEndpoints:
    - matchLabels:
        "k8s:io.kubernetes.pod.namespace": kube-system
        "k8s:k8s-app": kube-dns
    toPorts:
    - ports:
      - port: "53"
        protocol: ANY
      rules:
        dns:
        - matchPattern: "*"
EOF
c31_fqdn_blocks() { ! k31 -n l7 exec egress -- curl -sS --max-time 5 -o /dev/null https://github.com 2>/dev/null; }
c31_wait 120 "egress to github.com blocked" c31_fqdn_blocks
k31 -n l7 exec egress -- curl -sS --max-time 10 -o /dev/null -w 'kubernetes.io: HTTP %{http_code}\n' https://kubernetes.io/
if k31 -n l7 exec egress -- curl -sS --max-time 5 -o /dev/null https://github.com; then echo "UNEXPECTED: github.com reachable"; false; else echo "github.com blocked (curl exit $?)"; fi
C31_EGRESS_NODE=$(k31 -n l7 get pod egress -o jsonpath='{.spec.nodeName}') &&
  C31_AGENT_E=$(k31 -n kube-system get pods -l k8s-app=cilium --field-selector spec.nodeName="$C31_EGRESS_NODE" -o jsonpath='{.items[0].metadata.name}') &&
  k31 -n kube-system exec "$C31_AGENT_E" -c cilium-agent -- cilium-dbg fqdn cache list | grep -E 'kubernetes\.io'
c31_mem
echo "cilium-policy elapsed: ${SECONDS}s"
```

### Task 4: Install the Gateway API CRDs, cert-manager and Istio

```bash
curl -fsSLo "$C31_DIR/gateway-api.yaml" https://github.com/kubernetes-sigs/gateway-api/releases/download/v1.7.0/standard-install.yaml
echo "4e2602c4cbe1afbc394d86f4ac6522e1a5263b01133bba1e40a6d1a549e753a1  $C31_DIR/gateway-api.yaml" | sha256sum --check --strict
k31 apply --server-side -f "$C31_DIR/gateway-api.yaml" >/dev/null && k31 wait --for=condition=Established crd/gateways.gateway.networking.k8s.io crd/backendtlspolicies.gateway.networking.k8s.io crd/referencegrants.gateway.networking.k8s.io --timeout=60s
h31 pull cert-manager --repo https://charts.jetstack.io --version v1.22.0 -d "$C31_DIR/charts"
echo "32282a777ad6a5719960dc9792877520bfa209dd5344e27f642860f28bd19301  $C31_DIR/charts/cert-manager-v1.22.0.tgz" | sha256sum --check --strict
h31 install cert-manager "$C31_DIR/charts/cert-manager-v1.22.0.tgz" --namespace cert-manager --create-namespace \
  --set crds.enabled=true --set config.gatewayAPI.enabled=true --wait --timeout 5m
curl -fsSLo "$C31_DIR/istio.tar.gz" https://github.com/istio/istio/releases/download/1.32.2/istio-1.32.2-linux-amd64.tar.gz
echo "a9aedb1cc3ba5fb70bad60cc18799711ef3d7f51ddd1ab4c89b7c15cc375ff11  $C31_DIR/istio.tar.gz" | sha256sum --check --strict
tar -xzf "$C31_DIR/istio.tar.gz" -C "$C31_DIR" && C31_ISTIOCTL=$C31_DIR/istio-1.32.2/bin/istioctl && "$C31_ISTIOCTL" version --remote=false
"$C31_ISTIOCTL" install --kubeconfig "$C31_DIR/kubeconfig" -y --set profile=minimal
k31 get gatewayclass
c31_mem
echo "platform elapsed: ${SECONDS}s"
```

### Task 5: Terminate TLS at a Gateway with a cert-manager certificate

```bash
k31 apply -f - <<'EOF'
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata:
  name: selfsigned
spec:
  selfSigned: {}
---
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: lab-root-ca
  namespace: cert-manager
spec:
  isCA: true
  commonName: ckne-lab-root-ca
  secretName: lab-root-ca
  privateKey:
    algorithm: ECDSA
    size: 256
  issuerRef:
    name: selfsigned
    kind: ClusterIssuer
    group: cert-manager.io
---
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata:
  name: lab-ca
spec:
  ca:
    secretName: lab-root-ca
EOF
k31 -n cert-manager wait --for=condition=Ready certificate/lab-root-ca --timeout=120s && k31 wait --for=condition=Ready clusterissuer/lab-ca --timeout=120s
k31 -n cert-manager get secret lab-root-ca -o jsonpath='{.data.ca\.crt}' | base64 -d > "$C31_DIR/lab-ca.crt" && grep -c 'BEGIN CERTIFICATE' "$C31_DIR/lab-ca.crt"
k31 create namespace edge && k31 create namespace certs
k31 apply -f - <<EOF
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: backend-tls
  namespace: edge
spec:
  secretName: backend-tls
  dnsNames:
  - backend.edge.svc.cluster.local
  issuerRef:
    name: lab-ca
    kind: ClusterIssuer
---
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: shared-tls
  namespace: certs
spec:
  secretName: shared-tls
  dnsNames:
  - shared.ckne.test
  issuerRef:
    name: lab-ca
    kind: ClusterIssuer
---
apiVersion: v1
kind: Pod
metadata:
  name: backend
  namespace: edge
  labels:
    app: backend
spec:
  containers:
  - name: backend
    image: $C31_AGNHOST
    args: ["netexec", "--http-port=8443", "--tls-cert-file=/tls/tls.crt", "--tls-private-key-file=/tls/tls.key"]
    volumeMounts:
    - name: tls
      mountPath: /tls
      readOnly: true
  volumes:
  - name: tls
    secret:
      secretName: backend-tls
---
apiVersion: v1
kind: Service
metadata:
  name: backend
  namespace: edge
spec:
  selector:
    app: backend
  ports:
  - port: 8443
---
apiVersion: v1
kind: Pod
metadata:
  name: edge-client
  namespace: edge
spec:
  containers:
  - name: client
    image: $C31_NETSHOOT
    command: ["sleep", "infinity"]
---
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: edge
  namespace: edge
  annotations:
    cert-manager.io/cluster-issuer: lab-ca
    networking.istio.io/service-type: ClusterIP
spec:
  gatewayClassName: istio
  listeners:
  - name: https
    hostname: gw.ckne.test
    port: 443
    protocol: HTTPS
    tls:
      mode: Terminate
      certificateRefs:
      - name: edge-gw-tls
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: backend
  namespace: edge
spec:
  parentRefs:
  - name: edge
  hostnames:
  - gw.ckne.test
  - shared.ckne.test
  rules:
  - backendRefs:
    - name: backend
      port: 8443
EOF
c31_gw_cert() { k31 -n edge get certificate edge-gw-tls >/dev/null 2>&1; }
c31_wait 120 "cert-manager created Certificate edge-gw-tls from the Gateway annotation" c31_gw_cert || { k31 -n cert-manager logs deploy/cert-manager --tail=40; c31_diag; }
k31 -n edge wait --for=condition=Ready certificate/edge-gw-tls certificate/backend-tls --timeout=120s && k31 -n certs wait --for=condition=Ready certificate/shared-tls --timeout=120s
k31 -n edge get certificate edge-gw-tls -o jsonpath='{.spec.dnsNames}{" issuer="}{.spec.issuerRef.name}{"\n"}'
k31 -n edge wait --for=condition=Programmed gateway/edge --timeout=300s || c31_diag
k31 -n edge wait --for=condition=Ready pod --all --timeout=300s || c31_diag
k31 -n edge get gateway edge -o jsonpath='{range .status.addresses[*]}{.type}={.value}{"\n"}{end}'
C31_GW_IP=$(k31 -n edge get service edge-istio -o jsonpath='{.spec.clusterIP}') && echo "gateway Service ClusterIP: $C31_GW_IP"
k31 -n edge exec -i edge-client -- sh -c 'cat > /tmp/lab-ca.crt' < "$C31_DIR/lab-ca.crt"
c31_gw() {  # usage: c31_gw <host> <path>; prints body and code
  k31 -n edge exec edge-client -- curl -sS --max-time 10 --cacert /tmp/lab-ca.crt --resolve "$1:443:$C31_GW_IP" -w ' (HTTP %{http_code})\n' "https://$1$2"
}
c31_handshake() {
  k31 -n edge exec edge-client -- curl -sS -v -o /dev/null --max-time 10 --cacert /tmp/lab-ca.crt \
    --resolve "gw.ckne.test:443:$C31_GW_IP" https://gw.ckne.test/hostname > "$C31_DIR/handshake.txt" 2>&1
  grep -qE 'OpenSSL verify result: 0|SSL certificate verify ok' "$C31_DIR/handshake.txt"
}
c31_wait 120 "verified TLS handshake with the gateway for gw.ckne.test" c31_handshake || {
  cat "$C31_DIR/handshake.txt"; k31 -n edge get gateway edge -o yaml; k31 -n edge get httproute backend -o yaml
  k31 -n edge get service edge-istio -o yaml; k31 -n edge logs deploy/edge-istio --tail=60; c31_diag; }
grep -E 'subjectAltName:|issuer:|OpenSSL verify result|SSL certificate verif|< HTTP/' "$C31_DIR/handshake.txt"
{ c31_gw gw.ckne.test /hostname || echo "curl exit $?"; } | tee "$C31_DIR/no-backend-tls.txt"
! grep -q '(HTTP 200)' "$C31_DIR/no-backend-tls.txt" && echo "plain HTTP to the TLS backend fails, as expected before BackendTLSPolicy"
```

### Task 6: Encrypt the gateway-to-backend hop with BackendTLSPolicy

```bash
k31 -n edge create configmap lab-ca --from-file=ca.crt="$C31_DIR/lab-ca.crt"
k31 apply -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: BackendTLSPolicy
metadata:
  name: backend-tls
  namespace: edge
spec:
  targetRefs:
  - group: ""
    kind: Service
    name: backend
  validation:
    caCertificateRefs:
    - group: ""
      kind: ConfigMap
      name: lab-ca
    hostname: backend.edge.svc.cluster.local
EOF
c31_backend_tls() { [[ $(c31_gw gw.ckne.test /hostname) == 'backend (HTTP 200)' ]]; }
c31_wait 120 "gateway reaches the backend over verified TLS" c31_backend_tls || { c31_gw gw.ckne.test /hostname; k31 -n edge get backendtlspolicy backend-tls -o yaml; false; }
c31_gw gw.ckne.test /hostname
k31 -n edge get backendtlspolicy backend-tls -o jsonpath='{range .status.ancestors[*].conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'
c31_istioctl() { "$C31_ISTIOCTL" --kubeconfig "$C31_DIR/kubeconfig" "$@"; }
c31_upstream_tls() {  # the gateway's Envoy cluster for the backend: SNI and SAN matchers
  local pod
  pod=$(k31 -n edge get pods -l gateway.networking.k8s.io/gateway-name=edge -o jsonpath='{.items[0].metadata.name}') &&
    c31_istioctl proxy-config cluster "$pod.edge" --fqdn backend.edge.svc.cluster.local -o json |
    jq -c '[.. | objects | to_entries[] | select(.key | test("^sni$|SubjectAltNames")) | {(.key): .value}]'
}
c31_upstream_tls
```

### Task 7: Reference a certificate in another namespace with ReferenceGrant

```bash
k31 -n edge patch gateway edge --type=json -p '[{"op":"add","path":"/spec/listeners/-","value":{"name":"https-shared","hostname":"shared.ckne.test","port":443,"protocol":"HTTPS","tls":{"mode":"Terminate","certificateRefs":[{"name":"shared-tls","namespace":"certs"}]}}}]'
c31_ref_reason() { k31 -n edge get gateway edge -o jsonpath='{.status.listeners[?(@.name=="https-shared")].conditions[?(@.type=="ResolvedRefs")].reason}'; }
c31_not_permitted() { [[ $(c31_ref_reason) == RefNotPermitted ]]; }
c31_wait 120 "listener https-shared reports RefNotPermitted" c31_not_permitted || { k31 -n edge get gateway edge -o yaml; false; }
k31 apply -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1beta1
kind: ReferenceGrant
metadata:
  name: edge-gateway-certs
  namespace: certs
spec:
  from:
  - group: gateway.networking.k8s.io
    kind: Gateway
    namespace: edge
  to:
  - group: ""
    kind: Secret
    name: shared-tls
EOF
c31_resolved() { [[ $(c31_ref_reason) == ResolvedRefs ]]; }
c31_wait 120 "listener https-shared resolves its certificate" c31_resolved || { k31 -n edge get gateway edge -o yaml; false; }
c31_shared() { [[ $(c31_gw shared.ckne.test /hostname) == 'backend (HTTP 200)' ]]; }
c31_wait 120 "shared.ckne.test served with the certs namespace certificate" c31_shared
k31 -n edge exec edge-client -- curl -sS -v -o /dev/null --max-time 10 --cacert /tmp/lab-ca.crt --resolve "shared.ckne.test:443:$C31_GW_IP" https://shared.ckne.test/hostname 2>&1 | grep -E 'subjectAltName:|issuer:|< HTTP/'
c31_mem
echo "gateway-tls elapsed: ${SECONDS}s"
```

### Task 7b: Pass TLS through to the backend with a TLSRoute

The route points at `backend-pt`, a second Service for the same Pod with no
`BackendTLSPolicy` attached. The last statements point the route at the
policied `backend` Service for comparison and print the result without
asserting it.

```bash
k31 -n edge expose pod backend --name=backend-pt --port=8443
k31 -n edge patch gateway edge --type=json -p '[{"op":"add","path":"/spec/listeners/-","value":{"name":"tls-passthrough","hostname":"backend.edge.svc.cluster.local","port":8443,"protocol":"TLS","tls":{"mode":"Passthrough"},"allowedRoutes":{"kinds":[{"kind":"TLSRoute"}]}}}]'
k31 apply -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: TLSRoute
metadata:
  name: backend-passthrough
  namespace: edge
spec:
  parentRefs:
  - name: edge
    sectionName: tls-passthrough
  hostnames:
  - backend.edge.svc.cluster.local
  rules:
  - backendRefs:
    - name: backend-pt
      port: 8443
EOF
c31_passthrough() {
  local body
  k31 -n edge exec edge-client -- curl -sS -v -o /dev/null --max-time 10 --cacert /tmp/lab-ca.crt \
    --resolve "backend.edge.svc.cluster.local:8443:$C31_GW_IP" https://backend.edge.svc.cluster.local:8443/hostname > "$C31_DIR/passthrough.txt" 2>&1
  body=$(k31 -n edge exec edge-client -- curl -sS --max-time 10 --cacert /tmp/lab-ca.crt \
    --resolve "backend.edge.svc.cluster.local:8443:$C31_GW_IP" https://backend.edge.svc.cluster.local:8443/hostname 2>&1) || true
  echo "body: $body" >> "$C31_DIR/passthrough.txt"
  grep -q 'subjectAltName: "backend.edge.svc.cluster.local" matches' "$C31_DIR/passthrough.txt" && [[ $body == backend ]]
}
c31_wait 180 "TLS passed through the gateway to the backend's own certificate" c31_passthrough || {
  cat "$C31_DIR/passthrough.txt"; k31 -n edge get tlsroute backend-passthrough -o yaml; k31 -n edge get gateway edge -o yaml; false; }
grep -E 'subjectAltName:|issuer:|OpenSSL verify result|^body:' "$C31_DIR/passthrough.txt"
k31 -n edge get tlsroute backend-passthrough -o jsonpath='{range .status.parents[*].conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'
k31 -n edge patch tlsroute backend-passthrough --type=json -p '[{"op":"replace","path":"/spec/rules/0/backendRefs/0/name","value":"backend"}]'
sleep 15 && echo "passthrough to the Service with a BackendTLSPolicy: $(k31 -n edge exec edge-client -- curl -sS --max-time 10 --cacert /tmp/lab-ca.crt --resolve "backend.edge.svc.cluster.local:8443:$C31_GW_IP" https://backend.edge.svc.cluster.local:8443/hostname 2>&1 | tr '\n' ' ')"
k31 -n edge patch tlsroute backend-passthrough --type=json -p '[{"op":"replace","path":"/spec/rules/0/backendRefs/0/name","value":"backend-pt"}]'
c31_wait 120 "passthrough restored through backend-pt" c31_passthrough
```

### Task 8: Require mTLS and authorize Pods by identity with Istio

```bash
k31 create namespace mesh && k31 label namespace mesh istio-injection=enabled && k31 create namespace legacy
k31 apply -f - <<EOF
apiVersion: v1
kind: ServiceAccount
metadata:
  name: api
  namespace: mesh
---
apiVersion: v1
kind: ServiceAccount
metadata:
  name: client-a
  namespace: mesh
---
apiVersion: v1
kind: ServiceAccount
metadata:
  name: client-b
  namespace: mesh
---
apiVersion: v1
kind: Pod
metadata:
  name: api
  namespace: mesh
  labels:
    app: api
spec:
  serviceAccountName: api
  containers:
  - name: api
    image: $C31_AGNHOST
    args: ["netexec", "--http-port=8080"]
---
apiVersion: v1
kind: Service
metadata:
  name: api
  namespace: mesh
spec:
  selector:
    app: api
  ports:
  - name: http
    port: 8080
---
apiVersion: v1
kind: Pod
metadata:
  name: client-a
  namespace: mesh
spec:
  serviceAccountName: client-a
  containers:
  - name: client
    image: $C31_NETSHOOT
    command: ["sleep", "infinity"]
---
apiVersion: v1
kind: Pod
metadata:
  name: client-b
  namespace: mesh
spec:
  serviceAccountName: client-b
  containers:
  - name: client
    image: $C31_NETSHOOT
    command: ["sleep", "infinity"]
---
apiVersion: v1
kind: Pod
metadata:
  name: legacy
  namespace: legacy
spec:
  containers:
  - name: client
    image: $C31_NETSHOOT
    command: ["sleep", "infinity"]
EOF
k31 -n mesh wait --for=condition=Ready pod --all --timeout=300s && k31 -n legacy wait --for=condition=Ready pod --all --timeout=300s || c31_diag
k31 -n mesh get pods -o custom-columns=NAME:.metadata.name,CONTAINERS:.spec.containers[*].name
c31_call() {  # usage: c31_call <ns> <pod> <path> [curl args...]
  local ns=$1 pod=$2 path=$3
  shift 3
  k31 -n "$ns" exec "$pod" -c client -- curl -sS --max-time 5 -w ' (HTTP %{http_code})\n' "$@" "http://api.mesh:8080$path"
}
c31_expect() {  # usage: c31_expect <n> <expected text> <ns> <pod> <path> [curl args...]; n consecutive calls must all show it
  local n=$1 want=$2 i out
  shift 2
  for ((i = 1; i <= n; i++)); do
    out=$(c31_call "$@" 2>&1) || true
    [[ $out == *"$want"* ]] || { echo "call $i of $n: $out"; return 1; }
  done
  echo "$n of $n calls: $want"
}
c31_sequence() {  # usage: c31_sequence <ns> <pod> <path> [curl args...]; HTTP codes of 12 calls one second apart (observation)
  local i codes=""
  for ((i = 0; i < 12; i++)); do
    codes+="$(c31_call "$@" 2>/dev/null | grep -oE 'HTTP [0-9]{3}' | cut -d' ' -f2) "
    sleep 1
  done
  echo "codes right after the change: $codes"
}
c31_draining() {  # listener filter chains the api sidecar is still draining (observation)
  k31 -n mesh exec api -c istio-proxy -- curl -s localhost:15000/stats | grep -E 'listener_manager\.(total_filter_chains_draining|total_listeners_draining)' || true
}
c31_wait 120 "before STRICT, plaintext from outside the mesh is accepted" c31_expect 3 'api (HTTP 200)' legacy legacy /hostname
k31 -n mesh apply -f - <<'EOF'
apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata:
  name: default
spec:
  mtls:
    mode: STRICT
EOF
c31_wait 180 "plaintext from outside the mesh rejected on 10 consecutive calls" c31_expect 10 '(HTTP 000)' legacy legacy /hostname
if c31_call legacy legacy /hostname; then echo "UNEXPECTED: plaintext accepted"; false; else echo "legacy plaintext rejected (curl exit $?)"; fi
c31_call mesh client-a '/header?key=X-Forwarded-Client-Cert' | tee "$C31_DIR/xfcc.txt"
grep -q 'URI=spiffe://cluster.local/ns/mesh/sa/client-a' "$C31_DIR/xfcc.txt" && echo "server sidecar saw client-a's SPIFFE identity over mTLS"
c31_istioctl x describe pod api -n mesh || echo "istioctl x describe exited $?"
k31 -n mesh apply -f - <<'EOF'
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata:
  name: api-allow
spec:
  selector:
    matchLabels:
      app: api
  action: ALLOW
  rules:
  - from:
    - source:
        principals: ["cluster.local/ns/mesh/sa/client-a"]
    to:
    - operation:
        methods: ["GET"]
        paths: ["/hostname", "/header"]
EOF
c31_sequence mesh client-b /hostname
c31_draining
c31_wait 180 "client-b denied by the ALLOW policy on 10 consecutive calls" c31_expect 10 'RBAC: access denied (HTTP 403)' mesh client-b /hostname
c31_wait 120 "10 consecutive calls show: api (HTTP 200)" c31_expect 10 'api (HTTP 200)' mesh client-a /hostname
c31_wait 120 "10 consecutive calls show: RBAC: access denied (HTTP 403)" c31_expect 10 'RBAC: access denied (HTTP 403)' mesh client-a '/echo?msg=hi'
c31_wait 120 "10 consecutive calls show: URI=spiffe://cluster.local/ns/mesh/sa/client-a" c31_expect 10 'URI=spiffe://cluster.local/ns/mesh/sa/client-a' mesh client-a '/header?key=X-Forwarded-Client-Cert' && echo "the ALLOW path /header matched a request carrying a query string"
k31 -n mesh apply -f - <<'EOF'
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata:
  name: api-deny-debug
spec:
  selector:
    matchLabels:
      app: api
  action: DENY
  rules:
  - to:
    - operation:
        paths: ["/hostname"]
    when:
    - key: request.headers[x-debug]
      values: ["true"]
EOF
c31_sequence mesh client-a /hostname -H 'x-debug: true'
c31_draining
c31_wait 180 "DENY overrides the matching ALLOW on 10 consecutive calls" c31_expect 10 'RBAC: access denied (HTTP 403)' mesh client-a /hostname -H 'x-debug: true'
c31_wait 120 "10 consecutive calls show: api (HTTP 200)" c31_expect 10 'api (HTTP 200)' mesh client-a /hostname
```

### Task 9: Validate end-user JWTs with RequestAuthentication

Task 8's authorization policies are removed first, so this task shows what
`RequestAuthentication` does on its own and what the `requestPrincipals`
rule adds.

```bash
k31 -n mesh delete authorizationpolicy api-allow api-deny-debug
c31_wait 180 "with no AuthorizationPolicy, client-b reaches /hostname" c31_expect 10 'api (HTTP 200)' mesh client-b /hostname
curl -fsSLo "$C31_DIR/jwks.json" https://raw.githubusercontent.com/istio/istio/1.32.2/security/tools/jwt/samples/jwks.json
curl -fsSLo "$C31_DIR/demo.jwt" https://raw.githubusercontent.com/istio/istio/1.32.2/security/tools/jwt/samples/demo.jwt
printf '%s  %s\n' 140682cf86b98a53c51b10d42b8047027d412608bd8663964670c0708746e020 "$C31_DIR/jwks.json" 040a3ece426701f8bb68540cb81844971f78b0ef6815af58d440a0e0d75e80d5 "$C31_DIR/demo.jwt" | sha256sum --check --strict
C31_TOKEN=$(tr -d '\n' < "$C31_DIR/demo.jwt") && C31_JWKS=$(tr -d '\n' < "$C31_DIR/jwks.json")
k31 -n mesh apply -f - <<EOF
apiVersion: security.istio.io/v1
kind: RequestAuthentication
metadata:
  name: api-jwt
spec:
  selector:
    matchLabels:
      app: api
  jwtRules:
  - issuer: testing@secure.istio.io
    jwks: '$C31_JWKS'
EOF
c31_wait 180 "RequestAuthentication rejects a malformed token" c31_expect 10 'Jwt header is an invalid JSON (HTTP 401)' mesh client-b /hostname -H 'Authorization: Bearer not.a.token'
c31_wait 120 "RequestAuthentication alone still lets a call without a token through" c31_expect 10 'api (HTTP 200)' mesh client-b /hostname
c31_wait 120 "the sample token is accepted" c31_expect 10 'api (HTTP 200)' mesh client-b /hostname -H "Authorization: Bearer $C31_TOKEN"
k31 -n mesh apply -f - <<'EOF'
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata:
  name: api-jwt-hostname
spec:
  selector:
    matchLabels:
      app: api
  action: ALLOW
  rules:
  - from:
    - source:
        requestPrincipals: ["testing@secure.istio.io/testing@secure.istio.io"]
    to:
    - operation:
        paths: ["/hostname"]
EOF
c31_sequence mesh client-b /hostname
c31_draining
c31_wait 180 "a call without a token is denied once requestPrincipals is required" c31_expect 10 'RBAC: access denied (HTTP 403)' mesh client-b /hostname
c31_wait 120 "the sample token is still allowed" c31_expect 10 'api (HTTP 200)' mesh client-b /hostname -H "Authorization: Bearer $C31_TOKEN"
c31_wait 120 "a malformed token is still rejected" c31_expect 10 'Jwt header is an invalid JSON (HTTP 401)' mesh client-b /hostname -H 'Authorization: Bearer not.a.token'
c31_mem
echo "istio-security elapsed: ${SECONDS}s"
```

### Task 10: Check what the gateway verifies on the backend hop

The first check records what Istio's gateway does with a `hostname` the
backend certificate lacks; it prints the gateway Envoy cluster's TLS settings
and the answer from a fresh gateway Pod without asserting the outcome. The
second and third checks assert that a name missing from `subjectAltNames` and a
certificate from another CA each break the hop on a fresh gateway Pod, and that
the gateway counted the matching TLS verification failure.

```bash
c31_gw_stat() {  # usage: c31_gw_stat <stat suffix>; sum of that stat over the gateway's backend clusters
  local pod
  pod=$(k31 -n edge get pods -l gateway.networking.k8s.io/gateway-name=edge -o jsonpath='{.items[0].metadata.name}') &&
    k31 -n edge exec "$pod" -- curl -s localhost:15000/stats |
    awk -v s="backend.edge.svc.cluster.local.$1:" 'index($1, s) { n += $2 } END { print n + 0 }'
}
c31_gw_fails() {  # 10 consecutive gateway calls must not answer 200
  local i out
  for i in 1 2 3 4 5 6 7 8 9 10; do
    out=$(c31_gw gw.ckne.test /hostname 2>&1) || true
    [[ $out != *'(HTTP 200)'* ]] || { echo "call $i of 10: $out"; return 1; }
  done
  echo "10 of 10 calls: $out"
}
c31_fresh_gateway() { k31 -n edge delete pod -l gateway.networking.k8s.io/gateway-name=edge --wait=true >/dev/null && k31 -n edge rollout status deployment/edge-istio --timeout=180s; }
c31_policy_programmed() { [[ $(c31_upstream_tls) == *"$1"* ]]; }
k31 -n edge patch backendtlspolicy backend-tls --type=merge -p '{"spec":{"validation":{"hostname":"wrong.edge.svc.cluster.local"}}}'
c31_wait 120 "the gateway's Envoy carries the wrong hostname" c31_policy_programmed wrong.edge.svc.cluster.local || { c31_upstream_tls; false; }
c31_fresh_gateway && sleep 5
echo "hostname-only mismatch, Envoy TLS settings: $(c31_upstream_tls)"
echo "hostname-only mismatch, fresh gateway answer: $(c31_gw gw.ckne.test /hostname 2>&1)"
k31 -n edge patch backendtlspolicy backend-tls --type=merge -p '{"spec":{"validation":{"hostname":"backend.edge.svc.cluster.local","subjectAltNames":[{"type":"Hostname","hostname":"wrong.edge.svc.cluster.local"}]}}}'
c31_wait 120 "the gateway's Envoy carries the right SNI again" c31_policy_programmed '"sni":"backend.edge.svc.cluster.local"' || { c31_upstream_tls; false; }
sleep 10 && c31_fresh_gateway && sleep 5
echo "subjectAltNames mismatch, Envoy TLS settings: $(c31_upstream_tls)"
c31_wait 120 "a fresh gateway refuses a backend certificate without the subjectAltNames name" c31_gw_fails
c31_san=$(c31_gw_stat ssl.fail_verify_san) && echo "gateway ssl.fail_verify_san: $c31_san" && [[ $c31_san -gt 0 ]]
k31 -n edge patch backendtlspolicy backend-tls --type=json -p '[{"op":"remove","path":"/spec/validation/subjectAltNames"}]'
k31 apply -f - <<'EOF'
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: other-root-ca
  namespace: cert-manager
spec:
  isCA: true
  commonName: ckne-other-root-ca
  secretName: other-root-ca
  privateKey:
    algorithm: ECDSA
    size: 256
  issuerRef:
    name: selfsigned
    kind: ClusterIssuer
    group: cert-manager.io
EOF
k31 -n cert-manager wait --for=condition=Ready certificate/other-root-ca --timeout=120s
k31 -n cert-manager get secret other-root-ca -o jsonpath='{.data.ca\.crt}' | base64 -d > "$C31_DIR/other-ca.crt" && k31 -n edge create configmap other-ca --from-file=ca.crt="$C31_DIR/other-ca.crt"
k31 -n edge patch backendtlspolicy backend-tls --type=merge -p '{"spec":{"validation":{"caCertificateRefs":[{"group":"","kind":"ConfigMap","name":"other-ca"}]}}}'
sleep 10 && c31_fresh_gateway
c31_wait 120 "a fresh gateway refuses a backend certificate from another CA" c31_gw_fails || { c31_upstream_tls; false; }
c31_ca=$(c31_gw_stat ssl.fail_verify_error) && echo "gateway ssl.fail_verify_error: $c31_ca" && [[ $c31_ca -gt 0 ]]
k31 -n edge patch backendtlspolicy backend-tls --type=merge -p '{"spec":{"validation":{"caCertificateRefs":[{"group":"","kind":"ConfigMap","name":"lab-ca"}]}}}'
sleep 10 && c31_fresh_gateway
c31_wait 120 "hop restored with the lab CA" c31_backend_tls
c31_gw gw.ckne.test /hostname
```

### Task 11: Record the image digests that ran

```bash
k31 get pods -A -o jsonpath='{range .items[*]}{range .status.containerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{end}' | sort -u
c31_mem
echo "peak host memory in use since Setup: $(<"$C31_DIR/peak-host-mib") MiB"
```

### Cleanup

```bash
trap - EXIT
c31_cleanup
[[ -z $(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters | grep -x "$C31_NAME") ]] && echo "canary cluster deleted"
cd / && rm -rf "$C31_DIR" && unset C31_DIR && echo "total elapsed: ${SECONDS}s"
```
