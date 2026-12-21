# CKNE canary 2.1: inference-aware routing on kind

This page is a feasibility canary for CKNE Module 2.1 (Optimizing LLM Traffic), not
a lesson. The lab harness (`scripts/labs/lab_proof.py`) runs every block below on
the hosted runner to answer one question for the module's writer: does an
inference-aware routing stack run on kind with no GPU and no model download, and
can a learner see the Endpoint Picker move traffic because of model-server load?

The stack, pinned on 2026-12-21 against upstream release pages and registries:
Kubernetes 1.37.0 (kind node image from `docs/pins/kubernetes.yaml`), Gateway API
v1.7.0 standard CRDs, Gateway API Inference Extension v1.6.2 (`InferencePool`),
llm-d-router v1.1.0 (`InferenceObjective` CRDs, the `llm-d-router-gateway` chart
and the Endpoint Picker image), Istio 1.32.2 as the Gateway implementation, and
two llm-d-inference-sim v1.1.0 pods that answer the OpenAI chat API and export
vLLM-shaped `/metrics`.

## Canary

### Setup

```bash
C21_START=$SECONDS
C21_DIR=$(mktemp -d /tmp/ckne-c21.XXXXXXXX)
C21_CLUSTER=ckne-c21-$(printf %s "${C21_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
k() {
  command kubectl --kubeconfig "${C21_DIR:?}/kubeconfig" --cache-dir "$C21_DIR/cache" \
    --context "kind-${C21_CLUSTER:?}" "$@"
}
h() {
  HELM_CACHE_HOME="${C21_DIR:?}/helm/cache" HELM_CONFIG_HOME="$C21_DIR/helm/config" \
    HELM_DATA_HOME="$C21_DIR/helm/data" \
    command helm --kubeconfig "$C21_DIR/kubeconfig" --kube-context "kind-${C21_CLUSTER:?}" "$@"
}
c21_exit() {
  if [[ -z ${C21_CLEAN:-} && -n ${C21_CREATED:-} ]]; then
    echo '=== canary failed: diagnostics before deleting the cluster ==='
    k get pods -A -o wide
    k get events -A --sort-by=.lastTimestamp | tail -n 60
    k -n llm get gateway,httproute,inferencepool -o yaml
    k -n llm logs deploy/sim-pool-epp --tail=80
    k -n istio-system logs deploy/istiod --tail=60
    k -n llm logs deploy/inference-gateway-istio --tail=60
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$C21_CLUSTER"
  fi
}
trap c21_exit EXIT
printf 'C21_DIR=%s\nC21_CLUSTER=%s\n' "$C21_DIR" "$C21_CLUSTER"
kind version
kubectl version --client
helm version --short
KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$C21_CLUSTER" \
  --kubeconfig "$C21_DIR/kubeconfig" --wait 120s \
  --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
C21_CREATED=true
k get nodes -o wide
```

### Install the Gateway API, InferencePool and llm-d CRDs

Every download is checked against the SHA-256 recorded when the canary was written.

```bash
c21_fetch() {
  curl -fsSL --retry 3 -o "$C21_DIR/$1" "$2" && printf '%s  %s\n' "$3" "$C21_DIR/$1" | sha256sum --check --strict
}
c21_fetch gateway-api.yaml https://github.com/kubernetes-sigs/gateway-api/releases/download/v1.7.0/standard-install.yaml 4e2602c4cbe1afbc394d86f4ac6522e1a5263b01133bba1e40a6d1a549e753a1
c21_fetch gie.yaml https://github.com/kubernetes-sigs/gateway-api-inference-extension/releases/download/v1.6.2/v1-manifests.yaml f410dfca474608c02903087b47f1ac081706dfb6dfe7f83d00a7cc7e00c4ad0d
c21_fetch llmd-objectives.yaml https://raw.githubusercontent.com/llm-d/llm-d-router/v1.1.0/config/crd/bases/llm-d.ai_inferenceobjectives.yaml ff12ac55b79a8db719be4da2082b02cbf9b35e482cf20c040c9304f766beeaf4
c21_fetch llmd-rewrites.yaml https://raw.githubusercontent.com/llm-d/llm-d-router/v1.1.0/config/crd/bases/llm-d.ai_inferencemodelrewrites.yaml 62a07fff40e10e919c245d895457a9c15be22947b45f06815552ae8fffaab405
k apply --server-side -f "$C21_DIR/gateway-api.yaml"
k apply --server-side -f "$C21_DIR/gie.yaml" -f "$C21_DIR/llmd-objectives.yaml" -f "$C21_DIR/llmd-rewrites.yaml"
k wait --for=condition=Established --timeout=60s \
  crd/gateways.gateway.networking.k8s.io crd/httproutes.gateway.networking.k8s.io \
  crd/inferencepools.inference.networking.k8s.io crd/inferenceobjectives.llm-d.ai
```

### Install Istio with the inference extension enabled

```bash
h repo add istio https://blob.istio.io/istio-release/charts
h install istio-base istio/base --version 1.32.2 --namespace istio-system --create-namespace --wait --timeout 5m
h install istiod istio/istiod --version 1.32.2 --namespace istio-system \
  --set pilot.env.ENABLE_GATEWAY_API_INFERENCE_EXTENSION=true \
  --set pilot.resources.requests.cpu=100m --set pilot.resources.requests.memory=256Mi \
  --wait --timeout 5m
k -n istio-system rollout status deployment/istiod --timeout=180s
k wait --for=condition=Accepted gatewayclass/istio --timeout=120s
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

```bash
h install sim-pool oci://ghcr.io/llm-d/charts/llm-d-router-gateway --version v1.1.0 --namespace llm \
  --set router.modelServers.matchLabels.app=sim \
  --set provider.name=istio \
  --set router.epp.image.tag=v1.1.0 \
  --set router.epp.image.digest=sha256:66cac0fba6de24a582e3cc8b1bd5d4b803da8dbfcb78aec08fb1192faff60940 \
  --set router.epp.image.pullPolicy=IfNotPresent \
  --set router.epp.resources.requests.cpu=100m --set router.epp.resources.requests.memory=256Mi \
  --wait --timeout 5m
k -n llm get inferencepool sim-pool -o jsonpath='selector={.spec.selector.matchLabels}{"\n"}targetPorts={.spec.targetPorts}{"\n"}endpointPicker={.spec.endpointPickerRef.name}:{.spec.endpointPickerRef.port.number} failureMode={.spec.endpointPickerRef.failureMode}{"\n"}'
C21_EPP=$(k -n llm get inferencepool sim-pool -o jsonpath='{.spec.endpointPickerRef.name}') && echo "EPP service: $C21_EPP"
k -n llm get deployment,service -l app.kubernetes.io/name=sim-pool-epp
k -n llm get destinationrule -o jsonpath='{range .items[*]}DestinationRule {.metadata.name} host={.spec.host} tls={.spec.trafficPolicy.tls.mode}{"\n"}{end}'
k -n llm get pods -l llm-d-router-gateway=sim-pool-epp -o jsonpath='{range .items[*].status.containerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}'
```

### Route the Gateway to the InferencePool and prove the reference resolves

```bash
k -n llm apply -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: inference-gateway
  annotations:
    networking.istio.io/service-type: ClusterIP
spec:
  gatewayClassName: istio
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
k -n llm wait --for=condition=Programmed gateway/inference-gateway --timeout=180s
k -n llm rollout status deployment/inference-gateway-istio --timeout=180s
k -n llm wait --for=jsonpath='{.status.parents[0].conditions[?(@.type=="Accepted")].status}'=True httproute/llm-route --timeout=120s
k -n llm wait --for=jsonpath='{.status.parents[0].conditions[?(@.type=="ResolvedRefs")].status}'=True httproute/llm-route --timeout=120s
k -n llm get httproute llm-route -o jsonpath='{range .status.parents[*].conditions[*]}route {.type}={.status} ({.reason}){"\n"}{end}'
k -n llm get inferencepool sim-pool -o jsonpath='{range .status.parents[*]}{.parentRef.kind}/{.parentRef.name}:{range .conditions[*]} {.type}={.status} ({.reason}){end}{"\n"}{end}'
k -n llm get service -l istio.io/inferencepool-name=sim-pool -o wide
```

### Send requests through the Gateway and record which pod served each

```bash
k -n llm run client --image=curlimages/curl:8.24.0@sha256:7e4453d5b75226300a567e6b7b865d8c0da503d1550bbf5cd57849d69c8d9d4c \
  --restart=Never --command -- sleep 3600
k -n llm wait --for=condition=Ready pod/client --timeout=120s
c21_burst() {
  k -n llm exec client -- sh -c '
    i=0
    while [ $i -lt 20 ]; do
      i=$((i + 1))
      curl -sS -o /dev/null -D - --max-time 30 -H "Content-Type: application/json" \
        http://inference-gateway-istio.llm.svc.cluster.local/v1/chat/completions \
        -d "{\"model\":\"canary/tiny-chat\",\"max_tokens\":4,\"messages\":[{\"role\":\"user\",\"content\":\"$i $(cat /proc/sys/kernel/random/uuid) $1\"}]}" |
        tr -d "\r" | awk -v n=$i "tolower(substr(\$1, 1, 5))==\"http/\" {code=\$2} tolower(\$1)==\"x-inference-pod:\" {pod=\$2} END {print n, code, pod}"
    done' sh "$1" | tee "$C21_DIR/burst-$1.txt"
}
c21_burst baseline
echo "baseline: $(awk '$2 == 200 && $3 != ""' "$C21_DIR/burst-baseline.txt" | wc -l) of 20 answered 200 with x-inference-pod"
awk '{print $3}' "$C21_DIR/burst-baseline.txt" | sort | uniq -c
```

### Load one pod and watch the Endpoint Picker avoid it

The simulator's `/admin/config` replaces its load metrics at run time, so the
canary sets one pod busy (40 waiting requests, KV cache 95% used) and the other
idle, checks what each pod's `/metrics` now reports, then sends the same burst.

```bash
read -r C21_A C21_B < <(k -n llm get pods -l app=sim -o jsonpath='{.items[0].metadata.name} {.items[1].metadata.name}{"\n"}')
C21_A_IP=$(k -n llm get pod "$C21_A" -o jsonpath='{.status.podIP}') && C21_B_IP=$(k -n llm get pod "$C21_B" -o jsonpath='{.status.podIP}') && echo "A=$C21_A ($C21_A_IP) B=$C21_B ($C21_B_IP)"
c21_load() {
  k -n llm exec client -- curl -sS -o /dev/null -w "$1 admin/config HTTP %{http_code}\n" -X POST "http://$2:8000/admin/config" \
    -H 'Content-Type: application/json' \
    -d "{\"fake-metrics\":{\"waiting-requests\":$3,\"running-requests\":$4,\"kv-cache-usage\":$5}}"
}
c21_load A "$C21_A_IP" 40 5 0.95
c21_load B "$C21_B_IP" 0 0 0.05
sleep 5
k -n llm exec client -- curl -sS "http://$C21_A_IP:8000/metrics" | grep -E '^vllm:(num_requests_waiting|num_requests_running|kv_cache_usage_perc)'
k -n llm exec client -- curl -sS "http://$C21_B_IP:8000/metrics" | grep -E '^vllm:(num_requests_waiting|num_requests_running|kv_cache_usage_perc)'
c21_burst a-busy
echo "A busy: $(awk -v p="$C21_B" '$2 == 200 && $3 == p' "$C21_DIR/burst-a-busy.txt" | wc -l) of 20 served by B"
```

### Swap the load and watch the traffic follow

```bash
c21_load A "$C21_A_IP" 0 0 0.05
c21_load B "$C21_B_IP" 40 5 0.95
sleep 5
c21_burst b-busy
echo "B busy: $(awk -v p="$C21_A" '$2 == 200 && $3 == p' "$C21_DIR/burst-b-busy.txt" | wc -l) of 20 served by A"
```

### Accept an InferenceObjective

```bash
k -n llm apply -f - <<'EOF'
apiVersion: llm-d.ai/v1
kind: InferenceObjective
metadata:
  name: chat-critical
spec:
  priority: 10
  poolRefs:
  - name: sim-pool
EOF
k -n llm get inferenceobjective chat-critical -o jsonpath='{.apiVersion} {.metadata.name} priority={.spec.priority} pools={.spec.poolRefs[*].name}{"\n"}'
```

### Stop the Endpoint Picker and observe the failure mode

The chart sets the pool's `failureMode` (printed above). The canary records what
the Gateway answers with no Endpoint Picker running; it asserts only that it
answered.

```bash
k -n llm scale deployment "$C21_EPP" --replicas=0
for c21_try in {1..90}; do
  [[ -z $(k -n llm get pods -l llm-d-router-gateway=sim-pool-epp -o name) ]] && break
  sleep 2
done
k -n llm get pods -l llm-d-router-gateway=sim-pool-epp -o name | wc -l
sleep 5
c21_burst no-epp
echo "no EPP: $(awk '$2 == 200' "$C21_DIR/burst-no-epp.txt" | wc -l) of 20 answered 200"
```

### Record what ran

```bash
k get pods -A -o jsonpath='{range .items[*]}{range .status.containerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{end}' | sort -u
h list -A
```

### Cleanup

```bash
KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$C21_CLUSTER"
rm -rf -- "$C21_DIR"
C21_CLEAN=true
echo "canary 2.1 wall time: $((SECONDS - C21_START)) s"
```
