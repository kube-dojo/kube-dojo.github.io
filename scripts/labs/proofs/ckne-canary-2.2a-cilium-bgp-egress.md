# CKNE canary 2.2a: Cilium BGP, externalTrafficPolicy and Egress Gateway on kind

This page is a feasibility canary for CKNE Module 2.2 (Routing to Expose Networks
and Cluster Egress Gateways), not a lesson. The lab harness
(`scripts/labs/lab_proof.py`) runs every block below on the hosted runner to
answer three questions for the module's writer: can a two-node kind cluster
running Cilium peer over BGP with an FRR router in a container on kind's Docker
network, does the router's view and the client source IP change as the Service's
`externalTrafficPolicy` changes, and does a `CiliumEgressGatewayPolicy` make a
Pod's traffic leave from a chosen node's address?

Pinned on 2026-12-21 against upstream release pages and registries: Kubernetes
1.37.0 (kind node image from `docs/pins/kubernetes.yaml`), Cilium 1.20.6 (Helm
chart), FRR 10.7.1 (`quay.io/frrouting/frr`), agnhost 2.61 and curl 8.24.0.

## Canary

### Setup

kind installs no CNI and no kube-proxy; Cilium replaces both.

```bash
C22_START=$SECONDS
C22_DIR=$(mktemp -d /tmp/ckne-c22.XXXXXXXX)
C22_CLUSTER=ckne-c22-$(printf %s "${C22_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
C22_FRR=$C22_CLUSTER-frr
C22_EXT=$C22_CLUSTER-ext
k() {
  command kubectl --kubeconfig "${C22_DIR:?}/kubeconfig" --cache-dir "$C22_DIR/cache" \
    --context "kind-${C22_CLUSTER:?}" "$@"
}
h() {
  HELM_CACHE_HOME="${C22_DIR:?}/helm/cache" HELM_CONFIG_HOME="$C22_DIR/helm/config" \
    HELM_DATA_HOME="$C22_DIR/helm/data" \
    command helm --kubeconfig "$C22_DIR/kubeconfig" --kube-context "kind-${C22_CLUSTER:?}" "$@"
}
c22_exit() {
  if [[ -z ${C22_CLEAN:-} && -n ${C22_CREATED:-} ]]; then
    echo '=== canary failed: diagnostics before deleting the cluster ==='
    k get pods -A -o wide
    k get events -A --sort-by=.lastTimestamp | tail -n 60
    k get ciliumbgpnodeconfigs -o yaml
    k -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg bgp peers
    k -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg status --verbose
    docker exec "$C22_FRR" vtysh -c 'show bgp ipv4 unicast summary' -c 'show ip bgp' -c 'show ip route'
    docker logs --tail 80 "$C22_FRR"
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$C22_CLUSTER"
  fi
  if [[ -z ${C22_CLEAN:-} ]]; then
    docker rm -f "$C22_FRR" "$C22_EXT"
  fi
}
trap c22_exit EXIT
printf 'C22_DIR=%s\nC22_CLUSTER=%s\n' "$C22_DIR" "$C22_CLUSTER"
kind version
kubectl version --client
helm version --short
mkdir "$C22_DIR/files" && cat > "$C22_DIR/files/kind.yaml" <<'EOF'
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
networking:
  disableDefaultCNI: true
  kubeProxyMode: "none"
nodes:
- role: control-plane
- role: worker
EOF
KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$C22_CLUSTER" \
  --kubeconfig "$C22_DIR/kubeconfig" --config "$C22_DIR/files/kind.yaml" \
  --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
C22_CREATED=true
C22_CP=$C22_CLUSTER-control-plane
C22_WORKER=$C22_CLUSTER-worker
C22_CP_IP=$(docker inspect -f '{{.NetworkSettings.Networks.kind.IPAddress}}' "$C22_CP")
C22_WORKER_IP=$(docker inspect -f '{{.NetworkSettings.Networks.kind.IPAddress}}' "$C22_WORKER")
C22_SUBNET=$(docker network inspect kind -f '{{range .IPAM.Config}}{{.Subnet}}{{"\n"}}{{end}}' | grep -F . | head -n 1)
printf 'control-plane %s\nworker %s\nkind IPv4 subnet %s\n' "$C22_CP_IP" "$C22_WORKER_IP" "$C22_SUBNET"
[[ -n $C22_CP_IP && -n $C22_WORKER_IP && -n $C22_SUBNET ]]
```

### Install Cilium with kube-proxy replacement, BGP and Egress Gateway

```bash
h install cilium cilium --repo https://helm.cilium.io/ --version 1.20.6 --namespace kube-system \
  --set kubeProxyReplacement=true \
  --set k8sServiceHost="$C22_CP" --set k8sServicePort=6443 \
  --set ipam.mode=kubernetes \
  --set bgpControlPlane.enabled=true \
  --set egressGateway.enabled=true \
  --set bpf.masquerade=true \
  --set operator.replicas=1
k -n kube-system rollout status daemonset/cilium --timeout=300s
k -n kube-system rollout status deployment/cilium-operator --timeout=300s
k wait --for=condition=Ready node --all --timeout=300s
k -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg status | grep -E 'KubeProxyReplacement|Masquerading|Routing'
k -n kube-system get configmap cilium-config -o jsonpath='enable-bgp-control-plane={.data.enable-bgp-control-plane}{"\n"}enable-egress-gateway={.data.enable-egress-gateway}{"\n"}'
```

### Start an FRR router on kind's Docker network

The router accepts BGP sessions from any address in kind's subnet (dynamic
neighbors), so it needs no node address in its configuration.

```bash
mkdir "$C22_DIR/frr"
docker run --rm --entrypoint cat quay.io/frrouting/frr:10.7.1@sha256:e995beaa50fdc9edb35eadcfefa29b7f062cc06f2b812613789b68fa541554d2 /etc/frr/daemons > "$C22_DIR/frr/daemons"
sed -i 's/^bgpd=no$/bgpd=yes/' "$C22_DIR/frr/daemons" && grep -x 'bgpd=yes' "$C22_DIR/frr/daemons"
cat > "$C22_DIR/frr/frr.conf" <<EOF
frr defaults traditional
hostname canary-frr
log stdout
!
router bgp 65000
 no bgp ebgp-requires-policy
 neighbor CILIUM peer-group
 neighbor CILIUM remote-as 65001
 bgp listen range $C22_SUBNET peer-group CILIUM
 !
 address-family ipv4 unicast
  maximum-paths 8
 exit-address-family
!
EOF
printf '%s\n' 'service integrated-vtysh-config' > "$C22_DIR/frr/vtysh.conf"
chmod 0644 "$C22_DIR/frr/daemons" "$C22_DIR/frr/frr.conf" "$C22_DIR/frr/vtysh.conf"
docker run -d --name "$C22_FRR" --network kind --cap-add NET_ADMIN --cap-add NET_RAW --cap-add SYS_ADMIN \
  -v "$C22_DIR/frr/daemons:/etc/frr/daemons:ro" -v "$C22_DIR/frr/frr.conf:/etc/frr/frr.conf:ro" \
  -v "$C22_DIR/frr/vtysh.conf:/etc/frr/vtysh.conf:ro" \
  quay.io/frrouting/frr:10.7.1@sha256:e995beaa50fdc9edb35eadcfefa29b7f062cc06f2b812613789b68fa541554d2
C22_FRR_IP=$(docker inspect -f '{{.NetworkSettings.Networks.kind.IPAddress}}' "$C22_FRR") && echo "FRR $C22_FRR_IP"
for c22_try in {1..30}; do docker exec "$C22_FRR" vtysh -c 'show bgp ipv4 unicast summary' >/dev/null 2>&1 && break; sleep 2; done
docker exec "$C22_FRR" vtysh -c 'show running-config'
```

### Peer Cilium with the router

```bash
k apply -f - <<EOF
apiVersion: cilium.io/v2
kind: CiliumBGPClusterConfig
metadata:
  name: canary
spec:
  bgpInstances:
  - name: canary-65001
    localASN: 65001
    peers:
    - name: frr
      peerASN: 65000
      peerAddress: $C22_FRR_IP
      peerConfigRef:
        name: frr
---
apiVersion: cilium.io/v2
kind: CiliumBGPPeerConfig
metadata:
  name: frr
spec:
  families:
  - afi: ipv4
    safi: unicast
    advertisements:
      matchLabels:
        advertise: canary
---
apiVersion: cilium.io/v2
kind: CiliumBGPAdvertisement
metadata:
  name: canary-services
  labels:
    advertise: canary
spec:
  advertisements:
  - advertisementType: Service
    service:
      addresses:
      - LoadBalancerIP
    selector:
      matchLabels:
        bgp: canary
---
apiVersion: cilium.io/v2
kind: CiliumLoadBalancerIPPool
metadata:
  name: canary-pool
spec:
  blocks:
  - start: 10.250.0.10
    stop: 10.250.0.20
EOF
c22_established() {
  docker exec "$C22_FRR" vtysh -c 'show bgp ipv4 unicast summary json' |
    jq '[(.peers // {})[] | select(.state == "Established")] | length'
}
for c22_try in {1..60}; do [[ $(c22_established) == 2 ]] && break; sleep 2; done
echo "FRR sessions established: $(c22_established)"
docker exec "$C22_FRR" vtysh -c 'show bgp ipv4 unicast summary'
k -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg bgp peers
```

### Expose a Service and read its route on the router

One echo Pod runs on the worker. Its Service starts with
`externalTrafficPolicy: Cluster`.

```bash
k create namespace net
k -n net apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: echo
spec:
  replicas: 1
  selector:
    matchLabels:
      app: echo
  template:
    metadata:
      labels:
        app: echo
    spec:
      nodeSelector:
        kubernetes.io/hostname: $C22_WORKER
      containers:
      - name: echo
        image: registry.k8s.io/e2e-test-images/agnhost:2.61@sha256:101f3357d1ad890c3090e78ea6c6a47dc5137cbe19836796e13d5dcb2b84d2e6
        args: ["netexec", "--http-port=8080"]
        ports:
        - containerPort: 8080
---
apiVersion: v1
kind: Service
metadata:
  name: echo
  labels:
    bgp: canary
spec:
  type: LoadBalancer
  externalTrafficPolicy: Cluster
  selector:
    app: echo
  ports:
  - port: 80
    targetPort: 8080
EOF
k -n net rollout status deployment/echo --timeout=180s
for c22_try in {1..30}; do C22_LB=$(k -n net get service echo -o jsonpath='{.status.loadBalancer.ingress[0].ip}'); [[ -n $C22_LB ]] && break; sleep 2; done
C22_NODEPORT=$(k -n net get service echo -o jsonpath='{.spec.ports[0].nodePort}') && echo "LoadBalancer IP $C22_LB, NodePort $C22_NODEPORT"
c22_paths() {
  docker exec "$C22_FRR" vtysh -c "show ip bgp $C22_LB/32 json" | jq -r '[.paths[]?.nexthops[0].ip] | sort | join(" ")'
}
for c22_try in {1..30}; do [[ $(c22_paths | wc -w) == 2 ]] && break; sleep 2; done
echo "BGP next hops for $C22_LB/32: $(c22_paths)"
docker exec "$C22_FRR" vtysh -c "show ip bgp $C22_LB/32"
docker exec "$C22_FRR" ip route show "$C22_LB"
```

### Source IP with externalTrafficPolicy: Cluster

The client runs in the FRR container's network namespace, so it uses the routes
FRR learned. The echo server reports the source address it saw.

```bash
c22_curl() {
  docker run --rm --network "container:$C22_FRR" \
    curlimages/curl:8.24.0@sha256:7e4453d5b75226300a567e6b7b865d8c0da503d1550bbf5cd57849d69c8d9d4c \
    -sS --max-time 5 "$@"
}
for c22_i in 1 2 3 4 5 6; do c22_curl "http://$C22_LB/clientip"; echo; done | tee "$C22_DIR/cluster-lb.txt"
c22_curl "http://$C22_CP_IP:$C22_NODEPORT/clientip" | tee "$C22_DIR/cluster-cp-nodeport.txt"; echo
echo "client is $C22_FRR_IP; via control-plane NodePort the Pod saw $(cut -d: -f1 "$C22_DIR/cluster-cp-nodeport.txt")"
C22_CP_ROUTER=$(k get ciliumnode "$C22_CP" -o jsonpath='{.spec.addresses[?(@.type=="CiliumInternalIP")].ip}') && echo "control-plane CiliumInternalIP (cilium_host) $C22_CP_ROUTER"
```

### Source IP with externalTrafficPolicy: Local

```bash
k -n net patch service echo -p '{"spec":{"externalTrafficPolicy":"Local"}}'
for c22_try in {1..60}; do [[ $(c22_paths) == "$C22_WORKER_IP" ]] && break; sleep 2; done
echo "BGP next hops for $C22_LB/32: $(c22_paths)"
docker exec "$C22_FRR" ip route show "$C22_LB"
for c22_i in 1 2 3 4 5 6; do c22_curl "http://$C22_LB/clientip"; echo; done | tee "$C22_DIR/local-lb.txt"
c22_cp_rc=0
c22_curl "http://$C22_CP_IP:$C22_NODEPORT/clientip" || c22_cp_rc=$?
echo "control-plane NodePort with Local and no local endpoint: curl exit $c22_cp_rc"
```

### Egress Gateway: pin a Pod's exit address to the control-plane node

```bash
docker run -d --name "$C22_EXT" --network kind \
  registry.k8s.io/e2e-test-images/agnhost:2.61@sha256:101f3357d1ad890c3090e78ea6c6a47dc5137cbe19836796e13d5dcb2b84d2e6 \
  netexec --http-port=8080
C22_EXT_IP=$(docker inspect -f '{{.NetworkSettings.Networks.kind.IPAddress}}' "$C22_EXT") && echo "external server $C22_EXT_IP"
k -n net apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: egress-client
  labels:
    app: egress-client
spec:
  nodeSelector:
    kubernetes.io/hostname: $C22_WORKER
  containers:
  - name: curl
    image: curlimages/curl:8.24.0@sha256:7e4453d5b75226300a567e6b7b865d8c0da503d1550bbf5cd57849d69c8d9d4c
    command: ["sleep", "3600"]
EOF
k -n net wait --for=condition=Ready pod/egress-client --timeout=120s
c22_seen() { k -n net exec egress-client -- curl -sS --max-time 5 "http://$C22_EXT_IP:8080/clientip" | cut -d: -f1; }
for c22_try in {1..15}; do C22_BEFORE=$(c22_seen) && [[ -n $C22_BEFORE ]] && break; sleep 2; done
echo "without a policy the server saw $C22_BEFORE (worker $C22_WORKER_IP, control-plane $C22_CP_IP)"
k apply -f - <<EOF
apiVersion: cilium.io/v2
kind: CiliumEgressGatewayPolicy
metadata:
  name: canary-egress
spec:
  selectors:
  - podSelector:
      matchLabels:
        app: egress-client
        io.kubernetes.pod.namespace: net
  destinationCIDRs:
  - $C22_EXT_IP/32
  egressGateway:
    nodeSelector:
      matchLabels:
        kubernetes.io/hostname: $C22_CP
EOF
for c22_try in {1..30}; do [[ $(c22_seen) == "$C22_CP_IP" ]] && break; sleep 2; done
for c22_i in 1 2 3 4 5; do c22_seen; done | tee "$C22_DIR/egress-after.txt"
k -n kube-system exec "$(k -n kube-system get pods -l k8s-app=cilium --field-selector spec.nodeName="$C22_WORKER" -o name)" -c cilium-agent -- cilium-dbg bpf egress list
```

### Record what ran

```bash
k get pods -A -o jsonpath='{range .items[*]}{range .status.containerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{end}' | sort -u
docker inspect -f '{{.Config.Image}} {{.Image}}' "$C22_FRR" "$C22_EXT"
docker exec "$C22_FRR" vtysh -c 'show version' | head -n 2
```

### Cleanup

```bash
KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$C22_CLUSTER"
docker rm -f "$C22_FRR" "$C22_EXT"
rm -rf -- "$C22_DIR"
C22_CLEAN=true
echo "canary 2.2a wall time: $((SECONDS - C22_START)) s"
```
