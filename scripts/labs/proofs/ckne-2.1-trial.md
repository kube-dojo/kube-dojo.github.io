# CKNE 2.1 lab trial

A feasibility trial for the Module 2.1 exercise, run by the lab harness before the
module is written. It is removed from the pull request once the module's own proof
passes.

## Trial

### Setup

```bash
T21_DIR=$(mktemp -d /tmp/ckne-t21.XXXXXXXX)
T21_CLUSTER=ckne-t21-$(printf %s "${T21_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
llmlab() {
  command kubectl --kubeconfig "${T21_DIR:?}/kubeconfig" --cache-dir "$T21_DIR/cache" \
    --context "kind-${T21_CLUSTER:?}" --namespace llm-lab "$@"
}
llmlab_helm() {
  HELM_CACHE_HOME="${T21_DIR:?}/helm/cache" HELM_CONFIG_HOME="$T21_DIR/helm/config" \
    HELM_DATA_HOME="$T21_DIR/helm/data" \
    command helm --kubeconfig "$T21_DIR/kubeconfig" --kube-context "kind-${T21_CLUSTER:?}" "$@"
}
t21_exit() {
  if [[ -z ${T21_CLEAN:-} && -n ${T21_CREATED:-} ]]; then
    echo '=== trial failed: diagnostics before deleting the cluster ==='
    llmlab get pods -A -o wide
    llmlab get events -A --sort-by=.lastTimestamp | tail -n 60
    llmlab get gatewayclass,gateway,httproute,inferencepool,backendtrafficpolicy,inferenceobjective -o yaml
    llmlab logs deploy/sim-pool-epp --tail=60
    llmlab -n envoy-gateway-system logs deploy/envoy-gateway --tail=60
    llmlab -n envoy-ai-gateway-system logs deploy/ai-gateway-controller --tail=60
    llmlab logs -l gateway.envoyproxy.io/owning-gateway-name=inference-gateway -c envoy --tail=60
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$T21_CLUSTER"
  fi
}
trap t21_exit EXIT
mkdir "$T21_DIR/files" && cat > "$T21_DIR/files/kind.yaml" <<'EOF'
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
- role: control-plane
- role: worker
EOF
KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$T21_CLUSTER" \
  --kubeconfig "$T21_DIR/kubeconfig" --config "$T21_DIR/files/kind.yaml" --wait 120s \
  --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
T21_CREATED=true
command kubectl --kubeconfig "$T21_DIR/kubeconfig" --context "kind-$T21_CLUSTER" create namespace llm-lab
```

### Install the stack

```bash
llmlab_get() {
  curl -fsSL --retry 3 -o "$T21_DIR/files/$1" "$2" && echo "$3  $T21_DIR/files/$1" | sha256sum -c -
}
llmlab_get inferencepool-crd.yaml https://github.com/kubernetes-sigs/gateway-api-inference-extension/releases/download/v1.6.2/v1-manifests.yaml f410dfca474608c02903087b47f1ac081706dfb6dfe7f83d00a7cc7e00c4ad0d
llmlab_get objectives-crd.yaml https://raw.githubusercontent.com/llm-d/llm-d-router/v1.1.0/config/crd/bases/llm-d.ai_inferenceobjectives.yaml ff12ac55b79a8db719be4da2082b02cbf9b35e482cf20c040c9304f766beeaf4
llmlab_get rewrites-crd.yaml https://raw.githubusercontent.com/llm-d/llm-d-router/v1.1.0/config/crd/bases/llm-d.ai_inferencemodelrewrites.yaml 62a07fff40e10e919c245d895457a9c15be22947b45f06815552ae8fffaab405
llmlab_get eg-values.yaml https://raw.githubusercontent.com/theagentrouter/agent-router/v1.3.0/manifests/envoy-gateway-values.yaml b2bf492487a21277ba38da8303337dff0cda59e647a53ff0a6ec16eb5a490a36
llmlab_get eg-inferencepool.yaml https://raw.githubusercontent.com/theagentrouter/agent-router/v1.3.0/examples/inference-pool/envoy-gateway-values-addon.yaml 612a69cc07a604133350800b432632d077714f89cadf2a9127fb6c7ac28ecc8a
llmlab_helm template eg-crds oci://docker.io/envoyproxy/gateway-crds-helm --version v1.10.0 \
  --set crds.gatewayAPI.enabled=true --set crds.envoyGateway.enabled=true > "$T21_DIR/files/eg-crds.yaml"
grep -vE '^(Pulled|Digest):' "$T21_DIR/files/eg-crds.yaml" | llmlab apply --server-side --force-conflicts -f - > "$T21_DIR/files/eg-crds.log" && wc -l < "$T21_DIR/files/eg-crds.log"
llmlab apply --server-side -f "$T21_DIR/files/inferencepool-crd.yaml" -f "$T21_DIR/files/objectives-crd.yaml" -f "$T21_DIR/files/rewrites-crd.yaml"
llmlab wait --for=condition=Established --timeout=60s crd/httproutes.gateway.networking.k8s.io crd/inferencepools.inference.networking.k8s.io crd/inferenceobjectives.llm-d.ai
llmlab_helm install eg oci://docker.io/envoyproxy/gateway-helm --version v1.10.0 \
  --namespace envoy-gateway-system --create-namespace --skip-crds \
  -f "$T21_DIR/files/eg-values.yaml" -f "$T21_DIR/files/eg-inferencepool.yaml"
llmlab auth can-i watch inferencepools.inference.networking.k8s.io --all-namespaces \
  --as=system:serviceaccount:envoy-gateway-system:envoy-gateway || echo 'not yet'
llmlab_helm install aieg-crd oci://docker.io/envoyproxy/ai-gateway-crds-helm --version v1.3.0 \
  --namespace envoy-ai-gateway-system --create-namespace --wait --timeout 5m
llmlab_helm install aieg oci://docker.io/envoyproxy/ai-gateway-helm --version v1.3.0 \
  --namespace envoy-ai-gateway-system --wait --timeout 5m
llmlab -n envoy-gateway-system wait deployment/envoy-gateway --for=condition=Available --timeout=300s
llmlab auth can-i watch inferencepools.inference.networking.k8s.io --all-namespaces \
  --as=system:serviceaccount:envoy-gateway-system:envoy-gateway
```

### Model servers

```bash
llmlab apply -f - <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: sim
spec:
  clusterIP: None
  selector:
    app: sim
  ports:
  - name: http
    port: 8000
---
apiVersion: v1
kind: Service
metadata:
  name: sim-plain
spec:
  selector:
    app: sim
  ports:
  - name: http
    port: 8000
---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: sim
spec:
  serviceName: sim
  replicas: 2
  podManagementPolicy: Parallel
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
        args: ["--model", "lab/tiny-chat", "--port", "8000", "--mode", "echo"]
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
---
apiVersion: v1
kind: Pod
metadata:
  name: client
spec:
  terminationGracePeriodSeconds: 0
  containers:
  - name: curl
    image: curlimages/curl:8.24.0@sha256:7e4453d5b75226300a567e6b7b865d8c0da503d1550bbf5cd57849d69c8d9d4c
    command: ["sleep", "7200"]
EOF
llmlab rollout status statefulset/sim --timeout=180s
llmlab wait --for=condition=Ready pod/client --timeout=180s
llmlab get pods -o wide
llmlab exec client -- curl -sS http://sim-0.sim:8000/metrics | grep -E '^vllm:(num_requests_waiting|num_requests_running|kv_cache_usage_perc|cache_config)'
```

### Endpoint Picker

```bash
llmlab_helm install sim-pool oci://ghcr.io/llm-d/charts/llm-d-router-gateway --version v1.1.0 --namespace llm-lab \
  --set router.modelServers.matchLabels.app=sim \
  --set provider.name=none \
  --set router.epp.image.tag=v1.1.0 \
  --set router.epp.image.digest=sha256:66cac0fba6de24a582e3cc8b1bd5d4b803da8dbfcb78aec08fb1192faff60940 \
  --set router.epp.image.pullPolicy=IfNotPresent \
  --set router.epp.resources.requests.cpu=100m --set router.epp.resources.requests.memory=256Mi \
  --set router.epp.flags.v=4 \
  --wait --timeout 5m
llmlab get inferencepool sim-pool -o yaml
llmlab get configmap sim-pool-epp -o yaml
llmlab get deployment sim-pool-epp -o jsonpath='{.spec.template.spec.containers[*].args}{"\n"}'
```

### Routes

```bash
llmlab apply -f - <<'EOF'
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
  name: llm-lab
spec:
  controllerName: gateway.envoyproxy.io/gatewayclass-controller
  parametersRef:
    group: gateway.envoyproxy.io
    kind: EnvoyProxy
    name: clusterip-proxy
    namespace: llm-lab
---
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: inference-gateway
spec:
  gatewayClassName: llm-lab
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
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: plain-route
spec:
  parentRefs:
  - name: inference-gateway
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /v1/
      headers:
      - name: x-lab-backend
        value: service
    backendRefs:
    - name: sim-plain
      port: 8000
EOF
llmlab wait --for=condition=Programmed gateway/inference-gateway --timeout=180s
llmlab wait --for=jsonpath='{.status.parents[0].conditions[?(@.type=="ResolvedRefs")].status}'=True httproute/llm-route httproute/plain-route --timeout=120s
llmlab wait --for=jsonpath='{.status.parents[0].conditions[?(@.type=="ResolvedRefs")].status}'=True inferencepool/sim-pool --timeout=120s
llmlab_status() {
  llmlab get httproute llm-route -o jsonpath='{range .status.parents[*].conditions[*]}route {.type}={.status} ({.reason}) {.message}{"\n"}{end}'
  llmlab get inferencepool sim-pool -o jsonpath='{range .status.parents[*]}{range .conditions[*]}pool {.type}={.status} ({.reason}) {.message}{"\n"}{end}{end}'
}
llmlab_status
llmlab get service -l gateway.envoyproxy.io/owning-gateway-name=inference-gateway
LLMLAB_URL=http://$(llmlab get service -l gateway.envoyproxy.io/owning-gateway-name=inference-gateway -o jsonpath='{.items[0].metadata.name}')/v1/chat/completions && echo "$LLMLAB_URL"
llmlab wait --for=condition=Available deployment -l gateway.envoyproxy.io/owning-gateway-name=inference-gateway --timeout=180s
```

### Baseline

```bash
llmlab_send() {
  local n=$1 system=$2; shift 2
  llmlab exec client -- sh -c '
    n=$1 system=$2 url=$3; shift 3; i=0
    while [ "$i" -lt "$n" ]; do
      i=$((i + 1))
      curl -sS -o /dev/null --max-time 30 "$@" -H "Content-Type: application/json" \
        -w "%{http_code} %header{x-inference-pod} %header{x-llm-d-request-dropped-reason}\n" "$url" \
        -d "{\"model\":\"lab/tiny-chat\",\"max_tokens\":4,\"messages\":[{\"role\":\"system\",\"content\":\"$system\"},{\"role\":\"user\",\"content\":\"$(cat /proc/sys/kernel/random/uuid)\"}]}"
    done' sh "$n" "$system" "$LLMLAB_URL" "$@" | sort | uniq -c
}
llmlab_report() {
  llmlab exec client -- curl -sS -o /dev/null -w "$1 reports running=$2 waiting=$3 kv=$4 (HTTP %{http_code})\n" \
    -H 'Content-Type: application/json' "http://$1.sim:8000/admin/config" \
    -d "{\"fake-metrics\":{\"running-requests\":$2,\"waiting-requests\":$3,\"kv-cache-usage\":$4}}"
}
llmlab_why() {
  llmlab logs deployment/sim-pool-epp --since=60s | grep 'Candidate pods for picking' | tail -n 1
}
for t21_try in {1..30}; do
  [[ $(llmlab_send 1 short) == *' 200 sim-'* ]] && break
  sleep 2
done
llmlab_report sim-0 0 0 0.05; llmlab_report sim-1 0 0 0.05; sleep 3
echo '--- both idle, pool'; llmlab_send 20 short
llmlab logs deployment/sim-pool-epp --since=5s | tail -n 40 | cut -c1-1500
llmlab_why
```

### Service against pool with one busy Pod

```bash
llmlab_report sim-0 5 40 0.95; llmlab_report sim-1 0 0 0.05; sleep 3
echo '--- sim-0 busy, plain Service'; llmlab_send 20 short -H 'x-lab-backend: service'
echo '--- sim-0 busy, pool'; llmlab_send 20 short
llmlab_why
```

### One signal at a time

```bash
llmlab_report sim-0 5 0 0.05; llmlab_report sim-1 0 0 0.05; sleep 3
echo '--- only running differs'; llmlab_send 20 short; llmlab_why
llmlab_report sim-0 0 2 0.05; llmlab_report sim-1 0 0 0.05; sleep 3
echo '--- only waiting differs, below the filter'; llmlab_send 20 short; llmlab_why
llmlab_report sim-0 0 0 0.5; llmlab_report sim-1 0 0 0.05; sleep 3
echo '--- only kv differs, below the filter'; llmlab_send 20 short; llmlab_why
llmlab_report sim-0 0 0 0.7; llmlab_report sim-1 0 4 0.75; sleep 3
echo '--- conflict below thresholds'; llmlab_send 20 short; llmlab_why
llmlab_report sim-0 0 0 0.85; llmlab_report sim-1 0 4 0.7; sleep 3
echo '--- filter beats score'; llmlab_send 20 short; llmlab_why
llmlab logs deployment/sim-pool-epp --since=10s | grep -i 'filter' | tail -n 6 | cut -c1-1500
llmlab_report sim-0 0 20 0.9; llmlab_report sim-1 0 10 0.9; sleep 3
echo '--- both over'; llmlab_send 20 short; llmlab_why
```

### Prefix affinity

```bash
llmlab_report sim-0 0 0 0.05; llmlab_report sim-1 0 0 0.05; sleep 3
LLMLAB_PREFIX=$(printf 'Rule %s: answer briefly and quote the runbook. ' {1..40}) && echo "${#LLMLAB_PREFIX} characters"
echo '--- shared prefix, both idle'; llmlab_send 20 "$LLMLAB_PREFIX" | tee "$T21_DIR/files/prefix.txt"; llmlab_why
LLMLAB_HOT=$(awk '{n=$1; if (n > max) {max=n; pod=$3}} END {print pod}' "$T21_DIR/files/prefix.txt") && LLMLAB_COLD=$([[ $LLMLAB_HOT == sim-0 ]] && echo sim-1 || echo sim-0) && echo "hot=$LLMLAB_HOT cold=$LLMLAB_COLD"
llmlab_report "$LLMLAB_HOT" 0 2 0.05; sleep 3
echo '--- hot Pod has a short queue'; llmlab_send 1 "$LLMLAB_PREFIX"; llmlab_why
llmlab_report "$LLMLAB_HOT" 0 2 0.7; sleep 3
echo '--- hot Pod has a queue and a full cache'; llmlab_send 1 "$LLMLAB_PREFIX"; llmlab_why
llmlab_send 5 "$LLMLAB_PREFIX"
```

### Streaming and the request timeout

```bash
llmlab_report sim-0 0 0 0.05; llmlab_report sim-1 0 0 0.05
for t21_pod in sim-0 sim-1; do
  llmlab exec client -- curl -sS -o /dev/null -w "$t21_pod latency HTTP %{http_code}\n" -H 'Content-Type: application/json' "http://$t21_pod.sim:8000/admin/config" -d '{"latencies":{"time-to-first-token":"500ms","inter-token-latency":"200ms"}}'
done
llmlab_long() {
  llmlab exec client -- sh -c '
    rc=0
    curl -sSN --max-time 60 -H "Content-Type: application/json" -o /tmp/body \
      -w "HTTP %{http_code}, first byte %{time_starttransfer}s, total %{time_total}s\n" "$1" \
      -d "{\"model\":\"lab/tiny-chat\",\"stream\":$2,\"max_tokens\":40,\"ignore_eos\":true,\"messages\":[{\"role\":\"user\",\"content\":\"hello\"}]}" || rc=$?
    echo "curl exit $rc, $(grep -c "^data: {" /tmp/body) stream events, [DONE] seen: $(grep -c "^data: \[DONE\]" /tmp/body)"; tail -c 300 /tmp/body' sh "$LLMLAB_URL" "$1"
}
echo '--- 60s, stream'; llmlab_long true
echo '--- 60s, no stream'; llmlab_long false
llmlab patch httproute llm-route --type=json -p '[{"op":"replace","path":"/spec/rules/0/timeouts/request","value":"3s"}]'
sleep 5
echo '--- 3s, stream'; llmlab_long true
echo '--- 3s, no stream'; llmlab_long false
sleep 12
llmlab logs -l gateway.envoyproxy.io/owning-gateway-name=inference-gateway -c envoy --tail=2
llmlab patch httproute llm-route --type=json -p '[{"op":"replace","path":"/spec/rules/0/timeouts/request","value":"60s"}]'
for t21_pod in sim-0 sim-1; do
  llmlab exec client -- curl -sS -o /dev/null -H 'Content-Type: application/json' "http://$t21_pod.sim:8000/admin/config" -d '{"latencies":{"time-to-first-token":"0s","inter-token-latency":"0s"}}'
done
```

### Priority under saturation

```bash
llmlab apply -f - <<'EOF'
apiVersion: llm-d.ai/v1
kind: InferenceObjective
metadata:
  name: chat
spec:
  priority: 10
  poolRefs:
  - name: sim-pool
---
apiVersion: llm-d.ai/v1
kind: InferenceObjective
metadata:
  name: batch
spec:
  priority: -1
  poolRefs:
  - name: sim-pool
EOF
llmlab get inferenceobjectives
sleep 3
echo '--- idle, batch'; llmlab_send 5 short -H 'x-llm-d-inference-objective: batch'
llmlab_report sim-0 0 10 0.05; llmlab_report sim-1 0 10 0.05; sleep 3
echo '--- both saturated, batch'; llmlab_send 5 short -H 'x-llm-d-inference-objective: batch'
echo '--- both saturated, chat'; llmlab_send 5 short -H 'x-llm-d-inference-objective: chat'
echo '--- both saturated, no objective'; llmlab_send 5 short
llmlab_report sim-0 0 40 0.05; llmlab_report sim-1 0 0 0.05; sleep 3
echo '--- one saturated, batch'; llmlab_send 5 short -H 'x-llm-d-inference-objective: batch'
llmlab_report sim-0 0 0 0.05; llmlab_report sim-1 0 0 0.05
```

### Per-tenant request limit

```bash
llmlab apply -f - <<'EOF'
apiVersion: gateway.envoyproxy.io/v1alpha1
kind: BackendTrafficPolicy
metadata:
  name: tenant-limit
spec:
  targetRefs:
  - group: gateway.networking.k8s.io
    kind: HTTPRoute
    name: llm-route
  rateLimit:
    local:
      rules:
      - clientSelectors:
        - headers:
          - name: x-tenant-id
            value: free
        limit:
          requests: 3
          unit: Hour
EOF
sleep 5
llmlab get backendtrafficpolicy tenant-limit -o jsonpath='{range .status.ancestors[*].conditions[*]}{.type}={.status} ({.reason}) {.message}{"\n"}{end}'
echo '--- tenant free'; llmlab_send 6 short -H 'x-tenant-id: free'
echo '--- tenant paid'; llmlab_send 6 short -H 'x-tenant-id: paid'
llmlab delete backendtrafficpolicy tenant-limit
```

### Faults

```bash
llmlab patch inferencepool sim-pool --type=merge -p '{"spec":{"selector":{"matchLabels":{"app":"simm"}}}}'
sleep 5
echo '--- selector matches nothing'; llmlab_send 5 short; llmlab_status
llmlab get pods
llmlab logs deployment/sim-pool-epp --since=10s | grep -iE 'error|endpoint candidates' | tail -n 3 | cut -c1-900
llmlab patch inferencepool sim-pool --type=merge -p '{"spec":{"selector":{"matchLabels":{"app":"sim"}}}}'
sleep 5
echo '--- selector repaired'; llmlab_send 5 short
llmlab scale deployment sim-pool-epp --replicas=0
llmlab wait --for=delete pod -l llm-d-router-gateway=sim-pool-epp --timeout=180s
sleep 5
echo '--- no EPP'; llmlab_send 20 short; llmlab_status
sleep 12
llmlab logs -l gateway.envoyproxy.io/owning-gateway-name=inference-gateway -c envoy --tail=1
llmlab scale deployment sim-pool-epp --replicas=1
llmlab rollout status deployment/sim-pool-epp --timeout=180s
for t21_try in {1..30}; do
  t21_out=$(llmlab_send 1 short); [[ $t21_out == *' 200 sim-'* ]] && break
  sleep 2
done
echo "--- EPP back after $t21_try tries"; llmlab_send 5 short
llmlab patch httproute llm-route --type=json -p '[{"op":"replace","path":"/spec/rules/0/backendRefs/0/name","value":"sim-poool"}]'
sleep 5
echo '--- route names a missing pool'; llmlab_send 5 short; llmlab_status
sleep 12
llmlab logs -l gateway.envoyproxy.io/owning-gateway-name=inference-gateway -c envoy --tail=1
llmlab patch httproute llm-route --type=json -p '[{"op":"replace","path":"/spec/rules/0/backendRefs/0/name","value":"sim-pool"}]'
sleep 5
llmlab_send 5 short; llmlab_status
```

### Record what ran

```bash
llmlab get pods -A -o jsonpath='{range .items[*]}{range .status.initContainerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{range .status.containerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{end}' | sort -u
llmlab_helm list -A
llmlab get crd gateways.gateway.networking.k8s.io -o jsonpath='{.metadata.annotations}{"\n"}'
```

### Cleanup

```bash
KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$T21_CLUSTER"
rm -rf -- "$T21_DIR"
T21_CLEAN=true
```
