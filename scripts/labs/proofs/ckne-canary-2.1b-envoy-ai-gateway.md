# CKNE canary 2.1b: inference-aware routing through Envoy AI Gateway on kind

This page is a feasibility canary for CKNE Module 2.1 (Optimizing LLM Traffic), not
a lesson. It runs the stack the approved track design names: Envoy Gateway with
the Envoy AI Gateway `InferencePool` integration (the project is now published as
Agent Router, `theagentrouter/agent-router`, still installed from the
`envoyproxy/ai-gateway-*` Helm charts), the Gateway API Inference Extension
`InferencePool`, and the llm-d-router Endpoint Picker, on a two-node kind cluster
with no GPU and no model download. The lab harness (`scripts/labs/lab_proof.py`)
runs every block below on the hosted runner.

Pinned on 2026-12-21 against upstream release pages and registries: Kubernetes
1.37.0 (kind node image from `docs/pins/kubernetes.yaml`), Envoy Gateway v1.10.0
(CRD and controller charts, the version Agent Router v1.3.0 names), Agent Router
v1.3.0 (`ai-gateway-crds-helm`, `ai-gateway-helm` and its Envoy Gateway values
files), Gateway API Inference Extension v1.6.2, llm-d-router v1.1.0 and two
llm-d-inference-sim v1.1.0 Pods.

## Canary

### Setup

```bash
C21B_START=$SECONDS
C21B_DIR=$(mktemp -d /tmp/ckne-c21b.XXXXXXXX)
C21B_CLUSTER=ckne-c21b-$(printf %s "${C21B_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
k() {
  command kubectl --kubeconfig "${C21B_DIR:?}/kubeconfig" --cache-dir "$C21B_DIR/cache" \
    --context "kind-${C21B_CLUSTER:?}" "$@"
}
h() {
  HELM_CACHE_HOME="${C21B_DIR:?}/helm/cache" HELM_CONFIG_HOME="$C21B_DIR/helm/config" \
    HELM_DATA_HOME="$C21B_DIR/helm/data" \
    command helm --kubeconfig "$C21B_DIR/kubeconfig" --kube-context "kind-${C21B_CLUSTER:?}" "$@"
}
c21b_exit() {
  if [[ -z ${C21B_CLEAN:-} && -n ${C21B_CREATED:-} ]]; then
    echo '=== canary failed: diagnostics before deleting the cluster ==='
    k get pods -A -o wide
    k get events -A --sort-by=.lastTimestamp | tail -n 60
    k -n llm get gatewayclass,gateway,httproute,inferencepool -o yaml
    k -n llm logs deploy/sim-pool-epp --tail=80
    k -n envoy-gateway-system logs deploy/envoy-gateway --tail=80
    k -n envoy-ai-gateway-system logs deploy/ai-gateway-controller --tail=80
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$C21B_CLUSTER"
  fi
}
trap c21b_exit EXIT
printf 'C21B_DIR=%s\nC21B_CLUSTER=%s\n' "$C21B_DIR" "$C21B_CLUSTER"
kind version
kubectl version --client
helm version --short
mkdir "$C21B_DIR/files" && cat > "$C21B_DIR/files/kind.yaml" <<'EOF'
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
- role: control-plane
- role: worker
EOF
KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$C21B_CLUSTER" \
  --kubeconfig "$C21B_DIR/kubeconfig" --config "$C21B_DIR/files/kind.yaml" --wait 120s \
  --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
C21B_CREATED=true
k get nodes -o wide
```

### Install the Gateway API, Envoy Gateway, InferencePool and llm-d CRDs

```bash
c21b_fetch() {
  curl -fsSL --retry 3 -o "$C21B_DIR/$1" "$2" && printf '%s  %s\n' "$3" "$C21B_DIR/$1" | sha256sum --check --strict
}
c21b_fetch gie.yaml https://github.com/kubernetes-sigs/gateway-api-inference-extension/releases/download/v1.6.2/v1-manifests.yaml f410dfca474608c02903087b47f1ac081706dfb6dfe7f83d00a7cc7e00c4ad0d
c21b_fetch llmd-objectives.yaml https://raw.githubusercontent.com/llm-d/llm-d-router/v1.1.0/config/crd/bases/llm-d.ai_inferenceobjectives.yaml ff12ac55b79a8db719be4da2082b02cbf9b35e482cf20c040c9304f766beeaf4
c21b_fetch llmd-rewrites.yaml https://raw.githubusercontent.com/llm-d/llm-d-router/v1.1.0/config/crd/bases/llm-d.ai_inferencemodelrewrites.yaml 62a07fff40e10e919c245d895457a9c15be22947b45f06815552ae8fffaab405
c21b_fetch eg-values.yaml https://raw.githubusercontent.com/theagentrouter/agent-router/v1.3.0/manifests/envoy-gateway-values.yaml b2bf492487a21277ba38da8303337dff0cda59e647a53ff0a6ec16eb5a490a36
c21b_fetch eg-inferencepool-addon.yaml https://raw.githubusercontent.com/theagentrouter/agent-router/v1.3.0/examples/inference-pool/envoy-gateway-values-addon.yaml 612a69cc07a604133350800b432632d077714f89cadf2a9127fb6c7ac28ecc8a
h template eg-crds oci://docker.io/envoyproxy/gateway-crds-helm --version v1.10.0 \
  --set crds.gatewayAPI.enabled=true --set crds.envoyGateway.enabled=true > "$C21B_DIR/eg-crds.yaml"
grep -v -E '^(Pulled|Digest):' "$C21B_DIR/eg-crds.yaml" | k apply --server-side --force-conflicts -f - >/dev/null
k apply --server-side -f "$C21B_DIR/gie.yaml" -f "$C21B_DIR/llmd-objectives.yaml" -f "$C21B_DIR/llmd-rewrites.yaml"
k wait --for=condition=Established --timeout=60s \
  crd/gateways.gateway.networking.k8s.io crd/httproutes.gateway.networking.k8s.io \
  crd/envoyproxies.gateway.envoyproxy.io \
  crd/inferencepools.inference.networking.k8s.io crd/inferenceobjectives.llm-d.ai
k get crd gateways.gateway.networking.k8s.io -o jsonpath='Gateway API bundle {.metadata.annotations.gateway\.networking\.k8s\.io/bundle-version} ({.metadata.annotations.gateway\.networking\.k8s\.io/channel}){"\n"}'
```

### Install Envoy Gateway with the InferencePool add-on, then the AI Gateway controller

With the add-on, Envoy Gateway watches `InferencePool` objects, and it does not
become ready until its service account may list them. The `ai-gateway-helm` chart
grants that, so Envoy Gateway is installed without waiting and checked after the
AI Gateway charts.

```bash
h install eg oci://docker.io/envoyproxy/gateway-helm --version v1.10.0 \
  --namespace envoy-gateway-system --create-namespace --skip-crds \
  -f "$C21B_DIR/eg-values.yaml" -f "$C21B_DIR/eg-inferencepool-addon.yaml"
k auth can-i watch inferencepools.inference.networking.k8s.io --all-namespaces \
  --as=system:serviceaccount:envoy-gateway-system:envoy-gateway || echo "envoy-gateway may not watch InferencePools yet"
h install aieg-crd oci://docker.io/envoyproxy/ai-gateway-crds-helm --version v1.3.0 \
  --namespace envoy-ai-gateway-system --create-namespace --wait --timeout 5m
h install aieg oci://docker.io/envoyproxy/ai-gateway-helm --version v1.3.0 \
  --namespace envoy-ai-gateway-system --wait --timeout 5m
k -n envoy-ai-gateway-system wait --timeout=180s deployment/ai-gateway-controller --for=condition=Available
k -n envoy-gateway-system wait --timeout=300s deployment/envoy-gateway --for=condition=Available
k auth can-i watch inferencepools.inference.networking.k8s.io --all-namespaces \
  --as=system:serviceaccount:envoy-gateway-system:envoy-gateway
```

### Run two simulated model servers

```bash
k create namespace llm
k -n llm apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: sim
spec:
  replicas: 2
  selector:
    matchLabels:
      app: sim
  template:
    metadata:
      labels:
        app: sim
    spec:
      containers:
      - name: sim
        image: ghcr.io/llm-d/llm-d-inference-sim:v1.1.0@sha256:d7d53cae99338eee030d79dd511ad1874916e0700d14b9860c39c7dfe7c7f617
        args: ["--model", "canary/tiny-chat", "--port", "8000", "--mode", "echo"]
        env:
        - name: POD_NAME
          valueFrom:
            fieldRef:
              fieldPath: metadata.name
        - name: POD_NAMESPACE
          valueFrom:
            fieldRef:
              fieldPath: metadata.namespace
        ports:
        - name: http
          containerPort: 8000
        resources:
          requests:
            cpu: 10m
            memory: 32Mi
EOF
k -n llm rollout status deployment/sim --timeout=180s
k -n llm get pods -l app=sim -o wide
```

### Install the Endpoint Picker and its InferencePool

The llm-d-router chart has no Envoy AI Gateway provider, so it runs with
`provider.name=none`.

```bash
h install sim-pool oci://ghcr.io/llm-d/charts/llm-d-router-gateway --version v1.1.0 --namespace llm \
  --set router.modelServers.matchLabels.app=sim \
  --set provider.name=none \
  --set router.epp.image.tag=v1.1.0 \
  --set router.epp.image.digest=sha256:66cac0fba6de24a582e3cc8b1bd5d4b803da8dbfcb78aec08fb1192faff60940 \
  --set router.epp.image.pullPolicy=IfNotPresent \
  --set router.epp.resources.requests.cpu=100m --set router.epp.resources.requests.memory=256Mi \
  --wait --timeout 5m
k -n llm get inferencepool sim-pool -o jsonpath='selector={.spec.selector.matchLabels}{"\n"}targetPorts={.spec.targetPorts}{"\n"}endpointPicker={.spec.endpointPickerRef.name}:{.spec.endpointPickerRef.port.number} failureMode={.spec.endpointPickerRef.failureMode}{"\n"}'
k -n llm get pods -l llm-d-router-gateway=sim-pool-epp -o jsonpath='{range .items[*].status.containerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}'
```

### Route an Envoy Gateway to the InferencePool and prove the reference resolves

kind has no load balancer, so an `EnvoyProxy` resource gives the Gateway's
Envoy a ClusterIP Service.

```bash
k -n llm apply -f - <<'EOF'
apiVersion: gateway.envoyproxy.io/v1alpha1
kind: EnvoyProxy
metadata:
  name: clusterip-proxy
spec:
  provider:
    type: Kubernetes
    kubernetes:
      envoyService:
        type: ClusterIP
---
apiVersion: gateway.networking.k8s.io/v1
kind: GatewayClass
metadata:
  name: ckne-inference
spec:
  controllerName: gateway.envoyproxy.io/gatewayclass-controller
  parametersRef:
    group: gateway.envoyproxy.io
    kind: EnvoyProxy
    name: clusterip-proxy
    namespace: llm
---
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: inference-gateway
spec:
  gatewayClassName: ckne-inference
  listeners:
  - name: http
    port: 80
    protocol: HTTP
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: llm-route
spec:
  parentRefs:
  - name: inference-gateway
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /v1/
    backendRefs:
    - group: inference.networking.k8s.io
      kind: InferencePool
      name: sim-pool
    timeouts:
      request: 60s
EOF
k wait --for=condition=Accepted gatewayclass/ckne-inference --timeout=120s
k -n llm wait --for=condition=Programmed gateway/inference-gateway --timeout=180s
k -n llm wait --for=jsonpath='{.status.parents[0].conditions[?(@.type=="Accepted")].status}'=True httproute/llm-route --timeout=120s
k -n llm wait --for=jsonpath='{.status.parents[0].conditions[?(@.type=="ResolvedRefs")].status}'=True httproute/llm-route --timeout=120s
k -n llm get httproute llm-route -o jsonpath='{range .status.parents[*].conditions[*]}route {.type}={.status} ({.reason}){"\n"}{end}'
for c21b_try in {1..30}; do
  [[ -n $(k -n llm get inferencepool sim-pool -o jsonpath='{.status.parents[0].conditions[?(@.type=="Accepted")].status}') ]] && break
  sleep 2
done
k -n llm get inferencepool sim-pool -o jsonpath='{range .status.parents[*]}{.parentRef.kind}/{.parentRef.name}:{range .conditions[*]} {.type}={.status} ({.reason}){end}{"\n"}{end}'
C21B_SVC=$(k get service -A -l gateway.envoyproxy.io/owning-gateway-name=inference-gateway -o jsonpath='{.items[0].metadata.name}.{.items[0].metadata.namespace}') && echo "Gateway Service: $C21B_SVC"
k wait --all-namespaces --for=condition=Available deployment -l gateway.envoyproxy.io/owning-gateway-name=inference-gateway --timeout=180s
k get deployment,service -A -l gateway.envoyproxy.io/owning-gateway-name=inference-gateway
```

### Send requests through the Gateway and record which pod served each

```bash
k -n llm run client --image=curlimages/curl:8.24.0@sha256:7e4453d5b75226300a567e6b7b865d8c0da503d1550bbf5cd57849d69c8d9d4c \
  --restart=Never --command -- sleep 3600
k -n llm wait --for=condition=Ready pod/client --timeout=120s
c21b_burst() {
  k -n llm exec client -- sh -c '
    i=0
    while [ $i -lt 20 ]; do
      i=$((i + 1))
      curl -sS -o /dev/null -D - --max-time 30 -H "Content-Type: application/json" \
        "http://$2.svc.cluster.local/v1/chat/completions" \
        -d "{\"model\":\"canary/tiny-chat\",\"max_tokens\":4,\"messages\":[{\"role\":\"user\",\"content\":\"$i $(cat /proc/sys/kernel/random/uuid) $1\"}]}" |
        tr -d "\r" | awk -v n=$i "tolower(substr(\$1, 1, 5))==\"http/\" {code=\$2} tolower(\$1)==\"x-inference-pod:\" {pod=\$2} END {print n, code, pod}"
    done' sh "$1" "$C21B_SVC" | tee "$C21B_DIR/burst-$1.txt"
}
for c21b_try in {1..30}; do
  [[ $(k -n llm exec client -- curl -s -o /dev/null -w '%{http_code}' --max-time 10 -H 'Content-Type: application/json' "http://$C21B_SVC.svc.cluster.local/v1/chat/completions" -d '{"model":"canary/tiny-chat","max_tokens":4,"messages":[{"role":"user","content":"warm-up"}]}') == 200 ]] && break
  sleep 2
done
c21b_burst baseline
echo "baseline: $(awk '$2 == 200 && $3 != ""' "$C21B_DIR/burst-baseline.txt" | wc -l) of 20 answered 200 with x-inference-pod"
awk '{print $3}' "$C21B_DIR/burst-baseline.txt" | sort | uniq -c
```

### Load one pod and watch the Endpoint Picker avoid it

```bash
read -r C21B_A C21B_B < <(k -n llm get pods -l app=sim -o jsonpath='{.items[0].metadata.name} {.items[1].metadata.name}{"\n"}')
C21B_A_IP=$(k -n llm get pod "$C21B_A" -o jsonpath='{.status.podIP}') && C21B_B_IP=$(k -n llm get pod "$C21B_B" -o jsonpath='{.status.podIP}') && echo "A=$C21B_A ($C21B_A_IP) B=$C21B_B ($C21B_B_IP)"
c21b_load() {
  k -n llm exec client -- curl -sS -o /dev/null -w "$1 admin/config HTTP %{http_code}\n" -X POST "http://$2:8000/admin/config" \
    -H 'Content-Type: application/json' \
    -d "{\"fake-metrics\":{\"waiting-requests\":$3,\"running-requests\":$4,\"kv-cache-usage\":$5}}"
}
c21b_load A "$C21B_A_IP" 40 5 0.95
c21b_load B "$C21B_B_IP" 0 0 0.05
sleep 5
k -n llm exec client -- curl -sS "http://$C21B_A_IP:8000/metrics" | grep -E '^vllm:(num_requests_waiting|num_requests_running|kv_cache_usage_perc)'
k -n llm exec client -- curl -sS "http://$C21B_B_IP:8000/metrics" | grep -E '^vllm:(num_requests_waiting|num_requests_running|kv_cache_usage_perc)'
c21b_burst a-busy
echo "A busy: $(awk -v p="$C21B_B" '$2 == 200 && $3 == p' "$C21B_DIR/burst-a-busy.txt" | wc -l) of 20 served by B"
```

### Swap the load and watch the traffic follow

```bash
c21b_load A "$C21B_A_IP" 0 0 0.05
c21b_load B "$C21B_B_IP" 40 5 0.95
sleep 5
c21b_burst b-busy
echo "B busy: $(awk -v p="$C21B_A" '$2 == 200 && $3 == p' "$C21B_DIR/burst-b-busy.txt" | wc -l) of 20 served by A"
```

### Stop the Endpoint Picker and observe the failure mode

```bash
k -n llm scale deployment sim-pool-epp --replicas=0
for c21b_try in {1..90}; do
  [[ -z $(k -n llm get pods -l llm-d-router-gateway=sim-pool-epp -o name) ]] && break
  sleep 2
done
k -n llm get pods -l llm-d-router-gateway=sim-pool-epp -o name | wc -l
sleep 5
c21b_burst no-epp
echo "no EPP: $(awk '$2 == 200' "$C21B_DIR/burst-no-epp.txt" | wc -l) of 20 answered 200"
awk '{print $2}' "$C21B_DIR/burst-no-epp.txt" | sort | uniq -c
```

### Record what ran

```bash
k get pods -A -o jsonpath='{range .items[*]}{range .status.containerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{end}' | sort -u
h list -A
```

### Cleanup

```bash
KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$C21B_CLUSTER"
rm -rf -- "$C21B_DIR"
C21B_CLEAN=true
echo "canary 2.1b wall time: $((SECONDS - C21B_START)) s"
```
