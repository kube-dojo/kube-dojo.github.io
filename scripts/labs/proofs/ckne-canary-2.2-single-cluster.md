# CKNE canary 2.2: one cluster for BGP, externalTrafficPolicy, Cilium Egress Gateway and Istio egress

This page is a feasibility canary for CKNE Module 2.2 (Routing to Expose Networks
and Cluster Egress Gateways), not a lesson. It runs the shape the approved track
design names: ONE two-node kind cluster without kube-proxy, with Cilium (kube-proxy
replacement, BGP control plane, Egress Gateway) and an Istio sidecar mesh
(`REGISTRY_ONLY`, an egress gateway, and a NetworkPolicy that closes the sidecar
bypass), plus an FRR router and an external server as containers on kind's Docker
network. It joins the separately proven canaries 2.2a and 2.2b (commit
`c20e4d17e13403fde586f6156c2ef99d531e86df`); Cilium adds the two settings its
Istio integration guide requires with kube-proxy replacement
(`socketLB.hostNamespaceOnly=true`, `cni.exclusive=false`).

Pinned on 2026-12-21 against upstream release pages and registries: Kubernetes
1.37.0 (kind node image from `docs/pins/kubernetes.yaml`), Cilium 1.20.6, Istio
1.32.2, FRR 10.7.1, agnhost 2.61 and curl 8.24.0.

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
    k get serviceentry,gateway.networking.istio.io,virtualservice,destinationrule,networkpolicy -A
    k -n app logs client -c istio-proxy --tail=40
    k -n istio-system logs deployment/istio-egressgateway --tail=40
    k -n istio-system logs deployment/istiod --tail=60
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

### Install Cilium with kube-proxy replacement, BGP, Egress Gateway and the Istio settings

```bash
h install cilium cilium --repo https://helm.cilium.io/ --version 1.20.6 --namespace kube-system \
  --set kubeProxyReplacement=true \
  --set k8sServiceHost="$C22_CP" --set k8sServicePort=6443 \
  --set ipam.mode=kubernetes \
  --set bgpControlPlane.enabled=true \
  --set egressGateway.enabled=true \
  --set bpf.masquerade=true \
  --set operator.replicas=1 \
  --set socketLB.hostNamespaceOnly=true --set cni.exclusive=false
k -n kube-system rollout status daemonset/cilium --timeout=300s
k -n kube-system rollout status deployment/cilium-operator --timeout=300s
k wait --for=condition=Ready node --all --timeout=300s
k -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg status | grep -E 'KubeProxyReplacement|Masquerading|Routing'
k -n kube-system get configmap cilium-config -o jsonpath='enable-bgp-control-plane={.data.enable-bgp-control-plane}{"\n"}enable-egress-gateway={.data.enable-egress-gateway}{"\n"}bpf-lb-sock-hostns-only={.data.bpf-lb-sock-hostns-only}{"\n"}cni-exclusive={.data.cni-exclusive}{"\n"}'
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

### Install Istio with REGISTRY_ONLY and an egress gateway

```bash
h repo add istio https://blob.istio.io/istio-release/charts
h install istio-base istio/base --version 1.32.2 --namespace istio-system --create-namespace --wait --timeout 5m
h install istiod istio/istiod --version 1.32.2 --namespace istio-system \
  --set meshConfig.outboundTrafficPolicy.mode=REGISTRY_ONLY \
  --set meshConfig.accessLogFile=/dev/stdout \
  --set pilot.resources.requests.cpu=100m --set pilot.resources.requests.memory=256Mi \
  --wait --timeout 5m
h install istio-egressgateway istio/gateway --version 1.32.2 --namespace istio-system \
  --set service.type=ClusterIP --set autoscaling.enabled=false --wait --timeout 5m
k -n istio-system get pods -l istio=egressgateway -o wide
k -n istio-system get configmap istio -o jsonpath='{.data.mesh}' | grep -A1 outboundTrafficPolicy
```

### Start a client Pod with a sidecar

```bash
k create namespace app
k label namespace app istio-injection=enabled
k -n app run client --image=curlimages/curl:8.24.0@sha256:7e4453d5b75226300a567e6b7b865d8c0da503d1550bbf5cd57849d69c8d9d4c \
  --restart=Never --command -- sleep 3600
k -n app wait --for=condition=Ready pod/client --timeout=180s
k -n app get pod client -o jsonpath='{range .spec.initContainers[*]}{.name}{" "}{end}{range .spec.containers[*]}{.name}{" "}{end}{"\n"}'
c22b_code() {
  k -n app exec client -c client -- curl -s -o /dev/null -w '%{http_code}' --max-time 10 \
    --resolve "$1:8080:$C22_EXT_IP" "http://$1:8080/hostname"
  true
}
```

### An unregistered host is blocked

```bash
C22B_CODE_BEFORE=$(c22b_code external.lab) && echo "external.lab before any ServiceEntry: HTTP $C22B_CODE_BEFORE"
sleep 3
k -n app logs client -c istio-proxy --tail=3
```

### Register the host with a ServiceEntry

```bash
k -n app apply -f - <<EOF
apiVersion: networking.istio.io/v1
kind: ServiceEntry
metadata:
  name: external-lab
spec:
  hosts:
  - external.lab
  location: MESH_EXTERNAL
  resolution: STATIC
  ports:
  - number: 8080
    name: http
    protocol: HTTP
  endpoints:
  - address: $C22_EXT_IP
EOF
for c22b_try in {1..30}; do [[ $(c22b_code external.lab) == 200 ]] && break; sleep 2; done
C22B_CODE_SE=$(c22b_code external.lab) && echo "external.lab with a ServiceEntry: HTTP $C22B_CODE_SE"
C22B_CODE_OTHER=$(c22b_code other.lab) && echo "other.lab, still unregistered: HTTP $C22B_CODE_OTHER"
k -n app exec client -c client -- curl -sS --max-time 10 --resolve "external.lab:8080:$C22_EXT_IP" http://external.lab:8080/hostname; echo
sleep 3
k -n app logs client -c istio-proxy --tail=4
```

### Send the host through the egress gateway

```bash
k apply -f - <<EOF
apiVersion: networking.istio.io/v1
kind: Gateway
metadata:
  name: external-egress
  namespace: istio-system
spec:
  selector:
    istio: egressgateway
  servers:
  - port:
      number: 80
      name: http
      protocol: HTTP
    hosts:
    - external.lab
---
apiVersion: networking.istio.io/v1
kind: DestinationRule
metadata:
  name: egressgateway-for-external-lab
  namespace: app
spec:
  host: istio-egressgateway.istio-system.svc.cluster.local
  subsets:
  - name: external-lab
---
apiVersion: networking.istio.io/v1
kind: VirtualService
metadata:
  name: external-lab-via-egress
  namespace: app
spec:
  hosts:
  - external.lab
  gateways:
  - istio-system/external-egress
  - mesh
  http:
  - match:
    - gateways:
      - mesh
      port: 8080
    route:
    - destination:
        host: istio-egressgateway.istio-system.svc.cluster.local
        subset: external-lab
        port:
          number: 80
  - match:
    - gateways:
      - istio-system/external-egress
      port: 80
    route:
    - destination:
        host: external.lab
        port:
          number: 8080
EOF
sleep 10
for c22b_try in {1..30}; do
  [[ $(c22b_code external.lab) == 200 ]] && k -n istio-system logs deployment/istio-egressgateway --tail=20 | grep -q 'outbound|8080||external.lab' && break
  sleep 2
done
C22B_CODE_GW=$(c22b_code external.lab) && echo "external.lab through the egress gateway: HTTP $C22B_CODE_GW"
sleep 3
k -n app logs client -c istio-proxy --tail=3
k -n istio-system logs deployment/istio-egressgateway --tail=3
```

### Remove the egress gateway and watch the route fail

```bash
k -n istio-system scale deployment istio-egressgateway --replicas=0
for c22b_try in {1..60}; do [[ -z $(k -n istio-system get pods -l istio=egressgateway -o name) ]] && break; sleep 2; done
sleep 5
C22B_CODE_NOGW=$(c22b_code external.lab) && echo "external.lab with the egress gateway scaled to zero: HTTP $C22B_CODE_NOGW"
```

### A Pod without a sidecar bypasses the mesh until a NetworkPolicy closes the path

`REGISTRY_ONLY` and the egress gateway act only on traffic that passes through a
sidecar. A Pod that opts out of injection reaches the external host directly. A
NetworkPolicy that lets the namespace send traffic only to the mesh control plane,
the egress gateway and DNS closes that path. Cilium enforces the
NetworkPolicy.

```bash
k -n istio-system scale deployment istio-egressgateway --replicas=1
k -n istio-system rollout status deployment/istio-egressgateway --timeout=180s
k -n app run bypass --image=curlimages/curl:8.24.0@sha256:7e4453d5b75226300a567e6b7b865d8c0da503d1550bbf5cd57849d69c8d9d4c \
  --labels=sidecar.istio.io/inject=false --restart=Never --command -- sleep 3600
k -n app wait --for=condition=Ready pod/bypass --timeout=120s
k -n app get pod bypass -o jsonpath='bypass containers: {range .spec.initContainers[*]}{.name}{" "}{end}{range .spec.containers[*]}{.name}{" "}{end}{"\n"}'
c22b_direct() {
  k -n app exec bypass -- curl -s -o /dev/null -w '%{http_code}' --max-time 5 "http://$C22_EXT_IP:8080/hostname"
  true
}
for c22b_try in {1..30}; do [[ $(c22b_code external.lab) == 200 ]] && break; sleep 2; done
C22B_CODE_BYPASS=$(c22b_direct) && echo "sidecar-less Pod, direct to the external host: HTTP $C22B_CODE_BYPASS"
k -n app apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: egress-through-mesh-only
spec:
  podSelector: {}
  policyTypes:
  - Egress
  egress:
  - to:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: istio-system
  - to:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: kube-system
      podSelector:
        matchLabels:
          k8s-app: kube-dns
    ports:
    - protocol: UDP
      port: 53
    - protocol: TCP
      port: 53
EOF
for c22b_try in {1..30}; do [[ $(c22b_direct) != 200 ]] && break; sleep 2; done
C22B_CODE_BYPASS_NP=$(c22b_direct) && echo "sidecar-less Pod with the NetworkPolicy: HTTP $C22B_CODE_BYPASS_NP"
C22B_CODE_GW_NP=$(c22b_code external.lab) && echo "sidecar Pod through the egress gateway with the NetworkPolicy: HTTP $C22B_CODE_GW_NP"
```

### Record what ran

```bash
k get pods -A -o jsonpath='{range .items[*]}{range .status.initContainerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{range .status.containerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{end}' | sort -u
docker inspect -f '{{.Config.Image}} {{.Image}}' "$C22_FRR" "$C22_EXT"
h list -A
```

### Cleanup

```bash
KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$C22_CLUSTER"
docker rm -f "$C22_FRR" "$C22_EXT"
rm -rf -- "$C22_DIR"
C22_CLEAN=true
echo "canary 2.2 wall time: $((SECONDS - C22_START)) s"
```
