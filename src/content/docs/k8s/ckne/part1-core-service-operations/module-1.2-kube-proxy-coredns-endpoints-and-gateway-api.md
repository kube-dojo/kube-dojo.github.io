---
title: "Module 1.2: kube-proxy Replacement, CoreDNS, Endpoint Availability & Gateway API"
slug: k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api
sidebar:
  order: 22
draft: true
---
Feasibility trial draft. Not for publication.

## Hands-On Exercise

### Setup

```bash
svclab() {
  command kubectl --kubeconfig "${SVCLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$SVCLAB_DIR/cache" \
    --context "kind-${SVCLAB_CLUSTER:?run the Setup block first}" --namespace net-lab "$@"
}
svclab_helm() {
  HELM_CACHE_HOME="${SVCLAB_DIR:?run the Setup block first}/helm/cache" \
    HELM_CONFIG_HOME="$SVCLAB_DIR/helm/config" HELM_DATA_HOME="$SVCLAB_DIR/helm/data" \
    command helm --kubeconfig "$SVCLAB_DIR/kubeconfig" \
    --kube-context "kind-${SVCLAB_CLUSTER:?run the Setup block first}" "$@"
}
SVCLAB_DOCKER_ID=$(docker info --format '{{.ID}}')
SVCLAB_DIR=$(mktemp -d /tmp/ckne-svclab.XXXXXXXX) &&
  SVCLAB_CLUSTER=ckne-svclab-$(printf %s "${SVCLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
  printf '%s\n' "$SVCLAB_DOCKER_ID" > "$SVCLAB_DIR/docker-id" &&
  mkdir "$SVCLAB_DIR/files" &&
  cat > "$SVCLAB_DIR/files/kind.yaml" <<'EOF' &&
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
networking:
  disableDefaultCNI: true
nodes:
- role: control-plane
  labels:
    topology.kubernetes.io/zone: zone-a
- role: worker
  labels:
    topology.kubernetes.io/zone: zone-b
EOF
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$SVCLAB_CLUSTER" --kubeconfig "$SVCLAB_DIR/kubeconfig" \
    --config "$SVCLAB_DIR/files/kind.yaml" \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
  SVCLAB_CREATED=true &&
  SVCLAB_CP=$SVCLAB_CLUSTER-control-plane && SVCLAB_WORKER=$SVCLAB_CLUSTER-worker &&
  command kubectl --kubeconfig "$SVCLAB_DIR/kubeconfig" --cache-dir "$SVCLAB_DIR/cache" \
    --context "kind-$SVCLAB_CLUSTER" create namespace net-lab &&
  svclab version && helm version --short && svclab get nodes -L topology.kubernetes.io/zone -o wide
```

### Trial 1: Cilium without kube-proxy replacement

```bash
svclab -n kube-system get cm kube-proxy -o jsonpath='{.data.config\.conf}' | grep -n -E '^(mode|clusterCIDR):' || echo TRIAL-FAIL kp-mode
SVCLAB_T0=$SECONDS
svclab_helm install cilium cilium --repo https://helm.cilium.io/ --version 1.20.6 \
  --namespace kube-system --set ipam.mode=kubernetes
svclab -n kube-system rollout status daemonset/cilium --timeout=300s
svclab wait --for=condition=Ready node --all --timeout=300s
echo "cilium ready after $((SECONDS - SVCLAB_T0))s"
svclab apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 2
  selector:
    matchLabels: {app: web}
  template:
    metadata:
      labels: {app: web}
    spec:
      tolerations:
      - {key: node-role.kubernetes.io/control-plane, operator: Exists, effect: NoSchedule}
      topologySpreadConstraints:
      - {maxSkew: 1, topologyKey: kubernetes.io/hostname, whenUnsatisfiable: DoNotSchedule, labelSelector: {matchLabels: {app: web}}}
      containers:
      - name: web
        image: registry.k8s.io/e2e-test-images/agnhost:2.68.0
        args: ["netexec", "--http-port=8080"]
        ports: [{containerPort: 8080}]
---
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector: {app: web}
  ports: [{port: 80, targetPort: 8080}]
---
apiVersion: v1
kind: Pod
metadata:
  name: client
spec:
  nodeName: $SVCLAB_WORKER
  containers:
  - name: client
    image: nicolaka/netshoot:v0.17
    command: ["sleep", "infinity"]
EOF
svclab rollout status deployment/web --timeout=180s
svclab wait --for=condition=Ready pod/client --timeout=180s
svclab get pods -o wide
SVCLAB_SVC=$(svclab get svc web -o jsonpath='{.spec.clusterIP}') && echo "web ClusterIP: $SVCLAB_SVC"
for i in 1 2 3 4 5 6; do svclab exec client -- curl -s --max-time 5 "http://$SVCLAB_SVC/hostname"; echo; done
docker exec "$SVCLAB_WORKER" sh -c 'iptables -V; command -v curl nft conntrack'
docker exec "$SVCLAB_WORKER" iptables-save -t nat | grep -F 'net-lab/web' || echo TRIAL-FAIL no-kp-rules
SVCLAB_CHAIN=$(docker exec "$SVCLAB_WORKER" iptables-save -t nat | awk '/^-A KUBE-SERVICES/ && /net-lab\/web/ {for (i = 1; i <= NF; i++) if ($i == "-j") print $(i + 1)}' | head -n 1) && echo "chain: $SVCLAB_CHAIN"
docker exec "$SVCLAB_WORKER" iptables -t nat -L "$SVCLAB_CHAIN" -n -v -x || echo TRIAL-FAIL chain-list
SVCLAB_AGENT=$(svclab -n kube-system get pods -l k8s-app=cilium --field-selector spec.nodeName="$SVCLAB_WORKER" -o jsonpath='{.items[0].metadata.name}') && echo "agent $SVCLAB_AGENT"
svclab -n kube-system exec "$SVCLAB_AGENT" -c cilium-agent -- cilium-dbg status --verbose | sed -n '/KubeProxyReplacement/,/^[A-Z]/p' | head -40
svclab -n kube-system exec "$SVCLAB_AGENT" -c cilium-agent -- cilium-dbg service list | grep -E "^ID|$SVCLAB_SVC" || echo TRIAL-FAIL no-cilium-svc
svclab -n kube-system exec "$SVCLAB_AGENT" -c cilium-agent -- cilium-dbg bpf lb list | grep -F "$SVCLAB_SVC" || echo TRIAL-FAIL no-bpf-lb
svclab -n kube-system exec "$SVCLAB_AGENT" -c cilium-agent -- cilium-dbg bpf ct list global | grep -F "$SVCLAB_SVC" | head -5 || echo TRIAL-FAIL no-bpf-ct
docker exec "$SVCLAB_WORKER" conntrack -L -p tcp -d "$SVCLAB_SVC" || echo TRIAL-FAIL conntrack-svc
for i in 1 2 3 4 5; do docker exec "$SVCLAB_WORKER" curl -s --max-time 5 "http://$SVCLAB_SVC/hostname" || echo TRIAL-FAIL node-curl; echo; done
docker exec "$SVCLAB_WORKER" iptables -t nat -L "$SVCLAB_CHAIN" -n -v -x || echo TRIAL-FAIL chain-list2
docker exec "$SVCLAB_WORKER" conntrack -L -p tcp -d "$SVCLAB_SVC" || echo TRIAL-FAIL conntrack-svc2
svclab -n kube-system exec "$SVCLAB_AGENT" -c cilium-agent -- cilium-dbg config | grep -i -E 'socket|kube-proxy|hostservices|bpf-lb' || echo TRIAL-FAIL config
svclab -n kube-system get cm cilium-config -o yaml | grep -i -E 'kube-proxy|socket|bpf-lb-sock' || echo TRIAL-FAIL cm
```

### Trial 2: kube-proxy nftables mode

```bash
SVCLAB_T0=$SECONDS
svclab -n kube-system get cm kube-proxy -o yaml | sed 's/^    mode: iptables$/    mode: nftables/' | svclab -n kube-system replace -f -
svclab -n kube-system get cm kube-proxy -o jsonpath='{.data.config\.conf}' | grep -E '^mode:'
svclab -n kube-system rollout restart daemonset/kube-proxy
svclab -n kube-system rollout status daemonset/kube-proxy --timeout=180s
echo "kube-proxy restarted after $((SECONDS - SVCLAB_T0))s"
sleep 10
svclab -n kube-system logs -l k8s-app=kube-proxy --tail=60 --prefix | grep -i -E 'nft|iptables|clean|proxier|mode' | head -30 || echo TRIAL-FAIL logs
docker exec "$SVCLAB_WORKER" nft list tables
docker exec "$SVCLAB_WORKER" nft list table ip kube-proxy | grep -F -e "$SVCLAB_SVC" -e 'map service-ips' | head -10 || echo TRIAL-FAIL nft-svc
docker exec "$SVCLAB_WORKER" nft list table ip kube-proxy | wc -l
docker exec "$SVCLAB_WORKER" iptables-save -t nat | awk '/^:KUBE-SVC-/ {n++} END {print "iptables KUBE-SVC chains:", n + 0}'
docker exec "$SVCLAB_WORKER" iptables-save | grep -c '^-A KUBE' || echo TRIAL-INFO zero-kube-rules
for i in 1 2 3; do docker exec "$SVCLAB_WORKER" curl -s --max-time 5 "http://$SVCLAB_SVC/hostname" || echo TRIAL-FAIL node-curl; echo; done
for i in 1 2 3; do svclab exec client -- curl -s --max-time 5 "http://$SVCLAB_SVC/hostname"; echo; done
docker exec "$SVCLAB_WORKER" conntrack -L -p tcp -d "$SVCLAB_SVC" || echo TRIAL-FAIL conntrack-svc3
```

### Trial 3: Cilium kube-proxy replacement

```bash
SVCLAB_T0=$SECONDS
svclab -n kube-system delete daemonset kube-proxy
svclab -n kube-system delete configmap kube-proxy
for n in "$SVCLAB_CP" "$SVCLAB_WORKER"; do docker exec "$n" sh -c 'nft delete table ip kube-proxy; nft delete table ip6 kube-proxy; iptables-save | grep -v KUBE | iptables-restore; ip6tables-save | grep -v KUBE | ip6tables-restore; nft list tables' || echo TRIAL-FAIL cleanup-$n; done
svclab_helm upgrade cilium cilium --repo https://helm.cilium.io/ --version 1.20.6 \
  --namespace kube-system --reuse-values \
  --set kubeProxyReplacement=true --set k8sServiceHost="$SVCLAB_CP" --set k8sServicePort=6443 \
  --set loadBalancer.serviceTopology=true
svclab -n kube-system rollout restart daemonset/cilium deployment/cilium-operator
svclab -n kube-system rollout status daemonset/cilium --timeout=300s
svclab -n kube-system rollout status deployment/cilium-operator --timeout=300s
echo "kpr after $((SECONDS - SVCLAB_T0))s"
SVCLAB_AGENT=$(svclab -n kube-system get pods -l k8s-app=cilium --field-selector spec.nodeName="$SVCLAB_WORKER" -o jsonpath='{.items[0].metadata.name}') && echo "agent $SVCLAB_AGENT"
svclab -n kube-system exec "$SVCLAB_AGENT" -c cilium-agent -- cilium-dbg status | grep -E 'KubeProxyReplacement|Routing|Masquerading|Host Routing'
svclab -n kube-system exec "$SVCLAB_AGENT" -c cilium-agent -- cilium-dbg status --verbose | sed -n '/KubeProxyReplacement Details/,/^[A-Z]/p' | head -40
svclab -n kube-system exec "$SVCLAB_AGENT" -c cilium-agent -- cilium-dbg service list
for i in 1 2 3; do svclab exec client -- curl -s --max-time 5 "http://$SVCLAB_SVC/hostname" || echo TRIAL-FAIL pod-curl; echo; done
for i in 1 2 3; do docker exec "$SVCLAB_WORKER" curl -s --max-time 5 "http://$SVCLAB_SVC/hostname" || echo TRIAL-FAIL node-curl; echo; done
docker exec "$SVCLAB_WORKER" iptables-save | grep -c '^-A KUBE' || echo TRIAL-INFO zero-kube-rules
svclab apply -f - <<EOF
apiVersion: cilium.io/v2
kind: CiliumLoadBalancerIPPool
metadata:
  name: lab-pool
spec:
  blocks:
  - cidr: 10.250.0.0/28
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: solo
spec:
  replicas: 1
  selector:
    matchLabels: {app: solo}
  template:
    metadata:
      labels: {app: solo}
    spec:
      nodeName: $SVCLAB_WORKER
      containers:
      - name: solo
        image: registry.k8s.io/e2e-test-images/agnhost:2.68.0
        args: ["netexec", "--http-port=8080"]
---
apiVersion: v1
kind: Service
metadata:
  name: solo
spec:
  type: LoadBalancer
  externalTrafficPolicy: Local
  selector: {app: solo}
  ports: [{port: 80, targetPort: 8080}]
EOF
svclab rollout status deployment/solo --timeout=180s
sleep 5
svclab get svc solo -o wide
svclab get svc solo -o jsonpath='hcnp={.spec.healthCheckNodePort} np={.spec.ports[0].nodePort} lb={.status.loadBalancer.ingress[0].ip}{"\n"}'
SVCLAB_HCNP=$(svclab get svc solo -o jsonpath='{.spec.healthCheckNodePort}'); SVCLAB_NP=$(svclab get svc solo -o jsonpath='{.spec.ports[0].nodePort}'); SVCLAB_LB=$(svclab get svc solo -o jsonpath='{.status.loadBalancer.ingress[0].ip}')
SVCLAB_CP_IP=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$SVCLAB_CP"); SVCLAB_WORKER_IP=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$SVCLAB_WORKER"); echo "cp $SVCLAB_CP_IP worker $SVCLAB_WORKER_IP"
for ip in "$SVCLAB_CP_IP" "$SVCLAB_WORKER_IP"; do docker exec "$SVCLAB_CP" curl -s -i --max-time 5 "http://$ip:$SVCLAB_HCNP/" || echo TRIAL-FAIL hc-$ip; echo; done
for ip in "$SVCLAB_CP_IP" "$SVCLAB_WORKER_IP"; do docker exec "$SVCLAB_CP" curl -s --max-time 5 "http://$ip:$SVCLAB_NP/clientip" || echo TRIAL-FAIL np-$ip; echo; done
svclab patch svc solo -p '{"spec":{"externalTrafficPolicy":"Cluster"}}'
sleep 3
for ip in "$SVCLAB_CP_IP" "$SVCLAB_WORKER_IP"; do docker exec "$SVCLAB_CP" curl -s --max-time 5 "http://$ip:$SVCLAB_NP/clientip" || echo TRIAL-FAIL np2-$ip; echo; done
svclab exec client -- curl -s --max-time 5 "http://$SVCLAB_LB/hostname" || echo TRIAL-FAIL lb-from-pod
docker exec "$SVCLAB_CP" curl -s --max-time 5 "http://$SVCLAB_LB/hostname" || echo TRIAL-FAIL lb-from-node
```

### Trial 4: CoreDNS

```bash
SVCLAB_COREDNS_IMG=$(svclab -n kube-system get deployment coredns -o jsonpath='{.spec.template.spec.containers[0].image}') && echo "coredns image: $SVCLAB_COREDNS_IMG"
svclab -n kube-system get deployment coredns -o jsonpath='{.spec.strategy}{"\n"}{.spec.replicas}{"\n"}'
svclab -n kube-system get configmap coredns -o jsonpath='{.data.Corefile}' > "$SVCLAB_DIR/files/Corefile.orig" && cat "$SVCLAB_DIR/files/Corefile.orig"
svclab -n kube-system get configmap coredns -o yaml | head -12
svclab exec client -- cat /etc/resolv.conf
svclab apply -f - <<EOF
apiVersion: v1
kind: ConfigMap
metadata:
  name: corp-dns
data:
  Corefile: |
    corp.example:53 {
        errors
        log
        hosts {
            10.99.0.42 app.corp.example
        }
    }
---
apiVersion: v1
kind: Pod
metadata:
  name: corp-dns
  labels: {app: corp-dns}
spec:
  containers:
  - name: coredns
    image: $SVCLAB_COREDNS_IMG
    args: ["-conf", "/etc/coredns/Corefile"]
    volumeMounts: [{name: config, mountPath: /etc/coredns}]
  volumes:
  - name: config
    configMap: {name: corp-dns}
---
apiVersion: v1
kind: Service
metadata:
  name: corp-dns
spec:
  selector: {app: corp-dns}
  ports:
  - {name: dns, port: 53, protocol: UDP}
  - {name: dns-tcp, port: 53, protocol: TCP}
EOF
svclab wait --for=condition=Ready pod/corp-dns --timeout=180s
SVCLAB_CORP=$(svclab get svc corp-dns -o jsonpath='{.spec.clusterIP}') && echo "corp dns $SVCLAB_CORP"
svclab exec client -- dig +short @"$SVCLAB_CORP" app.corp.example || echo TRIAL-FAIL corp-direct
awk -v corp="$SVCLAB_CORP" '
  /^ *kubernetes cluster\.local/ && !done {
    print "    hosts {"; print "        192.0.2.10 legacy.lab.internal"; print "        fallthrough"; print "    }"
    print "    rewrite name exact db.lab.internal web.net-lab.svc.cluster.local answer auto"; done = 1 }
  { print }
  END { print "corp.example:53 {"; print "    errors"; print "    cache 30"; print "    forward . " corp; print "}" }
' "$SVCLAB_DIR/files/Corefile.orig" > "$SVCLAB_DIR/files/Corefile.new" && cat "$SVCLAB_DIR/files/Corefile.new"
SVCLAB_T0=$SECONDS
svclab -n kube-system create configmap coredns --from-file=Corefile="$SVCLAB_DIR/files/Corefile.new" --dry-run=client -o yaml | svclab -n kube-system apply -f -
for i in $(seq 1 60); do r=$(svclab exec client -- dig +short legacy.lab.internal) || r=; [[ $r == 192.0.2.10 ]] && break; sleep 3; done; echo "legacy=$r after $((SECONDS - SVCLAB_T0))s"
svclab -n kube-system logs -l k8s-app=kube-dns --tail=30 --prefix | grep -i -E 'reload|sha512|error' || echo TRIAL-INFO no-reload-log
svclab exec client -- dig db.lab.internal || echo TRIAL-FAIL rewrite
svclab exec client -- dig +short app.corp.example || echo TRIAL-FAIL stub
svclab exec client -- getent hosts db.lab.internal || echo TRIAL-INFO getent-rewrite
sed 's/^    cache 30$/    cache 30\n    hostz/' "$SVCLAB_DIR/files/Corefile.new" > "$SVCLAB_DIR/files/Corefile.broken"; diff "$SVCLAB_DIR/files/Corefile.new" "$SVCLAB_DIR/files/Corefile.broken" || true
SVCLAB_T0=$SECONDS
svclab -n kube-system create configmap coredns --from-file=Corefile="$SVCLAB_DIR/files/Corefile.broken" --dry-run=client -o yaml | svclab -n kube-system apply -f -
for i in $(seq 1 60); do l=$(svclab -n kube-system logs -l k8s-app=kube-dns --tail=50 --prefix | grep -i -E 'hostz|restart failed|error' ) || l=; [[ -n $l ]] && break; sleep 3; done; echo "after $((SECONDS - SVCLAB_T0))s:"; printf '%s\n' "$l"
svclab exec client -- dig +short legacy.lab.internal || echo TRIAL-FAIL dns-after-broken
svclab -n kube-system get pods -l k8s-app=kube-dns
svclab create configmap corefile-check --from-file=Corefile="$SVCLAB_DIR/files/Corefile.broken"
svclab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: corefile-check
spec:
  restartPolicy: Never
  containers:
  - name: coredns
    image: $SVCLAB_COREDNS_IMG
    args: ["-conf", "/etc/coredns/Corefile"]
    volumeMounts: [{name: config, mountPath: /etc/coredns}]
  volumes:
  - name: config
    configMap: {name: corefile-check}
EOF
sleep 15
svclab get pod corefile-check
svclab logs corefile-check || echo TRIAL-FAIL check-logs
svclab -n kube-system create configmap coredns --from-file=Corefile="$SVCLAB_DIR/files/Corefile.orig" --dry-run=client -o yaml | svclab -n kube-system apply -f -
SVCLAB_T0=$SECONDS
for i in $(seq 1 60); do r=$(svclab exec client -- dig +short legacy.lab.internal) || r=; [[ -z $r ]] && break; sleep 3; done; echo "legacy='$r' after $((SECONDS - SVCLAB_T0))s"
svclab -n kube-system rollout restart deployment/coredns
svclab -n kube-system rollout status deployment/coredns --timeout=180s
svclab exec client -- dig +short web.net-lab.svc.cluster.local
```

### Trial 5: Endpoint availability

```bash
svclab apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: avail
spec:
  replicas: 2
  selector:
    matchLabels: {app: avail}
  template:
    metadata:
      labels: {app: avail}
    spec:
      terminationGracePeriodSeconds: 30
      readinessGates:
      - conditionType: lab.kubedojo.io/registered
      tolerations:
      - {key: node-role.kubernetes.io/control-plane, operator: Exists, effect: NoSchedule}
      topologySpreadConstraints:
      - {maxSkew: 1, topologyKey: kubernetes.io/hostname, whenUnsatisfiable: DoNotSchedule, labelSelector: {matchLabels: {app: avail}}}
      containers:
      - name: web
        image: registry.k8s.io/e2e-test-images/agnhost:2.68.0
        args: ["netexec", "--http-port=8080"]
        readinessProbe:
          httpGet: {path: /readyz, port: 8080}
          periodSeconds: 2
        lifecycle:
          preStop:
            sleep: {seconds: 20}
---
apiVersion: v1
kind: Service
metadata:
  name: avail
spec:
  selector: {app: avail}
  trafficDistribution: PreferSameZone
  ports: [{port: 80, targetPort: 8080}]
---
apiVersion: v1
kind: Service
metadata:
  name: avail-peers
spec:
  clusterIP: None
  publishNotReadyAddresses: true
  selector: {app: avail}
  ports: [{port: 8080}]
EOF
sleep 15
svclab get pods -l app=avail -o wide
svclab get pods -l app=avail -o jsonpath='{range .items[*]}{.metadata.name} {range .status.conditions[*]}{.type}={.status} {end}{"\n"}{end}' 
svclab describe pod -l app=avail | grep -A8 -E '^Readiness Gates|^Conditions' | head -30
svclab get endpointslices -l kubernetes.io/service-name=avail -o yaml | sed -n '/^  endpoints:/,/^  ports:/p'
svclab get endpointslices -l kubernetes.io/service-name=avail-peers -o jsonpath='{range .items[*].endpoints[*]}{.targetRef.name} ready={.conditions.ready} serving={.conditions.serving} terminating={.conditions.terminating}{"\n"}{end}'
svclab exec client -- dig +short avail-peers.net-lab.svc.cluster.local || echo TRIAL-FAIL peers-dns
svclab exec client -- curl -s --max-time 3 http://avail/hostname || echo TRIAL-INFO avail-unready-curl
for p in $(svclab get pods -l app=avail -o name); do svclab patch "$p" --subresource=status --type=json -p='[{"op":"add","path":"/status/conditions/-","value":{"type":"lab.kubedojo.io/registered","status":"True","reason":"LabRegistered"}}]'; done
svclab wait --for=condition=Ready pod -l app=avail --timeout=60s
svclab get endpointslices -l kubernetes.io/service-name=avail -o yaml | sed -n '/^  endpoints:/,/^  ports:/p'
for i in $(seq 1 8); do svclab exec client -- curl -s --max-time 3 http://avail/hostname; echo; done
svclab get pods -l app=avail -o wide
svclab patch svc avail -p '{"spec":{"trafficDistribution":"PreferSameNode"}}' || echo TRIAL-FAIL samenode
sleep 3
svclab get endpointslices -l kubernetes.io/service-name=avail -o yaml | grep -A4 hints || echo TRIAL-INFO no-hints
for i in $(seq 1 8); do svclab exec client -- curl -s --max-time 3 http://avail/hostname; echo; done
SVCLAB_VICTIM=$(svclab get pods -l app=avail --field-selector spec.nodeName="$SVCLAB_WORKER" -o jsonpath='{.items[0].metadata.name}') && echo "victim $SVCLAB_VICTIM"
svclab delete pod "$SVCLAB_VICTIM" --wait=false
sleep 3
svclab get endpointslices -l kubernetes.io/service-name=avail -o jsonpath='{range .items[*].endpoints[*]}{.targetRef.name} ready={.conditions.ready} serving={.conditions.serving} terminating={.conditions.terminating}{"\n"}{end}'
for i in $(seq 1 6); do svclab exec client -- curl -s --max-time 3 http://avail/hostname; echo; done
svclab get pods -l app=avail -o wide
svclab explain service.spec.trafficDistribution | head -30
```

### Trial 6: Gateway API with Envoy Gateway

```bash
SVCLAB_T0=$SECONDS
svclab_helm install eg oci://docker.io/envoyproxy/gateway-helm --version v1.10.1 \
  --namespace envoy-gateway-system --create-namespace
svclab -n envoy-gateway-system wait --for=condition=Available deployment/envoy-gateway --timeout=300s
echo "eg after $((SECONDS - SVCLAB_T0))s"
svclab api-resources --api-group=gateway.networking.k8s.io
svclab get crd gateways.gateway.networking.k8s.io -o jsonpath='{.metadata.annotations}{"\n"}'
svclab create namespace gw-infra
svclab create namespace shop
svclab -n shop create deployment catalog --image=registry.k8s.io/e2e-test-images/agnhost:2.68.0 -- /agnhost netexec --http-port=8080
svclab -n shop expose deployment catalog --port=80 --target-port=8080
svclab apply -f - <<EOF
apiVersion: gateway.networking.k8s.io/v1
kind: GatewayClass
metadata:
  name: lab-eg
spec:
  controllerName: gateway.envoyproxy.io/gatewayclass-controller
---
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: lab-gw
  namespace: gw-infra
spec:
  gatewayClassName: lab-eg
  listeners:
  - name: http
    protocol: HTTP
    port: 80
    hostname: "*.lab.example"
    allowedRoutes:
      namespaces:
        from: Selector
        selector:
          matchLabels: {gateway-access: "true"}
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: app
spec:
  parentRefs:
  - {name: lab-gw, namespace: gw-infra}
  hostnames: ["app.lab.example"]
  rules:
  - matches:
    - path: {type: PathPrefix, value: /shop}
    filters:
    - type: URLRewrite
      urlRewrite:
        path: {type: ReplacePrefixMatch, replacePrefixMatch: /}
    - type: RequestHeaderModifier
      requestHeaderModifier:
        add: [{name: X-Lab-Route, value: shop}]
    backendRefs:
    - {name: catalog, namespace: shop, port: 80}
  - matches:
    - path: {type: PathPrefix, value: /}
    backendRefs:
    - {name: web, port: 80}
EOF
svclab wait --for=condition=Accepted gatewayclass/lab-eg --timeout=120s
svclab -n gw-infra wait --for=condition=Programmed gateway/lab-gw --timeout=180s || echo TRIAL-FAIL gw-programmed
svclab -n gw-infra get gateway lab-gw -o wide
svclab -n gw-infra get gateway lab-gw -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}: {.message}{"\n"}{end}{range .status.listeners[*]}{.name} attached={.attachedRoutes}{"\n"}{end}'
sleep 5
svclab get httproute app -o jsonpath='{range .status.parents[*].conditions[*]}{.type}={.status} {.reason}: {.message}{"\n"}{end}'
svclab label namespace net-lab gateway-access=true
sleep 5
svclab get httproute app -o jsonpath='{range .status.parents[*].conditions[*]}{.type}={.status} {.reason}: {.message}{"\n"}{end}'
SVCLAB_GW=$(svclab -n gw-infra get gateway lab-gw -o jsonpath='{.status.addresses[0].value}') && echo "gateway address $SVCLAB_GW"
svclab -n envoy-gateway-system get svc -o wide
for path in /hostname /shop/hostname; do svclab exec client -- curl -s -i --max-time 5 -H 'Host: app.lab.example' "http://$SVCLAB_GW$path" | head -12; echo; done
svclab -n shop apply -f - <<EOF
apiVersion: gateway.networking.k8s.io/v1beta1
kind: ReferenceGrant
metadata:
  name: allow-net-lab-routes
spec:
  from:
  - {group: gateway.networking.k8s.io, kind: HTTPRoute, namespace: net-lab}
  to:
  - {group: "", kind: Service, name: catalog}
EOF
sleep 5
svclab get httproute app -o jsonpath='{range .status.parents[*].conditions[*]}{.type}={.status} {.reason}: {.message}{"\n"}{end}'
for path in /hostname /shop/hostname "/shop/header?key=X-Lab-Route" /nothing; do svclab exec client -- curl -s -i --max-time 5 -H 'Host: app.lab.example' "http://$SVCLAB_GW$path" | head -12; echo; done
svclab exec client -- curl -s -i --max-time 5 -H 'Host: other.lab.example' "http://$SVCLAB_GW/hostname" | head -5
docker exec "$SVCLAB_CP" curl -s --max-time 5 -H 'Host: app.lab.example' "http://$SVCLAB_GW/hostname" || echo TRIAL-FAIL gw-from-node
svclab explain referencegrant | head -5 || true
svclab explain grpcroute | head -5 || true
```

### Cleanup

```bash
KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$SVCLAB_CLUSTER" --kubeconfig "$SVCLAB_DIR/kubeconfig"
rm -rf -- "$SVCLAB_DIR"
```
