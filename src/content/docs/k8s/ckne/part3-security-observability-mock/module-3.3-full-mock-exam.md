---
title: "Module 3.3: CKNE Full Mock Exam"
slug: k8s/ckne/part3-security-observability-mock/module-3.3-full-mock-exam
sidebar:
  order: 43
---
Lab trial, not a lesson yet.

## Hands-On Exercise

### Setup

```bash
mock_missing=$(for mock_tool in docker kind kubectl helm curl tar jq openssl sha256sum; do command -v "$mock_tool" >/dev/null || printf '%s ' "$mock_tool"; done)
mock_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
mock_helm_version=$(helm version --template '{{.Version}}' 2>/dev/null)
if [[ -n ${MOCK_DIR:-} ]]; then
  echo "This shell already has a mock exam in $MOCK_DIR. Run the Cleanup block first." >&2; false
elif [[ -n $mock_missing ]]; then
  echo "Missing tools: ${mock_missing}- install them first." >&2; false
elif [[ $(uname -sm) != 'Linux x86_64' || $(docker info --format '{{.OperatingSystem}}' 2>/dev/null) == 'Docker Desktop' ||
  $(docker info --format '{{.SecurityOptions}}' 2>/dev/null) == *rootless* ]]; then
  echo "The mock needs an x86-64 Linux machine with its own Docker Engine, not Docker Desktop or rootless Docker." >&2; false
elif [[ -z $mock_minor || $mock_minor -lt 36 || $mock_minor -gt 38 ]]; then
  echo "kubectl client minor '${mock_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif [[ ! $mock_helm_version =~ ^v3\.(2[2-9]|[3-9][0-9])\. ]]; then
  echo "Helm '${mock_helm_version:-not found}' is not 3.22 or a later 3.x release; install a supported Helm first." >&2; false
elif ! mock_daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $mock_daemon ]]; then
  echo 'Docker reported no daemon ID; Cleanup needs it to refuse another daemon.' >&2; false
else
  MOCK_DIR=$(mktemp -d /tmp/ckne-mock.XXXXXXXX) &&
    mkdir "$MOCK_DIR/files" "$MOCK_DIR/out" &&
    printf 'MOCK_DIR=%s\nMOCK_NAME=ckne-mock-%s\nMOCK_DOCKER_ID=%s\n' "$MOCK_DIR" \
      "$(printf %s "${MOCK_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" "$mock_daemon" > "$MOCK_DIR/env" &&
    cat > "$MOCK_DIR/mock.sh" <<'EOF' &&
# Helpers for the CKNE mock exam. A second terminal can load them with: source /tmp/ckne-mock.XXXXXXXX/mock.sh
MOCK_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd) && source "$MOCK_DIR/env"
[[ ! -f $MOCK_DIR/facts ]] || source "$MOCK_DIR/facts"
MOCK_AGNHOST=registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062
MOCK_NETSHOOT=nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a
mock_kubectl() {  # usage: mock_kubectl <east|west> <kubectl arguments>
  local cluster=$1; shift
  command kubectl --kubeconfig "${MOCK_DIR:?run the Setup blocks first}/$cluster.kubeconfig" --cache-dir "$MOCK_DIR/cache/$cluster" "$@"
}
east() { mock_kubectl east "$@"; }  # kubectl on the cluster east
west() { mock_kubectl west "$@"; }  # kubectl on the cluster west
mock_helm() {  # usage: mock_helm <east|west> <helm arguments>
  local cluster=$1; shift
  HELM_CACHE_HOME="${MOCK_DIR:?run the Setup blocks first}/helm/cache" HELM_CONFIG_HOME="$MOCK_DIR/helm/config" \
    HELM_DATA_HOME="$MOCK_DIR/helm/data" command helm --kubeconfig "$MOCK_DIR/$cluster.kubeconfig" "$@"
}
mock_node() {  # usage: mock_node <east-control-plane|east-worker|west-control-plane> <command>; runs it on that node as root
  local node=$1; shift
  docker exec -i "${MOCK_NAME:?run the Setup blocks first}-$node" "$@"
}
mock_wait() {  # usage: mock_wait <seconds> <what> <command>; repeats the command until it succeeds
  local deadline=$((SECONDS + $1)) what=$2; shift 2
  until "$@" >/dev/null 2>&1; do
    (( SECONDS < deadline )) || { echo "gave up waiting for: $what" >&2; return 1; }
    sleep 2
  done
  echo "ready: $what"
}
mock_fetch() {  # usage: mock_fetch <file name> <sha256> <url>
  curl -fsSL --retry 3 -o "${MOCK_DIR:?run the Setup blocks first}/files/$1" "$3" &&
    echo "$2  $MOCK_DIR/files/$1" | sha256sum -c - || { rm -f -- "$MOCK_DIR/files/$1"; return 1; }
}
mock_all() {  # runs each argument as one command, all at the same time; prints each output; fails if one failed
  local i=0 rc=0 job; local -a pids=() cmds=("$@")
  for job in "${cmds[@]}"; do ( eval "$job" ) > "$MOCK_DIR/out/job-$BASHPID-$((i)).log" 2>&1 & pids+=("$!"); i=$((i + 1)); done
  for i in "${!pids[@]}"; do
    if wait "${pids[i]}"; then echo "ok: ${cmds[i]}"; else rc=1; echo "FAILED: ${cmds[i]}" >&2; fi
    cat "$MOCK_DIR"/out/job-*-"$i".log; rm -f "$MOCK_DIR"/out/job-*-"$i".log
  done
  return "$rc"
}
EOF
    source "$MOCK_DIR/mock.sh" && cat "$MOCK_DIR/env"
fi
```

```bash
mock_cluster() {  # usage: mock_cluster <east|west> <kube-proxy mode> [worker]; one kind cluster without a network plugin
  {
    printf '%s\n' 'kind: Cluster' 'apiVersion: kind.x-k8s.io/v1alpha4' 'networking:' '  disableDefaultCNI: true' "  kubeProxyMode: \"$2\"" 'nodes:' '- role: control-plane'
    [[ -z ${3:-} ]] || echo "- role: $3"
  } > "${MOCK_DIR:?run the first Setup block first}/files/kind-$1.yaml" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$MOCK_NAME-$1" --kubeconfig "$MOCK_DIR/$1.kubeconfig" --config "$MOCK_DIR/files/kind-$1.yaml" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
}
mock_ip() { docker inspect -f '{{(index .NetworkSettings.Networks "kind").IPAddress}}' "${MOCK_NAME:?run the first Setup block first}-$1"; }  # address of a node or container on Docker's kind network
mock_outside() {  # usage: mock_outside <name>; a small web server outside both clusters
  docker run -d --name "${MOCK_NAME:?run the first Setup block first}-$1" --label "ckne-mock=$MOCK_NAME" --network kind "$MOCK_AGNHOST" netexec --http-port=8080
}
mock_cluster east none worker && mock_cluster west iptables && mock_outside archive && mock_outside partner &&
  printf 'MOCK_%s=%s\n' EAST_CP_IP "$(mock_ip east-control-plane)" EAST_WORKER_IP "$(mock_ip east-worker)" WEST_IP "$(mock_ip west-control-plane)" \
    ARCHIVE_IP "$(mock_ip archive)" PARTNER_IP "$(mock_ip partner)" \
    SUBNET "$(docker network inspect kind -f '{{range .IPAM.Config}}{{.Subnet}} {{end}}' | tr ' ' '\n' | grep -m 1 -F .)" > "$MOCK_DIR/facts" &&
  source "$MOCK_DIR/mock.sh" && cat "$MOCK_DIR/facts"
openssl genrsa -traditional -out "${MOCK_DIR:?run the first Setup block first}/files/mesh-ca.key" 2048 2>/dev/null &&
  openssl req -x509 -new -key "$MOCK_DIR/files/mesh-ca.key" -subj '/CN=Cilium CA' -days 30 -out "$MOCK_DIR/files/mesh-ca.crt" &&
  cat > "$MOCK_DIR/files/cilium.yaml" <<EOF
operator: {replicas: 1}
cni: {exclusive: false}
tls:
  ca:
    cert: $(base64 -w 0 < "$MOCK_DIR/files/mesh-ca.crt")
    key: $(base64 -w 0 < "$MOCK_DIR/files/mesh-ca.key")
clustermesh:
  useAPIServer: true
  config:
    enabled: true
    clusters:
      east: {ips: ["${MOCK_EAST_CP_IP:?the clusters are not running}"], port: 32379}
      west: {ips: ["${MOCK_WEST_IP:?the clusters are not running}"], port: 32379}
  apiserver:
    service: {type: NodePort, nodePort: 32379}
EOF
cat > "${MOCK_DIR:?run the first Setup block first}/files/cilium-east.yaml" <<EOF
cluster: {name: east, id: 1}
ipam: {operator: {clusterPoolIPv4PodCIDRList: ["10.10.0.0/16"], clusterPoolIPv4MaskSize: 24}}
kubeProxyReplacement: true
k8sServiceHost: ${MOCK_NAME}-east-control-plane
k8sServicePort: 6443
socketLB: {hostNamespaceOnly: true}
bgpControlPlane: {enabled: true}
prometheus: {enabled: true}
hubble:
  relay: {enabled: true}
  metrics:
    enabled:
    - dns:query;ignoreAAAA;labelsContext=source_namespace,source_app,destination_namespace,destination_app
    - drop:labelsContext=source_namespace,source_app,destination_namespace,destination_app
    - flow:labelsContext=source_namespace,source_app,destination_namespace,destination_app
EOF
cat > "$MOCK_DIR/files/cilium-west.yaml" <<'EOF'
cluster: {name: west, id: 2}
ipam: {operator: {clusterPoolIPv4PodCIDRList: ["10.20.0.0/16"], clusterPoolIPv4MaskSize: 24}}
hubble: {enabled: false}
EOF
mock_cilium() {  # usage: mock_cilium <east|west>
  mock_helm "$1" install cilium cilium --repo https://helm.cilium.io/ --version 1.20.6 --namespace kube-system \
    -f "$MOCK_DIR/files/cilium.yaml" -f "$MOCK_DIR/files/cilium-$1.yaml" >/dev/null &&
    mock_kubectl "$1" -n kube-system rollout status daemonset/cilium --timeout=300s &&
    mock_kubectl "$1" -n kube-system rollout status deployment/clustermesh-apiserver --timeout=300s &&
    mock_kubectl "$1" wait --for=condition=Ready node --all --timeout=300s
}
mock_meshed() { mock_kubectl "$1" -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg status --all-clusters | grep '1/1 remote clusters ready'; }  # usage: mock_meshed <east|west>
mock_all 'mock_cilium east' 'mock_cilium west'
mock_wait 240 'east is connected to west' mock_meshed east && mock_wait 240 'west is connected to east' mock_meshed west
echo "elapsed: $SECONDS s"
```

```bash
{
mock_fetch gateway-api.yaml cf9ea2a1d53aec68bacc6cc47985cdd8143b6fb217ef6e6944693555acb67f54 \
  https://github.com/kubernetes-sigs/gateway-api/releases/download/v1.7.1/standard-install.yaml &&
  mock_fetch inferencepool.yaml f410dfca474608c02903087b47f1ac081706dfb6dfe7f83d00a7cc7e00c4ad0d \
    https://github.com/kubernetes-sigs/gateway-api-inference-extension/releases/download/v1.6.2/v1-manifests.yaml &&
  mock_fetch objectives.yaml ff12ac55b79a8db719be4da2082b02cbf9b35e482cf20c040c9304f766beeaf4 \
    https://raw.githubusercontent.com/llm-d/llm-d-router/v1.1.0/config/crd/bases/llm-d.ai_inferenceobjectives.yaml &&
  mock_fetch rewrites.yaml 62a07fff40e10e919c245d895457a9c15be22947b45f06815552ae8fffaab405 \
    https://raw.githubusercontent.com/llm-d/llm-d-router/v1.1.0/config/crd/bases/llm-d.ai_inferencemodelrewrites.yaml &&
  east apply --server-side -f "$MOCK_DIR/files/gateway-api.yaml" -f "$MOCK_DIR/files/inferencepool.yaml" \
    -f "$MOCK_DIR/files/objectives.yaml" -f "$MOCK_DIR/files/rewrites.yaml" >/dev/null &&
  east wait --for=condition=Established --timeout=60s crd/gateways.gateway.networking.k8s.io crd/inferencepools.inference.networking.k8s.io
cat > "${MOCK_DIR:?run the first Setup block first}/files/istiod.yaml" <<'EOF'
pilot:
  env: {ENABLE_GATEWAY_API_INFERENCE_EXTENSION: "true"}
  resources: {requests: {cpu: 100m, memory: 256Mi}}
meshConfig:
  accessLogFile: /dev/stdout
  enableTracing: true
  defaultConfig: {tracing: {}}
  extensionProviders:
  - name: jaeger
    opentelemetry: {service: jaeger.monitoring.svc.cluster.local, port: 4317}
EOF
cat > "$MOCK_DIR/files/egress.yaml" <<EOF
service: {type: ClusterIP}
autoscaling: {enabled: false}
nodeSelector: {kubernetes.io/hostname: $MOCK_NAME-east-control-plane}
tolerations:
- {key: node-role.kubernetes.io/control-plane, operator: Exists, effect: NoSchedule}
EOF
mock_istio() {
  local repo=https://blob.istio.io/istio-release/charts
  mock_helm east install istio-base base --repo "$repo" --version 1.32.2 -n istio-system --create-namespace --wait --timeout 5m >/dev/null &&
    mock_helm east install istiod istiod --repo "$repo" --version 1.32.2 -n istio-system -f "$MOCK_DIR/files/istiod.yaml" --wait --timeout 5m >/dev/null &&
    mock_helm east install istio-egressgateway gateway --repo "$repo" --version 1.32.2 -n istio-system -f "$MOCK_DIR/files/egress.yaml" --wait --timeout 5m >/dev/null &&
    east -n istio-system get pods
}
mock_certs() {
  mock_helm east install cert-manager cert-manager --repo https://charts.jetstack.io --version v1.22.0 -n cert-manager --create-namespace \
    --set crds.enabled=true --set config.gatewayAPI.enabled=true --wait --timeout 5m >/dev/null &&
    east apply -f - <<'EOF' && east wait --for=condition=Ready clusterissuer/mock-ca --timeout=120s
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata: {name: selfsigned}
spec: {selfSigned: {}}
---
apiVersion: cert-manager.io/v1
kind: Certificate
metadata: {name: mock-ca, namespace: cert-manager}
spec:
  isCA: true
  commonName: ckne-mock-ca
  secretName: mock-ca
  privateKey: {algorithm: ECDSA, size: 256}
  issuerRef: {name: selfsigned, kind: ClusterIssuer}
---
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata: {name: mock-ca}
spec: {ca: {secretName: mock-ca}}
EOF
}
mock_monitoring() {
  east create namespace monitoring && east -n monitoring apply -f - <<'EOF' &&
apiVersion: v1
kind: ServiceAccount
metadata: {name: prometheus}
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata: {name: mock-prometheus}
rules:
- {apiGroups: [""], resources: ["pods"], verbs: ["get", "list", "watch"]}
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRoleBinding
metadata: {name: mock-prometheus}
roleRef: {apiGroup: rbac.authorization.k8s.io, kind: ClusterRole, name: mock-prometheus}
subjects:
- {kind: ServiceAccount, name: prometheus, namespace: monitoring}
---
apiVersion: v1
kind: ConfigMap
metadata: {name: prometheus}
data:
  prometheus.yml: |
    global: {scrape_interval: 5s, scrape_timeout: 4s}
    scrape_configs:
    - job_name: hubble
      kubernetes_sd_configs: [{role: pod, namespaces: {names: [kube-system]}}]
      relabel_configs:
      - {source_labels: [__meta_kubernetes_pod_container_port_name], regex: hubble-metrics, action: keep}
    - job_name: coredns
      kubernetes_sd_configs: [{role: pod, namespaces: {names: [kube-system]}}]
      relabel_configs:
      - {source_labels: [__meta_kubernetes_pod_label_k8s_app, __meta_kubernetes_pod_container_port_name], regex: kube-dns;metrics, action: keep}
---
apiVersion: apps/v1
kind: Deployment
metadata: {name: prometheus}
spec:
  selector: {matchLabels: {app: prometheus}}
  template:
    metadata: {labels: {app: prometheus}}
    spec:
      serviceAccountName: prometheus
      containers:
      - name: prometheus
        image: prom/prometheus:v3.17.0@sha256:a6f2ddb4d32d78318cb4b13444db5bc15121785be19b74599ae1067a9a20761c
        args: ["--config.file=/etc/prometheus/prometheus.yml", "--storage.tsdb.path=/prometheus", "--storage.tsdb.retention.time=6h"]
        ports: [{containerPort: 9090}]
        readinessProbe: {httpGet: {path: /-/ready, port: 9090}}
        volumeMounts: [{name: config, mountPath: /etc/prometheus}, {name: data, mountPath: /prometheus}]
      volumes: [{name: config, configMap: {name: prometheus}}, {name: data, emptyDir: {}}]
---
apiVersion: v1
kind: Service
metadata: {name: prometheus}
spec: {selector: {app: prometheus}, ports: [{name: http, port: 9090}]}
---
apiVersion: apps/v1
kind: Deployment
metadata: {name: jaeger}
spec:
  selector: {matchLabels: {app: jaeger}}
  template:
    metadata: {labels: {app: jaeger}}
    spec:
      containers:
      - name: jaeger
        image: jaegertracing/jaeger:2.23.0@sha256:3823829974ccfc2485d2e48b165579091f32295022ae80ca49704e2f4834116e
        ports: [{containerPort: 16686}, {containerPort: 4317}]
        readinessProbe: {tcpSocket: {port: 16686}}
---
apiVersion: v1
kind: Service
metadata: {name: jaeger}
spec: {selector: {app: jaeger}, ports: [{name: http-query, port: 16686}, {name: grpc-otlp, port: 4317}]}
EOF
    east -n monitoring rollout status deployment/prometheus --timeout=300s && east -n monitoring rollout status deployment/jaeger --timeout=300s
}
mock_all mock_istio mock_certs mock_monitoring
echo "elapsed: $SECONDS s"
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

```bash
mock_web() {  # usage: mock_web <name> <app label> <replicas> [netexec argument]; prints a Deployment of the test web server on port 8080
  local more=
  [[ -z ${4:-} ]] || more=", \"$4\""
  cat <<EOF
---
apiVersion: apps/v1
kind: Deployment
metadata: {name: $1}
spec:
  replicas: $3
  selector: {matchLabels: {app: $2, set: $1}}
  template:
    metadata: {labels: {app: $2, set: $1}}
    spec:
      terminationGracePeriodSeconds: 5
      containers:
      - name: web
        image: $MOCK_AGNHOST
        args: ["netexec", "--http-port=8080"$more]
        ports: [{name: web, containerPort: 8080}]
EOF
}
mock_client() {  # usage: mock_client <name> [node]; prints a client Pod with curl and dig, labelled app=<name>
  cat <<EOF
---
apiVersion: v1
kind: Pod
metadata: {name: $1, labels: {app: $1}}
spec:
  terminationGracePeriodSeconds: 0
${2:+  nodeName: $2}
  containers:
  - {name: client, image: "$MOCK_NETSHOOT", command: ["sleep", "infinity"]}
EOF
}
mock_service() {  # usage: mock_service <name> <app label> <port>; prints a Service in front of port 8080
  printf '%s\n' '---' 'apiVersion: v1' 'kind: Service' "metadata: {name: $1}" "spec: {selector: {app: $2}, ports: [{name: http, port: $3, targetPort: 8080}]}"
}
mock_west_tasks() {  # Tasks 1, 4 and 5, and the remote half of Task 10
  local ns coredns
  for ns in intake billing corp data inventory; do west create namespace "$ns" || return; done
  coredns=$(west -n kube-system get deployment coredns -o jsonpath='{.spec.template.spec.containers[0].image}') &&
    { mock_web invoices invoices 2; mock_client caller
      printf '%s\n' '---' 'apiVersion: v1' 'kind: Service' 'metadata: {name: invoices}' 'spec: {selector: {app: invoice}, ports: [{name: http, port: 80, targetPort: 80}]}'
    } | west -n billing apply -f - &&
    { mock_web postgres postgres 1; mock_service postgres postgres 5432; } | west -n data apply -f - &&
    { mock_web stock stock 1; mock_service stock stock 8080; mock_web prices-west prices 1; mock_service prices prices 8080; } | west -n inventory apply -f - &&
    west -n corp apply -f - <<EOF || return
apiVersion: v1
kind: ConfigMap
metadata: {name: corp-dns}
data:
  Corefile: |
    corp.internal:53 {
        errors
        hosts {
            10.99.0.42 wiki.corp.internal
        }
    }
---
apiVersion: v1
kind: Pod
metadata: {name: corp-dns, labels: {app: corp-dns}}
spec:
  containers:
  - name: coredns
    image: $coredns
    args: ["-conf", "/etc/coredns/Corefile"]
    volumeMounts: [{name: config, mountPath: /etc/coredns}]
  volumes: [{name: config, configMap: {name: corp-dns}}]
---
apiVersion: v1
kind: Service
metadata: {name: corp-dns}
spec: {selector: {app: corp-dns}, ports: [{name: dns, port: 53, protocol: UDP}, {name: dns-tcp, port: 53, protocol: TCP}]}
EOF
  for ns in billing corp data inventory; do west -n "$ns" wait --for=condition=Ready pod --all --timeout=300s || return; done
  # The fault of Task 1 goes in last: Pods that already run keep their network.
  mock_node west-control-plane sh -c 'cat > /etc/cni/net.d/00-old-bridge.conflist' <<'EOF' &&
{"cniVersion": "1.0.0", "name": "old-bridge", "plugins": [{"type": "old-bridge", "bridge": "cni0", "ipam": {"type": "host-local", "subnet": "10.77.0.0/24"}}]}
EOF
    sleep 10 && mock_web label-printer label-printer 1 | west -n intake apply -f -
}
mock_east_core() {  # Tasks 2, 3, 6 and 7
  local worker=$MOCK_NAME-east-worker ns
  for ns in camera uplink web edge storefront catalog; do east create namespace "$ns" || return; done
  east -n camera apply -f - <<EOF &&
apiVersion: k8s.cni.cncf.io/v1
kind: NetworkAttachmentDefinition
metadata: {name: storage-net}
spec:
  config: |
    {"cniVersion": "0.3.1", "type": "macvlan", "master": "eth0", "mode": "bridge",
     "ipam": {"type": "host-local", "ranges": [[{"subnet": "192.168.77.0/24", "rangeStart": "192.168.77.10", "rangeEnd": "192.168.77.11"}]]}}
---
apiVersion: apps/v1
kind: Deployment
metadata: {name: recorder}
spec:
  replicas: 3
  selector: {matchLabels: {app: recorder}}
  template:
    metadata: {labels: {app: recorder}, annotations: {k8s.v1.cni.cncf.io/networks: storage-net}}
    spec:
      terminationGracePeriodSeconds: 0
      nodeSelector: {kubernetes.io/hostname: $worker}
      containers:
      - {name: web, image: "$MOCK_AGNHOST", args: ["netexec", "--http-port=8080"]}
EOF
    east -n uplink apply -f - <<EOF &&
apiVersion: apps/v1
kind: Deployment
metadata: {name: collector}
spec:
  selector: {matchLabels: {app: collector}}
  template:
    metadata: {labels: {app: collector}}
    spec:
      dnsPolicy: Default
      terminationGracePeriodSeconds: 0
      nodeSelector: {kubernetes.io/hostname: $worker}
      containers:
      - {name: client, image: "$MOCK_NETSHOOT", command: ["sleep", "infinity"]}
---
apiVersion: v1
kind: Service
metadata: {name: archive}
spec: {ports: [{name: http, port: 8080}]}
---
apiVersion: discovery.k8s.io/v1
kind: EndpointSlice
metadata: {name: archive-1, labels: {kubernetes.io/service-name: archive}}
addressType: IPv4
ports: [{name: http, port: 8080, protocol: TCP}]
endpoints: [{addresses: ["$MOCK_ARCHIVE_IP"], conditions: {ready: true}}]
EOF
    mock_node east-worker ip route add blackhole "$MOCK_ARCHIVE_IP/32" &&
    { mock_web checkout-stable checkout 1; mock_web checkout-next checkout 1 '--http-override=/echo?code=503&msg=warming-up'; mock_service checkout checkout 8080; mock_client shopper; } | east -n web apply -f - &&
    { mock_web api api 1; mock_service api api 8080; } | east -n catalog apply -f - &&
    { mock_web site site 1; mock_service site site 8080; mock_client visitor; } | east -n storefront apply -f - &&
    east -n edge apply -f - <<'EOF' &&
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata: {name: public, annotations: {networking.istio.io/service-type: ClusterIP}}
spec:
  gatewayClassName: istio
  listeners:
  - name: http
    port: 80
    protocol: HTTP
    hostname: "*.mock.example"
    allowedRoutes: {namespaces: {from: Selector, selector: {matchLabels: {edge-access: public}}}}
EOF
    east -n web wait --for=condition=Ready pod --all --timeout=300s && east -n storefront wait --for=condition=Ready pod --all --timeout=300s &&
    east -n uplink rollout status deployment/collector --timeout=300s && east -n edge wait --for=condition=Programmed gateway/public --timeout=300s
}
mock_multus() {  # Multus and the macvlan plugin on east, for Task 2
  local node
  mock_fetch cni-plugins.tgz ce8603d6a1bd448efba5bd6dc44f38dce349f821aa57e1bb354b52628ebf1853 \
    https://github.com/containernetworking/plugins/releases/download/v1.10.0/cni-plugins-linux-amd64-v1.10.0.tgz &&
    mock_fetch multus.yaml 801f63ecb8891a24a48116570b843dfdae6472478cf943f57bb620c2f8399a43 \
      https://raw.githubusercontent.com/k8snetworkplumbingwg/multus-cni/v4.3.2/deployments/multus-daemonset.yml || return
  for node in east-control-plane east-worker; do mock_node "$node" tar -xzf - -C /opt/cni/bin ./macvlan < "$MOCK_DIR/files/cni-plugins.tgz" || return; done
  sed -i -e 's#multus-cni:snapshot#multus-cni:v4.3.2@sha256:82310e48db2eddf8c2329c1199d5693dc54532c773081a319bf19290a4ce6f73#' \
    -e '/limits:/,/memory:/s/"50Mi"/"200Mi"/' "$MOCK_DIR/files/multus.yaml" &&
    east -n kube-system apply -f "$MOCK_DIR/files/multus.yaml" >/dev/null &&
    east -n kube-system rollout status daemonset/kube-multus-ds --timeout=300s &&
    mock_wait 300 'Multus has configured the worker' mock_node east-worker test -s /etc/cni/net.d/00-multus.conflist
}
mock_router() {  # an FRR router outside the cluster, and Cilium's BGP objects, for Task 9
  local image=quay.io/frrouting/frr:10.7.1@sha256:e995beaa50fdc9edb35eadcfefa29b7f062cc06f2b812613789b68fa541554d2 dir=$MOCK_DIR/files/frr
  mkdir -p "$dir" && docker run --rm --entrypoint cat "$image" /etc/frr/daemons | sed 's/^bgpd=no$/bgpd=yes/' > "$dir/daemons" &&
    printf '%s\n' 'frr defaults traditional' 'hostname edge-router' 'log stdout' 'router bgp 65000' ' no bgp ebgp-requires-policy' ' neighbor CILIUM peer-group' \
      ' neighbor CILIUM remote-as 65001' " bgp listen range $MOCK_SUBNET peer-group CILIUM" ' address-family ipv4 unicast' '  maximum-paths 8' ' exit-address-family' > "$dir/frr.conf" &&
    echo 'service integrated-vtysh-config' > "$dir/vtysh.conf" && chmod 0644 "$dir"/* &&
    docker run -d --name "$MOCK_NAME-router" --label "ckne-mock=$MOCK_NAME" --network kind --cap-add NET_ADMIN --cap-add NET_RAW --cap-add SYS_ADMIN \
      -v "$dir/daemons:/etc/frr/daemons:ro" -v "$dir/frr.conf:/etc/frr/frr.conf:ro" -v "$dir/vtysh.conf:/etc/frr/vtysh.conf:ro" "$image" &&
    echo "MOCK_ROUTER_IP=$(mock_ip router)" >> "$MOCK_DIR/facts" && source "$MOCK_DIR/facts" &&
    east create namespace ingest && east apply -f - <<EOF &&
apiVersion: cilium.io/v2
kind: CiliumBGPClusterConfig
metadata: {name: edge}
spec:
  bgpInstances:
  - name: as65001
    localASN: 65001
    peers: [{name: edge-router, peerASN: 65000, peerAddress: $MOCK_ROUTER_IP, peerConfigRef: {name: edge-router}}]
---
apiVersion: cilium.io/v2
kind: CiliumBGPPeerConfig
metadata: {name: edge-router}
spec: {families: [{afi: ipv4, safi: unicast, advertisements: {matchLabels: {advertise: edge}}}]}
---
apiVersion: cilium.io/v2
kind: CiliumBGPAdvertisement
metadata: {name: edge-services, labels: {advertise: edge}}
spec:
  advertisements:
  - {advertisementType: Service, service: {addresses: [LoadBalancerIP]}, selector: {matchLabels: {expose: bgp}}}
---
apiVersion: cilium.io/v2
kind: CiliumLoadBalancerIPPool
metadata: {name: edge-pool}
spec: {blocks: [{start: 10.250.0.10, stop: 10.250.0.20}]}
EOF
    { mock_web telemetry telemetry 1 | sed "s#^      terminationGracePeriodSeconds: 5#&\n      nodeName: $MOCK_NAME-east-worker#"
      printf '%s\n' '---' 'apiVersion: v1' 'kind: Service' 'metadata: {name: telemetry}' 'spec: {type: LoadBalancer, selector: {app: telemetry}, ports: [{name: http, port: 80, targetPort: 8080}]}'
    } | east -n ingest apply -f - && east -n ingest rollout status deployment/telemetry --timeout=300s
}
mock_llm() {  # two simulated model servers and an Endpoint Picker, for Task 8
  east create namespace llm && { mock_service sim-plain sim 8000 | sed 's/targetPort: 8080/targetPort: 8000/'; mock_client asker; } | east -n llm apply -f - &&
    east -n llm apply -f - <<'EOF' &&
apiVersion: v1
kind: Service
metadata: {name: sim}
spec: {clusterIP: None, selector: {app: sim}, ports: [{name: http, port: 8000}]}
---
apiVersion: apps/v1
kind: StatefulSet
metadata: {name: sim}
spec:
  serviceName: sim
  replicas: 2
  podManagementPolicy: Parallel
  selector: {matchLabels: {app: sim}}
  template:
    metadata: {labels: {app: sim}}
    spec:
      containers:
      - name: sim
        image: ghcr.io/llm-d/llm-d-inference-sim:v1.1.0@sha256:d7d53cae99338eee030d79dd511ad1874916e0700d14b9860c39c7dfe7c7f617
        args: ["--model", "mock/tiny-chat", "--port", "8000", "--mode", "echo"]
        env:
        - {name: POD_NAME, valueFrom: {fieldRef: {fieldPath: metadata.name}}}
        - {name: POD_NAMESPACE, valueFrom: {fieldRef: {fieldPath: metadata.namespace}}}
        ports: [{name: http, containerPort: 8000}]
---
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata: {name: inference, annotations: {networking.istio.io/service-type: ClusterIP}}
spec: {gatewayClassName: istio, listeners: [{name: http, port: 80, protocol: HTTP}]}
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: {name: chat}
spec:
  parentRefs: [{name: inference}]
  rules:
  - matches: [{path: {type: PathPrefix, value: /v1/}}]
    backendRefs: [{name: sim-plain, port: 8000}]
    timeouts: {request: 2s}
EOF
    mock_helm east install sim-pool oci://ghcr.io/llm-d/charts/llm-d-router-gateway --version v1.1.0 -n llm --set router.modelServers.matchLabels.app=sim \
      --set provider.name=istio --set router.epp.image.tag=v1.1.0 \
      --set router.epp.image.digest=sha256:66cac0fba6de24a582e3cc8b1bd5d4b803da8dbfcb78aec08fb1192faff60940 --set router.epp.image.pullPolicy=IfNotPresent \
      --set router.epp.resources.requests.cpu=100m --set router.epp.resources.requests.memory=256Mi --wait --timeout 5m >/dev/null &&
    east -n llm rollout status statefulset/sim --timeout=300s && east -n llm wait --for=condition=Ready pod/asker --timeout=300s &&
    east -n llm wait --for=condition=Programmed gateway/inference --timeout=300s && mock_wait 60 'sim-0 reports heavy load' mock_load sim-0 40 5 0.95
}
mock_load() {  # usage: mock_load <pod> <waiting> <running> <KV-cache use>; tells one simulator which load to report
  east -n llm exec asker -- curl -fsS -o /dev/null --max-time 5 -H 'Content-Type: application/json' "http://$1.sim:8000/admin/config" \
    -d "{\"fake-metrics\":{\"waiting-requests\":$2,\"running-requests\":$3,\"kv-cache-usage\":$4}}"
}
mock_edges() {  # the outbound half of Task 9, and the local half of Task 10
  local ns
  for ns in outbound inventory; do east create namespace "$ns" || return; done
  east label namespace outbound istio-injection=enabled && mock_client courier "$MOCK_NAME-east-worker" | east -n outbound apply -f - &&
    { mock_web prices-east prices 1; mock_service prices prices 8080; mock_service stock stock 8080; mock_client buyer; } | east -n inventory apply -f - &&
    east apply -f - <<EOF && east -n outbound wait --for=condition=Ready pod --all --timeout=300s && east -n inventory wait --for=condition=Ready pod --all --timeout=300s
apiVersion: networking.istio.io/v1
kind: Sidecar
metadata: {name: default, namespace: outbound}
spec: {outboundTrafficPolicy: {mode: REGISTRY_ONLY}}
---
apiVersion: networking.istio.io/v1
kind: ServiceEntry
metadata: {name: partner, namespace: outbound}
spec:
  hosts: [partner.example]
  location: MESH_EXTERNAL
  resolution: STATIC
  ports: [{number: 8080, name: http, protocol: HTTP}]
  endpoints: [{address: $MOCK_PARTNER_IP}]
---
apiVersion: networking.istio.io/v1
kind: Gateway
metadata: {name: partner-egress, namespace: istio-system}
spec:
  selector: {istio: egressgateway}
  servers: [{port: {number: 80, name: http, protocol: HTTP}, hosts: [partner.example]}]
---
apiVersion: networking.istio.io/v1
kind: DestinationRule
metadata: {name: egress-gateway, namespace: outbound}
spec: {host: istio-egressgateway.istio-system.svc.cluster.local, subsets: [{name: partner}]}
EOF
}
mock_identity() {  # usage: mock_identity <name> <client|server>; prints a ServiceAccount and a Pod that runs as it
  printf '%s\n' '---' 'apiVersion: v1' 'kind: ServiceAccount' "metadata: {name: $1}"
  if [[ $2 == client ]]; then mock_client "$1"; else
    printf '%s\n' '---' 'apiVersion: v1' 'kind: Pod' "metadata: {name: $1, labels: {app: $1}}" 'spec:' '  containers:' \
      "  - {name: web, image: \"$MOCK_AGNHOST\", args: [\"netexec\", \"--http-port=8080\"]}"
    mock_service "$1" "$1" 8080
  fi | sed "s/^spec:$/spec:\n  serviceAccountName: $1/"
}
mock_security() {  # Tasks 11 to 14
  local ns
  for ns in payments vault legacy ledger portal certs; do east create namespace "$ns" || return; done
  east label namespace vault ledger istio-injection=enabled &&
    { mock_identity balance server; mock_identity db server; mock_client frontend; mock_client other; } | east -n payments apply -f - &&
    { mock_identity vault server; mock_identity teller client; } | east -n vault apply -f - &&
    mock_client outsider | east -n legacy apply -f - &&
    { mock_identity ledger server; mock_identity accounting client; mock_identity reporting client; } | east -n ledger apply -f - &&
    east -n ledger apply -f - <<'EOF' &&
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata: {name: ledger-readers}
spec:
  selector: {matchLabels: {app: ledger}}
  action: ALLOW
  rules:
  - from: [{source: {principals: ["cluster.local/ns/ledger/sa/acounting"]}}]
EOF
    east -n cert-manager get secret mock-ca -o jsonpath='{.data.ca\.crt}' | base64 -d > "$MOCK_DIR/files/mock-ca.crt" &&
    east -n portal create configmap mock-ca --from-file=ca.crt="$MOCK_DIR/files/mock-ca.crt" &&
    { mock_web site site 1; mock_service site site 8080; } | east -n portal apply -f - &&
    east -n portal apply -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata: {name: browser}
spec:
  terminationGracePeriodSeconds: 0
  containers:
  - {name: client, image: "$MOCK_NETSHOOT", command: ["sleep", "infinity"], volumeMounts: [{name: ca, mountPath: /mock-ca}]}
  volumes: [{name: ca, configMap: {name: mock-ca}}]
---
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata: {name: portal, annotations: {networking.istio.io/service-type: ClusterIP}}
spec:
  gatewayClassName: istio
  listeners:
  - name: https
    hostname: portal.mock.example
    port: 443
    protocol: HTTPS
    tls: {mode: Terminate, certificateRefs: [{name: portal-tls, namespace: certs}]}
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: {name: portal}
spec:
  parentRefs: [{name: portal}]
  hostnames: [portal.mock.example]
  rules: [{backendRefs: [{name: site, port: 8080}]}]
EOF
    for ns in payments vault legacy ledger portal; do east -n "$ns" wait --for=condition=Ready pod --all --timeout=300s || return; done
}
mock_depot() {  # Task 15: one warehouse, three callers, one policy and one caller with a wrong name
  local caller url
  east create namespace depot && {
    mock_web warehouse warehouse 1; mock_service warehouse warehouse 8080
    for caller in scanner=http://warehouse.depot:8080/hostname forklift=http://warehouse.depot:8080/hostname planner=http://warehose.depot.svc.cluster.local:8080/hostname; do
      url=${caller#*=}; caller=${caller%%=*}
      cat <<EOF
---
apiVersion: apps/v1
kind: Deployment
metadata: {name: $caller}
spec:
  selector: {matchLabels: {app: $caller}}
  template:
    metadata: {labels: {app: $caller}}
    spec:
      terminationGracePeriodSeconds: 0
      containers:
      - {name: caller, image: "$MOCK_NETSHOOT", command: ["bash", "-c", "while true; do curl -s -o /dev/null --max-time 2 '$url'; sleep 1; done"]}
EOF
    done
    cat <<'EOF'
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: warehouse-in}
spec:
  podSelector: {matchLabels: {app: warehouse}}
  policyTypes: [Ingress]
  ingress: [{from: [{podSelector: {matchLabels: {app: scanner}}}], ports: [{protocol: TCP, port: 8080}]}]
EOF
  } | east -n depot apply -f - && east -n depot wait --for=condition=Available deployment --all --timeout=300s
}
mock_shop() {  # Task 16: web calls cart and then pricing or stock; one of the services is slow
  local name
  cat > "$MOCK_DIR/files/app.py" <<'EOF'
import os, time, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

NAME, NEXT, DELAY = os.environ["NAME"], os.environ.get("NEXT", "").split(), float(open("/tuning/" + os.environ["NAME"]).read())

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        body = NAME
        if self.path != "/healthz":
            time.sleep(DELAY)
            headers = {h: self.headers[h] for h in ("traceparent", "tracestate", "x-request-id") if self.headers[h]}
            for url in NEXT:
                body += " > " + urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30).read().decode()
        self.send_response(200)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body.encode())

    def log_message(self, *args):
        pass

ThreadingHTTPServer(("", 8080), Handler).serve_forever()
EOF
  east create namespace shop && east label namespace shop istio-injection=enabled &&
    east -n shop create configmap app --from-file="$MOCK_DIR/files/app.py" &&
    east -n shop create secret generic tuning --from-literal=web=0.01 --from-literal=cart=0.02 --from-literal=stock=0.03 --from-literal=pricing=0.8 && {
      mock_client tester
      for name in 'web http://cart.shop:8080/' 'cart http://stock.shop:8080/ http://pricing.shop:8080/' 'stock' 'pricing'; do
        mock_service "${name%% *}" "${name%% *}" 8080
        cat <<EOF
---
apiVersion: apps/v1
kind: Deployment
metadata: {name: ${name%% *}}
spec:
  selector: {matchLabels: {app: ${name%% *}}}
  template:
    metadata: {labels: {app: ${name%% *}}}
    spec:
      terminationGracePeriodSeconds: 1
      containers:
      - name: app
        image: python:3.14.9-slim@sha256:35caba83af2fe6da9a5d922f9b0156f21d1246a48278c58a08bd253303ba42e8
        command: ["python", "/app/app.py"]
        env: [{name: NAME, value: "${name%% *}"}, {name: NEXT, value: "$([[ $name != *' '* ]] || echo "${name#* }")"}]
        readinessProbe: {httpGet: {path: /healthz, port: 8080}, periodSeconds: 2}
        volumeMounts: [{name: app, mountPath: /app}, {name: tuning, mountPath: /tuning}]
      volumes: [{name: app, configMap: {name: app}}, {name: tuning, secret: {secretName: tuning}}]
EOF
      done
    } | east -n shop apply -f - && east -n shop wait --for=condition=Available deployment --all --timeout=300s && east -n shop wait --for=condition=Ready pod/tester --timeout=300s
}
```

```bash
{
mock_all 'mock_multus && mock_east_core' mock_west_tasks 'mock_router && mock_edges' mock_llm mock_security mock_depot mock_shop
east get pods -A --field-selector status.phase!=Running,status.phase!=Succeeded; west get pods -A --field-selector status.phase!=Running,status.phase!=Succeeded
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

```bash
cat > "${MOCK_DIR:?run the Setup blocks first}/check.sh" <<'EOF'
# The checker of the CKNE mock exam. It reads both clusters and sends test requests; it changes nothing.
MOCK_PARTS='1a:5 2a:3 2b:2 3a:5 4a:3 4b:3 5a:3 5b:3 6a:4 6b:2 7a:3 7b:4 8a:4 8b:2 9a:4 9b:4 10a:3 10b:3 11a:4 11b:2 12a:4 12b:3 13a:6 14a:6 15a:4 15b:3 16a:4 16b:4'
no() { echo "$*"; return 1; }  # the reason why a part is not done
mock_get() {  # usage: mock_get <cluster> <namespace> <client> <url> [curl options]; prints "<status> <body>", 000 when nothing answered
  local cluster=$1 ns=$2 client=$3 url=$4 out; shift 4
  out=$(mock_kubectl "$cluster" -n "$ns" exec "$client" -- curl -s --max-time 4 -w '\n%{http_code}' "$@" "$url" 2>/dev/null)
  if [[ -n $out ]]; then printf '%s %s\n' "${out##*$'\n'}" "${out%$'\n'*}"; else echo 'no answer from the client Pod'; fi
}
mock_times() {  # usage: mock_times <count> <pattern> <mock_get arguments>; every answer must match the pattern
  local count=$1 want=$2 i got; shift 2
  for ((i = 0; i < count; i++)); do got=$(mock_get "$@"); [[ $got == $want ]] || no "$3 asked $4 and got '${got:0:80}'" || return; done
}
mock_field() { mock_kubectl "$1" -n "$2" get "$3" -o jsonpath="$4" 2>/dev/null; }  # usage: mock_field <cluster> <namespace> <object> <JSONPath>
mock_gateway() { mock_field east "$1" "service/$2-istio" '{.spec.clusterIP}'; }  # usage: mock_gateway <namespace> <gateway>
part_1a() {
  [[ $(mock_field west intake deployment/label-printer '{.status.readyReplicas}') == 1 ]] || no 'label-printer has no ready Pod' || return
  [[ $(mock_field west intake pods '{.items[*].status.podIP}') == *10.20.* && $(west -n intake get ciliumendpoints -o name 2>/dev/null) ]] || no 'its Pod has no address from Cilium'
}
part_2a() {
  local ips
  [[ $(mock_field east camera deployment/recorder '{.status.readyReplicas}') == 3 ]] || no 'fewer than 3 ready recorder Pods' || return
  ips=$(east -n camera get pods -l app=recorder -o json | jq -r '.items[].metadata.annotations["k8s.v1.cni.cncf.io/network-status"] // "[]" | fromjson[] | select(.interface == "net1") | .ips[]' | sort -u)
  [[ $(grep -c '^192\.168\.77\.' <<<"$ips") -ge 3 ]] || no 'the Pods do not have three different net1 addresses in 192.168.77.0/24'
}
part_2b() {
  local range; range=$(mock_field east default "ciliumnode/$MOCK_NAME-east-worker" '{.spec.ipam.podCIDRs[0]}')
  [[ -n $range && $(mock_field east camera configmap/ipam-report '{.data.east-worker}') == "$range" ]] || no 'ConfigMap ipam-report does not hold the range the worker allocates from'
}
part_3a() {
  [[ $(mock_field east uplink deployment/collector '{.spec.template.spec.hostNetwork}{.spec.template.spec.nodeSelector.kubernetes\.io/hostname}') == "$MOCK_NAME-east-worker" ]] || no 'collector no longer runs on the worker with a Pod address' || return
  mock_times 3 '200 *' east uplink deploy/collector http://archive.uplink:8080/hostname
}
part_4a() {
  mock_times 5 '200 invoices-*' west billing caller http://invoices.billing/hostname || return
  [[ $(mock_field west billing service/invoices '{.spec.sessionAffinity} {.spec.sessionAffinityConfig.clientIP.timeoutSeconds}') == 'ClientIP 600' ]] || no 'the Service does not keep a client on one Pod for 600 seconds' || return
  [[ $(west -n billing get endpointslices -l kubernetes.io/service-name=invoices -o json | jq '[.items[].endpoints[]? | select(.conditions.ready)] | length') == 2 ]] || no 'the Service does not have both Pods as endpoints'
}
part_4b() { [[ $(mock_node west-control-plane curl -s --max-time 4 http://127.0.0.1:10249/proxyMode) == nftables ]] || no 'kube-proxy does not run in nftables mode'; }
mock_dns() {  # usage: mock_dns <name> <address>; asks every CoreDNS Pod of west
  local ip got ips
  ips=$(west -n kube-system get pods -l k8s-app=kube-dns --field-selector status.phase=Running -o jsonpath='{.items[*].status.podIP}' 2>/dev/null)
  [[ -n $ips ]] || no 'west has no running CoreDNS Pod' || return
  for ip in $ips; do
    got=$(west -n billing exec caller -- dig +short +time=2 +tries=1 "@$ip" "$1" 2>/dev/null | tail -n 1)
    [[ -n $2 && $got == "$2" ]] || no "CoreDNS at $ip answers '${got:0:60}' for $1" || return
  done
}
part_5a() { mock_dns wiki.corp.internal 10.99.0.42 && mock_dns kubernetes.default.svc.cluster.local "$(mock_field west default service/kubernetes '{.spec.clusterIP}')"; }
part_5b() { mock_dns db.legacy.example "$(mock_field west data service/postgres '{.spec.clusterIP}')"; }
part_6a() {
  [[ $(mock_field east web deployment/checkout-next '{.spec.replicas} {.spec.template.metadata.labels.app}') == '1 checkout' ]] || no 'checkout-next was scaled or relabelled' || return
  [[ $(east -n web get endpointslices -l kubernetes.io/service-name=checkout -o json | jq -c '[.items[].endpoints[]? | select(.conditions.terminating != true) | .conditions.ready] | sort') == '[false,true]' ]] || no 'the Service does not have one ready and one unready endpoint' || return
  mock_times 10 '200 checkout-stable-*' east web shopper http://checkout.web:8080/hostname
}
part_6b() {
  east -n web get deployment checkout-stable -o json | jq -e '.spec.template.spec as $p | $p.containers[0].lifecycle.preStop as $h
    | (($h.sleep.seconds // ([$h.exec.command[]? | scan("[0-9]+") | tonumber] | max) // 0) >= 10) and $p.terminationGracePeriodSeconds > ($h.sleep.seconds // 10)' >/dev/null || no 'checkout-stable has no preStop delay of 10 seconds or more inside its grace period' || return
  [[ $(mock_field east web deployment/checkout-stable '{.status.updatedReplicas}{.status.readyReplicas}') == 11 ]] || no 'checkout-stable has not finished rolling out'
}
part_7a() { mock_times 5 '200 site-*' east storefront visitor "http://$(mock_gateway edge public)/hostname" -H 'Host: shop.mock.example'; }
part_7b() { mock_times 5 '200 api-*' east storefront visitor "http://$(mock_gateway edge public)/api/hostname" -H 'Host: shop.mock.example'; }
part_8a() {
  local i pod
  [[ $(east -n llm get inferencepool sim-pool -o json | jq '[.status.parents[]?.conditions[]? | select(.type == "ResolvedRefs" and .status == "True")] | length') -ge 1 ]] || no 'no Gateway uses the InferencePool sim-pool' || return
  for i in {1..12}; do
    pod=$(east -n llm exec asker -- curl -s -o /dev/null --max-time 8 -w '%{http_code} %header{x-inference-pod}' -H 'Content-Type: application/json' "http://$(mock_gateway llm inference)/v1/chat/completions" \
      -d "{\"model\":\"mock/tiny-chat\",\"max_tokens\":4,\"messages\":[{\"role\":\"user\",\"content\":\"$RANDOM $RANDOM $i\"}]}" 2>/dev/null)
    [[ $pod == '200 sim-1' ]] || no "request $i of 12 got '$pod', not the idle Pod" || return
  done
}
part_8b() { east -n llm get httproute chat -o json | jq -e '.spec.rules[0].timeouts.request // "" | . == "0s" or (capture("^(?<n>[0-9]+)(?<u>[sm])$") | (.n | tonumber) * (if .u == "m" then 60 else 1 end) >= 120)' >/dev/null 2>&1 || no 'the route still ends a request before 120 seconds'; }
mock_outside_get() { docker run --rm --network "container:$MOCK_NAME-router" --entrypoint curl "$MOCK_AGNHOST" -s --max-time 4 "$1" 2>/dev/null; }  # a client behind the router
part_9a() {
  local ip hops seen
  ip=$(mock_field east ingest service/telemetry '{.status.loadBalancer.ingress[0].ip}')
  hops=$(docker exec "$MOCK_NAME-router" ip route show "${ip:-none}" 2>/dev/null | grep -o 'via [0-9.]*' | sort | tr '\n' ' ')
  [[ $hops == "via $MOCK_EAST_WORKER_IP " ]] || no "the router's next hops for ${ip:-the Service} are '${hops% }', not the worker alone" || return
  seen=$(mock_outside_get "http://$ip/clientip"); [[ $seen == "$MOCK_ROUTER_IP":* ]] || no "telemetry saw '${seen:-nothing}', not the client's address"
}
part_9b() { mock_times 3 "200 $MOCK_EAST_CP_IP:*" east outbound courier http://partner.example:8080/clientip --resolve "partner.example:8080:$MOCK_PARTNER_IP"; }
part_10a() { mock_times 5 '200 stock-*' east inventory buyer http://stock.inventory:8080/hostname; }
part_10b() {
  local c
  for c in east west; do [[ $(mock_field "$c" inventory service/prices '{.metadata.annotations.service\.cilium\.io/global}') == true ]] || no "prices is not shared by $c" || return; done
  [[ $(mock_field east inventory service/prices '{.metadata.annotations.service\.cilium\.io/affinity}') == local ]] || no 'east does not prefer its own prices Pods' || return
  mock_times 12 '200 prices-east-*' east inventory buyer http://prices.inventory:8080/hostname
}
part_11a() {
  mock_times 3 '200 balance*' east payments frontend http://balance.payments:8080/hostname && mock_times 3 '000 *' east payments other http://balance.payments:8080/hostname || return
  [[ $(mock_get east payments frontend 'http://balance.payments:8080/echo?msg=hi') != 200* ]] || no 'frontend can still call a path other than /hostname' || return
  [[ $(mock_get east payments frontend http://balance.payments:8080/hostname -X POST) != 200* ]] || no 'frontend can still use POST'
}
part_11b() { mock_times 3 '200 db*' east payments balance http://db.payments:8080/hostname && mock_times 2 '000 *' east payments balance http://site.storefront:8080/hostname; }
part_12a() {
  local c pod pods
  for c in east west; do
    pods=$(mock_kubectl "$c" -n kube-system get pods -l k8s-app=cilium -o name 2>/dev/null)
    [[ -n $pods ]] || no "$c has no Cilium agent" || return
    for pod in $pods; do
      mock_kubectl "$c" -n kube-system exec "$pod" -c cilium-agent -- cilium-dbg status 2>/dev/null | grep -qE 'Encryption: *Wireguard.*Peers: 2' || no "an agent in $c does not encrypt to both other nodes" || return
    done
  done
}
part_12b() { mock_times 3 '200 vault*' east vault teller http://vault.vault:8080/hostname && mock_times 3 '000 *' east legacy outsider http://vault.vault:8080/hostname; }
part_13a() { mock_times 3 '200 site-*' east portal browser https://portal.mock.example/hostname --cacert /mock-ca/ca.crt --resolve "portal.mock.example:443:$(mock_gateway portal portal)"; }
part_14a() {
  mock_times 5 '200 ledger*' east ledger accounting http://ledger.ledger:8080/hostname && mock_times 5 '403 *' east ledger reporting http://ledger.ledger:8080/hostname &&
    mock_times 3 '403 *' east ledger accounting http://ledger.ledger:8080/hostname -X POST
}
mock_finding() { [[ $(mock_field east "$1" configmap/findings "{.data.$2}") == "$3" ]] || no "ConfigMap findings: $2 is missing or wrong"; }  # usage: mock_finding <namespace> <key> <value>
part_15a() { mock_finding depot blocked-client forklift; }
part_15b() { mock_finding depot missing-name-client planner && mock_finding depot missing-name warehose.depot.svc.cluster.local; }
mock_jaeger() { east get --raw "/api/v1/namespaces/monitoring/services/jaeger:16686/proxy/api/$1" 2>/dev/null; }
part_16a() {
  local id; id=$(printf '%016x%016x' "$((RANDOM * RANDOM + 1))" "$((RANDOM * RANDOM + 1))")
  [[ $(mock_get east shop tester http://web.shop:8080/ -H "traceparent: 00-$id-00f067aa0ba902b7-00") == 200* ]] || no 'web does not answer' || return
  mock_wait 25 trace mock_traced "$id" >/dev/null 2>&1 || no 'a new request does not produce a trace with all four services in Jaeger'
}
mock_traced() { mock_jaeger "traces/$1" | jq -e '[.data[0].processes[].serviceName | split(".")[0]] | unique | contains(["cart", "pricing", "stock", "web"])'; }
part_16b() {
  local id; mock_finding shop slow-service pricing || return
  id=$(mock_field east shop configmap/findings '{.data.trace-id}')
  mock_jaeger "traces/${id:-none}" | jq -e '.data[0] as $t | [$t.spans[] | select(($t.processes[.processID].serviceName | startswith("pricing")) and .duration > 500000)] | length > 0' >/dev/null || no 'trace-id does not name a trace that shows the slow service'
}
mock_check() {  # usage: mock_check <task number>... or mock_check all; prints one line per part and the score
  local only=" $* " item part task max got=0 total=0 dir
  dir=$(mktemp -d "$MOCK_DIR/out/check.XXXXXX") || return
  for item in $MOCK_PARTS; do
    part=${item%:*} task=${part%[ab]}
    [[ $only == ' all ' || $only == *" $task "* ]] || continue
    ( if "part_$part" > "$dir/$part" 2>/dev/null; then : > "$dir/$part.ok"; fi ) </dev/null &
    (( $(jobs -rp | wc -l) < 8 )) || wait -n
  done
  wait
  for item in $MOCK_PARTS; do
    part=${item%:*} max=${item#*:}
    [[ -f $dir/$part ]] || continue
    total=$((total + max))
    if [[ -f $dir/$part.ok ]]; then got=$((got + max)); echo "Task $part: done, $max of $max"; else echo "Task $part: not done, 0 of $max: $(tail -n 1 "$dir/$part")"; fi
  done
  rm -r -- "$dir"
  echo "Score: $got of $total"
  [[ $total -gt 0 && $got -eq $total ]]
}
EOF
grep -q check.sh "$MOCK_DIR/mock.sh" || echo 'source "$MOCK_DIR/check.sh"' >> "$MOCK_DIR/mock.sh"
source "$MOCK_DIR/mock.sh" && tr ' ' '\n' <<<"$MOCK_PARTS" | awk -F: '{n += $2} END {print NR " parts, " n " points"}'
```

### Baseline

```bash
{
mock_check all
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

### Task 1

```bash
{
west -n intake describe pod -l app=label-printer | tail -n 4
mock_node west-control-plane ls /etc/cni/net.d/
mock_node west-control-plane mv /etc/cni/net.d/00-old-bridge.conflist /root/
west -n intake rollout status deployment/label-printer --timeout=180s
mock_check 1
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

### Task 2

```bash
{
east -n camera get events --field-selector reason=FailedCreatePodSandBox -o jsonpath='{.items[-1:].message}{"\n"}'
east -n camera patch network-attachment-definition storage-net --type=merge -p '{"spec":{"config":"{\"cniVersion\":\"0.3.1\",\"type\":\"macvlan\",\"master\":\"eth0\",\"mode\":\"bridge\",\"ipam\":{\"type\":\"host-local\",\"ranges\":[[{\"subnet\":\"192.168.77.0/24\",\"rangeStart\":\"192.168.77.10\",\"rangeEnd\":\"192.168.77.50\"}]]}}"}}'
east -n camera rollout status deployment/recorder --timeout=180s
east get ciliumnodes -o custom-columns=NODE:.metadata.name,CILIUM:.spec.ipam.podCIDRs && east get nodes -o custom-columns=NODE:.metadata.name,KUBERNETES:.spec.podCIDR
east -n camera create configmap ipam-report --from-literal=east-worker="$(east get ciliumnode "${MOCK_NAME:?run the Setup blocks first}-east-worker" -o jsonpath='{.spec.ipam.podCIDRs[0]}')"
mock_check 2
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

### Task 3

```bash
{
east -n uplink exec deploy/collector -- cat /etc/resolv.conf
east -n uplink patch deployment collector --type=merge -p '{"spec":{"template":{"spec":{"dnsPolicy":"ClusterFirst"}}}}'
east -n uplink rollout status deployment/collector --timeout=180s
mock_archive=$(east -n uplink get endpointslices -l kubernetes.io/service-name=archive -o jsonpath='{.items[0].endpoints[0].addresses[0]}') && echo "archive: $mock_archive"
mock_node east-control-plane ip route get "$mock_archive"
mock_node east-worker ip route get "$mock_archive" || echo "the worker has no usable route"
mock_node east-worker ip route show type blackhole
mock_node east-worker ip route del blackhole "$mock_archive"
mock_check 3
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

### Task 4

```bash
{
west -n billing get service invoices -o jsonpath='{.spec.selector} {.spec.ports}{"\n"}' && west -n billing get pods --show-labels
west -n billing patch service invoices --type=merge -p '{"spec":{"selector":{"app":"invoices"},"ports":[{"name":"http","port":80,"targetPort":8080}],"sessionAffinity":"ClientIP","sessionAffinityConfig":{"clientIP":{"timeoutSeconds":600}}}}'
west -n kube-system get configmap kube-proxy -o yaml | sed 's/^    mode: iptables$/    mode: nftables/' | west -n kube-system replace -f -
west -n kube-system rollout restart daemonset/kube-proxy && west -n kube-system rollout status daemonset/kube-proxy --timeout=180s
mock_wait 60 'kube-proxy answers in nftables mode' eval '[[ $(mock_node west-control-plane curl -s http://127.0.0.1:10249/proxyMode) == nftables ]]'
mock_check 4
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

### Task 5

```bash
{
west -n kube-system get configmap coredns -o jsonpath='{.data.Corefile}' > "${MOCK_DIR:?run the Setup blocks first}/files/Corefile.orig"
mock_corp=$(west -n corp get service corp-dns -o jsonpath='{.spec.clusterIP}') && echo "company DNS server: $mock_corp"
{ sed 's/^\( *\)kubernetes cluster\.local.*/\1rewrite name exact db.legacy.example postgres.data.svc.cluster.local\n&/' "$MOCK_DIR/files/Corefile.orig"
  printf '%s\n' 'corp.internal:53 {' '    errors' '    cache 30' "    forward . ${mock_corp:?no address for the company DNS server}" '}'; } > "$MOCK_DIR/files/Corefile.new"
diff "$MOCK_DIR/files/Corefile.orig" "$MOCK_DIR/files/Corefile.new" || true
west -n kube-system create configmap coredns --from-file=Corefile="$MOCK_DIR/files/Corefile.new" --dry-run=client -o yaml | west -n kube-system replace -f -
mock_wait 180 'every CoreDNS replica answers both names' eval 'mock_dns wiki.corp.internal 10.99.0.42 && part_5b'
mock_check 5
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

### Task 6

```bash
{
east -n web patch deployment checkout-next --type=json -p '[{"op":"replace","path":"/spec/strategy","value":{"type":"Recreate"}},{"op":"add","path":"/spec/template/spec/containers/0/readinessProbe","value":{"httpGet":{"path":"/hostname","port":8080},"periodSeconds":2}}]'
east -n web patch deployment checkout-stable --type=json -p '[{"op":"replace","path":"/spec/template/spec/terminationGracePeriodSeconds","value":45},{"op":"add","path":"/spec/template/spec/containers/0/lifecycle","value":{"preStop":{"sleep":{"seconds":15}}}}]'
east -n web rollout status deployment/checkout-stable --timeout=180s
mock_wait 180 'only checkout-stable answers' part_6a
east -n web get endpointslices -l kubernetes.io/service-name=checkout -o jsonpath='{range .items[*].endpoints[*]}{.targetRef.name} ready={.conditions.ready}{"\n"}{end}'
mock_check 6
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

### Task 7

```bash
{
east label namespace storefront edge-access=public
east -n storefront apply -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: {name: shop}
spec:
  parentRefs: [{name: public, namespace: edge}]
  hostnames: [shop.mock.example]
  rules:
  - matches: [{path: {type: PathPrefix, value: /api}}]
    filters: [{type: URLRewrite, urlRewrite: {path: {type: ReplacePrefixMatch, replacePrefixMatch: /}}}]
    backendRefs: [{name: api, namespace: catalog, port: 8080}]
  - backendRefs: [{name: site, port: 8080}]
EOF
east -n catalog apply -f - <<'EOF'
apiVersion: gateway.networking.k8s.io/v1
kind: ReferenceGrant
metadata: {name: storefront-routes}
spec:
  from: [{group: gateway.networking.k8s.io, kind: HTTPRoute, namespace: storefront}]
  to: [{group: "", kind: Service, name: api}]
EOF
mock_wait 90 'both paths answer' eval 'part_7a && part_7b'
east -n storefront get httproute shop -o jsonpath='{range .status.parents[*].conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'
mock_check 7
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

### Task 8

```bash
{
east -n llm patch httproute chat --type=json -p '[{"op":"replace","path":"/spec/rules/0/backendRefs","value":[{"group":"inference.networking.k8s.io","kind":"InferencePool","name":"sim-pool"}]},{"op":"replace","path":"/spec/rules/0/timeouts/request","value":"0s"}]'
mock_wait 120 'every request reaches the idle server' part_8a
east -n llm get inferencepool sim-pool -o jsonpath='{range .status.parents[*]}{.parentRef.name}:{range .conditions[*]} {.type}={.status}{end}{"\n"}{end}'
mock_check 8
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

### Task 9

```bash
{
east get ciliumbgpnodeconfigs -o jsonpath='{range .items[*]}{.metadata.name} {.status.bgpInstances[0].peers[0].peeringState}{"\n"}{end}'
east get ciliumbgpadvertisement edge-services -o jsonpath='{.spec.advertisements[0].selector}{"\n"}'
east -n ingest label service telemetry expose=bgp
east -n ingest patch service telemetry -p '{"spec":{"externalTrafficPolicy":"Local"}}'
mock_wait 120 'the router sends telemetry traffic to the worker' part_9a
east -n outbound apply -f - <<'EOF'
apiVersion: networking.istio.io/v1
kind: VirtualService
metadata: {name: partner}
spec:
  hosts: [partner.example]
  gateways: [mesh, istio-system/partner-egress]
  http:
  - match: [{gateways: [mesh], port: 8080}]
    route: [{destination: {host: istio-egressgateway.istio-system.svc.cluster.local, subset: partner, port: {number: 80}}}]
  - match: [{gateways: [istio-system/partner-egress], port: 80}]
    route: [{destination: {host: partner.example, port: {number: 8080}}}]
EOF
mock_wait 90 'the partner sees the gateway node' part_9b
mock_check 9
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

### Task 10

```bash
{
for mock_c in east west; do mock_kubectl "$mock_c" -n inventory annotate service stock prices service.cilium.io/global=true; done
east -n inventory annotate service prices service.cilium.io/affinity=local
mock_wait 120 'stock answers from west and prices from east' eval 'part_10a && part_10b'
mock_check 10
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

### Task 11

```bash
{
east -n payments apply -f - <<'EOF'
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata: {name: balance}
spec:
  endpointSelector: {matchLabels: {app: balance}}
  ingress:
  - fromEndpoints: [{matchLabels: {app: frontend}}]
    toPorts:
    - ports: [{port: "8080", protocol: TCP}]
      rules: {http: [{method: GET, path: "/hostname"}]}
  egress:
  - toEndpoints: [{matchLabels: {app: db}}]
    toPorts: [{ports: [{port: "8080", protocol: TCP}]}]
  - toEndpoints: [{matchLabels: {"k8s:io.kubernetes.pod.namespace": kube-system, "k8s:k8s-app": kube-dns}}]
    toPorts: [{ports: [{port: "53", protocol: ANY}]}]
EOF
mock_wait 90 'the policy decides in both directions' eval 'part_11a && part_11b'
mock_check 11
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

### Task 12

```bash
{
for mock_c in east west; do
  mock_helm "$mock_c" upgrade cilium cilium --repo https://helm.cilium.io/ --version 1.20.6 -n kube-system --reuse-values \
    --set encryption.enabled=true --set encryption.type=wireguard >/dev/null && mock_kubectl "$mock_c" -n kube-system rollout restart daemonset/cilium
done
for mock_c in east west; do mock_kubectl "$mock_c" -n kube-system rollout status daemonset/cilium --timeout=300s; done
mock_wait 240 'every agent encrypts to both other nodes' part_12a
east -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg status | grep Encryption
east -n vault apply -f - <<'EOF'
apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata: {name: default}
spec: {mtls: {mode: STRICT}}
EOF
mock_wait 90 'vault refuses plaintext' part_12b
mock_check 12
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

### Task 13

```bash
{
east -n portal get gateway portal -o jsonpath='{range .status.listeners[*].conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'
east -n certs apply -f - <<'EOF'
apiVersion: cert-manager.io/v1
kind: Certificate
metadata: {name: portal-tls}
spec:
  secretName: portal-tls
  dnsNames: [portal.mock.example]
  issuerRef: {name: mock-ca, kind: ClusterIssuer}
---
apiVersion: gateway.networking.k8s.io/v1
kind: ReferenceGrant
metadata: {name: portal-gateway}
spec:
  from: [{group: gateway.networking.k8s.io, kind: Gateway, namespace: portal}]
  to: [{group: "", kind: Secret, name: portal-tls}]
EOF
east -n certs wait --for=condition=Ready certificate/portal-tls --timeout=120s
mock_wait 120 'the portal answers with a certificate the client trusts' part_13a
mock_check 13
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

### Task 14

```bash
{
east -n ledger get authorizationpolicy ledger-readers -o jsonpath='{.spec.rules}{"\n"}' && east -n ledger get serviceaccounts
east -n ledger patch authorizationpolicy ledger-readers --type=merge -p '{"spec":{"rules":[{"from":[{"source":{"principals":["cluster.local/ns/ledger/sa/accounting"]}}],"to":[{"operation":{"methods":["GET"]}}]}]}}'
mock_wait 90 'only accounting may read the ledger' part_14a
mock_check 14
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

### Task 15

```bash
{
mock_prom() { east get --raw "/api/v1/namespaces/monitoring/services/prometheus:9090/proxy/api/v1/query?query=$(jq -rn --arg q "$1" '$q | @uri')" | jq -r '.data.result[] | "\(.value[1]) \(.metric)"'; }
mock_prom 'topk(3, sum by (source_app, destination_app, reason) (rate(hubble_drop_total{source_namespace="depot"}[2m])))'
mock_prom 'topk(3, sum by (source_app, query) (rate(hubble_dns_queries_total{source_namespace="depot"}[2m])))'
for mock_pod in $(east -n kube-system get pods -l k8s-app=cilium -o name); do
  east -n kube-system exec "$mock_pod" -c cilium-agent -- hubble observe --namespace depot --verdict DROPPED --last 3
  east -n kube-system exec "$mock_pod" -c cilium-agent -- hubble observe --namespace depot --port 53 --last 200 | grep -m 2 warehose
done
east -n depot create configmap findings --from-literal=blocked-client=forklift --from-literal=missing-name-client=planner --from-literal=missing-name=warehose.depot.svc.cluster.local
mock_check 15
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

### Task 16

```bash
{
east -n shop apply -f - <<'EOF'
apiVersion: telemetry.istio.io/v1
kind: Telemetry
metadata: {name: tracing}
spec: {tracing: [{providers: [{name: jaeger}], randomSamplingPercentage: 100}]}
EOF
mock_wait 120 'new requests produce complete traces' part_16a
mock_trace=$(printf '%016x%016x' "$((RANDOM * RANDOM + 1))" "$((RANDOM * RANDOM + 1))") && echo "trace: $mock_trace"
east -n shop exec tester -- curl -s -H "traceparent: 00-$mock_trace-00f067aa0ba902b7-01" http://web.shop:8080/; echo
mock_wait 60 'the trace is stored' mock_traced "$mock_trace"
mock_jaeger "traces/$mock_trace" | jq -r '.data[0] as $t | $t.spans | sort_by(.startTime)[] | "\(.duration / 1000 | round) ms  \($t.processes[.processID].serviceName)  \(.operationName)"'
east -n shop create configmap findings --from-literal=slow-service=pricing --from-literal=trace-id="$mock_trace"
mock_check 16
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

### Result

```bash
{
mock_check all
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

```bash
{
free -m; docker stats --no-stream; docker system df
east get pods -A -o wide; west get pods -A -o wide
for c in east west; do mock_kubectl "$c" get events -A --field-selector type=Warning --sort-by=.lastTimestamp | tail -n 25; done
east -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg status | head -40
echo "elapsed: $SECONDS s"
} || echo "TRIAL-FAIL $?"; echo "elapsed: $SECONDS s"
```

### Cleanup

```bash
mock_cleanup() {
  local cluster listed name
  [[ ${MOCK_DIR:-} =~ ^/tmp/ckne-mock\.[[:alnum:]]{8}$ && -f $MOCK_DIR/env &&
    ${MOCK_NAME:-} == "ckne-mock-$(printf %s "${MOCK_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]] || {
    echo 'This shell has no mock exam; nothing removed.' >&2; return 1; }
  [[ -n ${MOCK_DOCKER_ID:-} && $(docker info --format '{{.ID}}' 2>/dev/null) == "$MOCK_DOCKER_ID" ]] || {
    echo 'Docker is not answering from the daemon Setup used; nothing removed.' >&2; return 1; }
  for name in archive partner router; do
    [[ -z $(docker ps -aq --filter "name=^$MOCK_NAME-$name\$" --filter "label=ckne-mock=$MOCK_NAME") ]] || docker rm -f "$MOCK_NAME-$name" >/dev/null || return
  done
  for cluster in east west; do
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$MOCK_NAME-$cluster" --kubeconfig "$MOCK_DIR/$cluster.kubeconfig" || return
  done
  listed=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null) || { echo "Cannot list kind clusters; kept $MOCK_DIR." >&2; return 1; }
  ! grep -qE "^$MOCK_NAME-(east|west)\$" <<<"$listed" || { echo 'kind still lists a cluster of this run; run Cleanup again.' >&2; return 1; }
  rm -rf -- "$MOCK_DIR" && echo "Removed both clusters, the three containers and $MOCK_DIR."
}
if mock_cleanup; then
  unset -f east west no $(compgen -A function | grep -E '^(mock|part)_') && unset $(compgen -v | grep -E '^(MOCK|mock)_')
else
  echo 'Cleanup stopped before it finished; fix the reason above and run the block again.' >&2; false
fi
```

## Sources

Trial.
