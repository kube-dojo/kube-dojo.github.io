---
title: "Module 3.1: Network Policies, Gateway TLS, Encryption & Pod AuthN/AuthZ"
slug: k8s/ckne/part3-security-observability-mock/module-3.1-gateway-tls-encryption-and-pod-authn-authz
sidebar:
  order: 41
---

## Hands-On Exercise

This exercise follows the module on one disposable two-node kind cluster. You read Pod traffic off the wire, encrypt it, restrict it by identity, HTTP path and DNS name, serve a certificate from cert-manager on a Gateway, encrypt and verify the hop behind it, and then decide which workload and which token may call which path. Each task states the results to expect. The repository's lab harness runs every block of this exercise and checks the main results on a hosted Linux runner, with kind v0.33.0, the pinned Kubernetes 1.37.0 node image and the runner's Helm (3.22.1 when this page was written). Record what your cluster shows; when it differs, the difference is the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

You need an x86-64 Linux machine with Docker and a running daemon, kind v0.33.0, a `kubectl` client from 1.36 to 1.38 (inside the one-minor skew of the 1.37 node image), Helm 3.22 or a later 3.x release, `curl`, `tar`, `sha256sum`, and network access to the Helm repositories, the container registries, GitHub and `kubernetes.io`. The nodes share your machine's kernel, which must support WireGuard. The exercise has run only on Linux amd64 with Helm 3.22.1; Helm 4, arm64 and Docker Desktop are untested, and the block refuses Helm 4 and other platforms. Use one Bash session for the whole exercise. Give Docker at least 4 CPUs and 8 GB of memory. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block refuses to run if this shell already records a lab cluster, if the platform, the `kubectl` client or Helm is outside the supported range, or if Docker reports no daemon ID. Each refusal prints its reason and leaves the block with a non-zero status. It then makes a private directory with `mktemp -d`, derives the cluster name from that directory's random suffix, writes the Docker daemon ID to a `docker-id` file before creating anything (so Cleanup can refuse to run against a different daemon), and creates a two-node cluster from the `kindest/node:v1.37.0` image pinned by the digest recorded in `docs/pins/kubernetes.yaml`. The kind configuration sets `disableDefaultCNI: true`, so kind installs no network plugin; it keeps kube-proxy. The cluster's kubeconfig is written only into the run directory.

Four helpers keep the later blocks short. `seclab`, `seclab_helm` and `seclab_istioctl` run `kubectl`, `helm` and `istioctl` with this run's kubeconfig and context. `seclab_until` repeats one request from a client Pod until the wanted HTTP status has come back a given number of times in a row, and gives up after three minutes. You need it because a changed policy reaches each data path a moment after the API server accepts it.

```bash
seclab() {
  command kubectl --kubeconfig "${SECLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$SECLAB_DIR/cache" --context "kind-${SECLAB_CLUSTER:?run the Setup block first}" "$@"
}
seclab_helm() {
  HELM_CACHE_HOME="${SECLAB_DIR:?run the Setup block first}/helm/cache" \
    HELM_CONFIG_HOME="$SECLAB_DIR/helm/config" HELM_DATA_HOME="$SECLAB_DIR/helm/data" \
    command helm --kubeconfig "$SECLAB_DIR/kubeconfig" \
    --kube-context "kind-${SECLAB_CLUSTER:?run the Setup block first}" "$@"
}
seclab_istioctl() {
  "${SECLAB_DIR:?run the Setup block first}/files/istio-1.32.2/bin/istioctl" \
    --kubeconfig "$SECLAB_DIR/kubeconfig" --context "kind-${SECLAB_CLUSTER:?run the Setup block first}" "$@"
}
seclab_get() {  # usage: seclab_get <namespace> <pod> <url> [curl options]; prints the body and the HTTP status (000: no HTTP response)
  local ns=$1 pod=$2 url=$3; shift 3
  seclab -n "$ns" exec "$pod" -c client -- curl -sS --max-time 4 -w ' (HTTP %{http_code})\n' "$@" "$url"
}
seclab_until() {  # usage: seclab_until <HTTP status> <calls in a row> <namespace> <pod> <url> [curl options]
  local want=$1 need=$2 got='' row=0 deadline=$((SECONDS + 180)); shift 2
  : "${SECLAB_DIR:?run the Setup block first}"
  while (( row < need )); do
    got=$(seclab_get "$@" 2>/dev/null | tail -n 1)
    if [[ $got == *"(HTTP $want)" ]]; then row=$((row + 1))
    elif (( SECONDS >= deadline )); then echo "gave up after 3 minutes: wanted HTTP $want, last answer: ${got:-none}" >&2; return 1
    else row=0; sleep 1; fi
  done
  echo "$need calls in a row: HTTP $want"
}
seclab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
seclab_helm_version=$(helm version --template '{{.Version}}' 2>/dev/null)
seclab_missing=$(for seclab_tool in docker kind curl tar sha256sum; do command -v "$seclab_tool" >/dev/null || printf '%s ' "$seclab_tool"; done)
if [[ -n ${SECLAB_CREATED:-} || -n ${SECLAB_DIR:-} ]]; then
  echo "This shell already has Setup state for '${SECLAB_CLUSTER:-unknown}'. Follow the Cleanup block if SECLAB_CREATED is true or the failed-Setup recovery instructions below otherwise." >&2; false
elif [[ $(uname -sm) != 'Linux x86_64' ]]; then
  echo "This lab downloads Linux x86-64 tools and reads the node's own interfaces; $(uname -sm) is not supported." >&2; false
elif [[ -n $seclab_missing ]]; then
  echo "Missing tools: ${seclab_missing}- install them first." >&2; false
elif [[ -z $seclab_minor || $seclab_minor -lt 36 || $seclab_minor -gt 38 ]]; then
  echo "kubectl client minor '${seclab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif [[ ! $seclab_helm_version =~ ^v3\.(2[2-9]|[3-9][0-9])\. ]]; then
  echo "Helm '${seclab_helm_version:-not found}' is not 3.22 or a later 3.x release; install a supported Helm first." >&2; false
elif ! SECLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $SECLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset SECLAB_DOCKER_ID; false
else
  SECLAB_DIR=$(mktemp -d /tmp/ckne-seclab.XXXXXXXX) &&
    SECLAB_CLUSTER=ckne-seclab-$(printf %s "${SECLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$SECLAB_DOCKER_ID" > "$SECLAB_DIR/docker-id" &&
    printf 'SECLAB_DIR=%s\nSECLAB_CLUSTER=%s\n%s\n' "$SECLAB_DIR" "$SECLAB_CLUSTER" 'SECLAB_DOCKER_ID=$(<"$SECLAB_DIR/docker-id")' &&
    mkdir "$SECLAB_DIR/files" &&
    cat > "$SECLAB_DIR/files/kind.yaml" <<'EOF' &&
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
networking:
  disableDefaultCNI: true
nodes:
- role: control-plane
- role: worker
EOF
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$SECLAB_CLUSTER" --kubeconfig "$SECLAB_DIR/kubeconfig" \
      --config "$SECLAB_DIR/files/kind.yaml" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    SECLAB_CREATED=true &&
    SECLAB_CP=$SECLAB_CLUSTER-control-plane && SECLAB_WORKER=$SECLAB_CLUSTER-worker &&
    [[ $(KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name "$SECLAB_CLUSTER" | LC_ALL=C sort | tr '\n' ' ') == "$SECLAB_CP $SECLAB_WORKER " ]] &&
    seclab version && echo "helm $seclab_helm_version" &&
    seclab get nodes
fi
```

Continue only when the block printed the `SECLAB_DIR=...`, `SECLAB_CLUSTER=...` and `SECLAB_DOCKER_ID=...` lines, a server version of `v1.37.0`, and two nodes, `<cluster name>-control-plane` and `<cluster name>-worker`, both `NotReady`. NotReady is expected: there is no network plugin yet. The node check expects exactly those two node names; if it or a later line of the block fails, the cluster is still this run's and the Cleanup block below removes it. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run directory with `rm -f "$SECLAB_DIR/files/kind.yaml"; rmdir "$SECLAB_DIR/files"; kept_id=$(<"$SECLAB_DIR/docker-id"); rm -f "$SECLAB_DIR/docker-id" && rmdir "$SECLAB_DIR" && unset SECLAB_DIR SECLAB_CLUSTER SECLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$SECLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$SECLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. **Lesson advice.** Do not assume that a failed `kind create cluster` removed what it started; check for the cluster before you clean up. If `kind get clusters` itself fails, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed and you know that this Setup run created the cluster, run `SECLAB_CREATED=true` and then the Cleanup block below. If you cannot establish that this run created the cluster, leave it alone. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$SECLAB_DIR/kubeconfig" "$SECLAB_DIR/files/kind.yaml"; rmdir "$SECLAB_DIR/files"; kept_id=$(<"$SECLAB_DIR/docker-id"); rm -f "$SECLAB_DIR/docker-id" && rmdir "$SECLAB_DIR" && unset SECLAB_DIR SECLAB_CLUSTER SECLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$SECLAB_DIR/docker-id"; false; }`.

The helpers never fall back to another cluster. A new terminal does not have them, so Bash prints `command not found`. When they exist but `SECLAB_DIR` or `SECLAB_CLUSTER` is unset, Bash names the missing variable, prints `run the Setup block first`, and does not run that command.

### Task 1: Read Pod Traffic off the Wire, Then Encrypt It

Install Cilium without encryption first, so that you can see what WireGuard changes. Then place a server on the worker, a client on the control-plane node, and a Pod with `tcpdump` in the worker's own network namespace.

```bash
seclab_helm install cilium cilium --repo https://helm.cilium.io/ --version 1.20.6 \
  --namespace kube-system --set ipam.mode=kubernetes --set operator.replicas=1
seclab -n kube-system rollout status daemonset/cilium --timeout=300s
seclab wait --for=condition=Ready node --all --timeout=300s
seclab create namespace wire
seclab -n wire apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: server
spec:
  nodeSelector:
    kubernetes.io/hostname: ${SECLAB_WORKER:?run the Setup block first}
  containers:
  - name: server
    image: registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062
    args: ["netexec", "--http-port=8080"]
---
apiVersion: v1
kind: Pod
metadata:
  name: client
spec:
  nodeSelector:
    kubernetes.io/hostname: ${SECLAB_CP:?run the Setup block first}
  tolerations:
  - {key: node-role.kubernetes.io/control-plane, operator: Exists, effect: NoSchedule}
  containers:
  - name: client
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
    command: ["sleep", "infinity"]
---
apiVersion: v1
kind: Pod
metadata:
  name: capture
spec:
  hostNetwork: true
  nodeSelector:
    kubernetes.io/hostname: ${SECLAB_WORKER:?run the Setup block first}
  containers:
  - name: tcpdump
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
    command: ["sleep", "infinity"]
    securityContext:
      privileged: true
EOF
seclab -n wire wait --for=condition=Ready pod --all --timeout=300s
SECLAB_SERVER_IP=$(seclab -n wire get pod server -o jsonpath='{.status.podIP}') && echo "server Pod: $SECLAB_SERVER_IP"
```

Expected results: `STATUS: deployed`, both nodes `condition met`, three Pods `condition met`, and the server's Pod address.

Define two capture helpers and take the first capture. `seclab_watch` starts a 15-second capture on one of the worker's interfaces in the background and returns once `tcpdump` listens. `seclab_seen` counts the lines of a saved capture that contain a text.

```bash
seclab_watch() {  # usage: seclab_watch <interface> <file name> <filter>
  local try
  seclab -n wire exec capture -- timeout 15 tcpdump -l -A -nn -i "$1" "$3" \
    > "${SECLAB_DIR:?run the Setup block first}/files/$2" 2>&1 &
  SECLAB_WATCH+=("$!")
  for try in {1..20}; do grep -aq 'listening on' "$SECLAB_DIR/files/$2" && return; sleep 0.5; done
  echo "tcpdump did not start on $1" >&2; return 1
}
seclab_watched() { wait "${SECLAB_WATCH[@]}"; SECLAB_WATCH=(); }  # waits for the running captures to end
seclab_seen() { grep -acF -- "$1" "${SECLAB_DIR:?run the Setup block first}/files/$2" || true; }  # usage: seclab_seen <text> <file name>
SECLAB_WATCH=()
seclab_until 200 1 wire client "http://$SECLAB_SERVER_IP:8080/hostname"
seclab_watch eth0 before-eth0.txt 'udp port 8472 or tcp port 8080'
seclab_get wire client "http://$SECLAB_SERVER_IP:8080/echo?msg=wire-secret"
seclab_watched
echo "eth0 before encryption: $(seclab_seen wire-secret before-eth0.txt) lines show the message"
grep -a -m 2 -F "$SECLAB_SERVER_IP.8080" "$SECLAB_DIR/files/before-eth0.txt"
```

Expected results: the server echoes `wire-secret` with `HTTP 200`, and at least one line of the capture shows the same text. The Pods' addresses are visible too, inside VXLAN packets between the nodes. Anyone who can read that network can read the request.

Turn WireGuard on. The value changes the agent's configuration, and each agent reads it when it starts, so restart them. **Predict first:** the next block captures on `eth0` and on Cilium's WireGuard device `cilium_wg0` at the same time. Where will the message appear?

```bash
seclab_helm upgrade cilium cilium --repo https://helm.cilium.io/ --version 1.20.6 \
  --namespace kube-system --reuse-values --set encryption.enabled=true --set encryption.type=wireguard
seclab -n kube-system rollout restart daemonset/cilium
seclab -n kube-system rollout status daemonset/cilium --timeout=300s
seclab_peers() {  # prints one line per node: the agent's encryption status
  local pod
  for pod in $(seclab -n kube-system get pods -l k8s-app=cilium -o name); do
    seclab -n kube-system exec "$pod" -c cilium-agent -- cilium-dbg status | grep Encryption
  done
}
for seclab_try in {1..60}; do [[ $(seclab_peers 2>/dev/null | grep -c 'Peers: 1') -eq 2 ]] && break; sleep 3; done
seclab_peers
seclab -n kube-system exec daemonset/cilium -c cilium-agent -- cilium-dbg encrypt status
seclab_until 200 5 wire client "http://$SECLAB_SERVER_IP:8080/hostname"
seclab_watch eth0 after-eth0.txt 'udp port 51871 or udp port 8472 or tcp port 8080'
seclab_watch cilium_wg0 after-wg0.txt 'udp port 8472'
seclab_get wire client "http://$SECLAB_SERVER_IP:8080/echo?msg=wire-secret"
seclab_watched
echo "eth0 after encryption: $(seclab_seen wire-secret after-eth0.txt) lines show the message, $(seclab_seen "$SECLAB_SERVER_IP.8080" after-eth0.txt) packets name the server Pod, $(seclab_seen '.51871 >' after-eth0.txt) are WireGuard packets"
echo "cilium_wg0 after encryption: $(seclab_seen wire-secret after-wg0.txt) lines show the message"
```

Expected results: both agents report `Encryption: Wireguard` with `Peers: 1`, one peer for each other node. On `eth0`, no line shows the message and no packet names the server Pod; only UDP port 51871 is left for this traffic. The same request is readable on `cilium_wg0`.

<details>
<summary>Solution notes for Task 1</summary>

`cilium_wg0` is where Cilium hands a packet to WireGuard, so a capture there shows the traffic before encryption (or after decryption), still inside VXLAN. That is not a leak. The proof is the pair of captures: readable on `cilium_wg0`, unreadable on the interface that leaves the node. `Peers: 1` alone proves only that the peer is configured.

You may still see a few packets on UDP port 8472 in `after-eth0.txt`. They belong to the nodes themselves, for example Cilium's health checks from a node to a remote Pod address. By default Cilium encrypts Pod-to-Pod traffic only.

</details>

### Task 2: Allow Traffic by Identity, Then by HTTP Path

Run an API and three clients in one namespace. The labels, not the names, decide what a policy applies to.

```bash
seclab create namespace shop
seclab -n shop apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: api
  labels: {app: api}
spec:
  containers:
  - name: api
    image: registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062
    args: ["netexec", "--http-port=8080"]
---
apiVersion: v1
kind: Service
metadata:
  name: api
spec:
  selector: {app: api}
  ports: [{port: 8080}]
---
apiVersion: v1
kind: Pod
metadata:
  name: frontend
  labels: {role: frontend}
spec:
  containers:
  - name: client
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
    command: ["sleep", "infinity"]
---
apiVersion: v1
kind: Pod
metadata:
  name: other
  labels: {role: other}
spec:
  containers:
  - name: client
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
    command: ["sleep", "infinity"]
---
apiVersion: v1
kind: Pod
metadata:
  name: reports
  labels: {role: reports}
spec:
  containers:
  - name: client
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
    command: ["sleep", "infinity"]
EOF
seclab -n shop wait --for=condition=Ready pod --all --timeout=300s
seclab_until 200 3 shop other http://api:8080/hostname
cat > "${SECLAB_DIR:?run the Setup block first}/files/api-l4.yaml" <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-l4
spec:
  podSelector:
    matchLabels: {app: api}
  policyTypes: ["Ingress"]
  ingress:
  - from:
    - podSelector:
        matchLabels: {role: frontend}
    ports:
    - {protocol: TCP, port: 8080}
EOF
seclab -n shop apply -f "$SECLAB_DIR/files/api-l4.yaml"
seclab_until 000 3 shop other http://api:8080/hostname
seclab_get shop frontend 'http://api:8080/echo?msg=any-path'
```

Expected results: `other` reaches the API before the policy (`HTTP 200`) and gets no answer after it (`HTTP 000`: `curl` times out, because the packets are dropped). `frontend` still reaches it, on any path.

Now replace it with a policy that reads HTTP. It allows the same client, but only `GET /hostname`.

```bash
seclab -n shop delete networkpolicy api-l4
seclab -n shop apply -f - <<'EOF'
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata:
  name: api-l7
spec:
  endpointSelector:
    matchLabels: {app: api}
  ingress:
  - fromEndpoints:
    - matchLabels: {role: frontend}
    toPorts:
    - ports:
      - {port: "8080", protocol: TCP}
      rules:
        http:
        - {method: GET, path: "/hostname"}
EOF
seclab_until 403 5 shop frontend 'http://api:8080/echo?msg=any-path'
seclab_get shop frontend 'http://api:8080/echo?msg=any-path'
seclab_get shop frontend http://api:8080/hostname
seclab_until 000 3 shop other http://api:8080/hostname
```

Expected results: `/echo` now returns `Access denied` with `HTTP 403`, `/hostname` returns `api` with `HTTP 200`, and `other` still gets no HTTP answer at all.

**Predict first:** a colleague applies the first policy again "as a second layer of defence". Both policies now select the API Pod. Does `frontend` get 403 or 200 on `/echo`?

```bash
seclab -n shop apply -f "$SECLAB_DIR/files/api-l4.yaml"
seclab_until 200 5 shop frontend 'http://api:8080/echo?msg=any-path'
seclab -n shop delete networkpolicy api-l4
seclab_until 403 5 shop frontend 'http://api:8080/echo?msg=any-path'
```

<details>
<summary>Check the result and the reason</summary>

`HTTP 200`: the second policy opened what the first had closed. Allow rules add up. `api-l4` allows every request from `frontend` on port 8080, and Cilium's documentation says that the layer 7 part of a rule has no effect when a similar layer 4 rule without one is also specified. Deleting `api-l4` brings the 403 back. When an L7 rule seems to be ignored, list every policy that selects the Pod: `kubectl get networkpolicy,ciliumnetworkpolicy -n shop` and any `CiliumClusterwideNetworkPolicy`.

</details>

### Task 3: Allow Egress to One DNS Name

The `reports` Pod may call `kubernetes.io` over HTTPS and nothing else outside the cluster. Write the DNS rule together with the name rule: Cilium learns the addresses behind a name from the DNS answers that its proxy sees.

```bash
seclab_until 200 1 shop reports https://github.com
seclab -n shop apply -f - <<'EOF'
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata:
  name: reports-egress
spec:
  endpointSelector:
    matchLabels: {role: reports}
  egress:
  - toEndpoints:
    - matchLabels:
        k8s:io.kubernetes.pod.namespace: kube-system
        k8s:k8s-app: kube-dns
    toPorts:
    - ports:
      - {port: "53", protocol: ANY}
      rules:
        dns:
        - {matchPattern: "*"}
  - toFQDNs:
    - {matchName: kubernetes.io}
    toPorts:
    - ports:
      - {port: "443", protocol: TCP}
EOF
seclab_until 000 3 shop reports https://github.com
seclab_until 200 1 shop reports https://kubernetes.io/ -o /dev/null
seclab -n shop exec reports -c client -- dig +short github.com
SECLAB_AGENT=$(seclab -n kube-system get pods -l k8s-app=cilium --field-selector "spec.nodeName=$SECLAB_WORKER" -o jsonpath='{.items[0].metadata.name}')
seclab -n kube-system exec "$SECLAB_AGENT" -c cilium-agent -- cilium-dbg fqdn cache list | grep -E 'kubernetes\.io|github\.com'
```

Expected results: before the policy `github.com` answers `HTTP 200`; after it, nothing. `kubernetes.io` answers `HTTP 200`. The name `github.com` still resolves, because the DNS rule allows every query, and the agent's cache lists the addresses it learned. The block is at the connection, not at the lookup.

### Task 4: Install the Gateway API, cert-manager and Istio

Install in this order: cert-manager looks for the Gateway API resources when it starts. `istioctl` comes from the release archive; each download is checked against its recorded digest before it is used.

```bash
seclab_fetch() {  # usage: seclab_fetch <file name> <sha256> <url>
  curl -fsSL --retry 3 -o "${SECLAB_DIR:?run the Setup block first}/files/$1" "$3" &&
    echo "$2  $SECLAB_DIR/files/$1" | sha256sum -c -
}
seclab_fetch gateway-api.yaml cf9ea2a1d53aec68bacc6cc47985cdd8143b6fb217ef6e6944693555acb67f54 \
  https://github.com/kubernetes-sigs/gateway-api/releases/download/v1.7.1/standard-install.yaml &&
  seclab apply --server-side -f "$SECLAB_DIR/files/gateway-api.yaml" >/dev/null &&
  seclab wait --for=condition=Established --timeout=60s crd/gateways.gateway.networking.k8s.io \
    crd/backendtlspolicies.gateway.networking.k8s.io crd/tlsroutes.gateway.networking.k8s.io
seclab_helm install cert-manager cert-manager --repo https://charts.jetstack.io --version v1.22.0 \
  --namespace cert-manager --create-namespace --set crds.enabled=true --set config.gatewayAPI.enabled=true \
  --wait --timeout 5m
seclab_fetch istio.tar.gz a9aedb1cc3ba5fb70bad60cc18799711ef3d7f51ddd1ab4c89b7c15cc375ff11 \
  https://github.com/istio/istio/releases/download/1.32.2/istio-1.32.2-linux-amd64.tar.gz &&
  tar -xzf "$SECLAB_DIR/files/istio.tar.gz" -C "$SECLAB_DIR/files" &&
  seclab_istioctl install -y --set profile=minimal --set meshConfig.accessLogFile=/dev/stdout
seclab get gatewayclass
```

Expected results: `OK` for both downloads, `STATUS: deployed` for cert-manager, and a `GatewayClass` named `istio` with `ACCEPTED` `True`. The `minimal` profile installs only the control plane; Istio creates a gateway's Deployment and Service when you create a `Gateway`.

### Task 5: Serve a cert-manager Certificate on a Gateway

Build a small private CA first: a self-signed issuer signs one CA certificate, and a second issuer signs with that CA. Then run a backend that speaks only HTTPS, and a client that trusts the CA.

```bash
seclab apply -f - <<'EOF'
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
  privateKey: {algorithm: ECDSA, size: 256}
  issuerRef: {name: selfsigned, kind: ClusterIssuer}
---
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata:
  name: lab-ca
spec:
  ca:
    secretName: lab-root-ca
EOF
seclab -n cert-manager wait --for=condition=Ready certificate/lab-root-ca --timeout=120s
seclab wait --for=condition=Ready clusterissuer/lab-ca --timeout=120s
seclab create namespace edge
seclab -n cert-manager get secret lab-root-ca -o jsonpath='{.data.ca\.crt}' | base64 -d > "${SECLAB_DIR:?run the Setup block first}/files/lab-ca.crt"
seclab -n edge create configmap lab-ca --from-file=ca.crt="$SECLAB_DIR/files/lab-ca.crt"
seclab -n edge apply -f - <<'EOF'
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: backend-tls
spec:
  secretName: backend-tls
  dnsNames: ["backend.edge.svc.cluster.local"]
  issuerRef: {name: lab-ca, kind: ClusterIssuer}
---
apiVersion: v1
kind: Pod
metadata:
  name: backend
  labels: {app: backend}
spec:
  containers:
  - name: backend
    image: registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062
    args: ["netexec", "--http-port=8443", "--tls-cert-file=/tls/tls.crt", "--tls-private-key-file=/tls/tls.key"]
    volumeMounts:
    - {name: tls, mountPath: /tls, readOnly: true}
  volumes:
  - name: tls
    secret: {secretName: backend-tls}
---
apiVersion: v1
kind: Service
metadata:
  name: backend
spec:
  selector: {app: backend}
  ports: [{port: 8443}]
---
apiVersion: v1
kind: Pod
metadata:
  name: client
spec:
  containers:
  - name: client
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
    command: ["sleep", "infinity"]
    volumeMounts:
    - {name: ca, mountPath: /lab-ca, readOnly: true}
  volumes:
  - name: ca
    configMap: {name: lab-ca}
EOF
seclab -n edge wait --for=condition=Ready pod --all --timeout=300s
```

Expected results: `condition met` for the CA certificate, the `lab-ca` issuer and both Pods. The backend Pod could start only after cert-manager had created its Secret.

Create the `Gateway` with the issuer annotation. Nobody writes a `Certificate` for `gw.ckne.test`; look for the one that appears.

```bash
seclab -n edge apply -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: edge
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
      - {name: gw-tls}
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: backend
spec:
  parentRefs:
  - {name: edge}
  hostnames: ["gw.ckne.test", "shared.ckne.test"]
  rules:
  - backendRefs:
    - {name: backend, port: 8443}
EOF
for seclab_try in {1..60}; do seclab -n edge get certificate gw-tls >/dev/null 2>&1 && break; sleep 2; done
seclab -n edge wait --for=condition=Ready certificate/gw-tls --timeout=120s
seclab -n edge wait --for=condition=Programmed gateway/edge --timeout=300s
seclab -n edge get certificate gw-tls -o jsonpath='names: {.spec.dnsNames}, issuer: {.spec.issuerRef.name}, owner: {.metadata.ownerReferences[0].kind}{"\n"}'
seclab -n edge get gateway edge -o jsonpath='address: {.status.addresses[0].type}={.status.addresses[0].value}{"\n"}'
SECLAB_GW_IP=$(seclab -n edge get service edge-istio -o jsonpath='{.spec.clusterIP}') && echo "gateway Service: $SECLAB_GW_IP"
SECLAB_TLS=(--cacert /lab-ca/ca.crt)
for seclab_name in gw.ckne.test:443 shared.ckne.test:443 audit.ckne.test:443 backend.edge.svc.cluster.local:8443; do SECLAB_TLS+=(--resolve "$seclab_name:$SECLAB_GW_IP"); done
seclab_until 400 3 edge client https://gw.ckne.test/hostname "${SECLAB_TLS[@]}"
seclab_get edge client https://gw.ckne.test/hostname "${SECLAB_TLS[@]}" -v 2>&1 | grep -E 'subjectAltName|issuer:|verify result|^Client sent|HTTP 4'
```

Expected results: a `Certificate` for `gw.ckne.test`, issued by `lab-ca` and owned by the `Gateway`. The gateway's address is a host name, because the lab asks for a ClusterIP Service, so the client uses `--resolve` with that Service's address. The handshake verifies: `issuer: CN=ckne-lab-root-ca` and `subjectAltName: "gw.ckne.test" matches`. The answer is still an error, `HTTP 400` with `Client sent an HTTP request to an HTTPS server.` Which hop failed?

<details>
<summary>Check the hop</summary>

The client's hop works: its certificate was verified before any HTTP was sent. The second hop fails. The gateway ended the client's TLS session and opened a plain HTTP connection to a backend that expects HTTPS, and the message is the backend's. Nothing in the `Gateway` or the `HTTPRoute` tells the gateway to use TLS towards the Service.

</details>

### Task 6: Encrypt and Verify the Hop Behind the Gateway

A `BackendTLSPolicy` tells the gateway to use TLS towards a Service, which CA to trust, and which name to expect.

```bash
seclab -n edge apply -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: BackendTLSPolicy
metadata:
  name: backend
spec:
  targetRefs:
  - {group: "", kind: Service, name: backend}
  validation:
    caCertificateRefs:
    - {group: "", kind: ConfigMap, name: lab-ca}
    hostname: backend.edge.svc.cluster.local
    subjectAltNames:
    - {type: Hostname, hostname: backend.edge.svc.cluster.local}
EOF
seclab_until 200 5 edge client https://gw.ckne.test/hostname "${SECLAB_TLS[@]}"
seclab_get edge client https://gw.ckne.test/hostname "${SECLAB_TLS[@]}"
seclab -n edge get backendtlspolicy backend -o jsonpath='{range .status.ancestors[*].conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'
```

Expected results: `backend (HTTP 200)`, and the policy reports `Accepted=True` and `ResolvedRefs=True`.

A 200 proves that the hop works. It does not prove that the gateway checks anything. Test the checks by breaking them, one at a time: first the name, then the CA. `seclab_gateway_restart` replaces the gateway's Pod before each test, because a gateway with open connections to the backend can keep answering after the policy changed.

```bash
seclab_upstream() {  # prints the TLS settings of the gateway's connection to the backend
  seclab_istioctl proxy-config cluster deployment/edge-istio -n edge --fqdn backend.edge.svc.cluster.local -o json |
    grep -E '"sni"|"exact"|"filename"|"name": ".*(cacert|ca-cert|configmap|kubernetes).*"' | sort -u
}
seclab_gateway_restart() {  # usage: seclab_gateway_restart <text the gateway's TLS settings must show first>
  local try
  for try in {1..60}; do [[ $(seclab_upstream) == *"$1"* ]] && break; sleep 2; done
  [[ $(seclab_upstream) == *"$1"* ]] || { echo "the gateway never received '$1'" >&2; return 1; }
  seclab -n edge delete pod -l gateway.networking.k8s.io/gateway-name=edge >/dev/null &&
    seclab -n edge rollout status deployment/edge-istio --timeout=180s
}
seclab_tls_error() {  # prints the first upstream certificate failure in the gateway's access log
  seclab -n edge logs deployment/edge-istio | grep -o -m 1 'TLS_error[^" ]*CERTIFICATE_VERIFY_FAILED[^" ]*'
}
seclab_upstream
seclab -n edge patch backendtlspolicy backend --type=merge \
  -p '{"spec":{"validation":{"subjectAltNames":[{"type":"Hostname","hostname":"wrong.edge.svc.cluster.local"}]}}}'
seclab_gateway_restart wrong.edge.svc.cluster.local
seclab_until 503 10 edge client https://gw.ckne.test/hostname "${SECLAB_TLS[@]}"
for seclab_try in {1..15}; do seclab_tls_error && break; sleep 2; done
```

Expected results: ten answers with `HTTP 503`, and an access-log entry with `CERTIFICATE_VERIFY_FAILED` and `verify_cert_failed:_SAN_matcher`. The client sees only the 503. The gateway's log has the reason.

Repair the name and point the policy at a CA that did not sign the backend's certificate.

```bash
seclab apply -f - <<'EOF'
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: other-root-ca
  namespace: cert-manager
spec:
  isCA: true
  commonName: ckne-other-root-ca
  secretName: other-root-ca
  privateKey: {algorithm: ECDSA, size: 256}
  issuerRef: {name: selfsigned, kind: ClusterIssuer}
EOF
seclab -n cert-manager wait --for=condition=Ready certificate/other-root-ca --timeout=120s
seclab -n cert-manager get secret other-root-ca -o jsonpath='{.data.ca\.crt}' | base64 -d > "${SECLAB_DIR:?run the Setup block first}/files/other-ca.crt"
seclab -n edge create configmap other-ca --from-file=ca.crt="$SECLAB_DIR/files/other-ca.crt"
seclab -n edge patch backendtlspolicy backend --type=merge \
  -p '{"spec":{"validation":{"caCertificateRefs":[{"group":"","kind":"ConfigMap","name":"other-ca"}],"subjectAltNames":[{"type":"Hostname","hostname":"backend.edge.svc.cluster.local"}]}}}'
seclab_gateway_restart other-ca
seclab_until 503 10 edge client https://gw.ckne.test/hostname "${SECLAB_TLS[@]}"
for seclab_try in {1..15}; do seclab_tls_error && break; sleep 2; done
```

Expected results: `HTTP 503` again, and this time the log says `unable_to_get_local_issuer_certificate`. The two faults look the same to the client and different in the log.

One more test, of the pinned Istio rather than of the API: remove `subjectAltNames` and put the wrong name in `hostname`, with the right CA.

```bash
seclab -n edge patch backendtlspolicy backend --type=merge \
  -p '{"spec":{"validation":{"caCertificateRefs":[{"group":"","kind":"ConfigMap","name":"lab-ca"}],"hostname":"wrong.edge.svc.cluster.local","subjectAltNames":null}}}'
seclab_gateway_restart wrong.edge.svc.cluster.local
seclab_until 200 5 edge client https://gw.ckne.test/hostname "${SECLAB_TLS[@]}"
seclab_upstream
seclab -n edge patch backendtlspolicy backend --type=merge \
  -p '{"spec":{"validation":{"hostname":"backend.edge.svc.cluster.local","subjectAltNames":[{"type":"Hostname","hostname":"backend.edge.svc.cluster.local"}]}}}'
seclab_gateway_restart '"exact": "backend.edge.svc.cluster.local"'
seclab_until 200 5 edge client https://gw.ckne.test/hostname "${SECLAB_TLS[@]}"
```

Expected results: `HTTP 200`, although the backend's certificate does not contain the name. The specification requires this connection to fail. Istio 1.32.2 uses `hostname` only as the server name it sends, unless its control plane runs with `ENABLE_GATEWAY_API_TLS_HOSTNAME_VALIDATION=true`; the release notes say so. The block then restores the correct policy.

### Task 7: Use a Certificate from Another Namespace

A platform team keeps certificates in the namespace `certs`. Add a listener that refers to one of them.

```bash
seclab create namespace certs
seclab -n certs apply -f - <<'EOF'
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: shared-tls
spec:
  secretName: shared-tls
  dnsNames: ["shared.ckne.test"]
  issuerRef: {name: lab-ca, kind: ClusterIssuer}
EOF
seclab -n certs wait --for=condition=Ready certificate/shared-tls --timeout=120s
seclab -n edge patch gateway edge --type=json -p '[{"op":"add","path":"/spec/listeners/-","value":{"name":"https-shared","hostname":"shared.ckne.test","port":443,"protocol":"HTTPS","tls":{"mode":"Terminate","certificateRefs":[{"name":"shared-tls","namespace":"certs"}]}}}]'
seclab_listener() {  # usage: seclab_listener <listener> <reason>; waits until the listener's ResolvedRefs condition shows the reason
  local try got=''
  for try in {1..60}; do
    got=$(seclab -n edge get gateway edge -o jsonpath="{.status.listeners[?(@.name=='$1')].conditions[?(@.type=='ResolvedRefs')].reason}")
    [[ $got == "$2" ]] && { echo "listener $1: ResolvedRefs reason $got"; return; }; sleep 2
  done
  echo "listener $1 still reports '${got:-nothing}'" >&2; return 1
}
seclab_listener https-shared RefNotPermitted
seclab_listener https ResolvedRefs
seclab -n certs apply -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: ReferenceGrant
metadata:
  name: edge-gateway
spec:
  from:
  - {group: gateway.networking.k8s.io, kind: Gateway, namespace: edge}
  to:
  - {group: "", kind: Secret, name: shared-tls}
EOF
seclab_listener https-shared ResolvedRefs
seclab_until 200 3 edge client https://shared.ckne.test/hostname "${SECLAB_TLS[@]}"
```

Expected results: the new listener reports `RefNotPermitted` while the first listener keeps working. After the grant it reports `ResolvedRefs`, and `shared.ckne.test` answers `HTTP 200` with a certificate that the client verified. cert-manager's annotation did not create this certificate: it skips a listener whose Secret is in another namespace, so the block creates a `Certificate` in `certs`.

### Task 8: Pass TLS Through to the Backend

With `Passthrough`, the gateway reads the requested server name and forwards the encrypted stream. The client then sees the backend's own certificate. Give the route a Service of its own, without a `BackendTLSPolicy`.

```bash
seclab -n edge expose pod backend --name=backend-passthrough --port=8443
seclab -n edge patch gateway edge --type=json -p '[{"op":"add","path":"/spec/listeners/-","value":{"name":"passthrough","hostname":"backend.edge.svc.cluster.local","port":8443,"protocol":"TLS","tls":{"mode":"Passthrough"},"allowedRoutes":{"kinds":[{"kind":"TLSRoute"}]}}}]'
seclab -n edge apply -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: TLSRoute
metadata:
  name: backend-passthrough
spec:
  parentRefs:
  - {name: edge, sectionName: passthrough}
  hostnames: ["backend.edge.svc.cluster.local"]
  rules:
  - backendRefs:
    - {name: backend-passthrough, port: 8443}
EOF
seclab_until 200 3 edge client https://backend.edge.svc.cluster.local:8443/hostname "${SECLAB_TLS[@]}"
seclab_get edge client https://backend.edge.svc.cluster.local:8443/hostname "${SECLAB_TLS[@]}" -v 2>&1 | grep -E 'subjectAltName|issuer:|HTTP 200'
seclab -n edge get gateway edge -o jsonpath='{range .status.listeners[*]}{.name}: {.attachedRoutes} route(s){"\n"}{end}'
```

Expected results: `subjectAltName: "backend.edge.svc.cluster.local" matches`, which is the backend's certificate and not one of the gateway's, and one attached route on each listener.

### Task 9: Require mTLS Between Pods

Start an API and two clients with Istio sidecars, each with its own ServiceAccount, and a `legacy` client without a sidecar. They all run on the worker, so WireGuard does not encrypt anything between them.

```bash
seclab create namespace mesh && seclab label namespace mesh istio-injection=enabled && seclab create namespace legacy
for seclab_name in api client-a client-b; do seclab -n mesh create serviceaccount "$seclab_name"; done
seclab apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: api
  namespace: mesh
  labels: {app: api}
spec:
  serviceAccountName: api
  containers:
  - name: api
    image: registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062
    args: ["netexec", "--http-port=8080"]
---
apiVersion: v1
kind: Service
metadata:
  name: api
  namespace: mesh
spec:
  selector: {app: api}
  ports: [{name: http, port: 8080}]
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
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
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
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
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
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
    command: ["sleep", "infinity"]
EOF
seclab -n mesh wait --for=condition=Ready pod --all --timeout=300s && seclab -n legacy wait --for=condition=Ready pod --all --timeout=300s
seclab get pods -A -o wide | grep -E '^(NAMESPACE|mesh|legacy)'
seclab_until 200 3 mesh client-a http://api.mesh:8080/hostname
seclab_until 200 3 legacy legacy http://api.mesh:8080/hostname
SECLAB_CLIENT_A_IP=$(seclab -n mesh get pod client-a -o jsonpath='{.status.podIP}')
seclab_watch any mesh.txt 'tcp port 8080'
seclab_get legacy legacy 'http://api.mesh:8080/echo?msg=from-legacy'
seclab_get mesh client-a 'http://api.mesh:8080/echo?msg=from-client-a'
seclab_watched
echo "legacy: $(seclab_seen from-legacy mesh.txt) lines readable; client-a: $(seclab_seen from-client-a mesh.txt) lines readable in $(seclab_seen "IP $SECLAB_CLIENT_A_IP." mesh.txt) packets"
```

Expected results: both requests return `HTTP 200`. On the worker's interfaces the `legacy` message is readable, and the `client-a` message is not, although its packets are there. The sidecars used mTLS without any policy, and the API still accepted plaintext from `legacy`: the default mode is `PERMISSIVE`.

Now accept mTLS only, and look at the identity that the API's sidecar verified.

```bash
seclab -n mesh apply -f - <<'EOF'
apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata:
  name: default
spec:
  mtls:
    mode: STRICT
EOF
seclab_until 000 5 legacy legacy http://api.mesh:8080/hostname
seclab -n legacy exec legacy -c client -- curl -sS --max-time 4 http://api.mesh:8080/hostname || echo "legacy: curl exit $?"
seclab_get mesh client-a 'http://api.mesh:8080/header?key=X-Forwarded-Client-Cert' | tr ';' '\n' | grep -E '^URI|^By'
seclab_istioctl x describe pod api -n mesh | grep -i mtls
```

Expected results: `legacy` gets no HTTP answer, and `curl` exits with 56, because the API's sidecar accepts the TCP connection and then closes it. The header shows `URI=spiffe://cluster.local/ns/mesh/sa/client-a`, and `istioctl` reports `Workload mTLS mode: STRICT`.

### Task 10: Decide Which Workload May Call Which Path

Allow `client-a`, and only `GET` on two paths.

```bash
seclab -n mesh apply -f - <<'EOF'
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata:
  name: api-allow
spec:
  selector:
    matchLabels: {app: api}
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
seclab_until 403 10 mesh client-b http://api.mesh:8080/hostname
seclab_get mesh client-b http://api.mesh:8080/hostname
seclab_until 200 10 mesh client-a http://api.mesh:8080/hostname
seclab_until 403 10 mesh client-a 'http://api.mesh:8080/echo?msg=hi'
```

Expected results: `client-b` gets `RBAC: access denied` with `HTTP 403`, although no rule mentions it. `client-a` gets 200 on `/hostname` and 403 on `/echo`. The checks ask for ten answers in a row, because old and new answers can alternate for a few seconds after a change.

**Predict first:** the next policy denies requests that carry a debug header. `client-a`'s request to `/hostname` then matches an ALLOW rule and a DENY rule. Which one wins?

```bash
seclab -n mesh apply -f - <<'EOF'
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata:
  name: api-deny-debug
spec:
  selector:
    matchLabels: {app: api}
  action: DENY
  rules:
  - to:
    - operation:
        ports: ["8080"]
    when:
    - key: request.headers[x-debug]
      values: ["true"]
EOF
seclab_until 403 10 mesh client-a http://api.mesh:8080/hostname -H 'x-debug: true'
seclab_until 200 10 mesh client-a http://api.mesh:8080/hostname
```

<details>
<summary>Check the order</summary>

DENY wins: Istio checks `CUSTOM`, then `DENY`, then `ALLOW` policies, whatever order you applied them in. Without the header, no DENY rule matches, and the ALLOW rule decides. The DENY rule names port 8080 on purpose. Istio's reference recommends scoping a DENY rule that uses HTTP attributes to a port, because on plain TCP traffic the missing attributes count as matches.

</details>

### Task 11: Require a Valid Token

Service identity says which workload calls. A JSON Web Token says on whose behalf. Remove Task 10's policies, so that you see each object on its own, and add Istio's sample issuer.

```bash
seclab -n mesh delete authorizationpolicy api-allow api-deny-debug
seclab_until 200 10 mesh client-b http://api.mesh:8080/hostname
seclab_fetch jwks.json 140682cf86b98a53c51b10d42b8047027d412608bd8663964670c0708746e020 \
  https://raw.githubusercontent.com/istio/istio/1.32.2/security/tools/jwt/samples/jwks.json &&
  seclab_fetch demo.jwt 040a3ece426701f8bb68540cb81844971f78b0ef6815af58d440a0e0d75e80d5 \
    https://raw.githubusercontent.com/istio/istio/1.32.2/security/tools/jwt/samples/demo.jwt &&
  SECLAB_BEARER="Authorization: Bearer $(tr -d '\n' < "$SECLAB_DIR/files/demo.jwt")"
seclab -n mesh apply -f - <<EOF
apiVersion: security.istio.io/v1
kind: RequestAuthentication
metadata:
  name: api-jwt
spec:
  selector:
    matchLabels: {app: api}
  jwtRules:
  - issuer: testing@secure.istio.io
    jwks: '$(tr -d '\n' < "$SECLAB_DIR/files/jwks.json")'
EOF
seclab_until 401 10 mesh client-b http://api.mesh:8080/hostname -H 'Authorization: Bearer not.a.token'
seclab_until 200 10 mesh client-b http://api.mesh:8080/hostname -H "$SECLAB_BEARER"
seclab_until 200 10 mesh client-b http://api.mesh:8080/hostname
```

Expected results: a malformed token gets `HTTP 401`, the sample token gets 200, and a request **without** a token also gets 200. `RequestAuthentication` checks a token that is there. It does not ask for one. An `AuthorizationPolicy` does:

```bash
seclab -n mesh apply -f - <<'EOF'
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata:
  name: api-require-token
spec:
  selector:
    matchLabels: {app: api}
  action: ALLOW
  rules:
  - from:
    - source:
        requestPrincipals: ["testing@secure.istio.io/testing@secure.istio.io"]
    to:
    - operation:
        paths: ["/hostname"]
EOF
seclab_until 403 10 mesh client-b http://api.mesh:8080/hostname
seclab_until 200 10 mesh client-b http://api.mesh:8080/hostname -H "$SECLAB_BEARER"
seclab_until 401 10 mesh client-b http://api.mesh:8080/hostname -H 'Authorization: Bearer not.a.token'
```

Expected results: no token gives 403, the sample token 200, and the malformed token still 401. The two codes separate the two questions: 401 means the token was not accepted, 403 means the request was understood and is not allowed.

### Task 12: Secure a New Consumer Yourself

Build this without copying from the tasks above. Use the Kubernetes, Cilium and Istio documentation, as you would on the exam:

1. The gateway `edge` must also serve `https://audit.ckne.test/`, with a certificate of its own from the issuer `lab-ca`, and forward it to `backend`. Do not write a `Certificate`.
2. `client-b` must be able to call `GET /clientip` on the mesh API without a token. Everything that Task 11 refuses must stay refused.
3. A Pod outside the namespace `mesh` must not be able to open a connection to the mesh API at all. Use an object that every conformant network plugin enforces.

Decide first which existing objects you have to change, and which requirement needs a new one.

<details>
<summary>One solution</summary>

```bash
seclab -n edge patch gateway edge --type=json -p '[{"op":"add","path":"/spec/listeners/-","value":{"name":"https-audit","hostname":"audit.ckne.test","port":443,"protocol":"HTTPS","tls":{"mode":"Terminate","certificateRefs":[{"name":"audit-tls"}]}}}]'
seclab -n edge patch httproute backend --type=json -p '[{"op":"add","path":"/spec/hostnames/-","value":"audit.ckne.test"}]'
seclab -n mesh apply -f - <<'EOF'
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata:
  name: api-audit
spec:
  selector:
    matchLabels: {app: api}
  action: ALLOW
  rules:
  - from:
    - source:
        principals: ["cluster.local/ns/mesh/sa/client-b"]
    to:
    - operation:
        methods: ["GET"]
        paths: ["/clientip"]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-from-mesh
spec:
  podSelector:
    matchLabels: {app: api}
  policyTypes: ["Ingress"]
  ingress:
  - from:
    - namespaceSelector:
        matchLabels: {kubernetes.io/metadata.name: mesh}
    ports:
    - {protocol: TCP, port: 8080}
EOF
```

The `Gateway` already carries the issuer annotation, so a listener with a host name and a Secret name is enough for cert-manager. ALLOW policies add up, so a second one opens one path for one identity and leaves the token rule alone. The `NetworkPolicy` works below the sidecar.

</details>

Check your own version, or the solution, with this block. It creates nothing:

```bash
seclab_until 200 3 edge client https://audit.ckne.test/hostname "${SECLAB_TLS[@]}"
seclab -n edge get certificate -o custom-columns=NAME:.metadata.name,NAMES:.spec.dnsNames,READY:.status.conditions[0].status
seclab_until 200 10 mesh client-b http://api.mesh:8080/clientip
seclab_until 403 5 mesh client-a http://api.mesh:8080/clientip
seclab_until 403 5 mesh client-b http://api.mesh:8080/hostname
for seclab_try in {1..30}; do SECLAB_EXIT=0; seclab -n legacy exec legacy -c client -- curl -s --max-time 4 http://api.mesh:8080/hostname 2>/dev/null || SECLAB_EXIT=$?; [[ $SECLAB_EXIT -eq 28 ]] && break; sleep 2; done
echo "legacy: curl exit $SECLAB_EXIT"
```

Expected results: `audit.ckne.test` answers with a verified certificate, and a third `Certificate` exists in `edge`. `client-b` gets 200 on `/clientip` and 403 on `/hostname`; `client-a` gets 403. `legacy` now exits with 28, a timeout, and no longer with 56: before, the sidecar closed the connection; now the network plugin drops the packets, and the sidecar never sees them.

Before you clean up, record what ran:

```bash
seclab get pods -A -o jsonpath='{range .items[*]}{range .status.initContainerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{range .status.containerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{end}' | sort -u
seclab_helm list -A
```

Expected results: the Cilium, cert-manager, Istio, agnhost and netshoot images with their digests, and two Helm releases at the versions in this module's snapshot.

### Cleanup

Remove only what this exercise created: this run's kind cluster, which also removes every object inside it, and the run's private directory. The function refuses to run unless this session created the cluster and `SECLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `SECLAB_DIR`. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's cache, Helm state, saved files, kubeconfig and directory. It never touches another kind cluster, your usual kubeconfig, or your own Helm or `kubectl` caches.

```bash
seclab_cleanup() {
  local clusters daemon recorded extra
  [[ ${SECLAB_CREATED:-} == true && -n ${SECLAB_CLUSTER:-} && -d ${SECLAB_DIR:-} && -n ${SECLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $SECLAB_DIR =~ ^/tmp/ckne-seclab\.[[:alnum:]]{8}$ ||
    $SECLAB_CLUSTER != "ckne-seclab-$(printf %s "${SECLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$SECLAB_DIR and $SECLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$SECLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$SECLAB_DOCKER_ID" ]]; then
    echo "The daemon record $SECLAB_DIR/docker-id is missing or differs from SECLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run seclab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$SECLAB_CLUSTER" --kubeconfig "$SECLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $SECLAB_DIR until deletion of $SECLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$SECLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $SECLAB_CLUSTER; run seclab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$SECLAB_DIR/cache" "$SECLAB_DIR/helm" "$SECLAB_DIR/files" && rm -f -- "$SECLAB_DIR/kubeconfig" && if ! extra=$(find "$SECLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $SECLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$SECLAB_DIR/docker-id" && rmdir -- "$SECLAB_DIR" || { printf '%s\n' "$recorded" > "$SECLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $SECLAB_CLUSTER and $SECLAB_DIR."
  unset SECLAB_CREATED SECLAB_CLUSTER SECLAB_DIR SECLAB_DOCKER_ID SECLAB_CP SECLAB_WORKER SECLAB_SERVER_IP SECLAB_WATCH \
    SECLAB_AGENT SECLAB_GW_IP SECLAB_TLS SECLAB_CLIENT_A_IP SECLAB_BEARER SECLAB_EXIT \
    seclab_minor seclab_helm_version seclab_missing seclab_tool seclab_try seclab_name
  unset -f seclab seclab_helm seclab_istioctl seclab_get seclab_until seclab_watch seclab_watched seclab_seen seclab_peers \
    seclab_fetch seclab_upstream seclab_gateway_restart seclab_tls_error seclab_listener
}
if ! seclab_cleanup; then
  echo "seclab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected: kind prints `Deleting cluster "ckne-seclab-..."`, then the `Removed kind cluster ...` line. There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If Cleanup reports files left in the directory, move those files out, leave `docker-id` in place, and run the Cleanup block again. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports `failed to update kubeconfig`, remove that file and its lock with `rm -f "$SECLAB_DIR/kubeconfig" "$SECLAB_DIR/kubeconfig.lock"` and run the Cleanup block again; the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, paste the `SECLAB_DIR=...`, `SECLAB_CLUSTER=...` and `SECLAB_DOCKER_ID=...` lines Setup printed into a new Bash session, in that order (if you no longer have them, `ls -d /tmp/ckne-seclab.*` shows run directories, and each cluster name is `ckne-seclab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `SECLAB_DOCKER_ID=$(<"$SECLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; leave any directory without that record alone). If you reconstructed the values, set `SECLAB_DIR` and `SECLAB_CLUSTER` before reading the daemon ID. Confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `SECLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and passes the run's own kubeconfig to `kind delete cluster`, so kind updates that file. **Lesson advice.** Do this only for a run directory and cluster you know this exercise created.

---
