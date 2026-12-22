# CKNE lab feasibility canary: Module 2.3 cross-cluster discovery and load balancing

Test data for `scripts/labs/lab_proof.py`, not a lesson. Issue #4777 requires a
canary before Module 2.3 is written: run the intended lab on the committed
lab-proof backend (kind on the GitHub-hosted runner) and measure it. The result
is recorded in `docs/content-upgrade/ckne/lab-feasibility-2.3-3.1.md`.

The intended lab: two one-node kind clusters on kind's Docker network with
non-overlapping Pod and Service CIDRs, Submariner and Lighthouse
(`ServiceExport` on the exporting cluster, `ServiceImport` on the consuming
cluster, a remote answer through `clusterset.local`), then a live Istio
multi-primary, multi-network mesh with one east-west gateway per cluster and
locality failover from `region1` to `region2`.

The Setup block registers an `EXIT` trap that deletes both clusters, so a
failed run does not leave them behind for the next proof in the shard. Cleanup
removes the trap after it deletes the clusters itself.

## Hands-On Exercise

### Setup

```bash
set -o pipefail
C23_DIR=$(mktemp -d /tmp/ckne-canary-23.XXXXXXXX) && echo "C23_DIR=$C23_DIR"
C23_A=ckne23-a
C23_B=ckne23-b
C23_NODE_IMAGE=kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
C23_NETSHOOT=nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
C23_AGNHOST=registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062
ka() { command kubectl --kubeconfig "${C23_DIR:?run Setup first}/a.kubeconfig" "$@"; }
kb() { command kubectl --kubeconfig "${C23_DIR:?run Setup first}/b.kubeconfig" "$@"; }
c23_wait() {  # usage: c23_wait <seconds> <description> <command...>
  local deadline=$((SECONDS + $1)) what=$2
  shift 2
  until "$@"; do
    if (( SECONDS >= deadline )); then echo "TIMEOUT after ${SECONDS}s waiting for: $what" >&2; return 1; fi
    sleep 5
  done
  echo "ready after ${SECONDS}s: $what"
}
c23_diag() {
  local k
  for k in ka kb; do
    echo "===== $k pods" >&2
    "$k" get pods -A -o wide >&2
    echo "===== $k recent events" >&2
    "$k" get events -A --sort-by=.lastTimestamp 2>&1 | tail -40 >&2
  done
  return 1
}
c23_mem() {  # host memory in use (MemTotal - MemAvailable) and per-node container memory
  awk '/^MemTotal:/{t=$2} /^MemAvailable:/{a=$2} END{printf "host memory in use: %d MiB of %d MiB\n", (t-a)/1024, t/1024}' /proc/meminfo
  docker stats --no-stream --format '{{.Name}} {{.MemUsage}}' "$C23_A-control-plane" "$C23_B-control-plane" 2>/dev/null || true
}
c23_cleanup() {
  [[ -n ${C23_SAMPLER:-} ]] && kill "$C23_SAMPLER" 2>/dev/null
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$C23_A"
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$C23_B"
}
trap c23_cleanup EXIT
c23_mem
( while :; do
    used=$(awk '/^MemTotal:/{t=$2} /^MemAvailable:/{a=$2} END{print int((t-a)/1024)}' /proc/meminfo)
    peak=$(cat "$C23_DIR/peak-host-mib" 2>/dev/null || echo 0)
    if (( used > peak )); then echo "$used" > "$C23_DIR/peak-host-mib"; fi
    sleep 2
  done ) </dev/null >/dev/null 2>&1 7>&- 8>&- &
C23_SAMPLER=$!
cat > "$C23_DIR/kind-a.yaml" <<'EOF'
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
networking:
  podSubnet: 10.10.0.0/16
  serviceSubnet: 10.110.0.0/16
nodes:
- role: control-plane
EOF
cat > "$C23_DIR/kind-b.yaml" <<'EOF'
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
networking:
  podSubnet: 10.20.0.0/16
  serviceSubnet: 10.120.0.0/16
nodes:
- role: control-plane
EOF
KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$C23_A" --kubeconfig "$C23_DIR/a.host.kubeconfig" \
  --config "$C23_DIR/kind-a.yaml" --image "$C23_NODE_IMAGE"
KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$C23_B" --kubeconfig "$C23_DIR/b.host.kubeconfig" \
  --config "$C23_DIR/kind-b.yaml" --image "$C23_NODE_IMAGE"
c23_kubeconfig() {  # usage: c23_kubeconfig <cluster> <file>; API server address on kind's Docker network
  local ip
  ip=$(docker inspect -f '{{(index .NetworkSettings.Networks "kind").IPAddress}}' "$1-control-plane") &&
    [[ $ip =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]] &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind get kubeconfig --internal --name "$1" |
    sed "s#https://$1-control-plane:6443#https://$ip:6443#" > "$2" &&
    grep -q "server: https://$ip:6443" "$2" && echo "$1 API server: https://$ip:6443"
}
c23_kubeconfig "$C23_A" "$C23_DIR/a.kubeconfig"
c23_kubeconfig "$C23_B" "$C23_DIR/b.kubeconfig"
ka version && ka get nodes -o wide
kb version && kb get nodes -o wide
ka label node "$C23_A-control-plane" topology.kubernetes.io/region=region1 topology.kubernetes.io/zone=zone1 submariner.io/gateway=true
kb label node "$C23_B-control-plane" topology.kubernetes.io/region=region2 topology.kubernetes.io/zone=zone2 submariner.io/gateway=true
c23_mem
echo "runner: $(nproc) vCPUs, kernel $(uname -r)"
echo "setup elapsed: ${SECONDS}s"
```

### Task 1: Join both clusters with Submariner

```bash
mkdir -p "$C23_DIR/bin" "$C23_DIR/subctl"
curl -fsSLo "$C23_DIR/subctl.tar.gz" https://github.com/submariner-io/releases/releases/download/v0.25.0/subctl-v0.25.0-linux-amd64.tar.gz
echo "4f59f04647c7f7ab9084e36f8c447147b53b1ef7afb8ae76fcb0f9a15295e1f6  $C23_DIR/subctl.tar.gz" | sha256sum --check --strict
tar -xzf "$C23_DIR/subctl.tar.gz" -C "$C23_DIR/subctl" && install -m 0755 "$C23_DIR/subctl/subctl-v0.25.0/subctl" "$C23_DIR/bin/subctl"
C23_SUBCTL=$C23_DIR/bin/subctl && "$C23_SUBCTL" version
cd "$C23_DIR" && "$C23_SUBCTL" deploy-broker --kubeconfig "$C23_DIR/a.kubeconfig"
ls -l "$C23_DIR/broker-info.subm"
"$C23_SUBCTL" join "$C23_DIR/broker-info.subm" --kubeconfig "$C23_DIR/a.kubeconfig" --clusterid cluster-a \
  --natt=false --clustercidr 10.10.0.0/16 --servicecidr 10.110.0.0/16
"$C23_SUBCTL" join "$C23_DIR/broker-info.subm" --kubeconfig "$C23_DIR/b.kubeconfig" --clusterid cluster-b \
  --natt=false --clustercidr 10.20.0.0/16 --servicecidr 10.120.0.0/16
c23_connected() {
  [[ $(ka -n submariner-operator get gateways.submariner.io -o jsonpath='{.items[*].status.connections[*].status}' 2>/dev/null) == *connected* &&
     $(kb -n submariner-operator get gateways.submariner.io -o jsonpath='{.items[*].status.connections[*].status}' 2>/dev/null) == *connected* ]]
}
c23_wait 600 "Submariner gateway connections in both clusters" c23_connected || c23_diag
"$C23_SUBCTL" show connections --kubeconfig "$C23_DIR/a.kubeconfig"
"$C23_SUBCTL" show connections --kubeconfig "$C23_DIR/b.kubeconfig"
ka -n submariner-operator get pods -o wide
c23_mem
echo "submariner elapsed: ${SECONDS}s"
```

### Task 2: Export a Service from cluster-b and consume it from cluster-a

```bash
kb create namespace web
ka create namespace web
kb -n web create deployment echo-b --image="$C23_AGNHOST" -- /agnhost netexec --http-port=8080
kb -n web expose deployment echo-b --name=echo --port=8080
kb -n web rollout status deployment/echo-b --timeout=300s
kb apply -f - <<'EOF'
apiVersion: multicluster.x-k8s.io/v1alpha1
kind: ServiceExport
metadata:
  name: echo
  namespace: web
EOF
c23_imported() { ka -n web get serviceimport echo >/dev/null 2>&1; }
c23_wait 300 "ServiceImport web/echo on cluster-a" c23_imported || { ka get serviceimports -A; kb get serviceexports -A -o yaml; c23_diag; }
ka -n web get serviceimport echo -o wide
kb -n web get serviceexport echo -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'
ka -n web run client --image="$C23_NETSHOOT" --restart=Never --command -- sleep infinity
ka -n web wait --for=condition=Ready pod/client --timeout=300s
C23_REMOTE_IP=$(kb -n web get service echo -o jsonpath='{.spec.clusterIP}') && echo "cluster-b ClusterIP: $C23_REMOTE_IP"
c23_resolves() { [[ $(ka -n web exec client -- dig +short echo.web.svc.clusterset.local 2>/dev/null) == "$C23_REMOTE_IP" ]]; }
c23_wait 180 "echo.web.svc.clusterset.local resolves to cluster-b's ClusterIP" c23_resolves || { ka -n web exec client -- dig echo.web.svc.clusterset.local; ka -n kube-system get configmap coredns -o yaml; c23_diag; }
c23_per_replica() {  # ask each CoreDNS replica on cluster-a for the cluster-set name
  local ip
  for ip in $(ka -n kube-system get pods -l k8s-app=kube-dns -o jsonpath='{.items[*].status.podIP}'); do
    echo "CoreDNS $ip: $(ka -n web exec client -- dig @"$ip" echo.web.svc.clusterset.local A +noall +comments +answer | grep -oE 'status: [A-Z]+|[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$' | tr '\n' ' ')"
  done
}
c23_per_replica
ka -n kube-system get configmap coredns -o jsonpath='{.data.Corefile}' | grep -E 'clusterset|forward|cache|reload'
for p in $(ka -n kube-system get pods -l k8s-app=kube-dns -o jsonpath='{.items[*].metadata.name}'); do echo "== $p"; ka -n kube-system logs "$p" | grep -iE 'reload' | tail -3 || true; done
c23_all_replicas() {  # every CoreDNS replica on cluster-a answers with cluster-b's ClusterIP
  local ip
  for ip in $(ka -n kube-system get pods -l k8s-app=kube-dns -o jsonpath='{.items[*].status.podIP}'); do
    [[ $(ka -n web exec client -- dig +short @"$ip" echo.web.svc.clusterset.local A) == "$C23_REMOTE_IP" ]] || return 1
  done
}
c23_wait 240 "every CoreDNS replica on cluster-a answers the cluster-set name" c23_all_replicas || { c23_per_replica; false; }
c23_per_replica
for p in $(ka -n kube-system get pods -l k8s-app=kube-dns -o jsonpath='{.items[*].metadata.name}'); do echo "== $p"; ka -n kube-system logs "$p" | grep -iE 'reload' | tail -3 || true; done
c23_remote_stable() {  # five consecutive answers through the cluster-set name
  local i answer
  for i in 1 2 3 4 5; do
    answer=$(ka -n web exec client -- curl -sS --max-time 10 http://echo.web.svc.clusterset.local:8080/hostname 2>&1) || { echo "attempt $i: $answer"; return 1; }
    [[ $answer == echo-b-* ]] || { echo "attempt $i: $answer"; return 1; }
  done
}
c23_wait 180 "five consecutive answers through echo.web.svc.clusterset.local" c23_remote_stable || { c23_per_replica; false; }
c23_per_replica
C23_ANSWER=$(ka -n web exec client -- curl -sS --max-time 10 http://echo.web.svc.clusterset.local:8080/hostname) && echo "answer: $C23_ANSWER"
[[ $C23_ANSWER == echo-b-* && $(kb -n web get pod "$C23_ANSWER" -o jsonpath='{.metadata.name}') == "$C23_ANSWER" ]] && echo "remote answer from cluster-b pod $C23_ANSWER"
c23_mem
echo "mcs elapsed: ${SECONDS}s"
```

### Task 3: Give each cluster a LoadBalancer address range with MetalLB

```bash
C23_SUBNET=$(docker network inspect kind -f '{{range .IPAM.Config}}{{.Subnet}} {{end}}' | tr ' ' '\n' | grep -E '^[0-9]+\.[0-9]+\.0\.0/16$' | head -1) && echo "kind network: $C23_SUBNET"
C23_PREFIX=${C23_SUBNET%.0.0/16} && [[ $C23_PREFIX =~ ^[0-9]+\.[0-9]+$ ]] && echo "pools: $C23_PREFIX.255.200-209 (a), $C23_PREFIX.255.210-219 (b)"
curl -fsSLo "$C23_DIR/metallb-native.yaml" https://raw.githubusercontent.com/metallb/metallb/v0.16.2/config/manifests/metallb-native.yaml
echo "e5f7c268f114c446dc60aaad71b7cabf861f637743e033e354d7d48592807c6d  $C23_DIR/metallb-native.yaml" | sha256sum --check --strict
ka apply -f "$C23_DIR/metallb-native.yaml" >/dev/null && kb apply -f "$C23_DIR/metallb-native.yaml" >/dev/null && echo "metallb manifests applied"
ka -n metallb-system rollout status deployment/controller --timeout=300s && ka -n metallb-system rollout status daemonset/speaker --timeout=300s
kb -n metallb-system rollout status deployment/controller --timeout=300s && kb -n metallb-system rollout status daemonset/speaker --timeout=300s
c23_pool() {  # usage: c23_pool <ka|kb> <first> <last>
  "$1" apply -f - <<EOF
apiVersion: metallb.io/v1beta1
kind: IPAddressPool
metadata:
  name: lab
  namespace: metallb-system
spec:
  addresses:
  - $C23_PREFIX.255.$2-$C23_PREFIX.255.$3
---
apiVersion: metallb.io/v1beta1
kind: L2Advertisement
metadata:
  name: lab
  namespace: metallb-system
EOF
}
c23_wait 120 "MetalLB pool on cluster-a (webhook ready)" c23_pool ka 200 209
c23_wait 120 "MetalLB pool on cluster-b (webhook ready)" c23_pool kb 210 219
c23_mem
```

### Task 4: Install Istio multi-primary on two networks with east-west gateways

```bash
curl -fsSLo "$C23_DIR/istio.tar.gz" https://github.com/istio/istio/releases/download/1.32.2/istio-1.32.2-linux-amd64.tar.gz
echo "a9aedb1cc3ba5fb70bad60cc18799711ef3d7f51ddd1ab4c89b7c15cc375ff11  $C23_DIR/istio.tar.gz" | sha256sum --check --strict
tar -xzf "$C23_DIR/istio.tar.gz" -C "$C23_DIR" && C23_ISTIO=$C23_DIR/istio-1.32.2 && "$C23_ISTIO/bin/istioctl" version --remote=false
mkdir -p "$C23_DIR/certs" && cd "$C23_DIR/certs" && make -f "$C23_ISTIO/tools/certs/Makefile.selfsigned.mk" root-ca >/dev/null && \
  make -f "$C23_ISTIO/tools/certs/Makefile.selfsigned.mk" cluster-a-cacerts cluster-b-cacerts >/dev/null && ls cluster-a cluster-b
c23_istio() {  # usage: c23_istio <ka|kb> <a|b> <network>
  local kc=$C23_DIR/$2.kubeconfig
  "$1" create namespace istio-system &&
    "$1" label namespace istio-system topology.istio.io/network="$3" &&
    "$1" -n istio-system create secret generic cacerts \
      --from-file="$C23_DIR/certs/cluster-$2/ca-cert.pem" --from-file="$C23_DIR/certs/cluster-$2/ca-key.pem" \
      --from-file="$C23_DIR/certs/cluster-$2/root-cert.pem" --from-file="$C23_DIR/certs/cluster-$2/cert-chain.pem" &&
    cat > "$C23_DIR/istio-$2.yaml" <<EOF &&
apiVersion: install.istio.io/v1alpha1
kind: IstioOperator
spec:
  profile: minimal
  values:
    global:
      meshID: mesh1
      multiCluster:
        clusterName: cluster-$2
      network: $3
EOF
    "$C23_ISTIO/bin/istioctl" install --kubeconfig "$kc" -y -f "$C23_DIR/istio-$2.yaml" &&
    "$C23_ISTIO/samples/multicluster/gen-eastwest-gateway.sh" --network "$3" |
    "$C23_ISTIO/bin/istioctl" install --kubeconfig "$kc" -y -f - &&
    "$1" -n istio-system apply -f "$C23_ISTIO/samples/multicluster/expose-services.yaml"
}
c23_istio ka a network1
c23_istio kb b network2
c23_lb() { [[ -n $("$1" -n istio-system get service istio-eastwestgateway -o jsonpath='{.status.loadBalancer.ingress[0].ip}') ]]; }
c23_wait 180 "east-west gateway address on cluster-a" c23_lb ka || c23_diag
c23_wait 180 "east-west gateway address on cluster-b" c23_lb kb || c23_diag
ka -n istio-system get service istio-eastwestgateway && kb -n istio-system get service istio-eastwestgateway
"$C23_ISTIO/bin/istioctl" create-remote-secret --kubeconfig "$C23_DIR/a.kubeconfig" --name=cluster-a | kb apply -f -
"$C23_ISTIO/bin/istioctl" create-remote-secret --kubeconfig "$C23_DIR/b.kubeconfig" --name=cluster-b | ka apply -f -
c23_mem
echo "istio elapsed: ${SECONDS}s"
```

### Task 5: Load-balance across clusters, then fail over by locality

```bash
c23_app() {  # usage: c23_app <ka|kb> <region>
  "$1" create namespace sample &&
    "$1" label namespace sample istio-injection=enabled &&
    "$1" -n sample apply -f - <<EOF &&
apiVersion: apps/v1
kind: Deployment
metadata:
  name: echo-$2
spec:
  replicas: 1
  selector:
    matchLabels:
      app: echo
      version: $2
  template:
    metadata:
      labels:
        app: echo
        version: $2
    spec:
      containers:
      - name: echo
        image: $C23_AGNHOST
        args: ["netexec", "--http-port=8080"]
        ports:
        - containerPort: 8080
---
apiVersion: v1
kind: Service
metadata:
  name: echo
spec:
  selector:
    app: echo
  ports:
  - name: http
    port: 8080
EOF
    "$1" -n sample rollout status deployment/"echo-$2" --timeout=300s
}
c23_app ka region1
c23_app kb region2
ka -n sample run client --image="$C23_NETSHOOT" --restart=Never --command -- sleep infinity
ka -n sample wait --for=condition=Ready pod/client --timeout=300s
ka -n sample get pods -o wide && kb -n sample get pods -o wide
c23_two_endpoints() {
  [[ $("$C23_ISTIO/bin/istioctl" --kubeconfig "$C23_DIR/a.kubeconfig" proxy-config endpoints client.sample \
    --cluster 'outbound|8080||echo.sample.svc.cluster.local' | grep -c HEALTHY) -eq 2 ]]
}
c23_wait 300 "client sidecar sees a local endpoint and the remote east-west gateway" c23_two_endpoints || \
  { "$C23_ISTIO/bin/istioctl" --kubeconfig "$C23_DIR/a.kubeconfig" proxy-config endpoints client.sample --cluster 'outbound|8080||echo.sample.svc.cluster.local'; c23_diag; }
"$C23_ISTIO/bin/istioctl" --kubeconfig "$C23_DIR/a.kubeconfig" proxy-config endpoints client.sample --cluster 'outbound|8080||echo.sample.svc.cluster.local'
c23_sample() {  # usage: c23_sample <n>; one line per request: the answer and its HTTP code
  local i
  for ((i = 0; i < $1; i++)); do
    ka -n sample exec client -c client -- curl -sS --max-time 5 -w ' (HTTP %{http_code})' http://echo.sample:8080/hostname 2>/dev/null || echo FAILED
    echo
  done
}
c23_both() { c23_sample 20 > "$C23_DIR/spread.txt"; grep -q '^echo-region1-' "$C23_DIR/spread.txt" && grep -q '^echo-region2-' "$C23_DIR/spread.txt"; }
c23_wait 180 "requests answered from both clusters before any locality rule" c23_both || { cat "$C23_DIR/spread.txt"; c23_diag; }
sort "$C23_DIR/spread.txt" | sed 's/-[a-z0-9]*-[a-z0-9]*$//' | uniq -c
ka -n sample apply -f - <<'EOF'
apiVersion: networking.istio.io/v1
kind: DestinationRule
metadata:
  name: echo
spec:
  host: echo.sample.svc.cluster.local
  trafficPolicy:
    connectionPool:
      http:
        maxRequestsPerConnection: 1
    loadBalancer:
      simple: ROUND_ROBIN
      localityLbSetting:
        enabled: true
        failover:
        - from: region1
          to: region2
    outlierDetection:
      consecutive5xxErrors: 1
      interval: 1s
      baseEjectionTime: 1m
EOF
c23_local() { c23_sample 10 > "$C23_DIR/local.txt"; [[ $(grep -c '^echo-region1-' "$C23_DIR/local.txt") -eq 10 ]]; }
c23_wait 120 "10 of 10 requests stay in region1" c23_local || { cat "$C23_DIR/local.txt"; false; }
c23_endpoints() { "$C23_ISTIO/bin/istioctl" --kubeconfig "$C23_DIR/a.kubeconfig" proxy-config endpoints client.sample --cluster 'outbound|8080||echo.sample.svc.cluster.local'; }
ka -n sample patch deployment echo-region1 --type=json -p '[{"op":"replace","path":"/spec/template/spec/containers/0/args","value":["netexec","--http-port=8080","--http-override=/echo?code=503&msg=region1-failing"]}]'
ka -n sample rollout status deployment/echo-region1 --timeout=180s
C23_R1_POD=$(ka -n sample get pods -l version=region1 --sort-by=.metadata.creationTimestamp -o jsonpath='{.items[-1:].metadata.name}') &&
  C23_R1_IP=$(ka -n sample get pod "$C23_R1_POD" -o jsonpath='{.status.podIP}') && echo "region1 Pod $C23_R1_POD at $C23_R1_IP now answers every request with 503"
c23_new_endpoint() { c23_endpoints | grep -qE "^$C23_R1_IP:8080 +HEALTHY"; }
c23_wait 120 "client sidecar lists the new region1 endpoint" c23_new_endpoint || { c23_endpoints; false; }
C23_FAULT_AT=$SECONDS
c23_failed_over() {  # log every attempt: seconds since the fault, then region1/region2/failed counts of 10 requests
  c23_sample 10 > "$C23_DIR/failover.txt"
  printf '+%ss region1=%s region2=%s failed=%s other: %s\n' "$((SECONDS - C23_FAULT_AT))" "$(grep -c '^echo-region1-' "$C23_DIR/failover.txt")" \
    "$(grep -c '^echo-region2-' "$C23_DIR/failover.txt")" "$(grep -c '^FAILED' "$C23_DIR/failover.txt")" \
    "$(grep -v -E '^(echo-region[12]-|FAILED|$)' "$C23_DIR/failover.txt" | sort | uniq -c | head -2 | tr -s ' ' | tr '\n' ';')" >> "$C23_DIR/failover-attempts.txt"
  [[ $(grep -c '^echo-region2-' "$C23_DIR/failover.txt") -eq 10 ]]
}
c23_cluster_cfg() {  # the client sidecar's outlier and load-balancing settings for the echo cluster
  "$C23_ISTIO/bin/istioctl" --kubeconfig "$C23_DIR/a.kubeconfig" proxy-config cluster client.sample \
    --fqdn echo.sample.svc.cluster.local -o json | jq -c '.[] | {outlierDetection, commonLbConfig}'
}
c23_cluster_cfg
for i in 1 2 3 4 5; do c23_failed_over || true; done
echo "--- maxEjectionPercent: 100 from here" >> "$C23_DIR/failover-attempts.txt" && cat "$C23_DIR/failover-attempts.txt"
c23_endpoints
ka -n sample patch destinationrule echo --type=merge -p '{"spec":{"trafficPolicy":{"outlierDetection":{"maxEjectionPercent":100}}}}'
c23_mep() { [[ $(c23_cluster_cfg) == *'"maxEjectionPercent":100'* ]]; }
c23_wait 60 "client sidecar carries maxEjectionPercent 100" c23_mep && c23_cluster_cfg
C23_FAULT_AT=$SECONDS
c23_wait 120 "10 of 10 requests fail over to region2" c23_failed_over || { cat "$C23_DIR/failover.txt"; c23_cluster_cfg; c23_endpoints; false; }
cat "$C23_DIR/failover-attempts.txt"
cat "$C23_DIR/failover.txt"
c23_endpoints | tee "$C23_DIR/endpoints-after.txt"
grep -qE "^$C23_R1_IP:8080 +HEALTHY +FAILED" "$C23_DIR/endpoints-after.txt" && echo "outlier detection ejected region1 ($C23_R1_IP): OUTLIER CHECK FAILED"
[[ $(ka -n sample get pod "$C23_R1_POD" -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}') == True ]] && echo "region1 Pod $C23_R1_POD is still Ready"
c23_mem
echo "istio-failover elapsed: ${SECONDS}s"
```

### Task 6: Withdraw the export and watch the name disappear

```bash
kb -n web delete serviceexport echo
c23_unimported() { local out; out=$(ka -n web get serviceimport echo 2>&1) || true; [[ $out == *NotFound* ]]; }
c23_wait 180 "ServiceImport web/echo withdrawn from cluster-a after the export was deleted" c23_unimported || { ka get serviceimports -A; c23_diag; }
c23_unimported && echo "cluster-a: serviceimport web/echo NotFound"
c23_noname() { ka -n web exec client -- dig echo.web.svc.clusterset.local > "$C23_DIR/dig-after.txt" 2>&1; grep -q 'status: NXDOMAIN' "$C23_DIR/dig-after.txt"; }
c23_wait 120 "echo.web.svc.clusterset.local answers NXDOMAIN on cluster-a" c23_noname || { cat "$C23_DIR/dig-after.txt"; false; }
grep -E 'status:|ANSWER:' "$C23_DIR/dig-after.txt"
```

### Task 7: Record the image digests that ran

```bash
for k in ka kb; do echo "== $k"; "$k" get pods -A -o jsonpath='{range .items[*]}{range .status.containerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{end}' | sort -u; done
c23_mem
echo "peak host memory in use since Setup: $(<"$C23_DIR/peak-host-mib") MiB"
```

### Cleanup

```bash
trap - EXIT
c23_cleanup
[[ -z $(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters | grep -E "^($C23_A|$C23_B)$") ]] && echo "both canary clusters deleted"
cd / && rm -rf "$C23_DIR" && unset C23_DIR && echo "total elapsed: ${SECONDS}s"
```
