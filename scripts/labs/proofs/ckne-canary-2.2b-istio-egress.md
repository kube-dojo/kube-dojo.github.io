# CKNE canary 2.2b: Istio REGISTRY_ONLY and an egress gateway on kind

This page is a feasibility canary for CKNE Module 2.2 (Routing to Expose Networks
and Cluster Egress Gateways), not a lesson. The lab harness
(`scripts/labs/lab_proof.py`) runs every block below on the hosted runner to
answer one question for the module's writer: on a one-node kind cluster, does an
Istio mesh with `outboundTrafficPolicy: REGISTRY_ONLY` block an unregistered
external host, admit it once a `ServiceEntry` registers it, and send it through an
egress gateway with a `Gateway`, `VirtualService` and `DestinationRule`?

The external host is an agnhost container on kind's Docker network, so the
canary needs no Internet destination. Pinned on 2026-12-21 against upstream
release pages and registries: Kubernetes 1.37.0 (kind node image from
`docs/pins/kubernetes.yaml`, kind's default CNI), Istio 1.32.2 (Helm charts
`base`, `istiod` and `gateway` from `https://blob.istio.io/istio-release/charts`,
sidecar mode), agnhost 2.61 and curl 8.24.0.

## Canary

### Setup

```bash
C22B_START=$SECONDS
C22B_DIR=$(mktemp -d /tmp/ckne-c22b.XXXXXXXX)
C22B_CLUSTER=ckne-c22b-$(printf %s "${C22B_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
C22B_EXT=$C22B_CLUSTER-ext
k() {
  command kubectl --kubeconfig "${C22B_DIR:?}/kubeconfig" --cache-dir "$C22B_DIR/cache" \
    --context "kind-${C22B_CLUSTER:?}" "$@"
}
h() {
  HELM_CACHE_HOME="${C22B_DIR:?}/helm/cache" HELM_CONFIG_HOME="$C22B_DIR/helm/config" \
    HELM_DATA_HOME="$C22B_DIR/helm/data" \
    command helm --kubeconfig "$C22B_DIR/kubeconfig" --kube-context "kind-${C22B_CLUSTER:?}" "$@"
}
c22b_exit() {
  if [[ -z ${C22B_CLEAN:-} && -n ${C22B_CREATED:-} ]]; then
    echo '=== canary failed: diagnostics before deleting the cluster ==='
    k get pods -A -o wide
    k get events -A --sort-by=.lastTimestamp | tail -n 60
    k get serviceentry,gateway.networking.istio.io,virtualservice,destinationrule -A -o yaml
    k -n app logs client -c istio-proxy --tail=40
    k -n istio-system logs deployment/istio-egressgateway --tail=40
    k -n istio-system logs deployment/istiod --tail=60
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$C22B_CLUSTER"
  fi
  if [[ -z ${C22B_CLEAN:-} ]]; then
    docker rm -f "$C22B_EXT"
  fi
}
trap c22b_exit EXIT
printf 'C22B_DIR=%s\nC22B_CLUSTER=%s\n' "$C22B_DIR" "$C22B_CLUSTER"
kind version
kubectl version --client
helm version --short
KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$C22B_CLUSTER" \
  --kubeconfig "$C22B_DIR/kubeconfig" --wait 120s \
  --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
C22B_CREATED=true
k get nodes -o wide
docker run -d --name "$C22B_EXT" --network kind \
  registry.k8s.io/e2e-test-images/agnhost:2.61@sha256:101f3357d1ad890c3090e78ea6c6a47dc5137cbe19836796e13d5dcb2b84d2e6 \
  netexec --http-port=8080
C22B_EXT_IP=$(docker inspect -f '{{.NetworkSettings.Networks.kind.IPAddress}}' "$C22B_EXT") && echo "external server $C22B_EXT_IP"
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
    --resolve "$1:8080:$C22B_EXT_IP" "http://$1:8080/hostname"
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
  - address: $C22B_EXT_IP
EOF
for c22b_try in {1..30}; do [[ $(c22b_code external.lab) == 200 ]] && break; sleep 2; done
C22B_CODE_SE=$(c22b_code external.lab) && echo "external.lab with a ServiceEntry: HTTP $C22B_CODE_SE"
C22B_CODE_OTHER=$(c22b_code other.lab) && echo "other.lab, still unregistered: HTTP $C22B_CODE_OTHER"
k -n app exec client -c client -- curl -sS --max-time 10 --resolve "external.lab:8080:$C22B_EXT_IP" http://external.lab:8080/hostname; echo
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
the egress gateway and DNS closes that path. kind's default CNI enforces
NetworkPolicy.

```bash
k -n istio-system scale deployment istio-egressgateway --replicas=1
k -n istio-system rollout status deployment/istio-egressgateway --timeout=180s
k -n app run bypass --image=curlimages/curl:8.24.0@sha256:7e4453d5b75226300a567e6b7b865d8c0da503d1550bbf5cd57849d69c8d9d4c \
  --labels=sidecar.istio.io/inject=false --restart=Never --command -- sleep 3600
k -n app wait --for=condition=Ready pod/bypass --timeout=120s
k -n app get pod bypass -o jsonpath='bypass containers: {range .spec.initContainers[*]}{.name}{" "}{end}{range .spec.containers[*]}{.name}{" "}{end}{"\n"}'
c22b_direct() {
  k -n app exec bypass -- curl -s -o /dev/null -w '%{http_code}' --max-time 5 "http://$C22B_EXT_IP:8080/hostname"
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
docker inspect -f '{{.Config.Image}} {{.Image}}' "$C22B_EXT"
h list -A
```

### Cleanup

```bash
KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$C22B_CLUSTER"
docker rm -f "$C22B_EXT"
rm -rf -- "$C22B_DIR"
C22B_CLEAN=true
echo "canary 2.2b wall time: $((SECONDS - C22B_START)) s"
```
