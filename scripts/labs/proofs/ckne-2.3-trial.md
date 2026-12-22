# CKNE 2.3 discovery trial: Cilium Cluster Mesh and the MCS API on two kind clusters

Test data for `scripts/labs/lab_proof.py`, not a lesson. It is deleted before review.

## Hands-On Exercise

### Setup

```bash
ka() { command kubectl --kubeconfig "${MESH_DIR:?run the Setup block first}/a.kubeconfig" --cache-dir "$MESH_DIR/cache-a" "$@"; }
kb() { command kubectl --kubeconfig "${MESH_DIR:?run the Setup block first}/b.kubeconfig" --cache-dir "$MESH_DIR/cache-b" "$@"; }
mesh_wait() {  # usage: mesh_wait <seconds> <what> <command...>
  local deadline=$((SECONDS + $1)) what=$2; shift 2
  until "$@"; do (( SECONDS < deadline )) || { echo "TIMEOUT waiting for: $what" >&2; return 1; }; sleep 3; done
  echo "ready: $what"
}
MESH_DIR=$(mktemp -d /tmp/ckne-mesh.XXXXXXXX) && echo "MESH_DIR=$MESH_DIR"
MESH_SUFFIX=$(printf %s "${MESH_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
MESH_A=ckne-a-$MESH_SUFFIX; MESH_B=ckne-b-$MESH_SUFFIX
MESH_AGNHOST=registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062
MESH_NETSHOOT=nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
mesh_cluster() {  # usage: mesh_cluster <a|b> <cluster> <pod CIDR> <service CIDR>
  cat > "$MESH_DIR/kind-$1.yaml" <<EOF &&
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
networking:
  disableDefaultCNI: true
  podSubnet: $3
  serviceSubnet: $4
nodes:
- role: control-plane
EOF
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$2" --kubeconfig "$MESH_DIR/$1.host.kubeconfig" \
      --config "$MESH_DIR/kind-$1.yaml" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
}
mesh_ip() { docker inspect -f '{{(index .NetworkSettings.Networks "kind").IPAddress}}' "$1-control-plane"; }
mesh_kubeconfig() {  # usage: mesh_kubeconfig <a|b> <cluster>
  local ip; ip=$(mesh_ip "$2") && [[ $ip =~ ^[0-9]+(\.[0-9]+){3}$ ]] &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind get kubeconfig --internal --name "$2" |
    sed "s#https://$2-control-plane:6443#https://$ip:6443#" > "$MESH_DIR/$1.kubeconfig" &&
    grep "server: https://$ip:6443" "$MESH_DIR/$1.kubeconfig"
}
mesh_cluster a "$MESH_A" 10.10.0.0/16 10.110.0.0/16
mesh_cluster b "$MESH_B" 10.20.0.0/16 10.120.0.0/16
mesh_kubeconfig a "$MESH_A"
mesh_kubeconfig b "$MESH_B"
ka label node "$MESH_A-control-plane" topology.kubernetes.io/region=region1 topology.kubernetes.io/zone=zone1
kb label node "$MESH_B-control-plane" topology.kubernetes.io/region=region2 topology.kubernetes.io/zone=zone2
ka version && ka get nodes -o wide && kb get nodes -o wide
awk '/^MemTotal:/{t=$2} /^MemAvailable:/{a=$2} END{printf "host memory in use: %d MiB of %d MiB\n", (t-a)/1024, t/1024}' /proc/meminfo
echo "elapsed: ${SECONDS}s"
```

### Task 1: Connect the clusters and meet a trust mismatch

```bash
cat > "$MESH_DIR/clusters.yaml" <<EOF
operator:
  replicas: 1
ipam:
  mode: kubernetes
clustermesh:
  useAPIServer: true
  config:
    enabled: true
    clusters:
      cluster-a:
        ips: ["$(mesh_ip "$MESH_A")"]
        port: 32379
      cluster-b:
        ips: ["$(mesh_ip "$MESH_B")"]
        port: 32379
  apiserver:
    service:
      type: NodePort
      nodePort: 32379
  mcsapi:
    enabled: true
    corednsAutoConfigure:
      enabled: true
EOF
cat "$MESH_DIR/clusters.yaml"
mesh_helm() {  # usage: mesh_helm <a|b> <helm arguments...>
  local side=$1; shift
  HELM_CACHE_HOME="$MESH_DIR/helm/cache" HELM_CONFIG_HOME="$MESH_DIR/helm/config" HELM_DATA_HOME="$MESH_DIR/helm/data" \
    command helm --kubeconfig "${MESH_DIR:?run the Setup block first}/$side.kubeconfig" "$@"
}
mesh_cilium() {  # usage: mesh_cilium <a|b> <cluster id>
  mesh_helm "$1" upgrade --install cilium cilium --repo https://helm.cilium.io/ --version 1.20.6 --namespace kube-system \
    --set cluster.name="cluster-$1" --set cluster.id="$2" -f "$MESH_DIR/clusters.yaml"
}
mesh_cilium a 1
mesh_cilium b 2
ka -n kube-system rollout status daemonset/cilium --timeout=300s && kb -n kube-system rollout status daemonset/cilium --timeout=300s
ka -n kube-system rollout status deployment/clustermesh-apiserver --timeout=300s && kb -n kube-system rollout status deployment/clustermesh-apiserver --timeout=300s
ka wait --for=condition=Ready node --all --timeout=300s && kb wait --for=condition=Ready node --all --timeout=300s
ka get ciliumnodes -o custom-columns=NAME:.metadata.name,POD_CIDRS:.spec.ipam.podCIDRs && kb get ciliumnodes -o custom-columns=NAME:.metadata.name,POD_CIDRS:.spec.ipam.podCIDRs
sleep 20
ka -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg status --all-clusters | grep -A6 ClusterMesh
ka -n kube-system exec deploy/clustermesh-apiserver -c kvstoremesh -- clustermesh-apiserver kvstoremesh-dbg status --verbose || true
ka -n kube-system exec deploy/clustermesh-apiserver -c kvstoremesh -- clustermesh-apiserver kvstoremesh-dbg troubleshoot || true
for k in ka kb; do echo "$k CA: $("$k" -n kube-system get secret cilium-ca -o go-template='{{index .data "ca.crt" | base64decode}}' | openssl x509 -noout -fingerprint -sha256)"; done
echo "elapsed: ${SECONDS}s"
```

```bash
ka -n kube-system get secret cilium-ca -o go-template='{"data":{"ca.crt":"{{index .data "ca.crt"}}","ca.key":"{{index .data "ca.key"}}"}}' |
  kb -n kube-system patch secret cilium-ca --type=merge --patch-file /dev/stdin
mesh_cilium b 2
kb -n kube-system rollout restart deployment/clustermesh-apiserver daemonset/cilium
kb -n kube-system rollout status deployment/clustermesh-apiserver --timeout=300s && kb -n kube-system rollout status daemonset/cilium --timeout=300s
for k in ka kb; do echo "$k CA: $("$k" -n kube-system get secret cilium-ca -o go-template='{{index .data "ca.crt" | base64decode}}' | openssl x509 -noout -fingerprint -sha256)"; done
mesh_ready() { "$1" -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg status --all-clusters 2>/dev/null | grep -q '1/1 remote clusters ready'; }
mesh_diag() {
  local k; for k in ka kb; do
    "$k" -n kube-system get pods -o wide
    "$k" -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg status --all-clusters | grep -A6 ClusterMesh
    "$k" -n kube-system exec deploy/clustermesh-apiserver -c kvstoremesh -- clustermesh-apiserver kvstoremesh-dbg status --verbose
    "$k" -n kube-system exec deploy/clustermesh-apiserver -c kvstoremesh -- clustermesh-apiserver kvstoremesh-dbg troubleshoot
  done; return 1
}
mesh_wait 240 "cluster-a sees cluster-b" mesh_ready ka || mesh_diag
mesh_wait 240 "cluster-b sees cluster-a" mesh_ready kb || mesh_diag
ka -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg status --all-clusters | grep -A6 ClusterMesh
ka -n kube-system exec deploy/clustermesh-apiserver -c kvstoremesh -- clustermesh-apiserver kvstoremesh-dbg status --verbose
ka -n kube-system exec deploy/clustermesh-apiserver -c kvstoremesh -- clustermesh-apiserver kvstoremesh-dbg troubleshoot
ka -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg node list
echo "elapsed: ${SECONDS}s"
```

### Task 2: A global Service, affinity and its limit

```bash
mesh_web() {  # usage: mesh_web <ka|kb> <region>
  "$1" create namespace web && "$1" -n web apply -f - <<EOF && "$1" -n web rollout status deployment/"echo-$2" --timeout=300s
apiVersion: apps/v1
kind: Deployment
metadata:
  name: echo-$2
spec:
  selector:
    matchLabels: {app: echo}
  template:
    metadata:
      labels: {app: echo}
    spec:
      containers:
      - name: echo
        image: $MESH_AGNHOST
        args: ["netexec", "--http-port=8080"]
        readinessProbe:
          tcpSocket: {port: 8080}
---
apiVersion: v1
kind: Service
metadata:
  name: echo
  annotations:
    service.cilium.io/global: "true"
spec:
  selector: {app: echo}
  ports:
  - port: 8080
EOF
}
mesh_web ka region1
mesh_web kb region2
ka -n web run client --image="$MESH_NETSHOOT" --restart=Never --command -- sleep infinity
ka -n web wait --for=condition=Ready pod/client --timeout=300s
mesh_ask() {  # usage: mesh_ask <n> <url>; count answers by Deployment and HTTP code
  local i; for ((i = 0; i < $1; i++)); do
    ka -n web exec client -- curl -s --max-time 3 -w ' HTTP %{http_code}\n' "$2" || true
  done | sed -E 's/^(echo-region[12])-[a-z0-9]+-[a-z0-9]+/\1/' | sort | uniq -c
}
mesh_only() { mesh_ask 10 http://echo.web:8080/hostname > "$MESH_DIR/answers.txt"; [[ $(tr -s ' ' < "$MESH_DIR/answers.txt") == " 10 $1" ]]; }
mesh_both() { mesh_ask 20 http://echo.web:8080/hostname > "$MESH_DIR/answers.txt"; grep -q region1 "$MESH_DIR/answers.txt" && grep -q region2 "$MESH_DIR/answers.txt"; }
mesh_wait 120 "answers from both clusters" mesh_both || { cat "$MESH_DIR/answers.txt"; mesh_diag; }
cat "$MESH_DIR/answers.txt"
ka -n web get service echo -o wide && ka -n web get endpointslices
ka -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg service list --clustermesh-affinity | grep -A2 ":8080"
ka -n web annotate service echo service.cilium.io/affinity=local
mesh_wait 60 "10 of 10 from region1 with local affinity" mesh_only "echo-region1 HTTP 200" || cat "$MESH_DIR/answers.txt"
ka -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg service list --clustermesh-affinity | grep -A2 ":8080"
ka -n web scale deployment echo-region1 --replicas=0
mesh_wait 60 "10 of 10 from region2 with no local backend" mesh_only "echo-region2 HTTP 200" || cat "$MESH_DIR/answers.txt"
ka -n web patch deployment echo-region1 --type=json -p '[{"op":"replace","path":"/spec/template/spec/containers/0/args","value":["netexec","--http-port=8080","--http-override=/echo?code=503&msg=region1-failing"]}]'
ka -n web scale deployment echo-region1 --replicas=1
ka -n web rollout status deployment/echo-region1 --timeout=180s
mesh_wait 60 "10 of 10 are region1's 503 while the Pod is Ready" mesh_only "region1-failing HTTP 503" || cat "$MESH_DIR/answers.txt"
ka -n web get pods -o wide
echo "elapsed: ${SECONDS}s"
```

### Task 3: Export with the MCS API

```bash
ka get crd serviceexports.multicluster.x-k8s.io serviceimports.multicluster.x-k8s.io
ka -n kube-system get configmap coredns -o jsonpath='{.data.Corefile}'
ka -n kube-system get deployment coredns -o jsonpath='{.spec.template.spec.containers[0].image}{"\n"}'
kb -n web create deployment orders --image="$MESH_AGNHOST" -- /agnhost netexec --http-port=8080
kb -n web expose deployment orders --port=8080
kb -n web rollout status deployment/orders --timeout=180s
ka -n web exec client -- dig +noall +comments orders.web.svc.clusterset.local | grep status:
kb apply -f - <<'EOF'
apiVersion: multicluster.x-k8s.io/v1beta1
kind: ServiceExport
metadata:
  name: orders
  namespace: web
EOF
mesh_imported() { ka -n web get serviceimport orders >/dev/null 2>&1; }
mesh_wait 120 "ServiceImport web/orders on cluster-a" mesh_imported || { kb -n web get serviceexport orders -o yaml; mesh_diag; }
kb -n web get serviceexport orders -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}: {.message}{"\n"}{end}'
ka -n web get serviceimport orders -o yaml
ka -n web get services
mesh_named() { [[ $(ka -n web exec client -- dig +short orders.web.svc.clusterset.local) =~ ^10\.110\. ]]; }
mesh_wait 120 "orders.web.svc.clusterset.local resolves on cluster-a" mesh_named || { ka -n web exec client -- dig orders.web.svc.clusterset.local; ka -n kube-system logs -l k8s-app=kube-dns --tail=30; }
ka -n web exec client -- dig +short orders.web.svc.clusterset.local
for ip in $(ka -n kube-system get pods -l k8s-app=kube-dns -o jsonpath='{.items[*].status.podIP}'); do echo "CoreDNS $ip: $(ka -n web exec client -- dig +short @"$ip" orders.web.svc.clusterset.local)"; done
mesh_orders() { MESH_ANSWER=$(ka -n web exec client -- curl -s --max-time 3 http://orders.web.svc.clusterset.local:8080/hostname) && [[ $MESH_ANSWER == orders-* ]]; }
mesh_wait 60 "an answer through the cluster-set name" mesh_orders
echo "answered by $MESH_ANSWER" && kb -n web get pod "$MESH_ANSWER" -o wide
ka -n web get service orders || true
kb -n web delete serviceexport orders
mesh_gone() { [[ $(ka -n web get serviceimport orders 2>&1) == *NotFound* && $(ka -n web exec client -- dig orders.web.svc.clusterset.local) == *'status: NXDOMAIN'* ]]; }
mesh_wait 120 "ServiceImport gone and the name NXDOMAIN after the withdrawal" mesh_gone
echo "elapsed: ${SECONDS}s"
```

### Task 4: Path MTU between the clusters

```bash
MESH_POD_B=$(kb -n web get pods -l app=echo -o jsonpath='{.items[0].status.podIP}') && echo "cluster-b Pod: $MESH_POD_B"
ka -n web exec client -- ip route
ka -n web exec client -- ip -o link show eth0
docker exec "$MESH_B-control-plane" ip -o link show eth0
MESH_MTU=$(ka -n web exec client -- ip route get "$MESH_POD_B" | grep -oE 'mtu [0-9]+' | head -1 | cut -d' ' -f2); echo "route MTU: ${MESH_MTU:-none}"
: "${MESH_MTU:=1450}"
ka -n web exec client -- ping -c 3 -W 2 -M do -s $((MESH_MTU - 28)) "$MESH_POD_B" || true
ka -n web exec client -- ping -c 3 -W 2 -M do -s $((MESH_MTU - 27)) "$MESH_POD_B" || true
docker exec "$MESH_B-control-plane" ip link set eth0 mtu 1400
sleep 5
ka -n web exec client -- ping -c 3 -W 2 -M do -s 56 "$MESH_POD_B" || true
ka -n web exec client -- ping -c 3 -W 2 -M do -s $((MESH_MTU - 28)) "$MESH_POD_B" || true
ka -n web exec client -- ping -c 3 -W 2 -M do -s 1322 "$MESH_POD_B" || true
ka -n web exec client -- tracepath -n -m 5 "$MESH_POD_B" || true
ka -n web exec client -- sh -c 'head -c 300000 /dev/zero > /tmp/big; curl -s -o /dev/null -w "upload: HTTP %{http_code} in %{time_total}s\n" --max-time 10 --data-binary @/tmp/big http://'"$MESH_POD_B"':8080/echo' || true
kb -n kube-system exec ds/cilium -c cilium-agent -- ip route
kb -n kube-system logs ds/cilium -c cilium-agent --since=60s | grep -i mtu || true
docker exec "$MESH_B-control-plane" ip link set eth0 mtu 1500
sleep 5
mesh_big() { ka -n web exec client -- ping -c 2 -W 2 -M do -s $((MESH_MTU - 28)) "$MESH_POD_B" >/dev/null; }
mesh_wait 60 "full-size packets cross again" mesh_big
mesh_wait 60 "cluster-a still sees cluster-b" mesh_ready ka
echo "elapsed: ${SECONDS}s"
```

### Task 5: Istio on two networks over the same clusters

```bash
MESH_SUBNET=$(docker network inspect kind -f '{{range .IPAM.Config}}{{.Subnet}} {{end}}' | tr ' ' '\n' | grep -E '^[0-9]+\.[0-9]+\.0\.0/16$' | head -1) && echo "kind network: $MESH_SUBNET"
MESH_PREFIX=${MESH_SUBNET%.0.0/16} && [[ $MESH_PREFIX =~ ^[0-9]+\.[0-9]+$ ]]
curl -fsSLo "$MESH_DIR/metallb-native.yaml" https://raw.githubusercontent.com/metallb/metallb/v0.16.2/config/manifests/metallb-native.yaml
echo "e5f7c268f114c446dc60aaad71b7cabf861f637743e033e354d7d48592807c6d  $MESH_DIR/metallb-native.yaml" | sha256sum --check --strict
ka apply -f "$MESH_DIR/metallb-native.yaml" >/dev/null && kb apply -f "$MESH_DIR/metallb-native.yaml" >/dev/null && echo "metallb manifests applied"
ka -n metallb-system rollout status deployment/controller --timeout=300s && ka -n metallb-system rollout status daemonset/speaker --timeout=300s
kb -n metallb-system rollout status deployment/controller --timeout=300s && kb -n metallb-system rollout status daemonset/speaker --timeout=300s
mesh_pool() {  # usage: mesh_pool <ka|kb> <first> <last>
  "$1" apply -f - <<EOF
apiVersion: metallb.io/v1beta1
kind: IPAddressPool
metadata: {name: lab, namespace: metallb-system}
spec:
  addresses: ["$MESH_PREFIX.255.$2-$MESH_PREFIX.255.$3"]
---
apiVersion: metallb.io/v1beta1
kind: L2Advertisement
metadata: {name: lab, namespace: metallb-system}
EOF
}
mesh_wait 120 "address pool on cluster-a" mesh_pool ka 200 209
mesh_wait 120 "address pool on cluster-b" mesh_pool kb 210 219
curl -fsSLo "$MESH_DIR/istio.tar.gz" https://github.com/istio/istio/releases/download/1.32.2/istio-1.32.2-linux-amd64.tar.gz
echo "a9aedb1cc3ba5fb70bad60cc18799711ef3d7f51ddd1ab4c89b7c15cc375ff11  $MESH_DIR/istio.tar.gz" | sha256sum --check --strict
tar -xzf "$MESH_DIR/istio.tar.gz" -C "$MESH_DIR" && MESH_ISTIO=$MESH_DIR/istio-1.32.2
mkdir -p "$MESH_DIR/certs" && make -C "$MESH_DIR/certs" -f "$MESH_ISTIO/tools/certs/Makefile.selfsigned.mk" root-ca cluster-a-cacerts cluster-b-cacerts >/dev/null && ls "$MESH_DIR/certs/cluster-a" "$MESH_DIR/certs/cluster-b"
mesh_istio() {  # usage: mesh_istio <a|b> <network>
  local k="k$1" kc=$MESH_DIR/$1.kubeconfig certs=$MESH_DIR/certs/cluster-$1
  "$k" create namespace istio-system && "$k" label namespace istio-system topology.istio.io/network="$2" &&
    "$k" -n istio-system create secret generic cacerts --from-file="$certs/ca-cert.pem" --from-file="$certs/ca-key.pem" \
      --from-file="$certs/root-cert.pem" --from-file="$certs/cert-chain.pem" &&
    cat > "$MESH_DIR/istio-$1.yaml" <<EOF &&
apiVersion: install.istio.io/v1alpha1
kind: IstioOperator
spec:
  profile: minimal
  values:
    global:
      meshID: mesh1
      multiCluster:
        clusterName: cluster-$1
      network: $2
EOF
    "$MESH_ISTIO/bin/istioctl" install --kubeconfig "$kc" -y -f "$MESH_DIR/istio-$1.yaml" &&
    "$MESH_ISTIO/samples/multicluster/gen-eastwest-gateway.sh" --network "$2" | "$MESH_ISTIO/bin/istioctl" install --kubeconfig "$kc" -y -f - &&
    "$k" -n istio-system apply -f "$MESH_ISTIO/samples/multicluster/expose-services.yaml"
}
mesh_istio a network1
mesh_istio b network2
mesh_lb() { [[ -n $("$1" -n istio-system get service istio-eastwestgateway -o jsonpath='{.status.loadBalancer.ingress[0].ip}') ]]; }
mesh_wait 180 "east-west gateway address on cluster-a" mesh_lb ka
mesh_wait 180 "east-west gateway address on cluster-b" mesh_lb kb
"$MESH_ISTIO/bin/istioctl" create-remote-secret --kubeconfig "$MESH_DIR/a.kubeconfig" --name=cluster-a | kb apply -f -
"$MESH_ISTIO/bin/istioctl" create-remote-secret --kubeconfig "$MESH_DIR/b.kubeconfig" --name=cluster-b | ka apply -f -
"$MESH_ISTIO/bin/istioctl" remote-clusters --kubeconfig "$MESH_DIR/a.kubeconfig"
echo "elapsed: ${SECONDS}s"
```

```bash
mesh_sample() {  # usage: mesh_sample <ka|kb> <region>
  "$1" create namespace sample && "$1" label namespace sample istio-injection=enabled && "$1" -n sample apply -f - <<EOF && "$1" -n sample rollout status deployment/"echo-$2" --timeout=300s
apiVersion: apps/v1
kind: Deployment
metadata:
  name: echo-$2
spec:
  selector:
    matchLabels: {app: echo}
  template:
    metadata:
      labels: {app: echo}
    spec:
      containers:
      - name: echo
        image: $MESH_AGNHOST
        args: ["netexec", "--http-port=8080"]
---
apiVersion: v1
kind: Service
metadata:
  name: echo
spec:
  selector: {app: echo}
  ports:
  - name: http
    port: 8080
EOF
}
mesh_sample ka region1
mesh_sample kb region2
ka -n sample run client --image="$MESH_NETSHOOT" --restart=Never --command -- sleep infinity
ka -n sample wait --for=condition=Ready pod/client --timeout=300s
mesh_eps() { "$MESH_ISTIO/bin/istioctl" --kubeconfig "$MESH_DIR/a.kubeconfig" proxy-config endpoints client.sample --cluster 'outbound|8080||echo.sample.svc.cluster.local'; }
mesh_two() { [[ $(mesh_eps | grep -c HEALTHY) -eq 2 ]]; }
mesh_wait 180 "client sidecar lists two endpoints" mesh_two || mesh_diag
mesh_eps
mesh_ask_istio() {  # usage: mesh_ask_istio <n>
  local i; for ((i = 0; i < $1; i++)); do
    ka -n sample exec client -c client -- curl -s --max-time 5 -w ' HTTP %{http_code}\n' http://echo.sample:8080/hostname || true
  done | sed -E 's/^(echo-region[12])-[a-z0-9]+-[a-z0-9]+/\1/' | sort | uniq -c
}
mesh_istio_both() { mesh_ask_istio 20 > "$MESH_DIR/answers.txt"; grep -q region1 "$MESH_DIR/answers.txt" && grep -q region2 "$MESH_DIR/answers.txt"; }
mesh_istio_only() { mesh_ask_istio 10 > "$MESH_DIR/answers.txt"; [[ $(tr -s ' ' < "$MESH_DIR/answers.txt") == " 10 $1" ]]; }
mesh_wait 180 "mesh answers from both clusters" mesh_istio_both && cat "$MESH_DIR/answers.txt"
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
mesh_wait 120 "10 of 10 stay in region1" mesh_istio_only "echo-region1 HTTP 200"
ka -n sample patch deployment echo-region1 --type=json -p '[{"op":"replace","path":"/spec/template/spec/containers/0/args","value":["netexec","--http-port=8080","--http-override=/echo?code=503&msg=region1-failing"]}]'
ka -n sample rollout status deployment/echo-region1 --timeout=180s
mesh_wait 60 "10 of 10 are region1's 503 without maxEjectionPercent" mesh_istio_only "region1-failing HTTP 503" || cat "$MESH_DIR/answers.txt"
mesh_eps
ka -n sample patch destinationrule echo --type=merge -p '{"spec":{"trafficPolicy":{"outlierDetection":{"maxEjectionPercent":100}}}}'
mesh_wait 120 "10 of 10 fail over to region2" mesh_istio_only "echo-region2 HTTP 200" || cat "$MESH_DIR/answers.txt"
mesh_eps
ka -n sample get pods -o wide
awk '/^MemTotal:/{t=$2} /^MemAvailable:/{a=$2} END{printf "host memory in use: %d MiB of %d MiB\n", (t-a)/1024, t/1024}' /proc/meminfo
for k in ka kb; do "$k" get pods -A -o jsonpath='{range .items[*]}{range .status.containerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{end}' | sort -u; done
echo "elapsed: ${SECONDS}s"
```

### Cleanup

```bash
KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$MESH_A"
KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$MESH_B"
rm -rf "${MESH_DIR:?}" && echo "trial removed"
```
