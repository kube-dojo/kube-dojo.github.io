---
title: "Module 3.2: Network Observability: Metrics, End-to-End Tracing & Traffic Auditing"
slug: k8s/ckne/part3-security-observability-mock/module-3.2-network-metrics-tracing-and-traffic-auditing
sidebar:
  order: 42
---
Lab trial, not a lesson yet.

## Hands-On Exercise

### Setup

```bash
obslab() {
  command kubectl --kubeconfig "${OBSLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$OBSLAB_DIR/cache" --context "kind-${OBSLAB_CLUSTER:?run the Setup block first}" "$@"
}
obslab_helm() {
  HELM_CACHE_HOME="${OBSLAB_DIR:?run the Setup block first}/helm/cache" \
    HELM_CONFIG_HOME="$OBSLAB_DIR/helm/config" HELM_DATA_HOME="$OBSLAB_DIR/helm/data" \
    command helm --kubeconfig "$OBSLAB_DIR/kubeconfig" \
    --kube-context "kind-${OBSLAB_CLUSTER:?run the Setup block first}" "$@"
}
obslab_istioctl() {
  "${OBSLAB_DIR:?run the Setup block first}/files/istio-1.32.2/bin/istioctl" \
    --kubeconfig "$OBSLAB_DIR/kubeconfig" --context "kind-${OBSLAB_CLUSTER:?run the Setup block first}" "$@"
}
obslab_wait() {  # usage: obslab_wait <seconds> <command> [arguments]; repeats the command until it succeeds, then prints its output
  : "${OBSLAB_DIR:?run the Setup block first}"
  local deadline=$((SECONDS + $1)) out; shift
  until out=$("$@" 2>&1); do
    (( SECONDS < deadline )) || { echo "gave up waiting for: $*" >&2; printf '%s\n' "$out" >&2; return 0; }
    sleep 2
  done
  printf '%s\n' "$out"
}
obslab_prom() {  # usage: obslab_prom '<PromQL>'; prints one line per series (value, then labels), fails if there is none
  local query
  query=$(jq -rn --arg q "$1" '$q | @uri') &&
    obslab get --raw "/api/v1/namespaces/monitoring/services/prometheus:9090/proxy/api/v1/query?query=$query" |
    jq -er '.data.result | if length == 0 then error("no series") else sort_by(.value[1] | tonumber) | reverse[] |
      "\(.value[1] | tonumber | . * 1000 | round / 1000)  \(.metric | del(.__name__) | to_entries | map("\(.key)=\(.value)") | join(" "))" end'
}
obslab_log() {  # usage: obslab_log <namespace> <proxy> '<jq condition>'; prints matching access log entries, newest last
  obslab -n "$1" logs -l "service.istio.io/canonical-name=$2" -c istio-proxy --tail=500 |
    jq -ceR "fromjson? | select(.trace_id?) | select($3)"
}
obslab_hubble() {  # the Hubble CLI of a Cilium agent, connected to Hubble Relay
  local relay
  relay=$(obslab -n kube-system get service hubble-relay -o jsonpath='{.spec.clusterIP}') &&
    obslab -n kube-system exec daemonset/cilium -c cilium-agent -- hubble "$@" --server "$relay:80"
}
obslab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p') || echo "TRIAL-FAIL $?"
obslab_helm_version=$(helm version --template '{{.Version}}' 2>/dev/null) || echo "TRIAL-FAIL $?"
obslab_missing=$(for obslab_tool in docker kind curl tar sha256sum jq; do command -v "$obslab_tool" >/dev/null || printf '%s ' "$obslab_tool"; done) || echo "TRIAL-FAIL $?"
if [[ -n ${OBSLAB_CREATED:-} || -n ${OBSLAB_DIR:-} ]]; then
  echo "This shell already has Setup state for '${OBSLAB_CLUSTER:-unknown}'. Follow the Cleanup block if OBSLAB_CREATED is true or the failed-Setup recovery instructions below otherwise." >&2; false
elif [[ $(uname -sm) != 'Linux x86_64' ]]; then
  echo "This lab downloads Linux x86-64 tools and reads the node's own interfaces; $(uname -sm) is not supported." >&2; false
elif [[ -n $obslab_missing ]]; then
  echo "Missing tools: ${obslab_missing}- install them first." >&2; false
elif [[ -z $obslab_minor || $obslab_minor -lt 36 || $obslab_minor -gt 38 ]]; then
  echo "kubectl client minor '${obslab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif [[ ! $obslab_helm_version =~ ^v3\.(2[2-9]|[3-9][0-9])\. ]]; then
  echo "Helm '${obslab_helm_version:-not found}' is not 3.22 or a later 3.x release; install a supported Helm first." >&2; false
elif ! OBSLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $OBSLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset OBSLAB_DOCKER_ID; false
else
  OBSLAB_DIR=$(mktemp -d /tmp/ckne-obslab.XXXXXXXX) &&
    OBSLAB_CLUSTER=ckne-obslab-$(printf %s "${OBSLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$OBSLAB_DOCKER_ID" > "$OBSLAB_DIR/docker-id" &&
    printf 'OBSLAB_DIR=%s\nOBSLAB_CLUSTER=%s\n%s\n' "$OBSLAB_DIR" "$OBSLAB_CLUSTER" 'OBSLAB_DOCKER_ID=$(<"$OBSLAB_DIR/docker-id")' &&
    mkdir "$OBSLAB_DIR/files" &&
    cat > "$OBSLAB_DIR/files/kind.yaml" <<'EOF' &&
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
networking:
  disableDefaultCNI: true
nodes:
- role: control-plane
- role: worker
EOF
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$OBSLAB_CLUSTER" --kubeconfig "$OBSLAB_DIR/kubeconfig" \
      --config "$OBSLAB_DIR/files/kind.yaml" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    OBSLAB_CREATED=true &&
    OBSLAB_CP=$OBSLAB_CLUSTER-control-plane && OBSLAB_WORKER=$OBSLAB_CLUSTER-worker &&
    [[ $(KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name "$OBSLAB_CLUSTER" | LC_ALL=C sort | tr '\n' ' ') == "$OBSLAB_CP $OBSLAB_WORKER " ]] &&
    obslab version && echo "helm $obslab_helm_version" &&
    obslab get nodes
fi
```

Continue only when the block printed the `OBSLAB_DIR=...`, `OBSLAB_CLUSTER=...` and `OBSLAB_DOCKER_ID=...` lines, a server version of `v1.37.0`, and two nodes, `<cluster name>-control-plane` and `<cluster name>-worker`, both `NotReady`. NotReady is expected: there is no network plugin yet. The node check expects exactly those two node names; if it or a later line of the block fails, the cluster is still this run's and the Cleanup block below removes it. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run directory with `rm -f "$OBSLAB_DIR/files/kind.yaml"; rmdir "$OBSLAB_DIR/files"; kept_id=$(<"$OBSLAB_DIR/docker-id"); rm -f "$OBSLAB_DIR/docker-id" && rmdir "$OBSLAB_DIR" && unset OBSLAB_DIR OBSLAB_CLUSTER OBSLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$OBSLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$OBSLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. **Lesson advice.** Do not assume that a failed `kind create cluster` removed what it started; check for the cluster before you clean up. If `kind get clusters` itself fails, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed and you know that this Setup run created the cluster, run `OBSLAB_CREATED=true` and then the Cleanup block below. If you cannot establish that this run created the cluster, leave it alone. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$OBSLAB_DIR/kubeconfig" "$OBSLAB_DIR/files/kind.yaml"; rmdir "$OBSLAB_DIR/files"; kept_id=$(<"$OBSLAB_DIR/docker-id"); rm -f "$OBSLAB_DIR/docker-id" && rmdir "$OBSLAB_DIR" && unset OBSLAB_DIR OBSLAB_CLUSTER OBSLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$OBSLAB_DIR/docker-id"; false; }`.

The helpers never fall back to another cluster. A new terminal does not have them, so Bash prints `command not found`. When they exist but `OBSLAB_DIR` or `OBSLAB_CLUSTER` is unset, Bash names the missing variable, prints `run the Setup block first`, and does not run that command.

### Task 1: Install the Network and Its Instruments

Install Cilium with Hubble first. The values turn on Hubble Relay, which joins the flow buffers of all nodes, the Hubble metrics this module needs, and an exporter that writes refused traffic to a file.

```bash
cat > "${OBSLAB_DIR:?run the Setup block first}/files/cilium.yaml" <<'EOF'
ipam: {mode: kubernetes}
operator: {replicas: 1}
prometheus: {enabled: true}
hubble:
  eventBufferCapacity: "16383"
  relay: {enabled: true}
  metrics:
    enabled:
    - dns:query;ignoreAAAA;labelsContext=source_namespace,source_app,destination_namespace,destination_app
    - drop:labelsContext=source_namespace,source_app,destination_namespace,destination_app
    - flow:labelsContext=source_namespace,source_app,destination_namespace,destination_app
  export:
    static:
      enabled: true
      allowList: ['{"verdict":["DROPPED","AUDIT"]}']
EOF
obslab_helm install cilium cilium --repo https://helm.cilium.io/ --version 1.20.6 \
  --namespace kube-system --values "$OBSLAB_DIR/files/cilium.yaml"
obslab -n kube-system rollout status daemonset/cilium --timeout=300s || echo "TRIAL-FAIL $?"
obslab wait --for=condition=Ready node --all --timeout=300s || echo "TRIAL-FAIL $?"
obslab -n kube-system rollout status deployment/hubble-relay --timeout=300s || echo "TRIAL-FAIL $?"
obslab_hubble status || echo "TRIAL-FAIL $?"
```

Next, Prometheus, node exporter and Jaeger.

```bash
obslab create namespace monitoring || echo "TRIAL-FAIL $?"
obslab -n monitoring apply -f - <<'EOF'
apiVersion: v1
kind: ServiceAccount
metadata:
  name: prometheus
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: obslab-prometheus
rules:
- {apiGroups: [""], resources: ["pods"], verbs: ["get", "list", "watch"]}
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRoleBinding
metadata:
  name: obslab-prometheus
roleRef: {apiGroup: rbac.authorization.k8s.io, kind: ClusterRole, name: obslab-prometheus}
subjects:
- {kind: ServiceAccount, name: prometheus, namespace: monitoring}
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: prometheus
data:
  prometheus.yml: |
    global: {scrape_interval: 5s, scrape_timeout: 4s}
    scrape_configs:
    - job_name: hubble                      # flows, seen by the Cilium agent on each node
      kubernetes_sd_configs: [{role: pod, namespaces: {names: [kube-system]}}]
      relabel_configs:
      - {source_labels: [__meta_kubernetes_pod_container_port_name], regex: hubble-metrics, action: keep}
      - {source_labels: [__meta_kubernetes_pod_node_name], target_label: node}
    - job_name: cilium-agent                # the agent itself: BPF maps, drops
      kubernetes_sd_configs: [{role: pod, namespaces: {names: [kube-system]}}]
      relabel_configs:
      - {source_labels: [__meta_kubernetes_pod_label_k8s_app, __meta_kubernetes_pod_container_port_name], regex: cilium;prometheus, action: keep}
      - {source_labels: [__meta_kubernetes_pod_node_name], target_label: node}
    - job_name: coredns
      kubernetes_sd_configs: [{role: pod, namespaces: {names: [kube-system]}}]
      relabel_configs:
      - {source_labels: [__meta_kubernetes_pod_label_k8s_app, __meta_kubernetes_pod_container_port_name], regex: kube-dns;metrics, action: keep}
      - {source_labels: [__meta_kubernetes_pod_name], target_label: pod}
    - job_name: node                        # the node's own network stack
      kubernetes_sd_configs: [{role: pod, namespaces: {names: [monitoring]}}]
      relabel_configs:
      - {source_labels: [__meta_kubernetes_pod_container_port_name], regex: node-metrics, action: keep}
      - {source_labels: [__meta_kubernetes_pod_node_name], target_label: node}
    - job_name: istio-proxies               # every sidecar and gateway
      metrics_path: /stats/prometheus
      kubernetes_sd_configs: [{role: pod}]
      relabel_configs:
      - {source_labels: [__meta_kubernetes_pod_container_port_name], regex: .*-envoy-prom, action: keep}
      - {source_labels: [__meta_kubernetes_pod_name], target_label: pod}
      metric_relabel_configs:
      - {source_labels: [__name__], regex: istio_.*, action: keep}
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: prometheus
spec:
  selector: {matchLabels: {app: prometheus}}
  template:
    metadata:
      labels: {app: prometheus}
    spec:
      serviceAccountName: prometheus
      containers:
      - name: prometheus
        image: prom/prometheus:v3.17.0@sha256:a6f2ddb4d32d78318cb4b13444db5bc15121785be19b74599ae1067a9a20761c
        args: ["--config.file=/etc/prometheus/prometheus.yml", "--storage.tsdb.path=/prometheus", "--storage.tsdb.retention.time=2h"]
        ports: [{name: http, containerPort: 9090}]
        readinessProbe: {httpGet: {path: /-/ready, port: http}}
        volumeMounts:
        - {name: config, mountPath: /etc/prometheus}
        - {name: data, mountPath: /prometheus}
      volumes:
      - {name: config, configMap: {name: prometheus}}
      - {name: data, emptyDir: {}}
---
apiVersion: v1
kind: Service
metadata:
  name: prometheus
spec:
  selector: {app: prometheus}
  ports: [{name: http, port: 9090}]
---
apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: node-exporter
spec:
  selector: {matchLabels: {app: node-exporter}}
  template:
    metadata:
      labels: {app: node-exporter}
    spec:
      hostNetwork: true
      tolerations: [{operator: Exists}]
      containers:
      - name: node-exporter
        image: prom/node-exporter:v1.13.1@sha256:7296504d4ada44b7d7ab4431e27e9f9900d8488f8d55842f4b12ae2704e16dfe
        args: ["--collector.disable-defaults", "--collector.conntrack", "--collector.netstat", "--collector.netdev"]
        ports: [{name: node-metrics, containerPort: 9100}]
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: jaeger
spec:
  selector: {matchLabels: {app: jaeger}}
  template:
    metadata:
      labels: {app: jaeger}
    spec:
      containers:
      - name: jaeger
        image: jaegertracing/jaeger:2.23.0@sha256:3823829974ccfc2485d2e48b165579091f32295022ae80ca49704e2f4834116e
        ports: [{containerPort: 16686}, {containerPort: 4317}]
        readinessProbe: {tcpSocket: {port: 16686}}
---
apiVersion: v1
kind: Service
metadata:
  name: jaeger
spec:
  selector: {app: jaeger}
  ports:
  - {name: http-query, port: 16686}
  - {name: grpc-otlp, port: 4317}
EOF
obslab -n monitoring rollout status deployment/prometheus --timeout=300s || echo "TRIAL-FAIL $?"
obslab -n monitoring rollout status daemonset/node-exporter --timeout=300s || echo "TRIAL-FAIL $?"
obslab -n monitoring rollout status deployment/jaeger --timeout=300s || echo "TRIAL-FAIL $?"
```

Last, the Gateway API and Istio.

```bash
obslab_fetch() {  # usage: obslab_fetch <file name> <sha256> <url>
  curl -fsSL --retry 3 -o "${OBSLAB_DIR:?run the Setup block first}/files/$1" "$3" &&
    echo "$2  $OBSLAB_DIR/files/$1" | sha256sum -c -
}
obslab_fetch gateway-api.yaml cf9ea2a1d53aec68bacc6cc47985cdd8143b6fb217ef6e6944693555acb67f54 \
  https://github.com/kubernetes-sigs/gateway-api/releases/download/v1.7.1/standard-install.yaml &&
  obslab apply --server-side -f "$OBSLAB_DIR/files/gateway-api.yaml" >/dev/null &&
  obslab wait --for=condition=Established --timeout=60s crd/gateways.gateway.networking.k8s.io crd/httproutes.gateway.networking.k8s.io
cat > "${OBSLAB_DIR:?run the Setup block first}/files/istio.yaml" <<'EOF'
apiVersion: install.istio.io/v1alpha1
kind: IstioOperator
spec:
  profile: minimal
  meshConfig:
    connectTimeout: 2s
    enableTracing: true
    defaultConfig:
      tracing: {}
    extensionProviders:
    - name: jaeger
      opentelemetry:
        service: jaeger.monitoring.svc.cluster.local
        port: 4317
    - name: json-log
      envoyFileAccessLog:
        path: /dev/stdout
        logFormat:
          labels:
            time: "%START_TIME%"
            method: "%REQ(:METHOD)%"
            host: "%REQ(:AUTHORITY)%"
            path: "%REQ(X-ENVOY-ORIGINAL-PATH?:PATH)%"
            code: "%RESPONSE_CODE%"
            flags: "%RESPONSE_FLAGS%"
            details: "%RESPONSE_CODE_DETAILS%"
            ms: "%DURATION%"
            upstream_ms: "%RESP(X-ENVOY-UPSTREAM-SERVICE-TIME)%"
            upstream: "%UPSTREAM_CLUSTER_RAW%"
            from: "%DOWNSTREAM_REMOTE_ADDRESS%"
            peer: "%DOWNSTREAM_PEER_URI_SAN%"
            trace_id: "%TRACE_ID%"
EOF
obslab_fetch istio.tar.gz a9aedb1cc3ba5fb70bad60cc18799711ef3d7f51ddd1ab4c89b7c15cc375ff11 \
  https://github.com/istio/istio/releases/download/1.32.2/istio-1.32.2-linux-amd64.tar.gz &&
  tar -xzf "$OBSLAB_DIR/files/istio.tar.gz" -C "$OBSLAB_DIR/files" &&
  obslab_istioctl install -y -f "$OBSLAB_DIR/files/istio.yaml"
obslab apply -f - <<'EOF'
apiVersion: telemetry.istio.io/v1
kind: Telemetry
metadata:
  name: mesh-default
  namespace: istio-system
spec:
  tracing:
  - providers: [{name: jaeger}]
    randomSamplingPercentage: 100
  accessLogging:
  - providers: [{name: json-log}]
EOF
```

### Task 2: Run the Workloads and Prove That Each Signal Arrives

```bash
obslab create namespace shop && obslab label namespace shop istio-injection=enabled || echo "TRIAL-FAIL $?"
cat > "${OBSLAB_DIR:?run the Setup block first}/files/app.py" <<'EOF'
import os, time, urllib.error, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

NAME = os.environ["NAME"]
NEXT = os.environ.get("NEXT")                      # the service to call, if any
WORK_MS = int(os.environ.get("WORK_MS", "5"))      # how long this service works
FORWARD = os.environ.get("FORWARD", "yes")         # copy the trace headers?

class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def do_GET(self):
        status, body = 200, NAME
        if self.path != "/healthz":
            time.sleep(WORK_MS / 1000)
            if NEXT:
                headers = {}
                if FORWARD == "yes":
                    for name in ("traceparent", "tracestate", "x-request-id"):
                        if self.headers[name]:
                            headers[name] = self.headers[name]
                try:
                    with urllib.request.urlopen(urllib.request.Request(NEXT, headers=headers), timeout=30) as answer:
                        body += " > " + answer.read().decode()
                except urllib.error.HTTPError as error:
                    status, body = error.code, f"{NAME}: next service answered {error.code}"
                except OSError as error:
                    status, body = 502, f"{NAME}: {error}"
        data = body.encode()
        self.send_response(status)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass

ThreadingHTTPServer(("", 8080), Handler).serve_forever()
EOF
obslab -n shop create configmap app --from-file=app.py="$OBSLAB_DIR/files/app.py" || echo "TRIAL-FAIL $?"
obslab_service() {  # usage: obslab_service <name> <URL of the next service, or ''>; prints the manifests of one service
  cat <<EOF
apiVersion: v1
kind: ServiceAccount
metadata: {name: $1}
---
apiVersion: v1
kind: Service
metadata: {name: $1}
spec:
  selector: {app: $1}
  ports: [{name: http, port: 8080}]
---
apiVersion: apps/v1
kind: Deployment
metadata: {name: $1}
spec:
  selector: {matchLabels: {app: $1}}
  template:
    metadata:
      labels: {app: $1}
    spec:
      serviceAccountName: $1
      terminationGracePeriodSeconds: 1
      containers:
      - name: app
        image: python:3.14.9-slim@sha256:35caba83af2fe6da9a5d922f9b0156f21d1246a48278c58a08bd253303ba42e8
        command: ["python", "/app/app.py"]
        env: [{name: NAME, value: "$1"}, {name: NEXT, value: "$2"}]
        readinessProbe: {httpGet: {path: /healthz, port: 8080}, periodSeconds: 2}
        volumeMounts: [{name: app, mountPath: /app}]
      volumes: [{name: app, configMap: {name: app}}]
---
EOF
}
{ obslab_service web http://orders.shop.svc.cluster.local:8080/
  obslab_service orders http://payments.shop.svc.cluster.local:8080/
  obslab_service payments ''; } | obslab -n shop apply -f -
obslab -n shop apply -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: shop
  annotations: {networking.istio.io/service-type: ClusterIP}
spec:
  gatewayClassName: istio
  listeners:
  - {name: http, port: 80, protocol: HTTP}
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: shop
spec:
  parentRefs: [{name: shop}]
  hostnames: ["shop.ckne.test"]
  rules:
  - backendRefs: [{name: web, port: 8080}]
EOF
for obslab_name in web orders payments; do obslab -n shop rollout status "deployment/$obslab_name" --timeout=300s; done
obslab -n shop wait --for=condition=Programmed gateway/shop --timeout=300s || echo "TRIAL-FAIL $?"
```

```bash
obslab create namespace ledger && obslab create namespace outside || echo "TRIAL-FAIL $?"
obslab -n outside apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: client
  labels: {app: client}
spec:
  containers:
  - name: client
    image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
    command: ["sleep", "infinity"]
EOF
obslab_caller() {  # usage: obslab_caller <name> <URL>; prints a Deployment that calls the URL about once a second
  cat <<EOF
apiVersion: apps/v1
kind: Deployment
metadata: {name: $1}
spec:
  selector: {matchLabels: {app: $1}}
  template:
    metadata:
      labels: {app: $1, tier: caller}
    spec:
      terminationGracePeriodSeconds: 1
      containers:
      - name: caller
        image: nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
        command: ["bash", "-c", "while true; do curl -s -o /dev/null --max-time 2 -w '%{http_code}\\\\n' '$2'; sleep 1; done"]
---
EOF
}
{ obslab_caller billing http://ledger.ledger:8080/hostname
  obslab_caller batch http://ledgr.ledger.svc.cluster.local:8080/hostname
  obslab_caller stats http://ledger.ledger:8080/hostname
  cat <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: ledger
  labels: {app: ledger}
spec:
  containers:
  - name: ledger
    image: registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062
    args: ["netexec", "--http-port=8080"]
---
apiVersion: v1
kind: Service
metadata: {name: ledger}
spec:
  selector: {app: ledger}
  ports: [{port: 8080}]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: ledger-in}
spec:
  podSelector: {matchLabels: {app: ledger}}
  policyTypes: ["Ingress"]
  ingress:
  - from:
    - podSelector: {matchExpressions: [{key: app, operator: In, values: [billing, batch]}]}
    ports: [{protocol: TCP, port: 8080}]
---
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata: {name: callers-out}
spec:
  endpointSelector: {matchLabels: {tier: caller}}
  egress:
  - toEndpoints: [{matchLabels: {k8s:io.kubernetes.pod.namespace: kube-system, k8s:k8s-app: kube-dns}}]
    toPorts:
    - ports: [{port: "53", protocol: ANY}]
      rules: {dns: [{matchPattern: "*"}]}
  - toEndpoints: [{matchLabels: {app: ledger}}]
    toPorts: [{ports: [{port: "8080", protocol: TCP}]}]
EOF
} | obslab -n ledger apply -f -
obslab -n ledger wait --for=condition=Ready pod --all --timeout=300s && obslab -n outside wait --for=condition=Ready pod --all --timeout=300s || echo "TRIAL-FAIL $?"
```

```bash
obslab_shop() {  # usage: obslab_shop <seconds> [curl options]; calls the shop through its gateway for that long and counts the answers
  local seconds=$1; shift
  obslab -n outside exec client -- bash -c '
    end=$((SECONDS + $1)); shift
    while curl -s -o /dev/null --max-time 60 -H "Host: shop.ckne.test" -w "HTTP %{http_code}\n" "$@"; (( SECONDS < end )); do sleep 0.2; done | sort | uniq -c
  ' shop "$seconds" "$@" http://shop-istio.shop.svc.cluster.local/
}
obslab_call() {  # usage: obslab_call <host name> [curl options]; one request to the gateway
  local host=$1; shift
  obslab -n outside exec client -- curl -sS --max-time 60 -H "Host: $host" -w ' (HTTP %{http_code}, %{time_total}s)\n' "$@" http://shop-istio.shop.svc.cluster.local/
}
obslab_wait 120 obslab_call shop.ckne.test --fail || echo "TRIAL-FAIL $?"
obslab_shop 45 || echo "TRIAL-FAIL $?"
obslab_wait 60 obslab_prom 'count by (job) (up == 1)' || echo "TRIAL-FAIL $?"
obslab_wait 60 obslab_prom 'sum by (destination_workload, response_code) (rate(istio_requests_total{reporter="destination"}[30s]))' || echo "TRIAL-FAIL $?"
obslab_wait 60 obslab_log shop web '.code == 200' || echo "TRIAL-FAIL $?"
```

### Task 3: Ask the Metrics Whether the Network Is Healthy

```bash
obslab_prom 'sum by (rcode) (rate(coredns_dns_responses_total[1m]))' || echo "TRIAL-FAIL $?"
obslab_prom 'sum(rate(coredns_dns_responses_total{rcode="NXDOMAIN"}[1m])) / sum(rate(coredns_dns_responses_total[1m]))' || echo "TRIAL-FAIL $?"
obslab_prom 'histogram_quantile(0.99, sum by (le) (rate(coredns_dns_request_duration_seconds_bucket[1m]))) * 1000' || echo "TRIAL-FAIL $?"
```

```bash
obslab_prom 'sum by (source_app, destination_app, query, rcode) (rate(hubble_dns_responses_total[1m]))' || echo "TRIAL-FAIL $?"
obslab_prom 'sum by (source_app, query) (rate(hubble_dns_queries_total[1m]))' || echo "TRIAL-FAIL $?"
obslab_prom 'sum by (source_app, destination_app, reason) (rate(hubble_drop_total[1m])) > 0' || echo "TRIAL-FAIL $?"
obslab_prom 'sum by (verdict) (rate(hubble_flows_processed_total[1m]))' || echo "TRIAL-FAIL $?"
```

```bash
obslab_prom 'max by (node) (node_nf_conntrack_entries / node_nf_conntrack_entries_limit)' || echo "TRIAL-FAIL $?"
obslab_prom 'sum by (node) (rate(node_netstat_Tcp_RetransSegs[1m]))' || echo "TRIAL-FAIL $?"
obslab_prom 'sum by (node, device) (rate(node_network_receive_drop_total{device="eth0"}[1m]))' || echo "TRIAL-FAIL $?"
obslab_prom 'max by (map_name) (cilium_bpf_map_pressure)' || echo "TRIAL-FAIL $?"
```

### Task 4: Find the Slow Service

```bash
obslab_p95() {  # prints the p95 latency in ms per called service, as measured at the called and at the calling proxy
  obslab_prom 'histogram_quantile(0.95, sum by (le, destination_workload, reporter) (rate(istio_request_duration_milliseconds_bucket{destination_service_namespace="shop"}[30s])))'
}
obslab_p95 || echo "TRIAL-FAIL $?"
obslab -n shop set env deployment/payments WORK_MS=900 || echo "TRIAL-FAIL $?"
obslab -n shop rollout status deployment/payments --timeout=180s || echo "TRIAL-FAIL $?"
obslab_shop 45 || echo "TRIAL-FAIL $?"
obslab_p95 || echo "TRIAL-FAIL $?"
```

```bash
obslab_trace() {  # usage: obslab_trace <trace ID> [spans]; waits for that many spans, then prints the trace from Jaeger in start order
  obslab_wait 60 obslab_spans "${1:?trace ID missing}" "${2:-1}"
}
obslab_spans() {
  local json
  json=$(obslab get --raw "/api/v1/namespaces/monitoring/services/jaeger:16686/proxy/api/traces/$1") || return
  jq -er --argjson want "$2" '
    .data[0] as $t | ($t.spans | map(.startTime) | min) as $start
    | if ($t.spans | length) < $want then error("only \($t.spans | length) spans yet") else
      $t.spans | sort_by(.startTime)[]
      | "+\((.startTime - $start) / 1000 | round) ms\t\(.duration / 1000 | round) ms\t\($t.processes[.processID].serviceName)\t\(.tags | from_entries | .["span.kind"])\t\(.operationName)" end' <<<"$json" |
    column -t -s $'\t'
  return "${PIPESTATUS[0]}"
}
obslab_slowest() {  # prints the trace ID of the newest slow request in the gateway's access log
  obslab_log shop shop-istio '(.ms | tonumber) > 500' | tail -n 1 | jq -er .trace_id
}
obslab_wait 60 obslab_log shop shop-istio '(.ms | tonumber) > 500' | tail -n 1 || echo "TRIAL-FAIL $?"
OBSLAB_TRACE=$(obslab_slowest) && echo "trace: $OBSLAB_TRACE" || echo "TRIAL-FAIL $?"
obslab_trace "$OBSLAB_TRACE" 6 || echo "TRIAL-FAIL $?"
```

### Task 5: Find the Time Between Two Services

```bash
obslab -n shop set env deployment/payments WORK_MS- || echo "TRIAL-FAIL $?"
obslab -n shop rollout status deployment/payments --timeout=180s || echo "TRIAL-FAIL $?"
obslab -n shop apply -f - <<'EOF'
apiVersion: networking.istio.io/v1
kind: VirtualService
metadata:
  name: payments
spec:
  hosts: ["payments.shop.svc.cluster.local"]
  http:
  - fault: {delay: {percentage: {value: 100}, fixedDelay: 0.9s}}
    route: [{destination: {host: payments.shop.svc.cluster.local}}]
EOF
obslab_shop 45 || echo "TRIAL-FAIL $?"
obslab_p95 || echo "TRIAL-FAIL $?"
OBSLAB_TRACE=$(obslab_slowest) && echo "trace: $OBSLAB_TRACE" || echo "TRIAL-FAIL $?"
obslab_trace "$OBSLAB_TRACE" 6 || echo "TRIAL-FAIL $?"
obslab_log shop orders '.trace_id == "'"$OBSLAB_TRACE"'"' || echo "TRIAL-FAIL $?"
```

### Task 6: Find the Time Nobody Reports

```bash
obslab -n shop delete virtualservice payments || echo "TRIAL-FAIL $?"
obslab -n outside apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: old-dns
  labels: {app: old-dns}
spec:
  containers:
  - name: dns
    image: registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062
    args: ["pause"]
---
apiVersion: v1
kind: Service
metadata: {name: old-dns}
spec:
  selector: {app: old-dns}
  ports: [{name: dns, port: 53, protocol: UDP}]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: old-dns}
spec:
  podSelector: {matchLabels: {app: old-dns}}
  policyTypes: ["Ingress"]
EOF
obslab -n outside wait --for=condition=Ready pod/old-dns --timeout=180s || echo "TRIAL-FAIL $?"
OBSLAB_OLD_DNS=$(obslab -n outside get service old-dns -o jsonpath='{.spec.clusterIP}') && OBSLAB_DNS=$(obslab -n kube-system get service kube-dns -o jsonpath='{.spec.clusterIP}') && echo "old: $OBSLAB_OLD_DNS, cluster DNS: $OBSLAB_DNS" || echo "TRIAL-FAIL $?"
obslab -n shop patch deployment orders --type=strategic -p '{"spec":{"template":{"spec":{"dnsPolicy":"None","dnsConfig":{
  "nameservers":["'"$OBSLAB_OLD_DNS"'","'"$OBSLAB_DNS"'"],"searches":["shop.svc.cluster.local","svc.cluster.local","cluster.local"],
  "options":[{"name":"ndots","value":"1"},{"name":"timeout","value":"1"}]}}}}}'
obslab -n shop rollout status deployment/orders --timeout=180s || echo "TRIAL-FAIL $?"
obslab_shop 45 || echo "TRIAL-FAIL $?"
obslab_p95 || echo "TRIAL-FAIL $?"
OBSLAB_TRACE=$(obslab_slowest) && echo "trace: $OBSLAB_TRACE" || echo "TRIAL-FAIL $?"
obslab_trace "$OBSLAB_TRACE" 6 || echo "TRIAL-FAIL $?"
```

```bash
obslab_hubble observe --from-pod shop/orders --port 53 --last 12 || echo "TRIAL-FAIL $?"
obslab -n shop patch deployment orders --type=json -p '[{"op":"remove","path":"/spec/template/spec/dnsConfig"},{"op":"replace","path":"/spec/template/spec/dnsPolicy","value":"ClusterFirst"}]' || echo "TRIAL-FAIL $?"
obslab -n shop rollout status deployment/orders --timeout=180s || echo "TRIAL-FAIL $?"
```

### Task 7: Break the Trace

```bash
obslab -n shop set env deployment/orders FORWARD=no || echo "TRIAL-FAIL $?"
obslab -n shop rollout status deployment/orders --timeout=180s || echo "TRIAL-FAIL $?"
obslab_shop 5 || echo "TRIAL-FAIL $?"
OBSLAB_TRACE=$(obslab_log shop shop-istio '.code == 200' | tail -n 1 | jq -r .trace_id) && echo "trace at the gateway: $OBSLAB_TRACE" || echo "TRIAL-FAIL $?"
obslab_trace "$OBSLAB_TRACE" 3 || echo "TRIAL-FAIL $?"
obslab_log shop payments '.code == 200' | tail -n 1 || echo "TRIAL-FAIL $?"
obslab_trace "$(obslab_log shop payments '.code == 200' | tail -n 1 | jq -r .trace_id)" 2 || echo "TRIAL-FAIL $?"
obslab -n shop set env deployment/orders FORWARD- || echo "TRIAL-FAIL $?"
obslab -n shop rollout status deployment/orders --timeout=180s || echo "TRIAL-FAIL $?"
```

### Task 8: Read the Proxies' Verdicts

```bash
obslab_call nosuch.ckne.test || echo "TRIAL-FAIL $?"
obslab_wait 60 obslab_log shop shop-istio '.host == "nosuch.ckne.test"' || echo "TRIAL-FAIL $?"
obslab -n shop scale deployment/payments --replicas=0 || echo "TRIAL-FAIL $?"
obslab -n shop wait --for=delete pod -l app=payments --timeout=120s || echo "TRIAL-FAIL $?"
obslab_call shop.ckne.test || echo "TRIAL-FAIL $?"
obslab_wait 60 obslab_log shop orders '.flags | contains("UH")' | tail -n 1 || echo "TRIAL-FAIL $?"
obslab_log shop orders '.code == 503' || echo "TRIAL-FAIL $?"
obslab_log shop web '.code == 503' || echo "TRIAL-FAIL $?"
```

```bash
obslab -n shop scale deployment/payments --replicas=1 || echo "TRIAL-FAIL $?"
obslab -n shop set env deployment/payments WORK_MS=3000 || echo "TRIAL-FAIL $?"
obslab -n shop rollout status deployment/payments --timeout=180s || echo "TRIAL-FAIL $?"
obslab_wait 60 obslab_call shop.ckne.test --fail || echo "TRIAL-FAIL $?"
obslab -n shop patch httproute shop --type=json -p '[{"op":"add","path":"/spec/rules/0/timeouts","value":{"request":"1s"}}]' || echo "TRIAL-FAIL $?"
obslab_wait 60 obslab_call shop.ckne.test | grep 504 || obslab_call shop.ckne.test || echo "TRIAL-FAIL $?"
obslab_wait 60 obslab_log shop shop-istio '.code == 504' | tail -n 1 || echo "TRIAL-FAIL $?"
obslab_wait 60 obslab_log shop web '.flags == "DC"' | tail -n 2 || echo "TRIAL-FAIL $?"
obslab -n shop patch httproute shop --type=json -p '[{"op":"remove","path":"/spec/rules/0/timeouts"}]' || echo "TRIAL-FAIL $?"
obslab -n shop set env deployment/payments WORK_MS- || echo "TRIAL-FAIL $?"
obslab -n shop rollout status deployment/payments --timeout=180s || echo "TRIAL-FAIL $?"
```

### Task 9: Name Who Was Blocked, and Why

```bash
obslab_hubble observe --verdict DROPPED --to-pod ledger/ledger --last 4 || echo "TRIAL-FAIL $?"
obslab_hubble observe --type policy-verdict --to-pod ledger/ledger --last 6 || echo "TRIAL-FAIL $?"
obslab_hubble observe --verdict DROPPED --to-pod ledger/ledger --last 1 -o jsonpb | jq '.flow | {time, verdict, drop_reason_desc, source: .source.labels, port: .l4.TCP.destination_port}' || echo "TRIAL-FAIL $?"
OBSLAB_AGENT=$(obslab -n kube-system get pods -l k8s-app=cilium --field-selector "spec.nodeName=$(obslab -n ledger get pod ledger -o jsonpath='{.spec.nodeName}')" -o jsonpath='{.items[0].metadata.name}') && echo "agent on the ledger's node: $OBSLAB_AGENT"
obslab -n kube-system exec "$OBSLAB_AGENT" -c cilium-agent -- tail -n 1 /var/run/cilium/hubble/events.log | jq '.flow | {time, verdict, drop_reason_desc, source: .source.pod_name, destination: .destination.pod_name}' || echo "TRIAL-FAIL $?"
```

```bash
obslab -n shop apply -f - <<'EOF'
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata:
  name: payments
spec:
  selector: {matchLabels: {app: payments}}
  action: ALLOW
  rules:
  - from: [{source: {principals: ["cluster.local/ns/shop/sa/orders"]}}]
EOF
obslab_from_web() {  # calls payments from the web Pod and prints the HTTP status
  obslab -n shop exec deployment/web -c app -- python -c '
import urllib.request, urllib.error
try: print("HTTP", urllib.request.urlopen("http://payments.shop.svc.cluster.local:8080/", timeout=5).status)
except urllib.error.HTTPError as e: print("HTTP", e.code, e.read().decode())'
}
obslab_denied() { obslab_from_web | grep 'HTTP 403'; }
obslab_wait 60 obslab_denied || echo "TRIAL-FAIL $?"
obslab_shop 3 || echo "TRIAL-FAIL $?"
obslab_wait 60 obslab_log shop payments '.code == 403' | tail -n 1 || echo "TRIAL-FAIL $?"
obslab_hubble observe --from-pod shop/web --to-pod shop/payments --last 5 || echo "TRIAL-FAIL $?"
```

### Task 10: Try a Policy Before You Enforce It

```bash
obslab_ledger_audit() {  # usage: obslab_ledger_audit Enabled|Disabled; policy audit mode for the ledger Pod only
  local id
  id=$(obslab -n ledger get ciliumendpoint ledger -o jsonpath='{.status.id}') &&
    obslab -n kube-system exec "${OBSLAB_AGENT:?run Task 9 first}" -c cilium-agent -- cilium-dbg endpoint config "$id" "PolicyAuditMode=$1"
}
obslab_stats() { obslab -n ledger logs deployment/stats --tail=1; }  # the last status that stats got
obslab_stats_is() { [[ $(obslab_stats) == "$1" ]] && echo "stats: HTTP $1"; }
obslab_stats_is 000 || echo "TRIAL-FAIL $?"
obslab_ledger_audit Enabled || echo "TRIAL-FAIL $?"
obslab_wait 60 obslab_stats_is 200 || echo "TRIAL-FAIL $?"
obslab_audited() { obslab_hubble observe --verdict AUDIT --to-pod ledger/ledger --last 20 -o jsonpb | jq -er '.flow | "\(.source.namespace)/\(.source.pod_name) -> port \(.l4.TCP.destination_port)"' | sort | uniq -c | grep .; }
obslab_wait 60 obslab_audited || echo "TRIAL-FAIL $?"
obslab_hubble observe --verdict AUDIT --to-pod ledger/ledger --last 2 || echo "TRIAL-FAIL $?"
obslab_ledger_audit Disabled || echo "TRIAL-FAIL $?"
obslab_wait 60 obslab_stats_is 000 || echo "TRIAL-FAIL $?"
```

### Task 11: Ask CoreDNS Who Wants the Missing Name

```bash
obslab -n kube-system get configmap coredns -o jsonpath='{.data.Corefile}' > "${OBSLAB_DIR:?run the Setup block first}/files/Corefile" || echo "TRIAL-FAIL $?"
awk '{print} /^\.:53 \{/ {print "    log . {\n        class denial\n    }"}' "$OBSLAB_DIR/files/Corefile" > "$OBSLAB_DIR/files/Corefile.log" && head -n 6 "$OBSLAB_DIR/files/Corefile.log"
obslab -n kube-system create configmap coredns --from-file=Corefile="$OBSLAB_DIR/files/Corefile.log" --dry-run=client -o yaml | obslab apply -f - || echo "TRIAL-FAIL $?"
obslab -n kube-system rollout restart deployment/coredns || echo "TRIAL-FAIL $?"
obslab -n kube-system rollout status deployment/coredns --timeout=180s || echo "TRIAL-FAIL $?"
obslab_nxdomain() { obslab -n kube-system logs -l k8s-app=kube-dns --tail=200 | grep -F 'ledgr.ledger.svc.cluster.local. ' | grep NXDOMAIN; }
obslab_wait 120 obslab_nxdomain | tail -n 2 || echo "TRIAL-FAIL $?"
OBSLAB_ASKER=$(obslab_nxdomain | tail -n 1 | sed -E 's/^\[INFO\] ([0-9.]+):.*/\1/') && echo "asker: $OBSLAB_ASKER" || echo "TRIAL-FAIL $?"
obslab get pods -A -o wide | grep -wF "$OBSLAB_ASKER" || echo "TRIAL-FAIL $?"
```

### Task 12: Diagnose a Fault on Your Own

```bash
obslab -n shop apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: payments-in}
spec:
  podSelector: {matchLabels: {app: payments}}
  policyTypes: ["Ingress"]
  ingress:
  - from: [{podSelector: {matchLabels: {app: order}}}]
    ports: [{protocol: TCP, port: 8080}]
EOF
obslab_call shop.ckne.test || echo "TRIAL-FAIL $?"
obslab_call shop.ckne.test || echo "TRIAL-FAIL $?"
obslab_wait 60 obslab_log shop shop-istio '.code >= 500' | tail -n 1 || echo "TRIAL-FAIL $?"
obslab_wait 60 obslab_log shop orders '.flags | contains("UF")' | tail -n 1 || echo "TRIAL-FAIL $?"
obslab_log shop orders '.code >= 500' | tail -n 3 || echo "TRIAL-FAIL $?"
obslab_hubble observe --verdict DROPPED --to-pod shop/payments --last 3 || echo "TRIAL-FAIL $?"
obslab -n shop get networkpolicy payments-in -o jsonpath='allowed from: {.spec.ingress[0].from[0].podSelector.matchLabels}{"\n"}' || echo "TRIAL-FAIL $?"
obslab -n shop patch networkpolicy payments-in --type=json -p '[{"op":"replace","path":"/spec/ingress/0/from/0/podSelector/matchLabels/app","value":"orders"}]' || echo "TRIAL-FAIL $?"
obslab_wait 60 obslab_call shop.ckne.test --fail || echo "TRIAL-FAIL $?"
obslab -n outside exec client -- curl -s --max-time 4 http://payments.shop:8080/ || echo "outsider: curl exit $?" || echo "TRIAL-FAIL $?"
```

### Trial diagnostics

```bash
obslab_trial() {
  free -m; docker stats --no-stream
  obslab get pods -A -o wide
  obslab get --raw "/api/v1/namespaces/monitoring/services/prometheus:9090/proxy/api/v1/label/__name__/values" | jq -r '.data[]' | grep -E 'hubble|conntrack|netstat|bpf_map|drop' 
  obslab_prom 'hubble_dns_responses_total' | head -20
  obslab_prom 'hubble_drop_total' | head -20
  obslab_prom 'hubble_flows_processed_total' | head -20
  obslab_prom 'coredns_dns_responses_total' | head -20
  obslab_prom 'node_netstat_Tcp_RetransSegs'
  obslab_prom 'istio_requests_total' | cut -c1-900 | head -5
  obslab get --raw "/api/v1/namespaces/monitoring/services/jaeger:16686/proxy/api/traces/$OBSLAB_TRACE" | jq -c '.data[0].spans[]' | head -8
  obslab get --raw "/api/v1/namespaces/monitoring/services/jaeger:16686/proxy/api/services"
  obslab -n shop logs deployment/orders -c istio-proxy --tail=4
  obslab_hubble observe --protocol dns --last 6
  obslab_hubble observe --verdict DROPPED --drop-reason-desc UNSUPPORTED_L3_PROTOCOL --last 4
  obslab_hubble observe --verdict DROPPED --drop-reason-desc UNSUPPORTED_L3_PROTOCOL --last 1 -o jsonpb
  obslab_prom 'sum by (destination_app, rcode) (rate(hubble_dns_responses_total[1m]))'
  obslab_prom 'sum by (source_app, reason) (rate(hubble_drop_total{reason="POLICY_DENIED"}[1m])) > 0'
  obslab_hubble observe --from-pod ledger/billing --verdict DROPPED --last 3
  obslab -n kube-system exec "$OBSLAB_AGENT" -c cilium-agent -- cilium-dbg endpoint list | cut -c1-140
  obslab -n shop exec deployment/orders -c app -- cat /etc/resolv.conf
}
obslab_trial || echo "TRIAL-FAIL $?"
```

Record the images:

```bash
obslab get pods -A -o jsonpath='{range .items[*]}{range .status.initContainerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{range .status.containerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{end}' | sort -u || echo "TRIAL-FAIL $?"
```

### Cleanup

Remove only what this exercise created: this run's kind cluster, which also removes every object inside it, and the run's private directory. The function refuses to run unless this session created the cluster and `OBSLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `OBSLAB_DIR`. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's cache, Helm state, saved files, kubeconfig and directory. It never touches another kind cluster, your usual kubeconfig, or your own Helm or `kubectl` caches.

```bash
obslab_cleanup() {
  local clusters daemon recorded extra
  [[ ${OBSLAB_CREATED:-} == true && -n ${OBSLAB_CLUSTER:-} && -d ${OBSLAB_DIR:-} && -n ${OBSLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $OBSLAB_DIR =~ ^/tmp/ckne-obslab\.[[:alnum:]]{8}$ ||
    $OBSLAB_CLUSTER != "ckne-obslab-$(printf %s "${OBSLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$OBSLAB_DIR and $OBSLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$OBSLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$OBSLAB_DOCKER_ID" ]]; then
    echo "The daemon record $OBSLAB_DIR/docker-id is missing or differs from OBSLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run obslab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$OBSLAB_CLUSTER" --kubeconfig "$OBSLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $OBSLAB_DIR until deletion of $OBSLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$OBSLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $OBSLAB_CLUSTER; run obslab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$OBSLAB_DIR/cache" "$OBSLAB_DIR/helm" "$OBSLAB_DIR/files" && rm -f -- "$OBSLAB_DIR/kubeconfig" && if ! extra=$(find "$OBSLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $OBSLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$OBSLAB_DIR/docker-id" && rmdir -- "$OBSLAB_DIR" || { printf '%s\n' "$recorded" > "$OBSLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $OBSLAB_CLUSTER and $OBSLAB_DIR."
  unset OBSLAB_CREATED OBSLAB_CLUSTER OBSLAB_DIR OBSLAB_DOCKER_ID OBSLAB_CP OBSLAB_WORKER OBSLAB_TRACE \
    OBSLAB_OLD_DNS OBSLAB_DNS OBSLAB_ASKER obslab_minor obslab_helm_version obslab_missing obslab_tool obslab_name
  unset -f $(compgen -A function | grep '^obslab')
}
if ! obslab_cleanup; then
  echo "obslab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected: kind prints `Deleting cluster "ckne-obslab-..."`, then the `Removed kind cluster ...` line. There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If Cleanup reports files left in the directory, move those files out, leave `docker-id` in place, and run the Cleanup block again. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports `failed to update kubeconfig`, remove that file and its lock with `rm -f "$OBSLAB_DIR/kubeconfig" "$OBSLAB_DIR/kubeconfig.lock"` and run the Cleanup block again; the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, paste the `OBSLAB_DIR=...`, `OBSLAB_CLUSTER=...` and `OBSLAB_DOCKER_ID=...` lines Setup printed into a new Bash session, in that order (if you no longer have them, `ls -d /tmp/ckne-obslab.*` shows run directories, and each cluster name is `ckne-obslab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `OBSLAB_DOCKER_ID=$(<"$OBSLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; leave any directory without that record alone). If you reconstructed the values, set `OBSLAB_DIR` and `OBSLAB_CLUSTER` before reading the daemon ID. Confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `OBSLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and passes the run's own kubeconfig to `kind delete cluster`, so kind updates that file. **Lesson advice.** Do this only for a run directory and cluster you know this exercise created.

